extends TestCase
## Tug of War rules, stamina and the computer opponent.

func _w(best: int = 3, secs: float = 20.0, stamina: bool = true, ai: String = "") -> TwWorld:
	var w := TwWorld.new(1, secs, best, stamina, ai)
	w.step(TwWorld.READY_T + 0.05)
	return w

func test_round_starts_after_ready_and_taps_are_ignored_before() -> void:
	var w := TwWorld.new(1, 20.0, 3, true, "")
	ok(not w.tap(0), "no taps while getting ready")
	w.step(TwWorld.READY_T + 0.05)
	eq(w.phase, "play", "now playing")
	ok(w.tap(0), "tap accepted")

func test_taps_pull_towards_the_tapper() -> void:
	var w := _w()
	w.tap(0)
	ok(w.m > 0.0, "player one pulls positive")
	w.tap(1)
	w.tap(1)
	ok(w.m < 0.0, "player two pulls negative")

func test_stamina_drains_and_weakens_pulls() -> void:
	var w := _w()
	var first := w.eff(0)
	for i in 10:
		w.tap(0)
	ok(float(w.st[0]) < 0.4, "stamina low after a burst (%.2f)" % w.st[0])
	ok(w.eff(0) < first * 0.7, "pulls weaker")
	ok(w.eff(0) >= TwWorld.MIN_EFF, "never below the minimum")
	var off := _w(3, 20.0, false)
	for i in 10:
		off.tap(0)
	eq(off.eff(0), 1.0, "stamina off means full pulls")

func test_stamina_recovers_faster_when_resting() -> void:
	var a := _w()
	var b := _w()
	for i in 8:
		a.tap(0)
		b.tap(0)
	for i in 60:
		a.step(1.0 / 60.0)
	# b keeps tapping lightly (never idle for long) while a rests.
	for i in 60:
		if i % 10 == 0:
			b.tap(0)
		b.step(1.0 / 60.0)
	ok(float(a.st[0]) > float(b.st[0]), "resting recovers more (%.2f vs %.2f)" % [a.st[0], b.st[0]])

func test_steady_rhythm_beats_frantic_tapping() -> void:
	var steady := _w(1, 30.0)
	var frantic := _w(1, 30.0)
	var t := 0.0
	while t < 6.0:
		t += 1.0 / 60.0
		steady.step(1.0 / 60.0)
		frantic.step(1.0 / 60.0)
		if int(t * 60.0) % 12 == 0:
			steady.tap(0)
		if int(t * 60.0) % 3 == 0:
			frantic.tap(0)
	ok(steady.m > frantic.m, "5 taps/s outpulls 20 taps/s (%.2f vs %.2f)" % [steady.m, frantic.m])

func test_reaching_a_zone_wins_the_round() -> void:
	var w := _w(3, 20.0, false)
	for i in 40:
		w.tap(0)
	eq(w.phase, "between", "round over")
	eq(w.round_result, 0, "player one won")
	eq(w.wins[0], 1, "round counted")
	ok(not w.tap(0), "no taps after the round ends")

func test_time_up_goes_to_the_leader_and_ties_replay() -> void:
	var w := _w()
	w.tap(1)
	w.tap(1)
	w.step(21.0)
	eq(w.round_result, 1, "leader at the bell wins")
	var d := _w()
	d.step(21.0)
	eq(d.round_result, -1, "nobody pulled: a draw")
	d.step(TwWorld.PAUSE_T + 0.1)
	eq(d.round_no, 1, "a drawn round is replayed with the same number")
	eq(d.phase, "ready", "back to ready")

func test_best_of_three_needs_two_and_ends_the_match() -> void:
	var w := _w(3, 20.0, false)
	for r in 2:
		for i in 40:
			w.tap(0)
		w.step(TwWorld.PAUSE_T + 0.1)
		if not w.over:
			w.step(TwWorld.READY_T + 0.1)
	ok(w.over, "match over after two round wins")
	eq(w.winner(), 0, "player one wins the match")
	eq(w.need(), 2, "two needed")
	eq(TwWorld.new(1, 20.0, 5, true, "").need(), 3, "best of five needs three")
	eq(TwWorld.new(1, 20.0, 1, true, "").need(), 1, "one round needs one")

func _ai_pull(level: String, human_rate: float, secs: float) -> float:
	var w := TwWorld.new(5, secs, 1, true, level)
	w.step(TwWorld.READY_T + 0.05)
	var t := 0.0
	var next := 0.0
	while w.phase == "play" and t < secs + 1.0:
		w.step(1.0 / 60.0)
		t += 1.0 / 60.0
		if t >= next:
			w.tap(0)
			next = t + 1.0 / human_rate
	return w.m

func test_stronger_computers_pull_harder() -> void:
	var weak := _ai_pull("beginner", 5.0, 15.0)
	var strong := _ai_pull("expert", 5.0, 15.0)
	ok(strong < weak, "expert pulls the marker further to its side than beginner (%.2f vs %.2f)" % [strong, weak])

func test_a_steady_player_beats_a_beginner_and_loses_to_no_one_unfairly() -> void:
	ok(_ai_pull("beginner", 5.0, 15.0) > 0.0, "5 taps/s beats the beginner")
	ok(_ai_pull("expert", 3.0, 15.0) < 0.0, "a slow player loses to the expert")
