extends TestCase
## Triple Match rules and the computer opponent.

func _world(computer: String = "", seed_: int = 1) -> TmWorld:
	return TmWorld.new(seed_, 60.0, 5, 5, 6, computer)

func _put(w: TmWorld, p: int, kinds: Array) -> void:
	w.boards[p] = kinds.duplicate()

func _grid(fill: Array) -> Array:
	var a: Array = []
	for i in 25:
		a.append(int(fill[i % fill.size()]))
	return a

func test_boards_start_identical_and_have_a_group() -> void:
	for sd in 30:
		var w := _world("", sd)
		eq(w.boards[0], w.boards[1], "both players see the same board")
		ok(not w.find_group(0).is_empty(), "a group exists (seed %d)" % sd)

func test_matching_three_scores_and_refills() -> void:
	var w := _world()
	_put(w, 0, _grid([0, 1, 2, 3]))
	w.boards[0][4] = 0
	w.boards[0][8] = 0
	w.boards[0][12] = 0
	w.tap(0, 4)
	w.tap(0, 8)
	w.tap(0, 12)
	eq(w.score[0], TmWorld.BASE_PTS, "three points")
	eq(w.groups[0], 1, "group counted")
	eq(w.streak[0], 1, "streak")
	eq((w.sel[0] as Array).size(), 0, "selection cleared")
	eq(w.score[1], 0, "the other player is unaffected")

func test_streak_bonus_and_reset_on_a_wrong_group() -> void:
	var w := _world()
	for n in 3:
		_put(w, 0, _grid([0, 1, 2, 3]))
		w.boards[0][0] = 5
		w.boards[0][1] = 5
		w.boards[0][2] = 5
		w.tap(0, 0)
		w.tap(0, 1)
		w.tap(0, 2)
	eq(w.score[0], 3 + 4 + 5, "3, then 3+1, then 3+2")
	eq(w.best_streak[0], 3, "best streak")
	_put(w, 0, _grid([0, 1, 2, 3]))
	w.tap(0, 0)
	w.tap(0, 1)
	w.tap(0, 2)
	eq(w.streak[0], 0, "a wrong group breaks the streak")
	eq(w.errors[0], 1, "slip counted")
	eq(w.score[0], 12, "no points for a wrong group")

func test_wrong_group_locks_taps_briefly() -> void:
	var w := _world()
	_put(w, 0, _grid([0, 1, 2, 3]))
	w.tap(0, 0)
	w.tap(0, 1)
	w.tap(0, 2)
	ok(not w.can_tap(0), "locked after a slip")
	ok(w.can_tap(1), "the other player can still tap")
	w.step(TmWorld.LOCK_T + 0.05)
	ok(w.can_tap(0), "unlocked after the pause")

func test_tapping_a_selected_cell_deselects_it() -> void:
	var w := _world()
	w.tap(0, 3)
	eq((w.sel[0] as Array).size(), 1, "selected")
	w.tap(0, 3)
	eq((w.sel[0] as Array).size(), 0, "deselected")
	ok(not w.tap(0, 99), "out of range refused")

func test_refills_are_the_same_for_both_players() -> void:
	var w := _world()
	_put(w, 0, _grid([0, 1, 2, 3]))
	_put(w, 1, _grid([0, 1, 2, 3]))
	for p in 2:
		for i in [0, 1, 2]:
			w.boards[p][i] = 4
		w.tap(p, 0)
		w.tap(p, 1)
		w.tap(p, 2)
	eq(w.boards[0], w.boards[1], "boards stay in step")

func test_board_always_keeps_a_group_after_many_clears() -> void:
	var w := _world("", 7)
	for n in 200:
		var g := w.find_group(0)
		ok(not g.is_empty(), "group available at step %d" % n)
		if g.is_empty():
			return
		for i in g:
			w.tap(0, i)

func test_time_ends_and_decides_the_winner() -> void:
	var w := TmWorld.new(1, 3.0, 5, 5, 6, "")
	w.score = [5, 2]
	for i in 240:
		w.step(1.0 / 60.0)
	ok(w.over, "over")
	eq(w.winner(), 0, "higher score wins")
	w.score = [4, 4]
	eq(w.winner(), -1, "draw")
	ok(not w.tap(0, 0), "no taps after the end")

func _run_ai(level: String, seed_: int) -> int:
	var w := TmWorld.new(seed_, 40.0, 5, 5, 6, level)
	while not w.over:
		w.step(1.0 / 60.0)
	return int(w.score[1])

func test_stronger_computers_score_more_and_slip_less() -> void:
	var weak := 0
	var strong := 0
	for sd in 6:
		weak += _run_ai("beginner", sd + 3)
		strong += _run_ai("expert", sd + 3)
	ok(strong > weak * 2, "expert far out-scores beginner (%d vs %d)" % [strong, weak])
	var w := TmWorld.new(2, 60.0, 5, 5, 6, "expert")
	while not w.over:
		w.step(1.0 / 60.0)
	eq(w.errors[1], 0, "expert never slips")
	ok(int(w.groups[1]) > 15, "and keeps finding groups (%d)" % w.groups[1])
