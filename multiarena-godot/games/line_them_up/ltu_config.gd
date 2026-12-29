class_name LtuConfig
extends RefCounted
## Line Them Up settings.

const LEVELS := ["beginner", "easy", "medium", "hard", "expert"]
## random: chance of a random move; take: chance of taking a scoring move when one exists; guard: weight on not
## handing the rival a point; think: seconds before it moves.
const AI := {
	"beginner": {"random": 0.4, "take": 0.55, "guard": 0.0, "think": [0.8, 1.4]},
	"easy": {"random": 0.15, "take": 0.8, "guard": 0.4, "think": [0.7, 1.2]},
	"medium": {"random": 0.04, "take": 1.0, "guard": 0.8, "think": [0.6, 1.0]},
	"hard": {"random": 0.0, "take": 1.0, "guard": 1.0, "think": [0.5, 0.9]},
	"expert": {"random": 0.0, "take": 1.0, "guard": 1.0, "think": [0.5, 0.8]},
}
const SIZES := {"5": 5, "6": 6, "7": 7}
const COLORS := [
	{"name": "Red", "col": "F0524D", "glyph": "circle"},
	{"name": "Blue", "col": "397FE8", "glyph": "square"},
	{"name": "Green", "col": "39B87F", "glyph": "triangle"},
	{"name": "Yellow", "col": "F5C34D", "glyph": "diamond"},
]
const LOOKS := {
	"wood": {"name": "Wooden board", "top": "6B4A2E", "bottom": "3A2514", "board": "C79A5E", "cell": "E2BC84", "edge": "8A5A2B"},
	"slate": {"name": "Slate", "top": "3C4A66", "bottom": "1B2236", "board": "55678C", "cell": "7D90B8", "edge": "2B3858"},
	"candy": {"name": "Candy", "top": "FF8FC1", "bottom": "C45BA0", "board": "F7F0F8", "cell": "FFFFFF", "edge": "D07BB0"},
}

static func level_for(difficulty: String, strength: String) -> String:
	if LEVELS.has(strength):
		return strength
	return difficulty if LEVELS.has(difficulty) else "medium"

static func look(id: String) -> Dictionary:
	return LOOKS.get(id, LOOKS["wood"])

static func look_ids() -> Array:
	return LOOKS.keys()

static func look_names() -> Array:
	var r: Array = []
	for k in LOOKS:
		r.append(str(LOOKS[k]["name"]))
	return r
