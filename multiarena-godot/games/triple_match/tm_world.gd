class_name TmWorld
extends RefCounted
## Triple Match rules. Each player has their own board; both boards start identical and refill from the same sequence, so the
## contest is who clears groups faster. Tap three objects of the same kind to clear them.

const LOCK_T := 0.5
const BASE_PTS := 3
const MAX_BONUS := 5

var cols := 5
var rows := 5
var kinds := 6
var limit := 90.0
var clock := 0.0
var over := false
var ai_level := ""
var boards: Array = [[], []]
var sel: Array = [[], []]
var score := [0, 0]
var streak := [0, 0]
var best_streak := [0, 0]
var groups := [0, 0]
var errors := [0, 0]
var lock := [0.0, 0.0]
var events: Array = []
var _refill: Array = []
var _rng_fill := RandomNumberGenerator.new()
var _rng_ai := RandomNumberGenerator.new()
var _used := [0, 0]
var _ai := {}

func _init(seed_: int = 1, seconds: float = 90.0, c: int = 5, r: int = 5, kind_count: int = 6, computer: String = "") -> void:
	cols = c
	rows = r
	kinds = kind_count
	limit = seconds
	ai_level = computer
	_rng_fill.seed = seed_
	_rng_ai.seed = seed_ + 777
	var first: Array = []
	for i in cols * rows:
		first.append(_rng_fill.randi_range(0, kinds - 1))
	_fix(first)
	boards[0] = first.duplicate()
	boards[1] = first.duplicate()
	if computer != "":
		_ai = {"state": "think", "at": _rand(TmConfig.AI[computer]["think"]), "picks": [], "i": 0}

func _rand(rg: Array) -> float:
	return _rng_ai.randf_range(float(rg[0]), float(rg[1]))

## Makes sure at least one group of three of a kind exists.
func _fix(b: Array) -> void:
	var count := {}
	for k in b:
		count[k] = int(count.get(k, 0)) + 1
	for k in count:
		if int(count[k]) >= 3:
			return
	b[0] = b[1]
	b[2] = b[1]

func time_left() -> float:
	return maxf(0.0, limit - clock)

## The kind that replaces the n-th cleared cell for any player (same for both, so boards stay fair).
func _next_kind(n: int) -> int:
	while _refill.size() <= n:
		_refill.append(_rng_fill.randi_range(0, kinds - 1))
	return int(_refill[n])

func can_tap(p: int) -> bool:
	return not over and float(lock[p]) <= 0.0

func tap(p: int, idx: int) -> bool:
	if not can_tap(p) or idx < 0 or idx >= cols * rows:
		return false
	var s: Array = sel[p]
	if s.has(idx):
		s.erase(idx)
		events.append({"k": "deselect", "p": p, "i": idx})
		return true
	s.append(idx)
	events.append({"k": "select", "p": p, "i": idx})
	if s.size() == 3:
		_resolve(p)
	return true

func _resolve(p: int) -> void:
	var s: Array = sel[p]
	var b: Array = boards[p]
	var k: int = b[s[0]]
	if int(b[s[1]]) == k and int(b[s[2]]) == k:
		streak[p] = int(streak[p]) + 1
		best_streak[p] = maxi(int(best_streak[p]), int(streak[p]))
		var bonus := mini(int(streak[p]) - 1, MAX_BONUS)
		var pts := BASE_PTS + bonus
		score[p] = int(score[p]) + pts
		groups[p] = int(groups[p]) + 1
		var cells := s.duplicate()
		for i in cells:
			b[i] = _next_kind(_used[p])
			_used[p] = int(_used[p]) + 1
		_fix(b)
		events.append({"k": "clear", "p": p, "cells": cells, "pts": pts, "streak": streak[p], "kind": k})
	else:
		streak[p] = 0
		errors[p] = int(errors[p]) + 1
		lock[p] = LOCK_T
		events.append({"k": "wrong", "p": p, "cells": s.duplicate()})
	sel[p] = []

func drain() -> Array:
	var e := events
	events = []
	return e

## A group of three on the board: [a, b, c] or [].
func find_group(p: int, avoid: Array = []) -> Array:
	var b: Array = boards[p]
	var by := {}
	for i in b.size():
		if avoid.has(i):
			continue
		var k: int = b[i]
		if not by.has(k):
			by[k] = []
		(by[k] as Array).append(i)
	var keys := by.keys()
	keys.sort()
	var start := _rng_ai.randi_range(0, maxi(0, keys.size() - 1))
	for n in keys.size():
		var arr: Array = by[keys[(start + n) % keys.size()]]
		if arr.size() >= 3:
			return [arr[0], arr[1], arr[2]]
	return []

func step(dt: float) -> void:
	if over:
		return
	clock += dt
	if clock >= limit:
		clock = limit
		over = true
		events.append({"k": "over"})
		return
	for p in 2:
		lock[p] = maxf(0.0, float(lock[p]) - dt)
	if ai_level != "":
		_ai_step()

func _ai_step() -> void:
	var prof: Dictionary = TmConfig.AI[ai_level]
	if clock < float(_ai["at"]):
		return
	match str(_ai["state"]):
		"think":
			var g := find_group(1)
			if g.is_empty():
				_ai["at"] = clock + 0.5
				return
			if _rng_ai.randf() < float(prof["slip"]):
				var wrong := _wrong_cell(g)
				if wrong >= 0:
					g[2] = wrong
			_ai["picks"] = g
			_ai["i"] = 0
			_ai["state"] = "tap"
		"tap":
			var picks: Array = _ai["picks"]
			if float(lock[1]) > 0.0:
				_ai["at"] = clock + float(lock[1])
				return
			tap(1, int(picks[int(_ai["i"])]))
			_ai["i"] = int(_ai["i"]) + 1
			if int(_ai["i"]) >= 3:
				_ai["state"] = "think"
				_ai["at"] = clock + _rand(prof["think"])
			else:
				_ai["at"] = clock + _rand(prof["tap"])

func _wrong_cell(g: Array) -> int:
	var b: Array = boards[1]
	var k: int = b[g[0]]
	for i in b.size():
		if int(b[i]) != k and not g.has(i):
			return i
	return -1

func winner() -> int:
	var a: int = score[0]
	var c: int = score[1]
	return -1 if a == c else (0 if a > c else 1)
