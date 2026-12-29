extends SceneTree
## Dev helper: renders the RPS scene in a window and saves PNGs (godot --path . --script tools/shot_rps.gd -- <outdir> [variant] [hands] [stage]).
var g: Control
func _initialize() -> void:
	_boot.call_deferred()

func _boot() -> void:
	await process_frame
	var args := OS.get_cmdline_user_args()
	var out := args[0] if args.size() > 0 else "/tmp"
	var variant := args[1] if args.size() > 1 else "advanced"
	var hands := args[2] if args.size() > 2 else "classic"
	var stage := args[3] if args.size() > 3 else "classic"
	root.content_scale_size = Vector2i(1080, 2409)
	root.content_scale_mode = Window.CONTENT_SCALE_MODE_CANVAS_ITEMS
	root.content_scale_aspect = Window.CONTENT_SCALE_ASPECT_KEEP
	root.size = Vector2i(540, 1204)
	get_root().get_node("Router").set("args", {"game": "rockPaperScissors", "mode": "ai", "difficulty": "medium", "points": 7, "rounds": 1, "variant": variant, "bestOf": "5", "strength": "beginner", "select": "private", "timer": "5", "hands": hands, "stage": stage, "motion": "quick"})
	g = load("res://games/rps/rps_scene.tscn").instantiate()
	root.add_child(g)
	_run(out)

## The dev window has no focus, so the game pauses itself; resume and wait out the countdown.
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

func _run(out: String) -> void:
	await create_timer(4.6).timeout
	await _snap(out, "choose")
	await _play()
	g.call("_tap", (g.call("_btn_rects", 0)[1] as Rect2).get_center())
	await _snap(out, "picked")
	await _play()
	g.call("_tap", (g.call("_lock_rect", 0) as Rect2).get_center())
	await create_timer(0.35).timeout
	await _snap(out, "pump")
	await create_timer(1.1).timeout
	await _snap(out, "reveal")
	await _play()
	g.call("_tap", (g.call("_rules_chip") as Rect2).get_center())
	await _snap(out, "rules")
	quit()
