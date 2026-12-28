class_name SumoEngine
extends RefCounted
## Pure Sumo Battle simulation. Player 0 starts at the bottom, player 1 at the top. A wrestler walks with the stick, can Charge
## (a committed dash that costs stamina) and Guard (held; drains stamina, strong resistance). The first one whose centre leaves
## the ring loses the round; both leaving together replays it. Events: hit, guard, charge, ringout, step.

class Unit extends RefCounted:
	var spec: Dictionary
	var pos := Vector2.ZERO
	var vel := Vector2.ZERO
	var pre_vel := Vector2.ZERO
	var inp := Vector2.ZERO
	var stamina := 100.0
	var charge_cd := 0.0
	var guard_held := false
	var charge_latch := false
	var action := "idle"          # idle walk charge recover guard winded stagger
	var action_t := 0.0
	var face := 0.0
	var since_spend := 9.0
	var charge_credited := false
	var stride := 0.0
	var phase := 0.0               # walk-cycle phase for drawing
	var falling := false
	var fall_t := 0.0
	var speed_scale := 1.0
	var hit_flash := 0.0

var units: Array[Unit] = []
var radius := SumoData.RING_RADIUS
var arena: Dictionary
var events: Array[Dictionary] = []
var resolution: Dictionary = {}     # {winner (-1 = none), reason, t}
var result: Dictionary = {}         # {winner, reason}
var hit_cooldown := 0.0
var contact_time := 0.0
var clock := 0.0
var charges: Array[int] = [0, 0]
var guards: Array[int] = [0, 0]
var ring_outs: Array[int] = [0, 0]
var stamina_spent: Array[float] = [0.0, 0.0]

func _init(char0: String, char1: String, arena_id: String, ai_speed_scale: float = 1.0) -> void:
	arena = SumoData.arena(arena_id)
	var grip := float(arena["grip"])
	for i in 2:
		var u := Unit.new()
		u.spec = SumoData.spec_for(char0 if i == 0 else char1, grip)
		u.speed_scale = 1.0 if i == 0 else ai_speed_scale
		units.append(u)
	reset_round()

func _start_y(i: int) -> float:
	return SumoData.CENTRE.y + SumoData.START_OFFSET if i == 0 else SumoData.CENTRE.y - SumoData.START_OFFSET

func _place() -> void:
	for i in 2:
		var u := units[i]
		u.pos = Vector2(SumoData.CENTRE.x, _start_y(i))
		u.vel = Vector2.ZERO
		u.pre_vel = Vector2.ZERO
		u.falling = false
		u.fall_t = 0.0
		u.inp = Vector2.ZERO
		u.charge_latch = false
		u.guard_held = false
		u.action = "idle"
		u.action_t = 0.0
		u.face = -PI * 0.5 if i == 0 else PI * 0.5
	radius = SumoData.RING_RADIUS
	contact_time = 0.0

func reset_round() -> void:
	for u in units:
		u.stamina = float(u.spec["max_stamina"])
		u.charge_cd = 0.0
		u.since_spend = 9.0
		u.charge_credited = false
		u.hit_flash = 0.0
	_place()
	resolution = {}
	result = {}
	hit_cooldown = 0.0

func set_stick(p: int, v: Vector2) -> void:
	units[p].inp = v.limit_length(1.0)

func press_charge(p: int) -> void:
	units[p].charge_latch = true

func set_guard(p: int, held: bool) -> void:
	units[p].guard_held = held

func _action_scale(a: String) -> float:
	match a:
		"guard": return SumoData.GUARD_SPEED
		"recover": return SumoData.RECOVERY_SPEED
		"stagger": return SumoData.STAGGER_SPEED
		"winded": return 0.35
	return 1.0

func _spend(i: int, amount: float) -> void:
	var u := units[i]
	var got := minf(amount, u.stamina)
	u.stamina -= got
	u.since_spend = 0.0
	stamina_spent[i] += got

func _set_action(u: Unit, a: String, t: float = 0.0) -> void:
	u.action = a
	u.action_t = t

func _try_charge(i: int) -> void:
	var u := units[i]
	if u.falling or not resolution.is_empty():
		return
	if not (u.action == "idle" or u.action == "walk"):
		return
	if u.charge_cd > 0.0 or u.stamina < SumoData.CHARGE_COST:
		return
	if u.inp.length() > 0.25:
		u.face = u.inp.angle()
	_spend(i, SumoData.CHARGE_COST)
	u.charge_cd = SumoData.CHARGE_COOLDOWN
	_set_action(u, "charge", SumoData.CHARGE_TIME)
	u.charge_credited = false
	u.vel = Vector2(cos(u.face), sin(u.face)) * float(u.spec["charge_speed"])
	events.append({"type": "charge", "player": i, "pos": u.pos})

