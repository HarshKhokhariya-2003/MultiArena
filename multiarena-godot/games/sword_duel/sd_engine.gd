class_name SwordEngine
extends RefCounted
## Pure Sword Duel simulation (port of SwordDuelEngine / Combat). Player 0 starts at the bottom, player 1 at the top. Each fighter
## is a small state machine; swings hit once, two meeting swings clash, a block in the first moments is perfect, a block with no
## stamina left breaks, a dodge is invulnerable while it dashes. Events: swing, hit, block, clash, dodge, dodged, guardbreak, ko.

const ALLOWED := {
	"idle": ["moving", "windup", "blocking", "dodging", "hitstun", "guardbreak", "defeated"],
	"moving": ["idle", "windup", "blocking", "dodging", "hitstun", "guardbreak", "defeated"],
	"windup": ["attacking", "hitstun", "defeated"],
	"attacking": ["recovery", "hitstun", "defeated"],
	"recovery": ["idle", "moving", "hitstun", "defeated"],
	"blocking": ["idle", "moving", "dodging", "guardbreak", "hitstun", "defeated"],
	"dodging": ["idle", "moving", "hitstun", "defeated"],
	"hitstun": ["idle", "hitstun", "defeated"],
	"guardbreak": ["idle", "defeated"],
	"defeated": [],
}

class Fighter extends RefCounted:
	var idx := 0
	var char_id := ""
	var spec: Dictionary
	var pos := Vector2.ZERO
	var vel := Vector2.ZERO
	var face := 0.0
	var health := 100.0
	var stamina := 100.0
	var dodge_cd := 0.0
	var state := "idle"
	var state_t := 0.0
	var inp := Vector2.ZERO
	var attack_held := false
	var held_t := 0.0
	var light_buf := 0.0
	var heavy_done := false
	var block_held := false
	var block_t := 0.0
	var dodge_buf := 0.0
	var dodge_held := false
	var kind := "light"
	var swing_hit := false
	var swing_dodged := false
	var invulnerable := false
	var since_spend := 9.0
	var dodge_dir := Vector2.ZERO
	var swing_flash := 0.0
	var speed_scale := 1.0
	var hit_flash := 0.0
	var phase := 0.0           # walk cycle for drawing
	var swing_dir := 1.0       # swing sweep direction, alternates for variety

var fighters: Array[Fighter] = []
var arena: Dictionary
var time_limit := 0.0
var clock := 0.0
var sudden_death := false
var level_at_time := false
var overtime_t := 0.0
var resolution: Dictionary = {}
var result: Dictionary = {}
var effects: Array[Dictionary] = []
var events: Array[Dictionary] = []
var hits: Array[int] = [0, 0]
var blocks: Array[int] = [0, 0]
var dodges: Array[int] = [0, 0]
var damage_done: Array[float] = [0.0, 0.0]
var time := 0.0

func _init(c0: String, c1: String, arena_id: String, seconds: float, p1_speed_scale: float = 1.0) -> void:
	arena = SwordData.arena(arena_id)
	time_limit = seconds
	for i in 2:
		var f := Fighter.new()
		f.idx = i
		f.char_id = c0 if i == 0 else c1
		f.spec = SwordData.spec_for(f.char_id)
		f.speed_scale = 1.0 if i == 0 else p1_speed_scale
		fighters.append(f)
	reset_round()

func reset_round() -> void:
	for i in 2:
		var f := fighters[i]
		f.pos = SwordData.START_P1 if i == 0 else SwordData.START_P2
		f.vel = Vector2.ZERO
		f.face = -PI / 2.0 if i == 0 else PI / 2.0
		f.health = SwordData.MAX_HEALTH
		f.stamina = SwordData.MAX_STAMINA
		f.dodge_cd = 0.0
		f.state = "idle"
		f.state_t = 0.0
		f.inp = Vector2.ZERO
		f.attack_held = false
		f.held_t = 0.0
		f.light_buf = 0.0
		f.heavy_done = false
		f.block_held = false
		f.block_t = 0.0
		f.dodge_buf = 0.0
		f.dodge_held = false
		f.swing_hit = false
		f.swing_dodged = false
		f.invulnerable = false
		f.since_spend = 9.0
		f.swing_flash = 0.0
		f.hit_flash = 0.0
	clock = 0.0
	sudden_death = false
	level_at_time = false
	overtime_t = 0.0
	resolution = {}
	result = {}
	effects.clear()

