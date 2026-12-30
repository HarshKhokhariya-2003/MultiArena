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
var _crowd: Array[Vector4] = []        # x, y, colour index, phase
var _crowd_cols: Array[Color] = []
var _bursts: Array[Dictionary] = []
var _jump := 0.0
var _clock := 0.0
var _hit_target := -1
var _end_wait := -1.0
var _loop: AudioStreamPlayer
var _flakes: Array[Vector3] = []
var _icosa: Array[Vector3] = []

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
	_build_crowd()
	var phi := (1.0 + sqrt(5.0)) / 2.0
	for a: float in [-1.0, 1.0]:
		for b: float in [-phi, phi]:
			_icosa.append(Vector3(0, a, b).normalized())
			_icosa.append(Vector3(a, b, 0).normalized())
			_icosa.append(Vector3(b, 0, a).normalized())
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

func _build_crowd() -> void:
	_crowd.clear()
	_crowd_cols.clear()
	for c in _stad["crowd"]:
		_crowd_cols.append(Color(str(c)))
	var rs := RandomNumberGenerator.new()
	rs.seed = 4242
	var step := 9.0 if _quality == "high" else (11.0 if _quality == "medium" else 14.0)
	var y := 74.0
	var row := 0
	while y < 172.0:
		var x := -24.0 + (step * 0.5 if row % 2 == 1 else 0.0)
		while x < 384.0:
			_crowd.append(Vector4(x + rs.randf_range(-1.5, 1.5), y + rs.randf_range(-1.0, 1.0), float(rs.randi() % _crowd_cols.size()), rs.randf() * TAU))
			x += step
		y += step * 0.78
		row += 1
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
		v.draw_set_transform(_off + Vector2(PenData.W, PenData.H) * _s + sh, PI, Vector2(_s, _s))
	else:
		v.draw_set_transform(_off + sh, 0.0, Vector2(_s, _s))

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
	_draw_goal_frame(v)
	if not drawn_ball and bz > PenData.KEEPER_Z and eng.keeper.active:
		_draw_ball(v)
		drawn_ball = true
	if eng.keeper.active:
		_draw_keeper(v)
	if not drawn_ball:
		_draw_ball(v)
	_draw_guide(v)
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
	var l := -ext.x - 4.0
	var r := PenData.W + ext.x + 4.0
	var deco := str(_stad["deco"])
	if deco == "dunes":
		var dune := Color(_col("stand_light"), 0.8)
		var pts := PackedVector2Array([Vector2(l, 150)])
		for i in 13:
			pts.append(Vector2(l + (r - l) * i / 12.0, 86.0 + sin(i * 0.9) * 12.0 + (i % 3) * 5.0))
		pts.append(Vector2(r, 150))
		v.draw_colored_polygon(pts, dune)
	var wall := Rect2(l, 62.0, r - l, 126.0)
	v.draw_rect(wall, _col("stand"))
	v.draw_rect(Rect2(l, 62.0, r - l, 10.0), _col("stand_light"))
	if deco == "graffiti":
		var gcols: Array[Color] = [Color("FF8A3D"), Color("39FF88"), Color("FF3DA1"), Color("6EC6FF")]
		for k in 9:
			var gx := 16.0 + k * 42.0
			var gc := gcols[k % 4]
			_capsule(v, Vector2(gx, 84 + (k % 3) * 14), Vector2(gx + 26, 74 + (k % 2) * 30), 7.0, Color(gc, 0.85))
	var bob := _jump * 6.0
	var ph := _clock * 6.0
	var animate := _quality != "low" and not _reduce
	for c in _crowd:
		var yy := c.y
		if animate and _jump > 0.01:
			yy -= absf(sin(ph + c.w)) * bob
		elif animate:
			yy += sin(_clock * 1.4 + c.w) * 0.5
		var col := _crowd_cols[int(c.z)]
		v.draw_rect(Rect2(c.x - 2.2, yy - 2.6, 4.4, 5.2), col)
		v.draw_circle(Vector2(c.x, yy - 4.0), 1.9, Color("F2C29B"))
	# advertising boards along the goal end
	var ad_y := 174.0
	v.draw_rect(Rect2(l, ad_y, r - l, 13.0), Color("11151F"))
	var adc: Array[Color] = [Tok.RED, Tok.GOLD, Tok.BLUE, Tok.GREEN, Tok.IVORY]
	var x := l + 4.0
	var i := 0
	while x < r:
		v.draw_rect(Rect2(x, ad_y + 2.0, 40.0, 9.0), Color(adc[i % adc.size()], 0.85))
		x += 46.0
		i += 1
	if bool(_stad["lights"]):
		for sx: float in [26.0, PenData.W - 26.0]:
			v.draw_rect(Rect2(sx - 2.0, 20.0, 4.0, 150.0), Color("0B0E1C"))
			for k in 3:
				for m in 2:
					var lp := Vector2(sx - 7.0 + m * 14.0, 22.0 + k * 8.0)
					v.draw_circle(lp, 5.0, Color(1, 0.97, 0.8, 0.28))
					v.draw_circle(lp, 2.6, Color(1, 0.98, 0.86))
	if deco == "snowfall" or bool(_stad["snow"]):
		v.draw_rect(Rect2(l, 62.0, r - l, 4.0), Color(1, 1, 1, 0.9))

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
	var lc := _col("line")
	var s11 := _sc(PenData.GOAL_Z)
	# goal line and six-yard box
	var gy := _p(0, 0, PenData.GOAL_Z).y
	v.draw_line(Vector2(l, gy), Vector2(r, gy), lc, 0.13 * s11)
	var by := _p(0, 0, 5.5).y
	var s55 := _sc(5.5)
	v.draw_line(Vector2(_p(-9.16, 0, 5.5).x, by), Vector2(_p(9.16, 0, 5.5).x, by), lc, 0.12 * s55)
	v.draw_line(_p(-9.16, 0, 5.5), _p(-9.16, 0, PenData.GOAL_Z), lc, 0.12 * s55)
	v.draw_line(_p(9.16, 0, 5.5), _p(9.16, 0, PenData.GOAL_Z), lc, 0.12 * s55)
	# penalty spot
	var sp := _p(0, 0, 0)
	_ellipse(v, sp, 0.13 * _sc(0.0), 0.13 * _sc(0.0) * 0.55, lc)
	if str(_stad["deco"]) == "graffiti":
		for k in 6:
			v.draw_line(Vector2(l, _p(0, 0, 14 - k * 3.0).y), Vector2(r, _p(0, 0, 14 - k * 3.0).y), Color(0, 0, 0, 0.06), 2.0)

