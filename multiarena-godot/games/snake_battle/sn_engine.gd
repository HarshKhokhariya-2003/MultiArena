class_name SnakeEngine
extends RefCounted
## Pure Snake Battle simulation (port of SnakeBattleEngine and friends). Snakes move continuously, steer toward the stick at a limited
## turn rate, grow by eating, can boost (drains energy), and are eliminated by walls, obstacles, either body or their own tail.
## Head-on: a snake at least two segments longer survives, otherwise both go. Modes: classic (last alive wins the round), score
## (timed, respawn with a penalty, higher score wins) and power (classic plus mirrored power-ups).
## Events: eat, power, boost, crash, shield, spawn.

class Trail extends RefCounted:
	var pts: Array[Vector2] = []     # oldest first, exactly TRAIL_STEP apart
	var head := Vector2.ZERO
	var frac := 0.0

	func reset(p: Vector2, dir: Vector2, tail: float) -> void:
		pts.clear()
		var n := int(ceil(tail / SnakeData.TRAIL_STEP)) + 1
		for i in range(n, 0, -1):
			pts.append(p - dir * (i * SnakeData.TRAIL_STEP))
		pts.append(p)
		frac = 0.0
		head = p

	func advance(to: Vector2) -> void:
		var remain := head.distance_to(to)
		if remain < 0.000001:
			head = to
			return
		var d := (to - head) / remain
		var s := head
		while frac + remain >= SnakeData.TRAIL_STEP:
			var used := SnakeData.TRAIL_STEP - frac
			s += d * used
			pts.append(s)
			remain -= used
			frac = 0.0
		frac += remain
		head = to
		if pts.size() > 900:
			pts = pts.slice(pts.size() - 760)

	## Body sample points: the position i * gap of path behind the head, for i = 1..n (stops where the history ends).
	func samples(gap: float, n: int) -> PackedVector2Array:
		var out := PackedVector2Array()
		if pts.is_empty() or n <= 0:
			return out
		var want := gap
		var prev := head
		var travelled := 0.0
		var i := pts.size() - 1
		while i >= 0 and out.size() < n:
			var q := pts[i]
			var seg := prev.distance_to(q)
			while seg > 0.000001 and travelled + seg >= want and out.size() < n:
				out.append(prev.lerp(q, (want - travelled) / seg))
				want += gap
			travelled += seg
			prev = q
			i -= 1
		return out

class Unit extends RefCounted:
	var idx := 0
	var skin_id := ""
	var pos := Vector2.ZERO
	var dir := 0.0
	var target := 0.0
	var has_input := false
	var speed := 80.0
	var trail := Trail.new()
	var length := 0.0
	var target_length := 0.0
	var energy := 100.0
	var boosting := false
	var boost_held := false
	var since_boost := 0.0
	var inp := Vector2.ZERO
	var fx_speed := 0.0
	var fx_double := 0.0
	var fx_magnet := 0.0
	var fx_shield := 0.0
	var grace := 0.0
	var alive := true
	var dead_t := 0.0
	var respawn_t := 0.0
	var cause := ""
	var slowed := false
	var eat := 0.0
	var grow_pulse := 0.0
	var max_len := 0
	var score := 0
	var phase := 0.0          # slither phase for drawing

class FoodItem extends RefCounted:
	var id := 0
	var kind := "normal"
	var pos := Vector2.ZERO
	var age := 0.0
	var life := 0.0
	var born := 0.0
	var active := false

class PowerItem extends RefCounted:
	var id := 0
	var kind := "speed"
	var pos := Vector2.ZERO
	var age := 0.0
	var active := false

var units: Array[Unit] = []
var food: Array[FoodItem] = []
var powers: Array[PowerItem] = []
var arena_id := "garden"
var obstacles: Array = []
var mode := "classic"
var power_ups := false
var slippery := false
var start_segs := SnakeData.START_SEGS
var time_limit := 0.0
var round_clock := 0.0
var sudden_death := false
var overtime_t := 0.0
var level_at_time := false
var field_active := false
var field_pos := Vector2.ZERO
var field_t := 0.0
var field_owner := 0
var events: Array[Dictionary] = []
var resolution: Dictionary = {}
var result: Dictionary = {}
var body_pts := PackedVector2Array()
var body_owner := PackedInt32Array()
var body_idx := PackedInt32Array()
var rng := RandomNumberGenerator.new()
var next_id := 1
var food_timer := 0.4
var power_timer := 4.0
var time := 0.0
var stats_food: Array[int] = [0, 0]
var stats_power: Array[int] = [0, 0]
var stats_boost: Array[float] = [0.0, 0.0]
var stats_elims: Array[int] = [0, 0]

