class_name BbEngine
extends RefCounted
## Basketball Shoot rules and simulation (ported from the React Native engine). Players are 0 and 1.
## Modes: classic (turns, one lane), moving (turns, the hoop swings), timeAttack (two lanes at once, a clock).
## Input: drag events in logical 360x640 canvas coordinates. Events: launched, impact, scored, resolved, finished.

const TRAIL_LEN := 16

class Shot:
	var id := 0
	var age := 0.0
	var power := 0.0
	var rim_hits := 0
	var board_hits := 0
	var floor_hits := 0
	var from_below := false
	var scored := false
	var resolved := false
	var points := 0
	var clean := false
	var bank := false
	var three := false
	var bonus := 0

class Lane:
	var index := 0
	var owner := 0
	var x0 := 0.0
	var width := 360.0
	var ball := PenPhysics.Body.new()
	var world: BbPhysics.World
	var view: BbPhysics.LaneView
	var phase := "prepare"        # prepare, flight, resolve
	var rec := PenaltyEngine.SwipeRec.new()
	var owned := false
	var pos_id := "closeCentre"
	var pos: Dictionary
	var pos_seq := 0
	var hoop_x := 0.0
	var shot: Shot = null
	var bumps: Array[Dictionary] = []
	var combo := 0
	var streak := 0
	var hold := 0.0
	var banner := {}
	var contacts: Array[Dictionary] = []
	var trail: Array[Vector3] = []
	var preview := PackedVector3Array()
	var preview_key := -1
	var version := 0
	var shots_taken := 0
	var move_n := 0
	var is_ai := false

var mode := "classic"
var attempts := 10
var duration := 60
var pos_set := "mixed"
var guide := true
var sens := 1.0
var local := false
var has_ai := false
var difficulty := "medium"
var ball_ids: Array[String] = ["classic", "crimson"]
var court_id := "arena"
var lanes_n := 1
var arcade := false
var rng := RandomNumberGenerator.new()

var time := 0.0
var clock := 0.0
var lanes: Array[Lane] = []
var shooter := 0
var kick := 0
var flip := false
var sudden := false
var finished := false
var winner := -2          # -2 undecided, -1 draw
var result_reason := ""
var stats: Array[Dictionary] = [_new_stats(), _new_stats()]
var history: Array[Dictionary] = []
var shot_counter := 0
var _events: Array[Dictionary] = []

func _init(settings: Dictionary = {}, seed_value: int = 1) -> void:
	rng.seed = seed_value
	mode = str(settings.get("mode", "classic"))
	if not BbData.MODES.has(mode):
		mode = "classic"
	attempts = clampi(int(settings.get("attempts", 10)), 1, 20)
	var d := int(settings.get("duration", 60))
	duration = d if [30, 60, 90].has(d) else 60
	pos_set = str(settings.get("positions", "mixed"))
	if not BbData.POSITION_SETS.has(pos_set):
		pos_set = "mixed"
	guide = bool(settings.get("guide", true))
	local = str(settings.get("play", "ai")) == "local"
	has_ai = not local
	difficulty = str(settings.get("difficulty", "medium"))
	ball_ids = [str(settings.get("ball", "classic")), str(settings.get("ball2", "crimson"))]
	court_id = str(settings.get("court", "arena"))
	lanes_n = 2 if mode == "timeAttack" else 1
	arcade = mode != "classic"
	clock = float(duration) if mode == "timeAttack" else 0.0
	for i in lanes_n:
		lanes.append(_make_lane(i))
	for l in lanes:
		prepare_lane(l, true)

static func _new_stats() -> Dictionary:
	return {"shots": 0, "baskets": 0, "misses": 0, "clean": 0, "bank": 0, "three": 0, "best_combo": 0, "longest_streak": 0, "points": 0}

func _make_lane(i: int) -> Lane:
	var l := Lane.new()
	l.index = i
	l.owner = i
	l.width = BbData.W / 2.0 if lanes_n == 2 else BbData.W
	l.x0 = i * l.width if lanes_n == 2 else 0.0
	l.ball.radius = BbData.BALL_R
	l.world = BbPhysics.build_world()
	l.view = BbPhysics.LaneView.new(l.width, 400.0 if lanes_n == 2 else 600.0)
	l.is_ai = has_ai and i == 1 and lanes_n == 2
	return l

func take_events() -> Array[Dictionary]:
	var out := _events.duplicate()
	_events.clear()
	return out

func next_position_id(seq: int) -> String:
	var set: Array = BbData.POSITION_SETS[pos_set]
	return str(set[seq % set.size()])

