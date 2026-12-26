extends TestCase

func _router() -> TouchRouter:
	var r := TouchRouter.new()
	r.set_zones([{"player": 1, "rect": Rect2(0, 0, 1000, 900)}, {"player": 0, "rect": Rect2(0, 900, 1000, 900)}])
	return r

func test_two_players_touch_simultaneously() -> void:
	var r := _router()
	var began: Array = []
	r.touch_began.connect(func(p: int, i: int, _pos: Vector2) -> void: began.append([p, i]))
	r.handle(touch_down(0, Vector2(100, 1200)))
	r.handle(touch_down(1, Vector2(800, 200)))
	eq(began, [[0, 0], [1, 1]], "each finger goes to its own player")
	eq(r.active_count(), 2, "two active touches")
	eq(r.owner_of(0), 0, "touch 0 owned by player 1")
	eq(r.owner_of(1), 1, "touch 1 owned by player 2")

func test_ownership_survives_crossing_zones() -> void:
	var r := _router()
	var moved: Array = []
	r.touch_moved.connect(func(p: int, i: int, _pos: Vector2, _rel: Vector2) -> void: moved.append([p, i]))
	r.handle(touch_down(3, Vector2(100, 1200)))
	r.handle(drag(3, Vector2(100, 300), Vector2(0, -900)))
	eq(moved, [[0, 3]], "drag into the other half stays with the original owner")

func test_release_and_cancel() -> void:
	var r := _router()
	var ended: Array = []
	r.touch_ended.connect(func(p: int, i: int, _pos: Vector2, _s: Vector2, _h: int, c: bool) -> void: ended.append([p, i, c]))
	r.handle(touch_down(0, Vector2(10, 1000)), 1000)
	r.handle(touch_up(0, Vector2(10, 1000)), 1250)
	r.handle(touch_down(1, Vector2(10, 100)))
	var c := touch_down(1, Vector2(10, 100)); c.canceled = true
	r.handle(c)
	eq(ended, [[0, 0, false], [1, 1, true]], "release and cancel reported")
	eq(r.active_count(), 0, "nothing left active")

func test_held_ms_and_cancel_all() -> void:
	var r := _router()
	var held: Array[int] = []
	r.touch_ended.connect(func(_p: int, _i: int, _pos: Vector2, _s: Vector2, h: int, _c: bool) -> void: held.append(h))
	r.handle(touch_down(0, Vector2(10, 1000)), 5000)
	r.handle(touch_up(0, Vector2(10, 1000)), 5420)
	eq(held, [420] as Array[int], "held time reported")
	r.handle(touch_down(2, Vector2(10, 1000)))
	r.handle(touch_down(3, Vector2(10, 100)))
	r.cancel_all()
	eq(r.active_count(), 0, "cancel_all clears")

func test_limits_and_outside_zone() -> void:
	var r := _router()
	r.max_per_player = 1
	ok(r.handle(touch_down(0, Vector2(10, 1000))), "first finger accepted")
	ok(not r.handle(touch_down(1, Vector2(20, 1000))), "second finger of same player rejected")
	ok(r.handle(touch_down(2, Vector2(20, 100))), "other player still accepted")
	ok(not r.handle(touch_down(5, Vector2(5000, 5000))), "outside every zone ignored")
	ok(r.handle(touch_down(0, Vector2(10, 1000))), "duplicate down for an owned index is swallowed")
	eq(r.count_for(0), 1, "still one finger for player 1")

func test_mouse_events_are_not_routed() -> void:
	var r := _router()
	var m := InputEventMouseButton.new()
	m.pressed = true; m.position = Vector2(10, 1000)
	ok(not r.handle(m), "mouse button ignored")
	eq(r.active_count(), 0, "no touch created from mouse")
