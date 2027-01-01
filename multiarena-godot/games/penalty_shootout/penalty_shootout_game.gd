extends GameBase
## Penalty Shootout scene. Simulation: PenaltyEngine (pure, tested). This file draws the stadium, goal, goalkeeper and ball in
## perspective, the aim guide, the score cards and the result banner, and turns touches into engine drag events.
## The picture is a 360x640 logical canvas scaled to fit the screen. In two-player mode the picture turns upside down when
## player 2 shoots, so the shooter always sees the pitch upright from their side of the device.

var eng: PenaltyEngine
var bot: PenaltyAI
var _view: Control
var _vp := Vector2(1080, 2409)
var _s := 3.0
var _off := Vector2.ZERO
var _quality := "high"
var _reduce := false
var _stad: Dictionary
var _kit: Dictionary
var _bursts: Array[Dictionary] = []
var _rings: Array[Dictionary] = []
var _jump := 0.0
var _clock := 0.0
var _hit_target := -1
var _end_wait := -1.0
var _loop: AudioStreamPlayer
var _flakes: Array[Vector3] = []
var _tex: Dictionary = {}
var _base_xf := Transform2D.IDENTITY
var _last_outcome := ""

func _game_setup() -> void:
	game_id = "penaltyShootout"
	sound_pack = "penaltyShootout"
	_quality = str(Save.setting("quality"))
	_reduce = bool(Save.setting("reduce_motion"))
	life.points_to_win = 9999
	life.rounds_to_win = 1
	if mode == "ai":
		player_names = [Save.profile_name("You"), "Computer"]
	else:
		player_names = ["Player 1", "Player 2"]
	_new_engine()
	_stad = PenData.stadium(eng.stadium_id)
	_kit = PenData.keeper_kit(eng.keeper_kit)
	_load_art()
	_view = Control.new()
	_view.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_view.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_view.draw.connect(_paint)
	add_child(_view)
	_loop = AudioStreamPlayer.new()
	_loop.bus = "Ambience"
	_loop.volume_db = -22.0
	var src := Audio.stream_for("penaltyShootout/crowd")
	if src is AudioStreamWAV:
		var w := (src as AudioStreamWAV).duplicate() as AudioStreamWAV
		w.loop_mode = AudioStreamWAV.LOOP_FORWARD
		w.loop_begin = 0
		w.loop_end = w.data.size() / 2
		_loop.stream = w
	add_child(_loop)
	_layout()
	get_viewport().size_changed.connect(_layout)
	touch.max_per_player = 1
	touch.touch_began.connect(func(pl: int, _i: int, pos: Vector2) -> void: _finger(pl, "start", pos))
	touch.touch_moved.connect(func(pl: int, _i: int, pos: Vector2, _r: Vector2) -> void: _finger(pl, "move", pos))
	touch.touch_ended.connect(func(pl: int, _i: int, pos: Vector2, _st: Vector2, _h: int, cancelled: bool) -> void:
		if cancelled:
			eng.recs[pl].clear()
			eng.owned[pl] = false
			eng.kg[pl]["active"] = false
		else:
			_finger(pl, "end", pos))

func _new_engine() -> void:
	var a := Router.args
	var settings := {
		"mode": str(a.get("penMode", "classic")), "attempts": int(str(a.get("kicks", "5"))), "play": mode, "difficulty": difficulty,
		"ball": str(a.get("ball", "classic")), "ball2": str(a.get("ball2", "crimson")), "keeper": str(a.get("keeper", "classic")),
		"stadium": str(a.get("arena", "classic")), "guide": str(a.get("guide", "on")) == "on",
	}
	eng = PenaltyEngine.new(settings, randi())
	bot = PenaltyAI.new(difficulty, randi()) if mode == "ai" else null
	_hit_target = -1
	_end_wait = -1.0

const PA := "res://assets/sprites/penalty2/"

func _load_art() -> void:
	for n in ["pitch_detail", "pitch_lines", "goal_back", "goal_side", "goal_frame", "net_ripple", "shadow_soft"]:
		_tex[n] = load(PA + n + ".png")
	_tex["backdrop"] = load("%sbackdrop_%s.png" % [PA, eng.stadium_id])
	_tex["keeper"] = load("%skeeper_%s.png" % [PA, eng.keeper_kit])
	for id in eng.ball_ids:
		_tex["ball_" + str(id)] = load("%sball_%s.png" % [PA, id])
	var rs := RandomNumberGenerator.new()
	rs.seed = 4242
	for i in 46:
		_flakes.append(Vector3(rs.randf() * 360.0, rs.randf() * 640.0, rs.randf_range(0.5, 1.6)))

