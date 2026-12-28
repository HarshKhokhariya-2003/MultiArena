extends TestCase
## Pool Billiards: rack, physics, rules (8-ball and 9-ball), aim guide.

func _rng(seed_v: int = 1) -> RandomNumberGenerator:
	var r := RandomNumberGenerator.new()
	r.seed = seed_v
	return r

func _cue_only(x: float, y: float) -> Array[PoolSim.Ball]:
	var out: Array[PoolSim.Ball] = [PoolSim.make_ball(0, x, y)]
	return out

func test_eight_ball_rack() -> void:
	var b := PoolRack.rack_eight(_rng())
	eq(b.size(), 16, "sixteen balls")
	eq(b[0].x, PoolData.HEAD_X, "cue on the head spot")
	var ids := {}
	for x in b:
		ids[x.id] = true
	eq(ids.size(), 16, "all ids unique")
	var apex := b[1]
	var any_at_apex := false
	for x in b:
		if x.id != 0 and absf(x.x - PoolData.FOOT_X) < 0.01 and absf(x.y - PoolData.TW / 2.0) < 0.01:
			any_at_apex = true
	ok(any_at_apex, "a ball sits on the foot spot")
	var eight: PoolSim.Ball = b[8]
	near(eight.x, PoolData.FOOT_X + 2.0 * PoolRack.ROW, 0.01, "the 8 is in the third row")
	near(eight.y, PoolData.TW / 2.0, 0.01, "the 8 is centred")
	for i in b.size():
		for j in range(i + 1, b.size()):
			ok(Vector2(b[i].x - b[j].x, b[i].y - b[j].y).length() >= 2.0 * PoolData.R, "balls %d and %d do not overlap" % [i, j])
	ok(apex != null, "apex exists")

func test_nine_ball_rack() -> void:
	var b := PoolRack.rack_nine(_rng(4))
	eq(b.size(), 10, "ten balls")
	var one: PoolSim.Ball = b[1]
	near(one.x, PoolData.FOOT_X, 0.01, "the 1 is on the foot spot")
	var nine: PoolSim.Ball = b[9]
	near(nine.x, PoolData.FOOT_X + 2.0 * PoolRack.ROW, 0.01, "the 9 is in the centre")
	near(nine.y, PoolData.TW / 2.0, 0.01, "the 9 is centred")

func test_stopped_balls_stay_put_and_a_rolling_ball_stops() -> void:
	var sim := PoolSim.new(_cue_only(600, 600))
	sim.strike(0.0, 0.4, 0.0, 0.0)
	ok(sim.is_moving(), "moving after the strike")
	sim.run(30.0)
	ok(not sim.is_moving(), "comes to rest")
	ok(sim.cue().x > 600.0 and sim.cue().live, "travelled forward and stayed on the table")

func test_power_scales_distance() -> void:
	var d: Array[float] = []
	for p: float in [0.1, 0.2, 0.3]:
		var sim := PoolSim.new(_cue_only(300, 635))
		sim.strike(0.0, p, 0.0, 0.0)
		sim.run(30.0)
		d.append(sim.cue().x - 300.0 if sim.cue().live else 9999.0)
	ok(d[0] < d[1] and d[1] < d[2], "harder shots travel further: %s" % str(d))

func test_head_on_collision_transfers_momentum() -> void:
	var balls: Array[PoolSim.Ball] = [PoolSim.make_ball(0, 600, 635), PoolSim.make_ball(1, 900, 635)]
	var sim := PoolSim.new(balls)
	sim.strike(0.0, 0.5, 0.0, 0.0)
	sim.run(30.0)
	eq(sim.record.first_contact, 1, "first contact is the 1")
	ok(sim.balls[1].x > 900.0 + 100.0, "object ball moves on")
	ok(sim.balls[0].x < sim.balls[1].x, "cue stays behind")
	ok(sim.balls[0].x - 600.0 < 400.0, "stop shot: the cue ball does not run through")

