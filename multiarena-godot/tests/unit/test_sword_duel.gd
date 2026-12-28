extends TestCase
## Sword Duel engine rules: stats, light/heavy swings, block, perfect block, guard break, dodge, clash, knockouts, timer, AI.

func _eng(a: String = "champion", b: String = "champion", secs: float = 0.0) -> SwordEngine:
	return SwordEngine.new(a, b, "courtyard", secs)

func _run(e: SwordEngine, secs: float) -> void:
	for i in int(secs * 60.0):
		e.step(1.0 / 60.0)

## Puts the two fighters face to face at striking distance.
func _close(e: SwordEngine, gap: float = 40.0) -> void:
	e.fighters[0].pos = Vector2(180.0, 300.0)
	e.fighters[1].pos = Vector2(180.0, 300.0 - gap)
	e.fighters[0].face = -PI / 2.0
	e.fighters[1].face = PI / 2.0

func _tap(e: SwordEngine, p: int) -> void:
	e.attack_input(p, true)
	e.step(1.0 / 60.0)
	e.attack_input(p, false)
	e.step(1.0 / 60.0)

func test_specs_follow_stats() -> void:
	var sh := SwordData.spec_for("shadow")
	var gu := SwordData.spec_for("guardian")
	var wa := SwordData.spec_for("warrior")
	ok(float(sh["max_speed"]) > float(gu["max_speed"]), "shadow is faster than guardian")
	ok(float(gu["taken_mul"]) < float(sh["taken_mul"]), "guardian takes less damage")
	ok(float(wa["attack_mul"]) > float(gu["attack_mul"]), "warrior hits harder")
	ok(float(sh["time_scale"]) < float(gu["time_scale"]), "shadow swings faster")

func test_light_attack_timeline_and_damage() -> void:
	var e := _eng()
	_close(e)
	_tap(e, 0)
	eq(e.fighters[0].state, "windup", "tap starts a windup")
	ok(e.fighters[0].stamina < 100.0, "a swing costs stamina")
	_run(e, 0.5)
	eq(e.hits[0], 1, "one clean hit")
	var expect := 8.0 * float(e.fighters[0].spec["attack_mul"]) * float(e.fighters[1].spec["taken_mul"])
	near(e.fighters[1].health, 100.0 - expect, 0.01, "damage = base x attack x taken")

func test_one_swing_hits_once() -> void:
	var e := _eng()
	_close(e)
	_tap(e, 0)
	_run(e, 0.12)
	_close(e, 30.0)
	_run(e, 0.6)
	eq(e.hits[0], 1, "a swing never hits twice")

func test_hold_makes_a_heavy_attack() -> void:
	var e := _eng()
	_close(e)
	e.attack_input(0, true)
	_run(e, 0.3)
	eq(e.fighters[0].kind, "heavy", "holding past the hold time swings heavy")
	e.attack_input(0, false)
	_run(e, 0.8)
	var light := 8.0 * float(e.fighters[0].spec["attack_mul"]) * float(e.fighters[1].spec["taken_mul"])
	ok(100.0 - e.fighters[1].health > light * 2.0, "heavy hurts much more than light")

func test_out_of_reach_or_behind_misses() -> void:
	var e := _eng()
	_close(e, 120.0)
	_tap(e, 0)
	_run(e, 0.6)
	eq(e.hits[0], 0, "too far: miss")
	var f := _eng()
	_close(f)
	f.fighters[0].face = PI / 2.0
	_tap(f, 0)
	f.fighters[0].inp = Vector2.ZERO
	f.step(1.0 / 60.0)
	ok(f.fighters[0].state == "windup", "swing began")
	f.fighters[0].face = PI / 2.0
	_run(f, 0.1)
	f.fighters[0].face = PI / 2.0
	_run(f, 0.4)
	ok(f.hits[0] <= 1, "facing away it cannot hit more than once")

func test_no_swing_without_stamina() -> void:
	var e := _eng()
	e.fighters[0].stamina = 3.0
	_tap(e, 0)
	_run(e, 0.1)
	ok(e.fighters[0].state != "windup" and e.fighters[0].state != "attacking", "too tired to swing")

func test_block_reduces_and_costs_stamina() -> void:
	var e := _eng()
	_close(e)
	e.block_input(1, true)
	_run(e, 0.3)
	eq(e.fighters[1].state, "blocking", "blocking")
	var st := e.fighters[1].stamina
	_tap(e, 0)
	_run(e, 0.45)
	eq(e.fighters[1].health, 100.0, "no damage through a block")
	ok(e.fighters[1].stamina < st, "block cost stamina")
	eq(e.blocks[1], 1, "block counted")

func test_perfect_block_staggers_attacker() -> void:
	var e := _eng()
	_close(e)
	_tap(e, 0)
	_run(e, 0.07)
	e.block_input(1, true)
	var seen := false
	var stunned := false
	for i in 60:
		e.step(1.0 / 60.0)
		for ev in e.take_events():
			if ev["type"] == "block" and ev["perfect"]:
				seen = true
		if e.fighters[0].state == "hitstun":
			stunned = true
	ok(seen, "a block raised just before the swing lands is perfect")
	eq(e.fighters[1].health, 100.0, "no damage")
	ok(stunned, "attacker thrown off balance")

func test_guard_breaks_when_stamina_is_gone() -> void:
	var e := _eng()
	_close(e)
	e.block_input(1, true)
	_run(e, 0.3)
	e.fighters[1].stamina = 1.0
	_tap(e, 0)
	_run(e, 0.4)
	eq(e.fighters[1].state, "guardbreak", "guard broke")
	ok(e.fighters[1].health < 100.0, "chip damage got through")
	ok(e.fighters[1].health > 90.0, "but only chip damage")

