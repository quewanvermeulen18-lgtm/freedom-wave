import { getAuth } from 'firebase-admin/auth';
import { HttpsError, onCall } from 'firebase-functions/https';
import { adminEmailList, REGION } from './config';
import { db, FieldValue, requireAdmin, requireAuth, sha256 } from './util';
import { applyLeadChange, type Actor } from './workflow';
import { queueNotification, type NotificationEvent } from './notifications';
import { setAuthDisabled } from './customers';
import { LEAD_STATUSES, REWARD_STATUSES, type LeadStatus } from './shared/domain';
import { cleanText, isValidEmail, normalizeEmail } from './shared/validation';

function actorOf(a: { uid: string; email?: string }): Actor {
  return { uid: a.uid, email: a.email ?? a.uid };
}

async function audit(actor: Actor, action: string, target: string, details: Record<string, unknown> = {}) {
  await db.collection('auditLog').add({ action, target, details, by: actor.email, byUid: actor.uid, at: FieldValue.serverTimestamp() });
}

/**
 * Bootstrap: a signed-in user whose VERIFIED email is listed in the ADMIN_EMAILS parameter becomes an administrator.
 * No service-account keys are needed on anyone's computer.
 */
export const claimAdmin = onCall({ region: REGION }, async (req) => {
  const a = requireAuth(req);
  if (!a.email || !a.emailVerified) throw new HttpsError('failed-precondition', 'Please verify your email address first.');
  const allowed = adminEmailList();
  if (!allowed.includes(normalizeEmail(a.email))) throw new HttpsError('permission-denied', 'This account is not on the administrator list.');
  const user = await getAuth().getUser(a.uid);
  await getAuth().setCustomUserClaims(a.uid, { ...(user.customClaims ?? {}), admin: true });
  await audit(actorOf(a), 'admin.claimed', a.uid);
  return { ok: true };
});

/** Existing admins can grant or remove admin access for another account by email. */
export const adminSetAdmin = onCall({ region: REGION }, async (req) => {
  const a = requireAdmin(req);
  const { email, admin } = (req.data ?? {}) as { email?: string; admin?: boolean };
  if (!email || !isValidEmail(email)) throw new HttpsError('invalid-argument', 'Enter a valid email address.');
  let user;
  try {
    user = await getAuth().getUserByEmail(normalizeEmail(email));
  } catch {
    throw new HttpsError('not-found', 'No account exists with that email. Ask them to register first.');
  }
  if (user.uid === a.uid && admin === false) throw new HttpsError('failed-precondition', 'You cannot remove your own admin access.');
  await getAuth().setCustomUserClaims(user.uid, { ...(user.customClaims ?? {}), admin: admin === true });
  await getAuth().revokeRefreshTokens(user.uid);
  await db.collection('admins').doc(user.uid).set({ email: user.email, admin: admin === true, updatedBy: a.email, updatedAt: FieldValue.serverTimestamp() });
  await audit(actorOf(a), admin ? 'admin.granted' : 'admin.revoked', user.uid, { email: user.email });
  return { ok: true };
});

/** Admin: change a lead's status (with history), add an internal note, or assign the lead to a staff member. */
export const adminUpdateLead = onCall({ region: REGION }, async (req) => {
  const a = requireAdmin(req);
  const d = (req.data ?? {}) as { leadId?: string; leadStatus?: string; note?: string; assignedTo?: string | null };
  if (!d.leadId || !/^FWL-\d+$/.test(d.leadId)) throw new HttpsError('invalid-argument', 'Invalid lead.');
  if (d.leadStatus !== undefined && !LEAD_STATUSES.includes(d.leadStatus as LeadStatus)) throw new HttpsError('invalid-argument', 'Invalid status.');
  const note = d.note ? cleanText(d.note, 2000) : null;
  let assignedTo: string | null | undefined;
  if (d.assignedTo !== undefined) {
    if (d.assignedTo === null || d.assignedTo === '') assignedTo = null;
    else {
      const staff = await db.collection('staff').doc(String(d.assignedTo)).get();
      if (!staff.exists) throw new HttpsError('invalid-argument', 'Unknown staff member.');
      assignedTo = staff.id;
    }
  }
  let events: string[] = [];
  await db.runTransaction(async (tx) => {
    const r = await applyLeadChange(tx, d.leadId!, { leadStatus: d.leadStatus as LeadStatus | undefined, note, assignedTo }, actorOf(a));
    events = r.events;
  });
  for (const e of events) await queueNotification({ event: e as NotificationEvent, audience: 'customer', refs: { leadId: d.leadId }, summary: `${e} for ${d.leadId}` });
  return { ok: true };
});

