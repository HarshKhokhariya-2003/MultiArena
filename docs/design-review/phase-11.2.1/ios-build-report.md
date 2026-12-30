# iOS build report

What was actually run (Xcode 26.6, Godot 4.8 iOS templates installed):
1. `godot --headless --export-debug iOS builds/ios/MultiArena.xcodeproj` generated the Xcode project (`builds/ios/`, git-ignored). The same command then tried to archive and stopped at signing, which is expected without a team.
2. **Device build (arm64), unsigned: `xcodebuild -sdk iphoneos CODE_SIGNING_ALLOWED=NO` finished with BUILD SUCCEEDED** (app bundle 97 MB debug). Bundle id `com.multiarena.godot` (unchanged), launch storyboard present, `AppIcon60x60@2x`, iPad icon and `Assets.car` generated.
3. The generated `Icon-1024.png` was viewed and is the new crest, 1024x1024, opaque.
4. **Simulator build failed**: the stock Godot 4.8 iOS template ships its simulator library for x86_64 only. Building arm64 fails at link (`_main` undefined); building x86_64 fails on missing AccessKit symbols. This is a template limitation, not something in the project.

Wiring: the export preset's `icons/icon_1024x1024` points at the new `assets/icons/app_icon.png`; Godot generates the other sizes. A full iOS icon set is also kept in `assets/brand/ios/` for manual use.

Not done / blockers needing you:
- Running the app on a simulator or device: needs either a Godot iOS template with an arm64 simulator slice, or a device plus an Apple developer team ID (the preset still has the placeholder `AAAAAAAAAA`) and a provisioning profile.
- Safe-area behaviour on iOS is implemented through the same `DisplayServer.get_display_safe_area()` code but was not seen on an iOS screen.
- iOS is therefore **built but not run**; nothing about iOS appearance or behaviour is verified.
