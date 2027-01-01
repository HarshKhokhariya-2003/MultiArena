class_name PenPhysics
extends RefCounted
## Ball physics for Penalty Shootout: gravity, drag, Magnus curl, swept collisions against posts / crossbar / nets / ground /
## goalkeeper parts (capsules), the camera projection, and the shot solver. Pure code; no nodes.

const CAM_X := 0.0
const CAM_Y := 2.6
const CAM_Z := -3.5
const FOCAL := 640.0
const CX := 180.0
const CY := 106.0

class Hit:
	var t := 0.0
	var n := Vector3.ZERO

class Body:
	var p := Vector3.ZERO
	var pp := Vector3.ZERO
	var v := Vector3.ZERO
	var a := Vector3.ZERO
	var w := Vector3.ZERO
	var rot := Vector3.ZERO
	var radius := PenData.BALL_R
	var on_ground := false
	func place(x: float, y: float, z: float) -> void:
		p = Vector3(x, y, z)
		pp = p
		v = Vector3.ZERO
		a = Vector3.ZERO
		w = Vector3.ZERO
		on_ground = false
	func launch(vel: Vector3, spin: Vector3) -> void:
		v = vel
		w = spin
		on_ground = false
	func speed() -> float:
		return v.length()

class Col:
	var id := ""
	var solid := true
	var armed := true
	var resting := false
	var restitution := 0.5
	var friction := 0.3
	var is_capsule := false
	var a := Vector3.ZERO
	var b := Vector3.ZERO
	var rad := 0.05
	var vel := Vector3.ZERO
	var n := Vector3.UP
	var offset := 0.0
	var bounds := 0   # 0 none, 1 net back, 2 net side, 3 net roof
	func set_seg(pa: Vector3, pb: Vector3) -> void:
		a = pa
		b = pb

class World:
	var cols: Array[Col] = []
	var ground: Col
	var goal_line: Col
	var target_plane: Col
	var nets: Array[Col] = []
	var parts: Array[Col] = []

class Cross:
	var x := 0.0
	var y := 0.0
	var t := 0.0
	var reached := false

# ---- camera -------------------------------------------------------------------------------------
## Screen position (x, y) and scale (z) of a world point.
static func project(wx: float, wy: float, wz: float) -> Vector3:
	var d := maxf(0.05, wz - CAM_Z)
	var s := FOCAL / d
	return Vector3(CX + (wx - CAM_X) * s, CY - (wy - CAM_Y) * s, s)

## World (x, y) on the plane z = plane_z that appears at screen (sx, sy).
static func unproject(sx: float, sy: float, plane_z: float) -> Vector2:
	var d := maxf(0.05, plane_z - CAM_Z)
	var s := FOCAL / d
	return Vector2(CAM_X + (sx - CX) / s, CAM_Y - (sy - CY) / s)

# ---- world --------------------------------------------------------------------------------------
static func _capsule(id: String, a: Vector3, b: Vector3, r: float, rest: float, fric: float) -> Col:
	var c := Col.new()
	c.id = id
	c.is_capsule = true
	c.a = a
	c.b = b
	c.rad = r
	c.restitution = rest
	c.friction = fric
	return c

static func _plane(id: String, n: Vector3, off: float, rest: float, fric: float, solid: bool, bounds: int) -> Col:
	var c := Col.new()
	c.id = id
	c.n = n
	c.offset = off
	c.restitution = rest
	c.friction = fric
	c.solid = solid
	c.bounds = bounds
	return c

## Static goal and pitch colliders plus the goalkeeper's body parts (their shapes are updated by the keeper).
static func build_world(keeper_parts: Array[Col]) -> World:
	var wd := World.new()
	var px := PenData.HALF_GOAL + PenData.POST_R
	var by := PenData.GOAL_H + PenData.POST_R
	var gz := PenData.GOAL_Z
	wd.ground = _plane("ground", Vector3.UP, 0.0, 0.58, 0.35, true, 0)
	wd.ground.resting = true
	var post_l := _capsule("postL", Vector3(-px, 0, gz), Vector3(-px, by, gz), PenData.POST_R, 0.62, 0.15)
	var post_r := _capsule("postR", Vector3(px, 0, gz), Vector3(px, by, gz), PenData.POST_R, 0.62, 0.15)
	var bar := _capsule("bar", Vector3(-px, by, gz), Vector3(px, by, gz), PenData.POST_R, 0.62, 0.15)
	var net_back := _plane("netBack", Vector3(0, 0, -1), -(gz + PenData.NET_DEPTH), 0.04, 0.8, true, 1)
	var net_l := _plane("netL", Vector3(1, 0, 0), -PenData.HALF_GOAL, 0.04, 0.8, true, 2)
	var net_r := _plane("netR", Vector3(-1, 0, 0), -PenData.HALF_GOAL, 0.04, 0.8, true, 2)
	var roof := _plane("netTop", Vector3(0, -1, 0), -PenData.GOAL_H, 0.04, 0.8, true, 3)
	# The whole ball must be past the line: its centre reaches goal_z + radius.
	wd.goal_line = _plane("goalLine", Vector3(0, 0, -1), -(gz + 2.0 * PenData.BALL_R), 0.04, 0.8, false, 0)
	wd.target_plane = _plane("targetPlane", Vector3(0, 0, -1), -(gz + PenData.BALL_R), 0.04, 0.8, false, 0)
	wd.nets = [net_back, net_l, net_r, roof]
	wd.parts = keeper_parts
	wd.cols = [wd.ground, post_l, post_r, bar, net_back, net_l, net_r, roof, wd.goal_line, wd.target_plane]
	for p in keeper_parts:
		wd.cols.append(p)
	return wd

