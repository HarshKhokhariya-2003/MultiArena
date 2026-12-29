extends GameBase
## Ping Pong: the playable scene. Simulation lives in PPEngine (pure, tested); this file draws it, turns touches into paddle
## targets, turns engine events into score/sound/haptics/effects, and plugs into the shared match lifecycle.
## Player 0 = bottom (red, "You"), player 1 = top (blue, Computer or second player, whose labels face them).

const SCORE_BAND := 170.0  # minimum free height above and below the table for the scoreboard

var eng: PPEngine
var bot: PPAI
var _view: Control
var _org := Vector2.ZERO   # screen position of logical (0, 0)
var _s := 3.0              # screen pixels per logical unit
var _trail: Array[Vector2] = []
var _rings: Array[Dictionary] = []
var _sparks: Array[Dictionary] = []
var _shake := 0.0
var _flash := {"player": -1, "t": 0.0}
var _clock := 0.0
var _quality := "high"
var _reduce := false

func _game_setup() -> void:
	game_id = "pingPong"
	sound_pack = "pingPong"
	_quality = str(Save.setting("quality"))
	_reduce = bool(Save.setting("reduce_motion"))
	eng = PPEngine.new(randi())
	if mode == "ai":
		bot = PPAI.new(difficulty, randi())
		eng.speed_scale[1] = PPAI.speed_scale_for(difficulty)
		player_names = [Save.profile_name("You"), "Computer"]
	else:
		player_names = ["Red", "Blue"]
	var bd := Backdrop.new()
	add_child(bd)
	_view = Control.new()
	_view.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_view.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_view.draw.connect(_paint)
	add_child(_view)
	_layout()
	get_viewport().size_changed.connect(_layout)
	touch.max_per_player = 1
	touch.touch_began.connect(func(p: int, _i: int, pos: Vector2) -> void:
		eng.touching[p] = true
		eng.set_target(p, _logical_x(pos)))
	touch.touch_moved.connect(func(p: int, _i: int, pos: Vector2, _r: Vector2) -> void:
		eng.set_target(p, _logical_x(pos)))
	touch.touch_ended.connect(func(p: int, _i: int, _pos: Vector2, _st: Vector2, _h: int, _c: bool) -> void:
		eng.touching[p] = false)

func _layout() -> void:
	var vp := get_viewport_rect().size
	_s = minf(vp.x / (PPParams.ARENA.size.x + 56.0), (vp.y - SCORE_BAND * 2.0) / PPParams.ARENA.size.y)
	var center := PPParams.ARENA.position + PPParams.ARENA.size * 0.5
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

func _logical_x(pos: Vector2) -> float:
	return (pos.x - _org.x) / _s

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

# ---- simulation ---------------------------------------------------------------
func _game_step(dt: float) -> void:
	if bot != null:
		var tx := bot.update(eng, dt)
		if not is_nan(tx):
			eng.set_target(1, tx)
	eng.step(dt)
	for ev in eng.take_events():
		_on_event(ev)

func _on_event(ev: Dictionary) -> void:
	match str(ev["type"]):
		"serve":
			Audio.play("pingPong/serve", "Gameplay", -4.0, 0.05)
		"wall":
			var st := float(ev["strength"])
			Audio.play("pingPong/wallBounce", "Gameplay", lerpf(-12.0, -3.0, st), 0.08)
			_spark(ev["pos"], 3, 70.0, Color(1, 1, 1, 0.9))
		"hit":
			var st := float(ev["strength"])
			Audio.play(["pingPong/paddleHit", "pingPong/paddleHit2", "pingPong/paddleHit3"][randi() % 3], "Gameplay", lerpf(-9.0, 0.0, st), 0.08)
			Save.haptic(int(lerpf(10.0, 24.0, st)))
			_rings.append({"pos": ev["pos"], "age": 0.0, "strength": st})
			if _rings.size() > 6:
				_rings.pop_front()
			_spark(ev["pos"], 6, 110.0 + 90.0 * st, Color(1, 0.95, 0.75))
			if not _reduce:
				_shake = maxf(_shake, 3.0 * st)
		"point":
			var scorer := int(ev["scorer"])
			if life.award_point(scorer, "pp-r%d-p%d" % [life.round_no, int(ev["index"])]):
				Audio.play("pingPong/score", "Gameplay", -2.0, 0.03)
				Save.haptic(30)
				_flash = {"player": scorer, "t": 0.9}
				var y := PPParams.ARENA.position.y + (6.0 if scorer == 0 else PPParams.ARENA.size.y - 6.0)
				_spark(Vector2(ev["pos"].x, y), 16, 160.0, Color(Tok.GOLD, 1.0))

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
	return "Longest rally %d  ·  Top ball speed %d" % [eng.longest_rally, int(eng.top_speed)]

