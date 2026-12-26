-- Locks down the portal_records sync table now that it holds real school data.
-- Run once in Supabase Dashboard -> SQL Editor -> New query -> paste -> Run.
--
-- After this migration:
--   * Public visitors (anon) can no longer read or write portal_records.
--   * School staff keep table access, with writes limited to the collections
--     their role manages (see the policies below).
--   * Students have no direct table access. The app loads their portal with
--     student_portal_data(), which returns only their own released results,
--     fee rows, receipts and profile photo, plus the report signatures.
--   * Staff and students save their own passport photo through set_own_photo().
--   * The public website reads contact/settings through public_site_settings();
--     admission applications go through submit_enrollment_application() and
--     enrollment_application_status().

-- 1. Remove the open demo policies and anonymous table access.
drop policy if exists "Portal demo records are readable by the browser app" on public.portal_records;
drop policy if exists "Portal demo records can be created by the browser app" on public.portal_records;
drop policy if exists "Portal demo records can be updated by the browser app" on public.portal_records;
drop policy if exists "Portal demo records can be deleted by the browser app" on public.portal_records;

revoke all on table public.portal_records from anon;
grant select, insert, update, delete on table public.portal_records to authenticated;

-- 2. Role-based staff policies.
create policy "School staff can read portal records"
  on public.portal_records for select to authenticated
  using (
    public.has_app_role(array['admin','teacher','exam-officer','admission-officer','finance-officer'])
  );

create policy "Staff can add portal records they manage"
  on public.portal_records for insert to authenticated
  with check (
    public.has_app_role(array['admin'])
    or (public.has_app_role(array['admission-officer']) and collection in ('accounts','roster','payments','enrollments','messages'))
    or (public.has_app_role(array['teacher']) and collection in ('results','attendance','assessments','schedule','messages'))
    or (public.has_app_role(array['exam-officer']) and collection in ('results','assessments','schedule','messages','signatures','termDates'))
    or (public.has_app_role(array['finance-officer']) and collection in ('results','payments','receipts','salaryVouchers','salaryStaff','teacherApplications','messages'))
  );

create policy "Staff can update portal records they manage"
  on public.portal_records for update to authenticated
  using (
    public.has_app_role(array['admin'])
    or (public.has_app_role(array['admission-officer']) and collection in ('accounts','roster','payments','enrollments','messages'))
    or (public.has_app_role(array['teacher']) and collection in ('results','attendance','assessments','schedule','messages'))
    or (public.has_app_role(array['exam-officer']) and collection in ('results','assessments','schedule','messages','signatures','termDates'))
    or (public.has_app_role(array['finance-officer']) and collection in ('results','payments','receipts','salaryVouchers','salaryStaff','teacherApplications','messages'))
  )
  with check (
    public.has_app_role(array['admin'])
    or (public.has_app_role(array['admission-officer']) and collection in ('accounts','roster','payments','enrollments','messages'))
    or (public.has_app_role(array['teacher']) and collection in ('results','attendance','assessments','schedule','messages'))
    or (public.has_app_role(array['exam-officer']) and collection in ('results','assessments','schedule','messages','signatures','termDates'))
    or (public.has_app_role(array['finance-officer']) and collection in ('results','payments','receipts','salaryVouchers','salaryStaff','teacherApplications','messages'))
  );

create policy "Staff can delete portal records they manage"
  on public.portal_records for delete to authenticated
  using (
    public.has_app_role(array['admin'])
    or (public.has_app_role(array['admission-officer']) and collection in ('enrollments'))
    or (public.has_app_role(array['teacher']) and collection in ('assessments','schedule'))
    or (public.has_app_role(array['exam-officer']) and collection in ('assessments','schedule','messages'))
    or (public.has_app_role(array['finance-officer']) and collection in ('results'))
  );

-- 3. Student portal data: only the signed-in student's own rows.
create or replace function public.student_portal_data()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_adm text;
  v_row jsonb;
  v_results jsonb;
  v_payments jsonb;
  v_receipts jsonb;
  v_accounts jsonb;
  v_signatures jsonb;
begin
  if public.current_app_role() is distinct from 'student' then
    raise exception 'This data is only available to signed-in students.';
  end if;
  select admission_no into v_adm from public.user_profiles where id = v_uid;
  if v_adm is null or btrim(v_adm) = '' then
    raise exception 'Your account is not linked to an admission number. Ask the school office to check it.';
  end if;

  select data into v_row from public.portal_records where collection = 'results';
  select coalesce(jsonb_agg(elem), '[]'::jsonb) into v_results
    from jsonb_array_elements(coalesce(v_row, '[]'::jsonb)) as item(elem)
   where elem->>'admissionNo' = v_adm
     and coalesce(elem->'release', 'null'::jsonb) not in ('null'::jsonb, 'false'::jsonb, '""'::jsonb, '0'::jsonb);

  select data into v_row from public.portal_records where collection = 'payments';
  select coalesce(jsonb_agg(elem), '[]'::jsonb) into v_payments
    from jsonb_array_elements(coalesce(v_row, '[]'::jsonb)) as item(elem)
   where elem->>'admissionNo' = v_adm;

  select data into v_row from public.portal_records where collection = 'receipts';
  select coalesce(jsonb_agg(elem), '[]'::jsonb) into v_receipts
    from jsonb_array_elements(coalesce(v_row, '[]'::jsonb)) as item(elem)
   where elem->>'admissionNo' = v_adm;

  select data into v_row from public.portal_records where collection = 'accounts';
  select coalesce(jsonb_agg(elem), '[]'::jsonb) into v_accounts
    from jsonb_array_elements(coalesce(v_row, '[]'::jsonb)) as item(elem)
   where elem->>'id' = v_uid::text
      or (elem->>'admissionNo' = v_adm and elem->>'role' = 'student');

  select data into v_row from public.portal_records where collection = 'signatures';
  v_signatures := coalesce(v_row, '{}'::jsonb);

  return jsonb_build_object(
    'results', v_results,
    'payments', v_payments,
    'receipts', v_receipts,
    'accounts', v_accounts,
    'signatures', v_signatures
  );
