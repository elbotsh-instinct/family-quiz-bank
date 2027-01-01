#!/bin/bash
# One command for all release checks:  ./check.sh [bank.json]
# Use FQ_ONLY="t350 t360" to run part of the play tests (the full run takes about 2.5 minutes).
# Needs node + chrome + the test scripts in $FQ_TESTS (default: ./tests, which is what CI uses). Prints PASS/FAIL per step, exits 1 on any FAIL.
cd "$(dirname "$0")"; T=${FQ_TESTS:-$PWD/tests}; # The gate builds and tests against a PINNED bank snapshot, not the live one: a release has to be reproducible
# from the repo alone, and the bank is edited several times an hour by its own agents. tests/fixtures holds the
# snapshot and its sha256. The live comparison further down is advisory and never fails the gate.
PIN=$T/fixtures/bank-pinned.json; PINSHA=$T/fixtures/bank-pinned.sha256
# Known unexplained reds (a red that did not reproduce, kept here so nobody reads a green run as if it had never
# happened). t74 mini games, gate group G3 on 467e688: it died before printing its verdict, with a Node stack ending
# at processTimers, and passed on the re-run and twice standalone. The cause was lost because a failing test's output
# was truncated to its last three lines, which is what showfail() below exists to stop. Not a pass, not a defect:
# unexplained, one occurrence, watched.
#
# Every browser test gets a 45 s deadline per CDP call. 25 s is far above any call a test makes, and two tests in two
# different groups died on a page call on a box that was also running a browser, which is a busy machine and not a
# defect in the game. The group limit is unchanged, so a real hang still fails its group.
export FQ_CDP_TIMEOUT=${FQ_CDP_TIMEOUT:-45000}
# Which bank the build embeds. A gate run on the publish tree has to mean the publish, so the tree's own bank.json is
# the default and `bash check.sh` is the same run as `bash check.sh bank.json`. The pinned fixture is the fallback for
# a tree with no bank.json, and it is still what the browser tests read directly; it is not a copy of the live bank.
if [ -n "${1:-}" ]; then BANK=$1; elif [ -f bank.json ]; then BANK=bank.json; else BANK=$PIN; fi
F=0
# 9.65 (H6): every verdict is also written to a scratch file, so the run can count what reported against what it
# wanted. Wrapping the prepare block once made `want` undefined, every `if want tNNN` silently evaluated false, and
# the script still printed ALL CHECKS PASSED with zero tests run. A green that is evidence about nothing.
VERDICTS=${TMPDIR:-/tmp}/chk_verdicts.$$; : > "$VERDICTS"
ok(){ echo "PASS  $1"; echo "PASS  $1" >> "$VERDICTS"; }; bad(){ echo "FAIL  $1"; echo "FAIL  $1" >> "$VERDICTS"; F=1; }
# 9.63: the same wait the gate uses, for a check.sh run made by hand or by CI. See gate.sh for why a fixed sleep
# was replaced by a poll: a browser still dying while the next one starts is a race no call deadline can fix.
# 9.71: a 2 s settle after the kill. The poll above waits for chrome to disappear, but a browser that was just killed
# can still hold its debugging port for a moment, and the next test then binds the OLD browser page or times out on its
# first call (a cdp timeout with a Node stack from tests/cdp.js, never an assertion). Measured on 2026-12-08: t460, t411,
# t74, t330 and t350 each died inside a chunk and each passed standalone in 9 to 18 s. See HARNESS-HOLES.md H2.
# 9.72: the settle also counts zombies, and prints them. A zombie chrome process is invisible to a plain chrome grep
# and it was what filled the box on 2026-12-08: 3340 of them, with their profiles, until a browser would not start and
# a test died on a 45 s timeout that looked like a hang. Zombies cannot be killed, only reaped by their parent, so this
# line reports rather than waits: the harness no longer leaves any (see cdp.js close), and gate.sh refuses to start a
# run on a box that is already carrying thousands.
wait_chrome_gone(){ pkill -f chrome 2>/dev/null; pkill -f "node .*tests/t" 2>/dev/null; local i=0; while [ "$(ps -eo stat=,comm= 2>/dev/null | awk '$1 !~ /^Z/ && $2 ~ /chrome/' | wc -l)" -gt 0 ] && [ $i -lt 8 ]; do sleep 0.5; i=$((i+1)); done; sleep 2; local z=$(ps -eo stat= 2>/dev/null | grep -c '^Z'); [ "${z:-0}" -gt 50 ] && echo "note: $z zombie processes on this box (leftovers are reaped only by a restart)"; }
# 0a1 page drift: the committed page must be what src builds. This runs BEFORE the build below, because build.py
# writes the root page as well as dist/; a check placed after it would compare the build with itself. It exists
# because the repo carried a page at 9.60 and a source at 9.57 for three releases and nothing compared them.
# 9.65 (H3): the whole prepare block is one function now, so a gate group can skip it. gate.sh runs it once per
# tree and sets FQ_SKIP_PREP for every group; until now that variable was exported and unread, so all 63 groups
# rebuilt twice and re-ran the validators - about 5 s a group on a box where one command gets 120 s.
want(){ [ -z "$FQ_ONLY" ] || echo " $FQ_ONLY " | grep -q " $1 "; }  # FQ_ONLY="t63 t66" runs only those tests
# 9.73: the kill path never runs Node's exit handler. check.sh kills node with pkill and a timeout, SIGTERM does not run
# an exit handler, and cdp.js deletes its profile only on the paths it controls, so the handful of runs that get killed by
# the signal leave their profile directory behind: 14 directories, 15 MB, measured on 2026-12-08 after a full gate plus
# two t575 runs. A sweep at startup is self-healing where cleanup cannot be complete, because the kill path will always
# exist. It only touches directories named fq-chrome-* older than an hour, and t577 holds it to that.
SW=$(bash "$T/sweep-profiles.sh" "${TMPDIR:-/tmp}" 60 2>&1) || SW="profile sweep failed: $SW"
echo "note: $SW"
prep_block(){
d=$(python3 driftcheck.py 2>&1); if [ $? -eq 0 ]; then ok "page drift: $d"; else bad "page drift: $d"; fi
# 0a1a the page guard: driftcheck answers "is the page what src builds" with a byte offset, which is unreadable inside
# a 4 MB page. This answers "does the page carry the work src says it carries", one fact at a time: the build number in
# four places, the bank version in three, and the shipped CSS and markup that no number covers. Added 2026-12-20, when
# the tree built 1013 against a served 1018 and the page carried three CSS blocks and a winner-screen score line that
# existed nowhere in src - every number agreed with itself, so nothing numeric could see it.
pg=$(python3 pageguard.py 2>&1); pgrc=$?
echo "$pg" | grep -E '^note ' || true
if [ $pgrc -eq 0 ]; then ok "$(echo "$pg" | tail -1)"; else bad "page guard"; echo "$pg" | grep -E '^FAIL '; fi
# 0a1b the page as it stands before the build, kept so 0a2 compares against what was committed and not
# against a page this run has just written (build.py rewrites the root page, so a post-build compare proves nothing)
# 1120: THE SNAPSHOT MUST BE TAKEN, NOT ATTEMPTED. These two copies feed 0a2's comparison against the committed page.
# With the failure swallowed, a missing index.html left an older /tmp/chk_page_before.html in place and 0a2 then compared
# a page from a previous run - a stale file answering for a page that was never read, the same shape as the digest that
# read a /tmp file it had not written yet. A snapshot that cannot be taken is a red with a reason, before the build.
if ! cp index.html /tmp/chk_page_before.html 2>/dev/null; then bad "prep: could not snapshot index.html, so the root-page comparison would read a stale copy from an earlier run"; exit 1; fi
if ! cp version.json /tmp/chk_ver_before.json 2>/dev/null; then bad "prep: could not snapshot version.json, so the version comparison would read a stale copy from an earlier run"; exit 1; fi
python3 build.py --bank "$BANK" --out dist --keep-stage1 >/tmp/chk_build.txt 2>&1 && ok "build: $(tail -1 /tmp/chk_build.txt)" || { bad "build"; cat /tmp/chk_build.txt; exit 1; }
# 0a2 the root page and the built page are the same file: the handover carries the root index.html and the site
# serves dist/, so a tree where the two disagree ships one page and publishes another. build.py writes both from the
# same string; this compares them on every run, because that is the only thing that proves it.
# TWO BLOCKS ARE MASKED, and both for the same reason - they are written by the build itself, so comparing them byte
# for byte would only say whether the tree's copy is the one this run just built:
#   the page's own base64 source copy (const SRCB)  - 2026-12-20: the served copy was one build behind because the
#     build token had been edited by hand after the build, and that single byte was all this line disagreed on;
#   the embedded bank block (id="bbemb") - a BANK-ONLY PUBLISH moves bank.json and the worker and deliberately leaves
#     the page alone, so the committed page is one bank behind by rule. The page is cached by BUILD, so a bank publish
#     cannot refresh it without moving BUILD, and BUILD only moves with an app build. Until 2026-12-20 this line
#     compared the block too and was red on every tree after a bank publish, which made the whole gate unreadable.
# The block is NOT unchecked, though: 0a2b below reads it out of the committed page and asserts what it must be, so
# masking it here cannot let a page ship with an embed nobody can read.
cmp_page(){ python3 - "$1" "$2" <<'PYC'
import re, sys
def m(p):
    s = open(p, encoding='utf-8', newline='').read()
    s = re.sub(r"(const SRCB=')[^']*(';)", r"\1\2", s)
    return re.sub(r'(<script type="application/json" id="bbemb">).*?(</script>)', r'\1\2', s, flags=re.S)
sys.exit(0 if m(sys.argv[1]) == m(sys.argv[2]) else 1)
PYC
}
if cmp_page /tmp/chk_page_before.html dist/index.html; then ok "root index.html (as committed, before the build) is the same page as dist/index.html ($(wc -c < /tmp/chk_page_before.html) bytes, the page's own source copy and the embedded bank block masked)"; else bad "root index.html differs from dist/index.html: the handover would carry one page and the site would serve another"; fi
# 0a2b the block 0a2 masks is examined here, out of the COMMITTED page (the copy taken before build.py rewrote it -
# banktriple.py reads index.html after the build, so on its own it can only ever agree with itself). What must hold:
# the block parses, it carries a v<number> version, it carries questions, and it is not newer than the bank in the tree.
emb=$(python3 - /tmp/chk_page_before.html "$BANK" <<'PYE'
import json, re, sys
page = open(sys.argv[1], encoding='utf-8').read()
m = re.search(r'id="bbemb">(.*?)</script>', page, re.S)
if not m:
    print('the committed page has no embedded bank block')
    sys.exit(1)
try:
    bank = json.loads(m.group(1))
except Exception as e:
    print('the embedded bank block is not JSON: %s' % e)
    sys.exit(1)
v = bank.get('version')
if not isinstance(v, str) or not re.match(r'^v[0-9]+$', v):
    print('the embedded bank version is %r, which is not a v<number> version' % (v,))
    sys.exit(1)
items = sum(len(c.get(t, [])) for c in bank.get('cats', []) for t in ('easy', 'medium', 'hard'))
tree = json.load(open(sys.argv[2], encoding='utf-8')).get('version')
if items <= 0:
    # 1099: the extracted form. The questions live in bank.json and the page carries the version only. That is allowed
    # ONLY when the page really fetches that file from its own location and the stamp equals the tree's bank version
    # EXACTLY - a stamp that can drift from the file it stands for is worse than no stamp at all.
    if not re.search(r"bank\.json", page):
        print('the embedded bank carries no questions and the page never names bank.json: nothing would fetch them')
        sys.exit(1)
    if v != tree:
        print('the page stamps %s and bank.json is %s: a version-only embed is only allowed when the stamp equals the bank it stands for, character for character' % (v, tree))
        sys.exit(1)
    print('%s, version-only (extracted form): the page fetches bank.json and the stamp equals bank.json exactly' % v)
    sys.exit(0)
def num(x):
    m2 = re.search(r'[0-9]+', str(x or ''))
    return int(m2.group(0)) if m2 else -1
if num(v) != num(tree):
    print('the page embeds %s and bank.json is %s: the page must embed the bank it ships with, because a device with no network plays the embed and an online device plays the bank - two versions apart is two different games at the same build' % (v, tree))
    sys.exit(1)
print('%s with %d items, the same bank the tree ships' % (v, items))
PYE
) && ok "page embed (the block 0a2 masks): $emb" || bad "page embed (the block 0a2 masks): $emb"
# 0b the pinned bank: the file the gate tests against must be the file that was pinned
if [ -f "$PIN" ] && [ -f "$PINSHA" ]; then
  a=$(sha256sum "$PIN" | cut -d' ' -f1); b=$(head -1 "$PINSHA" | tr -d '[:space:]')
  [ "$a" = "$b" ] && ok "bank pin: snapshot sha256 ${a:0:12} matches tests/fixtures/bank-pinned.sha256" || bad "bank pin: snapshot sha256 $a does not match the recorded $b (the pin was edited without saying so)"
else bad "bank pin: tests/fixtures/bank-pinned.json or its .sha256 is missing"; fi
# 0b2 the bank in three places: bank.json (what the live app fetches and the release build embeds), the page's own
# embedded block (what a device with no network plays) and the pinned fixture (what every browser test plays) are
# three copies of one fact and nothing else compares them. On 2026-12-13 a page built from a newer bank went green
# against an older one and nothing said so. banktriple.py prints all three on failure, so the odd one is visible.
t=$(python3 banktriple.py 2>&1); if [ $? -eq 0 ]; then ok "bank triple: $(echo "$t" | tail -1)"; else bad "bank triple"; echo "$t"; fi
# 0b3 1099: the page fetches its questions from a file, so the file has to be where the page says it is. A page that
# points at a bank that is not there must fail HERE, in the gate, and never in a kitchen. bankpath.py resolves the
# path against the page's own directory and requires the bytes to be the tree's bank.
bp=$(python3 bankpath.py 2>&1); if [ $? -eq 0 ]; then ok "bank path: $bp"; else bad "bank path"; echo "$bp"; fi
python3 - "$BANK" <<'PYB' || F=1
import json,re,sys,urllib.request,hashlib,os
path=sys.argv[1]
local=json.load(open(path,encoding='utf-8'))
html=open('dist/index.html',encoding='utf-8').read()
m=re.search(r'id="bbemb">(.*?)</script>',html,re.S)
emb=json.loads(m.group(1)) if m else {}
lv=local.get('version'); ev=emb.get('version')
if ev!=lv:
    print('FAIL  bank: the build embeds %s but the gate bank is %s'%(ev,lv)); sys.exit(1)
n=sum(len(c.get(k) or []) for c in local.get('cats',[]) for k in c if isinstance(c.get(k),list))
print('PASS  bank: the build embeds the pinned bank %s (%d items)'%(ev,n))
# advisory only: what the live bank is right now, compared with the pin. Never fails the gate.
try:
    raw=urllib.request.urlopen('https://elbotsh-instinct.github.io/family-quiz-bank/bank.json',timeout=8).read()
    live=json.loads(raw)
    lvv=live.get('version')
    if lvv==lv:
        print('PASS  bank: live bank %s is the pinned snapshot'%lvv)
    else:
        ln=sum(len(c.get(k) or []) for c in live.get('cats',[]) for k in c if isinstance(c.get(k),list))
        print('ADVISORY  bank: live bank is %s (%d items, sha256 %s), the gate pin is %s (sha256 %s). Not a failure: the pin moves only when the bank shape changes.'
              %(lvv,ln,hashlib.sha256(raw).hexdigest()[:12],lv,hashlib.sha256(open(path,'rb').read()).hexdigest()[:12]))
except Exception as e:
    print('ADVISORY  bank: live bank not reachable (%s); the gate used the pinned snapshot'%type(e).__name__)
PYB
# 1 static checks on the joined JS
python3 - <<'PY' || F=1
import glob,re,subprocess,sys
js=''.join(open(p,encoding='utf-8').read() for p in sorted(glob.glob('src/js/*.js')))
open('/tmp/chk_all.js','w',encoding='utf-8').write(js)
r=subprocess.run(['node','--check','/tmp/chk_all.js'],capture_output=True,text=True)
print(('PASS' if r.returncode==0 else 'FAIL')+'  js syntax (node --check)'); 
if r.returncode: print(r.stderr[:600]); sys.exit(1)
h=open('dist/index.html',encoding='utf-8').read()
miss=[m for m in ["const VER='","const APP_BUILD=","const SAMPLE=[","const TYS="] if m not in h]+[m for m in ["const SRCB='';","const PRE=null;"] if m not in js]
print(('PASS' if not miss else 'FAIL')+'  marker lines '+(','.join(miss) or 'all present'))
# The two files the site actually serves, read BEFORE this run builds anything: index.html and version.json at the
# repo root. Comparing the freshly built copies with each other would be a check that cannot fail, because build.py
# writes both from one number.
before=open('/tmp/chk_page_before.html',encoding='utf-8').read()
ver=re.search(r"const VER='([^']+)'",before).group(1); b=re.search(r"const APP_BUILD=(\d+)",before).group(1)
import json; v=json.load(open('/tmp/chk_ver_before.json'))
# 2026-12-17: this compared the version's digits with the build number ('995' against '1011'), which was never the
# drift it was written for and could not pass once the build passed the version's digits. The drift that matters is
# version.json against the page: a device reads that file to decide whether to fetch a new page, so the page it
# fetches has to be the build that file named. APP_BUILD is the one number build.py also writes into sw.js.
same = str(v.get('build'))==b and v.get('version')==ver
print(('PASS' if same else 'FAIL')+'  VER %s = APP_BUILD %s = version.json %s/%s'%(ver,b,v.get('version'),v.get('build')))
if not same: sys.exit(1)
big=len(h)
# 2026-12-26: THE CEILING IS A STOPGAP, NOT THE ANSWER. The page carries the whole bank inline and had reached 3,998,318
# characters against a 4,000,000 limit, so the next real change had nowhere to go. Raised to 4,200,000 on Main's
# instruction to buy room, with the real question opened as its own piece of work: move the bank embed out of the page so
# the page stops growing with the bank, and measure first what 3.99M characters costs a phone in first paint and time to
# playable. This number is not a budget to spend; it is the point at which the extraction stops being optional.
SIZE_MAX = 4200000
print(('PASS' if 300000<big<SIZE_MAX else 'FAIL')+'  size %d'%big)
sys.exit(0 if not miss and 300000<big<SIZE_MAX else 1)
PY
[ $? -ne 0 ] && F=1
# bank: the repo validator. Errors fail the build; warnings never do.
if [ -f bank_validate.py ]; then
  python3 bank_validate.py --bank "$BANK" >/tmp/chk_bank.txt 2>&1 && ok "bank validator: $(tail -1 /tmp/chk_bank.txt)" || { bad "bank validator"; tail -20 /tmp/chk_bank.txt; }
else bad "bank validator: bank_validate.py is not in the tree"; fi

# 1113: THE BANK-ONLY CLASSIFIER PROVES ITSELF ON EVERY RUN, BOTH WAYS. It decides whether a commit range may take the
# reduced bank path instead of the full play suite, so a classifier that only ever runs on the reduced path would be a
# guess whose failure is silent. bankonly_selftest.py builds a throwaway repo, makes one probe commit per case and
# asserts BANK-ONLY for the real bank shape and FULL for a src change, a sw.js edit outside the stamp, a moved build, a
# new file, a docs change, a deletion and an empty range. This does not switch the policy - the policy is still one full
# gate for everything - it proves the instrument before anyone leans on it.
if [ -f bankonly_selftest.py ]; then
  python3 bankonly_selftest.py >/tmp/chk_bankonly.txt 2>&1 && ok "bank-only classifier: $(tail -1 /tmp/chk_bankonly.txt)" || { bad "bank-only classifier"; tail -20 /tmp/chk_bankonly.txt; }
# 1119: A MISSING INSTRUMENT IS A RED, NOT A SKIP. The bank validator two lines up reddens when its file is gone; this
# one printed "NOT RUN" and left F alone, so a deleted or renamed selftest silently dropped a check from the gate - the
# exact shape of fail-open this pass exists to remove.
else bad "bank-only classifier: bankonly_selftest.py is not in the tree"; fi
# colours: no new hex outside the tokens file (ratchet, see hexcheck.py)
python3 hexcheck.py || F=1
# css ownership: new css files must be namespaced, and the unprefixed count may only go down (seam 3)
python3 css_scope.py || F=1
# 1072: a class styled for one screen must not be applied by another. `.act` was the question screen's action bar and
# the mini-games' side panel used the same name, which made that panel sticky inside a scrolling body; it was the third
# collision of that name. Known leaks are declared in tests/class-ownership.txt and counted on every run.
co=$(python3 tests/class-ownership.py 2>&1); corc=$?
echo "$co" | grep -q "CLASS OWNERSHIP PASSED" && ok "class ownership: no class styled for one screen is applied by another, and the known leaks are counted ($(echo "$co" | grep -o '[0-9]* known leak(s)' | head -1))" || { bad "class ownership"; showfail "$co"; }
# name written once: only the strings table may hold the literal game name; APP_NAME reads it
n=$(grep -rl "مسابقة العيلة" src | tr '\n' ' '); [ "$n" = "src/js/00e-strings.js " ] && ok "game name written in one place (APP_NAME)" || bad "game name found in: $n"
n=$(grep -rlE "الطاولة|المليونير|مينيجيمز" src | grep -v "src/js/00d-names.js" | tr '\n' ' '); [ -z "$n" ] && ok "mode names written in one place (FQ.names)" || bad "mode names found in: $n"
# 2 play tests
# a killed gate slice leaves the inner `timeout 110 node tests/tNNN.js` running as an orphan with its browser; the
# next group then starts on a loaded machine and hits its own timeout, which reads as a broken test (t480 and t531
# did exactly that in sliced gate runs and passed every time alone). Both are cleared here before every test.
}
# With FQ_SKIP_PREP set the checks are skipped, but the pinned build is redone: the tests must still run against
# the pinned bank, never against whatever dist happened to hold.
if [ -n "${FQ_SKIP_PREP:-}" ]; then
  python3 build.py --bank "$BANK" --out dist --keep-stage1 >/tmp/chk_build_skip.txt 2>&1 || { bad "build"; cat /tmp/chk_build_skip.txt; exit 1; }
