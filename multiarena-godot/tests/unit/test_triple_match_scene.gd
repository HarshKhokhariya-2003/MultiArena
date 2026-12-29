extends TestCase
## Triple Match scene: boots, taps pick objects, two-player zones, match ends.

func _boot(extra: Dictionary = {}) -> Control:
	var a := {"game": "tripleMatch", "mode": "ai", "difficulty": "medium", "points": 7, "rounds": 1, "strength": "beginner", "seconds": "60", "size": "normal", "kinds": "normal", "theme": "mint", "motion": "quick"}
	a.merge(extra, true)
	Router.args = a
	tree.root.size = Vector2i(1080, 2409)
	var g: Control = load("res://games/triple_match/tm_scene.tscn").instantiate()
	tree.root.add_child(g)
	await wait_ms(60)
	await wait_ms(3600)
	return g

func _centre(g: Control, p: int, idx: int) -> Vector2:
	var w: TmWorld = g.get("world")
	var cs: float = 960.0 / w.cols
	var q := Vector2((idx % w.cols + 0.5) * cs, (idx / w.cols + 0.5) * cs)
	return (g.call("_xf", p) as Transform2D) * q

func test_boots_every_size_and_theme() -> void:
	for sz in TmConfig.SIZES:
		for th in TmConfig.theme_ids():
			var g: Control = await _boot({"size": sz, "theme": th})
			var w: TmWorld = g.get("world")
			eq(w.cols, int(TmConfig.SIZES[sz][0]), "%s columns" % sz)
			ok(g.get("started"), "%s/%s started" % [sz, th])
			g.queue_free()
			await wait_ms(30)

func test_touch_positions_map_to_cells() -> void:
	var g: Control = await _boot({"mode": "local"})
	for p in 2:
		for idx in [0, 6, 24]:
			eq(g.call("_cell_at", p, _centre(g, p, idx)), idx, "player %d cell %d" % [p, idx])
	g.queue_free()
	await wait_ms(30)

func test_taps_select_and_clear_a_group() -> void:
	var g: Control = await _boot()
	var w: TmWorld = g.get("world")
	var grp := w.find_group(0)
	for i in grp:
		g.call("_on_began", 0, 0, _centre(g, 0, int(i)))
	eq(w.groups[0], 1, "the touch cleared a group")
	eq(w.score[0], TmWorld.BASE_PTS, "scored")
	g.queue_free()
	await wait_ms(30)

func test_two_player_has_no_computer_and_seats_are_separate() -> void:
	var g: Control = await _boot({"mode": "local"})
	var w: TmWorld = g.get("world")
	eq(w.ai_level, "", "no computer")
	g.call("_on_began", 1, 0, _centre(g, 1, 5))
	eq((w.sel[1] as Array).size(), 1, "player two picked")
	eq((w.sel[0] as Array).size(), 0, "player one did not")
	g.queue_free()
	await wait_ms(30)

func test_the_match_ends_and_shows_results() -> void:
	var g: Control = await _boot()
	var w: TmWorld = g.get("world")
	var l: MatchLifecycle = g.get("life")
	w.score[0] = 9
	w.clock = w.limit - 0.05
	await wait_ms(2000)
	ok(w.over, "time ran out")
	eq(l.state, MatchLifecycle.State.MATCH_COMPLETE, "results shown")
	g.queue_free()
	await wait_ms(30)
