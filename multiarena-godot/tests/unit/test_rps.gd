extends TestCase
## Rock Paper Scissors rules and computer opponent.

func _h(pairs: Array) -> Array:
	var out := []
	for p in pairs:
		out.append({"p1": p[0], "p2": p[1]})
	return out

func test_standard_rules() -> void:
	eq(RpsRules.outcome("rock", "scissors"), 1, "rock beats scissors")
	eq(RpsRules.outcome("scissors", "paper"), 1, "scissors beats paper")
	eq(RpsRules.outcome("paper", "rock"), 1, "paper beats rock")
	eq(RpsRules.outcome("rock", "paper"), -1, "rock loses to paper")
	eq(RpsRules.outcome("rock", "rock"), 0, "same hand draws")

func test_advanced_rules_are_balanced() -> void:
	for c in RpsRules.ADVANCED:
		var wins := 0
		var losses := 0
		for d in RpsRules.ADVANCED:
			var o := RpsRules.outcome(str(c), str(d))
			if o > 0:
				wins += 1
			elif o < 0:
				losses += 1
			eq(o, -RpsRules.outcome(str(d), str(c)), "%s vs %s is antisymmetric" % [c, d])
		eq(wins, 2, "%s beats exactly two" % c)
		eq(losses, 2, "%s loses to exactly two" % c)
	eq(RpsRules.verb_text("lizard", "spock"), "Lizard poisons Spock", "verb text")
	eq(RpsRules.verb_text("spock", "lizard"), "Lizard poisons Spock", "verb text works from either side")
	eq(RpsRules.verb_text("rock", "rock"), "", "no verb for a draw")

func test_standard_pairs_only_use_standard_hands() -> void:
	var n := 0
	for p in RpsRules.BEATS:
		if bool(p["std"]):
			n += 1
			ok(RpsRules.STANDARD.has(p["w"]) and RpsRules.STANDARD.has(p["l"]), "std pair uses std hands")
	eq(n, 3, "three standard pairs")

func test_tally_and_match_winner() -> void:
	var h := _h([["rock", "scissors"], ["rock", "rock"], ["paper", "scissors"], ["rock", "scissors"], ["rock", "paper"]])
	var t := RpsRules.tally(h)
	eq(int(t["p1"]), 2, "player one wins")
	eq(int(t["p2"]), 2, "player two wins (paper loses to scissors)")
	eq(int(t["draws"]), 1, "one draw")
	eq(int(t["decisive"]), 4, "draws do not count as rounds")
	eq(int(t["longest"]), 1, "best streak")
	eq(int(t["streak"]), 0, "streak reset by a loss")
	eq(RpsRules.match_winner(2, 1, 3), 0, "first to two wins best of three")
	eq(RpsRules.match_winner(1, 2, 3), 1, "player two can win")
	eq(RpsRules.match_winner(2, 2, 5), -1, "best of five needs three")
	eq(RpsRules.match_winner(50, 0, 0), -1, "endless never ends")

func _rng(s: int) -> RandomNumberGenerator:
	var r := RandomNumberGenerator.new()
	r.seed = s
	return r

func test_ai_choices_are_legal_for_the_variant() -> void:
	for lv in RpsAI.LEVELS:
		for v in ["standard", "advanced"]:
			var h := []
			var r := _rng(3)
			for i in 30:
				var c := RpsAI.decide(h, r, str(lv), str(v))
				ok(RpsRules.choices(str(v)).has(c), "%s/%s picked a legal hand (%s)" % [lv, v, c])
				h.append({"p1": str(RpsRules.choices(str(v))[i % 3]), "p2": c})

func _duel(level: String, human: Callable, rounds: int, seed_: int) -> float:
	var r := _rng(seed_)
	var h := []
	var ai_wins := 0
	var human_wins := 0
	for i in rounds:
		var c := RpsAI.decide(h, r, level, "standard")
		var p: String = human.call(h, i)
		h.append({"p1": p, "p2": c})
		var o := RpsRules.outcome(p, c)
		if o < 0:
			ai_wins += 1
		elif o > 0:
			human_wins += 1
	return float(ai_wins) / float(maxi(1, ai_wins + human_wins))

func test_levels_get_stronger() -> void:
	var cycle := func(_h: Array, i: int) -> String: return str(RpsRules.STANDARD[i % 3])
	var repeater := func(_h: Array, _i: int) -> String: return "rock"
	var beginner := _duel("beginner", cycle, 600, 1)
	ok(beginner > 0.4 and beginner < 0.6, "beginner is a coin flip against a cycle (%.2f)" % beginner)
	var hard_vs_repeat := _duel("hard", repeater, 200, 2)
	ok(hard_vs_repeat > 0.8, "hard punishes a repeater (%.2f)" % hard_vs_repeat)
	var expert_vs_cycle := _duel("expert", cycle, 300, 4)
	ok(expert_vs_cycle > 0.75, "expert reads a cycle (%.2f)" % expert_vs_cycle)
	var medium_vs_repeat := _duel("medium", repeater, 200, 5)
	ok(medium_vs_repeat > 0.7, "medium punishes a favourite (%.2f)" % medium_vs_repeat)

func test_expert_is_not_a_fixed_counter() -> void:
	var r := _rng(9)
	var h := []
	var counts := {}
	for i in 40:
		var c := RpsAI.decide(h, r, "expert", "standard")
		h.append({"p1": str(RpsRules.STANDARD[i % 3]), "p2": c})
		counts[c] = int(counts.get(c, 0)) + 1
	ok(counts.size() >= 2, "expert varies its hand")

func test_ai_cannot_see_the_pending_choice() -> void:
	# The same completed history must give the same answer whatever the human is about to pick.
	var h := _h([["rock", "paper"], ["paper", "rock"], ["scissors", "scissors"], ["rock", "rock"]])
	for lv in RpsAI.LEVELS:
		var a := RpsAI.decide(h, _rng(77), str(lv), "standard")
		var b := RpsAI.decide(h.duplicate(true), _rng(77), str(lv), "standard")
		eq(a, b, "%s is a function of history and seed only" % lv)

func test_level_for() -> void:
	eq(RpsAI.level_for("easy", "auto"), "easy", "auto follows easy")
	eq(RpsAI.level_for("hard", "auto"), "hard", "auto follows hard")
	eq(RpsAI.level_for("medium", "auto"), "medium", "auto follows medium")
	eq(RpsAI.level_for("easy", "expert"), "expert", "explicit strength wins")
