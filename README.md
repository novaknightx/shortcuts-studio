# Shortcuts Studio

My first visual automation builder — an original, clean-room project inspired by the workflow concepts of mobile shortcut apps. No build step, no external libraries, local-first, and installable as a PWA or wrapped for Android with Capacitor.

## Live Demo
Hosted on GitHub Pages: `https://novaknightx.github.io/shortcuts-studio/`

## Features
- **30+ actions** across Input & Text, Variables & Logic, Numbers & Dates, Lists, and Web & Output
- **Plain-language step editor** with drag-and-drop / long-press reordering, variable chips (`Previous result`, `Repeat count`, `Current item`), and collapsible step details
- **Control flow & isolation:** nested `If / Otherwise / End If`, `Repeat / Repeat with Each / End Repeat`, `Stop and Output`, and `Run Another Shortcut` (5-level nesting limit, isolated variables & dictionary)
- **Web Worker regex engine:** `Match Text` runs in `match-worker.js` with a 250 ms timeout to prevent UI freezes
- **Security hardening:** strict CSP (`script-src 'self'`), `no-referrer`, `http`/`https`-only URL validation, `credentials: "omit"`, 200 KB fetch cap, `Authorization` header stripping on save/import, variable/key validation, and import limits (2 MB, 100 shortcuts, 200 actions)
- **PWA + Mobile-ready:** offline service worker (`sw.js`), dark/light theme, bottom navigation & bottom-sheet action picker on phones, and Capacitor Android wrapper in `android/`

## Run Locally
```bash
python -m http.server 8765 --bind 127.0.0.1
```
Open `http://127.0.0.1:8765` (app) or `http://127.0.0.1:8765/tests.html` (35 automated checks).
