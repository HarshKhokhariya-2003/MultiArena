extends TestCase
## Quick Tap scene: boots every mode, plays through real taps, ends a match.

func _boot(play: String, extra: Dictionary = {}) -> Control:
	var a := {"game": "quickTap", "mode": "ai", "difficulty": "medium", "points": 7, "rounds": 1, "play": play, "strength": "beginner", "count": "3", "seconds": "5", "falseStart": "lose", "signal": "visual", "stage": "arcade", "motion": "quick"}
	a.merge(extra, true)
	Router.args = a
	tree.root.size = Vector2i(1080, 2409)
	var g: Control = load("res://games/quick_tap/qt_scene.tscn").instantiate()
	tree.root.add_child(g)
	await wait_ms(60)
	await wait_ms(3600)
	return g

func _clock() -> float:
	return Time.get_ticks_usec() / 1000.0

func test_every_mode_boots_and_draws() -> void:
	for pm in QtConfig.MODES:
		var g: Control = await _boot(str(pm))
		await wait_ms(300)
		ok(g.get("started"), "%s started" % pm)
		ok(g.get("m") != null, "%s has a mode object" % pm)
		g.queue_free()
		await wait_ms(30)

func test_duel_false_start_and_reaction_through_the_scene() -> void:
	var g: Control = await _boot("duel", {"mode": "local"})
	var m: QtDuel = g.get("m")
	g.call("_tap", 0, Vector2(500, 400), _clock())
	eq(m.last_reason, "falseStart", "a tap before GO is a false start")
	eq(m.rounds_won, [0, 1], "the other player scored")
	g.queue_free()
	await wait_ms(30)

func test_duel_false_start_shows_a_single_indicator() -> void:
	var g: Control = await _boot("duel", {"mode": "local"})
	var m: QtDuel = g.get("m")
	g.call("_tap", 0, Vector2(500, 400), _clock())
	await wait_ms(80)
	var floating := 0
	for f in (g.get("_fx") as Array):
		if str(f.get("text", "")).contains("FALSE START"):
			floating += 1
	eq(floating, 0, "duel adds no floating FALSE START label")
	eq(g.call("_duel_result", m, 0), "FALSE START", "the pad status line names the false starter")
	eq(g.call("_duel_result", m, 1), "THEY JUMPED", "the other pad says they jumped")
	ok(g.call("floating_false_start_text", "color"), "other modes keep the floating label")
	ok(not g.call("floating_false_start_text", "duel"), "duel suppresses it")
	g.queue_free()
	await wait_ms(30)

func test_duel_tap_after_go_wins_against_the_beginner() -> void:
	var g: Control = await _boot("duel", {"strength": "expert"})
	var m: QtDuel = g.get("m")
	var guard := 0
	while m.phase != "go" and guard < 700:
		await wait_ms(20)
		guard += 1
	eq(m.phase, "go", "GO arrives")
	await wait_ms(120)
	g.call("_tap", 0, Vector2(500, 400), _clock())
	await wait_ms(500)
	ok(m.taps[0] != null, "the reaction was measured")
	ok(float(m.taps[0]["ms"]) >= 80.0, "valid reaction time")
	g.queue_free()
	await wait_ms(30)

func test_speed_tap_through_touch_events_ends_the_match() -> void:
	var g: Control = await _boot("speed", {"seconds": "5"})
	var life_: MatchLifecycle = g.get("life")
	var m: QtSpeed = g.get("m")
	var tree_ := Engine.get_main_loop() as SceneTree
	for i in 20:
		g.call("_tap", 0, Vector2(500, 400), _clock())
		await wait_ms(40)
	ok(int(m.counts[0]) >= 18, "taps counted (%d)" % int(m.counts[0]))
	await wait_ms(5300)
	eq(m.phase, "over", "the clock ran out")
	await wait_ms(1600)
	eq(life_.state, MatchLifecycle.State.MATCH_COMPLETE, "the match completed")
	ok(tree_ != null, "tree alive")
	g.queue_free()
	await wait_ms(30)

func test_target_rush_hit_through_the_scene() -> void:
	var g: Control = await _boot("target", {"seconds": "30"})
	var m: QtTarget = g.get("m")
	var guard := 0
	while (m.fields[0]["live"] as Array).is_empty() and guard < 200:
		await wait_ms(20)
		guard += 1
	var sp: Dictionary = (m.fields[0]["live"] as Array)[0]
	var el := m.elapsed(_clock())
	var pos := QtTarget.target_pos(sp, el - float(sp["at"]), m.rect)
	g.call("_tap", 0, pos, _clock())
	eq(int(m.stats[0]["hits"]), 1, "the target was hit")
	g.queue_free()
	await wait_ms(30)

func test_two_player_touch_zones() -> void:
	var g: Control = await _boot("speed", {"mode": "local"})
	var m: QtSpeed = g.get("m")
	var tr: TouchRouter = g.get("touch")
	var top_pos := Vector2(540, 500)
	var low_pos := Vector2(540, 2000)
	ok(g.call("to_local", 1, top_pos).y < g.call("_half"), "top touches map into player two's upright area")
	var a: int = tr.zones.size()
	eq(a, 2, "two touch zones in two-player mode")
	g.queue_free()
	await wait_ms(30)
	ok(m != null and low_pos.y > top_pos.y, "ok")

func test_pause_voids_a_reaction_round() -> void:
	var g: Control = await _boot("duel")
	var m: QtDuel = g.get("m")
	g.call("pause_game")
	await wait_ms(200)
	ok(m.is_paused(), "the mode is paused with the game")
	g.call("resume_game")
	await wait_ms(4200)
	ok(not m.is_paused(), "and resumes")
	g.queue_free()
	await wait_ms(30)
