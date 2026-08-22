-- ============================================================
-- Dayflow HRMS — Helper Functions & Time Off RLS Enhancement
-- Run this in Supabase SQL Editor
-- ============================================================

-- Ensure helper functions are rock solid with plpgsql and security definer
create or replace function current_company_id() returns uuid as $func$
declare
  v_company_id uuid;
begin
  select company_id into v_company_id from profiles where id = auth.uid();
  return v_company_id;
end;
$func$ language plpgsql stable security definer;

create or replace function is_admin() returns boolean as $func$
declare
  v_is_admin boolean;
begin
  select (role = 'admin') into v_is_admin from profiles where id = auth.uid();
  return coalesce(v_is_admin, false);
end;
$func$ language plpgsql stable security definer;

-- Refresh time off requests RLS policies
drop policy if exists "timeoff_select" on time_off_requests;
create policy "timeoff_select" on time_off_requests
  for select using (
    profile_id = auth.uid()
    or is_admin()
  );

drop policy if exists "timeoff_insert_own" on time_off_requests;
create policy "timeoff_insert_own" on time_off_requests
  for insert with check (
    profile_id = auth.uid()
    or is_admin()
  );

drop policy if exists "timeoff_admin_review" on time_off_requests;
create policy "timeoff_admin_review" on time_off_requests
  for update using (
    profile_id = auth.uid()
    or is_admin()
  );
