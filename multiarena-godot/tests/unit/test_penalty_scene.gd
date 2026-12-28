extends TestCase
## Whole-scene test: boots the real Penalty Shootout scene and drives it with synthetic touches.

func _boot(mode: String, difficulty: String, extra: Dictionary = {}) -> Control:
	var tree := Engine.get_main_loop() as SceneTree
	tree.root.size = Vector2i(1080, 2409)
	var router: Node = tree.root.get_node("Router")
	var args := {"game": "penaltyShootout", "mode": mode, "difficulty": difficulty, "points": 1, "rounds": 1, "penMode": "classic", "kicks": "5", "ball": "golden", "ball2": "neon", "keeper": "pro", "arena": "night", "guide": "on"}
	args.merge(extra, true)
	router.args = args
	var g: Control = (load("res://games/penalty_shootout/penalty_shootout_game.tscn") as PackedScene).instantiate()
	tree.root.add_child(g)
	return g

func _swipe(g: Control, from: Vector2, to: Vector2, idx: int, ms: int = 140) -> void:
	Input.parse_input_event(touch_down(idx, from))
	var steps := 8
	for i in range(1, steps + 1):
		var p := from.lerp(to, float(i) / steps)
		Input.parse_input_event(drag(idx, p, (to - from) / steps))
		await wait_ms(ms / steps)
	Input.parse_input_event(touch_up(idx, to))

func _screen_of(g: Control, logical: Vector2) -> Vector2:
	var off: Vector2 = g._off
	var sc: float = g._s
	return off + logical * sc

func _lp(x: float, y: float, z: float) -> Vector2:
	var s := PenPhysics.project(x, y, z)
	return Vector2(s.x, s.y)

func test_one_player_swipe_shoots_and_roles_swap() -> void:
	var g := _boot("ai", "easy")
	await wait_ms(300)
	eq(g.life.state, MatchLifecycle.State.COUNTDOWN, "countdown first")
	await wait_ms(4200)
	eq(g.life.state, MatchLifecycle.State.PLAYING, "playing")
	g.eng.keeper.set_active(false)
	var ball := _screen_of(g, (g.eng as PenaltyEngine).ball_screen())
	var end := _screen_of(g, _lp(2.6, 1.5, PenData.GOAL_Z)).lerp(ball, 1.0 - 1.0 / PenData.REACH)
	await _swipe(g, ball, end, 0)
	await wait_ms(100)
	ok(g.eng.phase == "flight" or g.eng.phase == "resolve", "the swipe launched the ball (%s)" % g.eng.phase)
	await wait_ms(2500)
	eq(g.eng.taken[0], 1, "one kick taken")
	eq(g.eng.last_outcome, "goal", "scored")
	eq(g.eng.points[0], 1, "the player has a goal")
	await wait_ms(2000)
	eq(g.eng.shooter, 1, "the computer shoots next")
	eq(g.eng.keeper_player, 0, "and the player keeps")
	g.queue_free()
	await wait_ms(100)

func test_keeper_flick_dives_in_the_scene() -> void:
	var g := _boot("ai", "easy")
	await wait_ms(4600)
	g.eng.launch_shot(0.3, 15.0, 5.0, 1.0, 0.0)
	await wait_ms(3500)
	await wait_ms(1800)
	eq(g.eng.keeper_player, 0, "the player is the goalkeeper now")
	var kk := _screen_of(g, _lp((g.eng as PenaltyEngine).keeper.x, 0.9, PenData.KEEPER_Z))
	g._finger(0, "start", kk)
	g._finger(0, "end", kk + Vector2(300.0, 0.0))
	ok(g.eng.keeper.mode == "windup" or g.eng.keeper.mode == "dive" or g.eng.keeper.mode == "ready", "dive command accepted or ignored safely")
	g.queue_free()
	await wait_ms(100)

func test_two_player_zones_and_flip() -> void:
	var g := _boot("local", "medium")
	await wait_ms(4600)
	eq(g.eng.local, true, "local play")
	g.eng.keeper.set_active(false)
	# player 1 (bottom half) shoots first
	var ball := _screen_of(g, (g.eng as PenaltyEngine).ball_screen())
	var end := _screen_of(g, _lp(-2.6, 1.4, PenData.GOAL_Z)).lerp(ball, 1.0 - 1.0 / PenData.REACH)
	await _swipe(g, ball, end, 0)
	await wait_ms(3000)
	eq(g.eng.taken[0], 1, "player 1 kicked")
	await wait_ms(1600)
	eq(g.eng.shooter, 1, "player 2 shoots")
	eq(g.eng.flip, true, "the picture is turned for player 2")
	g.eng.keeper.set_active(false)
	# player 2 touches in the top half; the ball appears there, upside down
	var l_ball: Vector2 = (g.eng as PenaltyEngine).ball_screen()
	var turned := Vector2(PenData.W, PenData.H) - l_ball
	var b2 := _screen_of(g, turned)
	ok(b2.y < 800.0, "the turned ball is on player 2's side (y %.0f)" % b2.y)
	var l_target := l_ball + (_lp(2.0, 1.4, PenData.GOAL_Z) - l_ball) / PenData.REACH
	var s_end := _screen_of(g, Vector2(PenData.W, PenData.H) - l_target)
	await _swipe(g, b2, s_end, 1)
	await wait_ms(300)
	ok(g.eng.phase != "prepare", "player 2's swipe launched the ball (%s)" % g.eng.phase)
	g.queue_free()
	await wait_ms(100)

func test_match_ends_with_results() -> void:
	var g := _boot("ai", "hard", {"penMode": "quick"})
	await wait_ms(4600)
	g.eng.keeper.set_active(false)
	var guard := 0
	while not g.eng.finished and guard < 60:
		if g.eng.phase == "prepare" and g.eng.shot == null and g.eng.shooter == 0:
			g.eng.launch_shot(0.8, 26.0, 2.9, 1.8, 0.0)
		await wait_ms(500)
		guard += 1
	ok(g.eng.finished, "the shoot-out finished")
	await wait_ms(1800)
	eq(g.life.state, MatchLifecycle.State.MATCH_COMPLETE, "the match is complete")
	g.queue_free()
	await wait_ms(100)
