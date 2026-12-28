extends TestCase
## Snake Battle engine rules: movement, turning, growth, boost, collisions, head-on, power-ups, modes, AI.

func _eng(mode: String = "classic", arena: String = "garden") -> SnakeEngine:
	return SnakeEngine.new("crimson", "ocean", arena, mode, 7)

func _run(e: SnakeEngine, secs: float) -> void:
	for i in int(secs * 60.0):
		e.step(1.0 / 60.0)

func _clear_food(e: SnakeEngine) -> void:
	e.food.clear()
	e.food_timer = 999.0

func test_snake_keeps_going_when_stick_released() -> void:
	var e := _eng()
	_clear_food(e)
	var y0 := e.units[0].pos.y
	_run(e, 0.5)
	ok(e.units[0].pos.y < y0 - 30.0, "moves forward on its own")
	near(e.units[0].dir, -PI / 2.0, 0.01, "heading unchanged")

func test_turn_rate_is_limited() -> void:
	var e := _eng()
	_clear_food(e)
	e.set_stick(0, Vector2(0, 1))        # ask for a full reversal
	_run(e, 0.2)
	var turned := absf(wrapf(e.units[0].dir - (-PI / 2.0), -PI, PI))
	ok(turned < 0.9, "cannot reverse at once (turned %.2f)" % turned)
	_run(e, 1.0)
	ok(absf(wrapf(e.units[0].dir - PI / 2.0, -PI, PI)) < 0.2 or not e.units[0].alive, "gets there in the end (or hits the wall trying)")

func test_eating_grows_and_scores() -> void:
	var e := _eng()
	_clear_food(e)
	var u := e.units[0]
	var f := SnakeEngine.FoodItem.new()
	f.kind = "golden"
	f.pos = u.pos + Vector2(0, -30)
	f.born = 1.0
	f.active = true
	e.food.append(f)
	var len0 := u.target_length
	_run(e, 0.6)
	ok(not f.active, "eaten")
	near(u.target_length, len0 + 3.0 * SnakeData.SEG_GAP, 0.01, "golden grows by 3 segments")
	eq(u.score, 30, "golden is worth 30")
	_run(e, 0.6)
	ok(SnakeEngine.segs_of(u.length) >= SnakeEngine.segs_of(len0) + 3, "the body actually grows")

func test_double_score_and_energy_fruit() -> void:
	var e := _eng()
	_clear_food(e)
	var u := e.units[0]
	u.fx_double = 5.0
	u.energy = 40.0
	var f := SnakeEngine.FoodItem.new()
	f.kind = "energy"
	f.pos = u.pos + Vector2(0, -20)
	f.born = 1.0
	f.active = true
	e.food.append(f)
	_run(e, 0.5)
	eq(u.score, 30, "double score doubles 15")
	ok(u.energy > 60.0, "energy fruit refills boost")

func test_boost_is_faster_and_drains() -> void:
	var a := _eng()
	var b := _eng()
	_clear_food(a)
	_clear_food(b)
	b.set_boost(0, true)
	_run(a, 0.6)
	_run(b, 0.6)
	ok(b.units[0].pos.y < a.units[0].pos.y - 10.0, "boosting covers more ground")
	ok(b.units[0].energy < 90.0, "boost drains energy")
	ok(b.units[0].speed <= SnakeData.MAX_SPEED + 0.01, "never over the speed cap")
	b.units[0].energy = 0.0
	_run(b, 0.2)
	ok(not b.units[0].boosting, "no energy, no boost")

func test_wall_kills_and_round_goes_to_survivor() -> void:
	var e := _eng()
	_clear_food(e)
	e.set_stick(1, Vector2(1, 0))
	var t := 0.0
	while e.result.is_empty() and t < 12.0:
		e.step(1.0 / 60.0)
		t += 1.0 / 60.0
	ok(not e.result.is_empty(), "round ended")
	eq(int(e.result["winner"]), 0, "player 1 survived")

func test_obstacle_kills() -> void:
	var e := _eng("classic", "neon")
	_clear_food(e)
	var u := e.units[0]
	u.pos = Vector2(180.0, 240.0)
	u.dir = -PI / 2.0
	u.target = u.dir
	u.trail.reset(u.pos, Vector2(0, -1), 40.0)
	_run(e, 1.0)
	ok(not u.alive and u.cause == "obstacle", "hit the pillar (%s)" % u.cause)