# ---- layout and input ---------------------------------------------------------------------------
func _layout() -> void:
	_vp = get_viewport_rect().size
	_s = minf(_vp.x / PenData.W, _vp.y / PenData.H)
	_off = (_vp - Vector2(PenData.W, PenData.H) * _s) * 0.5
	var zones: Array[Dictionary] = []
	if mode == "local":
		zones.append({"player": 1, "rect": Rect2(0, 0, _vp.x, _vp.y * 0.5)})
		zones.append({"player": 0, "rect": Rect2(0, _vp.y * 0.5, _vp.x, _vp.y * 0.5)})
	else:
		zones.append({"player": 0, "rect": Rect2(Vector2.ZERO, _vp)})
	touch.set_zones(zones)

func to_logical(pos: Vector2) -> Vector2:
	return (pos - _off) / _s

func _finger(pl: int, ph: String, pos: Vector2) -> void:
	var l := to_logical(pos)
	eng.drag(pl, ph, l.x, l.y, Time.get_ticks_msec() / 1000.0)

# ---- game hooks ---------------------------------------------------------------------------------
func _game_reset() -> void:
	_new_engine()
	_bursts.clear()
	_rings.clear()
	_jump = 0.0
	if _loop != null and _loop.stream != null and not _loop.playing:
		_loop.play()

func _game_step(dt: float) -> void:
	if bot != null:
		for ev in bot.update(eng, dt):
			eng.drag(int(ev["player"]), str(ev["phase"]), float(ev["x"]), float(ev["y"]), eng.time)
	eng.step(dt)
	for ev in eng.take_events():
		_on_event(ev)
	if eng.finished and _end_wait < 0.0:
		_end_wait = 0.9
	if _end_wait >= 0.0:
		_end_wait -= dt
		if _end_wait <= 0.0:
			_end_wait = -2.0
			life.scores = [eng.points[0], eng.points[1]]
			life.finish_match(eng.winner)

func _on_event(ev: Dictionary) -> void:
	match str(ev["type"]):
		"launched":
			var p := float(ev["power"])
			Audio.play("penaltyShootout/kickPower" if p > 0.65 else "penaltyShootout/kick", "Gameplay", lerpf(-8.0, -1.0, p), 0.04)
			Save.haptic(18 if p > 0.65 else 8)
			# Release feedback: a ring and the power at the ball's spot.
			var pc := Tok.GREEN.lerp(Tok.GOLD, clampf(p * 2.0, 0.0, 1.0)).lerp(Tok.RED, clampf((p - 0.6) * 2.5, 0.0, 1.0))
			_rings.append({"p": eng.ball_screen(), "age": 0.0, "life": 0.5, "c": pc, "text": "%d%%" % int(round(p * 100.0))})
		"impact":
			var id := str(ev["id"])
			var imp := float(ev["impact"])
			var db := lerpf(-16.0, -2.0, clampf(imp / 22.0, 0.0, 1.0))
			if id == "postL" or id == "postR":
				Audio.play("penaltyShootout/post", "Gameplay", db, 0.03)
				Save.haptic(20 if imp > 6.0 else 0)
			elif id == "bar":
				Audio.play("penaltyShootout/bar", "Gameplay", db, 0.03)
				Save.haptic(20 if imp > 6.0 else 0)
			elif id.begins_with("kp-"):
				Audio.play("penaltyShootout/save", "Gameplay", db + 3.0, 0.04)
				Save.haptic(12)
			elif id.begins_with("net"):
				Audio.play("penaltyShootout/net", "Gameplay", lerpf(-14.0, -3.0, clampf(imp / 14.0, 0.0, 1.0)), 0.05)
			elif id == "ground" and imp > 2.5:
				Audio.play("penaltyShootout/kick", "Gameplay", lerpf(-26.0, -16.0, clampf(imp / 40.0, 0.0, 1.0)), 0.1)
		"resolved":
			var o := str(ev["outcome"])
			_last_outcome = o
			if o == "goal" or o == "target":
				Audio.play("penaltyShootout/goal", "Gameplay", -2.0)
				Save.haptic(45)
				_jump = 1.0
				_confetti(ev["pos"] as Vector3)
				if o == "target":
					_hit_target = _target_at(ev["pos"] as Vector3)
			elif o == "save":
				Audio.play("penaltyShootout/save", "Gameplay", -3.0)
				Save.haptic(25)
			else:
				Audio.play("penaltyShootout/miss", "Gameplay", -5.0)
		"whistle":
			Audio.play("penaltyShootout/whistle", "Gameplay", -4.0)
		"kick_ready":
			_last_outcome = ""
			_hit_target = -1

func _target_at(p: Vector3) -> int:
	var best := -1
	var bp := 0
	for i in eng.targets.size():
		var t: Dictionary = eng.targets[i]
		if Vector2(p.x - float(t["x"]), p.y - float(t["y"])).length() <= float(t["r"]) + PenData.BALL_R * 0.4 and int(t["points"]) > bp:
			bp = int(t["points"])
			best = i
	return best