func take_events() -> Array[Dictionary]:
	var e := events
	events = []
	return e

# ---- input ---------------------------------------------------------------------------
func set_stick(p: int, v: Vector2) -> void:
	fighters[p].inp = v.limit_length(1.0)

func attack_input(p: int, pressed: bool) -> void:
	var f := fighters[p]
	if pressed and not f.attack_held:
		f.attack_held = true
		f.held_t = 0.0
		f.heavy_done = false
	elif not pressed and f.attack_held:
		f.attack_held = false
		if not f.heavy_done and f.held_t < SwordData.HEAVY_HOLD:
			f.light_buf = SwordData.INPUT_BUFFER

func block_input(p: int, pressed: bool) -> void:
	fighters[p].block_held = pressed

func dodge_input(p: int, pressed: bool) -> void:
	var f := fighters[p]
	if pressed and not f.dodge_held:
		f.dodge_buf = SwordData.INPUT_BUFFER
	f.dodge_held = pressed

# ---- state helpers -------------------------------------------------------------------
func can_move_to(from: String, to: String) -> bool:
	return (ALLOWED[from] as Array).has(to)

func go(f: Fighter, to: String) -> bool:
	if f.state == to:
		return true
	if not can_move_to(f.state, to):
		return false
	f.state = to
	f.state_t = 0.0
	return true

func is_free(f: Fighter) -> bool:
	return f.state == "idle" or f.state == "moving"

func spec_of(f: Fighter) -> Dictionary:
	return SwordData.HEAVY if f.kind == "heavy" else SwordData.LIGHT

func _dur(f: Fighter, t: float) -> float:
	return t * float(f.spec["time_scale"])

func _spend(f: Fighter, amount: float) -> void:
	f.stamina = maxf(0.0, f.stamina - amount)
	f.since_spend = 0.0

func busy_swinging(f: Fighter) -> bool:
	return f.state == "windup" or f.state == "attacking"

func _start_attack(f: Fighter, kind: String) -> bool:
	if not is_free(f) or not resolution.is_empty() or not result.is_empty():
		return false
	var sp: Dictionary = SwordData.HEAVY if kind == "heavy" else SwordData.LIGHT
	if f.stamina < float(sp["stamina"]):
		return false
	if not go(f, "windup"):
		return false
	_spend(f, float(sp["stamina"]))
	f.kind = kind
	f.swing_hit = false
	f.swing_dodged = false
	f.swing_dir = -f.swing_dir
	events.append({"type": "swing", "kind": kind, "who": f.idx, "pos": f.pos})
	return true

func _start_dodge(f: Fighter, away: Vector2) -> bool:
	if (not is_free(f) and f.state != "blocking") or not resolution.is_empty() or not result.is_empty():
		return false
	if f.dodge_cd > 0.0 or f.stamina < SwordData.DODGE_COST:
		return false
	if not go(f, "dodging"):
		return false
	_spend(f, SwordData.DODGE_COST)
	f.dodge_cd = SwordData.DODGE_COOLDOWN
	var d := f.inp
	if d.length() < 0.25:
		d = away
	f.dodge_dir = d.normalized() if d.length() > 0.0 else Vector2(0, 1)
	f.invulnerable = true
	f.vel = f.dodge_dir * SwordData.DODGE_SPEED
	events.append({"type": "dodge", "who": f.idx, "pos": f.pos})
	return true

func _facing(f: Fighter, target: Vector2) -> float:
	return absf(angle_difference(f.face, (target - f.pos).angle()))

func in_reach(att: Fighter, target: Fighter) -> bool:
	var sp := spec_of(att)
	if att.pos.distance_to(target.pos) > float(sp["range"]) + SwordData.RADIUS:
		return false
	return _facing(att, target.pos) <= float(sp["half"])

