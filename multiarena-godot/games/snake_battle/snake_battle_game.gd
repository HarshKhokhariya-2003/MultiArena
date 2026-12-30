extends GameBase
## Snake Battle scene. Simulation: SnakeEngine (pure, tested). Draws the arena, smooth patterned snakes with expressive heads,
## fruit, power-ups and effects; reads a floating stick plus a Boost button per player; reports rounds to the lifecycle.
## Touch zone ids: 0/1 = P1/P2 stick, 2/3 = P1/P2 Boost.

const ART := 1.18   # snakes are drawn a little thicker than their collision radius so the details read on a phone

var eng: SnakeEngine
var bot: SnakeAI
var _view: Control
var _org := Vector2.ZERO
var _s := 3.0
var _vp := Vector2(1080, 1920)
var _sticks: Array[StickInput] = [StickInput.new(150.0, 0.1), StickInput.new(150.0, 0.1)]
var _stick_vis: Array[Dictionary] = [{}, {}]
var _stick_home: Array[Vector2] = [Vector2.ZERO, Vector2.ZERO]
var _boost_btn: Array[Vector2] = [Vector2.ZERO, Vector2.ZERO]
var _boost_down: Array[bool] = [false, false]
var _sparks: Array[Dictionary] = []
var _pops: Array[Dictionary] = []
var _shake := 0.0
var _banner := ""
var _banner_t := 0.0
var _result_sent := false
var _quality := "high"
var _reduce := false
var _clock := 0.0
var _skins: Array[String] = [SnakeData.DEFAULT_SKIN_P1, SnakeData.DEFAULT_SKIN_P2]
var _arena: Dictionary
var _decor: Array[Vector3] = []
var _trail_t := [0.0, 0.0]
var _last_boost_snd := -9.0
var _off := Vector2.ZERO

func _game_setup() -> void:
	game_id = "snakeBattle"
	sound_pack = "snakeBattle"
	_quality = str(Save.setting("quality"))
	_reduce = bool(Save.setting("reduce_motion"))
	life.points_to_win = 1
	_skins[0] = str(Router.args.get("skin", SnakeData.DEFAULT_SKIN_P1))
	var s2 := str(Router.args.get("skin2", ""))
	if s2 == "" or mode == "ai" or s2 == _skins[0] and mode == "ai":
		var pool: Array[String] = []
		for k in SnakeData.SKINS:
			if k["id"] != _skins[0]:
				pool.append(str(k["id"]))
		s2 = pool[randi() % pool.size()]
	_skins[1] = s2
	var arena_id := str(Router.args.get("arena", "garden"))
	_arena = SnakeData.arena(arena_id)
	eng = SnakeEngine.new(_skins[0], _skins[1], arena_id, str(Router.args.get("snakeMode", "classic")), randi())
	if mode == "ai":
		bot = SnakeAI.new(difficulty, randi(), 1)
		player_names = [Save.profile_name("You"), "Computer"]
	else:
		player_names = ["Red", "Blue"]
	var rs := RandomNumberGenerator.new()
	rs.seed = 11
	for i in 120:
		_decor.append(Vector3(rs.randf(), rs.randf(), rs.randf()))
	add_child(Backdrop.new())
	_view = Control.new()
	_view.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_view.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_view.draw.connect(_paint)
	add_child(_view)
	_layout()
	get_viewport().size_changed.connect(_layout)
	touch.max_per_player = 1
	touch.touch_began.connect(_on_began)
	touch.touch_moved.connect(_on_moved)
	touch.touch_ended.connect(_on_ended)

func _layout() -> void:
	_vp = get_viewport_rect().size
	_s = _vp.x * 0.94 / SnakeData.FIELD.size.x
	var cy := _vp.y * (0.40 if mode == "ai" else 0.5)
	_org = Vector2(_vp.x * 0.5, cy) - SnakeData.FIELD.get_center() * _s
	countdown_offset = Vector2(0.0, cy - _vp.y * 0.5 - 120.0)
	var half_h := SnakeData.FIELD.size.y * 0.5 * _s + 14.0 * _s * 0.6
	var bottom := cy + half_h
	var chip_h := 170.0
	var y0 := bottom + 215.0
	var h := _vp.y - y0
	var by := y0 + h * 0.5
	var zones: Array[Dictionary] = []
	zones.append({"player": 2, "rect": Rect2(_vp.x * 0.55, y0, _vp.x * 0.45, h)})
	zones.append({"player": 0, "rect": Rect2(0.0, y0, _vp.x * 0.55, h)})
	_stick_home[0] = Vector2(_vp.x * 0.24, by)
	_boost_btn[0] = Vector2(_vp.x * 0.78, by)
	if mode == "local":
		var top := cy - half_h
		var th := top - 215.0
		var tby := th * 0.55
		zones.append({"player": 3, "rect": Rect2(0.0, 0.0, _vp.x * 0.45, th)})
		zones.append({"player": 1, "rect": Rect2(_vp.x * 0.45, 0.0, _vp.x * 0.55, th)})
		_stick_home[1] = Vector2(_vp.x * 0.76, tby)
		_boost_btn[1] = Vector2(_vp.x * 0.22, tby)
	touch.set_zones(zones)

func _on_began(p: int, _i: int, pos: Vector2) -> void:
	if p < 2:
		_sticks[p].begin(pos)
		_stick_vis[p] = {"center": pos, "pos": pos}
	else:
		eng.set_boost(p - 2, true)
		_boost_down[p - 2] = true

func _on_moved(p: int, _i: int, pos: Vector2, _r: Vector2) -> void:
	if p < 2:
		_sticks[p].move(pos)
		_push_stick(p)
		var c: Vector2 = _stick_vis[p]["center"]
		_stick_vis[p]["pos"] = c + (pos - c).limit_length(_sticks[p].radius)

func _push_stick(p: int) -> void:
	var v: Vector2 = _sticks[p].value
	# the top player sees the arena turned round, so their stick is turned round too
	eng.set_stick(p, -v if (p == 1 and mode == "local") else v)

func _on_ended(p: int, _i: int, _pos: Vector2, _st: Vector2, _h: int, _c: bool) -> void:
	if p < 2:
		_sticks[p].end()
		eng.set_stick(p, Vector2.ZERO)
		_stick_vis[p] = {}
	else:
		eng.set_boost(p - 2, false)
		_boost_down[p - 2] = false

func _game_reset() -> void:
	eng.reset_round()
	if bot != null:
		bot.reset()
	_result_sent = false
	_sparks.clear()
	_pops.clear()
	_banner = ""
	_shake = 0.0
	for i in 2:
		_sticks[i].end()
		_stick_vis[i] = {}
		_boost_down[i] = false

func _game_step(dt: float) -> void:
	if bot != null:
		var c := bot.update(eng, dt)
		eng.set_stick(1, c["stick"])
		eng.set_boost(1, c["boost"])
	eng.step(dt)
	for ev in eng.take_events():
		_on_event(ev)
	if eng.sudden_death and _banner == "" and eng.resolution.is_empty():
		_banner = "OVERTIME!"
		_banner_t = 1.6
	if not eng.resolution.is_empty() and _banner == "":
		var r := str(eng.resolution["reason"])
		_banner = "DOUBLE CRASH!" if r == "simultaneous" else ("TIME!" if r == "time" else ("LEVEL — REPLAY" if r == "level" else "CRASH!"))
		_banner_t = 1.2
	if not _result_sent and not eng.result.is_empty():
		_result_sent = true
		life.award_point(int(eng.result["winner"]), "sn-r%d" % life.round_no)

