extends SceneTree
## Dev tool: prints the setup-selector coverage matrix (markdown) from the real setup scene of every game.
## godot --headless --path . --script tools/setup_coverage.gd
func _initialize() -> void:
	_run()

func _run() -> void:
	await process_frame
	var router: Node = root.get_node("Router")
	var games: Array = (load("res://scenes/setup/setup.tscn") as PackedScene).instantiate().OPTION_GAMES
	var names := {}
	for g in root.get_node("Games").all:
		names[g["id"]] = str(g.get("title", g.get("name", g["id"])))
	print("| Game | Setting (key) | Values | Selector | Preview source |")
	print("|---|---|---|---|---|")
	for game in games:
		router.args = {"game": game, "mode": "local"}
		var s: Control = (load("res://scenes/setup/setup.tscn") as PackedScene).instantiate()
		root.add_child(s)
		for k in s._cycle:
			var c: Dictionary = s._cycle[k]
			var vals: Array = c["values"]
			var pic: bool = c.has("cards")
			var sample := ", ".join((c["names"] as Array).slice(0, 4).map(func(x: Variant) -> String: return str(x)))
			if vals.size() > 4:
				sample += ", ..."
			print("| %s | %s (`%s`) | %d: %s | %s | %s |" % [names.get(game, game), str(c["title"]), k, vals.size(), sample, "picture" if pic else "text row", "SetupPreviews" if pic else "none (non-visual)"])
		s.queue_free()
		await process_frame
	quit()
