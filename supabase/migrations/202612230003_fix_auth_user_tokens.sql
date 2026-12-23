-- Fixes "Database error querying schema" when signing in.
-- Accounts created by SQL (auth.users insert) had NULL GoTrue token columns;
-- the auth server scans those into plain strings. This fills them with '' for
-- existing rows, and _auth_insert_account keeps doing the same for new accounts.
-- Run once in Supabase Dashboard -> SQL Editor -> New query -> paste -> Run.

create or replace function public._auth_normalize_user_tokens(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_col text;
begin
  foreach v_col in array array[
    'confirmation_token',
    'recovery_token',
    'email_change_token_new',
    'email_change',
    'email_change_token_current',
    'email_change_token',
    'phone_change',
    'phone_change_token',
    'reauthentication_token'
  ] loop
    if exists (
      select 1
      from pg_catalog.pg_attribute a
      join pg_catalog.pg_class c on c.oid = a.attrelid
      join pg_catalog.pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'auth'
        and c.relname = 'users'
        and a.attname = v_col
        and a.attnum > 0
        and not a.attisdropped
    ) then
      execute pg_catalog.format(
        'update auth.users set %I = %L where id = $1 and %I is null',
        v_col, '', v_col
      ) using p_user_id;
    end if;
  end loop;
end;
$$;

revoke all on function public._auth_normalize_user_tokens(uuid) from public, anon, authenticated;

-- Repair accounts that already exist.
do $$
declare
  v_id uuid;
begin
  for v_id in select id from auth.users loop
    perform public._auth_normalize_user_tokens(v_id);
  end loop;
end $$;

-- Internal helper: creates the auth user, email identity and portal profile.
create or replace function public._auth_insert_account(
  p_name text,
  p_username text,
  p_password text,
  p_role text,
  p_admission_no text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := pg_catalog.gen_random_uuid();
  v_username text := btrim(p_username);
  v_email text := public.auth_login_email(p_username);
  v_profile public.user_profiles;
  v_constraint text;
begin
  if p_role is null or p_role not in ('admin','teacher','exam-officer','admission-officer','finance-officer','student') then
    raise exception 'Unknown account role.';
  end if;
  if exists (select 1 from public.user_profiles where lower(username) = lower(v_username)) then
    raise exception 'That username is already in use.';
  end if;
  if p_admission_no is not null
     and exists (select 1 from public.user_profiles where admission_no = p_admission_no) then
    raise exception 'That admission number already has a sign-in account.';
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) values (
    '00000000-0000-0000-0000-000000000000'::uuid,
    v_id,
    'authenticated',
    'authenticated',
    v_email,
    extensions.crypt(p_password, extensions.gen_salt('bf', 10)),
    pg_catalog.now(),
    pg_catalog.jsonb_build_object('provider', 'email', 'providers', pg_catalog.jsonb_build_array('email')),
    pg_catalog.jsonb_build_object('full_name', btrim(p_name)),
    pg_catalog.now(),
    pg_catalog.now()
  );

  perform public._auth_normalize_user_tokens(v_id);

  insert into auth.identities (
    id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  ) values (
    v_id,
    v_id,
    v_id::text,
    pg_catalog.jsonb_build_object(
      'sub', v_id::text,
      'email', v_email,
      'email_verified', true,
      'phone_verified', false
    ),
    'email',
    pg_catalog.now(),
    pg_catalog.now(),
    pg_catalog.now()
  );

  insert into public.user_profiles (id, username, display_name, role, admission_no, active)
  values (v_id, v_username, btrim(p_name), p_role, p_admission_no, true)
  returning * into v_profile;

  return pg_catalog.jsonb_build_object(
    'id', v_profile.id,
    'name', v_profile.display_name,
    'username', v_profile.username,
    'role', v_profile.role,
    'admissionNo', v_profile.admission_no,
    'active', v_profile.active
  );
exception
  when unique_violation then
    get stacked diagnostics v_constraint = constraint_name;
    if v_constraint like '%admission%' then
      raise exception 'That admission number already has a sign-in account.';
    end if;
    raise exception 'That username is already in use.';
end;
$$;

revoke all on function public._auth_insert_account(text, text, text, text, text) from public, anon, authenticated;

notify pgrst, 'reload schema';
