class_name RacingEngine
extends RefCounted
## Racing Cars simulation: bicycle-model vehicles with tyre slip, walls, car-to-car contact, laps and checkpoints, nitro,
## stuck recovery and ranking. Pure logic (no nodes): the scene reads it and draws. Ported from the React Native engine.

const MAX_MARKS := 220
const MAX_FX := 200

class Car:
	var id := 0
	var spec: Dictionary
	var model: Dictionary
	var color := Color.WHITE
	var active := true
	var x := 0.0
	var y := 0.0
	var heading := 0.0
	var vx := 0.0
	var vy := 0.0
	var omega := 0.0
	var steer := 0.0
	var throttle := 0.0
	var brake_amt := 0.0
	var left_held := false
	var right_held := false
	var gas_held := false
	var brake_held := false
	var nitro_held := false
	var auto_accel := false
	var steer_sens := 1.0
	var axis_steer := NAN
	var ai_throttle := NAN
	var nitro := RacingData.NITRO_CAP
	var nitro_level := 0.0
	var nitro_active := false
	var nitro_was := false
	var since_nitro := 0.0
	var drift_grip := 1.0
	var slip := 0.0
	var speed := 0.0
	var forward := 0.0
	var lateral_speed := 0.0
	var near := RacingTrack.Near.new()
	var penalty := 0.0
	var stuck_t := 0.0
	var contact_t := 0.0
	var impact_t := 0.0
	var collisions := 0
	var max_speed := 0.0
	var odometer := 0.0
	var nitro_used := 0.0
	var wheel_rot := 0.0
	var braking := false
	var finished_at := 0
	var position := 1
	var last_good := 0
	var recovered := 0
	var flash := 0.0
	var hit_cd := 0.0
	var accel_x := 0.0
	var wants_move := false
	# marks
	var mark_on := false
	var mark1 := Vector2.ZERO
	var mark2 := Vector2.ZERO
	# lap state
	var laps := 0
	var cp_next := 1
	var cp_passed := 0
	var s_prev := 0.0
	var progress := 0.0
	var finished := false
	var finish_time := 0.0
	var best_lap := INF
	var lap_start := 0.0
	var wrong_way := false
	var lap_times: Array[float] = []

var track: RacingTrack
var cars: Array[Car] = []
var mode := "quick"        # quick | trial
var total_laps := 3
var clock := 0.0
var time := 0.0
var resolution: Dictionary = {}
var result: Dictionary = {}
var ended := false
var first_finish := -1
var grace_t := 0.0
var finish_count := 0
var marks: Array[Dictionary] = []
var mark_head := 0
var fx: Array[Dictionary] = []
var events: Array[Dictionary] = []
var banner := ""
var banner_t := 0.0
var banner_color := Color.WHITE
var rng := RandomNumberGenerator.new()
var near_tmp := RacingTrack.Near.new()

static var _cache: Dictionary = {}

static func geometry_for(track_id: String) -> RacingTrack:
	if not _cache.has(track_id):
		_cache[track_id] = RacingTrack.new(RacingData.track(track_id))
	return _cache[track_id]

func _init(car1: String, car2: String, track_id: String, laps: int, p_mode: String, auto_accel: bool, sens: float, seed_v: int) -> void:
	rng.seed = seed_v
	track = geometry_for(track_id)
	total_laps = laps
	mode = p_mode
	var m1 := RacingData.car(car1)
	var m2 := RacingData.car(car2)
	for i in 2:
		var c := Car.new()
		c.id = i
		c.model = m1 if i == 0 else m2
		c.spec = RacingData.spec(c.model)
		var other: Dictionary = m2 if i == 0 else m1
		var alt: bool = i == 1 and other["id"] == c.model["id"]
		c.color = Color(str(c.model["alt"] if alt else c.model["c1"]))
		c.auto_accel = auto_accel
		c.steer_sens = sens
		c.active = not (mode == "trial" and i == 1)
		cars.append(c)
		_place_on_grid(c)

func grid_index() -> int:
	return (track.n - roundi(30.0 / track.ds) + track.n) % track.n

func _grid_lateral(i: int) -> float:
	return (-1.0 if i == 0 else 1.0) * track.hw[0] * 0.34