else
  prep_block
fi
R=$PWD; RC=0
# THE ARGUMENT IS A PATH, and that is deliberate. 24 of the 76 tests do
# `fs.copyFileSync(process.argv[2], ...)` - they copy the page into a scratch directory - and t66 does
# `path.resolve(process.argv[2])` and launches at that path. Passing a URL instead breaks every one of them
# before a page loads (ENOENT on copyfile, or a resolved nonsense path). Measured on 2026-12-17 by swapping the
# argument for a served URL across the suite: t66, t460, t559 and t561 failed for that reason alone, and no test
# was shown to depend on file:// rendering.
# SO THE SERVED FORM IS PER TEST, not a harness-wide switch. The server below still starts and its URL is exported
# as FQ_PAGE_URL for any test written to use it. t599 accepts either form and passes both ways, so it is the place
# to start if someone wants the gate to exercise the page the family's browser actually loads.
# 9.97: the browser tests get the page over http, not as a file path. The family's browser loads it over http, and a
# file:// page is not the same thing: t599 evaluates CATS before the page's own script has run and dies with
# "ReferenceError: CATS is not defined", while the same test passes against a served page. FQ_SERVE=0 keeps the old
# file-path behaviour, so the two can be compared test by test rather than argued about.
PAGE="$R/dist/index.html"; FQ_SRV_PID=""
if [ "${FQ_SERVE:-1}" != "0" ] && [ -f "$R/dist/index.html" ]; then
  FQ_PORT=$(python3 -c 'import socket
s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1]); s.close()' 2>/dev/null)
  # 1119: BOTH HALVES OF THIS USED TO BE SILENT. If the port pick failed, the block was skipped and every browser test
  # silently ran against a file:// page - the very mode the comment above says breaks t599. If the server started but
  # never answered, the loop gave up after two seconds and PAGE was set to a dead URL anyway, so the suite ran against
  # nothing and reported whatever the tests make of a page that does not load. Neither can pass for a gate now.
  if [ -z "${FQ_PORT:-}" ]; then
    bad "http server: could not pick a free port, so the browser tests would have run against a file:// page instead of the http page the family loads"
  else
    python3 -m http.server "$FQ_PORT" --bind 127.0.0.1 --directory "$R/dist" >/dev/null 2>&1 &
    FQ_SRV_PID=$!
    SRV_UP=0
    for i in 1 2 3 4 5 6 7 8 9 10; do
      python3 -c "import urllib.request;urllib.request.urlopen('http://127.0.0.1:$FQ_PORT/index.html',timeout=1).read(1)" 2>/dev/null && { SRV_UP=1; break; }
      sleep 0.2
    done
    if [ "$SRV_UP" = "1" ]; then
      PAGE="http://127.0.0.1:$FQ_PORT/index.html"
    else
      bad "http server: started on 127.0.0.1:$FQ_PORT but never answered, so the browser tests would have run against a dead URL"
    fi
  fi
