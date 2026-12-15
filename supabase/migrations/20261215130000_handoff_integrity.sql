-- Handoff integrity: completion needs the seeker at the spot, wrong plate
-- digits really count toward the lock, and the same two accounts can hand off
-- at most once a week.
--
-- 1. complete_claim raised INVALID_PLATE_DIGITS after incrementing
--    claim_handoff_secrets.attempt_count, which rolled the increment back. The
--    3-attempt lock never engaged, so a publisher could try all 100 suffixes.
--    Wrong digits now return a row (outcome invalid_digits / locked) so the
--    count is kept.
-- 2. complete_claim requires the seeker's live location to be under 3 minutes
--    old and within 200 m of the spot (plus up to 100 m of reported accuracy).
-- 3. claims: a seeker cannot claim a spot from an account they completed a
--    handoff with, in either direction, in the last 7 days.
--
-- complete_claim's result gains outcome and attempts_remaining, so it is
-- dropped and recreated. seeker_credits stays null unless the handoff
-- completed, so an older client reads a wrong-digit result as a failure.

create or replace function public.distance_meters(
  p_latitude_a double precision,
  p_longitude_a double precision,
  p_latitude_b double precision,
  p_longitude_b double precision
)
returns double precision
language sql
immutable
set search_path = ''
as $$
  select 2 * 6371008.8 * asin(least(1.0, sqrt(
    power(sin(radians((p_latitude_b - p_latitude_a) / 2)), 2)
    + cos(radians(p_latitude_a))
      * cos(radians(p_latitude_b))
      * power(sin(radians((p_longitude_b - p_longitude_a) / 2)), 2)
  )));
$$;

comment on function public.distance_meters(double precision, double precision, double precision, double precision) is
  'Great-circle distance in meters (haversine).';

-- ---------------------------------------------------------------------------
-- Pair limit
-- ---------------------------------------------------------------------------

create or replace function public.claims_enforce_pair_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid;
begin
  select spots.owner_id
  into v_owner_id
  from public.parking_spots as spots
  where spots.id = new.spot_id;

  if v_owner_id is null then
    return new;
  end if;

  if exists (
    select 1
    from public.claims as claims
    join public.parking_spots as spots on spots.id = claims.spot_id
    where claims.status = 'completed'
      and claims.completed_at > pg_catalog.now() - interval '7 days'
      and (
        (claims.seeker_id = new.seeker_id and spots.owner_id = v_owner_id)
        or (claims.seeker_id = v_owner_id and spots.owner_id = new.seeker_id)
      )
  ) then
    raise exception 'PAIR_LIMIT_REACHED' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

revoke all on function public.claims_enforce_pair_limit() from public, anon, authenticated;

drop trigger if exists claims_enforce_pair_limit on public.claims;
create trigger claims_enforce_pair_limit
  before insert on public.claims
  for each row
  execute function public.claims_enforce_pair_limit();

-- ---------------------------------------------------------------------------
-- complete_claim
-- ---------------------------------------------------------------------------

drop function if exists public.complete_claim(uuid, text);

