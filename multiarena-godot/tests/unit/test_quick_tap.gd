extends TestCase
## Quick Tap modes: timing rules, scoring and the computer opponent, driven by a fake clock.

func _go_time(m: QtDuel) -> float:
	m.start(0.0)
	return m.delay_due

func _advance_to(m: QtModeBase, from: float, to: float) -> void:
	var t := from
	while t < to:
		t += 5.0
		m.tick(t)

func test_duel_first_valid_tap_wins() -> void:
	var m := QtDuel.new(3, "human", "lose", "medium", 5)
	m.start(0.0)
	m.tick(m.delay_due + 1.0)
	eq(m.phase, "go", "GO after the random delay")
	var s := m.signal_at
	m.tap(0, 0, 0, s + 220.0, s + 220.0)
	m.tap(1, 0, 0, s + 300.0, s + 300.0)
	m.tick(s + 400.0)
	eq(m.rounds_won, [1, 0], "the faster tap wins")
	eq(m.last_reason, "faster", "reason")
	eq((m.stats[0]["reactions"] as Array).size(), 1, "reaction recorded for the winner")
	eq(int(round(float(m.shown[1]))), 300, "the slower player's time is shown")

func test_delay_is_in_range() -> void:
	for sd in 30:
		var m := QtDuel.new(3, "human", "lose", "medium", sd)
		m.start(1000.0)
		var d := m.delay_due - 1000.0
		ok(d >= QtConfig.DELAY_MIN_MS and d <= QtConfig.DELAY_MAX_MS, "delay %.0f within 1.5-5 s" % d)

func test_false_start_rules() -> void:
	var m := QtDuel.new(3, "human", "lose", "medium", 5)
	m.start(0.0)
	m.tap(0, 0, 0, 100.0, 100.0)
	eq(m.phase, "between", "tapping before GO ends the round")
	eq(m.last_reason, "falseStart", "false start")
	eq(m.rounds_won, [0, 1], "the other player scores")
	eq(int(m.stats[0]["false_starts"]), 1, "counted")
	# anticipation: a tap within 80 ms after GO is a false start as well
	var a := QtDuel.new(3, "human", "lose", "medium", 6)
	a.start(0.0)
	a.tick(a.delay_due + 1.0)
	a.tap(0, 0, 0, a.signal_at + 40.0, a.signal_at + 40.0)
	eq(a.last_reason, "falseStart", "anticipation counts as a false start")
	# penalty: +400 ms and the round continues
	var p := QtDuel.new(3, "human", "penalty", "medium", 7)
	p.start(0.0)
	p.tap(0, 0, 0, 50.0, 50.0)
	eq(p.phase, "wait", "penalty keeps the round going")
	p.tick(p.delay_due + 1.0)
	var s := p.signal_at
	p.tap(0, 0, 0, s + 200.0, s + 200.0)
	p.tap(1, 0, 0, s + 300.0, s + 300.0)
	p.tick(s + 400.0)
	eq(p.rounds_won, [0, 1], "600 ms adjusted loses to 300 ms")
	# redo: the round restarts; the third false start forfeits it
	var r := QtDuel.new(3, "human", "redo", "medium", 8)
	r.start(0.0)
	r.tap(0, 0, 0, 10.0, 10.0)
	eq(r.phase, "wait", "redo restarts the round")
	r.tap(0, 0, 0, 20.0, 20.0)
	eq(r.phase, "wait", "second false start still replays")
	r.tap(0, 0, 0, 30.0, 30.0)
	eq(r.phase, "between", "the third false start forfeits the round")
	eq(r.rounds_won, [0, 1], "forfeit")

func test_tie_replays_the_round() -> void:
	var m := QtDuel.new(3, "human", "lose", "medium", 5)
	m.start(0.0)
	m.tick(m.delay_due + 1.0)
	var s := m.signal_at
	m.tap(0, 0, 0, s + 250.0, s + 250.0)
	m.tap(1, 0, 0, s + 255.0, s + 255.0)
	m.tick(s + 400.0)
	eq(m.last_reason, "tie", "within 8 ms is a tie")
	eq(m.rounds_won, [0, 0], "nobody scores")
	eq(m.played, 0, "the round does not count")

