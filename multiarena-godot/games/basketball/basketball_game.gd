extends GameBase
## Basketball Shoot scene. Simulation: BbEngine (pure, tested). Draws each lane in perspective from behind the ball (court, backboard,
## rim, net, ball), the aim preview, score cards, clock and banners, and turns touches into engine drag events.
## Classic and Moving Hoop use one full-screen lane (turned upside down for player 2 in two-player mode); Time Attack uses two lanes side by side.

var eng: BbEngine
var bot: BbAI
var _lanes_ui: Array[Control] = []
var _bbhud: Control
var _vp := Vector2(1080, 2409)
var _s := 3.0
var _off := Vector2.ZERO
var _quality := "high"
var _reduce := false
var _court: Dictionary
var _bursts: Array[Dictionary] = []
var _clock := 0.0
var _end_wait := -1.0
var _shake := 0.0
var _bt: Dictionary = {}
var _fx: Array[Dictionary] = []     # {lane, kind, t, pos}
var _pass_t: Array[float] = [99.0, 99.0]

func _game_setup() -> void:
	game_id = "basketball"
	sound_pack = "basketballShoot"
	_quality = str(Save.setting("quality"))
	_reduce = bool(Save.setting("reduce_motion"))
	life.points_to_win = 9999
	life.rounds_to_win = 1
	if mode == "ai":
		player_names = [Save.profile_name("You"), "Computer"]
	_new_engine()
	_court = BbData.court(eng.court_id)
	_load_art()
	for i in eng.lanes_n:
		var c := Control.new()
		c.clip_contents = true
		c.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var idx := i
		c.draw.connect(func() -> void: _paint_lane(c, eng.lanes[idx]))
		add_child(c)
		_lanes_ui.append(c)
	_bbhud = Control.new()
	_bbhud.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_bbhud.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_bbhud.draw.connect(_paint_hud)
	add_child(_bbhud)
	_layout()
	get_viewport().size_changed.connect(_layout)
	touch.max_per_player = 1
	touch.touch_began.connect(func(pl: int, _i: int, pos: Vector2) -> void: _finger(pl, "start", pos))
	touch.touch_moved.connect(func(pl: int, _i: int, pos: Vector2, _r: Vector2) -> void: _finger(pl, "move", pos))
	touch.touch_ended.connect(func(pl: int, _i: int, pos: Vector2, _st: Vector2, _h: int, cancelled: bool) -> void:
		if cancelled:
			for l in eng.lanes:
				if l.owner == pl or eng.lanes_n == 1:
					l.rec.clear()
					l.owned = false
		else:
			_finger(pl, "end", pos))

const BA := "res://assets/sprites/basket2/"

func _load_art() -> void:
	var cid := eng.court_id
	for n in ["backdrop", "floor", "board", "pole"]:
		_bt[n] = load("%s%s_%s.png" % [BA, n, cid])
	var rc := "green" if cid == "neon" else "orange"
	for n in ["rim_back", "rim_front", "bracket"]:
		_bt[n] = load("%s%s_%s.png" % [BA, n, rc])
	for n in ["net_idle", "net_sway", "net_pass", "fx_rim_spark", "fx_score_burst", "ball_shadow"]:
		_bt[n] = load("%s%s.png" % [BA, n])
	for id in eng.ball_ids:
		_bt["ball_" + str(id)] = load("%sball_%s.png" % [BA, id])

func _new_engine() -> void:
	var a := Router.args
	var settings := {
		"mode": str(a.get("bbMode", "classic")), "attempts": int(str(a.get("shots", "10"))), "duration": int(str(a.get("seconds", "60"))),
		"positions": str(a.get("spots", "mixed")), "play": mode, "difficulty": difficulty, "ball": str(a.get("ball", "classic")),
		"ball2": str(a.get("ball2", "crimson")), "court": str(a.get("arena", "arena")), "guide": str(a.get("guide", "on")) == "on",
	}
	eng = BbEngine.new(settings, randi())
	bot = BbAI.new(difficulty, randi()) if mode == "ai" else null
	_end_wait = -1.0

