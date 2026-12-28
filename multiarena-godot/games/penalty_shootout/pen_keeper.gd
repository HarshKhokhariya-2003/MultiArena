class_name PenKeeper
extends RefCounted
## Goalkeeper body: walking, diving, recovering. The body parts are capsules in the x-y plane at the keeper's depth, so the
## drawn pose and the collision shapes are the same thing. Human and AI goalkeepers use identical limits.

const STAND_HIP := 0.95
const HIP_AT_LEVEL: Array[float] = [0.42, 0.78, 1.25]
const MAX_TILT := 1.22
const R_TORSO := 0.2
const R_HEAD := 0.12
const R_LEG := 0.11
const R_ARM := 0.1

var active := true
var mode := "ready"        # ready, windup, dive, lie, recover
var x := 0.0
var hip_y := STAND_HIP
var tilt := 0.0
var target_x := 0.0
var dir := 0
var level := 1
var p := 0.0
var from_x := 0.0
var from_hip := STAND_HIP
var timer := 0.0
var vx := 0.0
var vy := 0.0
var caught := false
var celebrate := 0.0
var hand_l := Vector2.ZERO
var hand_r := Vector2.ZERO
var step := 0.0
var torso: PenPhysics.Col
var head: PenPhysics.Col
var leg_l: PenPhysics.Col
var leg_r: PenPhysics.Col
var arm_l: PenPhysics.Col
var arm_r: PenPhysics.Col

func _init() -> void:
	torso = _part("kp-torso", R_TORSO)
	head = _part("kp-head", R_HEAD)
	leg_l = _part("kp-legL", R_LEG)
	leg_r = _part("kp-legR", R_LEG)
	arm_l = _part("kp-armL", R_ARM)
	arm_r = _part("kp-armR", R_ARM)
	update_parts()

func _part(id: String, r: float) -> PenPhysics.Col:
	var c := PenPhysics.Col.new()
	c.id = id
	c.is_capsule = true
	c.rad = r
	c.restitution = 0.32
	c.friction = 0.5
	return c

func parts() -> Array[PenPhysics.Col]:
	return [torso, head, leg_l, leg_r, arm_l, arm_r]

func reset() -> void:
	mode = "ready"
	x = 0.0
	target_x = 0.0
	hip_y = STAND_HIP
	tilt = 0.0
	dir = 0
	level = 1
	p = 0.0
	timer = 0.0
	vx = 0.0
	vy = 0.0
	caught = false
	celebrate = 0.0
	update_parts()

func set_active(on: bool) -> void:
	active = on
	update_parts()

func can_act() -> bool:
	return active and (mode == "ready" or mode == "windup") and not caught

## Walk toward a spot on the goal line. Ignored once a dive has started.
func command_move(world_x: float) -> void:
	if not active or mode != "ready":
		return
	target_x = clampf(world_x if is_finite(world_x) else 0.0, -PenData.K_MAX_X, PenData.K_MAX_X)

## Dive left (-1), right (+1) or jump straight up (0) at level 0 (low), 1 (middle) or 2 (high).
func command_dive(d: int, lvl: int) -> bool:
	if not active or mode != "ready" or caught:
		return false
	mode = "windup"
	dir = d
	level = 2 if d == 0 else lvl
	timer = PenData.K_WINDUP
	from_x = x
	from_hip = hip_y
	p = 0.0
	target_x = x
	return true

static func dive_reach() -> float:
	return PenData.K_DIVE_DIST + PenData.K_REACH * 0.92

static func _ease(v: float) -> float:
	return 1.0 - (1.0 - v) * (1.0 - v)

