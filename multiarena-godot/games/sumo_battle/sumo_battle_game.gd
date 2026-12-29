extends GameBase
## Sumo Battle scene. Simulation: SumoEngine (pure, tested). Draws the ring and the wrestlers (top-down, with animated arms, feet,
## belt, topknot and face), reads a floating stick plus Charge and Guard buttons per player, and reports rounds to the lifecycle.
## Touch zone ids: 0/1 = P1/P2 stick, 2/3 = P1/P2 Charge, 4/5 = P1/P2 Guard.

var eng: SumoEngine
var bot: SumoAI
var _view: Control
var _org := Vector2.ZERO
var _s := 3.0
var _vp := Vector2(1080, 1920)
var _sticks: Array[StickInput] = [StickInput.new(150.0, 0.1), StickInput.new(150.0, 0.1)]
var _stick_vis: Array[Dictionary] = [{}, {}]
var _stick_home: Array[Vector2] = [Vector2.ZERO, Vector2.ZERO]
var _charge_btn: Array[Vector2] = [Vector2.ZERO, Vector2.ZERO]
var _guard_btn: Array[Vector2] = [Vector2.ZERO, Vector2.ZERO]
var _charge_down: Array[float] = [0.0, 0.0]
var _guard_down: Array[bool] = [false, false]
var _rings: Array[Dictionary] = []
var _dust: Array[Dictionary] = []
var _shake := 0.0
var _banner := ""
var _banner_t := 0.0
var _result_sent := false
var _quality := "high"
var _reduce := false
var _clock := 0.0
var _chars: Array[String] = ["master", "master"]
var _arena_id := "dojo"
var _crowd: Array[Vector3] = []

func _game_setup() -> void:
	game_id = "sumoBattle"
	sound_pack = "sumoBattle"
	_quality = str(Save.setting("quality"))
	_reduce = bool(Save.setting("reduce_motion"))
	life.points_to_win = 1
	_arena_id = str(Router.args.get("arena", "dojo"))
	_chars[0] = str(Router.args.get("fighter", "master"))
	var p2 := str(Router.args.get("fighter2", ""))
	if p2 == "" or mode == "ai":
		p2 = str(SumoData.CHARACTERS[randi() % SumoData.CHARACTERS.size()]["id"])
	_chars[1] = p2
	eng = SumoEngine.new(_chars[0], _chars[1], _arena_id, SumoAI.speed_scale_for(difficulty) if mode == "ai" else 1.0)
	if mode == "ai":
		bot = SumoAI.new(difficulty, randi(), 1)
		player_names = [Save.profile_name("You"), "Computer"]
	else:
		player_names = ["Red", "Blue"]
	var rs := RandomNumberGenerator.new()
	rs.seed = 5
	for i in 90:
		_crowd.append(Vector3(rs.randf(), rs.randf(), rs.randf()))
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
	_s = _vp.x * 0.94 * 0.5 / (SumoData.RING_RADIUS + 26.0)
	var cy := _vp.y * (0.40 if mode == "ai" else 0.5)
	_org = Vector2(_vp.x * 0.5 - SumoData.CENTRE.x * _s, cy - SumoData.CENTRE.y * _s)
	countdown_offset = Vector2(0.0, cy - _vp.y * 0.5 - 120.0)
	var bottom := cy + (SumoData.RING_RADIUS + 30.0) * _s
	var band_h := _vp.y - bottom
	var zones: Array[Dictionary] = []
	var y0 := bottom - 60.0
	var h := _vp.y - y0
	zones.append({"player": 4, "rect": Rect2(_vp.x * 0.80, y0, _vp.x * 0.20, h)})
	zones.append({"player": 2, "rect": Rect2(_vp.x * 0.56, y0, _vp.x * 0.24, h)})
	zones.append({"player": 0, "rect": Rect2(0.0, y0, _vp.x * 0.56, h)})
	_stick_home[0] = Vector2(_vp.x * 0.25, bottom + band_h * 0.52)
	_charge_btn[0] = Vector2(_vp.x * 0.64, bottom + band_h * 0.52)
	_guard_btn[0] = Vector2(_vp.x * 0.88, bottom + band_h * 0.52)
	if mode == "local":
		var top := cy - (SumoData.RING_RADIUS + 30.0) * _s
		zones.append({"player": 5, "rect": Rect2(0.0, 0.0, _vp.x * 0.20, top + 60.0)})
		zones.append({"player": 3, "rect": Rect2(_vp.x * 0.20, 0.0, _vp.x * 0.24, top + 60.0)})
		zones.append({"player": 1, "rect": Rect2(_vp.x * 0.44, 0.0, _vp.x * 0.56, top + 60.0)})
		_stick_home[1] = Vector2(_vp.x * 0.75, top * 0.5)
		_charge_btn[1] = Vector2(_vp.x * 0.36, top * 0.5)
		_guard_btn[1] = Vector2(_vp.x * 0.12, top * 0.5)
	touch.set_zones(zones)

