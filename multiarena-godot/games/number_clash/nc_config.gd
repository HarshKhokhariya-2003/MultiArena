class_name NcConfig
extends RefCounted
## Number Clash settings.

const LEVELS := ["beginner", "easy", "medium", "hard", "expert"]
## think: seconds before it settles on a set; tap: seconds between its taps; slip: chance it claims a wrong sum.
const AI := {
	"beginner": {"think": [12.0, 18.0], "tap": [0.6, 0.9], "slip": 0.25, "short": 1.0},
	"easy": {"think": [9.0, 13.0], "tap": [0.45, 0.7], "slip": 0.14, "short": 0.8},
	"medium": {"think": [6.0, 9.0], "tap": [0.35, 0.5], "slip": 0.07, "short": 0.55},
	"hard": {"think": [4.0, 6.0], "tap": [0.25, 0.38], "slip": 0.03, "short": 0.3},
	"expert": {"think": [2.5, 4.0], "tap": [0.16, 0.26], "slip": 0.0, "short": 0.1},
}
const ROUND_COUNTS := ["5", "8", "12"]
const MAX_NUMBERS := {"9": 9, "15": 15, "25": 25}
const THEMES := {
	"ocean": {"name": "Ocean", "top": "4C6FFF", "bottom": "2744C7", "tile": "EAF0FF", "ink": "26327A", "edge": "1B2B80"},
	"grape": {"name": "Grape", "top": "9B5BE0", "bottom": "5E2FA8", "tile": "F3EBFF", "ink": "4B2490", "edge": "3C1C78"},
	"ember": {"name": "Ember", "top": "F58A3C", "bottom": "C2452B", "tile": "FFF0E2", "ink": "8A2E14", "edge": "7A2A14"},
}

static func level_for(difficulty: String, strength: String) -> String:
	if LEVELS.has(strength):
		return strength
	return difficulty if LEVELS.has(difficulty) else "medium"

static func theme(id: String) -> Dictionary:
	return THEMES.get(id, THEMES["ocean"])

static func theme_ids() -> Array:
	return THEMES.keys()

static func theme_names() -> Array:
	var r: Array = []
	for k in THEMES:
		r.append(str(THEMES[k]["name"]))
	return r
