extends TestCase
## Profile, statistics and history: saved values, names in games, clearing, and the profile and recent screens.

func _wipe() -> void:
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://multiarena.json"))

func _count(n: Node, cls: String) -> int:
	var c := 0
	for ch in n.get_children():
		if ch.get_class() == cls:
			c += 1
		c += _count(ch, cls)
	return c

func _texts(n: Node, out: Array) -> void:
	if n is Label:
		out.append((n as Label).text)
	if n is Button:
		out.append((n as Button).text)
	for ch in n.get_children():
		_texts(ch, out)

func test_profile_defaults_and_saving() -> void:
	var save := node("Save")
	_wipe(); save.load_data()
	eq(save.profile_name("You"), "You", "default name")
	eq(save.profile_name("Player 1"), "Player 1", "fallback when the name is still the default")
	save.set_profile("  Harsh the Magnificent  ", "owl", "teal")
	eq(save.data["profile"]["name"], "Harsh the Ma", "trimmed and capped at 12 characters")
	eq(save.data["profile"]["avatar"], "owl", "avatar saved")
	save.load_data()
	eq(save.data["profile"]["color"], "teal", "colour persisted")
	eq(save.profile_name("You"), "Harsh the Ma", "chosen name is used")
	save.set_profile("   ", "fox", "coral")
	eq(save.data["profile"]["name"], "You", "an empty name falls back to the default")
	_wipe()

func test_profile_name_reaches_the_game() -> void:
	var save := node("Save")
	_wipe(); save.load_data()
	save.set_profile("Mira", "cat", "blue")
	var router := node("Router")
	router.set("args", {"game": "pingPong", "mode": "ai", "difficulty": "medium", "points": 7, "rounds": 1})
	var g: Control = load("res://games/ping_pong/ping_pong_game.tscn").instantiate()
	tree.root.add_child(g)
	await wait_ms(80)
	eq((g.get("player_names") as Array)[0], "Mira", "one player: the profile name")
	eq((g.get("player_names") as Array)[1], "Computer", "computer's name")
	g.queue_free()
	await wait_ms(30)
	router.set("args", {"game": "quickTap", "mode": "local", "difficulty": "medium", "points": 7, "rounds": 1, "play": "duel"})
	var h: Control = load("res://games/quick_tap/qt_scene.tscn").instantiate()
	tree.root.add_child(h)
	await wait_ms(80)
	eq((h.get("player_names") as Array)[0], "Mira", "two players: player one keeps the name")
	eq((h.get("player_names") as Array)[1], "Player 2", "player two default")
	h.queue_free()
	await wait_ms(30)
	_wipe()

func test_clear_history_keeps_the_profile() -> void:
	var save := node("Save")
	_wipe(); save.load_data()
	save.set_profile("Mira", "bear", "gold")
	save.record_match("chess", "ai", "hard", 0, [1, 0], 100.0)
	eq(save.data["history"].size(), 1, "recorded")
	save.clear_history()
	eq(save.data["history"].size(), 0, "history cleared")
	eq((save.data["stats"] as Dictionary).size(), 0, "stats cleared")
	eq(save.data["profile"]["name"], "Mira", "profile untouched")
	_wipe()

func test_profile_screen_shows_stats_and_history() -> void:
	var save := node("Save")
	_wipe(); save.load_data()
	save.record_match("pingPong", "ai", "hard", 0, [7, 3], 62.0)
	save.record_match("chess", "local", "medium", 1, [0, 1], 300.0)
	save.record_match("pingPong", "ai", "hard", -1, [5, 5], 40.0)
	var s: Control = load("res://scenes/profile/profile.tscn").instantiate()
	tree.root.add_child(s)
	await wait_ms(120)
	var texts: Array = []
	_texts(s, texts)
	var joined := " | ".join(texts)
	ok(joined.contains("Ping Pong"), "game title listed")
	ok(joined.contains("Won"), "a win is shown")
	ok(joined.contains("Draw"), "a draw is shown")
	ok(joined.contains("Player 2 won"), "a two-player result is shown")
	ok(joined.contains("1 won · 0 lost · 1 drawn"), "computer record: " + joined.substr(0, 0))
	ok(joined.contains("SAVE PROFILE") or joined.contains("PROFILE SAVED"), "save button present")
	s.queue_free()
	await wait_ms(30)
	_wipe()

func test_profile_screen_empty_state_and_editing() -> void:
	var save := node("Save")
	_wipe(); save.load_data()
	var s: Control = load("res://scenes/profile/profile.tscn").instantiate()
	tree.root.add_child(s)
	await wait_ms(120)
	var texts: Array = []
	_texts(s, texts)
	ok(" | ".join(texts).contains("No matches yet."), "empty history message")
	var btn: Button = s.get("_save_btn")
	ok(btn.disabled, "nothing to save yet")
	(s.get("_name_edit") as LineEdit).text = "Zed"
	s.call("_refresh_save")
	ok(not btn.disabled, "edited name enables saving")
	s.call("_save_profile")
	eq(save.data["profile"]["name"], "Zed", "saved")
	ok(btn.disabled, "disabled again after saving")
	s.queue_free()
	await wait_ms(30)
	_wipe()

func test_recent_chip_lists_played_games() -> void:
	var save := node("Save")
	_wipe(); save.load_data()
	save.add_recent("chess")
	save.add_recent("pool")
	var router := node("Router")
	router.set("args", {"mode": "ai"})
	var s: Control = load("res://scenes/collection/collection.tscn").instantiate()
	tree.root.add_child(s)
	await wait_ms(120)
	s.call("_set_cat", "recent")
	await wait_ms(120)
	var grid: GridContainer = s.get("_grid")
	var live := 0
	for c in grid.get_children():
		if not c.is_queued_for_deletion():
			live += 1
	eq(live, 2, "two recent games")
	s.queue_free()
	await wait_ms(30)
	_wipe()

func test_android_back_pauses_a_game_and_leaves_menus() -> void:
	eq(ProjectSettings.get_setting("application/config/quit_on_go_back"), false, "Back no longer closes the app by itself")
	var router := node("Router")
	router.set("args", {"game": "quickTap", "mode": "local", "difficulty": "medium", "points": 7, "rounds": 1, "play": "duel"})
	var g: Control = load("res://games/quick_tap/qt_scene.tscn").instantiate()
	tree.root.add_child(g)
	var old := tree.current_scene
	tree.current_scene = g
	await wait_ms(80)
	await wait_ms(3600)
	var life: MatchLifecycle = g.get("life")
	eq(life.state, MatchLifecycle.State.PLAYING, "playing")
	router.call("on_back")
	eq(life.state, MatchLifecycle.State.PAUSED, "Back pauses the game")
	router.call("on_back")
	await wait_ms(200)
	ok(life.state != MatchLifecycle.State.PAUSED, "a second Back resumes it")
	tree.current_scene = old
	g.queue_free()
	await wait_ms(30)
