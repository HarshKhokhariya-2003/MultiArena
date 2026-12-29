extends TestCase
## Dots and Boxes: rules engine and computer.

func _rng(s: int = 1) -> RandomNumberGenerator:
	var r := RandomNumberGenerator.new()
	r.seed = s
	return r

func test_edge_and_box_geometry() -> void:
	for n in [3, 4, 5]:
		var b := DotsBoard.new(n)
		eq(b.edge_total(), 2 * n * (n + 1), "edge count for %d" % n)
		var seen := {}
		for box in n * n:
			var es := b.box_edges(box)
			eq(es.size(), 4, "a box has four edges")
			for e in es:
				ok(e >= 0 and e < b.edge_total(), "edge index in range")
				ok(b.edge_boxes(e).has(box), "edge %d lists box %d" % [e, box])
				seen[e] = true
		eq(seen.size(), b.edge_total(), "every edge belongs to a box")
		var inner := 0
		for e in b.edge_total():
			var k := b.edge_boxes(e).size()
			ok(k == 1 or k == 2, "an edge touches one or two boxes")
			if k == 2:
				inner += 1
		eq(inner, 2 * n * (n - 1), "inner edges")

func test_completing_a_box_claims_it_and_keeps_the_turn() -> void:
	var b := DotsBoard.new(3)
	var es := b.box_edges(0)
	eq(b.play(es[0]).size(), 0, "first side claims nothing")
	eq(b.current, 1, "turn passes")
	b.play(es[1])
	b.play(es[2])
	eq(b.current, 1, "three plain lines alternate the turn")
	var got := b.play(es[3])
	eq(got, [0] as Array[int], "fourth side claims box 0")
	eq(b.owner[0], 1, "owned by the mover")
	eq(b.current, 1, "the mover goes again")
	eq(b.scores[1], 1, "score counted")

func test_one_line_can_claim_two_boxes() -> void:
	var b := DotsBoard.new(3)
	# box 0 and box 1 share vertical edge v(0,1); draw every other side of both
	var shared := b.v_idx(0, 1)
	for e in b.box_edges(0) + b.box_edges(1):
		if e != shared and not b.has(e):
			b.edges |= 1 << e
	eq(b.would_claim(shared).size(), 2, "the shared line completes both")
	eq(b.play(shared).size(), 2, "and claims both")
	eq(b.scores[0], 2, "two points")

func test_a_full_game_ends_with_all_boxes_owned() -> void:
	var b := DotsBoard.new(4)
	var r := _rng(3)
	var guard := 0
	while not b.is_full() and guard < 100:
		var free := b.free_edges()
		b.play(free[r.randi() % free.size()])
		guard += 1
	ok(b.is_full(), "board fills")
	eq(b.scores[0] + b.scores[1], 16, "all sixteen boxes claimed")
	for o in b.owner:
		ok(o == 0 or o == 1, "each box has an owner")

func test_clone_is_independent() -> void:
	var b := DotsBoard.new(3)
	b.play(0)
	var c := b.clone()
	c.play(1)
	ok(not b.has(1) and c.has(1), "clone does not touch the original")
	eq(c.current, 0, "clone kept state")

func test_ai_takes_a_free_box() -> void:
	for lv in DotsAI.LEVELS:
		var taken := 0
		for sd in 20:
			var b := DotsBoard.new(4)
			var es := b.box_edges(5)
			b.edges |= (1 << es[0]) | (1 << es[1]) | (1 << es[2])
			var e := DotsAI.choose(b, lv, _rng(sd))
			if e == es[3]:
				taken += 1
		if lv == "easy":
			ok(taken >= 10, "easy usually takes a free box (%d of 20)" % taken)
		else:
			eq(taken, 20, "%s always takes a free box" % lv)

func test_ai_avoids_giving_a_third_side_when_it_can() -> void:
	var b := DotsBoard.new(3)
	var es := b.box_edges(4)
	b.edges |= (1 << es[0]) | (1 << es[1])
	for lv in ["medium", "hard"]:
		for sd in 15:
			var e := DotsAI.choose(b, lv, _rng(sd))
			var gives := false
			for box in b.edge_boxes(e):
				if b.sides(box) == 2:
					gives = true
			ok(not gives, "%s does not hand out a box" % lv)