func _on_began(p: int, _i: int, pos: Vector2) -> void:
	if p < 2:
		_sticks[p].begin(pos)
		_stick_vis[p] = {"center": pos, "pos": pos}
	elif p < 4:
		eng.press_charge(p - 2)
		_charge_down[p - 2] = 0.2
	else:
		eng.set_guard(p - 4, true)
		_guard_down[p - 4] = true

func _on_moved(p: int, _i: int, pos: Vector2, _r: Vector2) -> void:
	if p < 2:
		_sticks[p].move(pos)
		eng.set_stick(p, _sticks[p].value)
		var c: Vector2 = _stick_vis[p]["center"]
		_stick_vis[p]["pos"] = c + (pos - c).limit_length(_sticks[p].radius)

func _on_ended(p: int, _i: int, _pos: Vector2, _st: Vector2, _h: int, _c: bool) -> void:
	if p < 2:
		_sticks[p].end()
		eng.set_stick(p, Vector2.ZERO)
		_stick_vis[p] = {}
	elif p >= 4:
		eng.set_guard(p - 4, false)
		_guard_down[p - 4] = false

func _game_reset() -> void:
	eng.reset_round()
	if bot != null:
		bot.reset()
	_result_sent = false
	_rings.clear()
	_dust.clear()
	_banner = ""
	_shake = 0.0
	for i in 2:
		_sticks[i].end()
		_stick_vis[i] = {}
		_guard_down[i] = false

func _game_step(dt: float) -> void:
	if bot != null:
		var c := bot.update(eng, dt)
		eng.set_stick(1, c["stick"])
		if c["charge"]:
			eng.press_charge(1)
		eng.set_guard(1, c["guard"])
	eng.step(dt)
	for ev in eng.take_events():
		_on_event(ev)
	if eng.resolution.size() > 0 and _banner == "":
		_banner = "DOUBLE KO!" if str(eng.resolution["reason"]) == "rematch" else "RING OUT!"
		_banner_t = 1.2
	if not _result_sent and not eng.result.is_empty():
		_result_sent = true
		life.award_point(int(eng.result["winner"]), "su-r%d" % life.round_no)

func _on_event(ev: Dictionary) -> void:
	match str(ev["type"]):
		"charge":
			Audio.play("sumoBattle/charge", "Gameplay", -4.0, 0.06)
			Save.haptic(12)
			_puff(ev["pos"], 5, 60.0)
		"hit":
			var st := float(ev["strength"])
			Audio.play("sumoBattle/bodyHeavy" if st > 0.55 else "sumoBattle/body", "Gameplay", lerpf(-9.0, 0.0, st), 0.06)
			Save.haptic(int(lerpf(12.0, 34.0, st)))
			_rings.append({"pos": ev["pos"], "age": 0.0, "strength": st})
			if _rings.size() > 5:
				_rings.pop_front()
			_puff(ev["pos"], 4 + int(st * 6.0), 90.0 + 80.0 * st)
			if not _reduce:
				_shake = maxf(_shake, 2.0 + 5.0 * st)
		"guard":
			Audio.play("sumoBattle/guard", "Gameplay", -3.0, 0.05)
			Save.haptic(18)
			_rings.append({"pos": ev["pos"], "age": 0.0, "strength": 0.5, "blue": true})
			_puff(ev["pos"], 4, 70.0)
		"step":
			Audio.play("sumoBattle/step", "Gameplay", -16.0, 0.12)
		"ringout":
			Audio.play("common/ringOut", "Gameplay", -2.0, 0.03)
			Save.haptic(26)
			_puff(ev["pos"], 10, 110.0)

