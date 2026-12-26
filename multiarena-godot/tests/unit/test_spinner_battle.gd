extends TestCase

func _live(a := "balance", b := "balance", arena := "classic") -> SBEngine:
	var e := SBEngine.new(a, b, arena)
	e.step(1.0 / 60.0)
	e.take_events()
	return e

func test_specs_follow_stats() -> void:
	var t := SBData.spec_for("titan")
	var c := SBData.spec_for("cyclone")
	ok(float(c["max_speed"]) > float(t["max_speed"]), "cyclone is faster than titan")
	ok(float(t["radius"]) > float(c["radius"]) and float(t["mass"]) > float(c["mass"]), "titan is bigger and heavier")
	ok(float(t["attack"]) > float(SBData.spec_for("guardian")["attack"]), "titan hits harder than guardian")
	ok(float(c["boost_cooldown"]) < float(t["boost_cooldown"]), "faster spinners boost more often")
	for ch in SBData.CHARACTERS:
		var s := SBData.spec_for(str(ch["id"]))
		ok(float(s["base_drain"]) > 0.0 and float(s["max_speed"]) > 0.0, "%s has sane numbers" % ch["id"])

func test_stick_moves_and_is_speed_limited() -> void:
	var e := _live()
	e.set_stick(0, Vector2(1.0, 0.0))
	var peak := 0.0
	for i in 120:
		e.step(1.0 / 60.0)
		peak = maxf(peak, e.units[0].vel.length())
	ok(e.units[0].pos.x > SBData.CENTRE.x + 20.0, "spinner moved right")
	ok(peak <= float(e.units[0].spec["max_speed"]) * 1.01, "never above top speed without a boost (%.0f)" % peak)
	e.set_stick(0, Vector2(30.0, 40.0))
	near(e.units[0].stick.length(), 1.0, 0.001, "stick length clamped to 1")

func test_ice_slides_more_than_classic() -> void:
	var dist := {}
	for arena in ["classic", "ice"]:
		var e := _live("balance", "balance", arena)
		e.units[0].vel = Vector2(150.0, 0.0)
		for i in 60:
			e.step(1.0 / 60.0)
		dist[arena] = e.units[0].pos.x - SBData.CENTRE.x
	ok(dist["ice"] > dist["classic"] * 1.3, "less friction on ice (%.0f vs %.0f)" % [dist["ice"], dist["classic"]])

func test_boost_cost_cooldown_and_cap() -> void:
	var e := _live()
	var u := e.units[0]
	var e0 := u.energy
	e.set_stick(0, Vector2(1.0, 0.0))
	e.press_boost(0)
	e.step(1.0 / 60.0)
	eq(e.take_events().any(func(ev: Dictionary) -> bool: return ev["type"] == "boost"), true, "boost event")
	ok(u.energy < e0 - 8.0, "boost costs energy")
	ok(u.vel.length() <= float(u.spec["max_speed"]) * SBData.BOOST_MAX_SPEED_FACTOR * 1.06, "boost speed capped")
	var e1 := u.energy
	e.press_boost(0)
	e.step(1.0 / 60.0)
	ok(absf(u.energy - e1) < 1.0, "second boost inside the cooldown does nothing")
	e.set_stick(0, Vector2.ZERO)
	for i in 240:
		e.step(1.0 / 60.0)
	e.press_boost(0)
	var before := u.energy
	e.step(1.0 / 60.0)
	ok(u.energy < before - 5.0, "boost available again after the cooldown")

func _until_hit(e: SBEngine, steps: int) -> bool:
	for i in steps:
		e.step(1.0 / 60.0)
		for ev in e.take_events():
			if ev["type"] == "hit":
				return true
	return false

func test_head_on_hit_counts_once_and_costs_energy() -> void:
	var e := _live()
	var a := e.units[0]
	var b := e.units[1]
	a.pos = Vector2(165.0, 280.0 + 40.0); b.pos = Vector2(165.0, 280.0 - 40.0)
	a.vel = Vector2(0.0, -160.0); b.vel = Vector2(0.0, 160.0)
	a.stick = Vector2(0.0, -1.0); b.stick = Vector2(0.0, 1.0)   # both driving at each other
	var ea := a.energy
	var eb := b.energy
	ok(_until_hit(e, 30), "they collide")
	ok(a.vel.y > 0.0 and b.vel.y < 0.0, "they bounce apart on impact")
	ok(a.energy < ea - 1.0 and b.energy < eb - 1.0, "both lose spin from the hit")
	ok(a.pos.distance_to(b.pos) >= a.radius + b.radius - 0.5, "no overlap left")
	eq(e.collisions, 1, "collision counted")
	var more := 0
	for i in 6:   # still pressed together inside the cooldown
		e.step(1.0 / 60.0)
		for ev in e.take_events():
			if ev["type"] == "hit":
				more += 1
	eq(more, 0, "the cooldown stops the same contact being counted again")

