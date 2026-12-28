class_name PenData
extends RefCounted
## Penalty Shootout data and tuning numbers (ported from the React Native game). World units are metres: x sideways, y up,
## z toward the goal. A regulation goal is 7.32 m x 2.44 m, 11 m from the spot.

const W := 360.0          # logical canvas (portrait)
const H := 640.0

const SPOT_Z := 0.0
const GOAL_Z := 11.0
const HALF_GOAL := 3.66
const GOAL_H := 2.44
const POST_R := 0.06
const NET_DEPTH := 2.0
const BALL_R := 0.11
const KEEPER_Z := 10.75
const OUT_X := 30.0
const OUT_Z := 32.0

# projectile environment
const GRAVITY := 9.81
const DRAG_K := 0.0115
const MAGNUS := 0.0098
const SPIN_DECAY := 0.12
const ROLL_FRICTION := 1.1

# shot
const V_MIN := 13.0
const V_MAX := 31.5
const MAX_SPIN := 70.0
const CURVE_DEADZONE := 0.035
const CURVE_FULL := 0.26
const REACH := 2.15
const MAX_AIM_X := 5.6
const MAX_AIM_Y := 3.4
const MIN_AIM_Y := 0.08
const ERR_BASE := 0.25
const ERR_POWER := 1.1
const CHIP_POWER := 0.42
const CHIP_HEIGHT := 1.25
const SHOT_TIMEOUT := 5.0
const SAVE_SETTLE := 1.0
const RESULT_HOLD := 1.5
const SUBSTEPS := 4

# swipe
const POWER_LEN_FULL := 330.0
const POWER_SPEED_FULL := 1900.0
const POWER_SPEED_WEIGHT := 0.55
const SW_MIN_LEN := 46.0
const SW_MIN_DUR := 0.04
const SW_MAX_DUR := 1.6
const SW_MIN_SAMPLES := 3
const SW_MIN_UP := 24.0
const BALL_PICKUP := 70.0

# goalkeeper physics (humans and the AI share these)
const K_MOVE := 4.4
const K_MAX_X := 3.0
const K_DIVE_SPEED := 6.4
const K_DIVE_DIST := 2.9
const K_JUMP := 0.55
const K_REACH := 0.78
const K_WINDUP := 0.07
const K_RECOVERY := 0.9
const K_CATCH_SPEED := 11.5

const KEEPER_AI := {
	"easy": {"reaction": 0.34, "move": 0.55, "err": 0.95, "wrong": 0.22, "spin": false, "margin": -0.15, "pos": 0.2},
	"medium": {"reaction": 0.2, "move": 0.8, "err": 0.5, "wrong": 0.07, "spin": false, "margin": 0.1, "pos": 0.5},
	"hard": {"reaction": 0.12, "move": 1.0, "err": 0.22, "wrong": 0.015, "spin": true, "margin": 0.3, "pos": 0.9},
}
const SHOOTER_AI := {
	"easy": {"prepare": 1.1, "err": 0.8, "pmin": 0.4, "pmax": 0.65, "corner": 0.25, "curve": 0.0, "reads": 0.0, "slip": 0.12},
	"medium": {"prepare": 0.8, "err": 0.42, "pmin": 0.5, "pmax": 0.85, "corner": 0.55, "curve": 0.18, "reads": 0.5, "slip": 0.04},
	"hard": {"prepare": 0.6, "err": 0.2, "pmin": 0.55, "pmax": 1.0, "corner": 0.85, "curve": 0.4, "reads": 0.85, "slip": 0.01},
}

const MODES: Array[String] = ["classic", "quick", "target"]
const MODE_NAMES: Array[String] = ["Classic (5 kicks)", "Quick (3 kicks)", "Target Challenge"]

# Eight cosmetic footballs: size, mass and bounce are identical; only the look changes.
const BALLS: Array[Dictionary] = [
	{"id": "classic", "name": "Classic White", "primary": "#F7F7F2", "secondary": "#2B2D42", "accent": "#C9CCD6", "pattern": "classic"},
	{"id": "crimson", "name": "Crimson Strike", "primary": "#F5F5F5", "secondary": "#D62839", "accent": "#7A1020", "pattern": "stripes"},
	{"id": "ocean", "name": "Ocean Pro", "primary": "#E8F4FF", "secondary": "#1E6FD9", "accent": "#0B3A7A", "pattern": "waves"},
	{"id": "golden", "name": "Golden Champion", "primary": "#F5C542", "secondary": "#7A4B00", "accent": "#FFF2B0", "pattern": "star"},
	{"id": "neon", "name": "Neon Pulse", "primary": "#1B1B2F", "secondary": "#39FF88", "accent": "#FF3DA1", "pattern": "neon"},
	{"id": "street", "name": "Street Edition", "primary": "#FF8A3D", "secondary": "#2B2D42", "accent": "#FFD9B8", "pattern": "street"},
	{"id": "galaxy", "name": "Galaxy Ball", "primary": "#3A1C71", "secondary": "#D76D77", "accent": "#FFAF7B", "pattern": "galaxy"},
	{"id": "frost", "name": "Frost Elite", "primary": "#EAF7FF", "secondary": "#6EC6F5", "accent": "#2A7FB5", "pattern": "frost"},
]

