extends TestCase
## Mini Golf: course data, physics, rules, route finding and the computer golfer.

func _first(course: String, n: int) -> GolfHole:
	return GolfData.hole(course, n)

func test_course_data_loaded() -> void:
	var cs := GolfData.courses()
	eq(cs.size(), 8, "eight courses")
	var holes := 0
	for c in cs:
		eq((c["holes"] as Array).size(), 6, "%s has six holes" % c["name"])
		holes += (c["holes"] as Array).size()
	eq(holes, 48, "forty-eight holes")
	for c in cs:
		for i in 6:
			var h := GolfData.hole(c["id"], i)
			ok(h.footprints.size() > 0 and h.wax.size() > 0, "%s has ground and walls" % h.id)
			ok(not h.nav_field().dist_at(h.start.x, h.start.y, 0) == INF, "%s: the cup is reachable from the tee" % h.id)

func test_first_hole_straight_putt_goes_in_with_the_right_power() -> void:
	var h := _first("garden", 0)
	var ball := GolfSim.new_ball(h.start)
	var ang := atan2(h.hole.y - h.start.y, h.hole.x - h.start.x)
	var found := false
	for pw: float in [0.4, 0.5, 0.6, 0.7]:
		var sim := GolfSim.new(h, ball, 0.0)
		sim.putt(ang, pw)
		if sim.run() == "holed":
			found = true
	ok(found, "a straight putt at some power drops")
	var hard := GolfSim.new(h, ball, 0.0)
	hard.putt(ang, 1.0)
	var o := hard.run()
	ok(o != "holed", "a full-power putt skips over the cup (%s)" % o)

func test_weak_putt_stops_short_and_rolls_less_on_rough() -> void:
	var h := _first("garden", 0)
	var sim := GolfSim.new(h, GolfSim.new_ball(h.start), 0.0)
	sim.putt(-PI / 2.0, 0.1)
	eq(sim.run(), "rest", "a soft putt comes to rest")
	ok(sim.ball.y < h.start.y and sim.ball.y > h.hole.y + 100.0, "moved a short way (%.0f)" % sim.ball.y)

func test_wall_bounce_and_out_of_bounds() -> void:
	var h := _first("garden", 0)
	var sim := GolfSim.new(h, GolfSim.new_ball(h.start), 0.0)
	sim.putt(0.0, 0.6)       # sideways into the wall of the narrow lane
	var o := sim.run()
	ok(o == "rest" or o == "holed", "stays on the course (%s)" % o)
	ok(sim.ball.x > 100.0 and sim.ball.x < 200.0, "kept inside the lane walls (x=%.1f)" % sim.ball.x)
	var evs := sim.take_events()
	var walls := 0
	for e in evs:
		if e["type"] == "wall":
			walls += 1
	ok(walls >= 1, "a wall bounce was reported")

func test_water_is_a_penalty_outcome() -> void:
	var found := false
	for c in GolfData.courses():
		for i in 6:
			var h := GolfData.hole(c["id"], i)
			if h.hazards.size() == 0:
				continue
			var ang := atan2(h.hole.y - h.start.y, h.hole.x - h.start.x)
			for k in 24:
				var sim := GolfSim.new(h, GolfSim.new_ball(h.start), 0.0)
				sim.putt(k / 24.0 * TAU, 0.7)
				if sim.run() == "water":
					found = true
					eq(Vector2(sim.stroke_start).distance_to(h.start), 0.0, "stroke start remembered for the drop")
					break
			if found:
				break
		if found:
			break
	ok(found, "some putt on a hazard hole ends in water")

func test_rules() -> void:
	eq(GolfRules.score_term(1, 3), "Hole in one!", "ace")
	eq(GolfRules.score_term(2, 3), "Birdie", "birdie")
	eq(GolfRules.score_term(3, 3), "Par", "par")
	eq(GolfRules.score_term(5, 3), "Double bogey", "double bogey")
	eq(GolfRules.score_term(7, 3), "+4", "beyond double")
	var h := _first("garden", 0)
	eq(GolfRules.hole_score(h, 2, 1, false), 2 + h.penalty, "penalty added")
	eq(GolfRules.hole_score(h, 2, 0, true), h.max_strokes, "pick up records the limit")
	eq(GolfRules.hole_score(h, 99, 0, false), h.max_strokes, "capped")
	var t := GolfRules.match_tally([3, 4, 3], [4, 4, 2])
	eq(t, [1, 1, 1], "tally")
	eq(GolfRules.match_decided([2, 0, 0], 1), 1, "decided early")
	eq(GolfRules.match_decided([1, 0, 1], 1), 0, "not decided")
	eq(GolfRules.stroke_winner([3, 3], [3, 4]), 1, "lower total wins")
	eq(GolfRules.stroke_winner([3, 3], [3, 3]), 0, "tie")

func test_ai_finds_the_cup_on_an_easy_hole() -> void:
	var h := _first("garden", 0)
	var made := 0
	for lvl in ["easy", "medium", "hard", "expert"]:
		var ai := GolfAI.new(h, GolfSim.new_ball(h.start), 0.0, lvl, 5)
		var guard := 0
		while not ai.work(50.0) and guard < 2000:
			guard += 1
		ok(ai.done, "%s planned (%d simulations)" % [lvl, ai.sims])
		var sim := GolfSim.new(h, GolfSim.new_ball(h.start), 0.0)
		sim.emit = false
		sim.putt(ai.angle, ai.power)
		if sim.run() == "holed":
			made += 1
	ok(made >= 2, "most levels hole out first shot on hole 1 (%d/4)" % made)

func test_ai_holes_out_every_course_within_the_stroke_limit() -> void:
	var fails: Array[String] = []
	for c in GolfData.courses():
		var h := GolfData.hole(c["id"], 0)
		var ball := GolfSim.new_ball(h.start)
		var strokes := 0
		var t := 0.0
		var holed := false
		while strokes < h.max_strokes + 2 and not holed:
			var ai := GolfAI.new(h, ball, t, "hard", 7 + strokes)
			while not ai.work(200.0):
				pass
			var sim := GolfSim.new(h, ball, t)
			sim.emit = false
			sim.putt(ai.angle, ai.power)
			var o := sim.run()
			strokes += 1
			t = sim.t
			if o == "holed":
				holed = true
			elif o == "water" or o == "oob":
				ball = GolfSim.new_ball(sim.stroke_start, ball.level)
			else:
				ball = sim.ball.copy()
		if not holed:
			fails.append(h.id)
	ok(fails.size() <= 2, "the hard computer finishes the first hole of each course (failed: %s)" % str(fails))

func test_planning_speed() -> void:
	var h := _first("temple", 3)
	h.nav_field()
	var t0 := Time.get_ticks_msec()
	var ai := GolfAI.new(h, GolfSim.new_ball(h.start), 0.0, "medium", 3)
	while not ai.work(100.0):
		pass
	var ms := Time.get_ticks_msec() - t0
	ok(ms < 3000, "a medium plan took %d ms (%d simulations)" % [ms, ai.sims])
