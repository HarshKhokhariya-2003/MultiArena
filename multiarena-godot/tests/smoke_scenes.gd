extends SceneTree
## Loads every shell scene, lets it build and draw for a few frames, reports errors. Run: godot --headless --path . --script tests/smoke_scenes.gd
func _init() -> void:
	await process_frame
	var fails := 0
	for p in ["splash/splash", "home/home", "collection/collection", "setup/setup", "settings/settings", "profile/profile"]:
		var ps := load("res://scenes/%s.tscn" % p) as PackedScene
		if ps == null:
			print("FAIL load ", p); fails += 1; continue
		var n := ps.instantiate()
		root.add_child(n)
		for i in 3: await process_frame
		print("OK ", p)
		n.queue_free()
		await process_frame
	print("SMOKE_DONE fails=", fails, " games=", root.get_node("Games").all.size(), " ready=", root.get_node("Games").ready_games().size())
	quit(fails)