# ---- visuals ------------------------------------------------------------------
func _game_process(delta: float, _a: float) -> void:
	_clock += delta
	if eng.phase == "live" and _quality != "low":
		_trail.append(eng.ball)
		if _trail.size() > PPParams.TRAIL:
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
	_view.queue_redraw()

func _paint() -> void:
	var v := _view
	var off := Vector2(randf_range(-1, 1), randf_range(-1, 1)) * _shake if _shake > 0.0 else Vector2.ZERO
	v.draw_set_transform(_org + off, 0.0, Vector2(_s, _s))
	_draw_table(v)
	_draw_net(v)
	_draw_ball_shadow(v)
	for i in 2:
		_draw_paddle(v, i)
	_draw_trail(v)
	_draw_ball(v)
	_draw_effects(v)
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	_draw_scoreboard(v)

func _draw_table(v: Control) -> void:
	var a := PPParams.ARENA
	var outer := a.grow(10.0)
	# soft floor shadow, then the table's visible thickness (we look at it from slightly above)
	if _quality != "low":
		for k in 3:
			ArtLib.rr(v, _mv(outer.grow(6.0 + k * 5.0), Vector2(0.0, 22.0)), Color(0, 0, 0, 0.12), 26.0)
	ArtLib.rr(v, _mv(outer, Vector2(0.0, 14.0)), Color("0E3B33"), 22.0)
	ArtLib.rr(v, outer, Color("EDE7D8"), 22.0)                   # rim
	ArtLib.rr(v, a, Color("1D8A6B"), 14.0)                        # playing surface
	ArtLib.rr(v, Rect2(a.position, Vector2(a.size.x, a.size.y * 0.5)), Color(1, 1, 1, 0.045), 14.0)
	# subtle alternating bands give the felt a printed, lit look
	if _quality == "high":
		var bands := 8
		for i in bands:
			if i % 2 == 0:
				v.draw_rect(Rect2(a.position.x + 7.0, a.position.y + a.size.y * i / bands + (7.0 if i == 0 else 0.0), a.size.x - 14.0, a.size.y / bands - (7.0 if i == 0 or i == bands - 1 else 0.0)), Color(0, 0, 0, 0.035))
	# boundary lines
	var line := Color("F4F1E8")
	var inset := a.grow(-5.0)
	v.draw_rect(inset, line, false, 1.6)
	v.draw_line(Vector2(a.position.x + a.size.x * 0.5, inset.position.y), Vector2(a.position.x + a.size.x * 0.5, inset.end.y), Color(line, 0.5), 1.0)

func _draw_net(v: Control) -> void:
	var a := PPParams.ARENA
	var y := a.position.y + a.size.y * 0.5
	var l := a.position.x - 7.0
	var r := a.end.x + 7.0
	v.draw_rect(Rect2(l, y - 5.0 + 3.0, r - l, 10.0), Color(0, 0, 0, 0.22))           # net shadow
	v.draw_rect(Rect2(l, y - 5.0, r - l, 10.0), Color(0.08, 0.1, 0.13, 0.55))         # mesh body
	var x := l + 4.0
	while x < r:
		v.draw_line(Vector2(x, y - 5.0), Vector2(x, y + 5.0), Color(1, 1, 1, 0.22), 0.6)
		x += 6.0
	v.draw_rect(Rect2(l, y - 6.0, r - l, 2.4), Color("F4F1E8"))                         # tape
	for px in [l, r]:
		v.draw_circle(Vector2(px, y), 5.0, Color(0, 0, 0, 0.3))
		v.draw_circle(Vector2(px, y - 1.0), 4.4, Color("2D3544"))
		v.draw_circle(Vector2(px - 1.0, y - 2.0), 1.6, Color(1, 1, 1, 0.55))

func _pad_color(p: int) -> Color:
	return Tok.RED if p == 0 else Tok.BLUE

func _draw_paddle(v: Control, p: int) -> void:
	var w := PPParams.PADDLE_WIDTH
	var h := PPParams.PADDLE_HEIGHT
	var c := Vector2(eng.pad_x[p], PPParams.paddle_y(p))
	var back := 1.0 if p == 0 else -1.0       # towards the player's end line
	ArtLib.rr(v, Rect2(c - Vector2(w * 0.5 - 2.0, h * 0.5 - 6.0), Vector2(w - 4.0, h)), Color(0, 0, 0, 0.25), 7.0)  # contact shadow
	# grip behind the blade
	ArtLib.rr(v, Rect2(c + Vector2(-9.0, back * (h * 0.5 - 2.0) - (0.0 if p == 0 else 12.0)), Vector2(18.0, 12.0)), Color("6B4A33"), 4.0)
	var base := _pad_color(p)
	ArtLib.rr(v, Rect2(c - Vector2(w * 0.5, h * 0.5), Vector2(w, h)), base.darkened(0.4), 7.0)
	ArtLib.rr(v, Rect2(c - Vector2(w * 0.5 + 0.0, h * 0.5 + 1.5), Vector2(w, h - 1.5)), base, 7.0)
	ArtLib.rr(v, Rect2(c - Vector2(w * 0.5 - 6.0, h * 0.5 + 0.5), Vector2(w - 12.0, 3.2)), Color(1, 1, 1, 0.42), 2.0)
	if eng.touching[p]:
		v.draw_arc(c, w * 0.5 + 8.0, 0.0, TAU, 40, Color(base, 0.55), 1.8, true)

