create table public.user_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null,
  display_name text not null,
  role text not null check (role in (
    'admin',
    'teacher',
    'exam-officer',
    'admission-officer',
    'finance-officer',
    'student'
  )),
  admission_no text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index user_profiles_username_lower_key
  on public.user_profiles (lower(username));

create unique index user_profiles_admission_no_key
  on public.user_profiles (admission_no)
  where admission_no is not null;

create table public.students (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users (id) on delete set null,
  admission_no text not null unique,
  full_name text not null,
  class_name text not null,
  class_arm text,
  gender text,
  status text not null default 'Active',
  created_at timestamptz not null default now()
);

create table public.teacher_class_assignments (
  teacher_id uuid not null references public.user_profiles (id) on delete cascade,
  class_name text not null,
  subject text not null default '',
  created_at timestamptz not null default now(),
  primary key (teacher_id, class_name, subject)
);

create table public.admission_applications (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default (
    'YARA-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))
  ),
  child_name text not null,
  gender text,
  date_of_birth date,
  class_applying text not null,
  previous_school text,
  parent_name text not null,
  phone text not null,
  email text,
  address text,
  status text not null default 'Pending'
    check (status in ('Pending', 'Approved', 'Rejected')),
  submitted_at timestamptz not null default now(),
  reviewed_by uuid references public.user_profiles (id) on delete set null,
  reviewed_at timestamptz
);

create table public.result_reports (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  class_name text not null,
  class_arm text,
  term text not null,
  school_session text not null,
  report jsonb not null default '{}'::jsonb
    check (jsonb_typeof(report) = 'object'),
  released_at timestamptz,
  created_at timestamptz not null default now(),
  unique (student_id, term, school_session)
);

create table public.fee_records (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  term text not null,
  school_session text not null,
  amount_due numeric(12, 2) not null default 0 check (amount_due >= 0),
  amount_paid numeric(12, 2) not null default 0 check (amount_paid >= 0),
  status text not null default 'Unpaid'
    check (status in ('Unpaid', 'Partial', 'Paid')),
  receipt_no text,
  payment_date date,
  created_at timestamptz not null default now(),
  unique (student_id, term, school_session)
);

create table public.attendance_sessions (
  id uuid primary key default gen_random_uuid(),
  class_name text not null,
  attendance_date date not null,
  term text not null,
  school_session text not null,
  marked_by uuid not null references public.user_profiles (id),
  created_at timestamptz not null default now(),
  unique (class_name, attendance_date)
);

