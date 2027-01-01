class_name PenaltyEngine
extends RefCounted
## Penalty Shootout rules and simulation (ported from the React Native engine). Players are 0 (shoots first) and 1.
## Input is a stream of drag events in logical 360x640 canvas coordinates; the engine never reads nodes.
## Engine events (drained with take_events): launched, dive, impact, resolved, finished, whistle.

const TRAIL_LEN := 24

# ---- swipe recording and analysis -----------------------------------------------------------
class SwipeRec:
	var xs: Array[float] = []
	var ys: Array[float] = []
	var ts: Array[float] = []
	var active := false
	const CAP := 96
	func begin(x: float, y: float, t: float) -> void:
		xs.clear()
		ys.clear()
		ts.clear()
		active = true
		add(x, y, t)
	func add(x: float, y: float, t: float) -> void:
		if not active or not is_finite(x + y + t):
			return
		if xs.size() >= CAP:
			var nx: Array[float] = [xs[0]]
			var ny: Array[float] = [ys[0]]
			var nt: Array[float] = [ts[0]]
			var i := 2
			while i < xs.size():
				nx.append(xs[i])
				ny.append(ys[i])
				nt.append(ts[i])
				i += 2
			xs = nx
			ys = ny
			ts = nt
		xs.append(x)
		ys.append(y)
		ts.append(t)
	func clear() -> void:
		xs.clear()
		ys.clear()
		ts.clear()
		active = false

class Swipe:
	var samples := 0
	var dx := 0.0
	var dy := 0.0
	var length := 0.0
	var duration := 0.0
	var speed := 0.0
	var release_speed := 0.0
	var curvature := 0.0
	var angle := 0.0

static func _path(r: SwipeRec, from: int) -> float:
	var s := 0.0
	for i in range(from + 1, r.xs.size()):
		s += Vector2(r.xs[i] - r.xs[i - 1], r.ys[i] - r.ys[i - 1]).length()
	return s

static func analyze(r: SwipeRec) -> Swipe:
	var o := Swipe.new()
	var n := r.xs.size()
	o.samples = n
	if n == 0:
		return o
	var sx := r.xs[0]
	var sy := r.ys[0]
	o.dx = r.xs[n - 1] - sx
	o.dy = r.ys[n - 1] - sy
	o.length = Vector2(o.dx, o.dy).length()
	o.duration = maxf(0.0, r.ts[n - 1] - r.ts[0])
	o.speed = _path(r, 0) / o.duration if o.duration > 1e-4 else 0.0
	var k := n - 1
	var t_end := r.ts[n - 1]
	while k > 0 and t_end - r.ts[k - 1] <= 0.09:
		k -= 1
	var dtw := t_end - r.ts[k]
	o.release_speed = _path(r, k) / dtw if dtw > 1e-4 else o.speed
	var bend := 0.0
	if o.length > 1e-6:
		for i in range(1, n - 1):
			var px := r.xs[i] - sx
			var py := r.ys[i] - sy
			var side := (o.dx * py - o.dy * px) / o.length
			if absf(side) > absf(bend):
				bend = side
	o.curvature = bend / o.length if o.length > 1e-6 else 0.0
	o.angle = atan2(o.dx, -o.dy) if o.length > 1e-6 else 0.0
	return o

static func swipe_ok(o: Swipe) -> bool:
	if not is_finite(o.length + o.duration + o.dx + o.dy):
		return false
	return o.samples >= PenData.SW_MIN_SAMPLES and o.length >= PenData.SW_MIN_LEN and o.duration >= PenData.SW_MIN_DUR \
		and o.duration <= PenData.SW_MAX_DUR and -o.dy >= PenData.SW_MIN_UP

static func shot_power(length: float, release_speed: float, sens: float = 1.0) -> float:
	if not is_finite(length + release_speed):
		return 0.0
	var by_len := clampf(length / PenData.POWER_LEN_FULL, 0.0, 1.0)
	var by_speed := clampf(release_speed / PenData.POWER_SPEED_FULL, 0.0, 1.0)
	return clampf(((1.0 - PenData.POWER_SPEED_WEIGHT) * by_len + PenData.POWER_SPEED_WEIGHT * by_speed) * sens, 0.0, 1.0)

