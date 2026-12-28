class_name SumoAI
extends RefCounted
## Computer wrestler (port of SumoBattleAI.ts). Uses the same stick, Charge and Guard as a person, reads only public state, and
## reacts after a delay. update(engine, dt) returns {stick: Vector2, charge: bool, guard: bool}.

const PROFILES := {
	"easy": {"reaction": 0.32, "interval": 0.18, "speed": 0.6, "edge": 0.9, "charge": 0.25, "guard": 0.1, "reserve": 0.0, "noise": 0.5, "centre": false},
	"medium": {"reaction": 0.18, "interval": 0.10, "speed": 0.85, "edge": 0.78, "charge": 0.55, "guard": 0.5, "reserve": 20.0, "noise": 0.2, "centre": false},
	"hard": {"reaction": 0.08, "interval": 0.05, "speed": 1.0, "edge": 0.7, "charge": 0.85, "guard": 0.85, "reserve": 30.0, "noise": 0.06, "centre": true},
}

var me := 1
var p: Dictionary
var rng := RandomNumberGenerator.new()
var _since := INF
var _clock := 0.0
var _queue: Array[Dictionary] = []
var _cur := {"stick": Vector2.ZERO, "charge": false, "guard": false}

func _init(difficulty: String, seed_value: int = 3, player: int = 1) -> void:
	p = PROFILES.get(difficulty, PROFILES["medium"])
	rng.seed = seed_value
	me = player

static func speed_scale_for(difficulty: String) -> float:
	return float((PROFILES.get(difficulty, PROFILES["medium"]) as Dictionary)["speed"])

func reset() -> void:
	_since = INF
	_queue.clear()
	_cur = {"stick": Vector2.ZERO, "charge": false, "guard": false}

func update(e: SumoEngine, dt: float) -> Dictionary:
	_clock += dt
	_since += dt
	if _since >= float(p["interval"]):
		_since = 0.0
		_queue.append({"c": _decide(e), "at": _clock + float(p["reaction"])})
	while _queue.size() > 0 and _clock >= float(_queue[0]["at"]):
		_cur = _queue.pop_front()["c"]
	return _cur

func _cmd(stick: Vector2, charge: bool = false, guard: bool = false) -> Dictionary:
	return {"stick": stick, "charge": charge, "guard": guard}

func _decide(e: SumoEngine) -> Dictionary:
	var u := e.units[me]
	var foe := e.units[1 - me]
	if not e.resolution.is_empty() or u.falling:
		return _cmd(Vector2.ZERO)
	var mp := u.pos
	var fp := foe.pos
	var to_centre := (SumoData.CENTRE - mp).normalized()
	var my_dist := mp.distance_to(SumoData.CENTRE)
	var edge := mp.distance_to(fp) - float(u.spec["radius"]) - float(foe.spec["radius"])
	var to_foe := (fp - mp).normalized()
	# a charge is coming: brace
	if foe.action == "charge" and edge < 120.0 and rng.randf() < float(p["guard"]):
		return _cmd(-to_foe * 0.2, false, u.stamina > 8.0)
	# near the edge: get back in
	if my_dist > e.radius * float(p["edge"]):
		return _cmd(to_centre)
	var jitter := (rng.randf() - 0.5) * 2.0 * float(p["noise"])
	var dir := Vector2(to_foe.x - to_foe.y * jitter, to_foe.y + to_foe.x * jitter).normalized()
	if bool(p["centre"]) and my_dist > e.radius * 0.3:
		var out := (fp - SumoData.CENTRE).normalized()
		var gap := float(u.spec["radius"]) + float(foe.spec["radius"]) + 6.0
		var t := fp - out * gap
		if mp.distance_to(t) > 26.0:
			dir = (t - mp).normalized()
	# low on stamina: back off and recover
	if u.stamina < float(p["reserve"]) and edge < 60.0 and foe.action != "recover" and foe.action != "winded":
		return _cmd(-to_foe * 0.7 + to_centre * 0.3)
	var aligned := cos(u.face - to_foe.angle()) > 0.9
	var vulnerable := foe.action == "recover" or foe.action == "winded" or foe.action == "stagger"
	var can_charge := u.charge_cd <= 0.0 and u.stamina >= SumoData.CHARGE_COST + float(p["reserve"]) * 0.4
	var charge := can_charge and aligned and edge > 14.0 and edge < 110.0 and (vulnerable or rng.randf() < float(p["charge"]) * 0.5)
	return _cmd(dir, charge, false)