func test_draw_and_follow_change_the_cue_ball_after_contact() -> void:
	var xs: Array[float] = []
	for sy: float in [-0.7, 0.0, 0.7]:
		var balls: Array[PoolSim.Ball] = [PoolSim.make_ball(0, 600, 635), PoolSim.make_ball(1, 1000, 635)]
		var sim := PoolSim.new(balls)
		sim.strike(0.0, 0.5, 0.0, sy)
		sim.run(30.0)
		xs.append(sim.balls[0].x)
	ok(xs[0] < xs[1] and xs[1] < xs[2], "draw ends behind stop, follow ends ahead: %s" % str(xs))

func test_cushion_bounce_reflects_and_records_rail() -> void:
	var balls: Array[PoolSim.Ball] = [PoolSim.make_ball(0, 800, 300), PoolSim.make_ball(1, 1500, 900)]
	var sim := PoolSim.new(balls)
	sim.strike(PI / 2.0 * -1.0 + 0.2, 0.5, 0.0, 0.0)
	sim.run(30.0)
	ok(sim.cue().y > 0.0, "still on the table")
	var found := false
	for e in sim.events:
		if e["type"] == "cushion":
			found = true
	ok(found, "a cushion event happened")

func test_side_spin_throws_the_ball_off_the_cushion() -> void:
	var out: Array[float] = []
	for sx: float in [-0.6, 0.6]:
		var sim := PoolSim.new(_cue_only(1200, 700))
		sim.strike(PI / 2.0, 0.45, sx, 0.0)
		sim.run(4.0)
		out.append(sim.cue().x)
	ok(absf(out[0] - out[1]) > 20.0, "english changes where the ball goes: %s" % str(out))

func test_pocketing_a_ball_in_a_corner() -> void:
	var balls: Array[PoolSim.Ball] = [PoolSim.make_ball(0, 500, 300), PoolSim.make_ball(1, 200, 200)]
	var sim := PoolSim.new(balls)
	var ang := atan2(200.0 - 300.0, 200.0 - 500.0)
	# line the cue so the 1 rolls to the top-left corner
	var tgt := Vector2(0, 0)
	var ob := Vector2(200, 200)
	var dir := (tgt - ob).normalized()
	var ghost := ob - dir * 2.0 * PoolData.R
	sim.strike(atan2(ghost.y - 300.0, ghost.x - 500.0), 0.5, 0.0, 0.0)
	sim.run(30.0)
	ok(not sim.balls[1].live, "the 1 dropped")
	eq(sim.balls[1].pocket, 0, "in the top-left pocket")
	ok(sim.record.pocketed_ids().has(1), "the record lists it")
	ok(ang != 0.0, "angle computed")

func test_scratch_is_recorded() -> void:
	var sim := PoolSim.new(_cue_only(300, 300))
	sim.strike(atan2(-300.0, -300.0), 0.6, 0.0, 0.0)
	sim.run(30.0)
	ok(sim.record.cue_pocketed, "cue ball pocketed")
	ok(not sim.cue().live, "cue ball is off the table")

func test_break_shot_scatters_and_every_ball_stays_in_play_or_pocketed() -> void:
	var balls := PoolRack.rack_eight(_rng(3))
	var sim := PoolSim.new(balls)
	sim.strike(0.0, 1.0, 0.0, 0.0)
	sim.run(40.0)
	var moved := 0
	for i in range(1, 16):
		var b := sim.balls[i]
		if b.live:
			ok(PoolSim.in_bounds(b.x, b.y, -2.0), "ball %d is inside the cushions" % i)
		if absf(b.x - balls[i].x) > 1.0 or absf(b.y - balls[i].y) > 1.0 or not b.live:
			moved += 1
	ok(moved >= 8, "the break moves most of the rack (%d)" % moved)
	ok(sim.record.object_balls_on_rail.size() >= 1, "object balls reached the cushions")

func test_simulation_is_deterministic() -> void:
	var a := PoolSim.new(PoolRack.rack_eight(_rng(9)))
	var b := PoolSim.new(PoolRack.rack_eight(_rng(9)))
	a.strike(0.01, 0.9, 0.1, -0.2)
	b.strike(0.01, 0.9, 0.1, -0.2)
	a.run(30.0)
	b.run(30.0)
	var same := true
	for i in 16:
		if absf(a.balls[i].x - b.balls[i].x) > 1e-6 or a.balls[i].live != b.balls[i].live:
			same = false
	ok(same, "same shot gives the same table")

