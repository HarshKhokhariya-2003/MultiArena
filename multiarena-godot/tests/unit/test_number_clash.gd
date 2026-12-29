extends TestCase
## Number Clash rules and the computer opponent.

func _w(computer: String = "", seed_: int = 1, rounds: int = 5) -> NcWorld:
	return NcWorld.new(seed_, rounds, 15, computer)

func _fix(w: NcWorld, vals: Array, target: int) -> void:
	w.tiles = vals.duplicate()
	w.target = target

func test_every_round_is_solvable() -> void:
	for sd in 40:
		var w := _w("", sd)
		ok(not w.solutions().is_empty(), "round solvable (seed %d)" % sd)
		for n in 4:
			w.phase = "between"
			w.t = NcWorld.PAUSE_T + 0.1
			w.step(0.01)
			ok(not w.solutions().is_empty(), "later round solvable")

func test_correct_claim_scores_by_length() -> void:
	var w := _w()
	_fix(w, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 6)
	w.tap(0, 0)
	w.tap(0, 1)
	w.tap(0, 2)
	eq(w.sum_of(0), 6, "sum")
	ok(w.claim(0), "claim accepted")
	eq(w.score[0], NcWorld.new().points_for(3), "three tiles pay 5")
	eq(w.round_wins[0], 1, "round won")
	eq(w.phase, "between", "round over at the first claim")
	ok(not w.can_tap(1), "the rival can no longer claim this round")

func test_longer_sets_pay_more() -> void:
	var w := _w()
	ok(w.points_for(4) > w.points_for(3) and w.points_for(3) > w.points_for(2) and w.points_for(2) > w.points_for(1), "monotonic")

func test_wrong_claim_clears_and_locks() -> void:
	var w := _w()
	_fix(w, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 6)
	w.tap(0, 0)
	w.tap(0, 1)
	ok(w.claim(0), "claim handled")
	eq(w.score[0], 0, "no points")
	eq(w.wrong[0], 1, "wrong counted")
	eq((w.sel[0] as Array).size(), 0, "selection cleared")
	ok(not w.can_tap(0), "locked")
	ok(w.can_tap(1), "the other player is free")
	w.step(NcWorld.LOCK_T + 0.05)
	ok(w.can_tap(0), "unlocked")
	eq(w.phase, "play", "round continues")

func test_deselect_and_empty_claim() -> void:
	var w := _w()
	w.tap(0, 3)
	w.tap(0, 3)
	eq((w.sel[0] as Array).size(), 0, "deselected")
	ok(not w.claim(0), "nothing to claim")
	ok(not w.tap(0, 40), "out of range")

func test_players_select_independently() -> void:
	var w := _w()
	w.tap(0, 1)
	w.tap(1, 2)
	eq(w.sel[0], [1], "player one")
	eq(w.sel[1], [2], "player two")

func test_timeout_gives_no_points_and_moves_on() -> void:
	var w := _w("", 3, 3)
	var n := w.round_no
	w.step(NcWorld.ROUND_T + 0.1)
	eq(w.phase, "between", "timeout")
	eq(w.score, [0, 0], "no points")
	w.step(NcWorld.PAUSE_T + 0.1)
	eq(w.round_no, n + 1, "next round")

func test_match_ends_after_the_last_round() -> void:
	var w := _w("", 3, 2)
	for i in 4:
		w.step(NcWorld.ROUND_T + 0.1)
		w.step(NcWorld.PAUSE_T + 0.1)
	ok(w.over, "over")
	eq(w.round_no, 2, "two rounds played")
	eq(w.winner(), -1, "scoreless draw")
	w.score = [5, 3]
	eq(w.winner(), 0, "higher score wins")

func _ai_total(level: String, seed_: int) -> int:
	var w := NcWorld.new(seed_, 8, 15, level)
	var guard := 0
	while not w.over and guard < 200000:
		w.step(0.05)
		guard += 1
	return int(w.score[1])

func test_stronger_computers_win_more_rounds() -> void:
	var weak := 0
	var strong := 0
	for sd in 5:
		weak += _ai_total("beginner", sd + 2)
		strong += _ai_total("expert", sd + 2)
	ok(strong > weak, "expert out-scores beginner (%d vs %d)" % [strong, weak])
	ok(strong >= 5 * 8 * 3, "expert wins nearly every round (%d)" % strong)

func test_expert_never_makes_a_wrong_claim() -> void:
	var w := NcWorld.new(9, 12, 25, "expert")
	var guard := 0
	while not w.over and guard < 200000:
		w.step(0.05)
		guard += 1
	eq(w.wrong[1], 0, "no slips")
	ok(w.round_wins[1] >= 10, "wins rounds (%d)" % w.round_wins[1])
