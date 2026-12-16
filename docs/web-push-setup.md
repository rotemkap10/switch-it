# Web Push setup

Handoff notifications in the browser and the installed PWA. They use the same outbox and sender as native push:

1. A claim, cancel, completion, the "driver nearby" check or the expiry timer adds a row to `handoff_notification_events`.
2. A trigger (or the once-a-minute drain) calls the `send-handoff-push` Edge Function.
3. The function encrypts the message and sends it to each browser that subscribed (`push_devices` rows with platform `web`).
4. `public/sw.js` shows the notification. Tapping it opens the handoff.

Until these steps are done the app shows "not available in this version" under Notifications and nothing is sent. Nothing breaks.

## Where it works

| Device | Needs |
|---|---|
| Android, Chrome | Allow notifications for the site |
| iPhone / iPad | iOS 16.4 or later, **and** Switch It added to the Home Screen and opened from there. Safari tabs never get push. |
| Computer | Chrome, Edge, Firefox or Safari |

## One-time setup

1. Create the keys. Keep the output private, and don't change the keys later: every browser would have to subscribe again.

   ```bash
   npm run generate:web-push-keys
   ```

2. Store them in Supabase (the subject is the contact push services see):

   ```bash
   npx supabase secrets set \
     WEB_PUSH_VAPID_PUBLIC_KEY=... \
     WEB_PUSH_VAPID_PRIVATE_KEY=... \
     WEB_PUSH_SUBJECT=mailto:rotemkap10@gmail.com \
     HANDOFF_PUSH_SECRET=...
   ```

3. In Vercel → Settings → Environment Variables, add `NEXT_PUBLIC_WEB_PUSH_VAPID_PUBLIC_KEY` with the **public** key (Production and Preview), then redeploy.

4. Deploy the sender:

   ```bash
   npx supabase functions deploy send-handoff-push
   ```

5. Tell the database where the sender is. In the Supabase SQL Editor, with your project ref and the same `HANDOFF_PUSH_SECRET`:

   ```sql
   insert into private.handoff_push_runtime (id, functions_url, webhook_secret)
   values (
     true,
     'https://<project-ref>.supabase.co/functions/v1/send-handoff-push',
     '<HANDOFF_PUSH_SECRET>'
   )
   on conflict (id) do update
   set functions_url = excluded.functions_url,
       webhook_secret = excluded.webhook_secret;
   ```

## Check it works

1. On a phone (Android Chrome, or an iPhone with the app on the Home Screen), open Profile → Notifications → "הפעלת התראות" and allow.
2. Publish a spot with that account and claim it with another. The first phone should get "נהג בדרך אליכם", even with the app closed.
3. If nothing arrives:

   <!-- query:push-events -->
   ```sql
   select e.created_at, e.type, e.status, e.error
   from public.handoff_notification_events as e
   order by e.created_at desc
   limit 20;
   ```

   - `pending` stays: step 5 is missing or the secret does not match.
   - `skipped` with `no_devices`: that account has no subscription. Turn notifications on again in Profile.
   - `failed` with `web:not_configured`: step 2 is missing.
   - `failed` with `web:403` or `web:401`: the public key in Vercel does not match the private key in Supabase.

   <!-- query:push-devices -->
   ```sql
   select platform, enabled, last_error, last_seen_at
   from public.push_devices
   order by last_seen_at desc
   limit 20;
   ```
