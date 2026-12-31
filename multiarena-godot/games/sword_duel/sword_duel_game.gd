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
const ART := 1.25
const SPX := 1.10            # sprite pixels -> arena units (body ~ the 16-unit collision radius, sword reach ~ weapon range)
const SPR := "res://assets/sprites/sword2/"
const _DIRS := ["front", "frontright", "right", "backright", "back"]
const _ANIMS := ["idle", "walk", "attack", "heavy", "block", "dodge", "hit", "guardbreak", "victory", "defeat"]
var _spr: Dictionary = {}
var _fdata: Dictionary = {}
var _anim_t: Array[Dictionary] = [{"n": "idle", "t": 0.0}, {"n": "idle", "t": 0.0}]
var _tex_floor: Texture2D
var _tex_shadow: Texture2D
var _tex_trail: Texture2D
var _tex_spark: Texture2D
var _static: Control
var _trail_t: Array[float] = [0.0, 0.0]
var _trail_dir: Array[float] = [1.0, 1.0]   # fighters are drawn a little larger than their collision circle so the details read on a phone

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
	_load_sprites()
	add_child(Backdrop.new())
	_static = Control.new()    # arena + room: painted once, not per frame
	_static.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_static.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_static.draw.connect(_paint_static)
	add_child(_static)
	_view = Control.new()
	_view.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_view.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_view.draw.connect(_paint)
	add_child(_view)
	_layout()
	get_viewport().size_changed.connect(_layout)
	_static.resized.connect(_static.queue_redraw)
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
	_update_anim_clock(delta)
	for i in 2:
		var fs := eng.fighters[i]
		if fs.state == "attacking" or fs.state == "recovery":
			_trail_t[i] = minf(_trail_t[i] + delta, 0.35)
		else:
			_trail_t[i] = 0.0
	_view.queue_redraw()

# ---- drawing: arena ----------------------------------------------------------------
func _col(hex: String) -> Color:
	return Color(hex)

func _paint_static() -> void:
	var v := _static
	var a := eng.arena
	_draw_bg(v, a)
	# the floor: Blender-rendered arena image. The image's 40 px trim band sits just outside the playable FLOOR rectangle.
	var fr := SwordData.FLOOR.grow(40.0 * SwordData.FLOOR.size.x / 1024.0)
	v.draw_set_transform(_org, 0.0, Vector2(_s, _s))
	for k in 3:
		ArtLib.rr(v, Rect2(fr.position + Vector2(0, 5 + k * 4), fr.size).grow(k * 3.0), Color(0, 0, 0, 0.12), 8.0)
	v.draw_texture_rect(_tex_floor, fr, false)
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

func _load_sprites() -> void:
	var f := FileAccess.open(SPR + "frames.json", FileAccess.READ)
	_fdata = JSON.parse_string(f.get_as_text())
	for who in ["p1", "p2"]:
		for a in _ANIMS:
			for d in _DIRS:
				_spr["%s_%s_%s" % [who, a, d]] = load(SPR + "%s_%s_%s.png" % [who, a, d])
	_tex_floor = load(SPR + "arena_%s.png" % _arena_id)
	_tex_shadow = load(SPR + "shadow.png")
	_tex_trail = load(SPR + "sword_trail.png")
	_tex_spark = load(SPR + "block_spark.png")

## Screen-relative heading bucket + mirror flag (front = facing down the screen).
func _dir_for(face: float) -> Array:
	var h := Vector2(cos(face), sin(face))
	var th := atan2(h.x, h.y)
	var k := clampi(roundi(absf(th) / (PI * 0.25)), 0, 4)
	return [_DIRS[k], th < 0.0 and k > 0 and k < 4]

