extends TestCase
## Basketball Shoot: physics, scoring, modes, aim assist, computer player.

func _eng(mode: String = "classic", extra: Dictionary = {}) -> BbEngine:
	var s := {"mode": mode, "play": "ai", "difficulty": "medium", "positions": "freeThrow"}
	s.merge(extra, true)
	return BbEngine.new(s, 5)

func _run(e: BbEngine, secs: float) -> void:
	for _i in int(secs * 60.0):
		e.step(1.0 / 60.0)

## Throw the ideal shot for the lane's position (the solver's speed) with an offset in speed.
func _ideal(e: BbEngine, l: BbEngine.Lane, pitch: float = 1.1, speed_k: float = 1.0, yaw_off: float = 0.0) -> void:
	var px := float(l.pos["x"])
	var pz := float(l.pos["z"])
	var v := BbPhysics.solve_speed(px, pz, l.hoop_x, pitch, BbData.AI_AIM_SHIFT)
	e.launch_shot(l, v * speed_k, pitch, atan2(l.hoop_x - px, BbData.HOOP_Z - pz) + yaw_off, 0.6)

func test_solver_finds_a_speed_for_every_position() -> void:
	for id in BbData.POSITIONS:
		var p: Dictionary = BbData.POSITIONS[id]
		var d := BbData.distance(p)
		ok(d > 1.5 and d < 8.5, "%s is %.2f m from the hoop" % [id, d])
		for pitch: float in [0.95, 1.1, 1.2]:
			var v := BbPhysics.solve_speed(float(p["x"]), float(p["z"]), 0.0, pitch, 0.0)
			ok(is_finite(v) and v > BbData.V_MIN and v < BbData.V_MAX + 1.5, "%s pitch %.2f -> %.2f m/s" % [id, pitch, v])
	ok(BbData.is_three(BbData.pos("longCentre")) and not BbData.is_three(BbData.pos("freeThrow")), "three-point distance")

func test_ideal_shot_scores_and_is_a_swish() -> void:
	var e := _eng()
	var l := e.lanes[0]
	_ideal(e, l)
	eq(l.phase, "flight", "launched")
	_run(e, 3.0)
	eq(e.stats[0]["baskets"], 1, "a solved shot goes in")
	eq(e.stats[0]["clean"], 1, "without touching the rim")
	eq(e.stats[0]["points"], 2, "free-throw range is two points")
	var evs := e.take_events()
	var scored := 0
	var resolved := 0
	for ev in evs:
		if ev["type"] == "scored":
			scored += 1
		if ev["type"] == "resolved":
			resolved += 1
	eq(scored, 1, "scored once")
	eq(resolved, 1, "resolved once")

func test_far_shot_is_three_points_and_arcade_bonus() -> void:
	var e := _eng("moving", {"positions": "long"})
	e.mode = "classic"
	e.arcade = true
	var l := e.lanes[0]
	_ideal(e, l, 1.15)
	_run(e, 3.0)
	eq(e.stats[0]["baskets"], 1, "a long shot goes in")
	eq(e.stats[0]["three"], 1, "counted as a three-pointer")
	eq(e.stats[0]["points"], 4, "3 points plus 1 swish bonus in arcade modes")

func test_misses_short_and_long_and_sideways() -> void:
	for k: float in [0.7, 1.4]:
		var e := _eng()
		_ideal(e, e.lanes[0], 1.1, k)
		_run(e, 5.0)
		eq(e.stats[0]["baskets"], 0, "speed x%.1f misses" % k)
		eq(e.stats[0]["misses"], 1, "counted as a miss")
	var e2 := _eng()
	_ideal(e2, e2.lanes[0], 1.1, 1.0, 0.3)
	_run(e2, 5.0)
	eq(e2.stats[0]["baskets"], 0, "a sideways shot misses")

func test_ball_from_below_cannot_score() -> void:
	var e := _eng()
	var l := e.lanes[0]
	l.phase = "flight"
	l.shot = BbEngine.Shot.new()
	l.ball.place(0.0, 2.5, BbData.HOOP_Z)
	l.ball.v = Vector3(0, 6.0, 0)
	for _i in 60:
		e.step(1.0 / 60.0)
	eq(e.stats[0]["baskets"], 0, "up through the hoop does not count")

