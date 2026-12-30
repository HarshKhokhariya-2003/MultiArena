extends GameBase
## Sword Duel scene. Simulation: SwordEngine (pure, tested). Draws the arena and two top-down fighters with an animated sword
## (windup, swing with trail, recovery, raised guard, dodge afterimages, stun, knock-out, victory pose), reads a floating stick plus
## Attack (tap = light, hold = heavy), Block (hold) and Dodge per player, and reports rounds to the lifecycle.
## Touch zone ids: 0/1 stick, 2/3 Attack, 4/5 Block, 6/7 Dodge.

var eng: SwordEngine
var bot: SwordAI
var _view: Control
var _org := Vector2.ZERO
var _s := 3.0
var _vp := Vector2(1080, 1920)
var _sticks: Array[StickInput] = [StickInput.new(150.0, 0.1), StickInput.new(150.0, 0.1)]
var _stick_vis: Array[Dictionary] = [{}, {}]
var _stick_home: Array[Vector2] = [Vector2.ZERO, Vector2.ZERO]
var _btn: Array[Array] = [[Vector2.ZERO, Vector2.ZERO, Vector2.ZERO], [Vector2.ZERO, Vector2.ZERO, Vector2.ZERO]]   # per player: attack, block, dodge
var _down: Array[Array] = [[false, false, false], [false, false, false]]
var _sparks: Array[Dictionary] = []
var _pops: Array[Dictionary] = []
var _shake := 0.0
var _banner := ""
var _banner_t := 0.0
var _result_sent := false
var _quality := "high"
var _reduce := false
var _clock := 0.0
var _chars: Array[String] = ["champion", "champion"]
var _arena_id := "courtyard"
var _decor: Array[Vector3] = []
var _trail_prev: Array[float] = [0.0, 0.0]
var _ko_count := 0
const ART := 1.25   # fighters are drawn a little larger than their collision circle so the details read on a phone

func _game_setup() -> void:
	game_id = "swordDuel"
	sound_pack = "swordDuel"
	_quality = str(Save.setting("quality"))
	_reduce = bool(Save.setting("reduce_motion"))
	life.points_to_win = 1
	_arena_id = str(Router.args.get("arena", "courtyard"))
	_chars[0] = str(Router.args.get("fighter", SwordData.DEFAULT_FIGHTER))
	var p2 := str(Router.args.get("fighter2", ""))
	if p2 == "" or mode == "ai":
		var pool: Array[String] = []
		for c in SwordData.CHARACTERS:
			if c["id"] != _chars[0]:
				pool.append(str(c["id"]))
		p2 = pool[randi() % pool.size()]
	_chars[1] = p2
	var secs := float(Router.args.get("seconds", 0))
	eng = SwordEngine.new(_chars[0], _chars[1], _arena_id, secs, SwordAI.speed_scale_for(difficulty) if mode == "ai" else 1.0)
	if mode == "ai":
		bot = SwordAI.new(difficulty, randi(), 1)
		player_names = [Save.profile_name("You"), "Computer"]
	else:
		player_names = ["Red", "Blue"]
	var rs := RandomNumberGenerator.new()
	rs.seed = 9
	for i in 80:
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

func _floor_centre() -> Vector2:
	return SwordData.FLOOR.get_center()

func _layout() -> void:
	_vp = get_viewport_rect().size
	_s = _vp.x * 0.86 / SwordData.FLOOR.size.x
	var cy := _vp.y * (0.40 if mode == "ai" else 0.5)
	_org = Vector2(_vp.x * 0.5, cy) - _floor_centre() * _s
	countdown_offset = Vector2(0.0, cy - _vp.y * 0.5 - 120.0)
	var half_h := SwordData.FLOOR.size.y * 0.5 * _s + 22.0 * _s
	var bottom := cy + half_h
	var chip_h := 170.0
	var y0 := bottom + chip_h * 0.85
	var h := _vp.y - y0
	var by := y0 + h * 0.5
	var zones: Array[Dictionary] = []
	zones.append({"player": 6, "rect": Rect2(_vp.x * 0.72, by, _vp.x * 0.28, _vp.y - by)})
	zones.append({"player": 4, "rect": Rect2(_vp.x * 0.72, y0, _vp.x * 0.28, by - y0)})
	zones.append({"player": 2, "rect": Rect2(_vp.x * 0.42, y0, _vp.x * 0.30, h)})
	zones.append({"player": 0, "rect": Rect2(0.0, y0, _vp.x * 0.42, h)})
	_stick_home[0] = Vector2(_vp.x * 0.21, by)
	_btn[0][0] = Vector2(_vp.x * 0.57, by)
	_btn[0][1] = Vector2(_vp.x * 0.85, by - 105.0)
	_btn[0][2] = Vector2(_vp.x * 0.85, by + 105.0)
	if mode == "local":
		var top := cy - half_h
		var th := top - chip_h * 0.85
		var tby := th * 0.58
		zones.append({"player": 7, "rect": Rect2(0.0, 0.0, _vp.x * 0.28, tby)})
		zones.append({"player": 5, "rect": Rect2(0.0, tby, _vp.x * 0.28, th - tby)})
		zones.append({"player": 3, "rect": Rect2(_vp.x * 0.28, 0.0, _vp.x * 0.30, th)})
		zones.append({"player": 1, "rect": Rect2(_vp.x * 0.58, 0.0, _vp.x * 0.42, th)})
		_stick_home[1] = Vector2(_vp.x * 0.79, tby)
		_btn[1][0] = Vector2(_vp.x * 0.43, tby)
		_btn[1][1] = Vector2(_vp.x * 0.15, tby + 105.0)
		_btn[1][2] = Vector2(_vp.x * 0.15, tby - 105.0)
	touch.set_zones(zones)

func _on_began(p: int, _i: int, pos: Vector2) -> void:
	if p < 2:
		_sticks[p].begin(pos)
		_stick_vis[p] = {"center": pos, "pos": pos}
	elif p < 4:
		eng.attack_input(p - 2, true)
		_down[p - 2][0] = true
	elif p < 6:
		eng.block_input(p - 4, true)
		_down[p - 4][1] = true
	else:
		eng.dodge_input(p - 6, true)
		_down[p - 6][2] = true

