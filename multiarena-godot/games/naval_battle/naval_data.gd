class_name NavalData
extends RefCounted
## Naval Battle water themes.

const THEMES: Array[Dictionary] = [
	{"id": "ocean", "name": "Open Ocean", "sky": ["#0E3A6B", "#0A2D55"], "water": ["#2B7FC0", "#1F69A6"], "line": "#8CC4EE", "label": "#BFE0F7", "hull": "#8D98A6", "deck": "#6F7A88", "panel": "#071C36"},
	{"id": "night", "name": "Night Watch", "sky": ["#0A1426", "#050A16"], "water": ["#163A5C", "#0F2B47"], "line": "#3E7BA8", "label": "#7FB3D6", "hull": "#6D7886", "deck": "#566170", "panel": "#030812"},
	{"id": "arctic", "name": "Arctic Strait", "sky": ["#3D6F96", "#2B5578"], "water": ["#7FB9D8", "#5FA3C8"], "line": "#D9F0FA", "label": "#EAF7FD", "hull": "#A8B3C0", "deck": "#8895A4", "panel": "#12304A"},
	{"id": "sunset", "name": "Sunset Fleet", "sky": ["#6A2F5A", "#3B1747"], "water": ["#C0605A", "#9C4558"], "line": "#F6B38E", "label": "#FFD9B8", "hull": "#8A7F8F", "deck": "#6D6372", "panel": "#240E2E"},
]

static func theme(id: String) -> Dictionary:
	for t in THEMES:
		if t["id"] == id:
			return t
	return THEMES[0]

static func ids() -> Array:
	var out: Array = []
	for t in THEMES:
		out.append(t["id"])
	return out

static func names() -> Array:
	var out: Array = []
	for t in THEMES:
		out.append(t["name"])
	return out