func test_swipe_maps_to_a_shot_and_assist_helps() -> void:
	var e := _eng()
	var l := e.lanes[0]
	var b := e.ball_screen(l)
	var pts := PenaltyEngine.swipe_points(b.x, b.y, b.x, b.y - 220.0, 0.22)
	for i in pts.size():
		e.drag(0, "start" if i == 0 else ("end" if i == pts.size() - 1 else "move"), pts[i].x, pts[i].y, e.time + pts[i].z)
	eq(l.phase, "flight", "an upward swipe shoots")
	e.take_events()
	var tap := _eng()
	var tb := tap.ball_screen(tap.lanes[0])
	tap.drag(0, "start", tb.x, tb.y, 0.0)
	tap.drag(0, "end", tb.x + 2.0, tb.y - 3.0, 0.05)
	eq(tap.lanes[0].phase, "prepare", "a tap is not a shot")
	var up := _eng()
	var ub := up.ball_screen(up.lanes[0])
	up.drag(0, "start", ub.x, ub.y - 400.0, 0.0)
	eq(up.lanes[0].owned, false, "a swipe may not start far above the ball")
	# assist: a swipe slightly off the ideal speed is pulled toward it
	var s := _eng()
	var sl := s.lanes[0]
	var res := PenaltyEngine.Swipe.new()
	res.samples = 8
	res.length = 220.0
	res.dy = -220.0
	res.release_speed = 900.0
	res.duration = 0.3
	var shot := s.shot_from_swipe(sl, res)
	var ideal := BbPhysics.solve_speed(float(sl.pos["x"]), float(sl.pos["z"]), 0.0, float(shot["pitch"]), BbData.ASSIST_AIM_SHIFT)
	var raw := BbData.V_MIN + float(shot["power"]) * (BbData.V_MAX - BbData.V_MIN)
	ok(absf(float(shot["speed"]) - ideal) <= absf(raw - ideal) + 1e-6, "assist never moves the speed away from the ideal (raw %.2f, assisted %.2f, ideal %.2f)" % [raw, float(shot["speed"]), ideal])

func test_classic_turns_and_end() -> void:
	var e := _eng("classic", {"attempts": 2})
	e.has_ai = false
	e.local = true
	var guard := 0
	while not e.finished and guard < 40:
		var l := e.lanes[0]
		if l.phase == "prepare":
			_ideal(e, l, 1.1, 1.0 if e.shooter == 0 else 0.6)
		_run(e, 0.5)
		guard += 1
	ok(e.finished, "the match ended")
	eq(e.winner, 0, "player 1 (all baskets) wins")
	eq(e.stats[0]["shots"], 2, "two shots each")
	eq(e.stats[1]["shots"], 2, "balanced")
	eq(e.result_reason, "score", "decided on score")
	eq(e.flip, true, "player 2's view was turned in local play")

func test_classic_tie_goes_to_extra_shots() -> void:
	var e := _eng("classic", {"attempts": 1})
	var guard := 0
	while not e.finished and guard < 60:
		var l := e.lanes[0]
		if l.phase == "prepare":
			# both miss the first pair, then player 1 scores and player 2 misses
			var good := e.kick == 2
			_ideal(e, l, 1.1, 1.0 if good else 0.6)
		_run(e, 0.5)
		guard += 1
	ok(e.finished, "ended")
	eq(e.winner, 0, "the first extra pair decides")
	eq(e.result_reason, "extra", "reason is extra shots")

