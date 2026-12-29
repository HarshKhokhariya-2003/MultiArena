class_name MmConfig
extends RefCounted
## Memory Match settings: boards, modes, limits, the 30-level challenge ladder and the computer profiles.

const MODES := ["versus", "solo", "timeAttack", "limitedMoves", "preview", "progressive"]
const MODE_NAMES := {"versus": "Versus", "solo": "Solo", "timeAttack": "Time Attack", "limitedMoves": "Limited Moves", "preview": "Preview", "progressive": "Challenge ladder"}
const BOARD_IDS := ["beginner", "easy", "medium", "hard", "expert"]
const BOARDS := {
	"beginner": {"rows": 2, "cols": 3, "pairs": 3, "label": "Beginner 2x3"},
	"easy": {"rows": 3, "cols": 4, "pairs": 6, "label": "Easy 3x4"},
	"medium": {"rows": 4, "cols": 4, "pairs": 8, "label": "Medium 4x4"},
	"hard": {"rows": 4, "cols": 6, "pairs": 12, "label": "Hard 4x6"},
	"expert": {"rows": 6, "cols": 6, "pairs": 18, "label": "Expert 6x6"},
}
const AI_LEVELS := ["beginner", "easy", "medium", "hard", "expert"]
const MOVE_FACTOR := {"relaxed": 2.6, "normal": 2.0, "tight": 1.5}
const NONE := -1

## Computer memory: capacity (cards remembered), forget (chance per turn to forget each), use_pair, smart, think (ms range).
const AI_PROFILES := {
	"beginner": {"capacity": 2, "forget": 0.35, "use_pair": 0.35, "smart": 0.2, "think": [750.0, 1100.0]},
	"easy": {"capacity": 4, "forget": 0.18, "use_pair": 0.6, "smart": 0.5, "think": [650.0, 1000.0]},
	"medium": {"capacity": 8, "forget": 0.07, "use_pair": 0.85, "smart": 0.8, "think": [550.0, 900.0]},
	"hard": {"capacity": 16, "forget": 0.015, "use_pair": 1.0, "smart": 0.97, "think": [500.0, 800.0]},
	"expert": {"capacity": 9999, "forget": 0.0, "use_pair": 1.0, "smart": 1.0, "think": [450.0, 700.0]},
}

## board, preview ms, time limit s (-1 none), move limit (-1 none), title
const LADDER := [
	["beginner", 0, -1, -1, "First flip"], ["beginner", 3000, -1, -1, "Quick glance"], ["beginner", 0, -1, 8, "Eight tries"],
	["easy", 0, -1, -1, "Warm up"], ["easy", 4000, -1, -1, "Photographic"], ["easy", 0, 60, -1, "One minute"], ["easy", 0, -1, 14, "Fourteen tries"],
	["medium", 0, -1, -1, "Sharp eyes"], ["medium", 5000, -1, -1, "Study hall"], ["medium", 0, 75, -1, "Beat the clock"], ["medium", 0, -1, 18, "Careful flips"], ["medium", 3000, -1, 16, "Glance and count"],
	["hard", 0, -1, -1, "Big table"], ["hard", 7000, -1, -1, "Long look"], ["hard", 0, 120, -1, "Two minutes"], ["hard", 0, -1, 30, "Thirty tries"],
	["medium", 0, 45, -1, "Speed round"], ["hard", 5000, -1, 26, "Memorise and plan"],
	["expert", 0, -1, -1, "Grand table"], ["expert", 10000, -1, -1, "Ten seconds"], ["expert", 0, 180, -1, "Three minutes"], ["expert", 0, -1, 40, "Forty tries"],
	["hard", 0, 90, -1, "Ninety seconds"], ["hard", 0, -1, 24, "Tight hands"], ["expert", 7000, -1, 36, "Glance and plan"], ["medium", 0, 35, -1, "Lightning"],
	["hard", 4000, 100, -1, "Peek then race"], ["expert", 0, 150, -1, "Expert sprint"], ["expert", 0, -1, 32, "Near perfect"], ["expert", 5000, 200, 30, "Grand master"],
]

static func is_solo(mode_id: String) -> bool:
	return mode_id != "versus"

static func move_allowance(board: String, rule: String) -> int:
	var pairs: int = BOARDS[board]["pairs"]
	return maxi(pairs, int(ceil(pairs * float(MOVE_FACTOR[rule]))))

static func preview_ms_for(board: String) -> int:
	return 1500 + int(BOARDS[board]["pairs"]) * 450

static func level_for(difficulty: String, strength: String) -> String:
	if AI_LEVELS.has(strength):
		return strength
	return difficulty if AI_LEVELS.has(difficulty) else "medium"

static func challenge(level: int) -> Dictionary:
	var i := clampi(level, 1, LADDER.size()) - 1
	var r: Array = LADDER[i]
	return {"level": i + 1, "board": r[0], "preview_ms": r[1], "time_s": r[2], "moves": r[3], "title": r[4]}

static func describe(ch: Dictionary) -> String:
	var parts: Array = [str(BOARDS[ch["board"]]["label"])]
	if int(ch["preview_ms"]) > 0:
		parts.append("Preview %ds" % int(round(int(ch["preview_ms"]) / 1000.0)))
	if int(ch["time_s"]) > 0:
		parts.append("%ds limit" % int(ch["time_s"]))
	if int(ch["moves"]) > 0:
		parts.append("%d tries" % int(ch["moves"]))
	return ", ".join(parts)

## Engine configuration for the chosen mode.
static func engine_config(mode_id: String, board: String, turn_rule: String, time_s: int, move_rule: String, seed_: int, two_players: bool, level: int = 1) -> Dictionary:
	if mode_id == "progressive":
		var ch := challenge(level)
		var b: Dictionary = BOARDS[ch["board"]]
		return {"rows": b["rows"], "cols": b["cols"], "players": 1, "turn_rule": "again", "preview_ms": ch["preview_ms"],
			"time_limit_ms": int(ch["time_s"]) * 1000 if int(ch["time_s"]) > 0 else NONE, "move_limit": ch["moves"], "seed": seed_}
	var bd: Dictionary = BOARDS[board]
	var solo := is_solo(mode_id)
	return {"rows": bd["rows"], "cols": bd["cols"], "players": 1 if solo or not two_players else 2, "turn_rule": turn_rule,
		"preview_ms": preview_ms_for(board) if mode_id == "preview" else 0,
		"time_limit_ms": time_s * 1000 if mode_id == "timeAttack" else NONE,
		"move_limit": move_allowance(board, move_rule) if mode_id == "limitedMoves" else NONE, "seed": seed_}
