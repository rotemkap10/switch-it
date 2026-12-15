-- Vehicles are verified against the Ministry of Transport registry before an
-- account can publish or claim a spot.
--
-- The verify-vehicle Edge Function (service role) looks the plate up in the
-- public registry on data.gov.il, checks the last four characters of the
-- chassis number (VIN), and then calls save_verified_vehicle. Clients can no
-- longer write license_plate themselves, so a plate on a profile with
-- plate_verified_at set always went through that check.
--
-- One verified account per plate. An operator can let a second account share
-- a plate (for example a couple with one car) by setting plate_shared_allowed.
--
-- Existing accounts keep their plate but have plate_verified_at = null, so the
-- app asks them to verify before their next publish or claim.

alter table public.profiles
  add column if not exists plate_verified_at timestamptz,
  add column if not exists plate_shared_allowed boolean not null default false;

comment on column public.profiles.plate_verified_at is
  'When verify-vehicle matched license_plate and the VIN suffix against the Ministry of Transport registry. Null = not verified; publish and claim are refused.';
comment on column public.profiles.plate_shared_allowed is
  'Operator-only. True lets this account use a plate another verified account already holds.';

comment on constraint profiles_license_plate_digits_allowed on public.profiles is
  'Canonical stored plates are digits only, length 5–8. NULL allowed for incomplete onboarding. Verified plates are unique unless plate_shared_allowed.';

-- license_plate is written only by save_verified_vehicle.
revoke update on table public.profiles from authenticated;
grant update (
  display_name,
  vehicle_make,
  vehicle_model,
  vehicle_year,
  vehicle_color,
  vehicle_type
) on table public.profiles to authenticated;

create unique index if not exists profiles_verified_plate_unique
  on public.profiles (license_plate)
  where plate_verified_at is not null and not plate_shared_allowed;

-- ---------------------------------------------------------------------------
-- Attempt log: limits guessing of VIN suffixes and plate enumeration.
-- ---------------------------------------------------------------------------

create table if not exists public.vehicle_verification_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  attempted_at timestamptz not null default pg_catalog.now(),
  succeeded boolean not null
);

comment on table public.vehicle_verification_attempts is
  'One row per registry check by verify-vehicle. No plate or VIN is stored.';

create index if not exists vehicle_verification_attempts_user_time
  on public.vehicle_verification_attempts (user_id, attempted_at desc);

alter table public.vehicle_verification_attempts enable row level security;
revoke all on table public.vehicle_verification_attempts from public;
revoke all on table public.vehicle_verification_attempts from anon;
revoke all on table public.vehicle_verification_attempts from authenticated;

-- Returns true when the user may try again. Failed checks in the last hour
-- are capped at 5; successful ones do not count.
create or replace function public.vehicle_verification_allowed(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select count(*) < 5
  from public.vehicle_verification_attempts as attempts
  where attempts.user_id = p_user_id
    and not attempts.succeeded
    and attempts.attempted_at > pg_catalog.now() - interval '1 hour';
$$;

create or replace function public.record_vehicle_verification_attempt(
  p_user_id uuid,
  p_succeeded boolean
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.vehicle_verification_attempts (user_id, succeeded)
  values (p_user_id, p_succeeded);

  delete from public.vehicle_verification_attempts as attempts
  where attempts.attempted_at < pg_catalog.now() - interval '30 days';
$$;

-- ---------------------------------------------------------------------------
-- save_verified_vehicle: the only writer of license_plate.
-- ---------------------------------------------------------------------------

create or replace function public.save_verified_vehicle(
  p_user_id uuid,
  p_license_plate text,
  p_vehicle_make text,
  p_vehicle_model text,
  p_vehicle_year integer,
  p_vehicle_color text,
  p_vehicle_type text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rows integer;
begin
  if p_license_plate is null or p_license_plate !~ '^[0-9]{5,8}$' then
    raise exception 'INVALID_PLATE' using errcode = 'P0001';
  end if;

  if exists (
    select 1
    from public.profiles as profiles
    where profiles.license_plate = p_license_plate
      and profiles.id <> p_user_id
      and profiles.plate_verified_at is not null
      and not profiles.plate_shared_allowed
  ) and not exists (
    select 1
    from public.profiles as profiles
    where profiles.id = p_user_id
      and profiles.plate_shared_allowed
  ) then
    raise exception 'PLATE_TAKEN' using errcode = 'P0001';
  end if;

  begin
    update public.profiles as profiles
    set
      license_plate = p_license_plate,
      vehicle_make = p_vehicle_make,
      vehicle_model = p_vehicle_model,
      vehicle_year = p_vehicle_year,
      vehicle_color = p_vehicle_color,
      vehicle_type = p_vehicle_type,
      plate_verified_at = pg_catalog.now(),
      updated_at = pg_catalog.now()
    where profiles.id = p_user_id;

    get diagnostics v_rows = row_count;
  exception
    when unique_violation then
      raise exception 'PLATE_TAKEN' using errcode = 'P0001';
  end;

  if v_rows = 0 then
    raise exception 'PROFILE_NOT_FOUND' using errcode = 'P0001';
  end if;
end;
$$;

comment on function public.save_verified_vehicle(uuid, text, text, text, integer, text, text) is
  'Service role only (verify-vehicle). Stores a registry-verified plate and the vehicle details, and marks the plate verified.';

revoke all on function public.vehicle_verification_allowed(uuid) from public, anon, authenticated;
revoke all on function public.record_vehicle_verification_attempt(uuid, boolean) from public, anon, authenticated;
revoke all on function public.save_verified_vehicle(uuid, text, text, text, integer, text, text) from public, anon, authenticated;
grant execute on function public.vehicle_verification_allowed(uuid) to service_role;
grant execute on function public.record_vehicle_verification_attempt(uuid, boolean) to service_role;
grant execute on function public.save_verified_vehicle(uuid, text, text, text, integer, text, text) to service_role;

-- ---------------------------------------------------------------------------
-- Publish and claim need a verified vehicle.
-- ---------------------------------------------------------------------------

create or replace function public.require_verified_vehicle(p_user_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.profiles as profiles
    where profiles.id = p_user_id
      and profiles.plate_verified_at is not null
  ) then
    raise exception 'VEHICLE_NOT_VERIFIED' using errcode = 'P0001';
  end if;
end;
$$;

revoke all on function public.require_verified_vehicle(uuid) from public, anon, authenticated;

create or replace function public.parking_spots_require_verified_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_verified_vehicle(new.owner_id);
  return new;
end;
$$;

create or replace function public.claims_require_verified_seeker()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_verified_vehicle(new.seeker_id);
  return new;
end;
$$;

revoke all on function public.parking_spots_require_verified_owner() from public, anon, authenticated;
revoke all on function public.claims_require_verified_seeker() from public, anon, authenticated;

drop trigger if exists parking_spots_require_verified_owner on public.parking_spots;
create trigger parking_spots_require_verified_owner
  before insert on public.parking_spots
  for each row
  execute function public.parking_spots_require_verified_owner();

drop trigger if exists claims_require_verified_seeker on public.claims;
create trigger claims_require_verified_seeker
  before insert on public.claims
  for each row
  execute function public.claims_require_verified_seeker();
