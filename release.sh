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
rm -f "/downloads/$NAME.zip"
python3 pack_artifact.py "/downloads/$NAME.zip"
python3 zipcheck.py "/downloads/$NAME.zip"
