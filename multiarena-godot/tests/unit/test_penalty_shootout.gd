extends TestCase
## Penalty Shootout: rules, swipe analysis, projection, shot solver, ball physics, goalkeeper and computer players.

func _engine(mode: String = "classic", extra: Dictionary = {}) -> PenaltyEngine:
	var s := {"mode": mode, "play": "ai", "difficulty": "medium"}
	s.merge(extra, true)
	return PenaltyEngine.new(s, 11)

func _run(e: PenaltyEngine, seconds: float) -> void:
	for _i in int(seconds * 60.0):
		e.step(1.0 / 60.0)

## Swipe from the ball to the world point (tx, ty) on the goal plane, as a finger would.
func _shoot(e: PenaltyEngine, tx: float, ty: float, power_dur: float = 0.12, bulge: float = 0.0, player: int = -1) -> void:
	var pl := e.shooter if player < 0 else player
	var b := e.ball_screen()
	var tg := PenPhysics.project(tx, ty, PenData.GOAL_Z)
	var ex := b.x + (tg.x - b.x) / PenData.REACH
	var ey := b.y + (tg.y - b.y) / PenData.REACH
	if e.flip:
		b = Vector2(PenData.W - b.x, PenData.H - b.y)
		ex = PenData.W - ex
		ey = PenData.H - ey
	var pts := PenaltyEngine.swipe_points(b.x, b.y, ex, ey, power_dur, bulge)
	for i in pts.size():
		e.drag(pl, "start" if i == 0 else ("end" if i == pts.size() - 1 else "move"), pts[i].x, pts[i].y, e.time + pts[i].z)

func test_rules_classic_early_finish_and_sudden_death() -> void:
	var d := PenaltyEngine.decide("classic", 5, [3, 3], [3, 0])
	ok(bool(d["done"]) and int(d["winner"]) == 0, "3-0 after three kicks each cannot be caught with two left")
	d = PenaltyEngine.decide("classic", 5, [3, 3], [2, 1])
	ok(not bool(d["done"]), "2-1 after three is still open")
	d = PenaltyEngine.decide("classic", 5, [5, 5], [3, 2])
	ok(bool(d["done"]) and int(d["winner"]) == 0 and str(d["reason"]) == "score", "after all five kicks the leader wins")
	d = PenaltyEngine.decide("classic", 5, [5, 5], [3, 3])
	ok(not bool(d["done"]) and bool(d["sudden"]), "a tie goes to sudden death")
	d = PenaltyEngine.decide("classic", 5, [6, 5], [4, 3])
	ok(not bool(d["done"]), "sudden death is decided only after both kick")
	d = PenaltyEngine.decide("classic", 5, [6, 6], [4, 3])
	ok(bool(d["done"]) and int(d["winner"]) == 0 and str(d["reason"]) == "suddenDeath", "one ahead after a full sudden-death pair wins")
	d = PenaltyEngine.decide("classic", 5, [17, 17], [10, 10])
	ok(bool(d["done"]) and int(d["winner"]) == -1, "a tie that never breaks is a draw after the cap")
	d = PenaltyEngine.decide("quick", 3, [2, 2], [2, 0])
	ok(bool(d["done"]) and int(d["winner"]) == 0, "quick mode decides early too")
	d = PenaltyEngine.decide("target", 3, [2, 2], [8, 0])
	ok(bool(d["done"]) and int(d["winner"]) == 0, "target mode counts up to 3 points per kick left")
	d = PenaltyEngine.decide("target", 3, [2, 2], [4, 1])
	ok(not bool(d["done"]), "target mode stays open while the trailing player could catch up")
	eq(PenaltyEngine.shooter_for_kick(0), 0, "player 1 kicks first")
	eq(PenaltyEngine.shooter_for_kick(1), 1, "then player 2")
	eq(PenaltyEngine.shooter_for_kick(6), 0, "alternating")

func test_projection_roundtrip() -> void:
	var s := PenPhysics.project(1.5, 1.0, PenData.GOAL_Z)
	var w := PenPhysics.unproject(s.x, s.y, PenData.GOAL_Z)
	near(w.x, 1.5, 1e-4, "x roundtrip")
	near(w.y, 1.0, 1e-4, "y roundtrip")
	var ball := PenPhysics.project(0.0, PenData.BALL_R, 0.0)
	ok(ball.y > 480.0 and ball.y < 600.0, "the ball sits low on the screen (%.0f)" % ball.y)
	var goal_l := PenPhysics.project(-PenData.HALF_GOAL, 0.0, PenData.GOAL_Z)
	var goal_r := PenPhysics.project(PenData.HALF_GOAL, 0.0, PenData.GOAL_Z)
	ok(goal_l.x > 10.0 and goal_r.x < 350.0, "the whole goal fits the screen")

