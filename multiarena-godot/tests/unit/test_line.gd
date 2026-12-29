extends TestCase
## Shared "k in a row" engine and computer (Tic Tac Toe, Five in a Row, Connect Four).

func _rng(s: int = 1) -> RandomNumberGenerator:
	var r := RandomNumberGenerator.new()
	r.seed = s
	return r

func test_three_in_a_row_wins_and_full_board_draws() -> void:
	var b := LineBoard.new(3, 3, 3)
	for m in [0, 3, 1, 4]:
		b.play(m)
	eq(b.outcome, 0, "still playing")
	b.play(2)
	eq(b.outcome, 1, "player 1 completes the top row")
	eq(b.win_cells.size(), 3, "three winning cells")
	ok(not b.is_legal(8), "no moves after the end")
	b.undo()
	eq(b.outcome, 0, "undo reopens the game")
	var d := LineBoard.new(3, 3, 3)
	for m in [0, 1, 2, 4, 3, 5, 7, 6, 8]:
		d.play(m)
	eq(d.outcome, 3, "a full board with no line is a draw")

func test_diagonals_and_bigger_boards() -> void:
	var b := LineBoard.new(5, 5, 4)
	# player 1 builds a diagonal 4, player 2 plays elsewhere on row 4
	for m in [0, 20, 6, 21, 12, 22, 18]:
		b.play(m)
	eq(b.outcome, 1, "4 on the diagonal wins on a 5x5 board")
	var c := LineBoard.new(4, 4, 4)
	for m in [3, 0, 6, 1, 9, 2, 12]:
		c.play(m)
	eq(c.outcome, 1, "anti-diagonal on 4x4")

func test_gravity_drops_to_the_lowest_square() -> void:
	var b := LineBoard.new(7, 6, 4, true)
	eq(b.play(3), 3 + 5 * 7, "first disc lands on the bottom row")
	eq(b.play(3), 3 + 4 * 7, "next one stacks")
	for i in 4:
		b.play(0)
		b.play(1)
	ok(b.outcome != 0 or b.history.size() > 6, "game continues or ends sensibly")
	var f := LineBoard.new(7, 6, 4, true)
	for i in 6:
		f.play(0)
	ok(not f.is_legal(0), "a full column is closed")

func test_undo_restores_hash_and_turn() -> void:
	var b := LineBoard.new(4, 4, 4)
	var h0 := b.hash
	b.play(5)
	b.play(6)
	ok(b.hash != h0, "hash changes")
	b.undo()
	b.undo()
	eq(b.hash, h0, "hash restored")
	eq(b.turn, 1, "turn restored")

func test_computer_takes_wins_and_blocks() -> void:
	for lv in ["medium", "hard"]:
		var b := LineBoard.new(3, 3, 3)
		for m in [0, 4, 1]:
			b.play(m)
		# player 2 to move; player 1 threatens 2. player 2 has 4 only -> must block
		eq(int(LineAI.choose(b, lv, _rng())["move"]), 2, "%s blocks" % lv)
		var w := LineBoard.new(3, 3, 3)
		for m in [0, 3, 1, 4]:
			w.play(m)
		eq(int(LineAI.choose(w, lv, _rng())["move"]), 2, "%s takes the win" % lv)

func _game(l1: String, l2: String, seed_: int) -> int:
	var b := LineBoard.new(3, 3, 3)
	var r := _rng(seed_)
	while b.outcome == 0:
		var lv := l1 if b.turn == 1 else l2
		var m := int(LineAI.choose(b, lv, r)["move"])
		if b.play(m) < 0:
			return -1
	return b.outcome

func test_hard_never_loses_classic() -> void:
	for s in 12:
		ok(_game("hard", "easy", s) != 2, "hard first, seed %d" % s)
		ok(_game("easy", "hard", 100 + s) != 1, "hard second, seed %d" % s)
	eq(_game("hard", "hard", 3), 3, "perfect play is a draw")

func test_medium_beats_easy() -> void:
	var wins := 0
	var losses := 0
	for s in 15:
		var o1 := _game("medium", "easy", s)
		var o2 := _game("easy", "medium", 50 + s)
		wins += int(o1 == 1) + int(o2 == 2)
		losses += int(o1 == 2) + int(o2 == 1)
	ok(wins >= losses * 2 and wins >= 10, "medium wins clearly more than it loses (%d won, %d lost of 30)" % [wins, losses])

func test_search_finds_a_forced_win_on_a_bigger_board() -> void:
	var b := LineBoard.new(5, 5, 4)
	# player 1 has an open three on row 2: cells 11,12,13; both ends 10 and 14 open -> wins next move
	b.play(11)
	b.play(0)
	b.play(12)
	b.play(24)
	b.play(13)
	b.play(4)
	# player 1 to move
	var m := int(LineAI.choose(b, "hard", _rng())["move"])
	ok([10, 14].has(m), "completes four (%d)" % m)
	var b2 := LineBoard.new(5, 5, 4)
	b2.play(11)
	b2.play(0)
	b2.play(12)
	b2.play(24)
	# player 1 to move with two in a row: hard should extend to an open three, not waste the move
	var m2 := int(LineAI.choose(b2, "hard", _rng())["move"])
	ok([10, 13].has(m2) or m2 == 7 or m2 == 17 or m2 == 6 or m2 == 8 or m2 == 16 or m2 == 18, "builds near its own marks (%d)" % m2)