## Animation + frame straight from the engine's combat state (windup/active/recovery are mapped to the sprite's phases), so what you see
## is exactly what the hit detection is doing. Returns [anim, frame].
func _anim_for(i: int) -> Array:
	var f := eng.fighters[i]
	var win := (not eng.resolution.is_empty() and int(eng.resolution["winner"]) == i) or (not eng.result.is_empty() and int(eng.result["winner"]) == i)
	var n := "idle"
	var fi := -1
	var sp := eng.spec_of(f)
	var heavy := f.kind == "heavy"
	match f.state:
		"defeated":
			n = "defeat"
		"windup":
			n = "heavy" if heavy else "attack"
			var k := clampf(f.state_t / (float(sp["windup"]) * float(f.spec["time_scale"])), 0.0, 0.999)
			fi = int(k * (3.0 if heavy else 2.0))
		"attacking":
			n = "heavy" if heavy else "attack"
			var k := clampf(f.state_t / (float(sp["active"]) * float(f.spec["time_scale"])), 0.0, 0.999)
			fi = (3 if heavy else 2) + int(k * 2.0)
		"recovery":
			n = "heavy" if heavy else "attack"
			var k := clampf(f.state_t / (float(sp["recovery"]) * float(f.spec["time_scale"])), 0.0, 0.999)
			fi = 5 if heavy else 4 + int(k * 2.0)
		"blocking":
			n = "block"
			fi = mini(int(f.block_t / 0.07), 2)
		"dodging":
			n = "dodge"
			fi = mini(int(f.state_t / (SwordData.DODGE_DASH + SwordData.DODGE_RECOVER) * 4.0), 3)
		"hitstun":
			n = "hit"
		"guardbreak":
			n = "guardbreak"
		_:
			if win:
				n = "victory"
			elif f.vel.length() > 20.0:
				n = "walk"
	var st: Dictionary = _anim_t[i]
	if st["n"] != n:
		st["n"] = n
		st["t"] = 0.0
	return [n, fi]

func _update_anim_clock(delta: float) -> void:
	for i in 2:
		var st: Dictionary = _anim_t[i]
		var spd := 1.0
		if st["n"] == "walk":
			spd = clampf(eng.fighters[i].vel.length() / 60.0, 0.6, 1.6)
		st["t"] = float(st["t"]) + delta * spd

func _paint() -> void:
	var v := _view
	var off := Vector2(randf_range(-1, 1), randf_range(-1, 1)) * _shake if _shake > 0.0 else Vector2.ZERO
	_static.position = off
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

func _player_col(i: int) -> Color:
	return Tok.RED if i == 0 else Tok.BLUE

func _draw_shadow(v: Control, i: int, off: Vector2) -> void:
	var f := eng.fighters[i]
	_xf(v, f.pos, 0.0, off)
	var dead := f.state == "defeated"
	var w := SwordData.RADIUS * 2.9
	v.draw_texture_rect(_tex_shadow, Rect2(Vector2(-w * 0.5, -w * 0.25) + Vector2(1.0, 6.0), Vector2(w, w * 0.5)), false, Color(1, 1, 1, 0.5 if dead else 0.9))
	v.draw_arc(Vector2.ZERO, SwordData.RADIUS * 1.18, 0.0, TAU, 32, Color(_player_col(i), 0.22 if dead else 0.5), 1.5, true)

## A fighter: the Blender sprite for its heading and combat state. Frames of the attack/heavy/block/dodge strips are chosen from the
## engine's own timers, so the swing you see is the swing being resolved. Heading buckets come from `face`; left headings mirror.
func _draw_fighter(v: Control, i: int, off: Vector2) -> void:
	var f := eng.fighters[i]
	var ar := _anim_for(i)
	var an: String = ar[0]
	var info: Dictionary = (_fdata["animations"] as Dictionary)[an]
	var dm := _dir_for(f.face)
	var dname: String = dm[0]
	var mirror: bool = dm[1]
	var who := "p1" if i == 0 else "p2"
	var tex: Texture2D = _spr["%s_%s_%s" % [who, an, dname]]
	var crop: Dictionary = ((_fdata["crops"] as Dictionary)[an] as Dictionary)[dname]
	var nf := int(info["frames"])
	var fi := int(ar[1])
	if fi < 0:
		var t := float(_anim_t[i]["t"])
		if bool(info["loop"]):
			fi = int(t * float(info["fps"])) % nf
		else:
			fi = mini(int(t * float(info["fps"])), nf - 1)
	fi = clampi(fi, 0, nf - 1)
	var cw := float(crop["w"])
	var ch := float(crop["h"])
	var pv := _fdata["pivot"] as Array
	var dead := f.state == "defeated"
	var ch_col := _col(SwordData.character(_chars[i])["primary"] as String)
	var mod := Color(1, 1, 1).lerp(ch_col, 0.12)
	if f.hit_flash > 0.0:
		mod = mod.lerp(Color(1.0, 0.6, 0.55), f.hit_flash / 0.25 * 0.6)
	if dead:
		mod.a = 0.85
	if f.state == "dodging":
		# afterimages while dodging (same frame, fading, trailing the dash)
		for k in 3:
			_sprite_at(v, tex, f.pos - f.dodge_dir * (5.0 + k * 7.0), off, mirror, crop, fi, cw, ch, pv, Color(1, 1, 1, 0.22 - k * 0.06))
	_sprite_at(v, tex, f.pos, off, mirror, crop, fi, cw, ch, pv, mod)
	# sword trail while the blade is moving (active + early recovery), tinted by the fighter
	if _quality != "low" and (f.state == "attacking" or (f.state == "recovery" and _trail_t[i] < 0.14)):
		var a := 1.0 - _trail_t[i] / 0.14 if f.state == "recovery" else 1.0
		var hv := f.kind == "heavy"
		var reach := float(SwordData.HEAVY["range"] if hv else SwordData.LIGHT["range"])
		var ks := _s * reach / 128.0
		v.draw_set_transform(_org + off + f.pos * _s, f.face, Vector2(ks, ks if f.swing_dir >= 0.0 else -ks))
		v.draw_texture_rect(_tex_trail, Rect2(Vector2(-128, -128), Vector2(256, 256)), false, Color(Color(1, 0.95, 0.85).lerp(_player_col(i), 0.35), 0.75 * clampf(a, 0.0, 1.0)))
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	if f.state == "guardbreak":
		for k in 3:
			var ang := _clock * 5.0 + k * TAU / 3.0
			v.draw_circle(_org + off + (f.pos + Vector2(cos(ang), sin(ang)) * 14.0 - Vector2(0, 8)) * _s, 3.5, Tok.GOLD)
	if f.state == "blocking":
		v.draw_set_transform(_org + off + f.pos * _s, f.face, Vector2(_s, _s))
		var perfect := f.block_t <= SwordData.PERFECT_WINDOW
		v.draw_arc(Vector2.ZERO, 19.0, -SwordData.BLOCK_ARC, SwordData.BLOCK_ARC, 18, Color("9FE3FF", 0.9) if perfect else Color("DDE8FF", 0.35), 1.8 if perfect else 1.2, true)
		v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

