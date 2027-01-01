extends TestCase
## Two fingers on the real game scenes (local two-player mode): each finger is owned by its own player, moving one finger
## and lifting the other never disturbs it, and nothing is left held after both lift. Events are synthetic (engine level);
## this does not replace testing with two real thumbs on hardware.

const GAMES := ["pingPong", "airHockey", "spinnerBattle", "sumoBattle", "swordDuel", "snakeBattle", "racingCars", "hungryHippos", "tugOfWar", "quickTap", "tripleMatch", "numberClash", "lineThemUp", "penaltyShootout", "basketball"]

func _boot(id: String) -> Control:
	var a := {"game": id, "mode": "local", "difficulty": "medium", "points": 7, "rounds": 1, "play": "speed", "seconds": "20"}
	Router.args = a
	tree.root.size = Vector2i(1080, 2409)
	var scene := str(Games.by_id[id]["scene"])
	var g: Control = load(scene).instantiate()
	tree.root.add_child(g)
	await wait_ms(60)
	await wait_ms(3700)
	return g

func _ev(idx: int, pos: Vector2, down: bool) -> InputEventScreenTouch:
	var e := InputEventScreenTouch.new()
	e.index = idx
	e.position = pos
	e.pressed = down
	return e

func _dr(idx: int, pos: Vector2, rel: Vector2) -> InputEventScreenDrag:
	var e := InputEventScreenDrag.new()
	e.index = idx
	e.position = pos
	e.relative = rel
	return e

func test_each_finger_belongs_to_its_own_player_in_every_two_thumb_game() -> void:
	for id in GAMES:
		var g: Control = await _boot(id)
		var t = g.get("touch")
		if t == null:
			ok(false, "%s has a touch router" % id)
			g.queue_free()
			continue
		# use each game's own touch zones: one point inside a zone of two different players
		var first := {}
		for z in t.zones:
			var pl := int(z["player"])
			if not first.has(pl):
				first[pl] = (z["rect"] as Rect2).get_center()
		if first.size() < 2:
			print("  (%s is turn-based: only one player's zone is active, skipped)" % id)
			g.queue_free()
			await wait_ms(40)
			continue
		var pls: Array = first.keys()
		var pa: int = pls[0]
		var pb: int = pls[1]
		var a_pos: Vector2 = first[pa]
		var b_pos: Vector2 = first[pb]
		g._input(_ev(0, a_pos, true))
		g._input(_ev(1, b_pos, true))
		eq(t.active_count(), 2, "%s: two simultaneous touches tracked" % id)
		eq(t.owner_of(0), pa, "%s: first finger belongs to its zone's player" % id)
		eq(t.owner_of(1), pb, "%s: second finger belongs to the other player" % id)
		for i in 4:
			g._input(_dr(0, a_pos + Vector2(10 * (i + 1), 0), Vector2(10, 0)))
			await tree.process_frame
		eq(t.owner_of(1), pb, "%s: moving one finger leaves the other owned" % id)
		g._input(_ev(0, a_pos, false))
		eq(t.active_count(), 1, "%s: lifting one finger keeps the other held" % id)
		eq(t.owner_of(1), pb, "%s: the remaining finger keeps its player" % id)
		g._input(_ev(1, b_pos, false))
		eq(t.active_count(), 0, "%s: no touch left held (no stuck controls)" % id)
		g.queue_free()
		await wait_ms(40)

func test_quick_tap_speed_counts_both_players_when_tapped_together() -> void:
	var g: Control = await _boot("quickTap")
	var m = g.get("m")
	for i in 5:
		g._input(_ev(0, Vector2(540, 1800), true))
		g._input(_ev(1, Vector2(540, 600), true))
		await tree.process_frame
		g._input(_ev(0, Vector2(540, 1800), false))
		g._input(_ev(1, Vector2(540, 600), false))
		await wait_ms(40)
	var s: Array = m.get("counts")
	ok(s.size() == 2 and int(s[0]) > 0 and int(s[1]) > 0, "both players' simultaneous taps were counted (%s)" % str(s))
	g.queue_free()
	await wait_ms(30)
