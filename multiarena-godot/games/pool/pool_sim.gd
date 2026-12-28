class_name PoolSim
extends RefCounted
## Billiards physics: a rigid-sphere model with real cloth contact (sliding friction converting spin to roll, rolling resistance, side-spin decay),
## ball-ball impulses with a little friction ("throw") and cushion impulses that exchange side spin for tangential velocity.

class Ball:
	var id := 0
	var x := 0.0
	var y := 0.0
	var vx := 0.0
	var vy := 0.0
	var wx := 0.0
	var wy := 0.0
	var wz := 0.0
	var live := true
	var pocket := -1
	var dropped_at := 0.0
	var rot := Basis.IDENTITY
	func copy() -> Ball:
		var b := Ball.new()
		b.id = id; b.x = x; b.y = y; b.vx = vx; b.vy = vy; b.wx = wx; b.wy = wy; b.wz = wz
		b.live = live; b.pocket = pocket; b.dropped_at = dropped_at; b.rot = rot
		return b
	func moving() -> bool:
		return live and (vx != 0.0 or vy != 0.0 or wx != 0.0 or wy != 0.0)
	func stop() -> void:
		vx = 0.0; vy = 0.0; wx = 0.0; wy = 0.0; wz = 0.0

class Record:
	var first_contact := -1
	var pocketed: Array[Vector2i] = []        # (ball id, pocket)
	var rail_after_contact := false
	var object_balls_on_rail: Dictionary = {}
	var cue_pocketed := false
	var duration := 0.0
	func pocketed_ids() -> Array[int]:
		var out: Array[int] = []
		for p in pocketed:
			out.append(p.x)
		return out

static func make_ball(id: int, x: float, y: float) -> Ball:
	var b := Ball.new()
	b.id = id
	b.x = x
	b.y = y
	return b

static func clone_balls(balls: Array[Ball]) -> Array[Ball]:
	var out: Array[Ball] = []
	for b in balls:
		out.append(b.copy())
	return out

var balls: Array[Ball] = []
var time := 0.0
var record := Record.new()
var events: Array[Dictionary] = []
var emit := true

func _init(src: Array[Ball]) -> void:
	balls = clone_balls(src)
	for b in balls:
		if not b.live:
			b.dropped_at = -1e9

func cue() -> Ball:
	return balls[0]

func is_moving() -> bool:
	for b in balls:
		if b.moving():
			return true
	return false

func take_events() -> Array[Dictionary]:
	var out := events.duplicate()
	events.clear()
	return out

## Cue impact: power and contact offset become linear and angular velocity (spin is a real input, not a visual).
func strike(angle: float, power: float, spin_x: float, spin_y: float) -> void:
	var c := cue()
	if not c.live:
		return
	var off := minf(0.92, Vector2(spin_x, spin_y).length())
	var k := minf(1.0, 0.92 / maxf(off, 1e-9)) if off > 0.0 else 1.0
	var sx := spin_x * k
	var sy := spin_y * k
	var r2 := sx * sx + sy * sy
	var speed := PoolData.MAX_SPEED * pow(clampf(power, 0.0, 1.0), 1.5) * (1.0 - 0.18 * r2)
	var dx := cos(angle)
	var dy := sin(angle)
	c.vx = dx * speed
	c.vy = dy * speed
	var w_top := 1.25 * speed * sy / PoolData.R
	c.wx = -dy * w_top
	c.wy = dx * w_top
	c.wz = -(1.25 * speed * sx) / PoolData.R
	if emit:
		events.append({"type": "cue", "speed": speed})

## Advance by dt using substeps that never let a ball move further than 0.4 R per substep.
func advance(dt: float) -> void:
	var top := 0.0
	for b in balls:
		if b.live:
			top = maxf(top, absf(b.vx) + absf(b.vy))
	var sub := maxi(1, mini(24, ceili(top * dt / (PoolData.R * 0.4))))
	var h := dt / sub
	for i in sub:
		_substep(h)
	record.duration += dt

func run(max_seconds: float = 30.0) -> float:
	var t := 0.0
	while is_moving() and t < max_seconds:
		advance(PoolData.DT)
		t += PoolData.DT
	if is_moving():
		settle_all()
	return t

