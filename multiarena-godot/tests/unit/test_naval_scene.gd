extends TestCase
## Naval Battle scene: placement by touch, firing, the computer's reply, the end of a battle.

func _boot(extra: Dictionary = {}) -> Control:
	var a := {"game": "navalBattle", "mode": "ai", "difficulty": "medium", "points": 7, "rounds": 1, "board": "10", "fleet": "quick", "games": "1", "theme": "ocean", "afterhit": "pass"}
	a.merge(extra, true)
	Router.args = a
	tree.root.size = Vector2i(1080, 2409)
	var g: Control = load("res://games/naval_battle/naval_game.tscn").instantiate()
	tree.root.add_child(g)
	await wait_ms(60)
	return g

func test_boots_into_placement_with_a_legal_fleet() -> void:
	var g: Control = await _boot()
	eq(str(g.get("phase")), "place", "placement first")
	var boards: Array = g.get("boards")
	var b0: NavalBoard = boards[0]
	ok(b0.all_placed(), "the fleet starts placed")
	for i in b0.ships.size():
		ok(b0.fits(i), "ship %d fits" % i)
	g.queue_free()
	await wait_ms(30)

func test_dragging_and_turning_a_ship() -> void:
	var g: Control = await _boot()
	var b: NavalBoard = (g.get("boards") as Array)[0]
	# put the destroyer somewhere known and free
	b.place(2, 0, 0, true)
	for i in [0, 1]:
		b.place(i, 0, 3 + i * 2, true)
	var o: Vector2 = g.call("_origin", "place")
	var cs: float = g.call("_cs", "place")
	var start := o + Vector2(0.5, 0.5) * cs
	g.call("_finger", "down", start)
	g.call("_finger", "move", o + Vector2(4.5, 6.5) * cs)
	g.call("_finger", "up", o + Vector2(4.5, 6.5) * cs)
	eq(int(b.ships[2]["x"]), 4, "moved to column 4")
	eq(int(b.ships[2]["y"]), 6, "moved to row 6")
	# tap to turn
	var tap := o + Vector2(4.5, 6.5) * cs
	g.call("_finger", "down", tap)
	g.call("_finger", "up", tap)
	ok(not bool(b.ships[2]["horiz"]), "a tap turns the ship")
	ok(b.fits(2), "and it still fits")
	# dropping on another ship is refused
	var other: Dictionary = b.ships[0]
	var ox := int(other["x"])
	var oy := int(other["y"])
	g.call("_finger", "down", o + Vector2(4.5, 6.5) * cs)
	g.call("_finger", "move", o + Vector2(ox + 0.5, oy + 0.5) * cs)
	g.call("_finger", "up", o + Vector2(ox + 0.5, oy + 0.5) * cs)
	ok(b.fits(2), "an illegal drop is put back")
	g.queue_free()
	await wait_ms(30)

func test_firing_and_the_computer_replies() -> void:
	var g: Control = await _boot()
	await wait_ms(3600)
	g.call("_ready_pressed")
	eq(str(g.get("phase")), "aim", "the human aims first")
	var enemy: NavalBoard = (g.get("boards") as Array)[1]
	var tcs: float = g.call("_cs", "target")
	var to: Vector2 = g.call("_origin", "target")
	g.call("_finger", "down", to + Vector2(0.5, 0.5) * tcs)
	ok(int(g.get("cross")) == 0, "touching a square aims at it")
	var fr: Rect2 = g.call("_fire_rect")
	g.call("_finger", "up", fr.get_center())
	eq(str(g.get("phase")), "fire", "firing starts the shot")
	ok(enemy.shots[0] != NavalBoard.UNKNOWN, "the square was shot")
	var mine: NavalBoard = (g.get("boards") as Array)[0]
	var before := mine.shots_fired()
	for i in 60:
		await wait_ms(100)
		if mine.shots_fired() > before:
			break
	ok(mine.shots_fired() > before, "the computer fired back")
	g.queue_free()
	await wait_ms(30)

func test_sinking_the_last_ship_ends_the_battle() -> void:
	var g: Control = await _boot()
	await wait_ms(3600)
	g.call("_ready_pressed")
	var enemy: NavalBoard = (g.get("boards") as Array)[1]
	var cells: Array[int] = []
	for s in enemy.ships:
		cells.append_array(enemy.ship_cells(s))
	for k in cells.size():
		g.set("cur", 0)
		g.set("phase", "aim")
		g.call("_fire", cells[k])
		g.call("_resolve_fire")
		if enemy.all_sunk():
			break
	ok(enemy.all_sunk(), "the enemy fleet is gone")
	eq(int((g.get("game_wins") as Array)[0]), 1, "a battle won")
	await wait_ms(2800)
	var life: MatchLifecycle = g.get("life")
	ok(life.state != MatchLifecycle.State.PLAYING, "the match ended")
	g.queue_free()
	await wait_ms(30)

func test_local_play_hides_boards_between_turns() -> void:
	var g: Control = await _boot({"mode": "local"})
	await wait_ms(3600)
	eq(str(g.get("phase")), "pass", "starts with a hand-over screen")
	g.call("_pass_done")
	eq(str(g.get("phase")), "place", "player one places")
	g.call("_ready_pressed")
	eq(str(g.get("phase")), "pass", "then hands the device over")
	g.call("_pass_done")
	g.call("_ready_pressed")
	eq(str(g.get("phase")), "pass", "battle starts behind a hand-over screen")
	g.call("_pass_done")
	eq(str(g.get("phase")), "aim", "player one aims")
	g.call("_fire", 0)
	g.call("_resolve_fire")
	await wait_ms(1300)
	eq(str(g.get("phase")), "pass", "after a turn the device is passed")
	g.queue_free()
	await wait_ms(30)
