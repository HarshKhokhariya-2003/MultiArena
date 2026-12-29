extends GameBase
## Pool Billiards scene (8-ball and 9-ball). The table is drawn in portrait: the long axis runs up the screen, the break is shot from the bottom.
## Aim: drag on the table (rotation is relative to where you touch, so a finger far from the cue ball gives fine control; the arrows nudge).
## Spin dial: where the cue strikes the ball. Power bar: drag right to pull the cue back, release to shoot, drag back to the start to cancel.

const VIEW_TOP := 330.0
const CTRL_Y := 1990.0
const FRAME_MM := 95.0
const PULL_MM := 340.0
const PLACE_LIFT := 130.0
const MIN_POWER := 0.04

var ruleset := "eight"
var racks := 1
var thm: Dictionary
var cue_d: Dictionary
var aid := "standard"
var timer_secs := 0
var ai_level := "easy"

var balls: Array[PoolSim.Ball] = []
var rules: PoolRules.State
var phase := "aiming"        # placing, aiming, striking, rolling, thinking, between, pushchoice, over
var sim: PoolSim
var meta: Dictionary = {}
var aim := 0.0
var pull := 0.0
var spin := Vector2.ZERO
var called := -1
var push_flag := false
var placing := Vector2(PoolData.HEAD_X, PoolData.TW / 2.0)
var rack_wins: Array[int] = [0, 0]
var rack_no := 1
var starter := 0
var stats: Array[Dictionary] = [_new_stats(), _new_stats()]
var rng := RandomNumberGenerator.new()

var _vp := Vector2(1080, 2409)
var _s := 0.6
var _o := Vector2.ZERO
var _gv: Control
var _quality := "high"
var _reduce := false
var _time := 0.0
var _toast := ""
var _toast_bad := false
var _toast_t := 0.0
var _status := ""
var _between := 0.0
var _after := ""
var _strike_t := 0.0
var _drain := 0.0
var _timer_left := 0.0
var _pred: PoolPredict.Prediction = null
var _pred_dirty := true
var _pred_at := 0
var _refine_at := 0
var _ctl: Dictionary = {}          # touch index -> role
var _anchor: Dictionary = {}       # touch index -> {x, angle, start_angle, absolute}
var _nudge := 0
var _nudge_hold := 0.0
var _planner: PoolAI
var _ai_stage := ""
var _ai_t := 0.0
var _ai_goal: PoolAI.Shot
var _ai_from := 0.0
var _ai_start := Vector2.ZERO
var _ui: Dictionary = {}
var _drops: Array[Dictionary] = []   # pocketed balls sliding into the pocket
var _sounds_left := 0

static func _new_stats() -> Dictionary:
	return {"shots": 0, "pocketed": 0, "fouls": 0, "scratches": 0, "breaks": 0, "streak": 0, "best": 0, "accurate": 0}

# ---------------------------------------------------------------- setup
func _game_setup() -> void:
	game_id = "pool"
	sound_pack = "pool"
	_quality = str(Save.setting("quality"))
	_reduce = bool(Save.setting("reduce_motion"))
	life.points_to_win = 9999
	life.rounds_to_win = 1
	_read_args()
	_gv = Control.new()
	_gv.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_gv.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_gv.draw.connect(_paint)
	add_child(_gv)
	_layout()
	get_viewport().size_changed.connect(_layout)
	touch.max_per_player = 3
	touch.touch_began.connect(_on_down)
	touch.touch_moved.connect(_on_move)
	touch.touch_ended.connect(_on_up)
	_new_rack()

func _read_args() -> void:
	var a := Router.args
	ruleset = "nine" if str(a.get("ruleset", "eight")) == "nine" else "eight"
	var r := int(str(a.get("racks", "1")))
	racks = r if [1, 3, 5].has(r) else 1
	thm = PoolData.theme(str(a.get("table", "classic")))
	cue_d = PoolData.cue(str(a.get("cue", "maple")))
	aid = str(a.get("aid", "standard"))
	if not ["off", "short", "standard", "full"].has(aid):
		aid = "standard"
	var t := int(str(a.get("timer", "0")))
	timer_secs = t if [0, 20, 30, 45, 60].has(t) else 0
	ai_level = PoolAI.level_for_difficulty(difficulty)
	if mode == "ai":
		player_names = [Save.profile_name("You"), "Computer"]
	rack_wins = [0, 0]
	rack_no = 1
	starter = 0
	stats = [_new_stats(), _new_stats()]
	rng.randomize()

func _layout() -> void:
	_vp = get_viewport_rect().size
	var avail_h := CTRL_Y - VIEW_TOP
	_s = minf(avail_h / (PoolData.TL + 2.0 * FRAME_MM), (_vp.x - 30.0) / (PoolData.TW + 2.0 * FRAME_MM))
	_o = Vector2((_vp.x - PoolData.TW * _s) * 0.5, VIEW_TOP + (avail_h - PoolData.TL * _s) * 0.5)
	var by := CTRL_Y + 40.0
	_ui = {
		"spin": Rect2(50.0, by + 70.0, 300.0, 300.0),
		"power": Rect2(400.0, by + 230.0, 630.0, 130.0),
		"left": Rect2(400.0, by + 70.0, 150.0, 120.0),
		"right": Rect2(560.0, by + 70.0, 150.0, 120.0),
		"aid": Rect2(720.0, by + 70.0, 150.0, 120.0),
		"extra": Rect2(880.0, by + 70.0, 150.0, 120.0),
		"yes": Rect2(180.0, _vp.y * 0.5 - 100.0, 340.0, 150.0),
		"no": Rect2(560.0, _vp.y * 0.5 - 100.0, 340.0, 150.0),
	}

func to_screen(x: float, y: float) -> Vector2:
	return Vector2(_o.x + y * _s, _o.y + (PoolData.TL - x) * _s)

func to_table(p: Vector2) -> Vector2:
	return Vector2(PoolData.TL - (p.y - _o.y) / _s, (p.x - _o.x) / _s)

func _human(p: int) -> bool:
	return not (mode == "ai" and p == 1)

func _say(text: String, bad: bool = false, secs: float = 2.2) -> void:
	_toast = text
	_toast_bad = bad
	_toast_t = secs

# ---------------------------------------------------------------- racks and turns
func _new_rack() -> void:
	balls = PoolRack.make(ruleset, rng)
	rules = PoolRules.initial(ruleset, starter)
	for b in balls:
		b.rot = Basis(Vector3.UP, rng.randf() * TAU) * Basis(Vector3.RIGHT, rng.randf() * TAU)
	sim = null
	_drops.clear()
	phase = "aiming"
	_begin_turn()

func _game_reset() -> void:
	_read_args()
	_between = 0.0
	_toast_t = 0.0
	_ctl.clear()
	_anchor.clear()
	_planner = null
	_new_rack()

func _target_angle() -> float:
	var cue := balls[0]
	var best := INF
	var ang := 0.0
	for id in PoolRules.legal_targets(rules):
		var b := balls[id]
		if not b.live:
			continue
		var d := Vector2(b.x - cue.x, b.y - cue.y).length()
		if d < best:
			best = d
			ang = atan2(b.y - cue.y, b.x - cue.x)
	return ang

