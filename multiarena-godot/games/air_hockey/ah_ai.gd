class_name AHAI
extends RefCounted
## Striker AI (port of AirHockeyAI.ts): modes defend / intercept / attack / recover. Reads only public state and outputs a target
## point for its own striker; the engine moves the striker under the same limits as a human (slower on easier levels).

const PROFILES := {
	"easy": {"reaction": 0.32, "interval": 0.18, "accuracy": 0.55, "prediction": 0.2, "speed": 0.6, "attack_speed_max": 150.0, "attack_chance": 0.45, "aim_noise": 70.0, "bounces": false, "cover": 0.45, "reach": 30.0, "bank": false, "attack_cd": 1.6},
	"medium": {"reaction": 0.18, "interval": 0.10, "accuracy": 0.8, "prediction": 0.55, "speed": 0.85, "attack_speed_max": 260.0, "attack_chance": 0.8, "aim_noise": 32.0, "bounces": true, "cover": 0.75, "reach": 55.0, "bank": false, "attack_cd": 0.9},
	"hard": {"reaction": 0.08, "interval": 0.05, "accuracy": 0.95, "prediction": 0.9, "speed": 1.0, "attack_speed_max": 380.0, "attack_chance": 1.0, "aim_noise": 12.0, "bounces": true, "cover": 1.0, "reach": 85.0, "bank": true, "attack_cd": 0.35},
}
const MODE_TIMEOUT := {"defend": INF, "intercept": 1.6, "attack": 2.2, "recover": 1.1}

var me := 1
var p: Dictionary
var rng := RandomNumberGenerator.new()
var mode := "defend"
var _mode_since := 0.0
var _stage := "approach"
var _shot := Vector2(180.0, 0.0)
var _last_attack_end := -INF
var _since := INF
var _clock := 0.0
var _queue: Array[Dictionary] = []
var _cur := Vector2(NAN, NAN)

func _init(difficulty: String, seed_value: int = 5, player: int = 1) -> void:
	p = PROFILES.get(difficulty, PROFILES["medium"])
	rng.seed = seed_value
	me = player

static func speed_scale_for(difficulty: String) -> float:
	return float((PROFILES.get(difficulty, PROFILES["medium"]) as Dictionary)["speed"])

func reset() -> void:
	_since = INF
	_queue.clear()
	_cur = Vector2(NAN, NAN)
	mode = "defend"
	_last_attack_end = -INF

## Returns the wanted striker position, or (NAN, NAN) before the first reaction.
func update(e: AHEngine, dt: float) -> Vector2:
	_clock += dt
	_since += dt
	if _since >= float(p["interval"]):
		_since = 0.0
		_queue.append({"t": _decide(e), "at": _clock + float(p["reaction"])})
	while _queue.size() > 0 and _clock >= float(_queue[0]["at"]):
		_cur = _queue.pop_front()["t"]
	return _cur

func _set_mode(m: String, now: float) -> void:
	if mode != m:
		mode = m
		_mode_since = now

func _decide(e: AHEngine) -> Vector2:
	var now := e.clock
	var my_goal_y := AHParams.TOP_Y if me == 1 else AHParams.BOTTOM_Y
	var opp_goal_y := AHParams.BOTTOM_Y if me == 1 else AHParams.TOP_Y
	var dir := 1.0 if me == 1 else -1.0
	var defend_y := my_goal_y + dir * 78.0
	var home := Vector2(AHParams.CENTER_X, my_goal_y + dir * 92.0)
	var mine := e.str_pos[me]
	var pos := e.puck
	var vel := e.pvel
	var speed := vel.length()
	if e.phase != "live":
		mode = "defend"
		_mode_since = now
		return home
	var in_my_half := pos.y < AHParams.MID_Y if me == 1 else pos.y > AHParams.MID_Y
	var toward_my_goal := vel.y * dir < 0.0
	var min_x := AHParams.ARENA.position.x + AHParams.PUCK_RADIUS
	var max_x := AHParams.ARENA.end.x - AHParams.PUCK_RADIUS
	if now - _mode_since > float(MODE_TIMEOUT[mode]):
		if mode == "attack":
			_last_attack_end = now
		_set_mode("defend" if mode == "recover" else "recover", now)
	if mode == "attack":
		var struck := _stage == "strike" and speed > 330.0 and not toward_my_goal
		if struck or not in_my_half:
			_last_attack_end = now
			_set_mode("recover", now)
	if mode == "recover" and mine.distance_to(home) < 26.0:
		_set_mode("defend", now)
	if mode != "attack" and toward_my_goal and speed > 140.0:
		_set_mode("intercept", now)
	elif mode == "intercept" and not (toward_my_goal and speed > 140.0):
		_set_mode("defend" if in_my_half else "recover", now)
	if mode == "defend" and in_my_half and speed < float(p["attack_speed_max"]) and now - _last_attack_end > float(p["attack_cd"]) and rng.randf() < float(p["attack_chance"]):
		_set_mode("attack", now)
		_stage = "approach"
		_shot = _choose_shot(e, opp_goal_y, min_x, max_x)
	match mode:
		"attack":
			return _attack(e)
		"intercept":
			var c := PPPhysics.predict_crossing(pos.x, pos.y, vel.x, vel.y, defend_y, min_x, max_x)
			var px := pos.x
			if not c.is_empty():
				px = float(c["x"]) if bool(p["bounces"]) else clampf(pos.x + vel.x * float(c["t"]), min_x, max_x)
			return AHEngine.clamp_striker(me, Vector2(AHParams.CENTER_X + (px - AHParams.CENTER_X) * float(p["cover"]) + rng.randf_range(-1.0, 1.0) * float(p["aim_noise"]) * 0.25, _behind(defend_y, pos, dir, my_goal_y)))
		"recover":
			return _recover(e, home, dir)
		_:
			var px2 := pos.x + vel.x * 0.12 * (1.0 if bool(p["bounces"]) else 0.0)
			var tx := AHParams.CENTER_X + (clampf(px2, min_x, max_x) - AHParams.CENTER_X) * float(p["cover"]) * 0.8
			var depth := clampf(absf(pos.y - my_goal_y) / AHParams.ARENA.size.y, 0.0, 1.0)
			return AHEngine.clamp_striker(me, Vector2(tx, _behind(defend_y + dir * depth * 26.0, pos, dir, my_goal_y)))

