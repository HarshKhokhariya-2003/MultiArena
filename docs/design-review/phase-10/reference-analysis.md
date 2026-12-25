# Phase 10 — reference analysis

## What was and was not available

* **No video was watched.** This environment cannot decode MP4/WebM (AVFoundation refuses the files, there is no `ffmpeg` / `yt-dlp`, and YouTube search pages cannot be opened). Nothing in this phase claims to be based on viewing gameplay footage.
* The reference app named in the brief ("2 Player Games: the Challenge") and the game-specific search pages were therefore **not** used as footage. Design decisions were taken from the written Phase 10 specification, from the screenshots supplied in earlier phases (Phase 8.3), and from general knowledge of how pool and miniature golf work.
* The reference material in `docs/design-reference/` is git-ignored and was never copied into the app. All art is procedural and original (see `asset-license-report.md`).

## Pool Billiards — what the spec asked for and how it was met

| Spec point | Decision |
| --- | --- |
| Realistic physics | Own rigid-body simulator (`PoolPhysics.ts`): sliding → rolling cloth friction, ball–ball impulse with friction throw, cushion restitution with side-spin exchange, jaw circles, capture pockets, adaptive sub-stepping (≤ 0.4 R per sub-step). |
| 8-ball and 9-ball | Two independent rule modules (`rules/EightBallRules.ts`, `rules/NineBallRules.ts`) behind one `resolveShot`. |
| Table / balls / cues | Six table themes, eight cues, numbered shader-rendered balls that rotate with the real angular velocity. |
| AI | Five levels (`PoolAI.ts`), same physics and rules, bounded and cancellable. |

## Mini Golf — what the spec asked for and how it was met

| Spec point | Decision |
| --- | --- |
| 2.5-D physics | Planar rolling with surface friction, slope acceleration, ramps that climb to level 1 or launch the ball (gravity + landing), wall height checks, hole capture with lip-out. |
| Course system | Data-driven `HoleDef` records; `CourseValidator` + `NavField` (geodesic distance field) check every hole. |
| 8 courses × 6 holes | Garden Meadows, Pine Forest, Tropical Island, Desert Canyon, Snow Valley, Ancient Temple, Neon City, Sky Islands (48 holes). |
| AI | Five levels using candidate angle × power search on the real simulator, Expert adds a two-stroke look-ahead. |

## Things deliberately not done

* Perspective camera and shot-following camera for Pool (top-down plus aim-zoom only).
* Carrying "moving platforms" in Mini Golf (sliders, gates, windmills, bumpers and timed bridges exist; platforms that carry the ball do not).
* Course "unlock" gating — every course is open; progress (best score, completions, per-hole best) is tracked.