func _net_point(x: float, y: float, z: float) -> Vector2:
	var dz := 0.0
	for b in eng.bumps:
		var d2 := (x - float(b["x"])) * (x - float(b["x"])) + (y - float(b["y"])) * (y - float(b["y"]))
		var age := float(b["age"])
		dz += float(b["strength"]) * exp(-d2 / 1.1) * sin(age * 20.0) * exp(-age * 4.5) * 0.55
	return _p(x, y, z + dz)

func _draw_goal_back(v: CanvasItem) -> void:
	var gz := PenData.GOAL_Z + PenData.NET_DEPTH
	var hw := PenData.HALF_GOAL
	var h := PenData.GOAL_H
	var nc := _col("net")
	var back := PackedVector2Array([_p(-hw, 0, gz), _p(hw, 0, gz), _p(hw, h, gz), _p(-hw, h, gz)])
	v.draw_colored_polygon(back, Color(0, 0, 0, 0.30))
	var cols := 20
	var rows := 8
	var lines := PackedVector2Array()
	var grid: Array[PackedVector2Array] = []
	for j in rows + 1:
		var rowp := PackedVector2Array()
		for i in cols + 1:
			rowp.append(_net_point(-hw + 2.0 * hw * i / cols, h * j / rows, gz))
		grid.append(rowp)
	for j in rows + 1:
		for i in cols:
			lines.append(grid[j][i])
			lines.append(grid[j][i + 1])
	for j in rows:
		for i in cols + 1:
			lines.append(grid[j][i])
			lines.append(grid[j + 1][i])
	v.draw_multiline(lines, Color(nc, 0.5), 1.0)
	# side and roof nets
	var side := PackedVector2Array()
	for k in 5:
		var yy := h * k / 4.0
		side.append(_p(-hw, yy, PenData.GOAL_Z))
		side.append(_p(-hw, yy, gz))
		side.append(_p(hw, yy, PenData.GOAL_Z))
		side.append(_p(hw, yy, gz))
	for k in 5:
		var zz := PenData.GOAL_Z + PenData.NET_DEPTH * k / 4.0
		side.append(_p(-hw, 0, zz))
		side.append(_p(-hw, h, zz))
		side.append(_p(hw, 0, zz))
		side.append(_p(hw, h, zz))
		side.append(_p(-hw, h, zz))
		side.append(_p(hw, h, zz))
	v.draw_multiline(side, Color(nc, 0.28), 1.0)

