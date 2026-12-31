# Graphics quality (Low / Medium / High)
Only code review plus Medium-quality runs this session. What each Batch A game does by tier today:
- Air Hockey: Low drops the table's ambient shadow, puck trail and sparks; Medium halves sparks; High full.
- Spinner Battle: Low drops the blur copy and ring flashes' sparks; Medium/High full.
- Sword Duel: Low drops the sword trail; sparks scaled by tier (existing code).
- Snake Battle: Low drops the boost glow line, sparkle bursts, boost streak.
No tier changes physics, rules, AI, collision or timing (checked by code review; the engines were not edited). Low and High were **not** run on the emulator and not profiled.