func _valid_place(x: float, y: float) -> bool:
	var max_x := PoolData.HEAD_X if rules.hand_zone == "head" else PoolData.TL - PoolData.R
	if x < PoolData.R or x > max_x or y < PoolData.R or y > PoolData.TW - PoolData.R:
		return false
	if PoolSim.overlaps(balls, x, y, 0, 1.0):
		return false
	for k in PoolData.POCKETS:
		if Vector2(float(k["x"]) - x, float(k["y"]) - y).length() < float(k["r"]) + 4.0:
			return false
	return true

func _default_place() -> Vector2:
	var cands: Array[Vector2] = [Vector2(PoolData.HEAD_X, PoolData.TW / 2.0)]
	for dx in [0.0, -120.0, -240.0, 120.0, 240.0, 400.0]:
		for dy in [0.0, 120.0, -120.0, 240.0, -240.0]:
			cands.append(Vector2(PoolData.HEAD_X + dx, PoolData.TW / 2.0 + dy))
	for c in cands:
		if _valid_place(c.x, c.y):
			return c
	return Vector2(PoolData.HEAD_X, PoolData.TW / 2.0)

func _set_zones() -> void:
	if phase == "placing" or phase == "aiming" or phase == "pushchoice":
		touch.set_zones([{"player": rules.current, "rect": Rect2(0.0, 300.0, _vp.x, _vp.y - 300.0)}])
	else:
		touch.set_zones([])

func _begin_turn() -> void:
	called = -1
	push_flag = false
	spin = Vector2.ZERO
	pull = 0.0
	_pred = null
	_pred_dirty = true
	_nudge = 0
	_ctl.clear()
	_anchor.clear()
	_planner = null
	_ai_stage = ""
	_timer_left = float(timer_secs)
	if rules.winner >= 0:
		return
	var who := rules.current
	if rules.push_out_choice_pending:
		if _human(who):
			phase = "pushchoice"
			_status = "%s: play from here or hand the shot back?" % player_names[who]
			_set_zones()
			return
		var play := PoolAI.push_out_choice(balls, rules, ai_level)
		rules = PoolRules.choose_push_out(rules, play)
		_say("Computer plays on after the push-out" if play else "Computer hands the shot back", false)
		_begin_turn()
		return
	var cue := balls[0]
	if rules.ball_in_hand or not cue.live:
		if _human(who):
			phase = "placing"
			placing = _default_place()
			_status = "Cue ball in hand: drag it to a spot, then tap Place"
		else:
			phase = "thinking"
	else:
		if _human(who):
			phase = "aiming"
			aim = _target_angle()
			_status = _turn_text()
		else:
			phase = "thinking"
	if phase == "thinking":
		_status = "%s is thinking" % player_names[who]
		_planner = PoolAI.new()
		_planner.begin(balls, rules, ai_level, rng)
		_ai_stage = "plan"
	_set_zones()

func _turn_text() -> String:
	var who := rules.current
	var nm := player_names[who]
	if rules.break_pending:
		return "%s break%s" % [nm, "" if who == 0 and mode == "ai" else "s"]
	if PoolRules.needs_call(rules):
		return "%s: tap a pocket to call the 8-ball" % nm
	return "%s to shoot" % nm

# ---------------------------------------------------------------- touch
func _on_down(_p: int, idx: int, pos: Vector2) -> void:
	if not _human(rules.current):
		return
	if phase == "pushchoice":
		if (_ui["yes"] as Rect2).has_point(pos) or (_ui["no"] as Rect2).has_point(pos):
			rules = PoolRules.choose_push_out(rules, (_ui["yes"] as Rect2).has_point(pos))
			_begin_turn()
		return
	var role := ""
	if (_ui["spin"] as Rect2).grow(30.0).has_point(pos) and phase == "aiming":
		role = "spin"
	elif (_ui["power"] as Rect2).grow(40.0).has_point(pos) and phase == "aiming":
		role = "power"
	elif pos.y >= CTRL_Y:
		role = "chip"
	elif phase == "aiming" or phase == "placing":
		role = "table"
	if role == "":
		return
	_ctl[idx] = role
	match role:
		"spin":
			_set_spin(pos)
		"power":
			_anchor[idx] = {"x": pos.x}
		"chip":
			_chip_down(pos, idx)
		"table":
			if phase == "placing":
				_move_place(pos)
			else:
				var c := balls[0]
				var cs := to_screen(c.x, c.y)
				var d := pos - cs
				var absolute := d.length() < 140.0
				_anchor[idx] = {"start": pos, "from": aim, "a0": atan2(d.y, d.x), "abs": absolute}
				if absolute:
					_aim_to(pos)

func _on_move(_p: int, idx: int, pos: Vector2, _r: Vector2) -> void:
	var role: String = _ctl.get(idx, "")
	match role:
		"spin":
			_set_spin(pos)
		"power":
			var a: Dictionary = _anchor.get(idx, {})
			if a.is_empty():
				return
			var span := (_ui["power"] as Rect2).size.x - 120.0
			pull = clampf((pos.x - float(a["x"])) / span, 0.0, 1.0)
			_pred_dirty = true
		"table":
			if phase == "placing":
				_move_place(pos)
			elif phase == "aiming":
				var a2: Dictionary = _anchor.get(idx, {})
				if a2.is_empty():
					return
				if bool(a2["abs"]):
					_aim_to(pos)
				else:
					var cs := to_screen(balls[0].x, balls[0].y)
					var d := pos - cs
					aim = float(a2["from"]) + angle_difference(float(a2["a0"]), atan2(d.y, d.x))
					_pred_dirty = true

func _on_up(_p: int, idx: int, pos: Vector2, start: Vector2, held_ms: int, cancelled: bool) -> void:
	var role: String = _ctl.get(idx, "")
	_ctl.erase(idx)
	_anchor.erase(idx)
	if role == "power":
		var pw := pull
		pull = 0.0
		if cancelled or pw < MIN_POWER or phase != "aiming":
			_pred_dirty = true
			return
		_try_fire(aim, pw, spin.x, spin.y)
	elif role == "chip":
		_nudge = 0
	elif role == "table" and phase == "aiming" and not cancelled:
		if (pos - start).length() < 24.0 and held_ms < 380:
			_tap_pocket(start)

func _aim_to(pos: Vector2) -> void:
	var cs := to_screen(balls[0].x, balls[0].y)
	var d := pos - cs
	if d.length() > 8.0:
		# screen direction -> table angle: table x runs up the screen, table y runs right
		aim = atan2(d.x, -d.y)
		_pred_dirty = true

func _set_spin(pos: Vector2) -> void:
	var r: Rect2 = _ui["spin"]
	var c := r.get_center()
	var v := (pos - c) / (r.size.x * 0.5)
	if v.length() > 0.92:
		v = v.normalized() * 0.92
	spin = Vector2(v.x, -v.y)
	_pred_dirty = true

func _move_place(pos: Vector2) -> void:
	var t := to_table(pos - Vector2(0.0, PLACE_LIFT))
	var max_x := PoolData.HEAD_X if rules.hand_zone == "head" else PoolData.TL - PoolData.R
	placing = Vector2(clampf(t.x, PoolData.R, max_x), clampf(t.y, PoolData.R, PoolData.TW - PoolData.R))

func _tap_pocket(pos: Vector2) -> void:
	if not PoolRules.needs_call(rules):
		return
	var best := -1
	var bd := 130.0
	for i in PoolData.POCKETS.size():
		var k: Dictionary = PoolData.POCKETS[i]
		var d := to_screen(float(k["x"]), float(k["y"])).distance_to(pos)
		if d < bd:
			bd = d
			best = i
	if best >= 0:
		called = best
		_status = _turn_text()
		Audio.play("pool/place", "Gameplay", -8.0)

