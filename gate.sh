#!/bin/bash
# gate.sh - the one entry point for the whole gate, and one verdict.
#
# Why this exists: check.sh runs everything in one command, but that command takes longer than the run it is
# given, so it gets run with FQ_ONLY in groups by hand, and a group that is skipped leaves its tests silently
# unrun. That is how five update tests stayed dead since 9.53. This runner splits the suite into groups itself,
# runs them one after another, and at the end says which groups ran, which passed, which failed and which never
# ran, and exits non-zero unless every test in check.sh actually reported PASS.
#
#   bash gate.sh           run or resume the whole gate, then print the verdict
#   (also fine: ./gate.sh, if the file kept its executable bit)
#
# It calls check.sh through bash, never through the executable bit: a tree restored from a backup branch comes
# back 644, and a mode bit is not something to depend on for the gate to run at all.
#   ./gate.sh bank.json    same, against a given bank
#
#
# A red is three different things and this runner must not average them:
#   FAIL  tNNN <assertion>   the test ran, and the page disagreed with it.
#   FAIL  tNNN crashed: ...  the harness never got its answer - a cdp timeout, a browser from the previous group
#                            still shedding, or the box out of memory. That is not a failure of the page and it is
#                            not a pass. It is an unanswered question, so the group is re-run; if it crashes again
#                            on the same tree it is unresolved, not green. Never fold a crash into a pass rate: 74
#                            passes and one crash is not 98.7%, it is 74 answered and one unknown.
#   flake                    same tree, same command, opposite verdicts on two runs. Also not a pass: a green
#                            re-run confirms a flake rather than clearing it.
# One test per group by default, on evidence: t320, t380 and t430 each passed alone and failed inside a six-test
# group with different symptoms (a mid-test hang, a page ReferenceError, a missing line). Grouping is not safe
# until that interference is understood, and a gate that fails for a reason nobody can name is worse than a slow
# one. FQ_GROUP_SIZE=6 makes it faster and less trustworthy.
#
# It is safe to run repeatedly: a group that already passed against the same tree is skipped, so a gate cut short
# by a time limit continues where it stopped instead of starting over. Any change to the tree (new commit, new
# dist) wipes the recorded results, so a stale pass can never be reused.
#
# Tunables: FQ_GROUP_SIZE (tests per group, default 1), FQ_GROUP_TIMEOUT (seconds per check.sh call, default 110),
# FQ_GATE_BUDGET (seconds before this run stops between groups, default 0 = no limit),
# FQ_GATE_OUT (where the group logs go, default /tmp/gate).
set -u
cd "$(dirname "$0")"
if [ -n "${1:-}" ]; then BANK=$1; elif [ -f bank.json ]; then BANK=bank.json; else BANK=tests/fixtures/bank-pinned.json; fi
OUT=${FQ_GATE_OUT:-/tmp/gate}
SZ=${FQ_GROUP_SIZE:-1}  # one test per check.sh call by default: see the note below
# A group timeout shorter than a test's own timeout turns a passing test into a TIMEOUT: t548 takes about 130 s
# and t561 about 120 s, so the group cap is 200 s. The 110 s default is what made both look like tests that could
# not run.
TMO=${FQ_GROUP_TIMEOUT:-280}  # 9.72: above t559's own 260 s cap, see the note in check.sh
# 9.72: a box that is already poisoned produces a mysterious timeout forty groups in, and the whole run's numbers
# become worthless (the heartbeat in cdp.js now names that case when it happens). This refuses to start instead.
# The zombie line is a warning, not a refusal, unless it approaches the kernel's own pid ceiling: zombies hold a pid
# slot each and nothing else, and pid_max on this box is 262144, so a few thousand of them are noise while a hundred
# thousand would stop every fork. Memory and /tmp are refusals: those two break a build or a capture silently.
preflight(){
  local z free_mb tmp_mb disk_free pidmax bad=0
  z=$(ps -eo stat= 2>/dev/null | grep -c '^Z')
  free_mb=$(free -m 2>/dev/null | awk '/^Mem:/{print $7}')
  # 9.72: /tmp lives on the root filesystem here, so 'df /tmp' reports the whole disk's usage and not /tmp's. The
  # guard measures /tmp's own size with du and the filesystem's free space separately, because the two failures are
  # different: a full disk corrupts a build, a bloated /tmp is the harness leaving things behind.
  tmp_mb=$(du -sm /tmp 2>/dev/null | awk '{print $1}')
  disk_free=$(df -m /tmp 2>/dev/null | awk 'NR==2{print $4}')
  pidmax=$(cat /proc/sys/kernel/pid_max 2>/dev/null || echo 32768)
  # 9.98: the old ceiling was pid_max/4 = 65,536, which never fires. t559 crashed twice with a cdp timeout on its
  # FIRST call (Emulation.setDeviceMetricsOverride, then Runtime.evaluate) on a box carrying 1,359 and 1,511 zombies
  # while two gate slices ran at once; the same test passes on a clean box (0 zombies), alone and in sequence after
  # t460. So the ceiling is 400: roughly five times a healthy run's preflight count (84 measured) and a third of the
  # lowest count at which a crash was seen. Raise it only with a run that failed at 400 for a reason that was not the
  # box. The gate never kills processes it did not start.
  ZMAX=${FQ_MAX_ZOMBIES:-400}
  [ "${z:-0}" -gt "$ZMAX" ] && { echo "PREFLIGHT FAIL: ${z} zombie processes on this box, ceiling ${ZMAX}. They are browsers whose parent never reaped them, and a gate run here produces numbers rather than results - t559 crashed on its first cdp call at 1,359 zombies. Nothing was measured and this run is red. They are already dead and cannot be reaped by anything here: their parents are gone and this box PID 1 does not reap orphans, so the count only falls on a restart. Re-running will refuse again until then; the gate does not kill processes it did not start."; bad=1; }
  [ "${free_mb:-0}" -lt 300 ] && { echo "PREFLIGHT FAIL: ${free_mb} MB of memory available (floor 300)"; bad=1; }
  [ "${tmp_mb:-0}" -gt 6000 ] && { echo "PREFLIGHT FAIL: /tmp holds ${tmp_mb} MB of leftovers (ceiling 6000)"; bad=1; }
  [ "${disk_free:-0}" -lt 2000 ] && { echo "PREFLIGHT FAIL: ${disk_free} MB free on the filesystem holding /tmp (floor 2000)"; bad=1; }
  # A `want` in check.sh with no file beside it is the worst kind of red: it fails as "<test> failed", which reads
  # like a page defect, when the test was never there. t599 sat in check.sh for an hour that way. The pair travels in
  # one commit, and this is what enforces it - refuse before measuring rather than report a missing module as a FAIL.
  # Three wants are inline checks written into check.sh itself rather than test files: t511 runs js_inventory.py at the
  # repo root, t520 and t546 are greps over src/js. They are named here so that "no file" means "missing file" and not
  # "written differently". Anything else in a want block must have a tests/<name>... file of some kind.
  local inline=" t511 t520 t546 "
  local missing="" t
  for t in $(grep -oE "want t[0-9]+" check.sh 2>/dev/null | sed 's/want //' | sort -u); do
    case "$inline" in *" $t "*) continue;; esac
    compgen -G "tests/$t*" >/dev/null || missing="$missing $t"
  done
  [ -n "$missing" ] && { echo "PREFLIGHT FAIL: check.sh wants$missing but there is no tests/<name>... file in this tree. A want block and its file must be committed together; nothing was measured and this run is red."; bad=1; }
  echo "PREFLIGHT: zombies=$z free=${free_mb}MB tmp=${tmp_mb}MB disk_free=${disk_free}MB pid_max=$pidmax"
  return $bad
}
preflight || { echo "PREFLIGHT: this box is not fit to measure anything; fix it before running the gate"; exit 3; }
# 9.99: a test killed on timeout used to leave its browsers behind. The old line was `timeout $GT bash ./check.sh`,
# and timeout signals only the shell it started: node and every chrome under it were orphaned, their parent never
# reaped them, and this box's PID 1 does not reap either, so each killed test added zombies that never left.
# run_bounded puts the whole job in its own process group and, on timeout, signals the GROUP - TERM first, because
# cdp.js reaps the browsers it started on SIGTERM and that is the only thing that stops them becoming zombies, then
# KILL for anything that ignored it - and waits for the group before the next test starts.
set -m
run_bounded() { # $1 = seconds, $2 = output file, rest = the command
  local secs=$1 out=$2; shift 2
  local pid t=0
  "$@" > "$out" 2>&1 &
  pid=$!
  while kill -0 "$pid" 2>/dev/null; do
    if [ "$t" -ge "$secs" ]; then
      kill -TERM -"$pid" 2>/dev/null || kill -TERM "$pid" 2>/dev/null
      local i=0
      while [ $i -lt 10 ] && kill -0 "$pid" 2>/dev/null; do sleep 1; i=$((i+1)); done
      kill -KILL -"$pid" 2>/dev/null || kill -KILL "$pid" 2>/dev/null
      wait "$pid" 2>/dev/null
      return 124
    fi
    sleep 1; t=$((t+1))
  done
  wait "$pid"
}

