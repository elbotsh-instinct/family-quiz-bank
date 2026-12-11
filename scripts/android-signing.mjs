// Applies the release version and the signing config to the android/ project that
// `npx cap add android` generates at build time. The project is generated, not
// committed: this script is the only place the two edits live.
//
// The key comes from the environment (FQ_KEYSTORE and friends). With no key the
// project is still built, unsigned, and the workflow refuses that APK.
import { readFileSync, writeFileSync } from 'node:fs';

const gradle = 'android/app/build.gradle';
let s = readFileSync(gradle, 'utf8');

const version = JSON.parse(readFileSync('version.json', 'utf8'));
const code = Number(version.build);
const name = String(version.version);
if (!Number.isInteger(code) || code < 1) fail('version.json has no usable build number');

s = s.replace(/versionCode \d+/, `versionCode ${code}`);
s = s.replace(/versionName "[^"]*"/, `versionName "${name}"`);

if (!s.includes('signingConfigs')) {
    const anchor = /(\n\s*buildTypes\s*\{)/;
    if (!anchor.test(s)) fail('could not find buildTypes in ' + gradle);
    s = s.replace(anchor, `
    signingConfigs {
        release {
            def storePath = System.getenv('FQ_KEYSTORE')
            if (storePath) {
                storeFile file(storePath)
                storePassword System.getenv('FQ_KEYSTORE_PASSWORD')
                keyAlias System.getenv('FQ_KEY_ALIAS')
                keyPassword System.getenv('FQ_KEY_PASSWORD')
            }
        }
    }$1`);
}
s = s.replace(/buildTypes\s*\{\s*release\s*\{/, `buildTypes {
        release {
            if (System.getenv('FQ_KEYSTORE')) {
                signingConfig signingConfigs.release
            }`);

writeFileSync(gradle, s);
console.log(`android-signing: versionCode ${code}, versionName ${name}, signing ${process.env.FQ_KEYSTORE ? 'on' : 'OFF (unsigned)'}`);

function fail(msg) {
    console.error('android-signing: ' + msg);
    process.exit(1);
}
