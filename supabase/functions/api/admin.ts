import { LEAD_STATUSES, REWARD_STATUSES, type LeadStatus } from '../_shared/domain.ts';
import { cleanText, isValidEmail, normalizeEmail } from '../_shared/validation.ts';
import { setAuthBanned } from './customers.ts';
import { actorOf, applyLeadChange, audit, authAdmin, env, HttpError, queueNotification, rateLimit, requireAdmin, requireAuth, sql, type Ctx, type NotificationEvent, type Row } from './lib.ts';

/**
 * Bootstrap: a signed-in user whose CONFIRMED email is on the admin list becomes an administrator.
 * The list is the ADMIN_EMAILS secret plus the admin_allowlist table. No keys are needed on anyone's computer.
 */
export async function claimAdmin(ctx: Ctx) {
  const a = requireAuth(ctx);
  if (!a.email || !a.emailVerified) throw new HttpError('failed-precondition', 'Please verify your email address first.');
  await rateLimit(`claim:${a.uid}`, 10, 3600);
  const email = normalizeEmail(a.email);
  const [listed] = await sql`select 1 from admin_allowlist where email = ${email}`;
  if (!listed && !env.adminEmails().includes(email)) throw new HttpError('permission-denied', 'This account is not on the administrator list.');
  await sql`insert into admins (uid, email, admin, updated_by) values (${a.uid}, ${email}, true, ${email})
    on conflict (uid) do update set admin = true, email = excluded.email, updated_by = excluded.updated_by, updated_at = now()`;
  await audit(a, 'admin.claimed', a.uid);
  return { ok: true };
}

/** Existing admins can grant or remove admin access for another account by email. */
export async function adminSetAdmin(ctx: Ctx) {
  const a = await requireAdmin(ctx);
  const { email, admin } = ctx.data as { email?: string; admin?: boolean };
  if (!email || !isValidEmail(email)) throw new HttpError('invalid-argument', 'Enter a valid email address.');
  const [user] = await sql`select id, email from auth.users where lower(email) = ${normalizeEmail(email)}`;
  if (!user) throw new HttpError('not-found', 'No account exists with that email. Ask them to register first.');
  if (user.id === a.uid && admin === false) throw new HttpError('failed-precondition', 'You cannot remove your own admin access.');
  await sql`insert into admins (uid, email, admin, updated_by) values (${user.id}, ${user.email}, ${admin === true}, ${a.email})
    on conflict (uid) do update set admin = excluded.admin, updated_by = excluded.updated_by, updated_at = now()`;
  await audit(a, admin ? 'admin.granted' : 'admin.revoked', user.id, { email: user.email });
  return { ok: true };
}

/** Admin: change a lead's status (with history), add an internal note, or assign the lead to a staff member. */
export async function adminUpdateLead(ctx: Ctx) {
  const a = await requireAdmin(ctx);
  const d = ctx.data as { leadId?: string; leadStatus?: string; note?: string; assignedTo?: string | null };
  if (!d.leadId || !/^FWL-\d+$/.test(d.leadId)) throw new HttpError('invalid-argument', 'Invalid lead.');
  if (d.leadStatus !== undefined && !LEAD_STATUSES.includes(d.leadStatus as LeadStatus)) throw new HttpError('invalid-argument', 'Invalid status.');
  const note = d.note ? cleanText(d.note, 2000) : null;
  let assignedTo: string | null | undefined;
  if (d.assignedTo !== undefined) {
    if (d.assignedTo === null || d.assignedTo === '') assignedTo = null;
    else {
      const id = String(d.assignedTo);
      const [staff] = /^[0-9a-f-]{36}$/i.test(id) ? await sql`select id from staff where id = ${id}` : [];
      if (!staff) throw new HttpError('invalid-argument', 'Unknown staff member.');
      assignedTo = staff.id;
    }
  }
  const { events } = await sql.begin((tx) => applyLeadChange(tx, d.leadId!, { leadStatus: d.leadStatus as LeadStatus | undefined, note, assignedTo }, actorOf(a)));
  for (const e of events) await queueNotification({ event: e as NotificationEvent, audience: 'customer', refs: { leadId: d.leadId }, summary: `${e} for ${d.leadId}` });
  return { ok: true };
}

/** Admin (POPIA): permanently delete a lead and everything linked to it (history, bookings, referral record). */
export async function adminDeleteLead(ctx: Ctx) {
  const a = await requireAdmin(ctx);
  const leadId = String(ctx.data?.leadId ?? '');
  if (!/^FWL-\d+$/.test(leadId)) throw new HttpError('invalid-argument', 'Invalid lead.');
  // Linked rows are removed by ON DELETE CASCADE; open booking slots are released by a database trigger.
  await sql`delete from leads where lead_id = ${leadId}`;
  await audit(a, 'lead.deleted', leadId);
  return { ok: true };
}

