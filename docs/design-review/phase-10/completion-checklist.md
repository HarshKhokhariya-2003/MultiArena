# Phase 10 — completion checklist

Legend: ✅ done and verified · 🟡 done, partly verified · ❌ not done

## Pool
- ✅ Physics with spin, friction, jaws, no tunnelling (tests)
- ✅ 8-ball and 9-ball rules as separate modules; break, groups, called 8, ball-in-hand, push-out, three-foul (tests; 🟡 on device: only 8-ball break and AI reply seen)
- ✅ Aiming: drag, fine nudge, aim lock, zoom, spin dial, power pull-back, physics aim guide (4 assist levels)
- ✅ Five AI levels, bounded and cancellable
- ✅ Six table themes, eight cues, numbered rotating balls
- ✅ 12 sounds, intensity scaled
- ✅ Setup options, save / restore, stats, result sheets
- ❌ Perspective camera, shot-following camera
- 🟡 Visual polish: pocket wedges and name truncation noted, not fixed; only classic table seen on device

## Mini Golf
- ✅ Physics: 8 surfaces, slopes, ramps and launches, wall heights, windmills / sliders / gates / bumpers / blocks, timed water, bridges, cup capture and lip-out
- ✅ 48 holes in 8 courses, data driven, validator, geodesic reachability, all 48 solved by the real-physics AI search
- ✅ Stroke Play, Match Play with early decision, sudden-death playoff (≤ 3), penalties, pick-up limit, scoring terms
- ✅ Five AI levels
- ✅ Course select with real previews, best score and completions, HUD, scorecard, 12 balls, 6 putters, drag and slider controls, assist levels, zoom
- ✅ Save / restore, progress, stats, 13 sounds
- 🟡 Emulator coverage: see testing report (no water drop, match play, slider or 2-player run)
- ❌ Platforms that carry the ball; course unlock gating (all courses open); hole fly-over preview; ball spin

## Shared
- ✅ Registry: 16 playable games; tests updated
- ✅ tsc, ESLint, Jest all green; Android debug and iOS simulator builds succeed (incremental)
- ✅ Docs, licence report (all assets original / synthesised)
- 🟡 Performance: simulation costs measured on desktop, emulator frame times measured on a debug build; no device FPS
- 🟡 Recordings captured but not watched
- ❌ Physical-device testing, Android release build
