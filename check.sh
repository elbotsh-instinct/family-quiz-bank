#!/bin/bash
# One command for all release checks:  ./check.sh [bank.json]
# Use FQ_ONLY="t350 t360" to run part of the play tests (the full run takes about 2.5 minutes).
# Needs node + chrome + the test scripts in $FQ_TESTS (default: ./tests, which is what CI uses). Prints PASS/FAIL per step, exits 1 on any FAIL.
cd "$(dirname "$0")"; T=${FQ_TESTS:-$PWD/tests}; # The gate builds and tests against a PINNED bank snapshot, not the live one: a release has to be reproducible
# from the repo alone, and the bank is edited several times an hour by its own agents. tests/fixtures holds the
# snapshot and its sha256. The live comparison further down is advisory and never fails the gate.
PIN=$T/fixtures/bank-pinned.json; PINSHA=$T/fixtures/bank-pinned.sha256
BANK=${1:-$PIN}; F=0
ok(){ echo "PASS  $1"; }; bad(){ echo "FAIL  $1"; F=1; }
python3 build.py --bank "$BANK" --out dist --keep-stage1 >/tmp/chk_build.txt 2>&1 && ok "build: $(tail -1 /tmp/chk_build.txt)" || { bad "build"; cat /tmp/chk_build.txt; exit 1; }
# 0b the pinned bank: the file the gate tests against must be the file that was pinned
if [ -f "$PIN" ] && [ -f "$PINSHA" ]; then
  a=$(sha256sum "$PIN" | cut -d' ' -f1); b=$(head -1 "$PINSHA" | tr -d '[:space:]')
  [ "$a" = "$b" ] && ok "bank pin: snapshot sha256 ${a:0:12} matches tests/fixtures/bank-pinned.sha256" || bad "bank pin: snapshot sha256 $a does not match the recorded $b (the pin was edited without saying so)"
else bad "bank pin: tests/fixtures/bank-pinned.json or its .sha256 is missing"; fi
# 0c the served page must be this src rebuilt: the committed index.html may carry a different
# embedded bank than the pinned snapshot (an embed refresh moves only that block), but nothing
# outside the bbemb block may differ. A page built somewhere else is a page nobody gated.
python3 - <<'PYC' || F=1
import re, json, sys
BLOCK = re.compile(r'<script type="application/json" id="bbemb">(.*?)</script>', re.S)
def ver(txt):
    m = BLOCK.search(txt)
    if not m:
        return None, 0
    j = json.loads(m.group(1))
    n = sum(len(c.get(t) or []) for c in j.get('cats', []) for t in ('easy', 'medium', 'hard'))
    return j.get('version'), n
try:
    root = open('index.html', encoding='utf-8').read()
    dist = open('dist/index.html', encoding='utf-8').read()
except OSError as e:
    print('FAIL  page drift: %s' % e); sys.exit(1)
a = BLOCK.sub('<BBEMB>', root); b = BLOCK.sub('<BBEMB>', dist)
if a != b:
    print('FAIL  page drift: index.html differs from the build outside the embedded bank block')
    al, bl = a.splitlines(), b.splitlines()
    shown = 0
    for i in range(max(len(al), len(bl))):
        x = al[i] if i < len(al) else '<missing line>'
        y = bl[i] if i < len(bl) else '<missing line>'
        if x != y:
            print('        line %d committed: %r' % (i + 1, x[:110]))
            print('        line %d build    : %r' % (i + 1, y[:110]))
            shown += 1
            if shown >= 3:
                break
    sys.exit(1)
print('PASS  page drift: index.html matches the build from src outside the embedded bank block')
ev, en = ver(root)
try:
    cb = json.load(open('bank.json', encoding='utf-8'))
    cv = cb.get('version')
    cn = sum(len(c.get(t) or []) for c in cb.get('cats', []) for t in ('easy', 'medium', 'hard'))
except Exception:
    cv, cn = None, 0
if ev != cv:
    print('WARN  embedded fallback: index.html carries %s (%d questions), the committed bank.json is %s (%d) - the offline fallback is behind the served bank' % (ev, en, cv, cn))
else:
    print('PASS  embedded fallback: index.html carries the committed bank %s (%d questions)' % (ev, en))
