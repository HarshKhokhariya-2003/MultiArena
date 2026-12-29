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
		"options": {},
		"stats": {},
		"history": [],
		"profile": {"name": "You", "avatar": "fox", "color": "coral"},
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
	var audio := get_node_or_null("/root/Audio")
	if audio != null and key in ["sound", "music"]:
		audio.apply_settings()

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

const HISTORY_CAP := 100

## Records a finished match. winner: 0 = player 1, 1 = player 2, -1 = draw/abandoned.
func record_match(game_id: String, mode: String, difficulty: String, winner: int, score: Array, seconds: float) -> void:
	var stats: Dictionary = data["stats"]
	var g: Dictionary = stats.get(game_id, {"played": 0, "p1_wins": 0, "p2_wins": 0, "draws": 0, "seconds": 0.0})
	g["played"] = int(g["played"]) + 1
	if winner == 0: g["p1_wins"] = int(g["p1_wins"]) + 1
	elif winner == 1: g["p2_wins"] = int(g["p2_wins"]) + 1
	else: g["draws"] = int(g["draws"]) + 1
	g["seconds"] = float(g["seconds"]) + seconds
	stats[game_id] = g
	var h: Array = data["history"]
	h.push_front({"game": game_id, "mode": mode, "difficulty": difficulty, "winner": winner, "score": score, "seconds": roundf(seconds), "at": Time.get_unix_time_from_system()})
	while h.size() > HISTORY_CAP:
		h.pop_back()
	save_data()

func game_stats(game_id: String) -> Dictionary:
	return (data["stats"] as Dictionary).get(game_id, {"played": 0, "p1_wins": 0, "p2_wins": 0, "draws": 0, "seconds": 0.0})

## The player's chosen name, or `fallback` when it is still the default.
func profile_name(fallback: String = "You") -> String:
	var n := str((data["profile"] as Dictionary).get("name", "You")).strip_edges()
	return fallback if (n == "" or n == "You") else n

func set_profile(player_name: String, avatar: String, color: String) -> void:
	var n := player_name.strip_edges().left(12)
	data["profile"] = {"name": n if n != "" else "You", "avatar": avatar, "color": color}
	save_data()

## Forgets match statistics and history (the profile and settings stay).
func clear_history() -> void:
	data["stats"] = {}
	data["history"] = []
	save_data()