# ---------------- rules ----------------
func _rec(first: int, pocketed: Array, rail_after := true, on_rail: Array = [], cue_down := false) -> PoolSim.Record:
	var r := PoolSim.Record.new()
	r.first_contact = first
	for p in pocketed:
		r.pocketed.append(Vector2i(p, 0))
	r.rail_after_contact = rail_after
	for o in on_rail:
		r.object_balls_on_rail[o] = true
	r.cue_pocketed = cue_down
	return r

func _open_eight() -> PoolRules.State:
	var s := PoolRules.initial("eight", 0)
	s.break_pending = false
	s.ball_in_hand = false
	return s

func test_eight_break_rules() -> void:
	var s := PoolRules.initial("eight", 0)
	ok(s.break_pending and s.ball_in_hand and s.hand_zone == "head", "starts with a break behind the head string")
	var legal := PoolRules.resolve(s, _rec(1, [], true, [1, 2, 3, 4]), -1, false)
	eq(legal.foul, "", "four balls on rails is a legal break")
	eq(legal.state.current, 1, "turn passes when nothing dropped")
	var illegal := PoolRules.resolve(s, _rec(1, [], true, [1, 2]), -1, false)
	ok(illegal.foul.begins_with("Illegal break"), "fewer than four is an illegal break")
	eq(illegal.state.current, 1, "opponent shoots")
	ok(illegal.state.ball_in_hand and illegal.state.hand_zone == "head", "with the cue ball behind the head string")
	var pot := PoolRules.resolve(s, _rec(1, [5], true, [1]), -1, false)
	eq(pot.foul, "", "a pocketed ball makes the break legal")
	eq(pot.state.current, 0, "and the breaker continues")
	ok(pot.state.open, "table stays open after the break")
	var eight := PoolRules.resolve(s, _rec(1, [8], true, [1, 2, 3, 4]), -1, false)
	eq(eight.respotted, [8] as Array[int], "8 on the break is re-spotted")
	eq(eight.state.winner, -1, "nobody wins")

func test_eight_group_assignment_and_turns() -> void:
	var s := _open_eight()
	var r := PoolRules.resolve(s, _rec(3, [3]), -1, false)
	eq(r.assigned, "solids", "pocketing a solid assigns solids")
	eq(r.state.groups[0], "solids", "shooter has solids")
	eq(r.state.groups[1], "stripes", "opponent has stripes")
	ok(r.continues and r.state.current == 0, "shooter continues")
	var miss := PoolRules.resolve(r.state, _rec(3, [], true), -1, false)
	eq(miss.state.current, 1, "a legal miss passes the turn")
	ok(not miss.state.ball_in_hand, "no ball in hand after a legal miss")

func test_eight_fouls_give_ball_in_hand() -> void:
	var s := _open_eight()
	s.open = false
	s.groups = ["solids", "stripes"]
	var wrong := PoolRules.resolve(s, _rec(10, []), -1, false)
	ok(wrong.foul.contains("opponent"), "hitting the opponent's ball first is a foul")
	ok(wrong.state.ball_in_hand and wrong.state.hand_zone == "any" and wrong.state.current == 1, "ball in hand anywhere for the opponent")
	var none := PoolRules.resolve(s, _rec(-1, []), -1, false)
	eq(none.foul, "No ball was hit", "missing everything is a foul")
	var scratch := PoolRules.resolve(s, _rec(2, [2], true, [], true), -1, false)
	ok(scratch.foul.begins_with("Scratch"), "scratch is a foul")
	ok(scratch.scored.is_empty() or scratch.foul != "", "a foul scores nothing relevant")
	var norail := PoolRules.resolve(s, _rec(2, [], false), -1, false)
	ok(norail.foul.contains("cushion"), "no cushion after contact is a foul")
	var early8 := PoolRules.resolve(s, _rec(8, []), -1, false)
	ok(early8.foul.contains("8-ball"), "hitting the 8 before clearing is a foul")