func _layout() -> void:
	_vp = get_viewport_rect().size
	_s = minf(_vp.x / BbData.W, _vp.y / BbData.H)
	_off = (_vp - Vector2(BbData.W, BbData.H) * _s) * 0.5
	for i in _lanes_ui.size():
		var c := _lanes_ui[i]
		if eng.lanes_n == 1:
			c.position = Vector2.ZERO
			c.size = _vp
		else:
			var l := eng.lanes[i]
			c.position = Vector2(_off.x + l.x0 * _s, 0.0)
			c.size = Vector2(l.width * _s, _vp.y)
	var zones: Array[Dictionary] = []
	if eng.mode == "timeAttack":
		zones.append({"player": 0, "rect": Rect2(0, 0, _vp.x * 0.5, _vp.y)})
		if mode == "local":
			zones.append({"player": 1, "rect": Rect2(_vp.x * 0.5, 0, _vp.x * 0.5, _vp.y)})
	elif mode == "local":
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

# ---- hooks ----------------------------------------------------------------------------------------
func _game_reset() -> void:
	_new_engine()
	_bursts.clear()

func _game_step(dt: float) -> void:
	if bot != null:
		for ev in bot.update(eng, dt):
			eng.drag(int(ev["player"]), str(ev["phase"]), float(ev["x"]), float(ev["y"]), eng.time)
	eng.step(dt)
	for ev in eng.take_events():
		_on_event(ev)
	if eng.finished and _end_wait < 0.0:
		_end_wait = 0.9
		Audio.play("common/roundWin", "UI", -4.0)
	if _end_wait >= 0.0:
		_end_wait -= dt
		if _end_wait <= 0.0:
			_end_wait = -2.0
			life.scores = [eng.stats[0]["points"], eng.stats[1]["points"]]
			life.finish_match(eng.winner)

func _on_event(ev: Dictionary) -> void:
	match str(ev["type"]):
		"launched":
			var p := float(ev["power"])
			Audio.play("basketballShoot/release", "Gameplay", lerpf(-12.0, -4.0, p), 0.05)
			Save.haptic(8)
		"impact":
			var id := str(ev["id"])
			var imp := float(ev["impact"])
			var v := clampf(imp / 9.0, 0.0, 1.0)
			if id == "rim" or id == "bracket":
				_spark(ev)
				Audio.play("basketballShoot/rim", "Gameplay", lerpf(-16.0, -3.0, v), 0.05)
				Save.haptic(10)
			elif id == "board":
				_spark(ev)
				Audio.play("basketballShoot/backboard", "Gameplay", lerpf(-16.0, -3.0, v), 0.04)
			elif id == "floor" and imp > 1.0:
				Audio.play("basketballShoot/bounce", "Gameplay", lerpf(-22.0, -4.0, v), 0.06)
		"scored":
			Audio.play("basketballShoot/swish" if bool(ev["clean"]) else "basketballShoot/basket", "Gameplay", -3.0, 0.03)
			if bool(ev["arcade"]) and int(ev["combo"]) >= 3:
				Audio.play("basketballShoot/combo", "Gameplay", -6.0)
			Save.haptic(25 if bool(ev["clean"]) else 12)
			_confetti(int(ev["lane"]), bool(ev["clean"]))
			_pass_t[int(ev["lane"]) % 2] = 0.0
			_fx.append({"lane": int(ev["lane"]), "kind": "burst", "t": 0.0, "pos": Vector3.ZERO, "big": bool(ev["clean"])})
		"resolved":
			if not bool(ev["made"]):
				Audio.play("basketballShoot/miss", "Gameplay", -8.0, 0.05)

func _spark(ev: Dictionary) -> void:
	if _quality == "low" or _reduce or not ev.has("pos"):
		return
	_fx.append({"lane": int(ev["lane"]), "kind": "spark", "t": 0.0, "pos": ev["pos"], "big": false})

