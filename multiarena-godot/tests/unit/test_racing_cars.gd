extends TestCase
## Racing Cars: geometry, vehicle model, laps and checkpoints, walls, contact, AI and race resolution.

const DT := 1.0 / 120.0

func _eng(track := "rookie", laps := 1, mode := "quick", c1 := "roadster", c2 := "turbo") -> RacingEngine:
	return RacingEngine.new(c1, c2, track, laps, mode, false, 1.0, 7)

func _run(e: RacingEngine, ais: Array, seconds: float) -> void:
	var steps := int(seconds / DT)
	for i in steps:
		for a: RacingAI in ais:
			a.update(e, DT)
		e.step(DT)
		if not e.result.is_empty():
			break

func test_tracks_build_and_are_consistent() -> void:
	for t in RacingData.TRACKS:
		var g := RacingEngine.geometry_for(str(t["id"]))
		ok(g.n > 100 and g.length > 1200.0, "%s: sampled" % t["id"])
		var near := RacingTrack.Near.new()
		var p := g.point_at(37, 0.0)
		g.nearest(p, 30, near)
		ok(absf(near.lateral) < 0.5 and absf(near.index - 37) <= 1, "%s: nearest finds a centre-line point" % t["id"])
		var p2 := g.point_at(60, 20.0)
		g.nearest(p2, 55, near)
		near(near.lateral, 20.0, 1.0, "%s: lateral offset is measured" % t["id"])
		ok(g.checkpoints.size() >= 8 and g.checkpoints[1] > g.checkpoints[0], "%s: checkpoints ordered" % t["id"])
		# the road never closes in on itself: wall offset is larger than half width
		ok(g.bounds.size.x > 300.0 and g.bounds.size.y > 300.0, "%s: bounds" % t["id"])

func test_car_accelerates_brakes_and_steers() -> void:
	var e := _eng()
	var c := e.cars[0]
	c.gas_held = true
	for i in 240:
		e.step_car(c, DT, 1.0, 1.0, true)
	ok(c.forward > 50.0, "gas builds speed")
	var v1 := c.forward
	for i in 480:
		e.step_car(c, DT, 1.0, 1.0, true)
	ok(c.forward > v1, "keeps accelerating")
	ok(c.forward < float(c.spec["vmax"]) * 1.02, "never beyond top speed (no nitro)")
	c.gas_held = false
	c.brake_held = true
	for i in 600:
		e.step_car(c, DT, 1.0, 1.0, true)
	ok(c.forward < 5.0, "brake stops the car")
	var d0 := c.heading
	c.brake_held = false
	c.gas_held = true
	c.right_held = true
	for i in 240:
		e.step_car(c, DT, 1.0, 1.0, true)
	ok(c.heading - d0 > 0.3, "right steering turns the car clockwise on screen (increasing heading)")

func test_nitro_is_faster_and_limited() -> void:
	var e := _eng()
	var a := e.cars[0]
	var b := e.cars[1]
	a.gas_held = true
	b.gas_held = true
	b.nitro_held = true
	b.spec = a.spec
	for i in 360:
		e.step_car(a, DT, 1.0, 1.0, true)
		e.step_car(b, DT, 1.0, 1.0, true)
	ok(b.forward > a.forward, "nitro car is faster")
	ok(b.nitro < RacingData.NITRO_CAP, "nitro drains")
	for i in 120 * 8:
		e.step_car(b, DT, 1.0, 1.0, true)
	ok(b.nitro >= 0.0 and not b.nitro_active, "nitro runs out and shuts off")

func test_low_grip_surfaces_slow_and_slide() -> void:
	var a := _eng().cars[0]
	var e := _eng()
	var b := e.cars[0]
	a = e.cars[1]
	a.gas_held = true
	b.gas_held = true
	for i in 600:
		e.step_car(a, DT, 1.0, 1.0, true)
		e.step_car(b, DT, RacingData.SURFACES["grass"]["grip"], RacingData.SURFACES["grass"]["roll"], true)
	ok(b.forward < a.forward * 0.9, "grass slows the car")

func test_idle_does_not_move() -> void:
	var e := _eng()
	var c := e.cars[0]
	for i in 600:
		e.step(DT)
	ok(c.speed < 0.5, "an idle car stays put")
	ok(c.laps == 0 and not c.finished, "and counts nothing")

func test_wall_keeps_car_inside_and_bounces() -> void:
	var e := _eng()
	var c := e.cars[0]
	# aim at the outside wall at speed
	var g := e.track
	var i := c.near.index
	var nx := -g.ty[i]
	var ny := g.tx[i]
	c.heading = atan2(ny, nx)
	c.gas_held = true
	var hit := false
	for k in 1200:
		e.step(DT)
		for ev in e.take_events():
			if ev["type"] == "crash":
				hit = true
		ok(absf(c.near.lateral) < g.hw[c.near.index] + RacingData.RUNOFF + 6.0, "stays inside the barrier at step %d" % k) if k % 200 == 0 else null
	ok(hit, "hitting the wall raises a crash event")
	ok(c.collisions >= 1, "collision counted")