mkdir -p "$OUT"

# The stamp is the source tree, not dist: the prepare step rebuilds dist every time, so a dist timestamp would
# make every run look like a new tree and nothing would ever be reused. Any commit, any uncommitted edit to the
# sources, or a different bank file wipes the recorded results.
# 9.65: the stamp has to identify the tree, not just a commit. Two holes are closed here.
# H1: `git diff` sees unstaged changes only, so a staged edit left the stamp still and a cached green survived a
# changed tree. It is `git diff HEAD` now, which covers staged and unstaged alike.
# H5: with no .git (a tree unpacked from a tarball) the stamp used to be "nogit" plus the sha1 of an empty diff, which
# is character-identical for any two trees carrying the same bank. That served 63 cached greens for the wrong tree on
# 2026-12-07. Where there is no commit, the identity is the files: the sha256 of the sorted per-file sha256 list, the
# same list pack_artifact.py ships as ARTIFACT-SHA256.txt.
if HEADREV="$(git rev-parse HEAD 2>/dev/null)"; then
  STAMP="$HEADREV-$(git diff HEAD 2>/dev/null | sha1sum | cut -d' ' -f1)-$(sha1sum "$BANK" 2>/dev/null | cut -d' ' -f1)"
else
  TH="$(python3 - <<'PYTREE'