func _confetti(lane_i: int, big: bool) -> void:
	if _reduce:
		return
	var l := eng.lanes[lane_i]
	var sp := l.view.project(l.hoop_x, BbData.RIM_Y - 0.2, BbData.HOOP_Z)
	var n := (36 if big else 22) if _quality != "low" else 12
	var cols: Array[Color] = [Tok.GOLD, Tok.RED, Tok.BLUE, Tok.IVORY, Tok.GREEN]
	for i in n:
		var a := randf() * TAU
		var v := randf_range(30.0, 150.0)
		_bursts.append({"lane": lane_i, "p": Vector2(sp.x, sp.y), "v": Vector2(cos(a) * v, sin(a) * v - 70.0), "life": randf_range(0.7, 1.3), "age": 0.0, "c": cols[randi() % cols.size()], "r": randf_range(1.4, 2.8), "rot": randf() * TAU})

func _game_round_won(_w: int) -> void:
	pass

func _game_stats_line() -> String:
	return eng.stats_line()

func _game_process(delta: float, _a: float) -> void:
	_clock += delta
	for i in range(_bursts.size() - 1, -1, -1):
		var b := _bursts[i]
		b["age"] += delta
		b["v"] = (b["v"] as Vector2) + Vector2(0, 240.0) * delta
		b["p"] = (b["p"] as Vector2) + (b["v"] as Vector2) * delta
		if float(b["age"]) > float(b["life"]):
			_bursts.remove_at(i)
	for q in 2:
		_pass_t[q] += delta
	for i in range(_fx.size() - 1, -1, -1):
		_fx[i]["t"] += delta
		if float(_fx[i]["t"]) > 0.55:
			_fx.remove_at(i)
	for l in eng.lanes:
		eng.update_preview(l)
	for c in _lanes_ui:
		c.queue_redraw()
	_bbhud.queue_redraw()

# ---- drawing helpers ------------------------------------------------------------------------------
func _col(key: String) -> Color:
	return Color(str(_court[key]))

func _lane_xf(c: Control) -> void:
	if eng.lanes_n == 1:
		if eng.flip:
			c.draw_set_transform(_off + Vector2(BbData.W, BbData.H) * _s, PI, Vector2(_s, _s))
		else:
			c.draw_set_transform(_off, 0.0, Vector2(_s, _s))
	else:
		c.draw_set_transform(Vector2(0.0, _off.y), 0.0, Vector2(_s, _s))

func _wline(c: CanvasItem, v: BbPhysics.LaneView, pts: Array, col: Color, wm: float) -> void:
	var prev := Vector3.ZERO
	var prev_ok := false
	for p in pts:
		var q := p as Vector3
		var ok := v.depth(q.x, q.z) > 0.6
		var s := v.project(q.x, q.y, q.z)
		if ok and prev_ok:
			c.draw_line(Vector2(prev.x, prev.y), Vector2(s.x, s.y), col, maxf(1.0, wm * (prev.z + s.z) * 0.5))
		prev = s
		prev_ok = ok

func _ellipse(c: CanvasItem, ctr: Vector2, rx: float, ry: float, col: Color) -> void:
	var pts := PackedVector2Array()
	for i in 18:
		var a := TAU * i / 18.0
		pts.append(ctr + Vector2(cos(a) * rx, sin(a) * ry))
	c.draw_colored_polygon(pts, col)

