import { candidateDates, isBookableSlot, slotKey } from '../_shared/slots.ts';
import { cleanText, sanitizeAddress } from '../_shared/validation.ts';
import { getLeadWithToken } from './leads.ts';
import { asJson, actorOf, applyLeadChange, getBookingSettings, HttpError, queueNotification, rateLimit, requireAdmin, sql, type Ctx, type NotificationEvent, type Row, type Tx } from './lib.ts';

const ACTIVE = ['Requested', 'Confirmed', 'Rescheduled'];

/** Public: which dates and times can still be booked. Full or unavailable slots are marked unavailable. */
export async function getAvailability(ctx: Ctx) {
  await rateLimit(`avail:${ctx.ipHash}`, 120, 3600);
  const settings = await getBookingSettings();
  const dates = candidateDates(settings);
  if (!dates.length) return { enabled: settings.enabled, days: [] };
  const counts = await sql`select key, count from slot_counts where date >= ${dates[0]} and date <= ${dates[dates.length - 1]}`;
  const used = new Map(counts.map((r: Row) => [r.key as string, r.count as number]));
  return {
    enabled: settings.enabled,
    days: dates.map((date) => ({
      date,
      slots: settings.timeSlots.map((time) => ({ time, available: (used.get(slotKey(date, time)) ?? 0) < settings.capacityPerSlot })),
    })),
  };
}

/** Locks a slot row (creating it if needed) and returns its current count. */
async function lockSlot(tx: Tx, date: string, time: string) {
  const key = slotKey(date, time);
  await tx`insert into slot_counts (key, date, time, count) values (${key}, ${date}, ${time}, 0) on conflict (key) do nothing`;
  const [s] = await tx`select count from slot_counts where key = ${key} for update`;
  return { key, count: s.count as number };
}

/** Public: the visitor (holding their one-time enquiry token) requests a free WiFi test slot. */
export async function createBooking(ctx: Ctx) {
  const d = ctx.data as { leadId?: string; leadToken?: string; preferredDate?: string; preferredTime?: string; notes?: string; addressConfirmed?: boolean; correctedAddress?: Record<string, string> };
  await rateLimit(`booking:${ctx.ipHash}`, 10, 3600);
  const lead = await getLeadWithToken(d.leadId, d.leadToken);
  const leadId = d.leadId!;
  if (ACTIVE.includes(lead.bookingStatus)) throw new HttpError('already-exists', 'You already have a booking request. Our team will be in touch to confirm it.');
  if (d.addressConfirmed !== true) throw new HttpError('invalid-argument', 'Please confirm the property address for the test.');
  const settings = await getBookingSettings();
  const date = String(d.preferredDate ?? '');
  const time = String(d.preferredTime ?? '');
  if (!isBookableSlot(settings, date, time)) throw new HttpError('invalid-argument', 'That date and time is not available. Please choose another slot.');

  const corrected = d.correctedAddress ? sanitizeAddress(d.correctedAddress) : null;
  const notes = cleanText(d.notes, 1000);

  const bookingId = await sql.begin(async (tx) => {
    // Lock the lead first so two tabs cannot both book for the same enquiry.
    const [locked] = await tx`select booking_status from leads where lead_id = ${leadId} for update`;
    if (ACTIVE.includes(locked.bookingStatus)) throw new HttpError('already-exists', 'You already have a booking request. Our team will be in touch to confirm it.');
    const slot = await lockSlot(tx, date, time);
    if (slot.count >= settings.capacityPerSlot) throw new HttpError('failed-precondition', 'Sorry, that slot has just been taken. Please choose another time.');
    const [{ n }] = await tx`select nextval('booking_number_seq')::int as n`;
    const id = `FWB-${String(n).padStart(6, '0')}`;
    await tx`insert into bookings ${tx({
      bookingId: id,
      leadId,
      preferredDate: date,
      preferredTime: time,
      customerNotes: notes,
      addressConfirmed: true,
      correctedAddress: corrected && corrected.street ? asJson(corrected) : null,
      bookingStatus: 'Requested',
      referralCode: lead.referralCode ?? null,
    })}`;
    await applyLeadChange(tx, leadId, { leadStatus: 'Test Requested', bookingStatus: 'Requested', currentBookingId: id, note: `Free WiFi test requested for ${date} ${time}`, historyType: 'booking' }, 'website');
    await tx`update slot_counts set count = count + 1 where key = ${slot.key}`;
    return id;
  });
  await queueNotification({ event: 'booking.requested', audience: 'admin', refs: { leadId, bookingId }, summary: `New free WiFi test request ${bookingId} for ${date} ${time}` });
  return { bookingId, preferredDate: date, preferredTime: time, status: 'Requested' };
}

type BookingAction = 'confirm' | 'reschedule' | 'cancel' | 'complete' | 'notes';

