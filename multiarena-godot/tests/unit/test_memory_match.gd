extends TestCase
## Memory Match rules, limits, ladder, computer memory and card art.

func _cfg(rows: int = 2, cols: int = 3, players: int = 2, rule: String = "again", extra: Dictionary = {}) -> Dictionary:
	var c := {"rows": rows, "cols": cols, "players": players, "turn_rule": rule, "preview_ms": 0, "time_limit_ms": -1, "move_limit": -1, "seed": 3}
	c.merge(extra, true)
	return c

func _find_pair(e: MmEngine) -> Vector2i:
	for i in e.card_count():
		for j in range(i + 1, e.card_count()):
			if e.identity[i] == e.identity[j] and e.state[i] == MmEngine.DOWN and e.state[j] == MmEngine.DOWN:
				return Vector2i(i, j)
	return Vector2i(-1, -1)

func _find_mismatch(e: MmEngine) -> Vector2i:
	var d := e.face_down_indices()
	for i in d:
		for j in d:
			if i < j and e.identity[i] != e.identity[j]:
				return Vector2i(i, j)
	return Vector2i(-1, -1)

func test_layout_has_exactly_two_of_each_and_is_seeded() -> void:
	for seed_ in 12:
		var l := MmEngine.layout(36, seed_)
		var count := {}
		for v in l:
			count[v] = int(count.get(v, 0)) + 1
		eq(count.size(), 18, "18 identities")
		for k in count:
			eq(count[k], 2, "identity %d twice" % k)
	eq(MmEngine.layout(16, 5), MmEngine.layout(16, 5), "same seed, same layout")
	ok(MmEngine.layout(16, 5) != MmEngine.layout(16, 6), "different seed, different layout")

func test_invalid_configs_are_rejected() -> void:
	ok(not MmEngine.valid_config(_cfg(3, 3)), "odd card count")
	ok(not MmEngine.valid_config(_cfg(2, 3, 2, "again", {"move_limit": 2})), "move limit below pair count")
	ok(MmEngine.valid_config(_cfg(6, 6)), "6x6 is fine")
	ok(not MmEngine.valid_config(_cfg(8, 9)), "too many cards")

func test_match_keeps_the_turn_and_mismatch_passes_it() -> void:
	var e := MmEngine.new(_cfg())
	var p := _find_pair(e)
	e.select(p.x)
	var r := e.select(p.y)
	ok(bool(r["match"]), "pair detected")
	var res := e.resolve()
	eq(e.current, 0, "a match plays again")
	eq(e.scores, [1, 0], "pair scored")
	eq(e.owner[p.x], 0, "card owned")
	eq(e.streak[0], 1, "streak")
	var m := _find_mismatch(e)
	e.select(m.x)
	e.select(m.y)
	res = e.resolve()
	ok(not bool(res["match"]), "mismatch")
	eq(e.current, 1, "turn passes")
	eq(e.state[m.x], MmEngine.DOWN, "cards flipped back")
	eq(e.streak[0], 0, "streak resets")

func test_alternate_rule_passes_after_a_match() -> void:
	var e := MmEngine.new(_cfg(2, 3, 2, "alternate"))
	var p := _find_pair(e)
	e.select(p.x)
	e.select(p.y)
	e.resolve()
	eq(e.current, 1, "turn passes even after a match")

func test_solo_never_passes_the_turn() -> void:
	var e := MmEngine.new(_cfg(2, 3, 1))
	var m := _find_mismatch(e)
	e.select(m.x)
	e.select(m.y)
	e.resolve()
	eq(e.current, 0, "solo stays on seat 0")

func test_refusals() -> void:
	var e := MmEngine.new(_cfg())
	eq(e.refusal(99), "badIndex", "bad index")
	e.select(0)
	eq(e.refusal(0), "alreadyUp", "same card twice")
	var other := 1 if e.identity[1] != e.identity[0] else 2
	e.select(other)
	eq(e.refusal(3), "resolving", "locked while a pair is pending")
	ok(not bool(e.select(3)["ok"]), "select refused")
	e.resolve()
	var p := _find_pair(e)
	e.select(p.x)
	e.select(p.y)
	e.resolve()
	eq(e.refusal(p.x), "matched", "matched cards cannot be flipped")

func test_move_limit_ends_the_game() -> void:
	var e := MmEngine.new(_cfg(3, 4, 1, "again", {"move_limit": 6}))
	var guard := 0
	while not e.is_over() and guard < 50:
		var m := _find_mismatch(e)
		e.select(m.x)
		e.select(m.y)
		e.resolve()
		guard += 1
	eq(e.end_reason, "moves", "out of moves")
	eq(e.attempts, 6, "exactly the allowance")
	eq(e.winner(), -2, "solo failure")
	eq(e.moves_left(), 0, "none left")

func test_time_limit_auto_resolves_and_ends() -> void:
	var e := MmEngine.new(_cfg(2, 3, 1, "again", {"time_limit_ms": 5000}))
	e.tick(2000.0)
	eq(e.time_left_ms(), 3000.0, "clock counts")
	var m := _find_mismatch(e)
	e.select(m.x)
	e.select(m.y)
	var r := e.tick(4000.0)
	eq(r["ended"], "timeout", "time ran out")
	ok(not (r["auto"] as Dictionary).is_empty(), "the pending pair was resolved")
	ok(e.is_over(), "over")
	eq(e.clock_ms, 5000.0, "clock clamped")

func test_preview_shows_everything_then_hides_it() -> void:
	var e := MmEngine.new(_cfg(2, 3, 1, "again", {"preview_ms": 2000}))
	eq(e.phase, "preview", "starts in preview")
	for i in 6:
		eq(e.state[i], MmEngine.UP, "card %d visible" % i)
	ok(not bool(e.select(0)["ok"]), "no flipping during the preview")
	var r := e.tick(2100.0)
	ok(bool(r["preview_ended"]), "preview ended")
	eq(e.phase, "playing", "play starts")
	eq(e.state[0], MmEngine.DOWN, "cards hidden")
	eq(e.clock_ms, 0.0, "the preview does not use the game clock")