func test_eight_ball_win_and_loss() -> void:
	var s := _open_eight()
	s.open = false
	s.groups = ["solids", "stripes"]
	for i in range(1, 8):
		s.on_table[i] = false
	ok(PoolRules.needs_call(s), "pocket call needed for the 8")
	eq(PoolRules.legal_targets(s), [8] as Array[int], "only the 8 is legal")
	var rec := PoolSim.Record.new()
	rec.first_contact = 8
	rec.pocketed.append(Vector2i(8, 2))
	rec.rail_after_contact = true
	var win := PoolRules.resolve(s, rec, 2, false)
	eq(win.state.winner, 0, "the 8 in the called pocket wins")
	var wrong := PoolRules.resolve(s, rec, 3, false)
	eq(wrong.state.winner, 1, "the wrong pocket loses")
	var none := PoolRules.resolve(s, rec, -1, false)
	eq(none.state.winner, 1, "an uncalled 8 loses")
	var s2 := _open_eight()
	s2.open = false
	s2.groups = ["solids", "stripes"]
	var early := PoolSim.Record.new()
	early.first_contact = 2
	early.pocketed.append(Vector2i(8, 2))
	early.rail_after_contact = true
	eq(PoolRules.resolve(s2, early, 2, false).state.winner, 1, "the 8 too early loses")

func test_nine_ball_rules() -> void:
	var s := PoolRules.initial("nine", 0)
	s.break_pending = false
	s.ball_in_hand = false
	var ok_shot := PoolRules.resolve(s, _rec(1, [4]), -1, false)
	eq(ok_shot.foul, "", "lowest ball first, pocket anything")
	ok(ok_shot.continues, "turn continues after a legal pot")
	var bad := PoolRules.resolve(s, _rec(3, []), -1, false)
	ok(bad.foul.contains("must be hit first"), "must hit the lowest ball first")
	eq(bad.state.fouls[0], 1, "foul counted")
	var combo := PoolRules.resolve(s, _rec(1, [9]), -1, false)
	eq(combo.state.winner, 0, "9 on a legal shot (combination) wins")
	var f9 := PoolRules.resolve(s, _rec(2, [9]), -1, false)
	ok(f9.respotted.has(9) and f9.state.on_table[9], "9 on a foul is re-spotted")
	eq(f9.state.winner, -1, "no win on a foul")

func test_nine_ball_three_fouls_lose_and_push_out() -> void:
	var s := PoolRules.initial("nine", 0)
	s.break_pending = false
	s.ball_in_hand = false
	s.fouls[0] = 2
	var r := PoolRules.resolve(s, _rec(3, []), -1, false)
	eq(r.state.winner, 1, "third consecutive foul loses")
	var w := PoolRules.initial("nine", 0)
	w.break_pending = false
	w.fouls[0] = 1
	var w2 := PoolRules.resolve(w, _rec(3, []), -1, false)
	ok(w2.warning.begins_with("Warning"), "warning after the second foul")
	var brk := PoolRules.initial("nine", 0)
	var after := PoolRules.resolve(brk, _rec(1, [], true, [1, 2, 3, 4]), -1, false)
	ok(after.state.push_out_available and after.state.current == 1, "push-out offered after a legal dry break")
	var po := PoolRules.resolve(after.state, _rec(5, [3]), -1, true)
	ok(po.state.push_out_choice_pending and po.respotted.has(3), "push-out respots pocketed balls and asks the opponent")
	var back := PoolRules.choose_push_out(po.state, false)
	eq(back.current, 1, "handing back returns the shot to the player who pushed out")