import hashlib, os, re
SKIP = re.compile(r'(^|/)(dist|node_modules|__pycache__|\.git)(/|$)|\.zip$|\.hex$|fq-bank|final_bank|\.key$|\.DS_Store|(^|/)\.env')
files = []
for root, dirs, fs in os.walk('.'):
    dirs[:] = [d for d in dirs if d not in ('dist', 'node_modules', '__pycache__', '.git')]
    for f in fs:
        q = os.path.relpath(os.path.join(root, f), '.')
        if not SKIP.search(q):
            files.append(q)
files.sort()
h = hashlib.sha256()
for q in files:
    h.update(hashlib.sha256(open(q, 'rb').read()).hexdigest().encode() + b'  ' + q.encode() + b'\n')
print(h.hexdigest()[:32])
PYTREE
)"
  STAMP="nogit-$TH-$(sha1sum "$BANK" 2>/dev/null | cut -d' ' -f1)"
fi
# 1032: THE TRIM IS PART OF THE CACHE KEY. A group is cached by the tree and the bank, so a trimmed run
# (FQ_T583_SIZES=320x568 FQ_T583_COUNT=1, say) passed, wrote its log under the tree's stamp, and then satisfied an
# untrimmed call on the same tree - "G1 cached" for a group that had never run at full size. That is a green on work
# the gate did not do, which is the same fault this morning was spent killing in the tests, one level up. Every
# variable that changes what a group actually runs now enters the stamp, so a trimmed pass can only ever satisfy a
# trimmed call and the untrimmed one re-runs.
# 1119: AND SO IS THE HERMETIC PROOF. A hermetic run on a tree that had already been gated came back "G1 cached" for
# every group - the cached logs were written by an ordinary run, so they carry no selftest line and prove nothing about
# the blocker. The digest caught it ("hermetic: 0 of 95 browser tests printed the selftest line", run 1108, 02:46Z) and
# failed the step rather than let a cached green pass as a hermetic one, which is exactly what that check is for. With
# the flag in the stamp a hermetic run can only ever be satisfied by a hermetic run.
TRIMVARS="FQ_T583_SIZES FQ_T583_COUNT FQ_T583_PLANT FQ_T570_SIZES FQ_T570_COUNT FQ_T570_PLANT FQ_T570_MIN_AIR FQ_GROUP_SIZE FQ_ONLY FQ_PROVE_HERMETIC"
TRIMFP=$(for v in $TRIMVARS; do eval "x=\${$v:-}"; [ -n "$x" ] && printf '%s=%s;' "$v" "$x"; done | sha1sum | cut -c1-8)
[ -n "$TRIMFP" ] && [ "$TRIMFP" != "$(printf '' | sha1sum | cut -c1-8)" ] && STAMP="$STAMP-trim$TRIMFP"
if [ -f "$OUT/stamp" ] && [ "$(cat "$OUT/stamp")" != "$STAMP" ]; then
  rm -f "$OUT"/group*.txt "$OUT"/prep.txt