func _on_moved(p: int, _i: int, pos: Vector2, _r: Vector2) -> void:
	if p < 2:
		_sticks[p].move(pos)
		_push_stick(p)
		var c: Vector2 = _stick_vis[p]["center"]
		_stick_vis[p]["pos"] = c + (pos - c).limit_length(_sticks[p].radius)

func _push_stick(p: int) -> void:
	var v: Vector2 = _sticks[p].value
	# the top player in two-player mode sees the arena turned round, so their stick is turned round too
	eng.set_stick(p, -v if (p == 1 and mode == "local") else v)

func _on_ended(p: int, _i: int, _pos: Vector2, _st: Vector2, _h: int, _c: bool) -> void:
	if p < 2:
		_sticks[p].end()
		eng.set_stick(p, Vector2.ZERO)
		_stick_vis[p] = {}
	elif p < 4:
		eng.attack_input(p - 2, false)
		_down[p - 2][0] = false
	elif p < 6:
		eng.block_input(p - 4, false)
		_down[p - 4][1] = false
	else:
		eng.dodge_input(p - 6, false)
		_down[p - 6][2] = false

func _game_reset() -> void:
	eng.reset_round()
	if bot != null:
		bot.reset()
	_result_sent = false
	_sparks.clear()
	_pops.clear()
	_banner = ""
	_shake = 0.0
	_ko_count = 0
	for i in 2:
		_sticks[i].end()
		_stick_vis[i] = {}
		_down[i] = [false, false, false]

func _game_step(dt: float) -> void:
	if bot != null:
		var c := bot.update(eng, dt)
		eng.set_stick(1, c["stick"])
		eng.attack_input(1, c["attack"])
		eng.block_input(1, c["block"])
		eng.dodge_input(1, c["dodge"])
	var was_level := eng.sudden_death
	eng.step(dt)
	for ev in eng.take_events():
		_on_event(ev)
	if eng.sudden_death and not was_level:
		_banner = "SUDDEN DEATH!"
		_banner_t = 1.6
	if not eng.resolution.is_empty() and _banner == "":
		match str(eng.resolution["reason"]):
			"doubleko": _banner = "DOUBLE KO!"
			"time": _banner = "TIME!"
			"stalemate": _banner = "STALEMATE"
			_: _banner = "KO!"
		_banner_t = 1.2
	if not _result_sent and not eng.result.is_empty():
		_result_sent = true
		life.award_point(int(eng.result["winner"]), "sd-r%d" % life.round_no)

func _on_event(ev: Dictionary) -> void:
	var pos: Vector2 = ev["pos"]
	match str(ev["type"]):
		"swing":
			var heavy := str(ev["kind"]) == "heavy"
			Audio.play("swordDuel/swingHeavy" if heavy else "swordDuel/swingLight", "Gameplay", -5.0 if heavy else -8.0, 0.08)
		"hit":
			var heavy := bool(ev["heavy"])
			Audio.play("swordDuel/hitHeavy" if heavy else "swordDuel/hit", "Gameplay", -1.0 if heavy else -4.0, 0.06)
			Save.haptic(34 if heavy else 18)
			_burst(pos, 14 if heavy else 8, 330.0 if heavy else 230.0, Color("FFE066"))
			if not _reduce:
				_shake = maxf(_shake, 9.0 if heavy else 4.0)
		"block":
			var perfect := bool(ev["perfect"])
			Audio.play("swordDuel/perfect" if perfect else "swordDuel/block", "Gameplay", -2.0, 0.04)
			Save.haptic(30 if perfect else 14)
			_burst(pos, 14 if perfect else 7, 260.0, Color("9FE3FF") if perfect else Color("DDE8FF"))
			if perfect:
				_pops.append({"pos": pos, "text": "PERFECT!", "age": 0.0, "col": Color("9FE3FF")})
				if not _reduce:
					_shake = maxf(_shake, 5.0)
		"clash":
			Audio.play("swordDuel/clash", "Gameplay", -1.0, 0.03)
			Save.haptic(30)
			_burst(pos, 16, 300.0, Color("FFF2B0"))
			if not _reduce:
				_shake = maxf(_shake, 7.0)
		"dodge":
			Audio.play("swordDuel/dodge", "Gameplay", -6.0, 0.08)
		"dodged":
			Save.haptic(10)
			_pops.append({"pos": pos, "text": "DODGE", "age": 0.0, "col": Color("7BE0A0")})
		"guardbreak":
			Audio.play("swordDuel/guardBreak", "Gameplay", -1.0, 0.03)
			Save.haptic(36)
			_burst(pos, 16, 280.0, Color("FFD36B"))
			_pops.append({"pos": pos, "text": "GUARD BREAK", "age": 0.0, "col": Color("FFD36B")})
			if not _reduce:
				_shake = maxf(_shake, 8.0)
		"ko":
			Audio.play("swordDuel/ko", "Gameplay", -2.0, 0.03)
			Save.haptic(40)
			_burst(pos, 20, 320.0, Color("FFFFFF"))
			if not _reduce:
				_shake = maxf(_shake, 12.0)

func _burst(pos: Vector2, count: int, speed: float, col: Color) -> void:
	var n := count if _quality == "high" else (count / 2 if _quality == "medium" else 0)
	for i in n:
		var a := randf() * TAU
		_sparks.append({"p": pos, "v": Vector2(cos(a), sin(a)) * speed * randf_range(0.3, 1.0), "life": 0.0, "max": randf_range(0.25, 0.55), "r": randf_range(1.2, 2.6), "c": col})
	if _sparks.size() > 120:
		_sparks = _sparks.slice(_sparks.size() - 120)

func _game_round_won(_w: int) -> void:
	var g := life.generation
	await get_tree().create_timer(1.4).timeout
	if g == life.generation:
		finish_round()

func _game_stats_line() -> String:
	return "Hits %d – %d  ·  Blocks %d – %d  ·  Dodges %d – %d" % [eng.hits[0], eng.hits[1], eng.blocks[0], eng.blocks[1], eng.dodges[0], eng.dodges[1]]

func _game_process(delta: float, _a: float) -> void:
	_clock += delta
	for d in _sparks:
		d["life"] = float(d["life"]) + delta
		d["p"] = (d["p"] as Vector2) + (d["v"] as Vector2) * delta
		d["v"] = (d["v"] as Vector2) * (1.0 - 4.0 * delta)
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

