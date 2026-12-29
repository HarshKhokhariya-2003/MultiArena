extends TestCase
## Barrier Battle: rules and computer.

func _rng(s: int = 1) -> RandomNumberGenerator:
	var r := RandomNumberGenerator.new()
	r.seed = s
	return r

func test_start_position_and_steps() -> void:
	var b := BarrierBoard.new(9, 10)
	eq(b.pos[0], Vector2i(4, 8), "player 0 bottom centre")
	eq(b.pos[1], Vector2i(4, 0), "player 1 top centre")
	eq(b.moves(0).size(), 3, "three steps from the edge")
	eq(b.dist(0), 8, "eight rows to go")
	ok(b.apply({"t": "m", "to": Vector2i(4, 7)}), "step forward")
	eq(b.turn, 1, "turn passes")
	ok(not b.apply({"t": "m", "to": Vector2i(0, 0)}), "cannot teleport")

func test_barriers_block_and_never_overlap_or_cross() -> void:
	var b := BarrierBoard.new(9, 10)
	ok(b.can_wall(0, true, 3, 7), "legal barrier")
	b.apply({"t": "w", "h": true, "c": 3, "r": 7})
	eq(b.walls_left[0], 9, "stock goes down")
	ok(b.blocked(3, 7, 0, 1), "blocks col 3 downward")
	ok(b.blocked(4, 7, 0, 1), "and col 4")
	ok(not b.blocked(5, 7, 0, 1), "but not col 5")
	ok(not b.can_wall(1, true, 3, 7), "same place refused")
	ok(not b.can_wall(1, true, 4, 7), "overlapping refused")
	ok(not b.can_wall(1, true, 2, 7), "overlapping the other side refused")
	ok(not b.can_wall(1, false, 3, 7), "crossing refused")
	ok(b.can_wall(1, true, 5, 7), "next to it is fine")
	ok(not b.can_wall(1, true, 8, 0), "off the board refused")

func test_cannot_seal_a_pawn_in() -> void:
	var b := BarrierBoard.new(5, 20)
	b.pos[0] = Vector2i(0, 4)
	# wall row 3/4 boundary except the last gap, then try to close it
	for c in [0, 2]:
		b.turn = 1
		ok(b.apply({"t": "w", "h": true, "c": c, "r": 3}), "build the fence %d" % c)
	b.turn = 1
	ok(not b.can_wall(1, true, 3, 3), "the last gap cannot be closed")
	ok(b.dist(0) > 0, "still a route")

func test_jumping() -> void:
	var b := BarrierBoard.new(9, 10)
	b.pos[0] = Vector2i(4, 5)
	b.pos[1] = Vector2i(4, 4)
	var m := b.moves(0)
	ok(m.has(Vector2i(4, 3)), "jump straight over")
	ok(not m.has(Vector2i(4, 4)), "cannot land on the pawn")
	b.hw[3 * 9 + 4] = true     # barrier behind the rival (between rows 3 and 4, cols 4-5)
	m = b.moves(0)
	ok(not m.has(Vector2i(4, 3)), "blocked jump")
	ok(m.has(Vector2i(3, 4)) and m.has(Vector2i(5, 4)), "side steps instead")

func test_winning() -> void:
	var b := BarrierBoard.new(9, 10)
	b.pos[0] = Vector2i(2, 1)
	b.turn = 0
	b.apply({"t": "m", "to": Vector2i(2, 0)})
	eq(b.winner(), 0, "reaching the far row wins")
	ok(not b.apply({"t": "m", "to": Vector2i(3, 0)}), "no moves after the end")

func _play(lv0: String, lv1: String, seed_: int, size: int = 7) -> int:
	var b := BarrierBoard.new(size, 6)
	var r := _rng(seed_)
	while b.winner() < 0 and b.plies < 160:
		var a := BarrierAI.choose(b, lv0 if b.turn == 0 else lv1, r)
		if a.is_empty() or not b.apply(a):
			return -2
	return b.winner()

func test_computer_plays_only_legal_actions_to_the_end() -> void:
	for lv in BarrierAI.LEVELS:
		var w := _play(lv, "medium", 3)
		ok(w >= -1, "%s never makes an illegal action" % lv)
		var w2 := _play("easy", lv, 4)
		ok(w2 >= -1, "%s as second player" % lv)

func test_smarter_computer_wins() -> void:
	var wins := 0
	for s in 6:
		if _play("medium", "easy", s) == 0:
			wins += 1
		if _play("easy", "medium", 50 + s) == 1:
			wins += 1
	ok(wins >= 9, "medium beats easy at least 9 of 12 (%d)" % wins)

func test_hard_blocks_a_runner() -> void:
	var b := BarrierBoard.new(9, 10)
	b.pos[1] = Vector2i(4, 7)
	b.pos[0] = Vector2i(0, 8)
	b.turn = 0
	var a := BarrierAI.choose(b, "hard", _rng())
	ok(a["t"] == "w", "with the rival one step from winning, hard drops a barrier")
