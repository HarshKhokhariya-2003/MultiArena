extends TestCase

func _live_engine(seed_value: int = 3) -> PPEngine:
	var e := PPEngine.new(seed_value)
	e.step(2.0)  # past the serve delay
	e.take_events()
	return e

func test_rally_speed_bounds() -> void:
	near(PPPhysics.rally_speed(0), 300.0, 0.001, "serve speed")
	ok(PPPhysics.rally_speed(5) > PPPhysics.rally_speed(2), "speed grows with the rally")
	near(PPPhysics.rally_speed(500), PPParams.MAX_SPEED, 0.001, "capped at max speed")

func test_constrain_direction() -> void:
	var v := PPPhysics.constrain_direction(300.0, 5.0, 300.0, 1.0)
	near(v.length(), 300.0, 0.01, "speed preserved")
	ok(absf(v.y) / 300.0 >= PPParams.MIN_VERTICAL_FRACTION - 0.001, "nearly horizontal ball is pushed toward vertical")
	ok(v.y > 0.0, "direction sign kept")
	var z := PPPhysics.constrain_direction(0.0, 0.0, 300.0, -1.0)
	near(z.x, 0.0, 0.001, "zero velocity has no sideways part")
	ok(z.y < 0.0, "zero velocity falls back to the given direction")

func test_deflect_ball() -> void:
	var mid := PPPhysics.deflect_ball(180.0, 180.0, 39.0, 0.0, 300.0, -1.0)
	near((mid["v"] as Vector2).x, 0.0, 0.5, "centre hit goes straight")
	ok((mid["v"] as Vector2).y < 0.0, "bottom paddle sends the ball up")
	var edge := PPPhysics.deflect_ball(180.0 + 39.0, 180.0, 39.0, 0.0, 300.0, -1.0)
	ok(absf((edge["v"] as Vector2).x) > 100.0, "edge hit is steep")
	near((edge["v"] as Vector2).length(), 300.0, 0.5, "speed preserved after deflection")
	var moving := PPPhysics.deflect_ball(180.0, 180.0, 39.0, 800.0, 300.0, -1.0)
	ok((moving["v"] as Vector2).x > 0.0, "paddle motion bends the return")
	ok(absf(float(moving["spin"])) <= PPParams.MAX_SPIN, "spin clamped")

func test_paddle_velocity_limits() -> void:
	var x := 100.0
	var vx := 0.0
	var peak := 0.0
	for i in 600:
		vx = PPPhysics.paddle_velocity(x, vx, 300.0, 1.0 / 120.0, 950.0, 9000.0, 55.0, 305.0)
		x += vx / 120.0
		peak = maxf(peak, absf(vx))
		ok(x >= 55.0 - 0.01 and x <= 305.0 + 0.01, "paddle stays inside the table")
	ok(peak <= 950.001, "never exceeds max speed")
	near(x, 300.0, 1.5, "reaches the target")
	var v1 := PPPhysics.paddle_velocity(100.0, 0.0, 300.0, 1.0 / 120.0, 950.0, 9000.0, 55.0, 305.0)
	ok(v1 <= 9000.0 / 120.0 + 0.001, "acceleration limited")

func test_predict_crossing_with_bounce() -> void:
	var c := PPPhysics.predict_crossing(50.0, 500.0, -600.0, -300.0, 100.0, 25.0, 335.0)
	ok(not c.is_empty(), "crossing found")
	ok(float(c["x"]) >= 25.0 and float(c["x"]) <= 335.0, "prediction stays inside the walls")
	ok(int(c["bounces"]) >= 1, "counts a wall bounce")
	ok(PPPhysics.predict_crossing(50.0, 500.0, 0.0, 300.0, 100.0, 25.0, 335.0).is_empty(), "moving away has no crossing")

func test_serve_goes_toward_the_right_player() -> void:
	var e := PPEngine.new(5)
	var want := e.serve_toward
	e.step(0.5)
	eq(e.phase, "serve", "still waiting for the serve delay")
	e.step(1.0)
	eq(e.phase, "live", "ball is served after the delay")
	ok((e.ball_vel.y > 0.0) == (want == 0), "serve heads toward the planned player")
	ok(absf(e.ball_vel.y) / e.ball_vel.length() >= PPParams.MIN_VERTICAL_FRACTION - 0.01, "serve is never horizontal")

