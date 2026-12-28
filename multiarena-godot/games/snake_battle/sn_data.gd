class_name SnakeData
extends RefCounted
## Snake Battle constants, skins and arenas. Ported from SnakeBattleConfig / Skins / Arenas (.ts). Distances are logical units
## (the playfield is 324 x 320), speeds are units per second.

const FIELD := Rect2(18.0, 110.0, 324.0, 320.0)
const SEG_GAP := 7.0
const TRAIL_STEP := 1.75
const HEAD_R := 5.0
const BODY_R := 4.5
const HIT_DIST := 8.0
const NECK_LEN := 26.0
const BASE_SPEED := 80.0
const BOOST_FACTOR := 1.65
const MAX_SPEED := 170.0
const TURN_RATE := 3.9
const BOOST_TURN := 0.8
const ICE_TURN := 0.55
const MAX_SUBSTEP := 3.0
const MAX_LEN_SEGS := 170
const GROW_SPEED := 90.0
const DEAD_ZONE := 0.18
const ACCEL := 420.0
const BOOST_MAX := 100.0
const BOOST_DRAIN := 30.0
const BOOST_REGEN := 9.0
const BOOST_REGEN_DELAY := 0.7
const BOOST_MIN_START := 10.0
const ENERGY_FRUIT := 35.0
const START_SEGS := 5
const START_OFFSET_X := 52.0
const FOOD_MAX := 5
const FOOD_INTERVAL := 1.1
const FOOD_R := 5.5
const FOOD_MARGIN := 16.0
const FOOD_ATTEMPTS := 24
const POWER_R := 8.0
const POWER_MIN := 8.0
const POWER_MAX := 13.0
const SHIELD_MAX := 14.0
const SHIELD_GRACE := 0.7
const SPEED_BONUS := 1.3
const MAGNET_RADIUS := 64.0
const MAGNET_PULL := 110.0
const SLOW_RADIUS := 52.0
const SLOW_FACTOR := 0.55
const RESPAWN_DELAY := 2.0
const RESPAWN_PENALTY := 15
const SPAWN_SHIELD := 1.5
const RESOLVE_DELAY := 1.0
const HEAD_ON_MARGIN := 2
const SURVIVOR_BONUS := 25
const SCORE_ROUND_SECONDS := 90.0
const OVERTIME := 20.0

const FOOD := {
	"normal": {"growth": 1, "score": 10, "color": "#FF4B4B", "energy": 0.0, "weight": 62.0, "life": 0.0},
	"golden": {"growth": 3, "score": 30, "color": "#FFD23F", "energy": 0.0, "weight": 14.0, "life": 9.0},
	"energy": {"growth": 1, "score": 15, "color": "#3DD6FF", "energy": ENERGY_FRUIT, "weight": 17.0, "life": 12.0},
	"crystal": {"growth": 5, "score": 50, "color": "#C77DFF", "energy": 0.0, "weight": 7.0, "life": 7.0},
}
const FOOD_KINDS := ["normal", "golden", "energy", "crystal"]
const POWER_KINDS := ["speed", "shield", "magnet", "double", "slow"]
const POWER_DURATION := {"speed": 6.0, "double": 8.0, "magnet": 7.0, "slow": 6.0}
const POWER_COLOR := {"speed": "#FFD23F", "shield": "#5BC8FF", "magnet": "#FF5CA8", "double": "#7CFF6B", "slow": "#B28CFF"}
const POWER_LABEL := {"speed": "SPEED", "shield": "SHIELD", "magnet": "MAGNET", "double": "2X SCORE", "slow": "SLOW FIELD"}
const MODES := ["classic", "score", "power"]
const MODE_NAMES := ["Classic", "Score Challenge", "Power Battle"]

