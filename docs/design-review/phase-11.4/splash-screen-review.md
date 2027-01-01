# Splash screen review

**Before:** lavender system launch frame (about 0.4 s, Pixel launcher transition), about 1.2 s of black while the engine starts, then a crest-only reveal; no loading feedback.

**Changed (in-engine splash, `scenes/splash/splash.gd`):**
- A slim chamfered loading bar appears under the tagline. Its fill is **measured**: the mean of each tracked resource's own `ResourceLoader.load_threaded_get_status` progress (Home scene plus every game thumbnail). The displayed fill follows that value but can never exceed it (tested).
- Label reads LOADING and switches to READY when the measured progress is complete; the bar fades after the reveal.
- No delay was added. The scene still leaves as soon as the reveal (2.2 s) is done and loading has finished; a tap still skips; Reduce Motion still shows the finished logo immediately.
- Crest entrance, glow, spark burst, wordmark wipe and tagline were kept (they were already a single authored moment).

**Observed on the emulator** (4 frames captured at 0.35 s intervals, see `screenshots/after/splash-sequence.png`): on this emulator loading finishes before the wordmark appears, so the bar is shown already full with READY. On slower hardware it will be visibly partial; this was not observed and is not claimed.

**Not fixed: the black gap before the engine draws, and the system launch frame.** Those are produced by Android before Godot runs. Removing them needs the Gradle build path (custom `windowBackground` theme attribute). I tried: the export templates' Gradle wrapper wants to download Gradle 8.14.5 from the network, which is unavailable here, and the cached Gradle 9.x versions do not match the wrapper. The experiment was fully reverted (`export_presets.cfg` restored, `android/` folder removed). Remaining options: run the experiment on a machine with network access, or accept the gap. Documented in `known-limitations.md`.