func _on_event(ev: Dictionary) -> void:
	var pos: Vector2 = ev["pos"]
	match str(ev["type"]):
		"eat":
			var k := str(ev["kind"])
			var rare := k == "golden" or k == "crystal"
			Audio.play("snakeBattle/rare" if rare else "snakeBattle/eat", "Gameplay", -3.0 if rare else -6.0, 0.08)
			Save.haptic(10)
			_burst(pos, 12 if k != "normal" else 6, 120.0, Color(str(SnakeData.FOOD[k]["color"])))
			_pops.append({"pos": pos + Vector2(0, -8), "text": "+%d" % int(ev["pts"]), "age": 0.0, "col": Color(str(SnakeData.FOOD[k]["color"]))})
		"power":
			Audio.play("snakeBattle/power", "Gameplay", -3.0, 0.03)
			Save.haptic(20)
			_burst(pos, 16, 140.0, Color(str(SnakeData.POWER_COLOR[str(ev["kind"])])))
			_pops.append({"pos": pos + Vector2(0, -12), "text": str(SnakeData.POWER_LABEL[str(ev["kind"])]), "age": 0.0, "col": Color(str(SnakeData.POWER_COLOR[str(ev["kind"])]))})
		"boost":
			if _clock - _last_boost_snd > 0.5:
				_last_boost_snd = _clock
				Audio.play("snakeBattle/boost", "Gameplay", -9.0, 0.05)
		"shield":
			Audio.play("snakeBattle/shield", "Gameplay", -3.0, 0.04)
			Save.haptic(20)
			_burst(pos, 12, 120.0, Color("5BC8FF"))
		"crash":
			Audio.play("snakeBattle/crash", "Gameplay", -2.0, 0.03)
			Save.haptic(40)
			var sk := SnakeData.skin(_skins[int(ev["who"])])
			_burst(pos, 22, 190.0, Color(str(sk["primary"])))
			_burst(pos, 10, 150.0, Color(str(sk["secondary"])))
			if not _reduce:
				_shake = maxf(_shake, 10.0)
		"spawn":
			_burst(pos, 10, 110.0, Color.WHITE)

func _burst(pos: Vector2, count: int, speed: float, col: Color) -> void:
	var n := count if _quality == "high" else (count / 2 if _quality == "medium" else 0)
	for i in n:
		var a := randf() * TAU
		_sparks.append({"p": pos, "v": Vector2(cos(a), sin(a)) * speed * randf_range(0.3, 1.0), "life": 0.0, "max": randf_range(0.3, 0.7), "r": randf_range(1.0, 2.4), "c": col})
	if _sparks.size() > 140:
		_sparks = _sparks.slice(_sparks.size() - 140)

func _game_round_won(_w: int) -> void:
	var g := life.generation
	await get_tree().create_timer(1.3).timeout
	if g == life.generation:
		finish_round()

func _game_stats_line() -> String:
	return "Fruit %d – %d  ·  Longest %d – %d  ·  Power-ups %d – %d" % [eng.stats_food[0], eng.stats_food[1], eng.units[0].max_len, eng.units[1].max_len, eng.stats_power[0], eng.stats_power[1]]

func _game_process(delta: float, _a: float) -> void:
	_clock += delta
	for i in 2:
		var u := eng.units[i]
		if u.boosting and u.alive and _quality != "low":
			_trail_t[i] += delta
			if _trail_t[i] > 0.03:
				_trail_t[i] = 0.0
				var sk := SnakeData.skin(_skins[i])
				_sparks.append({"p": u.pos - Vector2.from_angle(u.dir) * 5.0, "v": -Vector2.from_angle(u.dir) * 40.0 + Vector2(randf_range(-20, 20), randf_range(-20, 20)), "life": 0.0, "max": 0.4, "r": 2.2, "c": Color(str(sk["glow"]))})
	for d in _sparks:
		d["life"] = float(d["life"]) + delta
		d["p"] = (d["p"] as Vector2) + (d["v"] as Vector2) * delta
		d["v"] = (d["v"] as Vector2) * (1.0 - 3.5 * delta)
	_sparks = _sparks.filter(func(d: Dictionary) -> bool: return float(d["life"]) < float(d["max"]))
	for p in _pops:
		p["age"] = float(p["age"]) + delta
	_pops = _pops.filter(func(p: Dictionary) -> bool: return float(p["age"]) < 0.8)
	_shake = maxf(0.0, _shake - delta * 28.0)
	_banner_t = maxf(0.0, _banner_t - delta)
	if _banner_t <= 0.0 and eng.resolution.is_empty():
		_banner = ""
	_view.queue_redraw()

# ---- drawing: arena ----------------------------------------------------------------
func _col(hex: String) -> Color:
	return Color(hex)

func _xf(v: Control, off: Vector2 = Vector2.ZERO) -> void:
	v.draw_set_transform(_org + off, 0.0, Vector2(_s, _s))

func _paint() -> void:
	var v := _view
	_draw_bg(v)
	var off := Vector2(randf_range(-1, 1), randf_range(-1, 1)) * _shake if _shake > 0.0 else Vector2.ZERO
	_off = off
	_xf(v, off)
	_draw_field(v)
	for o: Vector3 in eng.obstacles:
		_draw_obstacle(v, o)
	if eng.field_active:
		var fp := eng.field_pos
		var fr := SnakeData.SLOW_RADIUS
		v.draw_circle(fp, fr, Color("B28CFF", 0.12))
		v.draw_arc(fp, fr, _clock, _clock + TAU * 0.8, 40, Color("B28CFF", 0.8), 1.4, true)
		v.draw_arc(fp, fr * 0.6, -_clock * 1.3, -_clock * 1.3 + TAU * 0.7, 30, Color("B28CFF", 0.5), 1.0, true)
	for f in eng.food:
		if f.active:
			_draw_food(v, f)
	for p in eng.powers:
		if p.active:
			_draw_power(v, p)
	for i in 2:
		_draw_snake(v, i)
	for d in _sparks:
		var t := float(d["life"]) / float(d["max"])
		v.draw_circle(d["p"], float(d["r"]) * (1.0 - 0.6 * t), Color(d["c"] as Color, 1.0 - t))
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	_draw_pops(v)
	_draw_hud(v)
	_draw_controls(v)
	if _banner != "":
		var al := clampf(_banner_t * 3.0, 0.0, 1.0) if eng.resolution.is_empty() else 1.0
		var bp := Vector2(0.0, _org.y + SnakeData.FIELD.get_center().y * _s + 50.0)
		v.draw_string_outline(Tok.FONT, bp, _banner, HORIZONTAL_ALIGNMENT_CENTER, _vp.x, 140, 22, Color(Tok.INK_DEEP, al))
		v.draw_string(Tok.FONT, bp, _banner, HORIZONTAL_ALIGNMENT_CENTER, _vp.x, 140, Color(Tok.GOLD, al))

