#!/bin/bash
# t577: the startup sweep deletes abandoned browser profiles and nothing else.
#
# What this proves: given a root directory, sweep-profiles.sh removes the fq-chrome-* directories older than the
# threshold, keeps the ones inside it (a live browser is inside it), and never touches a directory or a file that is not
# named fq-chrome-*. It proves nothing about whether a real browser is running: it works on mtimes, which is why the
# threshold is an hour and not a minute. It also cannot prove the sweep runs at startup - that is check.sh's call, and
# the line it prints appears in every gate log.
#
# Two mutations must turn this red, and both were run:
#   1. sweep everything, ignoring the age: the fresh directory is deleted and the "kept" assertion fails.
#   2. sweep nothing (the find removed): the old directory survives and the "removed" assertion fails.
#
#   bash t577-sweep.sh            # SWEEP=<path> points it at a mutated copy, which is how the two mutations are checked
set -u
HERE=$(cd "$(dirname "$0")" && pwd)
SWEEP=${SWEEP:-$HERE/sweep-profiles.sh}
R=$(mktemp -d /tmp/fq-sweep-test-XXXXXX)
trap 'rm -rf "$R"' EXIT
mkdir -p "$R/fq-chrome-old" "$R/fq-chrome-new" "$R/not-ours-old"
touch "$R/fq-chrome-old-file"
# two hours ago, so it is outside a 60 minute threshold whatever the clock says; the fresh ones stay at now
touch -d '2 hours ago' "$R/fq-chrome-old" "$R/not-ours-old" "$R/fq-chrome-old-file"
P=0; F=0
say(){ if [ "$1" = ok ]; then P=$((P+1)); echo "PASS  $2"; else F=$((F+1)); echo "FAIL  $2"; fi; }
out=$(bash "$SWEEP" "$R" 60 2>&1); rc=$?
[ "$rc" -eq 0 ] && say ok "the sweep exits 0 on a normal root" || say no "the sweep exited $rc: $out"
[ -d "$R/fq-chrome-old" ] && say no "an fq-chrome-* directory two hours old is still there (the sweep did nothing)" || say ok "an fq-chrome-* directory two hours old is gone"
[ -d "$R/fq-chrome-new" ] && say ok "an fq-chrome-* directory created just now is kept (a live browser is inside the threshold)" || say no "a fresh fq-chrome-* directory was deleted, so the sweep would kill a browser that is still starting"
[ -d "$R/not-ours-old" ] && say ok "a directory that is not fq-chrome-* is kept even when it is old" || say no "the sweep deleted a directory it does not own"
[ -f "$R/fq-chrome-old-file" ] && say ok "a plain file named fq-chrome-* is kept: the sweep only removes directories" || say no "the sweep deleted a file, not a profile directory"
echo "$out" | grep -q "removed 1 older than 60m" && say ok "the sweep reports what it removed: $(echo "$out" | sed 's/^sweep: //')" || say no "the sweep did not report removing exactly one directory: $out"
echo "---"
if [ "$F" -eq 0 ]; then echo "SWEEP PASSED ($P assertions)"; exit 0; else echo "SWEEP FAILED ($F of $((P+F)))"; exit 1; fi
