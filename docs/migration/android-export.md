# Android export (Godot 4.8-stable)

Verified on this Mac:
* Godot 4.8.stable.official installed with `brew install --cask godot` (binary linked at `/opt/homebrew/bin/godot`).
* Export templates 4.8.stable downloaded from the official GitHub release and unpacked into `~/Library/Application Support/Godot/export_templates/4.8.stable`.
* Android SDK: added `cmdline-tools/latest` and `build-tools;36.1.0` (Godot 4.8 asks for it). JDK 17 present. A debug keystore was created at `~/.android/debug.keystore` (standard debug alias; not a release key).
* Editor settings written to `~/Library/Application Support/Godot/editor_settings-4.8.tres`.
* Preset `Android` in `multiarena-godot/export_presets.cfg`: package `com.multiarena.godot`, arm64-v8a plus x86_64 (emulator), non-Gradle export, signed with the debug key.

Result: `godot --headless --path multiarena-godot --export-debug "Android" builds/MultiArena-debug.apk` produced a 54 MB APK. It installed on the Pixel_9_Pro emulator next to the React Native app and launched; the screenshot shows the Godot scene (Stage A smoke scene) rendering. The `MULTIARENA_BOOT` log line was not captured from logcat.

Not done: release AAB (needs a release keystore and Gradle build; no credentials were created), min/target SDK overrides (need the Gradle build template), physical device, and startup/FPS measurements.
