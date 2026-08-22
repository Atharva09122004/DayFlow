-- ============================================================
-- Dayflow HRMS — RLS Patch
-- Run this in your Supabase SQL Editor if you already ran
-- the 01_init_dayflow.sql migration.
-- ============================================================

-- 1. Allow any authenticated user to INSERT a company (needed for sign-up)
create policy "companies_insert_authenticated" on companies
  for insert with check (auth.uid() is not null);

-- 2. Allow a user to SELECT their own company
create policy "companies_select_own" on companies
  for select using (id = current_company_id());

-- 3. Allow admin to UPDATE their company
create policy "companies_update_admin" on companies
  for update using (id = current_company_id() and is_admin());

-- 4. Fix profile INSERT: allow any authenticated user to insert their OWN profile
--    (the old policy "select count(*) = 0" doesn't work reliably)
drop policy if exists "profiles_insert_admin" on profiles;
create policy "profiles_insert_own_or_admin" on profiles
  for insert with check (
    id = auth.uid()      -- user inserting their own profile (sign-up / add employee)
    or is_admin()        -- admin inserting another profile
  );