func _draw_bg(v: Control) -> void:
	var bg := _col(_arena["bg"])
	v.draw_rect(Rect2(Vector2.ZERO, _vp), bg)
	if _quality == "low":
		return
	match str(_arena["id"]):
		"garden":
			for st in _decor:
				v.draw_circle(Vector2(st.x * _vp.x, st.y * _vp.y), 6.0 + st.z * 12.0, Color(0, 0, 0, 0.07))
		"neon":
			for k in 14:
				v.draw_line(Vector2(0, _vp.y * k / 13.0), Vector2(_vp.x, _vp.y * k / 13.0), Color("2DE2E6", 0.05), 2.0)
			for k in 8:
				v.draw_line(Vector2(_vp.x * k / 7.0, 0), Vector2(_vp.x * k / 7.0, _vp.y), Color("FF2D95", 0.05), 2.0)
		"desert":
			for st in _decor:
				v.draw_arc(Vector2(st.x * _vp.x, st.y * _vp.y), 30.0 + st.z * 60.0, 0.2, 2.6, 16, Color(0, 0, 0, 0.07), 3.0, true)
		"frozen":
			for st in _decor:
				v.draw_circle(Vector2(st.x * _vp.x, st.y * _vp.y), 1.5 + st.z * 3.0, Color(1, 1, 1, 0.2 + 0.4 * (0.5 + 0.5 * sin(_clock * (1.0 + st.z * 2.0) + st.x * 20.0))))
		"space":
			for st in _decor:
				v.draw_circle(Vector2(st.x * _vp.x, st.y * _vp.y), 1.0 + st.z * 2.2, Color(1, 1, 1, 0.25 + 0.5 * (0.5 + 0.5 * sin(_clock * (0.8 + st.z * 2.0) + st.x * 30.0))))

func _draw_field(v: Control) -> void:
	var fl := SnakeData.FIELD
	var a := _arena
	var id := str(a["id"])
	var wall := _col(a["wall"])
	var border := _col(a["border"])
	var m := 9.0
	var outer := fl.grow(m)
	for k in 3:
		ArtLib.rr(v, Rect2(outer.position + Vector2(0, 5.0 + k * 2.0), outer.size), Color(0, 0, 0, 0.14), 14.0)
	ArtLib.rr(v, Rect2(outer.position + Vector2(0, 5.0), outer.size), wall.darkened(0.5), 14.0)
	ArtLib.rr(v, outer, wall if id != "neon" and id != "space" else wall.darkened(0.45), 14.0)
	if id == "neon" or id == "space":
		for k in 4:
			ArtLib.rr(v, outer.grow(-k * 1.2), Color(border, 0.18 + k * 0.05), 14.0)
		ArtLib.rr(v, outer.grow(-2.0), Color(border, 0.9), 12.0)
		ArtLib.rr(v, outer.grow(-4.2), _col(a["bg"]), 11.0)
	elif id == "garden":
		# hedge: leafy bumps along the rim
		ArtLib.rr(v, outer, border, 14.0)
		for k in 54:
			var t := float(k) / 54.0
			var per := 2.0 * (outer.size.x + outer.size.y)
			var d := t * per
			var pt := Vector2.ZERO
			if d < outer.size.x:
				pt = outer.position + Vector2(d, 3.0)
			elif d < outer.size.x + outer.size.y:
				pt = outer.position + Vector2(outer.size.x - 3.0, d - outer.size.x)
			elif d < 2.0 * outer.size.x + outer.size.y:
				pt = outer.position + Vector2(outer.size.x - (d - outer.size.x - outer.size.y), outer.size.y - 3.0)
			else:
				pt = outer.position + Vector2(3.0, outer.size.y - (d - 2.0 * outer.size.x - outer.size.y))
			v.draw_circle(pt, 4.2, wall.lightened(0.12 + 0.1 * fmod(k * 0.37, 1.0)))
	else:
		ArtLib.rr(v, outer.grow(-1.5), border, 13.0)
	ArtLib.rr(v, fl.grow(1.2), wall.darkened(0.55), 4.0)
	var c1 := _col(a["field"])
	var c2 := _col(a["field2"])
	var line := _col(a["line"])
	var step := 20.0
	var cols := int(fl.size.x / step) + 1
	var rows := int(fl.size.y / step) + 1
	if id == "garden":
		for r in rows:
			v.draw_rect(Rect2(fl.position.x, fl.position.y + r * step, fl.size.x, minf(step, fl.size.y - r * step)), c1 if r % 2 == 0 else c2)
	else:
		v.draw_rect(fl, c1)
		for r in rows:
			for c in cols:
				if (r + c) % 2 == 1:
					v.draw_rect(Rect2(fl.position.x + c * step, fl.position.y + r * step, minf(step, fl.end.x - (fl.position.x + c * step)), minf(step, fl.end.y - (fl.position.y + r * step))), c2)
	if id == "neon" or id == "space":
		for c in cols + 1:
			v.draw_line(Vector2(fl.position.x + c * step, fl.position.y), Vector2(fl.position.x + c * step, fl.end.y), Color(line, 0.55), 0.6)
		for r in rows + 1:
			v.draw_line(Vector2(fl.position.x, fl.position.y + r * step), Vector2(fl.end.x, fl.position.y + r * step), Color(line, 0.55), 0.6)
	var hh := fl.size.y * 0.5
	ArtLib.duel_wash(v, Rect2(fl.position, Vector2(fl.size.x, hh)), Rect2(fl.position + Vector2(0.0, hh), Vector2(fl.size.x, hh)), 4.0, 0.1)
	if _quality == "low":
		return
	ArtLib.spark(v, fl.get_center(), 70.0, Color(Tok.GOLD, 0.2))
	for st in _decor:
		var p := fl.position + Vector2(st.x * fl.size.x, st.y * fl.size.y)
		match id:
			"garden":
				if st.z > 0.55:
					v.draw_circle(p, 1.1, Color("FFF2B0", 0.85))
					v.draw_circle(p + Vector2(1.6, 0.4), 0.9, Color("FFFFFF", 0.7))
			"desert":
				v.draw_arc(p, 3.0 + st.z * 3.0, 0.3, 2.4, 8, Color(0, 0, 0, 0.1), 0.8, true)
			"frozen":
				if st.z > 0.7:
					var tw := 0.5 + 0.5 * sin(_clock * 2.0 + st.x * 40.0)
					v.draw_line(p - Vector2(2.2, 0), p + Vector2(2.2, 0), Color(1, 1, 1, 0.6 * tw), 0.6)
					v.draw_line(p - Vector2(0, 2.2), p + Vector2(0, 2.2), Color(1, 1, 1, 0.6 * tw), 0.6)
			"space":
				if st.z > 0.75:
					v.draw_circle(p, 0.7, Color(1, 1, 1, 0.5))
	if id == "frozen" and _quality == "high":
		for k in 5:
			var p0 := fl.position + Vector2(_decor[k].x * fl.size.x, _decor[k].y * fl.size.y)
			v.draw_polyline(PackedVector2Array([p0, p0 + Vector2(10, 6), p0 + Vector2(16, 3), p0 + Vector2(26, 11)]), Color(1, 1, 1, 0.45), 0.7)

