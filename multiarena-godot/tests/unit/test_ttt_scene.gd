extends TestCase
## Tic Tac Toe scene: tapping, the computer's reply, a win, undo and the turn timer.

func _boot(extra: Dictionary = {}) -> Control:
	var a := {"game": "ticTacToe", "mode": "ai", "difficulty": "medium", "points": 7, "rounds": 1, "board": "classic", "games": "1", "theme": "arcadeFlat", "style": "classic", "first": "you", "timer": "0", "undo": "off", "hints": "off", "practice": "off"}
	a.merge(extra, true)
	Router.args = a
	tree.root.size = Vector2i(1080, 2409)
	var g: Control = load("res://games/tic_tac_toe/ttt_game.tscn").instantiate()
	tree.root.add_child(g)
	await wait_ms(60)
	return g

func _tap(g: Control, cell: int) -> void:
	g.call("_tap", g.call("_center", cell))

func test_tap_places_a_mark_and_the_computer_replies() -> void:
	var g: Control = await _boot()
	await wait_ms(3600)
	var b: LineBoard = g.get("board")
	_tap(g, 4)
	eq(b.cells[4], 1, "player 1 mark in the centre")
	for i in 80:
		await wait_ms(100)
		if b.history.size() >= 2:
			break
	eq(b.history.size(), 2, "the computer answered")
	eq(b.turn, 1, "back to the human")
	g.queue_free()
	await wait_ms(30)

func test_taking_an_occupied_square_is_refused() -> void:
	var g: Control = await _boot({"mode": "local"})
	await wait_ms(3600)
	var b: LineBoard = g.get("board")
	_tap(g, 0)
	await wait_ms(400)
	_tap(g, 0)
	eq(b.history.size(), 1, "second tap on the same square ignored")
	g.queue_free()
	await wait_ms(30)

func test_winning_ends_the_match() -> void:
	var g: Control = await _boot({"mode": "local"})
	await wait_ms(3600)
	var b: LineBoard = g.get("board")
	for m in [0, 3, 1, 4, 2]:
		_tap(g, m)
		await wait_ms(350)
	eq(b.outcome, 1, "player 1 wins the top row")
	eq(int((g.get("game_wins") as Array)[0]), 1, "a game recorded")
	await wait_ms(2200)
	var life: MatchLifecycle = g.get("life")
	ok(life.state != MatchLifecycle.State.PLAYING, "match over")
	g.queue_free()
	await wait_ms(30)

func test_practice_undo_and_redo() -> void:
	var g: Control = await _boot({"mode": "local", "practice": "on"})
	await wait_ms(3600)
	var b: LineBoard = g.get("board")
	_tap(g, 0)
	await wait_ms(350)
	_tap(g, 4)
	await wait_ms(350)
	var rs: Array = g.call("_btn_rects")
	g.call("_tap", (rs[0] as Rect2).get_center())
	eq(b.history.size(), 1, "undo took one move back")
	g.call("_tap", (rs[2] as Rect2).get_center())
	await wait_ms(350)
	eq(b.history.size(), 2, "redo put it back")
	g.queue_free()
	await wait_ms(30)

func test_two_player_undo_needs_the_other_players_consent() -> void:
	var g: Control = await _boot({"mode": "local", "undo": "on"})
	await wait_ms(3600)
	var b: LineBoard = g.get("board")
	_tap(g, 0)
	await wait_ms(350)
	var rs: Array = g.call("_btn_rects")
	g.call("_tap", (rs[0] as Rect2).get_center())
	eq(b.history.size(), 1, "nothing happens until the rival agrees")
	var pr: Array = g.call("_prompt_rects")
	g.call("_tap", (pr[1] as Rect2).get_center())
	eq(b.history.size(), 1, "refused")
	g.call("_tap", (rs[0] as Rect2).get_center())
	g.call("_tap", (pr[0] as Rect2).get_center())
	eq(b.history.size(), 0, "allowed")
	g.queue_free()
	await wait_ms(30)

func test_turn_timer_plays_a_random_move() -> void:
	var g: Control = await _boot({"mode": "local", "timer": "10"})
	await wait_ms(3600)
	var b: LineBoard = g.get("board")
	g.set("_turn_left", 0.05)
	await wait_ms(300)
	eq(b.history.size(), 1, "a move was made when time ran out")
	eq(int(((g.get("stats") as Array)[0] as Dictionary)["timeouts"]), 1, "counted as a timeout")
	g.queue_free()
	await wait_ms(30)