func _paint_lane(c: Control, l: BbEngine.Lane) -> void:
	_lane_xf(c)
	var single := eng.lanes_n == 1
	var ext_x := (_off.x / _s + 6.0) if single else 2.0
	var ext_y := _off.y / _s + 6.0
	var v := l.view
	var left := -ext_x
	var right := l.width + ext_x
	var base_y := v.project(l.hoop_x, 0.0, BbData.HOOP_Z + 2.0).y
	var w := l.width
	var srcw := w * 1.5
	var sx := (540.0 - srcw) * 0.5
	var dy := base_y - 580.0
	var bd: Texture2D = _bt["backdrop"]
	var fl: Texture2D = _bt["floor"]
	c.draw_texture_rect_region(bd, Rect2(0.0, dy, w, 600.0), Rect2(sx, 0.0, srcw, 900.0))
	c.draw_texture_rect_region(bd, Rect2(left, -ext_y, right - left, dy + ext_y), Rect2(sx, 0.0, srcw, 1.0))
	c.draw_texture_rect_region(fl, Rect2(0.0, base_y, w, 320.0), Rect2(sx, 0.0, srcw, 480.0))
	if left < 0.0:
		c.draw_texture_rect_region(bd, Rect2(left, dy, -left, 600.0), Rect2(sx, 0.0, 1.0, 900.0))
		c.draw_texture_rect_region(fl, Rect2(left, base_y, -left, 320.0), Rect2(sx, 0.0, 1.0, 480.0))
	if right > w:
		c.draw_texture_rect_region(bd, Rect2(w, dy, right - w, 600.0), Rect2(sx + srcw - 1.0, 0.0, 1.0, 900.0))
		c.draw_texture_rect_region(fl, Rect2(w, base_y, right - w, 320.0), Rect2(sx + srcw - 1.0, 0.0, 1.0, 480.0))
	var floor_end := base_y + 320.0
	if floor_end < BbData.H + ext_y:
		c.draw_texture_rect_region(fl, Rect2(left, floor_end, right - left, BbData.H + ext_y - floor_end + 4.0), Rect2(sx, 479.0, srcw, 1.0))
	_draw_markings(c, l)
	_draw_pole_board(c, l)
	_draw_hoop_and_ball(c, l)
	_draw_preview(c, l)
	_draw_lane_fx(c, l)
	for b in _bursts:
		if int(b["lane"]) != l.index:
			continue
		var f := 1.0 - float(b["age"]) / float(b["life"])
		var p: Vector2 = b["p"]
		var rr := float(b["r"])
		var a := float(b["rot"]) + float(b["age"]) * 9.0
		c.draw_line(p - Vector2(cos(a), sin(a)) * rr, p + Vector2(cos(a), sin(a)) * rr, Color(b["c"] as Color, clampf(f * 1.6, 0.0, 1.0)), rr * 0.9)
	c.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

func _draw_markings(c: Control, l: BbEngine.Lane) -> void:
	var v := l.view
	var lc := Color(_col("line"), 0.85)
	var bz := BbData.HOOP_Z + 1.2
	var hz := BbData.HOOP_Z
	_wline(c, v, [Vector3(-BbData.FLOOR_HALF_W, 0, bz), Vector3(BbData.FLOOR_HALF_W, 0, bz)], lc, 0.08)
	# key
	var key: Array = [Vector3(-2.45, 0, bz), Vector3(-2.45, 0, hz - 4.2), Vector3(2.45, 0, hz - 4.2), Vector3(2.45, 0, bz)]
	_wline(c, v, key, lc, 0.07)
	# free-throw circle (top half)
	var circ: Array = []
	for i in 21:
		var a := PI * i / 20.0
		circ.append(Vector3(cos(a) * 1.8, 0, hz - 4.2 - sin(a) * 1.8))
	_wline(c, v, circ, Color(_col("line"), 0.6), 0.06)
	# three-point line
	var arc: Array = []
	var ang := asin(6.6 / BbData.THREE_PT)
	for i in 41:
		var a2 := -ang + 2.0 * ang * i / 40.0
		arc.append(Vector3(sin(a2) * BbData.THREE_PT, 0, hz - cos(a2) * BbData.THREE_PT))
	var z_end := hz - cos(ang) * BbData.THREE_PT
	_wline(c, v, [Vector3(-6.6, 0, bz)] + [Vector3(-6.6, 0, z_end)] + arc + [Vector3(6.6, 0, z_end), Vector3(6.6, 0, bz)], lc, 0.07)
	# floor edge and a faint plank fan
	var fan := Color(0, 0, 0, 0.07)
	for i in range(-4, 5):
		_wline(c, v, [Vector3(i * 2.0, 0, bz), Vector3(i * 2.0, 0, 0.0)], fan, 0.03)

func _quad(v: BbPhysics.LaneView, pts: Array) -> PackedVector2Array:
	var out := PackedVector2Array()
	for p in pts:
		var s := v.project((p as Vector3).x, (p as Vector3).y, (p as Vector3).z)
		out.append(Vector2(s.x, s.y))
	return out

