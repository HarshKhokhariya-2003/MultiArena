extends TestCase
## Number Clash scene: boots, taps select tiles, CLAIM scores, two seats, match ends.

func _boot(extra: Dictionary = {}) -> Control:
	var a := {"game": "numberClash", "mode": "ai", "difficulty": "medium", "points": 7, "rounds": 1, "strength": "beginner", "count": "5", "maxnum": "15", "look": "ocean"}
	a.merge(extra, true)
	Router.args = a
	tree.root.size = Vector2i(1080, 2409)
	var g: Control = load("res://games/number_clash/nc_scene.tscn").instantiate()
	tree.root.add_child(g)
	await wait_ms(60)
	await wait_ms(3600)
	return g

func _tile_pos(g: Control, p: int, i: int) -> Vector2:
	var r: Rect2 = g.call("_tile_rect", i)
	return (g.call("_xf", p) as Transform2D) * r.get_center()

func _claim_pos(g: Control, p: int) -> Vector2:
	var r: Rect2 = g.get("CLAIM_RECT")
	return (g.call("_xf", p) as Transform2D) * r.get_center()

func test_boots_every_look() -> void:
	for lk in NcConfig.theme_ids():
		var g: Control = await _boot({"look": lk})
		ok(g.get("started"), "%s started" % lk)
		eq((g.get("world") as NcWorld).tiles.size(), 12, "twelve tiles")
		g.queue_free()
		await wait_ms(30)

func test_touch_maps_to_tiles_and_claim_for_both_seats() -> void:
	var g: Control = await _boot({"mode": "local"})
	for p in 2:
		for i in [0, 5, 11]:
			eq(g.call("_hit", p, _tile_pos(g, p, i)), i, "player %d tile %d" % [p, i])
		eq(g.call("_hit", p, _claim_pos(g, p)), -2, "player %d claim" % p)
	g.queue_free()
	await wait_ms(30)

func test_touch_selects_and_a_correct_claim_scores() -> void:
	var g: Control = await _boot()
	var w: NcWorld = g.get("world")
	var sols := w.solutions()
	sols.sort_custom(func(a: Array, b: Array) -> bool: return a.size() < b.size())
	for i in sols[0]:
		g.call("_on_began", 0, 0, _tile_pos(g, 0, int(i)))
	eq(w.sum_of(0), w.target, "sum reached by touch")
	g.call("_on_began", 0, 0, _claim_pos(g, 0))
	eq(w.round_wins[0], 1, "round won by touch")
	ok(w.score[0] >= 1, "scored")
	g.queue_free()
	await wait_ms(30)

func test_two_player_seats_are_separate() -> void:
	var g: Control = await _boot({"mode": "local"})
	var w: NcWorld = g.get("world")
	eq(w.ai_level, "", "no computer")
	g.call("_on_began", 1, 0, _tile_pos(g, 1, 4))
	eq(w.sel[1], [4], "player two selected")
	eq((w.sel[0] as Array).size(), 0, "player one did not")
	g.queue_free()
	await wait_ms(30)

func test_the_match_ends_and_shows_results() -> void:
	var g: Control = await _boot()
	var w: NcWorld = g.get("world")
	var l: MatchLifecycle = g.get("life")
	w.round_no = w.rounds
	w.score[0] = 9
	w.step(NcWorld.ROUND_T + 0.5)
	await wait_ms(3500)
	ok(w.over, "over")
	eq(l.state, MatchLifecycle.State.MATCH_COMPLETE, "results shown")
	g.queue_free()
	await wait_ms(30)
