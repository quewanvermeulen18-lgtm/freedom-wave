/**
 * Row Level Security tests: what a browser can and cannot read or change directly in the database.
 * Run against the local Supabase stack: `npm run db:start`, then `npm run test:rls`.
 */
import { execFileSync } from 'node:child_process';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const status = JSON.parse(execFileSync('npx', ['supabase', 'status', '-o', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).replace(/^[^{]*/, ''));
const URL: string = status.API_URL;
const ANON: string = status.ANON_KEY;
const SERVICE: string = status.SERVICE_ROLE_KEY;
const db = new pg.Client({ connectionString: status.DB_URL });

const anon = createClient(URL, ANON, { auth: { persistSession: false } });
const service = createClient(URL, SERVICE, { auth: { persistSession: false } });
let alice: SupabaseClient; // customer
let bob: SupabaseClient; // another customer
let boss: SupabaseClient; // administrator
const ids: Record<string, string> = {};

async function user(email: string) {
  const { data, error } = await service.auth.admin.createUser({ email, password: 'Secret123', email_confirm: true });
  if (error) throw error;
  const c = createClient(URL, ANON, { auth: { persistSession: false } });
  const s = await c.auth.signInWithPassword({ email, password: 'Secret123' });
  if (s.error) throw s.error;
  ids[email] = data.user.id;
  return c;
}

const PRIVATE_TABLES = ['leads', 'lead_history', 'bookings', 'installations', 'messages', 'notifications', 'audit_log', 'staff', 'customer_activity'];
const INTERNAL_TABLES = ['rate_limits', 'slot_counts', 'lead_index', 'referral_codes', 'admin_allowlist'];

beforeAll(async () => {
  await db.connect();
  await db.query(`truncate admins, admin_allowlist, packages, service_areas, staff, customers, referral_codes, leads, lead_history, lead_index,
    referrals, rewards, bookings, slot_counts, installations, messages, notifications, audit_log, rate_limits restart identity cascade`);
  await db.query('delete from auth.users');
  alice = await user('alice@test.co.za');
  bob = await user('bob@test.co.za');
  boss = await user('boss@test.co.za');
  const a = ids['alice@test.co.za'];
  const b = ids['bob@test.co.za'];
  await db.query(`insert into admins (uid, email) values ($1, 'boss@test.co.za')`, [ids['boss@test.co.za']]);
  await db.query(`insert into customers (uid, customer_id, referral_code, first_name, surname, email, phone) values
    ($1, 'FW-0001001', 'FWAVE1001', 'Alice', 'A', 'alice@test.co.za', '+27821112222'),
    ($2, 'FW-0001002', 'FWAVE1002', 'Bob', 'B', 'bob@test.co.za', '+27821113333')`, [a, b]);
  await db.query(`insert into leads (lead_id, first_name, surname, email, phone, address, referred_by_uid, referred_by_customer_id)
    values ('FWL-000001', 'Lerato', 'N', 'lerato@test.co.za', '+27721234567', '{}', $1, 'FW-0001001')`, [a]);
  await db.query(`insert into referrals (referral_id, referring_uid, referring_customer_id, referred_lead_id, referral_code, referred_name,
    referral_status, lead_status, booking_status, installation_status)
    values ('FWL-000001', $1, 'FW-0001001', 'FWL-000001', 'FWAVE1001', 'Lerato N.', 'Enquiry Received', 'New Lead', 'None', 'Not Started')`, [a]);
  await db.query(`insert into rewards (reward_id, customer_uid, customer_id, referral_id, reward_type) values ('FWL-000001', $1, 'FW-0001001', 'FWL-000001', 'Credit')`, [a]);
  await db.query(`insert into packages (package_name, active) values ('Live', true), ('Draft', false)`);
  await db.query(`insert into service_areas (suburb, city, slug, published) values ('Florida', 'Roodepoort', 'internet-in-florida', true), ('Hidden', 'X', 'internet-in-hidden', false)`);
  await db.query(`insert into messages (name, email, message) values ('Sipho', 'sipho@test.co.za', 'Hello there, do you cover us?')`);
});

afterAll(async () => {
  await db.end();
});

describe('visitors (not logged in)', () => {
  it('can read public website settings, active packages and published areas only', async () => {
    expect((await anon.from('settings').select('id')).data?.length).toBe(2);
    expect((await anon.from('packages').select('package_name')).data).toEqual([{ package_name: 'Live' }]);
    expect((await anon.from('service_areas').select('slug')).data).toEqual([{ slug: 'internet-in-florida' }]);
  });

  it('cannot read any personal or internal data', async () => {
    for (const t of [...PRIVATE_TABLES, 'customers', 'referrals', 'rewards', 'admins']) {
      const { data } = await anon.from(t).select('*');
      expect(data ?? [], t).toEqual([]);
    }
    for (const t of INTERNAL_TABLES) {
      const { data, error } = await anon.from(t).select('*');
      expect(error, t).not.toBeNull();
      expect(data, t).toBeNull();
    }
  });

  it('cannot write anything directly', async () => {
    expect((await anon.from('leads').insert({ lead_id: 'FWL-999999', first_name: 'X', surname: 'Y', email: 'x@y.z', phone: '1', address: {} })).error).not.toBeNull();
    expect((await anon.from('messages').insert({ name: 'X', email: 'x@y.z', message: 'spam spam spam' })).error).not.toBeNull();
    expect((await anon.from('packages').insert({ package_name: 'Hack', active: true })).error).not.toBeNull();
    expect((await anon.from('settings').upsert({ id: 'public', data: { businessName: 'Hacked' } })).error).not.toBeNull();
  });
});

describe('customers', () => {
  it('see only their own profile', async () => {
    const { data } = await alice.from('customers').select('customer_id');
    expect(data).toEqual([{ customer_id: 'FW-0001001' }]);
  });

  it('see only their own referrals and rewards', async () => {
    expect((await alice.from('referrals').select('referred_name')).data).toEqual([{ referred_name: 'Lerato N.' }]);
    expect((await bob.from('referrals').select('*')).data).toEqual([]);
    expect((await alice.from('rewards').select('reward_id')).data?.length).toBe(1);
    expect((await bob.from('rewards').select('*')).data).toEqual([]);
  });

  it('cannot read leads, bookings, messages or other operational data', async () => {
    for (const t of PRIVATE_TABLES) expect((await alice.from(t).select('*')).data ?? [], t).toEqual([]);
    expect((await alice.from('admins').select('*')).data).toEqual([]);
  });

  it('cannot change their own profile, referral code or status directly', async () => {
    await alice.from('customers').update({ referral_code: 'FWAVE1', account_status: 'active' }).eq('uid', ids['alice@test.co.za']);
    const { rows } = await db.query('select referral_code from customers where uid = $1', [ids['alice@test.co.za']]);
    expect(rows[0].referral_code).toBe('FWAVE1001');
  });

  it('cannot make themselves an administrator or edit website content', async () => {
    expect((await alice.from('admins').insert({ uid: ids['alice@test.co.za'], email: 'alice@test.co.za' })).error).not.toBeNull();
    expect((await alice.from('packages').insert({ package_name: 'Hack', active: true })).error).not.toBeNull();
    expect((await alice.rpc('is_admin')).data).toBe(false);
    expect((await alice.from('rewards').update({ reward_status: 'Paid' }).eq('reward_id', 'FWL-000001')).error).not.toBeNull();
  });
});

describe('administrators', () => {
  it('can read leads, customers and messages', async () => {
    expect((await boss.rpc('is_admin')).data).toBe(true);
    expect((await boss.from('leads').select('lead_id')).data).toEqual([{ lead_id: 'FWL-000001' }]);
    expect((await boss.from('customers').select('uid')).data?.length).toBe(2);
    expect((await boss.from('messages').select('name')).data).toEqual([{ name: 'Sipho' }]);
  });

  it('can edit website content', async () => {
    expect((await boss.from('packages').insert({ package_name: 'New', active: true })).error).toBeNull();
    expect((await boss.from('settings').upsert({ id: 'public', data: { businessName: 'Freedom Wave' } })).error).toBeNull();
    expect((await boss.from('staff').insert({ name: 'Tech One' })).error).toBeNull();
  });

  it('can only change the handling status of a contact message, not its content', async () => {
    const { data } = await boss.from('messages').select('id').single();
    expect((await boss.from('messages').update({ status: 'handled', handled_by: 'boss@test.co.za' }).eq('id', data!.id)).error).toBeNull();
    expect((await boss.from('messages').update({ message: 'changed' }).eq('id', data!.id)).error).not.toBeNull();
  });

  it('cannot change leads directly (only through the server API, which records history)', async () => {
    expect((await boss.from('leads').update({ lead_status: 'Installed' }).eq('lead_id', 'FWL-000001')).error).not.toBeNull();
    expect((await boss.from('rewards').insert({ reward_id: 'X', customer_uid: ids['alice@test.co.za'], customer_id: 'FW-0001001', referral_id: 'X', reward_type: 'Cash' })).error).not.toBeNull();
  });
});

describe('database-wide safety', () => {
  it('has Row Level Security switched on for every table', async () => {
    const { rows } = await db.query(`select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity`);
    expect(rows.map((r) => r.relname)).toEqual([]);
  });

  it('gives the browser no automatic access to tables or functions added later', async () => {
    await db.query('create table public.zz_later (id int primary key, secret text)');
    await db.query(`create function public.zz_later_fn() returns int language sql as 'select 1'`);
    try {
      for (const role of ['anon', 'authenticated']) {
        const { rows } = await db.query(
          `select has_table_privilege($1, 'public.zz_later', 'select, insert, update, delete') as tbl,
                  has_function_privilege($1, 'public.zz_later_fn()', 'execute') as fn`,
          [role],
        );
        expect(rows[0], role).toEqual({ tbl: false, fn: false });
      }
    } finally {
      await db.query('drop table public.zz_later; drop function public.zz_later_fn()');
    }
  });

  it('does not let the browser run internal database functions', async () => {
    expect((await alice.rpc('run_data_retention')).error).not.toBeNull();
    expect((await anon.rpc('run_data_retention')).error).not.toBeNull();
  });
});
