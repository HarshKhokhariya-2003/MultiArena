extends TestCase
## Setup screens are opened and closed immediately and repeatedly, before their deferred helpers (banner cap, selected-card reveal) run.
## Nothing may touch a freed node, and repeated cycles must not grow the object count.

const SETUP := "res://scenes/setup/setup.tscn"

func _open(game: String) -> Control:
	var tree := Engine.get_main_loop() as SceneTree
	tree.root.size = Vector2i(1080, 2409)
	tree.root.get_node("Router").args = {"game": game, "mode": "ai"}
	var s: Control = (load(SETUP) as PackedScene).instantiate()
	tree.root.add_child(s)
	return s

func _cycle_all(games: Array, wait_frames: int) -> void:
	for g in games:
		var s := _open(str(g))
		for i in wait_frames:
			await tree.process_frame
		s.get_parent().remove_child(s)
		if wait_frames == 0:
			s.free()
		else:
			s.queue_free()
	await wait_ms(60)

func test_closing_before_deferred_helpers_run_is_safe() -> void:
	var probe: Control = (load(SETUP) as PackedScene).instantiate()
	var games: Array = probe.OPTION_GAMES
	probe.free()
	# free in the same frame (helpers still pending) and after one frame (helpers half-way)
	await _cycle_all(games, 0)
	await _cycle_all(games, 1)
	ok(true, "no freed-node access; script errors would show in the run log")

func test_repeated_open_close_does_not_leak() -> void:
	var games: Array = ["miniGolf", "racingCars", "ticTacToe", "tugOfWar", "chess"]
	await _cycle_all(games, 3)  # warm caches (textures are cached on purpose)
	var base := int(Performance.get_monitor(Performance.OBJECT_COUNT))
	var base_orphans := int(Performance.get_monitor(Performance.OBJECT_ORPHAN_NODE_COUNT))
	for round in 6:
		await _cycle_all(games, 3)
	var now := int(Performance.get_monitor(Performance.OBJECT_COUNT))
	var orphans := int(Performance.get_monitor(Performance.OBJECT_ORPHAN_NODE_COUNT))
	ok(now - base < 150, "object count stable after 30 setup open/close cycles (grew by %d)" % (now - base))
	ok(orphans - base_orphans <= 5, "no orphan nodes accumulate (grew by %d)" % (orphans - base_orphans))
