class_name SBEngine
extends RefCounted
## Pure Spinner Battle simulation (no nodes). Unit 0 starts at the bottom, unit 1 at the top. A round ends by ring-out (centre
## crosses the platform edge), spin-out (energy reaches zero) or a simultaneous elimination, which is replayed in place.
## Each step appends events ({type: "hit"|"boost"|"ringout"|"low"|"launch"}); a finished round sets `result` once.

class Unit extends RefCounted:
	var id := 0
	var spec: Dictionary
	var pos := Vector2.ZERO
	var vel := Vector2.ZERO
	var radius := 18.0
	var inv_mass := 1.0
	var energy := 100.0
	var boost_cd := 0.0
	var stick := Vector2.ZERO
	var boost_latch := false
	var boost_active := 0.0
	var boost_credited := false
	var spin := 0.0
	var falling := false
	var fall_t := 0.0
	var stopped := false
	var low_warned := false
	var pre_vel := Vector2.ZERO
	var speed_scale := 1.0
	var damping := 0.35
	var ground_friction := 14.0

var units: Array[Unit] = []
var arena: Dictionary
var events: Array[Dictionary] = []
var result: Dictionary = {}       # {winner: int, reason: String} once the round is decided and its animation finished
var resolution: Dictionary = {}   # pending {winner, reason, t}
var ended := false
var pair_cooldown := 0.0
var launched := false
var time := 0.0
var collisions := 0
var boosts: Array[int] = [0, 0]
var ring_outs: Array[int] = [0, 0]
var final_energy: Array[float] = [100.0, 100.0]

func _init(char0: String, char1: String, arena_id: String, ai_speed_scale: float = 1.0) -> void:
	arena = SBData.arena(arena_id)
	var fr := float(arena["friction"])
	for i in 2:
		var u := Unit.new()
		u.id = i
		u.spec = SBData.spec_for(char0 if i == 0 else char1)
		u.radius = float(u.spec["radius"])
		u.inv_mass = 1.0 / float(u.spec["mass"])
		u.damping = 0.35 * fr
		u.ground_friction = 14.0 * fr
		u.speed_scale = ai_speed_scale if i == 1 else 1.0
		units.append(u)
	reset_round()

func _start_y(i: int) -> float:
	return SBData.CENTRE.y + SBData.START_OFFSET if i == 0 else SBData.CENTRE.y - SBData.START_OFFSET

func _place() -> void:
	for i in 2:
		var u := units[i]
		u.pos = Vector2(SBData.CENTRE.x, _start_y(i))
		u.vel = Vector2.ZERO
		u.falling = false
		u.fall_t = 0.0
		u.stick = Vector2.ZERO
		u.boost_latch = false
		u.boost_active = 0.0

func reset_round() -> void:
	for i in 2:
		var u := units[i]
		u.energy = float(u.spec["max_energy"])
		u.boost_cd = 0.0
		u.stopped = false
		u.low_warned = false
		u.boost_credited = false
		u.spin = 0.0 if i == 0 else 1.5
	_place()
	resolution = {}
	result = {}
	ended = false
	pair_cooldown = 0.0
	launched = false
	events = []

func set_stick(player: int, v: Vector2) -> void:
	var m := v.length()
	units[player].stick = v / m if m > 1.0 else v

func press_boost(player: int) -> void:
	units[player].boost_latch = true

static func energy_speed_scale(e: float) -> float:
	return 0.45 + 0.55 * clampf(e / SBData.SLUGGISH_ENERGY, 0.0, 1.0)

static func spin_rate(e: float) -> float:
	return 4.0 + 16.0 * clampf(e / 100.0, 0.0, 1.0)

## Stick sets the wanted velocity; acceleration and braking are limited (braking is far weaker on ice). A velocity above
## the wanted one after a hit or boost is never cut instantly (approachVelocity).
func control_velocity(u: Unit, dt: float) -> Vector2:
	var scale := energy_speed_scale(u.energy) * u.speed_scale
	var want := u.stick * float(u.spec["max_speed"]) * scale
	var accel := float(u.spec["accel"]) * float(arena["traction"])
	var brake := float(u.spec["accel"]) * 0.55 * float(arena["brake"])
	var d := want - u.vel
	var dm := d.length()
	if dm < 1e-9 or not (dt > 0.0):
		return u.vel
	var speeding := want.length() > u.vel.length()
	var step := minf(dm, (accel if speeding else brake) * dt)
	return u.vel + d / dm * step