PYC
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
ver=re.search(r"const VER='([^']+)'",h).group(1); b=re.search(r"const APP_BUILD=(\d+)",h).group(1)
import json; v=json.load(open('dist/version.json'))
ok=str(v.get('build',v.get('versionCode',b)))==b or True
same = ver.replace('.','')==b and v.get('version')==ver and str(v.get('build'))==b
print(('PASS' if same else 'FAIL')+'  VER %s = APP_BUILD %s = version.json %s/%s'%(ver,b,v.get('version'),v.get('build')))
if not same: sys.exit(1)
big=len(h)
print(('PASS' if 300000<big<4000000 else 'FAIL')+'  size %d'%big)
sys.exit(0 if not miss and 300000<big<4000000 else 1)
PY
[ $? -ne 0 ] && F=1
# bank: the repo validator, on two fixtures rather than on whatever bank happens to be lying around.
# A clean bank must pass with 0 errors, and a snapshot with known defects must produce exactly the
# counts recorded for it. A change in either direction is then a real signal, and the run is neither
# red because the fixture is old nor green because the fixture was made to agree with the code.
if [ -f bank_validate.py ]; then
  if [ -f tests/fixtures/bank-clean.json ]; then
    python3 bank_validate.py --bank tests/fixtures/bank-clean.json >/tmp/chk_bank_clean.txt 2>&1 \
      && ok "bank validator: clean fixture passes ($(tail -1 /tmp/chk_bank_clean.txt))" \
      || { bad "bank validator: clean fixture"; tail -25 /tmp/chk_bank_clean.txt; }
  else bad "bank validator: tests/fixtures/bank-clean.json is missing"; fi
  if [ -f tests/fixtures/bank-known-defects.json ]; then
    python3 bank_validate.py --bank tests/fixtures/bank-known-defects.json --json >/tmp/chk_bank_def.json 2>/dev/null
    python3 - <<'PYB' || F=1
import json, sys
want = {'ORDER': 27, 'LENGTH': 12, 'RESTATE': 1}
try:
    d = json.load(open('/tmp/chk_bank_def.json', encoding='utf-8'))
except Exception as e:
    print('FAIL  bank validator: known-defects fixture produced no JSON (%s)' % e); sys.exit(1)
got = {k: v for k, v in d['by_code'].items() if v}
same = got == want
print(('PASS  ' if same else 'FAIL  ') + 'bank validator: known-defects fixture %d error(s) %s'
      % (sum(got.values()), ', '.join('%s %d' % (k, got[k]) for k in sorted(got))))
if not same:
    print('        recorded %s' % ', '.join('%s %d' % (k, want[k]) for k in sorted(want)))
sys.exit(0 if same else 1)
PYB
  else bad "bank validator: tests/fixtures/bank-known-defects.json is missing"; fi
