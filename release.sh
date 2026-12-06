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
rm -f "/downloads/$NAME.zip"
python3 pack_artifact.py "/downloads/$NAME.zip"
python3 zipcheck.py "/downloads/$NAME.zip"