func _chip_down(pos: Vector2, _idx: int) -> void:
	if phase == "placing":
		if Rect2((_ui["aid"] as Rect2).position, Vector2(310.0, 120.0)).grow(10.0).has_point(pos):
			if _valid_place(placing.x, placing.y):
				_place_cue(placing)
			else:
				_say("Not a valid spot", true, 1.2)
		return
	if phase != "aiming":
		return
	if (_ui["left"] as Rect2).has_point(pos):
		_nudge = -1
		_nudge_hold = 0.0
	elif (_ui["right"] as Rect2).has_point(pos):
		_nudge = 1
		_nudge_hold = 0.0
	elif (_ui["aid"] as Rect2).has_point(pos):
		var order: Array = ["off", "short", "standard", "full"]
		aid = order[(order.find(aid) + 1) % order.size()]
		_pred_dirty = true
		_pred = null
	elif (_ui["extra"] as Rect2).has_point(pos):
		if rules.push_out_available:
			push_flag = not push_flag
			_say("Push-out on: no first-contact rule, balls pocketed are re-spotted" if push_flag else "Push-out off", false, 2.0)

func _place_cue(p: Vector2) -> void:
	var c := balls[0]
	c.x = p.x
	c.y = p.y
	c.live = true
	c.stop()
	rules.ball_in_hand = false
	phase = "aiming"
	aim = _target_angle()
	_status = _turn_text()
	_pred_dirty = true
	Audio.play("pool/place", "Gameplay", -4.0)
	_set_zones()

func _try_fire(angle: float, power: float, sx: float, sy: float) -> void:
	if PoolRules.needs_call(rules) and called < 0:
		_say("Call a pocket for the 8-ball first: tap one", true, 2.0)
		return
	_fire(angle, power, sx, sy)

func _fire(angle: float, power: float, sx: float, sy: float) -> void:
	meta = {"shot": [angle, power, sx, sy], "called": called, "push": push_flag, "before": rules.clone(), "break": rules.break_pending, "shooter": rules.current}
	aim = angle
	pull = power
	phase = "striking"
	_strike_t = 0.0
	_pred = null
	_ctl.clear()
	_anchor.clear()
	touch.set_zones([])

# ---------------------------------------------------------------- step
func _game_step(dt: float) -> void:
	_time += dt
	if _toast_t > 0.0:
		_toast_t -= dt
	_sounds_left = 4
	for i in range(_drops.size() - 1, -1, -1):
		_drops[i]["age"] += dt
		if float(_drops[i]["age"]) > 0.34:
			_drops.remove_at(i)
	match phase:
		"aiming", "placing":
			_human_tick(dt)
		"striking":
			_strike_t += dt
			if _strike_t >= 0.17:
				_launch()
		"rolling":
			_roll(dt)
		"thinking":
			_ai_tick(dt)
		"between":
			_between -= dt
			if _between <= 0.0:
				_between_done()

func _human_tick(dt: float) -> void:
	if phase == "aiming" and _nudge != 0:
		_nudge_hold += dt
		var rate := 0.05 if _nudge_hold < 0.5 else 0.3
		aim += _nudge * rate * dt
		_pred_dirty = true
	if timer_secs > 0 and _human(rules.current):
		_timer_left -= dt
		if _timer_left <= 0.0:
			_time_out()

func _time_out() -> void:
	var rec := PoolSim.Record.new()
	var before := rules.clone()
	var res := PoolRules.resolve(before, rec, -1, false)
	_apply(res, rec, before.current, before.break_pending)
	_say("Out of time: foul", true, 2.2)
	Audio.play("pool/foul", "Gameplay", -3.0)
	_ctl.clear()
	_anchor.clear()
	_after_resolution(res)

func _launch() -> void:
	var s: Array = meta["shot"]
	sim = PoolSim.new(balls)
	sim.strike(s[0], s[1], s[2], s[3])
	Audio.play("pool/break" if bool(meta["break"]) else "pool/cue", "Gameplay", -2.0 if bool(meta["break"]) else (-8.0 + 8.0 * float(s[1])))
	Save.haptic(10 + int(float(s[1]) * 18.0))
	sim.events.clear()
	phase = "rolling"
	pull = 0.0
	_drain = 0.0

func _roll(dt: float) -> void:
	var n := maxi(1, roundi(dt / PoolData.DT))
	for i in n:
		sim.advance(PoolData.DT)
		if not sim.is_moving():
			break
	for b in sim.balls:
		if b.live and (b.wx != 0.0 or b.wy != 0.0 or b.wz != 0.0):
			var w := Vector3(b.wx, b.wy, b.wz)
			b.rot = (Basis(w.normalized(), w.length() * dt) * b.rot).orthonormalized()
	for e in sim.take_events():
		_on_event(e)
	if not sim.is_moving():
		_drain += dt
		if _drain > 0.5:
			_resolve()
	else:
		_drain = 0.0

func _on_event(e: Dictionary) -> void:
	var t: String = e["type"]
	if t == "pocket":
		var b := sim.balls[int(e["id"])]
		var k: Dictionary = PoolData.POCKETS[int(e["pocket"])]
		_drops.append({"id": b.id, "from": Vector2(b.x, b.y), "to": Vector2(float(k["x"]), float(k["y"])), "age": 0.0, "rot": b.rot})
	if _sounds_left <= 0:
		return
	if t == "ball":
		_sounds_left -= 1
		var sp := clampf(float(e["speed"]) / 3200.0, 0.05, 1.0)
		Audio.play("pool/ball" + ["A", "B", "C"][rng.randi() % 3], "Gameplay", -14.0 + 12.0 * sp, 0.06)
	elif t == "cushion":
		_sounds_left -= 1
		var sp2 := clampf(float(e["speed"]) / 3000.0, 0.05, 1.0)
		Audio.play("pool/cushion" + ["A", "B"][rng.randi() % 2], "Gameplay", -15.0 + 11.0 * sp2, 0.06)
	elif t == "pocket":
		_sounds_left -= 1
		Audio.play("pool/pocket" + ["A", "B"][rng.randi() % 2], "Gameplay", -4.0, 0.05)

func _resolve() -> void:
	var before: PoolRules.State = meta["before"]
	var rec := sim.record
	var res := PoolRules.resolve(before, rec, int(meta["called"]), bool(meta["push"]))
	balls = sim.balls
	sim = null
	_apply(res, rec, int(meta["shooter"]), bool(meta["break"]))
	if res.foul != "":
		Audio.play("pool/foul", "Gameplay", -3.0)
		Save.haptic(60)
		_say(res.foul + (". " + res.warning if res.warning != "" else ""), true, 2.8)
	elif res.assigned != "":
		_say("%s has %s" % [player_names[int(meta["shooter"])], res.assigned], false, 2.4)
	elif res.messages.size() > 0 and res.state.winner < 0:
		_say(res.messages[res.messages.size() - 1], false, 2.2)
	elif res.scored.size() > 0:
		_say("%s! Shoot again" % ("Pocketed" if res.scored.size() == 1 else "%d balls" % res.scored.size()), false, 1.6)
	_after_resolution(res)

