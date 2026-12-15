-- In-app account deletion (App Store and Google Play require it).
--
-- The delete-account Edge Function (service role) calls anonymize_account and
-- then deletes the auth user with the Admin API.
--
-- Handoff records stay, because the other driver's history and credits point
-- at them. The profile row stays as an anonymous tombstone (deleted_at set,
-- no name, no vehicle), so it no longer references auth.users.
--
-- The verified plate is kept for 30 days in released_vehicle_plates. Without
-- that, deleting an account and signing up again with the same car would hand
-- out fresh starter credits and reset the pair limit.

alter table public.profiles
  add column if not exists deleted_at timestamptz;

comment on column public.profiles.deleted_at is
  'Set by anonymize_account. The auth user is gone; this row only keeps handoff history consistent.';

-- Profiles outlive their auth user as tombstones.
alter table public.profiles
  drop constraint if exists profiles_id_fkey;

comment on table public.profiles is
  'App user profile, created 1:1 with auth.users. After account deletion the row stays, anonymized, with deleted_at set.';

-- A token issued before deletion stays valid until it expires. It must not be
-- able to write to the tombstone.
drop policy if exists profiles_update_not_deleted on public.profiles;
create policy profiles_update_not_deleted
  on public.profiles
  as restrictive
  for update
  to authenticated
  using (deleted_at is null)
  with check (deleted_at is null);

-- ---------------------------------------------------------------------------
-- Plates released by deleted accounts
-- ---------------------------------------------------------------------------

create table if not exists public.released_vehicle_plates (
  license_plate text primary key,
  released_at timestamptz not null default pg_catalog.now()
);

comment on table public.released_vehicle_plates is
  'Verified plates of deleted accounts, kept 30 days so the same car cannot be verified again on a new account. Delete a row to release a plate early.';

alter table public.released_vehicle_plates enable row level security;
revoke all on table public.released_vehicle_plates from public;
revoke all on table public.released_vehicle_plates from anon;
revoke all on table public.released_vehicle_plates from authenticated;

-- Same as 20261215120000_vehicle_registry_verification.sql, plus the
-- released-plate check (reported as PLATE_TAKEN, which tells the user to
-- contact support).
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
  v_shared boolean;
begin
  if p_license_plate is null or p_license_plate !~ '^[0-9]{5,8}$' then
    raise exception 'INVALID_PLATE' using errcode = 'P0001';
  end if;

  select coalesce(profiles.plate_shared_allowed, false)
  into v_shared
  from public.profiles as profiles
  where profiles.id = p_user_id
    and profiles.deleted_at is null;

  if not found then
    raise exception 'PROFILE_NOT_FOUND' using errcode = 'P0001';
  end if;

  if not v_shared and exists (
    select 1
    from public.profiles as profiles
    where profiles.license_plate = p_license_plate
      and profiles.id <> p_user_id
      and profiles.plate_verified_at is not null
      and not profiles.plate_shared_allowed
  ) then
    raise exception 'PLATE_TAKEN' using errcode = 'P0001';
  end if;

  if not v_shared and exists (
    select 1
    from public.released_vehicle_plates as released
    where released.license_plate = p_license_plate
      and released.released_at > pg_catalog.now() - interval '30 days'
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
  'Service role only (verify-vehicle). Stores a registry-verified plate and the vehicle details, and marks the plate verified. Refuses plates held by another verified account or released by a deleted account in the last 30 days.';

revoke all on function public.save_verified_vehicle(uuid, text, text, text, integer, text, text) from public, anon, authenticated;
grant execute on function public.save_verified_vehicle(uuid, text, text, text, integer, text, text) to service_role;

-- ---------------------------------------------------------------------------
-- anonymize_account
-- ---------------------------------------------------------------------------

create or replace function public.anonymize_account(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plate text;
  v_verified_at timestamptz;
begin
  select profiles.license_plate, profiles.plate_verified_at
  into v_plate, v_verified_at
  from public.profiles as profiles
  where profiles.id = p_user_id
  for update;

  if not found then
    -- No profile: nothing to anonymize. The caller still deletes the auth user.
    return;
  end if;

  -- Ending a handoff silently would strand the other driver.
  if exists (
    select 1
    from public.parking_spots as spots
    where spots.owner_id = p_user_id
      and spots.status in ('available', 'claimed')
  ) or exists (
    select 1
    from public.claims as claims
    where claims.seeker_id = p_user_id
      and claims.status = 'active'
  ) then
    raise exception 'ACCOUNT_HAS_OPEN_HANDOFF' using errcode = 'P0001';
  end if;

  if v_plate is not null and v_verified_at is not null then
    insert into public.released_vehicle_plates (license_plate, released_at)
    values (v_plate, pg_catalog.now())
    on conflict (license_plate)
      do update set released_at = excluded.released_at;
  end if;

  delete from public.released_vehicle_plates as released
  where released.released_at < pg_catalog.now() - interval '30 days';

  update public.profiles as profiles
  set
    display_name = 'משתמש שנמחק',
    license_plate = null,
    vehicle_make = null,
    vehicle_model = null,
    vehicle_year = null,
    vehicle_color = null,
    vehicle_type = null,
    plate_verified_at = null,
    plate_shared_allowed = false,
    deleted_at = coalesce(profiles.deleted_at, pg_catalog.now()),
    updated_at = pg_catalog.now()
  where profiles.id = p_user_id;

  delete from public.push_devices as devices
  where devices.user_id = p_user_id;

  delete from public.handoff_notification_events as events
  where events.recipient_user_id = p_user_id;

  delete from public.vehicle_verification_attempts as attempts
  where attempts.user_id = p_user_id;

  delete from public.app_events as events
  where events.user_id = p_user_id;

  -- Listings nobody claimed are nobody else's history.
  delete from public.parking_spots as spots
  where spots.owner_id = p_user_id
    and not exists (
      select 1 from public.claims as claims where claims.spot_id = spots.id
    )
    and not exists (
      select 1
      from public.credit_transactions as tx
      where tx.spot_id = spots.id
    );

  -- The rest stay for the other driver's history, without the address and
  -- with the point blurred to about a kilometre.
  update public.parking_spots as spots
  set
    address = null,
    latitude = round(spots.latitude::numeric, 2)::double precision,
    longitude = round(spots.longitude::numeric, 2)::double precision
  where spots.owner_id = p_user_id;
end;
$$;

comment on function public.anonymize_account(uuid) is
  'Service role only (delete-account). Refuses while the user has an open listing or active claim (ACCOUNT_HAS_OPEN_HANDOFF). Clears personal data, keeps handoff and credit records, holds the verified plate for 30 days. Safe to call again.';

revoke all on function public.anonymize_account(uuid) from public, anon, authenticated;
grant execute on function public.anonymize_account(uuid) to service_role;
