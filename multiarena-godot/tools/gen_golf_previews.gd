extends SceneTree
## Dev tool: renders a real hole of each Mini Golf course with the game's own painter (offscreen 1080x2409 viewport) and saves
## the playfield as a setup-screen preview. Run windowed: godot --path . --script tools/gen_golf_previews.gd
const OUT := "res://assets/sprites/golf2/previews/"
const SHOWCASE := {"garden": 5, "pine": 4, "tropical": 1, "desert": 3, "snow": 2, "temple": 3, "neon": 4, "sky": 4}

func _initialize() -> void:
	_run()

func _run() -> void:
	await process_frame
	var tscn: PackedScene = load("res://games/mini_golf/mini_golf_game.tscn")
	var only := OS.get_cmdline_user_args()
	for id in GolfData.course_ids():
		if not only.is_empty() and not only.has(id):
			continue
		root.get_node("Router").args = {"game": "miniGolf", "mode": "local", "difficulty": "medium", "points": 3, "rounds": 1, "course": id, "holes": "3", "assist": "off", "firstHole": SHOWCASE.get(id, 0)}
		var vp := SubViewport.new()
		vp.size = Vector2i(1080, 2409)
		vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS
		root.add_child(vp)
		var g := tscn.instantiate()
		vp.add_child(g)
		for _i in 480:
			await process_frame
		var img := vp.get_texture().get_image()
		img.save_png(OUT + "raw_%s.png" % id)
		print("saved ", id, " ", img.get_size())
		vp.queue_free()
		await process_frame
	quit()
