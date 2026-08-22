-- ============================================================
-- Dayflow HRMS — Automatic Time Off Balance Deduction & Sync
-- Run this in your Supabase SQL Editor
-- ============================================================

-- 1. Trigger function to update time_off_balances and send notification on review
create or replace function sync_time_off_balance_on_approval()
returns trigger as $func$
declare
  v_year int;
  v_days numeric;
begin
  v_year := extract(year from coalesce(NEW.start_date, current_date))::int;
  v_days := coalesce(NEW.days_requested, (NEW.end_date - NEW.start_date + 1)::numeric, 1);

  -- Ensure balance row exists for this employee, leave type and year
  insert into time_off_balances(profile_id, time_off_type, year, allocated_days, used_days)
  values (
    NEW.profile_id,
    NEW.time_off_type,
    v_year,
    case when NEW.time_off_type = 'paid' then 12 when NEW.time_off_type = 'sick' then 6 else 5 end,
    0
  )
  on conflict (profile_id, time_off_type, year) do nothing;

  -- If status transitioned to 'approved'
  if (NEW.status = 'approved' and (OLD is null or OLD.status is distinct from 'approved')) then
    update time_off_balances
    set used_days = used_days + v_days
    where profile_id = NEW.profile_id
      and time_off_type = NEW.time_off_type
      and year = v_year;

    -- Send notification to employee
    insert into notifications(profile_id, message)
    values (
      NEW.profile_id,
      'Your ' || NEW.time_off_type || ' leave request for ' || v_days || ' day(s) has been approved!'
    );

  -- If status transitioned from 'approved' to something else (e.g. rejected)
  elsif (OLD is not null and OLD.status = 'approved' and NEW.status is distinct from 'approved') then
    update time_off_balances
    set used_days = greatest(0, used_days - v_days)
    where profile_id = NEW.profile_id
      and time_off_type = NEW.time_off_type
      and year = v_year;

    -- Send notification to employee
    insert into notifications(profile_id, message)
    values (
      NEW.profile_id,
      'Your ' || NEW.time_off_type || ' leave request for ' || v_days || ' day(s) was ' || NEW.status || '.'
    );
  end if;

  return NEW;
end;
$func$ language plpgsql security definer;

-- 2. Attach trigger to time_off_requests
drop trigger if exists trg_sync_time_off_balance on time_off_requests;
create trigger trg_sync_time_off_balance
after insert or update of status on time_off_requests
for each row
execute function sync_time_off_balance_on_approval();

-- 3. Recalculate and synchronize all current balances from already approved requests
do $$
declare
  r record;
begin
  -- Reset all used_days to 0
  update time_off_balances set used_days = 0;

  -- Re-accumulate for all approved requests
  for r in (
    select profile_id, time_off_type, extract(year from start_date)::int as req_year, sum(days_requested) as total_used
    from time_off_requests
    where status = 'approved'
    group by profile_id, time_off_type, extract(year from start_date)::int
  ) loop
    insert into time_off_balances(profile_id, time_off_type, year, allocated_days, used_days)
    values (
      r.profile_id,
      r.time_off_type,
      r.req_year,
      case when r.time_off_type = 'paid' then 12 when r.time_off_type = 'sick' then 6 else 5 end,
      r.total_used
    )
    on conflict (profile_id, time_off_type, year)
    do update set used_days = excluded.used_days;
  end loop;
end;
$$;