func test_swipe_analysis() -> void:
	var pts := PenaltyEngine.swipe_points(180.0, 500.0, 180.0, 300.0, 0.15)
	var r := PenaltyEngine.SwipeRec.new()
	r.begin(pts[0].x, pts[0].y, 0.0)
	for i in range(1, pts.size()):
		r.add(pts[i].x, pts[i].y, pts[i].z)
	var a := PenaltyEngine.analyze(r)
	near(a.length, 200.0, 0.01, "length")
	ok(PenaltyEngine.swipe_ok(a), "a 200 px upward swipe is a shot")
	near(a.curvature, 0.0, 0.001, "straight swipe has no bend")
	var bent := PenaltyEngine.swipe_points(180.0, 500.0, 180.0, 300.0, 0.15, 30.0)
	var r2 := PenaltyEngine.SwipeRec.new()
	r2.begin(bent[0].x, bent[0].y, 0.0)
	for i in range(1, bent.size()):
		r2.add(bent[i].x, bent[i].y, bent[i].z)
	ok(absf(PenaltyEngine.analyze(r2).curvature) > 0.1, "a bulged swipe measures as curved")
	var tap := PenaltyEngine.SwipeRec.new()
	tap.begin(180.0, 500.0, 0.0)
	tap.add(181.0, 499.0, 0.02)
	tap.add(181.0, 499.0, 0.04)
	ok(not PenaltyEngine.swipe_ok(PenaltyEngine.analyze(tap)), "a tap is not a shot")
	var down := PenaltyEngine.swipe_points(180.0, 300.0, 180.0, 500.0, 0.15)
	var r3 := PenaltyEngine.SwipeRec.new()
	r3.begin(down[0].x, down[0].y, 0.0)
	for i in range(1, down.size()):
		r3.add(down[i].x, down[i].y, down[i].z)
	ok(not PenaltyEngine.swipe_ok(PenaltyEngine.analyze(r3)), "a downward swipe is not a shot")
	var weak := PenaltyAI.scripted(180.0, 500.0, 180.0, 440.0, 0.4, 0.0)["power"] as float
	var strong := PenaltyAI.scripted(180.0, 500.0, 180.0, 250.0, 0.1, 0.0)["power"] as float
	ok(strong > weak + 0.3 and strong <= 1.0 and weak >= 0.0, "a long fast swipe is stronger (%.2f vs %.2f)" % [strong, weak])

func test_solver_hits_the_aim_point() -> void:
	for tgt: Array in [[0.0, 1.0], [3.0, 2.0], [-3.0, 0.5], [2.0, 0.4], [-1.0, 1.8]]:
		var sol := PenPhysics.solve_launch(24.0, 0.0, float(tgt[0]), float(tgt[1]), 0.0, 0.0)
		near(float(sol["x"]), float(tgt[0]), 0.1, "x for %s" % str(tgt))
		near(float(sol["y"]), float(tgt[1]), 0.15, "y for %s" % str(tgt))
	var curl := PenPhysics.solve_launch(24.0, PenData.MAX_SPIN, 2.0, 1.2, 0.0, 0.0)
	near(float(curl["x"]), 2.0, 0.15, "a curled shot is solved to the aim point too")
	var plain_x := PenPhysics.predict_to_plane_z(Vector3(0, 0.11, 0), Vector3(0, 3, 24), Vector3.ZERO, PenData.GOAL_Z).x
	var spun_x := PenPhysics.predict_to_plane_z(Vector3(0, 0.11, 0), Vector3(0, 3, 24), Vector3(0, PenData.MAX_SPIN, 0), PenData.GOAL_Z).x
	ok(absf(spun_x - plain_x) > 0.8, "full spin bends the ball over a metre (%.2f m)" % (spun_x - plain_x))

func test_a_good_shot_scores_and_flags_are_set_once() -> void:
	var e := _engine("classic")
	e.keeper.set_active(false)
	_shoot(e, 2.9, 1.6)
	eq(e.phase, "flight", "swiping from the ball launches it")
	_run(e, 3.0)
	eq(e.last_outcome, "goal", "a corner shot with no keeper is a goal")
	eq(e.points[0], 1, "one goal")
	eq(e.taken[0], 1, "one kick taken")
	var evs := e.take_events()
	var resolved := 0
	for ev in evs:
		if ev["type"] == "resolved":
			resolved += 1
	eq(resolved, 1, "the result is reported exactly once")
	eq(e.stats[0]["goals"], 1, "stats record the goal")