func _paint() -> void:
	var v := _view
	var a := eng.arena
	_draw_bg(v, a)
	var off := Vector2(randf_range(-1, 1), randf_range(-1, 1)) * _shake if _shake > 0.0 else Vector2.ZERO
	_xf(v, Vector2.ZERO, 0.0, off)
	_draw_floor(v, a)
	for i in 2:
		_draw_shadow(v, i, off)
	var order := [1, 0] if eng.fighters[0].state == "defeated" else [0, 1]
	for i in order:
		_draw_fighter(v, i, off)
	_xf(v, Vector2.ZERO, 0.0, off)
	_draw_effects(v)
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	_draw_pops(v)
	_draw_hud(v)
	_draw_controls(v)
	if _banner != "":
		var al := clampf(_banner_t * 3.0, 0.0, 1.0) if eng.resolution.is_empty() else 1.0
		var bp := Vector2(0.0, _org.y + _floor_centre().y * _s + 50.0)
		v.draw_string_outline(Tok.FONT, bp, _banner, HORIZONTAL_ALIGNMENT_CENTER, _vp.x, 140, 22, Color(Tok.INK_DEEP, al))
		v.draw_string(Tok.FONT, bp, _banner, HORIZONTAL_ALIGNMENT_CENTER, _vp.x, 140, Color(Tok.GOLD, al))

## Sets the drawing transform: arena units -> screen, with an optional local origin and rotation.
func _xf(v: Control, local_pos: Vector2, rot: float, off: Vector2 = Vector2.ZERO, k: float = 1.0) -> void:
	v.draw_set_transform(_org + off + local_pos * _s, rot, Vector2(_s * k, _s * k))

func _draw_bg(v: Control, a: Dictionary) -> void:
	var top := _col(a["bg_top"])
	var bot := _col(a["bg_bottom"])
	var n := 12
	for i in n:
		v.draw_rect(Rect2(0.0, _vp.y * i / n, _vp.x, _vp.y / n + 1.0), top.lerp(bot, float(i) / (n - 1)))
	if _quality == "low":
		return
	var deco := _col(a["deco"])
	var acc := _col(a["accent"])
	match str(a["id"]):
		"courtyard":
			var y := 0.0
			var row := 0
			while y < _vp.y:
				v.draw_line(Vector2(0, y), Vector2(_vp.x, y), Color(0, 0, 0, 0.16), 3.0)
				var x := 90.0 if row % 2 == 0 else 0.0
				while x < _vp.x:
					v.draw_line(Vector2(x, y), Vector2(x, y + 110.0), Color(0, 0, 0, 0.12), 3.0)
					x += 180.0
				y += 110.0
				row += 1
		"bamboo":
			for st in _decor:
				var x := st.x * _vp.x
				var w := 14.0 + st.z * 18.0
				var gcol := deco.darkened(0.25 * st.y).lightened(0.1 * st.z)
				v.draw_rect(Rect2(x - w * 0.5, 0.0, w, _vp.y), Color(gcol, 0.55))
				var yy := fmod(st.y * 300.0, 240.0)
				while yy < _vp.y:
					v.draw_rect(Rect2(x - w * 0.5 - 2.0, yy, w + 4.0, 5.0), Color(gcol.darkened(0.3), 0.7))
					yy += 240.0
			v.draw_rect(Rect2(0, 0, _vp.x, _vp.y), Color(0, 0.05, 0, 0.18))
			for k in 3:
				v.draw_circle(Vector2(_vp.x * (0.2 + k * 0.3), 140.0 + k * 40.0), 26.0, Color(acc, 0.55))
		"desert":
			v.draw_circle(Vector2(_vp.x * 0.78, 250.0), 150.0, Color("FFE2A0", 0.35))
			v.draw_circle(Vector2(_vp.x * 0.78, 250.0), 100.0, Color("FFF2C8", 0.8))
			for layer in 3:
				var pts := PackedVector2Array([Vector2(0, _vp.y), Vector2(0, _vp.y * (0.86 - layer * 0.05))])
				for k in 9:
					pts.append(Vector2(_vp.x * k / 8.0, _vp.y * (0.84 - layer * 0.05) - 40.0 * sin(k * 1.3 + layer * 2.0)))
				pts.append(Vector2(_vp.x, _vp.y))
				v.draw_colored_polygon(pts, Color(deco.darkened(0.12 * layer), 0.7))
			for k in 3:
				var cx := _vp.x * (0.15 + k * 0.35)
				v.draw_rect(Rect2(cx - 40.0, 40.0, 80.0, 230.0), Color(deco.darkened(0.25), 0.7))
				v.draw_rect(Rect2(cx - 52.0, 40.0, 104.0, 26.0), Color(deco.lightened(0.15), 0.8))
		"moonlight":
			for st in _decor:
				v.draw_circle(Vector2(st.x * _vp.x, st.y * _vp.y * 0.7), 1.2 + st.z * 2.0, Color(1, 1, 1, 0.25 + 0.5 * (0.5 + 0.5 * sin(_clock * (0.8 + st.z * 2.0) + st.x * 30.0))))
			v.draw_circle(Vector2(_vp.x * 0.75, 230.0), 170.0, Color(acc, 0.12))
			v.draw_circle(Vector2(_vp.x * 0.75, 230.0), 105.0, Color("EAF0FF"))
			v.draw_circle(Vector2(_vp.x * 0.75 - 28.0, 214.0), 105.0 * 0.92, Color("DDE6FA"))
			for k in 4:
				var cx := _vp.x * (0.1 + k * 0.27)
				v.draw_rect(Rect2(cx - 26.0, _vp.y - 420.0, 52.0, 420.0), Color(deco, 0.8))