func _init(skin1: String, skin2: String, arena: String, game_mode: String, seed_value: int = 1, seconds: float = 0.0) -> void:
	arena_id = arena
	obstacles = SnakeData.obstacles_for(arena)
	mode = game_mode
	power_ups = mode == "power"
	slippery = arena == "frozen"
	time_limit = seconds if seconds > 0.0 else (SnakeData.SCORE_ROUND_SECONDS if mode == "score" else 0.0)
	rng.seed = seed_value
	for i in 2:
		var u := Unit.new()
		u.idx = i
		u.skin_id = skin1 if i == 0 else skin2
		units.append(u)
	reset_round()

func take_events() -> Array[Dictionary]:
	var e := events
	events = []
	return e

func start_pose(i: int) -> Dictionary:
	var tail := maxf(36.0, start_segs * SnakeData.SEG_GAP)
	if i == 0:
		return {"pos": Vector2(SnakeData.FIELD_CX - SnakeData.START_OFFSET_X, SnakeData.FIELD.end.y - 20.0 - tail), "dir": -PI / 2.0}
	return {"pos": Vector2(SnakeData.FIELD_CX + SnakeData.START_OFFSET_X, SnakeData.FIELD.position.y + 20.0 + tail), "dir": PI / 2.0}

func _place(u: Unit) -> void:
	var p := start_pose(u.idx)
	u.pos = p["pos"]
	u.dir = p["dir"]
	u.target = u.dir
	u.length = start_segs * SnakeData.SEG_GAP
	u.target_length = u.length
	u.trail.reset(u.pos, Vector2.from_angle(u.dir), u.length + 6.0)
	u.speed = SnakeData.BASE_SPEED
	u.energy = SnakeData.BOOST_MAX
	u.boosting = false
	u.boost_held = false
	u.since_boost = 0.0
	u.has_input = false
	u.inp = Vector2.ZERO
	u.fx_speed = 0.0
	u.fx_double = 0.0
	u.fx_magnet = 0.0
	u.fx_shield = 0.0
	u.grace = 0.0
	u.alive = true
	u.dead_t = 0.0
	u.respawn_t = 0.0
	u.cause = ""
	u.slowed = false
	u.eat = 0.0
	u.grow_pulse = 0.0
	u.max_len = segs_of(u.length)

func reset_round() -> void:
	for u in units:
		_place(u)
		u.score = 0
	food.clear()
	powers.clear()
	field_active = false
	food_timer = 0.4
	power_timer = 4.0
	round_clock = 0.0
	sudden_death = false
	level_at_time = false
	overtime_t = 0.0
	resolution = {}
	result = {}
	_rebuild_bodies()
	for i in 3:
		_spawn_food("normal" if i == 0 else "")

static func segs_of(length: float) -> int:
	return int(floor(length / SnakeData.SEG_GAP))

# ---- input -----------------------------------------------------------------------------
func set_stick(p: int, v: Vector2) -> void:
	var u := units[p]
	u.inp = v.limit_length(1.0)
	u.has_input = u.inp.length() > SnakeData.DEAD_ZONE

func set_boost(p: int, held: bool) -> void:
	units[p].boost_held = held

# ---- collisions ------------------------------------------------------------------------
func _rebuild_bodies() -> void:
	body_pts.clear()
	body_owner.clear()
	body_idx.clear()
	for u in units:
		if not u.alive:
			continue
		var s := u.trail.samples(SnakeData.SEG_GAP, segs_of(u.length))
		for k in s.size():
			body_pts.append(s[k])
			body_owner.append(u.idx)
			body_idx.append(k + 1)