func _draw_ball_shadow(v: Control) -> void:
	var lift := 1.0 if eng.phase == "live" else 0.4
	var r := PPParams.BALL_RADIUS
	v.draw_circle(eng.ball + Vector2(3.0, 6.0) * lift, r * 1.0, Color(0, 0, 0, 0.28))

func _draw_trail(v: Control) -> void:
	if _quality == "low" or _trail.size() < 2:
		return
	var k := clampf((eng.speed - PPParams.SERVE_SPEED) / (PPParams.MAX_SPEED - PPParams.SERVE_SPEED), 0.0, 1.0)
	var n := _trail.size()
	for i in n - 1:
		var t := float(i + 1) / n
		v.draw_circle(_trail[i], PPParams.BALL_RADIUS * (0.35 + 0.55 * t), Color(1, 1, 1, (0.06 + 0.3 * k) * t))

func _draw_ball(v: Control) -> void:
	var r := PPParams.BALL_RADIUS
	var b := eng.ball
	if eng.phase == "serve":
		var pulse := 1.0 + 0.12 * sin(_clock * 8.0)
		v.draw_arc(b, r * 1.9 * pulse, 0.0, TAU, 32, Color(1, 1, 1, 0.45), 1.4, true)
	v.draw_circle(b, r, Color("D9D4C4"))
	v.draw_circle(b - Vector2(0.8, 1.0), r * 0.88, Color("FFFFFF"))
	v.draw_circle(b + Vector2(1.6, 1.8), r * 0.5, Color(0, 0, 0, 0.07))
	v.draw_circle(b - Vector2(2.8, 3.2), r * 0.3, Color(1, 1, 1, 0.95))
	# a printed mark that spins with the ball so its rotation reads at speed
	var a := eng.ball_angle
	v.draw_arc(b, r * 0.62, a, a + 1.4, 8, Color("E58A2E"), 1.6, true)

func _draw_effects(v: Control) -> void:
	for r in _rings:
		var t := float(r["age"]) / 0.35
		v.draw_arc(r["pos"], 8.0 + 26.0 * t, 0.0, TAU, 28, Color(1, 1, 1, (1.0 - t) * 0.7 * float(r["strength"])), 2.0, true)
	for p in _sparks:
		var t := float(p["life"]) / float(p["max"])
		v.draw_circle(p["p"], 2.4 * (1.0 - t) + 0.5, Color(p["col"], 1.0 - t))

func _draw_scoreboard(v: Control) -> void:
	var vp := v.size
	var a := PPParams.ARENA
	var top_y := _sp(a.position).y
	var bot_y := _sp(a.end).y
	for p in 2:
		var col := _pad_color(p)
		var lit := int(_flash["player"]) == p and float(_flash["t"]) > 0.0
		var cy := (bot_y + vp.y) * 0.5 if p == 0 else top_y * 0.5
		var rot := 0.0 if (p == 0 or mode == "ai") else PI
		v.draw_set_transform(Vector2(vp.x * 0.5, cy), rot, Vector2.ONE)
		var chip := Rect2(Vector2(-250.0, -62.0), Vector2(500.0, 124.0))
		ArtLib.rr(v, _mv(chip, Vector2(0, 8)), Tok.INK_DEEP, 40.0)
		ArtLib.rr(v, chip, Tok.INK_SOFT, 40.0, col if not lit else Tok.GOLD, 6.0)
		v.draw_circle(Vector2(-195.0, 0.0), 26.0, col)
		v.draw_circle(Vector2(-203.0, -8.0), 8.0, Color(1, 1, 1, 0.5))
		var nm := player_names[p].to_upper()
		v.draw_string(Tok.FONT, Vector2(-150.0, 18.0 if nm.length() < 7 else 16.0), nm, HORIZONTAL_ALIGNMENT_LEFT, 250, 54 if nm.length() < 7 else 40, Tok.IVORY)
		var sc := str(life.scores[p])
		var big := 90 if not lit else 106
		v.draw_string(Tok.FONT, Vector2(120.0, 34.0 if not lit else 40.0), sc, HORIZONTAL_ALIGNMENT_CENTER, 110, big, Tok.GOLD if lit else Tok.IVORY)
		v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
