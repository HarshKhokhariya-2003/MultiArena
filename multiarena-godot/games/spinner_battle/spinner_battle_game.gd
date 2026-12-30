extends GameBase
## Spinner Battle scene. Simulation: SBEngine (pure, tested). This file draws the arena and spinners, reads the floating stick and
## boost button for each player, turns engine events into sound/haptics/effects and reports round results to the shared lifecycle.
## Zone ids given to the touch router: 0 = P1 stick, 1 = P2 stick, 2 = P1 boost, 3 = P2 boost.

const BAND_PAD := 20.0

var eng: SBEngine
var bot: SBAI
var _view: Control
var _org := Vector2.ZERO
var _s := 3.0
var _vp := Vector2(1080, 1920)
var _sticks: Array[StickInput] = [StickInput.new(150.0, 0.1), StickInput.new(150.0, 0.1)]
var _stick_vis: Array[Dictionary] = [{}, {}]
var _boost_down: Array[float] = [0.0, 0.0]
var _boost_btn: Array[Vector2] = [Vector2.ZERO, Vector2.ZERO]
var _stick_home: Array[Vector2] = [Vector2.ZERO, Vector2.ZERO]
var _rings: Array[Dictionary] = []
var _sparks: Array[Dictionary] = []
var _trails: Array = [[], []]
var _shake := 0.0
var _banner := ""
var _banner_t := 0.0
var _result_sent := false
var _quality := "high"
var _reduce := false
var _clock := 0.0
var _chars: Array[String] = ["balance", "balance"]
var _arena_id := "classic"

func _game_setup() -> void:
	game_id = "spinnerBattle"
	sound_pack = "spinnerBattle"
	_quality = str(Save.setting("quality"))
	_reduce = bool(Save.setting("reduce_motion"))
	life.points_to_win = 1   # each round is one point
	_arena_id = str(Router.args.get("arena", "classic"))
	_chars[0] = str(Router.args.get("spinner", "balance"))
	var p2 := str(Router.args.get("spinner2", ""))
	if p2 == "" or mode == "ai":
		p2 = str(SBData.CHARACTERS[randi() % SBData.CHARACTERS.size()]["id"])
	_chars[1] = p2
	var ai_scale := SBAI.speed_scale_for(difficulty) if mode == "ai" else 1.0
	eng = SBEngine.new(_chars[0], _chars[1], _arena_id, ai_scale)
	if mode == "ai":
		bot = SBAI.new(difficulty, randi(), 1)
		player_names = [Save.profile_name("You"), "Computer"]
	else:
		player_names = ["Red", "Blue"]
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
	var r_screen := _vp.x * 0.94 * 0.5
	_s = r_screen / (SBData.ARENA_RADIUS + 14.0)
	var cy := _vp.y * (0.40 if mode == "ai" else 0.5)
	_org = Vector2(_vp.x * 0.5 - SBData.CENTRE.x * _s, cy - SBData.CENTRE.y * _s)
	countdown_offset = Vector2(0.0, cy - _vp.y * 0.5 - 120.0)
	var bottom := cy + (SBData.ARENA_RADIUS + 20.0) * _s
	var band_h := _vp.y - bottom
	var zones: Array[Dictionary] = []
	# P1 (bottom band): boost on the right, stick on the left, with generous areas.
	zones.append({"player": 2, "rect": Rect2(_vp.x * 0.62, bottom - 60.0, _vp.x * 0.38, _vp.y - bottom + 60.0)})
	zones.append({"player": 0, "rect": Rect2(0.0, bottom - 60.0, _vp.x * 0.62, _vp.y - bottom + 60.0)})
	_boost_btn[0] = Vector2(_vp.x * 0.81, bottom + band_h * 0.52)
	_stick_home[0] = Vector2(_vp.x * 0.27, bottom + band_h * 0.52)
	if mode == "local":
		var top := cy - (SBData.ARENA_RADIUS + 20.0) * _s
		zones.append({"player": 3, "rect": Rect2(0.0, 0.0, _vp.x * 0.38, top + 60.0)})
		zones.append({"player": 1, "rect": Rect2(_vp.x * 0.38, 0.0, _vp.x * 0.62, top + 60.0)})
		_boost_btn[1] = Vector2(_vp.x * 0.19, top * 0.5)
		_stick_home[1] = Vector2(_vp.x * 0.73, top * 0.5)
	touch.set_zones(zones)