/** Admin: confirm, reschedule, cancel or complete a booking, or update notes. */
export async function adminUpdateBooking(ctx: Ctx) {
  const actor = actorOf(await requireAdmin(ctx));
  const d = ctx.data as { bookingId?: string; action?: BookingAction; date?: string; time?: string; adminNotes?: string; technicianNotes?: string; note?: string };
  if (!d.bookingId || !/^FWB-\d+$/.test(d.bookingId)) throw new HttpError('invalid-argument', 'Invalid booking.');
  const settings = await getBookingSettings();
  const events: NotificationEvent[] = [];
  let leadId = '';

  await sql.begin(async (tx) => {
    const [b] = await tx`select * from bookings where booking_id = ${d.bookingId!} for update`;
    if (!b) throw new HttpError('not-found', 'Booking not found.');
    leadId = b.leadId;
    const update: Row = { updatedAt: new Date(), updatedBy: actor.email };
    if (typeof d.adminNotes === 'string') update.adminNotes = cleanText(d.adminNotes, 2000);
    if (typeof d.technicianNotes === 'string') update.technicianNotes = cleanText(d.technicianNotes, 2000);
    const isActive = ACTIVE.includes(b.bookingStatus);
    const oldKey = slotKey(b.preferredDate, b.preferredTime);

    switch (d.action) {
      case 'confirm': {
        if (!isActive) throw new HttpError('failed-precondition', 'Only open bookings can be confirmed.');
        update.bookingStatus = 'Confirmed';
        update.confirmedAt = new Date();
        await applyLeadChange(tx, b.leadId, { leadStatus: 'Test Confirmed', bookingStatus: 'Confirmed', note: d.note ?? `Booking ${d.bookingId} confirmed for ${b.preferredDate} ${b.preferredTime}`, historyType: 'booking' }, actor);
        events.push('booking.confirmed');
        break;
      }
      case 'reschedule': {
        if (!isActive) throw new HttpError('failed-precondition', 'Only open bookings can be rescheduled.');
        const date = String(d.date ?? '');
        const time = String(d.time ?? '');
        // Admins may book outside the public window (e.g. today), but only on configured time slots.
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !settings.timeSlots.includes(time)) throw new HttpError('invalid-argument', 'Choose a valid date and one of the configured time slots.');
        if (slotKey(date, time) !== oldKey) {
          const slot = await lockSlot(tx, date, time);
          if (slot.count >= settings.capacityPerSlot) throw new HttpError('failed-precondition', 'That slot is already fully booked.');
          await tx`update slot_counts set count = greatest(count - 1, 0) where key = ${oldKey}`;
          await tx`update slot_counts set count = count + 1 where key = ${slot.key}`;
        }
        await applyLeadChange(tx, b.leadId, { leadStatus: 'Test Confirmed', bookingStatus: 'Rescheduled', note: d.note ?? `Booking ${d.bookingId} rescheduled to ${date} ${time}`, historyType: 'booking' }, actor);
        update.previousSlots = [...(b.previousSlots ?? []), `${b.preferredDate} ${b.preferredTime}`];
        update.preferredDate = date;
        update.preferredTime = time;
        update.bookingStatus = 'Rescheduled';
        events.push('booking.rescheduled');
        break;
      }
      case 'cancel': {
        if (!isActive) throw new HttpError('failed-precondition', 'This booking is not open.');
        await applyLeadChange(tx, b.leadId, { leadStatus: 'Interested', bookingStatus: 'Cancelled', currentBookingId: null, note: d.note ?? `Booking ${d.bookingId} cancelled`, historyType: 'booking' }, actor);
        await tx`update slot_counts set count = greatest(count - 1, 0) where key = ${oldKey}`;
        update.bookingStatus = 'Cancelled';
        update.cancelledAt = new Date();
        events.push('booking.cancelled');
        break;
      }
      case 'complete': {
        if (!isActive) throw new HttpError('failed-precondition', 'Only open bookings can be marked as completed.');
        update.bookingStatus = 'Completed';
        update.completedAt = new Date();
        await applyLeadChange(tx, b.leadId, { leadStatus: 'Test Completed', bookingStatus: 'Completed', note: d.note ?? `WiFi test ${d.bookingId} completed`, historyType: 'booking' }, actor);
        events.push('test.completed');
        break;
      }
      case 'notes':
        break;
      default:
        throw new HttpError('invalid-argument', 'Unknown action.');
    }
    await tx`update bookings set ${tx(update)} where booking_id = ${d.bookingId!}`;
  });
  for (const e of events) {
    await queueNotification({ event: e, audience: 'customer', refs: { leadId, bookingId: d.bookingId }, summary: `${e} for ${d.bookingId}` });
  }
  return { ok: true };
}
