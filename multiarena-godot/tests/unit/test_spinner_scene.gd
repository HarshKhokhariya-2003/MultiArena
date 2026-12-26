extends TestCase
## Boots the real Spinner Battle scene and plays it with synthetic touches.

func _boot(mode: String, difficulty: String, rounds_to_win := 1) -> Control:
	var tree := Engine.get_main_loop() as SceneTree
	tree.root.size = Vector2i(1080, 2409)
	var router: Node = tree.root.get_node("Router")
	router.args = {"game": "spinnerBattle", "mode": mode, "difficulty": difficulty, "points": 1, "rounds": rounds_to_win, "spinner": "striker", "spinner2": "guardian", "arena": "ice"}
	var g: Control = (load("res://games/spinner_battle/spinner_battle_game.tscn") as PackedScene).instantiate()
	tree.root.add_child(g)
	return g

func test_ai_round_flows_to_a_match_result() -> void:
	var g := _boot("ai", "hard", 2)
	await wait_ms(300)
	eq(g.life.state, MatchLifecycle.State.COUNTDOWN, "countdown first")
	await wait_ms(4000)
	eq(g.life.state, MatchLifecycle.State.PLAYING, "playing")
	eq(g._chars[0], "striker", "chosen spinner used")
	eq(g.eng.arena["id"], "ice", "chosen arena used")
	var t := 0
	while g.life.state != MatchLifecycle.State.MATCH_COMPLETE and t < 150000:
		await wait_ms(500)
		t += 500
	eq(g.life.state, MatchLifecycle.State.MATCH_COMPLETE, "best of 3 finishes by itself (idle player)")
	eq(maxi(g.life.round_wins[0], g.life.round_wins[1]), 2, "someone won two rounds (%s)" % [g.life.round_wins])
	g.queue_free()
	await wait_ms(100)

func test_two_players_steer_and_boost_independently() -> void:
	var g := _boot("local", "medium")
	await wait_ms(4500)
	eq(g.life.state, MatchLifecycle.State.PLAYING, "playing")
	var p0: Vector2 = g.eng.units[0].pos
	var p1: Vector2 = g.eng.units[1].pos
	var bottom := Vector2(300.0, 2150.0)
	var top := Vector2(800.0, 250.0)
	Input.parse_input_event(touch_down(0, bottom))
	Input.parse_input_event(touch_down(1, top))
	await wait_ms(80)
	Input.parse_input_event(drag(0, bottom + Vector2(120.0, 0.0), Vector2(120.0, 0.0)))   # P1 pushes right
	Input.parse_input_event(drag(1, top + Vector2(-120.0, 0.0), Vector2(-120.0, 0.0)))     # P2 pushes left
	await wait_ms(600)
	ok(g.eng.units[0].pos.x > p0.x + 10.0, "P1 moved right with its stick")
	ok(g.eng.units[1].pos.x < p1.x - 10.0, "P2 moved left with its stick")
	var e0: float = g.eng.units[0].energy
	Input.parse_input_event(touch_down(2, Vector2(900.0, 2150.0)))   # P1 boost zone, third finger
	await wait_ms(120)
	ok(g.eng.boosts[0] >= 0 and g.eng.units[0].boost_cd > 0.0, "P1 boost fired from the boost zone")
	ok(g.eng.units[1].boost_cd == 0.0, "P2 boost untouched")
	Input.parse_input_event(touch_up(2, Vector2(900.0, 2150.0)))
	Input.parse_input_event(touch_up(0, bottom))
	Input.parse_input_event(touch_up(1, top))
	await wait_ms(60)
	eq(g.touch.active_count(), 0, "all fingers released")
	g.queue_free()
	await wait_ms(100)