func _sprite_at(v: Control, tex: Texture2D, pos: Vector2, off: Vector2, mirror: bool, crop: Dictionary, fi: int, cw: float, ch: float, pv: Array, mod: Color) -> void:
	v.draw_set_transform(_org + off + pos * _s, 0.0, Vector2(-_s if mirror else _s, _s))
	var dst := Rect2(Vector2(-float(pv[0]) + float(crop["x"]), -float(pv[1]) + float(crop["y"])) * SPX, Vector2(cw, ch) * SPX)
	v.draw_texture_rect_region(tex, dst, Rect2(fi * cw, 0.0, cw, ch), mod)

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
	_hud_chip(v, 1, Vector2(_vp.x * 0.5, maxf(cy - half - 90.0, safe.y + 120.0)), PI if mode == "local" else 0.0)

func _draw_buttons(v: Control, i: int, rot: float) -> void:
	var f := eng.fighters[i]
	var col := _player_col(i)
	var has_st := f.stamina >= float(SwordData.LIGHT["stamina"])
	# Attack: hold for the heavy swing (ring shows the charge)
	var c: Vector2 = _btn[i][0]
	v.draw_set_transform(c, rot, Vector2.ONE)
	ControlArt.round_button(v, Vector2.ZERO, 118.0, col, "attack", {"down": _down[i][0], "disabled": not has_st})
	if _down[i][0] and f.held_t >= SwordData.HEAVY_HOLD:
		v.draw_arc(Vector2.ZERO, 136.0, 0.0, TAU, 40, Color(Tok.GOLD, 0.9), 7.0, true)
	elif _down[i][0]:
		v.draw_arc(Vector2.ZERO, 136.0, -PI * 0.5, -PI * 0.5 + TAU * clampf(f.held_t / SwordData.HEAVY_HOLD, 0.0, 1.0), 40, Color(Tok.IVORY, 0.8), 7.0, true)
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	c = _btn[i][1]
	v.draw_set_transform(c, rot, Vector2.ONE)
	ControlArt.round_button(v, Vector2.ZERO, 84.0, Color("3E7BD8"), "guard", {"down": _down[i][1], "disabled": f.stamina <= 0.0, "active": f.state == "blocking"})
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	c = _btn[i][2]
	var ready := f.dodge_cd <= 0.0 and f.stamina >= SwordData.DODGE_COST
	var cd := 0.0 if f.dodge_cd <= 0.0 else clampf(f.dodge_cd / SwordData.DODGE_COOLDOWN, 0.0, 1.0)
	v.draw_set_transform(c, rot, Vector2.ONE)
	ControlArt.round_button(v, Vector2.ZERO, 84.0, Color("3FB27F"), "dodge", {"down": _down[i][2], "disabled": not ready and cd <= 0.0, "cooldown": cd})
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
	_draw_buttons(v, 0, 0.0)
	if mode == "local":
		_draw_stick(v, 1)
		_draw_buttons(v, 1, PI)