func _on_began(p: int, _i: int, pos: Vector2) -> void:
	if p < 2:
		_sticks[p].begin(pos)
		_stick_vis[p] = {"center": pos, "pos": pos}
	else:
		eng.press_boost(p - 2)
		_boost_down[p - 2] = 0.18

func _on_moved(p: int, _i: int, pos: Vector2, _r: Vector2) -> void:
	if p < 2:
		_sticks[p].move(pos)
		eng.set_stick(p, _sticks[p].value)
		var c: Vector2 = _stick_vis[p]["center"]
		var off := (pos - c).limit_length(_sticks[p].radius)
		_stick_vis[p]["pos"] = c + off

func _on_ended(p: int, _i: int, _pos: Vector2, _st: Vector2, _h: int, _c: bool) -> void:
	if p < 2:
		_sticks[p].end()
		eng.set_stick(p, Vector2.ZERO)
		_stick_vis[p] = {}

func _game_reset() -> void:
	eng.reset_round()
	if bot != null:
		bot.reset()
	_result_sent = false
	_rings.clear()
	_sparks.clear()
	_trails = [[], []]
	_banner = ""
	_shake = 0.0
	for i in 2:
		_sticks[i].end()
		_stick_vis[i] = {}

# ---- simulation ------------------------------------------------------------------
func _game_step(dt: float) -> void:
	if bot != null:
		var c := bot.update(eng, dt)
		eng.set_stick(1, c["stick"])
		if c["boost"]:
			eng.press_boost(1)
	eng.step(dt)
	for ev in eng.take_events():
		_on_event(ev)
	if eng.resolution.size() > 0 and _banner == "":
		var r := str(eng.resolution["reason"])
		_banner = {"ringOut": "RING OUT!", "spinOut": "SPIN OUT!", "rematch": "DOUBLE KO!"}.get(r, "")
		_banner_t = 1.2
	if not _result_sent and not eng.result.is_empty():
		_result_sent = true
		life.award_point(int(eng.result["winner"]), "sb-r%d" % life.round_no)

func _on_event(ev: Dictionary) -> void:
	match str(ev["type"]):
		"launch":
			Audio.play("spinnerBattle/launch", "Gameplay", -2.0, 0.03)
		"hit":
			var closing := float(ev["closing"])
			var st := clampf(closing / 500.0, 0.0, 1.0)
			Audio.play("spinnerBattle/hitHeavy" if closing >= 260.0 else "spinnerBattle/hitLight", "Gameplay", lerpf(-10.0, 0.0, st), 0.07)
			Save.haptic(30 if closing >= 260.0 else 14)
			_rings.append({"pos": ev["pos"], "age": 0.0, "strength": st})
			if _rings.size() > 6:
				_rings.pop_front()
			var n := 4 + int(st * 14.0)
			_spark(ev["pos"], n if _quality == "high" else (n / 2 if _quality == "medium" else 0), 140.0 + closing * 0.4)
			if not _reduce:
				_shake = maxf(_shake, 2.0 + 6.0 * st)
		"boost":
			Audio.play("spinnerBattle/boost", "Gameplay", -3.0, 0.04)
			Save.haptic(18)
			_rings.append({"pos": ev["pos"], "age": 0.0, "strength": 0.6})
		"ringout":
			Audio.play("common/ringOut", "Gameplay", -2.0, 0.02)
			Save.haptic(40)
		"low":
			Audio.play("spinnerBattle/lowEnergy", "Gameplay", -6.0, 0.0)