func test_winner_and_completion() -> void:
	var e := MmEngine.new(_cfg(2, 3, 2))
	var turn := 0
	while not e.is_over() and turn < 20:
		var p := _find_pair(e)
		e.select(p.x)
		e.select(p.y)
		e.resolve()
		turn += 1
	eq(e.end_reason, "complete", "all pairs found")
	eq(e.winner(), 0, "seat 0 collected everything")
	eq(e.scores, [3, 0], "scores")
	var s := MmEngine.new(_cfg(2, 3, 1))
	while not s.is_over():
		var q := _find_pair(s)
		s.select(q.x)
		s.select(q.y)
		s.resolve()
	eq(s.winner(), 0, "solo clear")

func test_move_allowance_and_ladder_are_achievable() -> void:
	for b in MmConfig.BOARD_IDS:
		for rule in MmConfig.MOVE_FACTOR:
			ok(MmConfig.move_allowance(b, rule) >= int(MmConfig.BOARDS[b]["pairs"]), "%s %s allowance covers the pairs" % [b, rule])
	eq(MmConfig.LADDER.size(), 30, "30 levels")
	for lv in range(1, 31):
		var ch := MmConfig.challenge(lv)
		var cfg := MmConfig.engine_config("progressive", "medium", "again", 90, "normal", 1, false, lv)
		ok(MmEngine.valid_config(cfg), "level %d builds a valid game" % lv)
		eq(cfg["players"], 1, "ladder is solo")
		if int(ch["moves"]) > 0:
			ok(int(ch["moves"]) >= int(MmConfig.BOARDS[ch["board"]]["pairs"]), "level %d has enough tries" % lv)
		ok(MmConfig.describe(ch).length() > 0, "described")

func _play_ai(level_a: String, level_b: String, seed_: int, solo: bool) -> MmEngine:
	var cfg := _cfg(4, 4, 1 if solo else 2, "again", {"seed": seed_})
	var e := MmEngine.new(cfg)
	var brains := [MmAI.new(level_a, seed_ + 1), MmAI.new(level_b, seed_ + 2)]
	var guard := 0
	while not e.is_over() and guard < 400:
		guard += 1
		var seat := e.current
		var b: MmAI = brains[seat]
		var a := b.choose_first(e.face_down_indices())
		var r1 := e.select(a)
		for x in brains:
			x.observe(a, int(r1["identity"]))
		var sec := b.choose_second(e.face_down_indices(), a, int(r1["identity"]))
		var r2 := e.select(sec)
		for x in brains:
			x.observe(sec, int(r2["identity"]))
		var res := e.resolve()
		if bool(res["match"]):
			for x in brains:
				x.discard([res["a"], res["b"]])
		for x in brains:
			x.end_turn()
	return e

func test_computer_only_picks_legal_cards_and_finishes_games() -> void:
	for lv in MmConfig.AI_LEVELS:
		var e := _play_ai(lv, lv, 7, false)
		ok(e.is_over() and e.end_reason == "complete", "%s plays a full game legally" % lv)
		eq(e.matched_pairs(), 8, "%s collected all pairs" % lv)

func test_stronger_computers_need_fewer_tries() -> void:
	var tot := {"beginner": 0, "expert": 0}
	for sd in 25:
		tot["beginner"] += _play_ai("beginner", "beginner", sd + 100, true).attempts
		tot["expert"] += _play_ai("expert", "expert", sd + 100, true).attempts
	ok(int(tot["expert"]) < int(tot["beginner"]) * 0.75, "expert %d tries vs beginner %d over 25 games" % [tot["expert"], tot["beginner"]])
	ok(int(tot["expert"]) / 25.0 <= 14.0, "expert solves 4x4 in about 10 to 14 tries (%.1f)" % (int(tot["expert"]) / 25.0))

func test_computer_memory_is_limited_by_its_profile() -> void:
	var b := MmAI.new("beginner", 1)
	for i in 10:
		b.observe(i, i / 2)
	ok(b.size() <= 2, "beginner remembers at most two cards (%d)" % b.size())
	var x := MmAI.new("expert", 1)
	for i in 10:
		x.observe(i, i / 2)
	eq(x.size(), 10, "expert keeps everything")
	var avail := {}
	for i in 10:
		avail[i] = true
	eq(x.known_pair(avail), [0, 1], "finds the first known pair")
	x.discard([0, 1])
	eq(x.known_pair(avail).size(), 2, "pairs are remembered after others are discarded")
	x.discard([2, 3])
	eq(x.partner_of(1, 2, avail), -1, "no partner once discarded")

func test_computer_takes_a_known_pair() -> void:
	var x := MmAI.new("expert", 4)
	x.observe(3, 7)
	x.observe(9, 7)
	var first := x.choose_first([1, 2, 3, 4, 9])
	ok(first == 3 or first == 9, "starts with a known pair card")
	eq(x.choose_second([1, 2, 4, 9], 3, 7), 9, "completes the pair")

func test_every_card_face_builds() -> void:
	for coll in MmFaces.ids():
		var n := MmFaces.face_count(coll)
		ok(n >= 18, "%s has %d faces" % [coll, n])
		var seen := {}
		for i in n:
			var nm := MmFaces.face_name(coll, i)
			ok(not seen.has(nm), "%s/%s unique" % [coll, nm])
			seen[nm] = true
			ok(MmFaces._cmds(coll, i).size() >= 2, "%s/%s has shapes" % [coll, nm])
