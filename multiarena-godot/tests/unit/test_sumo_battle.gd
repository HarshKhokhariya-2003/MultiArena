extends TestCase
## Sumo engine rules: stats, walking limits, charge, guard, hits, ring-out, rematch, clinch, AI.

func _eng(a: String = "master", b: String = "master", arena: String = "dojo") -> SumoEngine:
	return SumoEngine.new(a, b, arena)

func _run(e: SumoEngine, secs: float) -> void:
	for i in int(secs * 60.0):
		e.step(1.0 / 60.0)

func test_specs_follow_stats() -> void:
	var titan := SumoData.spec_for("titan")
	var flash := SumoData.spec_for("flash")
	ok(float(titan["mass"]) > float(flash["mass"]), "titan is heavier")
	ok(float(titan["radius"]) > float(flash["radius"]), "titan is bigger")
	ok(float(flash["max_speed"]) > float(titan["max_speed"]), "flash is faster")
	ok(float(titan["resist"]) > float(flash["resist"]), "titan resists more")
	ok(float(SumoData.spec_for("crusher")["max_stamina"]) < float(SumoData.spec_for("rookie")["max_stamina"]), "crusher has less stamina")
	ok(float(SumoData.spec_for("master", 0.45)["accel"]) < float(SumoData.spec_for("master", 1.0)["accel"]), "ice grip lowers acceleration")

func test_walk_speed_is_limited_and_follows_stick() -> void:
	var e := _eng()
	e.set_stick(0, Vector2(1.0, 0.0))
	var top := 0.0
	for i in 60:
		e.step(1.0 / 60.0)
		top = maxf(top, e.units[0].vel.length())
	ok(top <= float(e.units[0].spec["max_speed"]) + 1.0, "never above max speed (%d)" % int(top))
	ok(top > 60.0, "but it moves")
	ok(e.units[0].pos.x > SumoData.CENTRE.x + 10.0, "moved right")

func test_ice_slides_more_than_dojo() -> void:
	var a := _eng("master", "master", "dojo")
	var b := _eng("master", "master", "ice")
	for e in [a, b]:
		e.set_stick(0, Vector2(1, 0))
		_run(e, 0.5)
		e.set_stick(0, Vector2.ZERO)
		_run(e, 0.1)
	ok(b.units[0].vel.length() > a.units[0].vel.length() + 5.0, "on ice the wrestler is still moving faster after letting go")

func test_charge_costs_stamina_and_has_cooldown() -> void:
	var e := _eng()
	var s0 := e.units[0].stamina
	e.press_charge(0)
	e.step(1.0 / 60.0)
	eq(e.units[0].action, "charge", "charging")
	ok(is_equal_approx(e.units[0].stamina, s0 - SumoData.CHARGE_COST) or e.units[0].stamina < s0 - SumoData.CHARGE_COST + 1.0, "30 stamina spent")
	ok(e.units[0].vel.length() > float(e.units[0].spec["max_speed"]) * 2.0, "dash speed")
	_run(e, 0.6)
	e.press_charge(0)
	e.step(1.0 / 60.0)
	ok(e.units[0].action != "charge", "no second charge while cooling down")

func test_charge_needs_stamina() -> void:
	var e := _eng()
	e.units[0].stamina = 10.0
	e.press_charge(0)
	e.step(1.0 / 60.0)
	ok(e.units[0].action != "charge", "too tired to charge")

func test_guard_drains_and_slows() -> void:
	var e := _eng()
	var s0 := e.units[0].stamina
	e.set_guard(0, true)
	e.set_stick(0, Vector2(1, 0))
	_run(e, 1.0)
	eq(e.units[0].action, "guard", "guarding")
	ok(e.units[0].stamina < s0 - 10.0, "stamina drains")
	ok(e.units[0].vel.length() <= float(e.units[0].spec["max_speed"]) * 0.4 + 2.0, "guard slows walking")
	e.set_guard(0, false)
	e.step(1.0 / 60.0)
	ok(e.units[0].action != "guard", "released")

func test_guard_ends_winded_when_stamina_runs_out() -> void:
	var e := _eng("crusher", "master")
	e.set_guard(0, true)
	_run(e, 8.0)
	ok(e.units[0].stamina < 1.0, "drained")
	ok(e.units[0].action != "guard", "guard dropped")

func test_charge_hit_knocks_back_and_staggers() -> void:
	var e := _eng("master", "master")
	e.units[1].pos = Vector2(SumoData.CENTRE.x, SumoData.CENTRE.y - 20.0)
	e.units[0].pos = Vector2(SumoData.CENTRE.x, SumoData.CENTRE.y + 40.0)
	e.units[0].face = -PI * 0.5
	e.press_charge(0)
	_run(e, 0.2)
	var hits := e.take_events().filter(func(x: Dictionary) -> bool: return x["type"] == "hit")
	eq(hits.size(), 1, "one hit, not one per frame")
	ok(e.units[1].vel.y < -60.0 or e.units[1].pos.y < SumoData.CENTRE.y - 25.0, "victim is driven back")
	eq(e.charges[0], 1, "charge credited")