func _puff(pos: Vector2, count: int, speed: float) -> void:
	var n := count if _quality == "high" else (count / 2 if _quality == "medium" else 0)
	for i in n:
		var a := randf() * TAU
		_dust.append({"p": pos, "v": Vector2(cos(a), sin(a)) * speed * randf_range(0.3, 1.0), "life": 0.0, "max": randf_range(0.35, 0.7), "r": randf_range(2.5, 5.0)})
	if _dust.size() > 90:
		_dust = _dust.slice(_dust.size() - 90)

func _game_round_won(_w: int) -> void:
	var g := life.generation
	await get_tree().create_timer(1.3).timeout
	if g == life.generation:
		finish_round()

func _game_stats_line() -> String:
	return "Charges %d - %d  ·  Guards %d - %d" % [eng.charges[0], eng.charges[1], eng.guards[0], eng.guards[1]]

func _game_process(delta: float, _a: float) -> void:
	_clock += delta
	for r in _rings:
		r["age"] = float(r["age"]) + delta
	_rings = _rings.filter(func(r: Dictionary) -> bool: return float(r["age"]) < 0.4)
	for d in _dust:
		d["life"] = float(d["life"]) + delta
		d["p"] = (d["p"] as Vector2) + (d["v"] as Vector2) * delta
		d["v"] = (d["v"] as Vector2) * (1.0 - 3.0 * delta)
	_dust = _dust.filter(func(d: Dictionary) -> bool: return float(d["life"]) < float(d["max"]))
	for i in 2:
		_charge_down[i] = maxf(0.0, _charge_down[i] - delta)
	_shake = maxf(0.0, _shake - delta * 18.0)
	_banner_t = maxf(0.0, _banner_t - delta)
	if _banner_t <= 0.0 and eng.resolution.is_empty():
		_banner = ""
	_view.queue_redraw()

# ---- drawing ---------------------------------------------------------------------
func _col(hex: String) -> Color:
	return Color(hex)

func _paint() -> void:
	var v := _view
	var a := eng.arena
	_draw_bg(v, a)
	var off := Vector2(randf_range(-1, 1), randf_range(-1, 1)) * _shake if _shake > 0.0 else Vector2.ZERO
	v.draw_set_transform(_org + off, 0.0, Vector2(_s, _s))
	_draw_ring(v, a)
	for i in 2:
		_draw_shadow(v, eng.units[i])
	var order := [0, 1] if eng.units[1].falling else [1, 0]
	for i in order:
		_draw_wrestler(v, i)
	_draw_effects(v)
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	_draw_hud(v)
	_draw_controls(v)
	if _banner != "":
		var al := clampf(_banner_t * 3.0, 0.0, 1.0) if eng.resolution.is_empty() else 1.0
		var bp := Vector2(0.0, _org.y + SumoData.CENTRE.y * _s + 40.0)
		v.draw_string_outline(Tok.FONT, bp, _banner, HORIZONTAL_ALIGNMENT_CENTER, _vp.x, 150, 22, Color(Tok.INK_DEEP, al))
		v.draw_string(Tok.FONT, bp, _banner, HORIZONTAL_ALIGNMENT_CENTER, _vp.x, 150, Color(Tok.GOLD, al))

func _draw_bg(v: Control, a: Dictionary) -> void:
	var top := _col(a["bg_top"])
	var bot := _col(a["bg_bottom"])
	var n := 10
	for i in n:
		v.draw_rect(Rect2(0.0, _vp.y * i / n, _vp.x, _vp.y / n + 1.0), top.lerp(bot, float(i) / (n - 1)))
	var id := str(a["id"])
	var deco := _col(a["deco"])
	if _quality == "low":
		return
	match id:
		"dojo":
			var y := 40.0
			while y < _vp.y:
				v.draw_line(Vector2(0, y), Vector2(_vp.x, y), Color(deco, 0.35), 3.0)
				y += 150.0
			for k in 5:
				v.draw_line(Vector2(_vp.x * (k + 0.5) / 5.0, 0), Vector2(_vp.x * (k + 0.5) / 5.0, _vp.y), Color(0, 0, 0, 0.12), 2.0)
		"temple":
			for k in 3:
				var bx := _vp.x * (0.15 + k * 0.35)
				v.draw_colored_polygon(PackedVector2Array([Vector2(bx - 260, 260), Vector2(bx, 60 + k * 30), Vector2(bx + 260, 260)]), Color(deco, 0.5))
				v.draw_colored_polygon(PackedVector2Array([Vector2(bx - 60, 120 + k * 30), Vector2(bx, 60 + k * 30), Vector2(bx + 60, 120 + k * 30)]), Color(1, 1, 1, 0.5))
		"ice":
			for st in _crowd:
				v.draw_circle(Vector2(st.x * _vp.x, st.y * _vp.y), 1.5 + st.z * 2.0, Color(1, 1, 1, 0.18 + 0.3 * (0.5 + 0.5 * sin(_clock * (1.0 + st.z * 2.0) + st.x * 30.0))))
		"championship":
			for st in _crowd:
				var cx := st.x * _vp.x
				var cyy := st.y * _vp.y
				v.draw_circle(Vector2(cx, cyy), 6.0 + st.z * 6.0, Color(deco, 0.35 + 0.25 * (0.5 + 0.5 * sin(_clock * 3.0 + st.x * 40.0))))

