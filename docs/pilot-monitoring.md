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