func _confetti(at: Vector3) -> void:
	if _reduce:
		return
	var n := 70 if _quality == "high" else (40 if _quality == "medium" else 20)
	var sp := PenPhysics.project(clampf(at.x, -3.6, 3.6), clampf(at.y, 0.2, 2.4), minf(at.z, PenData.GOAL_Z))
	var cols: Array[Color] = [Tok.GOLD, Tok.RED, Tok.BLUE, Tok.IVORY, Tok.GREEN]
	for i in n:
		var a := randf() * TAU
		var v := randf_range(40.0, 190.0)
		_bursts.append({"p": Vector2(sp.x, sp.y), "v": Vector2(cos(a) * v, sin(a) * v - 90.0), "life": randf_range(0.8, 1.5), "age": 0.0, "c": cols[randi() % cols.size()], "r": randf_range(1.6, 3.2), "rot": randf() * TAU})

func _game_round_won(_w: int) -> void:
	pass

func _game_stats_line() -> String:
	return eng.stats_line()

func _game_process(delta: float, _a: float) -> void:
	_clock += delta
	_jump = maxf(0.0, _jump - delta * 0.7)
	for i in range(_rings.size() - 1, -1, -1):
		_rings[i]["age"] += delta
		if float(_rings[i]["age"]) > float(_rings[i]["life"]):
			_rings.remove_at(i)
	for i in range(_bursts.size() - 1, -1, -1):
		var b := _bursts[i]
		b["age"] += delta
		b["v"] = (b["v"] as Vector2) + Vector2(0, 260.0) * delta
		b["p"] = (b["p"] as Vector2) + (b["v"] as Vector2) * delta
		if float(b["age"]) > float(b["life"]):
			_bursts.remove_at(i)
	if _loop != null and _loop.stream != null:
		var live := life.state == MatchLifecycle.State.PLAYING or life.state == MatchLifecycle.State.COUNTDOWN
		_loop.volume_db = lerpf(_loop.volume_db, -20.0 + 6.0 * _jump if live else -60.0, 1.0 - exp(-4.0 * delta))
		if live and not _loop.playing:
			_loop.play()
	_view.queue_redraw()

# ---- drawing helpers ----------------------------------------------------------------------------
func _p(x: float, y: float, z: float) -> Vector2:
	var s := PenPhysics.project(x, y, z)
	return Vector2(s.x, s.y)

func _sc(z: float) -> float:
	return PenPhysics.FOCAL / maxf(0.05, z - PenPhysics.CAM_Z)

func _col(key: String) -> Color:
	return Color(str(_stad[key]))

func _set_xf(v: CanvasItem) -> void:
	var sh := Vector2.ZERO
	if eng.shake > 0.0 and not _reduce:
		sh = Vector2(randf_range(-1.0, 1.0), randf_range(-1.0, 1.0)) * eng.shake * 7.0
	if eng.flip:
		_base_xf = Transform2D(PI, Vector2(_s, _s), 0.0, _off + Vector2(PenData.W, PenData.H) * _s + sh)
	else:
		_base_xf = Transform2D(0.0, Vector2(_s, _s), 0.0, _off + sh)
	v.draw_set_transform_matrix(_base_xf)

func _reset_xf(v: CanvasItem) -> void:
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

func _capsule(v: CanvasItem, a: Vector2, b: Vector2, w: float, c: Color) -> void:
	v.draw_line(a, b, c, w)
	v.draw_circle(a, w * 0.5, c)
	v.draw_circle(b, w * 0.5, c)

func _ellipse(v: CanvasItem, c: Vector2, rx: float, ry: float, col: Color) -> void:
	var pts := PackedVector2Array()
	for i in 20:
		var a := TAU * i / 20.0
		pts.append(c + Vector2(cos(a) * rx, sin(a) * ry))
	v.draw_colored_polygon(pts, col)

# ---- main paint -----------------------------------------------------------------------------------
func _paint() -> void:
	var v := _view
	v.draw_rect(Rect2(Vector2.ZERO, _vp), _col("pitch_a"))
	_set_xf(v)
	var ext := _off / _s
	_draw_sky(v, ext)
	_draw_stands(v, ext)
	_draw_pitch(v, ext)
	_draw_goal_back(v)
	if eng.mode == "target":
		_draw_targets(v)
	var bz := eng.ball.p.z
	var drawn_ball := false
	if bz > PenData.GOAL_Z:
		_draw_ball(v)
		drawn_ball = true
	_draw_goal_side(v)
	_draw_goal_frame(v)
	if not drawn_ball and bz > PenData.KEEPER_Z and eng.keeper.active:
		_draw_ball(v)
		drawn_ball = true
	if eng.keeper.active:
		_draw_keeper(v)
	if not drawn_ball:
		_draw_ball(v)
	_draw_guide(v)
	_draw_rings(v)
	_draw_bursts(v)
	if _stad["snow"] and not _reduce:
		_draw_snow(v)
	_reset_xf(v)
	_draw_hud(v)

