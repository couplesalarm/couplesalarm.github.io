-- Native trial starts are only reported after an explicit one-time opt-in.
-- Keep these events independent of website analytics and advertising.
create table public.couples_alarm_native_trial_activations (
  receipt_hash text primary key check (receipt_hash ~ '^[0-9a-f]{64}$'),
  platform text not null check (platform in ('ios', 'android')),
  received_day date not null default ((now() at time zone 'UTC')::date)
);

alter table public.couples_alarm_native_trial_activations enable row level security;
revoke all on public.couples_alarm_native_trial_activations from public, anon, authenticated;
grant select, insert on public.couples_alarm_native_trial_activations to service_role;

create function public.couples_alarm_native_trial_counts(from_day date, until_day date)
returns table (day date, platform text, activations bigint)
language sql stable set search_path = '' set statement_timeout = '10s' as $$
  select received_day, t.platform, count(*)
  from public.couples_alarm_native_trial_activations t
  where received_day >= from_day and received_day < until_day
  group by received_day, t.platform
  order by received_day, t.platform;
$$;
revoke all on function public.couples_alarm_native_trial_counts(date, date) from public, anon, authenticated;
grant execute on function public.couples_alarm_native_trial_counts(date, date) to service_role;
