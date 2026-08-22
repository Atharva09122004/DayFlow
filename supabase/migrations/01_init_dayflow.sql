-- ============================================================
-- Dayflow HRMS — Complete Supabase Migration
-- Run this in your Supabase project's SQL Editor
-- ============================================================

-- ============ EXTENSIONS ============
create extension if not exists "pgcrypto";

-- ============ ENUMS ============
create type user_role as enum ('admin', 'employee');
create type attendance_status as enum ('present', 'absent', 'half_day', 'leave');
create type time_off_type as enum ('paid', 'sick', 'unpaid');
create type time_off_status as enum ('pending', 'approved', 'rejected');
create type wage_type as enum ('monthly', 'yearly');
create type component_category as enum ('earning', 'deduction');

-- ============ COMPANIES ============
create table companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  logo_url text,
  login_id_prefix text not null,
  login_seq int not null default 0,
  created_at timestamptz default now()
);

-- ============ PROFILES (extends auth.users) ============
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  company_id uuid not null references companies(id) on delete cascade,
  login_id text unique not null,
  full_name text not null,
  email text unique not null,
  role user_role not null default 'employee',
  avatar_url text,
  phone text,
  address text,
  dob date,
  job_title text,
  department text,
  date_of_joining date default current_date,
  is_email_verified boolean default false,
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index idx_profiles_company on profiles(company_id);

-- ============ DOCUMENTS ============
create table documents (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references profiles(id) on delete cascade,
  doc_type text not null,
  file_url text not null,
  uploaded_at timestamptz default now()
);

-- ============ ATTENDANCE ============
create table attendance (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references profiles(id) on delete cascade,
  date date not null default current_date,
  check_in timestamptz,
  check_out timestamptz,
  work_hours numeric(5,2) generated always as (
    case when check_in is not null and check_out is not null
    then round((extract(epoch from (check_out - check_in)) / 3600.0)::numeric, 2)
    else 0 end
  ) stored,
  extra_hours numeric(5,2) generated always as (
    case when check_in is not null and check_out is not null
      and (extract(epoch from (check_out - check_in)) / 3600.0) > 8
    then round(((extract(epoch from (check_out - check_in)) / 3600.0) - 8)::numeric, 2)
    else 0 end
  ) stored,
  status attendance_status not null default 'present',
  created_at timestamptz default now(),
  unique(profile_id, date)
);

create index idx_attendance_profile_date on attendance(profile_id, date);

-- ============ TIME OFF BALANCES ============
create table time_off_balances (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references profiles(id) on delete cascade,
  time_off_type time_off_type not null,
  year int not null default extract(year from current_date)::int,
  allocated_days numeric(5,2) not null default 0,
  used_days numeric(5,2) not null default 0,
  unique(profile_id, time_off_type, year)
);

-- ============ TIME OFF REQUESTS ============
create table time_off_requests (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references profiles(id) on delete cascade,
  time_off_type time_off_type not null,
  start_date date not null,
  end_date date not null,
  days_requested numeric(5,2) generated always as (
    (end_date - start_date + 1)::numeric
  ) stored,
  remarks text,
  attachment_url text,
  status time_off_status not null default 'pending',
  reviewed_by uuid references profiles(id),
  review_comment text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index idx_timeoff_profile on time_off_requests(profile_id);

-- ============ SALARY STRUCTURES ============
create table salary_structures (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references profiles(id) on delete cascade,
  wage_amount numeric(12,2) not null,
  wage_type wage_type not null default 'monthly',
  components jsonb not null default '[]',
  effective_from date not null default current_date,
  created_at timestamptz default now()
);

create index idx_salary_profile on salary_structures(profile_id, effective_from desc);

-- ============ FUNCTION: compute net pay ============
create or replace function compute_net_pay(structure_id uuid)
returns numeric as $$
declare
  wage numeric;
  comps jsonb;
  comp jsonb;
  base_amount numeric := 0;
  total_earning numeric := 0;
  total_deduction numeric := 0;
  amt numeric;
begin
  select wage_amount, components into wage, comps from salary_structures where id = structure_id;

  for comp in select * from jsonb_array_elements(comps)
  loop
    if comp->>'name' = 'Base' then
      amt := case when comp->>'type' = 'percent'
             then wage * (comp->>'value')::numeric / 100
             else (comp->>'value')::numeric end;
      base_amount := amt;
    end if;
  end loop;

  for comp in select * from jsonb_array_elements(comps)
  loop
    amt := case
      when comp->>'type' = 'percent' and comp->>'of' = 'base' then base_amount * (comp->>'value')::numeric / 100
      when comp->>'type' = 'percent' then wage * (comp->>'value')::numeric / 100
      else (comp->>'value')::numeric
    end;

    if comp->>'category' = 'earning' then
      total_earning := total_earning + amt;
    else
      total_deduction := total_deduction + amt;
    end if;
  end loop;

  return round(total_earning - total_deduction, 2);
end;
$$ language plpgsql stable;

-- ============ PAYROLL RECORDS ============
create table payroll_records (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references profiles(id) on delete cascade,
  month int not null,
  year int not null,
  total_days int not null,
  payable_days numeric(5,2) not null,
  net_pay numeric(12,2) not null,
  slip_url text,
  status text default 'generated',
  created_at timestamptz default now(),
  unique(profile_id, month, year)
);

-- ============ NOTIFICATIONS ============
create table notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references profiles(id) on delete cascade,
  message text not null,
  is_read boolean default false,
  created_at timestamptz default now()
);