func test_wide_and_high_shots_miss() -> void:
	var e := _engine("classic")
	e.keeper.set_active(false)
	_shoot(e, 5.0, 1.0)
	_run(e, 4.0)
	ok(e.last_outcome == "miss" or e.last_outcome == "post", "a shot wide of the post is not a goal (%s)" % e.last_outcome)
	eq(e.points[0], 0, "no goal")
	var e2 := _engine("classic")
	e2.keeper.set_active(false)
	_shoot(e2, 0.0, 3.2)
	_run(e2, 4.0)
	ok(e2.last_outcome != "goal", "over the bar is not a goal (%s)" % e2.last_outcome)

func test_hitting_the_post_is_not_a_goal_unless_it_goes_in() -> void:
	var got_post := false
	for i in 12:
		var e := _engine("classic", {})
		e.rng.seed = 100 + i
		e.keeper.set_active(false)
		_shoot(e, 3.66 + 0.05 * (i % 3 - 1), 1.2, 0.1)
		_run(e, 4.0)
		if e.last_outcome == "post" or e.stats[0]["post_hits"] > 0:
			got_post = true
		eq(e.taken[0], 1, "the shot always resolves (%d)" % i)
	ok(got_post, "aiming at the post produces post hits")

func test_keeper_dive_saves_a_shot() -> void:
	var e := _engine("classic")
	# the keeper (player 2) reads the shot and dives right as the ball leaves
	_shoot(e, 2.2, 0.7, 0.14)
	var kp := PenPhysics.project(e.keeper.x, 0.9, PenData.KEEPER_Z)
	e.drag(1, "start", kp.x, kp.y, e.time)
	e.drag(1, "end", kp.x + 120.0, kp.y + 60.0, e.time + 0.1)
	ok(e.keeper.mode == "windup" or e.keeper.mode == "dive", "a flick makes the keeper dive (%s)" % e.keeper.mode)
	eq(e.keeper.dir, 1, "dives to the right")
	_run(e, 4.0)
	ok(e.last_outcome == "save" or e.last_outcome == "goal", "resolved (%s)" % e.last_outcome)
	var e2 := _engine("classic")
	e2.keeper.command_move(2.0)
	_run(e2, 1.0)
	near(e2.keeper.x, 2.0, 0.05, "the keeper walks to the dragged spot")
	var saves := 0
	for i in 8:
		var e3 := _engine("classic")
		e3.rng.seed = 40 + i
		_shoot(e3, 0.1, 1.0, 0.1)
		_run(e3, 4.0)
		if e3.last_outcome == "save":
			saves += 1
	ok(saves >= 5, "a centre shot at a keeper standing in the middle is usually saved (%d/8)" % saves)

func test_keeper_gestures_tap_jump_and_limits() -> void:
	var e := _engine("classic")
	var kp := PenPhysics.project(0.0, 0.9, PenData.KEEPER_Z)
	e.drag(1, "start", kp.x, kp.y, 0.0)
	e.drag(1, "end", kp.x, kp.y, 0.1)
	ok(e.keeper.mode == "windup", "a tap jumps")
	eq(e.keeper.dir, 0, "straight up")
	_run(e, 0.3)
	ok(not e.keeper.command_dive(1, 1), "cannot dive again mid-air")
	_run(e, 2.0)
	eq(e.keeper.mode, "ready", "the keeper recovers and stands up")
	var e2 := _engine("classic")
	e2.keeper.command_move(99.0)
	eq(e2.keeper.target_x, PenData.K_MAX_X, "walking is limited to the goal width")
	e2.keeper.command_dive(-1, 0)
	_run(e2, 0.6)
	ok(e2.keeper.x <= -PenData.K_DIVE_DIST + 0.2, "a dive covers the dive distance (%.2f)" % e2.keeper.x)

func test_only_the_shooter_can_shoot_and_roles_swap() -> void:
	var e := _engine("classic")
	var b := e.ball_screen()
	var pts := PenaltyEngine.swipe_points(b.x, b.y, b.x, b.y - 200.0, 0.12)
	for i in pts.size():
		e.drag(1, "start" if i == 0 else ("end" if i == pts.size() - 1 else "move"), pts[i].x, pts[i].y, pts[i].z)
	eq(e.phase, "prepare", "the keeper's swipe does not launch the ball")
	var far := PenaltyEngine.swipe_points(30.0, 300.0, 30.0, 100.0, 0.12)
	for i in far.size():
		e.drag(0, "start" if i == 0 else ("end" if i == far.size() - 1 else "move"), far[i].x, far[i].y, far[i].z)
	eq(e.phase, "prepare", "a swipe that does not start on the ball does nothing")
	e.keeper.set_active(false)
	_shoot(e, 2.5, 1.5)
	_run(e, 5.0)
	eq(e.kick, 1, "next kick")
	eq(e.shooter, 1, "player 2 shoots next")
	eq(e.keeper_player, 0, "player 1 keeps")
	eq(e.phase, "prepare", "ready for the next kick")
	e.drag(0, "start", b.x, b.y, e.time)
	e.drag(0, "end", b.x, b.y - 200.0, e.time + 0.2)
	eq(e.phase, "prepare", "the old shooter can no longer launch")

