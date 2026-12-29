class_name RpsData
extends RefCounted
## Looks for the hands and the stage. Pure colour data; the shapes are drawn by the scene.

const HANDS: Array[Dictionary] = [
	{"id": "classic", "name": "Classic", "fill": "F2C79B", "edge": "5A3A2A", "cuff": "397FE8", "cuff_edge": "1E3F7A"},
	{"id": "gloves", "name": "Boxing gloves", "fill": "E8433F", "edge": "5C1414", "cuff": "F6F1E7", "cuff_edge": "6B6B6B"},
	{"id": "robot", "name": "Robot", "fill": "AEB8C8", "edge": "2B3445", "cuff": "39B7C9", "cuff_edge": "175A66"},
	{"id": "cartoon", "name": "Cartoon", "fill": "FFD84A", "edge": "202632", "cuff": "F0524D", "cuff_edge": "202632"},
	{"id": "gauntlet", "name": "Gauntlet", "fill": "C9A24B", "edge": "4A3412", "cuff": "7A4B2A", "cuff_edge": "2D1B0E"},
	{"id": "cyber", "name": "Cyber", "fill": "2D3558", "edge": "35F0D2", "cuff": "7959CF", "cuff_edge": "35F0D2"},
]

const STAGES: Array[Dictionary] = [
	{"id": "classic", "name": "Classic", "top": "E83E8C", "bottom": "7A1D4E", "plate": "5A1238", "deco": "spot"},
	{"id": "boxing", "name": "Boxing ring", "top": "2A3A66", "bottom": "141B33", "plate": "1B2547", "deco": "ropes"},
	{"id": "lab", "name": "Science lab", "top": "1E7F86", "bottom": "0C3A40", "plate": "0F4A52", "deco": "grid"},
	{"id": "medieval", "name": "Castle hall", "top": "6B5A48", "bottom": "2D2519", "plate": "3C3224", "deco": "bricks"},
	{"id": "neon", "name": "Neon night", "top": "2A1658", "bottom": "0B0820", "plate": "170C3A", "deco": "neon"},
	{"id": "space", "name": "Deep space", "top": "172A5E", "bottom": "050914", "plate": "0B1535", "deco": "stars"},
]

static func find(list: Array[Dictionary], id: String) -> Dictionary:
	for e in list:
		if e["id"] == id:
			return e
	return list[0]

static func ids(list: Array[Dictionary]) -> Array:
	var out := []
	for e in list:
		out.append(e["id"])
	return out

static func names(list: Array[Dictionary]) -> Array:
	var out := []
	for e in list:
		out.append(e["name"])
	return out