## What a head of snake `i` would touch at p: "wall", "obstacle", "body", "self" or "".
func probe_hit(i: int, p: Vector2, ignore_solids: bool) -> String:
	var r := SnakeData.HEAD_R
	var f := SnakeData.FIELD
	if p.x - r < f.position.x or p.x + r > f.end.x or p.y - r < f.position.y or p.y + r > f.end.y:
		return "wall"
	if ignore_solids:
		return ""
	for o: Vector3 in obstacles:
		var reach := o.z + r - 1.0
		if p.distance_squared_to(Vector2(o.x, o.y)) < reach * reach:
			return "obstacle"
	var hd2 := SnakeData.HIT_DIST * SnakeData.HIT_DIST
	var found := ""
	for k in body_pts.size():
		if body_pts[k].distance_squared_to(p) < hd2:
			if body_owner[k] == i:
				if body_idx[k] * SnakeData.SEG_GAP < SnakeData.NECK_LEN:
					continue
				found = "self"
			else:
				return "body"
	return found

func is_occupied(p: Vector2, clear: float) -> bool:
	for o: Vector3 in obstacles:
		if p.distance_to(Vector2(o.x, o.y)) < o.z + clear:
			return true
	var c2 := clear * clear
	for k in body_pts.size():
		if body_pts[k].distance_squared_to(p) < c2:
			return true
	for u in units:
		if u.alive and u.pos.distance_to(p) < clear + 6.0:
			return true
	return false

func segment_blocked(a: Vector2, b: Vector2) -> bool:
	var d := b - a
	var len2 := maxf(d.length_squared(), 0.000001)
	for o: Vector3 in obstacles:
		var oc := Vector2(o.x, o.y)
		var t := clampf((oc - a).dot(d) / len2, 0.0, 1.0)
		if (a + d * t).distance_to(oc) < o.z + 2.0:
			return true
	return false

# ---- food and power-ups ----------------------------------------------------------------
func active_food() -> int:
	var n := 0
	for f in food:
		if f.active:
			n += 1
	return n

func _valid_spot(p: Vector2) -> bool:
	var m := SnakeData.FOOD_MARGIN
	var f := SnakeData.FIELD
	if p.x < f.position.x + m or p.x > f.end.x - m or p.y < f.position.y + m or p.y > f.end.y - m:
		return false
	if is_occupied(p, 16.0):
		return false
	for it in food:
		if it.active and it.pos.distance_to(p) < 14.0:
			return false
	for it in powers:
		if it.active and it.pos.distance_to(p) < 18.0:
			return false
	return true

func find_spot() -> Variant:
	var m := SnakeData.FOOD_MARGIN
	var f := SnakeData.FIELD
	for i in SnakeData.FOOD_ATTEMPTS:
		var p := Vector2(rng.randf_range(f.position.x + m, f.end.x - m), rng.randf_range(f.position.y + m, f.end.y - m))
		if _valid_spot(p):
			return p
	var off := rng.randf() * 10.0
	var y := f.position.y + m + off
	while y < f.end.y - m:
		var x := f.position.x + m + off
		while x < f.end.x - m:
			if _valid_spot(Vector2(x, y)):
				return Vector2(x, y)
			x += 20.0
		y += 20.0
	return null

func _pick_kind() -> String:
	var total := 0.0
	for k in SnakeData.FOOD_KINDS:
		total += float(SnakeData.FOOD[k]["weight"])
	var roll := rng.randf() * total
	for k in SnakeData.FOOD_KINDS:
		roll -= float(SnakeData.FOOD[k]["weight"])
		if roll <= 0.0:
			return k
	return "normal"

func _spawn_food(kind: String = "") -> void:
	var sp: Variant = find_spot()
	if sp == null:
		return
	var k := kind if kind != "" else _pick_kind()
	var it: FoodItem = null
	for f in food:
		if not f.active:
			it = f
			break
	if it == null:
		it = FoodItem.new()
		food.append(it)
	it.id = next_id
	next_id += 1
	it.kind = k
	it.pos = sp
	it.age = 0.0
	it.life = float(SnakeData.FOOD[k]["life"])
	it.born = 0.0
	it.active = true

func _update_food(dt: float) -> void:
	food_timer -= dt
	if food_timer <= 0.0:
		food_timer = SnakeData.FOOD_INTERVAL
		if active_food() < SnakeData.FOOD_MAX:
			_spawn_food()
	for f in food:
		if not f.active:
			continue
		f.age += dt
		f.born = minf(1.0, f.born + dt * 4.0)
		if f.life > 0.0 and f.age >= f.life:
			f.active = false