func _draw_sky(v: CanvasItem, ext: Vector2) -> void:
	var top := -ext.y - 4.0
	var bottom := 190.0
	var cs := PackedColorArray([_col("sky_top"), _col("sky_top"), _col("sky_bottom"), _col("sky_bottom")])
	var pts := PackedVector2Array([Vector2(-ext.x - 4, top), Vector2(PenData.W + ext.x + 4, top), Vector2(PenData.W + ext.x + 4, bottom), Vector2(-ext.x - 4, bottom)])
	v.draw_polygon(pts, cs)
	if bool(_stad["lights"]):
		for k in 30:
			var sx := fposmod(k * 97.3, PenData.W + 40.0) - 20.0
			var sy := fposmod(k * 53.9, 60.0) + 6.0
			v.draw_circle(Vector2(sx, sy), 0.7 + float(k % 3) * 0.3, Color(1, 1, 1, 0.55))

func _draw_stands(v: CanvasItem, ext: Vector2) -> void:
	var bd: Texture2D = _tex["backdrop"]
	var l := -ext.x - 4.0
	var r := PenData.W + ext.x + 4.0
	var bob := -absf(sin(_clock * 12.0)) * _jump * 2.0 if (_quality != "low" and not _reduce) else 0.0
	var sz := bd.get_size()
	# wider screens: stretch the outer columns; taller screens: stretch the top row
	if ext.x > 0.5:
		v.draw_texture_rect_region(bd, Rect2(l, 0.0, -l, 190.0), Rect2(0, 0, 1, sz.y))
		v.draw_texture_rect_region(bd, Rect2(PenData.W, 0.0, r - PenData.W, 190.0), Rect2(sz.x - 1.0, 0, 1, sz.y))
	if ext.y > 0.5:
		v.draw_texture_rect_region(bd, Rect2(0.0, -ext.y - 4.0, PenData.W, ext.y + 4.0), Rect2(0, 0, sz.x, 1))
	v.draw_texture_rect(bd, Rect2(0.0, bob, PenData.W, 190.0), false)
	if _jump > 0.01:
		v.draw_rect(Rect2(l, 0.0, r - l, 190.0), Color(1, 1, 1, _jump * 0.12))

func _draw_pitch(v: CanvasItem, ext: Vector2) -> void:
	var l := -ext.x - 4.0
	var r := PenData.W + ext.x + 4.0
	var bottom := PenData.H + ext.y + 60.0
	var z := 17.0
	var idx := 0
	while z > -3.2:
		var z2 := z - 2.0
		var y1 := _p(0, 0, z).y
		var y2 := minf(_p(0, 0, z2).y, bottom)
		v.draw_rect(Rect2(l, y1 - 0.3, r - l, y2 - y1 + 0.6), _col("pitch_a") if idx % 2 == 0 else _col("pitch_b"))
		z = z2
		idx += 1
	v.draw_texture_rect(_tex["pitch_detail"], Rect2(0.0, 186.0, 360.0, 454.0), false)
	v.draw_texture_rect(_tex["pitch_lines"], Rect2(0.0, 186.0, 360.0, 454.0), false, _col("line"))

func _draw_goal_back(v: CanvasItem) -> void:
	var rect := Rect2(0.0, 90.0, 360.0, 150.0)
	v.draw_texture_rect(_tex["goal_back"], rect, false, _col("net"))
	# net ripples where the ball struck the net (visual only)
	var rip: Texture2D = _tex["net_ripple"]
	for b in eng.bumps:
		var age := float(b["age"])
		var fr := int(age / 0.6 * 8.0)
		if fr > 7:
			continue
		var c := _p(float(b["x"]), float(b["y"]), PenData.GOAL_Z + PenData.NET_DEPTH)
		v.draw_texture_rect_region(rip, Rect2(c - Vector2(39, 39), Vector2(78, 78)), Rect2(fr * 128.0, 0, 128, 128), Color(1, 1, 1, clampf(float(b["strength"]) + 0.3, 0.0, 1.0)))

func _draw_goal_side(v: CanvasItem) -> void:
	v.draw_texture_rect(_tex["goal_side"], Rect2(0.0, 90.0, 360.0, 150.0), false, _col("net"))

func _draw_goal_frame(v: CanvasItem) -> void:
	v.draw_texture_rect(_tex["goal_frame"], Rect2(0.0, 90.0, 360.0, 150.0), false, _col("post"))

