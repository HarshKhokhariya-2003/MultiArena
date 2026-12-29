class_name TmConfig
extends RefCounted
## Triple Match settings: computer profiles, board sizes and looks.

const LEVELS := ["beginner", "easy", "medium", "hard", "expert"]
## think: seconds to spot a group; tap: seconds between its taps; slip: chance its third pick is wrong.
const AI := {
	"beginner": {"think": [3.6, 5.6], "tap": [0.5, 0.8], "slip": 0.28},
	"easy": {"think": [2.6, 4.0], "tap": [0.4, 0.6], "slip": 0.16},
	"medium": {"think": [1.9, 3.1], "tap": [0.3, 0.45], "slip": 0.08},
	"hard": {"think": [1.2, 1.9], "tap": [0.2, 0.32], "slip": 0.03},
	"expert": {"think": [0.7, 1.1], "tap": [0.12, 0.2], "slip": 0.0},
}
const SIZES := {"small": [4, 4], "normal": [5, 5], "large": [6, 6]}
const SIZE_NAMES := {"small": "Small (4 x 4)", "normal": "Normal (5 x 5)", "large": "Large (6 x 6)"}
## Object kinds: shape + colour.
const KINDS := [
	{"shape": "circle", "col": "F0524D"},
	{"shape": "triangle", "col": "F5C34D"},
	{"shape": "square", "col": "397FE8"},
	{"shape": "star", "col": "F58A3C"},
	{"shape": "diamond", "col": "39B87F"},
	{"shape": "heart", "col": "E05CB0"},
	{"shape": "hex", "col": "7959CF"},
]
const KIND_COUNT := {"easy": 5, "normal": 6, "hard": 7}
const KIND_NAMES := {"easy": "5 kinds", "normal": "6 kinds", "hard": "7 kinds"}
const THEMES := {
	"mint": {"name": "Mint", "top": "9EE493", "bottom": "5FC27C", "tile": "F4FBEF", "edge": "3E8E57"},
	"night": {"name": "Night", "top": "2B3A6B", "bottom": "151C3B", "tile": "E7ECFA", "edge": "7B8BD0"},
	"sunset": {"name": "Sunset", "top": "FFB66B", "bottom": "E8647C", "tile": "FFF3E4", "edge": "B2445A"},
}

static func level_for(difficulty: String, strength: String) -> String:
	if LEVELS.has(strength):
		return strength
	return difficulty if LEVELS.has(difficulty) else "medium"

static func theme(id: String) -> Dictionary:
	return THEMES.get(id, THEMES["mint"])

static func theme_ids() -> Array:
	return THEMES.keys()

static func theme_names() -> Array:
	var r: Array = []
	for k in THEMES:
		r.append(str(THEMES[k]["name"]))
	return r
