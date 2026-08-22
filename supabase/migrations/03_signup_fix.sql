-- ============================================================
-- Dayflow HRMS — Sign-up Fix Patch
-- Run this in Supabase SQL Editor AFTER 01_init_dayflow.sql
-- ============================================================

-- Fix 1: generate_login_id with SECURITY DEFINER
create or replace function generate_login_id(p_company_id uuid)
returns text as $$
declare
  v_prefix text;
  v_seq    int;
begin
  update companies
    set login_seq = login_seq + 1
    where id = p_company_id
    returning login_id_prefix, login_seq
    into v_prefix, v_seq;
  return v_prefix || lpad(v_seq::text, 4, '0');
end;
$$ language plpgsql security definer;

-- Fix 2: Atomic company + profile creation (bypasses RLS)
create or replace function setup_new_company(
  p_user_id      uuid,
  p_company_name text,
  p_prefix       text,
  p_admin_name   text,
  p_email        text,
  p_phone        text,
  p_avatar_url   text
) returns jsonb as $$
declare
  v_company_id uuid;
  v_login_id   text;
begin
  -- Create company row
  insert into companies(name, login_id_prefix)
    values(p_company_name, upper(p_prefix))
    returning id into v_company_id;

  -- Increment sequence and build login ID
  update companies
    set login_seq = login_seq + 1
    where id = v_company_id
    returning login_id_prefix || lpad(login_seq::text, 4, '0')
    into v_login_id;

  -- Create admin profile row
  insert into profiles(
    id, company_id, login_id, full_name,
    email, role, phone, avatar_url, date_of_joining
  ) values (
    p_user_id, v_company_id, v_login_id, p_admin_name,
    p_email, 'admin', nullif(p_phone, ''), p_avatar_url, current_date
  );

  return jsonb_build_object(
    'company_id', v_company_id,
    'login_id',   v_login_id
  );
end;
$$ language plpgsql security definer;