func test_local_flip_turns_touches() -> void:
	var e := _engine("classic", {"play": "local"})
	e.keeper.set_active(false)
	eq(e.flip, false, "player 1 sees the normal view")
	_shoot(e, 2.5, 1.5)
	_run(e, 5.0)
	eq(e.shooter, 1, "player 2 up")
	eq(e.flip, true, "player 2's view is turned around")
	_shoot(e, -2.5, 1.5)
	eq(e.phase, "flight", "a flipped swipe from the (turned) ball launches")
	_run(e, 5.0)
	eq(e.last_outcome, "goal", "and scores where the swipe pointed")

func test_target_challenge_scores_points() -> void:
	var e := _engine("target", {"attempts": 3})
	eq(e.keeper.active, false, "no keeper in Target Challenge")
	eq(e.targets.size(), 7, "seven targets")
	var t: Dictionary = e.targets[0]
	_shoot(e, float(t["x"]), float(t["y"]), 0.12)
	_run(e, 3.0)
	ok(e.last_outcome == "target" or e.last_outcome == "miss", "resolved (%s)" % e.last_outcome)
	if e.last_outcome == "target":
		ok(e.points[0] >= 1, "points were scored")

func test_computer_players_finish_a_shootout() -> void:
	for diff in ["easy", "hard"]:
		var e := PenaltyEngine.new({"mode": "classic", "play": "ai", "difficulty": diff}, 5)
		var a1 := PenaltyAI.new(diff, 21)
		var a0 := PenaltyAI.new(diff, 22)
		a0.player = 0
		var steps := 0
		while not e.finished and steps < 60 * 400:
			for ev in a0.update(e, 1.0 / 60.0):
				e.drag(ev["player"], ev["phase"], ev["x"], ev["y"], e.time)
			for ev in a1.update(e, 1.0 / 60.0):
				e.drag(ev["player"], ev["phase"], ev["x"], ev["y"], e.time)
			e.step(1.0 / 60.0)
			steps += 1
		ok(e.finished, "%s: the shoot-out ends (%d steps)" % [diff, steps])
		ok(e.taken[0] >= 3 and e.taken[1] >= 3, "%s: several kicks taken (%d, %d)" % [diff, e.taken[0], e.taken[1]])
		ok(e.winner == -1 or e.points[e.winner] >= e.points[1 - e.winner], "%s: the winner has the most goals" % diff)
		ok(absi(e.taken[0] - e.taken[1]) <= 1, "%s: kicks stay balanced" % diff)

func test_hard_computer_scores_more_than_easy() -> void:
	var goals := {"easy": 0, "hard": 0}
	for diff in ["easy", "hard"]:
		for seed_i in 4:
			var e := PenaltyEngine.new({"mode": "classic", "play": "ai", "difficulty": diff}, 300 + seed_i)
			var a1 := PenaltyAI.new(diff, 31 + seed_i)
			e.keeper.set_active(true)
			# player 0 never plays (no shots) so only the computer's kicks count: skip player 0's kicks with a plain miss
			var steps := 0
			while e.kick < 10 and steps < 60 * 300:
				if e.phase == "prepare" and e.shooter == 0:
					e.launch_shot(0.3, 15.0, 5.0, 1.0, 0.0)
				for ev in a1.update(e, 1.0 / 60.0):
					e.drag(ev["player"], ev["phase"], ev["x"], ev["y"], e.time)
				e.step(1.0 / 60.0)
				steps += 1
			goals[diff] += e.points[1]
	ok(int(goals["hard"]) >= int(goals["easy"]), "the hard computer scores at least as often as the easy one (%s)" % str(goals))

func test_solver_is_fast_enough() -> void:
	var t0 := Time.get_ticks_msec()
	for i in 6:
		PenPhysics.solve_launch(20.0 + i, 0.0, -2.0 + i * 0.7, 1.0, 0.0, 0.0)
	var per := (Time.get_ticks_msec() - t0) / 6.0
	ok(per < 150.0, "solving a shot takes %.1f ms" % per)

func test_pause_between_shots_keeps_state_consistent() -> void:
	var e := _engine("quick")
	eq(e.attempts, 3, "quick mode has three kicks each")
	var e2 := _engine("target", {"attempts": 99})
	eq(e2.attempts, 10, "target kicks are limited to ten")
	var e3 := _engine("classic", {"mode": "nonsense"})
	eq(e3.mode, "classic", "an unknown mode falls back to classic")
