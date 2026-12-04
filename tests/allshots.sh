#!/bin/bash
# usage: allshots.sh index.html outdir   (all screens x 7 themes x phone/tablet/tv)
cd /tmp/w; pkill -f chrome; sleep 1
for vp in phone tablet tv; do node shots.js "$1" "$2" $vp > /tmp/w/shots_$vp.log 2>&1 & done
wait
cat /tmp/w/shots_*.log | grep -v "^done" ; ls "$2" | wc -l