func update(dt: float) -> void:
	if not active:
		return
	var x0 := x
	var y0 := hip_y
	celebrate = maxf(0.0, celebrate - dt)
	match mode:
		"ready":
			var d := target_x - x
			var step_len := PenData.K_MOVE * dt
			x += d if absf(d) <= step_len else signf(d) * step_len
			hip_y += (STAND_HIP - hip_y) * minf(1.0, dt * 12.0)
			tilt += (0.0 - tilt) * minf(1.0, dt * 12.0)
			if absf(d) > 0.01:
				step += dt * 9.0
		"windup":
			timer -= dt
			hip_y += (STAND_HIP - 0.08 - hip_y) * minf(1.0, dt * 14.0)
			if timer <= 0.0:
				mode = "dive"
				p = 0.0
				from_hip = hip_y
		"dive":
			var dur := PenData.K_DIVE_DIST / PenData.K_DIVE_SPEED
			p = minf(1.0, p + dt / dur)
			var e := _ease(p)
			x = from_x + dir * PenData.K_DIVE_DIST * e
			if dir == 0:
				hip_y = STAND_HIP + PenData.K_JUMP * 1.5 * sin(PI * p)
				tilt = 0.0
			else:
				var target := (HIP_AT_LEVEL[2] + PenData.K_JUMP * 0.2) if level == 2 else HIP_AT_LEVEL[level]
				var arc := sin(PI * p) * PenData.K_JUMP * 0.6 if level == 2 else 0.0
				hip_y = from_hip + (target - from_hip) * e + arc
				tilt = dir * MAX_TILT * e
			if p >= 1.0:
				mode = "lie"
				timer = 0.12
		"lie":
			timer -= dt
			if dir == 0:
				hip_y += (STAND_HIP - hip_y) * minf(1.0, dt * 10.0)
			if timer <= 0.0:
				mode = "recover"
				timer = PenData.K_RECOVERY
				from_hip = hip_y
		"recover":
			timer -= dt
			var f := clampf(1.0 - timer / PenData.K_RECOVERY, 0.0, 1.0)
			hip_y = from_hip + (STAND_HIP - from_hip) * _ease(f)
			tilt *= 1.0 - clampf(dt * 5.0, 0.0, 1.0)
			if timer <= 0.0:
				mode = "ready"
				dir = 0
				target_x = x
				tilt = 0.0
				hip_y = STAND_HIP
	vx = (x - x0) / dt if dt > 0.0 else 0.0
	vy = (hip_y - y0) / dt if dt > 0.0 else 0.0
	update_parts()

## Place the capsules (and the drawn hands) from the pose.
func update_parts() -> void:
	var st := sin(tilt)
	var ct := cos(tilt)
	var ax := st
	var ay := ct
	var bx := ct
	var by := -st
	var z := PenData.KEEPER_Z
	var hx := x
	var hy := hip_y
	var sx := hx + ax * 0.58
	var sy := hy + ay * 0.58
	torso.set_seg(Vector3(hx, hy, z), Vector3(sx, sy, z))
	var hd := Vector3(sx + ax * 0.22, sy + ay * 0.22, z)
	head.set_seg(hd, hd)
	leg_l.set_seg(Vector3(hx - bx * 0.1, hy - by * 0.1, z), Vector3(hx - bx * 0.16 - ax * 0.92, hy - by * 0.16 - ay * 0.92, z))
	leg_r.set_seg(Vector3(hx + bx * 0.1, hy + by * 0.1, z), Vector3(hx + bx * 0.16 - ax * 0.92, hy + by * 0.16 - ay * 0.92, z))
	var f := 0.0
	match mode:
		"dive": f = _ease(p)
		"lie": f = 1.0
		"recover": f = clampf(timer / PenData.K_RECOVERY, 0.0, 1.0)
		"windup": f = 0.15
	var spread := 0.0 if (mode == "ready" and celebrate > 0.0) else 1.0 - f
	var celeb := celebrate > 0.0
	var dl := _arm_dir(-1.0, bx, by, ax, ay, spread, f, celeb)
	var dr := _arm_dir(1.0, bx, by, ax, ay, spread, f, celeb)
	var rx := sx - bx * 0.2
	var ry := sy - by * 0.2
	var qx := sx + bx * 0.2
	var qy := sy + by * 0.2
	var len := PenData.K_REACH
	arm_l.set_seg(Vector3(rx, ry, z), Vector3(rx + dl.x * len, ry + dl.y * len, z))
	arm_r.set_seg(Vector3(qx, qy, z), Vector3(qx + dr.x * len, qy + dr.y * len, z))
	hand_l = Vector2(rx + dl.x * len, ry + dl.y * len)
	hand_r = Vector2(qx + dr.x * len, qy + dr.y * len)
	for c in parts():
		c.vel = Vector3(vx, vy, 0.0)
		c.armed = active and not caught

func _arm_dir(side: float, bx: float, by: float, ax: float, ay: float, spread: float, f: float, celeb: bool) -> Vector2:
	var dx := side * bx * (0.85 * spread) + ax * (0.45 * spread + f)
	var dy := side * by * (0.85 * spread) + ay * (0.45 * spread + f)
	if celeb:
		dx = side * 0.25
		dy = 1.0
	var l := sqrt(dx * dx + dy * dy)
	if l == 0.0:
		l = 1.0
	return Vector2(dx / l, dy / l)

static func is_hand(id: String) -> bool:
	return id == "kp-armL" or id == "kp-armR"
