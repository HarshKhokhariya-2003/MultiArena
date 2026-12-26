# Known limitations (as of Stage C)
* iOS: simulator build impossible with the stock 4.8 templates; only an unsigned device build compiles. Nothing iOS has been run.
* No physical device was used. Two-finger input is covered by synthetic events in headless tests and by single `adb input tap` presses on an emulator.
* Audio: the sounds are the old synthesised WAVs copied from the React Native app. Nothing was listened to here. Replacing "robotic" sounds is planned for Stage D.
* No game is playable in Godot yet; all 27 are `godot_ready: false`.
* Profile, Statistics, match-history and tournament screens from the React Native app are not rebuilt.
* The developer harness is debug-only and is the only user of GameBase so far, so GameBase has not yet been shaped by a real game.
* No performance measurements have been taken.