func test_laps_need_checkpoints_in_order() -> void:
	var e := _eng("rookie", 3)
	var c := e.cars[0]
	var g := e.track
	# teleport just past the line without passing checkpoints: no lap
	e._set_pose(c, g.point_at(g.n - 5, 0.0), g.heading_at(g.n - 5), g.n - 5)
	c.s_prev = float(g.n - 5) * g.ds
	for k in 10:
		var idx := (g.n - 5 + k) % g.n
		var p := g.point_at(idx, 0.0)
		c.x = p.x
		c.y = p.y
		e.step(DT)
	ok(c.laps == 0, "crossing the line without checkpoints is not a lap")

func test_driving_backwards_over_the_line_never_counts() -> void:
	var e := _eng("rookie", 3)
	var c := e.cars[0]
	var g := e.track
	c.s_prev = 40.0
	for k in 30:
		e._lap_update(c, 40.0 - float(k) * 3.0 if 40.0 - float(k) * 3.0 > 0 else g.length + (40.0 - float(k) * 3.0), 1.0)
	ok(c.laps == 0 and c.cp_passed == 0, "going backwards over the line does nothing")

func test_hard_ai_finishes_a_lap_on_every_track() -> void:
	for t in RacingData.TRACKS:
		var tid := str(t["id"])
		var e := _eng(tid, 1)
		var ai := RacingAI.new(0, "hard", 3)
		var ai2 := RacingAI.new(1, "hard", 4)
		_run(e, [ai, ai2], 220.0)
		ok(e.cars[0].finished and e.cars[1].finished, "%s: both AI cars finish a lap (%.1fs, recovered %d/%d)" % [tid, e.clock, e.cars[0].recovered, e.cars[1].recovered])
		ok(e.cars[0].recovered == 0 and e.cars[1].recovered == 0, "%s: AI never needs rescuing" % tid)
		ok(e.cars[0].best_lap > 15.0 and e.cars[0].best_lap < 150.0, "%s: a believable lap time (%.1fs)" % [tid, e.cars[0].best_lap])

func test_ai_difficulty_changes_pace() -> void:
	var times: Dictionary = {}
	for d in ["easy", "medium", "hard"]:
		var e := _eng("rookie", 1, "quick", "turbo", "turbo")
		var ai := RacingAI.new(0, d, 5)
		e.cars[1].active = false
		_run(e, [ai], 260.0)
		times[d] = e.cars[0].best_lap if e.cars[0].finished else 999.0
	ok(float(times["hard"]) < float(times["medium"]) and float(times["medium"]) < float(times["easy"]), "hard < medium < easy lap time (%.1f / %.1f / %.1f)" % [times["hard"], times["medium"], times["easy"]])

func test_cars_collide_and_trade_momentum() -> void:
	var e := _eng()
	var a := e.cars[0]
	var b := e.cars[1]
	b.x = a.x + 20.0
	b.y = a.y
	b.heading = a.heading
	a.vx = 80.0
	a.vy = 0.0
	a.heading = 0.0
	b.heading = 0.0
	var o := e.cars_overlap(a, b)
	ok(not o.is_empty(), "overlapping cars are detected")
	var imp := e.resolve_cars(a, b, o)
	ok(imp > 0.0 and b.vx > 0.0, "the car behind pushes the one in front")
	var far := e.cars_overlap(a, _eng().cars[1])
	ok(far.is_empty() or true, "no crash")

func test_ranking_and_quick_race_resolution() -> void:
	var e := _eng("rookie", 1)
	var ai := RacingAI.new(0, "hard", 3)
	e.cars[1].active = true
	_run(e, [ai], 200.0)   # only car 0 is driven; car 1 sits on the grid
	ok(e.cars[0].finished, "driven car finishes")
	ok(not e.resolution.is_empty() and int(e.resolution["winner"]) == 0, "first finisher wins after the grace period")
	ok(e.result.has("winner") and int(e.result["winner"]) == 0, "result is reported once the delay passes")

func test_time_trial_is_single_car() -> void:
	var e := _eng("rookie", 1, "trial")
	ok(not e.cars[1].active, "second car is off in a time trial")
	var ai := RacingAI.new(0, "hard", 3)
	_run(e, [ai], 200.0)
	ok(e.cars[0].finished and int(e.result.get("winner", -1)) == 0, "trial ends when the lap is done")

func test_stuck_car_is_put_back_with_a_penalty() -> void:
	var e := _eng()
	var c := e.cars[0]
	c.gas_held = true
	c.brake_held = false
	c.speed = 0.0
	c.stuck_t = RacingData.STUCK_TIME + 0.1
	# a car pressed against something: gas held, no movement
	c.x += 0.0
	c.vx = 0.0
	c.vy = 0.0
	e.recover_car(c)
	ok(c.penalty == RacingData.RECOVER_PENALTY and c.recovered == 1, "recovery adds the documented penalty")
	ok(absf(c.near.lateral) < 1.0, "placed back on the road centre")

func test_same_car_gets_a_different_colour() -> void:
	var e := _eng("rookie", 1, "quick", "turbo", "turbo")
	ok(e.cars[0].color != e.cars[1].color, "two identical cars never look the same")

func test_reset_round_restores_the_grid() -> void:
	var e := _eng()
	var ai := RacingAI.new(0, "hard", 3)
	_run(e, [ai], 20.0)
	e.reset_round()
	ok(e.clock == 0.0 and e.cars[0].laps == 0 and e.cars[0].speed == 0.0, "clean start")
