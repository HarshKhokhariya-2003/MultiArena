extends TestCase
## Air Hockey engine rules: striker limits, puck hits, goals, walls, posts, stuck puck, shot clock, AI.

func _live(seed_value: int = 1) -> AHEngine:
	var e := AHEngine.new(seed_value)
	e.phase = "live"
	e.puck = Vector2(180.0, 300.0)
	e.pvel = Vector2.ZERO
	return e

func _run(e: AHEngine, secs: float) -> void:
	for i in int(secs * 60.0):
		e.step(1.0 / 60.0)

func test_striker_clamp_stays_on_own_half_and_out_of_goal() -> void:
	for p in 2:
		for i in 300:
			var q := AHEngine.clamp_striker(p, Vector2(randf_range(-200, 600), randf_range(-200, 800)))
			var r := AHParams.STRIKER_RADIUS
			ok(q.x >= AHParams.ARENA.position.x + r - 0.01 and q.x <= AHParams.ARENA.end.x - r + 0.01, "inside side walls")
			if p == 0:
				ok(q.y > AHParams.MID_Y and q.y <= AHParams.BOTTOM_Y - r + 0.01, "player 0 stays in the bottom half")
			else:
				ok(q.y < AHParams.MID_Y and q.y >= AHParams.TOP_Y + r - 0.01, "player 1 stays in the top half")
			for post in AHParams.posts_for(p):
				ok(q.distance_to(post) >= r + AHParams.POST_RADIUS - 0.01, "clear of the posts")
			var again := AHEngine.clamp_striker(p, q)
			ok(again.distance_to(q) < 0.05, "clamp is idempotent")

func test_striker_speed_is_limited() -> void:
	var e := _live()
	e.target[0] = Vector2(40.0, 330.0)
	e.str_pos[0] = Vector2(320.0, 540.0)
	var top := 0.0
	for i in 120:
		e.step(1.0 / 60.0)
		top = maxf(top, e.str_vel[0].length())
	ok(top <= AHParams.MAX_STRIKER_SPEED + 1.0, "never above the speed cap (%d)" % int(top))
	ok(top > 400.0, "but it does move")

func test_slow_striker_speed_scale() -> void:
	var a := _live()
	var b := _live()
	b.speed_scale[0] = 0.5
	for e in [a, b]:
		e.str_pos[0] = Vector2(60.0, 540.0)
		e.target[0] = Vector2(300.0, 400.0)
	_run(a, 0.2)
	_run(b, 0.2)
	ok(a.str_pos[0].x > b.str_pos[0].x + 10.0, "a slowed striker covers less ground")

func test_hit_sends_puck_away_and_counts_a_shot() -> void:
	var e := _live()
	e.str_pos[0] = Vector2(180.0, 420.0)
	e.str_vel[0] = Vector2(0.0, -900.0)
	e.target[0] = Vector2(180.0, 330.0)
	e.puck = Vector2(180.0, 372.0)
	_run(e, 0.15)
	ok(e.pvel.y < -300.0, "puck is driven toward the opposing goal (vy=%d)" % int(e.pvel.y))
	eq(e.shots[0], 1, "one shot counted")
	var hits := 0
	for ev in e.take_events():
		if ev["type"] == "hit":
			hits += 1
	eq(hits, 1, "a single hit event, not one per frame")

func test_response_is_capped() -> void:
	var r := AHEngine.striker_puck_response(Vector2(0, 1100), Vector2(0, -1500), Vector2(0, -1))
	ok(not r.is_empty(), "a closing puck is resolved")
	ok((r["v"] as Vector2).length() <= AHParams.MAX_PUCK_SPEED + 0.01, "result capped at max puck speed")
	ok(AHEngine.striker_puck_response(Vector2(0, -300), Vector2.ZERO, Vector2(0, -1)).is_empty(), "no hit when already moving away")

func test_goal_counts_once_and_swaps_serve() -> void:
	var e := _live()
	e.puck = Vector2(180.0, 40.0)
	e.pvel = Vector2(0.0, -700.0)
	_run(e, 0.4)
	eq(e.goals[0], 1, "player 0 scored in the top goal")
	eq(e.phase, "scored", "play is frozen after the goal")
	eq(e.serve_side, 1, "the conceding player serves")
	var evs := e.take_events().filter(func(x: Dictionary) -> bool: return x["type"] == "goal")
	eq(evs.size(), 1, "exactly one goal event")
	_run(e, 0.6)
	eq(e.goals[0], 1, "still one goal")

func test_goal_other_end() -> void:
	var e := _live()
	e.puck = Vector2(200.0, 560.0)
	e.pvel = Vector2(0.0, 800.0)
	_run(e, 0.4)
	eq(e.goals[1], 1, "player 1 scores in the bottom goal")

func test_puck_beside_goal_bounces_off_end_wall() -> void:
	var e := _live()
	e.puck = Vector2(60.0, 60.0)
	e.pvel = Vector2(0.0, -800.0)
	_run(e, 0.5)
	eq(e.goals[0] + e.goals[1], 0, "no goal beside the mouth")
	ok(e.puck.y >= AHParams.TOP_Y, "stayed on the table")