func settle_all() -> void:
	for b in balls:
		b.stop()

func _substep(h: float) -> void:
	time += h
	var live: Array[Ball] = []
	for b in balls:
		if b.live:
			live.append(b)
	var movers: Array[Ball] = []
	for b in live:
		if b.vx != 0.0 or b.vy != 0.0 or b.wx != 0.0 or b.wy != 0.0 or b.wz != 0.0:
			_cloth(b, h)
			b.x += b.vx * h
			b.y += b.vy * h
			movers.append(b)
	if movers.is_empty():
		return
	_pockets(movers)
	_ball_ball(live, movers)
	_cushions(movers)
	_pockets(movers)

func _cloth(b: Ball, h: float) -> void:
	var R := PoolData.R
	var t := h
	var ux := b.vx - R * b.wy
	var uy := b.vy + R * b.wx
	var um := sqrt(ux * ux + uy * uy)
	if um > 2.0:
		var a := PoolData.MU_SLIDE * PoolData.G
		var ts := minf(t, um / (3.5 * a))
		var ex := ux / um
		var ey := uy / um
		b.vx -= a * ex * ts
		b.vy -= a * ey * ts
		b.wx -= (PoolData.I_FACTOR / R) * a * ey * ts
		b.wy += (PoolData.I_FACTOR / R) * a * ex * ts
		t -= ts
	if t > 0.0:
		var sp := sqrt(b.vx * b.vx + b.vy * b.vy)
		if sp > 0.0:
			var dv := (PoolData.MU_ROLL * PoolData.G + PoolData.DRAG * sp) * t
			if sp <= dv + PoolData.STOP_SPEED * 0.5:
				b.vx = 0.0
				b.vy = 0.0
				b.wx = 0.0
				b.wy = 0.0
			else:
				var f := (sp - dv) / sp
				b.vx *= f
				b.vy *= f
				b.wy = b.vx / R
				b.wx = -b.vy / R
		else:
			b.wx = 0.0
			b.wy = 0.0
	if b.wz != 0.0:
		var d := PoolData.SPIN_DECAY * h
		b.wz = 0.0 if absf(b.wz) <= d else b.wz - signf(b.wz) * d

func _ball_ball(live: Array[Ball], movers: Array[Ball]) -> void:
	var R := PoolData.R
	var D := 2.0 * R
	for pass_i in 2:
		for a in movers:
			for b in live:
				if b == a:
					continue
				# pairs of two movers are handled once (lower id first)
				if (b.vx != 0.0 or b.vy != 0.0 or b.wz != 0.0) and b.id < a.id:
					continue
				var dx := b.x - a.x
				var dy := b.y - a.y
				if dx > D or dx < -D or dy > D or dy < -D:
					continue
				var d2 := dx * dx + dy * dy
				if d2 >= D * D:
					continue
				var d := sqrt(d2)
				var nx := 1.0
				var ny := 0.0
				if d >= 1e-6:
					nx = dx / d
					ny = dy / d
				var rvn := (a.vx - b.vx) * nx + (a.vy - b.vy) * ny
				var over := (D - d) / 2.0
				a.x -= nx * over
				a.y -= ny * over
				b.x += nx * over
				b.y += ny * over
				if rvn <= 0.0:
					continue
				var jn := ((1.0 + PoolData.E_BALL) / 2.0) * rvn
				a.vx -= jn * nx
				a.vy -= jn * ny
				b.vx += jn * nx
				b.vy += jn * ny
				var tx := -ny
				var ty := nx
				var slip := (a.vx - b.vx) * tx + (a.vy - b.vy) * ty + R * (a.wz + b.wz)
				if absf(slip) > 1e-6:
					var js := signf(slip) * minf(absf(slip) / 7.0, PoolData.MU_BALL * jn)
					a.vx -= js * tx
					a.vy -= js * ty
					b.vx += js * tx
					b.vy += js * ty
					a.wz -= PoolData.I_FACTOR * js / R
					b.wz -= PoolData.I_FACTOR * js / R
				if pass_i == 0:
					_on_ball_hit(a, b, rvn)

