extends TestCase
## Whole-scene test: boots the real Snake Battle scene, lets the computer play, and drives both snakes with synthetic touches.

func _boot(mode: String, difficulty: String, sm: String = "classic") -> Control:
	var tree := Engine.get_main_loop() as SceneTree
	tree.root.size = Vector2i(1080, 2409)
	var router: Node = tree.root.get_node("Router")
	router.args = {"game": "snakeBattle", "mode": mode, "difficulty": difficulty, "points": 1, "rounds": 1, "arena": "neon", "skin": "golden", "snakeMode": sm}
	var g: Control = (load("res://games/snake_battle/snake_battle_game.tscn") as PackedScene).instantiate()
	tree.root.add_child(g)
	return g

func test_ai_match_ends_when_player_idles() -> void:
	var g := _boot("ai", "hard", "power")
	await wait_ms(300)
	eq(g.life.state, MatchLifecycle.State.COUNTDOWN, "countdown first")
	await wait_ms(4200)
	var t := 0
	while g.life.state != MatchLifecycle.State.MATCH_COMPLETE and t < 70000:
		await wait_ms(500)
		t += 500
	eq(g.life.state, MatchLifecycle.State.MATCH_COMPLETE, "match finished (an idle player drives into a wall)")
	g.queue_free()
	await wait_ms(100)

func test_two_players_steer_and_boost() -> void:
	var g := _boot("local", "medium")
	await wait_ms(4500)
	var a0: float = g.eng.units[0].dir
	var b0: float = g.eng.units[1].dir
	var s1 := Vector2(260.0, 2100.0)
	var s2 := Vector2(820.0, 330.0)
	Input.parse_input_event(touch_down(0, s1))
	Input.parse_input_event(touch_down(1, s2))
	Input.parse_input_event(drag(0, s1 + Vector2(90.0, 0.0), Vector2(90.0, 0.0)))
	Input.parse_input_event(drag(1, s2 + Vector2(90.0, 0.0), Vector2(90.0, 0.0)))
	await wait_ms(350)
	ok(absf(wrapf(g.eng.units[0].dir - a0, -PI, PI)) > 0.3, "player 1's stick turned the red snake")
	ok(g.eng.units[1].dir != b0, "player 2's stick turned the blue snake")
	var bp: Vector2 = g._boost_btn[0]
	Input.parse_input_event(touch_down(2, bp))
	await wait_ms(300)
	ok(g.eng.units[0].boosting or not g.eng.units[0].alive, "holding Boost boosts")
	Input.parse_input_event(touch_up(2, bp))
	Input.parse_input_event(touch_up(0, s1))
	Input.parse_input_event(touch_up(1, s2))
	await wait_ms(100)
	g.queue_free()
	await wait_ms(100)
