import postgres from 'npm:postgres@3.4.7';
import { DEFAULT_BOOKING_SETTINGS, DEFAULT_SITE_SETTINGS, mergeSettings, type BookingSettings, type SiteSettings } from '../_shared/settings.ts';
import type { BookingStatus, InstallationStatus, LeadStatus, ReferralStatus } from '../_shared/domain.ts';

// ------------------------------------------------------------------------------------------------
// Configuration (Edge Function secrets). SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SUPABASE_DB_URL are
// provided automatically by Supabase. The others are set in Dashboard > Edge Functions > Secrets.
// ------------------------------------------------------------------------------------------------
export const env = {
  supabaseUrl: (Deno.env.get('SUPABASE_URL') ?? '').replace(/\/$/, ''),
  serviceKey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  dbUrl: Deno.env.get('SUPABASE_DB_URL') ?? '',
  /** Comma-separated emails allowed to claim admin access (also see the admin_allowlist table). */
  adminEmails: () => (Deno.env.get('ADMIN_EMAILS') ?? '').split(/[,;\s]+/).map((e) => e.trim().toLowerCase()).filter(Boolean),
  /** Random string used to hash visitor IP addresses for rate limiting. No raw IPs are stored. */
  ipSalt: Deno.env.get('IP_HASH_SALT') ?? 'change-me',
  /** Website addresses allowed to call this API from a browser (comma-separated). Empty = any. */
  allowedOrigins: (Deno.env.get('ALLOWED_ORIGINS') ?? '').split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean),
};

/**
 * Direct Postgres connection (server only, bypasses RLS). Column names are converted between
 * snake_case (database) and camelCase (code) automatically.
 */
export const sql = postgres(env.dbUrl, { transform: postgres.camel, prepare: false, max: 3, idle_timeout: 20 });
// deno-lint-ignore no-explicit-any
export type Tx = any;
/** Marks a value to be stored in a JSON (jsonb) column. */
export const asJson = (v: unknown) => sql.json(v as postgres.JSONValue);
// deno-lint-ignore no-explicit-any
export type Row = Record<string, any>;

// ------------------------------------------------------------------------------------------------
// Errors (same codes as before so the website and tests can show friendly messages)
// ------------------------------------------------------------------------------------------------
const STATUS: Record<string, number> = {
  'invalid-argument': 400,
  'failed-precondition': 400,
  unauthenticated: 401,
  'permission-denied': 403,
  'not-found': 404,
  'already-exists': 409,
  'resource-exhausted': 429,
  internal: 500,
};

export class HttpError extends Error {
  constructor(public code: keyof typeof STATUS, message: string) {
    super(message);
  }
  get httpStatus() {
    return STATUS[this.code] ?? 500;
  }
  get status() {
    return this.code.toUpperCase().replace(/-/g, '_');
  }
}

// ------------------------------------------------------------------------------------------------
// Request context
// ------------------------------------------------------------------------------------------------
export interface Caller {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  metadata: Record<string, unknown>;
}

export interface Ctx {
  data: Row;
  ipHash: string;
  caller: Caller | null;
}

export async function sha256(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function ipHashOf(req: Request): Promise<string> {
  const fwd = req.headers.get('x-forwarded-for') ?? req.headers.get('x-real-ip') ?? 'unknown';
  return (await sha256(`${env.ipSalt}:${fwd.split(',')[0].trim()}`)).slice(0, 32);
}

/** Verifies the visitor's login token with Supabase Auth. Returns null for anonymous visitors. */
export async function callerOf(req: Request): Promise<Caller | null> {
  const auth = req.headers.get('authorization') ?? '';
  const token = auth.replace(/^Bearer\s+/i, '');
  // Publishable/anon keys are not user sessions.
  if (!token || token.startsWith('sb_') || !token.includes('.')) return null;
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (payload.role !== 'authenticated') return null;
  } catch {
    return null;
  }
  const res = await fetch(`${env.supabaseUrl}/auth/v1/user`, { headers: { authorization: `Bearer ${token}`, apikey: env.serviceKey } });
  if (!res.ok) return null;
  const u = await res.json();
  if (!u?.id) return null;
  return { uid: u.id, email: u.email ? String(u.email).toLowerCase() : null, emailVerified: Boolean(u.email_confirmed_at), metadata: u.user_metadata ?? {} };
}

