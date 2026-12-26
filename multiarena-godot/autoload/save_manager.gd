extends Node
## Versioned local save (user://multiarena.json). Settings, favourites, recents, last match setup.

signal changed

const PATH := "user://multiarena.json"
const TMP := "user://multiarena.json.tmp"
const SCHEMA := 1

var data: Dictionary = {}

func _ready() -> void:
	load_data()

static func defaults() -> Dictionary:
	return {
		"schema": SCHEMA,
		"settings": {"sound": true, "music": true, "haptics": true, "quality": "medium", "reduce_motion": false},
		"favorites": [],
		"recent": [],
		"last_match": {"mode": "ai", "difficulty": "medium"},
	}

func load_data() -> void:
	data = defaults()
	if not FileAccess.file_exists(PATH):
		return
	var f := FileAccess.open(PATH, FileAccess.READ)
	if f == null:
		push_warning("Save: cannot open save file")
		return
	var parsed: Variant = JSON.parse_string(f.get_as_text())
	if typeof(parsed) != TYPE_DICTIONARY:
		push_warning("Save: save file is corrupt, keeping defaults (file left untouched)")
		return
	var d: Dictionary = parsed
	if int(d.get("schema", 0)) > SCHEMA:
		push_warning("Save: file is from a newer version, not overwriting")
		return
	for k in data.keys():
		if d.has(k) and typeof(d[k]) == typeof(data[k]):
			if typeof(data[k]) == TYPE_DICTIONARY:
				(data[k] as Dictionary).merge(d[k], true)
			else:
				data[k] = d[k]

func save_data() -> void:
	var f := FileAccess.open(TMP, FileAccess.WRITE)
	if f == null:
		push_warning("Save: cannot write")
		return
	f.store_string(JSON.stringify(data))
	f.close()
	DirAccess.rename_absolute(ProjectSettings.globalize_path(TMP), ProjectSettings.globalize_path(PATH))
	changed.emit()

func setting(key: String) -> Variant:
	return (data["settings"] as Dictionary).get(key)

func set_setting(key: String, value: Variant) -> void:
	(data["settings"] as Dictionary)[key] = value
	save_data()

func is_favorite(id: String) -> bool:
	return (data["favorites"] as Array).has(id)

func toggle_favorite(id: String) -> void:
	var fav: Array = data["favorites"]
	if fav.has(id): fav.erase(id)
	else: fav.append(id)
	save_data()

func add_recent(id: String) -> void:
	var r: Array = data["recent"]
	r.erase(id)
	r.push_front(id)
	while r.size() > 8: r.pop_back()
	save_data()

func set_last_match(mode: String, difficulty: String) -> void:
	data["last_match"] = {"mode": mode, "difficulty": difficulty}
	save_data()

func haptic(ms: int = 20) -> void:
	if setting("haptics"):
		Input.vibrate_handheld(ms)