func _place_on_grid(c: Car) -> void:
	var gi := grid_index()
	var p := track.point_at(gi, _grid_lateral(c.id))
	_set_pose(c, p, track.heading_at(gi), gi)
	_lap_reset(c, float(gi) * track.ds)
	c.last_good = gi

func _set_pose(c: Car, p: Vector2, h: float, index: int) -> void:
	c.x = p.x
	c.y = p.y
	c.heading = h
	c.vx = 0.0
	c.vy = 0.0
	c.omega = 0.0
	c.steer = 0.0
	c.throttle = 0.0
	c.brake_amt = 0.0
	c.drift_grip = 1.0
	c.slip = 0.0
	c.speed = 0.0
	c.forward = 0.0
	c.lateral_speed = 0.0
	c.stuck_t = 0.0
	c.accel_x = 0.0
	c.mark_on = false
	track.nearest(p, index, c.near)

func _lap_reset(c: Car, start_s: float) -> void:
	c.cp_next = 1
	c.cp_passed = 0
	c.laps = 0
	c.finished = false
	c.finish_time = 0.0
	c.best_lap = INF
	c.lap_start = 0.0
	c.s_prev = start_s
	c.wrong_way = false
	c.lap_times.clear()
	c.progress = start_s - track.length if start_s > track.length / 2.0 else start_s

# ---- inputs ---------------------------------------------------------------------------------
func set_button(p: int, id: String, pressed: bool) -> void:
	var c := cars[p]
	match id:
		"left": c.left_held = pressed
		"right": c.right_held = pressed
		"gas": c.gas_held = pressed
		"brake": c.brake_held = pressed
		"nitro": c.nitro_held = pressed

func set_ai_axis(p: int, steer_v: float, throttle_v: float) -> void:
	var c := cars[p]
	c.axis_steer = clampf(steer_v, -1.0, 1.0)
	c.ai_throttle = clampf(throttle_v, 0.0, 1.0)

func clear_inputs() -> void:
	for c in cars:
		c.left_held = false
		c.right_held = false
		c.gas_held = false
		c.brake_held = false
		c.nitro_held = false
		if is_nan(c.ai_throttle):
			c.axis_steer = NAN

# ---- vehicle model ----------------------------------------------------------------------------
static func steer_limit(spec: Dictionary, speed: float) -> float:
	return float(spec["steer_max"]) / (1.0 + pow(speed / float(spec["steer_ref"]), 2.0))

static func approach(v: float, target: float, up: float, down: float) -> float:
	return minf(target, v + up) if target > v else maxf(target, v - down)

func _update_nitro(c: Car, dt: float, throttle_on: bool) -> void:
	var wants := c.nitro_held and throttle_on
	c.nitro_active = wants and (c.nitro > 0.0 if c.nitro_active else c.nitro >= RacingData.NITRO_MIN_START)
	c.nitro_level = approach(c.nitro_level, 1.0 if c.nitro_active else 0.0, RacingData.NITRO_RAMP_UP * dt, RacingData.NITRO_RAMP_DOWN * dt)
	if c.nitro_active:
		c.nitro = maxf(0.0, c.nitro - RacingData.NITRO_DRAIN * dt)
		c.nitro_used += dt
		c.since_nitro = 0.0
	else:
		c.since_nitro += dt
		if c.since_nitro >= RacingData.NITRO_DELAY:
			c.nitro = minf(RacingData.NITRO_CAP, c.nitro + RacingData.NITRO_REGEN * dt)

