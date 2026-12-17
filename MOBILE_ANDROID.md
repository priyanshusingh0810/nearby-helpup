# Nearby HelpUp — Android build

The existing React + Vite application is packaged as an Android application with Capacitor. The website remains deployable independently.

## Requirements

- Node.js 22 LTS
- Android Studio with Android SDK installed
- JDK 21 (Android Studio's bundled JBR is suitable)
- Android SDK Platform and Build Tools installed through Android Studio

## First-time setup (Windows PowerShell)

From the repository root:

```powershell
cd frontend
npm install
npm run build
npx cap add android
npx cap sync android
npx cap open android
```

In Android Studio, wait for Gradle sync, select the app configuration, connect an Android device with USB debugging enabled or start an emulator, then run the app.

To generate a local debug APK:

```powershell
cd android
.\gradlew.bat assembleDebug
```

The APK is generated at:

`frontend/android/app/build/outputs/apk/debug/app-debug.apk`

## Nearby HelpUp 2.0.0 notes

- Android uses the Capacitor Geolocation plugin. The app requests location permission only when the user taps the location action.
- Location is rounded to three decimal places before being saved or attached to a listing; users should still enter only a neighborhood/locality, never a house or flat number.
- The app no longer inserts sample listings or sample chat messages. An empty feed means the API returned no matching posts.
- Phone OTP is disabled until a real SMS provider and verified phone-to-account flow are configured.
- A newly generated debug APK may not update an earlier debug install because GitHub-hosted runners generate a fresh debug signing key. If Android reports a signature conflict, uninstall the previous test build first, then install the new APK. This removes only the local app installation; do not clear server data.

## Subsequent web changes

From `frontend`:

```powershell
npm install
npm run build
npx cap sync android
```

Then rebuild from Android Studio or run the Gradle command above.

## Automated APK

The GitHub Actions workflow `.github/workflows/android-apk.yml` builds a debug APK on pushes to `mobile-app-foundation` that touch frontend files, or when manually dispatched. Download the artifact named `nearby-helpup-android-debug` from the workflow run.

## API configuration

The Android build uses the production API URL from `.env.production`. Do not point a physical Android device at `localhost:8000`; localhost on the phone is the phone itself, not your development computer.

## Release checklist

A debug APK is for testing, not Play Store distribution. Before release:

- Fix and test backend authentication and authorization.
- Configure a persistent production PostgreSQL database and backups.
- Configure real SMS delivery and push-notification credentials.
- Review privacy disclosures, location permissions, account deletion and reporting/blocking flows.
- Create a signed release key and build a release AAB.
- Test on multiple physical Android devices and slow/unstable networks.
