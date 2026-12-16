-- Web Push: handoff notifications in the browser and the installed PWA,
-- through the same outbox (handoff_notification_events) and sender
-- (send-handoff-push) as native push.
--
-- A web device stores the subscription endpoint in push_token and the
-- browser's keys in web_p256dh / web_auth. Endpoints are limited to the
-- browsers' push services, so the sender never posts to an arbitrary URL.

alter table public.push_devices
  add column if not exists web_p256dh text,
  add column if not exists web_auth text;

comment on column public.push_devices.web_p256dh is
  'Web Push only: the browser subscription''s P-256 public key (base64url).';
comment on column public.push_devices.web_auth is
  'Web Push only: the browser subscription''s auth secret (base64url).';

alter table public.push_devices
  drop constraint if exists push_devices_platform_check;
alter table public.push_devices
  add constraint push_devices_platform_check
  check (platform in ('ios', 'android', 'web'));

create or replace function public.is_allowed_web_push_endpoint(p_endpoint text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_endpoint is not null
    and char_length(p_endpoint) <= 2048
    and p_endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/';
$$;

comment on function public.is_allowed_web_push_endpoint(text) is
  'Push services of Chrome/Edge/Android, Firefox, Safari and Windows. Mirrors isAllowedWebPushEndpoint in supabase/functions/_shared/web-push.ts.';

alter table public.push_devices
  drop constraint if exists push_devices_web_subscription_valid;
alter table public.push_devices
  add constraint push_devices_web_subscription_valid
  check (
    platform <> 'web'
    or (
      public.is_allowed_web_push_endpoint(push_token)
      and web_p256dh ~ '^[A-Za-z0-9_-]{86,88}$'
      and web_auth ~ '^[A-Za-z0-9_-]{21,24}$'
    )
  );

comment on table public.push_devices is
  'Push targets: native tokens (ios, android) and Web Push subscriptions (web). One row per install; token unique. Private to the owning user.';

create or replace function public.upsert_web_push_subscription(
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_device_install_id text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_id uuid;
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = 'P0001';
  end if;

  if not exists (
    select 1
    from public.profiles as profiles
    where profiles.id = v_uid
      and profiles.deleted_at is null
  ) then
    raise exception 'PROFILE_NOT_FOUND' using errcode = 'P0001';
  end if;

  if not public.is_allowed_web_push_endpoint(p_endpoint)
    or p_p256dh is null
    or p_p256dh !~ '^[A-Za-z0-9_-]{86,88}$'
    or p_auth is null
    or p_auth !~ '^[A-Za-z0-9_-]{21,24}$'
  then
    raise exception 'INVALID_SUBSCRIPTION' using errcode = 'P0001';
  end if;

  if p_device_install_id is null or char_length(p_device_install_id) < 8 then
    raise exception 'INVALID_INSTALL' using errcode = 'P0001';
  end if;

  -- A subscription belongs to one row: drop any other holder (another
  -- account signed in on the same browser).
  delete from public.push_devices as devices
  where devices.push_token = p_endpoint
    and not (
      devices.user_id = v_uid
      and devices.device_install_id = p_device_install_id
    );

  insert into public.push_devices as devices (
    user_id,
    platform,
    push_token,
    web_p256dh,
    web_auth,
    device_install_id,
    enabled,
    last_error,
    updated_at,
    last_seen_at
  )
  values (
    v_uid,
    'web',
    p_endpoint,
    p_p256dh,
    p_auth,
    p_device_install_id,
    true,
    null,
    pg_catalog.now(),
    pg_catalog.now()
  )
  on conflict (user_id, device_install_id) do update
  set
    platform = 'web',
    push_token = excluded.push_token,
    web_p256dh = excluded.web_p256dh,
    web_auth = excluded.web_auth,
    enabled = true,
    last_error = null,
    updated_at = pg_catalog.now(),
    last_seen_at = pg_catalog.now()
  returning devices.id into v_id;

  return v_id;
end;
$$;

comment on function public.upsert_web_push_subscription(text, text, text, text) is
  'Saves this browser''s Web Push subscription for the signed-in user. disable_push_device turns it off on logout.';

revoke all on function public.is_allowed_web_push_endpoint(text) from public, anon;
grant execute on function public.is_allowed_web_push_endpoint(text) to authenticated, service_role;

revoke all on function public.upsert_web_push_subscription(text, text, text, text) from public, anon;
grant execute on function public.upsert_web_push_subscription(text, text, text, text) to authenticated;