func step_car(c: Car, dt: float, surf_grip: float, surf_roll: float, can_drive: bool) -> void:
	var sp := c.spec
	var L: float = float(sp["a"]) + float(sp["b"])
	var cs := cos(c.heading)
	var sn := sin(c.heading)
	c.forward = c.vx * cs + c.vy * sn
	var vf0 := c.forward
	var steer_cmd := c.axis_steer if not is_nan(c.axis_steer) else (1.0 if c.right_held else 0.0) - (1.0 if c.left_held else 0.0)
	steer_cmd = clampf(steer_cmd, -1.0, 1.0)
	var braking := can_drive and c.brake_held
	var gas_target := 0.0
	if can_drive:
		if not is_nan(c.ai_throttle):
			gas_target = clampf(c.ai_throttle, 0.0, 1.0)
		elif c.gas_held or (c.auto_accel and not braking):
			gas_target = 1.0
	var reversing := braking and vf0 < 1.5 and gas_target == 0.0
	c.wants_move = gas_target > 0.05 or braking
	c.throttle = approach(c.throttle, gas_target, RacingData.THROTTLE_UP * dt, RacingData.THROTTLE_DOWN * dt)
	c.brake_amt = approach(c.brake_amt, 1.0 if (braking and not reversing) else 0.0, RacingData.BRAKE_RATE * dt, RacingData.BRAKE_RATE * dt)
	_update_nitro(c, dt, gas_target > 0.1)

	var limit := steer_limit(sp, absf(vf0))
	var target := steer_cmd * limit * clampf(c.steer_sens, 0.8, 1.15)
	var turning_in := absf(target) > absf(c.steer) and signf(target) == (signf(c.steer) if c.steer != 0.0 else signf(target))
	var rate: float = (float(sp["steer_rate"]) * c.steer_sens if turning_in else float(sp["steer_return"])) * dt
	c.steer = approach(c.steer, target, rate, rate)
	c.steer = clampf(c.steer, -limit * 1.15 - 0.000000001, limit * 1.15 + 0.000000001)

	var want_drift := braking and c.brake_amt > RacingData.DRIFT_BRAKE_MIN * 0.5 and absf(steer_cmd) > RacingData.DRIFT_STEER_MIN and vf0 > RacingData.DRIFT_SPEED_MIN
	c.drift_grip = approach(c.drift_grip, float(sp["drift_grip"]) if want_drift else 1.0, RacingData.DRIFT_RATE_OUT * dt, RacingData.DRIFT_RATE_IN * dt)

	var boost_a: float = 1.0 + float(sp["nitro_power"]) * c.nitro_level
	var vm: float = float(sp["vmax"]) * (1.0 + float(sp["nitro_speed"]) * c.nitro_level)
	var mu_f: float = float(sp["grip"]) * surf_grip
	var mu_r := mu_f * c.drift_grip
	var grip_scale := 0.55 + 0.45 * minf(1.0, surf_grip)
	var h := dt / 2.0
	var slip_max := 0.0
	var ax_acc := 0.0
	var spa: float = sp["a"]
	var spb: float = sp["b"]
	var k2: float = sp["k2"]
	for _sub in 2:
		var co := cos(c.heading)
		var si := sin(c.heading)
		var vf := c.vx * co + c.vy * si
		var vl := -c.vx * si + c.vy * co
		var sgn := 1.0 if vf >= 0.0 else -1.0
		var vxe := maxf(absf(vf), RacingData.MIN_SLIP_SPEED)
		var alpha_f := atan2(vl + spa * c.omega, vxe) - c.steer * sgn
		var alpha_r := atan2(vl - spb * c.omega, vxe)
		var wf := clampf(spb / L - (RacingData.CG_HEIGHT / L) * (c.accel_x / RacingData.G), 0.3, 0.7)
		var ff := -mu_f * RacingData.G * wf * tanh(alpha_f / RacingData.SLIP_SCALE)
		var fr := -mu_r * RacingData.G * (1.0 - wf) * tanh(alpha_r / RacingData.SLIP_SCALE)
		var eng := 0.0
		if reversing:
			eng = -float(sp["accel0"]) * 0.5 * maxf(0.0, 1.0 - (-vf) / float(sp["reverse_max"]))
		elif c.throttle > 0.0:
			eng = c.throttle * float(sp["accel0"]) * boost_a * maxf(-0.6, 1.0 - pow(maxf(vf, 0.0) / vm, 1.6))
			eng = minf(eng, mu_f * RacingData.G * 0.85)
		var roll := -(RacingData.ROLL * surf_roll + RacingData.OFFROAD_DRAG * (surf_roll - 1.0)) * vf
		var aero := -RacingData.AERO * vf * absf(vf)
		var brake := 0.0
		if c.brake_amt > 0.0 and absf(vf) > 0.5:
			var share := RacingData.DRIFT_BRAKE_SHARE if want_drift else 1.0
			brake = -sgn * minf(float(sp["brake"]) * c.brake_amt * grip_scale * share, absf(vf) / h)
		var rear_slip := absf(alpha_r)
		var slide_loss := -sgn * RacingData.SLIDE_LOSS * (rear_slip - RacingData.SLIDE_THRESHOLD) * absf(vf) if rear_slip > RacingData.SLIDE_THRESHOLD else 0.0
		var ax := eng + roll + aero + brake + slide_loss - ff * sin(c.steer)
		var ay := ff * cos(c.steer) + fr
		var yaw_damp := RacingData.YAW_DAMP
		if rear_slip > RacingData.MAX_SLIP:
			yaw_damp *= 3.0
		if c.impact_t > 0.0:
			yaw_damp *= 3.0
		var alpha := (spa * ff * cos(c.steer) - spb * fr) / k2 - yaw_damp * c.omega
		c.vx += (co * ax - si * ay) * h
		c.vy += (si * ax + co * ay) * h
		c.omega = clampf(c.omega + alpha * h, -RacingData.MAX_YAW, RacingData.MAX_YAW)
		if not c.wants_move and absf(vf) < 6.0:
			var kk := exp(-8.0 * h)
			c.vx *= kk
			c.vy *= kk
			c.omega *= kk
		c.heading += c.omega * h
		c.x += c.vx * h
		c.y += c.vy * h
		slip_max = maxf(slip_max, rear_slip)
		ax_acc += ax / 2.0
	var spd := Vector2(c.vx, c.vy).length()
	var cap: float = float(sp["vmax"]) * (1.0 + float(sp["nitro_speed"])) * 1.08
	if spd > cap:
		var k := cap / spd
		c.vx *= k
		c.vy *= k
	if not is_finite(c.x + c.y + c.vx + c.vy + c.omega + c.heading):
		c.vx = 0.0
		c.vy = 0.0
		c.omega = 0.0
		if not is_finite(c.x + c.y + c.heading):
			c.x = 0.0
			c.y = 0.0
			c.heading = 0.0
	c.accel_x += (ax_acc - c.accel_x) * minf(1.0, dt * 6.0)
	c.speed = Vector2(c.vx, c.vy).length()
	c.forward = c.vx * cos(c.heading) + c.vy * sin(c.heading)
	c.lateral_speed = -c.vx * sin(c.heading) + c.vy * cos(c.heading)
	var slip_visual := clampf((slip_max - 0.1) / 0.3, 0.0, 1.0)
	var hard_brake := 0.45 * (c.brake_amt - 0.8) * 5.0 if (c.brake_amt > 0.8 and c.speed > 110.0) else 0.0
	c.slip = maxf(slip_visual, hard_brake)
	c.braking = c.brake_amt > 0.3 or reversing
	c.wheel_rot += c.forward * dt / 6.0
	c.max_speed = maxf(c.max_speed, c.speed)
	c.odometer += c.speed * dt
	c.impact_t = maxf(0.0, c.impact_t - dt)

