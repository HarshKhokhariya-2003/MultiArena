class_name TwWorld
extends RefCounted
## Tug of War rules. A marker sits on the rope between two zones; positive positions are towards player one (bottom).
## Each tap pulls it, but pulls weaken as stamina drains, so the fastest steady rhythm beats frantic tapping. Reach a zone
## or lead when time runs out to win the round.

const PULL := 0.03
const COST := 0.07
const REGEN := 0.35
const IDLE_REGEN := 0.55
const IDLE_AFTER := 0.3
const MIN_EFF := 0.15
const READY_T := 1.2
const PAUSE_T := 1.8

var limit := 20.0
var best_of := 3
var stamina_on := true
var ai_level := ""
var m := 0.0
var st := [1.0, 1.0]
var idle := [0.0, 0.0]
var taps := [0, 0]
var clock := 0.0
var phase := "ready"
var t := 0.0
var round_no := 1
var wins := [0, 0]
var peak := [0.0, 0.0]
var round_result := -2
var over := false
var events: Array = []
var rng := RandomNumberGenerator.new()
var _ai := {}

func _init(seed_: int = 1, seconds: float = 20.0, best: int = 3, stamina: bool = true, computer: String = "") -> void:
	rng.seed = seed_
	limit = seconds
	best_of = best
	stamina_on = stamina
	ai_level = computer
	_reset_round()

func need() -> int:
	return best_of / 2 + 1

func _reset_round() -> void:
	m = 0.0
	st = [1.0, 1.0]
	idle = [0.0, 0.0]
	clock = 0.0
	phase = "ready"
	t = 0.0
	round_result = -2
	if ai_level != "":
		var prof: Dictionary = TwConfig.AI[ai_level]
		_ai = {"next": float(prof["sleepy"]), "resting": false}

func eff(p: int) -> float:
	if not stamina_on:
		return 1.0
	return MIN_EFF + (1.0 - MIN_EFF) * float(st[p])

func tap(p: int) -> bool:
	if phase != "play" or over:
		return false
	var e := eff(p)
	m += (1.0 if p == 0 else -1.0) * PULL * e
	m = clampf(m, -1.0, 1.0)
	st[p] = maxf(0.0, float(st[p]) - COST)
	idle[p] = 0.0
	taps[p] = int(taps[p]) + 1
	peak[p] = maxf(float(peak[p]), m if p == 0 else -m)
	events.append({"k": "tap", "p": p, "eff": e})
	if absf(m) >= 1.0:
		_end_round(0 if m > 0.0 else 1)
	return true

func drain() -> Array:
	var e := events
	events = []
	return e

func _end_round(w: int) -> void:
	phase = "between"
	t = 0.0
	round_result = w
	if w >= 0:
		wins[w] = int(wins[w]) + 1
	events.append({"k": "round_end", "w": w})

func step(dt: float) -> void:
	if over:
		return
	t += dt
	match phase:
		"ready":
			if t >= READY_T:
				phase = "play"
				t = 0.0
				events.append({"k": "go"})
		"play":
			clock += dt
			for p in 2:
				idle[p] = float(idle[p]) + dt
				var rate := REGEN + (IDLE_REGEN if float(idle[p]) > IDLE_AFTER else 0.0)
				st[p] = minf(1.0, float(st[p]) + rate * dt)
			if ai_level != "":
				_ai_step()
			if phase == "play" and clock >= limit:
				var w := -1 if absf(m) < 0.0001 else (0 if m > 0.0 else 1)
				_end_round(w)
		"between":
			if t >= PAUSE_T:
				if int(wins[0]) >= need() or int(wins[1]) >= need():
					over = true
					events.append({"k": "over"})
				else:
					if round_result >= 0:
						round_no += 1
					_reset_round()
					events.append({"k": "ready"})

func _ai_step() -> void:
	var prof: Dictionary = TwConfig.AI[ai_level]
	if clock < float(_ai["next"]):
		return
	var rest_below := float(prof["rest_below"])
	if rest_below > 0.0:
		if bool(_ai["resting"]):
			if float(st[1]) >= float(prof["resume_at"]):
				_ai["resting"] = false
			else:
				_ai["next"] = clock + 0.05
				return
		elif float(st[1]) < rest_below:
			_ai["resting"] = true
			_ai["next"] = clock + 0.05
			return
	tap(1)
	var gap := 1.0 / float(prof["rate"])
	_ai["next"] = clock + gap * (1.0 + rng.randf_range(-float(prof["jitter"]), float(prof["jitter"])))

func winner() -> int:
	var a: int = wins[0]
	var b: int = wins[1]
	return -1 if a == b else (0 if a > b else 1)
