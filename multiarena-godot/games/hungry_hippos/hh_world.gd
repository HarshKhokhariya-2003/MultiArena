class_name HhWorld
extends RefCounted
## Hungry Hippos rules and physics, in arena units (centre at the origin). Player 0's hippo sits at the bottom (positive y),
## player 1 (or the computer) at the top. Tapping snaps the hippo's jaws; marbles inside the mouth are collected.

const R := 470.0
const MR := 24.0
const BASE := 540.0
const REACH := 445.0
const CAP_R := 70.0
const OUT_T := 0.11
const HOLD_T := 0.08
const BACK_T := 0.30
const REARM := 0.30
const GOLD_PTS := 3
const BASE_SPEED := 300.0

var rng := RandomNumberGenerator.new()
var marbles: Array = []
var hip: Array = []
var clock := 0.0
var limit := 60.0
var over := false
var speed_up := true
var target_count := 12
var events: Array = []
var ai_level := ""
var respawn := true
var tray: Array = [[], []]
var _next_id := 1
var _ai := {}

func _init(seed_: int = 1, seconds: float = 60.0, count: int = 12, speedup: bool = true, computer: String = "") -> void:
	rng.seed = seed_
	limit = seconds
	target_count = count
	speed_up = speedup
	ai_level = computer
	for p in 2:
		hip.append({"state": "idle", "ext": 0.0, "t": 0.0, "score": 0, "caught": 0, "golds": 0, "best_multi": 0, "snaps": 0, "misses": 0, "snap_caught": 0})
	if computer != "":
		var prof: Dictionary = HhConfig.AI[computer]
		_ai = {"pending": -1.0, "free_at": 0.6, "random_at": _rand_in(prof["random"], 1.0)}
	var golds := 2 if count >= 10 else 1
	for i in count:
		_spawn(i < golds, true)

func _rand_in(range_: Array, default_: float) -> float:
	return default_ if range_.is_empty() else rng.randf_range(float(range_[0]), float(range_[1]))

func speed_factor() -> float:
	return 1.0 + 0.8 * clampf(clock / limit, 0.0, 1.0) if speed_up else 1.0

func time_left() -> float:
	return maxf(0.0, limit - clock)

func dir_of(p: int) -> Vector2:
	return Vector2(0.0, -1.0) if p == 0 else Vector2(0.0, 1.0)

func base_of(p: int) -> Vector2:
	return Vector2(0.0, BASE) if p == 0 else Vector2(0.0, -BASE)

func tip_of(p: int) -> Vector2:
	return base_of(p) + dir_of(p) * REACH * float(hip[p]["ext"])

func mouth_of(p: int, ext: float = -1.0) -> Vector2:
	var e: float = float(hip[p]["ext"]) if ext < 0.0 else ext
	return base_of(p) + dir_of(p) * (REACH * e + 20.0)

func _spawn(gold: bool, scatter: bool) -> void:
	var pos := Vector2.ZERO
	for attempt in 20:
		var a := rng.randf() * TAU
		var d := rng.randf_range(0.0, R * 0.62) if scatter else rng.randf_range(0.0, 90.0)
		pos = Vector2(cos(a), sin(a)) * d
		var clear := true
		for m in marbles:
			if (m["pos"] as Vector2).distance_to(pos) < MR * 2.2:
				clear = false
				break
		if clear:
			break
	var ang := rng.randf() * TAU
	marbles.append({"id": _next_id, "pos": pos, "vel": Vector2(cos(ang), sin(ang)) * BASE_SPEED, "gold": gold, "col": rng.randi_range(0, HhConfig.MARBLE_COLORS.size() - 1)})
	_next_id += 1
	if not scatter:
		events.append({"k": "spawn", "pos": pos, "gold": gold})

func can_snap(p: int) -> bool:
	if over:
		return false
	var h: Dictionary = hip[p]
	return str(h["state"]) == "idle" or (str(h["state"]) == "back" and float(h["ext"]) < REARM)

func snap(p: int) -> bool:
	if not can_snap(p):
		return false
	var h: Dictionary = hip[p]
	h["state"] = "out"
	h["t"] = 0.0
	h["snaps"] = int(h["snaps"]) + 1
	h["snap_caught"] = 0
	events.append({"k": "snap", "p": p})
	return true

func drain() -> Array:
	var e := events
	events = []
	return e

func step(dt: float) -> void:
	if over:
		return
	clock += dt
	if clock >= limit:
		clock = limit
		over = true
		events.append({"k": "over"})
	_move_marbles(dt)
	for p in 2:
		_hip_step(p, dt)
	if ai_level != "":
		_ai_step(dt)
	var low := maxi(4, target_count / 2)
	if respawn and marbles.size() < low and not over:
		for i in 3:
			_spawn(rng.randf() < 0.15, false)

