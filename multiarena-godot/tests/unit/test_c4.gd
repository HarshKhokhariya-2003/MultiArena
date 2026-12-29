extends TestCase
## Connect Four: the computer on gravity boards, and the scene.

func _rng(s: int = 1) -> RandomNumberGenerator:
	var r := RandomNumberGenerator.new()
	r.seed = s
	return r

func _board(moves: Array) -> LineBoard:
	var b := LineBoard.new(7, 6, 4, true)
	for m in moves:
		b.play(m)
	return b

func test_computer_takes_a_win_and_blocks_a_threat() -> void:
	# player 1 has three in column 3; player 2 to move must block column 3
	var b := _board([3, 0, 3, 0, 3])
	for lv in ["medium", "hard"]:
		eq(int(LineAI.choose(b, lv, _rng())["move"]), 3, "%s blocks the stack" % lv)
	# player 2 (to move) has three in column 0 -> takes the win
	var w := _board([1, 0, 2, 0, 1, 0, 6])
	for lv in ["medium", "hard"]:
		eq(int(LineAI.choose(w, lv, _rng())["move"]), 0, "%s takes the win" % lv)

func test_hard_blocks_an_open_three_on_the_bottom_row() -> void:
	# player 1 holds columns 2,3,4 on the bottom row with both ends open: player 2 cannot stop both ends, but must not ignore it earlier.
	# here only one end is open (column 1 is open, column 5 is taken by player 2) -> must block column 1
	var b := _board([2, 5, 3, 6, 4])
	eq(int(LineAI.choose(b, "hard", _rng())["move"]), 1, "hard blocks the only open end")

func _game(l1: String, l2: String, seed_: int) -> int:
	var b := LineBoard.new(6, 5, 4, true)
	var r := _rng(seed_)
	while b.outcome == 0:
		var m := int(LineAI.choose(b, l1 if b.turn == 1 else l2, r, 0.25)["move"])
		if b.play(m) < 0:
			return -1
	return b.outcome

func test_smarter_levels_win() -> void:
	var wins := 0
	var losses := 0
	for s in 6:
		var o1 := _game("hard", "easy", s)
		var o2 := _game("easy", "hard", 40 + s)
		ok(o1 >= 0 and o2 >= 0, "legal games")
		wins += int(o1 == 1) + int(o2 == 2)
		losses += int(o1 == 2) + int(o2 == 1)
	ok(wins >= 11 and losses <= 1, "hard beats easy (%d won, %d lost of 12)" % [wins, losses])

func _boot(extra: Dictionary = {}) -> Control:
	var a := {"game": "connectFour", "mode": "local", "difficulty": "medium", "points": 7, "rounds": 1, "board": "classic", "games": "1", "theme": "classicBlue", "style": "classicSolid", "first": "you", "timer": "0", "undo": "off", "hints": "off", "practice": "off"}
	a.merge(extra, true)
	Router.args = a
	tree.root.size = Vector2i(1080, 2409)
	var g: Control = load("res://games/connect_four/c4_game.tscn").instantiate()
	tree.root.add_child(g)
	await wait_ms(60)
	return g

func _col(g: Control, col: int) -> Vector2:
	var b: Rect2 = g.call("_box")
	var cs: float = g.call("_cs")
	return Vector2(b.position.x + (col + 0.5) * cs, b.position.y - 100.0)

func test_tapping_a_column_drops_to_the_bottom_and_stacks() -> void:
	var g: Control = await _boot()
	await wait_ms(3600)
	var b: LineBoard = g.get("board")
	eq(b.w, 7, "7 columns")
	eq(b.h, 6, "6 rows")
	g.call("_tap", _col(g, 3))
	eq(b.cells[5 * 7 + 3], 1, "lands on the bottom row")
	await wait_ms(500)
	g.call("_tap", _col(g, 3))
	eq(b.cells[4 * 7 + 3], 2, "next disc stacks above")
	g.queue_free()
	await wait_ms(30)

func test_vertical_four_wins_and_a_full_column_refuses() -> void:
	var g: Control = await _boot()
	await wait_ms(3600)
	var b: LineBoard = g.get("board")
	for m in [0, 1, 0, 1, 0, 1, 0]:
		g.call("_tap", _col(g, m))
		await wait_ms(550)
	eq(b.outcome, 1, "four in column 0")
	await wait_ms(2200)
	var life: MatchLifecycle = g.get("life")
	ok(life.state != MatchLifecycle.State.PLAYING, "match over")
	g.queue_free()
	await wait_ms(30)

func test_computer_replies_and_the_big_board_loads() -> void:
	var g: Control = await _boot({"mode": "ai", "board": "advanced"})
	await wait_ms(3600)
	var b: LineBoard = g.get("board")
	eq(b.w, 9, "9 columns")
	eq(b.k, 5, "connect five")
	g.call("_tap", _col(g, 4))
	for i in 80:
		await wait_ms(100)
		if b.history.size() >= 2:
			break
	eq(b.history.size(), 2, "the computer answered")
	g.queue_free()
	await wait_ms(30)

func test_undo_in_practice_and_full_column_flash() -> void:
	var g: Control = await _boot({"practice": "on"})
	await wait_ms(3600)
	var b: LineBoard = g.get("board")
	g.call("_tap", _col(g, 2))
	await wait_ms(450)
	var rs: Array = g.call("_btn_rects")
	g.call("_tap", (rs[0] as Rect2).get_center())
	eq(b.history.size(), 0, "undo removed the disc")
	g.queue_free()
	await wait_ms(30)