func _draw_floor(v: Control, a: Dictionary) -> void:
	var fl := SwordData.FLOOR
	var base := _col(a["floor"])
	var alt := _col(a["floor_alt"])
	var trim := _col(a["trim"])
	var accent := _col(a["accent"])
	var m := 12.0
	var plat := fl.grow(m)
	for k in 3:
		ArtLib.rr(v, Rect2(plat.position + Vector2(0, 12.0 + k * 3.0), plat.size), Color(0, 0, 0, 0.13), 9.0)
	ArtLib.rr(v, Rect2(plat.position + Vector2(0, 9.0), plat.size), base.darkened(0.6), 9.0)       # visible thickness
	ArtLib.rr(v, plat, trim.darkened(0.15), 9.0)
	ArtLib.rr(v, plat.grow(-2.5), trim, 8.0)
	ArtLib.rr(v, fl.grow(2.0), base.darkened(0.25), 4.0)
	var id := str(a["id"])
	var cols := 6
	var tw := fl.size.x / cols
	if id == "bamboo":
		var rows := 8
		var th := fl.size.y / rows
		for r in rows:
			var rc := base if r % 2 == 0 else alt
			v.draw_rect(Rect2(fl.position.x, fl.position.y + r * th, fl.size.x, th), rc)
			v.draw_line(Vector2(fl.position.x, fl.position.y + r * th), Vector2(fl.end.x, fl.position.y + r * th), Color(0, 0, 0, 0.35), 0.9)
			var jx := fl.position.x + fmod(r * 97.0 + 40.0, fl.size.x)
			v.draw_line(Vector2(jx, fl.position.y + r * th), Vector2(jx, fl.position.y + (r + 1) * th), Color(0, 0, 0, 0.3), 0.8)
			if _quality == "high":
				v.draw_line(Vector2(fl.position.x + 8.0, fl.position.y + (r + 0.5) * th), Vector2(fl.end.x - 20.0 - r * 7.0, fl.position.y + (r + 0.5) * th), Color(0, 0, 0, 0.08), 0.8)
	else:
		var rows := 6
		var th := fl.size.y / rows
		for r in rows:
			for c in cols:
				var rc := base if (r + c) % 2 == 0 else alt
				v.draw_rect(Rect2(fl.position.x + c * tw, fl.position.y + r * th, tw + 0.5, th + 0.5), rc)
		for c in cols + 1:
			v.draw_line(Vector2(fl.position.x + c * tw, fl.position.y), Vector2(fl.position.x + c * tw, fl.end.y), Color(0, 0, 0, 0.22), 0.8)
		for r in rows + 1:
			v.draw_line(Vector2(fl.position.x, fl.position.y + r * th), Vector2(fl.end.x, fl.position.y + r * th), Color(0, 0, 0, 0.22), 0.8)
		if _quality == "high" and id == "desert":
			for st in _decor:
				v.draw_line(Vector2(fl.position.x + st.x * fl.size.x, fl.position.y + st.y * fl.size.y), Vector2(fl.position.x + st.x * fl.size.x + 14.0 * st.z, fl.position.y + st.y * fl.size.y + 8.0), Color(0, 0, 0, 0.18), 0.8)
	var hh := fl.size.y * 0.5
	ArtLib.duel_wash(v, Rect2(fl.position, Vector2(fl.size.x, hh)), Rect2(fl.position + Vector2(0.0, hh), Vector2(fl.size.x, hh)), 4.0, 0.1)
	# centre emblem and start marks
	var c0 := fl.get_center()
	if _quality != "low":
		ArtLib.spark(v, c0, 52.0, Color(Tok.GOLD, 0.22))
	var glow := 0.5 + 0.5 * sin(_clock * 1.6) if id == "moonlight" else 0.0
	v.draw_arc(c0, 34.0, 0.0, TAU, 48, Color(accent, 0.45 + 0.25 * glow), 2.2, true)
	v.draw_arc(c0, 22.0, 0.0, TAU, 40, Color(accent, 0.3), 1.2, true)
	for k in 8:
		var ang := k * TAU / 8.0
		v.draw_line(c0 + Vector2(cos(ang), sin(ang)) * 22.0, c0 + Vector2(cos(ang), sin(ang)) * 34.0, Color(accent, 0.4), 1.2)
	v.draw_arc(SwordData.START_P1, 20.0, 0.0, TAU, 24, Color(Tok.RED, 0.45), 1.6, true)
	v.draw_arc(SwordData.START_P2, 20.0, 0.0, TAU, 24, Color(Tok.BLUE, 0.45), 1.6, true)
	# corner studs
	for corner: Vector2 in [fl.position, Vector2(fl.end.x, fl.position.y), fl.end, Vector2(fl.position.x, fl.end.y)]:
		v.draw_circle(corner + (fl.get_center() - corner).normalized() * 3.0, 3.2, accent.darkened(0.15))
		v.draw_circle(corner + (fl.get_center() - corner).normalized() * 3.0 - Vector2(0.8, 0.8), 1.2, Color(1, 1, 1, 0.5))

# ---- drawing: fighters -------------------------------------------------------------
func _player_col(i: int) -> Color:
	return Tok.RED if i == 0 else Tok.BLUE

func _draw_shadow(v: Control, i: int, off: Vector2) -> void:
	var f := eng.fighters[i]
	_xf(v, f.pos, 0.0, off)
	var dead := f.state == "defeated"
	v.draw_circle(Vector2(1.5, 3.5), SwordData.RADIUS * 1.05 * ART, Color(0, 0, 0, 0.28))
	v.draw_arc(Vector2.ZERO, SwordData.RADIUS * 1.18 * ART, 0.0, TAU, 32, Color(_player_col(i), 0.25 if dead else 0.6), 1.7, true)

func _body_tint(f: SwordEngine.Fighter, c: Color) -> Color:
	if f.hit_flash > 0.0:
		return c.lerp(Color(1.0, 0.6, 0.55), f.hit_flash / 0.25 * 0.6)
	return c

func _sword_angle(f: SwordEngine.Fighter) -> float:
	# angle of the blade relative to the facing direction (0 = straight ahead, + = to the right)
	var idle := -0.3
	var sd := f.swing_dir
	var sweep := 1.5 if f.kind == "heavy" else 1.2
	var sp := eng.spec_of(f)
	match f.state:
		"windup":
			var k := clampf(f.state_t / (float(sp["windup"]) * float(f.spec["time_scale"])), 0.0, 1.0)
			return lerpf(idle, sweep * sd, k * k)
		"attacking":
			var k := clampf(f.state_t / (float(sp["active"]) * float(f.spec["time_scale"])), 0.0, 1.0)
			return lerpf(sweep * sd, -sweep * sd, k)
		"recovery":
			var k := clampf(f.state_t / (float(sp["recovery"]) * float(f.spec["time_scale"])), 0.0, 1.0)
			return lerpf(-sweep * sd, idle, k * k)
		"hitstun":
			return 0.9
		"guardbreak":
			return 1.2
	return idle + sin(_clock * 2.2 + f.idx) * 0.04

