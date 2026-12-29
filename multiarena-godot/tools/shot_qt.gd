extends SceneTree
## Dev helper: renders a Quick Tap mode in a window and saves PNGs (godot --path . --script tools/shot_qt.gd -- <outdir> <mode> [ai|local]).
var g: Control
func _initialize() -> void:
	_boot.call_deferred()

func _boot() -> void:
	await process_frame
	var args := OS.get_cmdline_user_args()
	var out := args[0]
	var play := args[1]
	var who := args[2] if args.size() > 2 else "ai"
	root.content_scale_size = Vector2i(1080, 2409)
	root.content_scale_mode = Window.CONTENT_SCALE_MODE_CANVAS_ITEMS
	root.content_scale_aspect = Window.CONTENT_SCALE_ASPECT_KEEP
	root.size = Vector2i(540, 1204)
	get_root().get_node("Router").set("args", {"game": "quickTap", "mode": who, "difficulty": "medium", "points": 7, "rounds": 1, "play": play, "strength": "medium", "count": "5", "seconds": "30", "falseStart": "lose", "signal": "visual", "stage": args[3] if args.size() > 3 else "arcade", "motion": "full"})
	g = load("res://games/quick_tap/qt_scene.tscn").instantiate()
	root.add_child(g)
	await create_timer(4.4).timeout
	await _snap(out, play + "_a")
	var m = g.get("m")
	if play == "duel" or play == "color":
		var guard := 0
		while m.phase != "go" and guard < 400:
			await create_timer(0.05).timeout
			await _play()
			guard += 1
		await create_timer(0.15).timeout
		await _snap(out, play + "_go")
		var items = m.board["items"] if play == "color" else []
		if play == "color":
			g.call("_tap", 0, Vector2(items[m.board["target_index"]]["x"], items[m.board["target_index"]]["y"]), Time.get_ticks_usec() / 1000.0)
		else:
			g.call("_tap", 0, Vector2(500, 400), Time.get_ticks_usec() / 1000.0)
		await create_timer(1.0).timeout
		await _snap(out, play + "_result")
	elif play == "speed":
		for i in 12:
			g.call("_tap", 0, Vector2(500, 400), Time.get_ticks_usec() / 1000.0)
			await create_timer(0.08).timeout
		await _snap(out, play + "_b")
	elif play == "target":
		await create_timer(5.0).timeout
		await _play()
		await _snap(out, play + "_b")
	else:
		await create_timer(2.2).timeout
		await _play()
		await _snap(out, play + "_b")
		await create_timer(1.0).timeout
		await _play()
		await _snap(out, play + "_c")
	quit()

func _play() -> void:
	var life_: MatchLifecycle = g.get("life")
	if life_.state == MatchLifecycle.State.PAUSED:
		g.call("resume_game")
		await create_timer(3.6).timeout

func _snap(out: String, name: String) -> void:
	await _play()
	await process_frame
	await process_frame
	root.get_texture().get_image().save_png("%s/%s.png" % [out, name])
