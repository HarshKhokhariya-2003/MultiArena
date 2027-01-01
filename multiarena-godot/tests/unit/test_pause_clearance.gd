extends TestCase
## The top player's mirrored controls must not sit under the pause button (top-left) in local two-player games.

func _boot(id: String) -> Control:
	Router.args = {"game": id, "mode": "local", "difficulty": "medium", "points": 3, "rounds": 1}
	tree.root.size = Vector2i(1080, 2409)
	var g: Control = load(str(Games.by_id[id]["scene"])).instantiate()
	tree.root.add_child(g)
	await wait_ms(80)
	return g

func _pause_rect(g: Control) -> Rect2:
	var b: Control = g.get("_pause_btn")
	return Rect2(b.position, b.custom_minimum_size)

func _hits(circles: Array, pr: Rect2) -> int:
	var n := 0
	for c in circles:
		var p: Vector2 = c[0]
		var r: float = c[1]
		var cl := Vector2(clampf(p.x, pr.position.x, pr.end.x), clampf(p.y, pr.position.y, pr.end.y))
		if cl.distance_to(p) < r:
			n += 1
	return n

func test_racing_top_controls_clear_of_pause_and_each_other() -> void:
	var g: Control = await _boot("racingCars")
	var cs: Array = g.get("_btn_c")[1]
	var rs: Array = g.get("_btn_r")[1]
	var circles: Array = []
	for k in cs.size():
		if float(rs[k]) > 0.0:
			circles.append([cs[k], float(rs[k]) * (0.8 if k == 2 else 1.0)])
	eq(_hits(circles, _pause_rect(g)), 0, "no racing control under the pause button")
	for i in circles.size():
		for j in range(i + 1, circles.size()):
			var d: float = (circles[i][0] as Vector2).distance_to(circles[j][0])
			ok(d >= float(circles[i][1]) + float(circles[j][1]) - 1.0, "racing buttons %d and %d do not overlap" % [i, j])
	g.queue_free()
	await wait_ms(30)

func test_snake_sword_sumo_top_controls_clear_of_pause() -> void:
	var g: Control = await _boot("snakeBattle")
	eq(_hits([[(g.get("_boost_btn") as Array)[1], 110.0]], _pause_rect(g)), 0, "snake boost clear of pause")
	g.queue_free()
	await wait_ms(30)
	g = await _boot("swordDuel")
	var b: Array = g.get("_btn")[1]
	eq(_hits([[b[1], 70.0], [b[2], 70.0]], _pause_rect(g)), 0, "sword parry/dodge clear of pause")
	g.queue_free()
	await wait_ms(30)
	g = await _boot("sumoBattle")
	eq(_hits([[(g.get("_guard_btn") as Array)[1], 80.0]], _pause_rect(g)), 0, "sumo guard clear of pause")
	var gap: float = ((g.get("_guard_btn") as Array)[1] as Vector2).distance_to((g.get("_charge_btn") as Array)[1])
	ok(gap >= 160.0, "sumo guard and charge do not overlap (%.0f)" % gap)
	g.queue_free()
	await wait_ms(30)