func _draw_ring(v: Control, a: Dictionary) -> void:
	var c := SumoData.CENTRE
	var R := SumoData.RING_RADIUS
	var floor_c := _col(a["floor"])
	var ring_c := _col(a["ring"])
	var rope := _col(a["rope"])
	if _quality != "low":
		for k in 3:
			v.draw_circle(c + Vector2(0.0, 14.0 + k * 3.0), R + 26.0 + k * 5.0, Color(0, 0, 0, 0.14))
	v.draw_circle(c + Vector2(0.0, 12.0), R + 22.0, floor_c.darkened(0.55))     # raised platform side
	v.draw_circle(c, R + 22.0, floor_c)
	v.draw_arc(c, R + 15.0, 0.0, TAU, 64, floor_c.lightened(0.18), 2.0, true)
	v.draw_circle(c, R + 6.0, ring_c.darkened(0.12))
	v.draw_circle(c, R + 2.0, ring_c)
	if _quality == "high":
		var rs := RandomNumberGenerator.new()
		rs.seed = 21
		for i in 150:
			var ang := rs.randf() * TAU
			var rad := sqrt(rs.randf()) * (R - 6.0)
			v.draw_circle(c + Vector2(cos(ang), sin(ang)) * rad, rs.randf_range(0.6, 1.4), Color(0, 0, 0, 0.07))
	if str(a["id"]) == "ice" and _quality != "low":
		for k in 6:
			var ang := k * 1.047 + 0.4
			v.draw_line(c + Vector2(cos(ang), sin(ang)) * 20.0, c + Vector2(cos(ang + 0.2), sin(ang + 0.2)) * (R * 0.8), Color(1, 1, 1, 0.35), 1.2)
	# straw rope with twist marks and four bale posts
	v.draw_arc(c, R, 0.0, TAU, 96, rope.darkened(0.25), 9.0, true)
	v.draw_arc(c, R, 0.0, TAU, 96, rope, 6.0, true)
	var n := 40
	for k in n:
		var ang := TAU * k / n
		var p0 := c + Vector2(cos(ang), sin(ang)) * (R - 3.0)
		var p1 := c + Vector2(cos(ang + 0.07), sin(ang + 0.07)) * (R + 3.0)
		v.draw_line(p0, p1, Color(0, 0, 0, 0.25), 1.2)
	for k in 4:
		var ang := PI * 0.25 + k * PI * 0.5
		var bp := c + Vector2(cos(ang), sin(ang)) * (R + 8.0)
		v.draw_circle(bp + Vector2(0, 3), 9.0, Color(0, 0, 0, 0.3))
		v.draw_circle(bp, 9.0, _col(a["accent"]).darkened(0.2))
		v.draw_circle(bp - Vector2(2, 2), 4.0, Color(1, 1, 1, 0.4))
	# start lines
	var sl := Color(1, 1, 1, 0.9)
	v.draw_rect(Rect2(c.x - 22.0, c.y - 15.0, 44.0, 4.0), sl)
	v.draw_rect(Rect2(c.x - 22.0, c.y + 11.0, 44.0, 4.0), sl)