func _apply(res: PoolRules.Resolution, rec: PoolSim.Record, shooter: int, was_break: bool) -> void:
	for id in res.respotted:
		PoolRack.spot(balls, id)
	rules = res.state
	var st := stats[shooter]
	st["shots"] += 1
	if res.scored.size() > 0:
		st["accurate"] += 1
		st["pocketed"] += res.scored.size()
		st["streak"] += res.scored.size()
		st["best"] = maxi(int(st["best"]), int(st["streak"]))
	else:
		st["streak"] = 0
	if res.foul != "":
		st["fouls"] += 1
	if rec.cue_pocketed:
		st["scratches"] += 1
	if was_break and res.break_legal == 1:
		st["breaks"] += 1

func _after_resolution(res: PoolRules.Resolution) -> void:
	if rules.winner >= 0:
		_rack_done(rules.winner, rules.reason)
		return
	if res.state.current != int(meta.get("shooter", res.state.current)) and res.foul == "":
		Audio.play("pool/turn", "Gameplay", -10.0)
	phase = "between"
	_between = 1.15 if res.foul != "" else 0.8
	_after = "turn"
	_set_zones()

func _between_done() -> void:
	if _after == "turn":
		_begin_turn()
	elif _after == "rack":
		starter = 1 - starter
		rack_no += 1
		_new_rack()

func _rack_done(winner: int, reason: String) -> void:
	rack_wins[winner] += 1
	_say(reason, false, 3.0)
	var need := (racks + 1) / 2
	phase = "between"
	touch.set_zones([])
	if rack_wins[winner] >= need:
		phase = "over"
		life.scores = [rack_wins[0], rack_wins[1]]
		if mode == "ai" and winner == 1:
			Audio.play("common/lose", "UI", -4.0)
		else:
			Audio.play("common/win", "UI", -4.0)
		_between = 1.4
		_after = "match"
		var w := winner
		get_tree().create_timer(1.5).timeout.connect(func() -> void:
			if is_inside_tree() and life.state == MatchLifecycle.State.PLAYING:
				life.finish_match(w))
	else:
		_between = 3.0
		_after = "rack"

func _game_round_won(_w: int) -> void:
	pass

func _game_stats_line() -> String:
	var a := stats[0]
	var b := stats[1]
	return "Racks %d – %d  ·  Pocketed %d – %d  ·  Fouls %d – %d  ·  Best run %d – %d" % [rack_wins[0], rack_wins[1], a["pocketed"], b["pocketed"], a["fouls"], b["fouls"], a["best"], b["best"]]

# ---------------------------------------------------------------- computer
func _ai_tick(dt: float) -> void:
	match _ai_stage:
		"plan":
			if _planner != null and _planner.done:
				_ai_goal = _planner.result
				_ai_t = 0.0
				if _ai_goal.place != Vector2.INF:
					_ai_start = _default_place()
					placing = _ai_start
					_ai_stage = "place"
				else:
					aim = _target_angle()
					_ai_begin_aim()
		"place":
			_ai_t += dt
			placing = _ai_start.lerp(_ai_goal.place, clampf(_ai_t / 0.5, 0.0, 1.0))
			if _ai_t >= 0.5:
				_place_cue(_ai_goal.place)
				phase = "thinking"
				_ai_begin_aim()
		"aim":
			_ai_t += dt
			var k := clampf(_ai_t / 0.9, 0.0, 1.0)
			k = k * k * (3.0 - 2.0 * k)
			aim = lerp_angle(_ai_from, _ai_goal.angle, k)
			spin = Vector2(_ai_goal.spin_x, _ai_goal.spin_y) * k
			if _ai_t >= 0.9:
				_ai_stage = "pull"
				_ai_t = 0.0
		"pull":
			_ai_t += dt
			pull = clampf(_ai_t / 0.55, 0.0, 1.0) * _ai_goal.power
			if _ai_t >= 0.6:
				called = _ai_goal.called
				push_flag = _ai_goal.push_out
				_ai_stage = ""
				_fire(_ai_goal.angle, _ai_goal.power, _ai_goal.spin_x, _ai_goal.spin_y)

func _ai_begin_aim() -> void:
	_ai_from = aim
	_ai_stage = "aim"
	_ai_t = 0.0
	if _ai_goal.called >= 0:
		called = _ai_goal.called
	_status = "%s lines up the shot" % player_names[rules.current]

func _game_process(_delta: float, _a: float) -> void:
	if life.state == MatchLifecycle.State.PLAYING and phase == "thinking" and _ai_stage == "plan" and _planner != null and not _planner.done:
		_planner.work(8)
	if phase == "aiming" and aid != "off" and balls[0].live:
		if _pred_dirty:
			# instant geometric guide while the aim is changing (no simulation, so dragging stays smooth)
			_pred_dirty = false
			_pred = _quick_predict()
			_refine_at = Time.get_ticks_msec() + 180
		elif _refine_at > 0 and Time.get_ticks_msec() >= _refine_at and _ctl.is_empty():
			# the aim has settled: replace it by the exact guide from the real physics (spin, throw)
			_refine_at = 0
			var pw := pull if pull > MIN_POWER else 0.6
			_pred = PoolPredict.predict(balls, aim, pw, spin.x, spin.y, aid)
	elif aid == "off":
		_pred = null
	if phase == "rolling" or phase == "striking":
		pass
	_gv.queue_redraw()

## Straight-line guide: first ball or cushion hit along the aim, then the ghost-ball direction of the object ball. Cheap enough for every frame.
func _quick_predict() -> PoolPredict.Prediction:
	var out := PoolPredict.Prediction.new()
	var cue := balls[0]
	var c := Vector2(cue.x, cue.y)
	var d := Vector2(cos(aim), sin(aim))
	var D := 2.0 * PoolData.R
	var best_t := INF
	var hit: PoolSim.Ball = null
	for b in balls:
		if b.id == 0 or not b.live:
			continue
		var f := c - Vector2(b.x, b.y)
		var bq := f.dot(d)
		var cq := f.dot(f) - D * D
		var disc := bq * bq - cq
		if disc < 0.0:
			continue
		var t := -bq - sqrt(disc)
		if t > 0.0 and t < best_t:
			best_t = t
			hit = b
	var wall_t := INF
	if absf(d.x) > 1e-6:
		var tx := ((PoolData.TL - PoolData.R if d.x > 0.0 else PoolData.R) - c.x) / d.x
		if tx > 0.0:
			wall_t = minf(wall_t, tx)
	if absf(d.y) > 1e-6:
		var ty := ((PoolData.TW - PoolData.R if d.y > 0.0 else PoolData.R) - c.y) / d.y
		if ty > 0.0:
			wall_t = minf(wall_t, ty)
	out.cue_path.append(c)
	if hit == null or best_t > wall_t:
		out.cushion = c + d * wall_t
		out.cue_path.append(out.cushion)
		return out
	var g := c + d * best_t
	out.contact = g
	out.hit_ball = hit.id
	out.cue_path.append(g)
	if aid == "short":
		return out
	var o := Vector2(hit.x, hit.y)
	var u := (o - g).normalized()
	var len_mm := 900.0 if aid == "full" else 450.0
	out.object_path.append(o)
	out.object_path.append(o + u * len_mm)
	var tangent := d - u * d.dot(u)
	if tangent.length() > 0.05:
		out.cue_after.append(g)
		out.cue_after.append(g + tangent.normalized() * minf(len_mm * 0.6, 60.0 + tangent.length() * 500.0))
	return out

# ================================================================ drawing
func _c(hex: String) -> Color:
	return Color(hex)

func _grad_rect(c: Control, r: Rect2, top: Color, bottom: Color) -> void:
	c.draw_polygon(PackedVector2Array([r.position, Vector2(r.end.x, r.position.y), r.end, Vector2(r.position.x, r.end.y)]), PackedColorArray([top, top, bottom, bottom]))