static func rearm(wd: World) -> void:
	wd.goal_line.armed = true
	wd.target_plane.armed = true

## True when a ball whose centre is at (x, y) lies entirely inside the goal opening.
static func inside_opening(x: float, y: float, r: float = PenData.BALL_R) -> bool:
	return absf(x) + r <= PenData.HALF_GOAL + 1e-6 and y + r <= PenData.GOAL_H + 1e-6 and y - r >= -1e-3

static func _in_bounds(c: Col, p: Vector3) -> bool:
	var gz := PenData.GOAL_Z
	match c.bounds:
		1:
			return p.z >= gz - 0.2 and p.z <= gz + PenData.NET_DEPTH + 0.2 and absf(p.x) <= PenData.HALF_GOAL + 0.2 and p.y <= PenData.GOAL_H + 0.4
		2:
			return p.z >= gz - 0.3 and p.z <= gz + PenData.NET_DEPTH + 0.2 and p.y <= PenData.GOAL_H + 0.4
		3:
			return p.z >= gz - 0.3 and p.z <= gz + PenData.NET_DEPTH + 0.2 and absf(p.x) <= PenData.HALF_GOAL + 0.2
	return true

# ---- sweeps -------------------------------------------------------------------------------------
static func _ray_sphere(o: Vector3, d: Vector3, c: Vector3, rr: float, out: Hit) -> bool:
	var m := o - c
	var cc := m.dot(m) - rr * rr
	var a := d.dot(d)
	var b := m.dot(d)
	if cc <= 0.0:
		if b >= 0.0:
			return false
		var l := m.length()
		if l == 0.0:
			l = 1.0
		out.t = 0.0
		out.n = m / l
		return true
	if a < 1e-14 or b >= 0.0:
		return false
	var disc := b * b - a * cc
	if disc < 0.0:
		return false
	var t := (-b - sqrt(disc)) / a
	if t < 0.0 or t > 1.0:
		return false
	var q := o + d * t - c
	var ql := q.length()
	if ql == 0.0:
		ql = 1.0
	out.t = t
	out.n = q / ql
	return true

static func sweep_capsule(p0: Vector3, p1: Vector3, r: float, ca: Vector3, cb: Vector3, cr: float, out: Hit) -> bool:
	var d := p1 - p0
	var u0 := cb - ca
	var seg := u0.length()
	var rr := cr + r
	if seg < 1e-9:
		return _ray_sphere(p0, d, ca, rr, out)
	var found := false
	var best := INF
	var tmp := Hit.new()
	var u := u0 / seg
	var m := p0 - ca
	var md := m.dot(u)
	var dd := d.dot(u)
	var pm := m - u * md
	var pd := d - u * dd
	var qa := pd.dot(pd)
	var qb := pm.dot(pd)
	var qc := pm.dot(pm) - rr * rr
	if qa > 1e-14:
		if qc <= 0.0:
			if md >= 0.0 and md <= seg and qb < 0.0:
				var l := pm.length()
				if l == 0.0:
					l = 1.0
				best = 0.0
				out.t = 0.0
				out.n = pm / l
				found = true
		elif qb < 0.0:
			var disc := qb * qb - qa * qc
			if disc >= 0.0:
				var t := (-qb - sqrt(disc)) / qa
				if t >= 0.0 and t <= 1.0:
					var s := md + dd * t
					if s >= 0.0 and s <= seg:
						var q := pm + pd * t
						var l2 := q.length()
						if l2 == 0.0:
							l2 = 1.0
						if t < best:
							best = t
							out.t = t
							out.n = q / l2
							found = true
	if _ray_sphere(p0, d, ca, rr, tmp) and tmp.t < best:
		best = tmp.t
		out.t = tmp.t
		out.n = tmp.n
		found = true
	if _ray_sphere(p0, d, cb, rr, tmp) and tmp.t < best:
		best = tmp.t
		out.t = tmp.t
		out.n = tmp.n
		found = true
	return found

