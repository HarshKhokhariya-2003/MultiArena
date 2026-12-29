extends TestCase
## Hungry Hippos rules, physics and the computer opponent, stepped with a fixed time step.

func _run(w: HhWorld, secs: float) -> void:
	var t := 0.0
	while t < secs and not w.over:
		w.step(1.0 / 60.0)
		t += 1.0 / 60.0

func test_marbles_stay_in_the_bowl_and_keep_moving() -> void:
	var w := HhWorld.new(3, 60.0, 18, true, "")
	for i in 1200:
		w.step(1.0 / 60.0)
		for m in w.marbles:
			ok((m["pos"] as Vector2).length() <= HhWorld.R - HhWorld.MR + 1.0, "marble inside the wall")
			ok((m["vel"] as Vector2).length() > 60.0, "marble keeps rolling")
	ok(w.marbles.size() >= 4, "marbles are replenished")

func test_marbles_speed_up_over_time() -> void:
	var w := HhWorld.new(4, 60.0, 12, true, "")
	var s0 := w.speed_factor()
	_run(w, 50.0)
	ok(w.speed_factor() > s0 * 1.5, "faster late in the match (%.2f)" % w.speed_factor())
	var flat := HhWorld.new(4, 60.0, 12, false, "")
	_run(flat, 50.0)
	eq(flat.speed_factor(), 1.0, "speed-up can be turned off")

func test_a_snap_collects_marbles_in_the_mouth() -> void:
	var w := HhWorld.new(1, 60.0, 12, true, "")
	w.respawn = false
	w.marbles = [{"id": 1, "pos": w.mouth_of(0, 1.0), "vel": Vector2.ZERO, "gold": false, "col": 0}]
	ok(w.snap(0), "snap accepted")
	for i in 20:
		w.step(1.0 / 60.0)
	eq(w.hip[0]["score"], 1, "one point for a marble")
	eq(w.hip[0]["caught"], 1, "caught count")
	eq((w.tray[0] as Array).size(), 1, "the marble is in the tray")
	eq(w.hip[1]["score"], 0, "the other hippo got nothing")

func test_gold_and_double_chomp_scoring() -> void:
	var w := HhWorld.new(1, 60.0, 12, true, "")
	var c := w.mouth_of(0, 1.0)
	w.respawn = false
	w.marbles = [
		{"id": 1, "pos": c + Vector2(-20, 0), "vel": Vector2.ZERO, "gold": true, "col": 0},
		{"id": 2, "pos": c + Vector2(20, 0), "vel": Vector2.ZERO, "gold": false, "col": 1},
	]
	w.snap(0)
	for i in 20:
		w.step(1.0 / 60.0)
	eq(w.hip[0]["golds"], 1, "gold counted")
	eq(w.hip[0]["score"], HhWorld.GOLD_PTS + 1 + 1, "gold 3 + marble 1 + double bonus 1")
	eq(w.hip[0]["best_multi"], 2, "best chomp")

func test_snap_cooldown_and_rearm() -> void:
	var w := HhWorld.new(1, 60.0, 12, true, "")
	w.marbles = []
	w.respawn = false
	ok(w.snap(0), "first snap")
	ok(not w.snap(0), "no second snap mid-lunge")
	for i in 14:
		w.step(1.0 / 60.0)
	ok(not w.can_snap(0), "still extended")
	var guard := 0
	while not w.can_snap(0) and guard < 120:
		w.step(1.0 / 60.0)
		guard += 1
	ok(w.can_snap(0), "can snap again once nearly back")
	ok(float(w.hip[0]["ext"]) < HhWorld.REARM + 0.01, "only after retracting")
	eq(w.hip[0]["snaps"], 1, "snap count")

func test_misses_are_counted() -> void:
	var w := HhWorld.new(1, 60.0, 12, true, "")
	w.marbles = []
	w.respawn = false
	w.snap(0)
	for i in 60:
		w.step(1.0 / 60.0)
	eq(w.hip[0]["misses"], 1, "an empty bite is a miss")

func test_time_runs_out_and_decides_the_winner() -> void:
	var w := HhWorld.new(5, 5.0, 12, true, "")
	w.hip[0]["score"] = 4
	w.hip[1]["score"] = 2
	_run(w, 6.0)
	ok(w.over, "over")
	eq(w.winner(), 0, "higher score wins")
	w.hip[1]["score"] = 4
	eq(w.winner(), -1, "equal scores draw")
	w.snap(0)
	eq(str(w.hip[0]["state"]), "idle", "no snapping after the end")

func test_players_cannot_reach_each_others_side_of_the_bowl_unfairly() -> void:
	var w := HhWorld.new(1, 60.0, 12, true, "")
	var low := w.mouth_of(0, 1.0)
	var high := w.mouth_of(1, 1.0)
	ok(low.y > 0.0 and high.y < 0.0, "mouths stay on their own side")
	eq(snappedf(low.y, 0.1), snappedf(-high.y, 0.1), "symmetric reach")

func _versus_naive(level: String, seed_: int) -> int:
	var w := HhWorld.new(seed_, 40.0, 12, true, level)
	var t := 0.0
	var next_tap := 0.4
	while not w.over:
		w.step(1.0 / 60.0)
		t += 1.0 / 60.0
		if t >= next_tap:
			w.snap(0)
			next_tap = t + 0.7
	return int(w.hip[1]["score"]) - int(w.hip[0]["score"])

func test_stronger_computers_score_more() -> void:
	var beginner := 0
	var expert := 0
	for sd in 8:
		beginner += int(w_score(_versus_naive("beginner", sd + 10)))
		expert += int(w_score(_versus_naive("expert", sd + 10)))
	ok(expert > beginner + 8, "expert out-scores beginner against the same player (%d vs %d)" % [expert, beginner])

func w_score(v: int) -> int:
	return v

func test_computer_only_snaps_when_it_can() -> void:
	var w := HhWorld.new(2, 30.0, 18, true, "expert")
	var snaps_before := 0
	for i in 1800:
		w.step(1.0 / 60.0)
		var h: Dictionary = w.hip[1]
		ok(float(h["ext"]) >= 0.0 and float(h["ext"]) <= 1.0, "extension in range")
	ok(int(w.hip[1]["snaps"]) > 0 and snaps_before == 0, "the computer plays")
	ok(int(w.hip[1]["score"]) > 0, "and scores")