export function requireAuth(ctx: Ctx): Caller {
  if (!ctx.caller) throw new HttpError('unauthenticated', 'Please log in first.');
  return ctx.caller;
}

export async function isAdminUid(uid: string): Promise<boolean> {
  const [r] = await sql`select admin from admins where uid = ${uid}`;
  return r?.admin === true;
}

export async function requireAdmin(ctx: Ctx): Promise<Caller> {
  const c = requireAuth(ctx);
  if (!c.emailVerified || !(await isAdminUid(c.uid))) throw new HttpError('permission-denied', 'Administrator access is required.');
  return c;
}

/** Calls the Supabase Auth admin API (server only). */
export async function authAdmin(path: string, init: RequestInit = {}) {
  const res = await fetch(`${env.supabaseUrl}/auth/v1/admin/${path}`, {
    ...init,
    headers: { authorization: `Bearer ${env.serviceKey}`, apikey: env.serviceKey, 'content-type': 'application/json', ...(init.headers ?? {}) },
  });
  if (!res.ok && res.status !== 404) throw new Error(`Auth admin ${path} failed: ${res.status} ${await res.text()}`);
  return res;
}

// ------------------------------------------------------------------------------------------------
// Abuse protection
// ------------------------------------------------------------------------------------------------

/** Fixed-window rate limiter. Throws resource-exhausted when `max` calls were made within `windowSeconds`. */
export async function rateLimit(key: string, max: number, windowSeconds: number): Promise<void> {
  const k = (await sha256(key)).slice(0, 40);
  const [r] = await sql`
    insert into rate_limits (key, count, window_start, expires_at)
    values (${k}, 1, now(), now() + make_interval(secs => ${windowSeconds * 2}))
    on conflict (key) do update set
      count = case when rate_limits.window_start < now() - make_interval(secs => ${windowSeconds}) then 1 else rate_limits.count + 1 end,
      window_start = case when rate_limits.window_start < now() - make_interval(secs => ${windowSeconds}) then now() else rate_limits.window_start end,
      expires_at = case when rate_limits.window_start < now() - make_interval(secs => ${windowSeconds}) then now() + make_interval(secs => ${windowSeconds * 2}) else rate_limits.expires_at end
    returning count`;
  if (r.count > max) throw new HttpError('resource-exhausted', 'Too many attempts. Please wait a few minutes and try again.');
}

/** Basic bot checks for public forms: hidden honeypot field must be empty and the form can't be filled in impossibly fast. */
export function assertHuman(data: { hp?: unknown; elapsedMs?: unknown }) {
  if (typeof data.hp === 'string' && data.hp.trim() !== '') throw new HttpError('invalid-argument', 'Submission rejected.');
  if (typeof data.elapsedMs === 'number' && data.elapsedMs < 2500) throw new HttpError('invalid-argument', 'Submission rejected. Please try again.');
}

export function firstErrorMessage(errors: Record<string, string | undefined>): string {
  return Object.values(errors).find(Boolean) ?? 'Please check the form and try again.';
}

