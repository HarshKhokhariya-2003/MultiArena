extends GameBase
## Air Hockey scene. Simulation lives in AHEngine (pure, tested). Player 0 = bottom (red, "You"), player 1 = top (blue,
## Computer or the second player, whose labels face them). Direct touch: the striker follows the finger.

const SCORE_BAND := 120.0

var eng: AHEngine
var bot: AHAI
var th: Dictionary
var _view: Control
var _org := Vector2.ZERO
var _s := 3.0
var _trail: Array[Vector2] = []
var _rings: Array[Dictionary] = []
var _sparks: Array[Dictionary] = []
var _shake := 0.0
var _flash := {"player": -1, "t": 0.0}
var _clock := 0.0
var _quality := "high"
var _reduce := false
var _theme_id := "classic"
var _stars: Array[Vector3] = []
var _room: Control
var _tex_table: Texture2D
var _tex_mallet: Array[Texture2D] = []
var _tex_puck: Texture2D
var _tex_shadow: Texture2D
var _goal_pop := {"t": 0.0, "p": 0}
const SPR := "res://assets/sprites/airhockey/"

func _game_setup() -> void:
	game_id = "airHockey"
	sound_pack = "airHockey"
	_quality = str(Save.setting("quality"))
	_reduce = bool(Save.setting("reduce_motion"))
	_theme_id = str(args_get("theme", "classic"))
	th = AHThemes.get_theme(_theme_id)
	eng = AHEngine.new(randi())
	if mode == "ai":
		bot = AHAI.new(difficulty, randi(), 1)
		eng.speed_scale[1] = AHAI.speed_scale_for(difficulty)
		player_names = [Save.profile_name("You"), "Computer"]
	else:
		player_names = ["Red", "Blue"]
	var rs := RandomNumberGenerator.new()
	rs.seed = 7
	for i in 40:
		_stars.append(Vector3(rs.randf(), rs.randf(), rs.randf()))
	_tex_table = load(SPR + "table_%s.png" % th["id"])
	_tex_mallet = [load(SPR + "mallet_%s_p1.png" % th["id"]), load(SPR + "mallet_%s_p2.png" % th["id"])]
	_tex_puck = load(SPR + "puck_%s.png" % th["id"])
	_tex_shadow = load(SPR + "shadow.png")
	# the arcade room behind the table: painted once (it only changes on resize), so it costs nothing per frame
	_room = Control.new()
	_room.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_room.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_room.draw.connect(_paint_room)
	add_child(_room)
	_view = Control.new()
	_view.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_view.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_view.draw.connect(_paint)
	add_child(_view)
	_layout()
	get_viewport().size_changed.connect(_layout)
	_room.resized.connect(_room.queue_redraw)
	touch.max_per_player = 1
	touch.touch_began.connect(func(p: int, _i: int, pos: Vector2) -> void:
		eng.touching[p] = true
		eng.set_target(p, _logical(pos)))
	touch.touch_moved.connect(func(p: int, _i: int, pos: Vector2, _r: Vector2) -> void:
		eng.set_target(p, _logical(pos)))
	touch.touch_ended.connect(func(p: int, _i: int, _pos: Vector2, _st: Vector2, _h: int, _c: bool) -> void:
		eng.touching[p] = false)

func args_get(key: String, fallback: Variant) -> Variant:
	return Router.args.get(key, fallback)

func _layout() -> void:
	var vp := get_viewport_rect().size
	_s = minf((vp.x - 20.0) / (AHParams.ARENA.size.x + 24.0), (vp.y - SCORE_BAND * 2.0) / (AHParams.ARENA.size.y + 24.0))
	var center := AHParams.ARENA.position + AHParams.ARENA.size * 0.5
	_org = vp * 0.5 - center * _s
	if mode == "ai":
		touch.set_zones([{"player": 0, "rect": Rect2(Vector2.ZERO, vp)}])
	else:
		touch.set_zones([
			{"player": 1, "rect": Rect2(0.0, 0.0, vp.x, vp.y * 0.5)},
			{"player": 0, "rect": Rect2(0.0, vp.y * 0.5, vp.x, vp.y * 0.5)},
		])

func _mv(r: Rect2, d: Vector2) -> Rect2:
	return Rect2(r.position + d, r.size)

func _logical(pos: Vector2) -> Vector2:
	return (pos - _org) / _s

func _sp(p: Vector2) -> Vector2:
	return _org + p * _s

func _game_reset() -> void:
	eng.reset_for_round()
	if bot != null:
		bot.reset()
	_trail.clear()
	_rings.clear()
	_sparks.clear()
	_shake = 0.0
	_flash = {"player": -1, "t": 0.0}
	_goal_pop = {"t": 0.0, "p": 0}

