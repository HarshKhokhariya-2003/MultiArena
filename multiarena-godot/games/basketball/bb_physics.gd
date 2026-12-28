class_name BbPhysics
extends RefCounted
## Basketball physics: gravity, drag, backspin Magnus lift, swept collisions with rim (24 capsules), bracket, backboard window, floor and
## walls; the lane camera; and the speed solver used by aim assist and the computer player.

class BoardCol extends PenPhysics.Col:
	var hoop_x := 0.0

class World:
	var cols: Array[PenPhysics.Col] = []
	var floor_col: PenPhysics.Col
	var board: BoardCol
	var ring: Array[PenPhysics.Col] = []
	var bracket: PenPhysics.Col
	var hoop_x := 0.0

## The court from the ball's point of view: a camera behind the ball turned to face the hoop.
class LaneView:
	var width := 360.0
	var focal := 600.0
	var cy := 290.0
	var px := 0.0
	var pz := 0.0
	var phi := 0.0
	var sin_p := 0.0
	var cos_p := 1.0
	func _init(w: float, f: float) -> void:
		width = w
		focal = f
	func set_position(x: float, z: float, hoop_x: float) -> void:
		px = x
		pz = z
		phi = atan2(hoop_x - x, BbData.HOOP_Z - z)
		sin_p = sin(phi)
		cos_p = cos(phi)
	## Depth of a world point in the view direction (metres from the camera).
	func depth(wx: float, wz: float) -> float:
		var dx := wx - px
		var dz := wz - pz
		return dx * sin_p + dz * cos_p + BbData.CAMERA_BACK
	## Screen x, y and scale of a world point.
	func project(wx: float, wy: float, wz: float) -> Vector3:
		var dx := wx - px
		var dz := wz - pz
		var vx := dx * cos_p - dz * sin_p
		var vz := dx * sin_p + dz * cos_p
		var d := maxf(0.05, vz + BbData.CAMERA_BACK)
		var s := focal / d
		return Vector3(width * 0.5 + vx * s, cy - (wy - BbData.CAMERA_Y) * s, s)

static func _cap(id: String, rad: float, rest: float, fric: float) -> PenPhysics.Col:
	var c := PenPhysics.Col.new()
	c.id = id
	c.is_capsule = true
	c.rad = rad
	c.restitution = rest
	c.friction = fric
	return c

static func _plane(id: String, n: Vector3, off: float, rest: float, fric: float, c: PenPhysics.Col = null) -> PenPhysics.Col:
	var p := c if c != null else PenPhysics.Col.new()
	p.id = id
	p.n = n
	p.offset = off
	p.restitution = rest
	p.friction = fric
	return p

static func build_world() -> World:
	var w := World.new()
	w.floor_col = _plane("floor", Vector3.UP, 0.0, 0.8, 0.35)
	w.floor_col.resting = true
	w.board = _plane("board", Vector3(0, 0, -1), -(BbData.HOOP_Z + BbData.BOARD_OFFSET), 0.62, 0.2, BoardCol.new()) as BoardCol
	for i in 24:
		w.ring.append(_cap("rim", BbData.RIM_TUBE, 0.45, 0.25))
	w.bracket = _cap("bracket", 0.03, 0.45, 0.25)
	w.cols = [w.floor_col, w.board]
	for r in w.ring:
		w.cols.append(r)
	w.cols.append(w.bracket)
	w.cols.append(_plane("wall", Vector3(0, 0, -1), -BbData.BACK_WALL_Z, 0.4, 0.5))
	w.cols.append(_plane("wall", Vector3(1, 0, 0), -BbData.FLOOR_HALF_W, 0.4, 0.5))
	w.cols.append(_plane("wall", Vector3(-1, 0, 0), -BbData.FLOOR_HALF_W, 0.4, 0.5))
	w.cols.append(_plane("wall", Vector3(0, -1, 0), -12.0, 0.4, 0.5))
	place_hoop(w, 0.0, true)
	return w

