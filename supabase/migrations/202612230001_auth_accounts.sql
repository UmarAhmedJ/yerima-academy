-- Real Supabase Auth accounts for the YARA Portal.
-- Run once in Supabase Dashboard -> SQL Editor -> New query -> paste -> Run.
--
-- Accounts are stored in Supabase Auth (auth.users + auth.identities) with bcrypt
-- password hashes, and mirrored into public.user_profiles. The portal signs in with
-- supabase.auth.signInWithPassword using a synthetic email built from the username
-- (see public.auth_login_email). Passwords are never stored in portal_records.

create extension if not exists pgcrypto with schema extensions;

-- username -> synthetic login email (must match src/lib/auth.ts loginEmail).
create or replace function public.auth_login_email(p_username text)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    nullif(
      trim(both '.' from regexp_replace(lower(btrim(coalesce(p_username, ''))), '[^a-z0-9]+', '.', 'g')),
      ''
    ),
    'user'
  ) || '@yara.local'
$$;

create or replace function public._auth_validate_credentials(p_name text, p_username text, p_password text)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_name is null or length(btrim(p_name)) < 2 then
    raise exception 'Enter the account holder''s full name.';
  end if;
  if p_username is null
     or length(btrim(p_username)) < 2
     or length(btrim(p_username)) > 40
     or btrim(p_username) ~ '[[:space:]]' then
    raise exception 'Enter a username of 2-40 characters with no spaces.';
  end if;
  if p_password is null or length(p_password) < 6 then
    raise exception 'Choose a password with at least 6 characters.';
  end if;
  if length(p_password) > 72 then
    raise exception 'Choose a password with at most 72 characters.';
  end if;
end;
$$;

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

-- First-run setup: creates the school Administrator. Only works while no profile exists.
create or replace function public.bootstrap_admin(p_name text, p_username text, p_password text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('yara_bootstrap_admin'));
  if exists (select 1 from public.user_profiles) then
    raise exception 'Setup is already complete. Please sign in instead.';
  end if;
  perform public._auth_validate_credentials(p_name, p_username, p_password);
  return public._auth_insert_account(p_name, p_username, p_password, 'admin', null);
end;
$$;

-- Administrator creates any account; an Admission Officer may create student accounts only.
create or replace function public.admin_create_account(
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
  v_caller_role text := public.current_app_role();
begin
  if v_caller_role is null then
    raise exception 'Sign in as an administrator to create accounts.';
  end if;
  if v_caller_role <> 'admin'
     and not (v_caller_role = 'admission-officer' and p_role = 'student') then
    raise exception 'Only an Administrator can create this account.';
  end if;
  perform public._auth_validate_credentials(p_name, p_username, p_password);
  return public._auth_insert_account(
    p_name,
    p_username,
    p_password,
    p_role,
    nullif(btrim(coalesce(p_admission_no, '')), '')
  );
end;
$$;

-- Administrator edits name, username, role and admission number of an account.
create or replace function public.admin_update_account(
  p_id uuid,
  p_name text,
  p_username text,
  p_role text,
  p_admission_no text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current public.user_profiles;
  v_username text := btrim(p_username);
  v_email text := public.auth_login_email(p_username);
  v_profile public.user_profiles;
  v_constraint text;
begin
  if public.current_app_role() is distinct from 'admin' then
    raise exception 'Only an Administrator can update accounts.';
  end if;
  if p_name is null or length(btrim(p_name)) < 2 then
    raise exception 'Enter the account holder''s full name.';
  end if;
  if p_username is null
     or length(v_username) < 2
     or length(v_username) > 40
     or v_username ~ '[[:space:]]' then
    raise exception 'Enter a username of 2-40 characters with no spaces.';
  end if;
  if p_role is null or p_role not in ('admin','teacher','exam-officer','admission-officer','finance-officer','student') then
    raise exception 'Unknown account role.';
  end if;

  select * into v_current from public.user_profiles where id = p_id for update;
  if not found then
    raise exception 'That account no longer exists.';
  end if;

  if v_username is distinct from v_current.username
     and exists (select 1 from public.user_profiles where lower(username) = lower(v_username) and id <> p_id) then
    raise exception 'That username is already in use.';
  end if;

  update public.user_profiles
     set display_name = btrim(p_name),
         username = v_username,
         role = p_role,
         admission_no = nullif(btrim(coalesce(p_admission_no, '')), '')
   where id = p_id
  returning * into v_profile;

  if v_username is distinct from v_current.username then
    update auth.users set email = v_email, updated_at = pg_catalog.now() where id = p_id;
    update auth.identities
       set identity_data = pg_catalog.jsonb_set(identity_data, '{email}', pg_catalog.to_jsonb(v_email)),
           updated_at = pg_catalog.now()
     where user_id = p_id and provider = 'email';
  end if;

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

-- Administrator sets a new password for an account (e.g. student reset).
create or replace function public.admin_set_password(p_id uuid, p_password text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.current_app_role() is distinct from 'admin' then
    raise exception 'Only an Administrator can reset passwords.';
  end if;
  if p_password is null or length(p_password) < 6 then
    raise exception 'Choose a password with at least 6 characters.';
  end if;
  if length(p_password) > 72 then
    raise exception 'Choose a password with at most 72 characters.';
  end if;
  update auth.users
     set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf', 10)),
         updated_at = pg_catalog.now()
   where id = p_id;
  if not found then
    raise exception 'That account no longer exists.';
  end if;
end;
$$;

-- Administrator enables/disables an account. Disabled accounts cannot sign in.
create or replace function public.admin_set_active(p_id uuid, p_active boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.current_app_role() is distinct from 'admin' then
    raise exception 'Only an Administrator can enable or disable accounts.';
  end if;
  if p_id = auth.uid() then
    raise exception 'You cannot disable your own account.';
  end if;
  update public.user_profiles set active = p_active where id = p_id;
  if not found then
    raise exception 'That account no longer exists.';
  end if;
  update auth.users
     set banned_until = case when p_active then null else 'infinity'::timestamptz end,
         updated_at = pg_catalog.now()
   where id = p_id;
end;
$$;

revoke all on function public._auth_validate_credentials(text, text, text) from public, anon, authenticated;
revoke all on function public._auth_insert_account(text, text, text, text, text) from public, anon, authenticated;

revoke all on function public.auth_login_email(text) from public;
grant execute on function public.auth_login_email(text) to anon, authenticated;

revoke all on function public.bootstrap_admin(text, text, text) from public;
grant execute on function public.bootstrap_admin(text, text, text) to anon, authenticated;

revoke all on function public.admin_create_account(text, text, text, text, text) from public, anon;
grant execute on function public.admin_create_account(text, text, text, text, text) to authenticated;

revoke all on function public.admin_update_account(uuid, text, text, text, text) from public, anon;
grant execute on function public.admin_update_account(uuid, text, text, text, text) to authenticated;

revoke all on function public.admin_set_password(uuid, text) from public, anon;
grant execute on function public.admin_set_password(uuid, text) to authenticated;

revoke all on function public.admin_set_active(uuid, boolean) from public, anon;
grant execute on function public.admin_set_active(uuid, boolean) to authenticated;

notify pgrst, 'reload schema';
