extends TestCase
## ControlArt painters: every control draws in every state without errors, and the helpers behave.

class Canvas extends Control:
	var fn: Callable
	func _draw() -> void:
		fn.call(self)

func _paint(f: Callable) -> void:
	var c := Canvas.new()
	c.size = Vector2(1080, 2400)
	c.fn = f
	tree.root.add_child(c)
	await wait_ms(40)
	c.queue_free()

func test_all_states_draw() -> void:
	await _paint(func(c: CanvasItem) -> void:
		for st in [{}, {"down": true}, {"active": true}, {"disabled": true}, {"cooldown": 0.5}]:
			for k in ["attack", "guard", "boost", "dodge", "charge", "brake", "gas", "steer_left", "steer_right", "shot", "bolt", "nope"]:
				ControlArt.round_button(c, Vector2(100, 100), 60.0, Tok.RED, k, st)
			ControlArt.pedal(c, Rect2(0, 0, 120, 180), "gas", Tok.GREEN, st)
			ControlArt.pedal(c, Rect2(0, 0, 120, 180), "handbrake", Tok.GOLD, st)
		ControlArt.joystick(c, Vector2(200, 200), 100.0, Vector2(300, 200), true, Tok.RED)
		ControlArt.joystick(c, Vector2(200, 200), 100.0, Vector2.ZERO, false, Tok.BLUE)
		ControlArt.dpad(c, Vector2(200, 200), 200.0, Vector2i(0, -1), Tok.RED)
		ControlArt.steering_wheel(c, Vector2(200, 200), 90.0, 0.7, true)
		ControlArt.steer_buttons(c, Vector2(100, 100), Vector2(300, 100), 60.0, -1, Tok.RED)
		ControlArt.power_slider(c, Rect2(0, 0, 80, 300), 0.7, Tok.GREEN, true, true)
		ControlArt.power_slider(c, Rect2(0, 0, 300, 80), 0.0, Tok.GREEN, false)
		ControlArt.spin_selector(c, Vector2(200, 200), 80.0, Vector2(2, 2), true)
		ControlArt.precision_aim(c, Rect2(0, 0, 400, 90), -0.5, -1)
		ControlArt.drag_indicator(c, Vector2(0, 0), Vector2(200, 100), 0.5)
		ControlArt.drag_indicator(c, Vector2(0, 0), Vector2(1, 1), 0.5)
		ControlArt.tap_target(c, Vector2(100, 100), 40.0, Tok.PURPLE, 0.4, true)
		ControlArt.reaction_pad(c, Rect2(0, 0, 400, 150), "TAP", true, false, true)
		ControlArt.score_plate(c, "YOU", 3, Tok.RED, true))
	ok(true, "drew without errors")

func test_unit_scales_and_clamps() -> void:
	near(ControlArt.unit(Vector2(1080, 2400)), 1.0, 0.001, "design width")
	near(ControlArt.unit(Vector2(300, 600)), 0.7, 0.001, "lower clamp")
	near(ControlArt.unit(Vector2(4000, 900)), 1.6, 0.001, "upper clamp")

func test_preview_scene_loads_and_handles_two_touches() -> void:
	tree.root.size = Vector2i(1080, 2409)
	var s: Control = load("res://scenes/dev/control_preview.tscn").instantiate()
	tree.root.add_child(s)
	await wait_ms(60)
	var rs: Dictionary = s.call("_live_rects")
	var a: Vector2 = (rs["attack"] as Rect2).get_center()
	var sl: Vector2 = (rs["slider"] as Rect2).get_center()
	var t1 := InputEventScreenTouch.new()
	t1.index = 0
	t1.position = a
	t1.pressed = true
	s.call("_input", t1)
	var t2 := InputEventScreenTouch.new()
	t2.index = 1
	t2.position = sl
	t2.pressed = true
	s.call("_input", t2)
	eq((s.get("_touches") as Dictionary).size(), 2, "two simultaneous touches tracked")
	ok(bool((s.get("_btn_down") as Dictionary).get("attack", false)), "attack held")
	t1.pressed = false
	s.call("_input", t1)
	ok(not bool((s.get("_btn_down") as Dictionary).get("attack", true)), "attack released independently")
	eq((s.get("_touches") as Dictionary).size(), 1, "slider touch still active")
	s.queue_free()
	await wait_ms(30)