func _poly(c: CanvasItem, pts: PackedVector2Array, col: Color) -> void:
	if pts.size() >= 3 and not Geometry2D.triangulate_polygon(pts).is_empty():
		c.draw_colored_polygon(pts, col)

func _paint() -> void:
	var c := _gv
	var fl: Array = thm["floor"]
	_grad_rect(c, Rect2(Vector2.ZERO, _vp), _c(fl[0]), _c(fl[1]))
	_paint_table(c)
	_paint_balls(c)
	_paint_overlays(c)
	_paint_hud(c)
	_paint_controls(c)

func _paint_table(c: Control) -> void:
	var f := FRAME_MM * _s
	var felt := Rect2(_o, Vector2(PoolData.TW * _s, PoolData.TL * _s))
	var frame: Array = thm["frame"]
	var outer := felt.grow(f)
	ArtLib.rr(c, Rect2(outer.position + Vector2(6, 10), outer.size), Color(0, 0, 0, 0.35), 46.0)
	ArtLib.rr(c, outer, _c(frame[0]), 46.0, _c(str(thm["frameEdge"])), 4.0)
	ArtLib.rr(c, outer.grow(-10.0), _c(frame[1]), 38.0)
	var rail: Array = thm["rail"]
	var rl := felt.grow(f * 0.62)
	ArtLib.rr(c, rl, _c(rail[0]), 26.0, _c(rail[1]), 5.0)
	var fe: Array = thm["felt"]
	_grad_rect(c, felt, _c(fe[0]), _c(fe[1]))
	if _quality != "low":
		for i in 6:
			var y := felt.position.y + felt.size.y * float(i) / 6.0
			c.draw_line(Vector2(felt.position.x, y), Vector2(felt.end.x, y), Color(_c(str(thm["feltLine"])), 0.10), 2.0)
	c.draw_rect(felt, Color(_c(rail[1]), 0.9), false, 4.0)
	# diamonds
	var dia := _c(str(thm["diamond"]))
	var sx := [1, 2, 3, 5, 6, 7]
	for k in sx:
		for side in [-1.0, 1.0]:
			var p := to_screen(PoolData.TL * float(k) / 8.0, -48.0 if side < 0.0 else PoolData.TW + 48.0)
			_diamond(c, p, 7.5, dia)
	for k2 in [1, 2, 3]:
		_diamond(c, to_screen(-48.0, PoolData.TW * float(k2) / 4.0), 7.5, dia)
		_diamond(c, to_screen(PoolData.TL + 48.0, PoolData.TW * float(k2) / 4.0), 7.5, dia)
	# head string and spots
	var h0 := to_screen(PoolData.HEAD_X, 0.0)
	c.draw_line(h0, h0 + Vector2(PoolData.TW * _s, 0), Color(1, 1, 1, 0.10), 2.0)
	for sp in [Vector2(PoolData.HEAD_X, PoolData.TW / 2.0), Vector2(PoolData.FOOT_X, PoolData.TW / 2.0), Vector2(PoolData.TL / 2.0, PoolData.TW / 2.0)]:
		c.draw_circle(to_screen(sp.x, sp.y), 4.0, Color(1, 1, 1, 0.16))
	# pockets
	var pk := _c(str(thm["pocket"]))
	for i in PoolData.POCKETS.size():
		var k3: Dictionary = PoolData.POCKETS[i]
		var p2 := to_screen(float(k3["x"]), float(k3["y"]))
		var rr: float = (54.0 if bool(k3["corner"]) else 50.0) * _s
		c.draw_circle(p2, rr * 1.22, Color(0, 0, 0, 0.35))
		c.draw_circle(p2, rr, pk)
		c.draw_arc(p2, rr, 0.0, TAU, 28, Color(_c(str(thm["accent"])), 0.55), 3.0)
	for j in PoolData.JAWS:
		c.draw_circle(to_screen(j.x, j.y), PoolData.JAW_R * _s * 1.1, _c(rail[1]))
	# called pocket
	if called >= 0:
		var kq: Dictionary = PoolData.POCKETS[called]
		var q := to_screen(float(kq["x"]), float(kq["y"]))
		c.draw_arc(q, 56.0 * _s + 18.0 + sin(_time * 5.0) * 2.0, 0.0, TAU, 32, Tok.GOLD, 5.0)

func _diamond(c: Control, p: Vector2, r: float, col: Color) -> void:
	c.draw_colored_polygon(PackedVector2Array([p + Vector2(0, -r), p + Vector2(r * 0.7, 0), p + Vector2(0, r), p + Vector2(-r * 0.7, 0)]), col)

func _paint_balls(c: Control) -> void:
	var list: Array[PoolSim.Ball] = sim.balls if sim != null else balls
	var show_cue := not (phase == "placing")
	for b in list:
		if b.live:
			if b.id == 0 and not show_cue:
				continue
			_ball(c, b, to_screen(b.x, b.y), 1.0, 1.0)
	for d in _drops:
		var t := clampf(float(d["age"]) / 0.34, 0.0, 1.0)
		var f: Vector2 = d["from"]
		var to: Vector2 = d["to"]
		var at := f.lerp(to, t)
		var tmp := PoolSim.make_ball(int(d["id"]), 0, 0)
		tmp.rot = d["rot"]
		_ball(c, tmp, to_screen(at.x, at.y), 1.0 - t, 1.0 - 0.55 * t)
	if phase == "placing" or (phase == "thinking" and _ai_stage == "place"):
		var ok_spot := _valid_place(placing.x, placing.y)
		var pc := to_screen(placing.x, placing.y)
		var ghost := balls[0].copy()
		ghost.live = true
		_ball(c, ghost, pc, 0.85, 1.0)
		c.draw_arc(pc, PoolData.R * _s + 7.0, 0.0, TAU, 30, Tok.GREEN if ok_spot else Tok.RED, 4.0)

func _paint_overlays(c: Control) -> void:
	var cue := balls[0]
	if phase == "placing":
		var max_x := PoolData.HEAD_X if rules.hand_zone == "head" else PoolData.TL - PoolData.R
		var a := to_screen(max_x, PoolData.TW - PoolData.R)
		var b := to_screen(PoolData.R, PoolData.R)
		var zr := Rect2(a, b - a)
		c.draw_rect(zr, Color(1, 1, 1, 0.07))
		c.draw_rect(zr, Color(1, 1, 1, 0.35), false, 3.0)
	var show_cue := phase == "aiming" or phase == "striking" or (phase == "thinking" and (_ai_stage == "aim" or _ai_stage == "pull"))
	if show_cue and cue.live:
		if phase == "aiming" and _pred != null and aid != "off":
			_paint_guide(c, cue)
		_paint_cue(c, cue)

