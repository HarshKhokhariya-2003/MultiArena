#!/bin/bash
# usage: gameperf.sh <scene-prefix> <tile-x> <tile-y> [secs]   (no screen recording running -> clean numbers)
ADB=~/Library/Android/sdk/platform-tools/adb
$ADB shell am force-stop com.multiarena.godot; $ADB logcat -c
$ADB shell monkey -p com.multiarena.godot -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; sleep 12
$ADB shell input tap 932 2706; sleep 3; [ -n "$SCROLL" ] && { $ADB shell input swipe 600 2300 600 700 400; sleep 1; }; $ADB shell input tap $2 $3; sleep 2.5; $ADB shell input tap 640 2692; sleep 6
for i in 1 2 3 4 5 6; do $ADB shell input swipe 300 2500 560 2250 700; $ADB shell input tap 1000 2500; $ADB shell input swipe 600 2300 300 2000 600; done
$ADB logcat -d -s godot | grep "scene=$1" | sed -E 's/.*fps=([0-9.]+).*p50=([0-9.]+).*p95=([0-9.]+).*max=([0-9.]+).*slow>20ms=([0-9]+).*frames=([0-9]+).*tex_mb=([0-9.]+).*draw_calls=([0-9]+).*/\1 \2 \3 \4 \5 \6 \7 \8/' | awk -v L="$1" 'NR>2{f+=$1;n++; if($4>m)m=$4; if($8>d)d=$8; s+=$5; fr+=$6; t=$7; p5+=$3} END{printf "%s: sec=%d avgfps=%.1f avg_p95=%.1fms worst=%.0fms slow>20=%d/%d frames peakdc=%d tex=%.0fMB\n",L,n,f/n,p5/n,m,s,fr,d,t}'
