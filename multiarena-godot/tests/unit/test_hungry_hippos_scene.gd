extends TestCase
## Hungry Hippos scene: boots, taps snap the jaws, two-player zones, the match ends.

func _boot(extra: Dictionary = {}) -> Control:
	var a := {"game": "hungryHippos", "mode": "ai", "difficulty": "medium", "points": 7, "rounds": 1, "strength": "beginner", "seconds": "30", "marbles": "normal", "speedup": "on", "arena": "wood", "motion": "quick"}
	a.merge(extra, true)
	Router.args = a
	tree.root.size = Vector2i(1080, 2409)
	var g: Control = load("res://games/hungry_hippos/hh_scene.tscn").instantiate()
	tree.root.add_child(g)
	await wait_ms(60)
	await wait_ms(3600)
	return g

func test_boots_every_arena() -> void:
	for ar in HhConfig.arena_ids():
		var g: Control = await _boot({"arena": ar})
		await wait_ms(300)
		ok(g.get("started"), "%s started" % ar)
		var w: HhWorld = g.get("world")
		ok(w != null and w.marbles.size() >= 8, "%s has marbles" % ar)
		ok(w.clock > 0.0, "%s clock runs" % ar)
		g.queue_free()
		await wait_ms(30)

func test_a_touch_snaps_the_players_jaws() -> void:
	var g: Control = await _boot()
	var w: HhWorld = g.get("world")
	g.call("_on_began", 0, 0, Vector2(540, 1900))
	eq(str(w.hip[0]["state"]), "out", "the hippo lunged")
	await wait_ms(700)
	eq(str(w.hip[0]["state"]), "idle", "and came back")
	g.queue_free()
	await wait_ms(30)

func test_two_player_zones_and_computer_in_one_player() -> void:
	var g: Control = await _boot({"mode": "local"})
	var w: HhWorld = g.get("world")
	eq(w.ai_level, "", "no computer in two-player mode")
	g.call("_on_began", 1, 0, Vector2(540, 400))
	eq(str(w.hip[1]["state"]), "out", "player two snapped")
	eq(str(w.hip[0]["state"]), "idle", "player one did not")
	g.queue_free()
	await wait_ms(30)
	var h: Control = await _boot()
	eq((h.get("world") as HhWorld).ai_level, "beginner", "one player has the computer")
	h.queue_free()
	await wait_ms(30)

func test_the_match_ends_and_shows_results() -> void:
	var g: Control = await _boot()
	var w: HhWorld = g.get("world")
	var l: MatchLifecycle = g.get("life")
	w.hip[0]["score"] = 5
	w.clock = w.limit - 0.05
	await wait_ms(2000)
	ok(w.over, "time ran out")
	eq(l.state, MatchLifecycle.State.MATCH_COMPLETE, "results shown")
	g.queue_free()
	await wait_ms(30)
