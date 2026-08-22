-- ============================================================
-- Dayflow HRMS — Add Employee RPC Patch
-- Run this in your Supabase SQL Editor
-- ============================================================

create or replace function add_employee_profile(
  p_user_id         uuid,
  p_company_id      uuid,
  p_login_id        text,
  p_full_name       text,
  p_email           text,
  p_phone           text,
  p_address         text,
  p_dob             text,
  p_job_title       text,
  p_department      text,
  p_date_of_joining text,
  p_avatar_url      text
) returns jsonb as $func$
begin
  insert into profiles(
    id, company_id, login_id, full_name, email,
    role, phone, address, dob, job_title, department,
    date_of_joining, avatar_url
  ) values (
    p_user_id, p_company_id, p_login_id, p_full_name, p_email,
    'employee',
    nullif(p_phone, ''),
    nullif(p_address, ''),
    case when p_dob = '' or p_dob is null then null else p_dob::date end,
    nullif(p_job_title, ''),
    nullif(p_department, ''),
    p_date_of_joining::date,
    p_avatar_url
  );

  insert into time_off_balances(profile_id, time_off_type, year, allocated_days, used_days)
  values
    (p_user_id, 'paid',   extract(year from current_date)::int, 12, 0),
    (p_user_id, 'sick',   extract(year from current_date)::int, 6,  0),
    (p_user_id, 'unpaid', extract(year from current_date)::int, 5,  0)
  on conflict do nothing;

  return jsonb_build_object('success', true, 'profile_id', p_user_id);
end;
$func$ language plpgsql security definer;
