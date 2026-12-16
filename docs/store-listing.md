# Store listing

Texts and answers for App Store Connect and Google Play Console. The listing is in Hebrew; the notes for the reviewer are in English because reviewers read English.

Screenshots come last, after the new design is in.

## Basics

| | App Store | Google Play |
|---|---|---|
| Name | Switch It | Switch It |
| Primary language | Hebrew | Hebrew (he-IL) |
| Category | Navigation (secondary: Travel) | Maps & Navigation |
| Price | Free | Free |
| Privacy policy URL | `https://www.getswitchit.com/privacy` | `https://www.getswitchit.com/privacy` |
| Support URL | `https://www.getswitchit.com/support` | contact email: rotemkap10@gmail.com |
| Account deletion URL (Play) | | `https://www.getswitchit.com/support` (deletion is also in the app: Profile → מחיקת החשבון) |

## Listing texts

**Subtitle (App Store, up to 30 characters)**

מסירת חניה בין נהגים

**Short description (Google Play, up to 80 characters)**

נהגים שיוצאים מחניה מוסרים אותה לנהגים שמחפשים, בתיאום בזמן אמת.

**Promotional text (App Store, up to 170 characters, can change without a new build)**

יוצאים מחניה? תנו אותה לנהג שמחפש. מחפשים חניה? תפסו אחת שמתפנה עכשיו, ממש לידכם.

**Description (both stores)**

```
Switch It מחברת בין נהגים שעומדים לפנות חניה ברחוב לבין נהגים שמחפשים חניה באותו רגע.

איך זה עובד
• יוצאים מחניה? מסמנים אותה במפה ומציינים מתי אתם יוצאים.
• מחפשים חניה? רואים במפה חניות שמתפנות לידכם ותופסים אחת.
• בזמן המסירה רואים את הנהג השני מתקרב, גם כשהוא מנווט ב-Waze.
• כשהוא מגיע, מאשרים את המסירה עם הספרות האחרונות של מספר הרכב שלו.

קרדיטים
כל חשבון חדש מתחיל עם כמה קרדיטים. כל מסירה מעבירה קרדיט אחד ממי שקיבל את החניה למי שפינה אותה. לקרדיטים אין ערך כספי.

בטוח והוגן
• כל רכב מאומת מול מאגר הרכב של משרד התחבורה.
• המיקום שלכם משותף רק במהלך מסירה פעילה, ורק עם הנהג השני.
• אפשר למחוק את החשבון בכל עת מתוך האפליקציה.

Switch It לא מוכרת ולא שומרת חניות. החניות ברחוב שייכות לכולם, והמסירה היא תיאום מרצון בין נהגים. שמרו על חוקי התנועה ואל תשתמשו בטלפון בזמן נהיגה.
```

**Keywords (App Store, up to 100 characters, comma-separated)**

```
חניה,חנייה,חניות,פינוי חניה,מקום חניה,חניה ברחוב,נהגים,רכב,Waze,תל אביב
```

**What's new (first version)**

הגרסה הראשונה של Switch It.

## Screenshots (after the redesign)

- App Store: iPhone 6.9-inch, 1320 × 2868, 3 to 10 images.
- Google Play: at least 2 phone screenshots (1080 × 1920 or larger), and a feature graphic, 1024 × 500.

Suggested screens: the map with nearby spots, publishing a spot, the arriving driver on the map, confirming with the plate digits, the credits screen.

## App Store: App Privacy

Tracking: **No**. Everything below is linked to the user and used for app functionality, except product interaction (analytics). Keep this in step with `ios/App/App/PrivacyInfo.xcprivacy`.

| Apple category | Data | Why |
|---|---|---|
| Location → Precise location | Spot location, seeker location during a handoff | App functionality |
| Contact info → Email address | Sign-in | App functionality |
| Contact info → Name | Display name | App functionality |
| Identifiers → User ID | Account ID | App functionality |
| Identifiers → Device ID | Push notification token | App functionality |
| Usage data → Product interaction | App opens, failed actions | Analytics |
| Diagnostics → Crash data, Other diagnostic data | Errors | App functionality |
| Other data | Vehicle plate, make, model, year, colour | App functionality |

## Google Play: Data safety

- Data collected: Location (approximate and precise); Personal info (name, email address, user IDs); App activity (app interactions); App info and performance (crash logs, diagnostics); Device or other IDs (push token); Other (vehicle details).
- Shared with third parties: **No**. The other driver sees vehicle details and live location only during a handoff the user starts, which Play counts as user-initiated, not sharing. Service providers (Supabase, Vercel, MapTiler) process data on our behalf.
- Processed ephemerally: live location (only the latest point, deleted when the handoff ends).
- Encrypted in transit: **Yes**.
- Users can request deletion: **Yes**, in the app (Profile → מחיקת החשבון) and by email.
- Required or optional: location and account data are required to use the app; notifications are optional.

## Background location justification

Apple (App Review notes) and Google Play (foreground service declaration):

> Switch It shares the arriving driver's location with the driver who is waiting to hand over their parking spot, only during an active handoff. The arriving driver is usually navigating with Waze or Google Maps, so Switch It is in the background. Sharing starts when the handoff starts and stops when it is completed or cancelled; on Android a persistent notification shows it is running. Outside a handoff the app does not use location in the background.

## Demo accounts for the reviewer

Reviewers are not in Israel and cannot verify a vehicle against the Israeli registry, so prepare two accounts before each submission. Plus-addresses go to your own inbox, so new pairs are easy: two accounts can complete only one handoff together per week.

1. Sign up in the app as `rotemkap10+review1@gmail.com` and `rotemkap10+review2@gmail.com` and confirm both emails.
2. In the Supabase SQL Editor, give both a verified test vehicle. `plate_shared_allowed` keeps these test plates from blocking a real owner:

   ```sql
   update public.profiles set plate_shared_allowed = true
   where id in (select id from auth.users where email in (
     'rotemkap10+review1@gmail.com', 'rotemkap10+review2@gmail.com'));

   select public.save_verified_vehicle(id, '10000001', 'Toyota', 'Corolla', 2020, 'white', 'sedan')
   from auth.users where email = 'rotemkap10+review1@gmail.com';

   select public.save_verified_vehicle(id, '10000002', 'Kia', 'Picanto', 2019, 'red', 'mini')
   from auth.users where email = 'rotemkap10+review2@gmail.com';
   ```

3. Record a short screen video of a full handoff between two phones and attach its link in the review notes.

## Notes for the reviewer (English)

```
Switch It lets a driver who is about to leave a street parking spot hand it over to a driver who is looking for one nearby. It is an Israeli app; the interface is in Hebrew.

Demo accounts (both have a verified vehicle; new users verify their car against the Israeli Ministry of Transport registry, which needs an Israeli plate):
  Account A: rotemkap10+review1@gmail.com / <password>
  Account B: rotemkap10+review2@gmail.com / <password>

A full handoff needs two drivers. A video of one: <link>

To try it on one device:
1. Sign in as A. Tap the button to share a spot, keep the pin at your location, choose "now" and publish.
2. Sign out (Profile), sign in as B. Open the map, tap the spot and claim it. Allow location.
3. Within 3 minutes, sign out and sign in as A again. Enter the last two digits of B's plate: 02.

Location: used to show nearby spots and, only during an active handoff, to share the arriving driver's location with the waiting driver, also in the background while they navigate. It stops when the handoff ends.

Account deletion: Profile → מחיקת החשבון (bottom of the page).
```