func prepare_lane(l: Lane, first: bool = false) -> void:
	l.phase = "prepare"
	l.shot = null
	l.hold = 0.0
	l.banner = {}
	l.trail.clear()
	l.preview = PackedVector3Array()
	l.preview_key = -1
	l.rec.clear()
	l.owned = false
	var seq := l.pos_seq if lanes_n == 2 else (kick >> 1)
	l.pos_id = next_position_id(seq)
	l.pos = BbData.pos(l.pos_id)
	l.pos_seq += 1
	l.move_n = l.shots_taken + (kick if lanes_n == 1 else 0)
	l.hoop_x = BbData.hoop_offset(l.move_n, time) if mode == "moving" else 0.0
	BbPhysics.place_hoop(l.world, l.hoop_x)
	l.view.set_position(float(l.pos["x"]), float(l.pos["z"]), l.hoop_x)
	l.ball.place(float(l.pos["x"]), BbData.RELEASE_Y, float(l.pos["z"]))
	if not first:
		_events.append({"type": "ready", "lane": l.index})

func ball_screen(l: Lane) -> Vector2:
	var s := l.view.project(float(l.pos["x"]), BbData.RELEASE_Y, float(l.pos["z"]))
	return Vector2(s.x, s.y)

# ---- input ------------------------------------------------------------------------------------
static func power_of(length: float, release_speed: float, sens: float = 1.0) -> float:
	if not is_finite(length + release_speed):
		return 0.0
	var by_len := clampf(length / BbData.POWER_LEN_FULL, 0.0, 1.0)
	var by_speed := clampf(release_speed / BbData.POWER_SPEED_FULL, 0.0, 1.0)
	return clampf(((1.0 - BbData.POWER_SPEED_WEIGHT) * by_len + BbData.POWER_SPEED_WEIGHT * by_speed) * sens, 0.0, 1.0)

static func swipe_ok(o: PenaltyEngine.Swipe) -> bool:
	if not is_finite(o.length + o.duration + o.dx + o.dy):
		return false
	return o.samples >= BbData.SW_MIN_SAMPLES and o.length >= BbData.SW_MIN_LEN and o.duration >= BbData.SW_MIN_DUR \
		and o.duration <= BbData.SW_MAX_DUR and -o.dy >= BbData.SW_MIN_UP

static func pitch_from_duration(d: float) -> float:
	return BbData.PITCH_FLAT + (BbData.PITCH_HIGH - BbData.PITCH_FLAT) * clampf((d - BbData.DUR_FLAT) / (BbData.DUR_HIGH - BbData.DUR_FLAT), 0.0, 1.0)

func lane_for(player: int) -> Lane:
	if lanes_n == 2:
		return lanes[player] if player >= 0 and player < 2 else null
	return lanes[0] if player == shooter else null

func lane_open(l: Lane) -> bool:
	return l.phase == "prepare" and (lanes_n == 1 or clock > 0.0 or sudden)

func drag(player: int, ph: String, lx: float, ly: float, t: float) -> void:
	if finished:
		return
	var l := lane_for(player)
	if l == null:
		return
	var x := (BbData.W - lx if flip else lx) - l.x0
	var y := BbData.H - ly if flip else ly
	if not lane_open(l):
		l.rec.clear()
		l.owned = false
		return
	var bs := ball_screen(l)
	if ph == "start":
		l.rec.clear()
		l.owned = y >= bs.y - BbData.START_ZONE_ABOVE and x >= 0.0 and x <= l.width
		if l.owned:
			l.rec.begin(x, y, t)
		l.version += 1
		return
	if not l.owned:
		return
	if ph == "move":
		l.rec.add(x, y, t)
		l.version += 1
		return
	l.rec.add(x, y, t)
	var res := PenaltyEngine.analyze(l.rec)
	var ok := swipe_ok(res)
	l.rec.clear()
	l.owned = false
	l.version += 1
	if ok:
		launch_from_swipe(l, res)

## {speed, pitch, yaw (world), power} for a measured swipe, after the human aim assist.
func shot_from_swipe(l: Lane, res: PenaltyEngine.Swipe) -> Dictionary:
	var power := power_of(res.length, res.release_speed, sens)
	var speed := BbData.V_MIN + power * (BbData.V_MAX - BbData.V_MIN)
	var pitch := pitch_from_duration(res.duration)
	var view_yaw := clampf(res.angle * BbData.YAW_GAIN, -BbData.MAX_YAW, BbData.MAX_YAW)
	var yaw := l.view.phi + view_yaw
	var px := float(l.pos["x"])
	var pz := float(l.pos["z"])
	var assisted := not ((has_ai and l.owner == 1) or l.is_ai) and mode != "moving"
	if assisted:
		var ideal := BbPhysics.solve_speed(px, pz, l.hoop_x, pitch, BbData.ASSIST_AIM_SHIFT)
		if is_finite(ideal) and absf(speed - ideal) / ideal < BbData.ASSIST_SPEED_RANGE:
			speed += (ideal - speed) * BbData.ASSIST_SPEED_STRENGTH
		var to_hoop := atan2(l.hoop_x - px, BbData.HOOP_Z - pz)
		if absf(yaw - to_hoop) < BbData.ASSIST_YAW_RANGE:
			yaw += (to_hoop - yaw) * BbData.ASSIST_YAW_STRENGTH
	return {"speed": speed, "pitch": pitch, "yaw": yaw, "power": power}

