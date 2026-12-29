extends TestCase
## Tug of War scene: boots, taps pull, two seats, the match ends.

func _boot(extra: Dictionary = {}) -> Control:
	var a := {"game": "tugOfWar", "mode": "ai", "difficulty": "medium", "points": 7, "rounds": 1, "strength": "beginner", "bestof": "1", "time": "15", "stamina": "on", "look": "meadow"}
	a.merge(extra, true)
	Router.args = a
	tree.root.size = Vector2i(1080, 2409)
	var g: Control = load("res://games/tug_of_war/tw_scene.tscn").instantiate()
	tree.root.add_child(g)
	await wait_ms(60)
	await wait_ms(3600)
	return g

func test_boots_every_look() -> void:
	for lk in TwConfig.look_ids():
		var g: Control = await _boot({"look": lk})
		ok(g.get("started"), "%s started" % lk)
		g.queue_free()
		await wait_ms(30)

func test_touches_pull_the_marker() -> void:
	var g: Control = await _boot({"strength": "beginner"})
	var w: TwWorld = g.get("world")
	await wait_ms(1500)
	eq(w.phase, "play", "playing")
	var before := w.m
	g.call("_on_began", 0, 0, Vector2(540, 1800))
	ok(w.m > before - 0.01, "a touch pulls towards the player")
	eq(w.taps[0], 1, "tap counted")
	g.queue_free()
	await wait_ms(30)

func test_two_player_seats_pull_opposite_ways() -> void:
	var g: Control = await _boot({"mode": "local"})
	var w: TwWorld = g.get("world")
	await wait_ms(1500)
	eq(w.ai_level, "", "no computer")
	g.call("_on_began", 1, 0, Vector2(540, 400))
	ok(w.m < 0.0, "player two pulls negative")
	g.call("_on_began", 0, 0, Vector2(540, 2000))
	g.call("_on_began", 0, 0, Vector2(540, 2000))
	ok(w.m > -0.03, "player one pulls back")
	g.queue_free()
	await wait_ms(30)

func test_the_match_ends_and_shows_results() -> void:
	var g: Control = await _boot({"mode": "local", "stamina": "off"})
	var w: TwWorld = g.get("world")
	var l: MatchLifecycle = g.get("life")
	await wait_ms(1500)
	for i in 40:
		g.call("_on_began", 0, 0, Vector2(540, 2000))
	eq(w.round_result, 0, "round won")
	await wait_ms(3500)
	ok(w.over, "match over")
	eq(l.state, MatchLifecycle.State.MATCH_COMPLETE, "results shown")
	g.queue_free()
	await wait_ms(30)
