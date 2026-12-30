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
	_load_sprites()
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

# ---- Blender-rendered directional sprites (assets/sprites/sumo2) ---------------------
const _DIRS := ["front", "frontright", "right", "backright", "back"]
const _ANIM_NAMES := ["idle", "walk", "run", "push", "guard", "knockback", "stumble", "fall", "victory", "defeat"]
var _spr: Dictionary = {}          # "p1_walk_right" -> Texture2D strip
var _fdata: Dictionary = {}        # frames.json
var _anim_state: Array[Dictionary] = [{"n": "idle", "t": 0.0}, {"n": "idle", "t": 0.0}]
var _arena_tex: Texture2D
var _shadow_tex: Texture2D
var _ring_tex: Texture2D
var _dust_tex: Array[Texture2D] = []

func _load_sprites() -> void:
	var f := FileAccess.open("res://assets/sprites/sumo2/frames.json", FileAccess.READ)
	_fdata = JSON.parse_string(f.get_as_text())
	for who in ["p1", "p2"]:
		for a in _ANIM_NAMES:
			for d in _DIRS:
				_spr["%s_%s_%s" % [who, a, d]] = load("res://assets/sprites/sumo2/%s_%s_%s.png" % [who, a, d])
	_arena_tex = load("res://assets/sprites/sumo2/dohyo.png")
	_shadow_tex = load("res://assets/sprites/sumo2/shadow.png")
	_ring_tex = load("res://assets/sprites/sumo2/impact_ring.png")
	for n in 4:
		_dust_tex.append(load("res://assets/sprites/sumo2/dust_puff_%02d.png" % n))

## Which animation a wrestler plays, from engine state only (visual; the simulation is untouched).
func _anim_name(u: SumoEngine.Unit, i: int) -> String:
	if u.falling:
		return "fall"
	if not eng.result.is_empty() or eng.resolution.size() > 0:
		var w := int((eng.result if not eng.result.is_empty() else eng.resolution).get("winner", -1))
		if w == i:
			return "victory"
		if w >= 0:
			return "defeat"
	match u.action:
		"stagger":
			return "knockback" if u.action_t < 0.16 else "stumble"
		"charge":
			return "run"
		"recover":
			return "push"
		"guard":
			return "guard"
		"winded":
			return "stumble"
		"walk":
			return "run" if u.vel.length() > 105.0 else "walk"
	return "idle"

## Screen-relative heading bucket plus mirror flag. front = facing down the screen, back = facing up.
func _dir_for(face: float) -> Array:
	var h := Vector2(cos(face), sin(face))
	var th := atan2(h.x, h.y)                  # 0 = down-screen, +90 deg = right
	var k := clampi(roundi(absf(th) / (PI * 0.25)), 0, 4)
	return [_DIRS[k], th < 0.0 and k > 0 and k < 4]

func _update_anims(delta: float) -> void:
	for i in 2:
		var u := eng.units[i]
		var n := _anim_name(u, i)
		var st: Dictionary = _anim_state[i]
		if st["n"] != n:
			st["n"] = n
			st["t"] = 0.0
		else:
			var spd := 1.0
			if n == "walk" or n == "run":
				spd = clampf(u.vel.length() / 70.0, 0.5, 1.6)
			st["t"] = float(st["t"]) + delta * spd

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
	_charge_btn[0] = Vector2(_vp.x * 0.62, bottom + band_h * 0.52)
	_guard_btn[0] = Vector2(_vp.x * 0.85, bottom + band_h * 0.52)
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
			Audio.play("sumoBattle/step" + ["", "2", "3"][randi() % 3], "Gameplay", -15.0, 0.1)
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
	Audio.play("sumoBattle/win", "Gameplay", -6.0)
	var g := life.generation
	await get_tree().create_timer(1.3).timeout
	if g == life.generation:
		finish_round()

func _game_stats_line() -> String:
	return "Charges %d - %d  ·  Guards %d - %d" % [eng.charges[0], eng.charges[1], eng.guards[0], eng.guards[1]]

