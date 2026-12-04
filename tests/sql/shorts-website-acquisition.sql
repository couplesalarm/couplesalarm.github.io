\set ON_ERROR_STOP on
-- The inherited fixture refuses to run outside the isolated local test port.
\i tests/sql/reliability.sql
\i supabase/migrations/20261016234000_add_beta_android_funnel.sql
\i supabase/migrations/20261017053500_group_growth_pages_by_real_path.sql
\i supabase/migrations/20261204010340_add_shorts_website_acquisition.sql
begin;
insert into public.couples_alarm_page_views(path, visitor_hash, event_type, campaign, event_key, qa_reason)
select path, repeat('s',32), event_type, campaign, md5(receipt), qa_reason
from (values
  ('/',                'page_view',           'two_store_shorts_20261129', 'visit',       null),
  ('/download/',       'app_store_click',     'two_store_shorts_20261129', 'app-store',   null),
  ('/download/',       'play_store_click',    'two_store_shorts_20261129', 'play-store',  null),
  ('/download/',       'play_store_click',    'two_store_shorts_20261129', 'play-store',  null),
  ('/how-it-works/',   'beta_play_click',     'two_store_shorts_20261129', 'legacy',      null),
  ('/beta/android/',   'beta_play_click',     'two_store_shorts_20261129', 'beta',        null),
  ('/compatibility/',  'tone_check_complete', 'two_store_shorts_20261129', 'tone',        null),
  ('/',                'tone_check_complete', 'tracking_qa',              'qa',          null),
  ('/',                'tone_check_complete', 'two_store_shorts_20261129', 'known-qa',    'operator_cta_check')
) event(path, event_type, campaign, receipt, qa_reason)
on conflict(event_key) do nothing;

set local role service_role;
do $$ declare short_funnel record; begin
  select * into strict short_funnel
    from public.couples_alarm_website_funnel(current_date, current_date+1)
    where campaign = 'two_store_shorts_20261129';
  assert short_funnel.page_views = 1, 'recorded one site view';
  assert short_funnel.app_store_clicks = 1, 'recorded one Apple link click';
  assert short_funnel.play_store_clicks = 2, 'legacy public clicks included, replay and beta excluded';
  assert short_funnel.tone_checks_completed = 1, 'QA and replay do not inflate tone check completions';
  assert not exists (
    select from public.couples_alarm_website_funnel(current_date, current_date+1)
    where campaign = 'tracking_qa'
  ), 'exclude explicit QA';
  assert not has_function_privilege('anon','public.couples_alarm_website_funnel(timestamptz,timestamptz)','EXECUTE');
  assert not has_function_privilege('authenticated','public.couples_alarm_website_funnel(timestamptz,timestamptz)','EXECUTE');
  assert not has_table_privilege('anon','public.couples_alarm_page_views','SELECT');
  assert not has_table_privilege('authenticated','public.couples_alarm_page_views','INSERT');
  begin
    insert into public.couples_alarm_page_views(path, visitor_hash, event_type)
    values('/', repeat('s',32), 'tone_check_complete');
    raise exception 'accepted a completion without an event key';
  exception when check_violation then null; end;
end $$;
rollback;