func _draw_targets(v: CanvasItem) -> void:
	var gz := PenData.GOAL_Z + 0.02
	for i in eng.targets.size():
		var t: Dictionary = eng.targets[i]
		var c := _p(float(t["x"]), float(t["y"]), gz)
		var r := float(t["r"]) * _sc(gz)
		var pts := int(t["points"])
		var hit := i == _hit_target
		var base := Tok.GOLD if pts == 3 else (Tok.RED if pts == 2 else Tok.BLUE)
		v.draw_circle(c, r, Color(0, 0, 0, 0.35))
		v.draw_circle(c, r * 0.94, Color(Tok.GREEN if hit else base, 0.92))
		v.draw_circle(c, r * 0.68, Color(1, 1, 1, 0.95))
		v.draw_circle(c, r * 0.44, Color(Tok.GREEN if hit else base, 0.95))
		v.draw_circle(c, r * 0.2, Color(1, 1, 1, 0.95))
		v.draw_string(Tok.FONT, c + Vector2(-r, r * 0.38 + r * 1.55), "+%d" % pts, HORIZONTAL_ALIGNMENT_CENTER, r * 2.0, int(maxf(10.0, r * 0.9)), Color(1, 1, 1, 0.9))

## Keeper frame from the engine's own state: 0 ready, 1 step, 2 crouch, 3 stretch, 4 low stretch, 5 celebrate, 6 conceded, 7 hold.
func keeper_frame() -> int:
	var k := eng.keeper
	if k.caught:
		return 7
	if k.celebrate > 0.0:
		return 5
	match k.mode:
		"windup":
			return 2
		"dive":
			return 4 if k.level == 0 else 3
		"lie":
			return 4 if k.level == 0 else 3
		"recover":
			return 3 if k.p < 0.5 else 0
	if eng.phase == "resolve" and _last_outcome == "goal":
		return 6
	return 1 if (sin(k.step) > 0.0 and absf(k.vx) > 0.2) else 0

func _draw_keeper(v: CanvasItem) -> void:
	var k := eng.keeper
	var z := PenData.KEEPER_Z
	var s := _sc(z)
	var sh: Texture2D = _tex["shadow_soft"]
	var sc := _p(k.x, 0, z)
	v.draw_texture_rect(sh, Rect2(sc - Vector2(0.7 * s, 0.17 * s), Vector2(1.4 * s, 0.34 * s)), false, Color(1, 1, 1, 0.8))
	var fr := keeper_frame()
	var pivot := _p(k.x, k.hip_y, z)
	var sx := s / 56.0
	var flip := -1.0 if (fr == 1 and sin(k.step) < 0.0) else 1.0
	var tilt := k.tilt if (fr == 3 or fr == 4) else 0.0
	v.draw_set_transform_matrix(_base_xf * Transform2D(tilt, Vector2(sx * flip, sx), 0.0, pivot))
	v.draw_texture_rect_region(_tex["keeper"], Rect2(-64.0, -84.0, 128.0, 148.0), Rect2(fr * 128.0, 0.0, 128.0, 148.0))
	v.draw_set_transform_matrix(_base_xf)

# ---- ball ------------------------------------------------------------------------------------------
func _draw_ball(v: CanvasItem) -> void:
	var b := eng.ball
	var id := str(eng.ball_ids[eng.shooter])
	var pos := PenPhysics.project(b.p.x, b.p.y, b.p.z)
	var r := PenData.BALL_R * pos.z
	# trail
	if eng.phase == "flight" and eng.trail.size() > 2 and _quality != "low" and b.speed() > 6.0:
		var n := eng.trail.size()
		for i in range(1, n):
			var f := float(i) / n
			var a := _p(eng.trail[i - 1].x, eng.trail[i - 1].y, eng.trail[i - 1].z)
			var c := _p(eng.trail[i].x, eng.trail[i].y, eng.trail[i].z)
			v.draw_line(a, c, Color(1, 1, 1, 0.34 * f), maxf(1.0, r * 1.2 * f))
	# shadow on the ground
	var hgt := clampf(b.p.y / 5.0, 0.0, 0.7)
	var sp := _p(b.p.x, 0.0, b.p.z)
	var sw := r * 2.6 * (1.0 - hgt)
	v.draw_texture_rect(_tex["shadow_soft"], Rect2(sp - Vector2(sw, sw * 0.5) * 0.5, Vector2(sw, sw * 0.5)), false, Color(1, 1, 1, 1.0 - hgt))
	# spinning sprite: 20 pre-rendered frames of rotation about the screen X axis
	var fr := int(fposmod(b.rot.x, TAU) / TAU * 20.0) % 20
	var d := 48.0 * (r * 2.0 / 46.0)
	var c0 := Vector2(pos.x, pos.y)
	v.draw_texture_rect_region(_tex["ball_" + id], Rect2(c0 - Vector2(d, d) * 0.5, Vector2(d, d)), Rect2(fr * 48.0, 0.0, 48.0, 48.0))

## Aim feedback for the human shooter. Everything drawn here comes from the engine's own swipe analysis and solver
## (`aim_preview`), so the line, landing spot, spread and power are what the shot will actually do (before the random aim error,
## which the spread ring shows, and before the keeper).
func _human_shoots() -> bool:
	return mode == "local" or eng.shooter == 0

