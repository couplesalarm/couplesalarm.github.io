-- Extend the first-party event log without changing existing records or grants.
alter table public.couples_alarm_page_views
  drop constraint couples_alarm_page_views_campaign_check,
  add constraint couples_alarm_page_views_campaign_check check (
    campaign is null or campaign in (
      'owned_website', 'paid_facebook_iphone', 'paid_instagram_iphone',
      'paid_instagram_snooze_v14', 'paid_ig_snooze_asian_v15', 'paid_ig_snooze_white_v15',
      'paid_ig_snooze_black_v15', 'paid_youtube_iphone', 'paid_tiktok_iphone',
      'tracking_qa', 'two_store_shorts_20261129')),
  drop constraint couples_alarm_page_views_event_type_check,
  add constraint couples_alarm_page_views_event_type_check check (
    event_type in ('page_view','app_store_click','app_store_visible','foreground_10s',
      'beta_group_click','beta_optin_click','beta_play_click','play_store_click','tone_check_complete')),
  drop constraint couples_alarm_diagnostic_shape,
  add constraint couples_alarm_diagnostic_shape check (
    (diagnostics_version is null and device_class is null
      or diagnostics_version is not distinct from 1 and device_class is not null)
    and not (diagnostic_key is not null and event_key is not null)
    and (event_type in ('page_view','app_store_click','beta_group_click','beta_optin_click','beta_play_click')
        and diagnostic_key is null
      or event_type in ('play_store_click','tone_check_complete') and event_key is not null
      or event_type in ('app_store_visible','foreground_10s')
        and diagnostics_version is not distinct from 1
        and (diagnostic_key is not null or event_key is not null))),
  add constraint couples_alarm_new_acquisition_path check (
    (event_type <> 'tone_check_complete' or path in ('/', '/compatibility/'))
    and (event_type <> 'play_store_click' or path <> '/beta/android/'));

-- Reporting keeps public Play clicks separate from the retired beta funnel.
-- Legacy public beta_play_click rows still count; genuine beta steps don't.
create function public.couples_alarm_website_funnel(range_start timestamptz, range_end timestamptz)
returns table (
  day date, campaign text, page_views bigint, app_store_clicks bigint,
  play_store_clicks bigint, tone_checks_completed bigint
)
language sql stable set search_path = '' set statement_timeout = '10s' as $$
  select (viewed_at at time zone 'UTC')::date, coalesce(v.campaign, 'unattributed'),
    count(*) filter (where event_type = 'page_view'),
    count(*) filter (where event_type = 'app_store_click'),
    count(*) filter (where event_type in ('play_store_click', 'beta_play_click')),
    count(*) filter (where event_type = 'tone_check_complete')
  from public.couples_alarm_page_views v
  where viewed_at >= range_start and viewed_at < range_end
    and v.campaign is distinct from 'tracking_qa' and qa_reason is null
    and path <> '/beta/android/'
    and event_type in ('page_view','app_store_click','play_store_click','beta_play_click','tone_check_complete')
  group by 1, 2
  order by 1, 2;
$$;

revoke all on function public.couples_alarm_website_funnel(timestamptz, timestamptz)
  from public, anon, authenticated;
grant execute on function public.couples_alarm_website_funnel(timestamptz, timestamptz) to service_role;