func _spark(pos: Vector2, count: int, speed: float) -> void:
	for i in count:
		var a := randf() * TAU
		_sparks.append({"p": pos, "v": Vector2(cos(a), sin(a)) * speed * randf_range(0.35, 1.0), "life": 0.0, "max": randf_range(0.2, 0.5)})
	if _sparks.size() > 140:
		_sparks = _sparks.slice(_sparks.size() - 140)

func _game_round_won(_w: int) -> void:
	var g := life.generation
	await get_tree().create_timer(1.1).timeout
	if g == life.generation:
		finish_round()

func _game_stats_line() -> String:
	return "Hits %d  ·  Boosts %d/%d  ·  Ring-outs %d/%d" % [eng.collisions, eng.boosts[0], eng.boosts[1], eng.ring_outs[0], eng.ring_outs[1]]

# ---- visuals ---------------------------------------------------------------------
func _game_process(delta: float, _a: float) -> void:
	_clock += delta
	for r in _rings:
		r["age"] = float(r["age"]) + delta
	_rings = _rings.filter(func(r: Dictionary) -> bool: return float(r["age"]) < 0.4)
	for p in _sparks:
		p["life"] = float(p["life"]) + delta
		p["p"] = (p["p"] as Vector2) + (p["v"] as Vector2) * delta
		p["v"] = (p["v"] as Vector2) * (1.0 - 3.5 * delta)
	_sparks = _sparks.filter(func(p: Dictionary) -> bool: return float(p["life"]) < float(p["max"]))
	for i in 2:
		var tr: Array = _trails[i]
		var u := eng.units[i]
		if u.boost_active > 0.0 and _quality != "low":
			tr.append(u.pos)
		elif tr.size() > 0:
			tr.pop_front()
		if tr.size() > 12:
			tr.pop_front()
		_boost_down[i] = maxf(0.0, _boost_down[i] - delta)
	_shake = maxf(0.0, _shake - delta * 18.0)
	_banner_t = maxf(0.0, _banner_t - delta)
	if _banner_t <= 0.0 and eng.resolution.is_empty():
		_banner = ""
	_view.queue_redraw()

func _col(hex: String) -> Color:
	return Color(hex)

func _paint() -> void:
	var v := _view
	var pal := eng.arena
	_draw_bg(v, pal)
	var off := Vector2(randf_range(-1, 1), randf_range(-1, 1)) * _shake if _shake > 0.0 else Vector2.ZERO
	v.draw_set_transform(_org + off, 0.0, Vector2(_s, _s))
	_draw_arena(v, pal)
	for i in 2:
		_draw_trail(v, i)
	for i in 2:
		_draw_unit_shadow(v, eng.units[i])
	# draw the one that is falling first so the standing one overlaps it
	var order := [0, 1] if eng.units[1].falling else [1, 0]
	for i in order:
		_draw_unit(v, eng.units[i])
	_draw_effects(v)
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	_draw_hud(v)
	_draw_controls(v)
	if _banner != "":
		var a := clampf(_banner_t * 3.0, 0.0, 1.0) if eng.resolution.is_empty() else 1.0
		var bp := Vector2(0.0, _org.y + SBData.CENTRE.y * _s + 40.0)
		v.draw_string_outline(Tok.FONT, bp, _banner, HORIZONTAL_ALIGNMENT_CENTER, _vp.x, 150, 22, Color(Tok.INK_DEEP, a))
		v.draw_string(Tok.FONT, bp, _banner, HORIZONTAL_ALIGNMENT_CENTER, _vp.x, 150, Color(Tok.GOLD, a))

func _draw_bg(v: Control, pal: Dictionary) -> void:
	var top := _col(pal["bg_top"])
	var bot := _col(pal["bg_bottom"])
	var n := 16
	for i in n:
		v.draw_rect(Rect2(0.0, _vp.y * i / n, _vp.x, _vp.y / n + 1.0), top.lerp(bot, float(i) / (n - 1)))