-- ============ LOGIN ID GENERATOR ============
create or replace function generate_login_id(p_company_id uuid)
returns text as $$
declare
  prefix text;
  seq int;
begin
  update companies set login_seq = login_seq + 1
    where id = p_company_id
    returning login_id_prefix, login_seq into prefix, seq;
  return prefix || lpad(seq::text, 4, '0');
end;
$$ language plpgsql;

-- ============ VIEW: today's live status ============
create or replace view employee_status_today as
select
  p.id as profile_id,
  p.company_id,
  a.check_in,
  a.check_out,
  case
    when a.check_in is not null then 'green'
    when exists (
      select 1 from time_off_requests t
      where t.profile_id = p.id and t.status = 'approved'
        and current_date between t.start_date and t.end_date
    ) then 'yellow'
    else 'red'
  end as status_color
from profiles p
left join attendance a on a.profile_id = p.id and a.date = current_date;

-- ============ ROW LEVEL SECURITY ============
alter table companies enable row level security;
alter table profiles enable row level security;
alter table documents enable row level security;
alter table attendance enable row level security;
alter table time_off_balances enable row level security;
alter table time_off_requests enable row level security;
alter table salary_structures enable row level security;
alter table payroll_records enable row level security;
alter table notifications enable row level security;

create or replace function current_company_id() returns uuid as $$
  select company_id from profiles where id = auth.uid();
$$ language sql stable security definer;

create or replace function is_admin() returns boolean as $$
  select role = 'admin' from profiles where id = auth.uid();
$$ language sql stable security definer;

-- Companies
create policy "companies_insert_authenticated" on companies
  for insert with check (auth.uid() is not null);
create policy "companies_select_own" on companies
  for select using (id = current_company_id());
create policy "companies_update_admin" on companies
  for update using (id = current_company_id() and is_admin());

-- Profiles
create policy "profiles_select_same_company" on profiles
  for select using (company_id = current_company_id());

create policy "profiles_insert_own_or_admin" on profiles
  for insert with check (id = auth.uid() or is_admin());

create policy "profiles_update_own_or_admin" on profiles
  for update using (id = auth.uid() or is_admin());

-- Attendance
create policy "attendance_select" on attendance
  for select using (
    profile_id = auth.uid()
    or (is_admin() and profile_id in (select id from profiles where company_id = current_company_id()))
  );
create policy "attendance_insert_own" on attendance
  for insert with check (profile_id = auth.uid() or is_admin());
create policy "attendance_update_own_or_admin" on attendance
  for update using (profile_id = auth.uid() or is_admin());

-- Time off balances
create policy "timeoff_balance_select" on time_off_balances
  for select using (
    profile_id = auth.uid()
    or (is_admin() and profile_id in (select id from profiles where company_id = current_company_id()))
  );
create policy "timeoff_balance_admin_write" on time_off_balances
  for all using (is_admin());

-- Time off requests
create policy "timeoff_insert_own" on time_off_requests
  for insert with check (profile_id = auth.uid());
create policy "timeoff_select" on time_off_requests
  for select using (
    profile_id = auth.uid()
    or (is_admin() and profile_id in (select id from profiles where company_id = current_company_id()))
  );
create policy "timeoff_admin_review" on time_off_requests
  for update using (is_admin());

-- Salary: admin only
create policy "salary_admin_only" on salary_structures
  for all using (
    is_admin() and profile_id in (select id from profiles where company_id = current_company_id())
  );

-- Employee-safe my_pay view
create or replace view my_pay as
select
  s.profile_id,
  s.wage_amount,
  s.wage_type,
  compute_net_pay(s.id) as net_pay,
  s.effective_from
from salary_structures s
where s.profile_id = auth.uid()
order by s.effective_from desc
limit 1;

-- Payroll
create policy "payroll_select" on payroll_records
  for select using (
    profile_id = auth.uid()
    or (is_admin() and profile_id in (select id from profiles where company_id = current_company_id()))
  );
create policy "payroll_admin_write" on payroll_records
  for all using (is_admin());

-- Notifications: own only
create policy "notifications_own" on notifications
  for all using (profile_id = auth.uid());

-- Documents
create policy "documents_select" on documents
  for select using (
    profile_id = auth.uid()
    or (is_admin() and profile_id in (select id from profiles where company_id = current_company_id()))
  );
create policy "documents_insert_own" on documents
  for insert with check (profile_id = auth.uid() or is_admin());
