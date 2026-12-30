#!/bin/bash
# Build the release page, put the three files the link serves at the tree root, zip the whole tree, then
# inspect the zip itself (not the tree). The zip is the source of what he opens, so index.html, version.json
# and sw.js must be the built ones, and zipcheck.py proves they agree.
# From 9.56 the zip is a whole-tree snapshot with a sha256 per path (pack_artifact.py), so the artifact alone
# can rebuild and verify the site. dist stays out; it is build output.
set -e
NAME=${1:?usage: release.sh NAME}
cd "$(dirname "$0")"
python3 build.py --bank bank.json --out dist --keep-stage1 >/tmp/rel_build.txt 2>&1 || { tail -8 /tmp/rel_build.txt; exit 1; }
tail -1 /tmp/rel_build.txt
cp dist/index.html index.html
cp dist/version.json version.json
cp dist/sw.js sw.js
cp dist/manifest.webmanifest manifest.webmanifest
# THE THREE NUMBERS MOVE TOGETHER OR THE RELEASE IS NOT DELIVERED. Pages serves index.html, sw.js and version.json,
# and the page's own update check (17-app-update.js) and the worker's cache name both key on them: index.html carries
# APP_BUILD, build.py writes that same number into sw.js's BUILD and version.json's build, and version.json also
# carries the bank version as "content". A republish that moves the page but leaves the other two behind is invisible
# to every browser that already has the site cached - which is everyone who has played it - and nothing anywhere says
# so. That is not a numbering nicety, it is the delivery mechanism. So after the build, before the pack, read all
# three back and refuse to ship if they disagree or if any of them did not move:
#   index.html APP_BUILD | sw.js BUILD (and its bytes changed) | version.json build + content
# THE PHONE'S COPY IS A SEPARATE RELEASE FROM THE SITE'S. This script packs the tree for the site and for him to open;
# the installed app never reads bank.json. It reads content.json, compares the version there with the bank it is playing
# (lib/core/content/content_checker.dart), and only a published CONTENT PACK moves it. So a bank version is not shipped
# until, after the landing, pack-publish is dispatched with the bank's own version and publish_manifest true: it builds
# content-<version>.zip from the tree, creates release bank-<version>, uploads the asset with its own token, fetches it
# back with no credentials and compares sha256 and bytes, and only then commits content.json naming it. Then verify from
# outside the workflow: the served content.json reads the new version with matching bytes and sha256, and the asset
# downloaded with no credentials matches both. A landing that skips this leaves the site fixed and the phone not.
#
# AND NAME YOUR SAMPLE WHEN YOU MEASURE THE 320 CARD. The same 15 rows measured by question length and by choice length
# disagree - on 1085, 14 of 15 fitted by question length and 11 of 15 still overflowed by choice length - and only the
# choice-length sample finds the rows that still break. A number about this card without the sample it came from will be
# read as closed when it is not.
# 1120: THE THREE NUMBERS ARE READ BACK HERE, NOT ONLY DESCRIBED ABOVE. Everything this script has said about the page,
# the worker and version.json agreeing was prose: nothing in the script compared them, so a tree where one of the three
# had been left behind shipped, and the only thing that noticed was a phone that kept playing the old build. This is the
# refusal the comment promised.
PAGE_B=$(grep -oE 'const APP_BUILD=[0-9]+' index.html | head -1 | cut -d= -f2)
SW_B=$(grep -oE 'const BUILD=[0-9]+' sw.js | head -1 | cut -d= -f2)
SW_V=$(grep -oE "BANKV='[^']*'" sw.js | head -1 | cut -d"'" -f2)
VJ=$(python3 -c 'import json;d=json.load(open("version.json",encoding="utf-8"));print(d.get("build"),d.get("content"))')
VJ_B=${VJ%% *}; VJ_C=${VJ#* }
BANK_V=$(python3 -c 'import json;print(json.load(open("bank.json",encoding="utf-8")).get("version",""))')
if [ -z "$PAGE_B" ] || [ -z "$SW_B" ] || [ -z "$VJ_B" ] || [ -z "$SW_V" ] || [ -z "$BANK_V" ]; then
  echo "REFUSED: one of the numbers could not be read at all (page '$PAGE_B', worker build '$SW_B', version.json build '$VJ_B', worker bank '$SW_V', bank.json '$BANK_V')"; exit 1
fi
if [ "$PAGE_B" != "$SW_B" ] || [ "$SW_B" != "$VJ_B" ]; then
  echo "REFUSED: the build number disagrees - page $PAGE_B, worker $SW_B, version.json $VJ_B. A browser that already has this site would not see the release."; exit 1
fi
if [ "$SW_V" != "$VJ_C" ] || [ "$VJ_C" != "$BANK_V" ]; then
  echo "REFUSED: the bank version disagrees - worker BANKV '$SW_V', version.json content '$VJ_C', bank.json '$BANK_V'. A phone would be told about a bank that is not the one in the tree."; exit 1
fi
echo "release numbers agree: build $PAGE_B in the page, the worker and version.json; bank $BANK_V in the worker, version.json and bank.json"
rm -f "/downloads/$NAME.zip"
python3 pack_artifact.py "/downloads/$NAME.zip"
python3 zipcheck.py "/downloads/$NAME.zip"
# THE PHONE'S HALF IS NOT DONE BY THIS SCRIPT, and it now says so with the number in it rather than as a rule to remember:
# the pack that moves an installed app is pack-publish, dispatched AFTER the landing, with this bank's own version and
# publish_manifest true. Until that runs and its manifest is read back from outside, the site is released and the phone
# is not.
echo "PACK STEP STILL TO DO: pack-publish with version $BANK_V and publish_manifest true, after this tree has landed; then read the served content.json back and compare it with the asset."