fi
echo "$STAMP" > "$OUT/stamp"

# every test check.sh knows about, in the order check.sh runs them
# 9.65: [0-9]+ not [0-9]*. The looser pattern matched its own source text ("want t" inside a pattern string) and
# produced a phantom test named "t", which then failed every gate. The bracket after "t" is not a digit.
ALL=$(grep -oE "want t[0-9]+" check.sh | sed 's/want //' | awk '!seen[$0]++')

# FQ_GATE_ONLY="t570 t573" runs just those tests, in their own groups, and still prints the full verdict. It exists
# because the only way to look at one red was to run the whole suite again: the diagnostics below are worth nothing if
# reaching them costs forty minutes.
if [ -n "${FQ_GATE_ONLY:-}" ]; then
  keep=""
  for t in $ALL; do case " $FQ_GATE_ONLY " in *" $t "*) keep="$keep $t";; esac; done
  [ -z "$keep" ] && { echo "FQ_GATE_ONLY=$FQ_GATE_ONLY names no test check.sh knows about"; exit 2; }
  ALL="$keep"
fi
if [ -z "$ALL" ]; then echo "GATE: no tests found in check.sh"; exit 1; fi

okf() { grep -q "^ALL CHECKS PASSED" "$1"; }

# 1114: THE TWO WAYS A LAST LINE IS NOT A VERDICT, kept apart because they send a reader to different places. "No
# verdict anywhere" means the test broke and there is a crash to find. "A verdict, but not last" means the test
# concluded and something else wrote to its stream afterwards - an instrument sharing the channel, which is what t63
# was. This branch used to print the first message for both, so the one red that was an instrument read as a crash that
# did not exist. It now looks for the test's own conclusion anywhere in the log and names the line that followed it.
# A conclusion is the suite's own convention: a summary line ("... ALL PASSED", "... FAILED 3") or a state print
# ({"v":"over",...}). The test's lines arrive here indented by four spaces by the tail below, which is what keeps
# check.sh's own PASS/FAIL lines out of the search.
sayverdict(){ local f="$1" vre='(PASSED|FAILED|"v":"[a-z]+")' last seg
  # The group log holds every test the group ran, so the search is scoped to the LAST failure block in it: everything
  # after the last line check.sh printed for a failed test ("FAIL  <what it was>"). Without that, a group of two tests
  # would be diagnosed from the other one's block.
  seg=$(awk '/^FAIL  /{buf=""} {buf=buf $0 "\n"} END{printf "%s", buf}' "$f")
  last=$(printf '%s\n' "$seg" | grep "test's last line:" | tail -1 | sed "s/^  test's last line: //")
  if printf '%s' "$last" | grep -qE "$vre"; then
    echo "  verdict:   the test reached its own conclusion line, so it concluded something about the page:"
    echo "             ${last:-<nothing>}"
  elif printf '%s\n' "$seg" | grep -qE "^    .*$vre"; then
    echo "  verdict:   the test DID conclude - its conclusion is in the log above - and something wrote after it:"
    echo "             the last line was: ${last:-<nothing>}"
    echo "             that is a second writer on the test's stream, so this red is the instrument, not the page"
  elif printf '%s\n' "$seg" | grep -q "test's last line:"; then
    echo "  verdict:   no conclusion anywhere in the block and the last line is not one - the test died partway"
    echo "             through, so this red is the instrument, not the page"
  else
    echo "  verdict:   the test produced nothing at all. This is the instrument, not the page"
  fi; }