# ---- collisions -------------------------------------------------------------------------------
func _hull_points(c: Car) -> PackedVector2Array:
	var hl: float = float(c.spec["length"]) / 2.0
	var hwd: float = float(c.spec["width"]) / 2.0
	var cs := cos(c.heading)
	var sn := sin(c.heading)
	var loc := [Vector2(hl, hwd), Vector2(hl, -hwd), Vector2(-hl, -hwd), Vector2(-hl, hwd), Vector2(hl, 0), Vector2(-hl, 0), Vector2(0, hwd), Vector2(0, -hwd)]
	var out := PackedVector2Array()
	for q: Vector2 in loc:
		out.append(Vector2(c.x + q.x * cs - q.y * sn, c.y + q.x * sn + q.y * cs))
	return out

## Pushes the car back inside the barriers and bounces it. Returns the strongest impact speed (0 for none).
func resolve_walls(c: Car, dt: float) -> float:
	var impact := 0.0
	var touched := false
	for _pass in 3:
		var pts := _hull_points(c)
		var deepest := 0.0
		var bi := -1
		var b_index := 0
		var b_lat := 0.0
		for i in 8:
			track.nearest(pts[i], c.near.index, near_tmp)
			var pen := absf(near_tmp.lateral) - (track.hw[near_tmp.index] + RacingData.RUNOFF)
			if pen > deepest:
				deepest = pen
				bi = i
				b_index = near_tmp.index
				b_lat = near_tmp.lateral
		if bi < 0:
			break
		touched = true
		var side_sign := 1.0 if b_lat >= 0.0 else -1.0
		var nx := -track.ty[b_index] * -side_sign
		var ny := track.tx[b_index] * -side_sign
		c.x += nx * (deepest + 0.05)
		c.y += ny * (deepest + 0.05)
		var rx := pts[bi].x - c.x
		var ry := pts[bi].y - c.y
		var vcx := c.vx - c.omega * ry
		var vcy := c.vy + c.omega * rx
		var vn := vcx * nx + vcy * ny
		if vn < 0.0:
			var cross := rx * ny - ry * nx
			var denom := 1.0 + (cross * cross) / float(c.spec["k2"])
			var j := minf(-(1.0 + RacingData.WALL_REST) * vn / denom, RacingData.WALL_MAX)
			c.vx += j * nx
			c.vy += j * ny
			c.omega = clampf(c.omega + (rx * ny - ry * nx) * j / float(c.spec["k2"]), -RacingData.MAX_YAW, RacingData.MAX_YAW)
			impact = maxf(impact, -vn)
	if touched:
		var kk := exp(-RacingData.WALL_SCRAPE * 3.0 * dt)
		c.vx *= kk
		c.vy *= kk
		c.contact_t = 1.0
	return impact

