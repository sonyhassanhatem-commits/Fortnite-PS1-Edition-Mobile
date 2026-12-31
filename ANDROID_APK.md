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

## Enable Online Cross-Play (PC + Mobile APK)
The Android APK cannot connect to private AI Studio `ais-dev-*` preview URLs (they require Google login cookies) or unpublished `ais-pre-*` URLs (they return 404). To play cross-platform online with friends:

1. Publish this app (or deploy `server.ts` with `npm run build && npm start` to a Node host like Render, Railway, or Fly.io) to get a **public `https://` URL** with no login screen.
2. Either:
   - **In the APK (no rebuild needed):** Open **Friends**, paste your public `https://` URL into **Cross-Play Server**, and tap **Connect**; **or**
   - **Bake it into the APK:** In GitHub, open **Settings -> Secrets and variables -> Actions -> Variables**, add `VITE_SERVER_URL` set to your public `https://` URL (without `/ws`), and re-run the **Build Mobile-Only Android APK** workflow.

Once both web and APK clients use the same public server URL, players appear together in the **Friends** tab and can play 1v1, Island, and Duos cross-play.

## Build Locally (Requires Node 22+, Java 21, and Android SDK)
```bash
npm install
VITE_MOBILE_ONLY=true VITE_SERVER_URL=https://your-server.example.com npm run build:mobile
npx cap sync android
cd android && ./gradlew assembleDebug
```
The compiled APK will be generated at:
`android/app/build/outputs/apk/debug/app-debug.apk`
