#!/bin/bash
# usage: allshots2.sh index.html outdir themes   (themes comma list; run in groups to stay under 120 s)
cd /tmp/w; pkill -f chrome; sleep 1
for vp in phone tablet tv; do node shots.js "$1" "$2" $vp "$3" > /tmp/w/shots_$vp.log 2>&1 & done
wait
cat /tmp/w/shots_*.log | grep -v "^done"; ls "$2" | wc -l
