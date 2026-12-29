extends TestCase
## Chess rules: perft counts from published positions, special moves, notation, draws.

func test_perft_start_position() -> void:
	var p := ChessPos.initial()
	eq(p.perft(1), 20, "perft 1")
	eq(p.perft(2), 400, "perft 2")
	eq(p.perft(3), 8902, "perft 3")

func test_perft_kiwipete_covers_castling_ep_and_promotion_tricks() -> void:
	var p := ChessPos.from_fen("r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1")
	eq(p.perft(1), 48, "kiwipete 1")
	eq(p.perft(2), 2039, "kiwipete 2")

func test_perft_position_three_and_five() -> void:
	var p3 := ChessPos.from_fen("8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1")
	eq(p3.perft(1), 14, "pos3 d1")
	eq(p3.perft(2), 191, "pos3 d2")
	eq(p3.perft(3), 2812, "pos3 d3")
	var p5 := ChessPos.from_fen("rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8")
	eq(p5.perft(1), 44, "pos5 d1")
	eq(p5.perft(2), 1486, "pos5 d2")

func test_san_check_mate_and_disambiguation() -> void:
	var g := ChessPos.initial()
	for mv in [[53, 45], [12, 28], [54, 38], [3, 39]]:   # f3 e5 g4 Qh4#
		var m := g.find_legal(mv[0], mv[1])
		ok(not m.is_empty(), "legal fool's mate move")
		if mv[1] == 39:
			eq(g.san(m), "Qh4#", "mate notation")
		g = g.apply(m)
	ok(g.legal_moves().is_empty() and g.in_check(), "fool's mate is checkmate")
	var d := ChessPos.from_fen("4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1")
	var castle := d.find_legal(60, 62)
	eq(d.san(castle), "O-O", "castle king side")
	var rk := d.find_legal(56, 57)
	eq(d.san(rk), "Rb1", "rook move")
	var amb := ChessPos.from_fen("4k3/8/8/8/8/8/8/R3K2R w - - 0 1")
	eq(amb.san(amb.find_legal(56, 58)), "Rc1", "no ambiguity when the other rook cannot reach")
	eq(amb.san(amb.find_legal(63, 61)), "Rf1", "rook h1 to f1 is ambiguous only if both reach")

func test_en_passant_promotion_and_castling_rights() -> void:
	var p := ChessPos.from_fen("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1")
	var m := p.find_legal(28, 19)
	ok(not m.is_empty() and m["flag"] == ChessPos.F_EP, "en passant is available")
	eq(p.apply(m).board[27], 0, "the captured pawn is removed")
	var q := ChessPos.from_fen("4k3/P7/8/8/8/8/8/4K3 w - - 0 1")
	var promos := 0
	for x in q.legal_moves():
		if x["promo"] != 0:
			promos += 1
	eq(promos, 4, "four promotion choices")
	var c := ChessPos.from_fen("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1")
	var after := c.apply(c.find_legal(60, 61))
	eq(after.castling & (ChessPos.CWK | ChessPos.CWQ), 0, "king move drops both white rights")
	var no_through := ChessPos.from_fen("4k3/8/8/8/8/8/5r2/R3K2R w KQ - 0 1")
	ok(no_through.find_legal(60, 62).is_empty(), "cannot castle through an attacked square")

func test_draw_helpers() -> void:
	ok(ChessPos.from_fen("4k3/8/8/8/8/8/8/4K3 w - - 0 1").insufficient(), "K v K")
	ok(ChessPos.from_fen("4k3/8/8/8/8/8/8/4KB2 w - - 0 1").insufficient(), "K+B v K")
	ok(not ChessPos.from_fen("4k3/8/8/8/8/8/P7/4K3 w - - 0 1").insufficient(), "a pawn is enough")
	var stale := ChessPos.from_fen("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1")
	ok(stale.legal_moves().is_empty() and not stale.in_check(), "stalemate")
	ok(not ChessPos.from_fen("4k3/8/8/8/8/8/8/4KB2 w - - 0 1").can_mate(-1), "a bare king cannot mate")
