# iOS and Android release

How the store apps work, what is already in the repo, and the steps that need your accounts and a Mac with Xcode.

## How the apps work

The iOS and Android apps open the live site (the Next.js app on Vercel) inside the app and add what a browser cannot do:

- background location during an active handoff (`native/handoff-background-location`)
- native push notifications (APNs on iOS, FCM on Android)
- native launch screen, haptics, status bar

Because the screens come from the site, **design and UI changes ship with a normal web deploy**. A new store build is needed only for native changes: icons, launch screen, permissions, native code, or the Capacitor version.

If the site cannot load (no internet), the app shows `native/web-placeholder/offline.html` with a retry button.

## Already done in the repo

- Hebrew as the app language; Hebrew permission texts (location for the map and handoff, background location only during a handoff)
- iPhone only, portrait only (iPad users can still run the iPhone app)
- iOS privacy manifest (`ios/App/App/PrivacyInfo.xcprivacy`), no tracking
- Export compliance answered in Info.plist (`ITSAppUsesNonExemptEncryption = false`): the app only uses standard HTTPS
- Android: login data excluded from backups, portrait only, background location through a foreground service (no `ACCESS_BACKGROUND_LOCATION`, so no Play background-location declaration)
- Android release signing from a local `android/keystore.properties`
- Unused camera plugin removed
- Store build scripts that refuse to build without the public site address
- In-app account deletion, privacy policy, terms and support pages (required by both stores)
- Tests that guard all of the above: `src/lib/native/native-release-config.test.ts`

## Decisions before the first upload

1. **App ID** (bundle ID / application ID): `com.getswitchit.app` (decided; matches the domain getswitchit.com). It cannot be changed after the first upload to either store.
2. **Apple Developer Program**: individual (the seller name is your own) or organization (needs a D-U-N-S number).
3. **Google Play account**: personal (needs a 14-day closed test with at least 12 testers before production) or organization (needs a D-U-N-S number).
4. **Site address the apps load**: `https://www.getswitchit.com` (decided). Never the `vercel.app` address.

## Tools

- Xcode, from the Mac App Store. After installing, run once (asks for the Mac password):
  `sudo xcodebuild -license accept && sudo xcodebuild -runFirstLaunch`.
  Until then the simulator reports "CoreSimulator is out of date", although simulator builds already work.
- Android: Android Studio, or only the command-line tools:
  `brew install openjdk@21 && brew install --cask android-commandlinetools`, then
  `sdkmanager "platform-tools" "platforms;android-36" "build-tools;36.0.0"` and, for the emulator,
  `"emulator" "system-images;android-36;google_apis;arm64-v8a"`.
  Build with `JAVA_HOME=$(brew --prefix openjdk@21)/libexec/openjdk.jdk/Contents/Home` (the system Java 25 is newer than Android builds support) and `sdk.dir` in `android/local.properties`.
- A real iPhone and a real Android phone. Background location and push cannot be tested in simulators.
  The native background location service also refuses a Supabase URL that is not https, so it cannot run against a local `http://127.0.0.1` stack.

### Checked on 2026-12-16

- `./gradlew assembleDebug` builds; the app installs and runs on an Android 16 emulator, loads the site, shows the map and asks for location.
- `xcodebuild -sdk iphonesimulator CODE_SIGNING_ALLOWED=NO build` succeeds.
- With the app pointed at a local site (`adb reverse tcp:3000 tcp:3000`), an Android user can take a spot; the app starts the native tracker and asks for notification permission first.

## iOS

1. Join the Apple Developer Program.
2. In Xcode, open the project (`npm run native:open:ios`) → target App → Signing & Capabilities:
   - Team: your paid team (the project still has the old Personal Team).
   - Capabilities: **Background Modes → Location updates** (already in Info.plist) and **Push Notifications**.
3. Push: in the Apple Developer site create an APNs key (.p8). Then:

   ```bash
   npx supabase secrets set APNS_KEY_ID=... APNS_TEAM_ID=... APNS_BUNDLE_ID=<app id> APNS_PRODUCTION=true APNS_PRIVATE_KEY="$(cat AuthKey_XXXX.p8)"
   ```

   Then follow the steps at the top of `src/lib/push/is-native-push-platform.ts` (entitlement, Info.plist background mode, `IOS_APNS_PUSH_ENABLED = true`). Native push uses the same outbox as web push, so the setup in [web-push-setup.md](web-push-setup.md) (secret and `private.handoff_push_runtime`) is needed too.
4. Build:

   ```bash
   CAPACITOR_SERVER_URL=https://www.getswitchit.com npm run native:release:ios
   npm run native:open:ios
   ```

   In Xcode: Product → Archive → Distribute App → App Store Connect. The build appears in TestFlight. Test it there before sending it for review.

## Android

1. Create an upload key once, outside the repo, and keep it and its passwords safe:

   ```bash
   keytool -genkeypair -v -keystore ~/switch-it-upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
   ```

   Copy `android/keystore.properties.example` to `android/keystore.properties` (git-ignored) and fill it in. In Play Console, turn on Play App Signing (default for new apps).
2. Push: create a Firebase project, add an Android app with the app ID, download `google-services.json` into `android/app/`. Create a service account key for FCM and:

   ```bash
   npx supabase secrets set FCM_PROJECT_ID=... FCM_CLIENT_EMAIL=... FCM_PRIVATE_KEY="..."
   ```

   Then set `ANDROID_FCM_PUSH_ENABLED = true` in `src/lib/push/is-native-push-platform.ts`.
3. Build:

   ```bash
   CAPACITOR_SERVER_URL=https://www.getswitchit.com npm run native:release:android
   npx cap open android
   ```

   In Android Studio: Build → Generate Signed App Bundle → release. Upload the `.aab` in Play Console, first to internal testing, then to closed testing.
4. Play Console declarations: foreground service type **location** (use: sharing the arriving driver's location with the waiting driver during an active handoff; a short screen recording is required), Data safety (see [store-listing.md](store-listing.md)), content rating, target audience (adults; drivers only).

## Every new store build

Raise the version on both platforms:

- iOS: `MARKETING_VERSION` (for example 1.0.1) and `CURRENT_PROJECT_VERSION` (+1) in Xcode → target → General
- Android: `versionName` and `versionCode` (+1) in `android/app/build.gradle`

Web-only changes do not need this.

## Device test before submitting

On both phones, with the release build:

1. Sign up, confirm the email, verify a vehicle.
2. Publish a spot with one phone; claim it with the other.
3. On the claiming phone, start navigation in Waze and put Switch It in the background: the other phone should keep seeing it move.
4. Notifications arrive with the app closed: claimed, nearby, cancelled, completed.
5. Complete a handoff with the plate digits; credits move.
6. Airplane mode: the offline page appears; retry works when back online.
7. Log out; delete an account from the profile page.

## App review

Reviewers cannot verify a vehicle (Israeli registry) and are not in Israel. Give them two prepared accounts and a short video of a full handoff. See "Notes for the reviewer" in [store-listing.md](store-listing.md).