fi
export FQ_PAGE_URL="$PAGE"
[ -n "$FQ_SRV_PID" ] && trap 'kill $FQ_SRV_PID 2>/dev/null' EXIT
# 9.75: the page every test is handed, and its md5, so a test can prove which page it measured. t564 to t569 used to
# ignore the path they were given and open a hardcoded one; six tests that measured another file, or nothing.
export FQ_PAGE_MD5=$(md5sum "$R/dist/index.html" | cut -d' ' -f1)
# 9.96: every test says how long it took and what its budget was, on its own line, whether it passed or failed. A
# test that dies at its budget and a test that is merely slow look identical in a log without a number, and the only
# way to tell a regression from a timeout is to watch the number move. Printed to stderr so the callers that capture
# the test's output into a variable do not swallow it.
# 1022: THE EXIT CODE WAS NEVER REPORTED. run() is called as o=$(run tNNN), which is a command substitution, so every
# variable it sets - including RC - is set in a subshell and is gone by the time showfail reads it. showfail printed
# "exit 0" for every failure in the tree's history, which is worse than printing nothing: it says the test exited
# cleanly when it did not. The code now travels in the output itself, on its own first line, where the caller can read it.
# 1114: A TEST'S OUTPUT IS ITS OWN. run() captures the test with 2>&1 into a variable, so anything the harness prints
# - on stdout or on stderr - lands in that capture, and the assertions below read the capture. `bank intercept: ...`
# came out as t63's last line in CI and turned a passing test red: the instrument edited the reading. The harness now
# writes its own lines to the file named by FQ_HARNESS_LOG, and this function prints that file to the log itself,
# labelled with the test's name. Nothing the harness prints can reach a test's captured output.
# THE SHAPES. Audited 2026-12-29 over every assertion in this file that reads a test's captured output: 101 blocks,
# 135 greps. Which shape an assertion has decides what an extra line can do to it, and in which direction:
#
#   shape                              n    an extra line can...                        so it fails
#   reads a position (tail -1)         1    displace the line being read                CLOSED (a red)
#   requires an absence (! grep -q)    1    contain the pattern that must not appear     CLOSED (a red)
#   counts lines (grep -c ... -ge N)   1    satisfy the pattern once more               OPEN (a green)
#   end-anchored grep (...$)           8    end with the same text                      OPEN (a green)
#   start-anchored grep (^...)         1    start with the same text                    OPEN (a green)
#   substring-anywhere grep          124    contain the same text                       OPEN (a green)
#
# TWO OF THESE ARE DANGEROUS. The other four are tolerable for one reason only: the text they need is a phrase the
# test itself prints - a verdict sentence, `errors `, `PASS order:`, `slice=12` - so an extra line would have to quote
# the test to satisfy them. The count was different, and that is the whole difference.
#   (1) THE COUNT. `grep -c ' true$' -ge 5` needed only five lines ending in " true", and " true" is a suffix any
#       line echoing a boolean carries. A floor with no ceiling is not a check; it is a number anything can help you
#       clear, and it fails in the direction that hides a defect. t340 now prints a verdict and is asserted on that.
#   (2) ANY POSITIVE GREP WHOSE PATTERN IS A GENERIC FRAGMENT rather than a phrase the test prints. `grep -q 'tf end'`
#       is the shape to watch: a short fragment a harness line could contain by accident. The 124 substring greps are
#       tolerable only because their patterns are whole verdict sentences, and a new one written as a fragment reopens
#       the hole with nobody noticing. Write the verdict, then grep for all of it.
# A positional read is fragile by nature, but it fails loudly, which is why t63's was found within one gate. The file
# channel above means no harness line reaches the capture at all; this table is for the next person who adds one.
run(){ wait_chrome_gone; local t0=$(date +%s); local hl=/tmp/fq-harness-$1.$$.log; : > "$hl"; r=$(cd $T && FQ_HARNESS_LOG="$hl" timeout ${2:-110} node $1.js "$R/dist/index.html" 2>&1); local rc=$?; RC=$rc; local t1=$(date +%s); echo "  DUR  $1  $((t1-t0))s  budget ${2:-110}s" >&2; [ -s "$hl" ] && sed "s/^/  HARNESS $1: /" "$hl" >&2; rm -f "$hl"; printf '  EXIT %s\n%s\n' "$rc" "$r"; }
# A failing test prints its own reason. This used to be `tail -3` (or -6, -8) on the failing branch, and twice today
# that threw away the only line that named the cause. The first line that looks like an error, then the last twelve
# lines, then the exit code: a test that dies before printing its verdict is a failure with its exit code, never a
# pass and never a skip.
# 9.92: a fixed tail of twelve lines printed PASS lines and hid the reason: t532 failed with twelve PASS lines above
# its one FAIL. A check that cannot say what it found is a check people learn to ignore, so the failing assertions
# are printed by name, then the context around the first one. The tail is still the fallback when a test dies without
# printing a FAIL at all.
showfail(){ local o="$1" rc; rc=$(printf '%s\n' "$o" | sed -n 's/^  EXIT //p' | head -1); [ -n "$rc" ] || rc="${2:-$RC}"; echo "  exit $rc";
  # 1022: and the test's own last line, because that is where its verdict lives ("... ALL PASSED" or "... FAILED n").
  # Without it a red cannot be told apart from a test that died before it ever reached an assertion.
  echo "  test's last line: $(printf '%s\n' "$o" | sed '/^  EXIT /d' | grep -v '^[[:space:]]*$' | tail -1)"; echo "$o" | grep -i -m1 "error\|timeout\|unhandled\|exception" || true;
  if echo "$o" | grep -q '^FAIL '; then
    echo "  failing assertions: $(echo "$o" | grep -c '^FAIL ')"
    echo "$o" | grep '^FAIL ' | head -20 | sed 's/^/    /'
    echo "  around the first one:"
    echo "$o" | grep -B2 -A6 -m1 '^FAIL ' | sed 's/^/    /'
  else
    echo "  no FAIL line, last 12 lines:"
    echo "$o" | tail -12
  fi; }
