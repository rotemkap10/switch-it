# Pilot monitoring

Errors and usage are stored in our own database. No outside service is involved.

Run these queries in the Supabase dashboard, under **SQL Editor**. Days are in Israel time.

## What is recorded

`app_events` holds four kinds of event, for signed-in users only. Events that happen before sign-in or while offline wait on the device for up to 24 hours and are sent later.

| `kind` | Meaning |
| --- | --- |
| `app_opened` | A visit. Returning within 30 minutes counts as the same visit. |
| `action_failed` | A handoff button did not succeed. `name` is the action, `code` is the reason. Includes normal refusals such as `CLAIM_TOO_FAR`. |
| `load_failed` | The server could not load part of `/map` or `/spots/new`. |
| `client_error` | An unexpected error in the app. `app_version` is the commit it came from. |

Coordinates, plates, emails, and tokens are removed before sending. Rows are deleted after 30 days, or when the user's account is deleted. Each user is limited to 100 events per hour.

Published spots, claims, and how they ended are already in `parking_spots` and `claims`.

## Daily check: what went wrong in the last 24 hours

`UNKNOWN`, `client_error`, and `load_failed` rows need attention first.

<!-- query:errors -->
```sql
select kind, name, code, message,
       count(*) as times,
       count(distinct user_id) as users,
       max(occurred_at) as last_seen,
       string_agg(distinct app_version, ', ') as versions
from public.app_events
where kind <> 'app_opened'
  and occurred_at > now() - interval '24 hours'
group by kind, name, code, message
order by users desc, times desc;
```

For an `UNKNOWN` action, the database cause is in the Vercel logs under `[switch-it] unmapped error`.

## Visits per day

<!-- query:visits -->
```sql
select (occurred_at at time zone 'Asia/Jerusalem')::date as day,
       count(distinct user_id) as users,
       count(*) as visits,
       count(distinct user_id) filter (where platform = 'ios') as ios,
       count(distinct user_id) filter (where platform = 'android') as android,
       count(distinct user_id) filter (where platform in ('pwa', 'web')) as browser
from public.app_events
where kind = 'app_opened'
group by day
order by day desc;
```

## Handoffs per day

<!-- query:handoffs -->
```sql
select (s.created_at at time zone 'Asia/Jerusalem')::date as day,
       count(distinct s.id) as published,
       count(distinct c.spot_id) as claimed,
       count(distinct c.id) filter (where c.status = 'completed') as completed,
       count(distinct c.id) filter (where c.cancelled_by = 'seeker') as seeker_cancelled,
       count(distinct c.id) filter (where c.cancelled_by = 'publisher') as publisher_cancelled,
       count(distinct c.id) filter (where c.status = 'expired') as expired
from public.parking_spots as s
left join public.claims as c on c.spot_id = s.id
group by day
order by day desc;
```

## Everything reported about one handoff

<!-- query:claim -->
```sql
select occurred_at, user_id, kind, name, code, message, platform
from public.app_events
where claim_id = '00000000-0000-0000-0000-000000000000'
order by occurred_at;
```

## Possible fake accounts

Accounts that hand off mostly with one other account. A pair can complete at most one handoff a week, so look for pairs that come back every week, and for accounts that never deal with anyone else.

<!-- query:pairs -->
```sql
with handoffs as (
  select least(c.seeker_id, s.owner_id) as account_a,
         greatest(c.seeker_id, s.owner_id) as account_b,
         c.completed_at
  from public.claims as c
  join public.parking_spots as s on s.id = c.spot_id
  where c.status = 'completed'
),
per_account as (
  select account, count(*) as total
  from (
    select account_a as account from handoffs
    union all
    select account_b from handoffs
  ) as sides
  group by account
)
select h.account_a, h.account_b,
       count(*) as together,
       a.total as a_total,
       b.total as b_total,
       min(h.completed_at) as first_at,
       max(h.completed_at) as last_at
from handoffs as h
join per_account as a on a.account = h.account_a
join per_account as b on b.account = h.account_b
group by h.account_a, h.account_b, a.total, b.total
having count(*) >= 2
order by count(*)::numeric / least(a.total, b.total) desc, count(*) desc;
```

Failed vehicle checks in the last day, per account. Many failures can mean someone is trying plates they do not own.

<!-- query:vehicle-attempts -->
```sql
select user_id,
       count(*) filter (where not succeeded) as failed,
       count(*) filter (where succeeded) as succeeded,
       max(attempted_at) as last_at
from public.vehicle_verification_attempts
where attempted_at > now() - interval '24 hours'
group by user_id
order by failed desc;
```

## Plate disputes

When someone writes that their plate is "already registered to another account", ask for a photo of the vehicle license, check it matches, then find who holds the plate:

<!-- query:plate-holder -->
```sql
select p.id, u.email, p.display_name, p.plate_verified_at
from public.profiles as p
join auth.users as u on u.id = p.id
where p.license_plate = '1234567';
```

- **Someone else took their plate:** clear it on that account. They will be asked to verify again before their next handoff.

  ```sql
  update public.profiles
  set license_plate = null, plate_verified_at = null
  where id = '00000000-0000-0000-0000-000000000000';
  ```

- **Two people share the car** (for example a couple): let the second account use the plate too, then ask them to verify again.

  ```sql
  update public.profiles
  set plate_shared_allowed = true
  where id = '00000000-0000-0000-0000-000000000000';
  ```

- **Nobody holds it:** the plate may belong to an account deleted in the last 30 days. Deleted accounts keep their plate for 30 days so the same car cannot be reused for fresh starter credits. If the vehicle license matches, release it:

  <!-- query:released-plate -->
  ```sql
  select released_at from public.released_vehicle_plates where license_plate = '1234567';
  delete from public.released_vehicle_plates where license_plate = '1234567';
  ```

If the registry does not have the plate (a very new car, a motorcycle), check the vehicle license and verify it by hand. Run this in the SQL Editor as the default `postgres` role:

```sql
select public.save_verified_vehicle(
  '00000000-0000-0000-0000-000000000000', -- account id
  '1234567',                             -- plate, digits only
  'Toyota', 'Corolla', 2020, 'white', 'sedan'
);
```

## Deleted accounts

Users delete their account in the app (bottom of the profile page). The delete-account function refuses while they have an open listing or active claim. It then clears name, vehicle, push devices and technical events, deletes listings nobody claimed, removes the address from the rest, and deletes the auth user. The profile row stays with `deleted_at` set, so the other drivers' history and credits stay right.

<!-- query:deleted-accounts -->
```sql
select count(*) as deleted, max(deleted_at) as last_deleted
from public.profiles
where deleted_at is not null;
```

If someone asks by email instead, delete it for them with the service role (Dashboard → Authentication → the user → Delete is not enough on its own, because the profile still points at handoffs). Run in the SQL Editor:

```sql
select public.anonymize_account('00000000-0000-0000-0000-000000000000');
```

Then delete the user under Authentication → Users.