func _draw_fighter(v: Control, i: int, off: Vector2) -> void:
	var f := eng.fighters[i]
	var ch := SwordData.character(_chars[i])
	var prim := _col(ch["primary"] as String)
	var sec := _col(ch["secondary"] as String)
	var dead := f.state == "defeated"
	var win := (not eng.resolution.is_empty() and int(eng.resolution["winner"]) == i) or (not eng.result.is_empty() and int(eng.result["winner"]) == i)
	var rot := f.face
	var bob := 0.0
	var squash := Vector2.ONE
	if f.state == "windup":
		squash = Vector2(0.94, 1.04)
	elif f.state == "hitstun":
		squash = Vector2(0.9, 1.08)
	elif f.state == "attacking":
		squash = Vector2(1.08, 0.94)
	if win:
		bob = sin(_clock * 9.0) * 1.2
	var p := f.pos + Vector2(0.0, bob)
	# afterimages while dodging
	if f.state == "dodging" and _quality != "low":
		for k in 3:
			var gp := p - f.dodge_dir * (5.0 + k * 7.0)
			_xf(v, gp, rot, off, ART)
			v.draw_circle(Vector2.ZERO, 11.0, Color(prim, 0.22 - k * 0.06))
			v.draw_circle(Vector2(1.0, 0.0), 7.0, Color(sec, 0.16 - k * 0.04))
	_xf(v, p, rot, off, ART)
	var al := 0.5 if dead else 1.0
	# cape / back
	var capec := _body_tint(f, sec.darkened(0.1))
	if _chars[i] == "shadow":
		capec = _body_tint(f, prim.darkened(0.45))
	v.draw_colored_polygon(_ellipse(Vector2(-7.0, 0.0), 9.0 * squash.x, 12.5 * squash.y), Color(capec, al))
	# feet stepping
	var st := sin(f.phase * 2.0) * 6.0 if f.vel.length() > 20.0 else 0.0
	for s: float in [-1.0, 1.0]:
		v.draw_colored_polygon(_ellipse(Vector2(st * s + 1.0, s * 5.5), 5.0, 3.0), Color(Color("3A2E2A"), al))
	# torso
	var body := _body_tint(f, prim)
	v.draw_colored_polygon(_ellipse(Vector2(0.0, 0.0), 9.5 * squash.x, 12.0 * squash.y), Color(body.darkened(0.25), al))
	v.draw_colored_polygon(_ellipse(Vector2(0.5, 0.0), 8.2 * squash.x, 10.4 * squash.y), Color(body, al))
	v.draw_colored_polygon(_ellipse(Vector2(2.0, -2.0), 3.6, 4.4), Color(body.lightened(0.2), 0.55 * al))
	# belt / sash in the second colour
	v.draw_line(Vector2(-2.0, -10.0), Vector2(-2.0, 10.0), Color(sec, al), 2.2, true)
	v.draw_line(Vector2(2.5, -9.0), Vector2(2.5, 9.0), Color(_player_col(i), al), 2.0, true)
	# shoulders
	for s: float in [-1.0, 1.0]:
		var sc := body.lightened(0.12) if _chars[i] != "warrior" else Color("E0B48A")
		v.draw_circle(Vector2(0.0, s * 11.0), 4.8, Color(sc.darkened(0.2), al))
		v.draw_circle(Vector2(0.0, s * 11.0) + Vector2(0.4, -0.4), 4.0, Color(sc, al))
	# off hand: shield (guardian always carries a big one; everyone raises a small one when blocking)
	var blocking := f.state == "blocking"
	if _chars[i] == "guardian" or blocking:
		var big := _chars[i] == "guardian"
		var sr := 9.5 if big else 7.0
		var spos := Vector2(7.0 if blocking else 3.0, -11.0 if not blocking else -6.5)
		v.draw_circle(spos, sr, Color(sec.darkened(0.3), al))
		v.draw_circle(spos, sr * 0.82, Color(prim.lightened(0.1), al))
		v.draw_circle(spos, sr * 0.28, Color(sec, al))
	else:
		v.draw_circle(Vector2(5.0, -10.0), 2.6, Color("E8B98F", al))
	# head
	_draw_head(v, i, f, prim, sec, al)
	# sword (drawn in the hand on the right side of the fighter)
	if not dead:
		_draw_sword(v, i, f, ch, win)
	if f.state == "guardbreak":
		for k in 3:
			var ang := _clock * 5.0 + k * TAU / 3.0
			v.draw_set_transform(_org + off + p * _s, 0.0, Vector2(_s * ART, _s * ART))
			v.draw_circle(Vector2(cos(ang), sin(ang)) * 11.0, 2.2, Color(Tok.GOLD))
			v.draw_set_transform(_org + off + p * _s, rot, Vector2(_s * ART, _s * ART))
	if blocking and f.block_t <= SwordData.PERFECT_WINDOW:
		v.draw_arc(Vector2.ZERO, 17.0, -SwordData.BLOCK_ARC, SwordData.BLOCK_ARC, 18, Color("9FE3FF", 0.9), 1.8, true)
	elif blocking:
		v.draw_arc(Vector2.ZERO, 17.0, -SwordData.BLOCK_ARC, SwordData.BLOCK_ARC, 18, Color("DDE8FF", 0.35), 1.2, true)
	if win and _quality != "low":
		v.draw_set_transform(_org + off + p * _s, 0.0, Vector2(_s * ART, _s * ART))
		for k in 5:
			var ang := _clock * 2.0 + k * TAU / 5.0
			var rr := 20.0 + 2.0 * sin(_clock * 6.0 + k)
			v.draw_circle(Vector2(cos(ang), sin(ang)) * rr, 1.8, Color(Tok.GOLD, 0.9))