## Oriented-rectangle overlap (separating axis). Returns {} or {n: Vector2, depth, p: Vector2}.
func cars_overlap(a: Car, b: Car) -> Dictionary:
	var ca := cos(a.heading)
	var sa := sin(a.heading)
	var cb := cos(b.heading)
	var sb := sin(b.heading)
	var ahl: float = float(a.spec["length"]) / 2.0
	var ahw: float = float(a.spec["width"]) / 2.0
	var bhl: float = float(b.spec["length"]) / 2.0
	var bhw: float = float(b.spec["width"]) / 2.0
	var dx := b.x - a.x
	var dy := b.y - a.y
	if dx * dx + dy * dy > pow(ahl + bhl + ahw + bhw, 2.0):
		return {}
	var min_depth := INF
	var mn := Vector2.ZERO
	var axes := [Vector2(ca, sa), Vector2(-sa, ca), Vector2(cb, sb), Vector2(-sb, cb)]
	for ax: Vector2 in axes:
		var ra := ahl * absf(ax.x * ca + ax.y * sa) + ahw * absf(ax.x * -sa + ax.y * ca)
		var rb := bhl * absf(ax.x * cb + ax.y * sb) + bhw * absf(ax.x * -sb + ax.y * cb)
		var dist := dx * ax.x + dy * ax.y
		var depth := ra + rb - absf(dist)
		if depth <= 0.0:
			return {}
		if depth < min_depth:
			min_depth = depth
			var sg := 1.0 if dist >= 0.0 else -1.0
			mn = ax * sg
	var ea := ahl * absf(mn.x * ca + mn.y * sa) + ahw * absf(mn.x * -sa + mn.y * ca)
	return {"n": mn, "depth": min_depth, "p": Vector2(a.x, a.y) + mn * (ea - min_depth / 2.0)}

func resolve_cars(a: Car, b: Car, o: Dictionary) -> float:
	var ma: float = a.spec["mass"]
	var mb: float = b.spec["mass"]
	var total := ma + mb
	var n: Vector2 = o["n"]
	var p: Vector2 = o["p"]
	var corr := maxf(float(o["depth"]) - 0.3, 0.0) * 0.85
	a.x -= n.x * corr * (mb / total)
	a.y -= n.y * corr * (mb / total)
	b.x += n.x * corr * (ma / total)
	b.y += n.y * corr * (ma / total)
	var rax := p.x - a.x
	var ray := p.y - a.y
	var rbx := p.x - b.x
	var rby := p.y - b.y
	var vax := a.vx - a.omega * ray
	var vay := a.vy + a.omega * rax
	var vbx := b.vx - b.omega * rby
	var vby := b.vy + b.omega * rbx
	var vn := (vbx - vax) * n.x + (vby - vay) * n.y
	if vn >= 0.0:
		return 0.0
	var cra := rax * n.y - ray * n.x
	var crb := rbx * n.y - rby * n.x
	var ka: float = a.spec["k2"]
	var kb: float = b.spec["k2"]
	var denom := 1.0 / ma + 1.0 / mb + (cra * cra) / (ma * ka) + (crb * crb) / (mb * kb)
	var j := -(1.0 + RacingData.HIT_REST) * vn / denom
	j = minf(j, RacingData.HIT_MAX * minf(ma, mb))
	a.vx -= (j / ma) * n.x
	a.vy -= (j / ma) * n.y
	b.vx += (j / mb) * n.x
	b.vy += (j / mb) * n.y
	a.omega = clampf(a.omega - (cra * j) / (ma * ka), -RacingData.MAX_YAW, RacingData.MAX_YAW)
	b.omega = clampf(b.omega + (crb * j) / (mb * kb), -RacingData.MAX_YAW, RacingData.MAX_YAW)
	return -vn