## Finger path of a swipe sampled once per frame. `bulge` (px) bends the middle of the path to the right of the travel direction.
static func swipe_points(sx: float, sy: float, ex: float, ey: float, duration: float, bulge: float = 0.0, ease_pow: float = 1.25) -> Array[Vector3]:
	var frame := 1.0 / 60.0
	var steps := maxi(2, roundi(duration / frame))
	var dx := ex - sx
	var dy := ey - sy
	var l := sqrt(dx * dx + dy * dy)
	if l == 0.0:
		l = 1.0
	var nx := -dy / l
	var ny := dx / l
	var out: Array[Vector3] = [Vector3(sx, sy, 0.0)]
	for i in range(1, steps + 1):
		var u := float(i) / steps
		var e := pow(u, ease_pow)
		var b := bulge * 4.0 * e * (1.0 - e)
		out.append(Vector3(sx + dx * e + nx * b, sy + dy * e + ny * b, i * frame))
	return out

# ---- state ------------------------------------------------------------------------------------
class Shot:
	var id := 0
	var shooter := 0
	var power := 0.0
	var curve := 0.0
	var curved := false
	var chip := false
	var keeper_touched := false
	var caught := false
	var post_hit := false
	var goal := false
	var crossed_outside := false
	var target_points := 0
	var age := 0.0
	var settle := 0.0
	var resolved := false

var mode := "classic"
var attempts := 5
var guide := true
var local := false
var has_ai := false
var difficulty := "medium"
var ball_ids: Array[String] = ["classic", "crimson"]
var keeper_kit := "classic"
var stadium_id := "classic"
var rng := RandomNumberGenerator.new()

var time := 0.0
var phase := "prepare"        # prepare, flight, resolve
var shot_count := 0
var kick := 0
var shooter := 0
var keeper_player := 1
var flip := false
var sudden := false
var ball := PenPhysics.Body.new()
var keeper := PenKeeper.new()
var world: PenPhysics.World
var recs: Array[SwipeRec] = [SwipeRec.new(), SwipeRec.new()]
var owned := [false, false]
var kg: Array[Dictionary] = [{"active": false, "sx": 0.0, "sy": 0.0, "st": 0.0}, {"active": false, "sx": 0.0, "sy": 0.0, "st": 0.0}]
var taken := [0, 0]
var made := [0, 0]
var points := [0, 0]
var stats: Array[Dictionary] = [_new_stats(), _new_stats()]
var history: Array[Dictionary] = []
var targets: Array[Dictionary] = []
var shot: Shot = null
var last_outcome := ""
var banner := {}
var hold := 0.0
var shake := 0.0
var finished := false
var winner := -2              # -2 undecided, -1 draw
var result_reason := ""
var bumps: Array[Dictionary] = []
var trail: Array[Vector3] = []
var contacts: Array[Dictionary] = []
var _events: Array[Dictionary] = []

func _init(settings: Dictionary = {}, seed_value: int = 1) -> void:
	rng.seed = seed_value
	mode = str(settings.get("mode", "classic"))
	if not PenData.MODES.has(mode):
		mode = "classic"
	var raw := int(settings.get("attempts", 5))
	attempts = 5 if mode == "classic" else (3 if mode == "quick" else clampi(raw, 1, 10))
	guide = bool(settings.get("guide", true))
	local = str(settings.get("play", "ai")) == "local"
	has_ai = not local
	difficulty = str(settings.get("difficulty", "medium"))
	ball_ids = [str(settings.get("ball", "classic")), str(settings.get("ball2", "crimson"))]
	keeper_kit = str(settings.get("keeper", "classic"))
	stadium_id = str(settings.get("stadium", "classic"))
	world = PenPhysics.build_world(keeper.parts())
	ball.radius = PenData.BALL_R
	begin_kick(true)

static func _new_stats() -> Dictionary:
	return {"shots": 0, "goals": 0, "misses": 0, "saves": 0, "post_hits": 0, "curved": 0, "streak": 0, "best_streak": 0, "faced": 0, "points": 0}

func take_events() -> Array[Dictionary]:
	var out := _events.duplicate()
	_events.clear()
	return out

func _emit(ev: Dictionary) -> void:
	_events.append(ev)

