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
rm -f "/downloads/$NAME.zip"
python3 pack_artifact.py "/downloads/$NAME.zip"
python3 zipcheck.py "/downloads/$NAME.zip"
