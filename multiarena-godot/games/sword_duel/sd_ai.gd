class_name SwordAI
extends RefCounted
## Computer duellist (port of SwordDuelAI.ts). Presses the same controls as a person, reads only visible state, acts after a reaction
## delay and pays the same stamina. update(engine, dt) returns {stick, attack, block, dodge}.

const PROFILES := {
	"easy": {"reaction": 0.32, "interval": 0.18, "speed": 0.6, "aggression": 0.25, "block": 0.25, "dodge": 0.05, "heavy": 0.1, "reserve": 0.0, "punish": false},
	"medium": {"reaction": 0.18, "interval": 0.10, "speed": 0.85, "aggression": 0.45, "block": 0.55, "dodge": 0.25, "heavy": 0.25, "reserve": 14.0, "punish": true},
	"hard": {"reaction": 0.08, "interval": 0.05, "speed": 1.0, "aggression": 0.7, "block": 0.8, "dodge": 0.5, "heavy": 0.35, "reserve": 22.0, "punish": true},
}

var me := 1
var p: Dictionary
var rng := RandomNumberGenerator.new()
var _since := INF
var _clock := 0.0
var _queue: Array[Dictionary] = []
var _plan := "none"
var _cur := {"stick": Vector2.ZERO, "attack": false, "block": false, "dodge": false}

func _init(difficulty: String, seed_value: int = 3, player: int = 1) -> void:
	p = PROFILES.get(difficulty, PROFILES["medium"])
	rng.seed = seed_value
	me = player

static func speed_scale_for(difficulty: String) -> float:
	return float((PROFILES.get(difficulty, PROFILES["medium"]) as Dictionary)["speed"])

func reset() -> void:
	_since = INF
	_queue.clear()
	_plan = "none"
	_cur = {"stick": Vector2.ZERO, "attack": false, "block": false, "dodge": false}

func update(e: SwordEngine, dt: float) -> Dictionary:
	_clock += dt
	_since += dt
	if _since >= float(p["interval"]):
		_since = 0.0
		_queue.append({"c": _decide(e), "at": _clock + float(p["reaction"])})
	while _queue.size() > 0 and _clock >= float(_queue[0]["at"]):
		_cur = _queue.pop_front()["c"]
	return _cur

func _cmd(stick: Vector2, attack: bool = false, block: bool = false, dodge: bool = false) -> Dictionary:
	return {"stick": stick, "attack": attack, "block": block, "dodge": dodge}

func _decide(e: SwordEngine) -> Dictionary:
	var m := e.fighters[me]
	var foe := e.fighters[1 - me]
	if not e.resolution.is_empty() or m.state == "defeated":
		_plan = "none"
		return _cmd(Vector2.ZERO)
	var to := foe.pos - m.pos
	var dist := to.length()
	var to_foe := to.normalized() if dist > 0.001 else Vector2.UP
	var strafe := Vector2(-to_foe.y, to_foe.x)
	var foe_swinging := e.busy_swinging(foe)
	var reach: float = float(SwordData.HEAVY["range"]) if foe.kind == "heavy" else float(SwordData.LIGHT["range"])
	var threatened := foe_swinging and dist < reach + SwordData.RADIUS * 2.0 + 22.0
	var busy := ["windup", "attacking", "recovery", "hitstun", "guardbreak", "dodging"].has(m.state)
	if _plan == "heavy":
		if m.state == "windup" or busy:
			_plan = "none"
		else:
			return _cmd(Vector2.ZERO, true)
	if _plan == "light":
		_plan = "none"
	if threatened and not busy:
		if foe.kind == "heavy" and rng.randf() < float(p["dodge"]) and m.stamina >= SwordData.DODGE_COST and m.dodge_cd <= 0.0:
			return _cmd(-to_foe + strafe * 0.6, false, false, true)
		if rng.randf() < float(p["block"]):
			return _cmd(Vector2.ZERO, false, true)
	if m.state == "blocking" and foe_swinging:
		return _cmd(Vector2.ZERO, false, true)
	# close in until a swing reaches, and only back off when really crowded (the old window was a few units wide)
	var reach_d := float(SwordData.LIGHT["range"]) + SwordData.RADIUS - 6.0
	var mv := Vector2.ZERO
	if dist > reach_d:
		mv = to_foe
	elif dist < SwordData.RADIUS * 2.0 + 4.0:
		mv = -to_foe * 0.6
	mv += strafe * 0.25 * sin(e.time * 1.3 + (0.0 if me == 0 else 2.0))
	var fl := SwordData.FLOOR
	var mg := 26.0
	if m.pos.x < fl.position.x + mg:
		mv.x += 0.8
	if m.pos.x > fl.end.x - mg:
		mv.x -= 0.8
	if m.pos.y < fl.position.y + mg:
		mv.y += 0.8
	if m.pos.y > fl.end.y - mg:
		mv.y -= 0.8
	var mag := minf(1.0, mv.length())
	var dir := mv.normalized() if mv.length() > 0.001 else Vector2.ZERO
	var vulnerable := foe.state == "recovery" or foe.state == "hitstun" or foe.state == "guardbreak"
	var in_range := dist < float(SwordData.LIGHT["range"]) + SwordData.RADIUS - 2.0
	var wants := not busy and in_range and m.stamina >= float(SwordData.LIGHT["stamina"]) + float(p["reserve"]) * 0.5 \
		and ((bool(p["punish"]) and vulnerable) or rng.randf() < float(p["aggression"]) * 0.35)
	if wants:
		var heavy := (vulnerable or foe.state == "blocking") and m.stamina >= float(SwordData.HEAVY["stamina"]) + float(p["reserve"]) \
			and rng.randf() < float(p["heavy"]) + (0.3 if vulnerable else 0.0)
		if heavy:
			_plan = "heavy"
			return _cmd(dir * mag * 0.3, true)
		_plan = "light"
		return _cmd(Vector2.ZERO, true)
	return _cmd(dir * mag)
