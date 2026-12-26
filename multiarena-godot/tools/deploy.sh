#!/bin/bash
# Export the debug APK, install it (retrying while adb re-authorises), launch it. Usage: tools/deploy.sh
cd "$(dirname "$0")/.."
A=~/Library/Android/sdk/platform-tools/adb
godot --headless --path . --export-debug "Android" builds/MultiArena-debug.apk 2>&1 | grep -E "^ERROR" | head -3
for i in 1 2 3 4 5 6; do
  out=$($A install -r builds/MultiArena-debug.apk 2>&1 | tail -1)
  echo "$out"; echo "$out" | grep -q "Success\|complete" && break; sleep 4
done
$A shell am force-stop com.multiarena.godot; $A logcat -c
$A shell monkey -p com.multiarena.godot -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1
