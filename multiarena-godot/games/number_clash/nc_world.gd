class_name NcWorld
extends RefCounted
## Number Clash rules. Every round shows a target and twelve numbered tiles (the same for both players, each on their own
## board). Select tiles that add up to the target and press CLAIM. The first valid claim wins the round; a longer set is
## worth more. A wrong claim clears the selection and locks that player briefly.

const TILES := 12
const ROUND_T := 30.0
const PAUSE_T := 1.8
const LOCK_T := 1.0

var rounds := 8
var max_n := 15
var ai_level := ""
var round_no := 0
var tiles: Array = []
var target := 0
var phase := "play"
var t := 0.0
var sel: Array = [[], []]
var lock := [0.0, 0.0]
var score := [0, 0]
var round_wins := [0, 0]
var wrong := [0, 0]
var longest := [0, 0]
var last_claim := {}
var over := false
var events: Array = []
var rng := RandomNumberGenerator.new()
var _rng_ai := RandomNumberGenerator.new()
var _ai := {}

func _init(seed_: int = 1, round_count: int = 8, max_number: int = 15, computer: String = "") -> void:
	rng.seed = seed_
	_rng_ai.seed = seed_ + 31
	rounds = round_count
	max_n = max_number
	ai_level = computer
	_new_round()

func points_for(size: int) -> int:
	return 2 * size - 1

func sum_of(p: int) -> int:
	var s := 0
	for i in sel[p]:
		s += int(tiles[i])
	return s

func _new_round() -> void:
	round_no += 1
	phase = "play"
	t = 0.0
	sel = [[], []]
	lock = [0.0, 0.0]
	last_claim = {}
	tiles = []
	for i in TILES:
		tiles.append(rng.randi_range(1, max_n))
	var k := rng.randi_range(2, 4)
	var pool: Array = range(TILES)
	var s := 0
	for n in k:
		var j := rng.randi_range(0, pool.size() - 1)
		s += int(tiles[pool[j]])
		pool.remove_at(j)
	target = s
	if ai_level != "":
		_ai = {"state": "think", "at": _rng_ai.randf_range(float(NcConfig.AI[ai_level]["think"][0]), float(NcConfig.AI[ai_level]["think"][1])), "picks": [], "i": 0}
	events.append({"k": "round", "n": round_no})

func drain() -> Array:
	var e := events
	events = []
	return e

func can_tap(p: int) -> bool:
	return phase == "play" and not over and float(lock[p]) <= 0.0

func tap(p: int, idx: int) -> bool:
	if not can_tap(p) or idx < 0 or idx >= TILES:
		return false
	var s: Array = sel[p]
	if s.has(idx):
		s.erase(idx)
		events.append({"k": "deselect", "p": p})
	else:
		s.append(idx)
		events.append({"k": "select", "p": p, "i": idx})
	return true

func claim(p: int) -> bool:
	if not can_tap(p) or (sel[p] as Array).is_empty():
		return false
	if sum_of(p) == target:
		var n: int = (sel[p] as Array).size()
		var pts := points_for(n)
		score[p] = int(score[p]) + pts
		round_wins[p] = int(round_wins[p]) + 1
		longest[p] = maxi(int(longest[p]), n)
		last_claim = {"p": p, "cells": (sel[p] as Array).duplicate(), "pts": pts}
		events.append({"k": "claim", "p": p, "pts": pts, "cells": (sel[p] as Array).duplicate()})
		phase = "between"
		t = 0.0
	else:
		wrong[p] = int(wrong[p]) + 1
		lock[p] = LOCK_T
		events.append({"k": "wrong", "p": p})
		sel[p] = []
	return true

## Every set of tiles (indices) that adds up to the target.
func solutions() -> Array:
	var out: Array = []
	for mask in range(1, 1 << TILES):
		var s := 0
		var cells: Array = []
		for i in TILES:
			if mask & (1 << i):
				s += int(tiles[i])
				cells.append(i)
		if s == target:
			out.append(cells)
	return out

func step(dt: float) -> void:
	if over:
		return
	t += dt
	if phase == "play":
		for p in 2:
			lock[p] = maxf(0.0, float(lock[p]) - dt)
		if t >= ROUND_T:
			phase = "between"
			t = 0.0
			last_claim = {}
			events.append({"k": "timeout"})
		elif ai_level != "":
			_ai_step()
	elif t >= PAUSE_T:
		if round_no >= rounds:
			over = true
			events.append({"k": "over"})
		else:
			_new_round()

func _ai_step() -> void:
	var prof: Dictionary = NcConfig.AI[ai_level]
	if t < float(_ai["at"]):
		return
	match str(_ai["state"]):
		"think":
			var sols := solutions()
			if sols.is_empty():
				_ai["at"] = t + 1.0
				return
			sols.sort_custom(func(a: Array, b: Array) -> bool: return a.size() < b.size())
			var pick: Array = sols[0]
			if _rng_ai.randf() > float(prof["short"]):
				pick = sols[_rng_ai.randi_range(0, sols.size() - 1)]
			pick = pick.duplicate()
			if _rng_ai.randf() < float(prof["slip"]):
				for i in TILES:
					if not pick.has(i):
						pick[0] = i
						break
			_ai["picks"] = pick
			_ai["i"] = 0
			_ai["state"] = "tap"
		"tap":
			var picks: Array = _ai["picks"]
			var i: int = int(_ai["i"])
			if i < picks.size():
				tap(1, int(picks[i]))
				_ai["i"] = i + 1
			else:
				claim(1)
				_ai["state"] = "done"
				return
			_ai["at"] = t + _rng_ai.randf_range(float(prof["tap"][0]), float(prof["tap"][1]))
		"done":
			if float(lock[1]) <= 0.0 and phase == "play":
				_ai["state"] = "think"
				_ai["at"] = t + _rng_ai.randf_range(float(prof["think"][0]), float(prof["think"][1]))

func winner() -> int:
	var a: int = score[0]
	var b: int = score[1]
	return -1 if a == b else (0 if a > b else 1)
