extends TestCase
## Memory Match scene: every mode boots, real flips, the computer's turn, endings.

func _boot(play: String, extra: Dictionary = {}) -> Control:
	var a := {"game": "memoryMatch", "mode": "ai", "difficulty": "medium", "points": 7, "rounds": 1, "play": play, "board": "beginner", "strength": "beginner", "turnRule": "again", "timeLimit": "30", "moveRule": "normal", "challenge": "3", "collection": "animals", "env": "wood", "motion": "quick"}
	a.merge(extra, true)
	Router.args = a
	tree.root.size = Vector2i(1080, 2409)
	var g: Control = load("res://games/memory_match/mm_scene.tscn").instantiate()
	tree.root.add_child(g)
	await wait_ms(60)
	await wait_ms(3600)
	return g

func _clear(g: Control) -> void:
	var e: MmEngine = g.get("engine")
	while not e.is_over():
		var done := false
		for i in e.card_count():
			for j in range(i + 1, e.card_count()):
				if e.identity[i] == e.identity[j] and e.state[i] == MmEngine.DOWN and e.state[j] == MmEngine.DOWN and not done:
					g.call("_flip_card", i)
					g.call("_flip_card", j)
					e.resolve()
					done = true
		if not done:
			break

func test_every_mode_boots() -> void:
	for pm in MmConfig.MODES:
		var g: Control = await _boot(str(pm))
		await wait_ms(200)
		ok(g.get("started"), "%s started" % pm)
		var e: MmEngine = g.get("engine")
		ok(e != null and e.card_count() >= 6, "%s has a board" % pm)
		eq((g.get("_rects") as Array).size(), e.card_count(), "%s laid out every card" % pm)
		g.queue_free()
		await wait_ms(30)

func test_solo_clears_through_the_scene() -> void:
	var g: Control = await _boot("solo")
	var e0: MmEngine = g.get("engine")
	ok(bool(g.call("_flip_card", 0)), "a flip is accepted")
	eq(e0.state[0], MmEngine.UP, "card face up")
	ok(not bool(g.call("_flip_card", 0)), "the same card cannot be flipped twice")
	g.queue_free()
	await wait_ms(30)
	var g2: Control = await _boot("solo")
	var e2: MmEngine = g2.get("engine")
	var l2: MatchLifecycle = g2.get("life")
	# Clear every pair by looking at the layout (a test may; the computer may not).
	var seen := {}
	for i in e2.card_count():
		var id: int = e2.identity[i]
		if seen.has(id):
			g2.call("_flip_card", int(seen[id]))
			g2.call("_flip_card", i)
			await wait_ms(700)
		else:
			seen[id] = i
	await wait_ms(1500)
	eq(e2.end_reason, "complete", "all pairs found")
	eq(e2.scores[0], 3, "three pairs")
	eq(l2.state, MatchLifecycle.State.MATCH_COMPLETE, "match complete")
	g2.queue_free()
	await wait_ms(30)

func test_computer_takes_its_turn_and_human_is_locked_out() -> void:
	var g: Control = await _boot("versus", {"board": "medium"})
	var e: MmEngine = g.get("engine")
	var a := 0
	var b := 1
	for j in range(1, e.card_count()):
		if e.identity[j] != e.identity[0]:
			b = j
			break
	g.call("_flip_card", a)
	g.call("_flip_card", b)
	var guard := 0
	while e.current == 0 and guard < 100:
		await wait_ms(50)
		guard += 1
	eq(e.current, 1, "the turn passed to the computer")
	var first_before := e.first_index()
	g.call("_on_began", 0, 0, (g.get("_rects") as Array)[5].get_center())
	eq(e.first_index(), first_before, "taps are ignored on the computer's turn")
	await wait_ms(5000)
	ok(int(e.attempts_by[1]) >= 1, "the computer played (%d tries)" % int(e.attempts_by[1]))
	g.queue_free()
	await wait_ms(30)

func test_time_attack_runs_out() -> void:
	var g: Control = await _boot("timeAttack")
	var e: MmEngine = g.get("engine")
	var l: MatchLifecycle = g.get("life")
	e.tick(40000.0)
	eq(e.end_reason, "timeout", "timeout")
	await wait_ms(1800)
	eq(l.state, MatchLifecycle.State.MATCH_COMPLETE, "result shown")
	g.queue_free()
	await wait_ms(30)

func test_preview_hides_cards_when_over_and_two_players_boot() -> void:
	var g: Control = await _boot("preview")
	var e: MmEngine = g.get("engine")
	eq(e.phase, "preview", "preview running")
	g.call("_on_began", 0, 0, Vector2(500, 900))
	eq(e.phase, "playing", "a tap ends the preview")
	eq(e.state[0], MmEngine.DOWN, "cards hidden")
	g.queue_free()
	await wait_ms(30)
	var h: Control = await _boot("versus", {"mode": "local"})
	var e2: MmEngine = h.get("engine")
	eq(int(e2.cfg["players"]), 2, "two seats")
	var m := 1
	for j in range(1, e2.card_count()):
		if e2.identity[j] != e2.identity[0]:
			m = j
			break
	h.call("_flip_card", 0)
	h.call("_flip_card", m)
	await wait_ms(1300)
	eq(e2.current, 1, "the second player is up")
	ok(bool(h.call("_flip_card", 2)), "the second player can flip (no computer)")
	h.queue_free()
	await wait_ms(30)
