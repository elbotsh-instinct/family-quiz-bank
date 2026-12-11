# The Android app

The app is the game itself, bundled: the released `index.html` at the repo root, its
images in `img/` and `room/`, and the version file, all inside the APK. Nothing loads
from the network at play time.

## What is in the repo, and what is generated

Committed (hand written):

    package.json              capacitor core/cli/android + splash, status bar, back button
    package-lock.json         so CI can `npm ci`
    capacitor.config.json     appId com.elbotsh.familyquiz, webDir app-web
    scripts/app-web.mjs       assembles app-web/ from the released page
    scripts/android-signing.mjs  sets the version and the signing config on android/
    tests/app-offline.js      plays a round with the network switched off
    .github/workflows/android.yml

Generated, never committed: `android/` (by `npx cap add android`) and `app-web/`
(by `node scripts/app-web.mjs`).

## Build it

    npm ci
    node scripts/app-web.mjs
    npx cap add android
    node scripts/android-signing.mjs
    cd android && ./gradlew assembleRelease

With `FQ_KEYSTORE`, `FQ_KEYSTORE_PASSWORD`, `FQ_KEY_ALIAS` and `FQ_KEY_PASSWORD` in the
environment the APK is signed; without them it is unsigned, and the workflow refuses to
publish one.

## Why there is no bank.json in the bundle

The page embeds the question bank in its own bytes and plays that one. A second copy of
the bank on disk is exactly how the page and the bank end up on different versions, which
is the bug that split v441c and v440 on Dec 11. `scripts/app-web.mjs` refuses to bundle a
page whose build does not match `version.json`, and the workflow fails if a
`bank.json` ever appears inside the APK.

## What this is not

It is still the same HTML in a WebView. It removes the lost update, the network
dependency and the browser chrome. It does not make the game feel native.

## .gitignore

Add these lines so nothing generated or secret can be committed:

    node_modules/
    app-web/
    android/
    *.jks
    *.keystore
    keystore.properties
