class_name DotsData
extends RefCounted
## Dots and Boxes themes: a sheet of paper, a blueprint, a chalkboard and a neon night grid.

const THEMES: Array[Dictionary] = [
	{"id": "paper", "name": "Paper & Pencil", "bg": ["#F1E6C8", "#E4D4A8"], "grid": "#C9B88A", "dot": "#2A2118", "line": "#3A2E1E", "empty": "#2A211833", "ink": "#2A2118", "panel": "#2A2118"},
	{"id": "blueprint", "name": "Blueprint", "bg": ["#1B4A8A", "#0F2E5C"], "grid": "#2F6BB5", "dot": "#EAF4FF", "line": "#CFE6FF", "empty": "#CFE6FF33", "ink": "#EAF4FF", "panel": "#0B1F40"},
	{"id": "chalk", "name": "Chalkboard", "bg": ["#34543F", "#223A2E"], "grid": "#4B7258", "dot": "#F3F1E6", "line": "#F3F1E6", "empty": "#F3F1E633", "ink": "#F3F1E6", "panel": "#16271E"},
	{"id": "neon", "name": "Neon Night", "bg": ["#1A0F3A", "#0B0620"], "grid": "#2D1A66", "dot": "#7CF7FF", "line": "#7CF7FF", "empty": "#7CF7FF30", "ink": "#E7FBFF", "panel": "#08041A"},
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