# ---- laps -------------------------------------------------------------------------------------
func _lap_update(c: Car, s_now: float, race_clock: float) -> void:
	if c.finished:
		c.s_prev = s_now
		return
	var L := track.length
	var prev := c.s_prev
	var d := s_now - prev
	if d > L / 2.0:
		d -= L
	elif d < -L / 2.0:
		d += L
	c.progress += d
	c.wrong_way = true if (d < -0.01 and c.wrong_way) else d < -0.4
	var crossed := prev > L * 0.75 and s_now < L * 0.25 and d > 0.0
	if _cp_update(c, prev, s_now):
		c.flash = 0.6
		c.last_good = track.checkpoints[mini(c.cp_passed, track.checkpoints.size() - 1)]
		events.append({"type": "checkpoint", "who": c.id, "index": c.cp_passed})
	if crossed and c.cp_next >= track.checkpoints.size():
		c.laps += 1
		var lap_time := race_clock - c.lap_start
		c.best_lap = minf(c.best_lap, lap_time)
		c.lap_start = race_clock
		c.cp_next = 1
		c.cp_passed = 0
		c.lap_times.append(lap_time)
		c.nitro = minf(RacingData.NITRO_CAP, c.nitro + RacingData.NITRO_LAP_BONUS)
		events.append({"type": "lap", "who": c.id, "lap": c.laps, "time": lap_time})
		if c.laps < total_laps:
			_set_banner("Lap %d  ·  %.2fs" % [c.laps, lap_time], Color("7CFF6B"), 1.6)
		else:
			c.finished = true
			c.finish_time = race_clock
			finish_count += 1
			c.finished_at = finish_count
			if first_finish < 0:
				first_finish = c.id
			events.append({"type": "finish", "who": c.id, "time": race_clock})
			_set_banner("Finish!", Color("FFD84A"), 2.2)
	elif d < -0.01 and prev < L * 0.25 and s_now > L * 0.75:
		events.append({"type": "wrong_way", "who": c.id})
		if c.id == 0:
			_set_banner("Wrong way", Color("FF5A5A"), 1.2)
	c.s_prev = s_now

func _cp_update(c: Car, s0: float, s1: float) -> bool:
	var count := track.checkpoints.size()
	if c.cp_next >= count:
		return false
	var L := track.length
	var d := s1 - s0
	if d > L / 2.0:
		d -= L
	elif d < -L / 2.0:
		d += L
	if d <= 0.0:
		return false
	var t := float(track.checkpoints[c.cp_next]) * track.ds
	var a := s0
	var b := s0 + d
	if b >= L and t < a:
		t += L
	if a < t and t <= b:
		c.cp_next += 1
		c.cp_passed += 1
		return true
	return false

func order_key(c: Car) -> float:
	var in_lap := c.progress - float(c.laps) * track.length
	return float(c.laps) * 1e7 + float(c.cp_passed) * 1e5 + clampf(in_lap, -1e4, track.length)

func _set_banner(text: String, col: Color, t: float) -> void:
	banner = text
	banner_color = col
	banner_t = t

# ---- step -------------------------------------------------------------------------------------
func _surface_for(c: Car) -> Dictionary:
	var i := c.near.index
	if absf(c.near.lateral) > track.hw[i]:
		return RacingData.SURFACES[str(track.def["off_kind"])]
	return RacingData.SURFACES[track.surface_kind_at(i)]

func _spark(p: Vector2, n: int, col: Color) -> void:
	for k in n:
		var a := rng.randf() * TAU
		var sp := rng.randf_range(0.3, 1.0) * 90.0
		_add_fx(p, Vector2(cos(a), sin(a)) * sp, rng.randf_range(0.2, 0.4), 1.6, col)