end;
$$;

revoke all on function public.student_portal_data() from public, anon;
grant execute on function public.student_portal_data() to authenticated;

-- 4. Any signed-in account holder can set or clear only their own passport photo.
create or replace function public.set_own_photo(p_photo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_photo text := nullif(btrim(coalesce(p_photo, '')), '');
  v_row jsonb;
  v_next jsonb;
  v_found boolean;
begin
  if public.current_app_role() is null then
    raise exception 'Sign in to update your passport photo.';
  end if;
  if v_photo is not null and (v_photo not like 'data:image/%' or length(v_photo) > 1500000) then
    raise exception 'That photo could not be saved. Choose an image file and try again.';
  end if;
  select data into v_row from public.portal_records where collection = 'accounts' for update;
  if v_row is null then
    raise exception 'Your portal account record was not found. Ask the Administrator to check your account.';
  end if;
  select
    coalesce(jsonb_agg(
      case when elem->>'id' = v_uid::text then
        case when v_photo is null then elem - 'photo'
             else jsonb_set(elem, '{photo}', to_jsonb(v_photo)) end
      else elem
    end), '[]'::jsonb),
    coalesce(bool_or(elem->>'id' = v_uid::text), false)
  into v_next, v_found
  from jsonb_array_elements(v_row) as item(elem);
  if not v_found then
    raise exception 'Your portal account record was not found. Ask the Administrator to check your account.';
  end if;
  update public.portal_records
     set data = v_next, updated_at = now()
   where collection = 'accounts';
end;
$$;

revoke all on function public.set_own_photo(text) from public, anon;
grant execute on function public.set_own_photo(text) to authenticated;

-- 5. Public website: contact details, hours, socials and notice.
create or replace function public.public_site_settings()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select data from public.portal_records where collection = 'settings'),
    '{}'::jsonb
  )
$$;

revoke all on function public.public_site_settings() from public;
grant execute on function public.public_site_settings() to anon, authenticated;

-- 6. Public admission application: validate fields and append one Pending row.
create or replace function public.submit_enrollment_application(p_application jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_app jsonb := coalesce(p_application, '{}'::jsonb);
  v_child text := btrim(coalesce(v_app->>'childName', ''));
  v_parent text := btrim(coalesce(v_app->>'parentName', ''));
  v_phone text := btrim(coalesce(v_app->>'phone', ''));
  v_gender text := btrim(coalesce(v_app->>'gender', ''));
  v_photo text := btrim(coalesce(v_app->>'photo', ''));
  v_row jsonb;
  v_next_ref int;
  v_entry jsonb;
begin
  if length(v_child) < 2 or length(v_parent) < 2 then
    raise exception 'Add the child''s full name and the parent or guardian''s name.';
  end if;
  if length(regexp_replace(v_phone, '\D', '', 'g')) < 7 then
    raise exception 'Enter a valid phone number the school office can reach you on.';
  end if;
  if v_photo not like 'data:image/%' or length(v_photo) > 2500000 then
    raise exception 'Upload the child''s passport photo to apply.';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('yara_enrollment_application'));
  select data into v_row from public.portal_records where collection = 'enrollments' for update;
  v_row := coalesce(v_row, '[]'::jsonb);
  select coalesce(max((regexp_match(coalesce(elem->>'reference', ''), '^YARA-APP-(\d+)$'))[1]::int), 1000)
    into v_next_ref
    from jsonb_array_elements(v_row) as item(elem);
  v_entry := jsonb_build_object(
    'id', 'e' || replace(pg_catalog.gen_random_uuid()::text, '-', ''),
    'reference', 'YARA-APP-' || (v_next_ref + 1)::text,
    'childName', left(v_child, 120),
    'gender', case when v_gender = 'Female' then 'Female' else 'Male' end,
    'dob', left(btrim(coalesce(v_app->>'dob', '')), 10),
    'classApplying', left(btrim(coalesce(v_app->>'classApplying', '')), 60),
    'previousSchool', left(btrim(coalesce(v_app->>'previousSchool', '')), 200),
    'parentName', left(v_parent, 120),
    'phone', left(v_phone, 40),
    'email', left(btrim(coalesce(v_app->>'email', '')), 200),
    'address', left(btrim(coalesce(v_app->>'address', '')), 300),
    'photo', v_photo,
    'status', 'Pending',
    'submittedAt', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
  );
  insert into public.portal_records (collection, data, updated_at)
  values ('enrollments', jsonb_build_array(v_entry) || v_row, now())
  on conflict (collection) do update
    set data = excluded.data, updated_at = excluded.updated_at;
  return v_entry;
end;
$$;

revoke all on function public.submit_enrollment_application(jsonb) from public;
grant execute on function public.submit_enrollment_application(jsonb) to anon, authenticated;

-- 7. Public application status lookup by reference.
create or replace function public.enrollment_application_status(p_reference text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select elem
  from public.portal_records as rec
  cross join lateral jsonb_array_elements(coalesce(rec.data, '[]'::jsonb)) as item(elem)
  where rec.collection = 'enrollments'
    and btrim(coalesce(p_reference, '')) <> ''
    and upper(btrim(coalesce(elem->>'reference', ''))) = upper(btrim(p_reference))
  limit 1
$$;

revoke all on function public.enrollment_application_status(text) from public;
grant execute on function public.enrollment_application_status(text) to anon, authenticated;

notify pgrst, 'reload schema';
