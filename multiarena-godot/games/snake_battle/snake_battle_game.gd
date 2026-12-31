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
const SPR := "res://assets/sprites/snake2/"
var _static: Control
var _snk: Node2D
var _top: Control
var _sn: Array[Dictionary] = []
var _tex: Dictionary = {}
var _fx: Array[Dictionary] = []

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
	_load_art()
	add_child(Backdrop.new())
	_static = _layer(_paint_static)       # room + arena image, painted once
	_view = _layer(_paint)                # obstacles, food, power-ups
	_snk = Node2D.new()                   # snakes: one textured Line2D per snake (a single draw call however long it grows)
	add_child(_snk)
	_top = _layer(_paint_top)             # auras, sparks, HUD, controls
	_build_snakes()
	_layout()
	get_viewport().size_changed.connect(_layout)
	_static.resized.connect(_static.queue_redraw)
	touch.max_per_player = 1
	touch.touch_began.connect(_on_began)
	touch.touch_moved.connect(_on_moved)
	touch.touch_ended.connect(_on_ended)

func _layer(painter: Callable) -> Control:
	var c := Control.new()
	c.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	c.draw.connect(painter)
	add_child(c)
	return c

func _t(name: String) -> Texture2D:
	if not _tex.has(name):
		_tex[name] = load(SPR + name + ".png")
	return _tex[name]

func _load_art() -> void:
	for n in ["snake2_arena_%s" % _arena["id"], "snake2_shadow", "snake2_fx_sparkle", "snake2_fx_puff", "snake2_fx_boost_streak", "snake2_tongue"]:
		_t(n)
	for k in SnakeData.FOOD:
		_t("snake2_food_%s" % k)
	for k in SnakeData.POWER_COLOR:
		_t("snake2_power_%s" % k)
	if ResourceLoader.exists(SPR + "snake2_obstacle_%s.png" % _arena["id"]):
		_t("snake2_obstacle_%s" % _arena["id"])
	for sk in _skins:
		for part in ["bodyH", "head", "tail"]:
			_t("snake2_%s_%s" % [part, sk])

func _build_snakes() -> void:
	_sn.clear()
	for i in 2:
		var sk := _skins[i]
		var d := {}
		var shadow := Line2D.new()
		shadow.default_color = Color(0, 0, 0, 0.25)
		shadow.position = Vector2(1.2, 2.4)
		var glow := Line2D.new()
		var body := Line2D.new()
		for ln: Line2D in [shadow, glow, body]:
			ln.joint_mode = Line2D.LINE_JOINT_ROUND
			ln.begin_cap_mode = Line2D.LINE_CAP_ROUND
			ln.end_cap_mode = Line2D.LINE_CAP_ROUND
			ln.round_precision = 4
			_snk.add_child(ln)
		body.texture = _t("snake2_bodyH_%s" % sk)
		body.texture_mode = Line2D.LINE_TEXTURE_TILE
		body.texture_repeat = CanvasItem.TEXTURE_REPEAT_ENABLED
		body.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
		body.begin_cap_mode = Line2D.LINE_CAP_NONE
		body.end_cap_mode = Line2D.LINE_CAP_NONE
		var cv := Curve.new()
		cv.add_point(Vector2(0.0, 1.0))
		cv.add_point(Vector2(0.86, 1.0))
		cv.add_point(Vector2(1.0, 0.6))
		body.width_curve = cv
		var tail := Sprite2D.new()
		tail.texture = _t("snake2_tail_%s" % sk)
		tail.centered = false
		tail.offset = Vector2(-48.0, 0.0)
		tail.scale = Vector2.ONE * (ART / 8.0)
		_snk.add_child(tail)
		var head := Sprite2D.new()
		head.texture = _t("snake2_head_%s" % sk)
		head.centered = false
		head.offset = Vector2(-80.0, -96.0)
		head.scale = Vector2.ONE * (ART * 1.2 / 8.0)
		_snk.add_child(head)
		var tongue := Sprite2D.new()
		tongue.texture = _t("snake2_tongue")
		tongue.centered = false
		tongue.offset = Vector2(-24.0, -60.0)
		tongue.position = Vector2(0.0, -70.0)
		tongue.show_behind_parent = true
		head.add_child(tongue)
		d = {"shadow": shadow, "glow": glow, "body": body, "tail": tail, "head": head, "tongue": tongue}
		_sn.append(d)