func _add_fx(p: Vector2, v: Vector2, life: float, r: float, col: Color) -> void:
	if fx.size() >= MAX_FX:
		fx.remove_at(0)
	fx.append({"p": p, "v": v, "t": 0.0, "max": life, "r": r, "c": col})

func _add_mark(a: Vector2, b: Vector2) -> void:
	var m := {"a": a, "b": b, "age": 0.0}
	if marks.size() < MAX_MARKS:
		marks.append(m)
	else:
		marks[mark_head] = m
		mark_head = (mark_head + 1) % MAX_MARKS

func _emit_effects(c: Car) -> void:
	var cs := cos(c.heading)
	var sn := sin(c.heading)
	var back: float = float(c.spec["length"]) * 0.36
	var side: float = float(c.spec["width"]) * 0.42
	var r1 := Vector2(c.x - cs * back + sn * side, c.y - sn * back - cs * side)
	var r2 := Vector2(c.x - cs * back - sn * side, c.y - sn * back + cs * side)
	if c.slip > 0.22 and c.speed > 40.0:
		if c.mark_on:
			_add_mark(c.mark1, r1)
			_add_mark(c.mark2, r2)
		c.mark_on = true
		c.mark1 = r1
		c.mark2 = r2
		if rng.randf() < c.slip * 0.5:
			_add_fx(r1, Vector2(-c.vx, -c.vy) * 0.05, 0.5, 3.0 + c.slip * 3.0, Color("D9D9D9"))
	else:
		c.mark_on = false
	if c.nitro_level > 0.3 and rng.randf() < 0.7:
		var ex := c.x - cs * float(c.spec["length"]) * 0.5
		var ey := c.y - sn * float(c.spec["length"]) * 0.5
		_add_fx(Vector2(ex, ey), Vector2(-cs * 80.0 + (rng.randf() - 0.5) * 30.0, -sn * 80.0 + (rng.randf() - 0.5) * 30.0), 0.25, 2.6, Color("3DD6FF") if rng.randf() < 0.5 else Color.WHITE)

func recover_car(c: Car) -> void:
	var i := c.last_good
	var p := track.point_at(i, 0.0)
	_set_pose(c, p, track.heading_at(i), i)
	c.penalty += RacingData.RECOVER_PENALTY
	c.recovered += 1
	c.flash = 1.0
	c.s_prev = track.nearest(p, i, c.near).s
	events.append({"type": "recover", "who": c.id})
	_set_banner("Recovered +%ds" % int(RacingData.RECOVER_PENALTY), Color("FFC93C"), 1.6)

func _step_one(c: Car, dt: float) -> void:
	var can_drive := not c.finished and resolution.is_empty()
	track.nearest(Vector2(c.x, c.y), c.near.index, c.near)
	var sf := _surface_for(c)
	step_car(c, dt, float(sf["grip"]), float(sf["roll"]), can_drive)
	if not can_drive:
		var k := exp(-1.6 * dt)
		c.vx *= k
		c.vy *= k
		c.omega *= k
	var hit := resolve_walls(c, dt)
	c.contact_t = maxf(0.0, c.contact_t - dt * 2.0)
	if hit > RacingData.HIT_MIN_SPEED and c.hit_cd <= 0.0:
		c.collisions += 1
		c.hit_cd = RacingData.HIT_COOLDOWN
		c.impact_t = 0.5
		events.append({"type": "crash", "who": c.id, "impact": hit, "pos": Vector2(c.x, c.y), "wall": true})
		_spark(Vector2(c.x, c.y), mini(12, 3 + int(hit / 25.0)), Color("FFD84A"))
	c.hit_cd = maxf(0.0, c.hit_cd - dt)
	track.nearest(Vector2(c.x, c.y), c.near.index, c.near)
	_lap_update(c, c.near.s, clock + c.penalty)
	c.flash = maxf(0.0, c.flash - dt * 1.5)
	if c.nitro_active and not c.nitro_was:
		events.append({"type": "nitro", "who": c.id})
	c.nitro_was = c.nitro_active
	if can_drive and c.speed < RacingData.RECOVER_SPEED and c.wants_move:
		c.stuck_t += dt
	else:
		c.stuck_t = maxf(0.0, c.stuck_t - dt * 2.0)
	if c.stuck_t > RacingData.STUCK_TIME:
		recover_car(c)
	_emit_effects(c)

