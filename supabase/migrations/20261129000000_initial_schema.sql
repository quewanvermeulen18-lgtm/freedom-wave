-- Freedom Wave database schema (Supabase / Postgres).
--
-- Security model
--   * Row Level Security (RLS) is ON for every table.
--   * The browser can only READ what the policies below allow.
--   * Every write that touches personal information goes through the `api` Edge Function, which runs on the
--     server with full database access, validates input, rate-limits and records history.
--   * The only browser writes allowed are admin edits of website content (packages, service areas, settings,
--     staff) and the handling status of contact messages.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------------------------------------------
-- Admins
-- ---------------------------------------------------------------------------------------------------------------
create table public.admins (
  uid uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  admin boolean not null default true,
  updated_by text,
  updated_at timestamptz not null default now()
);

-- Server-only list of email addresses that may claim admin access (see docs/SETUP.md).
create table public.admin_allowlist (
  email text primary key check (email = lower(email))
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins a where a.uid = auth.uid() and a.admin);
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- Website configuration (admin editable)
-- ---------------------------------------------------------------------------------------------------------------
create table public.settings (
  id text primary key check (id in ('public', 'booking')),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table public.packages (
  id uuid primary key default gen_random_uuid(),
  package_name text not null check (length(trim(package_name)) > 0),
  speed text not null default '',
  monthly_price numeric(10, 2) check (monthly_price is null or monthly_price >= 0),
  description text not null default '',
  features text[] not null default '{}',
  active boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.service_areas (
  id uuid primary key default gen_random_uuid(),
  suburb text not null check (length(trim(suburb)) > 0),
  city text not null default '',
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  coverage_status text not null default 'coming_soon' check (coverage_status in ('available', 'limited', 'coming_soon', 'unavailable')),
  available_services text[] not null default '{}',
  published boolean not null default false,
  seo_title text not null default '',
  seo_description text not null default '',
  local_info text not null default '',
  faqs jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index service_areas_published_idx on public.service_areas (published, city, suburb);

create table public.staff (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  email text,
  phone text,
  role text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------------------------------------------
-- Customers and referral codes
-- ---------------------------------------------------------------------------------------------------------------
create sequence public.customer_number_seq start 1001;

-- No foreign key to auth.users: when a customer is deleted (POPIA) the login is removed but the de-identified
-- row is kept so historical referral statistics stay consistent.
create table public.customers (
  uid uuid primary key,
  customer_id text not null unique,
  referral_code text not null unique,
  first_name text not null,
  surname text not null,
  email text,
  phone text,
  address jsonb,
  account_status text not null default 'active' check (account_status in ('active', 'suspended', 'deletion_requested', 'deleted')),
  status_reason text,
  marketing_consent boolean not null default false,
  popia_consent_at timestamptz,
  link_visits int not null default 0,
  deletion_request jsonb,
  deleted_at timestamptz,
  deleted_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.referral_codes (
  code text primary key,
  uid uuid not null,
  customer_id text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------------------------------------------
-- Leads, referrals, rewards, bookings
-- ---------------------------------------------------------------------------------------------------------------
create sequence public.lead_number_seq start 1;
create sequence public.booking_number_seq start 1;

create table public.leads (
  lead_id text primary key,
  first_name text not null,
  surname text not null,
  email text not null,
  phone text not null,
  address jsonb not null,
  suburb_lower text,
  referred_by_customer_id text,
  referred_by_uid uuid,
  referral_code text,
  source text not null default 'website',
  package_interest text,
  lead_status text not null default 'New Lead',
  booking_status text not null default 'None',
  installation_status text not null default 'Not Started',
  marketing_consent boolean not null default false,
  popia_consent_at timestamptz,
  possible_duplicate_of text,
  same_address_as_referrer boolean not null default false,
  referral_note text,
  assigned_to uuid references public.staff (id) on delete set null,
  current_booking_id text,
  token_hash text,
  ip_hash text,
  repeat_enquiries int not null default 0,
  last_enquiry_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index leads_created_idx on public.leads (created_at desc);
create index leads_referred_by_idx on public.leads (referred_by_uid);

create table public.lead_history (
  id bigint generated always as identity primary key,
  lead_id text not null references public.leads (lead_id) on delete cascade,
  type text not null,
  from_status text,
  to_status text,
  booking_status text,
  installation_status text,
  assigned_to text,
  note text,
  by text not null,
  by_uid uuid,
  at timestamptz not null default now()
);
create index lead_history_lead_idx on public.lead_history (lead_id, at desc);

-- Hashed email / phone -> lead, for duplicate detection.
create table public.lead_index (
  key text primary key,
  lead_id text not null references public.leads (lead_id) on delete cascade
);

-- Customer-facing referral record: only the referred person's first name + surname initial and progress statuses.
create table public.referrals (
  referral_id text primary key references public.leads (lead_id) on delete cascade,
  referring_uid uuid not null,
  referring_customer_id text not null,
  referred_lead_id text not null,
  referral_code text not null,
  referred_name text not null,
  referral_status text not null,
  lead_status text not null,
  booking_status text not null,
  installation_status text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index referrals_referring_idx on public.referrals (referring_uid, created_at desc);

create table public.rewards (
  reward_id text primary key,
  customer_uid uuid not null,
  customer_id text not null,
  referral_id text not null,
  reward_type text not null,
  description text not null default '',
  reward_status text not null default 'Eligible' check (reward_status in ('Eligible', 'Approved', 'Paid', 'Rejected')),
  confirmed_by text,
  note text,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index rewards_customer_idx on public.rewards (customer_uid, created_at desc);

create table public.bookings (
  booking_id text primary key,
  lead_id text not null references public.leads (lead_id) on delete cascade,
  preferred_date text not null,
  preferred_time text not null,
  customer_notes text not null default '',
  address_confirmed boolean not null default false,
  corrected_address jsonb,
  booking_status text not null default 'Requested',
  admin_notes text not null default '',
  technician_notes text not null default '',
  referral_code text,
  previous_slots text[] not null default '{}',
  confirmed_at timestamptz,
  cancelled_at timestamptz,
  completed_at timestamptz,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index bookings_lead_idx on public.bookings (lead_id);
create index bookings_created_idx on public.bookings (created_at desc);

-- Number of active bookings per date + time slot (capacity is enforced with row locks).
create table public.slot_counts (
  key text primary key,
  date text not null,
  time text not null,
  count int not null default 0 check (count >= 0)
);
create index slot_counts_date_idx on public.slot_counts (date);

-- Releasing a slot whenever an active booking row disappears (lead deleted, data retention, ...).
create or replace function public.release_slot_on_booking_delete() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.booking_status in ('Requested', 'Confirmed', 'Rescheduled') then
    update public.slot_counts set count = greatest(count - 1, 0)
      where key = old.preferred_date || '_' || replace(old.preferred_time, ':', '');
  end if;
  return old;
end $$;
create trigger bookings_release_slot after delete on public.bookings
  for each row execute function public.release_slot_on_booking_delete();

create table public.installations (
  installation_id text primary key references public.leads (lead_id) on delete cascade,
  lead_id text not null,
  installation_status text not null,
  updated_by text,
  completed_at timestamptz,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------------------------------------------
-- Messages, notifications, audit log, rate limits
-- ---------------------------------------------------------------------------------------------------------------
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone text,
  message text not null,
  status text not null default 'new' check (status in ('new', 'in_progress', 'handled')),
  handled_by text,
  handled_at timestamptz,
  popia_consent_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  event text not null,
  audience text not null,
  refs jsonb not null default '{}'::jsonb,
  summary text not null,
  status text not null default 'queued',
  reason text,
  deliveries jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);
create index notifications_created_idx on public.notifications (created_at desc);

create table public.audit_log (
  id bigint generated always as identity primary key,
  action text not null,
  target text not null,
  details jsonb not null default '{}'::jsonb,
  by text not null,
  by_uid uuid,
  at timestamptz not null default now()
);

create table public.rate_limits (
  key text primary key,
  count int not null,
  window_start timestamptz not null,
  expires_at timestamptz not null
);

-- ---------------------------------------------------------------------------------------------------------------
-- updated_at maintenance for admin-edited tables
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;
create trigger packages_touch before update on public.packages for each row execute function public.touch_updated_at();
create trigger service_areas_touch before update on public.service_areas for each row execute function public.touch_updated_at();
create trigger settings_touch before update on public.settings for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------------------------------------------
alter table public.admins enable row level security;
alter table public.admin_allowlist enable row level security;
alter table public.settings enable row level security;
alter table public.packages enable row level security;
alter table public.service_areas enable row level security;
alter table public.staff enable row level security;
alter table public.customers enable row level security;
alter table public.referral_codes enable row level security;
alter table public.leads enable row level security;
alter table public.lead_history enable row level security;
alter table public.lead_index enable row level security;
alter table public.referrals enable row level security;
alter table public.rewards enable row level security;
alter table public.bookings enable row level security;
alter table public.slot_counts enable row level security;
alter table public.installations enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_log enable row level security;
alter table public.rate_limits enable row level security;

-- Browsers never write directly, except where a policy below allows it.
revoke insert, update, delete, truncate on all tables in schema public from anon, authenticated;
-- Internal tables are not readable from the browser at all (no policies = no access).
revoke all on public.admin_allowlist, public.lead_index, public.slot_counts, public.rate_limits, public.referral_codes from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

-- Public website content
create policy "settings: public read" on public.settings for select using (true);
create policy "settings: admin write" on public.settings for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant insert, update on public.settings to authenticated;

create policy "packages: read active" on public.packages for select using (active or public.is_admin());
create policy "packages: admin write" on public.packages for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant insert, update, delete on public.packages to authenticated;

create policy "areas: read published" on public.service_areas for select using (published or public.is_admin());
create policy "areas: admin write" on public.service_areas for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant insert, update, delete on public.service_areas to authenticated;

create policy "staff: admin" on public.staff for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant insert, update, delete on public.staff to authenticated;

-- Customers: own profile or admin. Profiles are only changed by the server.
create policy "customers: self or admin" on public.customers for select to authenticated using (uid = auth.uid() or public.is_admin());

-- Referrals and rewards: only the referring customer (or an admin).
create policy "referrals: owner or admin" on public.referrals for select to authenticated using (referring_uid = auth.uid() or public.is_admin());
create policy "rewards: owner or admin" on public.rewards for select to authenticated using (customer_uid = auth.uid() or public.is_admin());

-- Operations: admin read only
create policy "admins: admin read" on public.admins for select to authenticated using (public.is_admin() or uid = auth.uid());
create policy "leads: admin read" on public.leads for select to authenticated using (public.is_admin());
create policy "lead_history: admin read" on public.lead_history for select to authenticated using (public.is_admin());
create policy "bookings: admin read" on public.bookings for select to authenticated using (public.is_admin());
create policy "installations: admin read" on public.installations for select to authenticated using (public.is_admin());
create policy "notifications: admin read" on public.notifications for select to authenticated using (public.is_admin());
create policy "audit: admin read" on public.audit_log for select to authenticated using (public.is_admin());

-- Messages: admins can read and change only the handling status.
create policy "messages: admin read" on public.messages for select to authenticated using (public.is_admin());
create policy "messages: admin handle" on public.messages for update to authenticated using (public.is_admin()) with check (public.is_admin());
grant update (status, handled_by, handled_at) on public.messages to authenticated;

-- Default rows so the site works before an admin saves settings.
insert into public.settings (id, data) values ('public', '{}'::jsonb), ('booking', '{}'::jsonb) on conflict do nothing;

-- ---------------------------------------------------------------------------------------------------------------
-- POPIA data retention: runs daily. Deletes leads that never converted once older than the retention period set in
-- Admin > Settings (default 24 months), and clears expired rate-limit records.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.run_data_retention() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  months int;
  deleted int;
  cleared int;
begin
  select greatest(1, coalesce((data #>> '{legal,leadRetentionMonths}')::int, 24)) into months from public.settings where id = 'public';
  months := coalesce(months, 24);
  with gone as (
    delete from public.leads
     where created_at < now() - make_interval(months => months)
       and lead_status in ('New Lead', 'Contacted', 'Interested', 'Interested - No Booking Yet', 'Not Interested', 'Unreachable')
       and installation_status <> 'Installed'
    returning 1)
  select count(*) into deleted from gone;
  with gone as (delete from public.rate_limits where expires_at < now() returning 1)
  select count(*) into cleared from gone;
  return jsonb_build_object('deletedLeads', deleted, 'clearedRateLimits', cleared, 'retentionMonths', months);
end $$;
revoke all on function public.run_data_retention() from public, anon, authenticated;
