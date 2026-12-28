extends TestCase
## Whole-scene test: boots the real Air Hockey scene and drives it with synthetic touches.

func _boot(mode: String, difficulty: String, points: int = 2) -> Control:
	var tree := Engine.get_main_loop() as SceneTree
	tree.root.size = Vector2i(1080, 2409)
	var router: Node = tree.root.get_node("Router")
	router.args = {"game": "airHockey", "mode": mode, "difficulty": difficulty, "points": points, "rounds": 1, "theme": "neon"}
	var g: Control = (load("res://games/air_hockey/air_hockey_game.tscn") as PackedScene).instantiate()
	tree.root.add_child(g)
	return g

func test_ai_match_runs_and_ends() -> void:
	var g := _boot("ai", "hard", 2)
	await wait_ms(300)
	eq(g.life.state, MatchLifecycle.State.COUNTDOWN, "countdown first")
	await wait_ms(4000)
	eq(g.life.state, MatchLifecycle.State.PLAYING, "playing after the countdown")
	var t := 0
	while g.life.state == MatchLifecycle.State.PLAYING and t < 110000:
		await wait_ms(500)
		t += 500
	eq(g.life.state != MatchLifecycle.State.PLAYING, true, "the match ended on goals")
	eq(maxi(g.life.scores[0], g.life.scores[1]), 2, "someone reached the goal target (%s)" % [g.life.scores])
	g.queue_free()
	await wait_ms(100)

func test_touches_move_both_strikers() -> void:
	var g := _boot("local", "medium", 7)
	await wait_ms(4500)
	eq(g.life.state, MatchLifecycle.State.PLAYING, "playing")
	var a0: Vector2 = g.eng.str_pos[0]
	var b0: Vector2 = g.eng.str_pos[1]
	Input.parse_input_event(touch_down(0, Vector2(200.0, 1900.0)))
	Input.parse_input_event(touch_down(1, Vector2(900.0, 500.0)))
	await wait_ms(500)
	ok(g.eng.str_pos[0].x < a0.x - 40.0, "bottom finger on the left moved the red striker left")
	ok(g.eng.str_pos[1].x > b0.x + 40.0, "top finger on the right moved the blue striker right")
	eq(g.eng.touching[0] and g.eng.touching[1], true, "both strikers show a finger")
	Input.parse_input_event(touch_up(0, Vector2(200.0, 1900.0)))
	Input.parse_input_event(touch_up(1, Vector2(900.0, 500.0)))
	await wait_ms(60)
	eq(g.eng.touching[0] or g.eng.touching[1], false, "released")
	g.queue_free()
	await wait_ms(100)
