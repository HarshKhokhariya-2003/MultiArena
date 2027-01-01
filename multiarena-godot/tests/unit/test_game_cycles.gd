extends TestCase
## Repeated launches of the heavier game scenes: after a warm-up (textures and caches are kept on purpose) opening and
## closing each game several more times must not grow the object, node or orphan counts.

const GAMES := ["racingCars", "miniGolf", "airHockey", "spinnerBattle", "penaltyShootout", "snakeBattle", "swordDuel", "sumoBattle"]

func _launch_and_close(id: String) -> void:
	Router.args = {"game": id, "mode": "ai", "difficulty": "medium", "points": 3, "rounds": 1}
	tree.root.size = Vector2i(1080, 2409)
	var g: Control = load(str(Games.by_id[id]["scene"])).instantiate()
	tree.root.add_child(g)
	await wait_ms(700)
	g.queue_free()
	await wait_ms(80)

func test_repeated_launches_do_not_leak() -> void:
	for id in GAMES:
		await _launch_and_close(id)  # warm-up
	var objs := int(Performance.get_monitor(Performance.OBJECT_COUNT))
	var nodes := int(Performance.get_monitor(Performance.OBJECT_NODE_COUNT))
	var orph := int(Performance.get_monitor(Performance.OBJECT_ORPHAN_NODE_COUNT))
	for round in 3:
		for id in GAMES:
			await _launch_and_close(id)
	await wait_ms(200)
	var d_objs := int(Performance.get_monitor(Performance.OBJECT_COUNT)) - objs
	var d_nodes := int(Performance.get_monitor(Performance.OBJECT_NODE_COUNT)) - nodes
	var d_orph := int(Performance.get_monitor(Performance.OBJECT_ORPHAN_NODE_COUNT)) - orph
	ok(d_objs < 120, "object count after 24 more launches grew by %d" % d_objs)
	ok(d_nodes <= 5, "node count after 24 more launches grew by %d" % d_nodes)
	ok(d_orph <= 3, "orphan nodes after 24 more launches grew by %d" % d_orph)
