extends TestCase
## Penalty swipe-aim feedback: the preview must describe the shot the engine will actually launch.

func _engine() -> PenaltyEngine:
	return PenaltyEngine.new({"mode": "classic", "play": "ai", "difficulty": "medium"}, 11)

## Feed the first `upto` samples of a swipe from the ball to goal-plane point (tx, ty); returns the engine.
func _partial(e: PenaltyEngine, tx: float, ty: float, dur: float, upto: int, bulge: float = 0.0) -> void:
	var b := e.ball_screen()
	var tg := PenPhysics.project(tx, ty, PenData.GOAL_Z)
	var ex := b.x + (tg.x - b.x) / PenData.REACH
	var ey := b.y + (tg.y - b.y) / PenData.REACH
	var pts := PenaltyEngine.swipe_points(b.x, b.y, ex, ey, dur, bulge)
	for i in mini(upto, pts.size()):
		e.drag(e.shooter, "start" if i == 0 else "move", pts[i].x, pts[i].y, e.time + pts[i].z)

func test_no_preview_until_the_ball_is_grabbed() -> void:
	var e := _engine()
	ok(not bool(e.aim_preview(e.shooter)["active"]), "nothing to preview before a touch")
	e.drag(e.shooter, "start", 20.0, 20.0, e.time)
	ok(not bool(e.aim_preview(e.shooter)["active"]), "a touch far from the ball does not grab it")

func test_preview_path_ends_at_the_aimed_point_on_the_goal_plane() -> void:
	var e := _engine()
	for aim in [Vector2(-2.5, 1.2), Vector2(0.0, 0.9), Vector2(3.0, 2.0)]:
		e = _engine()
		_partial(e, aim.x, aim.y, 0.14, 40)
		var pv := e.aim_preview(e.shooter)
		ok(bool(pv["active"]) and bool(pv["ready"]), "a long upward swipe is a ready shot for %s" % str(aim))
		var path: PackedVector3Array = pv["path"]
		ok(path.size() > 5, "the preview has a flight line")
		var last := path[path.size() - 1]
		ok(absf(last.z - PenData.GOAL_Z) < 0.6, "the line reaches the goal plane (z=%.2f)" % last.z)
		ok(absf(last.x - float(pv["tx"])) < 0.35 and absf(last.y - float(pv["ty"])) < 0.35, "the line ends at the shown landing point (%.2f,%.2f vs %.2f,%.2f)" % [last.x, last.y, float(pv["tx"]), float(pv["ty"])])

func test_preview_matches_the_real_launch() -> void:
	var e := _engine()
	_partial(e, 2.0, 1.5, 0.14, 1000)
	var pv := e.aim_preview(e.shooter)
	var shown := Vector2(float(pv["tx"]), float(pv["ty"]))
	var power := float(pv["power"])
	var spin := float(pv["spin"])
	# Release exactly where the preview was taken (same last sample): the engine launches with the same power, spin and aim.
	var b := e.ball_screen()
	var tg := PenPhysics.project(2.0, 1.5, PenData.GOAL_Z)
	var pts := PenaltyEngine.swipe_points(b.x, b.y, b.x + (tg.x - b.x) / PenData.REACH, b.y + (tg.y - b.y) / PenData.REACH, 0.14)
	var l := pts[pts.size() - 1]
	e.drag(e.shooter, "end", l.x, l.y, e.time + l.z)
	ok(e.phase == "flight", "releasing a valid swipe launches the shot")
	ok(absf(e.shot.power - power) < 0.02, "shot power equals the previewed power (%.3f vs %.3f)" % [e.shot.power, power])
	ok(absf(e.shot.curve - spin / PenData.MAX_SPIN) < 0.01, "shot curve equals the previewed curve")
	ok(shown.x > 0.5 and shown.y > 0.5, "the aim point was to the right and above the floor")

func test_curved_swipe_previews_a_curved_line() -> void:
	var e := _engine()
	_partial(e, 0.0, 1.2, 0.18, 1000, 40.0)
	var pv := e.aim_preview(e.shooter)
	ok(absf(float(pv["spin"])) > PenData.MAX_SPIN * 0.18, "a bent swipe has curve")
	var path: PackedVector3Array = pv["path"]
	var mid := path[path.size() / 2]
	var straight := mid.x - (path[0].x + (path[path.size() - 1].x - path[0].x) * float(path.size() / 2) / float(path.size() - 1))
	ok(absf(straight) > 0.05, "the drawn line bows away from the straight line (%.2f)" % straight)

func test_short_or_sideways_swipes_cancel() -> void:
	var e := _engine()
	var b := e.ball_screen()
	e.drag(e.shooter, "start", b.x, b.y, e.time)
	e.drag(e.shooter, "move", b.x + 4.0, b.y - 10.0, e.time + 0.02)
	e.drag(e.shooter, "move", b.x + 6.0, b.y - 14.0, e.time + 0.04)
	var pv := e.aim_preview(e.shooter)
	ok(bool(pv["active"]) and not bool(pv["ready"]), "a tiny swipe previews as not ready")
	ok(not pv.has("path"), "no flight line is drawn for a swipe that would not launch")
	e.drag(e.shooter, "end", b.x + 6.0, b.y - 14.0, e.time + 0.06)
	ok(e.phase == "prepare", "releasing it cancels: no shot, still the same kick")
	e = _engine()
	b = e.ball_screen()
	e.drag(e.shooter, "start", b.x, b.y, e.time)
	for i in 6:
		e.drag(e.shooter, "move", b.x + 30.0 * (i + 1), b.y - 2.0 * i, e.time + 0.02 * (i + 1))
	ok(not bool(e.aim_preview(e.shooter)["ready"]), "a sideways drag is not a shot")
	e.drag(e.shooter, "end", b.x + 180.0, b.y - 10.0, e.time + 0.2)
	ok(e.phase == "prepare", "a sideways swipe does not launch")

func test_longer_swipe_is_more_powerful_and_spread_grows() -> void:
	var e1 := _engine()
	_partial(e1, 0.0, 1.0, 0.25, 12)
	var e2 := _engine()
	_partial(e2, 0.0, 1.0, 0.10, 1000)
	var p1 := e1.aim_preview(e1.shooter)
	var p2 := e2.aim_preview(e2.shooter)
	ok(float(p2["power"]) > float(p1["power"]), "a longer, faster swipe is more powerful")
	ok(float(p2["err_deg"]) > float(p1["err_deg"]), "the aim-error spread grows with power")

func test_a_swipe_held_too_long_is_flagged_and_cancels() -> void:
	var e := _engine()
	_partial(e, 0.0, 1.0, PenData.SW_MAX_DUR + 0.8, 1000)
	var pv := e.aim_preview(e.shooter)
	ok(bool(pv["slow"]) and not bool(pv["ready"]), "a swipe slower than the limit previews as not ready")
	var b := e.ball_screen()
	var tg := PenPhysics.project(0.0, 1.0, PenData.GOAL_Z)
	e.drag(e.shooter, "end", b.x, b.y + (tg.y - b.y) / PenData.REACH, e.time + PenData.SW_MAX_DUR + 0.8)
	ok(e.phase == "prepare", "releasing it does not launch")