func _draw_obstacle(v: Control, o: Vector3) -> void:
	var a := _arena
	var c := Vector2(o.x, o.y)
	var r := o.z
	var base := _col(a["obstacle"])
	var top := _col(a["obstacle_top"])
	v.draw_circle(c + Vector2(1.5, 3.2), r * 1.05, Color(0, 0, 0, 0.3))
	match str(a["id"]):
		"neon":
			for k in 3:
				v.draw_circle(c, r + 5.0 - k * 1.6, Color(base, 0.12 + k * 0.08))
			v.draw_circle(c, r, base)
			v.draw_circle(c - Vector2(r * 0.25, r * 0.25), r * 0.45, Color(top, 0.9))
		"desert":
			v.draw_circle(c + Vector2(0, 2.0), r, base.darkened(0.35))
			v.draw_circle(c, r, base)
			v.draw_arc(c, r * 0.65, 0.0, TAU, 20, Color(0, 0, 0, 0.15), 0.8, true)
			v.draw_circle(c - Vector2(r * 0.2, r * 0.2), r * 0.5, Color(top, 0.75))
		"frozen":
			var pts := PackedVector2Array()
			for k in 7:
				var ang := TAU * k / 7.0 + 0.3
				pts.append(c + Vector2(cos(ang), sin(ang)) * r * (1.0 if k % 2 == 0 else 0.82))
			v.draw_colored_polygon(pts, base)
			v.draw_colored_polygon(PackedVector2Array([c + Vector2(-r * 0.5, -r * 0.3), c + Vector2(0, -r * 0.8), c + Vector2(r * 0.4, -r * 0.2), c]), Color(top, 0.85))
			v.draw_line(c, c + Vector2(r * 0.5, r * 0.4), Color(1, 1, 1, 0.5), 0.7)
		"space":
			v.draw_circle(c, r, base)
			v.draw_circle(c - Vector2(r * 0.2, r * 0.2), r * 0.7, Color(top, 0.7))
			v.draw_circle(c + Vector2(r * 0.3, r * 0.2), r * 0.22, Color(0, 0, 0, 0.3))
			v.draw_circle(c + Vector2(-r * 0.35, r * 0.35), r * 0.15, Color(0, 0, 0, 0.3))
		_:
			v.draw_circle(c, r, base)
			v.draw_circle(c - Vector2(r * 0.2, r * 0.25), r * 0.6, top)

# ---- drawing: food and power-ups ----------------------------------------------------
func _draw_food(v: Control, f: SnakeEngine.FoodItem) -> void:
	var col := Color(str(SnakeData.FOOD[f.kind]["color"]))
	var grow := clampf(f.born, 0.0, 1.0)
	var k := (1.0 + 0.3 * sin(grow * PI)) * grow
	var bob := sin(_clock * 4.0 + f.id) * 0.5
	var al := 1.0
	if f.life > 0.0 and f.life - f.age < 2.0:
		al = 0.45 + 0.55 * (0.5 + 0.5 * sin(_clock * 14.0))
	var p := f.pos + Vector2(0.0, bob)
	var r := SnakeData.FOOD_R * k
	v.draw_circle(p + Vector2(1.0, 2.6), r, Color(0, 0, 0, 0.25 * al))
	match f.kind:
		"normal":
			v.draw_circle(p, r, Color(col.darkened(0.25), al))
			v.draw_circle(p - Vector2(0.4, 0.4), r * 0.88, Color(col, al))
			v.draw_circle(p - Vector2(r * 0.35, r * 0.4), r * 0.28, Color(1, 1, 1, 0.65 * al))
			v.draw_line(p + Vector2(0, -r * 0.8), p + Vector2(0.8, -r * 1.35), Color("5A3C1E", al), 0.9, true)
			v.draw_colored_polygon(PackedVector2Array([p + Vector2(0.8, -r * 1.2), p + Vector2(r * 0.9, -r * 1.55), p + Vector2(r * 0.7, -r * 0.8)]), Color("4CD14C", al))
		"golden":
			v.draw_circle(p, r * 1.5, Color(col, 0.18 * al))
			v.draw_circle(p, r, Color(col.darkened(0.3), al))
			v.draw_circle(p - Vector2(0.4, 0.4), r * 0.88, Color(col, al))
			v.draw_circle(p - Vector2(r * 0.35, r * 0.4), r * 0.28, Color(1, 1, 1, 0.8 * al))
			var tw := 0.5 + 0.5 * sin(_clock * 6.0 + f.id)
			v.draw_line(p + Vector2(r * 0.7, -r * 0.9) - Vector2(2.2 * tw, 0), p + Vector2(r * 0.7, -r * 0.9) + Vector2(2.2 * tw, 0), Color(1, 1, 1, al), 0.8)
			v.draw_line(p + Vector2(r * 0.7, -r * 0.9) - Vector2(0, 2.2 * tw), p + Vector2(r * 0.7, -r * 0.9) + Vector2(0, 2.2 * tw), Color(1, 1, 1, al), 0.8)
		"energy":
			v.draw_circle(p, r * 1.4, Color(col, 0.2 * al))
			v.draw_circle(p, r, Color(col.darkened(0.3), al))
			v.draw_circle(p - Vector2(0.3, 0.3), r * 0.86, Color(col, al))
			v.draw_colored_polygon(PackedVector2Array([p + Vector2(1.0, -r * 0.85), p + Vector2(-r * 0.55, r * 0.15), p + Vector2(r * 0.35, r * 0.15)]), Color(1, 1, 1, 0.95 * al))
			v.draw_colored_polygon(PackedVector2Array([p + Vector2(-r * 0.35, -r * 0.15), p + Vector2(r * 0.55, -r * 0.15), p + Vector2(-1.0, r * 0.85)]), Color(1, 1, 1, 0.95 * al))
		"crystal":
			v.draw_circle(p, r * 1.5, Color(col, 0.2 * al))
			var pts := PackedVector2Array([p + Vector2(0, -r * 1.2), p + Vector2(r * 0.95, -r * 0.3), p + Vector2(r * 0.6, r * 1.0), p + Vector2(-r * 0.6, r * 1.0), p + Vector2(-r * 0.95, -r * 0.3)])
			v.draw_colored_polygon(pts, Color(col.darkened(0.2), al))
			v.draw_colored_polygon(PackedVector2Array([p + Vector2(0, -r * 1.2), p + Vector2(r * 0.95, -r * 0.3), p + Vector2(0, r * 0.1)]), Color(col.lightened(0.25), al))
			v.draw_colored_polygon(PackedVector2Array([p + Vector2(0, -r * 1.2), p + Vector2(-r * 0.95, -r * 0.3), p + Vector2(0, r * 0.1)]), Color(col, al))
			v.draw_line(p + Vector2(-r * 0.3, -r * 0.5), p + Vector2(-r * 0.1, -r * 0.1), Color(1, 1, 1, 0.8 * al), 0.8)