func _effect(kind: String, p: Vector2, angle: float) -> void:
	effects.append({"kind": kind, "pos": p, "age": 0.0, "angle": angle})
	if effects.size() > 8:
		effects.pop_front()

func _knock(from: Fighter, to: Fighter, force: float) -> void:
	var d := to.pos - from.pos
	to.vel = (d.normalized() if d.length() > 0.001 else Vector2.RIGHT) * force

## Applies damage. In sudden death the first damage is final. Returns true when the fighter is now defeated.
func _damage(att: Fighter, def: Fighter, amount: float, chip: bool) -> bool:
	var dealt := def.health if sudden_death else amount
	var got := minf(dealt, def.health)
	def.health -= got
	damage_done[att.idx] += got
	if not chip:
		hits[att.idx] += 1
	def.hit_flash = 0.25
	if def.health <= 0.0001:
		def.health = 0.0
		def.state = "defeated"
		def.state_t = 0.0
		def.invulnerable = false
		events.append({"type": "ko", "who": def.idx, "pos": def.pos})
		return true
	return false

# ---- simulation ----------------------------------------------------------------------
func step(dt: float) -> void:
	time += dt
	if result.is_empty() and resolution.is_empty():
		clock += dt
		if sudden_death:
			overtime_t += dt
	for i in 2:
		_step_fighter(fighters[i], fighters[1 - i], dt)
	_integrate(dt)
	_resolve_hits()
	_decide()
	for e in effects:
		e["age"] = float(e["age"]) + dt
	while effects.size() > 0 and float(effects[0]["age"]) > 0.4:
		effects.pop_front()
	if not resolution.is_empty():
		resolution["t"] = float(resolution["t"]) + dt
		if float(resolution["t"]) >= SwordData.RESOLVE_DELAY:
			var w := int(resolution["winner"])
			var reason := str(resolution["reason"])
			resolution = {}
			if w >= 0:
				result = {"winner": w, "reason": reason}
			else:
				reset_round()   # double knock-out or a stalled overtime: replay

func _step_fighter(f: Fighter, o: Fighter, dt: float) -> void:
	f.hit_flash = maxf(0.0, f.hit_flash - dt)
	if f.state == "defeated":
		f.vel *= exp(-SwordData.KNOCK_DECAY * dt)
		return
	f.dodge_cd = maxf(0.0, f.dodge_cd - dt)
	f.since_spend += dt
	f.light_buf = maxf(0.0, f.light_buf - dt)
	f.dodge_buf = maxf(0.0, f.dodge_buf - dt)
	if f.attack_held:
		f.held_t += dt
	f.swing_flash = maxf(0.0, f.swing_flash - dt * 6.0)
	_advance_state(f, dt)
	if not resolution.is_empty() or not result.is_empty():
		f.inp = Vector2.ZERO
		f.block_held = false
		f.attack_held = false
		f.light_buf = 0.0
		f.dodge_buf = 0.0
	var away := f.pos - o.pos
	away = away.normalized() if away.length() > 0.001 else Vector2(0, 1)
	if f.dodge_buf > 0.0 and _start_dodge(f, away):
		f.dodge_buf = 0.0
	if is_free(f):
		if f.attack_held and f.held_t >= SwordData.HEAVY_HOLD and not f.heavy_done:
			if _start_attack(f, "heavy"):
				f.heavy_done = true
		elif f.light_buf > 0.0 and _start_attack(f, "light"):
			f.light_buf = 0.0
	if f.block_held and is_free(f) and f.stamina > 0.0 and go(f, "blocking"):
		f.block_t = 0.0
	if f.state == "blocking":
		if not f.block_held:
			go(f, "idle")
		else:
			f.block_t += dt
	if f.state != "blocking":
		f.block_t = 0.0
	if f.since_spend > SwordData.REGEN_DELAY:
		var k := 1.0 if is_free(f) else (0.3 if f.state == "blocking" else 0.5)
		f.stamina = minf(SwordData.MAX_STAMINA, f.stamina + float(f.spec["regen"]) * k * dt)
	var sk := _state_speed(f)
	if f.state == "dodging" and f.state_t < SwordData.DODGE_DASH:
		f.vel = f.dodge_dir * SwordData.DODGE_SPEED
	elif sk > 0.0:
		var target := f.inp * float(f.spec["max_speed"]) * sk * f.speed_scale
		f.vel = f.vel.move_toward(target, float(f.spec["accel"]) * dt)
	else:
		f.vel *= exp(-SwordData.KNOCK_DECAY * dt)
	if is_free(f):
		var moving := f.inp.length() > 0.1
		if moving and f.state == "idle":
			go(f, "moving")
		elif not moving and f.state == "moving":
			go(f, "idle")
	if f.state != "attacking" and f.state != "dodging":
		var want := (o.pos - f.pos).angle()
		var d := angle_difference(f.face, want)
		var m := float(f.spec["turn_rate"]) * dt
		f.face += clampf(d, -m, m)
	f.phase += f.vel.length() * dt * 0.09

