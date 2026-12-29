class_name QtAI
extends RefCounted
## Simulated opponent. Every method plans from the moment a signal or target becomes ACTIVE and uses only its own seeded
## generator and the level profile. None accepts the human player's timing, taps or score, and nothing is revised after the
## human acts, so the computer cannot see or react to what the human does.

var level := "medium"
var p: Dictionary
var rng := RandomNumberGenerator.new()
var _last_target_at := -1e18

func _init(lv: String, seed_: int) -> void:
	level = lv
	p = QtConfig.AI[lv]
	rng.seed = seed_

func _range(a: Array) -> float:
	return rng.randf_range(float(a[0]), float(a[1]))

func chance(q: float) -> bool:
	return rng.randf() < q

func noise(a: float) -> float:
	return rng.randf_range(-a, a)

## Sum of four uniforms: a cheap, bounded bell curve with standard deviation about 0.577.
func _bell() -> float:
	return (rng.randf() + rng.randf() + rng.randf() + rng.randf() - 2.0) * 1.732

func reaction_delay() -> float:
	return _range(p["react"])

func color_plan(item_count: int) -> Dictionary:
	return {"delay": reaction_delay() + rng.randf_range(60.0, 160.0) + item_count * 14.0, "wrong_first": chance(float(p["wrong_color"])),
		"recover": rng.randf_range(260.0, 480.0), "wrong_pick": rng.randf()}

func speed_rate() -> float:
	return _range(p["tps"])

func speed_start_delay() -> float:
	return rng.randf_range(120.0, 320.0)

func speed_interval(rate: float) -> float:
	return (1000.0 / rate) * (1.0 + noise(0.28))

## What to do about one newly spawned target; {} means nothing. t holds what is on screen when it spawns.
func target_plan(t: Dictionary, rect: Rect2) -> Dictionary:
	var distractor: bool = t["kind"] == "distractor"
	if distractor:
		if not chance(float(p["distractor"]) * 0.5):
			return {}
	elif chance(float(p["miss"])):
		return {}
	var delay := _range(p["react"]) * 0.55 + _range(p["aim"])
	delay = maxf(delay, _last_target_at + float(p["gap"]) - float(t["at"]))
	if delay >= float(t["life"]) * 0.92:
		return {}
	_last_target_at = float(t["at"]) + delay
	var s := delay / 1000.0
	var lead := 1.0 + noise(float(p["lead"]))
	var x: float = float(t["x"]) + float(t["vx"]) * s * lead
	var y: float = float(t["y"]) + float(t["vy"]) * s * lead
	x = clampf(x, rect.position.x, rect.end.x)       # the computer does not model wall bounces
	y = clampf(y, rect.position.y, rect.end.y)
	x += _bell() * float(p["jitter"])
	y += _bell() * float(p["jitter"])
	return {"delay": delay, "x": x, "y": y}

## Precision Tap: signed timing error (ms) added to the moment the marker crosses the zone centre.
func precision_error() -> float:
	return _bell() * float(p["precision_err"])