func _draw_pole_board(c: Control, l: BbEngine.Lane) -> void:
	var v := l.view
	var hx := l.hoop_x
	var bz := BbData.HOOP_Z + BbData.BOARD_OFFSET
	var pb := v.project(hx, 0.0, bz + 0.7)
	var pt := v.project(hx, BbData.BOARD_BOTTOM + 0.2, bz + 0.1)
	var pw := 0.32 * pb.z
	c.draw_texture_rect(_bt["pole"], Rect2(Vector2(pb.x - pw * 0.5, pt.y), Vector2(pw, pb.y - pt.y)), false)
	var bc := v.project(hx, (BbData.BOARD_BOTTOM + BbData.BOARD_TOP) * 0.5, bz)
	var k := bc.z / 200.0
	var bt: Texture2D = _bt["board"]
	c.draw_texture_rect(bt, Rect2(Vector2(bc.x, bc.y) - bt.get_size() * 0.5 * k, bt.get_size() * k), false)

func _ring_points(l: BbEngine.Lane, r: float, y: float, n: int, twist: float = 0.0) -> Array[Vector3]:
	var out: Array[Vector3] = []
	for i in n + 1:
		var a := TAU * i / n + twist
		out.append(Vector3(l.hoop_x + cos(a) * r, y, BbData.HOOP_Z + sin(a) * r))
	return out

func _net_sway(l: BbEngine.Lane, t: float) -> float:
	var s := 0.0
	for b in l.bumps:
		var age := float(b["age"])
		s += float(b["strength"]) * sin(age * 24.0) * exp(-age * 4.0) * 0.07
	return s * t

func _draw_hoop_and_ball(c: Control, l: BbEngine.Lane) -> void:
	var v := l.view
	var b := l.ball
	var rim_c := v.depth(l.hoop_x, BbData.HOOP_Z)
	var in_hoop := b.p.y < BbData.RIM_Y + 0.35 and b.p.y > BbData.RIM_Y - 1.0 and Vector2(b.p.x - l.hoop_x, b.p.z - BbData.HOOP_Z).length() < BbData.RIM_R + 0.05
	var ball_depth := v.depth(b.p.x, b.p.z)
	var ball_behind := ball_depth > rim_c + 0.02
	var bz := BbData.HOOP_Z + BbData.BOARD_OFFSET
	var rc := v.project(l.hoop_x, BbData.RIM_Y, BbData.HOOP_Z)
	var k := rc.z / 200.0
	var ctr := Vector2(rc.x, rc.y)
	var br := v.project(l.hoop_x, BbData.RIM_Y, bz)
	var bt: Texture2D = _bt["bracket"]
	c.draw_texture_rect(bt, Rect2(Vector2(br.x, br.y) - Vector2(32, 28) * k, bt.get_size() * k), false)
	var rb: Texture2D = _bt["rim_back"]
	c.draw_texture_rect(rb, Rect2(ctr - rb.get_size() * 0.5 * k, rb.get_size() * k), false)
	if ball_behind and not in_hoop:
		_draw_ball(c, l)
	if in_hoop:
		_draw_ball(c, l)
	# net: idle lattice, a sway when the ball touched it / the rim, a pass-through frame on a basket
	var net := _bt["net_idle"] as Texture2D
	var src := Rect2(Vector2.ZERO, net.get_size())
	var ntex := net
	if _pass_t[l.index % 2] < 0.27:
		ntex = _bt["net_pass"]
		src = Rect2(minf(7.0, floorf(_pass_t[l.index % 2] * 30.0)) * 112.0, 0.0, 112.0, 112.0)
	else:
		for bm in l.bumps:
			var age := float(bm["age"])
			if age < 0.33 and float(bm["strength"]) > 0.15:
				ntex = _bt["net_sway"]
				src = Rect2(minf(7.0, floorf(age * 24.0)) * 112.0, 0.0, 112.0, 112.0)
	c.draw_texture_rect_region(ntex, Rect2(ctr - Vector2(56, 8) * k, Vector2(112, 112) * k), src, _col("net"))
	var rf: Texture2D = _bt["rim_front"]
	c.draw_texture_rect(rf, Rect2(ctr - rf.get_size() * 0.5 * k, rf.get_size() * k), false)
	if not ball_behind and not in_hoop:
		_draw_ball(c, l)