func _state_speed(f: Fighter) -> float:
	match f.state:
		"idle", "moving":
			return 1.0
		"blocking":
			return SwordData.BLOCK_SPEED
		"windup":
			return SwordData.WINDUP_SPEED
		"recovery":
			return SwordData.RECOVERY_SPEED
	return 0.0

func _advance_state(f: Fighter, dt: float) -> void:
	f.state_t += dt
	match f.state:
		"windup":
			var sp := spec_of(f)
			if f.state_t >= _dur(f, float(sp["windup"])) and go(f, "attacking"):
				f.vel += Vector2.from_angle(f.face) * float(sp["lunge"]) * 3.0
				f.swing_flash = 1.0
		"attacking":
			if f.state_t >= _dur(f, float(spec_of(f)["active"])):
				go(f, "recovery")
		"recovery":
			if f.state_t >= _dur(f, float(spec_of(f)["recovery"])):
				go(f, "idle")
		"dodging":
			if f.state_t >= SwordData.DODGE_DASH:
				f.invulnerable = false
			if f.state_t >= SwordData.DODGE_DASH + SwordData.DODGE_RECOVER:
				go(f, "idle")
		"hitstun":
			if f.state_t >= SwordData.HIT_STUN:
				go(f, "idle")
		"guardbreak":
			if f.state_t >= SwordData.GUARD_BREAK_TIME:
				go(f, "idle")
	if f.state != "dodging":
		f.invulnerable = false

func _integrate(dt: float) -> void:
	var R := SwordData.RADIUS
	for f in fighters:
		f.pos += f.vel * dt
	var a := fighters[0]
	var b := fighters[1]
	var d := b.pos - a.pos
	var dist := d.length()
	if dist < R * 2.0:
		var n := Vector2.RIGHT if dist < 0.000001 else d / dist
		var push := (R * 2.0 - dist) / 2.0
		a.pos -= n * push
		b.pos += n * push
	var fl := SwordData.FLOOR
	for f in fighters:
		if f.pos.x < fl.position.x + R:
			f.pos.x = fl.position.x + R
			f.vel.x = maxf(f.vel.x, 0.0)
		if f.pos.x > fl.end.x - R:
			f.pos.x = fl.end.x - R
			f.vel.x = minf(f.vel.x, 0.0)
		if f.pos.y < fl.position.y + R:
			f.pos.y = fl.position.y + R
			f.vel.y = maxf(f.vel.y, 0.0)
		if f.pos.y > fl.end.y - R:
			f.pos.y = fl.end.y - R
			f.vel.y = minf(f.vel.y, 0.0)