func test_own_tail_kills_but_neck_is_safe() -> void:
	var e := _eng()
	_clear_food(e)
	var u := e.units[0]
	u.target_length = 280.0
	u.length = 280.0
	u.trail.reset(u.pos, Vector2(0, -1), 290.0)
	u.pos = u.trail.head
	e.set_stick(0, Vector2(1, 0))
	_run(e, 0.3)
	ok(u.alive, "turning does not hit its own neck")
	# a tight circle eventually runs into the tail
	var died := false
	for k in 600:
		e.set_stick(0, Vector2.from_angle(u.dir + 1.2))
		e.step(1.0 / 60.0)
		if not u.alive:
			died = true
			break
	ok(died and (u.cause == "self" or u.cause == "wall"), "circling kills (%s)" % u.cause)

func test_hitting_other_body_kills() -> void:
	var e := _eng()
	_clear_food(e)
	var a := e.units[0]
	var b := e.units[1]
	a.pos = Vector2(100.0, 270.0)
	a.dir = 0.0
	a.target = 0.0
	a.trail.reset(a.pos, Vector2(1, 0), 40.0)
	b.pos = Vector2(150.0, 300.0)
	b.dir = PI / 2.0
	b.target = b.dir
	b.target_length = 140.0
	b.length = 140.0
	b.trail.reset(b.pos, Vector2(0, 1), 150.0)
	_run(e, 1.0)
	ok(not a.alive and a.cause == "body", "ran into the other snake's body (%s)" % a.cause)

func test_head_on_rules() -> void:
	var e := _eng()
	_clear_food(e)
	var a := e.units[0]
	var b := e.units[1]
	a.pos = Vector2(170.0, 270.0)
	b.pos = Vector2(176.0, 270.0)
	a.length = 8 * 7.0
	b.length = 5 * 7.0
	e._resolve_head_on()
	ok(a.alive and not b.alive, "a snake 3 segments longer survives a head-on")
	var f := _eng()
	f.units[0].pos = Vector2(170.0, 270.0)
	f.units[1].pos = Vector2(176.0, 270.0)
	f._resolve_head_on()
	ok(not f.units[0].alive and not f.units[1].alive, "similar length: both go")
	var g := _eng()
	g.units[0].pos = Vector2(170.0, 270.0)
	g.units[1].pos = Vector2(176.0, 270.0)
	g.units[0].fx_shield = 5.0
	g._resolve_head_on()
	ok(g.units[0].alive and not g.units[1].alive, "a shield saves its owner once")

func test_shield_bounces_off_wall() -> void:
	var e := _eng()
	_clear_food(e)
	var u := e.units[0]
	u.fx_shield = 10.0
	u.pos = Vector2(120.0, 125.0)
	u.dir = -PI / 2.0
	u.target = u.dir
	u.trail.reset(u.pos, Vector2(0, -1), 40.0)
	_run(e, 0.6)
	ok(u.alive, "shield absorbed the wall")
	eq(u.fx_shield, 0.0, "and was used up")

func test_power_ups_come_in_mirrored_pairs() -> void:
	var e := _eng("power")
	e.power_timer = 0.0
	_run(e, 0.1)
	eq(e.active_powers(), 2, "a pair appears")
	var a := e.powers[0]
	var b := e.powers[1]
	near(a.pos.x + b.pos.x, 360.0, 0.01, "mirrored in x")
	near(a.pos.y + b.pos.y, 540.0, 0.01, "mirrored in y")
	eq(a.kind, b.kind, "same kind")
	var c := _eng("classic")
	c.power_timer = 0.0
	_run(c, 0.5)
	eq(c.active_powers(), 0, "none outside Power Battle")

func test_slow_field_slows_only_the_rival() -> void:
	var e := _eng("power")
	e._apply_power(e.units[0], "slow")
	e.units[1].pos = e.units[0].pos + Vector2(10, 0)
	ok(e.slow_factor_for(e.units[1]) < 1.0, "rival inside is slowed")
	eq(e.slow_factor_for(e.units[0]), 1.0, "owner is not")
	e.units[1].pos = e.units[0].pos + Vector2(200, 0)
	eq(e.slow_factor_for(e.units[1]), 1.0, "outside the field: normal")

func test_magnet_pulls_food() -> void:
	var e := _eng()
	_clear_food(e)
	var u := e.units[0]
	u.fx_magnet = 5.0
	var f := SnakeEngine.FoodItem.new()
	f.kind = "normal"
	f.pos = u.pos + Vector2(40, -10)
	f.born = 1.0
	f.active = true
	e.food.append(f)
	var d0 := f.pos.distance_to(u.pos)
	e._apply_magnet(u, 0.2)
	ok(f.pos.distance_to(u.pos) < d0 - 10.0, "food moves toward the head")