func _approach(v: Vector2, want: Vector2, accel: float, decel: float, dt: float) -> Vector2:
	var d := want - v
	var dm := d.length()
	if dm < 1e-9 or dt <= 0.0:
		return v
	var speeding := want.length() > v.length()
	var step := minf(dm, (accel if speeding else decel) * dt)
	return v + d / dm * step

static func _turn_toward(a: float, target: float, max_step: float) -> float:
	var d := wrapf(target - a, -PI, PI)
	return a + clampf(d, -max_step, max_step)

func _step_unit(i: int, dt: float) -> void:
	var u := units[i]
	u.charge_cd = maxf(0.0, u.charge_cd - dt)
	u.since_spend += dt
	u.hit_flash = maxf(0.0, u.hit_flash - dt)
	if u.falling:
		return
	if u.action_t > 0.0:
		u.action_t -= dt
		if u.action_t <= 0.0:
			if u.action == "charge":
				_set_action(u, "recover", SumoData.CHARGE_RECOVERY)
			else:
				_set_action(u, "idle")
	if not resolution.is_empty():
		u.inp = Vector2.ZERO
		u.guard_held = false
		if u.action == "guard":
			_set_action(u, "idle")
	if u.guard_held and (u.action == "idle" or u.action == "walk") and u.stamina > SumoData.MIN_GUARD_STAMINA:
		_set_action(u, "guard")
	if u.action == "guard":
		if not u.guard_held:
			_set_action(u, "idle")
		else:
			_spend(i, SumoData.GUARD_DRAIN * dt)
			if u.stamina <= 0.0:
				_set_action(u, "winded", SumoData.WINDED_TIME)
	if u.charge_latch:
		u.charge_latch = false
		_try_charge(i)
	if u.action != "guard" and u.action != "winded" and u.since_spend > SumoData.REGEN_DELAY:
		u.stamina = minf(float(u.spec["max_stamina"]), u.stamina + float(u.spec["regen"]) * dt)
	if u.action == "winded" and u.action_t <= 0.0:
		_set_action(u, "idle")
	if u.action == "charge":
		return    # committed: no steering
	var k := _action_scale(u.action) * u.speed_scale
	u.vel = _approach(u.vel, u.inp * float(u.spec["max_speed"]) * k, float(u.spec["accel"]), float(u.spec["decel"]), dt)
	var sp := u.vel.length()
	if u.action == "idle" or u.action == "walk":
		u.action = "walk" if sp > 12.0 else "idle"
	if sp > 18.0 and u.action != "stagger":
		u.face = _turn_toward(u.face, u.vel.angle(), 9.0 * dt)
	u.stride += sp * dt
	u.phase += sp * dt * 0.09
	if u.action == "walk" and u.stride > SumoData.STEP_DISTANCE:
		u.stride = 0.0
		events.append({"type": "step", "player": i})

func _power(u: Unit) -> float:
	return float(u.spec["charge_power"]) if u.action == "charge" else float(u.spec["push"])

func _resist(u: Unit) -> float:
	var r := float(u.spec["resist"])
	if u.action == "guard":
		r *= SumoData.GUARD_RESIST_BONUS
	if u.action == "stagger":
		r *= 0.8
	return r

static func _inv_mass(u: Unit) -> float:
	return 1.0 / float(u.spec["mass"])

func _separate() -> bool:
	var a := units[0]
	var b := units[1]
	var d := b.pos - a.pos
	var dist := d.length()
	var overlap := float(a.spec["radius"]) + float(b.spec["radius"]) - dist
	if overlap <= 0.2:
		return false
	var n := d / dist if dist > 1e-9 else Vector2(1.0, 0.0)
	var ia := _inv_mass(a)
	var ib := _inv_mass(b)
	var push := overlap - 0.2
	a.pos -= n * push * (ia / (ia + ib))
	b.pos += n * push * (ib / (ia + ib))
	return true