func _on_ball_hit(a: Ball, b: Ball, speed: float) -> void:
	if record.first_contact < 0 and (a.id == 0 or b.id == 0):
		record.first_contact = b.id if a.id == 0 else a.id
	if emit and speed > 20.0:
		events.append({"type": "ball", "a": a.id, "b": b.id, "speed": speed, "x": (a.x + b.x) / 2.0, "y": (a.y + b.y) / 2.0})

func _cushions(movers: Array[Ball]) -> void:
	var R := PoolData.R
	for b in movers:
		for s in PoolData.SEGMENTS:
			var ex := s[2] - s[0]
			var ey := s[3] - s[1]
			var len2 := ex * ex + ey * ey
			var t := clampf(((b.x - s[0]) * ex + (b.y - s[1]) * ey) / len2, 0.0, 1.0)
			var qx := s[0] + ex * t
			var qy := s[1] + ey * t
			var dx := b.x - qx
			var dy := b.y - qy
			var d2 := dx * dx + dy * dy
			if d2 >= R * R:
				continue
			var side := dx * s[4] + dy * s[5]
			if side < -R:
				continue
			var d := sqrt(d2)
			var nx := dx / d if d > 1e-6 else s[4]
			var ny := dy / d if d > 1e-6 else s[5]
			_bounce(b, nx, ny, R - d)
		for j in PoolData.JAWS:
			var dx2 := b.x - j.x
			var dy2 := b.y - j.y
			var rr := R + PoolData.JAW_R
			var d22 := dx2 * dx2 + dy2 * dy2
			if d22 >= rr * rr:
				continue
			var d3 := sqrt(d22)
			var nx2 := dx2 / d3 if d3 > 1e-6 else 1.0
			var ny2 := dy2 / d3 if d3 > 1e-6 else 0.0
			_bounce(b, nx2, ny2, rr - d3)

func _bounce(b: Ball, nx: float, ny: float, push: float) -> void:
	var R := PoolData.R
	b.x += nx * push
	b.y += ny * push
	var vn := b.vx * nx + b.vy * ny
	if vn >= 0.0:
		return
	var speed := -vn
	var e := PoolData.E_CUSHION - minf(0.08, speed / 90000.0)
	b.vx -= (1.0 + e) * vn * nx
	b.vy -= (1.0 + e) * vn * ny
	var tx := -ny
	var ty := nx
	var ut := b.vx * tx + b.vy * ty - b.wz * R
	if absf(ut) > 1e-6:
		var dvt := -signf(ut) * minf(absf(ut) / 3.5, PoolData.MU_CUSHION * (1.0 + e) * speed)
		b.vx += dvt * tx
		b.vy += dvt * ty
		b.wz += -PoolData.I_FACTOR * dvt / R
	if b.id != 0:
		record.object_balls_on_rail[b.id] = true
	if record.first_contact >= 0:
		record.rail_after_contact = true
	if emit and speed > 15.0:
		events.append({"type": "cushion", "id": b.id, "speed": speed, "x": b.x, "y": b.y})

func _pockets(movers: Array[Ball]) -> void:
	for b in movers:
		if not b.live:
			continue
		for p in PoolData.POCKETS.size():
			var k: Dictionary = PoolData.POCKETS[p]
			var dx := b.x - float(k["x"])
			var dy := b.y - float(k["y"])
			if dx * dx + dy * dy < float(k["r"]) * float(k["r"]):
				var speed := sqrt(b.vx * b.vx + b.vy * b.vy)
				b.live = false
				b.pocket = p
				b.dropped_at = time
				b.stop()
				record.pocketed.append(Vector2i(b.id, p))
				if b.id == 0:
					record.cue_pocketed = true
				if emit:
					events.append({"type": "pocket", "id": b.id, "pocket": p, "speed": speed})
				break

static func overlaps(balls: Array[Ball], x: float, y: float, ignore: int = -1, gap: float = 0.0) -> bool:
	for o in balls:
		if o.live and o.id != ignore and Vector2(o.x - x, o.y - y).length() < 2.0 * PoolData.R + gap:
			return true
	return false

static func in_bounds(x: float, y: float, margin: float = 0.0) -> bool:
	return x >= PoolData.R + margin and x <= PoolData.TL - PoolData.R - margin and y >= PoolData.R + margin and y <= PoolData.TW - PoolData.R - margin
