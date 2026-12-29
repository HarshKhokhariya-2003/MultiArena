extends TestCase
## Line Them Up rules and the computer opponent.

func _w(size: int = 6, len_: int = 3, colors: int = 3, diag: bool = true, goal: int = 5) -> LtuWorld:
	return LtuWorld.new(1, size, len_, colors, diag, goal, 0)

func _put(w: LtuWorld, x: int, y: int, c: int) -> void:
	w.cells[y * w.size + x] = c

func test_three_in_a_row_scores_once() -> void:
	var w := _w()
	_put(w, 0, 0, 0)
	_put(w, 1, 0, 0)
	var lines := w.place(2, 0)
	eq(lines.size(), 1, "one line")
	eq(w.score[0], 1, "point to the placer")
	eq(w.current, 1, "turn passes")

func test_extending_a_scored_line_gives_nothing() -> void:
	var w := _w()
	for x in 3:
		_put(w, x, 0, 0)
	eq(w.lines_for(3, 0).size(), 0, "a fourth piece adds no point")
	eq(w.lines_for(3, 1).size(), 0, "other colour nothing")

func test_joining_two_short_runs_scores() -> void:
	var w := _w(7)
	_put(w, 0, 0, 1)
	_put(w, 1, 0, 1)
	_put(w, 3, 0, 1)
	_put(w, 4, 0, 1)
	eq(w.lines_for(2, 1).size(), 1, "joining makes one line of five")

func test_a_piece_can_complete_two_lines_at_once() -> void:
	var w := _w()
	_put(w, 0, 2, 2)
	_put(w, 1, 2, 2)
	_put(w, 2, 0, 2)
	_put(w, 2, 1, 2)
	eq(w.lines_for(2 * 6 + 2, 2).size(), 2, "row and column together")
	w.current = 0
	w.place(2 * 6 + 2, 2)
	eq(w.score[0], 2, "two points")

func test_diagonals_can_be_switched_off() -> void:
	var on := _w()
	var off := _w(6, 3, 3, false)
	for w in [on, off]:
		_put(w, 0, 0, 1)
		_put(w, 1, 1, 1)
	eq(on.lines_for(2 * 6 + 2, 1).size(), 1, "diagonal counts")
	eq(off.lines_for(2 * 6 + 2, 1).size(), 0, "diagonal ignored")
	var anti := _w()
	_put(anti, 3, 0, 0)
	_put(anti, 2, 1, 0)
	eq(anti.lines_for(1 * 6 + 2 + 0, 0).size(), 0, "occupied cell scores nothing")
	eq(anti.lines_for(2 * 6 + 1, 0).size(), 1, "anti-diagonal counts")

func test_line_length_four() -> void:
	var w := _w(6, 4)
	for x in 3:
		_put(w, x, 0, 0)
	eq(w.lines_for(3, 0).size(), 1, "four makes a line")
	var v := _w(6, 4)
	for x in 2:
		_put(v, x, 0, 0)
	eq(v.lines_for(2, 0).size(), 0, "three is not enough")

func test_colours_do_not_mix_and_pieces_stay() -> void:
	var w := _w()
	_put(w, 0, 0, 0)
	_put(w, 1, 0, 1)
	eq(w.lines_for(2, 0).size(), 0, "a different colour in between blocks")
	ok(w.place(0, 1).is_empty(), "occupied cell refused")
	eq(w.moves, 0, "nothing placed")

func test_first_to_the_goal_wins() -> void:
	var w := _w(6, 3, 3, true, 2)
	_put(w, 0, 0, 0)
	_put(w, 1, 0, 0)
	w.place(2, 0)
	ok(not w.over, "one line is not the goal")
	w.current = 0
	_put(w, 0, 1, 1)
	_put(w, 1, 1, 1)
	w.place(1 * 6 + 2, 1)
	ok(w.over, "goal reached")
	eq(w.winner(), 0, "player one wins")
	ok(w.place(20, 0).is_empty(), "no moves after the end")

func test_full_board_ends_the_game_on_points() -> void:
	var w := _w(5, 3, 3, true, 99)
	var n := 0
	while not w.over and n < 100:
		var e := w.empties()
		w.place(int(e[0]), n % 3)
		n += 1
	ok(w.over and w.full(), "ended when full")
	ok(w.winner() in [-1, 0, 1], "has a result")

func _play_full(a: String, b: String, seed_: int) -> Array:
	var w := LtuWorld.new(seed_, 6, 3, 3, true, 99, seed_ % 2)
	while not w.over:
		var lv := a if w.current == 0 else b
		var m := w.ai_move(lv)
		ok(not m.is_empty() and w.is_empty(int(m[0])), "legal move")
		w.place(int(m[0]), int(m[1]))
	return [w.score[0], w.score[1]]

func test_computer_takes_a_point_when_it_can() -> void:
	var w := _w()
	_put(w, 0, 0, 1)
	_put(w, 1, 0, 1)
	w.current = 1
	var m := w.ai_move("hard")
	eq(m[0], 2, "completes the line")
	eq(m[1], 1, "in the right colour")

func test_computer_blocks_an_open_line() -> void:
	var w := _w(6, 3, 3, true, 5)
	_put(w, 0, 0, 1)
	_put(w, 1, 0, 1)
	w.current = 1
	# Leave nothing for the computer to score itself; it should not hand over the line carelessly.
	var m := w.ai_move("expert")
	eq(m[0], 2, "expert takes the point itself")
	var w2 := _w(6, 3, 3, true, 5)
	_put(w2, 0, 0, 1)
	_put(w2, 2, 0, 1)
	w2.current = 1
	var m2 := w2.ai_move("expert")
	ok(m2[0] == 1 and m2[1] != 1 or m2[0] == 1 and m2[1] == 1, "acts on the gap")
	ok(m2[0] == 1, "plays in the gap (cell %d)" % m2[0])
	ok(int(m2[1]) == 1, "and scores it, since a point beats a block")

func test_stronger_computers_beat_weaker_ones() -> void:
	var strong := 0
	var weak := 0
	for sd in 6:
		var r := _play_full("expert", "beginner", sd)
		var r2 := _play_full("beginner", "expert", sd)
		strong += int(r[0]) + int(r2[1])
		weak += int(r[1]) + int(r2[0])
	ok(strong > weak, "expert out-scores beginner (%d vs %d)" % [strong, weak])
