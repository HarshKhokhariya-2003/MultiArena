extends TestCase
## Rock Paper Scissors scene: lock-in, hidden choices, reveal, scoring, hand-off, timer, match end.

func _boot(extra: Dictionary = {}) -> Control:
	var a := {"game": "rockPaperScissors", "mode": "ai", "difficulty": "medium", "points": 7, "rounds": 1, "variant": "standard", "bestOf": "3", "strength": "beginner", "select": "private", "timer": "0", "hands": "classic", "stage": "classic", "motion": "quick"}
	a.merge(extra, true)
	Router.args = a
	tree.root.size = Vector2i(1080, 2409)
	var g: Control = load("res://games/rps/rps_scene.tscn").instantiate()
	tree.root.add_child(g)
	await wait_ms(60)
	await wait_ms(3600)
	return g

func _press(g: Control, p: int, i: int) -> void:
	var rs: Array = g.call("_btn_rects", p)
	g.call("_tap", (rs[i] as Rect2).get_center())

func _lock(g: Control, p: int) -> void:
	g.call("_tap", (g.call("_lock_rect", p) as Rect2).get_center())

func test_pick_lock_reveal_and_score() -> void:
	var g: Control = await _boot()
	eq(str(g.get("phase")), "choose", "starts in the choosing phase")
	_lock(g, 0)
	ok(not (g.get("locked") as Array)[0], "cannot lock before picking a hand")
	_press(g, 0, 0)
	eq((g.get("sel") as Array)[0], "rock", "rock is highlighted")
	_press(g, 0, 1)
	eq((g.get("sel") as Array)[0], "paper", "the pick can still be changed before locking")
	_lock(g, 0)
	ok((g.get("locked") as Array)[0], "locked in")
	_press(g, 0, 2)
	eq((g.get("sel") as Array)[0], "paper", "a locked hand cannot be changed")
	eq(str(g.get("phase")), "pump", "both locked, the hands pump")
	await wait_ms(1900)
	var hist: Array = g.get("history")
	eq(hist.size(), 1, "one round played")
	eq(str(hist[0]["p1"]), "paper", "the human's hand was recorded")
	var o := RpsRules.outcome("paper", str(hist[0]["p2"]))
	var t := RpsRules.tally(hist)
	eq(int(t["p1"]), 1 if o > 0 else 0, "score follows the rules")
	g.queue_free()
	await wait_ms(30)

func test_draw_replays_and_match_ends() -> void:
	var g: Control = await _boot({"bestOf": "3"})
	var life_: MatchLifecycle = g.get("life")
	# Play rounds until somebody has two wins; the match must then end.
	var guard := 0
	while life_.state == MatchLifecycle.State.PLAYING and guard < 160:
		guard += 1
		if str(g.get("phase")) == "choose":
			_press(g, 0, guard % 3)
			_lock(g, 0)
		await wait_ms(400)
	var t := RpsRules.tally(g.get("history"))
	ok(maxi(int(t["p1"]), int(t["p2"])) == 2, "someone reached two wins (%d-%d)" % [int(t["p1"]), int(t["p2"])])
	eq(life_.state, MatchLifecycle.State.MATCH_COMPLETE, "the match is complete")
	eq(str(g.get("phase")), "over", "phase is over")
	g.queue_free()
	await wait_ms(30)

func test_private_hand_off_hides_the_first_pick() -> void:
	var g: Control = await _boot({"mode": "local", "select": "private"})
	_press(g, 0, 0)
	_lock(g, 0)
	eq(str(g.get("phase")), "pass", "the device is handed over")
	_press(g, 1, 1)
	ok((g.get("sel") as Array)[1] == "", "nothing can be picked behind the hand-off screen")
	g.call("_tap", (g.call("_pass_button") as Rect2).get_center())
	eq(str(g.get("phase")), "choose", "player two may now pick")
	eq(int(g.get("picker")), 1, "it is player two's turn")
	_press(g, 0, 2)
	ok((g.get("sel") as Array)[0] == "rock", "player one's locked hand cannot be changed")
	_press(g, 1, 2)
	_lock(g, 1)
	eq(str(g.get("phase")), "pump", "both locked")
	await wait_ms(1900)
	var hist: Array = g.get("history")
	eq(str(hist[0]["p1"]), "rock", "player one's secret hand was kept")
	eq(str(hist[0]["p2"]), "scissors", "player two's hand was recorded")
	eq(int((g.get("life") as MatchLifecycle).scores[0]), 1, "rock beats scissors")
	g.queue_free()
	await wait_ms(30)

func test_opposing_both_pick_at_once() -> void:
	var g: Control = await _boot({"mode": "local", "select": "opposing"})
	_press(g, 1, 0)
	_press(g, 0, 1)
	_lock(g, 0)
	eq(str(g.get("phase")), "choose", "still waiting for the other player")
	_lock(g, 1)
	eq(str(g.get("phase")), "pump", "both locked")
	await wait_ms(1900)
	var h: Array = g.get("history")
	eq(str(h[0]["p1"]), "paper", "bottom player")
	eq(str(h[0]["p2"]), "rock", "top player")
	eq(int((g.get("life") as MatchLifecycle).scores[0]), 1, "paper beats rock")
	g.queue_free()
	await wait_ms(30)

func test_timer_auto_locks() -> void:
	var g: Control = await _boot({"timer": "5"})
	_press(g, 0, 1)
	g.set("timer_left", 0.2)
	await wait_ms(500)
	var h: Array = g.get("history")
	ok(h.size() >= 1 or str(g.get("phase")) == "pump", "time ran out and the highlighted hand was locked")
	g.queue_free()
	await wait_ms(30)

func test_advanced_has_five_hands() -> void:
	var g: Control = await _boot({"variant": "advanced"})
	eq((g.call("_btn_rects", 0) as Array).size(), 5, "five hand buttons")
	_press(g, 0, 4)
	eq((g.get("sel") as Array)[0], "spock", "spock can be picked")
	g.queue_free()
	await wait_ms(30)