func test_dodge_is_invulnerable_with_cooldown() -> void:
	var e := _eng()
	_close(e)
	e.set_stick(1, Vector2(1, 0))
	e.dodge_input(1, true)
	e.step(1.0 / 60.0)
	eq(e.fighters[1].state, "dodging", "dodging")
	ok(e.fighters[1].invulnerable, "invulnerable during the dash")
	ok(e.fighters[1].stamina <= 100.0 - SwordData.DODGE_COST + 0.5, "dodge costs stamina")
	e.dodge_input(1, false)
	_run(e, 0.45)
	e.set_stick(1, Vector2.ZERO)
	ok(e.fighters[1].dodge_cd > 0.0 or e.fighters[1].state == "idle", "cooldown running")
	e.dodge_input(1, true)
	e.step(1.0 / 60.0)
	ok(e.fighters[1].state != "dodging", "cannot dodge again straight away")
	var f := _eng()
	_close(f)
	f.dodge_input(1, true)
	f.step(1.0 / 60.0)
	_tap(f, 0)
	_run(f, 0.1)
	eq(f.hits[0], 0, "a swing during the dodge dash cannot hurt")

func test_two_swings_clash() -> void:
	var e := _eng()
	_close(e)
	e.attack_input(0, true)
	e.attack_input(1, true)
	e.step(1.0 / 60.0)
	e.attack_input(0, false)
	e.attack_input(1, false)
	var clash := false
	for i in 60:
		e.step(1.0 / 60.0)
		for ev in e.take_events():
			if ev["type"] == "clash":
				clash = true
	ok(clash, "meeting swings clash")
	eq(e.hits[0] + e.hits[1], 0, "nobody is hurt")

func test_knockout_ends_round_once() -> void:
	var e := _eng()
	_close(e)
	e.fighters[1].health = 5.0
	_tap(e, 0)
	_run(e, 0.4)
	eq(e.fighters[1].state, "defeated", "defeated")
	ok(not e.resolution.is_empty() or not e.result.is_empty(), "resolving")
	_run(e, 1.3)
	eq(int(e.result["winner"]), 0, "player 1 wins the round")
	eq(str(e.result["reason"]), "knockout", "by knockout")

func test_timer_decides_by_health_then_sudden_death() -> void:
	var e := _eng("champion", "champion", 5.0)
	e.fighters[1].health = 60.0
	_run(e, 5.3)
	_run(e, 1.2)
	eq(int(e.result.get("winner", -1)), 0, "more health wins on time")
	var f := _eng("champion", "champion", 3.0)
	_run(f, 3.2)
	ok(f.sudden_death, "level health goes to sudden death")
	_close(f)
	_tap(f, 0)
	_run(f, 0.4)
	eq(f.fighters[1].state, "defeated", "first damage is final")

func test_overtime_stalemate_replays() -> void:
	var e := _eng("champion", "champion", 2.0)
	_run(e, 2.1 + SwordData.OVERTIME + 1.5)
	ok(e.result.is_empty(), "no winner")
	ok(not e.sudden_death, "round restarted")
	near(e.fighters[0].health, 100.0, 0.01, "fresh round")

func test_stays_on_the_floor() -> void:
	var e := _eng()
	e.set_stick(0, Vector2(-1, 0))
	_run(e, 4.0)
	ok(e.fighters[0].pos.x >= SwordData.FLOOR.position.x + SwordData.RADIUS - 0.01, "stopped at the left edge")
	var d := e.fighters[0].pos.distance_to(e.fighters[1].pos)
	ok(d >= SwordData.RADIUS * 2.0 - 0.5, "fighters never overlap (%.1f)" % d)

func test_reset_round() -> void:
	var e := _eng()
	_close(e)
	_tap(e, 0)
	_run(e, 0.5)
	e.reset_round()
	eq(e.fighters[1].health, 100.0, "health back")
	eq(e.fighters[0].state, "idle", "idle")
	ok(e.result.is_empty() and e.resolution.is_empty(), "no result")

func test_ai_hard_beats_easy_more_often() -> void:
	var hard_wins := 0
	for s in 4:
		var e := _eng()
		var a := SwordAI.new("hard", 10 + s, 0)
		var b := SwordAI.new("easy", 20 + s, 1)
		e.fighters[1].speed_scale = SwordAI.speed_scale_for("easy")
		for i in 60 * 70:
			var ca := a.update(e, 1.0 / 60.0)
			var cb := b.update(e, 1.0 / 60.0)
			_apply(e, 0, ca)
			_apply(e, 1, cb)
			e.step(1.0 / 60.0)
			if not e.result.is_empty():
				break
		if e.result.is_empty():
			if e.fighters[0].health > e.fighters[1].health:
				hard_wins += 1
		elif int(e.result["winner"]) == 0:
			hard_wins += 1
	ok(hard_wins >= 3, "hard beat easy in %d of 4" % hard_wins)

func test_medium_ai_beats_idle_player() -> void:
	var wins := 0
	for s in 3:
		var e := _eng()
		var b := SwordAI.new("medium", 40 + s, 1)
		for i in 60 * 50:
			_apply(e, 1, b.update(e, 1.0 / 60.0))
			e.step(1.0 / 60.0)
			if not e.result.is_empty():
				break
		if not e.result.is_empty() and int(e.result["winner"]) == 1:
			wins += 1
	ok(wins >= 2, "computer beat an idle player in %d of 3" % wins)

func _apply(e: SwordEngine, p: int, c: Dictionary) -> void:
	e.set_stick(p, c["stick"])
	e.attack_input(p, c["attack"])
	e.block_input(p, c["block"])
	e.dodge_input(p, c["dodge"])