func _skin(u: SumoEngine.Unit, i: int) -> Color:
	var ch := SumoData.character(_chars[i])
	var c := Color(ch["skin"] as String)
	if u.hit_flash > 0.0:
		c = c.lerp(Color(1, 0.7, 0.6), u.hit_flash / 0.25 * 0.5)
	return c

func _draw_shadow(v: Control, u: SumoEngine.Unit) -> void:
	var k := _fall_k(u)
	var r := float(u.spec["radius"]) * k
	v.draw_circle(u.pos + Vector2(2.0, 5.0 + (1.0 - k) * 10.0), r * 1.05, Color(0, 0, 0, 0.26 * k))
	var pc: Color = Tok.RED if units_index(u) == 0 else Tok.BLUE
	v.draw_arc(u.pos, r * 1.18, 0.0, TAU, 32, Color(pc, 0.55 * k), 2.2, true)

func units_index(u: SumoEngine.Unit) -> int:
	return 0 if eng.units[0] == u else 1

func _fall_k(u: SumoEngine.Unit) -> float:
	return 1.0 if not u.falling else maxf(0.0, 1.0 - u.fall_t / 0.6)

func _ellipse(rx: float, ry: float, n: int = 28) -> PackedVector2Array:
	var pts := PackedVector2Array()
	for k in n:
		var a := TAU * k / n
		pts.append(Vector2(cos(a) * rx, sin(a) * ry))
	return pts

func _draw_wrestler(v: Control, i: int) -> void:
	var u := eng.units[i]
	var k := _fall_k(u)
	if k <= 0.0:
		return
	var r := float(u.spec["radius"])
	var ch := SumoData.character(_chars[i])
	var skin := _skin(u, i)
	var dark := skin.darkened(0.28)
	var accent := Color(ch["belt"] as String)
	var belt: Color = Tok.RED if i == 0 else Tok.BLUE     # the belt shows who is who
	var sp := u.vel.length()
	var walking := u.action == "walk" or u.action == "charge"
	var amt := clampf(sp / 70.0, 0.0, 1.0) if walking else 0.0
	var sw := sin(u.phase) * amt
	var lean := 1.0 + (0.1 if u.action == "charge" else 0.0)
	var bob := 1.0 + 0.025 * sin(u.phase * 2.0) * amt + (0.03 * sin(_clock * 3.0) if u.action == "idle" else 0.0)
	var wobble := 0.0
	if u.action == "stagger":
		wobble = sin(_clock * 40.0) * 0.12
	elif u.action == "winded":
		wobble = sin(_clock * 9.0) * 0.06
	var rot := u.face + wobble + (u.fall_t * 5.0 if u.falling else 0.0)
	var base := _org + u.pos * _s
	var off := Vector2(randf_range(-1, 1), randf_range(-1, 1)) * _shake if _shake > 0.0 else Vector2.ZERO
	v.draw_set_transform(base + off, rot, Vector2(_s, _s) * k * bob)
	# feet: they step opposite to each other
	for side: float in [-1.0, 1.0]:
		var fx := r * 0.05 + sw * side * r * 0.5
		var fy := side * r * 0.52
		_draw_oval(v, Vector2(fx, fy), r * 0.3, r * 0.2, dark)
	# arms (behind the body for side swing, in front for guard)
	var guard := u.action == "guard"
	var charging := u.action == "charge"
	var hand_l := Vector2(r * 0.35 - sw * r * 0.3, -r * 0.98)
	var hand_r := Vector2(r * 0.35 + sw * r * 0.3, r * 0.98)
	if guard:
		hand_l = Vector2(r * 1.0, -r * 0.3)
		hand_r = Vector2(r * 1.0, r * 0.3)
	elif charging:
		hand_l = Vector2(r * 1.15, -r * 0.5)
		hand_r = Vector2(r * 1.15, r * 0.5)
	elif u.action == "stagger":
		hand_l = Vector2(-r * 0.25, -r * 1.1)
		hand_r = Vector2(-r * 0.25, r * 1.1)
	elif u.action == "winded":
		hand_l = Vector2(r * 0.1, -r * 0.8)
		hand_r = Vector2(r * 0.1, r * 0.8)
	for hd: Array in [[Vector2(0, -r * 0.68), hand_l], [Vector2(0, r * 0.68), hand_r]]:
		v.draw_line(hd[0], hd[1], dark, r * 0.5, true)
		v.draw_line(hd[0], hd[1], skin, r * 0.42, true)
		v.draw_circle(hd[1], r * 0.27, skin)
		v.draw_circle(hd[1] - Vector2(r * 0.07, r * 0.07), r * 0.09, Color(1, 1, 1, 0.3))
	# torso
	var body := _ellipse(r * 0.82 * lean, r * 1.0)
	v.draw_colored_polygon(_shift(body, Vector2(-r * 0.04, 0.0)), dark)
	v.draw_colored_polygon(body, skin)
	v.draw_colored_polygon(_scale_pts(_ellipse(r * 0.55, r * 0.7), 1.0, Vector2(r * 0.12, 0.0)), skin.lightened(0.1))
	# mawashi belt around the waist with a knot at the back
	var ring_pts := _ellipse(r * 0.7, r * 0.84, 36)
	ring_pts.append(ring_pts[0])
	v.draw_polyline(ring_pts, belt.darkened(0.3), r * 0.34, true)
	v.draw_polyline(ring_pts, belt, r * 0.26, true)
	v.draw_circle(Vector2(-r * 0.72, 0.0), r * 0.2, accent)
	v.draw_colored_polygon(PackedVector2Array([Vector2(-r * 0.8, -r * 0.1), Vector2(-r * 1.15, -r * 0.28), Vector2(-r * 1.1, -r * 0.02)]), accent)
	v.draw_colored_polygon(PackedVector2Array([Vector2(-r * 0.8, r * 0.1), Vector2(-r * 1.15, r * 0.28), Vector2(-r * 1.1, r * 0.02)]), accent.darkened(0.15))
	# head: hair at the back with a topknot, face toward the front
	v.draw_circle(Vector2(r * 0.18, 0.0), r * 0.46, Color("1B1B24"))
	v.draw_circle(Vector2(-r * 0.4, 0.0), r * 0.2, Color("1B1B24"))
	v.draw_circle(Vector2(-r * 0.42, -r * 0.05), r * 0.07, Color(1, 1, 1, 0.25))
	v.draw_circle(Vector2(r * 0.3, 0.0), r * 0.37, skin)
	_draw_face(v, u, r)
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