# ---- rules ------------------------------------------------------------------------------------
## Is the shoot-out over? Returns {done, winner (0/1/-1 draw), reason, sudden}. Player 0 always kicks first.
static func decide(m: String, n: int, tk: Array, sc: Array, sudden_cap: int = -1) -> Dictionary:
	var regular_done: bool = tk[0] >= n and tk[1] >= n
	if not regular_done:
		var per := 3 if m == "target" else 1
		for pl in 2:
			var rest := n - int(tk[1 - pl])
			if int(sc[pl]) > int(sc[1 - pl]) + maxi(0, rest) * per:
				return {"done": true, "winner": pl, "reason": "decided", "sudden": false}
		return {"done": false, "sudden": false}
	if sc[0] != sc[1] and tk[0] == tk[1] and tk[0] == n:
		return {"done": true, "winner": 0 if sc[0] > sc[1] else 1, "reason": "score", "sudden": false}
	if tk[0] == tk[1]:
		if sc[0] != sc[1]:
			return {"done": true, "winner": 0 if sc[0] > sc[1] else 1, "reason": "suddenDeath" if tk[0] > n else "score", "sudden": tk[0] > n}
		var cap := sudden_cap if sudden_cap >= 0 else (3 if m == "target" else 12)
		if tk[0] - n >= cap:
			return {"done": true, "winner": -1, "reason": "draw", "sudden": true}
	return {"done": false, "sudden": true}

static func shooter_for_kick(k: int) -> int:
	return k % 2

func make_targets() -> Array[Dictionary]:
	var jx := (rng.randf() - 0.5) * 0.3
	var jy := (rng.randf() - 0.5) * 0.2
	var out: Array[Dictionary] = []
	var spec: Array = [[-2.9, 2.0, 0.34, 3], [2.9, 2.0, 0.34, 3], [-2.9, 0.55, 0.36, 3], [2.9, 0.55, 0.36, 3], [-1.1, 1.25, 0.5, 2], [1.1, 1.25, 0.5, 2], [0.0, 1.2, 0.7, 1]]
	for s in spec:
		jx = (rng.randf() - 0.5) * 0.3
		jy = (rng.randf() - 0.5) * 0.2
		out.append({"x": float(s[0]) + jx, "y": float(s[1]) + jy, "r": float(s[2]), "points": int(s[3])})
	return out

func begin_kick(first: bool = false) -> void:
	phase = "prepare"
	shooter = shooter_for_kick(kick)
	keeper_player = 1 - shooter
	flip = local and shooter == 1
	shot = null
	hold = 0.0
	bumps.clear()
	trail.clear()
	banner = {}
	ball.place(0.0, PenData.BALL_R, PenData.SPOT_Z)
	keeper.reset()
	keeper.set_active(mode != "target")
	PenPhysics.rearm(world)
	cancel_gestures()
	targets = make_targets() if mode == "target" else ([] as Array[Dictionary])
	if not first:
		_emit({"type": "kick_ready", "kick": kick})

func cancel_gestures() -> void:
	for i in 2:
		recs[i].clear()
		owned[i] = false
		kg[i]["active"] = false

func ball_screen() -> Vector2:
	var s := PenPhysics.project(0.0, PenData.BALL_R, PenData.SPOT_Z)
	return Vector2(s.x, s.y)

func to_world_screen(x: float, y: float) -> Vector2:
	return Vector2(PenData.W - x, PenData.H - y) if flip else Vector2(x, y)

# ---- input ------------------------------------------------------------------------------------
## One finger event for a player: phase is "start", "move" or "end"; (lx, ly) in logical canvas coordinates, t in seconds.
func drag(player: int, ph: String, lx: float, ly: float, t: float) -> void:
	if finished or player < 0 or player > 1:
		return
	var pt := to_world_screen(lx, ly)
	if player == shooter:
		if phase != "prepare":
			recs[player].clear()
			owned[player] = false
			return
		_shooter_gesture(player, ph, pt, t)
	elif player == keeper_player:
		if phase == "prepare" or phase == "flight":
			_keeper_gesture(player, ph, pt, t)

func _near_ball(pt: Vector2) -> bool:
	return pt.distance_to(ball_screen()) <= PenData.BALL_PICKUP

func _shooter_gesture(pl: int, ph: String, pt: Vector2, t: float) -> void:
	var r := recs[pl]
	if ph == "start":
		r.clear()
		owned[pl] = _near_ball(pt)
		if owned[pl]:
			r.begin(pt.x, pt.y, t)
		return
	if not owned[pl]:
		return
	if ph == "move":
		r.add(pt.x, pt.y, t)
		return
	r.add(pt.x, pt.y, t)
	var res := analyze(r)
	var ok := swipe_ok(res)
	r.clear()
	owned[pl] = false
	if ok:
		launch_from_swipe(res)