func _game_step(dt: float) -> void:
	if bot != null:
		var t := bot.update(eng, dt)
		if not is_nan(t.x):
			eng.set_target(1, t)
	eng.step(dt)
	for ev in eng.take_events():
		_on_event(ev)

func _on_event(ev: Dictionary) -> void:
	var st := float(ev.get("strength", 0.5))
	match str(ev["type"]):
		"hit":
			Audio.play("airHockey/strikerHit", "Gameplay", lerpf(-10.0, 0.0, st), 0.08)
			Save.haptic(int(lerpf(8.0, 24.0, st)))
			_rings.append({"pos": ev["pos"], "age": 0.0, "strength": st})
			if _rings.size() > 6:
				_rings.pop_front()
			_spark(ev["pos"], 5, 100.0 + 90.0 * st, Color.WHITE)
			if not _reduce:
				_shake = maxf(_shake, 2.5 * st)
		"wall":
			Audio.play("airHockey/wallHit", "Gameplay", lerpf(-14.0, -4.0, st), 0.08)
			_spark(ev["pos"], 2, 60.0, Color(1, 1, 1, 0.8))
		"post":
			Audio.play("airHockey/postHit", "Gameplay", lerpf(-12.0, -2.0, st), 0.05)
			_spark(ev["pos"], 4, 90.0, Color(Tok.GOLD))
		"goal":
			var scorer := int(ev["scorer"])
			if life.award_point(scorer, "ah-r%d-g%d" % [life.round_no, int(ev["index"])]):
				Audio.play("airHockey/goal", "Gameplay", -2.0, 0.02)
				Save.haptic(34)
				_flash = {"player": scorer, "t": 1.2}
				_goal_pop = {"t": 1.0, "p": scorer}
				var y := AHParams.TOP_Y + 6.0 if scorer == 0 else AHParams.BOTTOM_Y - 6.0
				_spark(Vector2((ev["pos"] as Vector2).x, y), 18, 180.0, Color(th["glow"] as String))
				if not _reduce:
					_shake = maxf(_shake, 5.0)
		"shotclock":
			_rings.append({"pos": ev["pos"], "age": 0.0, "strength": 0.6})

func _spark(pos: Vector2, count: int, speed: float, col: Color) -> void:
	var n := count if _quality == "high" else (count / 2 if _quality == "medium" else 0)
	for i in n:
		var a := randf() * TAU
		_sparks.append({"p": pos, "v": Vector2(cos(a), sin(a)) * speed * randf_range(0.4, 1.0), "life": 0.0, "max": randf_range(0.25, 0.5), "col": col})
	if _sparks.size() > 120:
		_sparks = _sparks.slice(_sparks.size() - 120)

func _game_round_won(_winner: int) -> void:
	var g := life.generation
	await get_tree().create_timer(1.3).timeout
	if g == life.generation:
		finish_round()

func _game_stats_line() -> String:
	return "Shots %d - %d  ·  Saves %d - %d  ·  Top puck speed %d" % [eng.shots[0], eng.shots[1], eng.saves[0], eng.saves[1], int(eng.max_speed)]

func _game_process(delta: float, _a: float) -> void:
	_clock += delta
	if eng.phase == "live" and _quality != "low":
		_trail.append(eng.puck)
		if _trail.size() > 9:
			_trail.pop_front()
	elif _trail.size() > 0:
		_trail.pop_front()
	for r in _rings:
		r["age"] = float(r["age"]) + delta
	_rings = _rings.filter(func(r: Dictionary) -> bool: return float(r["age"]) < 0.35)
	for p in _sparks:
		p["life"] = float(p["life"]) + delta
		p["p"] = (p["p"] as Vector2) + (p["v"] as Vector2) * delta
		p["v"] = (p["v"] as Vector2) * (1.0 - 3.0 * delta)
	_sparks = _sparks.filter(func(p: Dictionary) -> bool: return float(p["life"]) < float(p["max"]))
	_shake = maxf(0.0, _shake - delta * 14.0)
	if float(_flash["t"]) > 0.0:
		_flash["t"] = maxf(0.0, float(_flash["t"]) - delta)
	_goal_pop["t"] = maxf(0.0, float(_goal_pop["t"]) - delta)
	_view.queue_redraw()

# ---- drawing -------------------------------------------------------------------
func _c(key: String, a: float = 1.0) -> Color:
	return Color(Color(th[key] as String), a)

func _pcol(p: int) -> Color:
	return _c("p1") if p == 0 else _c("p2")

