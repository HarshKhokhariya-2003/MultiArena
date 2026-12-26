# Phase 11 — reference analysis (Memory Match, Rock Paper Scissors, Quick Tap)

## What could and could not be studied

The brief asks for gameplay-video analysis with exact URLs and timestamps. **No video was watched for this phase.** This environment cannot decode MP4 (no ffmpeg, no yt-dlp, AVFoundation refuses the file) and the YouTube search-result pages cannot be opened, so no individual video could be selected, and no timestamps exist. Nothing below is claimed as an observation of a specific video. The references that were accessible were the store listing text and my own knowledge of the genre's conventions; both are listed as such.

| Reference given | Status |
| --- | --- |
| Direct MP4 `play-games.googleusercontent.com/.../1J5rQZ5QFTc.mp4` | Not decodable here (same as Phases 8.3 and 10). Not watched. |
| Play Store listing for the main reference app | Only the text/screenshot descriptions were available; no frames inspected. |
| All YouTube search-result URLs (memory match, rock paper scissors, reaction speed) | Search pages cannot be opened; no actual video chosen. No URL or timestamp is recorded because none was used. |

## Design direction used instead

These are design decisions made from genre conventions and the app's existing committed style (flat, outlined, sticker-like art on a dark purple UI; see Phases 8.1–10), not observations of the videos.

**Memory Match.** Physical cards on a tabletop: thick rounded border, a visible slab of card thickness, a contact shadow that grows when the card lifts, flip by horizontal squash with the face swapped at the 90-degree midpoint (so text and art are never mirrored), matched pairs pulse and settle lowered. Faces are drawn as bold, outlined silhouettes so each identity differs by shape and pattern, not only colour. The board takes the whole width; the HUD is one compact row.

**Rock Paper Scissors.** The hands are the focus: large, layered, shaded hands that pump to a three-beat rhythm, then snap into their poses together. A neutral "locked" indicator is the only thing shown before the reveal, so nothing leaks. Two-player play defaults to private turns with a hide-everything pass screen; opposing-sides play is optional and rotates the top player's controls. The outcome is shown with a short symbolic impact and a verb line ("Paper covers Rock"), never anything graphic.

**Quick Tap.** The signal must be unmissable and cannot depend on colour or on a decorative animation: WAIT is an amber ring, GO is a different shape (filled disc with an arrow/burst) in green on a neutral disc so no theme can hide it, and it appears on the very next frame. Big pads with a pressed state; the opponent half is rotated for the top player. Environments only change the backdrop.

## Limitations

* Any "comparable to the reference" statement in later reports means comparable to these design goals, not to a verified viewing of the reference app.
* Reaction-time accuracy is limited by display refresh, touch sampling and JavaScript scheduling; see `quick-tap/timing-report.md`.
