class_name BbAI
extends RefCounted
## The computer shooter (player 1). It picks a speed, release angle and direction (anticipating a moving hoop only as far as its skill
## allows), adds the errors of its level, then performs a real swipe whose measured length, speed, angle and duration produce that shot
## through the same analyser, power curve and physics as a finger. It never touches state and is never aim-assisted.

var player := 1
var profile: Dictionary
var rng := RandomNumberGenerator.new()
var _queue: Array[Dictionary] = []
var _clock := 0.0
var _planned: Dictionary = {}
var suspended := false

func _init(difficulty: String, seed_value: int = 9) -> void:
	profile = BbData.AI[difficulty]
	rng.seed = seed_value

func _gauss(sd: float) -> float:
	return (rng.randf() + rng.randf() + rng.randf() - 1.5) * 2.0 * sd

func _push(at: float, ph: String, x: float, y: float) -> void:
	var i := _queue.size()
	while i > 0 and float(_queue[i - 1]["at"]) > at:
		i -= 1
	_queue.insert(i, {"at": at, "phase": ph, "x": x, "y": y})

static func measure(sx: float, sy: float, ex: float, ey: float, dur: float) -> PenaltyEngine.Swipe:
	var pts := PenaltyEngine.swipe_points(sx, sy, ex, ey, dur)
	var r := PenaltyEngine.SwipeRec.new()
	r.begin(pts[0].x, pts[0].y, 0.0)
	for i in range(1, pts.size()):
		r.add(pts[i].x, pts[i].y, pts[i].z)
	return PenaltyEngine.analyze(r)

## Drag events due now: [{player, phase, x, y}] in logical canvas coordinates.
func update(e: BbEngine, dt: float) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	if suspended or e.finished:
		return out
	for l in e.lanes:
		var mine := (l.owner == player) if e.lanes_n == 2 else (e.shooter == player)
		if not mine or l.phase != "prepare":
			continue
		if e.lanes_n == 2 and e.clock <= 0.0 and not e.sudden:
			continue
		var key := "%d:%d" % [l.shots_taken, e.kick]
		if _planned.get(l.index, "") == key:
			continue
		_planned[l.index] = key
		_plan(e, l)
	_clock += dt
	while _queue.size() > 0 and float(_queue[0]["at"]) <= _clock:
		var q: Dictionary = _queue.pop_front()
		out.append({"player": player, "phase": q["phase"], "x": q["x"], "y": q["y"]})
	return out

func _plan(e: BbEngine, l: BbEngine.Lane) -> void:
	var p := profile
	var delay: float = float(p["prepare"]) + rng.randf() * 0.4
	var want: float = float(p["pmin"]) + rng.randf() * (float(p["pmax"]) - float(p["pmin"]))
	var dur: float = BbData.DUR_FLAT + clampf((want - BbData.PITCH_FLAT) / (BbData.PITCH_HIGH - BbData.PITCH_FLAT), 0.0, 1.0) * (BbData.DUR_HIGH - BbData.DUR_FLAT)
	var b := e.ball_screen(l)
	var sx := b.x
	var sy := b.y
	var pitch := BbEngine.pitch_from_duration(measure(sx, sy, sx, sy - 200.0, dur).duration)
	var px := float(l.pos["x"])
	var pz := float(l.pos["z"])
	var lead_k := float(p["lead"])
	var hoop_at := func(t: float) -> float:
		if e.mode == "moving":
			return l.hoop_x + (BbData.hoop_offset(l.move_n, t) - BbData.hoop_offset(l.move_n, e.time)) * lead_k
		return l.hoop_x
	var lead: float = hoop_at.call(e.time + delay + dur + 1.0)
	var speed := NAN
	for _it in 3:
		speed = BbPhysics.solve_speed(px, pz, lead, pitch, BbData.AI_AIM_SHIFT)
		if is_nan(speed):
			return
		lead = hoop_at.call(e.time + delay + dur + BbPhysics.flight_time(px, pz, lead, pitch, speed))
	speed = BbPhysics.solve_speed(px, pz, lead, pitch, BbData.AI_AIM_SHIFT)
	if is_nan(speed):
		return
	var slip := 0.0
	if rng.randf() < float(p["slip"]):
		slip = 0.1 if rng.randf() < 0.5 else -0.1
	speed *= 1.0 + _gauss(float(p["speed_err"])) + slip
	var yaw_world := atan2(lead - px, BbData.HOOP_Z - pz) + _gauss(float(p["yaw_err"]))
	var view_yaw := clampf(yaw_world - l.view.phi, -BbData.MAX_YAW, BbData.MAX_YAW)
	var angle := view_yaw / BbData.YAW_GAIN
	var power := clampf((speed - BbData.V_MIN) / (BbData.V_MAX - BbData.V_MIN), 0.0, 1.0)
	var best_l := 200.0
	var err := INF
	var ll := 60.0
	while ll <= 480.0:
		var r := measure(sx, sy, sx + sin(angle) * ll, sy - cos(angle) * ll, dur)
		var pw := BbEngine.power_of(r.length, r.release_speed, e.sens)
		if absf(pw - power) < err:
			err = absf(pw - power)
			best_l = ll
		ll += 2.0
	var ex := sx + sin(angle) * best_l
	var ey := sy - cos(angle) * best_l
	var pts := PenaltyEngine.swipe_points(sx, sy, ex, ey, dur)
	var t0 := _clock + delay
	for i in pts.size():
		var ph := "start" if i == 0 else ("end" if i == pts.size() - 1 else "move")
		_push(t0 + pts[i].z, ph, pts[i].x + l.x0, pts[i].y)
