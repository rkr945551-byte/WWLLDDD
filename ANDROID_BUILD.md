# Building the WWLLDDD Android APK

## Method 1: Cloud Build via GitHub Actions (Phone-Only, No Computer Needed)

This repository includes `.github/workflows/build-android-apk.yml`, which builds an installable Android APK (`WWLLDDD-android.apk`) in GitHub's cloud runners using Node.js 22, Java 21, Capacitor 8, and Gradle 8.14.3.

### 1. Export Project to GitHub
1. Use the **GitHub** export button in AI Studio to connect your GitHub account and push this repository to a new GitHub repo (default branch `main`).
2. Pushing to `main` automatically triggers the **Build WWLLDDD Android APK** workflow.
   - You can also trigger it manually on your phone: open your repo on GitHub → **Actions** tab → **Build WWLLDDD Android APK** → **Run workflow**.

### 2. Wait for the Build to Succeed & Download the APK on Your Phone
1. Open your repository in your phone's browser (`github.com/<your-username>/<your-repo>`).
2. Tap the **Actions** tab and open the latest **Build WWLLDDD Android APK** workflow run.
3. Wait until the status icon turns into a green checkmark (**Success**). Do not download until the run completes cleanly.
4. Scroll down to the **Artifacts** section at the bottom of the workflow summary page.
5. Tap **WWLLDDD-android-apk** to download the ZIP file (`WWLLDDD-android-apk.zip`).
6. Open your Android **Files** app → **Downloads**, tap `WWLLDDD-android-apk.zip` to extract `WWLLDDD-android.apk`, then tap `WWLLDDD-android.apk` to install (enable **Install unknown apps** for your browser/Files app if prompted).

### 3. Firebase Console Setup Before Logging In on Your Phone
- Open [Firebase Console](https://console.firebase.google.com/project/euphoric-concord-6m2sj/authentication/providers) → **Authentication → Sign-in method** and enable **Email/Password** (Google Sign-In popups in Android WebView are often blocked by Google's `disallowed_useragent` rule).
- Under **Authentication → Settings → Authorized domains**, ensure `localhost` is listed (`capacitor.config.ts` serves the app at `https://localhost`).
- Optional: When running the workflow manually via **Run workflow**, you can enter your deployed WWLLDDD server URL in `api_base_url` (e.g. `https://ais-pre-23r2zdfflhccbjixxafsl2-1045996283633.asia-east1.run.app`) so device photo/video uploads work from inside the APK.

---

## Method 2: Local Signed Release APK (Android Studio)
If you later use a computer for Google Play distribution:
1. Run `npm install && npm run cap:sync && npm run cap:open`.
2. In Android Studio: **Build → Generate Signed App Bundle / APK… → APK**, create or choose a `.jks` keystore, select **release**, and build `android/app/release/app-release.apk`.