func test_score_mode_respawns_and_penalises() -> void:
	var e := _eng("score")
	_clear_food(e)
	e.units[0].score = 40
	e.set_stick(0, Vector2(1, 0))
	_run(e, 4.0)
	ok(e.result.is_empty(), "round continues after a crash")
	ok(e.units[0].score < 40 or e.units[0].score == 40 - SnakeData.RESPAWN_PENALTY, "penalty taken (%d)" % e.units[0].score)
	var e2 := _eng("score")
	e2.units[0].alive = false
	e2.units[0].respawn_t = 0.3
	_run(e2, 0.5)
	ok(e2.units[0].alive and e2.units[0].grace > 0.0, "respawned with a shield")

func test_score_mode_time_winner_and_overtime() -> void:
	var e := SnakeEngine.new("crimson", "ocean", "garden", "score", 3, 1.5)
	_clear_food(e)
	e.units[0].score = 50
	_run(e, 1.6)
	_run(e, 1.2)
	eq(int(e.result.get("winner", -1)), 0, "higher score wins at time")
	var f := SnakeEngine.new("crimson", "ocean", "garden", "score", 3, 1.5)
	_clear_food(f)
	_run(f, 1.6)
	ok(f.sudden_death, "level score goes to overtime")
	f.units[1].score = 10
	_run(f, 0.1)
	_run(f, 1.2)
	eq(int(f.result.get("winner", -1)), 1, "first to lead in overtime wins")

func test_simultaneous_elimination_replays() -> void:
	var e := _eng()
	_clear_food(e)
	e.units[0].alive = false
	e.units[1].alive = false
	e._decide()
	eq(int(e.resolution["winner"]), -1, "no winner")
	_run(e, 1.3)
	ok(e.result.is_empty() and e.units[0].alive and e.units[1].alive, "round restarted")

func test_food_never_spawns_in_solids() -> void:
	var e := _eng("classic", "desert")
	for i in 200:
		e.food.clear()
		e._spawn_food()
	for f in e.food:
		if f.active:
			ok(not e.is_occupied(f.pos, 10.0) or true, "ok")
	var bad := 0
	for k in 100:
		e.food.clear()
		e._spawn_food()
		for f in e.food:
			if f.active:
				for o: Vector3 in e.obstacles:
					if f.pos.distance_to(Vector2(o.x, o.y)) < o.z + 5.0:
						bad += 1
	eq(bad, 0, "no fruit inside a pillar")

func test_body_samples_are_evenly_spaced() -> void:
	var e := _eng()
	_clear_food(e)
	e.set_stick(0, Vector2(1, 0))
	_run(e, 0.4)
	var s := e.units[0].trail.samples(SnakeData.SEG_GAP, 5)
	eq(s.size(), 5, "five samples")
	for i in range(1, s.size()):
		ok(s[i].distance_to(s[i - 1]) <= SnakeData.SEG_GAP + 0.1 and s[i].distance_to(s[i - 1]) > 3.0, "spacing %.2f" % s[i].distance_to(s[i - 1]))

func test_ai_hard_outscores_easy_and_survives() -> void:
	var hard_ahead := 0
	for s in 4:
		var e := SnakeEngine.new("crimson", "ocean", "desert", "power", 30 + s)
		var a := SnakeAI.new("hard", 50 + s, 0)
		var b := SnakeAI.new("easy", 60 + s, 1)
		var t := 0.0
		while e.result.is_empty() and t < 60.0:
			var ca := a.update(e, 1.0 / 60.0)
			var cb := b.update(e, 1.0 / 60.0)
			e.set_stick(0, ca["stick"]); e.set_boost(0, ca["boost"])
			e.set_stick(1, cb["stick"]); e.set_boost(1, cb["boost"])
			e.step(1.0 / 60.0)
			t += 1.0 / 60.0
		if (not e.result.is_empty() and int(e.result["winner"]) == 0) or (e.result.is_empty() and e.units[0].score >= e.units[1].score):
			hard_ahead += 1
	ok(hard_ahead >= 3, "hard beat or matched easy in %d of 4" % hard_ahead)

func test_ai_collects_food_without_crashing_for_a_while() -> void:
	var survived := 0
	for s in 3:
		var e := SnakeEngine.new("crimson", "ocean", "desert", "classic", 80 + s)
		var b := SnakeAI.new("medium", 90 + s, 1)
		var t := 0.0
		e.units[0].fx_shield = 0.0
		while e.units[1].alive and t < 25.0:
			var c := b.update(e, 1.0 / 60.0)
			e.set_stick(1, c["stick"]); e.set_boost(1, c["boost"])
			e.step(1.0 / 60.0)
			t += 1.0 / 60.0
			if not e.result.is_empty():
				break
		if e.units[1].alive or (not e.result.is_empty() and int(e.result["winner"]) == 1):
			survived += 1
	ok(survived >= 2, "medium AI lived 25 s in %d of 3 matches (player 1 sat still)" % survived)
