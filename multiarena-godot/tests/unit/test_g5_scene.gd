extends TestCase
## Five in a Row scene: tapping intersections, zoom and pan, confirm-to-place, a win, the exact-five rule.

func _boot(extra: Dictionary = {}) -> Control:
	var a := {"game": "fiveInARow", "mode": "local", "difficulty": "medium", "points": 7, "rounds": 1, "board": "compact", "rules": "freestyle", "games": "1", "theme": "traditionalBamboo", "style": "traditional", "first": "you", "timer": "0", "undo": "off", "hints": "off", "practice": "off", "confirm": "off"}
	a.merge(extra, true)
	Router.args = a
	tree.root.size = Vector2i(1080, 2409)
	var g: Control = load("res://games/five_in_a_row/g5_game.tscn").instantiate()
	tree.root.add_child(g)
	await wait_ms(60)
	return g

func _tap(g: Control, cell: int) -> void:
	g.call("_tap", g.call("_center", cell))

func test_tap_places_a_stone_on_the_nearest_intersection() -> void:
	var g: Control = await _boot()
	await wait_ms(3600)
	var b: LineBoard = g.get("board")
	eq(b.w, 9, "9 x 9 board")
	var p: Vector2 = g.call("_center", 40)
	g.call("_tap", p + Vector2(10, -8))
	eq(b.cells[40], 1, "a tap close to the centre point places there")
	g.call("_tap", g.call("_center", 0) + Vector2(-60, -60))
	eq(b.history.size(), 1, "a tap far outside the board does nothing")
	g.queue_free()
	await wait_ms(30)

func test_five_in_a_row_wins() -> void:
	var g: Control = await _boot()
	await wait_ms(3600)
	var b: LineBoard = g.get("board")
	for i in 5:
		_tap(g, 36 + i)
		await wait_ms(330)
		if i < 4:
			_tap(g, 9 + i)
			await wait_ms(330)
	eq(b.outcome, 1, "five in a row wins")
	await wait_ms(2300)
	var life: MatchLifecycle = g.get("life")
	ok(life.state != MatchLifecycle.State.PLAYING, "match over")
	g.queue_free()
	await wait_ms(30)

func test_confirm_mode_needs_a_second_tap() -> void:
	var g: Control = await _boot({"confirm": "on"})
	await wait_ms(3600)
	var b: LineBoard = g.get("board")
	_tap(g, 40)
	eq(b.history.size(), 0, "first tap only selects")
	eq(int(g.get("pending")), 40, "the spot is pending")
	_tap(g, 41)
	eq(int(g.get("pending")), 41, "tapping elsewhere moves the selection")
	g.call("_tap", (g.call("_confirm_rect") as Rect2).get_center())
	eq(b.cells[41], 1, "the PLACE button puts the stone down")
	g.queue_free()
	await wait_ms(30)

func test_zoom_keeps_the_point_and_taps_follow_the_view() -> void:
	var g: Control = await _boot({"board": "extended"})
	await wait_ms(3600)
	var b: LineBoard = g.get("board")
	var focus: Vector2 = g.call("_center", 100)
	g.call("_zoom_at", 2.0, focus)
	ok(float(g.get("scale_z")) > 1.9, "zoomed in")
	var after: Vector2 = g.call("_center", 100)
	ok(after.distance_to(focus) < 3.0, "the focus point stays under the fingers (%s vs %s)" % [str(after), str(focus)])
	_tap(g, 100)
	eq(b.cells[100], 1, "a tap on the zoomed view hits the right intersection")
	g.queue_free()
	await wait_ms(30)

func test_exact_five_ignores_six() -> void:
	var g: Control = await _boot({"rules": "exact"})
	await wait_ms(3600)
	var b: LineBoard = g.get("board")
	for c in [0, 1, 2, 3, 5]:
		b.turn = 1
		b.play(36 + c)
	b.turn = 1
	b.play(36 + 4)
	eq(b.outcome, 0, "six in a row does not win under exact five")
	g.queue_free()
	await wait_ms(30)