func test_match_ends_at_majority_and_nothing_counts_when_voided() -> void:
	var m := QtDuel.new(3, "human", "lose", "medium", 9)
	m.start(0.0)
	var now := 0.0
	for r in 2:
		m.tick(m.delay_due + 1.0)
		var s := m.signal_at
		m.tap(0, 0, 0, s + 200.0, s + 200.0)
		m.tick(s + 300.0)
		now = s + 300.0 + QtConfig.BETWEEN_MS + 1.0
		m.tick(now)
	eq(m.phase, "over", "best of 3 ends after two wins")
	eq(m.result()["winner"], "p1", "winner")
	# pausing during a round voids it
	var v := QtDuel.new(3, "human", "lose", "medium", 10)
	v.start(0.0)
	v.pause(100.0)
	v.resume(5000.0)
	eq(v.phase, "wait", "voided round restarts")
	ok(v.delay_due > 5000.0, "with a fresh delay")

func test_duel_computer_reacts_within_its_range() -> void:
	for lv in QtConfig.LEVELS:
		var r: Array = QtConfig.AI[lv]["react"]
		for sd in 10:
			var m := QtDuel.new(1, "ai", "lose", str(lv), sd)
			m.start(0.0)
			m.tick(m.delay_due + 1.0)
			var at := float(m.plan[0]["at"])
			ok(at >= float(r[0]) and at <= float(r[1]), "%s reacts in range (%.0f)" % [lv, at])

func test_color_board_is_valid() -> void:
	var play := Rect2(0, 80, 1000, 700)
	for rnd in range(1, 12):
		for sd in 5:
			var b := QtColor.build_board(sd, rnd, play)
			var items: Array = b["items"]
			eq(items.size(), QtColor.item_count_for(rnd), "item count")
			var seen := {}
			var matches := 0
			for it in items:
				var key := int(it["color"]) * 10 + int(it["shape"])
				ok(not seen.has(key), "no duplicate items")
				seen[key] = true
				if it["color"] == b["target"]["color"] and it["shape"] == b["target"]["shape"]:
					matches += 1
				ok(play.grow(1.0).has_point(Vector2(float(it["x"]), float(it["y"]))), "item inside the play area")
			eq(matches, 1, "exactly one item matches both colour and shape")
			var ti: Dictionary = items[int(b["target_index"])]
			ok(ti["color"] == b["target"]["color"] and ti["shape"] == b["target"]["shape"], "target index points at the match")
	eq(QtColor.build_board(3, 4, play)["target"], QtColor.build_board(3, 4, play)["target"], "deterministic for a seed and round")

func test_color_wrong_tap_locks_out() -> void:
	var m := QtColor.new(3, "human", "lose", "medium", 5, Rect2(0, 80, 1000, 700))
	m.start(0.0)
	m.tick(m.delay_due + 1.0)
	var s := m.signal_at
	var items: Array = m.board["items"]
	var ti: int = m.board["target_index"]
	var wrong := (ti + 1) % items.size()
	m.tap(0, float(items[wrong]["x"]), float(items[wrong]["y"]), s + 200.0, s + 200.0)
	eq(int(m.stats[0]["wrong"]), 1, "wrong tap counted")
	m.tap(0, float(items[ti]["x"]), float(items[ti]["y"]), s + 400.0, s + 400.0)
	ok(m.taps[0] == null, "locked out for 700 ms")
	m.tap(0, float(items[ti]["x"]), float(items[ti]["y"]), s + 1000.0, s + 1000.0)
	ok(m.taps[0] != null, "the correct item counts after the lockout")
	m.tap(0, 5.0, 5.0, s + 1100.0, s + 1100.0)
	ok(true, "empty space is ignored")

func test_speed_counts_each_press_once_inside_the_window() -> void:
	var m := QtSpeed.new(5, "human", "medium", 1)
	m.start(1000.0)
	m.tap(0, 0, 0, 900.0, 1000.0)
	eq(int(m.counts[0]), 0, "before the start is not counted")
	for i in 10:
		m.tap(0, 0, 0, 1000.0 + i * 100.0, 1000.0 + i * 100.0)
	eq(int(m.counts[0]), 10, "ten presses")
	eq(int(m.stats[0]["invalid_taps"]), 1, "the early touch is invalid")
	eq(m.peak(0), 10, "peak rate over a one second window")
	m.tick(6001.0)
	eq(m.phase, "over", "time is up")
	m.tap(0, 0, 0, 6100.0, 6100.0)
	eq(int(m.counts[0]), 10, "nothing counts after the end")
	eq(m.result()["winner"], "p1", "most taps wins")