func _paint_guide(c: Control, cue: PoolSim.Ball) -> void:
	var p := _pred
	if p.cue_path.size() < 2:
		return
	var col := Color(1, 1, 1, 0.85)
	for i in p.cue_path.size() - 1:
		var a := to_screen(p.cue_path[i].x, p.cue_path[i].y)
		var b := to_screen(p.cue_path[i + 1].x, p.cue_path[i + 1].y)
		if i % 2 == 0:
			c.draw_line(a, b, col, 3.0)
	if p.contact != Vector2.INF:
		var g := to_screen(p.contact.x, p.contact.y)
		c.draw_arc(g, PoolData.R * _s, 0.0, TAU, 28, Color(1, 1, 1, 0.9), 3.0)
		if p.object_path.size() > 1:
			var pts := PackedVector2Array()
			for q in p.object_path:
				pts.append(to_screen(q.x, q.y))
			c.draw_polyline(pts, Color(Tok.GOLD, 0.95), 4.0)
			var e := pts[pts.size() - 1]
			var dir := (e - pts[maxi(0, pts.size() - 2)]).normalized()
			if dir.length() > 0.1:
				c.draw_colored_polygon(PackedVector2Array([e + dir * 14.0, e + dir.rotated(2.5) * 11.0, e + dir.rotated(-2.5) * 11.0]), Tok.GOLD)
		if p.cue_after.size() > 1:
			var pts2 := PackedVector2Array()
			for q2 in p.cue_after:
				pts2.append(to_screen(q2.x, q2.y))
			c.draw_polyline(pts2, Color(1, 1, 1, 0.45), 2.5)
	elif p.cushion != Vector2.INF:
		c.draw_arc(to_screen(p.cushion.x, p.cushion.y), PoolData.R * _s, 0.0, TAU, 24, Color(1, 1, 1, 0.5), 2.5)

func _paint_cue(c: Control, cue: PoolSim.Ball) -> void:
	var cp := to_screen(cue.x, cue.y)
	var ang := aim
	var dir := Vector2(sin(ang), -cos(ang))       # table angle -> screen direction (table x up, table y right)
	var pull_mm := pull * PULL_MM
	if phase == "striking":
		var t := clampf(_strike_t / 0.17, 0.0, 1.0)
		pull_mm = float(meta["shot"][1]) * PULL_MM * (1.0 - t * t) - 28.0 * t * t
	var off_x := spin.x * PoolData.R * 0.5
	var perp := Vector2(-dir.y, dir.x)
	var tip := cp - dir * ((PoolData.R + 18.0 + pull_mm) * _s) + perp * off_x * _s
	var len := 1250.0 * _s
	var butt := tip - dir * len
	var tw := 5.0
	var bw := 17.0
	var sh: Array = cue_d["shaft"]
	var bt: Array = cue_d["butt"]
	var mid := tip - dir * len * 0.58
	var n := perp
	# shadow
	var so := Vector2(6, 9)
	_poly(c, PackedVector2Array([tip + so + n * tw * 0.6, tip + so - n * tw * 0.6, butt + so - n * bw * 0.6, butt + so + n * bw * 0.6]), Color(0, 0, 0, 0.25))
	_poly(c, PackedVector2Array([tip + n * tw * 0.5, tip - n * tw * 0.5, mid - n * 8.5, mid + n * 8.5]), _c(sh[0]))
	_poly(c, PackedVector2Array([mid + n * 8.5, mid - n * 8.5, butt - n * bw * 0.5, butt + n * bw * 0.5]), _c(bt[0]))
	c.draw_line(tip - n * 1.0, mid - n * 1.0, Color(1, 1, 1, 0.25), 1.5)
	c.draw_line(mid + n * 4.0, butt + n * 6.0, Color(_c(str(cue_d["inlay"])), 0.8), 2.0)
	var ring := tip - dir * len * 0.58
	c.draw_line(ring + n * 9.0, ring - n * 9.0, _c(str(cue_d["ring"])), 4.0)
	var grip := tip - dir * len * 0.78
	_poly(c, PackedVector2Array([grip + n * 11.0, grip - n * 11.0, butt - n * bw * 0.5, butt + n * bw * 0.5]), _c(str(cue_d["grip"])))
	c.draw_circle(tip, 3.4, _c(str(cue_d["tip"])))

# ---- one ball --------------------------------------------------------------------------------
func _vis(rot: Basis, v: Vector3) -> Vector3:
	return rot * v

func _ball(c: Control, b: PoolSim.Ball, pos: Vector2, alpha: float, scale: float) -> void:
	var r := PoolData.R * _s * scale
	c.draw_circle(pos + Vector2(r * 0.22, r * 0.3), r * 1.02, Color(0, 0, 0, 0.30 * alpha))
	var id := b.id
	var col := Color(PoolData.BALL_COLORS[id])
	var stripe := id >= 9
	var base := Color("F6F1E4") if (stripe or id == 0) else col
	c.draw_circle(pos, r, Color(base.darkened(0.38), alpha))
	c.draw_circle(pos + Vector2(-r * 0.10, -r * 0.12), r * 0.9, Color(base.darkened(0.1), alpha))
	c.draw_circle(pos + Vector2(-r * 0.16, -r * 0.2), r * 0.74, Color(base, alpha))
	var rot := b.rot
	if stripe:
		_band(c, pos, r, rot, col, alpha)
	if id == 0:
		for v: Vector3 in [Vector3(1, 0, 0), Vector3(-1, 0, 0), Vector3(0, 1, 0), Vector3(0, -1, 0), Vector3(0, 0, 1), Vector3(0, 0, -1)]:
			var w := rot * v
			if w.z > 0.15:
				c.draw_circle(pos + Vector2(w.y, -w.x) * r * 0.86, r * 0.11 * (0.4 + w.z), Color(Tok.RED, 0.85 * alpha))
	else:
		_number(c, pos, r, rot, id, alpha, 1.0)
		_number(c, pos, r, rot, id, alpha, -1.0)
	c.draw_circle(pos + Vector2(-r * 0.34, -r * 0.4), r * 0.2, Color(1, 1, 1, 0.5 * alpha))
	c.draw_circle(pos + Vector2(-r * 0.3, -r * 0.34), r * 0.34, Color(1, 1, 1, 0.10 * alpha))

func _proj(w: Vector3, r: float) -> Vector2:
	var v := Vector2(w.y, -w.x)
	if w.z < 0.0 and v.length() > 0.001:
		v = v.normalized()
	return v * r

func _band(c: Control, pos: Vector2, r: float, rot: Basis, col: Color, alpha: float) -> void:
	var seg := 24
	var lat := 0.5236
	var top := PackedVector2Array()
	var bot := PackedVector2Array()
	var run_top: Array[PackedVector2Array] = []
	var cur_t := PackedVector2Array()
	var cur_b := PackedVector2Array()
	for i in seg + 1:
		var th := TAU * float(i) / float(seg)
		var mid := rot * Vector3(cos(th), 0.0, sin(th))
		var pt := rot * Vector3(cos(lat) * cos(th), sin(lat), cos(lat) * sin(th))
		var pb := rot * Vector3(cos(lat) * cos(th), -sin(lat), cos(lat) * sin(th))
		if mid.z > -0.12 or pt.z > 0.0 or pb.z > 0.0:
			cur_t.append(pos + _proj(pt, r))
			cur_b.append(pos + _proj(pb, r))
		else:
			if cur_t.size() >= 2:
				var poly := PackedVector2Array(cur_t)
				cur_b.reverse()
				poly.append_array(cur_b)
				_poly(c, poly, Color(col, alpha))
			cur_t = PackedVector2Array()
			cur_b = PackedVector2Array()
	if cur_t.size() >= 2:
		var poly2 := PackedVector2Array(cur_t)
		cur_b.reverse()
		poly2.append_array(cur_b)
		_poly(c, poly2, Color(col, alpha))
	if top.size() > 0 or bot.size() > 0 or run_top.size() > 0:
		pass