export function randomToken(bytes = 24): string {
  const b = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// ------------------------------------------------------------------------------------------------
// Settings
// ------------------------------------------------------------------------------------------------
export async function getSiteSettings(tx: Tx = sql): Promise<SiteSettings> {
  const [r] = await tx`select data from settings where id = 'public'`;
  return mergeSettings(DEFAULT_SITE_SETTINGS, r?.data);
}
export async function getBookingSettings(tx: Tx = sql): Promise<BookingSettings> {
  const [r] = await tx`select data from settings where id = 'booking'`;
  return mergeSettings(DEFAULT_BOOKING_SETTINGS, r?.data);
}

// ------------------------------------------------------------------------------------------------
// Notifications (outbox). See docs/NOTIFICATIONS.md.
// ------------------------------------------------------------------------------------------------
export type NotificationEvent =
  | 'lead.created'
  | 'booking.requested'
  | 'booking.confirmed'
  | 'booking.rescheduled'
  | 'booking.cancelled'
  | 'test.completed'
  | 'installation.completed'
  | 'contact.message'
  | 'account.deletion_requested';

export interface NotificationRecord {
  event: NotificationEvent;
  audience: 'admin' | 'customer';
  /** References only, never full personal data. Providers look up what they need. */
  refs: { leadId?: string; bookingId?: string; uid?: string; messageId?: string };
  summary: string;
}

export interface ChannelProvider {
  name: 'email' | 'sms' | 'whatsapp';
  isConfigured(): boolean;
  send(n: NotificationRecord & { id: string }): Promise<void>;
}

/** Register real providers here once credentials are available (e.g. WhatsApp Cloud API, SMS gateway, email). */
export const providers: ChannelProvider[] = [];

/**
 * Records the event and hands it to every configured provider. With no provider configured the record is marked
 * "skipped" with the reason, so nothing ever pretends to have been sent.
 */
export async function queueNotification(n: NotificationRecord): Promise<void> {
  const [row] = await sql`insert into notifications ${sql({ event: n.event, audience: n.audience, refs: asJson(n.refs), summary: n.summary, status: 'queued' })} returning id`;
  const active = providers.filter((p) => p.isConfigured());
  if (!active.length) {
    await sql`update notifications set status = 'skipped', reason = 'No messaging provider configured', processed_at = now() where id = ${row.id}`;
    return;
  }
  const deliveries: Record<string, string> = {};
  for (const p of active) {
    try {
      await p.send({ ...n, id: row.id });
      deliveries[p.name] = 'sent';
    } catch (err) {
      console.error('Notification failed', p.name, row.id, String(err));
      deliveries[p.name] = 'failed';
    }
  }
  const status = Object.values(deliveries).every((v) => v === 'sent') ? 'sent' : 'failed';
  await sql`update notifications set status = ${status}, deliveries = ${asJson(deliveries)}, processed_at = now() where id = ${row.id}`;
}

/** Records something a customer did (shown to admins in the customer view). Never blocks the main action. */
export async function logActivity(uid: string, type: string, detail: Record<string, unknown> = {}) {
  try {
    await sql`insert into customer_activity ${sql({ uid, type, detail: asJson(detail) })}`;
  } catch (e) {
    console.error('activity log failed', type, e);
  }
}

export async function audit(actor: Caller, action: string, target: string, details: Record<string, unknown> = {}) {
  await sql`insert into audit_log ${sql({ action, target, details: asJson(details), by: actor.email ?? actor.uid, byUid: actor.uid })}`;
}

// ------------------------------------------------------------------------------------------------
// Lead workflow
// ------------------------------------------------------------------------------------------------
export interface Actor {
  uid: string;
  email: string;
}
export const actorOf = (c: Caller): Actor => ({ uid: c.uid, email: c.email ?? c.uid });

export function referralStatusFor(lead: { leadStatus: LeadStatus; bookingStatus: BookingStatus; installationStatus: InstallationStatus }): ReferralStatus {
  if (lead.installationStatus === 'Installed') return 'Installed';
  if (lead.leadStatus === 'Not Interested' || lead.leadStatus === 'Unreachable' || lead.installationStatus === 'Cancelled') return 'Not Converted';
  if (lead.bookingStatus === 'Completed') return 'Test Completed';
  if (['Requested', 'Confirmed', 'Rescheduled'].includes(lead.bookingStatus)) return 'Test Booked';
  return 'Enquiry Received';
}

function installationFor(status: LeadStatus): InstallationStatus | undefined {
  if (status === 'Installation Pending') return 'Pending';
  if (status === 'Installed') return 'Installed';
  return undefined;
}

export interface LeadChange {
  leadStatus?: LeadStatus;
  bookingStatus?: BookingStatus;
  installationStatus?: InstallationStatus;
  currentBookingId?: string | null;
  assignedTo?: string | null;
  note?: string | null;
  historyType?: string;
}

/**
 * The single place where a lead's workflow state changes. Inside the caller's transaction it updates the lead,
 * writes a timestamped history entry naming who made the change, keeps the customer-facing referral record in sync,
 * maintains the installation record, and makes a referral reward eligible ONLY once an administrator marks the
 * installation as completed. Returns notification events to queue after the transaction commits.
 */
export async function applyLeadChange(tx: Tx, leadId: string, change: LeadChange, actor: Actor | 'website'): Promise<{ lead: Row; events: NotificationEvent[] }> {
  const [before] = await tx`select * from leads where lead_id = ${leadId} for update`;
  if (!before) throw new HttpError('not-found', 'Lead not found.');
  const settings = await getSiteSettings(tx);

  const next = {
    leadStatus: (change.leadStatus ?? before.leadStatus) as LeadStatus,
    bookingStatus: (change.bookingStatus ?? before.bookingStatus) as BookingStatus,
    installationStatus: (change.installationStatus ?? before.installationStatus) as InstallationStatus,
  };
  if (change.leadStatus && !change.installationStatus) {
    const inst = installationFor(change.leadStatus);
    if (inst) next.installationStatus = inst;
  }
  const events: NotificationEvent[] = [];
  const by = actor === 'website' ? 'website' : actor.email;

  const update: Row = { ...next, updatedAt: new Date() };
  if (change.currentBookingId !== undefined) update.currentBookingId = change.currentBookingId;
  if (change.assignedTo !== undefined) update.assignedTo = change.assignedTo;
  await tx`update leads set ${tx(update)} where lead_id = ${leadId}`;

  const statusChanged = next.leadStatus !== before.leadStatus;
  if (statusChanged || change.note || change.assignedTo !== undefined || next.bookingStatus !== before.bookingStatus || next.installationStatus !== before.installationStatus) {
    await tx`insert into lead_history ${tx({
      leadId,
      type: change.historyType ?? (statusChanged ? 'status' : change.note ? 'note' : 'update'),
      fromStatus: before.leadStatus,
      toStatus: next.leadStatus,
      bookingStatus: next.bookingStatus,
      installationStatus: next.installationStatus,
      assignedTo: change.assignedTo ?? null,
      note: change.note ?? null,
      by,
      byUid: actor === 'website' ? null : actor.uid,
    })}`;
  }

  if (next.installationStatus !== before.installationStatus && next.installationStatus !== 'Not Started') {
    const installed = next.installationStatus === 'Installed';
    await tx`
      insert into installations (installation_id, lead_id, installation_status, updated_by, completed_at, updated_at)
      values (${leadId}, ${leadId}, ${next.installationStatus}, ${by}, ${installed ? new Date() : null}, now())
      on conflict (installation_id) do update set
        installation_status = excluded.installation_status, updated_by = excluded.updated_by, updated_at = now(),
        completed_at = coalesce(excluded.completed_at, installations.completed_at)`;
    if (installed) events.push('installation.completed');
  }

  if (before.referredByUid) {
    await tx`update referrals set ${tx({ ...next, referralStatus: referralStatusFor(next), updatedAt: new Date() })} where referral_id = ${leadId}`;
    // Rewards only become eligible when an admin confirms the installation.
    if (next.installationStatus === 'Installed' && before.installationStatus !== 'Installed' && settings.referral.rewardsEnabled) {
      await tx`insert into rewards ${tx({
        rewardId: leadId,
        customerUid: before.referredByUid,
        customerId: before.referredByCustomerId,
        referralId: leadId,
        rewardType: settings.referral.rewardType || 'Referral reward',
        description: settings.referral.rewardDescription || '',
        rewardStatus: 'Eligible',
        confirmedBy: by,
      })} on conflict (reward_id) do nothing`;
    }
  }
  return { lead: { ...before, ...next }, events };
}