## Current aim preview while a swipe is in progress: {active, tx, ty, power}.
func aim_preview(pl: int) -> Dictionary:
	if not owned[pl] or recs[pl].xs.size() < 2:
		return {"active": false}
	var res := analyze(recs[pl])
	var a := _aim_from(res)
	var power := shot_power(res.length, res.release_speed)
	var spin := _spin_from(res)
	# Would releasing now launch a shot? (Duration is judged at release, the rest is known now.)
	var ready := res.samples >= PenData.SW_MIN_SAMPLES and res.length >= PenData.SW_MIN_LEN and -res.dy >= PenData.SW_MIN_UP
	var slow := res.duration > PenData.SW_MAX_DUR
	ready = ready and not slow
	var out := {"active": true, "tx": a.x, "ty": a.y, "power": power, "len": res.length, "spin": spin, "ready": ready, "slow": slow,
		"err_deg": PenData.ERR_BASE + PenData.ERR_POWER * power}
	if ready:
		# The same solve launch_shot() does, without the random aim error, so the drawn path is the real flight line.
		var key := "%.1f|%.1f|%.2f|%.2f" % [a.x, a.y, power, spin]
		if key != _path_key:
			_path_key = key
			var speed := PenData.V_MIN + power * (PenData.V_MAX - PenData.V_MIN)
			var sol := PenPhysics.solve_launch(speed, spin, a.x, a.y, 0.0, PenData.SPOT_Z)
			_path_cache = PenPhysics.flight_path(speed, float(sol["yaw"]), float(sol["pitch"]), spin, 0.0, PenData.SPOT_Z)
		out["path"] = _path_cache
	return out

var _path_key := ""
var _path_cache := PackedVector3Array()

func _spin_from(res: Swipe) -> float:
	var c := res.curvature
	if absf(c) > PenData.CURVE_DEADZONE:
		return -signf(c) * minf(1.0, (absf(c) - PenData.CURVE_DEADZONE) / (PenData.CURVE_FULL - PenData.CURVE_DEADZONE)) * PenData.MAX_SPIN
	return 0.0

func _aim_from(res: Swipe) -> Vector2:
	var bs := ball_screen()
	var w := PenPhysics.unproject(bs.x + res.dx * PenData.REACH, bs.y + res.dy * PenData.REACH, PenData.GOAL_Z)
	return Vector2(clampf(w.x, -PenData.MAX_AIM_X, PenData.MAX_AIM_X), clampf(w.y, PenData.MIN_AIM_Y, PenData.MAX_AIM_Y))

func launch_from_swipe(res: Swipe) -> bool:
	if phase != "prepare" or shot != null:
		return false
	var power := shot_power(res.length, res.release_speed)
	var speed := PenData.V_MIN + power * (PenData.V_MAX - PenData.V_MIN)
	var a := _aim_from(res)
	return launch_shot(power, speed, a.x, a.y, _spin_from(res))

func launch_shot(power: float, speed: float, tx: float, ty: float, spin: float) -> bool:
	if phase != "prepare":
		return false
	phase = "flight"
	var sol := PenPhysics.solve_launch(speed, spin, tx, ty, 0.0, PenData.SPOT_Z)
	var e := deg_to_rad(PenData.ERR_BASE + PenData.ERR_POWER * power)
	var yaw: float = float(sol["yaw"]) + (rng.randf() + rng.randf() - 1.0) * e
	var pitch := clampf(float(sol["pitch"]) + (rng.randf() + rng.randf() - 1.0) * e * 0.7, 0.02, 1.4)
	var cp := cos(pitch)
	ball.place(0.0, PenData.BALL_R, PenData.SPOT_Z)
	ball.launch(Vector3(sin(yaw) * cp * speed, sin(pitch) * speed, cos(yaw) * cp * speed), Vector3(0.0, spin, 0.0))
	var s := Shot.new()
	s.id = shot_count
	s.shooter = shooter
	s.power = power
	s.curve = spin / PenData.MAX_SPIN
	s.curved = absf(spin) > PenData.MAX_SPIN * 0.18
	s.chip = power < PenData.CHIP_POWER and ty > PenData.CHIP_HEIGHT
	shot = s
	trail.clear()
	_emit({"type": "launched", "shooter": shooter, "power": power})
	return true

const KEEPER_SWIPE_MIN_LEN := 38.0
const KEEPER_SWIPE_MIN_SPEED := 280.0
const KEEPER_TAP_MAX := 14.0
const KEEPER_TAP_TIME := 0.28

