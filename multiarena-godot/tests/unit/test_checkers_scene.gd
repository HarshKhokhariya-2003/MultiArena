extends TestCase
## Checkers scene: select, move, mandatory capture, multi-jump by taps, computer reply, undo.

func _boot(extra: Dictionary = {}) -> Control:
	var a := {"game": "checkers", "mode": "ai", "difficulty": "easy", "points": 7, "rounds": 1, "variant": "american", "strength": "beginner", "side": "first", "theme": "classicWood", "pieces": "wooden", "undo": "on", "hints": "off", "practice": "off"}
	a.merge(extra, true)
	Router.args = a
	tree.root.size = Vector2i(1080, 2409)
	var g: Control = load("res://games/checkers/checkers_game.tscn").instantiate()
	tree.root.add_child(g)
	await wait_ms(60)
	return g

func _t(g: Control, sq: int) -> void:
	g.call("_tap", g.call("_center", sq))

func test_select_and_move_then_computer_replies() -> void:
	var g: Control = await _boot()
	await wait_ms(3600)
	var game: CkGame = g.get("game")
	var m: Dictionary = game.legal()[0]
	_t(g, m["from"])
	eq(int(g.get("sel")), m["from"], "piece selected")
	ok((g.get("targets") as Array).has((m["path"] as Array)[0]), "its target is highlighted")
	_t(g, (m["path"] as Array)[0])
	eq(game.move_count(), 1, "the move was played")
	await wait_ms(1800)
	ok(game.move_count() >= 2, "the computer replied")
	g.queue_free()
	await wait_ms(30)

func test_tapping_an_immovable_square_does_nothing() -> void:
	var g: Control = await _boot()
	await wait_ms(3600)
	var game: CkGame = g.get("game")
	_t(g, 0)
	eq(int(g.get("sel")), -1, "nothing selected on an empty or locked square")
	eq(game.move_count(), 0, "no move")
	g.queue_free()
	await wait_ms(30)

func test_multi_jump_needs_each_landing_tap() -> void:
	var g: Control = await _boot({"side": "first"})
	await wait_ms(3600)
	var game: CkGame = g.get("game")
	var p := CkPos.from_rows("american", ["........", "........", "....x...", "........", "..x.....", ".o......", "........", "........"], 1)
	game.start = p
	game.pos = p
	game.counts = {p.key(): 1}
	g.call("_begin_turn")
	var cap: Dictionary = game.legal()[0]
	eq((cap["caps"] as Array).size(), 2, "a double jump is available")
	_t(g, cap["from"])
	_t(g, (cap["path"] as Array)[0])
	eq(game.move_count(), 0, "half a jump does not end the move")
	_t(g, (cap["path"] as Array)[1])
	eq(game.move_count(), 1, "the second landing completes it")
	eq(int(game.pos.count(-1)["men"]), 0, "both pieces were taken")
	g.queue_free()
	await wait_ms(30)

func test_undo_takes_back_both_plies() -> void:
	var g: Control = await _boot()
	await wait_ms(3600)
	var game: CkGame = g.get("game")
	var m: Dictionary = game.legal()[0]
	_t(g, m["from"])
	_t(g, (m["path"] as Array)[0])
	await wait_ms(2000)
	ok(game.move_count() >= 2, "computer replied")
	g.call("_undo_pressed")
	eq(game.move_count(), 0, "undo restores the starting position")
	eq(game.pos.turn, 1, "your turn again")
	g.queue_free()
	await wait_ms(30)

func test_resignation_ends_the_match_and_shows_the_result() -> void:
	var g: Control = await _boot({"mode": "local"})
	await wait_ms(3600)
	g.set("_resign_armed", 3.0)
	g.call("_resign_pressed")
	await wait_ms(2600)
	var life: MatchLifecycle = g.get("life")
	eq(life.state, MatchLifecycle.State.MATCH_COMPLETE, "the match completes after a resignation")
	eq(life.scores[0] + life.scores[1], 1, "exactly one player scored")
	ok((g.get("_results") as Control).visible, "the result overlay is shown")
	g.queue_free()
	await wait_ms(30)
