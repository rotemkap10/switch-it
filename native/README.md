# Switch It native pilot

Background seeker location during an **active parking handoff**.

Web/PWA seekers also POST the same Edge Function (`handoff-seeker-location`);
the native plugin adds **background GPS** while the WebView is not foreground.

## How the app loads

The apps load the hosted Next.js site (Server Actions need a server). The site
URL is set at sync time by `scripts/native-sync.mjs`; `webDir` only holds the
Hebrew offline page (`offline.html`) and a fallback `index.html`. Store builds:
see [docs/native-release.md](../docs/native-release.md).

## One-time setup

```bash
npm install
npx cap add ios
npx cap add android
npx cap sync
```

### iOS (Xcode)

1. `ios/App/App/Info.plist` already includes location usage strings + `UIBackgroundModes` → `location` after `cap add ios`. Re-merge `native/ios/Info.plist.additions.xml` if you regenerate the iOS project.
2. Signing & Capabilities → **Background Modes** → **Location updates** (confirm the capability checkbox matches Info.plist).
3. Apple Developer: enable location if required for your team. The privacy manifest is `ios/App/App/PrivacyInfo.xcprivacy`.
4. Plugin SPM: `native/handoff-background-location/Package.swift` is required for Capacitor 8.

### Android (Android Studio)

Plugin manifest already requests fine location + FGS location + notifications.
Confirm the merged app manifest includes:

- `FOREGROUND_SERVICE`
- `FOREGROUND_SERVICE_LOCATION`
- `ACCESS_FINE_LOCATION`
- `POST_NOTIFICATIONS` (API 33+)

Play Console: declare location foreground-service use (“navigation / active
handoff”) before production.

### Supabase

Apply live-location rate-limit migrations, then deploy the Edge Function:

```bash
npx supabase db push
supabase functions deploy handoff-seeker-location
```

Migrations include `20260823110000_claim_live_location_atomic_rate_limit.sql` and `20260823120000_claim_live_location_rate_limit_hardening.sql` (atomic GPS/status throttling).

`verify_jwt = true`. Service-role stays on the server. Function calls
`can_send_claim_location` with the seeker’s JWT, then service-role RPCs accept/reject updates before broadcasting.

### Device testing

```bash
# against production
CAPACITOR_SERVER_URL=https://switch-it-wine.vercel.app npm run native:dev:ios
# against a dev server on your network
CAPACITOR_SERVER_URL=http://192.168.1.20:3000 npm run native:dev:android
```

Store builds use `npm run native:release:ios` / `native:release:android`,
which refuse a local, http or Vercel preview address. Generated
`capacitor.config.json` files and `native/web-placeholder/app-url.js` are
git-ignored.

## App icons

Source of truth: square mark cropped from `public/branding/switch-it-logo.png`
(same generator as `apple-touch-icon` / PWA icons).

```bash
npm run generate:app-icons
```

Writes:

- `ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png` (1024×1024)
- Android `mipmap-*/ic_launcher*.png` + cyan adaptive background color

Do not leave the default Capacitor placeholder icon in place.

Tracking starts only after an in-context handoff share (Open in Waze/Maps).
It stops on complete, cancel, claim/spot expiry, explicit Stop sharing,
logout, or active-claim change. A native expiry timer stops GPS even if the
WebView is gone.
