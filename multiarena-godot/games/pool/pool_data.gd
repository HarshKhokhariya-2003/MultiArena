class_name PoolData
extends RefCounted
## Pool Billiards constants and data. Units: millimetres, seconds, radians. Table frame: x along the long axis, y across.

const TL := 2540.0
const TW := 1270.0
const R := 28.6
const HEAD_X := TL / 4.0
const FOOT_X := TL * 3.0 / 4.0

const G := 9810.0
const MU_SLIDE := 0.2
const MU_ROLL := 0.012
const DRAG := 0.32
const SPIN_DECAY := 14.0
const E_BALL := 0.95
const E_CUSHION := 0.8
const MU_BALL := 0.03
const MU_CUSHION := 0.14
const MAX_SPEED := 7600.0
const STOP_SPEED := 6.0
const DT := 1.0 / 240.0
const I_FACTOR := 2.5

const CORNER_GAP := 84.0
const SIDE_GAP := 66.0
const JAW_R := 13.0
const CORNER_CAPTURE := 74.0
const SIDE_CAPTURE := 68.0

static var POCKETS: Array[Dictionary] = [
	{"x": -14.0, "y": -14.0, "r": CORNER_CAPTURE, "corner": true},
	{"x": TL / 2.0, "y": -30.0, "r": SIDE_CAPTURE, "corner": false},
	{"x": TL + 14.0, "y": -14.0, "r": CORNER_CAPTURE, "corner": true},
	{"x": -14.0, "y": TW + 14.0, "r": CORNER_CAPTURE, "corner": true},
	{"x": TL / 2.0, "y": TW + 30.0, "r": SIDE_CAPTURE, "corner": false},
	{"x": TL + 14.0, "y": TW + 14.0, "r": CORNER_CAPTURE, "corner": true},
]
## Cushion noses [ax, ay, bx, by, nx, ny]; normals point into the playfield.
static var SEGMENTS: Array[PackedFloat32Array] = [
	PackedFloat32Array([CORNER_GAP, 0, TL / 2.0 - SIDE_GAP, 0, 0, 1]),
	PackedFloat32Array([TL / 2.0 + SIDE_GAP, 0, TL - CORNER_GAP, 0, 0, 1]),
	PackedFloat32Array([CORNER_GAP, TW, TL / 2.0 - SIDE_GAP, TW, 0, -1]),
	PackedFloat32Array([TL / 2.0 + SIDE_GAP, TW, TL - CORNER_GAP, TW, 0, -1]),
	PackedFloat32Array([0, CORNER_GAP, 0, TW - CORNER_GAP, 1, 0]),
	PackedFloat32Array([TL, CORNER_GAP, TL, TW - CORNER_GAP, -1, 0]),
]
static var JAWS: Array[Vector2] = [
	Vector2(CORNER_GAP, 0), Vector2(0, CORNER_GAP), Vector2(TL / 2.0 - SIDE_GAP, 0), Vector2(TL / 2.0 + SIDE_GAP, 0),
	Vector2(TL - CORNER_GAP, 0), Vector2(TL, CORNER_GAP), Vector2(CORNER_GAP, TW), Vector2(0, TW - CORNER_GAP),
	Vector2(TL / 2.0 - SIDE_GAP, TW), Vector2(TL / 2.0 + SIDE_GAP, TW), Vector2(TL - CORNER_GAP, TW), Vector2(TL, TW - CORNER_GAP),
]

const BALL_COLORS: Array[String] = ["#F7F4EA", "#F2C21B", "#1B56C4", "#D8302B", "#5A2D8C", "#EC7A1B", "#17894A", "#8B2A2A", "#101010", "#F2C21B", "#1B56C4", "#D8302B", "#5A2D8C", "#EC7A1B", "#17894A", "#8B2A2A"]

