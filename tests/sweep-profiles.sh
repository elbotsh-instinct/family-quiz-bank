#!/bin/bash
# sweep-profiles.sh - delete the browser profile directories the harness abandoned.
#
# Why this exists: check.sh kills node with pkill and a timeout, and a SIGTERM does not run a Node exit handler, so the
# runs that get killed by the signal leave their profile directory behind. cdp.js deletes its own profile on every path
# it controls; this covers the paths it does not. Measured on 2026-12-08 after a full gate plus two t575 runs: 14
# directories, 15 MB, all dated inside those runs. Self-healing at startup is the right shape, because the kill path
# will always exist and a cleanup that depends on the killed process running code cannot be complete.
#
#   bash sweep-profiles.sh [root] [minutes]
#
# root defaults to $TMPDIR or /tmp, minutes to 60. Only directories named fq-chrome-* are touched, only those whose
# mtime is older than the threshold, and only one level deep: a live browser is never inside the threshold, and nothing
# that is not ours is ever considered.
set -u
ROOT=${1:-${TMPDIR:-/tmp}}
MINS=${2:-60}
[ -d "$ROOT" ] || { echo "sweep: no such root: $ROOT"; exit 1; }
case "$MINS" in ''|*[!0-9]*) echo "sweep: minutes must be a whole number, got '$MINS'"; exit 1;; esac
before=$(find "$ROOT" -maxdepth 1 -type d -name 'fq-chrome-*' 2>/dev/null | wc -l)
find "$ROOT" -maxdepth 1 -type d -name 'fq-chrome-*' -mmin +"$MINS" -exec rm -rf {} + 2>/dev/null
after=$(find "$ROOT" -maxdepth 1 -type d -name 'fq-chrome-*' 2>/dev/null | wc -l)
echo "sweep: $ROOT: $before fq-chrome-* before, $after after, removed $((before-after)) older than ${MINS}m"
