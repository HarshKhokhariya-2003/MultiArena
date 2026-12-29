extends TestCase
## Dots and Boxes scene: boots, draws lines by touch position, claims boxes, computer replies, game ends.

func _boot(extra: Dictionary = {}) -> Control:
	var a := {"game": "dotsAndBoxes", "mode": "ai", "difficulty": "medium", "points": 7, "rounds": 1, "boxes": "3", "games": "1", "theme": "paper", "first": "you"}
	a.merge(extra, true)
	Router.args = a
	tree.root.size = Vector2i(1080, 2409)
	var g: Control = load("res://games/dots_boxes/dots_game.tscn").instantiate()
	tree.root.add_child(g)
	await wait_ms(60)
	return g

func _mid(g: Control, e: int) -> Vector2:
	var p: Array = g.call("_edge_pts", e)
	return (p[0] + p[1]) * 0.5

func test_scene_boots_with_an_empty_board() -> void:
	var g: Control = await _boot()
	var b: DotsBoard = g.get("board")
	eq(b.n, 3, "three by three")
	eq(b.edges, 0, "no lines yet")
	ok(float(g.get("_cell")) > 150.0, "the board fills the screen")
	g.queue_free()
	await wait_ms(30)

func test_nearest_edge_picks_the_line_under_the_finger() -> void:
	var g: Control = await _boot()
	var b: DotsBoard = g.get("board")
	for e in [0, 5, 13, 20]:
		var hit: int = g.call("_nearest_edge", _mid(g, e) + Vector2(6, 5))
		eq(hit, e, "finger near the middle of line %d picks it" % e)
	ok(int(g.call("_nearest_edge", Vector2(10, 2300))) == -1, "a touch far from the board picks nothing")
	ok(b != null, "")
	g.queue_free()
	await wait_ms(30)

func test_drawing_lines_claims_a_box_and_keeps_the_turn() -> void:
	var g: Control = await _boot({"mode": "local"})
	await wait_ms(3600)
	var b: DotsBoard = g.get("board")
	var es := b.box_edges(0)
	g.call("_draw_edge", es[0])
	await wait_ms(400)
	g.call("_draw_edge", es[1])
	await wait_ms(400)
	g.call("_draw_edge", es[2])
	await wait_ms(400)
	var who := b.current
	g.call("_draw_edge", es[3])
	b = g.get("board")
	eq(b.owner[0], who, "the player who closed the box owns it")
	eq(b.current, who, "and goes again")
	eq(b.scores[who], 1, "score is one")
	g.queue_free()
	await wait_ms(30)

func test_computer_answers_a_human_line() -> void:
	var g: Control = await _boot()
	await wait_ms(3600)
	g.call("_draw_edge", 0)
	var b: DotsBoard = g.get("board")
	var after_human := b.free_edges().size()
	var replied := false
	for i in 40:
		await wait_ms(100)
		if (g.get("board") as DotsBoard).free_edges().size() < after_human:
			replied = true
			break
	ok(replied, "the computer drew a line")
	g.queue_free()
	await wait_ms(30)

func test_a_whole_game_finishes_and_ends_the_match() -> void:
	var g: Control = await _boot({"mode": "local"})
	await wait_ms(3600)
	var b: DotsBoard = g.get("board")
	var r := RandomNumberGenerator.new()
	r.seed = 4
	var guard := 0
	while not b.is_full() and guard < 60:
		var free := b.free_edges()
		g.call("_draw_edge", free[r.randi() % free.size()])
		guard += 1
		await wait_ms(10)
	ok(b.is_full(), "all lines drawn")
	eq(b.scores[0] + b.scores[1], 9, "all nine boxes claimed")
	await wait_ms(4200)
	var life: MatchLifecycle = g.get("life")
	ok(life.state != MatchLifecycle.State.PLAYING or b.winner() == -1, "the match moved on after the last box")
	g.queue_free()
	await wait_ms(30)
