#!/bin/bash
# usage: play_perf.sh <label> <scene-substring> '<json autostart>' '<gesture script file>' ; debug build only.
# Opens a game straight from Home via user://autostart.json, runs a gesture script (bash, uses $ADB), prints a probe summary.
ADB=~/Library/Android/sdk/platform-tools/adb; export ADB
$ADB shell am force-stop com.multiarena.godot; $ADB logcat -c
$ADB shell run-as com.multiarena.godot touch files/perf_on
printf '%s' "$3" > $TMPDIR/autostart.json; $ADB push $TMPDIR/autostart.json /data/local/tmp/autostart.json >/dev/null; $ADB shell run-as com.multiarena.godot cp /data/local/tmp/autostart.json files/autostart.json
$ADB shell monkey -p com.multiarena.godot -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; sleep 16
[ -n "$4" ] && bash "$4"
$ADB logcat -d -s godot | grep "scene=$2" | sed -E 's/.*fps=([0-9.]+).*p50=([0-9.]+).*p95=([0-9.]+).*max=([0-9.]+).*slow>20ms=([0-9]+).*frames=([0-9]+).*tex_mb=([0-9.]+).*draw_calls=([0-9]+).*/\1 \2 \3 \4 \5 \6 \7 \8/' | awk -v L="$1" 'NR>2{f+=$1;n++; if($4>m)m=$4; if($8>d)d=$8; s+=$5; fr+=$6; t=$7; p5+=$3} END{if(n==0){print L": no samples"; exit} printf "%s: sec=%d avgfps=%.1f avg_p95=%.1fms worst=%.0fms slow>20=%d/%d frames peakdc=%d tex=%.0fMB\n",L,n,f/n,p5/n,m,s,fr,d,t}'
