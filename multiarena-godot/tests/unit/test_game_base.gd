extends TestCase
## End to end on the developer harness: countdown, simultaneous multi-touch scoring, pause/resume, results, stats, cleanup.

func _start() -> Node:
	tree.root.size = Vector2i(1080, 1920)
	await tree.process_frame
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://multiarena.json"))
	node("Save").load_data()
	node("Save").set_setting("reduce_motion", true)
	node("Router").args = {"game": "harness", "mode": "local"}
	var g := (load("res://games/_harness/harness_game.tscn") as PackedScene).instantiate()
	tree.root.add_child(g)
	return g

func _until(cond: Callable, max_s: float) -> bool:
	var t := 0.0
	while t < max_s and not cond.call():
		await wait(0.1)
		t += 0.1
	return cond.call()

func test_full_match_and_cleanup() -> void:
	var g: Node = await _start()
	var life: MatchLifecycle = g.life
	eq(life.state, MatchLifecycle.State.COUNTDOWN, "starts in countdown")
	var scored: Array = []
	life.score_changed.connect(func(p: int, s: int) -> void: scored.append([p, s]))
	Input.parse_input_event(touch_down(0, Vector2(300, 1500)))
	Input.parse_input_event(touch_up(0, Vector2(300, 1500)))
	Input.flush_buffered_events()
	await wait_ms(50)
	eq(scored.size(), 0, "touches during the countdown do not score")
	eq(g.touch.active_count(), 0, "touches during the countdown are not tracked")
	ok(await _until(func() -> bool: return life.state == MatchLifecycle.State.PLAYING, 6.0), "countdown reaches PLAYING")
	# two fingers at the same instant, one per half
	var vp: Vector2 = g.get_viewport_rect().size
	Input.parse_input_event(touch_down(0, Vector2(300, vp.y * 0.75)))
	Input.parse_input_event(touch_down(1, Vector2(300, vp.y * 0.25)))
	Input.flush_buffered_events()
	await wait(0.05)
	eq(scored, [[0, 1], [1, 1]], "each finger scored for its own player")
	# the same finger index pressed again without release does not score twice
	Input.parse_input_event(touch_down(0, Vector2(300, vp.y * 0.75)))
	Input.flush_buffered_events()
	await wait(0.02)
	eq(life.scores, [1, 1] as Array[int], "duplicate down for an owned index scores nothing")
	# pause cancels touches and blocks scoring
	g.pause_game()
	eq(life.state, MatchLifecycle.State.PAUSED, "paused")
	eq(g.touch.active_count(), 0, "pause cancelled active touches")
	Input.parse_input_event(touch_down(5, Vector2(300, vp.y * 0.75)))
	Input.flush_buffered_events()
	await wait(0.02)
	eq(life.scores, [1, 1] as Array[int], "no scoring while paused")
	g.resume_game()
	eq(life.state, MatchLifecycle.State.COUNTDOWN, "resume re-counts")
	ok(await _until(func() -> bool: return life.state == MatchLifecycle.State.PLAYING, 6.0), "back to PLAYING")
	# finish the match: player 1 taps until 5 points
	var i := 10
	while life.state == MatchLifecycle.State.PLAYING and i < 40:
		Input.parse_input_event(touch_down(i, Vector2(300, vp.y * 0.75)))
		Input.parse_input_event(touch_up(i, Vector2(300, vp.y * 0.75)))
		Input.flush_buffered_events()
		await wait(0.03)
		i += 1
	ok(await _until(func() -> bool: return life.state == MatchLifecycle.State.MATCH_COMPLETE, 4.0), "match completes")
	eq(life.winner(), 0, "player 1 wins")
	eq(g.touch.active_count(), 0, "no touch stays held once play stops")
	var st: Dictionary = node("Save").game_stats("harness")
	eq([st["played"], st["p1_wins"]], [1, 1], "result recorded exactly once")
	# restart bumps generation and returns to a countdown with a clean score
	var gen := life.generation
	g.restart_match()
	eq(life.generation, gen + 1, "restart invalidates pending callbacks")
	eq(life.scores, [0, 0] as Array[int], "restart clears the score")
	g.queue_free()
	await wait(0.1)
	eq(life.state, MatchLifecycle.State.DISPOSED, "leaving the scene disposes the lifecycle")
	ok(not node("Audio").loaded_ids().has("pingPong/score"), "the game's sound pack was unloaded")
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://multiarena.json"))