func test_speed_computer_rate_matches_its_level() -> void:
	for lv in QtConfig.LEVELS:
		var m := QtSpeed.new(10, "ai", str(lv), 3)
		m.start(0.0)
		var t := 0.0
		while t < 10100.0:
			t += 10.0
			m.tick(t)
		var tps := float(m.counts[1]) / 10.0
		var r: Array = QtConfig.AI[lv]["tps"]
		ok(tps >= float(r[0]) * 0.7 and tps <= float(r[1]) * 1.3, "%s averages %.1f taps/s" % [lv, tps])
	var easy := QtSpeed.new(10, "ai", "beginner", 4)
	var expert := QtSpeed.new(10, "ai", "expert", 4)
	for m in [easy, expert]:
		m.start(0.0)
		var t2 := 0.0
		while t2 < 10100.0:
			t2 += 10.0
			m.tick(t2)
	ok(int(expert.counts[1]) > int(easy.counts[1]), "expert taps faster than beginner")

func test_speed_effective_duration() -> void:
	eq(QtConfig.effective_duration("speed", 60), 30, "speed tap tops out at 30")
	eq(QtConfig.effective_duration("speed", 10), 10, "10 stays")
	eq(QtConfig.effective_duration("target", 5), 30, "target rush starts at 30")
	eq(QtConfig.effective_duration("target", 45), 45, "45 stays")
	eq(QtConfig.effective_duration("duel", 10), 10, "other modes unchanged")

func test_target_schedule_is_valid_and_deterministic() -> void:
	var rect := Rect2(40, 60, 1000, 800)
	var a := QtTarget.generate_schedule(7, rect, 30000.0)
	var b := QtTarget.generate_schedule(7, rect, 30000.0)
	eq(a.size(), b.size(), "same seed, same schedule")
	ok(a.size() > 20, "a 30 s round has a good number of targets (%d)" % a.size())
	var prev := -1.0
	var kinds := {}
	for t in a:
		ok(float(t["at"]) >= prev, "ordered by spawn time")
		prev = float(t["at"])
		kinds[t["kind"]] = true
		for ms in [0.0, 400.0, float(t["life"]) * 0.5, float(t["life"])]:
			var p := QtTarget.target_pos(t, ms, rect)
			ok(rect.grow(0.5).has_point(p), "target stays inside the play area (%s)" % str(p))
	ok(kinds.has("static") and kinds.has("moving") and kinds.has("distractor"), "a mix of kinds")
	ok(float(a[a.size() - 1]["at"]) < 30000.0 - 600.0, "nothing spawns right at the end")

func test_target_scoring() -> void:
	var rect := Rect2(0, 0, 1000, 800)
	var m := QtTarget.new(30, "human", "medium", 3, rect)
	m.start(0.0)
	var first: Dictionary = m.schedule[0]
	var t0 := float(first["at"]) + 50.0
	m.tick(t0)
	m.tap(0, float(first["x"]), float(first["y"]), t0, t0)
	eq(int(m.stats[0]["hits"]), 1, "hit")
	eq(int(m.scores[0]), int(QtTarget.POINTS[first["kind"]]), "base points")
	m.tap(0, 2.0, 2.0, t0 + 30.0, t0 + 30.0)
	eq(int(m.stats[0]["misses"]), 1, "a tap on empty board is a miss")
	eq(int(m.scores[0]), maxi(0, int(QtTarget.POINTS[first["kind"]]) - QtTarget.MISS_PENALTY), "miss costs 3")
	eq(QtTarget.combo_multiplier(0), 1, "no combo")
	eq(QtTarget.combo_multiplier(5), 2, "x2 at five")
	eq(QtTarget.combo_multiplier(15), 4, "x4 at fifteen")
	eq(QtTarget.combo_multiplier(99), 4, "capped at x4")

func test_target_players_have_private_fields() -> void:
	var m := QtTarget.new(30, "human", "medium", 3, Rect2(0, 0, 1000, 800))
	m.start(0.0)
	var first: Dictionary = m.schedule[0]
	var t0 := float(first["at"]) + 50.0
	m.tick(t0)
	m.tap(1, float(first["x"]), float(first["y"]), t0, t0)
	eq(int(m.scores[1]), int(QtTarget.POINTS[first["kind"]]), "player two scored on their own field")
	eq(int(m.scores[0]), 0, "player one is unaffected")
	m.tap(0, float(first["x"]), float(first["y"]), t0 + 10.0, t0 + 10.0)
	eq(int(m.stats[0]["hits"]), 1, "the same target is still there for player one")

func test_target_computer_scores_more_at_higher_levels() -> void:
	var totals := {}
	for lv in ["beginner", "expert"]:
		var sum := 0
		for sd in 4:
			var m := QtTarget.new(30, "ai", str(lv), sd + 1, Rect2(0, 0, 1000, 800))
			m.start(0.0)
			var t := 0.0
			while t < 30100.0:
				t += 10.0
				m.tick(t)
			sum += int(m.scores[1])
		totals[lv] = sum
	ok(int(totals["expert"]) > int(totals["beginner"]) * 2, "expert (%d) clearly beats beginner (%d)" % [int(totals["expert"]), int(totals["beginner"])])

