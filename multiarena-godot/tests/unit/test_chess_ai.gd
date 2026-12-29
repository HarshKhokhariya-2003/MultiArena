extends TestCase
## Chess game rules and the computer.

func _rng(s: int = 1) -> RandomNumberGenerator:
	var r := RandomNumberGenerator.new()
	r.seed = s
	return r

func test_computer_finds_mate_in_one_and_avoids_hanging_the_queen() -> void:
	var p := ChessPos.from_fen("6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1")
	for lv in ["medium", "hard"]:
		var m: Dictionary = ChessAI.choose(p, lv, _rng(), 0.4)["move"]
		eq(ChessPos.sq_name(m["to"]), "a8", "%s plays Ra8#" % lv)
	var q := ChessPos.from_fen("4k3/8/8/3q4/8/8/8/3QK3 w - - 0 1")
	var qm: Dictionary = ChessAI.choose(q, "hard", _rng(), 0.4)["move"]
	eq(ChessPos.sq_name(qm["to"]), "d5", "takes the undefended queen")

func test_every_level_plays_a_legal_move() -> void:
	var p := ChessPos.initial()
	for lv in ChessAI.LEVELS:
		var res := ChessAI.choose(p, lv, _rng(3), 0.1)
		var legal := false
		for l in p.legal_moves():
			if ChessPos.same(l, res["move"]):
				legal = true
		ok(legal, "%s move is legal" % lv)

func test_game_undo_resign_timeout_and_repetition() -> void:
	var g := ChessGame.new()
	ok(not g.play(52, 36).is_empty(), "e4")
	ok(g.play(52, 36).is_empty(), "the same move again is refused")
	eq(g.plies[0]["san"], "e4", "SAN stored")
	g.undo()
	eq(g.pos.turn, 1, "undo restores the turn")
	var t := ChessGame.new(ChessPos.from_fen("4k3/8/8/8/8/8/8/4K2R w - - 0 1"))
	t.timeout(-1)
	eq(t.status()["winner"], 1, "black flags and white can mate: white wins")
	var d := ChessGame.new(ChessPos.from_fen("4k3/8/8/8/8/8/8/4K3 w - - 0 1"))
	ok(bool(d.status()["over"]) and d.status()["winner"] == 0, "bare kings are drawn at once")
	var r := ChessGame.new()
	for i in 2:
		r.play(62, 45)
		r.play(6, 21)
		r.play(45, 62)
		r.play(21, 6)
	eq(r.repetitions(), 3, "position seen three times")
	eq(r.claimable(), "threefold", "threefold can be claimed")
	ok(r.claim_draw() and r.status()["winner"] == 0, "claiming ends the game as a draw")
	var s := ChessGame.new()
	s.resign(1)
	eq(s.status()["winner"], -1, "resigning loses")

func _play(l1: String, l2: String, seed_: int) -> int:
	var g := ChessGame.new()
	var r := _rng(seed_)
	var guard := 0
	while not bool(g.status()["over"]) and guard < 120:
		guard += 1
		var res := ChessAI.choose(g.pos, l1 if g.pos.turn == 1 else l2, r, 0.08)
		var m: Dictionary = res["move"]
		if m.is_empty() or g.play(m["from"], m["to"], m["promo"]).is_empty():
			return -9
	return int(g.status()["winner"]) if bool(g.status()["over"]) else 0

func test_stronger_computer_beats_the_weakest() -> void:
	var good := 0
	var bad := 0
	for s in 2:
		var a := _play("hard", "beginner", s)
		var b := _play("beginner", "hard", 20 + s)
		ok(a != -9 and b != -9, "games stay legal")
		good += int(a == 1) + int(b == -1)
		bad += int(a == -1) + int(b == 1)
	ok(good >= bad, "hard does not lose more than it wins against beginner (%d vs %d)" % [good, bad])