func test_time_attack_runs_two_lanes_and_ends_on_the_clock() -> void:
	var e := _eng("timeAttack", {"duration": 30})
	eq(e.lanes.size(), 2, "two lanes")
	eq(e.clock, 30.0, "thirty seconds")
	_ideal(e, e.lanes[0])
	_ideal(e, e.lanes[1], 1.1, 0.6)
	_run(e, 3.0)
	eq(e.stats[0]["baskets"], 1, "lane 1 scored")
	eq(e.stats[1]["baskets"], 0, "lane 2 missed")
	ok(e.lanes[0].phase == "prepare" and e.lanes[1].phase == "prepare", "both lanes reset for the next shot")
	_run(e, 28.0)
	ok(e.finished, "the clock ended the match")
	eq(e.winner, 0, "the scorer wins")
	var late := _eng("timeAttack", {"duration": 30})
	late.clock = 0.05
	_ideal(late, late.lanes[0])
	_run(late, 0.5)
	ok(not late.finished, "a shot in the air is allowed to finish after the buzzer")
	_run(late, 3.0)
	ok(late.finished, "then the match ends")

func test_time_attack_tie_goes_to_sudden_death() -> void:
	var e := _eng("timeAttack", {"duration": 30})
	e.clock = 0.0
	_run(e, 0.1)
	ok(not e.finished and e.sudden, "tied at the buzzer: sudden death")
	_ideal(e, e.lanes[0])
	_run(e, 3.0)
	ok(e.finished and e.winner == 0, "first lead wins")

func test_combo_bonus_in_arcade_modes() -> void:
	var e := _eng("timeAttack", {"duration": 60})
	for i in 5:
		_ideal(e, e.lanes[0])
		_run(e, 2.5)
		if e.lanes[0].phase == "resolve":
			_run(e, 1.0)
	ok(e.stats[0]["best_combo"] >= 3, "a streak builds a combo (%d)" % e.stats[0]["best_combo"])
	ok(e.stats[0]["points"] > 2 * e.stats[0]["baskets"], "combo and swish bonuses add points (%d for %d baskets)" % [e.stats[0]["points"], e.stats[0]["baskets"]])

func test_moving_hoop_moves_and_is_shot_at() -> void:
	var e := _eng("moving", {"positions": "close"})
	var xs: Array[float] = []
	for i in 40:
		e.step(1.0 / 60.0)
		xs.append(e.lanes[0].hoop_x)
	ok(absf(xs[39] - xs[0]) > 0.01, "the hoop slides")
	ok(absf(BbData.hoop_offset(30, 5.0)) <= 1.3 + 1e-6, "the swing is limited")
	near(e.lanes[0].world.board.hoop_x, e.lanes[0].hoop_x, 1e-9, "the backboard window follows")
	near(e.lanes[0].world.ring[0].a.x, e.lanes[0].hoop_x + BbData.RIM_R, 1e-6, "the rim follows")

func test_computer_players_score_by_level() -> void:
	var rates := {}
	for diff in ["easy", "medium", "hard"]:
		var made := 0
		var shots := 0
		for seed_i in 3:
			var e := BbEngine.new({"mode": "classic", "play": "ai", "difficulty": diff, "attempts": 8, "positions": "mixed"}, 70 + seed_i)
			var ai := BbAI.new(diff, 11 + seed_i)
			var steps := 0
			while not e.finished and steps < 60 * 200:
				if e.shooter == 0 and e.lanes[0].phase == "prepare":
					e.launch_shot(e.lanes[0], 5.0, 1.0, 0.0, 0.1)   # player 1 throws a wild one
				for ev in ai.update(e, 1.0 / 60.0):
					e.drag(ev["player"], ev["phase"], ev["x"], ev["y"], e.time)
				e.step(1.0 / 60.0)
				steps += 1
			ok(e.finished, "%s: ended (%d steps)" % [diff, steps])
			made += e.stats[1]["baskets"]
			shots += e.stats[1]["shots"]
		rates[diff] = float(made) / maxf(1.0, shots)
	ok(rates["hard"] >= rates["easy"], "hard scores at least as well as easy (%s)" % str(rates))
	ok(rates["hard"] > 0.5, "the hard computer makes most of its shots (%.2f)" % rates["hard"])

func test_solver_speed() -> void:
	var t0 := Time.get_ticks_msec()
	for i in 6:
		BbPhysics.solve_speed(0.0, 3.8 - i * 0.3, 0.0, 1.1, 0.05)
	var per := (Time.get_ticks_msec() - t0) / 6.0
	ok(per < 40.0, "a speed solve takes %.1f ms" % per)