if want t63; then o=$(run t63); echo "$o" | tail -1 | grep -q '"v":"over"' && echo "$o" | tail -1 | grep -q '"e":""' && ok "t63 full game to the end" || { bad "t63 full game"; showfail "$o"; }; fi
if want t66; then o=$(run t66); if echo "$o" | grep -q 'SKIP t66'; then if [ -n "$FQ_FINAL_BANK" ] || [ -n "$CI" ]; then bad "t66 final export: skipped, and a skip is not allowed here (FQ_FINAL_BANK=${FQ_FINAL_BANK:-unset} CI=${CI:-unset})"; else ok "t66 final export skipped: no bank file found (set FQ_FINAL_BANK)"; fi; elif { echo "$o" | grep -q 'played 42 over' && echo "$o" | grep -q 'e= done' && echo "$o" | grep -q 'edTab=false' && echo "$o" | grep -q 'txt=true' && echo "$o" | grep -qE 'slice=[0-9]{1,2}$' && echo "$o" | grep -q 'exporttwice identical apart from the state stamp' && echo "$o" | grep -q 'roundtrip refused by design true'; } ; then ok "t66 final export + play: exported copy opens, no editor tab, sample list emptied, 42 cells played, two exports identical, re-export refused with a reason"; else bad "t66 final export"; showfail "$o"; fi; fi
if want t74; then o=$(run t74); echo "$o" | grep -q 'tf end' && ! echo "$o" | grep -q '"e":"[^"]' && ok "t74 mini games (buzz, tf)" || { bad "t74 mini games"; showfail "$o"; }; fi
if want t330; then o=$(run t330); echo "$o" | grep -q '1d undo to board board n=0 hsv=0' && echo "$o" | grep -q '2a before {"a":"","ex":""' && echo "$o" | grep -q '2b after reveal {"a":true}' && echo "$o" | grep -q '3 pic صورة غير متاحة' && echo "$o" | grep -q '4 repeat ignored true' && echo "$o" | grep -q '6 saves in 10 ticks [012]$' && echo "$o" | grep -q '^errors $' && ok "t330 trust fixes (history, TV answer, pictures, keys, save rate)" || { bad "t330 trust fixes"; showfail "$o"; }; fi
if want t340; then o=$(run t340); echo "$o" | grep -q "NAME ALL PASSED" && ok "t340 name shows in title, home, about, settings, toolbar" || { bad "t340 name"; showfail "$o"; }; fi
if want t350; then o=$(run t350); echo "$o" | grep -q 'who end {"g":"who","ph":"end"' && echo "$o" | grep -q 'bus end {"g":"bus","ph":"end"' && echo "$o" | grep -q 'bus timed auto-stop score' && echo "$o" | grep -q '^errors $' && ok "t350 who + bus end to end (timers, scoring, end)" || { bad "t350 who/bus"; showfail "$o"; }; fi
if want t360; then o=$(run t360); echo "$o" | grep -q 'tf pool .* dups 0' && echo "$o" | grep -q 'buzz pool [0-9]* dups 0' && echo "$o" | grep -q 'who ordering: first 4 words unused true' && echo "$o" | grep -q 'bus layout fits .* true' && echo "$o" | grep -q '^errors $' && ok "t360 quick-game seen memory + bus layout" || { bad "t360 seen memory"; showfail "$o"; }; fi
if want t370; then o=$(run t370); echo "$o" | grep -q 'default off 1 left=60 | chal: left=60 tot=60' && echo "$o" | grep -q '10s on 1 left=60 | chal: left=10 tot=10' && echo "$o" | grep -q '^errors $' && ok "t370 steal timer (off = unchanged, 10 s = short)" || { bad "t370 steal timer"; showfail "$o"; }; fi
if want t380; then o=$(run t380); echo "$o" | grep -q 'default: no wheel button true' && echo "$o" | grep -q 'on: wheel button true' && echo "$o" | grep -q 'under pointer segment \([0-9]*\) expected' && echo "$o" | grep -q 'rm instant true' && echo "$o" | grep -q 'one line falls back to default 10' && echo "$o" | grep -q '^errors $' && ok "t380 punishment wheel (off by default, lands on result, reduce-motion, custom list)" || { bad "t380 wheel"; showfail "$o"; }; fi
if want t390; then o=$(run t390); echo "$o" | grep -q 'role dialog true labelled=mdt' && echo "$o" | grep -q 'enter did not confirm true' && echo "$o" | grep -q 'tab trap true' && echo "$o" | grep -q 'focus restored true' && echo "$o" | grep -q '^errors $' && ok "t390 dialogs (role, focus kept inside, Enter never confirms, focus restored)" || { bad "t390 dialogs"; showfail "$o"; }; fi
if want t320; then o=$(run t320); echo "$o" | grep -q 'after \["فريق الصقور","فريق النمور"\] rm=true' && ok "t320 backup round trip" || { bad "t320 backup"; showfail "$o"; }; fi
if want t430; then o=$(run t430); echo "$o" | grep -q "ALL BACKUP TESTS PASSED" && ok "t430 backup schema, newer refused, safety snapshot, undo, share, copy" || { bad "t430 backup 9.17"; showfail "$o"; }; fi
if want t420; then o=$(run t420); echo "$o" | grep -q "ALL PASSED" && ok "t420 flow screens keep scroll when a tap re-renders" || { bad "t420 scroll"; showfail "$o"; }; fi
if want t450; then o=$(run t450); echo "$o" | grep -q "ALL PASSED" && ok "t450 credits screen (46 photos, safe links, no names, 44px)" || { bad "t450 credits"; showfail "$o"; }; fi
if want t460; then o=$(run t460); echo "$o" | grep -q "ALL PASSED" && ok "t460 pictures not listed are never dealt; portrait gets taller box" || { bad "t460 pictures"; showfail "$o"; }; fi
# 9.72: 260 s, not 200. This test opens two browsers per size and the harness now waits for each one to stop and
# deletes its profile, which is what stopped the 5314-directory leak; that costs a second or two per launch, and a
# group cap shorter than the test needs turns a passing test into a TIMEOUT.
if want t559; then o=$(run t559 260); echo "$o" | grep -q "ALL PASSED" && ok "t559 question and challenge geometry at the seven audited sizes (four choices visible, picture whole, no bar over a choice)" || { bad "t559 layout"; showfail "$o"; }; fi
if want t561; then o=$(run t561 120); echo "$o" | grep -q "ALL PASSED" && ok "t561 the picture chip (it appears only when the picture cannot be readable, a tap opens it bigger than the chip, a tap closes it, the question and the game state are untouched, and a screen with room keeps a real picture and no chip)" || { bad "t561 picture chip"; showfail "$o"; }; fi
if want t573; then o=$(run t573 200); echo "$o" | grep -q "PICTURE CHIP ALL PASSED" && ok "t573 a picture question on a short phone (320x568, 360x440): the chip is on screen, at least 44x44, carries a thumbnail of the picture with a url, its tap opens the overlay, the opened picture is drawn with a non-zero box, the overlay's close button closes it again; on a tall phone the picture is inline and no chip is shown)" || { bad "t573 picture chip"; showfail "$o"; }; fi
if want t599; then o=$(run t599 90); echo "$o" | grep -q "TF FLOOR ALL PASSED" && ok "t599 the true/false game floors at zero: three wrong answers leave a team at 0 and the tile says 0, both teams three wrong is 0 : 0, and a round where both floored is a draw rather than a win for the less negative team (FQ_PLANT=negscore puts the old t.s[p]-- back and all three fail)" || { bad "t599 tf floor"; showfail "$o"; }; fi
if want t600; then o=$(run t600 90); echo "$o" | grep -q "CHOICES GUARD ALL PASSED" && ok "t600 the choices lifeline is not sold on a question with no options: the tile reads on and is enabled where the question has options, reads off and disabled with the list emptied, useCh() called straight through charges nothing and does not halve the card, and the tile goes live again when the options come back (FQ_PLANT=oldgate makes the tile read live whatever the question has, the way the page behaved before the guard, and the off and charge assertions fail)" || { bad "t600 choices guard"; showfail "$o"; }; fi
# t602 the card's award buttons say when they cannot be pressed. On 1034 the action row was drawn live through a dead
# window of about three seconds after the tile was tapped - the press was received, animated, and did nothing - because
# the category splash and the 3-2-1 count hold a lock the overlay no longer covers once it fades. About 15 s at 320x568
# and 360x640, on the real path with no __skipCount. FQ_T602_PLANT=nolock removes the lock from the control and the two
# drawn-disabled assertions go red, which is the proof this group can fail.
# t603 the question clock's face at zero. It read «0» - a number that means "time is up" dressed as a reading - while the
# sentence that said so sat under the counter. The face now reads «خلص», sized from the ring's own width (--nf 0.22 of
# --rw), and the flow line, the buttons, the score and the arrow are untouched. About 12 s at 320x568 and 360x640.
# FQ_T603_PLANT=number puts the number back in the face and (1) goes red at both sizes, which is the proof this group can fail.
if want t603; then o=$(run t603 120); echo "$o" | grep -q "TIME FACE ALL PASSED" && ok "t603 time face: at zero the clock's face reads «خلص» and not a number, the word's ink sits inside the ring's inner circle at 320x568 and 360x640, the flow line still reads «خلص الوقت!», the card, the score and both action buttons are exactly as they were, and the circular arrow still restarts from the full time" || { bad "t603 time face"; showfail "$o"; }; fi
if want t602; then o=$(run t602 120); echo "$o" | grep -q "CARD LOCK ALL PASSED" && ok "t602 card lock: during the splash and the count the action row is disabled and drawn disabled at 320x568 and 360x640, a press inside the lock changes nothing, the moment the lock clears both buttons are live again, and a press then scores and moves the card on" || { bad "t602 card lock"; showfail "$o"; }; fi
if want t608; then o=$(run t608 150); echo "$o" | grep -q "LIFELINE TAP ROUTING ALL PASSED" && ok "t608 the lifeline row takes its own taps in the both-lifelines state: on a real row with the hint and the choices both bought, the overflow synthesised to two known depths, every one of the three lifeline buttons' own centres lands on the lifeline row at rest and at the scroll end, at 320x568 and 360x640 (it reads FAIL on 1048, where a tap on the lifeline row hit the award button)" || { bad "t608 lifeline tap routing"; showfail "$o"; }; fi
# t609 the hint panel against the pinned answer row with both lifelines bought, PRESSED THROUGH THE UI. On the 1050
# build the hint's own reveal scrolls the card so the panel ends above the row, and buying the choices afterwards
# re-renders the card taller and leaves that scroll behind. Measured through these presses at 320x568 on the 1050
# build: hint only panel 321.6-389.5 against an answer row at 399.5 (10 px clear), then both lifelines panel
# 383.1-454.8 against an answer row at 418 - 36.8 px UNDER it, card at scroll 0 of 62. On 1052 the same presses end
# 14 px clear with the scroll taken, 62 of 62. Three harnesses measured this defect by setting S.cur.hint and
# S.cur.halved as flags and every one of them was green on 1050: this one presses the real buttons, deals by pressing
# a real tile (polled until it is enabled and topmost, and the press only counts once data-view reads 'q'), and leaves
# a card whose team has spent its hint alone rather than calling it a red.
# 10.0 (1055): THE STALE-WORKER GATE. t611 serves build A, lets its worker take control, swaps the server to build B and
# asserts the page converges to B without anyone unregistering anything by hand. The frozen worker is the DEFAULT case -
# a test whose hostile condition is opt-in gets run without it - and FQ_PLAIN_SW=1 runs the friendly control instead.
if want t611; then o=$(run t611 150); echo "$o" | grep -q "STALE WORKER CONVERGENCE ALL PASSED" && ok "t611 a page controlled by a worker that is never replaced converges to the served build by itself: the server swaps from build A to build B while the frozen worker keeps serving A, and the page ends up running B without anyone unregistering anything by hand" || { bad "t611 stale worker convergence"; showfail "$o"; }; fi
# 10.0 (1057): THE HINT'S OWN WORD DRAWS THE CHIP. A hint that says «ميسي» against the choice «ليونيل ميسي» drew nothing
# while the matcher compared whole strings; the row is dealt through the app's own doStart/pick and the hint bought through
# its own lifeline path, and what is asserted is the markup the card paints.
if want t612; then o=$(run t612 120); echo "$o" | grep -q "HINT TOKEN CHIP ALL PASSED" && ok "t612 a hint that names one of its own choices by a single word draws that chip: a real bank row (c04-0033) dealt through the app's own deck and pick, the hint bought through the lifeline, and the card paints the choice it names - and never the answer (1056: no chip at all, red on this test before the fix)" || { bad "t612 hint token chip"; showfail "$o"; }; fi
# t613 two options are the question, and a count is a cover that costs nothing. The pixel auditor measured both defects on
# the served 1067: a live choices tile on a real «صح أم خطأ» row (c10-0001) that took the card from 10 points to 5 to
# reveal the two options the stem already stated, and a cell tapped during the 3-2-1 that dealt the first question through
# the scrim with the verdicts refused and the ring running (60 at the open, 58 when the scrim cleared). 357 of the bank's
# 5,698 rows carry two options and 325 carry none; the rule is now that those rows draw their options free and do not draw
# the choices tile at all. About 30 s, two browser sessions.
# FQ_T613_PLANT=paidopts takes the free options off the card -> (1) the draw must fail; =freetile puts the choices tile
# back on the bar -> (1) the absent tile must fail; =takebeat deals a question through the count -> (2) must fail;
# =runcount lets the clock run under a count -> (3) must fail.
if want t614; then o=$(run t614 120); echo "$o" | grep -q "MINI IDENTITY ALL PASSED" && ok "t614 each mini game looks like itself and opening one moves it into place once: the shell carries data-g for all nine screens, the header accent and the title colour are nine distinct computed values rather than one fixed theme, the entry animation is running when the game opens, gone 600 ms later, and not replayed when an answer redraws the same game, and the rule sits inside the prefers-reduced-motion: no-preference block so a device asking for less motion gets none of it (1069: no per-game identity existed at all)" || { bad "t614 mini game identity"; showfail "$o"; }; fi
if want t615; then o=$(run t615 170); echo "$o" | grep -q "MINI PANEL NEVER SCROLLS ALL PASSED" && ok "t615 the mini panel never scrolls and a sized glyph stays inside its box: nine states across the games at 320, 360 and 390 have scrollWidth equal to clientWidth and scrollHeight equal to clientHeight, and all twenty-two letters of «الحروف», drawn at the size the page set and read back by pixel, paint inside their square with margin on every side (1075: the letter's 1.87-of-size layout box made six letters scroll at 390 and twelve at 320 and 360 while the picture stayed clean)" || { bad "t615 the mini panel never scrolls"; showfail "$o"; }; fi
if want t613; then o=$(run t613 150); echo "$o" | grep -q "TWO OPTIONS FREE AND THE COUNT NOT EATING THE CLOCK ALL PASSED" && ok "t613 two options are the question and a count costs nothing: a row with two options draws both of them free and does not draw the choices tile at all (absent, not greyed), the purchase refuses when called straight through, a four-option row and «من أنا» are unchanged, a cell tapped during the 3-2-1 deals nothing and is not queued, the first question after the count opens at a full and running sixty, and a question open when a count starts keeps its seconds across it (1067: the tile was live, 30 points went to 15, the tap dealt a question with the count still up, and the clock read 59 / 58 / 56)" || { bad "t613 two options free and the count not eating the clock"; showfail "$o"; }; fi
if want t609; then o=$(run t609 150); echo "$o" | grep -q "HINT PANEL ABOVE THE ANSWER ROW ALL PASSED" && ok "t609 the hint panel ends above the pinned answer row with both lifelines bought, pressed through the UI: a real card dealt by pressing a real tile at 320x568, the hint bought by pressing تلميح and confirming, the choices bought the same way, and the panel's box ends above the pinned answer row at rest (1052: 14 px clear with the card's scroll taken, 62 of 62; the 1050 build: 36.8 px under it with the card at scroll 0 of 62)" || { bad "t609 hint panel above the answer row"; showfail "$o"; }; fi
if want t607; then o=$(run t607 120); echo "$o" | grep -q "HINT PANEL ALL PASSED" && ok "t607 the hint panel shows its whole content and the card scrolls instead: at 320x568 with the auditor's two chips the panel has no inner scroll, both chips are above its bottom edge, the card still clears the answer row by at least 12 px at its scroll end and the footer rows do not move (FQ_PLANT=cap3lh puts the 3lh cap and its inner scroll back and the two assertions fail)" || { bad "t607 hint panel"; showfail "$o"; }; fi
if want t606; then o=$(run t606 120); echo "$o" | grep -q "BID LABELS ALL PASSED" && ok "t606 the bid buttons say how many, not how many points: at 320x568 the three bid buttons render «مرة», «مرتين» and «٥ مرات», none carries a plus and none shows a raw key (FQ_PLANT=rawkey writes the keys into the buttons, the way a renderer that stopped interpolating would draw them, and four of the five assertions fail)" || { bad "t606 bid labels"; showfail "$o"; }; fi
if want t605; then o=$(run t605 240); echo "$o" | grep -q "STEM LEADING ALL PASSED" && ok "t605 the stem's lines do not touch: over the whole served bank at 320x568 and 360x640 no multi-line stem has a negative ink gap, the median gap is at least 0.10 em and every stem carrying the sallallah mark is at least 0.05 em, with the distribution and the worst row printed (FQ_PLANT=oldleading puts the stem back on a 1.3 line box and the negative-gap and sallallah assertions fail at both sizes)" || { bad "t605 stem leading"; showfail "$o"; }; fi
if want t604; then o=$(run t604 150); echo "$o" | grep -q "IMPORT REFUSAL ALL PASSED" && ok "t604 a questions file the app cannot read is refused instead of emptying the bank: a file in the {names,pl,bank} envelope with the online bank rows inside is refused with «ده مش ملف أسئلة», the card still deals the same question, it still deals it after a reload, and a readable file imports and is confirmed with «الأسئلة اتحملت» (FQ_PLANT=oldimp saves the bad bank without the check and the card and reload assertions fail)" || { bad "t604 import refusal"; showfail "$o"; }; fi
if want t601; then o=$(run t601 200); echo "$o" | grep -q "BANK UPDATE SIGNAL ALL PASSED" && ok "t601 a bank-only publish reaches the page that is already open: with the same APP_BUILD and a newer bank the page that a device is holding announces the new bank, names it rather than saying update, paints the bar with that bank on it, and the next load serves the published page (FQ_PLANT=oldgate puts the old handler back, which drops a bank-only message, and the three announcement assertions fail while the next-load assertion still passes)" || { bad "t601 bank update signal"; showfail "$o"; }; fi
if want t574; then o=$(run t574 120); echo "$o" | grep -q "SPREAD REFUSAL ALL PASSED" && ok "t574 the spread fills a short cell by widening the search (a repeated picture, a borrowed level), logs every relaxation to the diagnostics log and never to the screen, and refuses the whole board instead of writing one with a hole, leaving the old board untouched with the numbers in the message" || { bad "t574 spread refusal"; showfail "$o"; }; fi
if want t575; then o=$(run t575 200); echo "$o" | grep -q "TEAM CARD ALL PASSED" && ok "t575 the team card at 320, 360, 390, 412, 915 and 820 with the turn on each card in turn: the name box ends inside its head row and its card, the name never covers the score, a name too long for its box is cut with an ellipsis and a short one is shown whole, a 24 character name is whole at every size but 915x412 where the row has no room and it must be cut with a visible ellipsis, and the turn badge (drawn only above 600 px) is fully on screen, inside its card and beside the name without overlapping it" || { bad "t575 team card"; showfail "$o"; }; fi
if want t572; then o=$(run t572 200); echo "$o" | grep -q "HOME SCREEN ALL PASSED" && ok "t572 the first screen on a clean load (no parameters, no saved game): #home is built and drawn with the game name inside its panel, nothing is swallowed at boot, and the panel's top is never scrolled out of reach at six sizes)" || { bad "t572 first screen"; showfail "$o"; }; fi
if want t571; then o=$(run t571 200); echo "$o" | grep -q "GEOMETRY ALL PASSED" && ok "t571 question geometry numbers at eight sizes (the question text is never under 20 px, a drawn picture is whole and at least 120 px on its smaller side where the CSS promises one and at least 48 px elsewhere, the chip is the top element when the picture cannot be drawn, and the action bar sits inside the card)" || { bad "t571 geometry numbers"; showfail "$o"; }; fi
if want t490; then o=$(run t490); echo "$o" | grep -q "ALL PASSED" && ok "t490 hidden diagnostics log (record, bound, five taps, close)" || { bad "t490 diagnostics"; showfail "$o"; }; fi
if want t480; then o=$(run t480); echo "$o" | grep -q "ALL PASSED" && ok "t480 performance mode (auto, light, full)" || { bad "t480 performance mode"; showfail "$o"; }; fi
if want t470; then o=$(run t470); echo "$o" | grep -q "ALL PASSED" && ok "t470 font floor: no text under 14px (phone, tablet, TV)" || { bad "t470 font floor"; showfail "$o"; }; fi
if want t500; then o=$(run t500 200); echo "$o" | grep -q "ALL PASSED" && ok "t500 slow link (11 s answer, slow message, timestamp) + room row updates itself" || { bad "t500 slow link"; showfail "$o"; }; fi
if want t501; then o=$(run t501); echo "$o" | grep -q "ALL PASSED" && ok "t501 truncated saved page never sticks (worker refuses it, page recovers, cache repaired)" || { bad "t501 truncated cache"; showfail "$o"; }; fi
# the five update tests: they were in the tree but not in this file, which is how they stayed silent for three
# releases. Each one is shown to fail when the thing it guards is broken (FQ_DEFECT=... in the test's header).
if want t410; then o=$(run t410); echo "$o" | grep -q "WORKER DECISIONS ALL PASSED" && ok "t410 the worker's own decision: a good page is saved, an empty or half-written one is refused and the good copy stays, a whole page from another build is taken on the third try by design, activate keeps this build and fq-prev and deletes older builds" || { bad "t410 worker decisions"; showfail "$o"; }; fi
if want t411; then o=$(run t411); echo "$o" | grep -q "SW SKEW AND BANNER ALL PASSED" && ok "t411 sw skew and must-update banner: the worker retries past a CDN serving the old page, a release with minVersion above this build shows its banner and does not reload under the player" || { bad "t411 sw skew"; showfail "$o"; }; fi
if want t535; then o=$(run t535); echo "$o" | grep -q "UPDATE PATH ALL PASSED" && ok "t535 update path from the release before this one: page comes up on this build, saved marker and team names survive, worker controls it" || { bad "t535 update path"; showfail "$o"; }; fi
if want t536; then o=$(run t536); echo "$o" | grep -q "OFFLINE ALL PASSED" && ok "t536 offline after one online load: server closed, app still comes up whole and playable" || { bad "t536 offline"; showfail "$o"; }; fi
if want t537; then o=$(run t537); echo "$o" | grep -q "UPDATE CACHES ALL PASSED" && ok "t537 update caches: this build has its own cache with the bank inside the saved page, the previous build cache is deleted" || { bad "t537 update caches"; showfail "$o"; }; fi
if want t554; then o=$(run t554); echo "$o" | grep -q "RENDER SEAM ALL PASSED" && ok "t554 the render seam: only 15-home.js and 18-flow.js assign render, the wrapper still defines it, and it sorts before them" || { bad "t554 render seam"; showfail "$o"; }; fi
if want t555; then o=$(run t555); echo "$o" | grep -q "NO DUPLICATES" && ok "t555 mini-game content: no two entries in any list collapse to the same key (the leading ال, the hamza forms, ة/ه, ى/ي, the و spelling)" || { bad "t555 mini-game duplicates"; showfail "$o"; }; fi
if want t510; then o=$(python3 ordercheck.py 2>&1); o2=$(python3 tests/t510_order.py 2>&1); echo "$o" | grep -q "^PASS order:" && echo "$o2" | grep -q "ORDER SWAP PASSED" && ok "t510 css order: manifest matches disk and built page, a swapped manifest is refused, restore gives the same page" || { bad "t510 css order"; showfail "$o"; echo "$o2"|tail -5; }; fi
if want t532; then o=$(run t532); echo "$o" | grep -q "HINT LIFELINE ALL PASSED" && ok "t532 hint lifeline: refuses on a question with no hint, spends nothing, still works and costs 5 where there is a hint, refunds an old empty-hint purchase once" || { bad "t532 hint lifeline"; showfail "$o"; }; fi
if want t533; then o=$(run t533); echo "$o" | grep -q "OPTION ORDER ALL PASSED" && ok "t533 option order: a fresh order per question, never moved by a re-render, the reveal or an undo, spread evenly over 160 draws, ordering items keep their content, the bank keeps its own order, a shuffled bank still exports" || { bad "t533 option order"; showfail "$o"; }; fi
if want t534; then o=$(run t534); echo "$o" | grep -q "ANSWER DEDUPE ALL PASSED" && ok "t534 answer de-dupe: normalisation folds digits, alef forms, ta marbuta, diacritics and tatweel; a roomy pool places no two same-answer items on one board; a starved pool still fills every cell" || { bad "t534 answer de-dupe"; showfail "$o"; }; fi
if want t538; then o=$(run t538); echo "$o" | grep -q "BANK CACHE ALL PASSED" && ok "t538 bank cache: after one online load the bank sits in the build cache, a newer bank replaces it, and with the network gone the cached bank is served and a game starts" || { bad "t538 bank cache"; showfail "$o"; }; fi
if want t539; then o=$(run t539); echo "$o" | grep -q "UPDATE BAR ALL PASSED" && ok "t539 update bar: a game in progress only announces and the bar waits for an idle screen, the bar then paints with a real height and fully on screen and takes no layout space (the page does not scroll and the app does not move), and a page that does not carry the announced build never reaches done" || { bad "t539 update bar"; showfail "$o"; }; fi
if want t547; then o=$(run t547); echo "$o" | grep -q "PICTURE ALT ALL PASSED" && ok "t547 picture alt: one picture and two pictures carry only a neutral label, the ialt text never reaches the markup" || { bad "t547 picture alt"; showfail "$o"; }; fi
# t599 IS DELIBERATELY NOT HERE YET. Its file, tests/t599.js, is not in the repository: it is the test for the
# true/false and start-countdown fix, and that fix is not committed yet either. A `want` whose file does not exist
# does not fail as a missing file - it fails as "FAIL t599 true/false options and start count", which reads exactly
# like a page defect and is not one. So the want block goes back in the SAME commit that adds tests/t599.js, and the
# gate preflight now refuses outright if any `want` in this file has no file beside it.
# 9.65 (H4): the test prints its known-fail line on every run, and this branch used to throw it away on a pass, so a
# green gate log hid the parked 820x1180. The line is echoed here whether the test passes or fails.
if want t548; then o=$(run t548 180); if echo "$o" | grep -q "LAYOUT ALL PASSED"; then ok "t548 layout contract: at 1056x660, 1024x600, 1056x620, 915x412 and 390x640 the card ends above the action bar, the page does not scroll, a median plain question fits, picture questions show the cue, and the home title is on screen"; echo "$o" | grep -i "known fail"; else bad "t548 layout contract"; echo "$o"|grep FAIL|head -12; fi; fi
if want t562; then o=$(run t562); echo "$o" | grep -q "ANSWER LABEL ALL PASSED" && ok "t562 answer label: the question header says «جاوب:» once in the plain and the challenge state, and never «::»" || bad "t562 answer label" "$o"; fi
if want t563; then o=$(run t563 120); echo "$o" | grep -q "ALL PASSED" && ok "t563 countdown input lock: a click and the Enter, Backspace and x shortcuts pressed while the splash or the 3-2-1 count is up record nothing, and the same click scores once the count is over" || { bad "t563 countdown input lock"; echo "$o" | tail -20; }; fi
if want t564; then o=$(run t564 200); echo "$o" | grep -q "HEADER OVERLAP ALL PASSED" && ok "t564 header overlap: driven by playing, in the plain and the four-choice state at the seven sizes, the card top is at or below the teams bar bottom, no card descendant intersects the bar, and no leaf text is clipped" || { bad "t564 header overlap"; echo "$o" | tail -20; }; fi
if want t565; then
  # one process per size through the seam (end screen reached by marking the board used and calling resume()), plus one
  # full play-through at 412x915 that proves the seam reaches the same screen; every size must print its verdict
  # 9.96: this test starts a fresh browser per size, so its cost is nine startups plus one full play-through, not one
  # test's cost. It had 100 s per size, which is the same number as an ordinary test's whole budget, and it was the
  # number that was killing it: a size that needed 105 s was killed and reported as a crash. The budget is now its
  # own, and each size prints what it took, so the next slowdown shows as a rising number rather than as a kill.
  T565_SIZE_BUDGET=240
  o=""; allok=1; t565_t0=$(date +%s)
  for z in 412x915 412x934 390x844 360x640 320x568 820x1180 1920x1080 1056x660 915x412; do
    s0=$(date +%s); h565=/tmp/fq-harness-t565-$z.$$.log; : > "$h565"; r=$(FQ_HARNESS_LOG="$h565" timeout $T565_SIZE_BUDGET node tests/t565.js "$R/dist/index.html" --size $z 2>&1); rc=$?; pkill -f /opt/google/chrome/chrome 2>/dev/null
    [ -s "$h565" ] && sed "s/^/  HARNESS t565 $z: /" "$h565" >&2; rm -f "$h565"
    echo "  DUR  t565 $z  $(( $(date +%s) - s0 ))s  budget ${T565_SIZE_BUDGET}s  exit $rc" >&2
    echo "$r" | grep -q "END SCREENS ALL PASSED" || { allok=0; o="$o"$'\n'"$z: $(echo "$r" | grep '^FAIL' | head -3)"; }
  done
  s0=$(date +%s); h565f=/tmp/fq-harness-t565-full.$$.log; : > "$h565f"; r=$(FQ_HARNESS_LOG="$h565f" timeout $T565_SIZE_BUDGET node tests/t565.js "$R/dist/index.html" --size 412x915 --full 2>&1); rc=$?; pkill -f /opt/google/chrome/chrome 2>/dev/null
  [ -s "$h565f" ] && sed "s/^/  HARNESS t565 full: /" "$h565f" >&2; rm -f "$h565f"
  echo "  DUR  t565 full play-through  $(( $(date +%s) - s0 ))s  budget ${T565_SIZE_BUDGET}s  exit $rc" >&2
  echo "  DUR  t565 total  $(( $(date +%s) - t565_t0 ))s  budget $(( 10 * T565_SIZE_BUDGET ))s" >&2
  echo "$r" | grep -q "END SCREENS ALL PASSED" || { allok=0; o="$o"$'\n'"full play-through: $(echo "$r" | grep '^FAIL' | head -3)"; }
  [ $allok = 1 ] && ok "t565 end screens at nine sizes (one process each, seam) plus one full play-through: tie buttons on screen at full size, team colours, nothing scaled, winner title and best player name one line with a 24 character name" || { bad "t565 end screens"; echo "$o"; }