func test_missed_ball_scores_exactly_once() -> void:
	var e := PPEngine.new(5)
	e.serve_toward = 0
	e.step(2.0)
	e.take_events()
	e.pad_x[0] = 40.0; e.target_x[0] = 40.0
	e.ball = Vector2(300.0, 560.0); e.ball_vel = Vector2(0.0, 300.0)
	var points := 0
	for i in 200:  # ~1.7 s: long enough for the miss, shorter than the next serve
		e.step(1.0 / 120.0)
		for ev in e.take_events():
			if ev["type"] == "point":
				points += 1
				eq(ev["scorer"], 1, "the top player scores when the bottom player misses")
	eq(points, 1, "one point only")
	eq(e.phase == "serve" or e.phase == "scored" or e.phase == "live", true, "engine continues")
	eq(e.serve_toward, 0, "next serve goes toward the player who just lost the point")

func test_paddle_returns_ball_without_tunnelling() -> void:
	for dt in [1.0 / 240.0, 1.0 / 120.0, 1.0 / 60.0, 1.0 / 30.0]:
		var e := _live_engine()
		e.pad_x[0] = 180.0; e.target_x[0] = 180.0
		e.ball = Vector2(180.0, 500.0); e.ball_vel = Vector2(0.0, PPParams.MAX_SPEED); e.speed = PPParams.MAX_SPEED
		var hit := false
		for i in 120:
			e.step(dt)
			for ev in e.take_events():
				if ev["type"] == "hit": hit = true
			if hit: break
		ok(hit, "fast ball is returned at dt=%f" % dt)
		ok(e.ball_vel.y < 0.0, "ball leaves upward at dt=%f" % dt)

func test_wall_bounce_and_spin_curve() -> void:
	var e := _live_engine()
	e.ball = Vector2(30.0, 300.0); e.ball_vel = Vector2(-300.0, -100.0)
	var wall := false
	for i in 20:
		e.step(1.0 / 120.0)
		for ev in e.take_events():
			if ev["type"] == "wall": wall = true
	ok(wall, "wall bounce event")
	ok(e.ball_vel.x > 0.0, "ball reflected off the left wall")
	ok(e.ball.x >= PPParams.ARENA.position.x + PPParams.BALL_RADIUS - 0.01, "ball never leaves the table")
	var v := PPPhysics.apply_spin(Vector2(0.0, -300.0), 1.0, 0.1)
	ok(v.x != 0.0 and absf(v.length() - 300.0) < 0.01, "spin curves the ball and keeps its speed")

func test_rally_speeds_up_and_stats() -> void:
	var e := _live_engine()
	e.rally_hits = 0
	var s0 := e.speed
	for k in 3:
		e.since_hit[0] = 9.0
		e.pad_x[0] = 180.0; e.target_x[0] = 180.0
		e.ball = Vector2(180.0, 520.0); e.ball_vel = Vector2(0.0, 300.0)
		for i in 60: e.step(1.0 / 120.0)
	ok(e.speed > s0, "ball is faster after returns")
	ok(e.returns[0] >= 3, "returns counted")

func _rally_length(difficulty: String, seed_value: int) -> float:
	# Bottom paddle is a "perfect-ish" scripted human that tracks the ball's predicted crossing; the AI defends the top.
	var e := PPEngine.new(seed_value)
	var ai := PPAI.new(difficulty, seed_value + 1)
	e.speed_scale[1] = PPAI.speed_scale_for(difficulty)
	var total := 0
	var points := 0
	var t := 0.0
	while points < 12 and t < 600.0:
		var tx := ai.update(e, 1.0 / 120.0)
		if not is_nan(tx): e.set_target(1, tx)
		var c := PPPhysics.predict_crossing(e.ball.x, e.ball.y, e.ball_vel.x, e.ball_vel.y, PPParams.paddle_y(0), 25.0, 335.0)
		e.set_target(0, float(c["x"]) if not c.is_empty() and e.phase == "live" else 180.0)
		e.step(1.0 / 120.0)
		t += 1.0 / 120.0
		for ev in e.take_events():
			if ev["type"] == "point":
				points += 1
				total += e.rally_hits
	return float(total) / maxf(1.0, float(points))

func test_ai_difficulty_ordering_and_fairness() -> void:
	ok(PPAI.speed_scale_for("hard") <= 1.0 and PPAI.speed_scale_for("easy") < PPAI.speed_scale_for("medium"), "AI never exceeds the human speed limit; easier levels are slower")
	var easy := 0.0
	var hard := 0.0
	for s in 3:
		easy += _rally_length("easy", 100 + s)
		hard += _rally_length("hard", 100 + s)
	ok(hard > easy, "hard AI sustains longer rallies than easy (%.1f vs %.1f)" % [hard / 3.0, easy / 3.0])