func _draw_lane_fx(c: Control, l: BbEngine.Lane) -> void:
	for f in _fx:
		if int(f["lane"]) != l.index:
			continue
		var t := float(f["t"])
		if str(f["kind"]) == "spark":
			var p := f["pos"] as Vector3
			var s := l.view.project(p.x, p.y, p.z)
			var fr := mini(7, int(t * 14.0))
			var d := 96.0 * s.z / 200.0 * 1.2
			c.draw_texture_rect_region(_bt["fx_rim_spark"], Rect2(Vector2(s.x, s.y) - Vector2(d, d) * 0.5, Vector2(d, d)), Rect2(fr * 96.0, 0.0, 96.0, 96.0))
		else:
			var rc := l.view.project(l.hoop_x, BbData.RIM_Y, BbData.HOOP_Z)
			var fr2 := mini(11, int(t * 22.0))
			var d2 := 192.0 * rc.z / 200.0 * (1.5 if bool(f["big"]) else 1.0)
			c.draw_texture_rect_region(_bt["fx_score_burst"], Rect2(Vector2(rc.x, rc.y) - Vector2(d2, d2) * 0.5, Vector2(d2, d2)), Rect2(fr2 * 192.0, 0.0, 192.0, 192.0), Color(Tok.GOLD, 0.9))

# ---- ball ----------------------------------------------------------------------------------------
func _draw_ball(c: Control, l: BbEngine.Lane) -> void:
	var b := l.ball
	var id := str(eng.ball_ids[l.owner])
	var s := l.view.project(b.p.x, b.p.y, b.p.z)
	var r := BbData.BALL_R * s.z
	var ctr := Vector2(s.x, s.y)
	if l.phase == "flight" and l.trail.size() > 2 and _quality != "low":
		var n := l.trail.size()
		for i in range(1, n):
			var f := float(i) / n
			var q0 := l.view.project(l.trail[i - 1].x, l.trail[i - 1].y, l.trail[i - 1].z)
			var q1 := l.view.project(l.trail[i].x, l.trail[i].y, l.trail[i].z)
			c.draw_line(Vector2(q0.x, q0.y), Vector2(q1.x, q1.y), Color(1, 1, 1, 0.28 * f), maxf(1.0, r * 1.1 * f))
	var hg := clampf(b.p.y / 5.0, 0.0, 0.7)
	var sh := l.view.project(b.p.x, 0.0, b.p.z)
	var sw := r * 2.6 * (1.0 - hg)
	c.draw_texture_rect(_bt["ball_shadow"], Rect2(Vector2(sh.x, sh.y) - Vector2(sw, sw * 0.375) * 0.5, Vector2(sw, sw * 0.375)), false, Color(1, 1, 1, 1.0 - hg))
	# 24 pre-rendered frames of rotation about the screen X axis (the ball's real spin drives the frame)
	var fr := int(fposmod(b.rot.x, TAU) / TAU * 24.0) % 24
	var d := 96.0 * (r * 2.0 / 92.0)
	c.draw_texture_rect_region(_bt["ball_" + id], Rect2(ctr - Vector2(d, d) * 0.5, Vector2(d, d)), Rect2(fr * 96.0, 0.0, 96.0, 96.0))

func _draw_preview(c: Control, l: BbEngine.Lane) -> void:
	if l.preview.size() < 2 or l.phase != "prepare":
		return
	var n := l.preview.size()
	for i in range(1, n):
		var p := l.preview[i]
		var s := l.view.project(p.x, p.y, p.z)
		c.draw_circle(Vector2(s.x, s.y), maxf(1.2, 0.035 * s.z), Color(1, 1, 1, 0.8 * (1.0 - float(i) / n * 0.6)))

# ---- HUD (screen space) -------------------------------------------------------------------------------
func _pcol(p: int) -> Color:
	return Tok.RED if p == 0 else Tok.BLUE