func active_powers() -> int:
	var n := 0
	for p in powers:
		if p.active:
			n += 1
	return n

func _put_power(kind: String, p: Vector2) -> void:
	var it: PowerItem = null
	for q in powers:
		if not q.active:
			it = q
			break
	if it == null:
		it = PowerItem.new()
		powers.append(it)
	it.id = next_id
	next_id += 1
	it.kind = kind
	it.pos = p
	it.age = 0.0
	it.active = true

## Power-ups appear in mirrored pairs (the second is the first turned half a circle about the centre), one pair at a time.
func _update_powers(dt: float) -> void:
	if not power_ups:
		return
	for p in powers:
		if p.active:
			p.age += dt
	if active_powers() > 0:
		return
	power_timer -= dt
	if power_timer > 0.0:
		return
	power_timer = rng.randf_range(SnakeData.POWER_MIN, SnakeData.POWER_MAX)
	var sp: Variant = find_spot()
	if sp == null:
		return
	var kind: String = SnakeData.POWER_KINDS[rng.randi_range(0, SnakeData.POWER_KINDS.size() - 1)]
	_put_power(kind, sp)
	_put_power(kind, Vector2(2.0 * SnakeData.FIELD_CX - sp.x, 2.0 * SnakeData.FIELD_CY - sp.y))

func _apply_power(u: Unit, kind: String) -> void:
	match kind:
		"speed":
			u.fx_speed = SnakeData.POWER_DURATION["speed"]
		"double":
			u.fx_double = SnakeData.POWER_DURATION["double"]
		"magnet":
			u.fx_magnet = SnakeData.POWER_DURATION["magnet"]
		"shield":
			u.fx_shield = SnakeData.SHIELD_MAX
		"slow":
			field_pos = u.pos
			field_t = SnakeData.POWER_DURATION["slow"]
			field_owner = u.idx
			field_active = true

func slow_factor_for(u: Unit) -> float:
	if not field_active or field_owner == u.idx:
		return 1.0
	return SnakeData.SLOW_FACTOR if u.pos.distance_to(field_pos) < SnakeData.SLOW_RADIUS else 1.0

func _apply_magnet(u: Unit, dt: float) -> void:
	if u.fx_magnet <= 0.0:
		return
	for f in food:
		if not f.active:
			continue
		var d := u.pos - f.pos
		var dist := d.length()
		if dist > SnakeData.MAGNET_RADIUS or dist < 1.0 or segment_blocked(f.pos, u.pos):
			continue
		f.pos += d / dist * minf(dist, SnakeData.MAGNET_PULL * dt)

# ---- movement --------------------------------------------------------------------------
func _steer(u: Unit, dt: float) -> void:
	if u.has_input:
		u.target = u.inp.angle()
		var rate := SnakeData.TURN_RATE * (SnakeData.BOOST_TURN if u.boosting else 1.0)
		if slippery:
			rate *= SnakeData.ICE_TURN
		var diff := wrapf(u.target - u.dir, -PI, PI)
		u.dir = wrapf(u.dir + clampf(diff, -rate * dt, rate * dt), -PI, PI)
	else:
		u.target = u.dir

func _target_speed(u: Unit, slow: float) -> float:
	var v := SnakeData.BASE_SPEED
	if u.boosting:
		v *= SnakeData.BOOST_FACTOR
	if u.fx_speed > 0.0:
		v *= SnakeData.SPEED_BONUS
	return minf(SnakeData.MAX_SPEED, maxf(0.0, v * slow))

func _update_boost(u: Unit, dt: float) -> float:
	var wants := u.boost_held and u.alive
	if u.boosting:
		if not wants or u.energy <= 0.0:
			u.boosting = false
	elif wants and u.energy >= SnakeData.BOOST_MIN_START:
		u.boosting = true
	if u.boosting:
		u.energy = maxf(0.0, u.energy - SnakeData.BOOST_DRAIN * dt)
		u.since_boost = 0.0
		return dt
	u.since_boost += dt
	if u.since_boost >= SnakeData.BOOST_REGEN_DELAY:
		u.energy = minf(SnakeData.BOOST_MAX, u.energy + SnakeData.BOOST_REGEN * dt)
	return 0.0