func _paint_room() -> void:
	var r := _room
	var vp := r.size
	r.draw_rect(Rect2(Vector2.ZERO, vp), _c("backdrop"))
	# floor-to-wall gradient, a spotlight pool under the table and a darker vignette: an arcade room, not a flat colour
	var top := _c("backdrop").lightened(0.10)
	r.draw_polygon(PackedVector2Array([Vector2.ZERO, Vector2(vp.x, 0), vp, Vector2(0, vp.y)]), PackedColorArray([top, top, _c("backdrop").darkened(0.45), _c("backdrop").darkened(0.45)]))
	var c := vp * 0.5
	for k in 7:
		var f := 1.0 - k / 7.0
		var pts := PackedVector2Array()
		for i in 40:
			var an := TAU * i / 40.0
			pts.append(c + Vector2(cos(an) * vp.x * (0.62 + 0.5 * f), sin(an) * vp.y * (0.50 + 0.25 * f)))
		r.draw_colored_polygon(pts, Color(0.75, 0.85, 1.0, 0.03))
	# faint wall panels and floor tiles for scale
	for i in 8:
		var x := vp.x * (i + 0.5) / 8.0
		r.draw_line(Vector2(x, 0), Vector2(x - (x - c.x) * 0.25, vp.y * 0.18), Color(1, 1, 1, 0.035), 3.0)
	if _theme_id == "galaxy":
		for st in _stars:
			r.draw_circle(Vector2(st.x * vp.x, st.y * vp.y), 1.0 + st.z * 1.8, Color(1, 1, 1, 0.25 + 0.4 * st.z))

func _paint() -> void:
	var v := _view
	var off := Vector2(randf_range(-1, 1), randf_range(-1, 1)) * _shake if _shake > 0.0 else Vector2.ZERO
	v.draw_set_transform(_org + off, 0.0, Vector2(_s, _s))
	_draw_table(v)
	_draw_goals(v)
	_draw_shadows(v)
	_draw_trail(v)
	_draw_puck(v)
	for i in 2:
		_draw_striker(v, i)
	_draw_effects(v)
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	_draw_goal_pop(v)
	_draw_scoreboard(v)

## Table: one Blender-rendered sprite (cabinet, rails, glossy field, air holes, markings). Only the cabinet's shadow is extra.
func _draw_table(v: Control) -> void:
	var frame := AHParams.ARENA.grow(12.0)
	if _quality != "low":
		for k in 3:
			ArtLib.rr(v, _mv(frame.grow(4.0 + k * 5.0), Vector2(0.0, 14.0)), Color(0, 0, 0, 0.14), 26.0)
	v.draw_texture_rect(_tex_table, frame, false)

func _draw_goals(v: Control) -> void:
	var lit_p := int(_flash["player"])
	var lit := float(_flash["t"]) > 0.0
	for pl in 2:
		var gy := AHParams.BOTTOM_Y if pl == 0 else AHParams.TOP_Y
		var d := 1.0 if pl == 0 else -1.0
		var half := AHParams.GOAL_WIDTH * 0.5
		var hot := lit and lit_p == 1 - pl
		var slot := Rect2(AHParams.CENTER_X - half, gy if pl == 0 else gy - 14.0, half * 2.0, 14.0)
		v.draw_rect(slot, Color(0.02, 0.03, 0.05))
		if hot:
			v.draw_rect(slot.grow(2.0), Color(th["glow"] as String, 0.55 + 0.4 * sin(_clock * 18.0)))
		for post in AHParams.posts_for(pl):
			v.draw_circle(post + Vector2(1.0, 2.0), AHParams.POST_RADIUS, Color(0, 0, 0, 0.3))
			v.draw_circle(post, AHParams.POST_RADIUS, _c("rail_hi"))
			v.draw_circle(post - Vector2(1.5, 1.5), AHParams.POST_RADIUS * 0.45, Color(1, 1, 1, 0.7))
		_unused(d)

func _unused(_x: Variant) -> void:
	pass

func _draw_shadows(v: Control) -> void:
	var rs := AHParams.STRIKER_RADIUS * 1.05 / 88.0 * 256.0 * 0.5
	for i in 2:
		v.draw_texture_rect(_tex_shadow, Rect2(eng.str_pos[i] + Vector2(3.0, 6.0) - Vector2(rs, rs), Vector2(rs, rs) * 2.0), false)
	var rp := AHParams.PUCK_RADIUS * 1.05 / 88.0 * 256.0 * 0.5
	v.draw_texture_rect(_tex_shadow, Rect2(eng.puck + Vector2(1.5, 3.5) - Vector2(rp, rp), Vector2(rp, rp) * 2.0), false)

