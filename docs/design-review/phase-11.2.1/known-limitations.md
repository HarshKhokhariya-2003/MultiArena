# Known limitations after Phase 11.2.1

Verification gaps
- No physical Android device, no iOS run of any kind, no hardware multi-touch test.
- Audio never heard. Emulator recordings have no audio.
- Performance numbers are emulator-only (GL translator), one session per build, Medium quality only.
- Low / High graphics settings were not profiled; the shell and games still follow them for effects only.

Visual
- Android 12+ shows a pale OS launch window before the in-app splash. The fix is a custom Android build template (theme with `windowSplashScreenBackground` and `windowBackground` set to #101827); not done because it changes the build pipeline.
- Sumo: all six wrestlers share one body and skin colour; one expression per animation; fall animation from behind is hard to read (it is brief); small white eye sliver at the head edge in right-facing views.
- Pool: the cue is a straight sprite with no wobble; ball spin from cue-ball english changes the roll via physics but no extra visual hint such as a chalk or skid mark; balls use one soft highlight.
- Ping Pong: paddle rubber texture and net are plain at game scale.
- Thumbnails: Barrier Battle, Naval Battle, Quick Tap are weaker; the six 3D thumbnails differ in style from the vector ones.
- Home: moderately empty band on very tall screens; setup rows share one weight.

Performance
- Home and collection about 50 to 55 fps on the emulator while animating or scrolling; collection has one-off spikes over 100 ms when thumbnails first upload.
- Texture memory peaks near 100 to 140 MB on the emulator; thumbnails (27 at 640x480) are the largest share and could be smaller or loaded lazily.
- Chess (not redesigned yet) runs at 17 fps with 446 draw calls on the emulator. Other games not yet redesigned are likely to have similar draw-call problems.

Build / platform
- iOS simulator build cannot be made with the stock Godot 4.8 template (x86_64-only simulator slice, missing AccessKit symbols).
- iOS signing needs a real Apple team ID; the preset still holds a placeholder.
- Android is a debug build only.

Process
- Reference sites in the Phase 11.2 brief could not be opened; no reference analysis exists.
- Nothing is committed or pushed, by instruction.
