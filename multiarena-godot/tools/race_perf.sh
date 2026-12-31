#!/bin/bash
# usage: race_perf.sh <label> ; assumes the app is on the Racing Cars setup screen. Turns auto-accelerate on, starts, steers for ~13 s, prints the probe summary.
ADB=~/Library/Android/sdk/platform-tools/adb
$ADB logcat -c
$ADB shell input tap 600 1993; sleep 0.5; $ADB shell input tap 640 2692; sleep 7
for i in 1 2 3 4 5 6 7 8 9 10; do $ADB shell input swipe 154 2589 154 2589 700; $ADB shell input swipe 416 2589 416 2589 500; done
$ADB logcat -d -s godot | grep "scene=racing" | sed -E 's/.*fps=([0-9.]+).*p50=([0-9.]+).*p95=([0-9.]+).*max=([0-9.]+).*slow>20ms=([0-9]+).*frames=([0-9]+).*tex_mb=([0-9.]+).*draw_calls=([0-9]+).*/\1 \2 \3 \4 \5 \6 \7 \8/' | awk -v L="$1" 'NR>2{f+=$1;n++; if($4>m)m=$4; if($8>d)d=$8; s+=$5; fr+=$6; t=$7; p5+=$3} END{printf "%s: sec=%d avgfps=%.1f avg_p95=%.1fms worst=%.0fms slow>20=%d/%d frames peakdc=%d tex=%.0fMB\n",L,n,f/n,p5/n,m,s,fr,d,t}'
