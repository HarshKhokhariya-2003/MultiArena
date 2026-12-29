extends TestCase
## Five in a Row: the exact-five rule and the computer.

func _rng(s: int = 1) -> RandomNumberGenerator:
	var r := RandomNumberGenerator.new()
	r.seed = s
	return r

func _b(n: int, exact: bool = false) -> LineBoard:
	return LineBoard.new(n, n, 5, false, exact)

func _put(b: LineBoard, cells: Array, who: Array) -> void:
	# play stones in order: alternate by the order in `who` (1 or 2), forcing the turn
	for i in cells.size():
		b.turn = who[i]
		b.play(cells[i])

func test_five_wins_and_overline_depends_on_the_rule() -> void:
	var free := _b(9)
	_put(free, [0, 1, 2, 3, 5, 4], [1, 1, 1, 1, 1, 1])
	eq(free.outcome, 1, "six in a row wins in freestyle")
	var ex := _b(9, true)
	_put(ex, [0, 1, 2, 3, 5, 4], [1, 1, 1, 1, 1, 1])
	eq(ex.outcome, 0, "six in a row does not win in exact five")
	var ex5 := _b(9, true)
	_put(ex5, [0, 1, 2, 3, 4], [1, 1, 1, 1, 1])
	eq(ex5.outcome, 1, "exactly five wins")

func test_computer_takes_five_and_blocks_four() -> void:
	for lv in ["medium", "hard"]:
		var b := _b(15)
		# black (1) has four in a row 5..8 on row 7, white (2) elsewhere; black to move wins at 4 or 9
		for i in 4:
			b.turn = 1
			b.play(7 * 15 + 5 + i)
			b.turn = 2
			b.play(2 * 15 + 2 * i)
		b.turn = 1
		var m := int(GomokuAI.choose(b, lv, _rng())["move"])
		ok([7 * 15 + 4, 7 * 15 + 9].has(m), "%s completes five (%d)" % [lv, m])
		# now it is white's turn with black holding an open four's worth: block when only one end is open
		var c := _b(15)
		for i in 4:
			c.turn = 1
			c.play(7 * 15 + 5 + i)
			c.turn = 2
			c.play(3 * 15 + 2 * i)
		c.turn = 1
		c.play(7 * 15 + 4)       # black has five already? 4..8 -> that is five
		eq(c.outcome, 1, "setup sanity: five made")
	var d := _b(15)
	for i in 4:
		d.turn = 1
		d.play(7 * 15 + 5 + i)
		d.turn = 2
		d.play(2 * 15 + 2 * i)
	d.turn = 2
	d.play(7 * 15 + 4)           # white blocks one end by hand
	d.turn = 2
	var blk := int(GomokuAI.choose(d, "hard", _rng())["move"])
	eq(blk, 7 * 15 + 9, "the other end is blocked")

func test_first_move_is_the_centre_and_candidates_stay_near_stones() -> void:
	var b := _b(15)
	eq(int(GomokuAI.choose(b, "hard", _rng())["move"]), 7 * 15 + 7, "centre opening")
	b.play(7 * 15 + 7)
	var ai := GomokuAI.new(b)
	for c in ai.candidates(2, 40):
		ok(absi(c % 15 - 7) <= 2 and absi(c / 15 - 7) <= 2, "candidate %d is within two squares" % c)

func test_incremental_score_matches_after_play_and_undo() -> void:
	var b := _b(9)
	b.play(40)
	b.play(41)
	b.play(31)
	var ai := GomokuAI.new(b)
	var before := ai.score
	ai.play(50, 2)
	ai.undo(50, 2)
	near(ai.score, before, 0.0001, "score restored after undo")
	eq(ai.stones, 3, "stone count restored")

func _game(l1: String, l2: String, seed_: int) -> int:
	var b := _b(9)
	var r := _rng(seed_)
	while b.outcome == 0 and b.history.size() < 81:
		var m := int(GomokuAI.choose(b, l1 if b.turn == 1 else l2, r, 0.15)["move"])
		if b.play(m) < 0:
			return -1
	return b.outcome

func test_hard_beats_easy() -> void:
	var wins := 0
	var losses := 0
	for s in 4:
		var o1 := _game("hard", "easy", s)
		var o2 := _game("easy", "hard", 30 + s)
		ok(o1 >= 0 and o2 >= 0, "legal games")
		wins += int(o1 == 1) + int(o2 == 2)
		losses += int(o1 == 2) + int(o2 == 1)
	ok(wins >= 7 and losses == 0, "hard beats easy (%d won, %d lost of 8)" % [wins, losses])