const SKINS: Array[Dictionary] = [
	{"id": "crimson", "name": "Crimson Dragon", "primary": "#D7263D", "secondary": "#FF8A3D", "belly": "#7A0F1E", "glow": "#FF6A3D", "pattern": "scales", "head": "dragon", "eye": "slit", "eye_color": "#FFD84A", "tail": "flame"},
	{"id": "ocean", "name": "Ocean Serpent", "primary": "#1B9AAA", "secondary": "#7FE3F0", "belly": "#0B4F5B", "glow": "#5BE0F2", "pattern": "bands", "head": "round", "eye": "round", "eye_color": "#FFFFFF", "tail": "fin"},
	{"id": "neon", "name": "Neon Viper", "primary": "#39FF14", "secondary": "#0B2E0B", "belly": "#0E5A0A", "glow": "#8CFF6A", "pattern": "diamond", "head": "viper", "eye": "glow", "eye_color": "#FF2D95", "tail": "point"},
	{"id": "golden", "name": "Golden Python", "primary": "#E8B923", "secondary": "#8A4B12", "belly": "#9A6A0C", "glow": "#FFE07A", "pattern": "spots", "head": "python", "eye": "round", "eye_color": "#2B1A05", "tail": "point"},
	{"id": "emerald", "name": "Emerald Cobra", "primary": "#0FA968", "secondary": "#C9F5D9", "belly": "#06573A", "glow": "#4BF0A5", "pattern": "stripes", "head": "cobra", "eye": "slit", "eye_color": "#FFF27A", "tail": "point"},
	{"id": "frost", "name": "Frost Serpent", "primary": "#9FD8FF", "secondary": "#FFFFFF", "belly": "#4C86B8", "glow": "#D6F0FF", "pattern": "dots", "head": "frost", "eye": "wide", "eye_color": "#1A4E8A", "tail": "spade"},
	{"id": "shadow", "name": "Shadow Snake", "primary": "#2A2438", "secondary": "#7B5BD6", "belly": "#120F1B", "glow": "#9A7BFF", "pattern": "mist", "head": "shadow", "eye": "glow", "eye_color": "#C9A6FF", "tail": "rattle"},
	{"id": "rainbow", "name": "Rainbow Runner", "primary": "#FF5CA8", "secondary": "#FFD23F", "belly": "#6A2A8A", "glow": "#FFFFFF", "pattern": "rainbow", "head": "runner", "eye": "wide", "eye_color": "#2B1A4A", "tail": "point"},
]
const DEFAULT_SKIN_P1 := "crimson"
const DEFAULT_SKIN_P2 := "ocean"

const FIELD_CX := 180.0
const FIELD_CY := 270.0

static func _pair(x: float, y: float, r: float) -> Array:
	return [Vector3(x, y, r), Vector3(2.0 * FIELD_CX - x, 2.0 * FIELD_CY - y, r)]

static func obstacles_for(id: String) -> Array:
	var o: Array = []
	match id:
		"neon":
			o.append_array(_pair(FIELD_CX, FIELD_CY - 62.0, 11.0))
		"desert":
			o.append_array(_pair(FIELD_CX - 92.0, FIELD_CY - 50.0, 13.0))
			o.append_array(_pair(FIELD_CX + 95.0, FIELD_CY - 20.0, 10.0))
			o.append_array(_pair(FIELD_CX - 20.0, FIELD_CY - 100.0, 9.0))
		"frozen":
			o.append_array(_pair(FIELD_CX - 95.0, FIELD_CY - 35.0, 14.0))
			o.append_array(_pair(FIELD_CX + 90.0, FIELD_CY - 70.0, 11.0))
		"space":
			o.append_array(_pair(FIELD_CX - 95.0, FIELD_CY - 60.0, 12.0))
			o.append_array(_pair(FIELD_CX + 82.0, FIELD_CY + 10.0, 15.0))
	return o

const ARENAS: Array[Dictionary] = [
	{"id": "garden", "name": "Classic Garden", "bg": "#1F6B34", "field": "#4FB65A", "field2": "#46A952", "border": "#2D7A3B", "line": "#5CC468", "obstacle": "#6B4B2A", "obstacle_top": "#8A6238", "wall": "#235C2E"},
	{"id": "neon", "name": "Neon Grid", "bg": "#0A0820", "field": "#12103A", "field2": "#161348", "border": "#2DE2E6", "line": "#2A2680", "obstacle": "#FF2D95", "obstacle_top": "#FF8AC8", "wall": "#2DE2E6"},
	{"id": "desert", "name": "Desert Ruins", "bg": "#8A5A22", "field": "#E3B776", "field2": "#DAAA64", "border": "#A8782F", "line": "#CF9D55", "obstacle": "#8C7B66", "obstacle_top": "#B5A388", "wall": "#7A4F1C"},
	{"id": "frozen", "name": "Frozen World", "bg": "#2B6B9B", "field": "#CFEFFF", "field2": "#BFE6FA", "border": "#6BB6E0", "line": "#A8D8F0", "obstacle": "#4E94C4", "obstacle_top": "#9AD1F2", "wall": "#245C88"},
	{"id": "space", "name": "Space Arena", "bg": "#05030F", "field": "#0E0A24", "field2": "#120E2E", "border": "#8F6BFF", "line": "#241B55", "obstacle": "#5C5470", "obstacle_top": "#8C84A0", "wall": "#8F6BFF"},
]

static func skin(id: String) -> Dictionary:
	for s in SKINS:
		if s["id"] == id:
			return s
	return SKINS[0]

static func arena(id: String) -> Dictionary:
	for a in ARENAS:
		if a["id"] == id:
			return a
	return ARENAS[0]
