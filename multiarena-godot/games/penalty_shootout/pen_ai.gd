class_name PenaltyAI
extends RefCounted
## Computer player (player 1). It never touches game state: it schedules finger events (drags) that go through the same swipe analysis,
## power curve, shot solver and keeper limits as a person's touches. As keeper it learns nothing before the kick and then reacts only
## after its reaction delay, from the ball's position and velocity at that moment.

var player := 1
var shooter_p: Dictionary
var keeper_p: Dictionary
var rng := RandomNumberGenerator.new()
var _queue: Array[Dictionary] = []
var _clock := 0.0
var _planned_shot := -1
var _planned_keeper := -1
var _planned_dive := -1
var _seen_kick := -1
var suspended := false

func _init(difficulty: String, seed_value: int = 7) -> void:
	shooter_p = PenData.SHOOTER_AI[difficulty]
	keeper_p = PenData.KEEPER_AI[difficulty]
	rng.seed = seed_value

func _gauss(sd: float) -> float:
	return (rng.randf() + rng.randf() + rng.randf() - 1.5) * 2.0 * sd

func _push(at: float, ph: String, x: float, y: float) -> void:
	var i := _queue.size()
	while i > 0 and float(_queue[i - 1]["at"]) > at:
		i -= 1
	_queue.insert(i, {"at": at, "phase": ph, "x": x, "y": y})

func _swipe(delay: float, sx: float, sy: float, ex: float, ey: float, dur: float, bulge: float = 0.0, ease_pow: float = 1.25) -> void:
	var pts := PenaltyEngine.swipe_points(sx, sy, ex, ey, dur, bulge, ease_pow)
	var t0 := _clock + delay
	for i in pts.size():
		var ph := "start" if i == 0 else ("end" if i == pts.size() - 1 else "move")
		_push(t0 + pts[i].z, ph, pts[i].x, pts[i].y)

func _point(delay: float, x: float, y: float, hold: float) -> void:
	var t0 := _clock + delay
	_push(t0, "start", x, y)
	_push(t0 + hold, "end", x, y)

## Drag events due now: [{player, phase, x, y}]. Feed each to PenaltyEngine.drag.
func update(e: PenaltyEngine, dt: float) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	if suspended or e.finished:
		return out
	if _seen_kick != e.kick:
		_seen_kick = e.kick
		_queue.clear()
	if e.phase == "prepare" and e.shooter == player and _planned_shot != e.kick:
		_planned_shot = e.kick
		_plan_shot(e)
	if e.phase == "prepare" and e.keeper_player == player and e.keeper.active and _planned_keeper != e.kick:
		_planned_keeper = e.kick
		_plan_position()
	if e.phase == "flight" and e.keeper_player == player and e.keeper.active and e.shot != null and _planned_dive != e.kick and e.shot.age >= float(keeper_p["reaction"]):
		_planned_dive = e.kick
		_plan_dive(e)
	_clock += dt
	while _queue.size() > 0 and float(_queue[0]["at"]) <= _clock:
		var q: Dictionary = _queue.pop_front()
		out.append({"player": player, "phase": q["phase"], "x": q["x"], "y": q["y"]})
	return out

## Power and curvature a scripted swipe would produce, measured with the game's own analyser.
static func scripted(sx: float, sy: float, ex: float, ey: float, dur: float, bulge: float, sens: float = 1.0) -> Dictionary:
	var pts := PenaltyEngine.swipe_points(sx, sy, ex, ey, dur, bulge)
	var r := PenaltyEngine.SwipeRec.new()
	r.begin(pts[0].x, pts[0].y, 0.0)
	for i in range(1, pts.size()):
		r.add(pts[i].x, pts[i].y, pts[i].z)
	var a := PenaltyEngine.analyze(r)
	return {"power": PenaltyEngine.shot_power(a.length, a.release_speed, sens), "curvature": a.curvature}

static func duration_for_power(sx: float, sy: float, ex: float, ey: float, bulge: float, want: float) -> float:
	var best := 0.2
	var err := INF
	var d := 0.07
	while d <= 0.62:
		var p: float = scripted(sx, sy, ex, ey, d, bulge)["power"]
		if absf(p - want) < err:
			err = absf(p - want)
			best = d
		d += 0.03
	return best

