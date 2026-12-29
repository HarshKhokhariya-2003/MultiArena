extends TestCase
## Line Them Up scene: boots, touches place pieces, palette picks colours, the computer replies, the match ends.

func _boot(extra: Dictionary = {}) -> Control:
	var a := {"game": "lineThemUp", "mode": "ai", "difficulty": "medium", "points": 7, "rounds": 1, "strength": "beginner", "goal": "3", "board": "6", "len": "3", "colors": "3", "diag": "on", "look": "wood", "motion": "quick"}
	a.merge(extra, true)
	Router.args = a
	tree.root.size = Vector2i(1080, 2409)
	var g: Control = load("res://games/line_them_up/ltu_scene.tscn").instantiate()
	tree.root.add_child(g)
	await wait_ms(60)
	await wait_ms(3600)
	return g

func test_boots_every_board_and_look() -> void:
	for b in ["5", "6", "7"]:
		for lk in LtuConfig.look_ids():
			var g: Control = await _boot({"board": b, "look": lk})
			eq((g.get("world") as LtuWorld).size, int(b), "board %s" % b)
			ok(g.get("started"), "%s started" % lk)
			g.queue_free()
			await wait_ms(30)

func test_touch_places_the_chosen_colour_and_computer_replies() -> void:
	var g: Control = await _boot()
	var w: LtuWorld = g.get("world")
	var pal: Rect2 = g.call("_palette_rect", 0, 1)
	g.call("_on_began", 0, 0, pal.get_center())
	eq((g.get("pick") as Array)[0], 1, "colour chosen")
	var cell := 14
	g.call("_on_began", 0, 0, g.call("_cell_centre", cell))
	eq(w.cells[cell], 1, "piece placed in the chosen colour")
	eq(w.current, 1, "computer's turn")
	g.call("_on_began", 0, 0, g.call("_cell_centre", 3))
	eq(w.cells[3], -1, "taps are ignored on the computer's turn")
	await wait_ms(2600)
	eq(w.moves, 2, "the computer moved")
	eq(w.current, 0, "back to the player")
	g.queue_free()
	await wait_ms(30)

func test_two_player_alternates_with_the_current_palette() -> void:
	var g: Control = await _boot({"mode": "local"})
	var w: LtuWorld = g.get("world")
	g.call("_on_began", 0, 0, g.call("_cell_centre", 0))
	eq(w.current, 1, "player two next")
	var pal: Rect2 = g.call("_palette_rect", 1, 2)
	g.call("_on_began", 0, 0, pal.get_center())
	eq((g.get("pick") as Array)[1], 2, "player two's colour")
	g.call("_on_began", 0, 0, g.call("_cell_centre", 1))
	eq(w.cells[1], 2, "placed with player two's colour")
	g.queue_free()
	await wait_ms(30)

func test_a_scoring_move_and_the_match_end() -> void:
	var g: Control = await _boot({"mode": "local", "goal": "3"})
	var w: LtuWorld = g.get("world")
	var l: MatchLifecycle = g.get("life")
	w.cells[0] = 0
	w.cells[1] = 0
	w.score[0] = 2
	g.call("play_move", 2, 0)
	eq(w.score[0], 3, "line scored")
	ok(w.over, "goal reached")
	await wait_ms(2200)
	eq(l.state, MatchLifecycle.State.MATCH_COMPLETE, "results shown")
	g.queue_free()
	await wait_ms(30)