func _txt_tag(v: CanvasItem, at: Vector2, text: String, col: Color, size: int = 11) -> void:
	v.draw_string_outline(Tok.FONT, at + Vector2(-60, 0), text, HORIZONTAL_ALIGNMENT_CENTER, 120.0, size, 4, Color(0, 0, 0, 0.7))
	v.draw_string(Tok.FONT, at + Vector2(-60, 0), text, HORIZONTAL_ALIGNMENT_CENTER, 120.0, size, col)

func _draw_guide(v: CanvasItem) -> void:
	if eng.phase != "prepare" or eng.finished or not _human_shoots():
		return
	var bs := eng.ball_screen()
	var held: bool = eng.owned[eng.shooter]
	var pv := eng.aim_preview(eng.shooter)
	if not held or not bool(pv["active"]):
		# Ball-pickup feedback: a pulsing ring says where to put the finger.
		var pul := 0.5 + 0.5 * sin(_clock * 4.0)
		v.draw_arc(bs, 26.0 + 3.0 * pul, 0.0, TAU, 28, Color(1, 1, 1, 0.25 + 0.3 * pul), 2.0)
		if not held:
			_txt_tag(v, bs + Vector2(0, 46.0), "SWIPE UP", Color(1, 1, 1, 0.55 + 0.35 * pul), 11)
		else:
			v.draw_arc(bs, 30.0, 0.0, TAU, 28, Color(Tok.GOLD, 0.9), 3.0)
		return
	var pw := float(pv["power"])
	var col := Tok.GREEN.lerp(Tok.GOLD, clampf(pw * 2.0, 0.0, 1.0)).lerp(Tok.RED, clampf((pw - 0.6) * 2.5, 0.0, 1.0))
	# Grabbed ball: solid ring that doubles as the power meter.
	v.draw_arc(bs, 30.0, 0.0, TAU, 28, Color(1, 1, 1, 0.22), 2.0)
	v.draw_arc(bs, 30.0, -PI / 2.0, -PI / 2.0 + TAU * pw, 28, Color(0, 0, 0, 0.55), 6.5)
	v.draw_arc(bs, 30.0, -PI / 2.0, -PI / 2.0 + TAU * pw, 28, col, 4.0)
	if not bool(pv["ready"]):
		# Not a valid shot yet (too short, or not upward): releasing now cancels it.
		var cancel := float(pv["len"]) >= PenData.SW_MIN_LEN
		var msg := "TOO SLOW: RELEASE TO CANCEL" if bool(pv["slow"]) else ("RELEASE TO CANCEL" if cancel else "KEEP SWIPING UP")
		_txt_tag(v, bs + Vector2(0, 46.0), msg, Color(1, 0.55, 0.5, 0.95), 11)
		return
	_txt_tag(v, bs + Vector2(0, -42.0), "%d%%" % int(round(pw * 100.0)), col, 14)
	var spin := float(pv["spin"])
	if absf(spin) > PenData.MAX_SPIN * 0.18:
		_txt_tag(v, bs + Vector2(0, 58.0), "CURVE " + ("RIGHT" if spin < 0.0 else "LEFT"), Color(Tok.GOLD, 0.95), 11)
	if not eng.guide:
		return
	# Real flight line: the integrator's own path to the goal plane, including drag, gravity and curve.
	var path: PackedVector3Array = pv.get("path", PackedVector3Array())
	var n := path.size()
	for i in range(1, n):
		var f := float(i) / n
		var pt := _p(path[i].x, path[i].y, path[i].z)
		var prev := _p(path[i - 1].x, path[i - 1].y, path[i - 1].z)
		v.draw_line(prev, pt, Color(0, 0, 0, 0.35 * (1.0 - f * 0.5)), 3.2)
		v.draw_line(prev, pt, Color(1, 1, 1, 0.8 * (1.0 - f * 0.45)), 1.6)
	# Landing point with the aim-error spread (radius from the engine's own error model at this power).
	var tgt := _p(float(pv["tx"]), float(pv["ty"]), PenData.GOAL_Z)
	var err_r := tan(deg_to_rad(float(pv["err_deg"]))) * (PenData.GOAL_Z - PenData.SPOT_Z)
	var rpx := absf(_p(float(pv["tx"]) + err_r, float(pv["ty"]), PenData.GOAL_Z).x - tgt.x)
	v.draw_arc(tgt, maxf(rpx, 3.0), 0.0, TAU, 28, Color(col, 0.55), 1.4)
	v.draw_arc(tgt, 6.0, 0.0, TAU, 20, Color(0, 0, 0, 0.5), 3.5)
	v.draw_arc(tgt, 6.0, 0.0, TAU, 20, col, 2.0)
	v.draw_circle(tgt, 1.6, col)

