#!/bin/bash
# Build the release page, put the three files the link serves at the tree root, zip the tree, then inspect
# the zip itself (not the tree). The zip is the source of what he opens, so index.html, version.json and
# sw.js must be the built ones, and zipcheck.py proves they agree.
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
python3 - "$NAME" <<'PY'
import os,sys,zipfile,re
name=sys.argv[1]; out='/downloads/%s.zip'%name
skip=re.compile(r'(^|/)(dist|node_modules|__pycache__|\.git)(/|$)|\.zip$|\.hex$|fq-bank|final_bank|\.key$|\.DS_Store|(^|/)\.env')
n=0
with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED) as z:
    for root,dirs,files in os.walk('.'):
        dirs[:]=[d for d in dirs if d not in ('dist','node_modules','__pycache__','.git')]
        for f in sorted(files):
            p=os.path.relpath(os.path.join(root,f),'.')
            if skip.search(p): continue
            z.write(p,p); n+=1
print('packed %d files -> %s'%(n,out))
PY
python3 zipcheck.py "/downloads/$NAME.zip"
