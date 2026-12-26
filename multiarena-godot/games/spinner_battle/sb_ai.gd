class_name SBAI
extends RefCounted
## Computer opponent. Plays through the same stick and boost button as a person (outputs a stick direction and a boost press);
## the engine applies identical speed, energy and cooldown limits. Reads only public state, after a reaction delay. Port of SpinnerBattleAI.ts.

const PROFILES := {
	"easy": {"reaction": 0.32, "interval": 0.18, "accuracy": 0.55, "prediction": 0.2, "speed": 0.6, "edge": 0.88, "lead": 0.0, "boost": 0.12, "noise": 40.0, "push_out": false, "conserve": false, "dodge": false},
	"medium": {"reaction": 0.18, "interval": 0.10, "accuracy": 0.8, "prediction": 0.55, "speed": 0.85, "edge": 0.74, "lead": 0.25, "boost": 0.5, "noise": 16.0, "push_out": false, "conserve": true, "dodge": false},
	"hard": {"reaction": 0.08, "interval": 0.05, "accuracy": 0.95, "prediction": 0.9, "speed": 1.0, "edge": 0.66, "lead": 0.5, "boost": 0.9, "noise": 4.0, "push_out": true, "conserve": true, "dodge": true},
}

var me := 1
var p: Dictionary
var rng := RandomNumberGenerator.new()
var _since := INF
var _clock := 0.0
var _queue: Array[Dictionary] = []
var _cur := {"stick": Vector2.ZERO, "boost": false}
var _has := false

func _init(difficulty: String, seed_value: int = 11, player: int = 1) -> void:
	p = PROFILES.get(difficulty, PROFILES["medium"])
	rng.seed = seed_value
	me = player

static func speed_scale_for(difficulty: String) -> float:
	return float((PROFILES.get(difficulty, PROFILES["medium"]) as Dictionary)["speed"])

func reset() -> void:
	_since = INF
	_queue.clear()
	_cur = {"stick": Vector2.ZERO, "boost": false}
	_has = false

## Returns {stick: Vector2, boost: bool}; stick is zero before the first reaction.
func update(e: SBEngine, dt: float) -> Dictionary:
	_clock += dt
	_since += dt
	if _since >= float(p["interval"]):
		_since = 0.0
		_queue.append({"cmd": _decide(e), "at": _clock + float(p["reaction"])})
	while _queue.size() > 0 and _clock >= float(_queue[0]["at"]):
		_cur = _queue.pop_front()["cmd"]
		_has = true
	var out := {"stick": _cur["stick"], "boost": _cur["boost"]}
	_cur["boost"] = false   # a boost is a press, not a hold: it fires once per decision
	return out

func _norm(v: Vector2) -> Vector2:
	return v.normalized() if v.length() > 1e-9 else Vector2.ZERO

func _decide(e: SBEngine) -> Dictionary:
	var u := e.units[me]
	var foe := e.units[1 - me]
	var none := {"stick": Vector2.ZERO, "boost": false}
	if not e.resolution.is_empty() or u.falling or u.stopped:
		return none
	var c := SBData.CENTRE
	var r := SBData.ARENA_RADIUS
	var to_c := _norm(c - u.pos)
	var my_dist := u.pos.distance_to(c)
	var foe_dist := foe.pos.distance_to(c)
	var gap := u.pos.distance_to(foe.pos)
	var spd := maxf(60.0, float(u.spec["max_speed"]) * 0.6)
	var lead := float(p["lead"]) * float(p["prediction"])
	var t := minf(0.8, gap / spd * lead * 2.0)
	# Edge safety first.
	var outward := u.vel.dot(-to_c)
	if my_dist > r * float(p["edge"]) or (my_dist > r * 0.5 and outward > float(u.spec["max_speed"]) * 0.6):
		return {"stick": to_c, "boost": false}
	# Low on spin and behind: avoid contact.
	if bool(p["conserve"]) and u.energy < 28.0 and u.energy < foe.energy:
		var away := _norm(u.pos - foe.pos)
		var hold := to_c if my_dist > r * 0.35 else Vector2.ZERO
		return {"stick": Vector2(clampf(away.x * 0.6 + hold.x, -1.0, 1.0), clampf(away.y * 0.6 + hold.y, -1.0, 1.0)), "boost": false}
	# Sidestep a visible boost aimed at us.
	if bool(p["dodge"]) and foe.boost_active > 0.0 and gap < 150.0:
		var d := foe.pos - u.pos
		return {"stick": _norm(Vector2(-d.y, d.x)), "boost": false}
	var noise := (1.0 - float(p["accuracy"]) + 0.3) * float(p["noise"])
	var target := foe.pos + foe.vel * t + Vector2(rng.randf_range(-1.0, 1.0), rng.randf_range(-1.0, 1.0)) * noise
	if bool(p["push_out"]) and foe_dist > r * 0.4:
		var out_dir := _norm(foe.pos - c)
		target = foe.pos - out_dir * (u.radius + foe.radius + 8.0)
	var dir := _norm(target - u.pos)
	var heading := _norm(foe.pos - u.pos)
	var aligned := dir.dot(heading) > 0.85
	var boost := aligned and gap < 130.0 and gap > 36.0 and u.boost_cd <= 0.0 and u.energy > 30.0 and rng.randf() < float(p["boost"])
	return {"stick": dir, "boost": boost}
