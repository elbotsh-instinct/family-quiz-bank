#!/bin/bash
# Shoot every screen, theme and viewport, then check the run against a manifest.
#
#   bash tests/gate-shots.sh [build/index.html] [outdir]
#   python3 tests/shots-sums.py check tests/shots-baseline.sha256 /tmp/fq-shots
#
# Coverage: 20 screens (16 normal + 4 modals) x 7 themes x 4 viewports = 560 shots.
# Needs google-chrome, node 22 (built-in fetch and WebSocket), and python3 with Pillow for pdiff.py.
# Run it from a clean clone; it writes only into outdir (default /tmp/fq-shots).
set -e
ROOT=$(cd "$(dirname "$0")/.." && pwd)
B=${1:-$ROOT/dist/index.html}
O=${2:-/tmp/fq-shots}
case "$B" in /*) ;; *) B="$ROOT/$B" ;; esac
cd "$ROOT/tests"
for vp in phone phone360 tablet tv; do
  for th in warm,tiles lantern,matte emerald,majlis neon; do
    node shots.js "$B" "$O" "$vp" "$th" | tail -1
  done
done
echo "shots: $(ls "$O" | grep -c '\.png$')"
