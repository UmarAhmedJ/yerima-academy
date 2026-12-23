-- Reports whether the portal still needs its first administrator account.
-- The login screen uses this instead of cached browser data so a fresh browser
-- shows "Sign in" once an administrator exists. Run in Supabase SQL Editor.

create or replace function public.portal_setup_state()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'needsSetup', not exists (select 1 from public.user_profiles)
  )
$$;

revoke all on function public.portal_setup_state() from public;
grant execute on function public.portal_setup_state() to anon, authenticated;

notify pgrst, 'reload schema';
