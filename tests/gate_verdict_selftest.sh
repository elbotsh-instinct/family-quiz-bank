#!/bin/sh
# The gate's verdict classifier, tested against the shapes that actually reached it. It runs the real sayverdict() out
# of gate.sh, not a copy of it, so the messages a red prints are the messages this file proves.
# Six cases: a test that concluded normally; a test that concluded and had something written after it (t63 in CI, the
# line that started this); a test that died partway; a test that produced nothing; and two groups of two, which is
# where a classifier reading the whole group log instead of the last failure block diagnoses the wrong test.
set -u
here=$(cd "$(dirname "$0")/.." && pwd)
eval "$(sed -n '/^sayverdict(){/,/^  fi; }/p' "$here/gate.sh")" || exit 1
d=$(mktemp -d) || exit 1
trap 'rm -rf "$d"' EXIT
n=0; bad=0
case6() { # $1 = expected substring, $2 = fixture text
  n=$((n+1)); printf '%s\n' "$2" > "$d/case$n.txt"
  got=$(sayverdict "$d/case$n.txt" | tr '\n' ' ' | tr -s ' ')
  case "$got" in *"$1"*) printf 'ok   case %d: %s\n' "$n" "$1";; *) bad=$((bad+1)); printf 'FAIL case %d: wanted %s\n  got: %s\n' "$n" "$1" "$got";; esac
}
case6 "reached its own conclusion line" 'G5     FAILED  (t340)
FAIL  t340 name
  exit code: 0
  test'"'"'s last line: NAME ALL PASSED'
case6 "DID conclude" 'G1     FAILED  (t63)
FAIL  t63 full game
  exit code: 0
  test'"'"'s last line: bank intercept: 1 request(s) served from /x/dist/bank.json
  last 14 lines of /tmp/gate/group1.txt:
      EXIT 0
    end 42 {"v":"over","sc":[316,0],"chal":null,"cp":null,"turn":1,"log":42,"e":""} over 316-0 done 21,21
    bank intercept: 1 request(s) served from /x/dist/bank.json'
case6 "the last line was: bank intercept: 1 request(s) served from /x/dist/bank.json" 'G1     FAILED  (t63)
FAIL  t63 full game
  test'"'"'s last line: bank intercept: 1 request(s) served from /x/dist/bank.json
      EXIT 0
    end 42 {"v":"over","sc":[316,0],"e":""} done 21,21'
case6 "died partway" 'G5     FAILED  (t340)
FAIL  t340 name
  exit code: 1
  test'"'"'s last line: Error: no chrome found: set CHROME_BIN to the browser binary'
case6 "produced nothing at all" 'G7     FAILED  (t999)'
case6 "died partway" 'FAIL  t100 first
  exit code: 0
  test'"'"'s last line: THING ALL PASSED
FAIL  t101 second
  exit code: 1
  test'"'"'s last line: Error: boom'
case6 "reached its own conclusion line" 'FAIL  t100 first
  exit code: 1
  test'"'"'s last line: Error: boom
FAIL  t101 second
  exit code: 0
  test'"'"'s last line: OTHER ALL PASSED'
[ $bad -eq 0 ] && echo "GATE VERDICT SELFTEST PASSED ($n cases)" || { echo "GATE VERDICT SELFTEST FAILED ($bad of $n)"; exit 1; }