func launch_from_swipe(l: Lane, res: PenaltyEngine.Swipe) -> bool:
	if l.phase != "prepare" or l.shot != null:
		return false
	var s := shot_from_swipe(l, res)
	return launch_shot(l, float(s["speed"]), float(s["pitch"]), float(s["yaw"]), float(s["power"]))

func launch_shot(l: Lane, speed: float, pitch: float, world_yaw: float, power: float) -> bool:
	if l.phase != "prepare":
		return false
	l.phase = "flight"
	var b := l.ball
	b.place(float(l.pos["x"]), BbData.RELEASE_Y, float(l.pos["z"]))
	var lv := BbPhysics.launch_vector(speed, pitch, world_yaw)
	b.launch(lv[0], lv[1])
	shot_counter += 1
	var s := Shot.new()
	s.id = shot_counter
	s.power = power
	l.shot = s
	l.trail.clear()
	l.shots_taken += 1
	_events.append({"type": "launched", "player": l.owner, "lane": l.index, "power": power})
	return true

## Aiming preview for a lane (recomputed only when the swipe changed). Empty when there is nothing to show.
func update_preview(l: Lane) -> void:
	if l.preview_key == l.version:
		return
	l.preview_key = l.version
	if not l.owned or not guide or l.is_ai or (has_ai and l.owner == 1 and lanes_n == 1):
		l.preview = PackedVector3Array()
		return
	var res := PenaltyEngine.analyze(l.rec)
	if res.length < 14.0:
		l.preview = PackedVector3Array()
		return
	var s := shot_from_swipe(l, res)
	l.preview = BbPhysics.preview_path(float(l.pos["x"]), float(l.pos["z"]), float(s["speed"]), float(s["pitch"]), float(s["yaw"]))

# ---- simulation -------------------------------------------------------------------------------
func _resolve(l: Lane, made: bool) -> void:
	var shot := l.shot
	if shot == null or shot.resolved:
		return
	shot.resolved = true
	if l.phase != "flight":
		return
	l.phase = "resolve"
	var st := stats[l.owner]
	st["shots"] += 1
	if made:
		st["baskets"] += 1
		l.combo += 1
		l.streak += 1
		st["best_combo"] = maxi(st["best_combo"], l.combo)
		st["longest_streak"] = maxi(st["longest_streak"], l.streak)
		if shot.clean:
			st["clean"] += 1
		if shot.bank:
			st["bank"] += 1
		if shot.three:
			st["three"] += 1
		st["points"] += shot.points
	else:
		st["misses"] += 1
		l.combo = 0
		l.streak = 0
	history.append({"player": l.owner, "made": made})
	var label := "MISS"
	if made:
		label = ("SWISH! " if shot.clean else ("BANK! " if shot.bank else "")) + "+%d" % shot.points
	l.banner = {"text": label, "ok": made, "t": 0.0}
	l.hold = BbData.QUICK_HOLD if mode == "timeAttack" else BbData.RESULT_HOLD
	_events.append({"type": "resolved", "player": l.owner, "lane": l.index, "made": made, "points": shot.points, "clean": shot.clean, "bank": shot.bank, "combo": l.combo})

func _score(l: Lane, shot: Shot) -> void:
	shot.scored = true
	shot.clean = shot.rim_hits == 0 and shot.board_hits == 0
	shot.bank = shot.board_hits > 0 and shot.rim_hits == 0
	shot.three = BbData.is_three(l.pos, l.hoop_x)
	var base := 3 if shot.three else 2
	var combo := l.combo + 1
	var bonus := 0
	if arcade:
		if shot.clean:
			bonus += 1
		bonus += 2 if combo >= 5 else (1 if combo >= 3 else 0)
	shot.bonus = bonus
	shot.points = base + bonus
	l.bumps.append({"age": 0.0, "strength": minf(1.0, 0.4 + l.ball.speed() / 8.0)})
	if l.bumps.size() > 3:
		l.bumps.pop_front()
	_events.append({"type": "scored", "lane": l.index, "clean": shot.clean, "combo": combo, "arcade": arcade})