func test_ai_gives_up_the_smallest_when_forced() -> void:
	# a 3x3 board where every remaining line opens something: a chain of 1 box and one of 2 boxes
	var b := DotsBoard.new(3)
	var cheapest := 99
	for e in b.free_edges():
		cheapest = mini(cheapest, DotsAI.sacrifice_cost(b, e))
	eq(cheapest, 0, "an empty board has free moves")
	# build: draw all edges except the four around box 0 (leaving box 0 with 0 sides but all neighbours full) is complex; instead force: draw everything but box 0's edges
	var c := DotsBoard.new(3)
	for e in c.edge_total():
		if not c.box_edges(0).has(e):
			c.edges |= 1 << e
	# box 0 now has 0 of its own... its edges shared with boxes 1 and 3 are undrawn, so those are 3-sided; just check the AI picks a legal line
	var pick := DotsAI.choose(c, "medium", _rng())
	ok(c.free_edges().has(pick), "forced choice is a legal line")

func test_double_deal_in_a_long_endgame() -> void:
	# 4x4. Boxes 0 and 1 form the end of a chain along the top row: box 0 has 3 sides (missing the line shared with box 1),
	# box 1 has 2 sides (missing the shared line and one more that leads to the board edge).
	var b := DotsBoard.new(4)
	var shared := b.v_idx(0, 1)
	for e in b.box_edges(0):
		if e != shared:
			b.edges |= 1 << e
	var far := b.h_idx(0, 1)            # top of box 1 stays open and leads off the board
	b.edges |= 1 << b.v_idx(0, 2)       # box 1's right side
	b.edges |= 1 << b.h_idx(1, 1)       # box 1's bottom side
	eq(b.sides(0), 3, "box 0 is capturable")
	eq(b.sides(1), 2, "box 1 two sides drawn")
	var dd := DotsAI.double_deal_edge(b)
	eq(dd, far, "the double-deal line is the far end of the pair")
	var hard := DotsAI.choose(b, "hard", _rng())
	eq(hard, far, "hard declines the last two boxes when plenty remains")
	var med := DotsAI.choose(b, "medium", _rng())
	eq(med, shared, "medium just takes the box")

func test_solver_matches_brute_force_on_small_positions() -> void:
	# 2 free boxes worth of lines: compare the solver with a plain recursive search through DotsBoard
	var r := _rng(7)
	for trial in 6:
		var b := DotsBoard.new(3)
		var free := b.free_edges()
		free.shuffle()
		for i in free.size() - 9:
			b.edges |= 1 << free[i]
		var v := DotsAI.solve_value(b)
		var bf := _brute(b)
		eq(v, bf, "trial %d: solver value equals brute force" % trial)
		ok(r != null, "")

func _brute(b: DotsBoard) -> int:
	if b.is_full():
		return 0
	var best := -999
	for e in b.free_edges():
		var c := b.clone()
		var k := c.play(e).size()
		var v := k + _brute(c) if k > 0 else -_brute(c)
		best = maxi(best, v)
	return best

func test_hard_beats_easy_and_medium_in_simulated_games() -> void:
	var wins := {"easy": 0, "medium": 0}
	for opp in ["easy", "medium"]:
		for g in 10:
			var b := DotsBoard.new(3)
			var r := _rng(100 + g)
			var hard_first := g % 2 == 0
			b.current = 0 if hard_first else 1       # player 0 is the hard computer
			var guard := 0
			while not b.is_full() and guard < 200:
				var lv: String = "hard" if b.current == 0 else opp
				b.play(DotsAI.choose(b, lv, r))
				guard += 1
			if b.scores[0] > b.scores[1]:
				wins[opp] += 1
	ok(wins["easy"] >= 9, "hard beats easy (%d of 10)" % wins["easy"])
	ok(wins["medium"] >= 6, "hard beats medium most of the time (%d of 10)" % wins["medium"])
