class_name TttData
extends RefCounted
## Tic Tac Toe boards, themes and mark styles (ported from the React Native version).

const BOARDS: Array[Dictionary] = [
	{"id": "classic", "name": "Classic: 3 x 3, three in a row", "size": 3, "win": 3},
	{"id": "advanced", "name": "Advanced: 4 x 4, four in a row", "size": 4, "win": 4},
	{"id": "expert", "name": "Expert: 5 x 5, four in a row", "size": 5, "win": 4},
]
const THEMES: Array[Dictionary] = [
	{"id": "arcadeFlat", "name": "Arcade Flat", "bg": ["#DC8A6A", "#DC8A6A"], "surface": "#DC8A6A", "edge": "#0B0B0F", "grid": "#0B0B0F", "p1": "#EF5148", "p2": "#1FA3EA", "accent": "#FFFFFF", "text": "#0B0B0F", "glow": false, "flat": true},
	{"id": "modernMinimal", "name": "Modern Minimal", "bg": ["#F4F6FA", "#DDE3EC"], "surface": "#FFFFFF", "edge": "#C9D1DE", "grid": "#9AA5B8", "p1": "#1D2A44", "p2": "#F0566B", "accent": "#3B82F6", "text": "#1D2A44", "glow": false, "flat": false},
	{"id": "neonArcade", "name": "Neon Arcade", "bg": ["#120A2B", "#07041A"], "surface": "#160D36", "edge": "#5B34D6", "grid": "#6A4BFF", "p1": "#27E8FF", "p2": "#FF3FA8", "accent": "#F9F871", "text": "#EDE9FF", "glow": true, "flat": false},
	{"id": "marbleElite", "name": "Marble Elite", "bg": ["#2A2D34", "#16181D"], "surface": "#E8E6E1", "edge": "#B8963E", "grid": "#B8963E", "p1": "#232A36", "p2": "#A63A3A", "accent": "#E6C35C", "text": "#F5EFD9", "glow": false, "flat": false},
	{"id": "chalkboard", "name": "Chalkboard", "bg": ["#2F4A3F", "#1F332B"], "surface": "#2B3F37", "edge": "#6B4C2E", "grid": "#E9EFE6", "p1": "#F5F1E3", "p2": "#FFD166", "accent": "#7BE0AD", "text": "#F2F5EE", "glow": false, "flat": false},
]
const STYLES: Array[Dictionary] = [
	{"id": "classic", "name": "Classic"},
	{"id": "metallic", "name": "Metallic"},
	{"id": "neon", "name": "Neon"},
	{"id": "wooden", "name": "Wooden"},
	{"id": "crystal", "name": "Crystal"},
	{"id": "starMoon", "name": "Star and Moon"},
]
const TIMERS: Array[int] = [0, 10, 20, 30, 60]

static func board(id: String) -> Dictionary:
	for b in BOARDS:
		if b["id"] == id:
			return b
	return BOARDS[0]

static func theme(id: String) -> Dictionary:
	for t in THEMES:
		if t["id"] == id:
			return t
	return THEMES[0]

static func ids(list: Array[Dictionary]) -> Array:
	var out: Array = []
	for t in list:
		out.append(t["id"])
	return out

static func names(list: Array[Dictionary]) -> Array:
	var out: Array = []
	for t in list:
		out.append(t["name"])
	return out
