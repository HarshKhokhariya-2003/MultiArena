class_name GolfSim
extends RefCounted
## 2.5-D golf physics (ported from the original game): planar rolling with surface friction, slope acceleration, segment/capsule collisions
## (walls, spinning windmill blades, sliding blocks, gates, bumpers), ramps that climb to a second level or launch the ball, hole capture with
## lip-outs, and water / out-of-bounds hazards. Obstacle motion is a pure function of the simulation clock t.

class Ball:
	var x := 0.0
	var y := 0.0
	var vx := 0.0
	var vy := 0.0
	var z := 0.0
	var vz := 0.0
	var level := 0
	var holed := false
	func copy() -> Ball:
		var b := Ball.new()
		b.x = x; b.y = y; b.vx = vx; b.vy = vy; b.z = z; b.vz = vz; b.level = level; b.holed = holed
		return b

static func new_ball(p: Vector2, level: int = 0) -> Ball:
	var b := Ball.new()
	b.x = p.x
	b.y = p.y
	b.level = level
	return b

var hole: GolfHole
var ball: Ball
var t := 0.0
var events: Array[Dictionary] = []
var emit := true
var outcome := ""            # "", rest, holed, water, oob, timeout
var stroke_start := Vector2.ZERO
var _elapsed := 0.0
var _last_surface := "green"
var _lipped := false

func _init(h: GolfHole, b: Ball, t0: float = 0.0) -> void:
	hole = h
	ball = b.copy()
	t = t0
	stroke_start = Vector2(b.x, b.y)

func putt(angle: float, power: float) -> void:
	var sp := GolfData.MAX_SPEED * clampf(power, 0.0, 1.0)
	ball.vx = cos(angle) * sp
	ball.vy = sin(angle) * sp
	if emit:
		events.append({"type": "putt", "speed": sp})

func take_events() -> Array[Dictionary]:
	var out := events.duplicate()
	events.clear()
	return out

func surface_at(x: float, y: float, level: int) -> String:
	var s := "green"
	for r in hole.regions:
		if int(r["level"]) == level and GolfHole.in_shape(r["shape"], x, y):
			s = r["surface"]
	return s

func on_ground(x: float, y: float, level: int) -> bool:
	for f in hole.footprints:
		if int(f["level"]) == level and GolfHole.in_poly(f["pts"], x, y):
			return true
	return hole.in_ramp(x, y)

## The ramp under (x, y): {r, progress, len} or an empty dictionary.
func ramp_at(x: float, y: float) -> Dictionary:
	for r in hole.ramps:
		if x < r["x"] or x > r["x"] + r["w"] or y < r["y"] or y > r["y"] + r["h"]:
			continue
		var dir: Vector2 = r["dir"]
		var ln: float = absf(r["w"] * dir.x) + absf(r["h"] * dir.y)
		var cx: float = r["x"] + r["w"] / 2.0
		var cy: float = r["y"] + r["h"] / 2.0
		var prog := clampf(((x - cx) * dir.x + (y - cy) * dir.y) / ln + 0.5, 0.0, 1.0)
		return {"r": r, "progress": prog, "len": ln}
	return {}

func step(dt: float = GolfData.DT) -> void:
	if outcome != "":
		return
	t += dt
	_elapsed += dt
	if _elapsed > GolfData.MAX_TIME:
		_settle("timeout")
		return
	var sp0 := Vector2(ball.vx, ball.vy).length()
	var sub := 2 if sp0 > 330.0 else 1
	var d := dt / sub
	for i in sub:
		if outcome != "":
			break
		_advance(d)

func run(max_seconds: float = GolfData.MAX_TIME) -> String:
	var n := 0
	var mx := ceili(max_seconds / GolfData.DT)
	while outcome == "" and n < mx:
		step()
		n += 1
	if outcome == "":
		_settle("timeout")
	return outcome if outcome != "" else "rest"