func test_stronger_attacker_knocks_back_more() -> void:
	var out := {}
	for pair in [["titan", "guardian"], ["phantom", "guardian"]]:
		var e := _live(pair[0], pair[1])
		var a := e.units[0]
		var b := e.units[1]
		a.pos = Vector2(165.0, 280.0 + 44.0); b.pos = Vector2(165.0, 280.0)
		a.vel = Vector2(0.0, -200.0); b.vel = Vector2.ZERO
		a.pre_vel = a.vel
		ok(_until_hit(e, 10), "%s hits" % pair[0])
		out[pair[0]] = absf(b.vel.y)
	ok(out["titan"] > out["phantom"], "titan pushes harder than phantom (%.0f vs %.0f)" % [out["titan"], out["phantom"]])

func test_ring_out_wins_once() -> void:
	var e := _live()
	e.units[1].pos = Vector2(165.0 + 146.0, 280.0)
	e.units[1].vel = Vector2(300.0, 0.0)
	e.units[1].stick = Vector2(1.0, 0.0)
	var ro := 0
	var results := 0
	for i in 200:
		e.step(1.0 / 60.0)
		for ev in e.take_events():
			if ev["type"] == "ringout":
				ro += 1
		if not e.result.is_empty():
			results += 1
			break
	eq(ro, 1, "one ring-out event")
	eq(results, 1, "round decided")
	eq(int(e.result["winner"]), 0, "the one still on the platform wins")
	eq(e.result["reason"], "ringOut", "reason")
	eq(e.ring_outs[0], 1, "ring-out statistic credited to the winner")

func test_spin_out_and_energy_drain() -> void:
	var e := _live()
	e.units[1].energy = 0.5
	for i in 120:
		e.step(1.0 / 60.0)
		if not e.result.is_empty():
			break
	eq(e.result.get("reason", ""), "spinOut", "ran out of spin")
	eq(int(e.result.get("winner", -1)), 0, "other spinner wins")

func test_simultaneous_ring_out_replays_round() -> void:
	var e := _live()
	for u in e.units:
		u.pos = SBData.CENTRE + Vector2(SBData.ARENA_RADIUS + 5.0, 0.0) * (1.0 if u.id == 0 else -1.0)
	for i in 80:
		e.step(1.0 / 60.0)
	ok(e.result.is_empty(), "no winner declared for a double ring-out")
	ok(not e.units[0].falling and not e.units[1].falling, "both back on the platform for the replay")
	ok(e.units[0].pos.distance_to(SBData.CENTRE) < 100.0, "restarted near the middle")

func test_reset_round_restores_everything() -> void:
	var e := _live()
	e.units[0].energy = 3.0; e.units[0].falling = true; e.units[0].pos = Vector2(900, 900)
	e.reset_round()
	near(e.units[0].energy, 100.0, 0.001, "energy refilled")
	ok(not e.units[0].falling and e.units[0].pos.distance_to(SBData.CENTRE) < 100.0, "back in place")
	ok(e.result.is_empty() and e.resolution.is_empty(), "no stale result")

func _match(difficulty_a: String, difficulty_b: String, seed_value: int) -> int:
	var e := SBEngine.new("balance", "balance", "classic", SBAI.speed_scale_for(difficulty_b))
	e.units[0].speed_scale = SBAI.speed_scale_for(difficulty_a)
	var a := SBAI.new(difficulty_a, seed_value, 0)
	var b := SBAI.new(difficulty_b, seed_value + 1, 1)
	var t := 0.0
	while e.result.is_empty() and t < 120.0:
		var ca := a.update(e, 1.0 / 60.0)
		var cb := b.update(e, 1.0 / 60.0)
		e.set_stick(0, ca["stick"]); e.set_stick(1, cb["stick"])
		if ca["boost"]: e.press_boost(0)
		if cb["boost"]: e.press_boost(1)
		e.step(1.0 / 60.0)
		t += 1.0 / 60.0
	return int(e.result.get("winner", -1)) if not e.result.is_empty() else -2

func test_ai_respects_limits_and_hard_beats_easy() -> void:
	ok(SBAI.speed_scale_for("hard") <= 1.0 and SBAI.speed_scale_for("easy") < SBAI.speed_scale_for("hard"), "AI speed capped at the human limit, lower when easier")
	var hard_wins := 0
	var decided := 0
	for s in 8:
		var w := _match("hard", "easy", 40 + s)
		if w >= 0:
			decided += 1
			if w == 0: hard_wins += 1
	ok(decided >= 6, "matches end (%d of 8 decided)" % decided)
	ok(hard_wins * 2 > decided, "hard beats easy more often than not (%d/%d)" % [hard_wins, decided])
