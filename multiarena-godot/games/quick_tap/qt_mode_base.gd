class_name QtModeBase
extends RefCounted
## Common bookkeeping for a Quick Tap mode: phases, scores, events and pause handling. The scene feeds it a clock in
## milliseconds. owner 0 is the bottom player, 1 is the top player or the computer.

var kind := ""
var opponent := "ai"        # "ai" or "human"
var total_rounds := 1
var phase := "idle"         # idle, wait, go, between, playing, over
var phase_at := 0.0
var round_no := 0
var scores := [0, 0]
var rounds_won := [0, 0]
var stats: Array = [QtModeBase.new_stats(), QtModeBase.new_stats()]
var events: Array = []
var _paused_at := -1.0
var finish_reason := "rounds"

static func new_stats() -> Dictionary:
	return {"reactions": [], "false_starts": 0, "wrong": 0, "taps": 0, "invalid_taps": 0, "peak_rate": 0, "hits": 0, "misses": 0,
		"distractor_taps": 0, "highest_combo": 0, "judgements": {"perfect": 0, "great": 0, "good": 0, "miss": 0}}

func emit(e: Dictionary) -> void:
	events.append(e)

func drain() -> Array:
	var e := events
	events = []
	return e

func is_over() -> bool:
	return phase == "over"

func set_phase(p: String, now: float) -> void:
	phase = p
	phase_at = now

func start(now: float) -> void:
	_begin(now)

func _begin(_now: float) -> void:
	pass

func _tick_active(_now: float) -> void:
	pass

func tap(_owner: int, _x: float, _y: float, _t: float, _now: float) -> void:
	pass

func _on_pause(_now: float) -> void:
	pass

func _on_resume(_now: float, _paused_ms: float) -> void:
	pass

func result() -> Dictionary:
	return {}

func tick(now: float) -> void:
	if _paused_at >= 0.0 or phase == "idle" or phase == "over":
		return
	_tick_active(now)

func is_paused() -> bool:
	return _paused_at >= 0.0

func pause(now: float) -> void:
	if _paused_at >= 0.0 or phase == "over" or phase == "idle":
		return
	_paused_at = now
	_on_pause(now)

func resume(now: float) -> void:
	if _paused_at < 0.0:
		return
	var ms := now - _paused_at
	_paused_at = -1.0
	if phase == "between":
		phase_at += ms
	_on_resume(now, ms)

func finish(now: float, reason: String) -> void:
	finish_reason = reason
	set_phase("over", now)
	emit({"k": "matchEnd"})

static func decide(a: int, b: int) -> String:
	return "p1" if a > b else ("p2" if b > a else "draw")

static func peak_rate(times: Array, window_ms: float = 1000.0) -> int:
	var best := 0
	var left := 0
	for i in times.size():
		while float(times[i]) - float(times[left]) >= window_ms:
			left += 1
		best = maxi(best, i - left + 1)
	return best

static func mean(xs: Array) -> float:
	if xs.is_empty():
		return 0.0
	var s := 0.0
	for x in xs:
		s += float(x)
	return s / xs.size()
