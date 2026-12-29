class_name QtSpeed
extends QtModeBase
## Speed Tap: count valid taps in a fixed window. One valid tap per touch-down; touches outside the window are invalid.

var duration_s := 10
var start_at := 0.0
var end_at := 0.0
var counts := [0, 0]
var times: Array = [[], []]
var _left := [0, 0]
var ai: QtAI
var _rate := 0.0
var _next_ai := 1e18
var _rng := RandomNumberGenerator.new()

func _init(duration: int = 10, opponent_: String = "ai", level: String = "medium", seed_: int = 1) -> void:
	kind = "speed"
	duration_s = duration
	opponent = opponent_
	total_rounds = 1
	_rng.seed = seed_
	ai = QtAI.new(level, seed_) if opponent == "ai" else null

func duration_ms() -> float:
	return duration_s * 1000.0

func remaining_ms(now: float) -> float:
	if phase == "playing":
		return maxf(0.0, end_at - now)
	return 0.0 if phase == "over" else duration_ms()

func _begin(now: float) -> void:
	start_at = now
	end_at = now + duration_ms()
	set_phase("playing", now)
	round_no = 1
	if ai != null:
		_rate = ai.speed_rate()
		_next_ai = now + ai.speed_start_delay()

func _add_tap(owner: int, t: float) -> void:
	counts[owner] += 1
	var ts: Array = times[owner]
	ts.append(t)
	while t - float(ts[_left[owner]]) >= 1000.0:
		_left[owner] += 1
	var in_window: int = ts.size() - int(_left[owner])
	if in_window > int(stats[owner]["peak_rate"]):
		stats[owner]["peak_rate"] = in_window
	stats[owner]["taps"] = counts[owner]
	scores[owner] = counts[owner]
	emit({"k": "tap", "who": owner, "valid": true, "count": counts[owner]})

func tap(owner: int, _x: float, _y: float, t: float, _now: float) -> void:
	if is_paused() or phase == "over" or phase == "idle":
		return
	if owner == 1 and opponent != "human":
		return
	if phase == "playing" and t >= start_at and t < end_at:
		_add_tap(owner, t)
		return
	stats[owner]["invalid_taps"] += 1
	emit({"k": "tap", "who": owner, "valid": false, "count": counts[owner]})

func _tick_active(now: float) -> void:
	if phase != "playing":
		return
	var up_to := minf(now, end_at - 0.000001)
	if opponent != "human":
		while _next_ai <= up_to:
			_add_tap(1, _next_ai)
			_next_ai += maxf(40.0, ai.speed_interval(_rate))
	if now >= end_at:
		finish(now, "time")

func _on_resume(_now: float, paused_ms: float) -> void:
	if phase == "playing":
		start_at += paused_ms
		end_at += paused_ms
		for ts in times:
			for i in (ts as Array).size():
				ts[i] = float(ts[i]) + paused_ms
		_next_ai += paused_ms

func peak(owner: int) -> int:
	return QtModeBase.peak_rate(times[owner])

func taps_per_second(owner: int) -> float:
	return float(counts[owner]) / duration_s

func result() -> Dictionary:
	var w := decide(counts[0], counts[1])
	return {"winner": w, "scores": [counts[0], counts[1]], "rounds_won": [1 if w == "p1" else 0, 1 if w == "p2" else 0], "round_count": 1}
