extends TestCase
## Naval Battle: board rules and the computer's gunnery.

func _rng(s: int = 1) -> RandomNumberGenerator:
	var r := RandomNumberGenerator.new()
	r.seed = s
	return r

func test_fleets_and_placement_rules() -> void:
	var b := NavalBoard.new(10, "classic")
	eq(b.ships.size(), 5, "five ships in the classic fleet")
	ok(b.place(0, 0, 0, true), "carrier fits at the corner")
	ok(not b.place(1, 0, 0, false), "battleship cannot overlap it")
	ok(b.place(1, 0, 1, true), "battleship below it")
	ok(not b.place(2, 8, 5, true), "a cruiser cannot hang off the edge")
	ok(not b.place(2, 3, 12, true), "nor sit off the board")
	ok(b.place(2, 7, 5, false), "vertical placement")
	eq(b.ship_at(b.cell(7, 6)), 2, "ship lookup by cell")
	eq(b.ship_at(b.cell(9, 9)), -1, "open water")

func test_random_fleets_are_always_legal() -> void:
	for n in [8, 10]:
		for fleet in ["classic", "quick", "armada"]:
			for sd in 30:
				var b := NavalBoard.new(n, fleet)
				b.randomize(_rng(sd))
				ok(b.all_placed(), "%s on %d placed (seed %d)" % [fleet, n, sd])
				var seen := {}
				var total := 0
				for s in b.ships:
					for c in b.ship_cells(s):
						seen[c] = true
						total += 1
				eq(seen.size(), total, "no overlap")

func test_firing_hits_sinks_and_ends_the_game() -> void:
	var b := NavalBoard.new(8, "quick")
	b.place(0, 0, 0, true)     # cruiser 3
	b.place(1, 0, 2, true)     # submarine 3
	b.place(2, 0, 4, false)    # destroyer 2
	eq(b.fire(b.cell(7, 7))["result"], "miss", "open water is a miss")
	eq(b.fire(b.cell(7, 7))["result"], "again", "a cell can only be shot once")
	eq(b.fire(b.cell(0, 0))["result"], "hit", "hit")
	eq(b.fire(b.cell(1, 0))["result"], "hit", "hit again")
	var r := b.fire(b.cell(2, 0))
	eq(r["result"], "sunk", "third cell sinks the cruiser")
	eq((r["cells"] as Array).size(), 3, "sunk ship cells reported")
	eq(b.shots[b.cell(0, 0)], NavalBoard.SUNK, "sunk cells are marked")
	eq(b.ships_left(), 2, "two ships left")
	ok(not b.all_sunk(), "not over")
	for c in b.ship_cells(b.ships[1]) + b.ship_cells(b.ships[2]):
		b.fire(c)
	ok(b.all_sunk(), "fleet destroyed")

func _play(b: NavalBoard, level: String, r: RandomNumberGenerator) -> int:
	var shots := 0
	while not b.all_sunk() and shots < b.size * b.size:
		var c := NavalAI.choose(b, level, r)
		if c < 0:
			break
		b.fire(c)
		shots += 1
	return shots

func test_computer_only_fires_at_fresh_cells_and_finishes_the_game() -> void:
	for lv in NavalAI.LEVELS:
		var b := NavalBoard.new(10, "classic")
		b.randomize(_rng(5))
		var shots := 0
		var seen := {}
		while not b.all_sunk() and shots < 100:
			var c := NavalAI.choose(b, lv, _rng(shots))
			ok(not seen.has(c) and c >= 0, "%s picks a fresh cell" % lv)
			seen[c] = true
			b.fire(c)
			shots += 1
		ok(b.all_sunk(), "%s sinks the whole fleet" % lv)

func test_smarter_levels_need_fewer_shots() -> void:
	var avg := {}
	for lv in NavalAI.LEVELS:
		var total := 0
		for g in 12:
			var b := NavalBoard.new(10, "classic")
			b.randomize(_rng(200 + g))
			total += _play(b, lv, _rng(g))
		avg[lv] = float(total) / 12.0
	ok(avg["hard"] < avg["medium"] and avg["medium"] < avg["easy"], "hard < medium < easy: %s" % str(avg))
	ok(avg["hard"] < 68.0, "hard sinks a classic fleet in under 68 shots on average (%f)" % avg["hard"])
	ok(avg["easy"] > 80.0, "easy is close to random (%f)" % avg["easy"])

func test_hard_finishes_a_damaged_ship() -> void:
	var b := NavalBoard.new(10, "classic")
	b.place(0, 2, 2, true)
	b.place(1, 0, 6, true)
	b.place(2, 0, 8, true)
	b.place(3, 5, 5, false)
	b.place(4, 9, 0, false)
	b.fire(b.cell(4, 2))
	var c := NavalAI.choose(b, "hard", _rng())
	var nb := [b.cell(3, 2), b.cell(5, 2), b.cell(4, 1), b.cell(4, 3)]
	ok(nb.has(c), "next to the hit (%d)" % c)
	b.fire(b.cell(5, 2))
	var c2 := NavalAI.choose(b, "hard", _rng())
	ok([b.cell(3, 2), b.cell(6, 2)].has(c2), "extends along the line (%d)" % c2)
	var m := NavalAI.choose(b, "medium", _rng())
	ok([b.cell(3, 2), b.cell(6, 2)].has(m), "medium also extends the line (%d)" % m)