func _plan_shot(e: PenaltyEngine) -> void:
	var p := shooter_p
	var kx := e.keeper.x if e.keeper.active else 0.0
	var side := 1 if rng.randf() < 0.5 else -1
	if e.keeper.active and rng.randf() < float(p["reads"]):
		side = (-1 if kx > 0.0 else 1) if absf(kx) > 0.25 else side
	var corner := rng.randf() < float(p["corner"])
	var tx := side * (rng.randf_range(2.7, 3.35) if corner else rng.randf_range(0.7, 2.2))
	var ty := rng.randf_range(0.3, 0.7) if (corner and rng.randf() < 0.55) else (rng.randf_range(1.85, 2.25) if corner else rng.randf_range(0.4, 1.7))
	if e.mode == "target" and e.targets.size() > 0:
		var t: Dictionary = e.targets[rng.randi_range(0, e.targets.size() - 1)]
		if rng.randf() < 0.4 + 0.5 * float(p["corner"]):
			tx = float(t["x"])
			ty = float(t["y"])
	tx += _gauss(float(p["err"]))
	ty += _gauss(float(p["err"]) * 0.6)
	if rng.randf() < float(p["slip"]):
		if rng.randf() < 0.5:
			ty += 1.6
		else:
			tx += side * 1.4
	var power: float = float(p["pmin"]) + rng.randf() * (float(p["pmax"]) - float(p["pmin"]))
	var curve := 0.0
	if rng.randf() < float(p["curve"]):
		curve = 1.0 if rng.randf() < 0.5 else -1.0
	var b := e.ball_screen()
	var tgt := PenPhysics.project(clampf(tx, -PenData.MAX_AIM_X, PenData.MAX_AIM_X), clampf(ty, PenData.MIN_AIM_Y, PenData.MAX_AIM_Y), PenData.GOAL_Z)
	var ex := b.x + (tgt.x - b.x) / PenData.REACH
	var ey := b.y + (tgt.y - b.y) / PenData.REACH
	var l := Vector2(ex - b.x, ey - b.y).length()
	var bulge := curve * 0.16 * l
	var dur := duration_for_power(b.x, b.y, ex, ey, bulge, power)
	_swipe(float(p["prepare"]) + rng.randf() * 0.5, b.x, b.y, ex, ey, dur, bulge)

## Before the kick the keeper just shuffles a little around the centre; it knows nothing about the shot.
func _plan_position() -> void:
	var x := rng.randf_range(-0.7, 0.7) * float(keeper_p["move"])
	var s := PenPhysics.project(x, 0.9, PenData.KEEPER_Z)
	_point(0.25 + rng.randf() * 0.4, s.x, s.y, 0.4)

func _plan_dive(e: PenaltyEngine) -> void:
	var p := keeper_p
	var b := e.ball
	var k := e.keeper
	var c := PenPhysics.predict_to_plane_z(b.p, b.v, Vector3(0.0, b.w.y if bool(p["spin"]) else 0.0, 0.0), PenData.KEEPER_Z)
	if not c.reached:
		return
	var t := c.t
	var px := c.x + _gauss(float(p["err"]))
	var py := maxf(0.0, c.y + _gauss(float(p["err"]) * 0.6))
	if py > 3.2 or absf(px) > 6.0:
		return
	var dx := px - k.x
	var ks := PenPhysics.project(k.x, 0.9, PenData.KEEPER_Z)
	var fall := PenData.K_DIVE_DIST / PenData.K_DIVE_SPEED
	if absf(dx) <= 0.5:
		if py > 1.55:
			_point(maxf(0.0, t - PenData.K_WINDUP - fall * 0.5), ks.x, ks.y, 0.1)
		else:
			var ts := PenPhysics.project(px, 0.9, PenData.KEEPER_Z)
			_point(0.0, ts.x, ts.y, 0.4)
		return
	var dir := 1 if dx > 0.0 else -1
	if rng.randf() < float(p["wrong"]):
		dir = -dir
	var level := 0 if py < 0.75 else (1 if py < 1.6 else 2)
	var reachable := absf(dx) <= PenKeeper.dive_reach() + float(p["margin"]) + 0.6
	if not reachable and rng.randf() >= 0.5:
		return
	var lead := PenData.K_WINDUP + fall * (0.6 + 0.35 * (1.0 - float(p["pos"])))
	var wait := maxf(0.0, t - lead)
	var dur := 0.12
	var ex := ks.x + dir * 110.0
	var ey := ks.y + (-70.0 if level == 2 else (70.0 if level == 0 else 0.0))
	_swipe(maxf(0.0, wait - dur), ks.x, ks.y, ex, ey, dur, 0.0, 1.0)
