extends TestCase
## Whole-scene test: boots the real Basketball Shoot scene and drives it with synthetic touches.

func _boot(mode: String, extra: Dictionary = {}) -> Control:
	var tree := Engine.get_main_loop() as SceneTree
	tree.root.size = Vector2i(1080, 2409)
	var router: Node = tree.root.get_node("Router")
	var args := {"game": "basketball", "mode": mode, "difficulty": "easy", "points": 1, "rounds": 1, "bbMode": "classic", "shots": "3", "seconds": "30", "spots": "freeThrow", "ball": "galaxy", "ball2": "neon", "arena": "arena", "guide": "on"}
	args.merge(extra, true)
	router.args = args
	var g: Control = (load("res://games/basketball/basketball_game.tscn") as PackedScene).instantiate()
	tree.root.add_child(g)
	return g

func _swipe(from: Vector2, to: Vector2, idx: int, ms: int = 200) -> void:
	Input.parse_input_event(touch_down(idx, from))
	var steps := 8
	for i in range(1, steps + 1):
		Input.parse_input_event(drag(idx, from.lerp(to, float(i) / steps), (to - from) / steps))
		await wait_ms(ms / steps)
	Input.parse_input_event(touch_up(idx, to))

func _screen(g: Control, logical: Vector2) -> Vector2:
	var off: Vector2 = g._off
	var sc: float = g._s
	return off + logical * sc

func test_one_player_swipe_shoots() -> void:
	var g := _boot("ai")
	await wait_ms(300)
	eq(g.life.state, MatchLifecycle.State.COUNTDOWN, "countdown first")
	await wait_ms(4200)
	eq(g.life.state, MatchLifecycle.State.PLAYING, "playing")
	var e := g.eng as BbEngine
	var b := _screen(g, e.ball_screen(e.lanes[0]))
	await _swipe(b, b + Vector2(0, -400), 0)
	await wait_ms(200)
	ok(e.lanes[0].phase != "prepare", "an upward swipe launches the ball")
	await wait_ms(3500)
	eq(e.stats[0]["shots"], 1, "the shot was resolved")
	g.queue_free()
	await wait_ms(100)

func test_stray_touch_does_nothing() -> void:
	var g := _boot("ai")
	await wait_ms(4600)
	var e := g.eng as BbEngine
	Input.parse_input_event(touch_down(0, Vector2(300, 600)))
	Input.parse_input_event(touch_up(0, Vector2(300, 400)))
	await wait_ms(100)
	eq(e.lanes[0].phase, "prepare", "a swipe from the top of the screen does not shoot")
	g.queue_free()
	await wait_ms(100)

func test_time_attack_has_two_lanes_and_computer_shoots() -> void:
	var g := _boot("ai", {"bbMode": "timeAttack"})
	await wait_ms(4600)
	var e := g.eng as BbEngine
	eq(e.lanes.size(), 2, "two lanes")
	await wait_ms(5000)
	ok(e.stats[1]["shots"] >= 1 or e.lanes[1].phase != "prepare", "the computer lane shot on its own")
	ok(e.clock < 30.0, "the clock runs")
	g.queue_free()
	await wait_ms(100)

func test_match_ends_and_shows_results() -> void:
	var g := _boot("local", {"shots": "1"})
	await wait_ms(4600)
	var e := g.eng as BbEngine
	for i in 2:
		var l := e.lanes[0]
		var guard := 0
		while l.phase != "prepare" and guard < 100:
			await wait_ms(100)
			guard += 1
		var v := BbPhysics.solve_speed(float(l.pos["x"]), float(l.pos["z"]), l.hoop_x, 1.1, 0.05)
		e.launch_shot(l, v if i == 0 else v * 0.6, 1.1, atan2(l.hoop_x - float(l.pos["x"]), BbData.HOOP_Z - float(l.pos["z"])), 0.5)
		await wait_ms(3000)
	await wait_ms(3000)
	ok(e.finished, "engine finished")
	eq(g.life.state, MatchLifecycle.State.MATCH_COMPLETE, "results state reached")
	g.queue_free()
	await wait_ms(100)
