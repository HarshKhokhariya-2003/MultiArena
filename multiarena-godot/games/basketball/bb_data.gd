class_name BbData
extends RefCounted
## Basketball Shoot data and tuning (ported from the React Native game). Metres: x sideways, y up, z toward the hoop's wall.

const W := 360.0
const H := 640.0

const BALL_R := 0.12
const RELEASE_Y := 1.7
const RIM_Y := 3.05
const RIM_R := 0.2286
const RIM_TUBE := 0.0125
const HOOP_Z := 8.0
const BOARD_OFFSET := 0.38
const BOARD_HALF_W := 0.915
const BOARD_BOTTOM := 2.9
const BOARD_TOP := 3.95
const FLOOR_HALF_W := 9.0
const BACK_WALL_Z := 12.0
const THREE_PT := 6.75
const CAMERA_BACK := 3.2
const CAMERA_Y := 2.5

const GRAVITY := 9.81
const DRAG_K := 0.0032
const MAGNUS := 0.0025
const SPIN_DECAY := 0.25
const ROLL_FRICTION := 1.2
const BACKSPIN := 12.0

const V_MIN := 3.0
const V_MAX := 12.4
const YAW_GAIN := 0.34
const MAX_YAW := 0.6
const PITCH_FLAT := 0.85
const PITCH_HIGH := 1.22
const DUR_FLAT := 0.1
const DUR_HIGH := 0.55
const SUBSTEPS := 4
const TIMEOUT := 4.5
const RESULT_HOLD := 1.2
const QUICK_HOLD := 0.5

const ASSIST_SPEED_RANGE := 0.22
const ASSIST_SPEED_STRENGTH := 0.75
const ASSIST_YAW_RANGE := 0.16
const ASSIST_YAW_STRENGTH := 0.8
const ASSIST_AIM_SHIFT := 0.05
const AI_AIM_SHIFT := 0.05

const POWER_LEN_FULL := 330.0
const POWER_SPEED_FULL := 1700.0
const POWER_SPEED_WEIGHT := 0.25
const SW_MIN_LEN := 50.0
const SW_MIN_DUR := 0.04
const SW_MAX_DUR := 1.4
const SW_MIN_SAMPLES := 3
const SW_MIN_UP := 30.0
const START_ZONE_ABOVE := 110.0

const MODES: Array[String] = ["classic", "timeAttack", "moving"]
const MODE_NAMES: Array[String] = ["Classic (turns)", "Time Attack (both at once)", "Moving Hoop (turns)"]

const POSITIONS: Dictionary = {
	"closeCentre": {"label": "Close centre", "x": 0.0, "z": HOOP_Z - 2.4},
	"leftAngle": {"label": "Left angle", "x": -3.0, "z": HOOP_Z - 3.1},
	"rightAngle": {"label": "Right angle", "x": 3.0, "z": HOOP_Z - 3.1},
	"freeThrow": {"label": "Free-throw", "x": 0.0, "z": HOOP_Z - 4.2},
	"longCentre": {"label": "Long centre", "x": 0.0, "z": HOOP_Z - 6.95},
	"leftLong": {"label": "Left long", "x": -4.6, "z": HOOP_Z - 5.3},
	"rightLong": {"label": "Right long", "x": 4.6, "z": HOOP_Z - 5.3},
}
const POSITION_SETS: Dictionary = {
	"mixed": ["freeThrow", "leftAngle", "closeCentre", "rightAngle", "longCentre", "leftLong", "rightLong"],
	"close": ["closeCentre", "leftAngle", "rightAngle"],
	"freeThrow": ["freeThrow"],
	"long": ["longCentre", "leftLong", "rightLong"],
	"angles": ["leftAngle", "rightAngle", "leftLong", "rightLong"],
}
const SET_IDS: Array[String] = ["mixed", "close", "freeThrow", "long", "angles"]
const SET_NAMES: Array[String] = ["Mixed (all 7)", "Close range", "Free-throw only", "Long range", "Angles"]

const AI := {
	"easy": {"prepare": 1.0, "speed_err": 0.055, "yaw_err": 0.05, "pmin": 0.95, "pmax": 1.15, "lead": 0.5, "slip": 0.1},
	"medium": {"prepare": 0.7, "speed_err": 0.028, "yaw_err": 0.022, "pmin": 1.0, "pmax": 1.2, "lead": 0.8, "slip": 0.04},
	"hard": {"prepare": 0.45, "speed_err": 0.013, "yaw_err": 0.01, "pmin": 1.05, "pmax": 1.2, "lead": 1.0, "slip": 0.01},
}