func _draw_oval(v: Control, c: Vector2, rx: float, ry: float, col: Color) -> void:
	v.draw_colored_polygon(_shift(_ellipse(rx, ry, 14), c), col)

func _shift(pts: PackedVector2Array, d: Vector2) -> PackedVector2Array:
	var out := PackedVector2Array()
	for p in pts:
		out.append(p + d)
	return out

func _scale_pts(pts: PackedVector2Array, k: float, d: Vector2) -> PackedVector2Array:
	var out := PackedVector2Array()
	for p in pts:
		out.append(p * k + d)
	return out

func _draw_face(v: Control, u: SumoEngine.Unit, r: float) -> void:
	var ink := Color("1B1B24")
	var ex := r * 0.45
	var ey := r * 0.15
	match u.action:
		"charge":      # fierce: narrowed eyes, angry brows, open mouth
			for s: float in [-1.0, 1.0]:
				v.draw_circle(Vector2(ex, s * ey), r * 0.055, ink)
				v.draw_line(Vector2(ex - r * 0.1, s * (ey + r * 0.14)), Vector2(ex + r * 0.1, s * (ey + r * 0.02)), ink, r * 0.06, true)
			v.draw_circle(Vector2(r * 0.6, 0.0), r * 0.06, ink)
		"stagger":     # wide eyes, round mouth
			for s: float in [-1.0, 1.0]:
				v.draw_circle(Vector2(ex, s * ey), r * 0.1, Color.WHITE)
				v.draw_circle(Vector2(ex + r * 0.02, s * ey), r * 0.05, ink)
			v.draw_circle(Vector2(r * 0.6, 0.0), r * 0.08, ink)
		"winded":      # tired: flat eyes, wavy mouth
			for s: float in [-1.0, 1.0]:
				v.draw_line(Vector2(ex - r * 0.06, s * ey), Vector2(ex + r * 0.06, s * ey), ink, r * 0.05, true)
			v.draw_line(Vector2(r * 0.58, -r * 0.08), Vector2(r * 0.58, r * 0.08), ink, r * 0.04, true)
		"guard":       # steady: dots with level brows
			for s: float in [-1.0, 1.0]:
				v.draw_circle(Vector2(ex, s * ey), r * 0.055, ink)
				v.draw_line(Vector2(ex - r * 0.1, s * (ey + r * 0.1)), Vector2(ex + r * 0.1, s * (ey + r * 0.1)), ink, r * 0.05, true)
		_:
			for s: float in [-1.0, 1.0]:
				v.draw_circle(Vector2(ex, s * ey), r * 0.055, ink)
			v.draw_line(Vector2(r * 0.58, -r * 0.07), Vector2(r * 0.58, r * 0.07), ink, r * 0.04, true)
	# cheek blush for charm
	for s: float in [-1.0, 1.0]:
		v.draw_circle(Vector2(r * 0.5, s * r * 0.27), r * 0.07, Color(1, 0.45, 0.4, 0.35))