static func _sweep(c: Col, p0: Vector3, p1: Vector3, r: float, out: Hit) -> bool:
	if c.is_capsule:
		return sweep_capsule(p0, p1, r, c.a, c.b, c.rad, out)
	var d0 := c.n.dot(p0) - c.offset - r
	var d1 := c.n.dot(p1) - c.offset - r
	if not (d0 >= -1e-4 and d1 < 0.0):
		return false
	var t := 0.0 if d0 <= 0.0 else d0 / (d0 - d1)
	if c.bounds != 0 and not _in_bounds(c, p0 + (p1 - p0) * t):
		return false
	out.t = t
	out.n = c.n
	return true

# ---- integration --------------------------------------------------------------------------------
static func compute_acceleration(b: Body) -> void:
	var drag := PenData.DRAG_K * b.v.length()
	b.a = -b.v * drag + b.w.cross(b.v) * PenData.MAGNUS
	b.a.y -= PenData.GRAVITY

static func integrate(b: Body, dt: float) -> void:
	b.pp = b.p
	compute_acceleration(b)
	b.v += b.a * dt
	b.p += b.v * dt
	b.w *= exp(-PenData.SPIN_DECAY * dt)
	b.rot += b.w * dt

static func bounce(b: Body, n: Vector3, rest: float, fric: float, inertia_k: float, sv: Vector3) -> float:
	var rv := b.v - sv
	var vn := rv.dot(n)
	if vn >= 0.0:
		return 0.0
	var tv := rv - n * vn
	var tl := tv.length()
	var j := (1.0 + rest) * -vn
	var dvt := Vector3.ZERO
	if tl > 1e-9:
		var cut := minf(fric * j, tl)
		dvt = -(tv / tl) * cut
	b.v = sv + rv + n * j + dvt
	b.w -= n.cross(dvt) * (1.0 / (inertia_k * b.radius))
	return -vn

## Advance one body by dt, resolving every contact in time order (swept, so a fast ball cannot tunnel through a post).
static func step_with_collisions(b: Body, dt: float, cols: Array[Col], events: Array[Dictionary], inertia_k: float = 0.67, rest_thr: float = 0.9) -> void:
	b.pp = b.p
	var remaining := dt
	var was_ground := false
	var hit := Hit.new()
	for _iter in 6:
		if remaining <= 1e-9:
			break
		compute_acceleration(b)
		var p1 := b.p + b.v * remaining + b.a * (0.5 * remaining * remaining)
		var best_t := INF
		var best: Col = null
		var bn := Vector3.ZERO
		for c in cols:
			if not c.armed:
				continue
			if _sweep(c, b.p, p1, b.radius, hit) and hit.t < best_t:
				best_t = hit.t
				best = c
				bn = hit.n
		var adv := remaining if best == null else maxf(0.0, best_t) * remaining
		b.p += b.v * adv + b.a * (0.5 * adv * adv)
		b.v += b.a * adv
		b.w *= exp(-PenData.SPIN_DECAY * adv)
		b.rot += b.w * adv
		remaining -= adv
		if best == null:
			break
		var t_frac := 1.0 - remaining / dt
		if not best.solid:
			events.append({"id": best.id, "impact": 0.0, "n": bn, "solid": false, "t": t_frac, "pos": b.p})
			best.armed = false
			continue
		var sv := best.vel
		var vn_before := (b.v - sv).dot(bn)
		if best.resting and absf(vn_before) < rest_thr:
			b.v -= bn * vn_before
			b.p.y = maxf(b.p.y, b.radius)
			was_ground = true
			b.w.x = b.v.z / b.radius
			b.w.z = -b.v.x / b.radius
			var f := exp(-PenData.ROLL_FRICTION * remaining)
			b.v.x *= f
			b.v.z *= f
			b.p.x += b.v.x * remaining
			b.p.z += b.v.z * remaining
			remaining = 0.0
			break
		var impact := bounce(b, bn, minf(best.restitution, 1.0), best.friction, inertia_k, sv)
		b.p += bn * 1e-4
		if impact > 0.0:
			events.append({"id": best.id, "impact": impact, "n": bn, "solid": true, "t": t_frac, "pos": b.p})
	b.on_ground = was_ground
	if remaining > 1e-9:
		b.p += b.v * remaining

## One 1/60 s step in SUBSTEPS swept substeps. Inside the net the ball loses energy quickly.
static func step_ball(wd: World, ball: Body, dt: float, events: Array[Dictionary]) -> void:
	var h := dt / PenData.SUBSTEPS
	for _i in PenData.SUBSTEPS:
		step_with_collisions(ball, h, wd.cols, events)
		if ball.p.z > PenData.GOAL_Z + PenData.BALL_R and absf(ball.p.x) < PenData.HALF_GOAL:
			ball.v *= exp(-3.2 * h)