func _paint_hud() -> void:
	var v := _bbhud
	var top_y := maxf(8.0, _off.y - 175.0)
	var cut_y := maxf(top_y, safe.y + 8.0)   # the top player's plate must clear the camera cutout
	var card_h := 150.0
	if mode == "local" and eng.lanes_n == 1:
		_draw_card(v, 0, Rect2(150.0, _vp.y - top_y - card_h, _vp.x - 300.0, card_h))
		v.draw_set_transform(Vector2(_vp.x - 150.0, cut_y + card_h), PI, Vector2.ONE)
		_draw_card(v, 1, Rect2(0.0, 0.0, _vp.x - 300.0, card_h))
		v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	else:
		var cw := _vp.x * 0.5 - 150.0
		_draw_card(v, 0, Rect2(150.0, cut_y, cw - 10.0, card_h))
		_draw_card(v, 1, Rect2(150.0 + cw + 10.0, cut_y, cw - 10.0, card_h))
	_draw_status(v, cut_y + card_h)
	_draw_banners(v)

func _draw_status(v: CanvasItem, y: float) -> void:
	var text := ""
	var col := Tok.IVORY
	if eng.mode == "timeAttack":
		var secs := int(ceil(eng.clock))
		text = "%d:%02d" % [secs / 60, secs % 60]
		if eng.clock <= 0.0 and eng.sudden:
			text = "SUDDEN DEATH"
			col = Tok.GOLD
		elif eng.clock <= 10.0:
			col = Tok.RED
	else:
		var l := eng.lanes[0]
		var p: Dictionary = l.pos
		var d := BbData.distance(p, l.hoop_x)
		text = "%s  ·  %.1f m%s" % [str(p["label"]).to_upper(), d, "  ·  3 PT" if BbData.is_three(p, l.hoop_x) else ""]
		if eng.sudden:
			text = "EXTRA SHOTS  ·  " + text
			col = Tok.GOLD
	var w := _vp.x - 300.0
	ArtLib.rr(v, Rect2(Vector2(_vp.x * 0.5 - w * 0.5, y + 14.0), Vector2(w, 66.0)), Color(Tok.INK_DEEP, 0.82), 30.0, Color(Tok.GOLD, 0.45), 3.0)
	v.draw_string(Tok.FONT, Vector2(_vp.x * 0.5 - w * 0.5, y + 14.0 + 46.0), text, HORIZONTAL_ALIGNMENT_CENTER, w, 40, col)
	if life.state == MatchLifecycle.State.PLAYING and not eng.finished:
		var hint := "SWIPE UP  ·  LONGER = STRONGER  ·  SLOWER = HIGHER ARC"
		var bl := eng.lanes[0]
		if bl.phase == "prepare" and (eng.lanes_n == 2 or eng.shooter == 0 or mode == "local" or true):
			var by := _vp.y - maxf(8.0, _off.y - 175.0) - 60.0
			if mode == "local" and eng.lanes_n == 1:
				by -= 170.0
			v.draw_string(Tok.FONT, Vector2(40.0, by), hint, HORIZONTAL_ALIGNMENT_CENTER, _vp.x - 80.0, 34, Color(Tok.IVORY, 0.8))