func _try_boost(u: Unit) -> void:
	if u.falling or u.stopped or not resolution.is_empty():
		return
	if u.boost_cd > 0.0 or u.energy < float(u.spec["boost_cost"]) + 1.0:
		return
	var d := u.stick
	if d.length() < 0.2:
		if u.vel.length() > 30.0:
			d = u.vel
		else:
			d = units[1 - u.id].pos - u.pos
	var m := maxf(d.length(), 1e-9)
	var nv := u.vel + d / m * float(u.spec["boost_speed"])
	var cap := float(u.spec["max_speed"]) * SBData.BOOST_MAX_SPEED_FACTOR
	if nv.length() > cap:
		nv = nv / nv.length() * cap
	u.vel = nv
	u.energy = maxf(0.0, u.energy - float(u.spec["boost_cost"]))
	u.boost_cd = float(u.spec["boost_cooldown"])
	u.boost_active = SBData.BOOST_WINDOW
	u.boost_credited = false
	events.append({"type": "boost", "player": u.id, "pos": u.pos})

func _step_unit(u: Unit, dt: float) -> void:
	u.boost_cd = maxf(0.0, u.boost_cd - dt)
	u.boost_active = maxf(0.0, u.boost_active - dt)
	if not u.falling and not u.stopped:
		u.energy = maxf(0.0, u.energy - float(u.spec["base_drain"]) * dt)
	if u.energy <= 0.0:
		u.stopped = true
	if not u.low_warned and u.energy < SBData.LOW_ENERGY and not u.stopped:
		u.low_warned = true
		events.append({"type": "low", "player": u.id})
	if u.falling:
		return
	if u.stopped:
		u.vel *= exp(-6.0 * dt)
		return
	if u.boost_latch:
		u.boost_latch = false
		_try_boost(u)
	if not resolution.is_empty():
		u.stick = Vector2.ZERO
	u.vel = control_velocity(u, dt)

func _integrate(h: float) -> void:
	for u in units:
		var k := exp(-u.damping * h)
		u.vel *= k
		var sp := u.vel.length()
		if sp > 0.0:
			u.vel *= maxf(0.0, sp - u.ground_friction * h) / sp
		var cap := float(u.spec["max_speed"]) * SBData.BOOST_MAX_SPEED_FACTOR * 1.05
		sp = u.vel.length()
		if sp > cap:
			u.vel *= cap / sp
		u.pos += u.vel * h

## Plain elastic push so overlapping spinners never sink into each other, even inside the hit cooldown.
func _collide_pair() -> bool:
	var a := units[0]
	var b := units[1]
	var d := b.pos - a.pos
	var dist := d.length()
	var overlap := a.radius + b.radius - dist
	if overlap <= 0.2:
		return false
	var n := d / dist if dist > 1e-9 else Vector2.RIGHT
	var inv_sum := a.inv_mass + b.inv_mass
	var push := overlap - 0.2
	a.pos -= n * push * (a.inv_mass / inv_sum)
	b.pos += n * push * (b.inv_mass / inv_sum)
	var closing := (a.vel - b.vel).dot(n)
	if closing > 0.0:
		var j := (1.0 + 0.7) * closing / inv_sum
		a.vel -= n * j * a.inv_mass
		b.vel += n * j * b.inv_mass
	return true

