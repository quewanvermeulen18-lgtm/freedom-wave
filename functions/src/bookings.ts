import { HttpsError, onCall } from 'firebase-functions/https';
import { REGION } from './config';
import { db, FieldValue, ipHash, rateLimit, requireAdmin } from './util';
import { getBookingSettings } from './settings';
import { getLeadWithToken } from './leads';
import { applyLeadChange, type Actor } from './workflow';
import { queueNotification, type NotificationEvent } from './notifications';
import { candidateDates, isBookableSlot, slotKey } from './shared/slots';
import { cleanText, sanitizeAddress } from './shared/validation';

const ACTIVE = ['Requested', 'Confirmed', 'Rescheduled'];

/** Public: which dates and times can still be booked. Full or unavailable slots are marked unavailable. */
export const getAvailability = onCall({ region: REGION }, async (req) => {
  await rateLimit(`avail:${ipHash(req)}`, 120, 3600);
  const settings = await getBookingSettings();
  const dates = candidateDates(settings);
  if (!dates.length) return { enabled: settings.enabled, days: [] };
  const counts = await db.collection('slotCounts').where('date', '>=', dates[0]).where('date', '<=', dates[dates.length - 1]).get();
  const used = new Map(counts.docs.map((d) => [d.id, (d.data().count as number) ?? 0]));
  return {
    enabled: settings.enabled,
    days: dates.map((date) => ({
      date,
      slots: settings.timeSlots.map((time) => ({ time, available: (used.get(slotKey(date, time)) ?? 0) < settings.capacityPerSlot })),
    })),
  };
});

async function nextBookingId(tx: FirebaseFirestore.Transaction) {
  const ref = db.collection('counters').doc('bookings');
  const c = await tx.get(ref);
  const n = (c.data()?.next as number | undefined) ?? 1;
  return { id: `FWB-${String(n).padStart(6, '0')}`, set: () => tx.set(ref, { next: n + 1 }, { merge: true }) };
}