func _move_marbles(dt: float) -> void:
	var target := BASE_SPEED * speed_factor()
	for m in marbles:
		var v: Vector2 = m["vel"]
		var sp := v.length()
		if sp < 1.0:
			v = Vector2.RIGHT.rotated(rng.randf() * TAU) * target
			sp = target
		v *= lerpf(1.0, target / sp, minf(1.0, 5.0 * dt))
		var pos: Vector2 = m["pos"] + v * dt
		var d := pos.length()
		if d > R - MR:
			var n := pos / d
			pos = n * (R - MR)
			if v.dot(n) > 0.0:
				v = (v - 2.0 * v.dot(n) * n).rotated(rng.randf_range(-0.08, 0.08))
		m["pos"] = pos
		m["vel"] = v
	var n_m := marbles.size()
	for i in n_m:
		for j in range(i + 1, n_m):
			var a: Dictionary = marbles[i]
			var b: Dictionary = marbles[j]
			var delta: Vector2 = b["pos"] - a["pos"]
			var dist := delta.length()
			if dist < MR * 2.0 and dist > 0.001:
				var n := delta / dist
				var push := (MR * 2.0 - dist) * 0.5
				a["pos"] = a["pos"] - n * push
				b["pos"] = b["pos"] + n * push
				var rel: float = (a["vel"] - b["vel"]).dot(n)
				if rel > 0.0:
					a["vel"] = a["vel"] - n * rel
					b["vel"] = b["vel"] + n * rel
	for m in marbles:
		var pos: Vector2 = m["pos"]
		if pos.length() > R - MR:
			m["pos"] = pos.normalized() * (R - MR)
		var v: Vector2 = m["vel"]
		if v.length() < target * 0.6:
			m["vel"] = (v.normalized() if v.length() > 0.01 else Vector2.RIGHT.rotated(rng.randf() * TAU)) * target * 0.6

func _hip_step(p: int, dt: float) -> void:
	var h: Dictionary = hip[p]
	h["t"] = float(h["t"]) + dt
	match str(h["state"]):
		"out":
			h["ext"] = minf(1.0, float(h["ext"]) + dt / OUT_T)
			if float(h["ext"]) >= 1.0:
				h["state"] = "hold"
				h["t"] = 0.0
		"hold":
			if float(h["t"]) >= HOLD_T:
				h["state"] = "back"
				h["t"] = 0.0
				if int(h["snap_caught"]) == 0:
					h["misses"] = int(h["misses"]) + 1
		"back":
			h["ext"] = maxf(0.0, float(h["ext"]) - dt / BACK_T)
			if float(h["ext"]) <= 0.0:
				h["state"] = "idle"
	if (str(h["state"]) == "out" or str(h["state"]) == "hold") and float(h["ext"]) >= 0.6:
		var c := mouth_of(p)
		var keep: Array = []
		for m in marbles:
			if (m["pos"] as Vector2).distance_to(c) < CAP_R + MR * 0.5:
				_collect(p, m)
			else:
				keep.append(m)
		marbles = keep

func _collect(p: int, m: Dictionary) -> void:
	var h: Dictionary = hip[p]
	var pts := GOLD_PTS if bool(m["gold"]) else 1
	h["snap_caught"] = int(h["snap_caught"]) + 1
	var multi := int(h["snap_caught"]) >= 2
	if multi:
		pts += 1
	h["score"] = int(h["score"]) + pts
	h["caught"] = int(h["caught"]) + 1
	if bool(m["gold"]):
		h["golds"] = int(h["golds"]) + 1
	h["best_multi"] = maxi(int(h["best_multi"]), int(h["snap_caught"]))
	if (tray[p] as Array).size() < 90:
		(tray[p] as Array).append({"gold": m["gold"], "col": m["col"]})
	events.append({"k": "catch", "p": p, "gold": m["gold"], "pos": m["pos"], "pts": pts, "multi": multi})

func _ai_step(_dt: float) -> void:
	var prof: Dictionary = HhConfig.AI[ai_level]
	if float(_ai["pending"]) >= 0.0 and clock >= float(_ai["pending"]):
		_ai["pending"] = -1.0
		if snap(1):
			_ai["free_at"] = clock + float(prof["gap"])
	if float(_ai["pending"]) >= 0.0 or not can_snap(1) or clock < float(_ai["free_at"]):
		return
	var zone := mouth_of(1, 1.0)
	var use_path := rng.randf() < float(prof["aim"])
	for m in marbles:
		var at: Vector2 = m["pos"]
		if use_path:
			at += (m["vel"] as Vector2) * (OUT_T * 0.8)
		if at.distance_to(zone) < CAP_R + 16.0:
			_ai["pending"] = clock + rng.randf_range(float(prof["react"][0]), float(prof["react"][1]))
			return
	var rnd: Array = prof["random"]
	if not rnd.is_empty() and clock >= float(_ai["random_at"]):
		_ai["random_at"] = clock + rng.randf_range(float(rnd[0]), float(rnd[1]))
		_ai["pending"] = clock + 0.05

## 0, 1, or -1 for a draw.
func winner() -> int:
	var a: int = hip[0]["score"]
	var b: int = hip[1]["score"]
	return -1 if a == b else (0 if a > b else 1)