func test_side_wall_bounce_is_lossy() -> void:
	var e := _live()
	e.puck = Vector2(300.0, 300.0)
	e.pvel = Vector2(700.0, 0.0)
	_run(e, 0.3)
	ok(e.pvel.x < 0.0, "bounced")
	ok(absf(e.pvel.x) < 700.0, "loses speed")

func test_fast_puck_never_tunnels_through_striker() -> void:
	var rr := AHParams.STRIKER_RADIUS + AHParams.PUCK_RADIUS
	var hit_runs := 0
	for s in 20:
		var e := _live(s)
		e.str_pos[0] = Vector2(180.0, 450.0)
		e.target[0] = e.str_pos[0]
		e.puck = Vector2(180.0 + randf_range(-20, 20), 250.0)
		e.pvel = Vector2(randf_range(-80, 80), 1150.0)
		var inside := false
		var hit := false
		for i in 40:
			e.step(1.0 / 60.0)
			if e.puck.distance_to(e.str_pos[0]) < rr - 2.0:
				inside = true
			for ev in e.take_events():
				if ev["type"] == "hit":
					hit = true
		eq(inside, false, "the puck is never inside the striker (run %d)" % s)
		if hit:
			hit_runs += 1
	eq(hit_runs, 20, "every fast shot is met by a hit")

func test_post_deflects() -> void:
	var e := _live()
	var post := AHParams.posts_for(0)[0]
	e.puck = post + Vector2(-6.0, -40.0)
	e.pvel = Vector2(0.0, 400.0)
	_run(e, 0.25)
	ok(e.goals[1] == 0, "a post hit is not a goal")
	var posts := e.take_events().filter(func(x: Dictionary) -> bool: return x["type"] == "post")
	ok(posts.size() >= 1, "post event raised")

func test_puck_squeezed_into_wall_is_freed() -> void:
	var e := _live()
	e.str_pos[0] = Vector2(60.0, 400.0)
	e.target[0] = Vector2(30.0, 400.0)
	e.puck = Vector2(AHParams.ARENA.position.x + AHParams.PUCK_RADIUS + 1.0, 400.0)
	_run(e, 1.0)
	ok(e.puck.distance_to(e.str_pos[0]) >= AHParams.STRIKER_RADIUS + AHParams.PUCK_RADIUS - 1.5, "puck is not inside the striker")
	ok(e.puck.x >= AHParams.ARENA.position.x, "and not outside the table")

func test_shot_clock_passes_a_stalled_puck() -> void:
	var e := _live()
	e.puck = Vector2(100.0, 450.0)
	_run(e, AHParams.REST_LIMIT + 0.5)
	ok(e.puck.y < AHParams.MID_Y, "a stalled puck is passed to the other half")

func test_serve_then_live() -> void:
	var e := AHEngine.new(3)
	eq(e.phase, "serve", "starts in serve")
	_run(e, 1.0)
	eq(e.phase, "live", "play starts after the delay")

func test_goal_then_restart() -> void:
	var e := _live()
	e.puck = Vector2(180.0, 30.0)
	e.pvel = Vector2(0.0, -800.0)
	_run(e, 0.3)
	eq(e.phase, "scored", "scored")
	_run(e, AHParams.GOAL_DELAY + AHParams.RESTART_DELAY + 0.3)
	eq(e.phase, "live", "play resumes")

func test_hard_ai_outscores_easy_ai() -> void:
	var hard_total := 0
	var easy_total := 0
	for s in 4:
		var e := AHEngine.new(40 + s)
		var a := AHAI.new("hard", 7 + s, 0)     # hard plays the bottom
		var b := AHAI.new("easy", 9 + s, 1)
		e.speed_scale[0] = AHAI.speed_scale_for("hard")
		e.speed_scale[1] = AHAI.speed_scale_for("easy")
		for i in 60 * 150:
			var ta := a.update(e, 1.0 / 60.0)
			if not is_nan(ta.x):
				e.set_target(0, ta)
			var tb := b.update(e, 1.0 / 60.0)
			if not is_nan(tb.x):
				e.set_target(1, tb)
			e.step(1.0 / 60.0)
			if e.goals[0] + e.goals[1] >= 6:
				break
		hard_total += e.goals[0]
		easy_total += e.goals[1]
	ok(hard_total + easy_total >= 4, "the AIs score (%d-%d)" % [hard_total, easy_total])
	ok(hard_total > easy_total, "hard scores more than easy (%d-%d)" % [hard_total, easy_total])

func test_idle_player_concedes_to_computer() -> void:
	var e := AHEngine.new(11)
	var b := AHAI.new("medium", 3, 1)
	e.speed_scale[1] = AHAI.speed_scale_for("medium")
	e.target[0] = Vector2(40.0, 400.0)      # an idle player parked in a corner, not blocking the goal
	for i in 60 * 90:
		var t := b.update(e, 1.0 / 60.0)
		if not is_nan(t.x):
			e.set_target(1, t)
		e.step(1.0 / 60.0)
		if e.goals[1] >= 1:
			break
	ok(e.goals[1] >= 1, "the computer scores on an idle opponent within 90 seconds (%s)" % [e.goals])
	eq(e.goals[0], 0, "and never scores into its own goal")
