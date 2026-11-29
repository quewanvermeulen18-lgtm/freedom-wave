-- What each customer has been doing, for the admin's customer view:
-- registered, shared their link (WhatsApp / copy), link opened by someone, referral received, profile changes,
-- deletion requests. Only admins can read it. It is removed when the customer's account is deleted (POPIA).
create table public.customer_activity (
  id bigint generated always as identity primary key,
  uid uuid not null references public.customers (uid) on delete cascade,
  type text not null,
  detail jsonb not null default '{}'::jsonb,
  at timestamptz not null default now()
);
create index customer_activity_uid_at on public.customer_activity (uid, at desc);
alter table public.customer_activity enable row level security;
create policy "customer_activity: admin read" on public.customer_activity for select to authenticated using (public.is_admin());
revoke all on public.customer_activity from anon, authenticated;
grant select on public.customer_activity to authenticated;

-- Share counters shown to the admin
alter table public.customers add column share_count int not null default 0;
alter table public.customers add column last_shared_at timestamptz;
