class_name BarrierData
extends RefCounted
## Barrier Battle board themes.

const THEMES: Array[Dictionary] = [
	{"id": "mint", "name": "Mint Garden", "bg": ["#1FA08A", "#127262"], "cell": "#2FB9A0", "cell2": "#29AA92", "groove": "#0E5A4D", "wall": "#F5E6B8", "wall_edge": "#B9944A", "panel": "#073F36"},
	{"id": "wood", "name": "Walnut Board", "bg": ["#7A4B2A", "#4F2E17"], "cell": "#D9A66B", "cell2": "#CC9758", "groove": "#3A2010", "wall": "#2B1A0E", "wall_edge": "#0F0803", "panel": "#2A170B"},
	{"id": "slate", "name": "Slate Court", "bg": ["#3C4A5E", "#232D3D"], "cell": "#5B6E88", "cell2": "#53647D", "groove": "#161D29", "wall": "#F0B24A", "wall_edge": "#9A6A1E", "panel": "#131A26"},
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