func _choose_shot(e: AHEngine, opp_goal_y: float, min_x: float, max_x: float) -> Vector2:
	var noise := rng.randf_range(-1.0, 1.0) * float(p["aim_noise"])
	var opp := e.str_pos[1 - me]
	var straight := Vector2(AHParams.CENTER_X + noise, opp_goal_y)
	if not bool(p["bank"]):
		return straight
	var ml := Vector2(2.0 * min_x - AHParams.CENTER_X, opp_goal_y)
	var mr := Vector2(2.0 * max_x - AHParams.CENTER_X, opp_goal_y)
	var pos := e.puck
	var best := straight
	for cand: Vector2 in [ml, mr]:
		var lx_c := pos.x + (cand.x - pos.x) * ((opp.y - pos.y) / (opp_goal_y - pos.y if opp_goal_y != pos.y else 1.0))
		var lx_b := pos.x + (best.x - pos.x) * ((opp.y - pos.y) / (opp_goal_y - pos.y if opp_goal_y != pos.y else 1.0))
		if absf(lx_c - opp.x) > absf(lx_b - opp.x) + 25.0:
			best = cand
	return Vector2(best.x + noise * 0.5, best.y)

func _attack(e: AHEngine) -> Vector2:
	var contact := AHParams.STRIKER_RADIUS + AHParams.PUCK_RADIUS
	var pos := e.puck
	var mine := e.str_pos[me]
	var s := (_shot - pos).normalized() if (_shot - pos).length() > 1e-6 else Vector2(0.0, 1.0)
	if _stage == "approach":
		var t := AHEngine.clamp_striker(me, pos - s * (contact + 14.0))
		if mine.distance_to(t) < 20.0:
			_stage = "strike"
		return t
	return AHEngine.clamp_striker(me, pos + s * (contact + float(p["reach"])))

## Never stand in front of a puck that is close to our own goal: a touch from there would push it into our net.
func _behind(ty: float, pos: Vector2, dir: float, my_goal_y: float) -> float:
	if absf(pos.y - my_goal_y) > 120.0:
		return ty
	var contact := AHParams.STRIKER_RADIUS + AHParams.PUCK_RADIUS + 6.0
	return minf(ty, pos.y - contact) if dir > 0.0 else maxf(ty, pos.y + contact)

## Heading home, go round a puck that is in the way instead of shoving it toward our goal.
func _recover(e: AHEngine, home: Vector2, dir: float) -> Vector2:
	var mine := e.str_pos[me]
	var pos := e.puck
	var in_front := (mine.y - pos.y) * dir > 0.0 and (mine.y - pos.y) * dir < 120.0
	var contact := AHParams.STRIKER_RADIUS + AHParams.PUCK_RADIUS
	if in_front and absf(mine.x - pos.x) < contact + 20.0:
		var side := signf(mine.x - pos.x)
		if side == 0.0:
			side = 1.0 if mine.x < AHParams.CENTER_X else -1.0
		return AHEngine.clamp_striker(me, Vector2(pos.x + side * (contact + 34.0), mine.y))
	return home
