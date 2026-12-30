# Audio review (Phase 11.2.1)

**I could not listen to any audio.** This environment has no way to play or capture sound, and the emulator recordings (`adb screenrecord`) were made without audio. Everything below is a numeric and architectural review plus the changes it led to. Sound quality is NOT verified by ear. Please listen on a device.

## Architecture (checked in `autoload/audio_manager.gd`)
Buses Music / UI / Gameplay / Ambience under Master, a pool of 14 players, at most 3 copies of one sound, 35 ms minimum gap, pitch variation per call, packs loaded per game. The Sound switch mutes UI, Gameplay and Ambience; Music has its own switch. The Sound/Vibration switches in Settings and in the pause menu were exercised on the emulator (toggling changed the switch state and persisted after restart); the audible effect was not heard.

## Measured properties (44.1 kHz mono 16-bit WAV, spectral centroid via FFT)
Problems found in the earlier set:
- `sumoBattle/charge` (centroid 7.0 kHz) and `sumoBattle/guard` (7.9 kHz): hissy, harsh noise bursts.
- `pingPong/serve` (7.1 kHz): hissy.
- Pool had only 3 ball clicks, 2 cushions, 1 cue sound, recorded at 22.05 kHz, so repetition and a dull top end.
- Sumo had a single footstep sample, and no victory sound.

## Changes (all original, synthesised by `tools/audio/make_benchmark_audio.py`, no samples)
| Sound | Now | Design |
|---|---|---|
| sumoBattle/charge | centroid 1.2 kHz | breathy band-passed whoosh swelling then falling, plus a low huff |
| sumoBattle/guard | 1.2 kHz | low thud (170 to 70 Hz), cloth-slap noise, light rustle |
| sumoBattle/step, step2, step3 | about 275 Hz | three soft low thumps, picked at random |
| sumoBattle/win | 0.47 kHz | two taiko-style hits and a short bell, played when a round is won |
| pingPong/serve | 4.7 kHz | table bounce "tock" then a paddle tick 170 ms later |
| pool/ballD, ballE | 3.1 to 3.7 kHz | two more clack variants (five now) |
| pool/cushionC | 0.35 kHz | third cushion thud (three now) |
| pool/cue2 | 0.54 kHz | second cue strike, chosen at random with the old one |

Volume and pitch variation come from the existing `Audio.play(..., volume_db, pitch_variance)` calls: pool ball and cushion volume follow impact speed; pool plays at most a few sounds per frame (`_sounds_left`).

## Not done
- No listening test, so "robotic", "harsh" and "repetitive" are judged only from spectra and variant counts.
- Footstep timing against the animation uses the engine's existing step distance, not the new walk frames.
- Ping Pong already had three paddle hits, wall bounce and a score sound; they were left unchanged.