func _draw_goal_frame(v: CanvasItem) -> void:
	var pc := _col("post")
	var gz := PenData.GOAL_Z
	var hw := PenData.HALF_GOAL + PenData.POST_R
	var h := PenData.GOAL_H + PenData.POST_R
	var w := 0.12 * _sc(gz)
	# rear supports
	var back := Color(pc, 0.55)
	v.draw_line(_p(-hw, h, gz), _p(-hw, 0.0, gz + PenData.NET_DEPTH), back, w * 0.45)
	v.draw_line(_p(hw, h, gz), _p(hw, 0.0, gz + PenData.NET_DEPTH), back, w * 0.45)
	_capsule(v, _p(-hw, 0, gz), _p(-hw, h, gz), w, pc)
	_capsule(v, _p(hw, 0, gz), _p(hw, h, gz), w, pc)
	_capsule(v, _p(-hw, h, gz), _p(hw, h, gz), w, pc)
	# a thin dark edge so the white frame reads against bright stands
	v.draw_line(_p(-hw, h, gz) + Vector2(0, w * 0.55), _p(hw, h, gz) + Vector2(0, w * 0.55), Color(0, 0, 0, 0.18), 1.0)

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

func _draw_keeper(v: CanvasItem) -> void:
	var k := eng.keeper
	var z := PenData.KEEPER_Z
	var s := _sc(z)
	var jersey := Color(str(_kit["jersey"]))
	var shorts := Color(str(_kit["shorts"]))
	var gloves := Color(str(_kit["gloves"]))
	var skin := Color(str(_kit["skin"]))
	var hair := Color(str(_kit["hair"]))
	var trim := Color(str(_kit["trim"]))
	# ground shadow
	_ellipse(v, _p(k.x, 0, z), 0.55 * s, 0.07 * s, Color(0, 0, 0, 0.28))
	var swing := sin(k.step) * 0.1 if k.mode == "ready" else 0.0
	for leg in [k.leg_l, k.leg_r]:
		var side := -1.0 if leg == k.leg_l else 1.0
		var a := Vector2(leg.a.x, leg.a.y)
		var b := Vector2(leg.b.x + swing * side, leg.b.y + (absf(swing) * 0.3 if side * swing > 0.0 else 0.0))
		var mid := a.lerp(b, 0.45)
		_capsule(v, _p(a.x, a.y, z), _p(mid.x, mid.y, z), 0.25 * s, shorts)
		_capsule(v, _p(mid.x, mid.y, z), _p(b.x, b.y, z), 0.17 * s, trim)
		var foot := _p(b.x, b.y, z)
		v.draw_circle(foot + Vector2(side * 0.04 * s, 0.03 * s), 0.12 * s, Color("11151F"))
	var hip := Vector2(k.torso.a.x, k.torso.a.y)
	var sh := Vector2(k.torso.b.x, k.torso.b.y)
	_capsule(v, _p(hip.x, hip.y, z), _p(sh.x, sh.y, z), 0.46 * s, jersey)
	v.draw_line(_p(hip.x, hip.y, z), _p(sh.x, sh.y, z), Color(trim, 0.9), 0.07 * s)
	for arm in [k.arm_l, k.arm_r]:
		var a2 := Vector2(arm.a.x, arm.a.y)
		var b2 := Vector2(arm.b.x, arm.b.y)
		_capsule(v, _p(a2.x, a2.y, z), _p(b2.x, b2.y, z), 0.2 * s, jersey)
		var hp := _p(b2.x, b2.y, z)
		v.draw_circle(hp, 0.15 * s, gloves)
		v.draw_arc(hp, 0.15 * s, 0.0, TAU, 14, Color(0, 0, 0, 0.25), 1.2)
	var hd := Vector2(k.head.a.x, k.head.a.y)
	var hc := _p(hd.x, hd.y, z)
	v.draw_circle(hc, 0.145 * s, skin)
	var up := Vector2(sin(k.tilt), -cos(k.tilt))
	v.draw_arc(hc, 0.14 * s, up.angle() - 1.35, up.angle() + 1.35, 12, hair, 0.09 * s)
	var perp := Vector2(-up.y, up.x)
	v.draw_circle(hc + perp * 0.05 * s - up * 0.01 * s, 0.014 * s, Color("11151F"))
	v.draw_circle(hc - perp * 0.05 * s - up * 0.01 * s, 0.014 * s, Color("11151F"))