func _keeper_gesture(pl: int, ph: String, pt: Vector2, t: float) -> void:
	var g := kg[pl]
	if not keeper.active:
		return
	if ph == "start":
		g["active"] = true
		g["sx"] = pt.x
		g["sy"] = pt.y
		g["st"] = t
	elif not bool(g["active"]):
		return
	if ph == "start" or ph == "move":
		var w := PenPhysics.unproject(pt.x, pt.y, PenData.KEEPER_Z)
		keeper.command_move(w.x)
		return
	g["active"] = false
	var dx := pt.x - float(g["sx"])
	var dy := pt.y - float(g["sy"])
	var l := sqrt(dx * dx + dy * dy)
	var dur := maxf(1e-3, t - float(g["st"]))
	if not keeper.can_act():
		return
	if l <= KEEPER_TAP_MAX and dur <= KEEPER_TAP_TIME:
		keeper.command_dive(0, 2)
		return
	if l >= KEEPER_SWIPE_MIN_LEN and l / dur >= KEEPER_SWIPE_MIN_SPEED:
		if absf(dx) < 0.35 * l and dy < 0.0:
			keeper.command_dive(0, 2)
			return
		var d := 1 if dx >= 0.0 else -1
		var lvl := 2 if dy < -0.35 * l else (0 if dy > 0.35 * l else 1)
		keeper.command_dive(d, lvl)

# ---- resolution ------------------------------------------------------------------------------
func resolve_shot(outcome: String, pts_in: int) -> void:
	if shot == null or shot.resolved or finished:
		return
	shot.resolved = true
	if phase != "flight":
		return
	phase = "resolve"
	shot_count += 1
	last_outcome = outcome
	var success := outcome == "goal" or outcome == "target"
	var pts := pts_in if success else 0
	_record(shot.shooter, 1 - shot.shooter, outcome, shot.curved, shot.post_hit, pts)
	taken[shot.shooter] += 1
	if success:
		made[shot.shooter] += 1
	points[shot.shooter] += pts
	history.append({"player": shot.shooter, "outcome": outcome})
	hold = PenData.RESULT_HOLD
	var text := "GOAL!"
	match outcome:
		"target": text = "+%d" % pts
		"save": text = "SAVED!"
		"post": text = "OFF THE POST!"
		"miss": text = "MISSED"
	banner = {"text": text, "ok": success, "save": outcome == "save", "t": 0.0}
	if outcome == "save":
		keeper.celebrate = 1.2
	shake = maxf(shake, 0.5 if success else 0.2)
	_emit({"type": "resolved", "outcome": outcome, "shooter": shot.shooter, "points": pts, "kick": kick, "pos": ball.p})

func _record(sh: int, kp: int, outcome: String, curved: bool, post_hit: bool, pts: int) -> void:
	var a := stats[sh]
	a["shots"] += 1
	if curved:
		a["curved"] += 1
	if post_hit:
		a["post_hits"] += 1
	if keeper.active:
		stats[kp]["faced"] += 1
	if outcome == "goal" or outcome == "target":
		a["goals"] += 1
		a["points"] += pts
		a["streak"] += 1
		if a["streak"] > a["best_streak"]:
			a["best_streak"] = a["streak"]
	else:
		a["streak"] = 0
		if outcome == "save":
			stats[kp]["saves"] += 1
		else:
			a["misses"] += 1

func _handle_contacts() -> void:
	if shot == null:
		return
	for e in contacts:
		var id: String = e["id"]
		if bool(e["solid"]):
			_emit({"type": "impact", "id": id, "impact": float(e["impact"])})
			if id.begins_with("net"):
				if bumps.size() < 6:
					var pos: Vector3 = e["pos"]
					bumps.append({"x": pos.x, "y": pos.y, "z": pos.z, "age": 0.0, "strength": clampf(float(e["impact"]) / 20.0, 0.2, 1.0)})
			elif id == "postL" or id == "postR" or id == "bar":
				shot.post_hit = true
				shake = maxf(shake, clampf(float(e["impact"]) / 30.0, 0.1, 0.6))
			elif id.begins_with("kp-"):
				shot.keeper_touched = true
				if PenKeeper.is_hand(id) and float(e["impact"]) <= PenData.K_CATCH_SPEED and not shot.goal and not shot.caught:
					shot.caught = true
					keeper.caught = true
					ball.v = Vector3.ZERO
					ball.w = Vector3.ZERO
		elif id == "goalLine" and mode != "target":
			if shot.goal or shot.crossed_outside:
				continue
			var p: Vector3 = e["pos"]
			if PenPhysics.inside_opening(p.x, p.y):
				shot.goal = true
				resolve_shot("goal", 1)
			else:
				shot.crossed_outside = true
		elif id == "targetPlane" and mode == "target":
			if shot.goal or shot.crossed_outside:
				continue
			var q: Vector3 = e["pos"]
			var best := 0
			if absf(q.x) <= PenData.HALF_GOAL and q.y >= 0.0 and q.y <= PenData.GOAL_H:
				for t in targets:
					if Vector2(q.x - float(t["x"]), q.y - float(t["y"])).length() <= float(t["r"]) + PenData.BALL_R * 0.4 and int(t["points"]) > best:
						best = int(t["points"])
			if best > 0:
				shot.goal = true
				shot.target_points = best
				resolve_shot("target", best)
			else:
				shot.crossed_outside = true