func _draw_head(v: Control, i: int, f: SwordEngine.Fighter, prim: Color, sec: Color, al: float) -> void:
	var id := _chars[i]
	var hc := _body_tint(f, Color("E8B98F"))
	var helm := _body_tint(f, prim.lightened(0.18))
	match id:
		"shadow":
			v.draw_circle(Vector2(1.5, 0.0), 7.6, Color(prim.darkened(0.55), al))
			v.draw_circle(Vector2(2.5, 0.0), 6.4, Color(prim.darkened(0.3), al))
			v.draw_circle(Vector2(6.0, -2.2), 1.1, Color(sec, al))
			v.draw_circle(Vector2(6.0, 2.2), 1.1, Color(sec, al))
			v.draw_colored_polygon(PackedVector2Array([Vector2(-5, -2), Vector2(-14, 0), Vector2(-5, 2)]), Color(sec.darkened(0.2), al))
		"samurai":
			v.draw_circle(Vector2(1.0, 0.0), 7.0, Color(hc, al))
			v.draw_circle(Vector2(0.0, 0.0), 6.4, Color("1F1A1A", al))                  # hair
			v.draw_circle(Vector2(-6.5, 0.0), 2.6, Color("1F1A1A", al))                 # topknot
			v.draw_line(Vector2(2.5, -6.6), Vector2(2.5, 6.6), Color(sec, al), 1.8, true)  # headband
			v.draw_circle(Vector2(5.4, -2.0), 0.9, Color("2A1E1A", al))
			v.draw_circle(Vector2(5.4, 2.0), 0.9, Color("2A1E1A", al))
		"warrior":
			v.draw_circle(Vector2(1.0, 0.0), 7.4, Color(helm.darkened(0.1), al))
			v.draw_circle(Vector2(1.5, 0.0), 6.2, Color(helm, al))
			for s: float in [-1.0, 1.0]:                                                # horns
				v.draw_colored_polygon(PackedVector2Array([Vector2(0, s * 6.0), Vector2(-1.5, s * 12.5), Vector2(3.5, s * 7.5)]), Color("F2E3C6", al))
			v.draw_line(Vector2(7.0, -3.0), Vector2(7.0, 3.0), Color("2A1E1A", al), 1.4, true)
		"guardian":
			v.draw_circle(Vector2(1.0, 0.0), 7.8, Color(helm.darkened(0.15), al))
			v.draw_circle(Vector2(1.5, 0.0), 6.6, Color(helm, al))
			v.draw_line(Vector2(-5.0, 0.0), Vector2(6.0, 0.0), Color(sec, al), 2.4, true)
			v.draw_line(Vector2(7.0, -3.2), Vector2(7.0, 3.2), Color("2A1E1A", al), 1.4, true)
		"champion":
			v.draw_circle(Vector2(1.0, 0.0), 7.4, Color(helm.darkened(0.1), al))
			v.draw_circle(Vector2(1.5, 0.0), 6.2, Color(helm, al))
			for k in 5:                                                                  # crown points
				var ang := -1.2 + k * 0.6
				v.draw_colored_polygon(PackedVector2Array([Vector2(cos(ang - 0.18), sin(ang - 0.18)) * 6.4 + Vector2(1.0, 0), Vector2(cos(ang), sin(ang)) * 10.0 + Vector2(1.0, 0), Vector2(cos(ang + 0.18), sin(ang + 0.18)) * 6.4 + Vector2(1.0, 0)]), Color(Tok.GOLD, al))
			v.draw_line(Vector2(7.0, -3.0), Vector2(7.0, 3.0), Color("2A1E1A", al), 1.4, true)
		_:   # knight
			v.draw_circle(Vector2(1.0, 0.0), 7.6, Color(helm.darkened(0.15), al))
			v.draw_circle(Vector2(1.5, 0.0), 6.4, Color(helm, al))
			v.draw_line(Vector2(-8.0, 0.0), Vector2(5.0, 0.0), Color(sec, al), 2.6, true)   # plume
			v.draw_line(Vector2(7.0, -3.2), Vector2(7.0, 3.2), Color("2A1E1A", al), 1.4, true)
	if f.state == "hitstun" or f.state == "guardbreak":
		# dazed brow line
		v.draw_line(Vector2(4.5, -4.0), Vector2(6.5, -2.0), Color(0, 0, 0, 0.6), 1.0, true)
		v.draw_line(Vector2(4.5, 4.0), Vector2(6.5, 2.0), Color(0, 0, 0, 0.6), 1.0, true)

func _draw_sword(v: Control, i: int, f: SwordEngine.Fighter, ch: Dictionary, win: bool) -> void:
	var heavy := f.kind == "heavy" and (f.state == "windup" or f.state == "attacking" or f.state == "recovery")
	var blen := 27.0 + (5.0 if heavy else 0.0)
	var hand := Vector2(4.0, 11.0)
	var a := _sword_angle(f)
	if f.state == "blocking":
		hand = Vector2(8.0, 7.0)
		a = -1.3
	elif win:
		hand = Vector2(5.0, 10.0)
		a = -0.2 + sin(_clock * 8.0) * 0.12
	var dir := Vector2.from_angle(a)
	var perp := Vector2(-dir.y, dir.x)
	var tip := hand + dir * blen
	# swing trail
	if (f.state == "attacking" or (f.state == "recovery" and f.state_t < 0.12)) and _quality != "low":
		var sd := f.swing_dir
		var sweep := 1.5 if f.kind == "heavy" else 1.2
		var from := sweep * sd
		var to := a if f.state == "attacking" else -sweep * sd
		var col := Color("FFB45A") if f.kind == "heavy" else Color("FFFFFF")
		var fade := 1.0 if f.state == "attacking" else 1.0 - f.state_t / 0.12
		v.draw_arc(hand, blen - 2.0, minf(from, to), maxf(from, to), 14, Color(col, 0.55 * fade), 6.0 if heavy else 4.0, true)
		v.draw_arc(hand, blen - 2.0, minf(from, to), maxf(from, to), 14, Color(col, 0.85 * fade), 1.6, true)
	if heavy and f.state == "windup":
		v.draw_circle(tip, 3.5 + 2.0 * sin(_clock * 20.0), Color("FFB45A", 0.4))
	# arm
	v.draw_line(Vector2(0.0, 11.0), hand, Color(_col(ch["primary"] as String).darkened(0.15)), 3.2, true)
	v.draw_circle(hand, 2.4, Color("E8B98F"))
	# blade, edge highlight, crossguard, grip, pommel
	var steel := Color("C9D4E0")
	v.draw_line(hand + dir * 3.0, tip, steel.darkened(0.25), 3.6, true)
	v.draw_line(hand + dir * 3.0, tip, steel, 2.4, true)
	v.draw_line(hand + dir * 4.0 + perp * 0.5, tip - dir * 2.0 + perp * 0.5, Color(1, 1, 1, 0.85), 0.8, true)
	v.draw_colored_polygon(PackedVector2Array([tip + perp * 1.2, tip + dir * 3.5, tip - perp * 1.2]), steel)
	v.draw_line(hand + dir * 3.2 - perp * 3.6, hand + dir * 3.2 + perp * 3.6, Color(Tok.GOLD), 1.9, true)
	v.draw_line(hand - dir * 3.0, hand + dir * 2.6, Color("5A3C1E"), 2.0, true)
	v.draw_circle(hand - dir * 3.2, 1.3, Color(Tok.GOLD))