# 0. prepare once: build, bank pin, validators, static checks, and the release build. No tests.
if [ -f "$OUT/prep.txt" ] && okf "$OUT/prep.txt"; then
  echo "PREP   cached (build and static checks already passed for this tree)"
else
  FQ_ONLY="__none__" run_bounded "$TMO" "$OUT/prep.txt" python3 tests/subreap.py bash ./check.sh "$BANK"
  rc=$?
  if [ $rc -eq 124 ]; then echo "PREP   DID NOT FINISH within ${TMO}s"; elif okf "$OUT/prep.txt"; then echo "PREP   passed"; else echo "PREP   FAILED"; grep "^FAIL" "$OUT/prep.txt" | head -5; fi
fi

# 1. the test groups, sized so one check.sh call fits the time a single command is given
n=0
cur=""
# 9.63: wait until the browsers of the previous group are actually gone before starting the next one. This was
# `pkill -f chrome; sleep 1`, and one second was a guess: t559 then failed inside the gate with a 25 s cdp deadline
# on a different trivial call each time (document.getAnimations, querySelectorAll('.splash,.beat'), a wrong() setup)
# while passing standalone in 102 s with the same deadline. A different call failing each run means the box was
# still shedding the previous group's browsers, not that the page was stuck. Poll instead of guessing.
wait_chrome_gone() {
  pkill -f chrome 2>/dev/null; pkill -f "node .*tests/t" 2>/dev/null
  # Only live processes count. This box's PID 1 never reaps, so the process table carries thousands of zombies that
  # still match "chrome": a poll on the name alone can only ever time out, which is what this did for two hours.
  # Zombies are the sandbox's business; we work around them, we do not reap them and we do not touch PID 1.
  # Note that pkill -f matches a full command line, so any shell whose own argv mentions chrome dies with the
  # browsers. That is why this function lives in a script and is not eval'd from a one-liner.
  local i=0
  while [ "$(ps -eo stat=,comm= 2>/dev/null | awk '$1 !~ /^Z/ && $2 ~ /chrome/' | wc -l)" -gt 0 ] && [ $i -lt 8 ]; do
    sleep 0.5; i=$((i+1))
  done
  sleep 0.5   # the profile and the cdp port are released just after the last process exits
}

