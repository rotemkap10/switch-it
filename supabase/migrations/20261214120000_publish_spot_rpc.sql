-- Publishing goes through publish_spot(); clients lose direct writes.
--
-- Before: authenticated had INSERT/UPDATE on parking_spots and RLS checked only
-- owner_id + status, so a hand-written REST call could set any available_at /
-- expires_at / handoff_started_at and bypass the 0-10 minute horizon, the
-- 3-minute window, and the 5-minute cap.
--
-- Deploy together with the publishSpot server action that calls this RPC:
-- the previous action inserts directly and fails once the grants are revoked.

create or replace function public.publish_spot(
  p_latitude double precision,
  p_longitude double precision,
  p_address text,
  p_available_in_minutes integer
)
returns table (
  spot_id uuid,
  available_at timestamptz,
  expires_at timestamptz,
  handoff_started_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_now timestamptz;
  v_address text;
  v_spot_id uuid;
  v_available_at timestamptz;
  v_expires_at timestamptz;
  v_started_at timestamptz;
  v_constraint_name text;
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = 'P0001';
  end if;

  -- NaN sorts above every number in Postgres, so the upper bounds reject it.
  if p_latitude is null
    or p_longitude is null
    or p_latitude < -90
    or p_latitude > 90
    or p_longitude < -180
    or p_longitude > 180 then
    raise exception 'INVALID_SPOT_COORDINATES' using errcode = 'P0001';
  end if;

  if p_available_in_minutes is null
    or p_available_in_minutes < 0
    or p_available_in_minutes > 10 then
    raise exception 'INVALID_LEAVE_DELAY' using errcode = 'P0001';
  end if;

  v_address := nullif(btrim(coalesce(p_address, '')), '');
  if char_length(v_address) > 200 then
    raise exception 'INVALID_SPOT_ADDRESS' using errcode = 'P0001';
  end if;

  v_now := pg_catalog.now();
  v_available_at := v_now + make_interval(mins => p_available_in_minutes);

  if p_available_in_minutes = 0 then
    -- Now: the live 3-minute window starts immediately.
    v_started_at := v_now;
    v_expires_at := v_now + interval '3 minutes';
  else
    -- Scheduled: an unclaimed listing ends at the promised departure.
    v_started_at := null;
    v_expires_at := v_available_at;
  end if;

  begin
    insert into public.parking_spots (
      owner_id,
      latitude,
      longitude,
      address,
      available_at,
      expires_at,
      handoff_started_at
    )
    values (
      v_uid,
      p_latitude,
      p_longitude,
      v_address,
      v_available_at,
      v_expires_at,
      v_started_at
    )
    returning id into v_spot_id;
  exception
    when unique_violation then
      get stacked diagnostics
        v_constraint_name = constraint_name;

      if v_constraint_name = 'parking_spots_one_open_per_owner' then
        raise exception 'OPEN_SPOT_EXISTS' using errcode = 'P0001';
      end if;
      raise;
  end;

  return query
  select
    v_spot_id,
    v_available_at,
    v_expires_at,
    v_started_at;
end;
$$;

comment on function public.publish_spot(double precision, double precision, text, integer) is
  'Publish a parking spot for auth.uid(). Timing is computed from the database clock; delay is 0-10 minutes.';

revoke all on function public.publish_spot(double precision, double precision, text, integer) from public;
revoke all on function public.publish_spot(double precision, double precision, text, integer) from anon;
grant execute on function public.publish_spot(double precision, double precision, text, integer) to authenticated;

-- All parking_spots writes now go through SECURITY DEFINER RPCs.
drop policy if exists parking_spots_insert_own on public.parking_spots;
drop policy if exists parking_spots_update_own_available on public.parking_spots;
revoke insert, update on table public.parking_spots from authenticated;