fi
if want t566; then o=$(run t566 60); echo "$o" | grep -q "LF DIALOG ALL PASSED" && ok "t566 lifeline confirm dialogs: no unlabelled button, the cancel button reads the cancel string (both dialogs)" || { bad "t566 lifeline dialog"; echo "$o" | tail -10; }; fi
if want t567; then o=$(run t567 60); echo "$o" | grep -q "TEAM WORD ALL PASSED" && ok "t567 team word: teamRef adds «فريق» only when the name does not start with it, so the turn, playing and time up lines never print «فريق الفريق 2» (four name cases)" || { bad "t567 team word"; echo "$o" | tail -10; }; fi
if want t616; then o=$(run t616 170); echo "$o" | grep -q "WHO FIT ALL PASSED" && ok "t616 the «من أنا» word is sized to its outcome: for the shortest, a middle and the longest word at 320, 360 and 390 the settled ink keeps at least 8% of the card on every side, the card fits inside its band, the card is one viewport-derived width per size, the same word lands on the same size twice in a row, and every word is at its ceiling (three pixels larger would break the rule) - the last one is what fails on a fit that under-sizes (1076 gave 126/69 where the ceiling was 129/72)" || { bad "t616 the «من أنا» word fit"; showfail "$o"; }; fi
if want t617; then o=$(run t617 120); echo "$o" | grep -q "ROAD FIT ALL PASSED" && ok "t617 the road play card keeps its four answers inside itself and inside the screen, and its width is the column's: at 320, 360 and 390 with the dealt question and with a short and the longest question injected, no answer's bottom edge passes the card's bottom or the screen's, the card is the column's content width every time, and the play column does not scroll (on 1078 at 320 the fourth answer ran 563 to 603 against a 568 screen, and a short question at 360 collapsed the column to 209 px)" || { bad "t617 the road play card fits its answers"; showfail "$o"; }; fi
# t619: NO MINI-GAME RENDER MAY THROW. Every other guard here reads what a render DREW; this one reads what it left
# behind. On 26 Dec a road build threw "cueUpdate is not defined" on every render and stayed green: the throw came after
# the strip class was set, so the class was right, the geometry was right and the screenshots were right, while everything
# after it in the render function never ran. paintTurn() did not run on any road render from 1091 until 4386022 - a visible
# defect that would have shipped - and the fast half, t617 and the screenshots all stayed green through it. It serves the
# page over http because a picture row only exists when img/index.json is reachable, and the picture row is the shape that
# was throwing. FQ_PLANT=throw makes it red (9 failures), which is how we know it can fail.
if want t619; then o=$(run t619 120); echo "$o" | grep -q "RENDER ERRORS ALL PASSED" && ok "t619 no mini-game render throws: the eight games at 320x568 and a picture row dealt for real at 390x844 leave no uncaught exception and no unhandled rejection behind (window.onerror plus unhandledrejection, served over http so the picture row exists at all; FQ_PLANT=throw reds it with 9 failures, and the build that shipped this defect passed every other guard in this file)" || { bad "t619 render errors"; showfail "$o"; }; fi
# t620: A RE-MEASURE PASS MUST NOT TAKE THE CUE AWAY WHEN THE PLAYER SCROLLS. 1094's guard asked only whether the scroll
# POSITION survived a pass, and it did - while fitRoad was still reading the answers in screen coordinates, so the player's
# own swipe made the next pass see the card as entering, drop the cue and hand the port 28px back under their finger. A
# player who did the right thing lost the only thing telling them there was a rest. This asserts the position AND the cue
# state AND the port height at every sample. It reds on the 1094 tree and passes on the fixed one.
# t621: THE PICTURE SIZE TABLE MUST MATCH THE FILES. 1108 reserves every picture box's aspect ratio before the image
# loads, from a static table of id -> [width, height] (src/js/00b-pic-sizes.js). That table is a second copy of a fact that
# already lives in the image files, so it can drift: replace one image with a different aspect ratio and the reservation
# becomes a guess that gets corrected - the settle the table exists to remove. This reads the bytes of all 412 images and
# fails when the table disagrees with any of them. Proven both ways: with one entry flipped from 476x1024 to 1024x476 it
# reports "lm/bigben: file says 476x1024, table says 1024x476" and exits 1.
# 1113: THE BANK RENDER PASS. Every row a bank version adds or changes, rendered by the game itself at three sizes,
# plain and four-choice, plus the two data invariants geometry cannot see (four choices, every picture id present).
# It is what makes a bank-only publish safe on a short path; it runs here too, so it cannot rot. ~90 s.
# 1113: A BANK THAT IS NOT THIS PAGE'S BANK. Serves the build's page and worker with the PREVIOUS bank.json behind them -
# what the Pages edge hands a returning player - and asserts the worker does not cache it under this build's cache name,
# the page does not play it, the failure is visible (the topics retry card), and a correct bank is still accepted.
if want t1113; then o=$(run t1113 150); echo "$o" | grep -q "BANK VERSION GUARD ALL PASSED" && ok "t1113 bank version guard: with the previous bank served behind this build's page and worker, the worker refuses to cache it under fq-app-<BUILD>-<BANKV>, the page refuses to play it, the failure is the visible topics retry card, and the correct bank is still played and cached once the server serves it" || { bad "t1113 bank version guard"; showfail "$o"; }; fi
if want t622; then o=$(run t622 200); echo "$o" | grep -q "BANK RENDER ALL PASSED" && ok "t622 bank render pass: the rows v624 and v625 added, 120 renders at 320x568, 390x844 and 915x412, each plain and four-choice - card below the teams bar, card and action bar inside the screen, text at least 16 px, four choices inside the card, on the screen and at least 24 px tall, four choices per row and every picture id in the index" || { bad "t622 bank render pass"; echo "$o" | grep -E "^FAIL|BANK RENDER" | head -12; }; fi
if want t621; then o=$(run t621 60); echo "$o" | grep -q "PICTURE SIZES ALL PASSED" && ok "t621 the picture size table matches the files: all 412 images measured from their own bytes (SVG viewBox, JPEG SOF, WebP VP8/VP8L/VP8X, PNG IHDR) agree with the table the picture boxes reserve from, and the table has no id the bank does not have and misses none it does" || { bad "t621 picture sizes drift"; showfail "$o"; }; fi
if want t620; then o=$(run t620 120); echo "$o" | grep -q "SCROLL CUE ALL PASSED" && ok "t620 a swipe survives the re-measure pass with its cue: on the row whose answers sit 23.8px past the port at 320x568, three deals in a row, the position holds at 70 from 140ms to 600ms AND the cue class is unchanged AND the port keeps its height (it reds on the 1094 tree, where the scroll held but the cue dropped and the port grew)" || { bad "t620 the swipe keeps its cue"; showfail "$o"; }; fi
if want t618; then o=$(run t618 150); echo "$o" | grep -q "EMOJI STIMULUS ALL PASSED" && ok "t618 the road's emoji category is answerable: on an emoji question a stimulus element of its own paints at 88-96 px (40 px floor, 96 cap, the size measured at runtime as the largest that paints on one row inside the card), it stays on one row inside the card and the card inside the screen at 320, 360 and 390, the label keeps the words with no emoji left in it at 16 px or more, the four answers stay 44 px, and the six-codepoint ZWJ question (a plane and a pilot) paints on one row at 320 (it reads FAIL on the 1080 build, where the stimulus was a 16 px character inside the question sentence)" || { bad "t618 the emoji stimulus"; showfail "$o"; }; fi
if want t568; then o=$(run t568 90); echo "$o" | grep -q "MINI GAMES ALL PASSED" && ok "t568 mini-games: the chain repeat line counts answers in the plural, the chain rule text is the rule the game plays, the turn games alternate the starter between rounds, and the bus scoring table is 640 wide and centred at 1056x660 with each header over its own column and nothing cut (5 of 10 checks FAIL on the 9.62 tree)" || { bad "t568 mini-games"; echo "$o" | tail -12; }; fi
# t570 builds 84 cards across six sizes and closes its context per size. On this 1-CPU box that is about 30 seconds a
# size, so 180-270 seconds of real work: the old 110 second limit killed it mid-run, and the kill is what closed the
# browser and printed "Target page, context or browser has been closed". 300 is the work, not a number that made the
# message stop. A timeout at 300 is a real regression and wants a cause, not a bigger number.
if want t570; then o=$(run t570 300); echo "$o" | grep -q "CUE AND REACH ALL PASSED" && ok "t570 the card's promises: no card draws a cue of its own over its content any more (1122 removed the plate that painted over the question's glyphs and the tab that read as a grab handle), and at the end of the scroll the last real content sits fully above the footer so nothing is permanently under it. The verdict string is the one the test prints - this line looked for the old TEXT FIT ALL PASSED for as long as the test had been rewritten, so a passing test reported as a failure and the red was in the gate, not the page" || { bad "t570 text fit"; showfail "$o"; }; fi
# t583 the hint panel as a row of the card. Until 1031 this test was not in the gate at all: five assertions and five
# plants that nothing ran, so the panel work of 1028-1031 was unguarded the moment nobody remembered to run it by hand.
# 16 cards at 320x568, 360x640, 390x844 and 412x915 with the panel open, about 100 s; FQ_T583_COUNT and FQ_T583_SIZES
# trim it, and FQ_T583_PLANT=ink|answerrow|lifeline|reach|tap turns one assertion red on purpose.
# t584 what a right answer is worth: one expression (cardValue in 05-turn-flow.js) decides the value, the answer
# button, both lifeline previews and the award. It exists because a 10-point card with both lifelines read «صح +0» and
# scoreAdd silently refused the award while the dialog had promised 2 - two expressions for one price. About 15 s.
# FQ_T584_PLANT=oldpts puts the old value back (1)(2)(3)(5) red; FQ_T584_PLANT=oldpair restores both old expressions
# and turns all five red, including (4) with the historical "preview 2 vs value 0".
# t585 a lifeline that this row cannot sell must not say it was used. 3,114 of v612's 5,763 rows carry no hint, and the
# hint tile read «تلميح اتستخدم» on every one of them. The choices tile had the same two-state corner and gets the same
# third state in 1035. Six assertions, about 25 s. FQ_T585_PLANT=twostates puts the shared two-state corner back ->
# (1) and (4) must fail; FQ_T585_PLANT=choicesoff puts back only the choices tile's own expression -> (4) must fail and
# the hint assertions stay green, which is what shows (4) is measuring the choices tile.
if want t585; then o=$(run t585 120); echo "$o" | grep -q "LIFELINE TILE LABELS ALL PASSED" && ok "t585 lifeline tile labels: a hintless row and a row with no options both say «مش متاح» and not «اتستخدم», a genuinely spent hint or choices lifeline still says «اتستخدم», and both tiles keep their slot between the two states" || { bad "t585 lifeline tile labels"; showfail "$o"; }; fi
if want t584; then o=$(run t584 120); echo "$o" | grep -q "LIFELINE PRICE ALL PASSED" && ok "t584 lifeline pricing: the value table across all seven difficulties and four purchase states, order independence, the answer button carrying the value, each dialog preview equalling the value after its purchase, and the award paying it - one expression, and a zero can no longer be paid silently" || { bad "t584 lifeline price"; showfail "$o"; }; fi
if want t583; then o=$(run t583 240); echo "$o" | grep -q "HINT PANEL IN FLOW ALL PASSED" && ok "t583 the hint panel is whole where it is read: no inner scroll and every chip inside the content box at rest and at the end of the scroll, the answer button, the صح/غلط strip and the lifeline controls pressable by name at rest, at the end of the scroll and at scrollTop 0, the whole panel reachable by scrolling, and the naming invariant - 10.2 (1067): the two assertions that a pinned bar is never crossed are retired, because a sticky bar is defined by content passing behind it" || { bad "t583 hint panel in flow"; showfail "$o"; }; fi
if want t569; then o=$(run t569 90); echo "$o" | grep -q "LAYERS ALL PASSED" && ok "t569 layers and wording: «الفايز» is the one spelling in every string, a dialog is above a toast, the action bar is above the confetti (all four fail on the 66fbe46 tree)" || { bad "t569 layers"; echo "$o" | tail -10; }; fi
if want t549; then o=$(run t549); echo "$o" | grep -q "PICTURE REPEAT ALL PASSED" && ok "t549 picture repeats: 300 boards each for flags, landmarks and all three picture topics from the embedded bank, no picture twice on a board (main or alternate), boards still filled" || { bad "t549 picture repeats"; echo "$o"|grep -E "RESULT|FAIL"|head -10; }; fi
if want t550; then o=$(python3 tests/t550.py 2>&1); echo "$o" | grep -q "BANK SW CACHE ALL PASSED" && ok "t550 sw cache name: carries the bank version, a bank-only change changes sw.js" || { bad "t550 sw cache name"; echo "$o"|grep FAIL|head; }; fi
if want t551; then o=$(run t551); echo "$o" | grep -q "WARM ALL PASSED" && ok "t551 picture preload: every picture of a dealt board is requested at deal time, main questions first, none twice" || { bad "t551 picture preload"; echo "$o"|grep -E "RESULT|FAIL"|head; }; fi
if want t552; then o=$(run t552); echo "$o" | grep -q "STRINGS ALL PASSED" && ok "t552 strings: every key used exists and every key is used (STR, the T alias, keys built at run time and keys passed as data), every file that carries Arabic is counted or excluded with a reason, 15-home.js carries no Arabic literal outside the named allowlist, and the page renders the table text on home, how-to-play and about" || { bad "t552 strings"; showfail "$o"; }; fi
if want t553; then o=$(run t553); echo "$o" | grep -q "PICTURE RELOAD ALL PASSED" && ok "t553 picture survives a reload: at 915x412 and 1024x600 a picture question draws a real picture, three reloads in a row bring it back with no redraw and no unavailable box, no page error per round, and picFitRetry exists" || { bad "t553 picture reload"; showfail "$o"; }; fi
if want t540; then o=$(run t540); echo "$o" | grep -q "SEEN 954 ALL PASSED" && ok "t540 seen store: the question id travels through normQ, history is keyed by id with count and misses, a starved pool is ordered oldest-first instead of wiped, an old text key migrates once, and an id gone from the bank for 60 days is pruned" || { bad "t540 seen store"; showfail "$o"; }; fi
if want t541; then o=$(run t541); echo "$o" | grep -q "MIGRATION 954 ALL PASSED" && ok "t541 seen migration on a real bank: every old text key lands on its question id and no question is missing an id" || { bad "t541 seen migration"; showfail "$o"; }; fi
if want t542; then o=$(run t542); echo "$o" | grep -q "SEEN SHARE 954 ALL PASSED" && ok "t542 question history share: what one device packs the other can read, merging twice changes nothing, a pasted history lands in memory and on disk without losing the local record, and non-history text is refused" || { bad "t542 question history share"; showfail "$o"; }; fi
if want t543; then o=$(run t543); echo "$o" | grep -q "MODE CONTRACT ALL PASSED" && ok "t543 mode contract (every registered mode against what it declares: the registry's ten fields plus result/finished where history is kept, its FQ.names name and blurb, rules text, start puts it on screen and renders, TV state with no g/ses and no answer text, bonus and undo, one history row where history is kept, norm where declared, save) - the board and ml both walked, and a probe id that cannot collide with a real mode" || { bad "t543 mode contract"; showfail "$o"; }; fi
if want t544; then o=$(run t544); echo "$o" | grep -q "SAVED GAME 9.53 ALL PASSED" && ok "t544 a 9.53 saved game (no fmt) resumes as the board and plays to the result" || { bad "t544 saved 9.53 game"; showfail "$o"; }; fi
if want t531; then o=$(run t531); echo "$o" | grep -q "MODES ALL PASSED" && ok "t531 modes registry (kinds, exclusivity, one score writer, undo, no restore of an open mode)" || { bad "t531 modes registry"; showfail "$o"; }; fi
if want t530; then o=$(run t530); echo "$o" | grep -q "ACTIONS ALL PASSED" && ok "t530 action registry (one document listener, duplicate names throw, wheel driven by a real click on data-action)" || { bad "t530 action registry"; showfail "$o"; }; fi
if want t520; then grep -rnoE '\bon[a-z]+="[^"]*"' src/js | sed 's/^\([^:]*\):[0-9]*:/\1\t/' | LC_ALL=C sort > /tmp/hcur.txt; added=$(LC_ALL=C comm -13 tests/handler-baseline.txt /tmp/hcur.txt); n=$(wc -l < /tmp/hcur.txt); c=$(wc -l < tests/handler-baseline.txt); if [ -z "$added" ]; then ok "t520 inline handlers: $n, none that is not in the baseline list ($c); removing one means deleting its line from tests/handler-baseline.txt"; else bad "t520 inline handler not in the baseline (a swap is a new handler):"; echo "$added" | head -5; fi; fi
if want t546; then w=$(grep -rnE 'S\.score\[[^]]*\] *(\+|-)?= ' src/js | grep -v '==' | grep -v '^src/js/05-turn-flow.js:' ); k=$(grep -cE 'S\.score\[[^]]*\] *(\+|-)?= ' src/js/05-turn-flow.js); if [ -z "$w" ] && [ "$k" -le 1 ]; then ok "t546 score has one writer: no direct S.score write outside 05-turn-flow.js (scoreAdd only, $k there, ceiling 1 - the challenge steal went through scoreAdd in 1040)"; else bad "t546 direct S.score write: $w ($k in 05-turn-flow.js)"; fi; fi
if want t545; then o=$(run t545); echo "$o" | grep -q "PLAYTHROUGH ALL PASSED" && ok "t545 real play-through by clicking: two questions, undo, tie-break, wheel, one history row" || { bad "t545 play-through"; showfail "$o"; }; fi
if want t511; then o=$(python3 js_inventory.py 2>&1); echo "$o" | grep -q "^PASS no top level name" && ok "t511 js inventory: no top level name declared twice" || { bad "t511 js inventory"; echo "$o"|head -12; }; fi
if want t512; then o=$(run t512); echo "$o" | grep -q "ALL PASSED" && ok "t512 points animation: one flying element on the award path and one on the challenge path" || { bad "t512 points animation"; showfail "$o"; }; fi
if want t577; then o=$(bash "$T/t577-sweep.sh" 2>&1); echo "$o" | grep -q "SWEEP PASSED" && ok "t577 profile sweep: removes abandoned fq-chrome-* older than an hour, keeps a fresh one, and never touches anything not named fq-chrome-*" || { bad "t577 profile sweep"; showfail "$o"; }; fi
if want t576; then o=$(run t576 120); echo "$o" | grep -q "CHIP THUMB ALL PASSED" && ok "t576 the chip's thumbnail arrives with a picture that lands after the card was drawn (320x568): the thumbnail takes the picture's url, draws a non-zero box (54x36 on this build, 56x36 on 9.73; the assertion is a non-zero box, not that number), the magnifier appears, the word gives way, the chip stays 64x44 and no page error is raised)" || { bad "t576 chip thumbnail on a late picture"; showfail "$o"; }; fi
if want t579; then o=$(run t579 120); echo "$o" | grep -q "LIFELINE FIT ALL PASSED" && ok "t579 the lifeline button on a short screen (320x440, 360x440, 915x412): the three buttons stay side by side, each keeps a touch height of 40 px or more, the icon sits beside the word rather than above it, and the word's drawn text stays inside the button; the row's room above the pinned act row is t580's rule, not this one" || { bad "t579 lifeline button"; showfail "$o"; }; fi
if want t580; then o=$(run t580 120); echo "$o" | grep -q "LIFELINE ORDER ALL PASSED" && ok "t580 the card's room on a short screen (320x440, 360x440, 915x412): the act row is pinned to the bottom of the card, so nothing in the card's flow may sit under it; the lifeline panel was 44 px under it on the 9.76 tree and the room is bought from the air above the card, not from the rows" || { bad "t580 card room"; showfail "$o"; }; fi
if want t581; then o=$(run t581 120); echo "$o" | grep -q "DETAILS CLOSE ALL PASSED" && ok "t581 the details sheet's close button and the «final» line at 320x568, 360x640 and 412x915: no intersection with the drawn text, the ✕ whole and inside the panel, the line keeps its text; the line's block box overlaps the button by design and HARNESS-HOLES H5 says why that number is not asserted" || { bad "t581 details close"; showfail "$o"; }; fi
if want t582; then o=$(run t582 120); echo "$o" | grep -q "CHIP FRAMES ALL PASSED" && ok "t582 the chip never goes back to its waiting state once its picture is known (320x568, warmed path): a sampler on every animation frame from the tile tap finds no frame without a src, hidden or with a 0 box after the first good one, the first frame already has its thumbnail, and a repeated draw read in the same task, before any timer, already carries the src; it counts frames not milliseconds and does not own the cold path (t576) or the arrival medians" || { bad "t582 chip frames"; showfail "$o"; }; fi
if want t578; then o=$(run t578); echo "$o" | grep -q "SHORT HOME PASSED" && ok "t578 short home: at 360x440 the first card is whole inside the panel, and a taller screen still gets the 68 px card" || { bad "t578 short home"; showfail "$o"; }; fi
if want t625; then o=$(run t625 200); echo "$o" | grep -q "ANSWER BOX SWEEP PASSED" && ok "t625 the revealed answer covers nothing: sixteen measurements - the auditor's four rows of different card heights at 320x568 and 1280x800, choices off and on - and the sheet intersects neither the question nor any option row in any of them (it reds on the 1120 tree on 12 of the 16, including the whole question on c05-0013)" || { bad "t625 the revealed answer covers the question or an option row"; showfail "$o"; }; fi
if want t627; then o=$(run t627 200); echo "$o" | grep -q "REVEAL ROW PASSED" && ok "t627 the revealed answer row is readable: on the auditor's four rows at 320x568 and 1280x800, choices bought, the whole row sits above the action bar and no line at the top edge is a sliver (a straddling line must show at least 40% of its height, because the card's 37px line bands on a 32px line box overlap and no scroll position leaves a gap); it reds on the 1122 tree, where ansReveal's snap pulled c05-0276 back 37px and left 20.8px of the row under the bar" || { bad "t627 the revealed row is under the bar or a line is a sliver"; showfail "$o"; }; fi
if want t628; then o=$(run t628 90); echo "$o" | grep -q "EMPTY BANK MESSAGE PASSED" && ok "t628 a bank with nothing playable in it says so on the card: roadBank() is fed rows that all fail its own filter, and the road then draws the message naming the file's arithmetic (3 read, 0 usable) instead of the dial, with no tier button drawn at all; the control bank with one playable row still gets its three tiers and no message" || { bad "t628 the empty-bank message is missing or the dial drew over it"; showfail "$o"; }; fi
if want t629; then o=$(run t629 90); echo "$o" | grep -q "HINT MOVE PASSED" && ok "t629 buying a hint is a move of the card, so it ends in the same solver: on two overflowing rows at 320x568 with four options, the hint bought through the real chip and its confirm dialog leaves no line at the top edge showing less than 40% of its height and the panel above the action bar (it reds on the 1124 tree, where the question's first line showed 5.8 and 10.8 of 37px)" || { bad "t629 the hint insertion left a sliver or put the panel under the bar"; showfail "$o"; }; fi
if want t632; then o=$(run t632 240); echo "$o" | grep -q "LIFELINE TAPPABLE PASSED" && ok "t632 a lifeline is tappable in every state the card can be in: on two rows at 320x568 and 360x640, at rest, with the choices bought and with the answer revealed, what elementFromPoint returns at each lifeline chip's own centre is the chip or a descendant of it, no line at the top edge shows less than 40% of its height, and the reveal state really is revealed. It reds on 55c485e at 320x568, where the card settled at 148 of a 184 range with all three chips under the answer sheet" || { bad "t632 the lifeline row was not tappable in a state the card can be in"; showfail "$o"; }; fi
if want t631; then o=$(run t631 120); echo "$o" | grep -q "NAMED ROW PASSED" && ok "t631 a row can be named and naming nothing changes nothing: with two real rows planted in the session bank, no parameter deals the slot's own row, ?id=<another row's id> deals the named row in that slot, and an id that is not in the bank behaves exactly as no id at all (it reds on 0a40d8e, where the named row is ignored)" || { bad "t631 the named-row hook is missing or is not absent-safe"; showfail "$o"; }; fi
if want t630; then o=$(run t630 240); echo "$o" | grep -q "HINT KEEPS THE QUESTION PASSED" && ok "t630 a hint may not cost the question: on two long-hint rows at 320x480, 915x412 and 1280x800, with the hint bought through the real chip and its confirm dialog, the question's own first line stays whole below the sticky edge, no line at the top edge shows less than 40% of its height, and the panel's last line is reachable within the card's remaining scroll range; at the wide sizes the panel's bottom is above the action bar as well. It reds on 0a40d8e at 320x480, where the first line sat 119.2 px above the edge" || { bad "t630 the hint pushed the question out of view"; showfail "$o"; }; fi
if want t633; then o=$(run t633 240); echo "$o" | grep -q "HINT OVERLAY PASSED" && ok "t633 a hint the card cannot hold leaves the flow instead of being read under the footer: on a planted 193-character hint (the bank's longest is 60 and fits everywhere, so the length is the test's) at 320x568 and 320x480, with the hint bought through the real chip and its confirm dialog, the panel is out of the flow and ends above the answer row, its own scroll reaches its last line, all three lifeline chips answer a hit test at their own centre, and the card's scrollTop is still 0; at 915x412 and 1280x800 the panel is still a flow row, because it fits there. FQ_T633_PLANT=flow puts an overlay back in the flow and must redden it" || { bad "t633 the hint overlay is missing or it lost the chip"; showfail "$o"; }; fi
# t634 the options strip the choices lifeline inserts. Measured on the served v647 at 320x568 through the real chip:
# the last option row's bottom sat 26.56 px below button.ans2's top and hit tests at y=427 and y=439 returned the button.
# 1130 scrolls the card on open so the last row clears ans2 by at least 12 px, and names any row that cannot reach it
# even at full scroll as a content problem instead of absorbing it.
if want t634; then o=$(run t634 240); echo "$o" | grep -q "OPTIONS STRIP CLEARS THE ANSWER BUTTON PASSED" && ok "t634 the options strip opens above the answer button: with the choices bought through the real chip and its confirm dialog at 320x568, the last option row clears button.ans2 by at least 12 px on the three measured rows (13.19-13.94, up from 8.94-9.94 before the scroll, when the row sat 26.56 px under the button on the served 1129), and at 360x640, where the card has no scroll range, the row does not overlap the button at all; a row that cannot reach the bar even at full scroll is named as a content problem rather than passed" || { bad "t634 the options strip under the answer button"; showfail "$o"; }; fi
if want t626; then o=$(run t626 200); echo "$o" | grep -q "CARD OVERPAINT PASSED" && ok "t626 nothing in the card paints over the glyphs of a question line or an option row: sixteen measurements - the auditor's four rows of different card heights at 320x568 and 1280x800, choices off and on - every painted element and every absolutely positioned pseudo-element inside the card held off the glyph band of the question and of each option row (a line box is taller than its glyphs, so each box is inset to its ink), with the bottom reserve under the pinned rows and the reveal's uncut top edge asserted beside it; it reds on the 1121 tree, where the cue's 36 px plate painted out 33.4 px of a 37 px line, on 4 of the 16" || { bad "t626 a decoration paints over a question line or an option row"; showfail "$o"; }; fi
if want t624; then o=$(run t624 120); echo "$o" | grep -q "VERDICT AND LINE AGREE PASSED" && ok "t624 the failure card and the status line agree in every order at 320x568: unreachable then a refusal redraws the card in place with the refusal and the line follows it, a refusal then a failed retry keeps the refusal (a guess never overwrites a conclusion), and a site with no bank has both surfaces saying so and neither saying the device has nothing" || { bad "t624 verdict and line agree"; showfail "$o"; }; fi
if want t623; then o=$(run t623 120); echo "$o" | grep -q "BANK CARD OWNS THE RETRY PASSED" && ok "t623 the failure card owns the retry at 320x568: the card is on screen and whole, the status row is not drawn under it (two retry controls one above the other is how a player taps the wrong one, and the lower one was cut by the bottom edge), a tap at the card's retry centre lands on that button, the row is not left killed when the card clears, and it still draws in its own loading state" || { bad "t623 bank card owns the retry"; showfail "$o"; }; fi
pkill -f chrome 2>/dev/null
# 0c the release build: the tests above ran against the pinned bank, so rebuild from bank.json (what ships) and
# prove the artifact carries it. dist/ is left holding the release build for the publisher.
if [ -f bank.json ]; then
  python3 build.py --bank bank.json --out dist --keep-stage1 >/tmp/chk_rel.txt 2>&1 && ok "release build: $(tail -1 /tmp/chk_rel.txt)" || { bad "release build"; tail -5 /tmp/chk_rel.txt; }
  rv=$(python3 -c "import json;print(json.load(open('bank.json',encoding='utf-8'))['version'])")
  ev=$(python3 -c "import re,json;h=open('dist/index.html',encoding='utf-8').read();print(json.loads(re.search(r'id=\"bbemb\">(.*?)</script>',h,re.S).group(1)).get('version'))")
  [ "$rv" = "$ev" ] && ok "release build embeds the repo bank $rv" || bad "release build embeds $ev but bank.json is $rv"