/** Admin: suspend or re-activate a customer account. Suspension blocks login and deactivates the referral link. */
export async function adminSetCustomerStatus(ctx: Ctx) {
  const a = await requireAdmin(ctx);
  const { uid, status, reason } = ctx.data as { uid?: string; status?: string; reason?: string };
  if (!uid || !/^[0-9a-f-]{36}$/i.test(uid) || !['active', 'suspended'].includes(String(status))) throw new HttpError('invalid-argument', 'Invalid request.');
  if (uid === a.uid) throw new HttpError('failed-precondition', 'You cannot suspend your own account.');
  const [u] = await sql`update customers set account_status = ${status!}, status_reason = ${cleanText(reason, 500) || null}, updated_at = now()
    where uid = ${uid} and account_status <> 'deleted' returning referral_code`;
  if (!u) throw new HttpError('not-found', 'Customer not found.');
  await sql`update referral_codes set active = ${status === 'active'} where code = ${u.referralCode}`;
  await setAuthBanned(uid, status === 'suspended');
  await audit(a, `customer.${status}`, uid, { reason: cleanText(reason, 500) });
  return { ok: true };
}

/**
 * Admin (POPIA): complete a customer's deletion request. Personal data is removed and the login deleted.
 * The customer ID is kept (de-identified) so historical referral statistics stay consistent.
 */
export async function adminProcessDeletion(ctx: Ctx) {
  const a = await requireAdmin(ctx);
  const uid = String(ctx.data?.uid ?? '');
  if (!/^[0-9a-f-]{36}$/i.test(uid)) throw new HttpError('invalid-argument', 'Invalid request.');
  if (uid === a.uid) throw new HttpError('failed-precondition', 'You cannot delete your own account here.');
  const [u] = await sql`
    update customers set first_name = 'Deleted', surname = 'Customer', email = null, phone = null, address = null,
           marketing_consent = false, deletion_request = null, status_reason = null,
           account_status = 'deleted', deleted_at = now(), deleted_by = ${a.email ?? a.uid}, updated_at = now()
     where uid = ${uid} returning customer_id, referral_code`;
  if (!u) throw new HttpError('not-found', 'Customer not found.');
  await sql`update referral_codes set active = false where code = ${u.referralCode}`;
  await sql`delete from admins where uid = ${uid}`;
  await sql`delete from customer_activity where uid = ${uid}`;
  await authAdmin(`users/${uid}`, { method: 'DELETE' });
  await audit(a, 'customer.deleted', uid, { customerId: u.customerId });
  return { ok: true };
}

/** Admin: move a referral reward through Eligible -> Approved -> Paid (or Rejected). */
export async function adminUpdateReward(ctx: Ctx) {
  const a = await requireAdmin(ctx);
  const { rewardId, status, note } = ctx.data as { rewardId?: string; status?: string; note?: string };
  if (!rewardId || !REWARD_STATUSES.includes(status as (typeof REWARD_STATUSES)[number])) throw new HttpError('invalid-argument', 'Invalid request.');
  const [r] = await sql`update rewards set reward_status = ${status!}, note = ${cleanText(note, 500) || null}, updated_by = ${a.email}, updated_at = now()
    where reward_id = ${rewardId} returning reward_id`;
  if (!r) throw new HttpError('not-found', 'Reward not found.');
  await audit(a, 'reward.updated', rewardId, { status });
  return { ok: true };
}

/** Admin: everything a customer has done (activity timeline) plus their last login, for the customer view. */
export async function adminCustomerActivity(ctx: Ctx) {
  await requireAdmin(ctx);
  const uid = String(ctx.data?.uid ?? '');
  if (!/^[0-9a-f-]{36}$/i.test(uid)) throw new HttpError('invalid-argument', 'Invalid request.');
  const [login] = await sql`select last_sign_in_at, email_confirmed_at from auth.users where id = ${uid}`;
  const activity = await sql`select type, detail, at from customer_activity where uid = ${uid} order by at desc limit 300`;
  return {
    lastSignInAt: login?.lastSignInAt ?? null,
    emailConfirmedAt: login?.emailConfirmedAt ?? null,
    activity: activity.map((a: Row) => ({ type: a.type, detail: a.detail, at: a.at })),
  };
}
