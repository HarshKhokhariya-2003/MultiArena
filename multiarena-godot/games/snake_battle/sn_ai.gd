class_name SnakeAI
extends RefCounted
## Computer snake (port of SnakeBattleAI.ts). It plays through the same stick and Boost button as a person: every decision it
## looks along a fan of headings, scores each by danger (walls, obstacles, bodies, the predicted opponent head) and by how well it
## points at its target (food, a power-up, or the opponent's path), and only knows about things inside its vision radius.
## update(engine, dt) returns {stick: Vector2, boost: bool}.

const PROFILES := {
	"easy": {"reaction": 0.32, "interval": 0.18, "probes": [16.0, 30.0], "mistake": 0.08, "predict": 0.0, "boost": 0.1, "vision": 120.0, "hunts": false, "power": 0.3},
	"medium": {"reaction": 0.18, "interval": 0.10, "probes": [16.0, 32.0, 52.0], "mistake": 0.02, "predict": 0.25, "boost": 0.5, "vision": 190.0, "hunts": false, "power": 0.7},
	"hard": {"reaction": 0.08, "interval": 0.05, "probes": [16.0, 32.0, 52.0, 80.0], "mistake": 0.0, "predict": 0.5, "boost": 0.9, "vision": 280.0, "hunts": true, "power": 1.0},
}
const OFFSETS: Array[float] = [-1.5708, -1.0472, -0.6109, -0.2618, 0.0, 0.2618, 0.6109, 1.0472, 1.5708]
const STEP := 8.0

var me := 1
var p: Dictionary
var rng := RandomNumberGenerator.new()
var last_state := "SeekingFood"
var _since := INF
var _clock := 0.0
var _queue: Array[Dictionary] = []
var _recover := 0.0
var _hit_kind := ""
var _cur := {"stick": Vector2.ZERO, "boost": false}

func _init(difficulty: String, seed_value: int = 5, player: int = 1) -> void:
	p = PROFILES.get(difficulty, PROFILES["medium"])
	rng.seed = seed_value
	me = player

func reset() -> void:
	_since = INF
	_queue.clear()
	_recover = 0.0
	_cur = {"stick": Vector2.ZERO, "boost": false}

func update(e: SnakeEngine, dt: float) -> Dictionary:
	_clock += dt
	_since += dt
	if _since >= float(p["interval"]):
		_since = 0.0
		_queue.append({"c": _decide(e), "at": _clock + float(p["reaction"])})
	while _queue.size() > 0 and _clock >= float(_queue[0]["at"]):
		_cur = _queue.pop_front()["c"]
	return _cur

func _ray(e: SnakeEngine, m: SnakeEngine.Unit, heading: float, foe: SnakeEngine.Unit) -> float:
	var probes: Array = p["probes"]
	var far: float = probes[probes.size() - 1]
	var dirv := Vector2.from_angle(heading)
	var fp := foe.pos + Vector2.from_angle(foe.dir) * foe.speed * float(p["predict"])
	var foe_shorter := SnakeEngine.segs_of(m.length) - SnakeEngine.segs_of(foe.length) >= SnakeData.HEAD_ON_MARGIN
	var risk := 0.0
	var d := STEP
	while d <= far:
		var q := m.pos + dirv * d
		var w := 1.0 + (far - d) / far
		var hit := e.probe_hit(m.idx, q, false)
		if hit != "":
			risk += (3.0 if (hit == "wall" or hit == "obstacle") else 4.0) * w
			_hit_kind = hit
			break
		if foe.alive and not foe_shorter and q.distance_to(fp) < 16.0:
			risk += 2.0 * w
			_hit_kind = "head"
			break
		d += STEP
	return risk

func _decide(e: SnakeEngine) -> Dictionary:
	var m := e.units[me]
	var foe := e.units[1 - me]
	if not m.alive or not e.resolution.is_empty():
		return {"stick": Vector2.from_angle(m.dir), "boost": false}
	var vision := float(p["vision"])
	var tgt := m.pos + Vector2.from_angle(m.dir) * 60.0
	var state := "SeekingFood"
	var best := -INF
	var target_dist := 999.0
	for f in e.food:
		if not f.active:
			continue
		var d := f.pos.distance_to(m.pos)
		if d > vision or e.segment_blocked(m.pos, f.pos):
			continue
		var foe_d := f.pos.distance_to(foe.pos) if foe.alive else 999.0
		var v := float(SnakeData.FOOD[f.kind]["score"]) / (d + 25.0)
		if bool(p["hunts"]) and foe_d < d - 30.0:
			v *= 0.4
		if v > best:
			best = v
			tgt = f.pos
			target_dist = d
	if float(p["power"]) > 0.0:
		for pw in e.powers:
			if not pw.active:
				continue
			var d2 := pw.pos.distance_to(m.pos)
			if d2 > vision or e.segment_blocked(m.pos, pw.pos):
				continue
			var v2 := 60.0 * float(p["power"]) / (d2 + 25.0)
			if v2 > best:
				best = v2
				tgt = pw.pos
				target_dist = d2
				state = "CollectingPowerUp"
	if bool(p["hunts"]) and foe.alive:
		var longer := SnakeEngine.segs_of(m.length) - SnakeEngine.segs_of(foe.length) >= 2
		var dd := foe.pos.distance_to(m.pos)
		if longer and dd < 130.0:
			tgt = foe.pos + Vector2.from_angle(foe.dir) * foe.speed * (float(p["predict"]) + 0.4)
			state = "PursuingOpponent"
			target_dist = dd
	var aim := (tgt - m.pos).angle()
	var best_score := -INF
	var best_heading := m.dir
	var best_risk := 0.0
	var straight_risk := 0.0
	var worst := ""
	var safe: Array[float] = []
	for off in OFFSETS:
		var h := wrapf(m.dir + off, -PI, PI)
		_hit_kind = ""
		var risk := _ray(e, m, h, foe)
		if off == 0.0:
			straight_risk = risk
			worst = _hit_kind
		if risk == 0.0:
			safe.append(h)
		var align := cos(wrapf(aim - h, -PI, PI))
		var score := align * 2.0 - risk * 2.2 - absf(off) * (0.35 if risk > 0.0 else 0.1)
		if score > best_score:
			best_score = score
			best_heading = h
			best_risk = risk
	if float(p["mistake"]) > 0.0 and safe.size() > 1 and rng.randf() < float(p["mistake"]):
		best_heading = safe[rng.randi_range(0, safe.size() - 1)]
	if best_risk > 0.0:
		state = "EscapingDanger"
	elif straight_risk > 0.0:
		state = "AvoidingObstacle" if (worst == "obstacle" or worst == "wall") else "AvoidingOpponent"
	if last_state == "EscapingDanger" and state == "SeekingFood":
		_recover = 0.4
	if _recover > 0.0:
		_recover -= float(p["interval"])
		if state == "SeekingFood":
			state = "Recovering"
	last_state = state
	var energy_ok := m.energy > 55.0
	var rush := (state == "SeekingFood" or state == "CollectingPowerUp" or state == "PursuingOpponent") and target_dist > 50.0 and target_dist < 140.0 and straight_risk == 0.0 and best_risk == 0.0
	var boost := energy_ok and rush and rng.randf() < float(p["boost"]) * 0.6
	return {"stick": Vector2.from_angle(best_heading), "boost": boost}
