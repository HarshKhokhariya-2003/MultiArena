extends TestCase
## Whole-scene test: boots the real Ping Pong scene, plays it with synthetic touches, and checks the match flow.

func _boot(mode: String, difficulty: String) -> Control:
	var tree := Engine.get_main_loop() as SceneTree
	tree.root.size = Vector2i(1080, 2409)
	var router: Node = tree.root.get_node("Router")
	router.args = {"game": "pingPong", "mode": mode, "difficulty": difficulty, "points": 2, "rounds": 1}
	var g: Control = (load("res://games/ping_pong/ping_pong_game.tscn") as PackedScene).instantiate()
	tree.root.add_child(g)
	return g

func test_ai_match_runs_and_ends() -> void:
	var g := _boot("ai", "easy")
	await wait_ms(300)
	eq(g.life.state, MatchLifecycle.State.COUNTDOWN, "countdown first")
	await wait_ms(4000)
	eq(g.life.state, MatchLifecycle.State.PLAYING, "playing after countdown")
	# Nobody touches the screen; the computer plays on its own and one side reaches the target score.
	var t := 0
	while g.life.state == MatchLifecycle.State.PLAYING and t < 90000:
		await wait_ms(500)
		t += 500
	eq(g.life.state == MatchLifecycle.State.MATCH_COMPLETE or g.life.state == MatchLifecycle.State.ROUND_COMPLETE or g.life.state == MatchLifecycle.State.RESOLVING, true, "round/match ended by points")
	eq(maxi(g.life.scores[0], g.life.scores[1]), 2, "someone reached the target score (%s)" % [g.life.scores])
	eq(g.eng.rallies >= 2, true, "rallies counted")
	g.queue_free()
	await wait_ms(100)

func test_touch_moves_paddle_and_local_zones() -> void:
	var g := _boot("local", "medium")
	await wait_ms(4500)
	eq(g.life.state, MatchLifecycle.State.PLAYING, "playing")
	var x0: float = g.eng.pad_x[0]
	var y0: float = g.eng.pad_x[1]
	Input.parse_input_event(touch_down(0, Vector2(200.0, 2000.0)))   # bottom half
	Input.parse_input_event(touch_down(1, Vector2(900.0, 300.0)))    # top half, simultaneous
	await wait_ms(400)
	ok(g.eng.pad_x[0] < x0 - 20.0, "bottom finger on the left moved the red paddle left")
	ok(g.eng.pad_x[1] > y0 + 20.0, "top finger on the right moved the blue paddle right")
	eq(g.eng.touching[0] and g.eng.touching[1], true, "both paddles show a finger")
	Input.parse_input_event(touch_up(0, Vector2(200.0, 2000.0)))
	Input.parse_input_event(touch_up(1, Vector2(900.0, 300.0)))
	await wait_ms(50)
	eq(g.eng.touching[0] or g.eng.touching[1], false, "released")
	g.queue_free()
	await wait_ms(100)