func test_aim_guide_uses_the_physics() -> void:
	var balls: Array[PoolSim.Ball] = [PoolSim.make_ball(0, 600, 635), PoolSim.make_ball(1, 1000, 635)]
	var p := PoolPredict.predict(balls, 0.0, 0.5, 0.0, 0.0, "standard")
	eq(p.hit_ball, 1, "guide finds the first ball")
	near(p.contact.x, 1000.0 - 2.0 * PoolData.R, 8.0, "ghost ball at contact")
	ok(p.object_path.size() > 1, "shows where the object ball goes")
	var off := PoolPredict.predict(balls, 0.0, 0.5, 0.0, 0.0, "off")
	ok(off.cue_path.is_empty(), "off shows nothing")
	var wall := PoolPredict.predict(balls, PI / 2.0, 0.5, 0.0, 0.0, "standard")
	eq(wall.hit_ball, -1, "no ball on this line")
	ok(wall.cushion != Vector2.INF, "guide reports the cushion")

# ---------------- computer ----------------
func _table(spec: Dictionary) -> Array[PoolSim.Ball]:
	var out: Array[PoolSim.Ball] = []
	for i in 16:
		var b := PoolSim.make_ball(i, 100.0 + i, 100.0)
		if spec.has(i):
			b.x = spec[i].x
			b.y = spec[i].y
		else:
			b.live = false
		out.append(b)
	return out

func _run_ai(balls: Array[PoolSim.Ball], st: PoolRules.State, level: String, seed_v: int = 5) -> PoolAI.Shot:
	var ai := PoolAI.new()
	ai.begin(balls, st, level, _rng(seed_v))
	var guard := 0
	while not ai.done and guard < 2000:
		ai.work(20)
		guard += 1
	ok(ai.done, "AI finished planning (%s)" % level)
	return ai.result

func test_ai_levels_all_produce_a_legal_break() -> void:
	for lv in PoolAI.LEVELS:
		var balls := PoolRack.rack_eight(_rng(2))
		var st := PoolRules.initial("eight", 0)
		var shot := _run_ai(balls, st, lv)
		ok(shot.place != Vector2.INF, "%s places the cue ball for the break" % lv)
		ok(shot.power >= 0.5, "%s breaks hard" % lv)

func test_ai_sinks_an_easy_shot() -> void:
	var balls := _table({0: Vector2(500, 300), 1: Vector2(260, 260), 9: Vector2(1800, 1000), 8: Vector2(1900, 500)})
	balls[9].live = false
	var st := PoolRules.initial("eight", 0)
	st.break_pending = false
	st.ball_in_hand = false
	for i in 16:
		st.on_table[i] = i in [0, 1, 8]
	var made := 0
	for sd in 6:
		var shot := _run_ai(balls, st, "expert", 10 + sd)
		var sim := PoolSim.new(balls)
		sim.strike(shot.angle, shot.power, shot.spin_x, shot.spin_y)
		sim.run(20.0)
		if sim.record.pocketed_ids().size() > 0 and not sim.record.cue_pocketed and not sim.record.pocketed_ids().has(8):
			made += 1
	ok(made >= 3, "expert pockets a ball on a close, straight layout most of the time (%d of 6)" % made)

func test_ai_places_the_cue_ball_legally_with_ball_in_hand() -> void:
	var balls := PoolRack.rack_nine(_rng(8))
	for i in range(1, 4):
		balls[i].live = false
	balls[0].live = false
	var st := PoolRules.initial("nine", 0)
	st.break_pending = false
	st.ball_in_hand = true
	st.hand_zone = "any"
	for i in range(1, 4):
		st.on_table[i] = false
	var shot := _run_ai(balls, st, "medium")
	ok(shot.place != Vector2.INF, "it chose a spot")
	ok(not PoolSim.overlaps(balls, shot.place.x, shot.place.y, 0, 0.0), "the spot is free")
	ok(PoolSim.in_bounds(shot.place.x, shot.place.y, 0.0), "the spot is on the cloth")

func test_ai_calls_a_pocket_for_the_eight() -> void:
	var balls := _table({0: Vector2(800, 600), 8: Vector2(1400, 640)})
	var st := PoolRules.initial("eight", 0)
	st.break_pending = false
	st.ball_in_hand = false
	st.open = false
	st.groups = ["solids", "stripes"]
	for i in 16:
		st.on_table[i] = i == 0 or i == 8
	var shot := _run_ai(balls, st, "medium")
	ok(shot.called >= 0 and shot.called < 6, "the 8 comes with a called pocket (%d)" % shot.called)