func _draw_rings(v: CanvasItem) -> void:
	for r in _rings:
		var f := float(r["age"]) / float(r["life"])
		var c: Color = r["c"]
		v.draw_arc(r["p"], 14.0 + 40.0 * f, 0.0, TAU, 32, Color(c, 1.0 - f), 3.0 * (1.0 - f) + 0.6)
		if r.has("text"):
			_txt_tag(v, (r["p"] as Vector2) + Vector2(0, -30.0 - 26.0 * f), str(r["text"]), Color(c, 1.0 - f * f), 12)

func _draw_bursts(v: CanvasItem) -> void:
	for b in _bursts:
		var f := 1.0 - float(b["age"]) / float(b["life"])
		var c: Color = b["c"]
		var rr := float(b["r"])
		var p: Vector2 = b["p"]
		var a := float(b["rot"]) + float(b["age"]) * 9.0
		v.draw_line(p - Vector2(cos(a), sin(a)) * rr, p + Vector2(cos(a), sin(a)) * rr, Color(c, clampf(f * 1.6, 0.0, 1.0)), rr * 0.9)

func _draw_snow(v: CanvasItem) -> void:
	for f in _flakes:
		var y := fposmod(f.y + _clock * 24.0 * f.z, 660.0) - 10.0
		var x := f.x + sin(_clock * 0.8 + f.y) * 6.0
		v.draw_circle(Vector2(x, y), 0.9 + f.z * 0.5, Color(1, 1, 1, 0.8))

# ---- HUD (screen space) ------------------------------------------------------------------------------
func _role_text(p: int) -> String:
	if eng.finished:
		return ""
	if p == eng.shooter:
		return "SHOOTING"
	return "GOALKEEPER" if eng.keeper.active else "WAITING"

func _pcol(p: int) -> Color:
	return Tok.RED if p == 0 else Tok.BLUE

func _draw_hud(v: CanvasItem) -> void:
	var top_y := maxf(8.0, _off.y - 175.0)
	var cut_y := maxf(top_y, safe.y + 8.0)   # the top player's plate must clear the camera cutout
	var card_h := 150.0
	var cw := _vp.x * 0.5 - 150.0
	if mode == "local":
		_draw_card(v, 0, Rect2(150.0, _vp.y - top_y - card_h, _vp.x - 300.0, card_h), false)
		v.draw_set_transform(Vector2(_vp.x - 150.0, cut_y + card_h), PI, Vector2.ONE)
		_draw_card(v, 1, Rect2(0.0, 0.0, _vp.x - 300.0, card_h), false)
		_reset_xf(v)
	else:
		_draw_card(v, 0, Rect2(150.0, cut_y, cw - 10.0, card_h), false)
		_draw_card(v, 1, Rect2(150.0 + cw + 10.0, cut_y, cw - 10.0, card_h), true)
		_draw_instruction(v, Rect2(40.0, _vp.y - top_y - 120.0, _vp.x - 80.0, 110.0), false)
	if eng.sudden:
		_tag(v, Vector2(_vp.x * 0.5, cut_y + card_h + 26.0), "SUDDEN DEATH", Tok.GOLD, false)
	elif eng.mode == "target":
		_tag(v, Vector2(_vp.x * 0.5, cut_y + card_h + 26.0), "TARGET CHALLENGE", Tok.MUTED, false)
	if mode == "local":
		_draw_instruction(v, Rect2(40.0, _vp.y - top_y - card_h - 130.0, _vp.x - 80.0, 100.0), false)
		v.draw_set_transform(Vector2(_vp.x - 40.0, cut_y + card_h + 130.0), PI, Vector2.ONE)
		_draw_instruction(v, Rect2(0.0, 0.0, _vp.x - 80.0, 100.0), true)
		_reset_xf(v)
	_draw_banner(v)

func _tag(v: CanvasItem, c: Vector2, text: String, col: Color, _rot: bool) -> void:
	var w := 460.0
	ArtLib.rr(v, Rect2(c - Vector2(w / 2.0, 24.0), Vector2(w, 48.0)), Color(Tok.INK_DEEP, 0.85), 22.0, Color(Tok.GOLD, 0.45), 3.0)
	v.draw_string(Tok.FONT, c + Vector2(-w / 2.0, 14.0), text, HORIZONTAL_ALIGNMENT_CENTER, w, 34, col)

