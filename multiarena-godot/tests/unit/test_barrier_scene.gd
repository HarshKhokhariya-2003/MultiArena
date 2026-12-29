extends TestCase
## Barrier Battle scene: stepping and placing barriers by touch, the computer's reply, the end of a game.

func _boot(extra: Dictionary = {}) -> Control:
	var a := {"game": "barrierBattle", "mode": "ai", "difficulty": "medium", "points": 7, "rounds": 1, "size": "7", "walls": "6", "games": "1", "theme": "mint", "first": "you"}
	a.merge(extra, true)
	Router.args = a
	tree.root.size = Vector2i(1080, 2409)
	var g: Control = load("res://games/barrier_battle/barrier_game.tscn").instantiate()
	tree.root.add_child(g)
	await wait_ms(60)
	return g

func _center(g: Control, c: Vector2i) -> Vector2:
	return g.call("_center", c)

func test_step_by_touch_then_computer_replies() -> void:
	var g: Control = await _boot()
	await wait_ms(3600)
	var b: BarrierBoard = g.get("board")
	eq(str(g.get("phase")), "play", "human first")
	var to := b.pos[0] + Vector2i(0, -1)
	g.call("_finger", "up", _center(g, to))
	eq(b.pos[0], to, "stepped forward")
	var plies := b.plies
	for i in 60:
		await wait_ms(100)
		if b.plies > plies:
			break
	ok(b.plies >= plies + 1, "the computer answered")
	g.queue_free()
	await wait_ms(30)

func test_illegal_step_is_ignored() -> void:
	var g: Control = await _boot()
	await wait_ms(3600)
	var b: BarrierBoard = g.get("board")
	var before := b.pos[0]
	g.call("_finger", "up", _center(g, Vector2i(0, 0)))
	eq(b.pos[0], before, "far cell ignored")
	g.queue_free()
	await wait_ms(30)

func test_placing_a_barrier_by_touch() -> void:
	var g: Control = await _boot()
	await wait_ms(3600)
	var b: BarrierBoard = g.get("board")
	var mr: Rect2 = g.call("_mode_rect", true)
	g.call("_finger", "down", mr.get_center())
	ok(bool(g.get("mode_wall")), "barrier mode on")
	var o: Vector2 = g.call("_org")
	var cs: float = g.call("_cs")
	var corner := o + Vector2(3, 3) * cs + Vector2(6, 0)      # on the horizontal groove
	g.call("_finger", "move", corner)
	ok(not (g.get("hover") as Dictionary).is_empty(), "a ghost barrier follows the finger")
	g.call("_finger", "up", corner)
	eq(b.walls_left[0], 5, "one barrier used")
	ok(b.has_h(2, 2), "horizontal barrier at the corner")
	g.queue_free()
	await wait_ms(30)

func test_reaching_the_far_side_ends_the_game() -> void:
	var g: Control = await _boot()
	await wait_ms(3600)
	var b: BarrierBoard = g.get("board")
	b.pos[0] = Vector2i(2, 1)
	g.call("_finger", "up", _center(g, Vector2i(2, 0)))
	eq(int((g.get("game_wins") as Array)[0]), 1, "a game won")
	await wait_ms(2600)
	var life: MatchLifecycle = g.get("life")
	ok(life.state != MatchLifecycle.State.PLAYING, "match over")
	g.queue_free()
	await wait_ms(30)

func test_two_players_alternate() -> void:
	var g: Control = await _boot({"mode": "local"})
	await wait_ms(3600)
	var b: BarrierBoard = g.get("board")
	g.call("_finger", "up", _center(g, b.pos[0] + Vector2i(0, -1)))
	await wait_ms(500)
	eq(b.turn, 1, "second player's turn")
	eq(str(g.get("phase")), "play", "waiting for the second human")
	g.call("_finger", "up", _center(g, b.pos[1] + Vector2i(0, 1)))
	eq(b.turn, 0, "back to the first")
	g.queue_free()
	await wait_ms(30)