func _resolve_hits() -> void:
	if not resolution.is_empty() or not result.is_empty():
		return
	var pend: Array[Fighter] = []
	for i in 2:
		var att := fighters[i]
		var def := fighters[1 - i]
		if att.state != "attacking" or att.swing_hit or def.state == "defeated":
			continue
		if in_reach(att, def):
			pend.append(att)
	if pend.size() == 2 and pend[0].state == "attacking" and pend[1].state == "attacking":
		var a := pend[0]
		var b := pend[1]
		a.swing_hit = true
		b.swing_hit = true
		_knock(b, a, SwordData.CLASH_KNOCK)
		_knock(a, b, SwordData.CLASH_KNOCK)
		go(a, "recovery")
		go(b, "recovery")
		a.state_t = -SwordData.CLASH_STUN
		b.state_t = -SwordData.CLASH_STUN
		var mid := (a.pos + b.pos) * 0.5
		_effect("clash", mid, (b.pos - a.pos).angle())
		events.append({"type": "clash", "pos": mid})
		return
	for att in pend:
		if att.swing_hit:
			continue
		var def := fighters[1 - att.idx]
		var sp := spec_of(att)
		var ang := (def.pos - att.pos).angle()
		var mid := (att.pos + def.pos) * 0.5
		if def.state == "dodging" and def.invulnerable:
			if not att.swing_dodged:
				att.swing_dodged = true
				dodges[def.idx] += 1
				_effect("dodge", def.pos, ang)
				events.append({"type": "dodged", "pos": def.pos, "who": def.idx})
			continue
		att.swing_hit = true
		var guarding := def.state == "blocking" and _facing(def, att.pos) <= SwordData.BLOCK_ARC
		if guarding:
			blocks[def.idx] += 1
			if def.block_t <= SwordData.PERFECT_WINDOW:
				go(att, "hitstun")
				att.state_t = -(SwordData.PERFECT_STUN - SwordData.HIT_STUN)
				_knock(def, att, float(sp["knockback"]) * 0.5)
				_effect("perfect", mid, ang)
				events.append({"type": "block", "perfect": true, "pos": mid, "who": def.idx})
				continue
			var cost := float(sp["damage"]) * SwordData.BLOCK_COST * (1.2 if att.kind == "heavy" else 1.0)
			if def.stamina >= cost:
				_spend(def, cost)
				_knock(att, def, float(sp["knockback"]) * SwordData.BLOCK_KNOCK)
				_effect("block", mid, ang)
				events.append({"type": "block", "perfect": false, "pos": mid, "who": def.idx})
				continue
			def.stamina = 0.0
			def.since_spend = 0.0
			go(def, "guardbreak")
			_knock(att, def, float(sp["knockback"]) * 0.5)
			_damage(att, def, float(sp["damage"]) * SwordData.CHIP * float(att.spec["attack_mul"]) * float(def.spec["taken_mul"]), true)
			_effect("guardbreak", def.pos, ang)
			events.append({"type": "guardbreak", "pos": def.pos, "who": def.idx})
			continue
		var dmg := float(sp["damage"]) * float(att.spec["attack_mul"]) * float(def.spec["taken_mul"])
		var down := _damage(att, def, dmg, false)
		if not down:
			if def.state != "guardbreak":
				go(def, "hitstun")
				def.state_t = 0.0
				if att.kind == "heavy":
					def.state_t = -(SwordData.HEAVY_HIT_STUN - SwordData.HIT_STUN)
			_knock(att, def, float(sp["knockback"]))
		else:
			_knock(att, def, float(sp["knockback"]) * 0.6)
		_effect("hit", def.pos, ang)
		events.append({"type": "hit", "heavy": att.kind == "heavy", "pos": def.pos, "who": def.idx, "by": att.idx})

func _decide() -> void:
	if not resolution.is_empty() or not result.is_empty():
		return
	var a := fighters[0]
	var b := fighters[1]
	var a_down := a.state == "defeated"
	var b_down := b.state == "defeated"
	if a_down and b_down:
		resolution = {"winner": -1, "reason": "doubleko", "t": 0.0}
		return
	if a_down or b_down:
		resolution = {"winner": 1 if a_down else 0, "reason": "knockout", "t": 0.0}
		return
	if time_limit > 0.0 and clock >= time_limit and not level_at_time:
		var d := a.health - b.health
		if absf(d) > SwordData.LEVEL_HEALTH:
			resolution = {"winner": 0 if d > 0.0 else 1, "reason": "time", "t": 0.0}
		else:
			level_at_time = true
			sudden_death = true
	elif sudden_death and overtime_t >= SwordData.OVERTIME:
		resolution = {"winner": -1, "reason": "stalemate", "t": 0.0}