func _draw_power(v: Control, p: SnakeEngine.PowerItem) -> void:
	var col := Color(str(SnakeData.POWER_COLOR[p.kind]))
	var c := p.pos + Vector2(0.0, sin(_clock * 3.0 + p.id) * 1.2)
	var r := SnakeData.POWER_R
	var pulse := 0.5 + 0.5 * sin(_clock * 5.0 + p.id)
	v.draw_circle(c, r + 5.0 + 2.0 * pulse, Color(col, 0.18))
	v.draw_circle(c + Vector2(0.8, 2.2), r, Color(0, 0, 0, 0.3))
	v.draw_circle(c, r, Color("F6F2E6"))
	v.draw_circle(c, r - 1.6, col.darkened(0.2))
	v.draw_circle(c - Vector2(0.4, 0.8), r - 2.2, col)
	var ic := Color.WHITE
	match p.kind:
		"speed":
			v.draw_colored_polygon(PackedVector2Array([c + Vector2(1.6, -5.2), c + Vector2(-3.2, 0.6), c + Vector2(-0.2, 0.6), c + Vector2(-1.6, 5.2), c + Vector2(3.2, -0.8), c + Vector2(0.2, -0.8)]), ic)
		"shield":
			v.draw_colored_polygon(PackedVector2Array([c + Vector2(-3.6, -4.2), c + Vector2(3.6, -4.2), c + Vector2(3.6, 0.6), c + Vector2(0, 5.0), c + Vector2(-3.6, 0.6)]), ic)
		"magnet":
			v.draw_arc(c + Vector2(0, 0.6), 3.0, PI, TAU, 10, ic, 2.2, true)
			v.draw_line(c + Vector2(-3.0, 0.6), c + Vector2(-3.0, 4.0), ic, 2.2)
			v.draw_line(c + Vector2(3.0, 0.6), c + Vector2(3.0, 4.0), ic, 2.2)
		"double":
			v.draw_string(Tok.FONT, c + Vector2(-8.0, 3.4), "2x", HORIZONTAL_ALIGNMENT_CENTER, 16.0, 9, ic)
		"slow":
			v.draw_arc(c, 4.2, 0.0, TAU * 0.8, 14, ic, 1.4, true)
			v.draw_arc(c, 2.0, PI, PI + TAU * 0.8, 10, ic, 1.4, true)

# ---- drawing: snakes ----------------------------------------------------------------
func _ellipse(c: Vector2, rx: float, ry: float, rot: float = 0.0) -> PackedVector2Array:
	var pts := PackedVector2Array()
	for k in 18:
		var ang := TAU * k / 18.0
		var q := Vector2(cos(ang) * rx, sin(ang) * ry).rotated(rot)
		pts.append(c + q)
	return pts

func _seg_color(sk: Dictionary, i: int, n: int) -> Color:
	var prim := _col(str(sk["primary"]))
	var sec := _col(str(sk["secondary"]))
	match str(sk["pattern"]):
		"bands":
			return prim.lerp(sec, 0.55) if (i / 4) % 2 == 1 else prim
		"rainbow":
			return Color.from_hsv(fmod(i * 0.022 + _clock * 0.25, 1.0), 0.65, 1.0)
		"scales":
			return prim.lightened(0.08) if i % 4 < 2 else prim
		"mist":
			return prim.lerp(sec, 0.12 + 0.1 * sin(_clock * 2.0 + i * 0.3))
	return prim

func _draw_snake(v: Control, i: int) -> void:
	var u := eng.units[i]
	var sk := SnakeData.skin(_skins[i])
	var alive := u.alive
	if not alive and u.dead_t > 0.9 and eng.mode != "score":
		pass
	var fade := 1.0 if alive else clampf(1.0 - u.dead_t / 0.9, 0.0, 1.0)
	if fade <= 0.0:
		return
	var n := SnakeEngine.segs_of(u.length)
	var half := u.trail.samples(SnakeData.SEG_GAP * 0.5, n * 2)
	var pts := PackedVector2Array()
	pts.append(u.pos)
	pts.append_array(half)
	var cnt := pts.size()
	var prim := _col(str(sk["primary"]))
	var belly := _col(str(sk["belly"]))
	var glow := _col(str(sk["glow"]))
	var sec := _col(str(sk["secondary"]))
	var flash := 0.0 if alive else clampf(1.0 - u.dead_t * 6.0, 0.0, 1.0)
	# boost glow under the body
	if u.boosting and _quality != "low":
		for k in range(cnt - 1):
			v.draw_line(pts[k], pts[k + 1], Color(glow, 0.22 * fade), 2.0 * (SnakeData.BODY_R + 3.2) * ART, true)
	# shadow
	for k in range(cnt - 1):
		var rr := _radius_at(u, k, cnt)
		v.draw_line(pts[k] + Vector2(1.2, 2.4), pts[k + 1] + Vector2(1.2, 2.4), Color(0, 0, 0, 0.25 * fade), 2.0 * rr, true)
	# outline then fill
	for k in range(cnt - 1, -1, -1):
		var rr2 := _radius_at(u, k, cnt)
		var nxt := pts[mini(k + 1, cnt - 1)]
		v.draw_line(pts[k], nxt, Color(belly, fade), 2.0 * rr2 + 1.6, true)
		v.draw_circle(pts[k], rr2 + 0.8, Color(belly, fade))
	for k in range(cnt - 1, -1, -1):
		var rr3 := _radius_at(u, k, cnt)
		var c := _seg_color(sk, k, cnt)
		if flash > 0.0:
			c = c.lerp(Color.WHITE, flash)
		var nxt2 := pts[mini(k + 1, cnt - 1)]
		v.draw_line(pts[k], nxt2, Color(c, fade), 2.0 * rr3, true)
		v.draw_circle(pts[k], rr3, Color(c, fade))
	# light along the back
	for k in range(cnt - 1):
		var rr4 := _radius_at(u, k, cnt)
		v.draw_line(pts[k] + Vector2(-0.5, -0.8), pts[k + 1] + Vector2(-0.5, -0.8), Color(1, 1, 1, 0.16 * fade), rr4 * 0.8, true)
	_draw_pattern(v, str(sk["pattern"]), pts, u, prim, sec, belly, fade)
	if cnt > 3:
		_draw_tail(v, str(sk["tail"]), pts, cnt, prim, sec, fade)
	_draw_head(v, i, u, sk, fade, flash)
	# power-up auras
	if alive:
		if u.fx_shield > 0.0 and (u.fx_shield > 3.0 or int(_clock * 8.0) % 2 == 0):
			v.draw_circle(u.pos, 11.5, Color("5BC8FF", 0.16))
			v.draw_arc(u.pos, 11.5, _clock * 2.0, _clock * 2.0 + TAU * 0.75, 24, Color("BFE9FF", 0.9), 1.3, true)
		if u.grace > 0.0 and u.fx_shield <= 0.0:
			v.draw_arc(u.pos, 10.0, 0.0, TAU, 24, Color(1, 1, 1, 0.35 + 0.35 * sin(_clock * 18.0)), 1.1, true)
		if u.fx_magnet > 0.0:
			v.draw_arc(u.pos, SnakeData.MAGNET_RADIUS * (0.35 + 0.65 * fmod(_clock * 1.2, 1.0)), 0.0, TAU, 40, Color("FF5CA8", 0.35 * (1.0 - fmod(_clock * 1.2, 1.0))), 1.2, true)
		if u.fx_speed > 0.0 and _quality != "low":
			for k in 3:
				var back := -Vector2.from_angle(u.dir) * (10.0 + k * 5.0)
				var side := Vector2.from_angle(u.dir + PI * 0.5) * (k - 1) * 4.0
				v.draw_line(u.pos + back + side, u.pos + back * 1.6 + side, Color("FFD23F", 0.55), 1.0, true)
		if u.fx_double > 0.0:
			v.draw_string(Tok.FONT, u.pos + Vector2(-10.0, -11.0), "2x", HORIZONTAL_ALIGNMENT_CENTER, 20.0, 9, Color("7CFF6B"))