const KEEPERS: Array[Dictionary] = [
	{"id": "classic", "name": "Classic Keeper", "jersey": "#2DBE4E", "shorts": "#1B1B2F", "gloves": "#FFD84A", "skin": "#F2C29B", "hair": "#3B2A20", "trim": "#FFFFFF"},
	{"id": "street", "name": "Street Guardian", "jersey": "#FF8A3D", "shorts": "#2B2D42", "gloves": "#F5F5F5", "skin": "#C68A5E", "hair": "#111111", "trim": "#2B2D42"},
	{"id": "pro", "name": "Championship Pro", "jersey": "#1E4FD9", "shorts": "#F5F5F5", "gloves": "#FF3D5A", "skin": "#E8B48A", "hair": "#6B4A2B", "trim": "#F5F5F5"},
	{"id": "neon", "name": "Neon Defender", "jersey": "#FF3DA1", "shorts": "#14141F", "gloves": "#39FF88", "skin": "#F2C29B", "hair": "#39FF88", "trim": "#39FF88"},
	{"id": "arctic", "name": "Arctic Keeper", "jersey": "#BFE6FF", "shorts": "#2A7FB5", "gloves": "#FFFFFF", "skin": "#F7D6BD", "hair": "#D9E8F5", "trim": "#2A7FB5"},
	{"id": "golden", "name": "Golden Guardian", "jersey": "#F5C542", "shorts": "#7A4B00", "gloves": "#2B2D42", "skin": "#A86B45", "hair": "#1A1209", "trim": "#7A4B00"},
]

const STADIUMS: Array[Dictionary] = [
	{"id": "classic", "name": "Classic Stadium", "sky_top": "#6EC6FF", "sky_bottom": "#CFEFFF", "pitch_a": "#2FA84F", "pitch_b": "#37B85A", "stand": "#7B8499", "stand_light": "#A4ACBF", "crowd": ["#E63946", "#F5F5F5", "#2D7FD3", "#FFD84A"], "post": "#FFFFFF", "net": "#F2F2F2", "line": "#FFFFFF", "lights": false, "snow": false, "deco": "seats"},
	{"id": "night", "name": "Night Championship", "sky_top": "#070B1E", "sky_bottom": "#1B2552", "pitch_a": "#1D7A3A", "pitch_b": "#228A42", "stand": "#262C4A", "stand_light": "#3A4270", "crowd": ["#FFD84A", "#F5F5F5", "#FF6B6B", "#6EC6FF"], "post": "#FFFFFF", "net": "#DDE4F5", "line": "#E8F0FF", "lights": true, "snow": false, "deco": "floodlights"},
	{"id": "street", "name": "Street Football", "sky_top": "#7F8FA6", "sky_bottom": "#C9CFD8", "pitch_a": "#6F7480", "pitch_b": "#777C88", "stand": "#8A6B58", "stand_light": "#B58E78", "crowd": ["#FF8A3D", "#2B2D42", "#39FF88"], "post": "#FFD84A", "net": "#EDEDED", "line": "#F5F5F5", "lights": false, "snow": false, "deco": "graffiti"},
	{"id": "desert", "name": "Desert Arena", "sky_top": "#FF9F5A", "sky_bottom": "#FFE1A8", "pitch_a": "#C98F4F", "pitch_b": "#D19A58", "stand": "#B5703A", "stand_light": "#D99A5C", "crowd": ["#7A1020", "#F5F5F5", "#2B2D42"], "post": "#FFFFFF", "net": "#FFF4DC", "line": "#FFF8E6", "lights": false, "snow": false, "deco": "dunes"},
	{"id": "snow", "name": "Snow Stadium", "sky_top": "#9FB7D1", "sky_bottom": "#E9F2FA", "pitch_a": "#E3EDF5", "pitch_b": "#EAF2F8", "stand": "#7C8DA5", "stand_light": "#B5C4D6", "crowd": ["#E63946", "#1E6FD9", "#2B2D42"], "post": "#E63946", "net": "#FFFFFF", "line": "#4A76A8", "lights": false, "snow": true, "deco": "snowfall"},
]

static func _find(list: Array[Dictionary], id: String) -> Dictionary:
	for d in list:
		if d["id"] == id:
			return d
	return list[0]

static func ball(id: String) -> Dictionary:
	return _find(BALLS, id)

static func keeper_kit(id: String) -> Dictionary:
	return _find(KEEPERS, id)

static func stadium(id: String) -> Dictionary:
	return _find(STADIUMS, id)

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
