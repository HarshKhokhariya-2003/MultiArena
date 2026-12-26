# Quick Tap — timing architecture and limits

* One time domain: `performance.now()` (`ReactionTimer.ts`).
* GO is stamped inside the animation-frame callback that paints the GO frame, not when React re-renders. Sound (`qtGo`, only in audio mode) is played after that paint.
* Touch time comes from the platform event timestamp converted to the same domain with a runtime-calibrated offset (the minimum observed `now - eventTimestamp`), falling back to `performance.now()` at handler entry. The touch handler writes to the engine only; React state is updated afterwards.
* Rules: a touch already down when GO appears never counts (a new touch is required); reactions under 80 ms count as anticipation, i.e. a false start; each touch id belongs to the zone it started in; duplicate events for one id are ignored; cancelled touches are dropped. Ties inside 8 ms (about half a frame) replay by default. False-start rules: lose, penalty, or replay (three replays forfeit).
* Pause, background or exit during a round voids it; the round restarts with a new random delay and is never recorded.
* Records are per signal type (visual vs audio) and never compared across them.

**Accuracy limits.** Display refresh (16.7 ms at 60 Hz), touch sampling and JavaScript scheduling bound the precision, and display and touch latency cannot be measured in software. The numbers are for gameplay, not laboratory measurement, and the 8 ms tolerance is a design value, not a measured uncertainty. The AI delay ranges (beginner 650–1000 ms to expert 160–300 ms) are tuning values, not human-reaction classifications. Not measured: end-to-end photon latency, and nothing was measured on a physical device.
