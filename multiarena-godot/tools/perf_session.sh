#!/bin/bash
# Drives a fixed emulator session (home -> collection -> three benchmark games, with restarts) and saves PERF lines from logcat.
# Needs the debug APK installed and user://perf_on present. Usage: tools/perf_session.sh <out.log>
A=~/Library/Android/sdk/platform-tools/adb
OUT=${1:-/tmp/perf.log}
tap(){ $A shell input tap $1 $2; sleep ${3:-2.5}; }
back(){ $A shell input keyevent KEYCODE_BACK; sleep 1.2; }
leave(){ back; tap 863 1493 0.8; tap 863 1493 2.5; }       # pause -> EXIT twice
relaunch(){ $A shell am force-stop com.multiarena.godot; $A shell monkey -p com.multiarena.godot -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; sleep 12; }
$A shell run-as com.multiarena.godot touch files/perf_on
$A logcat -c
$A shell am force-stop com.multiarena.godot
$A shell monkey -p com.multiarena.godot -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1
sleep 12                     # splash + home
tap 932 2706 6               # ALL GAMES -> collection (idle 6 s)
$A shell input swipe 640 2200 640 900 400; sleep 2; for k in 1 2 3; do $A shell input swipe 640 700 640 2400 150; sleep 0.6; done; sleep 2   # scroll back to top
$A shell input tap 344 755; sleep 3; $A shell input tap 640 2692; sleep 20     # Ping Pong match
back; tap 418 1493 6          # restart (needs tap twice)
tap 418 1493 8
leave; sleep 2; relaunch; tap 932 2706 2.5
$A shell input tap 927 2442; sleep 3; $A shell input tap 640 2692; sleep 4   # Sumo
$A shell input swipe 300 2300 420 1950 4000; $A shell input tap 800 2300; sleep 12
leave; sleep 2; relaunch; tap 932 2706 2.5
$A shell input tap 920 1255; sleep 3; $A shell input tap 640 2692; sleep 4    # Pool
$A shell input tap 1037 2560; sleep 8
back; tap 418 1493 6; tap 418 1493 8
leave; sleep 2
$A shell dumpsys meminfo com.multiarena.godot > ${OUT%.log}-meminfo.txt
$A shell top -b -n 1 -m 12 > ${OUT%.log}-top.txt
$A logcat -d -s godot | grep PERF > $OUT
wc -l $OUT
