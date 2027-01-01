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

# ---- real touch events: pinch, pan, and no stray stones during multi-touch -----------------------
func _touch(g: Control, idx: int, pos: Vector2, pressed: bool) -> void:
	var e := InputEventScreenTouch.new()
	e.index = idx
	e.position = pos
	e.pressed = pressed
	g.call("_input", e)
	await tree.process_frame

func _drag(g: Control, idx: int, from: Vector2, to: Vector2) -> void:
	var e := InputEventScreenDrag.new()
	e.index = idx
	e.position = to
	e.relative = to - from
	g.call("_input", e)
	await tree.process_frame

func _pinch(g: Control, mid: Vector2, from_half: float, to_half: float, steps: int = 8) -> void:
	await _touch(g, 0, mid - Vector2(from_half, 0), true)
	await _touch(g, 1, mid + Vector2(from_half, 0), true)
	var prev := from_half
	for i in range(1, steps + 1):
		var h := lerpf(from_half, to_half, float(i) / steps)
		await _drag(g, 0, mid - Vector2(prev, 0), mid - Vector2(h, 0))
		await _drag(g, 1, mid + Vector2(prev, 0), mid + Vector2(h, 0))
		prev = h
	await _touch(g, 1, mid + Vector2(to_half, 0), false)
	await _touch(g, 0, mid - Vector2(to_half, 0), false)

func test_pinch_zoom_is_limited_and_places_no_stone() -> void:
	var g: Control = await _boot({"board": "extended"})
	await wait_ms(3600)
	var b: LineBoard = g.get("board")
	var mid: Vector2 = g.call("_center", 180)
	await _pinch(g, mid, 60.0, 260.0)
	var z1 := float(g.get("scale_z"))
	ok(z1 > 1.5, "pinching out zooms in (%.2f)" % z1)
	eq(b.history.size(), 0, "no stone placed by the pinch, including when the fingers lift")
	await _pinch(g, mid, 40.0, 900.0, 14)
	ok(float(g.get("scale_z")) <= 3.6 + 0.001, "zoom never exceeds the maximum (%.2f)" % float(g.get("scale_z")))
	await _pinch(g, mid, 600.0, 20.0, 16)
	await _pinch(g, mid, 600.0, 20.0, 16)
	ok(float(g.get("scale_z")) >= 1.0 - 0.001, "zoom never goes below 1.0 (%.2f)" % float(g.get("scale_z")))
	eq(b.history.size(), 0, "still no stone after repeated pinches")
	g.queue_free()
	await wait_ms(30)

func test_pan_when_zoomed_moves_the_view_without_placing() -> void:
	var g: Control = await _boot({"board": "extended"})
	await wait_ms(3600)
	var b: LineBoard = g.get("board")
	g.call("_zoom_at", 2.5, g.call("_center", 180))
	var before: Vector2 = g.get("off")
	var start: Vector2 = (g.call("_box") as Rect2).get_center()
	await _touch(g, 0, start, true)
	var pos := start
	for i in 6:
		var nxt := pos + Vector2(-25, -15)
		await _drag(g, 0, pos, nxt)
		pos = nxt
	await _touch(g, 0, pos, false)
	ok((g.get("off") as Vector2).distance_to(before) > 40.0, "a one-finger drag pans the zoomed board")
	eq(b.history.size(), 0, "dragging does not place a stone")
	# the same zoomed view still resolves taps to the right intersection
	_tap(g, 150)
	ok(b.cells[150] == 1 or g.call("_cell_at", g.call("_center", 150)) == -1, "tap after panning follows the view (or lands off-screen)")
	g.queue_free()
	await wait_ms(30)

func test_tap_after_pinch_places_on_the_right_cell() -> void:
	var g: Control = await _boot({"board": "extended"})
	await wait_ms(3600)
	var b: LineBoard = g.get("board")
	var mid: Vector2 = g.call("_center", 180)
	await _pinch(g, mid, 60.0, 220.0)
	var target := 0
	for c in range(b.cells.size()):
		var p: Vector2 = g.call("_center", c)
		if (g.call("_box") as Rect2).grow(-60.0).has_point(p):
			target = c
			break
	await _touch(g, 0, g.call("_center", target), true)
	await _touch(g, 0, g.call("_center", target), false)
	eq(b.cells[target], 1, "a real touch tap after zooming places on the tapped intersection")
	g.queue_free()
	await wait_ms(30)
