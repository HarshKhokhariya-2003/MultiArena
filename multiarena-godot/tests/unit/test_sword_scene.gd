extends TestCase
## Whole-scene test: boots the real Sword Duel scene, lets the computer fight, and drives both fighters with synthetic touches.

func _boot(mode: String, difficulty: String) -> Control:
	var tree := Engine.get_main_loop() as SceneTree
	tree.root.size = Vector2i(1080, 2409)
	var router: Node = tree.root.get_node("Router")
	router.args = {"game": "swordDuel", "mode": mode, "difficulty": difficulty, "points": 1, "rounds": 2, "arena": "moonlight", "fighter": "samurai", "seconds": "60"}
	var g: Control = (load("res://games/sword_duel/sword_duel_game.tscn") as PackedScene).instantiate()
	tree.root.add_child(g)
	return g

func test_ai_match_completes_with_idle_player() -> void:
	var g := _boot("ai", "hard")
	await wait_ms(300)
	eq(g.life.state, MatchLifecycle.State.COUNTDOWN, "countdown first")
	await wait_ms(4200)
	eq(g.life.state, MatchLifecycle.State.PLAYING, "playing")
	var t := 0
	while g.life.state != MatchLifecycle.State.MATCH_COMPLETE and t < 90000:
		await wait_ms(500)
		t += 500
	eq(g.life.state, MatchLifecycle.State.MATCH_COMPLETE, "match finished")
	eq(g.life.round_wins[1], 2, "computer won two rounds (%s)" % [g.life.round_wins])
	g.queue_free()
	await wait_ms(100)

func test_two_players_steer_attack_block_dodge() -> void:
	var g := _boot("local", "medium")
	await wait_ms(4500)
	eq(g.life.state, MatchLifecycle.State.PLAYING, "playing")
	var a0: Vector2 = g.eng.fighters[0].pos
	var b0: Vector2 = g.eng.fighters[1].pos
	var s1 := Vector2(230.0, 2100.0)
	var s2 := Vector2(850.0, 330.0)
	Input.parse_input_event(touch_down(0, s1))
	Input.parse_input_event(touch_down(1, s2))
	Input.parse_input_event(drag(0, s1 + Vector2(-90.0, 0.0), Vector2(-90.0, 0.0)))
	Input.parse_input_event(drag(1, s2 + Vector2(90.0, 0.0), Vector2(90.0, 0.0)))
	await wait_ms(500)
	ok(g.eng.fighters[0].pos.x < a0.x - 8.0, "player 1 stick moved the red fighter left")
	ok(g.eng.fighters[1].pos.x < b0.x - 8.0, "player 2's stick is turned round: their right is the arena's left")
	Input.parse_input_event(touch_up(0, s1))
	Input.parse_input_event(touch_up(1, s2))
	await wait_ms(300)
	# Block held with a finger
	var bp: Vector2 = g._btn[0][1]
	Input.parse_input_event(touch_down(2, bp))
	await wait_ms(250)
	eq(g.eng.fighters[0].state, "blocking", "holding Block blocks")
	Input.parse_input_event(touch_up(2, bp))
	await wait_ms(150)
	ok(g.eng.fighters[0].state != "blocking", "releasing drops the block")
	# Tap Attack swings
	var ap: Vector2 = g._btn[0][0]
	var st: float = g.eng.fighters[0].stamina
	Input.parse_input_event(touch_down(3, ap))
	await wait_ms(60)
	Input.parse_input_event(touch_up(3, ap))
	await wait_ms(200)
	ok(g.eng.fighters[0].stamina < st or g.eng.fighters[0].state == "windup" or g.eng.fighters[0].state == "attacking" or g.eng.fighters[0].state == "recovery", "the Attack button swings")
	await wait_ms(900)
	# Dodge
	var dp: Vector2 = g._btn[0][2]
	Input.parse_input_event(touch_down(4, dp))
	await wait_ms(80)
	Input.parse_input_event(touch_up(4, dp))
	ok(g.eng.fighters[0].dodge_cd > 0.0, "the Dodge button dodges")
	g.queue_free()
	await wait_ms(100)