func _check_basket(l: Lane, shot: Shot) -> void:
	if shot.resolved or shot.scored:
		return
	var b := l.ball
	var r := BbData.RIM_R
	if b.pp.y > BbData.RIM_Y and b.p.y <= BbData.RIM_Y:
		var f := (b.pp.y - BbData.RIM_Y) / maxf(1e-9, b.pp.y - b.p.y)
		var c := b.pp + (b.p - b.pp) * f
		if not shot.from_below and Vector2(c.x - l.hoop_x, c.z - BbData.HOOP_Z).length() <= r - 0.02:
			_score(l, shot)
	elif b.pp.y < BbData.RIM_Y and b.p.y >= BbData.RIM_Y:
		var f2 := (BbData.RIM_Y - b.pp.y) / maxf(1e-9, b.p.y - b.pp.y)
		var c2 := b.pp + (b.p - b.pp) * f2
		if Vector2(c2.x - l.hoop_x, c2.z - BbData.HOOP_Z).length() <= r:
			shot.from_below = true

func _step_flight(l: Lane, dt: float) -> void:
	var shot := l.shot
	if shot == null:
		return
	var b := l.ball
	l.contacts.clear()
	var h := dt / BbData.SUBSTEPS
	for _i in BbData.SUBSTEPS:
		BbPhysics.step_col(b, h, l.world.cols, l.contacts)
		_check_basket(l, shot)
	for e in l.contacts:
		var id: String = e["id"]
		var imp := float(e["impact"])
		_events.append({"type": "impact", "id": id, "impact": imp, "lane": l.index, "pos": l.ball.p})
		if id == "rim" or id == "bracket":
			shot.rim_hits += 1
		elif id == "board":
			shot.board_hits += 1
		elif id == "floor":
			shot.floor_hits += 1
	l.trail.append(b.p)
	if l.trail.size() > TRAIL_LEN:
		l.trail.pop_front()
	if shot.resolved:
		return
	shot.age += dt
	var bad := not is_finite(b.p.x + b.p.y + b.p.z)
	if shot.scored:
		_resolve(l, true)
	elif (shot.floor_hits > 0 and shot.age > 0.2) or shot.age > BbData.TIMEOUT or bad or absf(b.p.x) > BbData.FLOOR_HALF_W + 2.0:
		if bad:
			b.place(float(l.pos["x"]), BbData.RELEASE_Y, float(l.pos["z"]))
		_resolve(l, false)

func _check_end() -> bool:
	var a: int = stats[0]["points"]
	var b: int = stats[1]["points"]
	if mode == "timeAttack":
		if clock > 0.0:
			return false
		for l in lanes:
			if l.phase == "flight" or l.phase == "resolve":
				return false
		if a != b:
			return _finish(0 if a > b else 1, "suddenDeath" if sudden else "time")
		sudden = true
		return false
	var n := attempts
	var t1: int = stats[0]["shots"]
	var t2: int = stats[1]["shots"]
	if t1 != t2 or t1 < n:
		return false
	if a != b:
		return _finish(0 if a > b else 1, "extra" if t1 > n else "score")
	if t1 - n >= 10:
		return _finish(-1, "draw")
	sudden = true
	return false

func _finish(w: int, reason: String) -> bool:
	finished = true
	winner = w
	result_reason = reason
	_events.append({"type": "finished", "winner": w, "reason": reason})
	return true

func _next_turn(l: Lane) -> void:
	if _check_end():
		return
	kick += 1
	shooter = kick % 2
	l.owner = shooter
	flip = local and shooter == 1
	prepare_lane(l)

func step(dt: float) -> void:
	if finished:
		return
	time += dt
	if mode == "timeAttack" and clock > 0.0:
		clock = maxf(0.0, clock - dt)
	for l in lanes:
		for i in range(l.bumps.size() - 1, -1, -1):
			l.bumps[i]["age"] += dt
			if float(l.bumps[i]["age"]) > 1.0:
				l.bumps.remove_at(i)
		if not l.banner.is_empty():
			l.banner["t"] += dt
		if mode == "moving" and (l.phase == "prepare" or l.phase == "flight"):
			l.hoop_x = BbData.hoop_offset(l.move_n, time)
			BbPhysics.place_hoop(l.world, l.hoop_x)
		if l.phase == "flight":
			_step_flight(l, dt)
		elif l.phase == "resolve":
			l.contacts.clear()
			if l.shot != null:
				BbPhysics.step_col(l.ball, dt, l.world.cols, l.contacts)
			l.hold -= dt
			if l.hold <= 0.0:
				if lanes_n == 1:
					_next_turn(l)
				elif not _check_end():
					prepare_lane(l)
	if lanes_n == 2 and clock <= 0.0 and not finished:
		_check_end()

func stats_line() -> String:
	var a := stats[0]
	var b := stats[1]
	var line := "Baskets %d/%d – %d/%d  ·  Swishes %d – %d  ·  3-pointers %d – %d" % [a["baskets"], a["shots"], b["baskets"], b["shots"], a["clean"], b["clean"], a["three"], b["three"]]
	if arcade:
		line += "  ·  Best combo %d – %d" % [a["best_combo"], b["best_combo"]]
	return line
