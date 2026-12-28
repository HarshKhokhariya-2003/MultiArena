class_name GolfData
extends RefCounted
## Mini Golf data: constants, surfaces, ball and putter designs, and the 8 courses x 6 holes loaded from resources/golf_courses.json
## (exported from the original game's course files). Units are course units (1 unit ~ 1 cm); +y is down the screen.

const BALL_R := 5.0
const HOLE_R := 9.0
const DT := 1.0 / 240.0
const MAX_SPEED := 560.0
const GRAVITY := 900.0
const RAMP_GRAVITY := 0.5
const WALL_HEIGHT := 12.0
const STOP_SPEED := 3.0
const MAX_TIME := 40.0
const HOLE_CAPTURE := 150.0
const BUMPER_KICK := 70.0
const MAX_PLAYOFFS := 3

const SURFACES: Dictionary = {
	"green": {"name": "Standard green", "decel": 82.0, "drag": 0.22, "bounce": 0.78, "a": "#58C25A", "b": "#3FA84A"},
	"fast": {"name": "Fast green", "decel": 46.0, "drag": 0.1, "bounce": 0.78, "a": "#7BE06A", "b": "#5CCB5C"},
	"rough": {"name": "Rough grass", "decel": 190.0, "drag": 0.7, "bounce": 0.6, "a": "#3F8F3F", "b": "#2F7A33"},
	"sand": {"name": "Sand", "decel": 470.0, "drag": 1.6, "bounce": 0.45, "a": "#E9D18A", "b": "#D8BC6A"},
	"ice": {"name": "Ice", "decel": 9.0, "drag": 0.012, "bounce": 0.88, "a": "#CFEFFF", "b": "#A9DBF5"},
	"stone": {"name": "Stone", "decel": 70.0, "drag": 0.16, "bounce": 0.9, "a": "#B9B2A3", "b": "#9D9686"},
	"mud": {"name": "Mud", "decel": 340.0, "drag": 1.2, "bounce": 0.4, "a": "#7B5A3C", "b": "#654829"},
	"wood": {"name": "Wooden boards", "decel": 58.0, "drag": 0.12, "bounce": 0.82, "a": "#C9955B", "b": "#B07E46"},
}

const BALLS: Array[Dictionary] = [
	{"id": "classic", "name": "Classic white", "color": "#F4F4F2", "accent": "#D8D8D4", "pattern": "plain"},
	{"id": "sun", "name": "Sunburst", "color": "#FFC83D", "accent": "#FF8A00", "pattern": "ring"},
	{"id": "cherry", "name": "Cherry", "color": "#E5384B", "accent": "#FFFFFF", "pattern": "dots"},
	{"id": "ocean", "name": "Ocean", "color": "#2D9CDB", "accent": "#FFFFFF", "pattern": "stripe"},
	{"id": "lime", "name": "Lime", "color": "#8BD82F", "accent": "#2F7D12", "pattern": "half"},
	{"id": "grape", "name": "Grape", "color": "#8E5BD9", "accent": "#E9D7FF", "pattern": "star"},
	{"id": "coral", "name": "Coral", "color": "#FF7A6B", "accent": "#FFE1DC", "pattern": "ring"},
	{"id": "mint", "name": "Mint", "color": "#4FD1B5", "accent": "#FFFFFF", "pattern": "dots"},
	{"id": "ink", "name": "Midnight", "color": "#2C3350", "accent": "#7FB6FF", "pattern": "star"},
	{"id": "gold", "name": "Gold", "color": "#E7B94A", "accent": "#FFF2B8", "pattern": "stripe"},
	{"id": "rose", "name": "Rose", "color": "#FF8FB8", "accent": "#FFFFFF", "pattern": "half"},
	{"id": "neon", "name": "Neon", "color": "#32F0A8", "accent": "#0A3D2C", "pattern": "ring"},
]

static var _courses: Array[Dictionary] = []
static var _holes: Dictionary = {}

static func ball(id: String) -> Dictionary:
	for b in BALLS:
		if b["id"] == id:
			return b
	return BALLS[0]

static func ball_ids() -> Array:
	var out: Array = []
	for b in BALLS:
		out.append(b["id"])
	return out

static func ball_names() -> Array:
	var out: Array = []
	for b in BALLS:
		out.append(b["name"])
	return out

static func courses() -> Array[Dictionary]:
	if _courses.is_empty():
		var f := FileAccess.open("res://resources/golf_courses.json", FileAccess.READ)
		var data: Variant = JSON.parse_string(f.get_as_text())
		for c: Dictionary in data:
			_courses.append(c)
	return _courses

static func course_ids() -> Array:
	var out: Array = []
	for c in courses():
		out.append(c["id"])
	return out

static func course_names() -> Array:
	var out: Array = []
	for c in courses():
		out.append("%s (%s)" % [c["name"], c["difficulty"]])
	return out

static func course(id: String) -> Dictionary:
	for c in courses():
		if c["id"] == id:
			return c
	return courses()[0]

## A parsed hole (cached): see GolfHole.
static func hole(course_id: String, index: int) -> GolfHole:
	var c := course(course_id)
	var holes: Array = c["holes"]
	var d: Dictionary = holes[clampi(index, 0, holes.size() - 1)]
	var key := str(d["id"])
	if not _holes.has(key):
		_holes[key] = GolfHole.new(d)
	return _holes[key]

static func color_of(hex: String) -> Color:
	return Color(hex)