func _advance(dt: float) -> void:
	var b := ball
	if b.z > 0.0 or b.vz != 0.0:
		_fly(dt)
		return
	var surf := surface_at(b.x, b.y, b.level)
	if surf != _last_surface:
		if surf == "sand" and emit and Vector2(b.vx, b.vy).length() > 30.0:
			events.append({"type": "sand"})
		_last_surface = surf
	var sp: Dictionary = GolfData.SURFACES[surf]
	var ax := 0.0
	var ay := 0.0
	for s in hole.slopes:
		if int(s["level"]) == b.level and GolfHole.in_shape(s["shape"], b.x, b.y):
			ax += s["ax"]
			ay += s["ay"]
	var ramp := ramp_at(b.x, b.y)
	if not ramp.is_empty() and float(ramp["r"]["launch"]) == 0.0:
		var r: Dictionary = ramp["r"]
		var dir: Vector2 = r["dir"]
		var a: float = GolfData.GRAVITY * GolfData.RAMP_GRAVITY * float(r["rise"]) / float(ramp["len"])
		ax -= dir.x * a
		ay -= dir.y * a
	b.vx += ax * dt
	b.vy += ay * dt
	var s := Vector2(b.vx, b.vy).length()
	var decel: float = sp["decel"]
	if s > 0.0:
		var dec: float = decel * dt + float(sp["drag"]) * s * dt
		if s <= dec and Vector2(ax, ay).length() <= decel + 1.0:
			b.vx = 0.0
			b.vy = 0.0
		elif s > dec:
			var f := (s - dec) / s
			b.vx *= f
			b.vy *= f
		else:
			b.vx = 0.0
			b.vy = 0.0
	b.x += b.vx * dt
	b.y += b.vy * dt
	_collide(float(sp["bounce"]))
	_update_ramp(ramp)
	if outcome != "":
		return
	if _capture_check(dt):
		return
	_hazards()
	if outcome != "":
		return
	if Vector2(b.vx, b.vy).length() < GolfData.STOP_SPEED and Vector2(ax, ay).length() <= decel + 1.0:
		_settle("rest")

func _update_ramp(before: Dictionary) -> void:
	var b := ball
	var now := ramp_at(b.x, b.y)
	if not now.is_empty():
		b.z = float(now["r"]["rise"]) * float(now["progress"])
		return
	if not before.is_empty():
		var r: Dictionary = before["r"]
		if float(r["launch"]) > 0.0:
			var s := Vector2(b.vx, b.vy).length()
			if s > 25.0:
				b.vz = s * float(r["launch"])
				b.z = 0.01
				if emit:
					events.append({"type": "launch", "speed": s})
			return
		b.level = 1 if float(before["progress"]) > 0.5 else 0
		b.z = 0.0

func _fly(dt: float) -> void:
	var b := ball
	b.x += b.vx * dt
	b.y += b.vy * dt
	b.vz -= GolfData.GRAVITY * dt
	b.z += b.vz * dt
	_collide(0.8)
	if b.z <= 0.0:
		var impact := absf(b.vz)
		b.z = 0.0
		var lvl := 0
		for f in hole.footprints:
			if int(f["level"]) == 1 and GolfHole.in_poly(f["pts"], b.x, b.y):
				lvl = 1
		b.level = lvl
		if impact > 140.0:
			b.vz = impact * 0.25
			b.z = 0.01
			if emit:
				events.append({"type": "land", "speed": impact})
			return
		b.vz = 0.0
		b.vx *= 0.6
		b.vy *= 0.6
		if emit:
			events.append({"type": "land", "speed": impact})
		_hazards()

# ---- moving obstacles --------------------------------------------------------------------------------
static func mover_state(m: Dictionary, t: float) -> Dictionary:
	var k: String = m["t"]
	if k == "windmill":
		return {"angle": float(m["phase"]) + float(m["speed"]) * t}
	if k == "slider":
		var w := TAU / float(m["period"])
		var u := 0.5 - 0.5 * cos(w * t + float(m["phase"]))
		var du := 0.5 * w * sin(w * t + float(m["phase"]))
		var a: Dictionary = m["a"]
		var b: Dictionary = m["b"]
		var dx: float = float(b["x"]) - float(a["x"])
		var dy: float = float(b["y"]) - float(a["y"])
		return {"cx": float(a["x"]) + dx * u, "cy": float(a["y"]) + dy * u, "vx": dx * du, "vy": dy * du}
	if k == "gate":
		var ph := fposmod(t / float(m["period"]) + float(m["phase"]), 1.0)
		return {"open": ph < float(m["openFrac"])}
	return {}

static func water_active(hz: Dictionary, t: float) -> bool:
	var timed: Dictionary = hz["timed"]
	if timed.is_empty():
		return true
	var u := fposmod(t / float(timed["period"]) + float(timed["phase"]), 1.0)
	return u >= float(timed["openFrac"])

