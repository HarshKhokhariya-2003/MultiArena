class_name MmEnv
extends RefCounted
## Table backgrounds for Memory Match: colours and a decoration style, drawn procedurally by the scene.

const ENVS := {
	"wood": {"name": "Wooden table", "top": "7B4B26", "bottom": "4B2A14", "panel": "1F5C45", "deco": "planks"},
	"marble": {"name": "Marble hall", "top": "E8E6EE", "bottom": "B7B1CC", "panel": "4A4670", "deco": "veins"},
	"room": {"name": "Cosy room", "top": "F2C18A", "bottom": "D98A5A", "panel": "7A3B2E", "deco": "stripes"},
	"station": {"name": "Space station", "top": "1B2540", "bottom": "0B1020", "panel": "263459", "deco": "panels"},
	"island": {"name": "Island", "top": "5CC8F0", "bottom": "2D8FB8", "panel": "D9BF78", "deco": "waves"},
	"neon": {"name": "Neon night", "top": "1A0B3A", "bottom": "0A0420", "panel": "2A1058", "deco": "grid"},
}

static func ids() -> Array:
	return ENVS.keys()

static func names() -> Array:
	var r: Array = []
	for k in ENVS:
		r.append(str(ENVS[k]["name"]))
	return r

static func get_env(id: String) -> Dictionary:
	return ENVS.get(id, ENVS["wood"])