func _update_length(u: Unit, dt: float) -> void:
	if u.length < u.target_length:
		var before := segs_of(u.length)
		u.length = minf(u.target_length, u.length + SnakeData.GROW_SPEED * dt)
		if segs_of(u.length) > before:
			u.grow_pulse = 1.0
	var cap := SnakeData.MAX_LEN_SEGS * SnakeData.SEG_GAP
	u.target_length = minf(u.target_length, cap)
	u.length = minf(u.length, cap)
	u.max_len = maxi(u.max_len, segs_of(u.length))

func _eliminate(u: Unit, cause: String) -> void:
	if not u.alive:
		return
	u.alive = false
	u.cause = cause
	u.dead_t = 0.0
	u.boosting = false
	u.respawn_t = SnakeData.RESPAWN_DELAY
	stats_elims[u.idx] += 1
	events.append({"type": "crash", "pos": u.pos, "who": u.idx, "cause": cause})
	if mode == "score":
		u.score -= SnakeData.RESPAWN_PENALTY

func _collect_food(u: Unit, f: FoodItem) -> void:
	var info: Dictionary = SnakeData.FOOD[f.kind]
	f.active = false
	u.target_length += int(info["growth"]) * SnakeData.SEG_GAP
	if float(info["energy"]) > 0.0:
		u.energy = minf(SnakeData.BOOST_MAX, u.energy + float(info["energy"]))
	var pts := int(info["score"]) * (2 if u.fx_double > 0.0 else 1)
	u.score += pts
	stats_food[u.idx] += 1
	u.eat = 1.0
	events.append({"type": "eat", "kind": f.kind, "pos": f.pos, "who": u.idx, "pts": pts})

func _collect_power(u: Unit, p: PowerItem) -> void:
	p.active = false
	_apply_power(u, p.kind)
	stats_power[u.idx] += 1
	events.append({"type": "power", "kind": p.kind, "pos": p.pos, "who": u.idx})

func _pickups(u: Unit) -> void:
	var fr := SnakeData.HEAD_R + SnakeData.FOOD_R
	for f in food:
		if f.active and f.born > 0.4 and u.pos.distance_squared_to(f.pos) < fr * fr:
			_collect_food(u, f)
	var pr := SnakeData.HEAD_R + SnakeData.POWER_R
	for p in powers:
		if p.active and u.pos.distance_squared_to(p.pos) < pr * pr:
			_collect_power(u, p)

func _absorb(u: Unit) -> void:
	u.fx_shield = 0.0
	u.grace = SnakeData.SHIELD_GRACE
	events.append({"type": "shield", "pos": u.pos, "who": u.idx})

func _move_unit(u: Unit, dt: float) -> void:
	u.fx_speed = maxf(0.0, u.fx_speed - dt)
	u.fx_double = maxf(0.0, u.fx_double - dt)
	u.fx_magnet = maxf(0.0, u.fx_magnet - dt)
	u.fx_shield = maxf(0.0, u.fx_shield - dt)
	u.grace = maxf(0.0, u.grace - dt)
	var was := u.boosting
	var used := _update_boost(u, dt)
	if used > 0.0:
		stats_boost[u.idx] += used
	if u.boosting and not was:
		events.append({"type": "boost", "who": u.idx, "pos": u.pos})
	var slow := slow_factor_for(u)
	u.slowed = slow < 1.0
	_steer(u, dt)
	var want := _target_speed(u, slow)
	u.speed += clampf(want - u.speed, -SnakeData.ACCEL * dt, SnakeData.ACCEL * dt)
	u.speed = clampf(u.speed, 0.0, SnakeData.MAX_SPEED)
	_update_length(u, dt)
	_apply_magnet(u, dt)
	u.eat = maxf(0.0, u.eat - dt * 4.0)
	u.grow_pulse = maxf(0.0, u.grow_pulse - dt * 5.0)
	u.phase += u.speed * dt * 0.09
	var dist := u.speed * dt
	var n := maxi(1, int(ceil(dist / SnakeData.MAX_SUBSTEP)))
	var sd := dist / n
	var step := Vector2.from_angle(u.dir) * sd
	var k := 0
	while k < n and u.alive:
		k += 1
		var np := u.pos + step
		var hit := probe_hit(u.idx, np, u.grace > 0.0)
		if hit != "":
			if u.fx_shield > 0.0:
				_absorb(u)
				if hit == "wall":
					var f := SnakeData.FIELD
					var sideways := np.x - SnakeData.HEAD_R < f.position.x or np.x + SnakeData.HEAD_R > f.end.x
					u.dir = PI - u.dir if sideways else -u.dir
					u.dir = wrapf(u.dir, -PI, PI)
					u.target = u.dir
					break
			else:
				_eliminate(u, hit)
				break
		u.pos = np
		u.trail.advance(np)
		_pickups(u)