func _push_trail() -> void:
	trail.append(ball.p)
	if trail.size() > TRAIL_LEN:
		trail.pop_front()

func _step_flight(dt: float) -> void:
	if shot == null:
		return
	if keeper.caught:
		ball.p = Vector3((keeper.hand_l.x + keeper.hand_r.x) / 2.0, (keeper.hand_l.y + keeper.hand_r.y) / 2.0 + 0.05, PenData.KEEPER_Z - 0.15)
		ball.v = Vector3.ZERO
	else:
		contacts.clear()
		PenPhysics.step_ball(world, ball, dt, contacts)
		_handle_contacts()
	_push_trail()
	if shot.resolved:
		return
	shot.age += dt
	if shot.keeper_touched or shot.post_hit:
		shot.settle += dt
	var still := ball.on_ground and ball.speed() < 0.6
	var bad := not is_finite(ball.p.x + ball.p.y + ball.p.z)
	var dead := still or bad or absf(ball.p.x) > PenData.OUT_X or ball.p.z > PenData.OUT_Z or ball.p.z < -6.0 or shot.age > PenData.SHOT_TIMEOUT
	var flagged := "save" if shot.keeper_touched else ("post" if shot.post_hit else "miss")
	if shot.caught:
		resolve_shot("save", 0)
	elif shot.crossed_outside:
		resolve_shot(flagged, 0)
	elif (shot.keeper_touched or shot.post_hit) and shot.settle >= PenData.SAVE_SETTLE:
		resolve_shot(flagged, 0)
	elif dead:
		if bad:
			ball.place(0.0, PenData.BALL_R, PenData.SPOT_Z)
		resolve_shot(flagged, 0)

func step(dt: float) -> void:
	if finished:
		return
	time += dt
	shake = maxf(0.0, shake - dt * 2.2)
	if not banner.is_empty():
		banner["t"] += dt
	for i in range(bumps.size() - 1, -1, -1):
		bumps[i]["age"] += dt
		if float(bumps[i]["age"]) > 0.9:
			bumps.remove_at(i)
	var before := keeper.mode
	keeper.update(dt)
	if before == "windup" and keeper.mode == "dive":
		_emit({"type": "dive"})
	if phase == "flight":
		_step_flight(dt)
	elif phase == "resolve":
		if not keeper.caught:
			contacts.clear()
			PenPhysics.step_ball(world, ball, dt, contacts)
			for e in contacts:
				if bool(e["solid"]):
					_emit({"type": "impact", "id": e["id"], "impact": float(e["impact"]) * 0.5})
		_push_trail()
		hold -= dt
		if hold <= 0.0:
			_next_kick()

func _next_kick() -> void:
	var d := decide(mode, attempts, taken, points)
	sudden = bool(d["sudden"])
	if bool(d["done"]):
		finished = true
		winner = int(d["winner"])
		result_reason = str(d["reason"])
		_emit({"type": "whistle"})
		_emit({"type": "finished", "winner": winner, "reason": result_reason})
		return
	kick += 1
	begin_kick()
	if sudden and taken[0] == taken[1]:
		_emit({"type": "whistle"})

func accuracy(p: int) -> int:
	var s := stats[p]
	return roundi(100.0 * s["goals"] / s["shots"]) if s["shots"] > 0 else 0

func stats_line() -> String:
	if mode == "target":
		return "Points %d – %d  ·  Hits %d/%d – %d/%d" % [points[0], points[1], stats[0]["goals"], stats[0]["shots"], stats[1]["goals"], stats[1]["shots"]]
	return "Goals %d – %d  ·  Saves %d – %d  ·  Post hits %d – %d  ·  Best streak %d – %d" % [points[0], points[1], stats[0]["saves"], stats[1]["saves"], stats[0]["post_hits"], stats[1]["post_hits"], stats[0]["best_streak"], stats[1]["best_streak"]]
