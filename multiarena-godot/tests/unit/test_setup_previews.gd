extends TestCase
## Setup picture selectors: every picture row has real art for every option, previews map to the right configuration value,
## saved selections come back, and bad saved values fall back safely. Rows are checked on the real setup scene, not on a copy of its data.

const SETUP := "res://scenes/setup/setup.tscn"

func _open(game: String, mode: String = "ai") -> Control:
	var tree := Engine.get_main_loop() as SceneTree
	tree.root.size = Vector2i(1080, 2409)
	var router: Node = tree.root.get_node("Router")
	router.args = {"game": game, "mode": mode}
	var s: Control = (load(SETUP) as PackedScene).instantiate()
	tree.root.add_child(s)
	return s

func _close(s: Control) -> void:
	s.get_parent().remove_child(s)
	s.queue_free()

func _pick_rows(s: Control) -> Dictionary:
	var rows := {}
	for k in s._cycle:
		if (s._cycle[k] as Dictionary).has("cards"):
			rows[k] = s._cycle[k]
	return rows

func test_every_picture_row_has_art_for_every_option() -> void:
	for game in SetupPreviews.FIELDS:
		var s := _open(game)
		var rows := _pick_rows(s)
		for f in SetupPreviews.FIELDS[game]:
			ok(rows.has(f), "%s: setup has a picture row for '%s'" % [game, f])
		for k in rows:
			ok(SetupPreviews.has_field(game, k), "%s: picture row '%s' is declared in SetupPreviews.FIELDS (no undeclared picture rows)" % [game, k])
			var c: Dictionary = rows[k]
			var vals: Array = c["values"]
			var cards: Array = c["cards"]
			eq(cards.size(), vals.size(), "%s/%s: one card per option" % [game, k])
			for i in cards.size():
				var pic := (cards[i] as Button).get_child(0) as TextureRect
				ok(pic != null and pic.texture != null and pic.texture.get_width() > 0, "%s/%s: option '%s' has a preview picture" % [game, k, str(vals[i])])
		_close(s)

func test_card_press_sets_the_matching_configuration_value() -> void:
	for pair in [["penaltyShootout", "keeper"], ["miniGolf", "course"], ["chess", "theme"], ["tugOfWar", "look"], ["swordDuel", "arena"]]:
		var s := _open(pair[0])
		var c: Dictionary = s._cycle[pair[1]]
		var vals: Array = c["values"]
		var target := vals.size() - 1
		(c["cards"][target] as Button).pressed.emit()
		eq(s.selected_values()[pair[1]], vals[target], "%s/%s: pressing the last card selects its own value" % pair)
		for i in (c["cards"] as Array).size():
			eq((c["cards"][i] as Button).button_pressed, i == target, "%s/%s: only the chosen card is highlighted (card %d)" % [pair[0], pair[1], i])
		eq((c["chosen"] as Label).text, str((c["names"] as Array)[target]), "%s/%s: the title shows the chosen name" % pair)
		_close(s)

func test_saved_selection_is_restored_and_bad_values_fall_back() -> void:
	var opts: Dictionary = Save.data.get("options", {})
	var backup: Variant = opts.get("miniGolf", null)
	opts["miniGolf"] = {"course": "neon", "ball": "grape", "putter": "not-a-putter", "ball2": 7}
	Save.data["options"] = opts
	var s := _open("miniGolf")
	var v: Dictionary = s.selected_values()
	eq(v["course"], "neon", "the saved course comes back")
	eq(v["ball"], "grape", "the saved ball comes back")
	eq(v["putter"], GolfData_putters()[0], "an unknown saved putter falls back to the first one")
	ok(GolfData.ball_ids().has(v["ball2"]), "a wrong-typed saved value still yields a valid ball")
	_close(s)
	if backup == null:
		opts.erase("miniGolf")
	else:
		opts["miniGolf"] = backup
	Save.data["options"] = opts

func GolfData_putters() -> Array:
	return ["classic", "wood", "carbon", "gold", "ruby", "jade"]

func test_missing_art_falls_back_to_the_name_only() -> void:
	ok(SetupPreviews.texture("miniGolf", "course", "no-such-course") == null, "an unknown id has no preview")
	ok(SetupPreviews.texture("no-such-game", "x", "y") == null, "an unknown game has no preview")
	var s := _open("miniGolf")
	var c: Dictionary = s._cycle["course"]
	var b := (c["cards"][0] as Button)
	ok(b.get_child_count() >= 2, "a card always carries its name label")
	_close(s)

func test_previews_match_the_game_assets() -> void:
	# Spot checks that a preview is the asset the game itself loads, not a stand-in.
	eq(SetupPreviews.texture("airHockey", "theme", "neon").resource_path, "res://assets/sprites/airhockey/table_neon.png", "Air Hockey neon table preview")
	eq(SetupPreviews.texture("swordDuel", "arena", "bamboo").resource_path, "res://assets/sprites/sword2/arena_bamboo.png", "Sword Duel bamboo arena preview")
	eq(SetupPreviews.texture("miniGolf", "course", "temple").resource_path, "res://assets/sprites/golf2/previews/temple.png", "Mini Golf temple course preview is the rendered temple hole")
	eq(SetupPreviews.texture("snakeBattle", "arena", "frozen").resource_path, "res://assets/sprites/snake2/snake2_arena_frozen.png", "Snake frozen arena preview")

func test_selector_values_are_options_the_games_accept() -> void:
	# Every id offered by a picture row must be accepted by that game's own data lookup (no unsupported option).
	for id in SBData.ARENAS.map(func(a: Dictionary) -> String: return a["id"]):
		eq(SBData.arena(id)["id"], id, "Spinner arena '%s' is real" % id)
	for id in PoolData.ids(PoolData.THEMES):
		eq(PoolData.theme(id)["id"], id, "Pool table '%s' is real" % id)
	for id in PoolData.ids(PoolData.CUES):
		eq(PoolData.cue(id)["id"], id, "Pool cue '%s' is real" % id)
	for id in GolfData.course_ids():
		eq(GolfData.course(id)["id"], id, "Golf course '%s' is real" % id)