func _handle_contact() -> void:
	var a := units[0]
	var b := units[1]
	if a.falling or b.falling:
		return
	var touching := _separate()
	if hit_cooldown > 0.0 or not touching:
		return
	var d := b.pos - a.pos
	var n := d.normalized() if d.length() > 1e-9 else Vector2(1.0, 0.0)
	var closing := (a.pre_vel - b.pre_vel).dot(n)
	if not (closing > 1e-6):
		return
	var charge_hit := a.action == "charge" or b.action == "charge"
	var rest := SumoData.CHARGE_RESTITUTION if charge_hit else SumoData.RESTITUTION
	var max_d := SumoData.MAX_CHARGE_DELTA if charge_hit else SumoData.MAX_DELTA
	var ia := _inv_mass(a)
	var ib := _inv_mass(b)
	var j := (1.0 + rest) * closing / (ia + ib)
	var db := minf(j * ib * _power(a) / _resist(b), max_d)
	var da := minf(j * ia * _power(b) / _resist(a), max_d)
	b.vel = b.pre_vel + n * db
	a.vel = a.pre_vel - n * da
	if closing < SumoData.MIN_HIT_SPEED:
		return
	hit_cooldown = 0.2
	var a_drive := a.pre_vel.dot(n)
	var b_drive := -(b.pre_vel.dot(n))
	var a_struck := b_drive > a_drive
	var attacker := 1 if a_struck else 0
	var victim := 0 if a_struck else 1
	var att := units[attacker]
	var vic := units[victim]
	var victim_guarding := vic.action == "guard"
	if att.action == "charge" and not (a.action == "charge" and b.action == "charge"):
		if not att.charge_credited:
			att.charge_credited = true
			charges[attacker] += 1
		_set_action(att, "recover", SumoData.CHARGE_RECOVERY)
		if not victim_guarding:
			_set_action(vic, "stagger", SumoData.STAGGER_TIME)
	vic.hit_flash = 0.25
	var mid := (a.pos + b.pos) * 0.5
	var strength := minf(1.0, closing / 400.0)
	if victim_guarding and closing >= SumoData.MIN_GUARD_SPEED:
		guards[victim] += 1
		events.append({"type": "guard", "pos": mid, "strength": strength, "victim": victim})
	else:
		events.append({"type": "hit", "pos": mid, "strength": strength, "victim": victim, "closing": closing})

func _break_clinch(dt: float) -> void:
	var a := units[0]
	var b := units[1]
	var gap := a.pos.distance_to(b.pos) - float(a.spec["radius"]) - float(b.spec["radius"])
	if gap >= 2.0 or a.falling or b.falling:
		contact_time = 0.0
		return
	contact_time += dt
	if contact_time <= SumoData.CLINCH_LIMIT:
		return
	contact_time = 0.0
	var d := b.pos - a.pos
	var n := d.normalized() if d.length() > 1e-9 else Vector2(1.0, 0.0)
	a.vel -= n * SumoData.CLINCH_BREAK_SPEED
	b.vel += n * SumoData.CLINCH_BREAK_SPEED

func _decide() -> void:
	if not resolution.is_empty() or not result.is_empty():
		return
	var a := units[0]
	var b := units[1]
	if a.falling and b.falling:
		resolution = {"winner": -1, "reason": "rematch", "t": 0.0}
	elif a.falling or b.falling:
		var w := 1 if a.falling else 0
		resolution = {"winner": w, "reason": "ringOut", "t": 0.0}
		ring_outs[w] += 1

func step(dt: float) -> void:
	clock += dt
	hit_cooldown = maxf(0.0, hit_cooldown - dt)
	for i in 2:
		_step_unit(i, dt)
		units[i].pre_vel = units[i].vel
		if units[i].falling:
			units[i].fall_t += dt
	# integrate in small pieces so a 470 u/s charge cannot skip over the other wrestler
	var n := 2
	var h := dt / n
	for _k in n:
		for u in units:
			u.pos += u.vel * h
			if u.falling:
				u.vel *= 1.0 - 1.5 * h
		_handle_contact()
	_break_clinch(dt)
	for u in units:
		var sp := u.vel.length()
		if sp > SumoData.MAX_KNOCK_SPEED:
			u.vel *= SumoData.MAX_KNOCK_SPEED / sp
		if is_nan(u.pos.x) or is_nan(u.pos.y):
			u.pos = Vector2(SumoData.CENTRE.x, _start_y(units.find(u)))
			u.vel = Vector2.ZERO
	# face the opponent while standing or guarding
	for i in 2:
		var u := units[i]
		if (u.action == "idle" or u.action == "guard") and not u.falling:
			u.face = _turn_toward(u.face, (units[1 - i].pos - u.pos).angle(), 5.0 * dt)
	for i in 2:
		var u := units[i]
		if not u.falling and u.pos.distance_to(SumoData.CENTRE) > radius:
			u.falling = true
			u.fall_t = 0.0
			_set_action(u, "idle")
			u.vel *= 0.5
			events.append({"type": "ringout", "player": i, "pos": u.pos})
	_decide()
	if not resolution.is_empty():
		resolution["t"] = float(resolution["t"]) + dt
		if float(resolution["t"]) >= SumoData.RESOLVE_DELAY:
			var r := resolution
			resolution = {}
			if r["reason"] == "rematch":
				_place()
			else:
				result = {"winner": int(r["winner"]), "reason": r["reason"]}

func take_events() -> Array[Dictionary]:
	var e := events
	events = []
	return e