create function public.complete_claim(
  p_claim_id uuid,
  p_plate_suffix text
)
returns table (
  claim_id uuid,
  spot_id uuid,
  seeker_credits integer,
  already_completed boolean,
  outcome text,
  attempts_remaining integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_claim public.claims%rowtype;
  v_spot public.parking_spots%rowtype;
  v_secret public.claim_handoff_secrets%rowtype;
  v_seeker public.profiles%rowtype;
  v_owner public.profiles%rowtype;
  v_profile_count integer;
  v_debit_count integer;
  v_credit_count integer;
  v_seeker_credits integer;
  v_seeker_digits text;
  v_expected_suffix text;
  v_submitted_suffix text;
  v_next_attempt_count integer;
  v_attempts_remaining integer;
  v_max_attempts integer := 3;
  v_live public.claim_live_locations%rowtype;
  v_seeker_distance_m double precision;
  c_seeker_near_spot_m constant double precision := 200;
  c_seeker_location_max_age constant interval := interval '3 minutes';
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = 'P0001';
  end if;

  v_submitted_suffix := public.normalize_license_plate_digits(p_plate_suffix);

  select *
  into v_claim
  from public.claims as claims
  where claims.id = p_claim_id
  for update;

  if not found then
    raise exception 'CLAIM_NOT_FOUND' using errcode = 'P0001';
  end if;

  select *
  into v_spot
  from public.parking_spots as spots
  where spots.id = v_claim.spot_id
  for update;

  if not found then
    raise exception 'HANDOFF_UNAVAILABLE' using errcode = 'P0001';
  end if;

  if v_spot.owner_id is distinct from v_uid then
    raise exception 'NOT_OWNER' using errcode = 'P0001';
  end if;

  if v_claim.status = 'completed' then
    select count(*)
    into v_debit_count
    from public.credit_transactions as tx
    where tx.claim_id = v_claim.id
      and tx.spot_id = v_claim.spot_id
      and tx.user_id = v_claim.seeker_id
      and tx.transaction_type = 'handoff_debit'
      and tx.amount = -1;

    select count(*)
    into v_credit_count
    from public.credit_transactions as tx
    where tx.claim_id = v_claim.id
      and tx.spot_id = v_claim.spot_id
      and tx.user_id = v_spot.owner_id
      and tx.transaction_type = 'handoff_credit'
      and tx.amount = 1;

    if v_debit_count is distinct from 1 or v_credit_count is distinct from 1 then
      raise exception 'INCONSISTENT_COMPLETION_STATE' using errcode = 'P0001';
    end if;

    select profiles.credits
    into v_seeker_credits
    from public.profiles as profiles
    where profiles.id = v_claim.seeker_id;

    if v_seeker_credits is null then
      raise exception 'PROFILE_NOT_FOUND' using errcode = 'P0001';
    end if;

    return query
    select
      v_claim.id,
      v_claim.spot_id,
      v_seeker_credits,
      true,
      'completed'::text,
      null::integer;
    return;
  end if;

  if v_claim.status is distinct from 'active' then
    raise exception 'HANDOFF_UNAVAILABLE' using errcode = 'P0001';
  end if;

  if v_spot.status is distinct from 'claimed' then
    raise exception 'HANDOFF_UNAVAILABLE' using errcode = 'P0001';
  end if;

  if v_spot.handoff_started_at is null then
    perform public.auto_start_claimed_handoff_if_due(v_spot.id);

    select *
    into v_spot
    from public.parking_spots as spots
    where spots.id = v_claim.spot_id;
  end if;

  if v_spot.handoff_started_at is null then
    raise exception 'HANDOFF_NOT_STARTED' using errcode = 'P0001';
  end if;

  if v_spot.expires_at <= pg_catalog.now() then
    raise exception 'HANDOFF_UNAVAILABLE' using errcode = 'P0001';
  end if;

  select *
  into v_secret
  from public.claim_handoff_secrets as secrets
  where secrets.claim_id = v_claim.id
  for update;

  if not found then
    raise exception 'HANDOFF_UNAVAILABLE' using errcode = 'P0001';
  end if;

  if v_secret.locked_until is not null
    and v_secret.locked_until > pg_catalog.now() then
    raise exception 'HANDOFF_TEMPORARILY_LOCKED' using errcode = 'P0001';
  end if;

  if v_secret.locked_until is not null
    and v_secret.locked_until <= pg_catalog.now() then
    update public.claim_handoff_secrets as secrets
    set
      attempt_count = 0,
      locked_until = null
    where secrets.claim_id = v_claim.id;

    v_secret.attempt_count := 0;
    v_secret.locked_until := null;
  end if;

  -- The seeker must be at the spot: a recent live location within range.
  -- Checked before the digits so a publisher cannot guess while the seeker
  -- is elsewhere, and so it does not use up an attempt.
  select *
  into v_live
  from public.claim_live_locations as live
  where live.claim_id = v_claim.id;

  if not found
    or v_live.updated_at < pg_catalog.now() - c_seeker_location_max_age then
    raise exception 'SEEKER_LOCATION_UNKNOWN' using errcode = 'P0001';
  end if;

  v_seeker_distance_m := public.distance_meters(
    v_live.latitude,
    v_live.longitude,
    v_spot.latitude,
    v_spot.longitude
  );

  if v_seeker_distance_m
    > c_seeker_near_spot_m + least(v_live.accuracy_meters, 100) then
    raise exception 'SEEKER_NOT_NEARBY' using errcode = 'P0001';
  end if;

  -- Current active seeker's stored plate — never returned to the publisher.
  select public.normalize_license_plate_digits(profiles.license_plate)
  into v_seeker_digits
  from public.profiles as profiles
  where profiles.id = v_claim.seeker_id;

  if v_seeker_digits is null or char_length(v_seeker_digits) < 2 then
    raise exception 'HANDOFF_UNAVAILABLE' using errcode = 'P0001';
  end if;

  v_expected_suffix := right(v_seeker_digits, 2);

  if char_length(v_submitted_suffix) is distinct from 2
    or v_submitted_suffix is distinct from v_expected_suffix then
    v_next_attempt_count := v_secret.attempt_count + 1;
    v_attempts_remaining := v_max_attempts - v_next_attempt_count;

    update public.claim_handoff_secrets as secrets
    set
      attempt_count = v_next_attempt_count,
      locked_until = case
        when v_next_attempt_count >= v_max_attempts
          then pg_catalog.now() + interval '2 minutes'
        else secrets.locked_until
      end
    where secrets.claim_id = v_claim.id;

    -- Return instead of raising: an exception would roll back the attempt
    -- count above, and the lock would never engage.
    return query
    select
      v_claim.id,
      v_claim.spot_id,
      null::integer,
      false,
      case
        when v_next_attempt_count >= v_max_attempts then 'locked'
        else 'invalid_digits'
      end,
      greatest(v_attempts_remaining, 0);
    return;
  end if;

  perform profiles.id
  from public.profiles as profiles
  where profiles.id in (v_claim.seeker_id, v_spot.owner_id)
  order by profiles.id
  for update;

  select count(*)
  into v_profile_count
  from public.profiles as profiles
  where profiles.id in (v_claim.seeker_id, v_spot.owner_id);

  if v_profile_count is distinct from 2 then
    raise exception 'PROFILE_NOT_FOUND' using errcode = 'P0001';
  end if;

  select *
  into v_seeker
  from public.profiles as profiles
  where profiles.id = v_claim.seeker_id;

  select *
  into v_owner
  from public.profiles as profiles
  where profiles.id = v_spot.owner_id;

  if v_seeker.id is null or v_owner.id is null then
    raise exception 'PROFILE_NOT_FOUND' using errcode = 'P0001';
  end if;

  if v_seeker.credits < 1 then
    raise exception 'INSUFFICIENT_CREDITS' using errcode = 'P0001';
  end if;

  update public.claims as claims
  set
    status = 'completed',
    completed_at = pg_catalog.now()
  where claims.id = v_claim.id;

  update public.parking_spots as spots
  set
    status = 'completed',
    updated_at = pg_catalog.now()
  where spots.id = v_spot.id;

  update public.profiles as profiles
  set
    credits = profiles.credits - 1,
    updated_at = pg_catalog.now()
  where profiles.id = v_seeker.id
  returning profiles.credits into v_seeker_credits;

  update public.profiles as profiles
  set
    credits = profiles.credits + 1,
    updated_at = pg_catalog.now()
  where profiles.id = v_owner.id;

  insert into public.credit_transactions (
    user_id,
    spot_id,
    claim_id,
    amount,
    transaction_type
  )
  values
    (v_seeker.id, v_spot.id, v_claim.id, -1, 'handoff_debit'),
    (v_owner.id, v_spot.id, v_claim.id, 1, 'handoff_credit');

  update public.claim_handoff_secrets as secrets
  set
    attempt_count = 0,
    locked_until = null
  where secrets.claim_id = v_claim.id;

  return query
  select
    v_claim.id,
    v_spot.id,
    v_seeker_credits,
    false,
    'completed'::text,
    null::integer;
end;
$$;


comment on function public.complete_claim(uuid, text) is
  'Publisher completes an active claim when the seeker is at the spot and the last two plate digits match. Wrong digits return outcome invalid_digits or locked (3 attempts, then 2 minutes). Transfers 1 credit once.';

revoke all on function public.complete_claim(uuid, text) from public;
revoke all on function public.complete_claim(uuid, text) from anon;
grant execute on function public.complete_claim(uuid, text) to authenticated;