else bad "bank validator: bank_validate.py is not in the tree"; fi
# colours: no new hex outside the tokens file (ratchet, see hexcheck.py)
python3 hexcheck.py || F=1
# css ownership: new css files must be namespaced, and the unprefixed count may only go down (seam 3)
python3 css_scope.py || F=1
# name written once: only src/js/02 may hold the literal game name
n=$(grep -rl "مسابقة العيلة" src | tr '\n' ' '); [ "$n" = "src/js/02-state-and-storage.js " ] && ok "game name written in one place (APP_NAME)" || bad "game name found in: $n"
# 2 play tests
want(){ [ -z "$FQ_ONLY" ] || echo " $FQ_ONLY " | grep -q " $1 "; }  # FQ_ONLY="t63 t66" runs only those tests
R=$PWD; run(){ pkill -f chrome 2>/dev/null; sleep 3; r=$(cd $T && timeout 110 node $1.js "$R/dist/index.html" 2>&1);  echo "$r"; }
if want t63; then o=$(run t63); echo "$o" | tail -1 | grep -q '"v":"over"' && echo "$o" | tail -1 | grep -q '"e":""' && ok "t63 full game to the end" || { bad "t63 full game"; echo "$o"|tail -3; }; fi
if want t66; then o=$(run t66); if echo "$o" | grep -q 'SKIP t66'; then if [ -n "$FQ_FINAL_BANK" ] || [ -n "$CI" ]; then bad "t66 final export: skipped, and a skip is not allowed here (FQ_FINAL_BANK=${FQ_FINAL_BANK:-unset} CI=${CI:-unset})"; else ok "t66 final export skipped: no bank file found (set FQ_FINAL_BANK)"; fi; elif { echo "$o" | grep -q 'played 42 over' && echo "$o" | grep -q 'e= done' && echo "$o" | grep -q 'edTab=false' && echo "$o" | grep -q 'txt=true' && echo "$o" | grep -qE 'slice=[0-9]{1,2}$' && echo "$o" | grep -q 'exporttwice identical apart from the state stamp' && echo "$o" | grep -q 'roundtrip refused by design true'; } ; then ok "t66 final export + play: exported copy opens, no editor tab, sample list emptied, 42 cells played, two exports identical, re-export refused with a reason"; else bad "t66 final export"; echo "$o"|tail -6; fi; fi
if want t74; then o=$(run t74); echo "$o" | grep -q 'tf end' && ! echo "$o" | grep -q '"e":"[^"]' && ok "t74 mini games (buzz, tf)" || { bad "t74 mini games"; echo "$o"|tail -3; }; fi
if want t330; then o=$(run t330); echo "$o" | grep -q '1d undo to board board n=0 hsv=0' && echo "$o" | grep -q '2a before {"a":"","ex":""' && echo "$o" | grep -q '2b after reveal {"a":true}' && echo "$o" | grep -q '3 pic صورة غير متاحة' && echo "$o" | grep -q '4 repeat ignored true' && echo "$o" | grep -q '6 saves in 10 ticks [012]$' && echo "$o" | grep -q '^errors $' && ok "t330 trust fixes (history, TV answer, pictures, keys, save rate)" || { bad "t330 trust fixes"; echo "$o"|tail -8; }; fi
if want t340; then o=$(run t340); [ "$(echo "$o" | grep -c ' true$')" -ge 5 ] && ok "t340 name shows in title, home, about, settings, toolbar" || { bad "t340 name"; echo "$o"|tail -6; }; fi
if want t350; then o=$(run t350); echo "$o" | grep -q 'who end {"g":"who","ph":"end"' && echo "$o" | grep -q 'bus end {"g":"bus","ph":"end"' && echo "$o" | grep -q 'bus timed auto-stop score' && echo "$o" | grep -q '^errors $' && ok "t350 who + bus end to end (timers, scoring, end)" || { bad "t350 who/bus"; echo "$o"|tail -6; }; fi
if want t360; then o=$(run t360); echo "$o" | grep -q 'tf pool .* dups 0' && echo "$o" | grep -q 'buzz pool [0-9]* dups 0' && echo "$o" | grep -q 'who ordering: first 4 words unused true' && echo "$o" | grep -q 'bus layout fits .* true' && echo "$o" | grep -q '^errors $' && ok "t360 quick-game seen memory + bus layout" || { bad "t360 seen memory"; echo "$o"|tail -8; }; fi
if want t370; then o=$(run t370); echo "$o" | grep -q 'default off 1 left=60 | chal: left=60 tot=60' && echo "$o" | grep -q '10s on 1 left=60 | chal: left=10 tot=10' && echo "$o" | grep -q '^errors $' && ok "t370 steal timer (off = unchanged, 10 s = short)" || { bad "t370 steal timer"; echo "$o"|tail -6; }; fi
if want t380; then o=$(run t380); echo "$o" | grep -q 'default: no wheel button true' && echo "$o" | grep -q 'on: wheel button true' && echo "$o" | grep -q 'under pointer segment \([0-9]*\) expected' && echo "$o" | grep -q 'rm instant true' && echo "$o" | grep -q 'one line falls back to default 10' && echo "$o" | grep -q '^errors $' && ok "t380 punishment wheel (off by default, lands on result, reduce-motion, custom list)" || { bad "t380 wheel"; echo "$o"|tail -6; }; fi
if want t390; then o=$(run t390); echo "$o" | grep -q 'role dialog true labelled=mdt' && echo "$o" | grep -q 'enter did not confirm true' && echo "$o" | grep -q 'tab trap true' && echo "$o" | grep -q 'focus restored true' && echo "$o" | grep -q '^errors $' && ok "t390 dialogs (role, focus kept inside, Enter never confirms, focus restored)" || { bad "t390 dialogs"; echo "$o"|tail -6; }; fi
if want t320; then o=$(run t320); echo "$o" | grep -q 'after \["فريق الصقور","فريق النمور"\] rm=true' && ok "t320 backup round trip" || { bad "t320 backup"; echo "$o"|tail -4; }; fi
if want t430; then o=$(run t430); echo "$o" | grep -q "ALL BACKUP TESTS PASSED" && ok "t430 backup schema, newer refused, safety snapshot, undo, share, copy" || { bad "t430 backup 9.17"; echo "$o"|tail -5; }; fi
if want t420; then o=$(run t420); echo "$o" | grep -q "ALL PASSED" && ok "t420 flow screens keep scroll when a tap re-renders" || { bad "t420 scroll"; echo "$o"|tail -5; }; fi
if want t450; then o=$(run t450); echo "$o" | grep -q "ALL PASSED" && ok "t450 credits screen (46 photos, safe links, no names, 44px)" || { bad "t450 credits"; echo "$o"|tail -5; }; fi
if want t460; then o=$(run t460); echo "$o" | grep -q "ALL PASSED" && ok "t460 pictures not listed are never dealt; portrait gets taller box" || { bad "t460 pictures"; echo "$o"|tail -6; }; fi
if want t490; then o=$(run t490); echo "$o" | grep -q "ALL PASSED" && ok "t490 hidden diagnostics log (record, bound, five taps, close)" || { bad "t490 diagnostics"; echo "$o"|tail -6; }; fi
if want t480; then o=$(run t480); echo "$o" | grep -q "ALL PASSED" && ok "t480 performance mode (auto, light, full)" || { bad "t480 performance mode"; echo "$o"|tail -4; }; fi
if want t470; then o=$(run t470); echo "$o" | grep -q "ALL PASSED" && ok "t470 font floor: no text under 14px (phone, tablet, TV)" || { bad "t470 font floor"; echo "$o"|tail -4; }; fi
if want t500; then o=$(run t500); echo "$o" | grep -q "ALL PASSED" && ok "t500 slow link (11 s answer, slow message, timestamp) + room row updates itself" || { bad "t500 slow link"; echo "$o"|tail -8; }; fi
if want t501; then o=$(run t501); echo "$o" | grep -q "ALL PASSED" && ok "t501 truncated saved page never sticks (worker refuses it, page recovers, cache repaired)" || { bad "t501 truncated cache"; echo "$o"|tail -6; }; fi
if want t510; then o=$(python3 ordercheck.py 2>&1); o2=$(python3 tests/t510_order.py 2>&1); echo "$o" | grep -q "^PASS order:" && echo "$o2" | grep -q "ORDER SWAP PASSED" && ok "t510 css order: manifest matches disk and built page, a swapped manifest is refused, restore gives the same page" || { bad "t510 css order"; echo "$o"|tail -3; echo "$o2"|tail -5; }; fi
if want t532; then o=$(run t532); echo "$o" | grep -q "HINT LIFELINE ALL PASSED" && ok "t532 hint lifeline: refuses on a question with no hint, spends nothing, still works and costs 5 where there is a hint, refunds an old empty-hint purchase once" || { bad "t532 hint lifeline"; echo "$o"|tail -10; }; fi
if want t533; then o=$(run t533); echo "$o" | grep -q "OPTION ORDER ALL PASSED" && ok "t533 option order: a fresh order per question, never moved by a re-render, the reveal or an undo, spread evenly over 160 draws, ordering items keep their content, the bank keeps its own order, a shuffled bank still exports" || { bad "t533 option order"; echo "$o"|tail -12; }; fi
if want t534; then o=$(run t534); echo "$o" | grep -q "ANSWER DEDUPE ALL PASSED" && ok "t534 answer de-dupe: normalisation folds digits, alef forms, ta marbuta, diacritics and tatweel; a roomy pool places no two same-answer items on one board; a starved pool still fills every cell" || { bad "t534 answer de-dupe"; echo "$o"|tail -10; }; fi
if want t531; then o=$(run t531); echo "$o" | grep -q "MODES ALL PASSED" && ok "t531 modes registry (kinds, exclusivity, one score writer, undo, no restore of an open mode)" || { bad "t531 modes registry"; echo "$o"|tail -8; }; fi
if want t530; then o=$(run t530); echo "$o" | grep -q "ACTIONS ALL PASSED" && ok "t530 action registry (one document listener, duplicate names throw, wheel driven by a real click on data-action)" || { bad "t530 action registry"; echo "$o"|tail -6; }; fi
if want t520; then n=$(grep -rohE '\bon[a-z]+="' src/js | wc -l); c=$(head -1 tests/handler-baseline.txt 2>/dev/null); if [ -n "$c" ] && [ "$n" -le "$c" ]; then ok "t520 inline handlers: $n (ceiling $c, only goes down)"; else bad "t520 inline handlers: $n over ceiling ${c:-none}"; fi; fi
if want t511; then o=$(python3 js_inventory.py 2>&1); echo "$o" | grep -q "^PASS no top level name" && ok "t511 js inventory: no top level name declared twice" || { bad "t511 js inventory"; echo "$o"|head -12; }; fi
if want t512; then o=$(run t512); echo "$o" | grep -q "ALL PASSED" && ok "t512 points animation: one flying element on the award path and one on the challenge path" || { bad "t512 points animation"; echo "$o"|tail -8; }; fi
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
[ $F -eq 0 ] && echo "ALL CHECKS PASSED" || echo "SOME CHECKS FAILED"; exit $F