func _game_process(delta: float, _a: float) -> void:
	_clock += delta
	_update_anims(delta)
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
	v.draw_polygon(PackedVector2Array([Vector2.ZERO, Vector2(_vp.x, 0.0), _vp, Vector2(0.0, _vp.y)]), PackedColorArray([top, top, bot, bot]))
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
	# The dohyo sprite: playable inner radius is 386 px of a 1024 px image, mapped onto RING_RADIUS game units.
	var k := SumoData.RING_RADIUS / 386.0
	var sz := 1024.0 * k
	var tint := Color.WHITE.lerp(_col(a["ring"]).lightened(0.35), 0.18)
	v.draw_texture_rect(_arena_tex, Rect2(SumoData.CENTRE - Vector2(sz, sz) * 0.5, Vector2(sz, sz)), false, tint)

func _skin(u: SumoEngine.Unit, i: int) -> Color:
	var ch := SumoData.character(_chars[i])
	var c := Color(ch["skin"] as String)
	if u.hit_flash > 0.0:
		c = c.lerp(Color(1, 0.7, 0.6), u.hit_flash / 0.25 * 0.5)
	return c

func _draw_shadow(v: Control, u: SumoEngine.Unit) -> void:
	var k := _fall_k(u)
	var r := float(u.spec["radius"]) * k
	var sz := r * 3.4
	v.draw_texture_rect(_shadow_tex, Rect2(u.pos - Vector2(sz, sz) * 0.5, Vector2(sz, sz)), false, Color(1, 1, 1, 0.9 * k))
	var pc: Color = Tok.RED if units_index(u) == 0 else Tok.BLUE
	v.draw_arc(u.pos, r * 1.18, 0.0, TAU, 32, Color(pc, 0.5 * k), 2.2, true)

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
	if k <= 0.0 and not u.falling:
		return
	var r := float(u.spec["radius"])
	var an: String = _anim_state[i]["n"]
	var info: Dictionary = (_fdata["animations"] as Dictionary)[an]
	var dm := _dir_for(u.face)
	var dname: String = dm[0]
	var mirror: bool = dm[1]
	var tex: Texture2D = _spr["%s_%s_%s" % ["p1" if i == 0 else "p2", an, dname]]
	var crop: Dictionary = ((_fdata["crops"] as Dictionary)[an] as Dictionary)[dname]
	var nf := int(info["frames"])
	var t := float(_anim_state[i]["t"])
	var fi: int
	if bool(info["loop"]):
		fi = int(t * float(info["fps"])) % nf
	else:
		fi = mini(int(t * float(info["fps"])), nf - 1)
	var cw := float(crop["w"])
	var ch := float(crop["h"])
	var cx := float(crop["x"])
	var px := r / 39.0 * 1.3                      # sprite pixels -> game units (body ~ the collision circle)
	var base := _org + u.pos * _s
	var off := Vector2(randf_range(-1, 1), randf_range(-1, 1)) * _shake if _shake > 0.0 else Vector2.ZERO
	var sc := 1.0 if not u.falling else lerpf(1.0, 0.5, clampf(u.fall_t / 0.6, 0.0, 1.0))
	v.draw_set_transform(base + off, 0.0, Vector2(-_s if mirror else _s, _s) * sc)
	var pivot := Vector2(0.0, 34.0 * px)           # ground contact sits below the body centre
	var dst_pos := pivot + Vector2(-80.0 + cx, -104.0 + float(crop["y"])) * px
	var dst := Rect2(dst_pos, Vector2(cw, ch) * px)
	var flash := clampf(u.hit_flash / 0.25, 0.0, 1.0) * 0.5
	var mod := Color(1, 1, 1).lerp(Color(1.0, 0.72, 0.62), flash)
	if u.action == "winded":
		mod = mod.lerp(Color(0.8, 0.85, 1.0), 0.3)
	var src := Rect2(fi * cw, 0.0, cw, ch)
	v.draw_texture_rect_region(tex, dst, src, mod)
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
	for di in _dust.size():
		var d: Dictionary = _dust[di]
		var t := float(d["life"]) / float(d["max"])
		var ds := float(d["r"]) * 5.5 * (0.8 + t * 1.4)
		v.draw_texture_rect(_dust_tex[di % 4], Rect2(d["p"] - Vector2(ds, ds) * 0.5, Vector2(ds, ds)), false, Color(1, 1, 1, 0.75 * (1.0 - t)))