func _number(c: Control, pos: Vector2, r: float, rot: Basis, id: int, alpha: float, sgn: float) -> void:
	var n := rot * Vector3(sgn, 0, 0)
	if n.z < 0.14:
		return
	var t1 := rot * Vector3(0, 1, 0)
	var t2 := rot * Vector3(0, 0, sgn)
	var centre := pos + Vector2(n.y, -n.x) * r
	var pts := PackedVector2Array()
	var a := 0.46
	for i in 14:
		var ph := TAU * float(i) / 14.0
		var w := n * cos(a) + (t1 * cos(ph) + t2 * sin(ph)) * sin(a)
		pts.append(pos + _proj(w, r))
	var fade := minf(1.0, (n.z - 0.14) / 0.25) * alpha
	_poly(c, pts, Color(1, 0.99, 0.94, fade))
	var xa := Vector2(t1.y, -t1.x)
	var ya := Vector2(t2.y, -t2.x)
	if xa.x * ya.y - xa.y * ya.x < 0.0:
		ya = -ya
	var k := r * 0.0105
	var label := str(id)
	var fs := 40
	var w2 := Tok.FONT.get_string_size(label, HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x
	c.draw_set_transform_matrix(Transform2D(xa * k, ya * k, centre))
	c.draw_string(Tok.FONT, Vector2(-w2 * 0.5, fs * 0.34), label, HORIZONTAL_ALIGNMENT_LEFT, -1, fs, Color(0.05, 0.05, 0.07, fade))
	c.draw_set_transform_matrix(Transform2D.IDENTITY)

# ---- HUD -------------------------------------------------------------------------------------
func _paint_hud(c: Control) -> void:
	var top_y := 36.0
	var card_h := 176.0
	var cw := _vp.x * 0.5 - 150.0
	_card(c, 0, Rect2(150.0, top_y, cw - 10.0, card_h))
	_card(c, 1, Rect2(150.0 + cw + 10.0, top_y, cw - 10.0, card_h))
	var w := _vp.x - 300.0
	var label := "%s  ·  RACK %d  ·  BEST OF %d" % ["EIGHT-BALL" if ruleset == "eight" else "NINE-BALL", rack_no, racks] if racks > 1 else ("EIGHT-BALL" if ruleset == "eight" else "NINE-BALL")
	ArtLib.rr(c, Rect2(Vector2(150.0, top_y + card_h + 12.0), Vector2(w, 56.0)), Color(Tok.INK_DEEP, 0.82), 28.0)
	c.draw_string(Tok.FONT, Vector2(150.0, top_y + card_h + 12.0 + 40.0), label, HORIZONTAL_ALIGNMENT_CENTER, w, 30, Tok.IVORY)
	var sy := top_y + card_h + 12.0 + 56.0 + 10.0
	var status := _status
	if phase == "rolling" or phase == "striking":
		status = ""
	if status != "":
		var size := 30
		while Tok.FONT.get_string_size(status, HORIZONTAL_ALIGNMENT_CENTER, -1, size).x > w - 40.0 and size > 20:
			size -= 2
		ArtLib.rr(c, Rect2(Vector2(150.0, sy), Vector2(w, 52.0)), Color(Tok.INK_DEEP, 0.7), 26.0)
		c.draw_string(Tok.FONT, Vector2(150.0, sy + 36.0), status, HORIZONTAL_ALIGNMENT_CENTER, w, size, Tok.GOLD if phase != "thinking" else Tok.IVORY)
	if timer_secs > 0 and (phase == "aiming" or phase == "placing") and _human(rules.current):
		var tl := ceili(_timer_left)
		var tc := Tok.RED if tl <= 5 else Tok.IVORY
		ArtLib.rr(c, Rect2(Vector2(_vp.x - 150.0, sy - 4.0), Vector2(110.0, 60.0)), Color(Tok.INK_DEEP, 0.85), 30.0, tc, 3.0)
		c.draw_string(Tok.FONT, Vector2(_vp.x - 150.0, sy + 42.0), str(tl), HORIZONTAL_ALIGNMENT_CENTER, 110.0, 38, tc)
	if ruleset == "nine":
		var rowx := (_vp.x - 9.0 * 52.0) * 0.5
		for i in 9:
			var id := i + 1
			var down := not rules.on_table[id]
			_mini(c, Vector2(rowx + 26.0 + i * 52.0, VIEW_TOP - 16.0), 18.0, id, down)
	if _toast_t > 0.0:
		var a := clampf(_toast_t * 3.0, 0.0, 1.0)
		var ts := 44
		var lines := _wrap(_toast, _vp.x - 160.0, ts)
		var bh := 30.0 + lines.size() * (ts + 12.0)
		var by := VIEW_TOP + 40.0
		ArtLib.rr(c, Rect2(Vector2(60.0, by), Vector2(_vp.x - 120.0, bh)), Color(Tok.RED if _toast_bad else Tok.INK_DEEP, 0.92 * a), 36.0, Color(Tok.IVORY, 0.7 * a), 3.0)
		for i in lines.size():
			c.draw_string(Tok.FONT, Vector2(60.0, by + 15.0 + (i + 1) * (ts + 12.0) - 12.0), lines[i], HORIZONTAL_ALIGNMENT_CENTER, _vp.x - 120.0, ts, Color(Tok.IVORY, a))

func _wrap(text: String, width: float, size: int) -> Array[String]:
	var out: Array[String] = []
	var cur := ""
	for word in text.split(" "):
		var t := word if cur == "" else cur + " " + word
		if Tok.FONT.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x > width and cur != "":
			out.append(cur)
			cur = word
		else:
			cur = t
	if cur != "":
		out.append(cur)
	return out

func _mini(c: Control, p: Vector2, r: float, id: int, down: bool) -> void:
	var col := Color(PoolData.BALL_COLORS[id])
	var a := 0.28 if down else 1.0
	c.draw_circle(p, r, Color(Tok.INK_DEEP, 0.85 * a))
	if id >= 9:
		c.draw_circle(p, r - 2.0, Color("F6F1E4", a))
		c.draw_rect(Rect2(p + Vector2(-r + 2.0, -r * 0.42), Vector2((r - 2.0) * 2.0, r * 0.84)), Color(col, a))
		c.draw_circle(p, r * 0.46, Color("F6F1E4", a))
	else:
		c.draw_circle(p, r - 2.0, Color(col, a))
		c.draw_circle(p, r * 0.46, Color("F6F1E4", a))
	var s := str(id)
	c.draw_string(Tok.FONT, p + Vector2(-r, r * 0.3), s, HORIZONTAL_ALIGNMENT_CENTER, r * 2.0, int(r * 0.9), Color(0.05, 0.05, 0.07, a))

func _card(c: Control, p: int, r: Rect2) -> void:
	var col := Tok.RED if p == 0 else Tok.BLUE
	var active := rules.current == p and phase != "over"
	ArtLib.rr(c, r, Color(Tok.INK_DEEP, 0.92), 30.0, col if not active else Tok.GOLD, 5.0)
	c.draw_string(Tok.FONT, r.position + Vector2(24.0, 48.0), player_names[p].to_upper(), HORIZONTAL_ALIGNMENT_LEFT, r.size.x * 0.58, 32, Tok.IVORY)
	var role := ""
	if ruleset == "eight":
		var g = rules.groups[p]
		role = "OPEN TABLE" if g == null else str(g).to_upper()
	else:
		role = "NEXT BALL %d" % _lowest() if active else "WAITING"
	c.draw_string(Tok.FONT, r.position + Vector2(24.0, 88.0), role, HORIZONTAL_ALIGNMENT_LEFT, r.size.x * 0.6, 26, Tok.GOLD if active else Tok.MUTED)
	if ruleset == "eight" and rules.groups[p] != null:
		var from := 1 if rules.groups[p] == "solids" else 9
		for i in 7:
			_mini(c, r.position + Vector2(40.0 + i * 41.0, 134.0), 16.0, from + i, not rules.on_table[from + i])
	var big := rack_wins[p] if racks > 1 else int(stats[p]["pocketed"])
	c.draw_string(Tok.FONT, r.position + Vector2(r.size.x - 130.0, 90.0), str(big), HORIZONTAL_ALIGNMENT_RIGHT, 108.0, 76, Tok.IVORY)
	c.draw_string(Tok.FONT, r.position + Vector2(r.size.x - 190.0, 136.0), "RACKS WON" if racks > 1 else "POTTED", HORIZONTAL_ALIGNMENT_RIGHT, 168.0, 22, Tok.MUTED)

func _lowest() -> int:
	for i in range(1, 10):
		if rules.on_table[i]:
			return i
	return 9

# ---- controls ---------------------------------------------------------------------------------
func _chip(c: Control, r: Rect2, text: String, on: bool, enabled: bool = true) -> void:
	var col := Color(Tok.INK_DEEP, 0.92 if enabled else 0.5)
	ArtLib.rr(c, r, col, 26.0, Tok.GOLD if on else Color(Tok.IVORY, 0.35 if enabled else 0.15), 4.0 if on else 3.0)
	var size := 34
	while Tok.FONT.get_string_size(text, HORIZONTAL_ALIGNMENT_CENTER, -1, size).x > r.size.x - 16.0 and size > 18:
		size -= 2
	c.draw_string(Tok.FONT, Vector2(r.position.x, r.position.y + r.size.y * 0.5 + size * 0.34), text, HORIZONTAL_ALIGNMENT_CENTER, r.size.x, size, Tok.IVORY if enabled else Tok.MUTED)

func _paint_controls(c: Control) -> void:
	var live := phase == "aiming" and _human(rules.current)
	var by := CTRL_Y + 40.0
	ArtLib.rr(c, Rect2(Vector2(20.0, CTRL_Y + 10.0), Vector2(_vp.x - 40.0, _vp.y - CTRL_Y - 30.0)), Color(Tok.INK_DEEP, 0.94), 40.0)
	# spin dial
	var sr: Rect2 = _ui["spin"]
	var sc := sr.get_center()
	var rad := sr.size.x * 0.5
	c.draw_circle(sc, rad, Color(0.96, 0.95, 0.9, 0.95 if live else 0.5))
	c.draw_arc(sc, rad, 0.0, TAU, 40, Tok.INK_DEEP, 5.0)
	c.draw_line(sc + Vector2(-rad, 0), sc + Vector2(rad, 0), Color(0, 0, 0, 0.18), 2.0)
	c.draw_line(sc + Vector2(0, -rad), sc + Vector2(0, rad), Color(0, 0, 0, 0.18), 2.0)
	c.draw_arc(sc, rad * 0.92, 0.0, TAU, 40, Color(0, 0, 0, 0.12), 2.0)
	c.draw_string(Tok.FONT, sc + Vector2(-60, -rad + 36.0), "TOP", HORIZONTAL_ALIGNMENT_CENTER, 120.0, 24, Color(0, 0, 0, 0.45))
	c.draw_string(Tok.FONT, sc + Vector2(-60, rad - 14.0), "BOTTOM", HORIZONTAL_ALIGNMENT_CENTER, 120.0, 24, Color(0, 0, 0, 0.45))
	var dot := sc + Vector2(spin.x, -spin.y) * rad
	c.draw_circle(dot, 24.0, Tok.RED)
	c.draw_arc(dot, 24.0, 0.0, TAU, 20, Tok.INK_DEEP, 3.0)
	c.draw_string(Tok.FONT, Vector2(sr.position.x, sr.position.y - 14.0), "SPIN", HORIZONTAL_ALIGNMENT_CENTER, sr.size.x, 28, Tok.IVORY)
	# chips
	if phase == "placing":
		var ok_spot := _valid_place(placing.x, placing.y)
		_chip(c, Rect2((_ui["left"] as Rect2).position, Vector2(310.0, 120.0)), "DRAG THE BALL", false, false)
		_chip(c, Rect2((_ui["aid"] as Rect2).position, Vector2(310.0, 120.0)), "PLACE CUE BALL", ok_spot, ok_spot)
	else:
		_chip(c, _ui["left"], "◀ FINE", false, live)
		_chip(c, _ui["right"], "FINE ▶", false, live)
		var names := {"off": "AIM OFF", "short": "SHORT", "standard": "GUIDE", "full": "FULL"}
		_chip(c, _ui["aid"], names[aid], aid != "off", live)
		var push_on := rules.push_out_available and ruleset == "nine"
		_chip(c, _ui["extra"], "PUSH-OUT" if ruleset == "nine" else ("CALL " + ("%d" % (called + 1) if called >= 0 else "–") if PoolRules.needs_call(rules) else "—"), push_flag or called >= 0, live and (push_on or PoolRules.needs_call(rules)))
	# power bar
	var pr: Rect2 = _ui["power"]
	ArtLib.rr(c, pr, Color(Tok.INK_DEEP, 0.95), 40.0, Color(Tok.IVORY, 0.35), 3.0)
	var inner := Rect2(pr.position + Vector2(60.0, 40.0), Vector2(pr.size.x - 120.0, pr.size.y - 80.0))
	ArtLib.rr(c, inner, Color(0.16, 0.14, 0.2), 20.0)
	var shown := pull
	if shown > 0.01:
		var pc := Tok.GREEN.lerp(Tok.GOLD, clampf(shown * 2.0, 0.0, 1.0)).lerp(Tok.RED, clampf(shown * 2.0 - 1.0, 0.0, 1.0))
		ArtLib.rr(c, Rect2(inner.position, Vector2(maxf(24.0, inner.size.x * shown), inner.size.y)), pc, 20.0)
	var hx := inner.position.x + inner.size.x * shown
	c.draw_circle(Vector2(hx, pr.get_center().y), 36.0 if live else 28.0, Tok.IVORY if live else Tok.MUTED)
	c.draw_arc(Vector2(hx, pr.get_center().y), 36.0 if live else 28.0, 0.0, TAU, 24, Tok.INK_DEEP, 4.0)
	var hint := "DRAG RIGHT TO PULL BACK  ·  RELEASE TO SHOOT" if live else ""
	if phase == "thinking":
		hint = "COMPUTER IS PLAYING"
	if hint != "":
		c.draw_string(Tok.FONT, Vector2(pr.position.x, pr.position.y - 14.0), hint, HORIZONTAL_ALIGNMENT_CENTER, pr.size.x, 26, Tok.IVORY)
	if phase == "pushchoice":
		ArtLib.rr(c, Rect2(Vector2.ZERO, _vp), Color(0, 0, 0, 0.55), 0.0)
		_chip(c, _ui["yes"], "PLAY FROM HERE", true)
		_chip(c, _ui["no"], "HAND IT BACK", false)
		c.draw_string(Tok.FONT, Vector2(60.0, _vp.y * 0.5 - 150.0), "The push-out was played. What now?", HORIZONTAL_ALIGNMENT_CENTER, _vp.x - 120.0, 40, Tok.IVORY)