func _ellipse(c: Vector2, rx: float, ry: float) -> PackedVector2Array:
	var pts := PackedVector2Array()
	for k in 20:
		var ang := TAU * k / 20.0
		pts.append(c + Vector2(cos(ang) * rx, sin(ang) * ry))
	return pts

func _draw_effects(v: Control) -> void:
	for e in eng.effects:
		var t := float(e["age"]) / 0.4
		var p: Vector2 = e["pos"]
		var ang := float(e["angle"])
		match str(e["kind"]):
			"hit":
				for k in 8:
					var an := ang + k * TAU / 8.0
					var r0 := 5.0 + 14.0 * t
					v.draw_line(p + Vector2.from_angle(an) * r0, p + Vector2.from_angle(an) * (r0 + 8.0 * (1.0 - t)), Color(1.0, 0.9, 0.4, 1.0 - t), 2.2, true)
				v.draw_arc(p, 6.0 + 18.0 * t, 0.0, TAU, 20, Color(1, 1, 1, 0.8 * (1.0 - t)), 1.8, true)
			"block":
				v.draw_arc(p, 6.0 + 14.0 * t, ang - 1.2, ang + 1.2, 12, Color(0.85, 0.92, 1.0, 1.0 - t), 2.6, true)
				v.draw_arc(p, 6.0 + 14.0 * t, ang + PI - 1.2, ang + PI + 1.2, 12, Color(0.85, 0.92, 1.0, 0.6 * (1.0 - t)), 1.6, true)
			"perfect":
				v.draw_arc(p, 6.0 + 26.0 * t, 0.0, TAU, 28, Color(0.6, 0.9, 1.0, 1.0 - t), 3.0, true)
				v.draw_arc(p, 3.0 + 14.0 * t, 0.0, TAU, 24, Color(1, 1, 1, 1.0 - t), 2.0, true)
			"clash":
				for k in 10:
					var an := k * TAU / 10.0 + 0.2
					v.draw_line(p + Vector2.from_angle(an) * (4.0 + 6.0 * t), p + Vector2.from_angle(an) * (12.0 + 18.0 * t), Color(1.0, 0.95, 0.6, 1.0 - t), 2.4, true)
				v.draw_circle(p, 8.0 * (1.0 - t), Color(1, 1, 1, 0.8))
			"dodge":
				v.draw_arc(p, 10.0 + 12.0 * t, ang - 0.9, ang + 0.9, 10, Color(0.5, 0.95, 0.7, 0.8 * (1.0 - t)), 2.0, true)
			"guardbreak":
				for k in 6:
					var an := k * TAU / 6.0
					v.draw_line(p + Vector2.from_angle(an) * 6.0, p + Vector2.from_angle(an) * (10.0 + 16.0 * t), Color(1.0, 0.83, 0.4, 1.0 - t), 2.8, true)
	for d in _sparks:
		var t := float(d["life"]) / float(d["max"])
		v.draw_circle(d["p"], float(d["r"]) * (1.0 - 0.6 * t), Color(d["c"] as Color, 1.0 - t))

func _draw_pops(v: Control) -> void:
	for p in _pops:
		var t := float(p["age"]) / 0.8
		var sp := _org + (p["pos"] as Vector2) * _s + Vector2(0.0, -70.0 - 70.0 * t)
		var col: Color = p["col"]
		v.draw_string_outline(Tok.FONT, sp - Vector2(300.0, 0.0), str(p["text"]), HORIZONTAL_ALIGNMENT_CENTER, 600.0, 56, 12, Color(Tok.INK_DEEP, 1.0 - t))
		v.draw_string(Tok.FONT, sp - Vector2(300.0, 0.0), str(p["text"]), HORIZONTAL_ALIGNMENT_CENTER, 600.0, 56, Color(col, 1.0 - t))

# ---- drawing: HUD and controls ------------------------------------------------------
func _bar(v: Control, r: Rect2, frac: float, col: Color) -> void:
	ArtLib.rr(v, r, Tok.INK_DEEP, r.size.y * 0.5)
	if frac > 0.01:
		ArtLib.rr(v, Rect2(r.position, Vector2(r.size.x * clampf(frac, 0.0, 1.0), r.size.y)), col, r.size.y * 0.5)

func _hud_chip(v: Control, i: int, c: Vector2, rot: float) -> void:
	var f := eng.fighters[i]
	var col := _player_col(i)
	v.draw_set_transform(c, rot, Vector2.ONE)
	var chip := Rect2(Vector2(-330.0, -80.0), Vector2(660.0, 160.0))
	ArtLib.rr(v, Rect2(chip.position + Vector2(0, 8), chip.size), Tok.INK_DEEP, 42.0)
	ArtLib.rr(v, chip, col, 42.0, Tok.INK_DEEP, 6.0)
	ArtLib.rr(v, Rect2(chip.position + Vector2(10, 7), Vector2(chip.size.x - 20, 38)), Color(1, 1, 1, 0.16), 19.0)
	ArtLib.rr(v, Rect2(Vector2(-306.0, -12.0), Vector2(612.0, 82.0)), Color(Tok.INK_DEEP, 0.55), 28.0)
	ArtLib.spark(v, Vector2(-278.0, -34.0), 30.0, Tok.GOLD, Tok.INK_DEEP, 4.0)
	v.draw_string_outline(Tok.FONT, Vector2(-240.0, -24.0), player_names[i].to_upper() + "  ·  " + str(SwordData.character(_chars[i])["name"]).to_upper(), HORIZONTAL_ALIGNMENT_LEFT, 420, 30, 10, Tok.INK_DEEP)
	v.draw_string(Tok.FONT, Vector2(-240.0, -24.0), player_names[i].to_upper() + "  ·  " + str(SwordData.character(_chars[i])["name"]).to_upper(), HORIZONTAL_ALIGNMENT_LEFT, 420, 30, Tok.IVORY)
	var hf := f.health / SwordData.MAX_HEALTH
	var hc: Color = Tok.GREEN if hf > 0.5 else (Tok.GOLD if hf > 0.25 else Tok.RED)
	_bar(v, Rect2(Vector2(-290.0, -6.0), Vector2(400.0, 28.0)), hf, hc)
	var sf := f.stamina / SwordData.MAX_STAMINA
	_bar(v, Rect2(Vector2(-290.0, 34.0), Vector2(400.0, 16.0)), sf, Color("4DA3FF") if sf > 0.2 else Tok.GOLD)
	for k in life.rounds_to_win:
		v.draw_circle(Vector2(170.0 + k * 38.0, 30.0), 13.0, Tok.GOLD if k < life.round_wins[i] else Tok.INK_DEEP)
		if k >= life.round_wins[i]:
			v.draw_arc(Vector2(170.0 + k * 38.0, 30.0), 13.0, 0.0, TAU, 16, Color(1, 1, 1, 0.35), 2.0, true)
	if eng.time_limit > 0.0:
		var left := maxf(0.0, eng.time_limit - eng.clock)
		var txt := "OT" if eng.sudden_death else "%d" % ceili(left)
		v.draw_string_outline(Tok.FONT, Vector2(130.0, -14.0), txt, HORIZONTAL_ALIGNMENT_RIGHT, 180, 44, 10, Tok.INK_DEEP)
		v.draw_string(Tok.FONT, Vector2(130.0, -14.0), txt, HORIZONTAL_ALIGNMENT_RIGHT, 180, 44, Tok.GOLD if (left < 10.0 or eng.sudden_death) else Tok.IVORY)
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

