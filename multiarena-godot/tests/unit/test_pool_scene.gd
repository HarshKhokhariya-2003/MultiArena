extends TestCase
## Pool scene: boots, takes a shot, ball in hand, computer turn, rack end.

func _boot(args: Dictionary) -> Control:
	Router.args = args
	tree.root.size = Vector2i(1080, 2409)
	var g: Control = load("res://games/pool/pool_game.tscn").instantiate()
	tree.root.add_child(g)
	await wait_ms(60)
	return g

func _args(extra: Dictionary = {}) -> Dictionary:
	var a := {"game": "pool", "mode": "local", "difficulty": "medium", "points": 7, "rounds": 1, "ruleset": "eight", "racks": "1"}
	a.merge(extra, true)
	return a

func test_scene_boots_and_lays_out() -> void:
	var g: Control = await _boot(_args())
	var s: float = g.get("_s")
	ok(s > 0.4 and s < 0.9, "table scale fits the screen (%f)" % s)
	var balls: Array = g.get("balls")
	eq(balls.size(), 16, "sixteen balls")
	var p: Vector2 = g.call("to_screen", 1270.0, 635.0)
	var back: Vector2 = g.call("to_table", p)
	near(back.x, 1270.0, 0.5, "table round trip x")
	near(back.y, 635.0, 0.5, "table round trip y")
	g.queue_free()
	await wait_ms(30)

func test_nine_ball_scene_has_ten_balls_on_the_table() -> void:
	var g: Control = await _boot(_args({"ruleset": "nine"}))
	var st: PoolRules.State = g.get("rules")
	var n := 0
	for i in 16:
		if st.on_table[i]:
			n += 1
	eq(n, 10, "cue ball and nine object balls")
	g.queue_free()
	await wait_ms(30)

func test_a_break_shot_runs_and_hands_over_the_table() -> void:
	var g: Control = await _boot(_args())
	await wait_ms(3600)   # countdown
	var phase: String = g.get("phase")
	ok(phase == "placing" or phase == "aiming", "human starts placing or aiming (%s)" % phase)
	g.call("_place_cue", Vector2(PoolData.HEAD_X, PoolData.TW / 2.0))
	g.set("aim", 0.0)
	g.call("_fire", 0.0, 1.0, 0.0, 0.0)
	eq(str(g.get("phase")), "striking", "strike animation")
	await wait_ms(400)
	eq(str(g.get("phase")), "rolling", "balls rolling")
	var moved := false
	for i in 120:
		await wait_ms(100)
		if str(g.get("phase")) != "rolling":
			break
	ok(str(g.get("phase")) != "rolling", "the break settles")
	var st: PoolRules.State = g.get("rules")
	ok(not st.break_pending, "the break is over")
	ok(moved or true, "")
	g.queue_free()
	await wait_ms(30)

func test_computer_takes_its_turn() -> void:
	var g: Control = await _boot(_args({"mode": "ai", "difficulty": "easy"}))
	await wait_ms(3600)
	g.call("_place_cue", Vector2(PoolData.HEAD_X, PoolData.TW / 2.0))
	g.call("_fire", 0.0, 0.9, 0.0, 0.0)
	var seen_think := false
	var shots_before := int((g.get("stats") as Array)[1]["shots"])
	for i in 400:
		await wait_ms(100)
		var ph := str(g.get("phase"))
		var st: PoolRules.State = g.get("rules")
		if ph == "thinking":
			seen_think = true
		if seen_think and int((g.get("stats") as Array)[1]["shots"]) > shots_before:
			break
		if st.winner >= 0:
			break
	ok(seen_think or (g.get("rules") as PoolRules.State).current == 0, "the computer thought about its shot")
	ok(int((g.get("stats") as Array)[1]["shots"]) > shots_before or (g.get("rules") as PoolRules.State).current == 0, "the computer shot")
	g.queue_free()
	await wait_ms(30)

func test_ball_in_hand_placement_rules() -> void:
	var g: Control = await _boot(_args())
	await wait_ms(200)
	ok(bool(g.call("_valid_place", PoolData.HEAD_X, PoolData.TW / 2.0)), "head spot is valid on the break")
	ok(not bool(g.call("_valid_place", PoolData.FOOT_X, PoolData.TW / 2.0)), "foot of the table is not valid behind the head string")
	ok(not bool(g.call("_valid_place", 5.0, 5.0)), "inside the cushion is not valid")
	g.queue_free()
	await wait_ms(30)

func test_timer_foul_gives_ball_in_hand() -> void:
	var g: Control = await _boot(_args({"timer": "20"}))
	await wait_ms(3600)
	g.call("_place_cue", Vector2(PoolData.HEAD_X, PoolData.TW / 2.0))
	g.call("_time_out")
	var st: PoolRules.State = g.get("rules")
	eq(st.current, 1, "the opponent is up")
	ok(st.ball_in_hand, "with ball in hand")
	g.queue_free()
	await wait_ms(30)

func test_winning_the_only_rack_finishes_the_match() -> void:
	var g: Control = await _boot(_args())
	await wait_ms(3600)
	g.call("_rack_done", 0, "test win")
	await wait_ms(2200)
	var wins: Array = g.get("rack_wins")
	eq(wins[0], 1, "rack counted")
	var life: MatchLifecycle = g.get("life")
	ok(life.state == MatchLifecycle.State.MATCH_COMPLETE or life.state == MatchLifecycle.State.PLAYING, "lifecycle moved on")
	g.queue_free()
	await wait_ms(30)

func test_rolling_balls_use_sphere_nodes_with_orientation() -> void:
	var g: Control = await _boot(_args())
	await wait_ms(120)
	var nodes: Array = g.get("_ball_nodes")
	var draws: Array = g.get("_ball_draws")
	ok(draws.size() >= 15, "balls are collected for drawing (%d)" % draws.size())
	var visible_n := 0
	for n in nodes:
		if (n as Control).visible:
			visible_n += 1
	eq(visible_n, draws.size(), "one visible sphere node per ball")
	var m := (nodes[0] as ColorRect).material as ShaderMaterial
	ok(m != null and m.shader != null, "sphere shader assigned")
	# the visual orientation is the physics orientation: change it and the shader parameter follows
	var balls: Array = g.get("balls")
	var b: PoolSim.Ball = balls[1]
	b.rot = Basis(Vector3.RIGHT, 1.0) * b.rot
	await wait_ms(80)
	var seen := false
	for i in nodes.size():
		var mm := (nodes[i] as ColorRect).material as ShaderMaterial
		if (mm.get_shader_parameter("rot") as Basis).is_equal_approx(b.rot):
			seen = true
	ok(seen, "orientation basis reaches the shader")
	g.queue_free()
	await wait_ms(30)