## Speed-dependent motion: nothing at rest, a growing stretched streak and fading echo discs as the puck speeds up.
func _draw_trail(v: Control) -> void:
	if _quality == "low" or _trail.size() < 2:
		return
	var k := clampf(eng.pvel.length() / AHParams.MAX_PUCK_SPEED, 0.0, 1.0)
	if k < 0.22:
		return
	var n := _trail.size()
	for i in n - 1:
		var t := float(i + 1) / n
		v.draw_circle(_trail[i], AHParams.PUCK_RADIUS * (0.4 + 0.5 * t), Color(_c("glow"), (0.04 + 0.30 * k) * t))
	var dir := eng.pvel.normalized()
	var tail := eng.puck - dir * (AHParams.PUCK_RADIUS + 70.0 * k)
	v.draw_line(eng.puck - dir * AHParams.PUCK_RADIUS, tail, Color(1, 1, 1, 0.10 + 0.25 * k), AHParams.PUCK_RADIUS * 1.1, true)

func _draw_puck(v: Control) -> void:
	var r := AHParams.PUCK_RADIUS
	var b := eng.puck
	if eng.phase == "serve":
		v.draw_arc(b, r * (1.9 + 0.12 * sin(_clock * 8.0)), 0.0, TAU, 32, Color(1, 1, 1, 0.5), 1.4, true)
	# sprite: 128 px = 33.28 units, disc radius 50 px = 13 units = AHParams.PUCK_RADIUS (visual size equals collision size)
	var half := r * 1.28
	v.draw_texture_rect(_tex_puck, Rect2(b - Vector2(half, half), Vector2(half, half) * 2.0), false)

func _draw_striker(v: Control, p: int) -> void:
	var r := AHParams.STRIKER_RADIUS
	var c := eng.str_pos[p]
	var base := _pcol(p)
	# sprite: 256 px = 69.12 units, collision disc radius 27 units = 100 px (matches AHParams.STRIKER_RADIUS exactly)
	var half := r * 1.28
	v.draw_texture_rect(_tex_mallet[p], Rect2(c - Vector2(half, half), Vector2(half, half) * 2.0), false)
	if eng.touching[p]:
		v.draw_arc(c, r + 7.0, 0.0, TAU, 40, Color(base, 0.55), 1.8, true)

func _draw_effects(v: Control) -> void:
	for r in _rings:
		var t := float(r["age"]) / 0.35
		v.draw_arc(r["pos"], 8.0 + 24.0 * t, 0.0, TAU, 28, Color(1, 1, 1, (1.0 - t) * 0.7 * float(r["strength"])), 2.0, true)
	for p in _sparks:
		var t := float(p["life"]) / float(p["max"])
		v.draw_circle(p["p"], 2.4 * (1.0 - t) + 0.5, Color(p["col"], 1.0 - t))

func _draw_goal_pop(v: Control) -> void:
	var t := float(_goal_pop["t"])
	if t <= 0.0:
		return
	var vp := v.size
	var e := 1.0 - t
	var sc := 0.7 + 0.5 * clampf(e * 5.0, 0.0, 1.0) - 0.0 * e
	var col := _pcol(int(_goal_pop["p"]))
	var rot := PI if (mode != "ai" and int(_goal_pop["p"]) == 1) else 0.0
	v.draw_set_transform(vp * 0.5, rot, Vector2(sc, sc))
	var a := clampf(t * 2.0, 0.0, 1.0)
	v.draw_string(Tok.FONT_BOLD, Vector2(-300, 38) + Vector2(4, 6), "GOAL!", HORIZONTAL_ALIGNMENT_CENTER, 600, 150, Color(0, 0, 0, 0.45 * a))
	v.draw_string(Tok.FONT_BOLD, Vector2(-300, 38), "GOAL!", HORIZONTAL_ALIGNMENT_CENTER, 600, 150, Color(col.lightened(0.25), a))
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

func _draw_scoreboard(v: Control) -> void:
	var vp := v.size
	var a := AHParams.ARENA
	var top_y := _sp(a.position).y - 12.0 * _s
	var bot_y := _sp(a.end).y + 12.0 * _s
	for p in 2:
		var col := _pcol(p)
		var lit := int(_flash["player"]) == p and float(_flash["t"]) > 0.0
		var cy := (bot_y + vp.y) * 0.5 if p == 0 else maxf(top_y * 0.5, safe.y + 64.0)
		var rot := 0.0 if (p == 0 or mode == "ai") else PI
		v.draw_set_transform(Vector2(vp.x * 0.5, cy), rot, Vector2.ONE)
		ControlArt.score_plate(v, player_names[p].to_upper(), life.scores[p], col, lit)
		v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
