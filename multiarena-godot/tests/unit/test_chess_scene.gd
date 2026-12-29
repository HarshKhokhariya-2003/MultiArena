extends TestCase
## Chess scene: select, move, promotion chooser, computer reply, undo, clock.

func _boot(extra: Dictionary = {}) -> Control:
	var a := {"game": "chess", "mode": "ai", "difficulty": "easy", "points": 7, "rounds": 1, "strength": "beginner", "side": "white", "clock": "none", "theme": "walnut", "pieces": "staunton", "undo": "on", "hints": "off", "practice": "off"}
	a.merge(extra, true)
	Router.args = a
	tree.root.size = Vector2i(1080, 2409)
	var g: Control = load("res://games/chess/chess_scene.tscn").instantiate()
	tree.root.add_child(g)
	await wait_ms(60)
	return g

func _t(g: Control, sq: int) -> void:
	g.call("_tap", g.call("_center", sq))

func test_select_move_and_computer_reply() -> void:
	var g: Control = await _boot()
	await wait_ms(3600)
	var game: ChessGame = g.get("game")
	_t(g, 52)
	eq(int(g.get("sel")), 52, "e2 pawn selected")
	eq((g.get("targets") as Array).size(), 2, "two destination squares")
	_t(g, 36)
	await wait_ms(400)
	eq(game.move_count(), 1, "e4 played")
	await wait_ms(2200)
	ok(game.move_count() >= 2, "the computer replied")
	g.queue_free()
	await wait_ms(30)

func test_promotion_chooser() -> void:
	var g: Control = await _boot()
	await wait_ms(3600)
	var game: ChessGame = g.get("game")
	var p := ChessPos.from_fen("4k3/P7/8/8/8/8/8/4K3 w - - 0 1")
	game.start = p
	game.pos = p
	game.counts = {p.key(): 1}
	g.call("_begin_turn")
	_t(g, 8)
	_t(g, 0)
	eq(str(g.get("phase")), "promo", "the chooser opens")
	var rs: Array = g.call("_promo_rects")
	g.call("_tap", (rs[3] as Rect2).get_center())
	eq(game.pos.board[0], 2, "the knight was chosen (index 3 is a knight)")
	g.queue_free()
	await wait_ms(30)

func test_undo_and_clock_flag() -> void:
	var g: Control = await _boot({"clock": "1+0"})
	await wait_ms(3600)
	var game: ChessGame = g.get("game")
	_t(g, 52)
	_t(g, 36)
	await wait_ms(2600)
	ok(game.move_count() >= 2, "both sides moved")
	g.call("_undo_pressed")
	eq(game.move_count(), 0, "undo takes back both plies")
	var clocks: Dictionary = g.get("clocks")
	ok(float(clocks[1]) < 60.0 and float(clocks[1]) > 40.0, "the clock was running (%.1f)" % float(clocks[1]))
	clocks[1] = 0.05
	await wait_ms(400)
	ok(bool(game.status()["over"]) and game.status()["reason"] == "timeout", "flag fall ends the game")
	g.queue_free()
	await wait_ms(30)