func _resolve_head_on() -> void:
	var a := units[0]
	var b := units[1]
	if not a.alive or not b.alive or a.grace > 0.0 or b.grace > 0.0:
		return
	if a.pos.distance_to(b.pos) >= SnakeData.HEAD_R * 2.0:
		return
	var la := segs_of(a.length)
	var lb := segs_of(b.length)
	var victims: Array[Unit] = []
	if la - lb < SnakeData.HEAD_ON_MARGIN:
		victims.append(a)
	if lb - la < SnakeData.HEAD_ON_MARGIN:
		victims.append(b)
	for v in victims:
		if v.fx_shield > 0.0:
			_absorb(v)
			v.dir = wrapf(v.dir + PI, -PI, PI)
			v.target = v.dir
		else:
			_eliminate(v, "head")

func _respawn(u: Unit) -> void:
	var keep := u.score
	_place(u)
	u.score = keep
	u.grace = SnakeData.SPAWN_SHIELD
	var o := units[1 - u.idx]
	if o.alive and o.pos.distance_to(u.pos) < 40.0:
		u.pos.y = SnakeData.FIELD_CY + (20.0 if u.idx == 0 else -20.0)
		u.trail.reset(u.pos, Vector2.from_angle(u.dir), u.length + 6.0)
	events.append({"type": "spawn", "pos": u.pos, "who": u.idx})

func _decide() -> void:
	if not resolution.is_empty() or not result.is_empty():
		return
	if mode == "score":
		if time_limit > 0.0 and round_clock >= time_limit and not level_at_time:
			var d := units[0].score - units[1].score
			if d != 0:
				resolution = {"winner": 0 if d > 0 else 1, "reason": "time", "t": 0.0}
			else:
				level_at_time = true
				sudden_death = true
		elif sudden_death:
			var d2 := units[0].score - units[1].score
			if d2 != 0:
				resolution = {"winner": 0 if d2 > 0 else 1, "reason": "overtime", "t": 0.0}
			elif overtime_t >= SnakeData.OVERTIME:
				resolution = {"winner": -1, "reason": "level", "t": 0.0}
		return
	var a := units[0]
	var b := units[1]
	if a.alive and b.alive:
		return
	if not a.alive and not b.alive:
		resolution = {"winner": -1, "reason": "simultaneous", "t": 0.0}
	else:
		resolution = {"winner": 0 if a.alive else 1, "reason": (b if a.alive else a).cause, "t": 0.0}

func step(dt: float) -> void:
	time += dt
	if resolution.is_empty() and result.is_empty():
		round_clock += dt
		if sudden_death:
			overtime_t += dt
	_rebuild_bodies()
	if resolution.is_empty():
		_update_food(dt)
		_update_powers(dt)
	if field_active:
		field_t -= dt
		if field_t <= 0.0:
			field_active = false
	for u in units:
		if u.alive:
			var held := not resolution.is_empty() and int(resolution["winner"]) == u.idx
			if held:
				continue
			_move_unit(u, dt)
		else:
			u.dead_t += dt
			if mode == "score" and resolution.is_empty():
				u.respawn_t -= dt
				if u.respawn_t <= 0.0:
					_respawn(u)
	_resolve_head_on()
	_decide()
	if not resolution.is_empty():
		resolution["t"] = float(resolution["t"]) + dt
		if float(resolution["t"]) >= SnakeData.RESOLVE_DELAY:
			var w := int(resolution["winner"])
			var reason := str(resolution["reason"])
			resolution = {}
			if w >= 0:
				result = {"winner": w, "reason": reason}
			else:
				reset_round()    # simultaneous elimination or a level overtime: replay the round