func _collide(bounce: float) -> void:
	var b := ball
	var R := GolfData.BALL_R
	for wi in hole.walls_near(b.x, b.y):
		if hole.wlevel[wi] != b.level or b.z >= hole.wheight[wi]:
			continue
		var ax := hole.wax[wi]
		var ay := hole.way[wi]
		var bx := hole.wbx[wi]
		var by := hole.wby[wi]
		if minf(ax, bx) - R > b.x or maxf(ax, bx) + R < b.x or minf(ay, by) - R > b.y or maxf(ay, by) + R < b.y:
			continue
		var e := hole.wbounce[wi]
		_bounce_seg(ax, ay, bx, by, 0.0, 0.0, 0.0, 0.0, 0.0, R, bounce if e < 0.0 else e, "wall")
	for m in hole.movers:
		var k: String = m["t"]
		if k == "block":
			continue
		var ms := mover_state(m, t)
		if k == "windmill":
			var ang: float = ms["angle"]
			var om: float = m["speed"]
			var th: float = float(m.get("thick", 5.0)) / 2.0
			var blades: int = int(m["blades"])
			var mx: float = m["x"]
			var my: float = m["y"]
			var ln: float = m["len"]
			var dxm := b.x - mx
			var dym := b.y - my
			if dxm * dxm + dym * dym < (ln + R + th + 2.0) * (ln + R + th + 2.0):
				for i in blades:
					var a := ang + i * TAU / blades
					_bounce_seg(mx, my, mx + cos(a) * ln, my + sin(a) * ln, 0.0, 0.0, om, mx, my, R + th, 0.7, "blade")
				_bounce_circle(mx, my, 7.0 + R, 0.6, 0.0, false)
		elif k == "slider":
			var cx: float = ms["cx"]
			var cy: float = ms["cy"]
			var x0: float = cx - float(m["w"]) / 2.0
			var y0: float = cy - float(m["h"]) / 2.0
			var x1: float = x0 + float(m["w"])
			var y1: float = y0 + float(m["h"])
			if b.x > x0 - R - 2.0 and b.x < x1 + R + 2.0 and b.y > y0 - R - 2.0 and b.y < y1 + R + 2.0:
				var cs: Array[Vector2] = [Vector2(x0, y0), Vector2(x1, y0), Vector2(x1, y1), Vector2(x0, y1)]
				for i in 4:
					_bounce_seg(cs[i].x, cs[i].y, cs[(i + 1) % 4].x, cs[(i + 1) % 4].y, ms["vx"], ms["vy"], 0.0, 0.0, 0.0, R, 0.75, "wall")
		elif k == "gate":
			if not bool(ms["open"]):
				var gx: float = m["x"]
				var gy: float = m["y"]
				var gw: float = m["w"]
				var gh: float = m["h"]
				if b.x > gx - R - 2.0 and b.x < gx + gw + R + 2.0 and b.y > gy - R - 2.0 and b.y < gy + gh + R + 2.0:
					if b.x > gx and b.x < gx + gw and b.y > gy and b.y < gy + gh:
						var dl := b.x - gx
						var dr := gx + gw - b.x
						var du := b.y - gy
						var dd := gy + gh - b.y
						var mn := minf(minf(dl, dr), minf(du, dd))
						if mn == dl:
							b.x = gx - R
						elif mn == dr:
							b.x = gx + gw + R
						elif mn == du:
							b.y = gy - R
						else:
							b.y = gy + gh + R
					var cs2: Array[Vector2] = [Vector2(gx, gy), Vector2(gx + gw, gy), Vector2(gx + gw, gy + gh), Vector2(gx, gy + gh)]
					for i in 4:
						_bounce_seg(cs2[i].x, cs2[i].y, cs2[(i + 1) % 4].x, cs2[(i + 1) % 4].y, 0.0, 0.0, 0.0, 0.0, 0.0, R, 0.75, "wall")
		elif k == "bumper":
			_bounce_circle(m["x"], m["y"], float(m["r"]) + R, 1.0, GolfData.BUMPER_KICK, true)

func _bounce_seg(ax: float, ay: float, bx: float, by: float, svx: float, svy: float, omega: float, cx: float, cy: float, radius: float, e: float, kind: String) -> void:
	var b := ball
	var ex := bx - ax
	var ey := by - ay
	var l2 := ex * ex + ey * ey
	var tt := 0.0 if l2 == 0.0 else clampf(((b.x - ax) * ex + (b.y - ay) * ey) / l2, 0.0, 1.0)
	var qx := ax + ex * tt
	var qy := ay + ey * tt
	var dx := b.x - qx
	var dy := b.y - qy
	var d2 := dx * dx + dy * dy
	if d2 >= radius * radius:
		return
	var d := sqrt(d2)
	var nx := dx / d if d > 1e-6 else 0.0
	var ny := dy / d if d > 1e-6 else -1.0
	var vsx := svx + (-omega * (qy - cy) if omega != 0.0 else 0.0)
	var vsy := svy + (omega * (qx - cx) if omega != 0.0 else 0.0)
	b.x += nx * (radius - d + 0.01)
	b.y += ny * (radius - d + 0.01)
	var rvx := b.vx - vsx
	var rvy := b.vy - vsy
	var vn := rvx * nx + rvy * ny
	if vn >= 0.0:
		return
	b.vx = vsx + rvx - (1.0 + e) * vn * nx
	b.vy = vsy + rvy - (1.0 + e) * vn * ny
	if emit and -vn > 12.0:
		events.append({"type": kind, "speed": -vn, "x": b.x, "y": b.y})

