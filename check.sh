#!/bin/bash
# One command for all release checks:  ./check.sh [bank.json]
# Use FQ_ONLY="t350 t360" to run part of the play tests (the full run takes about 2.5 minutes).
# Needs node + chrome + the test scripts in $FQ_TESTS (default: ./tests, which is what CI uses). Prints PASS/FAIL per step, exits 1 on any FAIL.
cd "$(dirname "$0")"; T=${FQ_TESTS:-$PWD/tests}; BANK=${1:-}; [ -z "$BANK" ] && { [ -f bank.json ] && BANK=bank.json || BANK=$T/bank_builtin.json; }; F=0
ok(){ echo "PASS  $1"; }; bad(){ echo "FAIL  $1"; F=1; }
python3 build.py --bank "$BANK" --out dist --keep-stage1 >/tmp/chk_build.txt 2>&1 && ok "build: $(tail -1 /tmp/chk_build.txt)" || { bad "build"; cat /tmp/chk_build.txt; exit 1; }
# 0b bank drift: the embedded bank must be the repo bank, and the repo bank must not be behind the live one
python3 - <<'PYB' || F=1
import json,os,re,sys,urllib.request
if not os.path.exists('bank.json'):
    print('FAIL  bank: no bank.json in the tree'); sys.exit(1)
local=json.load(open('bank.json',encoding='utf-8'))
html=open('dist/index.html',encoding='utf-8').read()
m=re.search(r'id="bbemb">(.*?)</script>',html,re.S)
emb=json.loads(m.group(1)) if m else {}
lv=local.get('version'); ev=emb.get('version')
if ev!=lv:
    print('FAIL  bank: file embeds %s but bank.json is %s'%(ev,lv)); sys.exit(1)
print('PASS  bank: embedded %s matches bank.json'%ev)
try:
    u='https://elbotsh-instinct.github.io/family-quiz-bank/bank.json'
    live=json.load(urllib.request.urlopen(u,timeout=8))
    lvv=live.get('version')
    if lvv and lvv!=lv:
        print('FAIL  bank: bank.json is %s but the live bank is %s (run ./bank-refresh.sh)'%(lv,lvv)); sys.exit(1)
    print('PASS  bank: repo bank %s is the live bank'%lv)
except SystemExit:
    raise
except Exception as e:
    print('SKIP  bank: live bank not reachable (%s)'%type(e).__name__)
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
# bank: the repo validator. Errors fail the build; warnings never do.
if [ -f bank_validate.py ]; then
  python3 bank_validate.py --bank "$BANK" >/tmp/chk_bank.txt 2>&1 && ok "bank validator: $(tail -1 /tmp/chk_bank.txt)" || { bad "bank validator"; tail -20 /tmp/chk_bank.txt; }
else bad "bank validator: bank_validate.py is not in the tree"; fi
# colours: no new hex outside the tokens file (ratchet, see hexcheck.py)
python3 hexcheck.py || F=1
# name written once: only src/js/02 may hold the literal game name
n=$(grep -rl "مسابقة العيلة" src | tr '\n' ' '); [ "$n" = "src/js/02-state-and-storage.js " ] && ok "game name written in one place (APP_NAME)" || bad "game name found in: $n"
# 2 play tests
want(){ [ -z "$FQ_ONLY" ] || echo " $FQ_ONLY " | grep -q " $1 "; }  # FQ_ONLY="t63 t66" runs only those tests
R=$PWD; run(){ pkill -f chrome 2>/dev/null; sleep 3; r=$(cd $T && timeout 110 node $1.js "$R/dist/index.html" 2>&1);  echo "$r"; }
if want t63; then o=$(run t63); echo "$o" | tail -1 | grep -q '"v":"over"' && echo "$o" | tail -1 | grep -q '"e":""' && ok "t63 full game to the end" || { bad "t63 full game"; echo "$o"|tail -3; }; fi
if want t66; then o=$(run t66); if echo "$o" | grep -q 'SKIP t66'; then if [ -n "$FQ_FINAL_BANK" ]; then bad "t66 final export: skipped although FQ_FINAL_BANK=$FQ_FINAL_BANK is set"; else ok "t66 final export skipped: needs final_bank.json, which is not published (set FQ_FINAL_BANK)"; fi; elif { echo "$o" | grep -q 'played 42 over' && echo "$o" | grep -q 'e= done' && echo "$o" | grep -q 'edTab=false' && echo "$o" | grep -q 'txt=true' && echo "$o" | grep -qE 'slice=[0-9]{1,2}$' && ok "t66 final export + play: exported copy opens, no editor tab, sample questions replaced by an empty list, 42 cells played"; } ; then ok "t66 final export + play: exported copy opens, no editor tab, sample questions replaced by an empty list, 42 cells played"; else bad "t66 final export"; echo "$o"|tail -4; fi; fi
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
if want t530; then o=$(run t530); echo "$o" | grep -q "ACTIONS ALL PASSED" && ok "t530 action registry (one document listener, duplicate names throw, wheel driven by a real click on data-action)" || { bad "t530 action registry"; echo "$o"|tail -6; }; fi
if want t520; then n=$(grep -rohE '\bon[a-z]+="' src/js | wc -l); c=$(head -1 tests/handler-baseline.txt 2>/dev/null); if [ -n "$c" ] && [ "$n" -le "$c" ]; then ok "t520 inline handlers: $n (ceiling $c, only goes down)"; else bad "t520 inline handlers: $n over ceiling ${c:-none}"; fi; fi
if want t511; then o=$(python3 js_inventory.py 2>&1); echo "$o" | grep -q "^PASS no top level name" && ok "t511 js inventory: no top level name declared twice" || { bad "t511 js inventory"; echo "$o"|head -12; }; fi
if want t512; then o=$(run t512); echo "$o" | grep -q "ALL PASSED" && ok "t512 points animation: one flying element on the award path and one on the challenge path" || { bad "t512 points animation"; echo "$o"|tail -8; }; fi
pkill -f chrome 2>/dev/null
[ $F -eq 0 ] && echo "ALL CHECKS PASSED" || echo "SOME CHECKS FAILED"; exit $F