func _draw_arena(v: Control, pal: Dictionary) -> void:
	var c := SBData.CENTRE
	var r := SBData.ARENA_RADIUS
	var haz := _col(pal["hazard"])
	var accent := _col(pal["accent"])
	var edge := _col(pal["edge"])
	# danger zone around the platform
	if _arena_id == "lava":
		for k in 5:
			v.draw_circle(c, r + 70.0 - k * 10.0, Color(haz, 0.10 + k * 0.05))
	elif _arena_id == "neon" and _quality != "low":
		for k in 4:
			v.draw_circle(c, r + 46.0 - k * 9.0, Color(edge, 0.05 + k * 0.03))
	else:
		v.draw_circle(c, r + 40.0, Color(haz, 0.55))
	v.draw_circle(c + Vector2(0.0, 12.0), r + 24.0, Color(0, 0, 0, 0.35))                 # drop shadow under the stadium
	# raised metal wall: dark outer, bright lip lit from the top-left
	v.draw_circle(c, r + 22.0, _col(pal["rim"]).darkened(0.45))
	v.draw_circle(c, r + 18.0, _col(pal["rim"]))
	v.draw_arc(c, r + 15.0, PI * 0.95, PI * 1.9, 48, Color(1, 1, 1, 0.35), 5.0, true)
	v.draw_arc(c, r + 15.0, -PI * 0.1, PI * 0.9, 48, Color(0, 0, 0, 0.3), 5.0, true)
	v.draw_circle(c, r + 8.0, _col(pal["rim"]).darkened(0.25))
	# concave floor: darker toward the wall, lighter in the middle
	var floor_c := _col(pal["floor"])
	var inner := _col(pal["floor_inner"])
	v.draw_circle(c, r + 2.0, floor_c.darkened(0.35))
	var rings := 10 if _quality != "low" else 4
	for k in rings:
		var t := float(k) / (rings - 1)
		v.draw_circle(c, r * (1.0 - t * 0.9), floor_c.lerp(inner, t))
	if _quality == "high":
		for k in 24:   # radial brushed-metal spokes
			var a := TAU * k / 24.0
			v.draw_line(c + Vector2(cos(a), sin(a)) * r * 0.2, c + Vector2(cos(a), sin(a)) * r * 0.97, Color(1, 1, 1, 0.045) if k % 2 == 0 else Color(0, 0, 0, 0.05), 3.0)
	_half_disc(v, c, r * 0.99, true, Color(Tok.BLUE, 0.12))
	_half_disc(v, c, r * 0.99, false, Color(Tok.RED, 0.12))
	if _quality != "low":
		ArtLib.spark(v, c, r * 0.2, Color(Tok.GOLD, 0.22))
	v.draw_arc(c, r * 0.62, 0.0, TAU, 64, Color(accent, 0.55), 2.2, true)
	v.draw_arc(c, r * 0.30, 0.0, TAU, 48, Color(accent, 0.4), 1.6, true)
	v.draw_circle(c, r * 0.07, Color(accent, 0.8))
	v.draw_arc(c, r - 1.5, 0.0, TAU, 96, Color(edge, 0.95), 3.2, true)                    # the edge you must not cross
	for k in 8:   # edge ticks, so the boundary reads at a glance
		var a2 := TAU * k / 8.0 + PI / 8.0
		v.draw_line(c + Vector2(cos(a2), sin(a2)) * (r - 10.0), c + Vector2(cos(a2), sin(a2)) * (r - 1.0), Color(accent, 0.9), 3.0)
	if _arena_id == "ice" and _quality != "low":
		for k in 5:
			var a3 := 0.7 + k * 1.27
			v.draw_line(c + Vector2(cos(a3), sin(a3)) * r * 0.2, c + Vector2(cos(a3 + 0.2), sin(a3 + 0.2)) * r * 0.8, Color(1, 1, 1, 0.35), 1.4)

func _draw_trail(v: Control, i: int) -> void:
	var tr: Array = _trails[i]
	var col := _col(SBData.character(_chars[i])["primary"])
	for k in tr.size():
		var t := float(k + 1) / tr.size()
		v.draw_circle(tr[k], eng.units[i].radius * (0.5 + 0.5 * t), Color(col, 0.35 * t))