func _draw_card(v: CanvasItem, p: int, r: Rect2) -> void:
	var lit_card := (eng.shooter == p and not eng.finished) if eng.mode != "timeAttack" else eng.lanes[p].combo >= 2
	var pc := _pcol(p)
	ArtLib.rr(v, Rect2(r.position + Vector2(0, 8), r.size), Tok.INK_DEEP, 30.0)
	ArtLib.rr(v, r, pc.lightened(0.1) if lit_card else pc, 30.0, Tok.GOLD if lit_card else Tok.INK_DEEP, 6.0)
	ArtLib.rr(v, Rect2(r.position + Vector2(8, 6), Vector2(r.size.x - 16, r.size.y * 0.26)), Color(1, 1, 1, 0.16), 18.0)
	var plate := Rect2(r.position + Vector2(r.size.x - 170.0, 12.0), Vector2(158.0, 104.0))
	ArtLib.rr(v, plate, Tok.INK_DEEP, 28.0)
	if eng.mode != "timeAttack":
		ArtLib.rr(v, Rect2(r.position + Vector2(14.0, r.size.y - 44.0), Vector2(r.size.x - 200.0, 32.0)), Color(Tok.INK_DEEP, 0.55), 16.0)
	v.draw_string_outline(Tok.FONT, r.position + Vector2(24.0, 50.0), player_names[p].to_upper(), HORIZONTAL_ALIGNMENT_LEFT, r.size.x * 0.55, 34, 12, Tok.INK_DEEP)
	v.draw_string(Tok.FONT, r.position + Vector2(24.0, 50.0), player_names[p].to_upper(), HORIZONTAL_ALIGNMENT_LEFT, r.size.x * 0.55, 34, Tok.IVORY)
	var role := ""
	var active := false
	if eng.mode == "timeAttack":
		var combo := eng.lanes[p].combo
		role = "COMBO x%d" % combo if combo >= 2 else "LANE %d" % (p + 1)
		active = combo >= 2
	else:
		active = eng.shooter == p and not eng.finished
		role = "SHOOTING" if active else "WAITING"
	v.draw_string(Tok.FONT, r.position + Vector2(24.0, 92.0), role, HORIZONTAL_ALIGNMENT_LEFT, r.size.x * 0.55, 27, Tok.GOLD if active else Color(Tok.IVORY, 0.85))
	v.draw_string(Tok.FONT, r.position + Vector2(r.size.x - 150.0, 100.0), str(eng.stats[p]["points"]), HORIZONTAL_ALIGNMENT_RIGHT, 126.0, 84, Tok.GOLD if lit_card else Tok.IVORY)
	if eng.mode != "timeAttack":
		var total := maxi(eng.attempts, eng.stats[p]["shots"])
		var hist: Array[bool] = []
		for h in eng.history:
			if int(h["player"]) == p:
				hist.append(bool(h["made"]))
		var dot := minf(24.0, (r.size.x - 200.0) / maxf(1.0, float(total)))
		for i in total:
			var ctr := Vector2(r.position.x + 28.0 + dot * 0.5 + i * dot, r.position.y + r.size.y - 24.0)
			var rad := dot * 0.34
			if i < hist.size():
				v.draw_circle(ctr, rad, Tok.GREEN if hist[i] else Tok.RED)
			else:
				v.draw_arc(ctr, rad, 0.0, TAU, 12, Color(Tok.MUTED, 0.8), 2.5)
	else:
		var st := eng.stats[p]
		v.draw_string(Tok.FONT, r.position + Vector2(24.0, r.size.y - 18.0), "%d / %d made" % [st["baskets"], st["shots"]], HORIZONTAL_ALIGNMENT_LEFT, r.size.x * 0.6, 26, Color(Tok.IVORY, 0.85))

func _draw_banners(v: CanvasItem) -> void:
	for l in eng.lanes:
		if l.banner.is_empty():
			continue
		var t := float(l.banner["t"])
		var pop := 1.0 + maxf(0.0, 0.3 - t) * 1.6
		var a := clampf((BbData.RESULT_HOLD - t) * 4.0, 0.0, 1.0)
		var col := Tok.GOLD if bool(l.banner["ok"]) else Tok.RED
		var text := str(l.banner["text"])
		var centre := _off + Vector2(l.x0 + l.width * 0.5, 230.0) * _s
		var width := l.width * _s
		var size := 120 if eng.lanes_n == 1 else 72
		while Tok.FONT.get_string_size(text, HORIZONTAL_ALIGNMENT_CENTER, -1, size).x > width - 30.0 and size > 36:
			size -= 6
		var copies: Array[float] = [0.0]
		if mode == "local" and eng.lanes_n == 1:
			copies.append(PI)
		for rot in copies:
			var cc := centre if rot == 0.0 else _vp - centre
			v.draw_set_transform(cc, rot, Vector2(pop, pop))
			v.draw_string_outline(Tok.FONT, Vector2(-width * 0.5, size * 0.34), text, HORIZONTAL_ALIGNMENT_CENTER, width, size, 24, Color(Tok.INK_DEEP, a))
			v.draw_string(Tok.FONT, Vector2(-width * 0.5, size * 0.34), text, HORIZONTAL_ALIGNMENT_CENTER, width, size, Color(col, a))
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