else bad "release build: no bank.json in the tree"; fi
# 0d the artefact: when a zip is given, inspect the zip itself, not only the build tree. release.sh always sets
# FQ_ZIP, so every release zip is checked by construction; CI has no zip and says so instead of skipping quietly.
if [ -n "$FQ_ZIP" ]; then python3 zipcheck.py "$FQ_ZIP" || F=1; else echo "NOT RUN  artefact check: no FQ_ZIP given (release.sh sets it; CI has no zip)"; fi
# 0e the content pack a phone reads. A phone trusts content.json and nothing else, so the manifest, the bytes it
# describes and the bank inside those bytes are checked as one chain rather than as three files that happen to be
# in the tree. pack_check.py prints its own PASS/FAIL lines and exits non-zero, so a broken chain is a red gate.
# NOT RUN, said out loud, when the tree has no manifest: that is an older tag, not a pass.
# 2026-12-20: --remote, because the manifest now names a RELEASE ASSET rather than a zip committed beside it. The
# old mode looked for the zip in the tree and could only pass while every pack was also a file in the repo, which is
# what we stopped doing. This fetches the zip from the url the manifest names, which is the read a phone makes, so a
# manifest naming something that is not there is a red gate here instead of a broken download on a phone.
# 1119: A MISSING MANIFEST IS A RED, NOT A SKIP. The comment above says a tree with no manifest is an older tag and "not a
# pass", but the else branch only printed NOT RUN and left F alone - so a manifest deleted by accident would drop the whole
# chain the phone depends on, quietly. An older tag can still say so on purpose, out loud, with FQ_ALLOW_NO_MANIFEST=1.
if [ -f content.json ]; then python3 pack_check.py --remote || F=1;
elif [ "${FQ_ALLOW_NO_MANIFEST:-}" = "1" ]; then echo "NOT RUN  content pack: no content.json in the tree (allowed by FQ_ALLOW_NO_MANIFEST=1)";
else bad "content pack: no content.json in the tree, so the manifest a phone trusts and the asset it names were never checked (set FQ_ALLOW_NO_MANIFEST=1 only for a tree older than the manifest)"; fi
# 9.65 (H6): the count invariant. A test that was wanted and never reported is a failure, and so is a run that wanted
# nothing at all - the only exception is an explicit prepare-only run, which says so on its own line.
if [ "${FQ_ONLY:-}" = "__none__" ]; then
  echo "NOT RUN  verdict count: prepare-only run (FQ_ONLY=__none__), no tests wanted by design"
