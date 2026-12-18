# Shortcuts Studio

A local-first visual automation builder — an original, clean-room project built with vanilla HTML5, CSS3, and ES6 JavaScript. No build step, no external dependencies, installable as an offline PWA, and wrapped for Android with Capacitor.

![Shortcuts Studio Preview](./preview.png)

## Live Demo
- **GitHub Pages:** https://novaknightx.github.io/shortcuts-studio/

## Features
- **Actions across 5 categories** (Input & Text, Variables & Logic, Numbers & Dates, Lists, and Web & Output):
- **Input & Text:** Text, Ask for Input (text/number/date/time), Transform Text, Replace Text, Split Text, Match Text (Web Worker regex with 250 ms timeout), Generate Password, Extract URLs, Base64 Encode/Decode, URL Decode
- **Variables & Logic:** Set Variable, Get Variable, Adjust Variable, Save/Get Dictionary, If / Otherwise / End If, Repeat / Repeat with Each / End Repeat, Comment, Stop and Output, Run Another Shortcut (max 5 levels, isolated scope)
- **Numbers & Dates:** Calculate, Current Date, Adjust Date, Format Date (short, long, ISO, time), Date Difference
- **Lists:** List, Random Item, Count Items, Get Item from List, Join List, Filter List, Sort List
- **Web & Output:** Show Result, Show Alert, Choose from Menu, Choose from List, Copy to Clipboard, URL Encode, Open URL, Get Contents of URL (GET/POST, headers, body), Get Headers of URL, Wait
- **Plain-language step editor:** Human-readable step summaries, variable chips (`Previous result`, `Repeat count`, `Current item`), drag-and-drop / long-press reordering, and collapsible step details.
- **PWA + Mobile UI:** Dark default theme (`#0b0b0d`) with light mode toggle, `#eb0028` accent, local SVG icons (`icons.js`), offline service worker (`sw.js`, `shortcuts-studio-v7`), and responsive phone/tablet/desktop layouts.
- **Security hardening:**
- Strict Content Security Policy (`script-src 'self'`, `object-src 'none'`, `Referrer-Policy: no-referrer`)
- `http`/`https`-only URL validation, `credentials: "omit"`, 200 KB fetch cap, and `Authorization` header stripping on save/import
- Variable & dictionary key validation (rejects `__proto__`, `constructor`, `prototype`)
- Import limits: 2 MB file, 100 shortcuts, 200 actions per shortcut
- `Match Text` isolated in `match-worker.js` with a 250 ms abort timeout

## Project Structure
- `index.html`, `styles.css`, `icons.js`, `actions.js`, `app.js`, `match-worker.js` — core web app
- `sw.js`, `manifest.webmanifest`, `icon.svg` — PWA offline cache & manifest
- `tests.html`, `tests.js` — 35 automated browser checks
- `www/`, `android/` — Capacitor 9 Android wrapper (`minSdk 26`, hardware back-button support)

## Run Locally
```powershell
python -m http.server 8765 --bind 127.0.0.1
```
- App: `http://127.0.0.1:8765`
- Automated tests: `http://127.0.0.1:8765/tests.html` (**35 checks**)

## Build Android APK (Capacitor)
```powershell
npx cap sync android
cd android
.\gradlew.bat assembleDebug
```
Output: `android/app/build/outputs/apk/debug/app-debug.apk` (**4.58 MB**)

## Companion Project
- **[phone-automations](https://github.com/novaknightx/phone-automations)** — Native Android (Kotlin + Jetpack Compose) background rule-based automation app.
