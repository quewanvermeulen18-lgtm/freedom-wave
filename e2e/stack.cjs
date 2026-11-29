/**
 * Helpers for the end-to-end tests against the local Supabase stack (`npm run db:start`).
 * All values are local demo values; nothing here touches a real project.
 */
const { Client } = require('pg');

const API = process.env.SUPABASE_URL || 'http://127.0.0.1:54321';
const FN = (process.env.E2E_FUNCTIONS_URL || `${API}/functions/v1`).replace(/\/$/, '');
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const ANON_KEY = process.env.SUPABASE_ANON_KEY;
const DB_URL = process.env.SUPABASE_DB_URL || 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
exports.API = API;
exports.ANON_KEY = ANON_KEY;

async function j(r) { const t = await r.text(); try { return JSON.parse(t); } catch { return t; } }
const admin = (path, init = {}) =>
  fetch(`${API}/auth/v1/admin/${path}`, { ...init, headers: { apikey: SERVICE_KEY, authorization: `Bearer ${SERVICE_KEY}`, 'content-type': 'application/json' } }).then(j);

async function sql(text, params = []) {
  const c = new Client({ connectionString: DB_URL });
  await c.connect();
  try {
    return (await c.query(text, params)).rows;
  } finally {
    await c.end();
  }
}
exports.sql = sql;

const camel = (row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase()), v]));

// path -> [table, primary key]
const TABLES = {
  leads: ['leads', 'lead_id'], referrals: ['referrals', 'referral_id'], users: ['customers', 'uid'], customers: ['customers', 'uid'],
  rewards: ['rewards', 'reward_id'], installations: ['installations', 'installation_id'], notifications: ['notifications', 'id'],
  slotCounts: ['slot_counts', 'key'], bookings: ['bookings', 'booking_id'], messages: ['messages', 'id'],
};

/** Reads one record, e.g. get('leads/FWL-000001'), get('settings/booking'), get('slotCounts/2026-12-01_0800'). */
exports.get = async (path) => {
  const [name, id] = path.split('/');
  if (name === 'settings') return (await sql('select data from settings where id = $1', [id]))[0]?.data ?? null;
  const [table, pk] = TABLES[name];
  const row = (await sql(`select * from ${table} where ${pk} = $1`, [id]))[0];
  return row ? { id: row[pk], ...camel(row) } : null;
};

/** Lists records, e.g. list('leads') or list('leads/FWL-000001/history'). */
exports.list = async (path) => {
  const parts = path.split('/');
  if (parts.length === 3 && parts[2] === 'history') return (await sql('select * from lead_history where lead_id = $1 order by at', [parts[1]])).map(camel);
  const [table, pk] = TABLES[parts[0]];
  return (await sql(`select * from ${table} order by 1`)).map((r) => ({ id: r[pk], ...camel(r) }));
};

/** A customer's activity timeline, newest first. */
exports.listActivity = async (uid) => (await sql('select * from customer_activity where uid = $1 order by at desc', [uid])).map(camel);

/** Upserts a website-content row directly (test setup). */
exports.putArea = (a) =>
  sql(
    `insert into service_areas (suburb, city, slug, coverage_status, available_services, published, local_info, faqs)
     values ($1, $2, $3, $4, $5, $6, $7, '[]') on conflict (slug) do update set published = excluded.published`,
    [a.suburb, a.city, a.slug, a.coverageStatus, a.availableServices, a.published, a.localInfo],
  );

/** Empties every table and removes all logins (between test suites). */
exports.reset = async () => {
  await sql(`truncate admins, admin_allowlist, packages, service_areas, staff, customers, referral_codes, leads, lead_history, lead_index,
    referrals, rewards, bookings, slot_counts, installations, messages, notifications, audit_log, rate_limits restart identity cascade`);
  await sql(`update settings set data = '{}'::jsonb`);
  for (const s of ['customer_number_seq', 'lead_number_seq', 'booking_number_seq']) await sql(`select setval('${s}', ${s === 'customer_number_seq' ? 1001 : 1}, false)`);
  await sql('delete from auth.users');
};

/** Creates a login. `confirmed` = email address already confirmed. */
exports.signUp = async (email, password = 'Secret123', confirmed = false, metadata = {}) => {
  const u = await admin('users', { method: 'POST', body: JSON.stringify({ email, password, email_confirm: confirmed, user_metadata: metadata }) });
  return { localId: u.id, ...u };
};

exports.signIn = async (email, password = 'Secret123') => {
  const r = await j(await fetch(`${API}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: ANON_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) }));
  return { idToken: r.access_token, localId: r.user?.id, ...r };
};

/** Calls a server API action. Returns { result } or { error: { status, message } }. */
exports.call = async (name, data, idToken) =>
  j(await fetch(`${FN}/api/${name}`, { method: 'POST', headers: { 'content-type': 'application/json', apikey: ANON_KEY, authorization: `Bearer ${idToken || ANON_KEY}` }, body: JSON.stringify({ data }) }));

/** A confirmed customer with a profile (customer ID + referral code). */
exports.makeCustomer = async (email, first = 'Thandi') => {
  const u = await exports.signUp(email, 'Secret123', true);
  const s = await exports.signIn(email);
  const r = await exports.call('completeRegistration', { firstName: first, surname: 'Mokoena', phone: '0821112222', street: '1 Test St', suburb: 'Florida', city: 'Roodepoort', postalCode: '1709', popiaConsent: true }, s.idToken);
  if (!r.result) throw new Error('completeRegistration failed: ' + JSON.stringify(r));
  return { uid: u.localId, idToken: s.idToken, ...r.result };
};

/** Latest email sent to an address by the local mail catcher (Mailpit). */
exports.latestEmail = async (to) => {
  const MAIL = process.env.MAILPIT_URL || 'http://127.0.0.1:54324';
  for (let i = 0; i < 20; i++) {
    const list = await j(await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`));
    const m = list.messages?.[0];
    if (m) return j(await fetch(`${MAIL}/api/v1/message/${m.ID}`));
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('No email for ' + to);
};