func _fall_scale(u: SBEngine.Unit) -> float:
	return clampf(1.0 - u.fall_t / SBData.RESOLVE_DELAY, 0.0, 1.0) if u.falling else 1.0

func _draw_unit_shadow(v: Control, u: SBEngine.Unit) -> void:
	var k := _fall_scale(u)
	if k <= 0.0:
		return
	v.draw_circle(u.pos + Vector2(3.5, 7.0) * k, u.radius * 1.02 * k, Color(0, 0, 0, 0.32 * k))

func _draw_unit(v: Control, u: SBEngine.Unit) -> void:
	var k := _fall_scale(u)
	if k <= 0.02:
		return
	var ch := SBData.character(_chars[u.id])
	var prim := _col(ch["primary"])
	var sec := _col(ch["secondary"])
	var r := u.radius * k
	var dark := 1.0 if not u.falling else 0.55
	var c := u.pos
	# outer ring with blades that turn with the spin
	v.draw_circle(c, r * 1.04, Color(0.08, 0.09, 0.12))
	var n := int(ch["blades"])
	for b in n:
		var a := u.spin + TAU * b / n
		var d0 := Vector2(cos(a), sin(a))
		var d1 := Vector2(cos(a + 0.55), sin(a + 0.55))
		var pts := PackedVector2Array([c + d0 * r * 0.5, c + d0 * r * 1.08, c + d1 * r * 0.98, c + d1 * r * 0.5])
		v.draw_colored_polygon(pts, sec.darkened(1.0 - dark))
	v.draw_arc(c, r * 0.99, 0.0, TAU, 40, Color(0.05, 0.06, 0.08, 0.8), maxf(1.0, r * 0.07), true)
	# metal disc and coloured core
	v.draw_circle(c, r * 0.72, Color(0.33, 0.36, 0.42).darkened(1.0 - dark))
	v.draw_circle(c, r * 0.64, prim.darkened(0.25 + (1.0 - dark)))
	v.draw_circle(c - Vector2(r * 0.04, r * 0.06), r * 0.58, prim.darkened(1.0 - dark))
	# fixed light from the top-left (does not turn with the spin) so the top reads as metal
	v.draw_arc(c, r * 0.5, PI * 1.05, PI * 1.6, 12, Color(1, 1, 1, 0.55), maxf(1.2, r * 0.1), true)
	for b in n:
		var a2 := u.spin * 1.0 + TAU * b / n
		v.draw_line(c + Vector2(cos(a2), sin(a2)) * r * 0.2, c + Vector2(cos(a2), sin(a2)) * r * 0.55, Color(1, 1, 1, 0.22), maxf(1.0, r * 0.06))
	v.draw_circle(c, r * 0.24, Color(0.82, 0.85, 0.9).darkened(1.0 - dark))
	v.draw_circle(c - Vector2(r * 0.05, r * 0.06), r * 0.1, Color(1, 1, 1, 0.9))
	if not u.stopped and not u.falling and u.energy > 30.0 and _quality != "low":
		v.draw_arc(c, r * 1.12, u.spin * 2.0, u.spin * 2.0 + 1.1, 10, Color(1, 1, 1, 0.22), maxf(1.0, r * 0.08), true)