func _draw_effects(v: Control) -> void:
	for r in _rings:
		var t := float(r["age"]) / 0.4
		var col := Color(0.55, 0.8, 1.0) if r.get("blue", false) else Color(1, 0.95, 0.75)
		v.draw_arc(r["pos"], 10.0 + 30.0 * t, 0.0, TAU, 28, Color(col, (1.0 - t) * 0.85 * float(r["strength"])), 2.4, true)
	for d in _dust:
		var t := float(d["life"]) / float(d["max"])
		v.draw_circle(d["p"], float(d["r"]) * (0.8 + t), Color(0.93, 0.86, 0.72, 0.5 * (1.0 - t)))

func _hud_chip(v: Control, i: int, c: Vector2, rot: float) -> void:
	var u := eng.units[i]
	var col: Color = Tok.RED if i == 0 else Tok.BLUE
	v.draw_set_transform(c, rot, Vector2.ONE)
	var chip := Rect2(Vector2(-300.0, -66.0), Vector2(600.0, 132.0))
	ArtLib.rr(v, Rect2(chip.position + Vector2(0, 8), chip.size), Tok.INK_DEEP, 40.0)
	ArtLib.rr(v, chip, Tok.INK_SOFT, 40.0, col, 6.0)
	v.draw_circle(Vector2(-246.0, -8.0), 26.0, col)
	v.draw_string(Tok.FONT, Vector2(-206.0, -14.0), player_names[i].to_upper() + "  ·  " + str(SumoData.character(_chars[i])["name"]).to_upper(), HORIZONTAL_ALIGNMENT_LEFT, 440, 32, Tok.IVORY)
	var f := clampf(u.stamina / float(u.spec["max_stamina"]), 0.0, 1.0)
	var tired := u.action == "winded" or f < 0.2
	var bar := Rect2(Vector2(-206.0, 2.0), Vector2(330.0, 30.0))
	ArtLib.rr(v, bar, Tok.INK_DEEP, 15.0)
	var fc: Color = Tok.GREEN if f > 0.45 else (Tok.GOLD if not tired else Tok.RED)
	if tired and int(_clock * 6.0) % 2 == 0:
		fc = Tok.IVORY
	if f > 0.01:
		ArtLib.rr(v, Rect2(bar.position, Vector2(bar.size.x * f, bar.size.y)), fc, 15.0)
	for k in life.rounds_to_win:
		v.draw_circle(Vector2(170.0 + k * 38.0, 17.0), 13.0, Tok.GOLD if k < life.round_wins[i] else Tok.INK_DEEP)
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

func _draw_hud(v: Control) -> void:
	var cy := _org.y + SumoData.CENTRE.y * _s
	var top := cy - (SumoData.RING_RADIUS + 30.0) * _s
	var bottom := cy + (SumoData.RING_RADIUS + 30.0) * _s
	_hud_chip(v, 0, Vector2(_vp.x * 0.5, bottom + 70.0), 0.0)
	_hud_chip(v, 1, Vector2(_vp.x * 0.5, maxf(top - 70.0, 110.0)), PI if mode == "local" else 0.0)

