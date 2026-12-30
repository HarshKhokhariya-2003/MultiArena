extends SceneTree
## Dev helper: renders any scene in a window at phone proportions and saves a PNG.
## godot --path . --script tools/shot_scene.gd -- <scene.tscn> <out.png> [seconds] [json-args]
func _initialize() -> void:
	_boot.call_deferred()

func _boot() -> void:
	await process_frame
	var a := OS.get_cmdline_user_args()
	root.content_scale_size = Vector2i(1080, 2409)
	root.content_scale_mode = Window.CONTENT_SCALE_MODE_CANVAS_ITEMS
	root.content_scale_aspect = Window.CONTENT_SCALE_ASPECT_KEEP
	root.size = Vector2i(540, 1204)
	var args: Dictionary = JSON.parse_string(a[3]) if a.size() > 3 else {}
	get_root().get_node("Router").set("args", args)
	var s: Node = load(a[0]).instantiate()
	root.add_child(s)
	await create_timer(float(a[2]) if a.size() > 2 else 1.5).timeout
	root.get_texture().get_image().save_png(a[1])
	print("SHOT ", a[1])
	quit()