/** Public: the visitor (holding their one-time enquiry token) requests a free WiFi test slot. */
export const createBooking = onCall({ region: REGION }, async (req) => {
  const d = (req.data ?? {}) as { leadId?: string; leadToken?: string; preferredDate?: string; preferredTime?: string; notes?: string; addressConfirmed?: boolean; correctedAddress?: Record<string, string> };
  await rateLimit(`booking:${ipHash(req)}`, 10, 3600);
  const { lead } = await getLeadWithToken(d.leadId, d.leadToken);
  const leadId = d.leadId!;
  if (ACTIVE.includes(lead.bookingStatus)) throw new HttpsError('already-exists', 'You already have a booking request. Our team will be in touch to confirm it.');
  if (d.addressConfirmed !== true) throw new HttpsError('invalid-argument', 'Please confirm the property address for the test.');
  const settings = await getBookingSettings();
  const date = String(d.preferredDate ?? '');
  const time = String(d.preferredTime ?? '');
  if (!isBookableSlot(settings, date, time)) throw new HttpsError('invalid-argument', 'That date and time is not available. Please choose another slot.');

  const correctedAddress = d.correctedAddress ? sanitizeAddress(d.correctedAddress) : null;
  const notes = cleanText(d.notes, 1000);
  const slotRef = db.collection('slotCounts').doc(slotKey(date, time));

  const bookingId = await db.runTransaction(async (tx) => {
    const slot = await tx.get(slotRef);
    if (((slot.data()?.count as number | undefined) ?? 0) >= settings.capacityPerSlot) {
      throw new HttpsError('failed-precondition', 'Sorry, that slot has just been taken. Please choose another time.');
    }
    const { id, set } = await nextBookingId(tx);
    await applyLeadChange(tx, leadId, { leadStatus: 'Test Requested', bookingStatus: 'Requested', currentBookingId: id, note: `Free WiFi test requested for ${date} ${time}`, historyType: 'booking' }, 'website');
    set();
    tx.set(slotRef, { date, time, count: FieldValue.increment(1) }, { merge: true });
    tx.create(db.collection('bookings').doc(id), {
      bookingId: id,
      leadId,
      preferredDate: date,
      preferredTime: time,
      customerNotes: notes,
      addressConfirmed: true,
      correctedAddress: correctedAddress && correctedAddress.street ? correctedAddress : null,
      bookingStatus: 'Requested',
      adminNotes: '',
      technicianNotes: '',
      referralCode: lead.referralCode ?? null,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return id;
  });
  await queueNotification({ event: 'booking.requested', audience: 'admin', refs: { leadId, bookingId }, summary: `New free WiFi test request ${bookingId} for ${date} ${time}` });
  return { bookingId, preferredDate: date, preferredTime: time, status: 'Requested' };
});

type BookingAction = 'confirm' | 'reschedule' | 'cancel' | 'complete' | 'notes';

/** Admin: confirm, reschedule, cancel or complete a booking, or update notes. */
export const adminUpdateBooking = onCall({ region: REGION }, async (req) => {
  const admin = requireAdmin(req);
  const actor: Actor = { uid: admin.uid, email: admin.email ?? admin.uid };
  const d = (req.data ?? {}) as { bookingId?: string; action?: BookingAction; date?: string; time?: string; adminNotes?: string; technicianNotes?: string; note?: string };
  if (!d.bookingId || !/^FWB-\d+$/.test(d.bookingId)) throw new HttpsError('invalid-argument', 'Invalid booking.');
  const settings = await getBookingSettings();
  const ref = db.collection('bookings').doc(d.bookingId);

  const events: NotificationEvent[] = [];
  let leadId = '';
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpsError('not-found', 'Booking not found.');
    const b = snap.data()!;
    leadId = b.leadId;
    const update: Record<string, unknown> = { updatedAt: FieldValue.serverTimestamp(), updatedBy: actor.email };
    if (typeof d.adminNotes === 'string') update.adminNotes = cleanText(d.adminNotes, 2000);
    if (typeof d.technicianNotes === 'string') update.technicianNotes = cleanText(d.technicianNotes, 2000);
    const isActive = ACTIVE.includes(b.bookingStatus);
    const oldSlot = db.collection('slotCounts').doc(slotKey(b.preferredDate, b.preferredTime));

    switch (d.action) {
      case 'confirm': {
        if (!isActive) throw new HttpsError('failed-precondition', 'Only open bookings can be confirmed.');
        update.bookingStatus = 'Confirmed';
        update.confirmedAt = FieldValue.serverTimestamp();
        await applyLeadChange(tx, b.leadId, { leadStatus: 'Test Confirmed', bookingStatus: 'Confirmed', note: d.note ?? `Booking ${d.bookingId} confirmed for ${b.preferredDate} ${b.preferredTime}`, historyType: 'booking' }, actor);
        events.push('booking.confirmed');
        break;
      }
      case 'reschedule': {
        if (!isActive) throw new HttpsError('failed-precondition', 'Only open bookings can be rescheduled.');
        const date = String(d.date ?? '');
        const time = String(d.time ?? '');
        // Admins may book outside the public window (e.g. today), but only on configured time slots.
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !settings.timeSlots.includes(time)) throw new HttpsError('invalid-argument', 'Choose a valid date and one of the configured time slots.');
        const newSlot = db.collection('slotCounts').doc(slotKey(date, time));
        const moving = newSlot.path !== oldSlot.path;
        if (moving) {
          const ns = await tx.get(newSlot);
          if (((ns.data()?.count as number | undefined) ?? 0) >= settings.capacityPerSlot) throw new HttpsError('failed-precondition', 'That slot is already fully booked.');
        }
        // (all transaction reads happen before any writes)
        await applyLeadChange(tx, b.leadId, { leadStatus: 'Test Confirmed', bookingStatus: 'Rescheduled', note: d.note ?? `Booking ${d.bookingId} rescheduled to ${date} ${time}`, historyType: 'booking' }, actor);
        if (moving) {
          tx.set(oldSlot, { count: FieldValue.increment(-1) }, { merge: true });
          tx.set(newSlot, { date, time, count: FieldValue.increment(1) }, { merge: true });
        }
        update.previousSlots = FieldValue.arrayUnion(`${b.preferredDate} ${b.preferredTime}`);
        update.preferredDate = date;
        update.preferredTime = time;
        update.bookingStatus = 'Rescheduled';
        events.push('booking.rescheduled');
        break;
      }
      case 'cancel': {
        if (!isActive) throw new HttpsError('failed-precondition', 'This booking is not open.');
        await applyLeadChange(tx, b.leadId, { leadStatus: 'Interested', bookingStatus: 'Cancelled', currentBookingId: null, note: d.note ?? `Booking ${d.bookingId} cancelled`, historyType: 'booking' }, actor);
        tx.set(oldSlot, { count: FieldValue.increment(-1) }, { merge: true });
        update.bookingStatus = 'Cancelled';
        update.cancelledAt = FieldValue.serverTimestamp();
        events.push('booking.cancelled');
        break;
      }
      case 'complete': {
        if (!isActive) throw new HttpsError('failed-precondition', 'Only open bookings can be marked as completed.');
        update.bookingStatus = 'Completed';
        update.completedAt = FieldValue.serverTimestamp();
        await applyLeadChange(tx, b.leadId, { leadStatus: 'Test Completed', bookingStatus: 'Completed', note: d.note ?? `WiFi test ${d.bookingId} completed`, historyType: 'booking' }, actor);
        events.push('test.completed');
        break;
      }
      case 'notes':
        break;
      default:
        throw new HttpsError('invalid-argument', 'Unknown action.');
    }
    tx.update(ref, update);
  });
  for (const e of events) {
    await queueNotification({ event: e, audience: 'customer', refs: { leadId, bookingId: d.bookingId }, summary: `${e} for ${d.bookingId}` });
  }
  return { ok: true };
});