run_group() { # $1 = group number, $2.. = tests
  local g=$1; shift
  local ids="$*"
  local f="$OUT/group$g.txt"
  if [ -f "$f" ] && okf "$f"; then echo "G$g     cached  ($ids)"; return 0; fi
  # 9.60: a browser left behind by the group before is what ran this box out of process slots at group 36.
  # One cleanup here bounds it, so a gate that starts finishes.
  wait_chrome_gone
  # 9.76: the memory the box has when a group starts. Two browser tests died in the 9.75 passes with the browser's own
  # debugging endpoint gone, and the log could not say whether the box was short of memory at that moment. This line
  # answers that for the next one, so the report carries a cause instead of a guess.
  echo "G$g     mem $(awk '/^MemFree|^MemAvailable/{n=$1;sub(":","",n);printf "%s=%dMB ", n, int($2/1024)}' /proc/meminfo 2>/dev/null)"
  GT="$TMO"; case " $ids " in *" t559 "*) GT=220;; esac  # t559 carries a longer limit: it measures seven screen sizes in one process
  FQ_SKIP_PREP=1 FQ_ONLY="$ids" run_bounded "$GT" "$f" python3 tests/subreap.py bash ./check.sh "$BANK"
  local rc=$?
  if [ $rc -eq 124 ]; then
    if [ $# -gt 1 ]; then
      # a group that ran out of time is split in half and retried, so one slow test cannot hide the rest
      local half=$(( ($# + 1) / 2 ))
      local a=("${@:1:$half}") b=("${@:$((half+1))}")
      n=$((n+1)); run_group $n "${a[@]}"
      n=$((n+1)); run_group $n "${b[@]}"
    else
      echo "G$g     TIMEOUT ($ids) - this test did not run"
      echo "TIMEOUT $ids" >> "$OUT/timedout.txt"
    fi
    return 0
  fi
  if okf "$f"; then echo "G$g     passed  ($ids)"; head -2 "$f" | sed 's/^/    /'; else
    echo "G$g     FAILED  ($ids)"
    grep "^FAIL" "$f" | head -5
    # 1022: A RED THAT NAMES NOTHING COSTS AN HOUR. The group log already holds the test's exit code, whether the test
    # printed a verdict line of its own, and the last of its output; this branch used to print only the ^FAIL lines, so
    # a test that died before printing anything read exactly like a page that disagreed with an assertion. Both of
    # tonight's reds (t570, t573) were unreadable for this reason, and one of them was the harness all along.
    ex=$(grep '^  exit ' "$f" | tail -1 | sed 's/^  exit //')
    if [ -n "$ex" ]; then echo "  exit code: $ex"; else echo "  exit code: NOT RECORDED - check.sh never reached a failure block for this test"; fi
    sayverdict "$f"
    # 10.0: THE FAILING LINE ITSELF, NOT ONLY THE TAIL. The ^FAIL grep above runs on the group log, and a test whose
    # assertions are printed as "FAIL (4) ..." reaches this block with the line already there - but the summary that a
    # reader opens only kept lines indented by four spaces, so a red could arrive with its block and still not its line.
    # The FAIL lines are repeated here with their own label, matched anywhere in the line, and the tail follows.
    echo "  FAIL lines in the log:"
    grep -E "FAIL" "$f" | head -10 | sed 's/^/    /' || true
    echo "  last 14 lines of $f:"
    tail -14 "$f" | sed 's/^/    /'
  fi
}

# A slice budget, so a gate run can stop BETWEEN groups instead of being killed inside one. A killed group leaves
# its browser and its node process behind, and the next test then fails for a reason that has nothing to do with the
# code: t430, t480 and t531 each failed once in sliced runs and passed alone every time. With a budget the run
# stops cleanly and the next call continues from the recorded groups.
BUD=${FQ_GATE_BUDGET:-0}; T0=$SECONDS
for t in $ALL; do
  cur="$cur $t"
  c=$(echo $cur | wc -w)
  if [ "$c" -ge "$SZ" ]; then
    n=$((n+1)); run_group $n $cur; cur=""
    if [ "$BUD" -gt 0 ] && [ $((SECONDS-T0)) -ge "$BUD" ]; then
      echo "GATE: slice budget ${BUD}s reached after G$n; run the gate again to continue"
      exit 0
    fi
  fi
done
[ -n "$cur" ] && { n=$((n+1)); run_group $n $cur; }

# 2. the verdict: every test check.sh knows about must have reported PASS somewhere
ran=""; missing=""; failed=""
for t in $ALL; do
  if grep -qh "^PASS  $t " "$OUT"/group*.txt 2>/dev/null; then ran="$ran $t"
  elif grep -qh "NO OUTPUT: $t " "$OUT"/group*.txt 2>/dev/null; then missing="$missing $t"   # the browser never started: not a result
  elif grep -qh "^FAIL  $t" "$OUT"/group*.txt 2>/dev/null; then failed="$failed $t"
  else missing="$missing $t"; fi
done
echo
echo "GATE SUMMARY  tree $STAMP"
echo "  tests in check.sh : $(echo $ALL | wc -w)"
echo "  reported PASS     : $(echo $ran | wc -w)"
echo "  reported FAIL     : $(echo $failed | wc -w)"
echo "  never ran         : $(echo $missing | wc -w)"
[ -n "$failed" ] && echo "  failed:$failed"
[ -n "$missing" ] && echo "  not run:$missing"
prep_bad=0; okf "$OUT/prep.txt" || prep_bad=1
if [ $prep_bad -eq 0 ] && [ -z "$failed" ] && [ -z "$missing" ]; then
  echo "GATE: PASSED (every test in check.sh ran and passed against this tree)"
  exit 0
fi
echo "GATE: NOT PASSED"
[ $prep_bad -eq 1 ] && echo "  the build or a static check failed, or the prepare step never finished (see $OUT/prep.txt)"
exit 1
