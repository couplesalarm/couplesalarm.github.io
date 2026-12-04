\set ON_ERROR_STOP on
select :'HOST' = '127.0.0.1' and :'PORT' = '55441' as local_test \gset
\if :local_test
\else
  \echo Refusing to run native-trial fixture outside the isolated local database.
  \quit
\endif

create role anon;
create role authenticated;
create role service_role bypassrls;
\i supabase/migrations/20261204031751_add_opt_in_native_trial_counts.sql
set timezone = 'UTC';

do $$ begin
  assert not has_table_privilege('anon', 'public.couples_alarm_native_trial_activations', 'SELECT');
  assert not has_table_privilege('authenticated', 'public.couples_alarm_native_trial_activations', 'INSERT');
  assert not has_function_privilege('anon', 'public.couples_alarm_native_trial_counts(date,date)', 'EXECUTE');
end $$;

set role service_role;
insert into public.couples_alarm_native_trial_activations (platform, receipt_hash) values
  ('ios', repeat('0',64)),
  ('android', repeat('1',64));
insert into public.couples_alarm_native_trial_activations (platform, receipt_hash)
values ('ios', repeat('0',64))
on conflict (receipt_hash) do nothing;

do $$ begin
  assert (select count(*) from public.couples_alarm_native_trial_activations) = 2;
  assert (select activations from public.couples_alarm_native_trial_counts(current_date, current_date+1) where platform='ios') = 1;
  assert (select activations from public.couples_alarm_native_trial_counts(current_date, current_date+1) where platform='android') = 1;
  assert not exists (select * from public.couples_alarm_native_trial_counts(current_date-1, current_date));
  begin
    insert into public.couples_alarm_native_trial_activations (platform, receipt_hash)
    values ('web', repeat('2',64));
    raise exception 'invalid platform accepted';
  exception when check_violation then null; end;
  begin
    insert into public.couples_alarm_native_trial_activations (platform, receipt_hash)
    values ('ios', 'personal-id');
    raise exception 'invalid receipt accepted';
  exception when check_violation then null; end;
end $$;
