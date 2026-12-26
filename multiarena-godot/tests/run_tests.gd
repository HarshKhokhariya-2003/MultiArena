extends SceneTree
## Minimal assertion runner for Stage B. Run: godot --headless --path . --script tests/run_tests.gd
var _fails := 0
var _n := 0

func check(cond: bool, name: String) -> void:
	_n += 1
	if not cond:
		_fails += 1
		print("FAIL ", name)

func _init() -> void:
	await process_frame
	var save: Node = root.get_node("Save")
	var games: Node = root.get_node("Games")
	# registry
	check(games.all.size() == 27, "27 games in catalogue")
	check(games.all.filter(func(g): return g["playable"]).size() == 19, "19 playable in React Native")
	check(games.ready_games().size() == 0, "no game claims to be ready yet")
	for g in games.all:
		check(g["how"].size() > 0 and str(g["title"]) != "", "game has title and how-to: " + g["id"])
		check(games.status(g) in ["rebuilding", "soon", "ready"], "valid status " + g["id"])
	# save: defaults, roundtrip, corrupt file safety
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://multiarena.json"))
	save.load_data()
	check(save.setting("quality") == "medium", "default quality")
	save.set_setting("quality", "low")
	save.toggle_favorite("chess")
	save.add_recent("pool"); save.add_recent("chess"); save.add_recent("pool")
	save.load_data()
	check(save.setting("quality") == "low", "setting persisted")
	check(save.is_favorite("chess"), "favourite persisted")
	check(save.data["recent"] == ["pool", "chess"], "recent order and dedupe")
	for i in 12: save.add_recent("g%d" % i)
	check(save.data["recent"].size() == 8, "recent capped at 8")
	var f := FileAccess.open("user://multiarena.json", FileAccess.WRITE)
	f.store_string("{not json"); f.close()
	save.load_data()
	check(save.setting("quality") == "medium", "corrupt file falls back to defaults")
	check(FileAccess.get_file_as_string("user://multiarena.json") == "{not json", "corrupt file left untouched until next save")
	f = FileAccess.open("user://multiarena.json", FileAccess.WRITE)
	f.store_string(JSON.stringify({"schema": 99, "settings": {"quality": "high"}})); f.close()
	save.load_data()
	check(save.setting("quality") == "medium", "newer schema is not loaded")
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://multiarena.json"))
	print("TESTS_DONE checks=", _n, " fails=", _fails)
	quit(_fails)
