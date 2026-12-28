extends TestCase
## Whole-scene test: boots the real Mini Golf scene and plays with synthetic touches.

func _boot(mode: String, extra: Dictionary = {}) -> Control:
	var tree := Engine.get_main_loop() as SceneTree
	tree.root.size = Vector2i(1080, 2409)
	var router: Node = tree.root.get_node("Router")
	var args := {"game": "miniGolf", "mode": mode, "difficulty": "hard", "points": 1, "rounds": 1, "course": "garden", "holes": "3", "format": "stroke", "ball": "ocean", "ball2": "cherry", "putter": "gold", "assist": "short"}
	args.merge(extra, true)
	router.args = args
	var g: Control = (load("res://games/mini_golf/mini_golf_game.tscn") as PackedScene).instantiate()
	tree.root.add_child(g)
	return g

func _drag(from: Vector2, to: Vector2, idx: int) -> void:
	Input.parse_input_event(touch_down(idx, from))
	for i in range(1, 7):
		Input.parse_input_event(drag(idx, from.lerp(to, float(i) / 6.0), (to - from) / 6.0))
		await wait_ms(20)
	Input.parse_input_event(touch_up(idx, to))

func test_pull_back_aims_and_putts() -> void:
	var g := _boot("ai")
	await wait_ms(4700)
	eq(g.life.state, MatchLifecycle.State.PLAYING, "playing")
	eq(g.phase, "aiming", "aiming first")
	var s: float = g._s
	var from := Vector2(540, 1500)
	# pull straight down: the putt goes straight up the lane
	var to := from + Vector2(0, 60.0 * s)
	Input.parse_input_event(touch_down(0, from))
	Input.parse_input_event(drag(0, to, to - from))
	await wait_ms(60)
	ok(g.aim_pull > 0.3 and g.aim_pull < 0.9, "pulling sets power (%.2f)" % g.aim_pull)
	near(g.aim_angle, -PI / 2.0, 0.05, "aims opposite the pull")
	ok(g.guide.size() > 2, "the guide appears")
	Input.parse_input_event(touch_up(0, to))
	await wait_ms(100)
	eq(g.phase, "rolling", "released: rolling")
	eq(g.strokes, 1, "one stroke counted")
	await wait_ms(4500)
	ok(g.phase != "rolling", "the ball came to rest")
	g.queue_free()
	await wait_ms(100)

func test_tiny_pull_does_not_putt() -> void:
	var g := _boot("ai")
	await wait_ms(4700)
	var from := Vector2(540, 1500)
	await _drag(from, from + Vector2(0, 6), 0)
	await wait_ms(100)
	eq(g.phase, "aiming", "a tiny pull is cancelled")
	eq(g.strokes, 0, "no stroke")
	g.queue_free()
	await wait_ms(100)

func test_computer_plays_its_turn_and_match_finishes() -> void:
	var g := _boot("ai", {"holes": "3"})
	await wait_ms(4700)
	# human holes out instantly by script, then the computer plays
	for h in 3:
		g.scores[0].append(2)
		g.hole_idx = h
	g.hole_idx = 0
	g.scores = [[], []]
	g._finish_player(2, false)
	await wait_ms(300)
	eq(g.phase, "between", "waiting between turns")
	await wait_ms(2700)
	eq(g.cur, 1, "computer's turn")
	await wait_ms(4000)
	ok(g.strokes >= 1 or g.phase == "between", "the computer putted on its own (strokes=%d, phase=%s)" % [g.strokes, g.phase])
	g.queue_free()
	await wait_ms(100)

func test_full_match_reaches_results() -> void:
	var g := _boot("local", {"holes": "3"})
	await wait_ms(4700)
	for i in 3:
		g.scores[0].append(3)
		g.scores[1].append(4 if i < 2 else 3)
	g.hole_idx = 2
	g.cur = 1
	g._after = "hole_done"
	g._hole_done()
	await wait_ms(600)
	eq(g.phase, "over", "stroke play over")
	eq(g.life.state, MatchLifecycle.State.MATCH_COMPLETE, "results shown")
	g.queue_free()
	await wait_ms(100)

func test_tied_stroke_play_goes_to_playoff() -> void:
	var g := _boot("local", {"holes": "3"})
	await wait_ms(4700)
	for i in 3:
		g.scores[0].append(3)
		g.scores[1].append(3)
	g.hole_idx = 2
	g._hole_done()
	eq(g.playoff, 1, "playoff hole starts")
	eq(g.cur, 0, "player 1 first")
	g.queue_free()
	await wait_ms(100)

func test_match_play_decided_early() -> void:
	var g := _boot("local", {"holes": "6", "format": "match"})
	await wait_ms(4700)
	for i in 4:
		g.scores[0].append(2)
		g.scores[1].append(4)
	g.hole_idx = 3
	g._hole_done()
	await wait_ms(500)
	eq(g.phase, "over", "four holes up with two left ends the match")
	eq(g.life.scores, [4, 0], "holes won recorded")
	g.queue_free()
	await wait_ms(100)