else
  # 9.71 (H6 again): the expected count is DERIVED from this file, never pinned to a number. Pinning it to 63 is what
  # broke the gate on 9.70 after the suite grew to 67: the pin was true on the day it was written and a lie a week
  # later, and it made a green run red for a reason that had nothing to do with the game. What replaces it is a
  # self-check: the list of names the counter walks must match the number of `if want t...` blocks in this file, so a
  # broken extraction is caught without anybody having to remember how many tests there are.
  NAMES=$(grep -oE "want t[0-9]+" "$0" | sed 's/want //' | awk '!seen[$0]++')
  LIST=$(printf '%s\n' "$NAMES" | grep -c .)
  BLOCKS=$(grep -cE "^if want t[0-9]+" "$0")
  WANTED=0
  for t in $NAMES; do want "$t" && WANTED=$((WANTED+1)); done
  REPORTED=$(grep -cE "^(PASS|FAIL)  t[0-9]+ " "$VERDICTS" 2>/dev/null || true); REPORTED=${REPORTED:-0}
  echo "VERDICTS  $REPORTED reported of $WANTED wanted ($LIST names in check.sh, $BLOCKS want blocks)"
  [ "$WANTED" -eq 0 ] && bad "verdict count: no tests were wanted, and a run with nothing to check is not a pass"
  [ "$REPORTED" -ne "$WANTED" ] && bad "verdict count: $WANTED tests wanted, $REPORTED reported a verdict"
  [ "$LIST" -eq "$BLOCKS" ] || bad "verdict count: check.sh has $BLOCKS want blocks but the counter found $LIST names, so the list is not being read"
  if [ -z "${FQ_ONLY:-}" ] && [ "$WANTED" -ne "$LIST" ]; then bad "verdict count: a full run wanted $WANTED of the $LIST tests check.sh lists"; fi
fi
# H10: a carrier on main is armed, not harmless. Its payload can rewrite files nobody is measuring, and it only
# takes one dispatch. A carrier must delete itself in the commit that lands it; this is the gate that notices when it
# did not. Deliberately a file-existence test and not a parse: any land-*.yml is a carrier by construction.
STRAY=$(ls .github/workflows/land-*.yml 2>/dev/null || true)
if [ -n "$STRAY" ]; then
  for f in $STRAY; do echo "STRAY CARRIER  $f - a carrier must remove itself in the commit that lands it (HARNESS-HOLES.md H10)"; done
  bad "a carrier workflow is still on main, so its payload is still armed"
fi
rm -f "$VERDICTS"
[ $F -eq 0 ] && echo "ALL CHECKS PASSED" || echo "SOME CHECKS FAILED"; exit $F
