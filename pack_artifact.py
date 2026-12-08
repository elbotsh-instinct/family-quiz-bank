# Pack the whole shipping tree into the release zip, with a sha256 per path inside it.
#   python3 pack_artifact.py /downloads/NAME.zip
# From 9.56 the artifact is a whole-tree snapshot: every file that ships, so the zip alone can rebuild and
# verify the site without trusting anything about the repo. dist is build output and stays out. The private
# key, a private bank and any .hex are refused by name, so a stray secret can never ride along.
import os, sys, zipfile, re, hashlib

out = sys.argv[1]
SKIP = re.compile(r'(^|/)(dist|node_modules|__pycache__|\.git)(/|$)|\.zip$|\.hex$|fq-bank|final_bank|\.key$|\.DS_Store|(^|/)\.env|\.orig$|\.rej$|\.bak$|~$|ARTIFACT-SHA256\.txt$')
files = []
for root, dirs, fs in os.walk('.'):
    dirs[:] = [d for d in dirs if d not in ('dist', 'node_modules', '__pycache__', '.git')]
    for f in fs:
        p = os.path.relpath(os.path.join(root, f), '.')
        if SKIP.search(p):
            continue
        files.append(p)
files.sort()

lines = ['# sha256 of every file in this artifact except this list, one path after each hash.']
for p in files:
    lines.append('%s  %s' % (hashlib.sha256(open(p, 'rb').read()).hexdigest(), p))

with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for p in files:
        z.write(p, p)
    z.writestr('ARTIFACT-SHA256.txt', '\n'.join(lines) + '\n')

print('packed %d files + ARTIFACT-SHA256.txt -> %s' % (len(files), out))
