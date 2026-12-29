class_name HhConfig
extends RefCounted
## Hungry Hippos settings: computer profiles, marble amounts and arena looks.

const LEVELS := ["beginner", "easy", "medium", "hard", "expert"]
## react: seconds between noticing a marble and snapping; aim: chance it judges the marble's path (else its current spot);
## gap: minimum seconds between snaps; random: seconds between blind snaps ([] = never).
const AI := {
	"beginner": {"react": [0.45, 0.85], "aim": 0.3, "gap": 0.9, "random": [1.3, 2.4]},
	"easy": {"react": [0.32, 0.58], "aim": 0.5, "gap": 0.7, "random": [2.6, 4.2]},
	"medium": {"react": [0.2, 0.36], "aim": 0.72, "gap": 0.5, "random": []},
	"hard": {"react": [0.12, 0.23], "aim": 0.9, "gap": 0.38, "random": []},
	"expert": {"react": [0.07, 0.14], "aim": 1.0, "gap": 0.3, "random": []},
}
const AMOUNTS := {"few": 8, "normal": 12, "many": 18}
const AMOUNT_NAMES := {"few": "A few marbles", "normal": "Normal", "many": "Lots of marbles"}
const ARENAS := {
	"wood": {"name": "Wooden bowl", "top": "2E7D5B", "bottom": "1B5A40", "floor": "3C9A6C", "rim": "7A4A27", "rim2": "A8723F", "bg_top": "5B3A22", "bg_bottom": "2E1B0E"},
	"candy": {"name": "Candy bowl", "top": "F28BB8", "bottom": "D9609C", "floor": "FFB3D1", "rim": "F5F0F8", "rim2": "FFFFFF", "bg_top": "7959CF", "bg_bottom": "4B3399"},
	"ice": {"name": "Ice rink", "top": "9AD7F5", "bottom": "5FB4E5", "floor": "CFEFFF", "rim": "3E7BE0", "rim2": "7FB0F5", "bg_top": "1B2540", "bg_bottom": "0B1020"},
}
const MARBLE_COLORS := ["F0524D", "3A82F0", "39B87F", "9B5BE0", "F58A3C", "35C9D6", "F0629F"]
const HIPPOS := [
	{"body": "7AA8F0", "dark": "4F7FCB", "belly": "B5D0FA"},
	{"body": "F08AA8", "dark": "C75F7E", "belly": "F9C3D3"},
]

static func level_for(difficulty: String, strength: String) -> String:
	if LEVELS.has(strength):
		return strength
	return difficulty if LEVELS.has(difficulty) else "medium"

static func arena(id: String) -> Dictionary:
	return ARENAS.get(id, ARENAS["wood"])

static func arena_ids() -> Array:
	return ARENAS.keys()

static func arena_names() -> Array:
	var r: Array = []
	for k in ARENAS:
		r.append(str(ARENAS[k]["name"]))
	return r