func _radius_at(u: SnakeEngine.Unit, k: int, cnt: int) -> float:
	var r := SnakeData.BODY_R * ART
	var taper := 14
	if k > cnt - taper:
		r *= lerpf(1.0, 0.35, float(k - (cnt - taper)) / float(taper))
	if k > 0 and k < 8 and u.grow_pulse > 0.0:
		r *= 1.0 + 0.18 * u.grow_pulse * sin(PI * float(k) / 8.0)
	if k == 0:
		r *= 1.12
	return r

func _draw_pattern(v: Control, pattern: String, pts: PackedVector2Array, u: SnakeEngine.Unit, _prim: Color, sec: Color, belly: Color, fade: float) -> void:
	var cnt := pts.size()
	match pattern:
		"stripes":
			for k in range(2, cnt - 1):
				v.draw_line(pts[k], pts[k + 1], Color(sec, 0.85 * fade), _radius_at(u, k, cnt) * 0.55, true)
		"dots":
			for k in range(4, cnt - 2, 4):
				v.draw_circle(pts[k], _radius_at(u, k, cnt) * 0.38, Color(sec, 0.9 * fade))
		"diamond":
			for k in range(5, cnt - 3, 5):
				var d := (pts[k - 1] - pts[k + 1]).normalized()
				var r := _radius_at(u, k, cnt)
				var nrm := Vector2(-d.y, d.x)
				v.draw_colored_polygon(PackedVector2Array([pts[k] + d * r * 0.9, pts[k] + nrm * r * 0.7, pts[k] - d * r * 0.9, pts[k] - nrm * r * 0.7]), Color(sec, 0.95 * fade))
		"spots":
			for k in range(6, cnt - 3, 6):
				var d2 := (pts[k - 1] - pts[k + 1]).normalized()
				var nrm2 := Vector2(-d2.y, d2.x)
				var r2 := _radius_at(u, k, cnt)
				var side := 1.0 if (k / 6) % 2 == 0 else -1.0
				v.draw_circle(pts[k] + nrm2 * r2 * 0.32 * side, r2 * 0.42, Color(sec, 0.9 * fade))
				v.draw_circle(pts[k] - nrm2 * r2 * 0.4 * side, r2 * 0.28, Color(sec, 0.7 * fade))
		"scales":
			for k in range(3, cnt - 2, 2):
				var d3 := (pts[k - 1] - pts[k + 1]).angle()
				v.draw_arc(pts[k], _radius_at(u, k, cnt) * 0.6, d3 + PI - 1.0, d3 + PI + 1.0, 8, Color(belly, 0.5 * fade), 0.7, true)
		"mist":
			if _quality != "low":
				for k in range(3, cnt - 2, 3):
					var wob := Vector2(sin(_clock * 2.0 + k), cos(_clock * 1.7 + k * 0.7)) * 1.6
					v.draw_circle(pts[k] + wob, _radius_at(u, k, cnt) * 0.9, Color(sec, 0.12 * fade))

func _draw_tail(v: Control, kind: String, pts: PackedVector2Array, cnt: int, prim: Color, sec: Color, fade: float) -> void:
	var tip := pts[cnt - 1]
	var d := (tip - pts[maxi(cnt - 5, 0)]).normalized()
	var nrm := Vector2(-d.y, d.x)
	match kind:
		"rattle":
			for k in 3:
				v.draw_circle(tip + d * (1.0 + k * 2.4), 2.4 - k * 0.35, Color(sec, 0.9 * fade))
				v.draw_arc(tip + d * (1.0 + k * 2.4), 2.4 - k * 0.35, 0.0, TAU, 10, Color(0, 0, 0, 0.3 * fade), 0.5, true)
		"fin":
			v.draw_colored_polygon(PackedVector2Array([tip - d * 1.0, tip + d * 7.0 + nrm * 5.0, tip + d * 4.0, tip + d * 7.0 - nrm * 5.0]), Color(sec, 0.85 * fade))
		"flame":
			for k in 3:
				var wag := sin(_clock * 12.0 + k) * 1.2
				var flame_cols: Array[Color] = [Color("FF5A1F"), Color("FF9A2E"), Color("FFE066")]
				var col: Color = flame_cols[k]
				v.draw_colored_polygon(PackedVector2Array([tip + nrm * (3.2 - k * 0.8), tip + d * (9.0 - k * 2.0) + nrm * wag, tip - nrm * (3.2 - k * 0.8)]), Color(col, 0.9 * fade))
		"spade":
			v.draw_colored_polygon(PackedVector2Array([tip, tip + d * 4.0 + nrm * 3.4, tip + d * 9.0, tip + d * 4.0 - nrm * 3.4]), Color(sec, 0.9 * fade))
		_:
			v.draw_circle(tip + d * 1.0, 1.1, Color(prim.darkened(0.2), fade))