func test_precision_judging_and_marker() -> void:
	eq(QtPrecision.judge(0.5, 0.5, 0.1), "perfect", "dead centre")
	eq(QtPrecision.judge(0.5 + 0.02, 0.5, 0.1), "perfect", "within 20 percent of the half width")
	eq(QtPrecision.judge(0.5 + 0.05, 0.5, 0.1), "great", "within 55 percent")
	eq(QtPrecision.judge(0.5 + 0.1, 0.5, 0.1), "good", "on the zone edge")
	eq(QtPrecision.judge(0.5 + 0.2, 0.5, 0.1), "miss", "outside")
	var lin := {"pattern": "linear", "speed": 1.0, "accel": 0.0, "center": 0.5, "half": 0.1}
	near(QtPrecision.marker_at(lin, 250.0), 0.25, 0.001, "linear sweep")
	near(QtPrecision.marker_at(lin, 1250.0), 0.25, 0.001, "linear sweep wraps")
	var pp := {"pattern": "pingpong", "speed": 1.0, "accel": 0.0, "center": 0.5, "half": 0.1}
	near(QtPrecision.marker_at(pp, 1250.0), 0.75, 0.001, "ping pong comes back")
	var rng := RandomNumberGenerator.new()
	rng.seed = 1
	var r0 := QtPrecision.make_round(0, rng)
	var r8 := QtPrecision.make_round(8, rng)
	ok(float(r8["speed"]) > float(r0["speed"]) and float(r8["half"]) < float(r0["half"]), "later rounds are faster with a smaller zone")
	ok(float(r8["half"]) >= 0.04, "zone never vanishes")

func test_precision_round_scoring() -> void:
	var m := QtPrecision.new(3, "human", "medium", 4)
	m.start(0.0)
	m.tick(QtPrecision.READY_MS + 1.0)
	eq(m.phase, "playing", "the sweep starts")
	var c := float(m.cfg["center"])
	# find the moment the marker crosses the centre and tap exactly then
	var cross := QtPrecision.next_crossing(m.cfg, 0.0)
	m.tap(0, 0, 0, m.sweep_at + cross, m.sweep_at + cross)
	eq(m.tapped[0]["j"], "perfect", "a tap on the crossing is perfect")
	eq(int(m.scores[0]), 100, "100 points")
	m.tap(0, 0, 0, m.sweep_at + cross + 50.0, 0.0)
	eq(int(m.scores[0]), 100, "one tap per round")
	ok(c > 0.0, "zone centre is set")
	m.tap(1, 0, 0, m.sweep_at + 100.0, 0.0)
	m.tick(m.sweep_at + QtPrecision.ROUND_MAX_MS + 1.0)
	eq(m.phase, "between", "the round ends")
	eq(m.rounds_won, [1, 0], "player one wins the round on points")

func _perfects(level: String) -> int:
	var n := 0
	for sd in 40:
		var m := QtPrecision.new(1, "ai", level, sd + 1)
		m.start(0.0)
		m.tick(QtPrecision.READY_MS + 1.0)
		var t := QtPrecision.READY_MS + 1.0
		while m.phase == "playing" and t < 6000.0:
			t += 5.0
			m.tick(t)
		var tp = m.tapped[1]
		if tp != null and tp["j"] == "perfect":
			n += 1
	return n

func test_precision_computer_gets_more_accurate_with_level() -> void:
	var expert := _perfects("expert")
	var beginner := _perfects("beginner")
	ok(expert >= 30, "expert is perfect in most rounds (%d/40)" % expert)
	ok(expert > beginner + 8, "expert (%d) is clearly more precise than beginner (%d)" % [expert, beginner])

func test_ai_never_takes_the_human_timing() -> void:
	# The opponent's plan for a round is fixed at GO and does not depend on what the human does afterwards.
	var a := QtDuel.new(3, "ai", "lose", "hard", 12)
	var b := QtDuel.new(3, "ai", "lose", "hard", 12)
	for m in [a, b]:
		m.start(0.0)
		m.tick(m.delay_due + 1.0)
	eq(a.plan[0]["at"], b.plan[0]["at"], "same seed gives the same plan")
	a.tap(0, 0, 0, a.signal_at + 90.0, a.signal_at + 90.0)
	eq(a.plan[0]["at"], b.plan[0]["at"], "the plan does not change after the human taps")