const BALLS: Array[Dictionary] = [
	{"id": "classic", "name": "Classic Orange", "primary": "#F28A2E", "seam": "#1B1B1B", "accent": "#FFC48A", "pattern": "classic"},
	{"id": "midnight", "name": "Midnight Black", "primary": "#22242B", "seam": "#C9CED8", "accent": "#5A6070", "pattern": "panel"},
	{"id": "crimson", "name": "Crimson Pro", "primary": "#C8283A", "seam": "#FFFFFF", "accent": "#FF8A96", "pattern": "stripe"},
	{"id": "ocean", "name": "Ocean Blue", "primary": "#2A74D6", "seam": "#E8F3FF", "accent": "#8CC0FF", "pattern": "panel"},
	{"id": "golden", "name": "Golden Elite", "primary": "#E8B730", "seam": "#6B4300", "accent": "#FFF0A6", "pattern": "classic"},
	{"id": "neon", "name": "Neon Street", "primary": "#15171F", "seam": "#39FF88", "accent": "#FF3DA1", "pattern": "neon"},
	{"id": "galaxy", "name": "Galaxy Edition", "primary": "#34196B", "seam": "#E7B8FF", "accent": "#FFD9A8", "pattern": "galaxy"},
	{"id": "frost", "name": "Frost Champion", "primary": "#DDF1FF", "seam": "#3C86B8", "accent": "#9ED6FF", "pattern": "frost"},
]

const COURTS: Array[Dictionary] = [
	{"id": "arena", "name": "Professional Arena", "wall_top": "#1B2142", "wall_bottom": "#2C3566", "floor_a": "#C98B4E", "floor_b": "#D49A5C", "line": "#FFFFFF", "board": "#F4F7FF", "trim": "#E8501C", "rim": "#FF5A1F", "net": "#FFFFFF", "pole": "#3A4254", "crowd": ["#FF6B6B", "#FFD84A", "#6EC6FF", "#FFFFFF"], "deco": "arena"},
	{"id": "street", "name": "Street Court", "wall_top": "#8A6B58", "wall_bottom": "#B58E78", "floor_a": "#5E6470", "floor_b": "#666C79", "line": "#F5F5F5", "board": "#D9DEE6", "trim": "#2B2D42", "rim": "#FF7A1F", "net": "#EDEDED", "pole": "#2B2D42", "crowd": [], "deco": "street"},
	{"id": "rooftop", "name": "Rooftop Court", "wall_top": "#FF9F5A", "wall_bottom": "#FFD7A0", "floor_a": "#4F7C5A", "floor_b": "#58876A", "line": "#F5F5F5", "board": "#F2F4F7", "trim": "#1E4FD9", "rim": "#FF5A1F", "net": "#FFFFFF", "pole": "#2B2D42", "crowd": [], "deco": "rooftop"},
	{"id": "neon", "name": "Neon Court", "wall_top": "#0A0716", "wall_bottom": "#1A1038", "floor_a": "#171230", "floor_b": "#1E1840", "line": "#39FF88", "board": "#1A1038", "trim": "#FF3DA1", "rim": "#39FF88", "net": "#FF3DA1", "pole": "#2A2048", "crowd": ["#FF3DA1", "#39FF88", "#6EC6FF"], "deco": "neon"},
	{"id": "beach", "name": "Beach Court", "wall_top": "#6EC6FF", "wall_bottom": "#CFEFFF", "floor_a": "#E6CB92", "floor_b": "#EBD39F", "line": "#FFFFFF", "board": "#FFFFFF", "trim": "#00A6A6", "rim": "#FF5A1F", "net": "#FFFFFF", "pole": "#7A5A36", "crowd": [], "deco": "beach"},
]

static func _find(list: Array[Dictionary], id: String) -> Dictionary:
	for d in list:
		if d["id"] == id:
			return d
	return list[0]

static func ball(id: String) -> Dictionary:
	return _find(BALLS, id)

static func court(id: String) -> Dictionary:
	return _find(COURTS, id)

static func ids(list: Array[Dictionary]) -> Array:
	var out: Array = []
	for d in list:
		out.append(d["id"])
	return out

static func names(list: Array[Dictionary]) -> Array:
	var out: Array = []
	for d in list:
		out.append(d["name"])
	return out

static func pos(id: String) -> Dictionary:
	return POSITIONS.get(id, POSITIONS["closeCentre"])

static func distance(p: Dictionary, hoop_x: float = 0.0) -> float:
	return Vector2(hoop_x - float(p["x"]), HOOP_Z - float(p["z"])).length()

static func is_three(p: Dictionary, hoop_x: float = 0.0) -> bool:
	return distance(p, hoop_x) >= THREE_PT

## The moving hoop swings wider and faster as shots pile up; deterministic in time.
static func hoop_offset(shots_taken: int, time: float) -> float:
	var amp := minf(1.3, 0.4 + 0.07 * shots_taken)
	var w := minf(0.9, 0.6 + 0.02 * shots_taken)
	return amp * sin(time * w)