func test_guard_blocks_more_than_unguarded() -> void:
	var out := []
	for guard in [false, true]:
		var e := _eng("master", "master")
		e.units[1].pos = Vector2(SumoData.CENTRE.x, SumoData.CENTRE.y - 20.0)
		e.units[0].pos = Vector2(SumoData.CENTRE.x, SumoData.CENTRE.y + 40.0)
		e.units[1].face = PI * 0.5
		e.set_guard(1, guard)
		e.step(1.0 / 60.0)
		e.press_charge(0)
		_run(e, 0.25)
		out.append(e.units[1].pos.y)
	ok(out[1] > out[0] + 3.0, "a guarding wrestler is pushed less (%.1f vs %.1f)" % [out[1], out[0]])

func test_attacker_stops_against_titan_but_drives_on_into_flash() -> void:
	var res := []
	for defender in ["titan", "flash"]:
		var e := _eng("master", defender)
		e.units[1].pos = Vector2(SumoData.CENTRE.x, SumoData.CENTRE.y - 20.0)
		e.units[0].pos = Vector2(SumoData.CENTRE.x, SumoData.CENTRE.y + 40.0)
		e.press_charge(0)
		_run(e, 0.3)
		res.append(e.units[0].pos.y)
	ok(res[1] < res[0] - 5.0, "the charger ends further forward against Flash (%.1f vs %.1f)" % [res[1], res[0]])

func test_ring_out_wins_once() -> void:
	var e := _eng()
	e.units[1].pos = Vector2(SumoData.CENTRE.x + SumoData.RING_RADIUS + 30.0, SumoData.CENTRE.y)
	_run(e, 0.1)
	eq(e.units[1].falling, true, "out of the ring")
	_run(e, 1.2)
	eq(int(e.result["winner"]), 0, "player 0 wins")
	var n := e.take_events().filter(func(x: Dictionary) -> bool: return x["type"] == "ringout").size()
	eq(n, 1, "one ring-out event")
	eq(e.ring_outs[0], 1, "counted once")

func test_double_ring_out_replays() -> void:
	var e := _eng()
	e.units[0].pos = Vector2(SumoData.CENTRE.x + 200.0, SumoData.CENTRE.y)
	e.units[1].pos = Vector2(SumoData.CENTRE.x - 200.0, SumoData.CENTRE.y)
	_run(e, 1.3)
	ok(e.result.is_empty(), "no winner")
	ok(not e.units[0].falling and not e.units[1].falling, "both back on the ring")
	ok(e.units[0].pos.distance_to(SumoData.CENTRE) < SumoData.RING_RADIUS, "reset to the start spots")

func test_reset_round_restores_everything() -> void:
	var e := _eng()
	e.units[1].pos = Vector2(500, 500)
	_run(e, 1.5)
	e.reset_round()
	ok(e.result.is_empty(), "result cleared")
	ok(not e.units[1].falling, "wrestler back")
	ok(is_equal_approx(e.units[0].stamina, float(e.units[0].spec["max_stamina"])), "stamina full")

func test_clinch_is_broken() -> void:
	var e := _eng("titan", "titan")
	e.units[0].pos = Vector2(SumoData.CENTRE.x, SumoData.CENTRE.y + 20.0)
	e.units[1].pos = Vector2(SumoData.CENTRE.x, SumoData.CENTRE.y - 20.0)
	e.set_stick(0, Vector2(0, -1))
	e.set_stick(1, Vector2(0, 1))
	var broke := false
	for i in 60 * 6:
		e.step(1.0 / 60.0)
		if e.contact_time == 0.0 and i > 60 * 3 and e.units[0].pos.distance_to(e.units[1].pos) > float(e.units[0].spec["radius"]) * 2.0 + 3.0:
			broke = true
			break
		if not e.result.is_empty():
			break
	ok(broke or not e.result.is_empty(), "locked wrestlers are separated or the round ends")

func test_ai_hard_beats_easy() -> void:
	var hard_wins := 0
	for s in 6:
		var e := SumoEngine.new("master", "master", "dojo", SumoAI.speed_scale_for("easy"))
		var h := SumoAI.new("hard", 10 + s, 0)
		var z := SumoAI.new("easy", 20 + s, 1)
		e.units[0].speed_scale = SumoAI.speed_scale_for("hard")
		var t := 0.0
		while e.result.is_empty() and t < 60.0:
			var c0 := h.update(e, 1.0 / 60.0)
			var c1 := z.update(e, 1.0 / 60.0)
			e.set_stick(0, c0["stick"])
			e.set_stick(1, c1["stick"])
			if c0["charge"]: e.press_charge(0)
			if c1["charge"]: e.press_charge(1)
			e.set_guard(0, c0["guard"])
			e.set_guard(1, c1["guard"])
			e.step(1.0 / 60.0)
			t += 1.0 / 60.0
		if not e.result.is_empty() and int(e.result["winner"]) == 0:
			hard_wins += 1
	ok(hard_wins >= 4, "hard AI beats easy AI in most rounds (%d/6)" % hard_wins)

func test_ai_ends_round_against_idle_player() -> void:
	var done := 0
	for s in 4:
		var e := SumoEngine.new("master", "master", "dojo", 0.85)
		var z := SumoAI.new("medium", 30 + s, 1)
		var t := 0.0
		while e.result.is_empty() and t < 40.0:
			var c := z.update(e, 1.0 / 60.0)
			e.set_stick(1, c["stick"])
			if c["charge"]: e.press_charge(1)
			e.set_guard(1, c["guard"])
			e.step(1.0 / 60.0)
			t += 1.0 / 60.0
		if not e.result.is_empty() and int(e.result["winner"]) == 1:
			done += 1
	ok(done >= 3, "the computer pushes out an idle wrestler (%d/4)" % done)