func _draw_effects(v: Control) -> void:
	for r in _rings:
		var t := float(r["age"]) / 0.4
		v.draw_arc(r["pos"], 10.0 + 34.0 * t, 0.0, TAU, 28, Color(1, 0.95, 0.75, (1.0 - t) * 0.8 * float(r["strength"])), 2.4, true)
	for p in _sparks:
		var t := float(p["life"]) / float(p["max"])
		var pos: Vector2 = p["p"]
		var vel: Vector2 = p["v"]
		v.draw_line(pos, pos - vel * 0.025, Color(1, 0.85, 0.45, 1.0 - t), 2.2)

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
	v.draw_string_outline(Tok.FONT, Vector2(-206.0, -14.0), player_names[i].to_upper() + "  ·  " + str(SBData.character(_chars[i])["name"]).to_upper(), HORIZONTAL_ALIGNMENT_LEFT, 440, 32, 10, Tok.INK_DEEP)
	v.draw_string(Tok.FONT, Vector2(-206.0, -14.0), player_names[i].to_upper() + "  ·  " + str(SBData.character(_chars[i])["name"]).to_upper(), HORIZONTAL_ALIGNMENT_LEFT, 440, 32, Tok.IVORY)
	# spin energy bar
	var f := clampf(u.energy / 100.0, 0.0, 1.0)
	var low := u.energy < SBData.LOW_ENERGY
	var bar := Rect2(Vector2(-206.0, 2.0), Vector2(330.0, 30.0))
	ArtLib.rr(v, bar, Tok.INK_DEEP, 15.0)
	var fc: Color = Tok.GREEN if f > 0.5 else (Tok.GOLD if not low else Tok.RED)
	if low and int(_clock * 6.0) % 2 == 0:
		fc = Tok.IVORY
	if f > 0.01:
		ArtLib.rr(v, Rect2(bar.position, Vector2(bar.size.x * f, bar.size.y)), fc, 15.0)
	# round wins
	var need := life.rounds_to_win
	for k in need:
		var on := k < life.round_wins[i]
		v.draw_circle(Vector2(170.0 + k * 38.0, 17.0), 13.0, Tok.GOLD if on else Tok.INK_DEEP)
		if not on:
			v.draw_arc(Vector2(170.0 + k * 38.0, 17.0), 13.0, 0.0, TAU, 16, Color(1, 1, 1, 0.35), 2.0, true)
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

func _draw_hud(v: Control) -> void:
	var cy := _org.y + SBData.CENTRE.y * _s
	var top := cy - (SBData.ARENA_RADIUS + 24.0) * _s
	var bottom := cy + (SBData.ARENA_RADIUS + 24.0) * _s
	_hud_chip(v, 0, Vector2(_vp.x * 0.5, bottom + 70.0), 0.0)
	var rot := PI if mode == "local" else 0.0
	_hud_chip(v, 1, Vector2(_vp.x * 0.5, maxf(top - 70.0, 110.0)), rot)

func _draw_button(v: Control, c: Vector2, i: int, rot: float) -> void:
	var u := eng.units[i]
	var ready := u.boost_cd <= 0.0 and u.energy > float(u.spec["boost_cost"]) + 1.0 and not u.falling
	var col: Color = Tok.RED if i == 0 else Tok.BLUE
	var pressed := _boost_down[i] > 0.0
	var rad := 130.0 * (0.94 if pressed else 1.0)
	v.draw_circle(c + Vector2(0.0, 10.0), rad, Color(0, 0, 0, 0.35))
	v.draw_circle(c, rad, (col if ready else col.darkened(0.6)).darkened(0.35))
	v.draw_circle(c - Vector2(0.0, 6.0), rad * 0.9, col if ready else col.darkened(0.55))
	v.draw_arc(c - Vector2(0, 6.0), rad * 0.72, PI * 1.1, PI * 1.6, 12, Color(1, 1, 1, 0.35 if ready else 0.12), 8.0, true)
	# lightning bolt
	v.draw_set_transform(c, rot, Vector2.ONE)
	var bolt := PackedVector2Array([Vector2(18, -64), Vector2(-34, 8), Vector2(-4, 8), Vector2(-18, 64), Vector2(36, -12), Vector2(6, -12)])
	v.draw_colored_polygon(bolt, Tok.IVORY if ready else Color(Tok.IVORY, 0.4))
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	# cooldown ring
	var prog := 1.0 if u.boost_cd <= 0.0 else 1.0 - u.boost_cd / float(u.spec["boost_cooldown"])
	v.draw_arc(c, rad + 14.0, -PI * 0.5, -PI * 0.5 + TAU * prog, 48, Tok.GOLD if prog >= 1.0 else Color(Tok.IVORY, 0.6), 9.0, true)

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
	_draw_button(v, _boost_btn[0], 0, 0.0)
	if mode == "local":
		_draw_stick(v, 1)
		_draw_button(v, _boost_btn[1], 1, PI)