## Moves the per-snake nodes to the engine's state (called every frame, no drawing).
func _update_snake_nodes() -> void:
	_snk.position = _org + _off
	_snk.scale = Vector2(_s, _s)
	for i in 2:
		var u := eng.units[i]
		var d := _sn[i]
		var fade := 1.0 if u.alive else clampf(1.0 - u.dead_t / 0.9, 0.0, 1.0)
		var vis := fade > 0.0
		for k in d:
			(d[k] as CanvasItem).visible = vis
		if not vis:
			continue
		var sk := SnakeData.skin(_skins[i])
		var n := SnakeEngine.segs_of(u.length)
		var pts := PackedVector2Array()
		pts.append(u.pos)
		pts.append_array(u.trail.samples(SnakeData.SEG_GAP * 0.5, n * 2))
		var cnt := pts.size()
		var w := SnakeData.BODY_R * 2.0 * ART * (1.0 + 0.14 * u.grow_pulse)
		(d["body"] as Line2D).points = pts
		(d["body"] as Line2D).width = w
		(d["body"] as CanvasItem).modulate = Color(1, 1, 1, fade)
		(d["shadow"] as Line2D).points = pts
		(d["shadow"] as Line2D).width = w
		(d["shadow"] as CanvasItem).modulate = Color(1, 1, 1, fade)
		var glow := d["glow"] as Line2D
		glow.visible = u.boosting and _quality != "low" and u.alive
		if glow.visible:
			glow.points = pts
			glow.width = w * 1.7
			glow.default_color = Color(_col(str(sk["glow"])), 0.22 * fade)
		var head := d["head"] as Sprite2D
		head.position = u.pos
		head.rotation = u.dir + PI * 0.5
		head.modulate = Color(1, 1, 1, fade)
		var tail := d["tail"] as Sprite2D
		tail.visible = cnt > 3
		if cnt > 3:
			tail.position = pts[cnt - 1]
			tail.rotation = (pts[cnt - 2] - pts[cnt - 1]).angle() + PI * 0.5
			tail.modulate = Color(1, 1, 1, fade)
		# tongue flick (same cycle as before)
		var tl := 0.0
		if u.alive:
			var cyc := fmod(_clock * 0.9 + i * 0.5, 1.3)
			if cyc < 0.3:
				tl = sin(cyc / 0.3 * PI)
			elif u.eat > 0.0:
				tl = 0.6
		var tg := d["tongue"] as Sprite2D
		tg.visible = tl > 0.0
		tg.scale = Vector2(1.0, tl * 0.9)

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
	_fx.clear()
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
			if _quality != "low":
				_fx.append({"tex": _t("snake2_fx_sparkle"), "pos": pos, "age": 0.0, "dur": 0.32, "size": 20.0, "col": Color(1, 1, 1)})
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
			_fx.append({"tex": _t("snake2_fx_puff"), "pos": pos, "age": 0.0, "dur": 0.5, "size": 28.0, "col": Color(str(sk["primary"])).lerp(Color.WHITE, 0.5)})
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
	for e in _fx:
		e["age"] = float(e["age"]) + delta
	_fx = _fx.filter(func(e: Dictionary) -> bool: return float(e["age"]) < float(e["dur"]))
	for p in _pops:
		p["age"] = float(p["age"]) + delta
	_pops = _pops.filter(func(p: Dictionary) -> bool: return float(p["age"]) < 0.8)
	_shake = maxf(0.0, _shake - delta * 28.0)
	_banner_t = maxf(0.0, _banner_t - delta)
	if _banner_t <= 0.0 and eng.resolution.is_empty():
		_banner = ""
	_update_snake_nodes()
	_view.queue_redraw()
	_top.queue_redraw()

# ---- drawing: arena ----------------------------------------------------------------
func _col(hex: String) -> Color:
	return Color(hex)

func _xf(v: Control, off: Vector2 = Vector2.ZERO) -> void:
	v.draw_set_transform(_org + off, 0.0, Vector2(_s, _s))

func _paint_static() -> void:
	var v := _static
	_draw_bg(v)
	_xf(v)
	v.draw_texture_rect(_t("snake2_arena_%s" % _arena["id"]), Rect2(4.0, 94.0, 352.0, 352.0), false)
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

func _paint() -> void:
	var v := _view
	var off := Vector2(randf_range(-1, 1), randf_range(-1, 1)) * _shake if _shake > 0.0 else Vector2.ZERO
	_off = off
	_static.position = off
	_xf(v, off)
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
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

func _paint_top() -> void:
	var v := _top
	_xf(v, _off)
	for i in 2:
		_draw_auras(v, i)
	for e in _fx:
		var tex: Texture2D = e["tex"]
		var t := float(e["age"]) / float(e["dur"])
		var fr := mini(int(t * 4.0), 3)
		var sz := float(e["size"]) * (0.8 + 0.4 * t)
		v.draw_texture_rect_region(tex, Rect2((e["pos"] as Vector2) - Vector2(sz, sz) * 0.5, Vector2(sz, sz)), Rect2(fr * 128.0, 0.0, 128.0, 128.0), Color(e["col"] as Color, 1.0 - t * 0.5))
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

func _draw_obstacle(v: Control, o: Vector3) -> void:
	var a := _arena
	var c := Vector2(o.x, o.y)
	var r := o.z
	if _tex.has("snake2_obstacle_%s" % a["id"]):
		var sz := r * 2.0 * 1.28
		v.draw_texture_rect(_tex["snake2_obstacle_%s" % a["id"]], Rect2(c - Vector2(sz, sz) * 0.5, Vector2(sz, sz)), false)
		return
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
	var sw := 14.0 * k
	v.draw_texture_rect(_t("snake2_shadow"), Rect2(p + Vector2(1.0, 2.6) - Vector2(sw, sw) * 0.5, Vector2(sw, sw)), false, Color(1, 1, 1, al))
	if f.kind == "golden" or f.kind == "crystal" or f.kind == "energy":
		v.draw_circle(p, r * 1.45, Color(col, 0.16 * al))
	v.draw_texture_rect(_t("snake2_food_%s" % f.kind), Rect2(p - Vector2(sw, sw) * 0.5, Vector2(sw, sw)), false, Color(1, 1, 1, al))