func _round_button(v: Control, c: Vector2, col: Color, enabled: bool, pressed: bool, ring_prog: float) -> float:
	var rad := 118.0 * (0.94 if pressed else 1.0)
	v.draw_circle(c + Vector2(0.0, 10.0), rad, Color(0, 0, 0, 0.35))
	v.draw_circle(c, rad, (col if enabled else col.darkened(0.6)).darkened(0.35))
	v.draw_circle(c - Vector2(0.0, 6.0), rad * 0.9, col if enabled else col.darkened(0.55))
	v.draw_arc(c - Vector2(0, 6.0), rad * 0.72, PI * 1.1, PI * 1.6, 12, Color(1, 1, 1, 0.35 if enabled else 0.12), 8.0, true)
	if ring_prog >= 0.0:
		v.draw_arc(c, rad + 13.0, -PI * 0.5, -PI * 0.5 + TAU * ring_prog, 48, Tok.GOLD if ring_prog >= 1.0 else Color(Tok.IVORY, 0.6), 8.0, true)
	return rad

func _draw_charge_button(v: Control, i: int, rot: float) -> void:
	var u := eng.units[i]
	var ready := u.charge_cd <= 0.0 and u.stamina >= SumoData.CHARGE_COST and not u.falling
	var col: Color = Tok.RED if i == 0 else Tok.BLUE
	var c := _charge_btn[i]
	var prog := 1.0 if u.charge_cd <= 0.0 else 1.0 - u.charge_cd / SumoData.CHARGE_COOLDOWN
	_round_button(v, c, col, ready, _charge_down[i] > 0.0, prog)
	v.draw_set_transform(c, rot, Vector2.ONE)
	var cc := Tok.IVORY if ready else Color(Tok.IVORY, 0.4)
	# two stacked chevrons pointing "forward" (up on the screen for the bottom player)
	for k in 2:
		var y := -22.0 + k * 40.0
		v.draw_colored_polygon(PackedVector2Array([Vector2(0, y - 36), Vector2(46, y + 6), Vector2(26, y + 18), Vector2(0, y - 14), Vector2(-26, y + 18), Vector2(-46, y + 6)]), cc)
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

func _draw_guard_button(v: Control, i: int, rot: float) -> void:
	var u := eng.units[i]
	var ready := u.stamina > SumoData.MIN_GUARD_STAMINA and not u.falling
	var c := _guard_btn[i]
	_round_button(v, c, Color("4DA3FF") if i == 1 else Color("3E7BD8"), ready, _guard_down[i], -1.0)
	v.draw_set_transform(c, rot, Vector2.ONE)
	var cc := Tok.IVORY if ready else Color(Tok.IVORY, 0.4)
	var shield := PackedVector2Array([Vector2(-48, -50), Vector2(48, -50), Vector2(48, 6), Vector2(0, 58), Vector2(-48, 6)])
	v.draw_colored_polygon(shield, cc)
	v.draw_colored_polygon(PackedVector2Array([Vector2(-30, -34), Vector2(30, -34), Vector2(30, 0), Vector2(0, 36), Vector2(-30, 0)]), Color(0.18, 0.4, 0.8, 0.9))
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

func _draw_stick(v: Control, i: int) -> void:
	var col: Color = Tok.RED if i == 0 else Tok.BLUE
	var vis: Dictionary = _stick_vis[i]
	var base: Vector2 = _stick_home[i]
	var knob: Vector2 = base
	var active := not vis.is_empty()
	if active:
		base = vis["center"]
		knob = vis["pos"]
	var a := 0.9 if active else 0.45
	v.draw_circle(base, 150.0, Color(0, 0, 0, 0.28 * a))
	v.draw_arc(base, 150.0, 0.0, TAU, 56, Color(col, a), 8.0, true)
	v.draw_arc(base, 106.0, 0.0, TAU, 48, Color(Tok.IVORY, 0.12 * a), 3.0, true)
	v.draw_circle(knob + Vector2(0.0, 7.0), 70.0, Color(0, 0, 0, 0.35 * a))
	v.draw_circle(knob, 70.0, Color(col.darkened(0.3), a))
	v.draw_circle(knob - Vector2(0, 5.0), 62.0, Color(col, a))
	v.draw_arc(knob - Vector2(0, 5.0), 44.0, PI * 1.1, PI * 1.6, 10, Color(1, 1, 1, 0.4 * a), 6.0, true)

func _draw_controls(v: Control) -> void:
	_draw_stick(v, 0)
	_draw_charge_button(v, 0, 0.0)
	_draw_guard_button(v, 0, 0.0)
	if mode == "local":
		_draw_stick(v, 1)
		_draw_charge_button(v, 1, PI)
		_draw_guard_button(v, 1, PI)
