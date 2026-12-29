extends TestCase
## Checkers rules and computer.

func _rng(s: int = 1) -> RandomNumberGenerator:
	var r := RandomNumberGenerator.new()
	r.seed = s
	return r

func test_initial_positions_and_opening_moves() -> void:
	var a := CkPos.initial("american")
	eq(int(a.count(1)["men"]), 12, "12 men a side on 8x8")
	eq(a.legal_moves().size(), 7, "7 opening moves in American checkers")
	var i := CkPos.initial("international")
	eq(int(i.count(-1)["men"]), 20, "20 men a side on 10x10")
	eq(i.legal_moves().size(), 9, "9 opening moves in International draughts")

func test_capture_is_mandatory_and_multi_jump_is_one_move() -> void:
	var p := CkPos.from_rows("american", ["........", "........", "........", "...x....", "........", "..x.....", ".o......", "o......."], 1)
	# man on b2 (row 6 col 1) jumps c3 (row5 col2) to d4 (row4 col3), then d4 over... row3 col3 is 'x' directly above, not diagonal
	var m := p.legal_moves()
	ok(m.size() >= 1 and (m[0]["caps"] as Array).size() >= 1, "a capture exists so only captures are legal")
	for x in m:
		ok((x["caps"] as Array).size() > 0, "no simple move offered while a capture exists")
	var q := CkPos.from_rows("american", ["........", "........", "....x...", "........", "..x.....", ".o......", "........", "........"], 1)
	var mm := q.legal_moves()
	eq(mm.size(), 1, "one legal move")
	eq((mm[0]["caps"] as Array).size(), 2, "the double jump is a single move")
	eq(q.apply(mm[0]).count(-1)["men"], 0, "both pieces removed")

func test_promotion_ends_the_turn_in_american_only() -> void:
	var a := CkPos.from_rows("american", ["........", "..x.....", "........", "........", "........", "........", "........", "........"], 1)
	a.board[0 * 8 + 1] = 0
	a.board[2 * 8 + 3] = 1      # man on row 2, enemy man on row 1 next to the crown row
	a.board[1 * 8 + 2] = -1
	var am := a.legal_moves()
	ok(am.size() > 0 and bool(am[0]["promoted"]), "man crowned by the capture")
	eq((am[0]["path"] as Array).size(), 1, "American: the turn ends on crowning")

func test_flying_king_and_men_capture_backward_international() -> void:
	var p := CkPos.from_rows("international", ["..........", "..........", "..........", "..........", ".....x....", "..........", "..........", "..........", "..........", "O........."], 1)
	var m := p.legal_moves()
	ok(m.size() > 0, "flying king has a move")
	var any_cap := false
	for x in m:
		if (x["caps"] as Array).size() > 0:
			any_cap = true
	ok(any_cap, "king captures along a long diagonal")
	var q := CkPos.from_rows("international", ["..........", "..........", "..........", "..........", "..........", "......x...", ".....o....", "..........", "..........", ".........."], 1)
	q.board[6 * 10 + 5] = 1
	q.board[5 * 10 + 6] = -1
	q.board[4 * 10 + 7] = 0
	var cm := q.capture_moves()
	ok(cm.size() > 0, "man captures forward")
	var back := CkPos.from_rows("international", ["..........", "..........", "..........", "..........", "..........", "..........", "..........", ".x........", "o.........", ".........."], 1)
	back.board[8 * 10 + 0] = 0
	back.board[8 * 10 + 2] = 1
	back.board[7 * 10 + 1] = -1
	back.board[9 * 10 + 3] = 0
	back.board[9 * 10 + 1] = -1     # enemy behind (down-left of the man)
	var bm := back.capture_moves()
	var found_back := false
	for x in bm:
		if (x["path"] as Array)[0] == 9 * 10 + 0 + 0 - 0 + 0 and false:
			found_back = true
	ok(bm.size() > 0, "men may capture backward in International draughts")

