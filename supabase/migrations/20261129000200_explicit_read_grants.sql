-- Newer Supabase projects no longer give the browser roles (anon, authenticated) automatic access to new tables.
-- Grant read access explicitly. Row Level Security policies still decide WHICH rows each person can see:
-- visitors see only public content, customers only their own profile, referrals and rewards, admins everything.
grant usage on schema public to anon, authenticated;

grant select on public.settings, public.packages, public.service_areas to anon, authenticated;

grant select on
  public.admins, public.staff, public.customers, public.referrals, public.rewards,
  public.leads, public.lead_history, public.bookings, public.installations,
  public.messages, public.notifications, public.audit_log
to authenticated;

grant execute on function public.is_admin() to anon, authenticated;