## Slide the hoop sideways: rim, bracket and the backboard window move together.
static func place_hoop(w: World, x: float, force: bool = false) -> void:
	if not force and absf(x - w.hoop_x) < 1e-9:
		return
	w.hoop_x = x
	w.board.hoop_x = x
	var n := w.ring.size()
	for i in n:
		var a0 := TAU * i / n
		var a1 := TAU * (i + 1) / n
		w.ring[i].set_seg(Vector3(x + cos(a0) * BbData.RIM_R, BbData.RIM_Y, BbData.HOOP_Z + sin(a0) * BbData.RIM_R), Vector3(x + cos(a1) * BbData.RIM_R, BbData.RIM_Y, BbData.HOOP_Z + sin(a1) * BbData.RIM_R))
	w.bracket.set_seg(Vector3(x, BbData.RIM_Y, BbData.HOOP_Z + BbData.RIM_R), Vector3(x, BbData.RIM_Y, BbData.HOOP_Z + BbData.BOARD_OFFSET))

# ---- integration ----------------------------------------------------------------------------
static func accel(b: PenPhysics.Body) -> void:
	b.a = -b.v * (BbData.DRAG_K * b.v.length()) + b.w.cross(b.v) * BbData.MAGNUS
	b.a.y -= BbData.GRAVITY

static func integrate(b: PenPhysics.Body, dt: float) -> void:
	b.pp = b.p
	accel(b)
	b.v += b.a * dt
	b.p += b.v * dt
	b.w *= exp(-BbData.SPIN_DECAY * dt)
	b.rot += b.w * dt

static func _sweep(c: PenPhysics.Col, p0: Vector3, p1: Vector3, r: float, out: PenPhysics.Hit) -> bool:
	if c is BoardCol:
		var bc := c as BoardCol
		var d0 := bc.n.dot(p0) - bc.offset - r
		var d1 := bc.n.dot(p1) - bc.offset - r
		if not (d0 >= -1e-4 and d1 < 0.0):
			return false
		var t := 0.0 if d0 <= 0.0 else d0 / (d0 - d1)
		var q := p0 + (p1 - p0) * t
		if absf(q.x - bc.hoop_x) > BbData.BOARD_HALF_W or q.y < BbData.BOARD_BOTTOM or q.y > BbData.BOARD_TOP:
			return false
		out.t = t
		out.n = bc.n
		return true
	return PenPhysics._sweep(c, p0, p1, r, out)

## Advance one body by dt, resolving every contact in time order.
static func step_col(b: PenPhysics.Body, dt: float, cols: Array[PenPhysics.Col], events: Array[Dictionary]) -> void:
	b.pp = b.p
	var remaining := dt
	var was_ground := false
	var hit := PenPhysics.Hit.new()
	for _iter in 6:
		if remaining <= 1e-9:
			break
		accel(b)
		var p1 := b.p + b.v * remaining + b.a * (0.5 * remaining * remaining)
		var best_t := INF
		var best: PenPhysics.Col = null
		var bn := Vector3.ZERO
		for c in cols:
			if _sweep(c, b.p, p1, b.radius, hit) and hit.t < best_t:
				best_t = hit.t
				best = c
				bn = hit.n
		var adv := remaining if best == null else maxf(0.0, best_t) * remaining
		b.p += b.v * adv + b.a * (0.5 * adv * adv)
		b.v += b.a * adv
		b.w *= exp(-BbData.SPIN_DECAY * adv)
		b.rot += b.w * adv
		remaining -= adv
		if best == null:
			break
		var vn_before := b.v.dot(bn)
		if best.resting and absf(vn_before) < 0.8:
			b.v -= bn * vn_before
			b.p.y = maxf(b.p.y, b.radius)
			was_ground = true
			b.w.x = b.v.z / b.radius
			b.w.z = -b.v.x / b.radius
			var f := exp(-BbData.ROLL_FRICTION * remaining)
			b.v.x *= f
			b.v.z *= f
			b.p.x += b.v.x * remaining
			b.p.z += b.v.z * remaining
			remaining = 0.0
			break
		var impact := PenPhysics.bounce(b, bn, minf(best.restitution, 1.0), best.friction, 0.67, Vector3.ZERO)
		b.p += bn * 1e-4
		if impact > 0.0:
			events.append({"id": best.id, "impact": impact, "n": bn, "t": 1.0 - remaining / dt, "pos": b.p})
	b.on_ground = was_ground
	if remaining > 1e-9:
		b.p += b.v * remaining

