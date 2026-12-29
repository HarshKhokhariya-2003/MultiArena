class_name QtConfig
extends RefCounted
## Quick Tap constants: modes, timing rules, computer profiles and stage looks. Times are milliseconds.

const MODES := ["duel", "speed", "target", "color", "precision"]
const MODE_NAMES := {"duel": "Reaction Duel", "speed": "Speed Tap", "target": "Target Rush", "color": "Color Reflex", "precision": "Precision Tap"}
const LEVELS := ["beginner", "easy", "medium", "hard", "expert"]
const RULES := {
	"duel": ["Wait for the green GO signal, then tap your pad as fast as you can.", "Tapping before GO is a false start. The faster tap wins the round.", "Times within 8 ms are a tie and the round is replayed."],
	"speed": ["Tap your pad as many times as you can before time runs out.", "Every finger press counts once. Holding does not count.", "Most taps wins."],
	"target": ["Tap targets before they vanish. Gold stars are worth more.", "Do not tap the red X discs. Missing the board costs points.", "Chain hits for a combo multiplier."],
	"color": ["A colour and shape is shown. Wait for GO, then tap the item that matches both.", "A wrong tap locks you out for a moment. Tapping early is a false start.", "The first correct tap wins the round."],
	"precision": ["A marker sweeps the bar. Tap when it is inside the gold zone.", "Closer to the centre scores more: Perfect, Great, Good, Miss.", "Each round is faster with a smaller zone."],
}

const FLOOR_MS := 80.0          # a touch earlier than this after GO is anticipation, not a reaction
const TIE_MS := 8.0
const PENALTY_MS := 400.0
const DELAY_MIN_MS := 1500.0
const DELAY_MAX_MS := 5000.0
const SETTLE_MS := 50.0         # wait this long after the first valid tap for a competitor
const GO_TIMEOUT_MS := 5000.0
const BETWEEN_MS := 1500.0
const LOCK_MS := 700.0          # wrong-tap lockout in Color Reflex
const MAX_REDO := 3

## Reaction ranges and the like are tuning knobs, sampled only from the computer's own generator once a signal or target is active.
const AI := {
	"beginner": {"react": [650.0, 1000.0], "tps": [3.5, 4.6], "aim": [120.0, 260.0], "jitter": 34.0, "miss": 0.35, "distractor": 0.4, "wrong_color": 0.22, "precision_err": 150.0, "lead": 0.45, "gap": 420.0},
	"easy": {"react": [450.0, 750.0], "tps": [4.6, 5.6], "aim": [100.0, 220.0], "jitter": 24.0, "miss": 0.25, "distractor": 0.28, "wrong_color": 0.15, "precision_err": 95.0, "lead": 0.32, "gap": 330.0},
	"medium": {"react": [300.0, 550.0], "tps": [5.6, 6.8], "aim": [80.0, 180.0], "jitter": 16.0, "miss": 0.15, "distractor": 0.16, "wrong_color": 0.09, "precision_err": 58.0, "lead": 0.2, "gap": 260.0},
	"hard": {"react": [220.0, 400.0], "tps": [6.8, 8.0], "aim": [60.0, 140.0], "jitter": 10.0, "miss": 0.08, "distractor": 0.08, "wrong_color": 0.05, "precision_err": 34.0, "lead": 0.12, "gap": 200.0},
	"expert": {"react": [160.0, 300.0], "tps": [8.0, 9.0], "aim": [40.0, 100.0], "jitter": 5.0, "miss": 0.03, "distractor": 0.03, "wrong_color": 0.02, "precision_err": 18.0, "lead": 0.06, "gap": 150.0},
}

const STAGES: Array[Dictionary] = [
	{"id": "arcade", "name": "Classic Arcade", "top": "FF4B4B", "bottom": "7A1C2E", "panel": "4A1020", "deco": "dots"},
	{"id": "circuit", "name": "Neon Circuit", "top": "1D1160", "bottom": "070420", "panel": "100A38", "deco": "circuit"},
	{"id": "sports", "name": "Digital Sports Arena", "top": "1F8A4C", "bottom": "0B3A21", "panel": "0F4A2A", "deco": "stripes"},
	{"id": "space", "name": "Space Control", "top": "172A5E", "bottom": "050914", "panel": "0B1535", "deco": "stars"},
	{"id": "factory", "name": "Mechanical Factory", "top": "6A6F7A", "bottom": "262A31", "panel": "30343C", "deco": "hazard"},
	{"id": "stage", "name": "Championship Stage", "top": "5A2A8C", "bottom": "1A0B33", "panel": "2A1250", "deco": "spots"},
]

static func level_for(difficulty: String, strength: String) -> String:
	if LEVELS.has(strength):
		return strength
	return "easy" if difficulty == "easy" else ("hard" if difficulty == "hard" else "medium")

## The duration actually played: Speed Tap allows 5/10/15/30, Target Rush 30/45/60 (nearest allowed value).
static func effective_duration(mode: String, seconds: int) -> int:
	var allowed: Array = []
	if mode == "speed":
		allowed = [5, 10, 15, 30]
	elif mode == "target":
		allowed = [30, 45, 60]
	else:
		return seconds
	var best: int = allowed[0]
	for d in allowed:
		if absi(int(d) - seconds) < absi(best - seconds):
			best = int(d)
	return best

static func stage(id: String) -> Dictionary:
	for s in STAGES:
		if s["id"] == id:
			return s
	return STAGES[0]

static func stage_ids() -> Array:
	var out := []
	for s in STAGES:
		out.append(s["id"])
	return out

static func stage_names() -> Array:
	var out := []
	for s in STAGES:
		out.append(s["name"])
	return out
