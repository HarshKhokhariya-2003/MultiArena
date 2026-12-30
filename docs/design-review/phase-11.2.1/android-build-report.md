# Android build report

- Godot 4.8-stable, Compatibility renderer, debug export with `tools/deploy.sh` (package `com.multiarena.godot`, production id untouched).
- Built and installed on the emulator (Pixel_9_Pro AVD, cold boot) repeatedly during this phase; every install reported success and the app launched.
- Adaptive icon (new crest) shows in the launcher on the emulator.
- Known defect: Android 12+ shows a pale OS launch window for about a second before the in-app splash (see known-limitations).
- Tested only on the emulator. No physical Android device, no release build, no signing, no Play pre-launch checks.