# ---- launch ----------------------------------------------------------------------------------
## Returns [velocity, spin]. The spin is a fixed backspin about the horizontal axis across the travel direction.
static func launch_vector(speed: float, pitch: float, yaw: float) -> Array[Vector3]:
	var cp := cos(pitch)
	return [Vector3(sin(yaw) * cp * speed, sin(pitch) * speed, cos(yaw) * cp * speed), Vector3(-BbData.BACKSPIN * cos(yaw), 0.0, BbData.BACKSPIN * sin(yaw))]

static var _scratch := PenPhysics.Body.new()

## Where a free-flight shot comes down through the rim plane: Vector3(x, z, t); x is NAN if it never does.
static func rim_crossing(x0: float, z0: float, speed: float, pitch: float, yaw: float) -> Vector3:
	var b := _scratch
	b.place(x0, BbData.RELEASE_Y, z0)
	var lv := launch_vector(speed, pitch, yaw)
	b.launch(lv[0], lv[1])
	var dt := 1.0 / 120.0
	for i in 480:
		integrate(b, dt)
		if b.v.y < 0.0 and b.pp.y > BbData.RIM_Y and b.p.y <= BbData.RIM_Y:
			var f := (b.pp.y - BbData.RIM_Y) / maxf(1e-9, b.pp.y - b.p.y)
			return Vector3(b.pp.x + (b.p.x - b.pp.x) * f, b.pp.z + (b.p.z - b.pp.z) * f, (i + f) * dt)
		if b.p.y < 0.0:
			break
	return Vector3(NAN, 0, 0)

## The launch speed that drops the ball through the rim centre for a release pitch (bisection on the game's own integrator); NAN if none.
static func solve_speed(px: float, pz: float, hoop_x: float, pitch: float, shift: float = 0.0) -> float:
	var yaw := atan2(hoop_x - px, BbData.HOOP_Z - pz)
	var want := Vector2(hoop_x - px, BbData.HOOP_Z - pz).length() - shift
	var lo := 3.0
	var hi := 18.0
	for _i in 28:
		var mid := (lo + hi) / 2.0
		var c := rim_crossing(px, pz, mid, pitch, yaw)
		if is_nan(c.x):
			lo = mid
			continue
		if Vector2(c.x - px, c.y - pz).length() < want:
			lo = mid
		else:
			hi = mid
	var v := (lo + hi) / 2.0
	var c2 := rim_crossing(px, pz, v, pitch, yaw)
	if is_nan(c2.x):
		return NAN
	return v if absf(Vector2(c2.x - px, c2.y - pz).length() - want) < 0.03 else NAN

static func flight_time(px: float, pz: float, hoop_x: float, pitch: float, speed: float) -> float:
	var c := rim_crossing(px, pz, speed, pitch, atan2(hoop_x - px, BbData.HOOP_Z - pz))
	return NAN if is_nan(c.x) else c.z

## Sample a shot's free-flight path (at most max_points points) for the aiming preview.
static func preview_path(x0: float, z0: float, speed: float, pitch: float, yaw: float, max_points: int = 40) -> PackedVector3Array:
	var b := _scratch
	b.place(x0, BbData.RELEASE_Y, z0)
	var lv := launch_vector(speed, pitch, yaw)
	b.launch(lv[0], lv[1])
	var out := PackedVector3Array([b.p])
	var i := 1
	while i < max_points * 3 and out.size() < max_points:
		integrate(b, 1.0 / 120.0)
		if i % 3 == 0:
			out.append(b.p)
		if b.p.y < BbData.RIM_Y - 0.5 and b.v.y < 0.0:
			break
		i += 1
	return out