func _draw_head(v: Control, i: int, u: SnakeEngine.Unit, sk: Dictionary, fade: float, flash: float) -> void:
	var prim := _col(str(sk["primary"]))
	var sec := _col(str(sk["secondary"]))
	var belly := _col(str(sk["belly"]))
	var eye_col := _col(str(sk["eye_color"]))
	var hc := prim.lerp(Color.WHITE, flash)
	var rot := u.dir
	v.draw_set_transform(_org + _off + u.pos * _s, rot, Vector2(_s * ART, _s * ART))
	var kind := str(sk["head"])
	var a := fade
	# tongue
	if u.alive:
		var cyc := fmod(_clock * 0.9 + i * 0.5, 1.3)
		var tl := 0.0
		if cyc < 0.3:
			tl = sin(cyc / 0.3 * PI)
		elif u.eat > 0.0:
			tl = 0.6
		if tl > 0.0:
			var base := Vector2(7.5, 0.0)
			var tip := base + Vector2(5.0 * tl, 0.0)
			v.draw_line(base, tip, Color("E5304A", a), 0.9, true)
			v.draw_line(tip, tip + Vector2(1.8, -1.4), Color("E5304A", a), 0.8, true)
			v.draw_line(tip, tip + Vector2(1.8, 1.4), Color("E5304A", a), 0.8, true)
	match kind:
		"dragon":
			v.draw_colored_polygon(PackedVector2Array([Vector2(-2.0, -4.6), Vector2(-8.5, -8.0), Vector2(-4.0, -2.4)]), Color(sec, a))
			v.draw_colored_polygon(PackedVector2Array([Vector2(-2.0, 4.6), Vector2(-8.5, 8.0), Vector2(-4.0, 2.4)]), Color(sec, a))
			v.draw_colored_polygon(_ellipse(Vector2(1.2, 0), 8.2, 6.6), Color(belly, a))
			v.draw_colored_polygon(_ellipse(Vector2(1.2, 0), 7.4, 5.8), Color(hc, a))
			v.draw_line(Vector2(3.4, -3.8), Vector2(7.0, -2.4), Color(belly, a), 1.0, true)
			v.draw_line(Vector2(3.4, 3.8), Vector2(7.0, 2.4), Color(belly, a), 1.0, true)
		"viper":
			var hp := PackedVector2Array([Vector2(9.0, 0), Vector2(5.0, -4.2), Vector2(-3.0, -6.4), Vector2(-5.0, 0), Vector2(-3.0, 6.4), Vector2(5.0, 4.2)])
			v.draw_colored_polygon(hp, Color(belly, a))
			var hp2 := PackedVector2Array()
			for q in hp:
				hp2.append(q * 0.88)
			v.draw_colored_polygon(hp2, Color(hc, a))
			v.draw_line(Vector2(-3.0, 0), Vector2(6.0, 0), Color(sec, 0.8 * a), 1.0, true)
		"python":
			v.draw_colored_polygon(_ellipse(Vector2(0.8, 0), 8.6, 7.2), Color(belly, a))
			v.draw_colored_polygon(_ellipse(Vector2(0.8, 0), 7.8, 6.4), Color(hc, a))
			v.draw_colored_polygon(_ellipse(Vector2(-1.2, 0), 3.2, 2.2), Color(sec, 0.85 * a))
		"cobra":
			v.draw_colored_polygon(_ellipse(Vector2(-4.0, 0), 6.4, 10.4), Color(belly, a))
			v.draw_colored_polygon(_ellipse(Vector2(-4.0, 0), 5.4, 9.2), Color(hc.lightened(0.05), a))
			v.draw_circle(Vector2(-4.0, 0), 2.8, Color(sec, 0.85 * a))
			v.draw_colored_polygon(_ellipse(Vector2(2.0, 0), 6.6, 5.2), Color(belly, a))
			v.draw_colored_polygon(_ellipse(Vector2(2.0, 0), 5.8, 4.4), Color(hc, a))
		"frost":
			for k in 3:
				var an := PI + (k - 1) * 0.55
				v.draw_colored_polygon(PackedVector2Array([Vector2(cos(an - 0.22), sin(an - 0.22)) * 5.0, Vector2(cos(an), sin(an)) * 10.0, Vector2(cos(an + 0.22), sin(an + 0.22)) * 5.0]), Color(sec, 0.95 * a))
			v.draw_colored_polygon(_ellipse(Vector2(1.0, 0), 7.8, 6.4), Color(belly, a))
			v.draw_colored_polygon(_ellipse(Vector2(1.0, 0), 7.0, 5.6), Color(hc, a))
		"shadow":
			v.draw_circle(Vector2(-3.0, 0), 9.0, Color(sec, 0.12 * a))
			v.draw_colored_polygon(_ellipse(Vector2(1.0, 0), 8.0, 6.6), Color(belly, a))
			v.draw_colored_polygon(_ellipse(Vector2(1.0, 0), 7.2, 5.8), Color(hc.lightened(0.04), a))
		"runner":
			v.draw_circle(Vector2(1.0, 0), 7.8, Color(belly, a))
			v.draw_circle(Vector2(1.0, 0), 7.0, Color(hc, a))
		_:   # round
			v.draw_colored_polygon(_ellipse(Vector2(1.0, 0), 7.8, 6.6), Color(belly, a))
			v.draw_colored_polygon(_ellipse(Vector2(1.0, 0), 7.0, 5.8), Color(hc, a))
	v.draw_colored_polygon(_ellipse(Vector2(-0.4, -1.4), 3.2, 2.0), Color(1, 1, 1, 0.14 * a))
	# nostrils
	v.draw_circle(Vector2(7.2, -1.2), 0.5, Color(0, 0, 0, 0.6 * a))
	v.draw_circle(Vector2(7.2, 1.2), 0.5, Color(0, 0, 0, 0.6 * a))
	# mouth opens when it eats
	if u.eat > 0.0 and u.alive:
		v.draw_colored_polygon(_ellipse(Vector2(6.8, 0), 2.6 * u.eat + 0.6, 2.4 * u.eat + 0.6), Color("3A0E18", a))
	# eyes look toward where the snake is turning
	var look := clampf(wrapf(u.target - u.dir, -PI, PI), -1.0, 1.0) * 0.9
	var style := str(sk["eye"])
	var big := kind == "runner" or style == "wide"
	var er := 2.9 if big else 2.4
	var dead := not u.alive
	for s: float in [-1.0, 1.0]:
		var ep := Vector2(3.2, s * 3.5)
		if dead:
			v.draw_line(ep + Vector2(-1.4, -1.4), ep + Vector2(1.4, 1.4), Color(0, 0, 0, a), 0.9, true)
			v.draw_line(ep + Vector2(-1.4, 1.4), ep + Vector2(1.4, -1.4), Color(0, 0, 0, a), 0.9, true)
			continue
		match style:
			"glow":
				v.draw_circle(ep, er + 1.4, Color(eye_col, 0.25 * a))
				v.draw_circle(ep, er, Color(eye_col, a))
				v.draw_circle(ep + Vector2(0.5, look * 0.6), er * 0.38, Color(0, 0, 0, 0.8 * a))
			"slit":
				v.draw_circle(ep, er, Color(eye_col, a))
				v.draw_circle(ep, er, Color(0, 0, 0, 0.25 * a))
				v.draw_circle(ep, er * 0.92, Color(eye_col, a))
				v.draw_line(ep + Vector2(0, -er * 0.9 + look * 0.2), ep + Vector2(0, er * 0.9 + look * 0.2), Color(0, 0, 0, a), 0.9, true)
			_:
				v.draw_circle(ep, er, Color(1, 1, 1, a) if eye_col.get_luminance() > 0.7 or style == "wide" else Color(eye_col, a))
				v.draw_circle(ep + Vector2(0.5, look * 0.9), er * 0.55, Color(eye_col, a) if style == "wide" and eye_col.get_luminance() <= 0.7 else Color(0.08, 0.06, 0.1, a))
				v.draw_circle(ep + Vector2(0.9, look * 0.9 - 0.6), er * 0.2, Color(1, 1, 1, 0.9 * a))
	if kind == "dragon" or kind == "viper":
		pass
	v.draw_set_transform(_org + _off, 0.0, Vector2(_s, _s))

func _draw_pops(v: Control) -> void:
	for p in _pops:
		var t := float(p["age"]) / 0.8
		var sp := _org + (p["pos"] as Vector2) * _s + Vector2(0.0, -50.0 * t)
		var col: Color = p["col"]
		v.draw_string_outline(Tok.FONT, sp - Vector2(300.0, 0.0), str(p["text"]), HORIZONTAL_ALIGNMENT_CENTER, 600.0, 48, 10, Color(Tok.INK_DEEP, 1.0 - t))
		v.draw_string(Tok.FONT, sp - Vector2(300.0, 0.0), str(p["text"]), HORIZONTAL_ALIGNMENT_CENTER, 600.0, 48, Color(col, 1.0 - t))

# ---- drawing: HUD and controls ------------------------------------------------------
func _player_col(i: int) -> Color:
	return Tok.RED if i == 0 else Tok.BLUE

func _bar(v: Control, r: Rect2, frac: float, col: Color) -> void:
	ArtLib.rr(v, r, Tok.INK_DEEP, r.size.y * 0.5)
	if frac > 0.01:
		ArtLib.rr(v, Rect2(r.position, Vector2(r.size.x * clampf(frac, 0.0, 1.0), r.size.y)), col, r.size.y * 0.5)

