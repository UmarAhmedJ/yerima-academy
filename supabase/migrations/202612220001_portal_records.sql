-- Portal records for the Teacher Enrollment and Salary Voucher workflows.
-- Depends on 202612190001_initial_schema.sql (public.user_profiles, public.has_app_role).

-- Demo sync bridge used by the React app (src/lib/sync.ts). Each row holds one
-- top-level collection of the browser portal store. The app still signs in with
-- local demo credentials, so these sample records are readable and writable
-- with the publishable (anon) key. Never store real student, staff or finance
-- data here until the app uses Supabase Auth with the role-based policies below.
create table public.portal_records (
  collection text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.portal_records enable row level security;

revoke all on table public.portal_records from anon, authenticated;
grant select, insert, update, delete on public.portal_records to anon, authenticated;

create policy "Portal demo records are readable by the browser app"
  on public.portal_records for select to anon, authenticated
  using (true);

create policy "Portal demo records can be created by the browser app"
  on public.portal_records for insert to anon, authenticated
  with check (true);

create policy "Portal demo records can be updated by the browser app"
  on public.portal_records for update to anon, authenticated
  using (true)
  with check (true);

create policy "Portal demo records can be deleted by the browser app"
  on public.portal_records for delete to anon, authenticated
  using (true);

create table public.teacher_applications (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  email text,
  qualification text not null,
  requested_classes text[] not null default '{}',
  requested_subjects text[] not null default '{}',
  status text not null default 'Pending'
    check (status in ('Pending', 'Approved', 'Rejected')),
  submitted_by uuid references public.user_profiles (id) on delete set null,
  submitted_at timestamptz not null default now(),
  reviewed_by uuid references public.user_profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_account_id uuid references public.user_profiles (id) on delete set null
);

create table public.salary_staff (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  role_title text not null,
  active boolean not null default true,
  created_by uuid references public.user_profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create unique index salary_staff_full_name_lower_key
  on public.salary_staff (lower(full_name));

create table public.salary_vouchers (
  id uuid primary key default gen_random_uuid(),
  voucher_no text not null unique,
  staff_id uuid references public.user_profiles (id) on delete set null,
  salary_staff_id uuid references public.salary_staff (id) on delete set null,
  staff_name text not null,
  staff_role text not null,
  month smallint not null check (month between 0 and 11),
  year smallint not null check (year between 2000 and 2100),
  gross numeric(12, 2) not null default 0 check (gross >= 0),
  deduction numeric(12, 2) not null default 0 check (deduction >= 0 and deduction <= gross),
  net numeric(12, 2) not null default 0 check (net >= 0),
  method text not null default 'Bank Transfer',
  status text not null default 'Draft' check (status in ('Draft', 'Paid')),
  prepared_by uuid references public.user_profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (staff_id is not null or salary_staff_id is not null)
);

create unique index salary_vouchers_profile_period_key
  on public.salary_vouchers (staff_id, month, year)
  where staff_id is not null;

create unique index salary_vouchers_salary_staff_period_key
  on public.salary_vouchers (salary_staff_id, month, year)
  where salary_staff_id is not null;

alter table public.teacher_applications enable row level security;
alter table public.salary_staff enable row level security;
alter table public.salary_vouchers enable row level security;

revoke all on table
  public.teacher_applications,
  public.salary_staff,
  public.salary_vouchers
from anon, authenticated;

grant select, insert, update on public.teacher_applications to authenticated;
grant select, insert, update on public.salary_staff to authenticated;
grant select, insert, update, delete on public.salary_vouchers to authenticated;

create policy "Administrators and finance officers can view teacher applications"
  on public.teacher_applications for select to authenticated
  using (public.has_app_role(array['admin', 'finance-officer']));

create policy "Administrators and finance officers can create teacher applications"
  on public.teacher_applications for insert to authenticated
  with check (
    public.has_app_role(array['admin', 'finance-officer'])
    and submitted_by = (select auth.uid())
  );

create policy "Administrators review teacher applications"
  on public.teacher_applications for update to authenticated
  using (public.has_app_role(array['admin']))
  with check (public.has_app_role(array['admin']));

create policy "Administrators and finance officers manage salary staff"
  on public.salary_staff for all to authenticated
  using (public.has_app_role(array['admin', 'finance-officer']))
  with check (public.has_app_role(array['admin', 'finance-officer']));

create policy "Finance staff can view salary vouchers and staff view their own"
  on public.salary_vouchers for select to authenticated
  using (
    public.has_app_role(array['admin', 'finance-officer'])
    or staff_id = (select auth.uid())
  );

create policy "Finance staff manage salary vouchers"
  on public.salary_vouchers for all to authenticated
  using (public.has_app_role(array['admin', 'finance-officer']))
  with check (public.has_app_role(array['admin', 'finance-officer']));
