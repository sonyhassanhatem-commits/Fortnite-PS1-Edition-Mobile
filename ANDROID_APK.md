# Android APK (Mobile-Only Edition)

This repository includes a dedicated **mobile-only Android APK build** powered by Capacitor 8 and built automatically via GitHub Actions.

## What Makes the APK Mobile-Only
When built with `npm run build:mobile` (`VITE_MOBILE_ONLY=true`):
- Touchpad controls and the mobile render budget are always locked ON.
- Auto-Shoot (mobile-only) is available in the pause menu.
- Split-screen and controller setup are completely disabled.
- Desktop-only settings, PC keybinds, keyboard shortcuts, and web `.ZIP` / standalone HTML download buttons are hidden.
- The Android app launches in fullscreen **sensorLandscape** mode with hardware acceleration and keep-screen-on enabled.
- Online Duos & Cross-Play connect over WebSockets (`wss://`) to `VITE_SERVER_URL`.

Regular web builds (`npm run build`) keep full desktop + mobile cross-play support unchanged.

## Get the APK From GitHub (Recommended)
1. Push this project to GitHub using the **GitHub** button in AI Studio.
2. Open your GitHub repository and go to the **Actions** tab.
3. Select the **Build Mobile-Only Android APK** workflow run (it starts automatically on push to `main`/`master`, or you can click **Run workflow** manually).
4. Scroll to **Artifacts** and download **`fortnite-ps1-mobile-apk`**.
5. Unzip the download to get `app-debug.apk`, transfer it to your Android phone, allow *Install unknown apps* if prompted, and install it.

Pushing a version tag like `v1.0.0` also attaches `app-debug.apk` directly to a GitHub Release.

## Optional: Point Online Cross-Play at Your Own Server
By default, the APK connects to the deployed server URL baked into `.github/workflows/build-apk.yml`.
To use a different server:
- In GitHub, open **Settings -> Secrets and variables -> Actions -> Variables**.
- Add a repository variable named `VITE_SERVER_URL` set to your server's `https://...` URL (without needing `/ws`).
- Re-run the **Build Mobile-Only Android APK** workflow.

## Build Locally (Requires Node 22+, Java 21, and Android SDK)
```bash
npm install
VITE_MOBILE_ONLY=true VITE_SERVER_URL=https://your-server.example.com npm run build:mobile
npx cap sync android
cd android && ./gradlew assembleDebug
```
The compiled APK will be generated at:
`android/app/build/outputs/apk/debug/app-debug.apk`