# ---- prediction and launch solver ---------------------------------------------------------------
static var _scratch := Body.new()
static var _cross := Cross.new()

static func predict_to_plane_z(pos: Vector3, vel: Vector3, spin: Vector3, plane_z: float, dt: float = 1.0 / 90.0, max_t: float = 2.2) -> Cross:
	var b := _scratch
	b.place(pos.x, pos.y, pos.z)
	b.launch(vel, spin)
	var t := 0.0
	var out := _cross
	out.reached = false
	var steps := int(ceil(max_t / dt))
	var z0 := pos.z
	for _i in steps:
		integrate(b, dt)
		t += dt
		if b.p.z >= plane_z and b.pp.z < plane_z:
			var f := (plane_z - b.pp.z) / ((b.p.z - b.pp.z) if b.p.z != b.pp.z else 1.0)
			out.x = b.pp.x + (b.p.x - b.pp.x) * f
			out.y = b.pp.y + (b.p.y - b.pp.y) * f
			out.t = t - dt + dt * f
			out.reached = true
			return out
		if b.p.y < -1.0 or (b.v.z <= 0.0 and b.p.z < z0):
			break
	out.x = b.p.x
	out.y = b.p.y
	out.t = t
	return out

## Points (world space) of a free-flight shot, sampled every `every` integration steps, up to the goal plane. Uses the exact integrator the
## real ball uses (drag, gravity, Magnus), so the preview is the path the shot takes before the keeper, woodwork and aim error.
static func flight_path(speed: float, yaw: float, pitch: float, spin: float, x0: float, z0: float, every: int = 3) -> PackedVector3Array:
	var out := PackedVector3Array()
	var b := _scratch
	var cp := cos(pitch)
	b.place(x0, PenData.BALL_R, z0)
	b.launch(Vector3(sin(yaw) * cp * speed, sin(pitch) * speed, cos(yaw) * cp * speed), Vector3(0, spin, 0))
	out.append(b.p)
	var dt := 1.0 / 90.0
	for i in int(ceil(2.2 / dt)):
		integrate(b, dt)
		if (i + 1) % every == 0:
			out.append(b.p)
		if b.p.z >= PenData.GOAL_Z and b.pp.z < PenData.GOAL_Z:
			out.append(b.p)
			break
		if b.p.y < 0.0 or (b.v.z <= 0.0 and b.p.z < z0):
			break
	return out

static func _fly(speed: float, yaw: float, pitch: float, spin: float, x0: float, z0: float) -> Cross:
	var cp := cos(pitch)
	return predict_to_plane_z(Vector3(x0, PenData.BALL_R, z0), Vector3(sin(yaw) * cp * speed, sin(pitch) * speed, cos(yaw) * cp * speed), Vector3(0, spin, 0), PenData.GOAL_Z)

## Launch direction that sends the ball through (tx, ty) on the goal plane at the given speed and spin, using the same drag, gravity
## and Magnus model the ball flies with. The lowest pitch that reaches the height wins; if nothing reaches it the closest try is used
## and the shot falls short (weak shots are weak). Returns {yaw, pitch, x, y}.
static func solve_launch(speed: float, spin: float, tx: float, ty: float, x0: float, z0: float) -> Dictionary:
	var yaw := atan2(tx - x0, PenData.GOAL_Z - z0)
	var best_pitch := 0.1
	for _it in 2:
		best_pitch = 0.1
		var best_err := INF
		var low_ok := -1.0
		var deg := 2
		while deg <= 74:
			var pitch := deg_to_rad(float(deg))
			var c := _fly(speed, yaw, pitch, spin, x0, z0)
			var err := (c.y - ty) if c.reached else -9.0
			if c.reached and absf(err) < 0.12 and low_ok < 0.0:
				low_ok = pitch
				break
			if absf(err) < best_err:
				best_err = absf(err)
				best_pitch = pitch
			deg += 3
		if low_ok >= 0.0:
			best_pitch = low_ok
		for _r in 3:
			var c := _fly(speed, yaw, best_pitch, spin, x0, z0)
			if not c.reached:
				break
			var e := c.y - ty
			if absf(e) < 0.02:
				break
			var y1 := c.y
			var c2 := _fly(speed, yaw, best_pitch + 0.01, spin, x0, z0)
			var slope := (c2.y - y1) / 0.01
			if not c2.reached or absf(slope) < 0.5:
				break
			best_pitch = clampf(best_pitch - e / slope, 0.02, 1.31)
		var c3 := _fly(speed, yaw, best_pitch, spin, x0, z0)
		if c3.reached:
			yaw += atan2(tx - c3.x, PenData.GOAL_Z - z0)
	var cf := _fly(speed, yaw, best_pitch, spin, x0, z0)
	return {"yaw": yaw, "pitch": best_pitch, "x": cf.x, "y": cf.y}