func _hud_chip(v: Control, i: int, c: Vector2, rot: float) -> void:
	var u := eng.units[i]
	var col := _player_col(i)
	var sk := SnakeData.skin(_skins[i])
	v.draw_set_transform(c, rot, Vector2.ONE)
	var chip := Rect2(Vector2(-330.0, -80.0), Vector2(660.0, 160.0))
	ArtLib.rr(v, Rect2(chip.position + Vector2(0, 8), chip.size), Tok.INK_DEEP, 42.0)
	ArtLib.rr(v, chip, col, 42.0, Tok.INK_DEEP, 6.0)
	ArtLib.rr(v, Rect2(chip.position + Vector2(10, 7), Vector2(chip.size.x - 20, 38)), Color(1, 1, 1, 0.16), 19.0)
	ArtLib.rr(v, Rect2(Vector2(-306.0, -12.0), Vector2(612.0, 82.0)), Color(Tok.INK_DEEP, 0.55), 28.0)
	ArtLib.spark(v, Vector2(-278.0, -34.0), 30.0, Tok.GOLD, Tok.INK_DEEP, 4.0)
	v.draw_circle(Vector2(-278.0, -34.0), 8.0, Color(str(sk["primary"])))
	v.draw_arc(Vector2(-278.0, -34.0), 8.0, 0.0, TAU, 16, Tok.INK_DEEP, 2.0, true)
	v.draw_string_outline(Tok.FONT, Vector2(-240.0, -24.0), player_names[i].to_upper() + "  ·  " + str(sk["name"]).to_upper(), HORIZONTAL_ALIGNMENT_LEFT, 440, 28, 10, Tok.INK_DEEP)
	v.draw_string(Tok.FONT, Vector2(-240.0, -24.0), player_names[i].to_upper() + "  ·  " + str(sk["name"]).to_upper(), HORIZONTAL_ALIGNMENT_LEFT, 440, 28, Tok.IVORY)
	v.draw_string(Tok.FONT, Vector2(-290.0, 34.0), "%d" % u.score, HORIZONTAL_ALIGNMENT_LEFT, 120, 44, Tok.GOLD)
	v.draw_string(Tok.FONT, Vector2(-290.0, 62.0), "LEN %d" % SnakeEngine.segs_of(u.length), HORIZONTAL_ALIGNMENT_LEFT, 120, 20, Tok.MUTED)
	var ef := u.energy / SnakeData.BOOST_MAX
	_bar(v, Rect2(Vector2(-150.0, 22.0), Vector2(300.0, 22.0)), ef, Color("3DD6FF") if ef > 0.25 else Tok.GOLD)
	for k in life.rounds_to_win:
		v.draw_circle(Vector2(210.0 + k * 38.0, 40.0), 13.0, Tok.GOLD if k < life.round_wins[i] else Tok.INK_DEEP)
		if k >= life.round_wins[i]:
			v.draw_arc(Vector2(210.0 + k * 38.0, 40.0), 13.0, 0.0, TAU, 16, Color(1, 1, 1, 0.35), 2.0, true)
	if eng.mode == "score" and eng.time_limit > 0.0:
		var left := maxf(0.0, eng.time_limit - eng.round_clock)
		var txt := "OT" if eng.sudden_death else "%d" % ceili(left)
		v.draw_string_outline(Tok.FONT, Vector2(130.0, -16.0), txt, HORIZONTAL_ALIGNMENT_RIGHT, 180, 42, 10, Tok.INK_DEEP)
		v.draw_string(Tok.FONT, Vector2(130.0, -16.0), txt, HORIZONTAL_ALIGNMENT_RIGHT, 180, 42, Tok.GOLD if (left < 10.0 or eng.sudden_death) else Tok.IVORY)
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

func _draw_hud(v: Control) -> void:
	var cy := _org.y + SnakeData.FIELD.get_center().y * _s
	var half := SnakeData.FIELD.size.y * 0.5 * _s + 14.0 * _s * 0.6
	_hud_chip(v, 0, Vector2(_vp.x * 0.5, cy + half + 90.0), 0.0)
	_hud_chip(v, 1, Vector2(_vp.x * 0.5, maxf(cy - half - 90.0, 130.0)), PI if mode == "local" else 0.0)

func _draw_boost_button(v: Control, i: int, rot: float) -> void:
	var u := eng.units[i]
	var col := _player_col(i)
	var c := _boost_btn[i]
	var can := u.energy >= SnakeData.BOOST_MIN_START or u.boosting
	var pressed := _boost_down[i]
	var rad := 135.0 * (0.94 if pressed else 1.0)
	v.draw_circle(c + Vector2(0.0, 10.0), rad, Color(0, 0, 0, 0.35))
	v.draw_circle(c, rad, (col if can else col.darkened(0.6)).darkened(0.35))
	v.draw_circle(c - Vector2(0.0, 6.0), rad * 0.9, col if can else col.darkened(0.55))
	v.draw_arc(c - Vector2(0, 6.0), rad * 0.72, PI * 1.1, PI * 1.6, 12, Color(1, 1, 1, 0.35 if can else 0.12), 8.0, true)
	v.draw_arc(c, rad + 13.0, -PI * 0.5, -PI * 0.5 + TAU * (u.energy / SnakeData.BOOST_MAX), 48, Color("3DD6FF") if u.energy > 25.0 else Tok.GOLD, 8.0, true)
	v.draw_set_transform(c, rot, Vector2.ONE)
	var cc := Tok.IVORY if can else Color(Tok.IVORY, 0.4)
	v.draw_colored_polygon(PackedVector2Array([Vector2(10, -66), Vector2(-34, 6), Vector2(-4, 6), Vector2(-12, 66), Vector2(36, -8), Vector2(4, -8)]), cc)
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

func _draw_stick(v: Control, i: int) -> void:
	var col := _player_col(i)
	var vis: Dictionary = _stick_vis[i]
	var base: Vector2 = _stick_home[i]
	var knob: Vector2 = base
	var active := not vis.is_empty()
	if active:
		base = vis["center"]
		knob = vis["pos"]
	var al := 0.9 if active else 0.45
	v.draw_circle(base, 150.0, Color(0, 0, 0, 0.28 * al))
	v.draw_arc(base, 150.0, 0.0, TAU, 56, Color(col, al), 8.0, true)
	v.draw_arc(base, 106.0, 0.0, TAU, 48, Color(Tok.IVORY, 0.12 * al), 3.0, true)
	v.draw_circle(knob + Vector2(0.0, 7.0), 70.0, Color(0, 0, 0, 0.35 * al))
	v.draw_circle(knob, 70.0, Color(col.darkened(0.3), al))
	v.draw_circle(knob - Vector2(0, 5.0), 62.0, Color(col, al))
	v.draw_arc(knob - Vector2(0, 5.0), 44.0, PI * 1.1, PI * 1.6, 10, Color(1, 1, 1, 0.4 * al), 6.0, true)

func _draw_controls(v: Control) -> void:
	_draw_stick(v, 0)
	_draw_boost_button(v, 0, 0.0)
	if mode == "local":
		_draw_stick(v, 1)
		_draw_boost_button(v, 1, PI)
