-- First-party error and usage reporting for the pilot.
--
-- Signed-in clients write through report_app_event(); nobody can read the table
-- through the API. Read it from the SQL editor (docs/pilot-monitoring.md).
-- The client removes coordinates, plates, emails, and tokens before sending.

create table public.app_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  occurred_at timestamptz not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  name text not null,
  code text,
  message text,
  stack text,
  route text,
  platform text,
  app_version text,
  claim_id uuid,

  constraint app_events_kind_allowed check (
    kind in ('app_opened', 'action_failed', 'load_failed', 'client_error')
  )
);

comment on table public.app_events is
  'Client-reported errors and app opens. Never coordinates, plates, or tokens. Deleted after 30 days.';

create index app_events_user_created_idx
  on public.app_events (user_id, created_at desc);
create index app_events_created_idx
  on public.app_events (created_at desc);

alter table public.app_events enable row level security;
revoke all on table public.app_events from public, anon, authenticated;

create or replace function public.report_app_event(
  p_kind text,
  p_name text,
  p_occurred_at timestamptz,
  p_code text default null,
  p_message text default null,
  p_stack text default null,
  p_route text default null,
  p_platform text default null,
  p_app_version text default null,
  p_claim_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_now timestamptz;
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = 'P0001';
  end if;

  v_now := pg_catalog.now();

  -- Drop silently: a client stuck in an error loop must not fill the table.
  if (
    select count(*)
    from public.app_events as e
    where e.user_id = v_uid
      and e.created_at > v_now - interval '1 hour'
  ) >= 100 then
    return;
  end if;

  insert into public.app_events (
    occurred_at, user_id, kind, name, code, message, stack,
    route, platform, app_version, claim_id
  )
  values (
    -- Reports can be delivered late, after the phone is back online.
    greatest(least(coalesce(p_occurred_at, v_now), v_now), v_now - interval '1 day'),
    v_uid,
    p_kind,
    left(p_name, 80),
    left(p_code, 80),
    left(p_message, 500),
    left(p_stack, 2000),
    left(p_route, 200),
    left(p_platform, 20),
    left(p_app_version, 40),
    p_claim_id
  );
end;
$$;

comment on function public.report_app_event(text, text, timestamptz, text, text, text, text, text, text, uuid) is
  'Record one client event for auth.uid(). At most 100 per user per hour; extra events are ignored.';

revoke all on function public.report_app_event(text, text, timestamptz, text, text, text, text, text, text, uuid)
  from public, anon;
grant execute on function public.report_app_event(text, text, timestamptz, text, text, text, text, text, text, uuid)
  to authenticated;

select cron.schedule(
  'switch-it-app-events-retention',
  '17 3 * * *',
  $$delete from public.app_events where created_at < now() - interval '30 days';$$
);