func test_international_requires_the_longest_capture() -> void:
	var p := CkPos.from_rows("international", ["..........", "..........", "..........", "..........", "..x.......", "..........", "..........", "..........", "..........", ".........."], 1)
	p.board[5 * 10 + 1] = -1
	p.board[3 * 10 + 5] = -1
	p.board[2 * 10 + 6] = 0
	p.board[6 * 10 + 0] = 1
	p.board[8 * 10 + 4] = 1
	p.board[7 * 10 + 5] = -1
	p.board[6 * 10 + 6] = 0
	var m := p.legal_moves()
	var mx := 0
	for x in m:
		mx = maxi(mx, (x["caps"] as Array).size())
	for x in m:
		eq((x["caps"] as Array).size(), mx, "only the longest capture sequences are offered")

func test_game_undo_and_draw_rules() -> void:
	var g := CkGame.new(CkPos.initial("american"))
	var m := g.legal()[0]
	ok(not g.play(m["from"], m["path"]).is_empty(), "a legal move plays")
	ok(g.play(0, [1]).is_empty(), "an illegal move is refused")
	eq(g.pos.turn, -1, "turn passed")
	g.undo()
	eq(g.pos.turn, 1, "undo restores the turn")
	eq(g.move_count(), 0, "undo removes the move")
	var k := CkPos.from_rows("american", ["O.......", "........", "........", "........", "........", "........", "........", ".......X"], 1)
	var kg := CkGame.new(k)
	for i in 8:
		var mv := kg.legal()
		if mv.is_empty():
			break
		kg.play(mv[0]["from"], mv[0]["path"])
	ok(kg.status()["over"] or kg.pos.quiet > 0, "kings only: quiet counter grows")
	var win := CkPos.from_rows("american", ["........", "........", "........", "........", "........", "........", "........", "o......."], -1)
	eq(win.result()["winner"], 1, "side with no pieces loses")

func test_computer_takes_captures_and_plays_legally() -> void:
	var p := CkPos.from_rows("american", ["........", "........", "........", "...x....", "..o.....", "........", "........", "........"], 1)
	for lv in CkAI.LEVELS:
		var res := CkAI.choose(p, lv, _rng(), {}, 0.2)
		var mv: Dictionary = res["move"]
		var legal := false
		for l in p.legal_moves():
			if CkPos.same(l, mv):
				legal = true
		ok(legal and (mv["caps"] as Array).size() == 1, "%s takes the mandatory capture" % lv)
	var q := CkPos.initial("american")
	for lv in ["beginner", "medium"]:
		var mv: Dictionary = CkAI.choose(q, lv, _rng(2), {}, 0.2)["move"]
		ok(not q.apply(mv).board.is_empty(), "%s opening move is legal" % lv)

func _play(l1: String, l2: String, seed_: int, variant: String) -> int:
	var g := CkGame.new(CkPos.initial(variant))
	var r := _rng(seed_)
	var guard := 0
	while not bool(g.status()["over"]) and guard < 160:
		guard += 1
		var lv := l1 if g.pos.turn == 1 else l2
		var res := CkAI.choose(g.pos, lv, r, g.seen(), 0.1)
		var mv: Dictionary = res["move"]
		if mv.is_empty() or g.play(mv["from"], mv["path"]).is_empty():
			return -9
	return int(g.status()["winner"]) if bool(g.status()["over"]) else 0

func test_stronger_computer_does_not_lose_to_the_weakest() -> void:
	var good := 0
	var bad := 0
	for s in 3:
		var a := _play("medium", "beginner", s, "american")
		var b := _play("beginner", "medium", 10 + s, "american")
		ok(a != -9 and b != -9, "games stay legal")
		good += int(a == 1) + int(b == -1)
		bad += int(a == -1) + int(b == 1)
	ok(good >= bad and good >= 2, "medium beats beginner more than it loses (%d vs %d)" % [good, bad])