func _draw_hud(v: Control) -> void:
	var cy := _org.y + _floor_centre().y * _s
	var half := SwordData.FLOOR.size.y * 0.5 * _s + 22.0 * _s
	_hud_chip(v, 0, Vector2(_vp.x * 0.5, cy + half + 90.0), 0.0)
	_hud_chip(v, 1, Vector2(_vp.x * 0.5, maxf(cy - half - 90.0, 130.0)), PI if mode == "local" else 0.0)

func _round_button(v: Control, c: Vector2, rad: float, col: Color, enabled: bool, pressed: bool, ring_prog: float) -> void:
	var r := rad * (0.94 if pressed else 1.0)
	v.draw_circle(c + Vector2(0.0, 10.0), r, Color(0, 0, 0, 0.35))
	v.draw_circle(c, r, (col if enabled else col.darkened(0.6)).darkened(0.35))
	v.draw_circle(c - Vector2(0.0, 6.0), r * 0.9, col if enabled else col.darkened(0.55))
	v.draw_arc(c - Vector2(0, 6.0), r * 0.72, PI * 1.1, PI * 1.6, 12, Color(1, 1, 1, 0.35 if enabled else 0.12), 8.0, true)
	if ring_prog >= 0.0:
		v.draw_arc(c, r + 12.0, -PI * 0.5, -PI * 0.5 + TAU * ring_prog, 48, Tok.GOLD if ring_prog >= 1.0 else Color(Tok.IVORY, 0.6), 7.0, true)

func _draw_buttons(v: Control, i: int, rot: float) -> void:
	var f := eng.fighters[i]
	var col := _player_col(i)
	var ica := Tok.IVORY
	# Attack: a sword
	var c: Vector2 = _btn[i][0]
	var has_st := f.stamina >= float(SwordData.LIGHT["stamina"])
	_round_button(v, c, 125.0, col, has_st, _down[i][0], -1.0)
	if _down[i][0] and f.held_t >= SwordData.HEAVY_HOLD:
		v.draw_arc(c, 138.0, 0.0, TAU, 40, Color(Tok.GOLD, 0.9), 7.0, true)
	elif _down[i][0]:
		v.draw_arc(c, 138.0, -PI * 0.5, -PI * 0.5 + TAU * clampf(f.held_t / SwordData.HEAVY_HOLD, 0.0, 1.0), 40, Color(Tok.IVORY, 0.8), 7.0, true)
	v.draw_set_transform(c, rot, Vector2.ONE)
	var cc := ica if has_st else Color(ica, 0.4)
	v.draw_colored_polygon(PackedVector2Array([Vector2(-9, -72), Vector2(9, -72), Vector2(13, 16), Vector2(-13, 16)]), cc)
	v.draw_colored_polygon(PackedVector2Array([Vector2(0, -92), Vector2(9, -72), Vector2(-9, -72)]), cc)
	v.draw_rect(Rect2(-36, 16, 72, 14), Color(Tok.GOLD if has_st else Color(Tok.GOLD, 0.4)))
	v.draw_rect(Rect2(-7, 30, 14, 34), Color("5A3C1E"))
	v.draw_circle(Vector2(0, 68), 9.0, Tok.GOLD)
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	# Block: a shield
	c = _btn[i][1]
	var can_block := f.stamina > 0.0
	_round_button(v, c, 88.0, Color("3E7BD8"), can_block, _down[i][1], -1.0)
	v.draw_set_transform(c, rot, Vector2.ONE)
	var cb := ica if can_block else Color(ica, 0.4)
	v.draw_colored_polygon(PackedVector2Array([Vector2(-38, -42), Vector2(38, -42), Vector2(38, 4), Vector2(0, 48), Vector2(-38, 4)]), cb)
	v.draw_colored_polygon(PackedVector2Array([Vector2(-24, -28), Vector2(24, -28), Vector2(24, 0), Vector2(0, 30), Vector2(-24, 0)]), Color(0.18, 0.4, 0.8, 0.9))
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	# Dodge: a dash chevron with a cooldown ring
	c = _btn[i][2]
	var ready := f.dodge_cd <= 0.0 and f.stamina >= SwordData.DODGE_COST
	var prog := 1.0 if f.dodge_cd <= 0.0 else 1.0 - f.dodge_cd / SwordData.DODGE_COOLDOWN
	_round_button(v, c, 88.0, Color("3FB27F"), ready, _down[i][2], prog)
	v.draw_set_transform(c, rot, Vector2.ONE)
	var cd := ica if ready else Color(ica, 0.4)
	for k in 2:
		var x := -26.0 + k * 34.0
		v.draw_colored_polygon(PackedVector2Array([Vector2(x - 14, -38), Vector2(x + 18, 0), Vector2(x - 14, 38), Vector2(x - 24, 28), Vector2(x, 0), Vector2(x - 24, -28)]), cd)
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
	_draw_buttons(v, 0, 0.0)
	if mode == "local":
		_draw_stick(v, 1)
		_draw_buttons(v, 1, PI)