# ---- ball ------------------------------------------------------------------------------------------
func _draw_ball(v: CanvasItem) -> void:
	var b := eng.ball
	var design := PenData.ball(eng.ball_ids[eng.shooter])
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
	_ellipse(v, _p(b.p.x, 0.0, b.p.z), r * (1.0 - hgt), r * (1.0 - hgt) * 0.4, Color(0, 0, 0, 0.32 * (1.0 - hgt)))
	var c0 := Vector2(pos.x, pos.y)
	var prim := Color(str(design["primary"]))
	var sec := Color(str(design["secondary"]))
	var acc := Color(str(design["accent"]))
	v.draw_circle(c0, r, prim)
	_ball_pattern(v, c0, r, str(design["pattern"]), prim, sec, acc, Basis.from_euler(b.rot))
	# shading
	v.draw_arc(c0, r * 0.78, 0.25, 2.9, 16, Color(0, 0, 0, 0.16), r * 0.45)
	_ellipse(v, c0 + Vector2(-r * 0.32, -r * 0.38), r * 0.2, r * 0.13, Color(1, 1, 1, 0.5))
	v.draw_arc(c0, r, 0.0, TAU, 28, Color(0, 0, 0, 0.55), maxf(1.0, r * 0.09))

func _ball_patch(v: CanvasItem, c0: Vector2, r: float, dir: Vector3, ang: float, n: int, col: Color, bs: Basis, star: bool = false) -> void:
	var d := bs * dir
	if d.z > 0.28:
		return
	var t1 := dir.cross(Vector3.UP if absf(dir.y) < 0.9 else Vector3.RIGHT).normalized()
	var t2 := dir.cross(t1)
	var pts := PackedVector2Array()
	for k in n:
		var a := TAU * k / n
		var rad := ang * (0.5 if (star and k % 2 == 1) else 1.0)
		var p := dir * cos(rad) + (t1 * cos(a) + t2 * sin(a)) * sin(rad)
		var q := bs * p
		pts.append(c0 + Vector2(q.x, -q.y) * r)
	if Geometry2D.triangulate_polygon(pts).size() >= 3:
		v.draw_colored_polygon(pts, col)

func _ball_ring(v: CanvasItem, c0: Vector2, r: float, axis: Vector3, off: float, col: Color, w: float, bs: Basis) -> void:
	var t1 := axis.cross(Vector3.UP if absf(axis.y) < 0.9 else Vector3.RIGHT).normalized()
	var t2 := axis.cross(t1)
	var rr := sqrt(maxf(0.0, 1.0 - off * off))
	var prev := Vector2.ZERO
	var prev_ok := false
	for k in 25:
		var a := TAU * k / 24.0
		var p := axis * off + (t1 * cos(a) + t2 * sin(a)) * rr
		var q := bs * p
		var sp := c0 + Vector2(q.x, -q.y) * r
		var ok := q.z < 0.05
		if ok and prev_ok:
			v.draw_line(prev, sp, col, w)
		prev = sp
		prev_ok = ok