func _bounce_circle(cx: float, cy: float, radius: float, e: float, kick: float, bumper: bool) -> void:
	var b := ball
	var dx := b.x - cx
	var dy := b.y - cy
	var d2 := dx * dx + dy * dy
	if d2 >= radius * radius:
		return
	var d := sqrt(d2)
	if d < 1e-6:
		d = 1e-6
	var nx := dx / d
	var ny := dy / d
	b.x = cx + nx * (radius + 0.01)
	b.y = cy + ny * (radius + 0.01)
	var vn := b.vx * nx + b.vy * ny
	if vn < 0.0:
		b.vx -= (1.0 + e) * vn * nx
		b.vy -= (1.0 + e) * vn * ny
	if kick != 0.0:
		b.vx += nx * kick
		b.vy += ny * kick
	if emit and -vn > 8.0:
		events.append({"type": "bumper" if bumper else "wall", "speed": absf(vn), "x": b.x, "y": b.y})

## Hole capture: slow balls near the middle drop in; fast ones skip over or lip out.
func _capture_check(dt: float) -> bool:
	var b := ball
	if b.level != hole.hole_level or b.z > 0.0:
		return false
	var dx := hole.hole.x - b.x
	var dy := hole.hole.y - b.y
	var d := sqrt(dx * dx + dy * dy)
	if d > GolfData.HOLE_R + GolfData.BALL_R * 0.5:
		return false
	var s := Vector2(b.vx, b.vy).length()
	var limit := GolfData.HOLE_CAPTURE * (1.0 - 0.6 * minf(1.0, d / GolfData.HOLE_R))
	if d <= GolfData.HOLE_R and s <= limit:
		b.x = hole.hole.x
		b.y = hole.hole.y
		b.vx = 0.0
		b.vy = 0.0
		b.holed = true
		outcome = "holed"
		if emit:
			events.append({"type": "hole", "speed": s})
		return true
	if d <= GolfData.HOLE_R and s > limit:
		var k := minf(1.0, d / GolfData.HOLE_R) * 0.35 * dt * 60.0
		var nx := -dx / d if d > 1e-6 else 0.0
		var ny := -dy / d if d > 1e-6 else 0.0
		var tx := -ny
		var ty := nx
		var side := signf(b.vx * tx + b.vy * ty)
		if side == 0.0:
			side = 1.0
		b.vx += tx * side * s * k * 0.25
		b.vy += ty * side * s * k * 0.25
		if emit and not _lipped:
			_lipped = true
			events.append({"type": "lip", "speed": s})
		return false
	if s < limit * 1.3:
		b.vx += (dx / (d if d != 0.0 else 1.0)) * 40.0 * dt
		b.vy += (dy / (d if d != 0.0 else 1.0)) * 40.0 * dt
	return false

func _hazards() -> void:
	var b := ball
	if b.z > 0.0:
		return
	for hz in hole.hazards:
		if int(hz["level"]) != b.level or not water_active(hz, t) or not GolfHole.in_shape(hz["shape"], b.x, b.y):
			continue
		if _over_water_solid(b.x, b.y):
			continue
		outcome = "water"
		b.vx = 0.0
		b.vy = 0.0
		if emit:
			events.append({"type": "splash", "x": b.x, "y": b.y})
		return
	if not on_ground(b.x, b.y, b.level):
		outcome = "oob"
		b.vx = 0.0
		b.vy = 0.0
		if emit:
			events.append({"type": "oob", "x": b.x, "y": b.y})

func _over_water_solid(x: float, y: float) -> bool:
	for f in hole.footprints:
		if bool(f["bridge"]) and int(f["level"]) == ball.level and GolfHole.in_poly(f["pts"], x, y):
			return true
	return false

func _settle(kind: String) -> void:
	var b := ball
	b.vx = 0.0
	b.vy = 0.0
	b.vz = 0.0
	if kind == "timeout":
		outcome = "rest" if on_ground(b.x, b.y, b.level) else "oob"
	else:
		outcome = kind
