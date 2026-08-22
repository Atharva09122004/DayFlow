-- ============================================================
-- Dayflow HRMS — Login ID lookup function
-- Run this in your Supabase SQL Editor
-- ============================================================

create or replace function get_email_by_login_id(p_login_id text)
returns text as $func$
declare
  v_email text;
begin
  select email into v_email
  from profiles
  where upper(login_id) = upper(p_login_id);
  
  return v_email;
end;
$func$ language plpgsql security definer;