## Half disc (top = blue side, bottom = red side) used for the duel tint on round arenas.
func _half_disc(v: Control, c: Vector2, r: float, top: bool, col: Color) -> void:
	var pts := PackedVector2Array()
	var a0 := PI if top else 0.0
	for k in 25:
		var an := a0 + PI * k / 24.0
		pts.append(c + Vector2(cos(an), sin(an)) * r)
	v.draw_colored_polygon(pts, col)

func _hud_chip(v: Control, i: int, c: Vector2, rot: float) -> void:
	var u := eng.units[i]
	var col: Color = Tok.RED if i == 0 else Tok.BLUE
	v.draw_set_transform(c, rot, Vector2.ONE)
	var chip := Rect2(Vector2(-300.0, -66.0), Vector2(600.0, 132.0))
	ArtLib.rr(v, Rect2(chip.position + Vector2(0, 8), chip.size), Tok.INK_DEEP, 40.0)
	ArtLib.rr(v, chip, col, 40.0, Tok.INK_DEEP, 6.0)
	ArtLib.rr(v, Rect2(chip.position + Vector2(10, 7), Vector2(chip.size.x - 20, 34)), Color(1, 1, 1, 0.16), 17.0)
	ArtLib.rr(v, Rect2(Vector2(-218.0, -6.0), Vector2(520.0, 50.0)), Color(Tok.INK_DEEP, 0.4), 24.0)
	ArtLib.spark(v, Vector2(-250.0, -6.0), 28.0, Tok.GOLD, Tok.INK_DEEP, 4.0)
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
		if k >= life.round_wins[i]:
			v.draw_arc(Vector2(170.0 + k * 38.0, 17.0), 13.0, 0.0, TAU, 16, Color(1, 1, 1, 0.35), 2.0, true)
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

func _draw_hud(v: Control) -> void:
	var cy := _org.y + SumoData.CENTRE.y * _s
	var top := cy - (SumoData.RING_RADIUS + 30.0) * _s
	var bottom := cy + (SumoData.RING_RADIUS + 30.0) * _s
	_hud_chip(v, 0, Vector2(_vp.x * 0.5, bottom + 70.0), 0.0)
	_hud_chip(v, 1, Vector2(_vp.x * 0.5, maxf(top - 70.0, safe.y + 82.0)), PI if mode == "local" else 0.0)

func _draw_charge_button(v: Control, i: int, rot: float) -> void:
	var u := eng.units[i]
	var ready := u.charge_cd <= 0.0 and u.stamina >= SumoData.CHARGE_COST and not u.falling
	var col: Color = Tok.RED if i == 0 else Tok.BLUE
	var cd := 0.0 if u.charge_cd <= 0.0 else u.charge_cd / SumoData.CHARGE_COOLDOWN
	v.draw_set_transform(_charge_btn[i], rot, Vector2.ONE)
	ControlArt.round_button(v, Vector2.ZERO, 104.0, col, "charge", {"down": _charge_down[i] > 0.0, "disabled": not ready and cd <= 0.0, "cooldown": cd})
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

func _draw_guard_button(v: Control, i: int, rot: float) -> void:
	var u := eng.units[i]
	var ready := u.stamina > SumoData.MIN_GUARD_STAMINA and not u.falling
	v.draw_set_transform(_guard_btn[i], rot, Vector2.ONE)
	ControlArt.round_button(v, Vector2.ZERO, 104.0, Tok.SLATE_HI, "guard", {"down": _guard_down[i], "disabled": not ready, "active": _guard_down[i]})
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

func _draw_stick(v: Control, i: int) -> void:
	var col: Color = Tok.RED if i == 0 else Tok.BLUE
	var vis: Dictionary = _stick_vis[i]
	var active := not vis.is_empty()
	var base: Vector2 = vis["center"] if active else _stick_home[i]
	var knob: Vector2 = vis["pos"] if active else base
	ControlArt.joystick(v, base, 140.0, knob, active, col)

func _draw_controls(v: Control) -> void:
	_draw_stick(v, 0)
	_draw_charge_button(v, 0, 0.0)
	_draw_guard_button(v, 0, 0.0)
	if mode == "local":
		_draw_stick(v, 1)
		_draw_charge_button(v, 1, PI)
		_draw_guard_button(v, 1, PI)
