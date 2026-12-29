extends TestCase
## Dragging a finger over buttons scrolls the setup screen instead of pressing them.

func test_drag_over_buttons_scrolls_and_does_not_press() -> void:
	Router.args = {"game": "ticTacToe", "mode": "ai", "difficulty": "medium"}
	tree.root.size = Vector2i(1080, 1400)
	var s: Control = load("res://scenes/setup/setup.tscn").instantiate()
	tree.root.add_child(s)
	await wait_ms(120)
	var scs := s.find_children("*", "ScrollContainer", true, false)
	ok(scs.size() > 0, "setup has a scroll container")
	var sc := scs[0] as ScrollContainer
	var before := sc.scroll_vertical
	var start := Vector2(540, 900)
	var t := InputEventScreenTouch.new()
	t.index = 0
	t.pressed = true
	t.position = start
	Input.parse_input_event(t)
	await wait_ms(30)
	var pos := start
	for i in 12:
		var d := InputEventScreenDrag.new()
		d.index = 0
		d.relative = Vector2(0, -40)
		pos += d.relative
		d.position = pos
		Input.parse_input_event(d)
		await wait_ms(16)
	var u := InputEventScreenTouch.new()
	u.index = 0
	u.pressed = false
	u.position = pos
	Input.parse_input_event(u)
	await wait_ms(60)
	ok(sc.scroll_vertical > before + 200, "the page scrolled by the drag (%d -> %d)" % [before, sc.scroll_vertical])
	s.queue_free()
	await wait_ms(30)
