class_name TwConfig
extends RefCounted
## Tug of War settings.

const LEVELS := ["beginner", "easy", "medium", "hard", "expert"]
## rate: taps per second while pulling; rest_below / resume_at: stamina levels at which it pauses and resumes (0 = never rests);
## jitter: random variation of the gap between taps; sleepy: seconds before it reacts to the start.
const AI := {
	"beginner": {"rate": 3.0, "rest_below": 0.0, "resume_at": 0.0, "jitter": 0.5, "sleepy": 0.5},
	"easy": {"rate": 3.9, "rest_below": 0.0, "resume_at": 0.0, "jitter": 0.35, "sleepy": 0.35},
	"medium": {"rate": 4.6, "rest_below": 0.3, "resume_at": 0.55, "jitter": 0.25, "sleepy": 0.2},
	"hard": {"rate": 5.3, "rest_below": 0.35, "resume_at": 0.7, "jitter": 0.18, "sleepy": 0.12},
	"expert": {"rate": 5.9, "rest_below": 0.4, "resume_at": 0.8, "jitter": 0.1, "sleepy": 0.05},
}
const TIMES := ["15", "20", "30", "45"]
const BEST_OF := ["1", "3", "5"]
const LOOKS := {
	"meadow": {"name": "Meadow", "top": "8EDC8A", "bottom": "4EAA5C", "rope": "B07A3F", "mark": "F0524D", "ground": "3E8E4D"},
	"beach": {"name": "Beach", "top": "FFD79A", "bottom": "F2A85F", "rope": "8A5A2B", "mark": "397FE8", "ground": "E8B873"},
	"snow": {"name": "Snow", "top": "CFEFFF", "bottom": "8CBFE8", "rope": "6B4A2E", "mark": "F0524D", "ground": "F5FBFF"},
}

static func level_for(difficulty: String, strength: String) -> String:
	if LEVELS.has(strength):
		return strength
	return difficulty if LEVELS.has(difficulty) else "medium"

static func look(id: String) -> Dictionary:
	return LOOKS.get(id, LOOKS["meadow"])

static func look_ids() -> Array:
	return LOOKS.keys()

static func look_names() -> Array:
	var r: Array = []
	for k in LOOKS:
		r.append(str(LOOKS[k]["name"]))
	return r