func _rank() -> void:
	var live: Array[Car] = []
	for c in cars:
		if c.active:
			live.append(c)
	live.sort_custom(func(x: Car, y: Car) -> bool:
		if x.finished_at > 0 and y.finished_at > 0:
			return x.finish_time < y.finish_time
		if x.finished_at > 0:
			return true
		if y.finished_at > 0:
			return false
		return order_key(x) > order_key(y))
	for i in live.size():
		live[i].position = i + 1

func _resolve_race() -> void:
	_rank()
	var winner := -1
	for c in cars:
		if c.active and c.position == 1:
			winner = c.id
	resolution = {"winner": winner, "reason": "trial" if mode == "trial" else "finish", "t": 0.0}

func step(dt: float) -> void:
	time += dt
	if resolution.is_empty():
		clock += dt
	for c in cars:
		if c.active:
			_step_one(c, dt)
	if cars[0].active and cars[1].active:
		var o := cars_overlap(cars[0], cars[1])
		if not o.is_empty():
			var imp := resolve_cars(cars[0], cars[1], o)
			if imp > RacingData.HIT_MIN_SPEED:
				for c in cars:
					if c.hit_cd <= 0.0:
						c.collisions += 1
						c.hit_cd = RacingData.HIT_COOLDOWN
					c.impact_t = 0.5
				events.append({"type": "crash", "who": -1, "impact": imp, "pos": o["p"], "wall": false})
				_spark(o["p"], mini(12, 3 + int(imp / 25.0)), Color.WHITE)
	_rank()
	if resolution.is_empty():
		var a := cars[0]
		var b := cars[1]
		if mode == "trial":
			if a.finished:
				_resolve_race()
		elif first_finish >= 0:
			grace_t += dt
			if (a.finished and b.finished) or grace_t >= RacingData.FINISH_GRACE:
				_resolve_race()
		elif clock > 1800.0:
			_resolve_race()
			resolution["reason"] = "timeout"
	for m in marks:
		m["age"] = float(m["age"]) + dt
	for p in fx:
		p["t"] = float(p["t"]) + dt
		p["p"] = (p["p"] as Vector2) + (p["v"] as Vector2) * dt
		p["v"] = (p["v"] as Vector2) * (1.0 - 3.0 * dt)
	fx = fx.filter(func(p: Dictionary) -> bool: return float(p["t"]) < float(p["max"]))
	banner_t = maxf(0.0, banner_t - dt)
	if banner_t <= 0.0:
		banner = ""
	if not resolution.is_empty():
		resolution["t"] = float(resolution["t"]) + dt
		if float(resolution["t"]) >= RacingData.RESOLVE_DELAY and not ended:
			ended = true
			result = {"winner": int(resolution["winner"]), "reason": resolution["reason"]}

func take_events() -> Array[Dictionary]:
	var out := events.duplicate()
	events.clear()
	var typed: Array[Dictionary] = []
	for e: Dictionary in out:
		typed.append(e)
	return typed

func reset_round() -> void:
	for c in cars:
		_place_on_grid(c)
		c.nitro = RacingData.NITRO_CAP
		c.nitro_level = 0.0
		c.nitro_active = false
		c.nitro_was = false
		c.since_nitro = 0.0
		c.penalty = 0.0
		c.contact_t = 0.0
		c.impact_t = 0.0
		c.collisions = 0
		c.max_speed = 0.0
		c.odometer = 0.0
		c.nitro_used = 0.0
		c.finished_at = 0
		c.recovered = 0
		c.flash = 0.0
		c.hit_cd = 0.0
		c.wheel_rot = 0.0
		c.left_held = false
		c.right_held = false
		c.gas_held = false
		c.brake_held = false
		c.nitro_held = false
		c.axis_steer = NAN
		c.ai_throttle = NAN
	clock = 0.0
	resolution = {}
	result = {}
	ended = false
	first_finish = -1
	grace_t = 0.0
	finish_count = 0
	marks.clear()
	mark_head = 0
	fx.clear()
	banner = ""
	events.clear()