const THEMES: Array[Dictionary] = [
	{"id": "classic", "name": "Classic Billiards Club", "felt": ["#1F8A55", "#146B40"], "feltLine": "#0F5A35", "frame": ["#6B4226", "#3F2412"], "frameEdge": "#2A170B", "rail": ["#18784A", "#0F5A35"], "accent": "#C8A04A", "diamond": "#F1E4BD", "floor": ["#3C2A1C", "#1D140C"], "pocket": "#0A0A0A"},
	{"id": "royal", "name": "Royal Lounge", "felt": ["#8E2438", "#651626"], "feltLine": "#520F1E", "frame": ["#2E1A16", "#170C0A"], "frameEdge": "#0C0504", "rail": ["#7A1D30", "#541120"], "accent": "#E7BE5A", "diamond": "#F6DD94", "floor": ["#241518", "#10090B"], "pocket": "#080505"},
	{"id": "championship", "name": "Professional Championship", "felt": ["#2D6FC4", "#1D4E98"], "feltLine": "#173F7B", "frame": ["#2A2F3A", "#14171E"], "frameEdge": "#0A0C10", "rail": ["#2766B8", "#183F7E"], "accent": "#CFD6E2", "diamond": "#EEF2F8", "floor": ["#E3E6EC", "#B9BEC8"], "pocket": "#0A0B0D"},
	{"id": "midnight", "name": "Midnight Arena", "felt": ["#17306E", "#0C1C47"], "feltLine": "#09153A", "frame": ["#17171E", "#08080C"], "frameEdge": "#000000", "rail": ["#142B63", "#0A1941"], "accent": "#5EC8FF", "diamond": "#BFE8FF", "floor": ["#0A0C16", "#030409"], "pocket": "#000000"},
	{"id": "vintage", "name": "Vintage Club", "felt": ["#3C7C4A", "#2A5D36"], "feltLine": "#21492B", "frame": ["#8A5A32", "#5A3519"], "frameEdge": "#3A2010", "rail": ["#32703F", "#234F2E"], "accent": "#D9B26A", "diamond": "#F4E3B5", "floor": ["#6C4A2E", "#3E2917"], "pocket": "#0B0806"},
	{"id": "luxury", "name": "Modern Luxury", "felt": ["#2A3844", "#1B2630"], "feltLine": "#131B22", "frame": ["#D5D9DE", "#9AA1AB"], "frameEdge": "#6E7580", "rail": ["#26323D", "#18212A"], "accent": "#E9C46A", "diamond": "#FFFFFF", "floor": ["#EDEDEF", "#C9CBD1"], "pocket": "#101215"},
]

const CUES: Array[Dictionary] = [
	{"id": "maple", "name": "Classic Maple", "shaft": ["#F1D9A8", "#D9B676"], "butt": ["#B88445", "#8A5C2B"], "grip": "#2A2018", "ring": "#C8A04A", "tip": "#3E86C8", "inlay": "#5A3A1E"},
	{"id": "walnut", "name": "Dark Walnut", "shaft": ["#E8CFA0", "#CBA56A"], "butt": ["#4A2C1A", "#2C170B"], "grip": "#14100D", "ring": "#B58A4A", "tip": "#2F72B0", "inlay": "#D8B576"},
	{"id": "gold", "name": "Royal Gold", "shaft": ["#F5E6B8", "#D9BF7A"], "butt": ["#E8BD4A", "#A8791B"], "grip": "#3A1220", "ring": "#FFF0B0", "tip": "#2F72B0", "inlay": "#7A1530"},
	{"id": "carbon", "name": "Carbon Fiber", "shaft": ["#4A4F57", "#23262B"], "butt": ["#2B2E33", "#111317"], "grip": "#0B0C0E", "ring": "#8E96A1", "tip": "#E8EEF5", "inlay": "#59DDF7"},
	{"id": "black", "name": "Professional Black", "shaft": ["#EADCC0", "#C9B28A"], "butt": ["#1C1C1F", "#08080A"], "grip": "#0E0E10", "ring": "#D5D9DE", "tip": "#4C8FD6", "inlay": "#B8BEC7"},
	{"id": "emerald", "name": "Emerald Elite", "shaft": ["#F0E1BC", "#D2B97F"], "butt": ["#1F8A5C", "#0E5236"], "grip": "#0B1A12", "ring": "#D9C27A", "tip": "#2F72B0", "inlay": "#B8F0D0"},
	{"id": "crimson", "name": "Crimson Strike", "shaft": ["#EFD6AA", "#D1AB70"], "butt": ["#C8263E", "#7A1022"], "grip": "#1A0A0E", "ring": "#F1D8A0", "tip": "#2F72B0", "inlay": "#FFC9D0"},
	{"id": "diamond", "name": "Diamond Edition", "shaft": ["#F4F8FF", "#C5D6EC"], "butt": ["#8FD2F5", "#3C86C8"], "grip": "#1E2B3E", "ring": "#FFFFFF", "tip": "#FFFFFF", "inlay": "#E6F6FF"},
]

static func theme(id: String) -> Dictionary:
	for t in THEMES:
		if t["id"] == id:
			return t
	return THEMES[0]

static func cue(id: String) -> Dictionary:
	for c in CUES:
		if c["id"] == id:
			return c
	return CUES[0]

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