func _handle_contact() -> void:
	var a := units[0]
	var b := units[1]
	if pair_cooldown > 0.0 or a.falling or b.falling:
		return
	var n := b.pos - a.pos
	var dist := n.length()
	n = n / dist if dist > 1e-9 else Vector2.RIGHT
	var closing := (a.pre_vel - b.pre_vel).dot(n)
	if not (closing > 1e-6):
		return
	var inv_sum := a.inv_mass + b.inv_mass
	var j := (1.0 + SBData.RESTITUTION) * closing / inv_sum
	var a_power := float(a.spec["attack"]) * (SBData.BOOST_ATTACK_BONUS if a.boost_active > 0.0 else 1.0)
	var b_power := float(b.spec["attack"]) * (SBData.BOOST_ATTACK_BONUS if b.boost_active > 0.0 else 1.0)
	var d_b := minf(j * b.inv_mass * a_power / float(b.spec["resist"]), SBData.MAX_CONTACT_DELTA)
	var d_a := minf(j * a.inv_mass * b_power / float(a.spec["resist"]), SBData.MAX_CONTACT_DELTA)
	b.vel = b.pre_vel + n * d_b
	a.vel = a.pre_vel - n * d_a
	if closing < SBData.MIN_HIT_SPEED:
		return
	pair_cooldown = SBData.HIT_COOLDOWN
	collisions += 1
	# Who struck: the one whose own motion carries it toward the other the faster.
	var a_drive := a.pre_vel.dot(n)
	var b_drive := -b.pre_vel.dot(n)
	var a_struck := b_drive > a_drive
	a.energy = maxf(0.0, a.energy - _hit_loss(a, closing, a_struck))
	b.energy = maxf(0.0, b.energy - _hit_loss(b, closing, not a_struck))
	for u in units:
		if u.boost_active > 0.0 and not u.boost_credited:
			u.boost_credited = true
			boosts[u.id] += 1
	events.append({"type": "hit", "pos": (a.pos + b.pos) * 0.5, "closing": closing, "normal": n})

func _hit_loss(u: Unit, closing: float, struck: bool) -> float:
	return closing * float(u.spec["hit_drain"]) * (1.0 if struck else 0.7)

func _decide() -> void:
	if not resolution.is_empty() or ended:
		return
	var a := units[0]
	var b := units[1]
	final_energy = [a.energy, b.energy]
	var a_out := a.falling or a.stopped
	var b_out := b.falling or b.stopped
	if a_out and b_out:
		resolution = {"winner": -1, "reason": "rematch", "t": 0.0}
		return
	if a_out or b_out:
		var winner := 1 if a_out else 0
		var loser := units[1 - winner]
		resolution = {"winner": winner, "reason": "ringOut" if loser.falling else "spinOut", "t": 0.0}
		if loser.falling:
			ring_outs[winner] += 1

func step(dt: float) -> void:
	time += dt
	pair_cooldown = maxf(0.0, pair_cooldown - dt)
	if not launched:
		launched = true
		events.append({"type": "launch"})
	for u in units:
		_step_unit(u, dt)
		u.pre_vel = u.vel
		if not u.stopped:
			u.spin += spin_rate(u.energy) * dt
		if u.falling:
			u.fall_t += dt
	var max_travel := maxf(units[0].vel.length(), units[1].vel.length()) * dt
	var n := clampi(int(ceil(max_travel / (minf(units[0].radius, units[1].radius) * 0.5))), 1, 8)
	var touched := false
	for _i in n:
		_integrate(dt / n)
		if not units[0].falling and not units[1].falling and _collide_pair():
			touched = true
	for u in units:
		if is_nan(u.pos.x + u.pos.y) or is_nan(u.vel.x + u.vel.y):
			u.pos = Vector2(SBData.CENTRE.x, _start_y(u.id))
			u.vel = Vector2.ZERO
	if touched:
		_handle_contact()
	for u in units:
		if not u.falling and u.pos.distance_to(SBData.CENTRE) > SBData.ARENA_RADIUS:
			u.falling = true
			u.fall_t = 0.0
			u.vel *= 0.6
			events.append({"type": "ringout", "player": u.id, "pos": u.pos})
	_decide()
	if not resolution.is_empty():
		resolution["t"] = float(resolution["t"]) + dt
		if float(resolution["t"]) >= SBData.RESOLVE_DELAY:
			var res := resolution
			resolution = {}
			if res["reason"] == "rematch":
				_place()
				for u in units:   # replay with enough spin that the replay cannot end instantly
					u.energy = maxf(u.energy, 40.0)
					u.stopped = false
					u.low_warned = false
			else:
				ended = true
				result = {"winner": int(res["winner"]), "reason": str(res["reason"])}

func take_events() -> Array[Dictionary]:
	var e := events
	events = []
	return e