func _draw_card(v: CanvasItem, p: int, r: Rect2, right_side: bool) -> void:
	var col := _pcol(p)
	var nm := player_names[p]
	var active := p == eng.shooter and not eng.finished
	ArtLib.rr(v, Rect2(r.position + Vector2(0, 8), r.size), Tok.INK_DEEP, 30.0)
	ArtLib.rr(v, r, col.lightened(0.1) if active else col, 30.0, Tok.GOLD if active else Tok.INK_DEEP, 6.0)
	ArtLib.rr(v, Rect2(r.position + Vector2(8, 6), Vector2(r.size.x - 16, r.size.y * 0.26)), Color(1, 1, 1, 0.16), 18.0)
	ArtLib.rr(v, Rect2(r.position + Vector2(r.size.x - 170.0, 12.0), Vector2(158.0, 104.0)), Tok.INK_DEEP, 28.0)
	ArtLib.rr(v, Rect2(r.position + Vector2(14.0, r.size.y - 46.0), Vector2(r.size.x - 200.0, 34.0)), Color(Tok.INK_DEEP, 0.55), 17.0)
	v.draw_string_outline(Tok.FONT, r.position + Vector2(24.0, 50.0), nm.to_upper(), HORIZONTAL_ALIGNMENT_LEFT, r.size.x * 0.5, 36, 12, Tok.INK_DEEP)
	v.draw_string(Tok.FONT, r.position + Vector2(24.0, 50.0), nm.to_upper(), HORIZONTAL_ALIGNMENT_LEFT, r.size.x * 0.5, 36, Tok.IVORY)
	var role := _role_text(p)
	v.draw_string(Tok.FONT, r.position + Vector2(24.0, 94.0), role, HORIZONTAL_ALIGNMENT_LEFT, r.size.x * 0.55, 28, Tok.GOLD if active else Color(Tok.IVORY, 0.85))
	var big := str(eng.points[p])
	v.draw_string(Tok.FONT, r.position + Vector2(r.size.x - 150.0, 100.0), big, HORIZONTAL_ALIGNMENT_RIGHT, 126.0, 84, Tok.GOLD if active else Tok.IVORY)
	# kick dots
	var total := maxi(eng.attempts, maxi(eng.taken[0], eng.taken[1]))
	var hist: Array[String] = []
	for h in eng.history:
		if int(h["player"]) == p:
			hist.append(str(h["outcome"]))
	var dot := minf(26.0, (r.size.x - 210.0) / maxf(1.0, float(total)))
	var dx := r.position.x + 28.0
	var dy := r.position.y + r.size.y - 26.0
	for i in total:
		var c := Vector2(dx + dot * 0.5 + i * dot, dy)
		var rad := dot * 0.36
		if i < hist.size():
			var good := hist[i] == "goal" or hist[i] == "target"
			v.draw_circle(c, rad, Tok.GREEN if good else Tok.RED)
		else:
			v.draw_arc(c, rad, 0.0, TAU, 14, Color(Tok.MUTED, 0.8), 3.0)
	if right_side:
		pass

func _draw_instruction(v: CanvasItem, r: Rect2, mirrored: bool) -> void:
	if eng.finished or life.state != MatchLifecycle.State.PLAYING:
		return
	var p := 0
	if mode == "local":
		p = 1 if mirrored else 0
	var text := ""
	if eng.phase == "prepare":
		if p == eng.shooter:
			text = "SWIPE UP FROM THE BALL  ·  BEND IT TO CURL"
		elif eng.keeper.active:
			text = "DRAG TO MOVE  ·  FLICK TO DIVE  ·  TAP TO JUMP"
		else:
			text = "WAIT FOR YOUR TURN"
	elif eng.phase == "flight" and p != eng.shooter and eng.keeper.active and eng.keeper.mode == "ready":
		text = "FLICK TO DIVE!"
	if text == "":
		return
	v.draw_string(Tok.FONT, r.position + Vector2(0.0, 62.0), text, HORIZONTAL_ALIGNMENT_CENTER, r.size.x, 36, Color(Tok.IVORY, 0.85))

func _draw_banner(v: CanvasItem) -> void:
	if eng.banner.is_empty():
		return
	var t := float(eng.banner["t"])
	var pop := 1.0 + maxf(0.0, 0.35 - t) * 1.6
	var col := Tok.GOLD if bool(eng.banner["ok"]) else (Color("6EC6FF") if bool(eng.banner["save"]) else Tok.RED)
	var text := str(eng.banner["text"])
	var a := clampf((PenData.RESULT_HOLD - t) * 4.0, 0.0, 1.0)
	var centre := _off + Vector2(PenData.W * 0.5, 292.0) * _s
	var copies: Array[float] = [0.0]
	if mode == "local":
		copies.append(PI)
	for rot in copies:
		var c := centre if rot == 0.0 else _vp - centre
		v.draw_set_transform(c, rot, Vector2(pop, pop))
		var size := 150
		while Tok.FONT.get_string_size(text, HORIZONTAL_ALIGNMENT_CENTER, -1, size).x > _vp.x - 80.0 and size > 60:
			size -= 10
		v.draw_string_outline(Tok.FONT, Vector2(-_vp.x * 0.5, size * 0.34), text, HORIZONTAL_ALIGNMENT_CENTER, _vp.x, size, 28, Color(Tok.INK_DEEP, a))
		v.draw_string(Tok.FONT, Vector2(-_vp.x * 0.5, size * 0.34), text, HORIZONTAL_ALIGNMENT_CENTER, _vp.x, size, Color(col, a))
	_reset_xf(v)
