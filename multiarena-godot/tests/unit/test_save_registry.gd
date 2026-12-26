extends TestCase

func _wipe() -> void:
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://multiarena.json"))

func test_registry() -> void:
	var games := node("Games")
	eq(games.all.size(), 27, "27 games in catalogue")
	eq(games.all.filter(func(g): return g["playable"]).size(), 19, "19 playable in the React Native app")
	for g in games.all:
		ok(g["how"].size() > 0 and str(g["title"]) != "", "title and how-to: " + g["id"])
		ok(games.status(g) in ["rebuilding", "soon", "ready"], "valid status " + g["id"])

func test_save_roundtrip_and_recents() -> void:
	var save := node("Save")
	_wipe(); save.load_data()
	eq(save.setting("quality"), "medium", "default quality")
	save.set_setting("quality", "low")
	save.toggle_favorite("chess")
	save.add_recent("pool"); save.add_recent("chess"); save.add_recent("pool")
	save.load_data()
	eq(save.setting("quality"), "low", "setting persisted")
	ok(save.is_favorite("chess"), "favourite persisted")
	eq(save.data["recent"], ["pool", "chess"], "recent order and dedupe")
	for i in 12: save.add_recent("g%d" % i)
	eq(save.data["recent"].size(), 8, "recent capped at 8")
	_wipe()

func test_save_corrupt_and_newer_schema() -> void:
	var save := node("Save")
	_wipe()
	var f := FileAccess.open("user://multiarena.json", FileAccess.WRITE)
	f.store_string("{not json"); f.close()
	save.load_data()
	eq(save.setting("quality"), "medium", "corrupt file falls back to defaults")
	eq(FileAccess.get_file_as_string("user://multiarena.json"), "{not json", "corrupt file left untouched")
	f = FileAccess.open("user://multiarena.json", FileAccess.WRITE)
	f.store_string(JSON.stringify({"schema": 99, "settings": {"quality": "high"}})); f.close()
	save.load_data()
	eq(save.setting("quality"), "medium", "newer schema is not loaded")
	_wipe()

func test_match_stats() -> void:
	var save := node("Save")
	_wipe(); save.load_data()
	save.record_match("pingPong", "ai", "hard", 0, [7, 3], 62.0)
	save.record_match("pingPong", "ai", "hard", 1, [4, 7], 80.0)
	save.record_match("pingPong", "local", "medium", -1, [0, 0], 5.0)
	var s: Dictionary = save.game_stats("pingPong")
	eq([s["played"], s["p1_wins"], s["p2_wins"], s["draws"]], [3, 1, 1, 1], "per-game counters")
	near(float(s["seconds"]), 147.0, 0.01, "play time summed")
	eq(save.data["history"].size(), 3, "history rows")
	eq(save.data["history"][0]["mode"], "local", "newest first")
	for i in 120: save.record_match("pool", "ai", "easy", 0, [1, 0], 1.0)
	eq(save.data["history"].size(), 100, "history capped at 100")
	save.load_data()
	eq(save.game_stats("pool")["played"], 120, "stats persisted across reload")
	_wipe()