func _ball_pattern(v: CanvasItem, c0: Vector2, r: float, kind: String, prim: Color, sec: Color, acc: Color, bs: Basis) -> void:
	var w := maxf(1.0, r * 0.12)
	match kind:
		"classic":
			for d in _icosa:
				_ball_patch(v, c0, r, d, 0.4, 5, sec, bs)
		"stripes":
			for off: float in [-0.5, 0.0, 0.5]:
				_ball_ring(v, c0, r, Vector3.UP, off, sec, w * 1.8, bs)
			_ball_ring(v, c0, r, Vector3.UP, 0.8, acc, w, bs)
		"waves":
			for off: float in [-0.45, -0.15, 0.15, 0.45]:
				_ball_ring(v, c0, r, Vector3.RIGHT, off, sec if off < 0.0 else acc, w * 1.2, bs)
		"star":
			for d in _icosa:
				_ball_patch(v, c0, r, d, 0.46, 10, sec, bs, true)
			_ball_patch(v, c0, r, Vector3(0, 0, -1), 0.5, 10, acc, bs, true)
		"neon":
			for ax: Vector3 in [Vector3.UP, Vector3.RIGHT, Vector3.BACK]:
				_ball_ring(v, c0, r, ax, 0.0, sec, w, bs)
			for d in _icosa:
				_ball_patch(v, c0, r, d, 0.2, 6, acc, bs)
		"street":
			for d: Vector3 in [Vector3.UP, Vector3.DOWN, Vector3.LEFT, Vector3.RIGHT, Vector3.FORWARD, Vector3.BACK]:
				_ball_patch(v, c0, r, d, 0.62, 6, sec, bs)
			for d in _icosa:
				_ball_patch(v, c0, r, d, 0.14, 5, acc, bs)
		"galaxy":
			for i in _icosa.size():
				_ball_patch(v, c0, r, _icosa[i], 0.2, 8, acc if i % 2 == 0 else sec, bs, true)
		"frost":
			for d in _icosa:
				_ball_patch(v, c0, r, d, 0.46, 6, sec, bs)
			for d in _icosa:
				_ball_patch(v, c0, r, d, 0.2, 6, acc, bs)
	_ball_ring(v, c0, r, Vector3.BACK, 0.0, Color(0, 0, 0, 0.12), 1.0, bs)

# ---- guide, effects --------------------------------------------------------------------------------
func _draw_guide(v: CanvasItem) -> void:
	if not eng.guide or eng.phase != "prepare":
		return
	var pv := eng.aim_preview(eng.shooter)
	if not bool(pv["active"]):
		return
	var tgt := _p(float(pv["tx"]), float(pv["ty"]), PenData.GOAL_Z)
	var bs := eng.ball_screen()
	var pw := float(pv["power"])
	var n := 14
	for i in range(1, n):
		var f := float(i) / n
		v.draw_circle(bs.lerp(tgt, f), 1.6, Color(1, 1, 1, 0.65 * (1.0 - f * 0.5)))
	var col := Tok.GREEN.lerp(Tok.GOLD, clampf(pw * 2.0, 0.0, 1.0)).lerp(Tok.RED, clampf((pw - 0.6) * 2.5, 0.0, 1.0))
	v.draw_arc(tgt, 9.0, 0.0, TAU, 20, Color(0, 0, 0, 0.5), 3.5)
	v.draw_arc(tgt, 9.0, 0.0, TAU, 20, col, 2.0)
	v.draw_circle(tgt, 1.6, col)
	# power ring around the ball
	v.draw_arc(bs, 30.0, -PI / 2.0, -PI / 2.0 + TAU * pw, 24, Color(0, 0, 0, 0.5), 5.5)
	v.draw_arc(bs, 30.0, -PI / 2.0, -PI / 2.0 + TAU * pw, 24, col, 3.5)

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
	var card_h := 150.0
	var cw := _vp.x * 0.5 - 150.0
	if mode == "local":
		_draw_card(v, 0, Rect2(150.0, _vp.y - top_y - card_h, _vp.x - 300.0, card_h), false)
		v.draw_set_transform(Vector2(_vp.x - 150.0, top_y + card_h), PI, Vector2.ONE)
		_draw_card(v, 1, Rect2(0.0, 0.0, _vp.x - 300.0, card_h), false)
		_reset_xf(v)
	else:
		_draw_card(v, 0, Rect2(150.0, top_y, cw - 10.0, card_h), false)
		_draw_card(v, 1, Rect2(150.0 + cw + 10.0, top_y, cw - 10.0, card_h), true)
		_draw_instruction(v, Rect2(40.0, _vp.y - top_y - 120.0, _vp.x - 80.0, 110.0), false)
	if eng.sudden:
		_tag(v, Vector2(_vp.x * 0.5, top_y + card_h + 26.0), "SUDDEN DEATH", Tok.GOLD, false)
	elif eng.mode == "target":
		_tag(v, Vector2(_vp.x * 0.5, top_y + card_h + 26.0), "TARGET CHALLENGE", Tok.MUTED, false)
	if mode == "local":
		_draw_instruction(v, Rect2(40.0, _vp.y - top_y - card_h - 130.0, _vp.x - 80.0, 100.0), false)
		v.draw_set_transform(Vector2(_vp.x - 40.0, top_y + card_h + 130.0), PI, Vector2.ONE)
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