/** Admin (POPIA): permanently delete a lead and everything linked to it. */
export const adminDeleteLead = onCall({ region: REGION }, async (req) => {
  const a = requireAdmin(req);
  const leadId = String((req.data as { leadId?: string } | undefined)?.leadId ?? '');
  if (!/^FWL-\d+$/.test(leadId)) throw new HttpsError('invalid-argument', 'Invalid lead.');
  await deleteLeadCompletely(leadId);
  await audit(actorOf(a), 'lead.deleted', leadId);
  return { ok: true };
});

export async function deleteLeadCompletely(leadId: string) {
  const ref = db.collection('leads').doc(leadId);
  const snap = await ref.get();
  if (!snap.exists) return;
  const lead = snap.data()!;
  const batch = db.batch();
  const history = await ref.collection('history').get();
  history.docs.forEach((h) => batch.delete(h.ref));
  const bookings = await db.collection('bookings').where('leadId', '==', leadId).get();
  bookings.docs.forEach((b) => {
    batch.delete(b.ref);
    const bd = b.data();
    if (['Requested', 'Confirmed', 'Rescheduled'].includes(bd.bookingStatus)) {
      batch.set(db.collection('slotCounts').doc(`${bd.preferredDate}_${String(bd.preferredTime).replace(':', '')}`), { count: FieldValue.increment(-1) }, { merge: true });
    }
  });
  for (const key of [`email_${sha256(lead.email).slice(0, 40)}`, `phone_${sha256(lead.phone).slice(0, 40)}`]) {
    const idx = await db.collection('leadIndex').doc(key).get();
    if (idx.data()?.leadId === leadId) batch.delete(idx.ref);
  }
  batch.delete(db.collection('referrals').doc(leadId));
  batch.delete(db.collection('installations').doc(leadId));
  batch.delete(ref);
  await batch.commit();
}

/** Admin: suspend or re-activate a customer account. Suspension blocks login and deactivates the referral link. */
export const adminSetCustomerStatus = onCall({ region: REGION }, async (req) => {
  const a = requireAdmin(req);
  const { uid, status, reason } = (req.data ?? {}) as { uid?: string; status?: string; reason?: string };
  if (!uid || !['active', 'suspended'].includes(String(status))) throw new HttpsError('invalid-argument', 'Invalid request.');
  if (uid === a.uid) throw new HttpsError('failed-precondition', 'You cannot suspend your own account.');
  const ref = db.collection('users').doc(uid);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Customer not found.');
  await ref.update({ accountStatus: status, statusReason: cleanText(reason, 500) || null, updatedAt: FieldValue.serverTimestamp() });
  await db.collection('referralCodes').doc(snap.data()!.referralCode).update({ active: status === 'active' });
  await setAuthDisabled(uid, status === 'suspended');
  await audit(actorOf(a), `customer.${status}`, uid, { reason: cleanText(reason, 500) });
  return { ok: true };
});

/**
 * Admin (POPIA): complete a customer's deletion request. Personal data is removed and the login deleted.
 * The customer ID is kept (de-identified) so historical referral statistics stay consistent.
 */
export const adminProcessDeletion = onCall({ region: REGION }, async (req) => {
  const a = requireAdmin(req);
  const uid = String((req.data as { uid?: string } | undefined)?.uid ?? '');
  const ref = db.collection('users').doc(uid);
  const snap = await ref.get();
  if (!snap.exists) throw new HttpsError('not-found', 'Customer not found.');
  const u = snap.data()!;
  await db.collection('referralCodes').doc(u.referralCode).update({ active: false });
  await ref.set({
    uid,
    customerId: u.customerId,
    referralCode: u.referralCode,
    firstName: 'Deleted',
    surname: 'Customer',
    email: null,
    phone: null,
    address: null,
    accountStatus: 'deleted',
    deletedAt: FieldValue.serverTimestamp(),
    deletedBy: a.email ?? a.uid,
  });
  await getAuth().deleteUser(uid).catch(() => undefined);
  await audit(actorOf(a), 'customer.deleted', uid, { customerId: u.customerId });
  return { ok: true };
});

/** Admin: move a referral reward through Eligible -> Approved -> Paid (or Rejected). */
export const adminUpdateReward = onCall({ region: REGION }, async (req) => {
  const a = requireAdmin(req);
  const { rewardId, status, note } = (req.data ?? {}) as { rewardId?: string; status?: string; note?: string };
  if (!rewardId || !REWARD_STATUSES.includes(status as (typeof REWARD_STATUSES)[number])) throw new HttpsError('invalid-argument', 'Invalid request.');
  const ref = db.collection('rewards').doc(rewardId);
  if (!(await ref.get()).exists) throw new HttpsError('not-found', 'Reward not found.');
  await ref.update({ rewardStatus: status, note: cleanText(note, 500) || null, updatedBy: a.email, updatedAt: FieldValue.serverTimestamp() });
  await audit(actorOf(a), 'reward.updated', rewardId, { status });
  return { ok: true };
});