func _draw_power(v: Control, p: SnakeEngine.PowerItem) -> void:
	var col := Color(str(SnakeData.POWER_COLOR[p.kind]))
	var c := p.pos + Vector2(0.0, sin(_clock * 3.0 + p.id) * 1.2)
	var r := SnakeData.POWER_R
	var pulse := 0.5 + 0.5 * sin(_clock * 5.0 + p.id)
	v.draw_circle(c, r + 5.0 + 2.0 * pulse, Color(col, 0.18))
	v.draw_texture_rect(_t("snake2_shadow"), Rect2(c + Vector2(0.8, 2.2) - Vector2(9.0, 9.0), Vector2(18.0, 18.0)), false)
	v.draw_texture_rect(_t("snake2_power_%s" % p.kind), Rect2(c - Vector2(9.0, 9.0), Vector2(18.0, 18.0)), false)

# ---- drawing: snakes ----------------------------------------------------------------
## Power-up auras and boost streaks (the snake itself is Line2D/Sprite2D nodes in _snk).
func _draw_auras(v: Control, i: int) -> void:
	var u := eng.units[i]
	if not u.alive:
		return
	if u.fx_shield > 0.0 and (u.fx_shield > 3.0 or int(_clock * 8.0) % 2 == 0):
		v.draw_circle(u.pos, 11.5, Color("5BC8FF", 0.16))
		v.draw_arc(u.pos, 11.5, _clock * 2.0, _clock * 2.0 + TAU * 0.75, 24, Color("BFE9FF", 0.9), 1.3, true)
	if u.grace > 0.0 and u.fx_shield <= 0.0:
		v.draw_arc(u.pos, 10.0, 0.0, TAU, 24, Color(1, 1, 1, 0.35 + 0.35 * sin(_clock * 18.0)), 1.1, true)
	if u.fx_magnet > 0.0:
		v.draw_arc(u.pos, SnakeData.MAGNET_RADIUS * (0.35 + 0.65 * fmod(_clock * 1.2, 1.0)), 0.0, TAU, 40, Color("FF5CA8", 0.35 * (1.0 - fmod(_clock * 1.2, 1.0))), 1.2, true)
	if u.boosting and _quality != "low":
		var k := 6.4
		v.draw_set_transform(_org + _off + (u.pos - Vector2.from_angle(u.dir) * 4.0) * _s, u.dir + PI * 0.5 + PI, Vector2(_s, _s) * 0.1)
		v.draw_texture_rect(_t("snake2_fx_boost_streak"), Rect2(Vector2(-32.0, 0.0), Vector2(64.0, 192.0)), false, Color(1, 1, 1, 0.6))
		v.draw_set_transform(_org + _off, 0.0, Vector2(_s, _s))
		_unused(k)
	if u.fx_speed > 0.0 and _quality != "low":
		for k in 3:
			var back := -Vector2.from_angle(u.dir) * (10.0 + k * 5.0)
			var side := Vector2.from_angle(u.dir + PI * 0.5) * (k - 1) * 4.0
			v.draw_line(u.pos + back + side, u.pos + back * 1.6 + side, Color("FFD23F", 0.55), 1.0, true)
	if u.fx_double > 0.0:
		v.draw_string(Tok.FONT, u.pos + Vector2(-10.0, -11.0), "2x", HORIZONTAL_ALIGNMENT_CENTER, 20.0, 9, Color("7CFF6B"))

func _unused(_x: Variant) -> void:
	pass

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
	_hud_chip(v, 1, Vector2(_vp.x * 0.5, maxf(cy - half - 90.0, safe.y + 120.0)), PI if mode == "local" else 0.0)

func _draw_boost_button(v: Control, i: int, rot: float) -> void:
	var u := eng.units[i]
	var col := _player_col(i)
	var can := u.energy >= SnakeData.BOOST_MIN_START or u.boosting
	v.draw_set_transform(_boost_btn[i], rot, Vector2.ONE)
	ControlArt.round_button(v, Vector2.ZERO, 120.0, col, "boost", {"down": _boost_down[i], "disabled": not can, "active": u.boosting})
	v.draw_arc(Vector2.ZERO, 134.0, -PI * 0.5, -PI * 0.5 + TAU * clampf(u.energy / SnakeData.BOOST_MAX, 0.0, 1.0), 48, Color("3DD6FF") if u.energy > 25.0 else Tok.GOLD, 8.0, true)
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
	ControlArt.joystick(v, base, 140.0, knob - base, active, col)

func _draw_controls(v: Control) -> void:
	_draw_stick(v, 0)
	_draw_boost_button(v, 0, 0.0)
	if mode == "local":
		_draw_stick(v, 1)
		_draw_boost_button(v, 1, PI)
