extends TestCase
## Whole-scene test: boots the real Sumo Battle scene, lets the computer play, and drives both wrestlers with synthetic touches.

func _boot(mode: String, difficulty: String) -> Control:
	var tree := Engine.get_main_loop() as SceneTree
	tree.root.size = Vector2i(1080, 2409)
	var router: Node = tree.root.get_node("Router")
	router.args = {"game": "sumoBattle", "mode": mode, "difficulty": difficulty, "points": 1, "rounds": 2, "arena": "ice", "fighter": "rookie"}
	var g: Control = (load("res://games/sumo_battle/sumo_battle_game.tscn") as PackedScene).instantiate()
	tree.root.add_child(g)
	return g

func test_ai_best_of_three_completes_with_idle_player() -> void:
	var g := _boot("ai", "hard")
	await wait_ms(300)
	eq(g.life.state, MatchLifecycle.State.COUNTDOWN, "countdown first")
	await wait_ms(4200)
	ok(g.life.state != MatchLifecycle.State.COUNTDOWN, "past the countdown (a hard computer may already have won round one)")
	var t := 0
	while g.life.state != MatchLifecycle.State.MATCH_COMPLETE and t < 60000:
		await wait_ms(500)
		t += 500
	eq(g.life.state, MatchLifecycle.State.MATCH_COMPLETE, "match finished")
	eq(g.life.round_wins[1], 2, "computer won two rounds (%s)" % [g.life.round_wins])
	g.queue_free()
	await wait_ms(100)

func test_two_players_steer_charge_and_guard() -> void:
	var g := _boot("local", "medium")
	await wait_ms(4500)
	eq(g.life.state, MatchLifecycle.State.PLAYING, "playing")
	var a0: Vector2 = g.eng.units[0].pos
	var b0: Vector2 = g.eng.units[1].pos
	# stick zones: bottom-left for player 1, top-right for player 2
	var s1 := Vector2(250.0, 2000.0)
	var s2 := Vector2(800.0, 400.0)
	Input.parse_input_event(touch_down(0, s1))
	Input.parse_input_event(touch_down(1, s2))
	Input.parse_input_event(drag(0, s1 + Vector2(-90.0, 0.0), Vector2(-90.0, 0.0)))
	Input.parse_input_event(drag(1, s2 + Vector2(90.0, 0.0), Vector2(90.0, 0.0)))
	await wait_ms(500)
	ok(g.eng.units[0].pos.x < a0.x - 8.0, "player 1 stick moved the red wrestler left")
	ok(g.eng.units[1].pos.x > b0.x + 8.0, "player 2 stick moved the blue wrestler right")
	# Guard (player 1, bottom right) held with a third finger
	var gp: Vector2 = g._guard_btn[0]
	Input.parse_input_event(touch_down(2, gp))
	await wait_ms(300)
	eq(g.eng.units[0].action, "guard", "holding the Guard button guards")
	Input.parse_input_event(touch_up(2, gp))
	await wait_ms(100)
	ok(g.eng.units[0].action != "guard", "releasing it drops the guard")
	# Charge
	var cp: Vector2 = g._charge_btn[0]
	Input.parse_input_event(touch_down(3, cp))
	await wait_ms(120)
	ok(g.eng.units[0].action == "charge" or g.eng.units[0].action == "recover" or g.eng.charges[0] > 0 or g.eng.units[0].stamina < float(g.eng.units[0].spec["max_stamina"]), "the Charge button charges")
	Input.parse_input_event(touch_up(3, cp))
	Input.parse_input_event(touch_up(0, s1))
	Input.parse_input_event(touch_up(1, s2))
	await wait_ms(60)
	g.queue_free()
	await wait_ms(100)