create table public.attendance_entries (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.attendance_sessions (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  status text not null check (status in ('Present', 'Absent', 'Late', 'Excused')),
  unique (session_id, student_id)
);

create table public.school_settings (
  setting_key text primary key,
  setting_value text not null,
  is_public boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.user_profiles (id) on delete set null
);

create or replace function public.current_app_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select profile.role
  from public.user_profiles as profile
  where profile.id = (select auth.uid())
    and profile.active = true
$$;

create or replace function public.has_app_role(allowed_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_app_role() = any (allowed_roles), false)
$$;

create or replace function public.current_student_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select student.id
  from public.students as student
  where student.auth_user_id = (select auth.uid())
    and public.current_app_role() = 'student'
$$;

create or replace function public.student_belongs_to_class(
  target_student uuid,
  target_class text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.students as student
    where student.id = target_student
      and student.class_name = target_class
  )
$$;

create or replace function public.student_can_view_attendance_session(
  target_session uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.attendance_entries as entry
    where entry.session_id = target_session
      and entry.student_id = (select public.current_student_id())
  )
$$;

create or replace function public.teacher_can_access_class(target_class text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_app_role(array['teacher'])
    and exists (
      select 1
      from public.teacher_class_assignments as assignment
      where assignment.teacher_id = (select auth.uid())
        and assignment.class_name = target_class
    )
$$;

create or replace function public.set_result_release(
  target_report uuid,
  should_release boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if should_release is null then
    raise exception 'Release state is required'
      using errcode = '22004';
  end if;

  if not public.has_app_role(array['admin', 'exam-officer', 'finance-officer']) then
    raise exception 'Not authorized to release reports'
        using errcode = '42501';
  end if;

  update public.result_reports
  set released_at = case when should_release then now() else null end
  where id = target_report;

  if not found then
    raise exception 'Report not found'
        using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.current_app_role() from public, anon;
revoke all on function public.has_app_role(text[]) from public, anon;
revoke all on function public.current_student_id() from public, anon;
revoke all on function public.student_belongs_to_class(uuid, text) from public, anon;
revoke all on function public.student_can_view_attendance_session(uuid) from public, anon;
revoke all on function public.teacher_can_access_class(text) from public, anon;
revoke all on function public.set_result_release(uuid, boolean) from public, anon;
grant execute on function public.current_app_role() to authenticated;
grant execute on function public.has_app_role(text[]) to authenticated;
grant execute on function public.current_student_id() to authenticated;
grant execute on function public.student_belongs_to_class(uuid, text) to authenticated;
grant execute on function public.student_can_view_attendance_session(uuid) to authenticated;
grant execute on function public.teacher_can_access_class(text) to authenticated;
grant execute on function public.set_result_release(uuid, boolean) to authenticated;

alter table public.user_profiles enable row level security;
alter table public.students enable row level security;
alter table public.teacher_class_assignments enable row level security;
alter table public.admission_applications enable row level security;
alter table public.result_reports enable row level security;
alter table public.fee_records enable row level security;
alter table public.attendance_sessions enable row level security;
alter table public.attendance_entries enable row level security;
alter table public.school_settings enable row level security;

revoke all on table
  public.user_profiles,
  public.students,
  public.teacher_class_assignments,
  public.admission_applications,
  public.result_reports,
  public.fee_records,
  public.attendance_sessions,
  public.attendance_entries,
  public.school_settings
from anon, authenticated;

grant select on public.user_profiles to authenticated;
grant select, insert, update, delete on public.students to authenticated;
grant select, insert, update, delete on public.teacher_class_assignments to authenticated;
grant select, insert, update on public.admission_applications to authenticated;
grant select on public.result_reports to authenticated;
grant insert (student_id, class_name, class_arm, term, school_session, report)
  on public.result_reports to authenticated;
grant update (report) on public.result_reports to authenticated;
grant select, insert, update, delete on public.fee_records to authenticated;
grant select, delete on public.attendance_sessions to authenticated;
grant insert (class_name, attendance_date, term, school_session, marked_by)
  on public.attendance_sessions to authenticated;
grant update (attendance_date, term, school_session)
  on public.attendance_sessions to authenticated;
grant select, insert, update, delete on public.attendance_entries to authenticated;
grant select, insert, update, delete on public.school_settings to authenticated;
grant select on public.school_settings to anon;

create policy "Profiles are visible to their owner or administrators"
  on public.user_profiles for select to authenticated
  using (id = (select auth.uid()) or public.has_app_role(array['admin']));

create policy "Students are visible to authorized school staff or themselves"
  on public.students for select to authenticated
  using (
    public.has_app_role(array['admin', 'admission-officer', 'finance-officer'])
    or public.teacher_can_access_class(class_name)
    or id = (select public.current_student_id())
  );

create policy "Administrators and admission officers manage student records"
  on public.students for all to authenticated
  using (public.has_app_role(array['admin', 'admission-officer']))
  with check (public.has_app_role(array['admin', 'admission-officer']));

create policy "Administrators manage teacher assignments"
  on public.teacher_class_assignments for all to authenticated
  using (public.has_app_role(array['admin']))
  with check (public.has_app_role(array['admin']));

create policy "Teachers can view their own assignments"
  on public.teacher_class_assignments for select to authenticated
  using (
    teacher_id = (select auth.uid())
    and public.has_app_role(array['teacher'])
  );

create policy "Admissions staff can view applications"
  on public.admission_applications for select to authenticated
  using (public.has_app_role(array['admin', 'admission-officer']));

create policy "Admissions staff can create applications"
  on public.admission_applications for insert to authenticated
  with check (public.has_app_role(array['admin', 'admission-officer']));

create policy "Admissions staff can update applications"
  on public.admission_applications for update to authenticated
  using (public.has_app_role(array['admin', 'admission-officer']))
  with check (public.has_app_role(array['admin', 'admission-officer']));

create policy "Authorized staff and students can view reports"
  on public.result_reports for select to authenticated
  using (
    public.has_app_role(array['admin', 'exam-officer', 'finance-officer'])
    or (
      public.teacher_can_access_class(class_name)
      and public.student_belongs_to_class(student_id, class_name)
    )
    or (
      student_id = (select public.current_student_id())
      and released_at is not null
    )
  );

create policy "Authorized staff can create reports"
  on public.result_reports for insert to authenticated
  with check (
    public.has_app_role(array['admin', 'exam-officer', 'finance-officer'])
    or (
      public.teacher_can_access_class(class_name)
      and public.student_belongs_to_class(student_id, class_name)
    )
  );

create policy "Authorized staff can update reports"
  on public.result_reports for update to authenticated
  using (
    public.has_app_role(array['admin', 'exam-officer', 'finance-officer'])
    or public.teacher_can_access_class(class_name)
  )
  with check (
    public.has_app_role(array['admin', 'exam-officer', 'finance-officer'])
    or public.teacher_can_access_class(class_name)
  );

create policy "Finance staff and the student can view fee records"
  on public.fee_records for select to authenticated
  using (
    public.has_app_role(array['admin', 'finance-officer'])
    or student_id = (select public.current_student_id())
  );

create policy "Finance staff manage fee records"
  on public.fee_records for all to authenticated
  using (public.has_app_role(array['admin', 'finance-officer']))
  with check (public.has_app_role(array['admin', 'finance-officer']));

create policy "Authorized staff and students can view attendance sessions"
  on public.attendance_sessions for select to authenticated
  using (
    public.has_app_role(array['admin'])
    or public.teacher_can_access_class(class_name)
    or (select public.student_can_view_attendance_session(id))
  );

create policy "Teachers manage attendance for assigned classes"
  on public.attendance_sessions for all to authenticated
  using (
    public.has_app_role(array['admin'])
    or (
      public.teacher_can_access_class(class_name)
      and marked_by = (select auth.uid())
    )
  )
  with check (
    public.has_app_role(array['admin'])
    or (
      public.teacher_can_access_class(class_name)
      and marked_by = (select auth.uid())
    )
  );

create policy "Authorized staff and students can view attendance entries"
  on public.attendance_entries for select to authenticated
  using (
    public.has_app_role(array['admin'])
    or student_id = (select public.current_student_id())
    or exists (
      select 1
      from public.attendance_sessions as session
      where session.id = session_id
        and public.teacher_can_access_class(session.class_name)
        and public.student_belongs_to_class(student_id, session.class_name)
    )
  );

create policy "Teachers manage attendance entries for assigned classes"
  on public.attendance_entries for all to authenticated
  using (
    public.has_app_role(array['admin'])
    or exists (
      select 1
      from public.attendance_sessions as session
      where session.id = session_id
        and public.teacher_can_access_class(session.class_name)
        and public.student_belongs_to_class(student_id, session.class_name)
    )
  )
  with check (
    public.has_app_role(array['admin'])
    or exists (
      select 1
      from public.attendance_sessions as session
      where session.id = session_id
        and public.teacher_can_access_class(session.class_name)
        and public.student_belongs_to_class(student_id, session.class_name)
    )
  );

create policy "Public can read only public settings"
  on public.school_settings for select to anon
  using (is_public = true);

create policy "Authenticated users can read public settings"
  on public.school_settings for select to authenticated
  using (is_public = true or public.has_app_role(array['admin']));

create policy "Administrators manage settings"
  on public.school_settings for all to authenticated
  using (public.has_app_role(array['admin']))
  with check (public.has_app_role(array['admin']));
