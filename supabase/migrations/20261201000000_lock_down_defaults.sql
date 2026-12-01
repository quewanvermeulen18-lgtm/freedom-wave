-- Security hardening: anything added to the database in future starts out closed to the browser.
-- Supabase normally gives the browser roles (anon = visitors, authenticated = signed-in users) full access to every
-- NEW table, sequence and function. Our tables all grant access explicitly, so take that automatic access away:
-- a table someone adds later can't leak data just because a grant or policy was forgotten.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
-- Postgres also lets everyone (PUBLIC) run every new function by default; that rule is database-wide, not per schema.
alter default privileges revoke execute on functions from public;

-- Internal helper functions are only for the database itself, never callable from the website.
revoke all on function public.touch_updated_at() from public, anon, authenticated;
revoke all on function public.release_slot_on_booking_delete() from public, anon, authenticated;
