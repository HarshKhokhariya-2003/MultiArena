class_name QtPrecision
extends QtModeBase
## Precision Tap: a marker sweeps a bar; tap when it is inside the gold zone. Rounds get faster with a smaller zone.

const PERFECT := 0.2
const GREAT := 0.55
const GOOD := 1.0
const POINTS := {"perfect": 100, "great": 70, "good": 40, "miss": 0}
const STREAK_BONUS := 10
const STREAK_CAP := 5
const READY_MS := 800.0
const ROUND_MAX_MS := 4200.0
const BETWEEN_MS := 1300.0
const PATTERNS := ["linear", "pingpong", "accelerating"]

var cfg: Dictionary = {}
var sweep_at := 0.0
var tapped: Array = [null, null]
var streak := [0, 0]
var round_points := [0, 0]
var _rng := RandomNumberGenerator.new()
var ai: QtAI
var _ai_at := -1.0
var _voided := false
var last_round_index := 0

func _init(rounds: int = 5, opponent_: String = "ai", level: String = "medium", seed_: int = 1) -> void:
	kind = "precision"
	total_rounds = rounds
	opponent = opponent_
	_rng.seed = seed_
	ai = QtAI.new(level, seed_ ^ 0x27d4eb2f) if opponent == "ai" else null

static func judge(marker: float, center: float, half: float) -> String:
	var ratio := absf(marker - center) / half - 1e-9
	if ratio <= PERFECT:
		return "perfect"
	if ratio <= GREAT:
		return "great"
	return "good" if ratio <= GOOD else "miss"

## Marker position 0..1 at ms after the sweep started. The display and the judgement use this same function.
static func marker_at(r: Dictionary, ms: float) -> float:
	var s := maxf(0.0, ms) / 1000.0
	var phase_ := float(r["speed"]) * s + 0.5 * float(r["accel"]) * s * s
	if r["pattern"] == "linear":
		return phase_ - floorf(phase_)
	var m := fmod(phase_, 2.0)
	return m if m < 1.0 else 2.0 - m

static func make_round(index: int, rng: RandomNumberGenerator) -> Dictionary:
	var i := maxi(0, index)
	var pattern: String = PATTERNS[i % 3]
	return {"pattern": pattern, "speed": minf(1.7, 0.55 + 0.09 * i), "accel": (0.14 + 0.025 * i) if pattern == "accelerating" else 0.0,
		"center": rng.randf_range(0.22, 0.78), "half": maxf(0.04, 0.14 - 0.012 * i)}

## Earliest time (ms) at or after from_ms at which the marker passes the zone centre, scanning the real marker function.
static func next_crossing(r: Dictionary, from_ms: float, step: float = 4.0, max_ms: float = 8000.0) -> float:
	var prev := marker_at(r, from_ms) - float(r["center"])
	var t := from_ms + step
	while t <= from_ms + max_ms:
		var cur := marker_at(r, t) - float(r["center"])
		if prev == 0.0 or (prev < 0.0) != (cur < 0.0):
			if absf(cur - prev) < 0.5:
				return t - step * (absf(cur) / (absf(cur) + absf(prev) if absf(cur) + absf(prev) > 0.0 else 1.0))
		prev = cur
		t += step
	return from_ms + max_ms * 0.5

func _begin(now: float) -> void:
	round_no = 1
	_prepare(now)

func _prepare(now: float) -> void:
	cfg = make_round(round_no - 1, _rng)
	tapped = [null, null]
	round_points = [0, 0]
	_ai_at = -1.0
	_voided = false
	set_phase("wait", now)
	emit({"k": "wait", "round": round_no})

func _start_sweep(now: float) -> void:
	sweep_at = now
	set_phase("playing", now)
	emit({"k": "go", "at": now})
	if ai != null:
		_ai_at = now + maxf(250.0, next_crossing(cfg, 300.0) + ai.precision_error())

func marker_now(now: float) -> float:
	return marker_at(cfg, now - sweep_at) if not cfg.is_empty() else 0.0

func tap(owner: int, _x: float, _y: float, t: float, _now: float) -> void:
	if is_paused() or phase != "playing" or cfg.is_empty():
		return
	if owner == 1 and opponent != "human":
		return
	if tapped[owner] != null:
		return
	if t < sweep_at:
		stats[owner]["invalid_taps"] += 1
		return
	_register(owner, t)

func _register(owner: int, t: float) -> void:
	var marker := marker_at(cfg, t - sweep_at)
	var j := judge(marker, float(cfg["center"]), float(cfg["half"]))
	stats[owner]["judgements"][j] += 1
	var points: int = POINTS[j]
	if j == "miss":
		streak[owner] = 0
	else:
		streak[owner] += 1
		points += STREAK_BONUS * mini(STREAK_CAP, streak[owner] - 1)
		stats[owner]["highest_combo"] = maxi(int(stats[owner]["highest_combo"]), streak[owner])
	tapped[owner] = {"t": t, "j": j, "points": points, "marker": marker}
	round_points[owner] += points
	scores[owner] += points
	emit({"k": "judge", "who": owner, "j": j, "points": points, "error": absf(marker - float(cfg["center"])) / float(cfg["half"])})

func _tick_active(now: float) -> void:
	if phase == "wait":
		if now - phase_at >= READY_MS:
			_start_sweep(now)
		return
	if phase == "playing":
		if _ai_at >= 0.0 and now >= _ai_at and tapped[1] == null:
			_register(1, _ai_at)
		var humans := [0, 1] if opponent == "human" else [0]
		var all_in := true
		for o in humans:
			if tapped[o] == null:
				all_in = false
		if opponent == "ai" and tapped[1] == null:
			all_in = false
		if all_in or now - sweep_at >= ROUND_MAX_MS:
			_end_round(now)
		return
	if phase == "between" and now - phase_at >= BETWEEN_MS:
		if round_no >= total_rounds:
			finish(now, "rounds")
		else:
			round_no += 1
			_prepare(now)

func _end_round(now: float) -> void:
	for o in 2:
		if tapped[o] == null:
			stats[o]["judgements"]["miss"] += 1
			streak[o] = 0
			emit({"k": "judge", "who": o, "j": "miss", "points": 0, "error": 9.0})
	var winner := -1
	if round_points[0] != round_points[1]:
		winner = 0 if round_points[0] > round_points[1] else 1
	if winner >= 0:
		rounds_won[winner] += 1
	last_round_index = round_no
	emit({"k": "roundEnd", "round": round_no, "winner": winner, "reason": "score"})
	set_phase("between", now)

func _on_pause(_now: float) -> void:
	if phase == "wait" or phase == "playing":
		_voided = true
		emit({"k": "void"})

func _on_resume(now: float, _ms: float) -> void:
	if not _voided:
		return
	for o in 2:
		var tp = tapped[o]
		if tp != null:
			scores[o] -= round_points[o]
			stats[o]["judgements"][tp["j"]] -= 1
	emit({"k": "replay", "reason": "void"})
	_prepare(now)

func accuracy(owner: int) -> float:
	var j: Dictionary = stats[owner]["judgements"]
	var n: int = int(j["perfect"]) + int(j["great"]) + int(j["good"]) + int(j["miss"])
	return 0.0 if n == 0 else float(n - int(j["miss"])) / n

func result() -> Dictionary:
	return {"winner": decide(scores[0], scores[1]), "scores": [scores[0], scores[1]], "rounds_won": [rounds_won[0], rounds_won[1]], "round_count": last_round_index}
