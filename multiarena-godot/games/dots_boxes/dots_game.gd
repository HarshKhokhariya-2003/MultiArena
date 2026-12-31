extends GameBase
## Dots and Boxes scene. Touch and slide: the nearest free line lights up under your finger; lift to draw it. Closing a box claims it and you go again.

const PLAYER_COLORS: Array[Color] = [Color("F2554C"), Color("3C8DF0")]

var n := 4
var games := 1
var thm: Dictionary
var first_mode := "you"
var ai_level := "medium"
var board: DotsBoard
var game_wins: Array[int] = [0, 0]
var game_no := 1
var starter := 0
var rng := RandomNumberGenerator.new()
var phase := "play"          # play, ai, between, over
var hover := -1
var _vp := Vector2(1080, 2409)
var _cell := 200.0
var _org := Vector2.ZERO
var _gv: Control
var _time := 0.0
var _wait := 0.0
var _after := ""
var _edge_who: Dictionary = {}
var _line_age: Dictionary = {}     # edge -> seconds since drawn
var _box_age: Dictionary = {}      # box -> seconds since claimed
var _toast := ""
var _toast_t := 0.0
var _toast_col := Color.WHITE
var _quality := "high"
var stats: Array[Dictionary] = [{"boxes": 0, "chains": 0, "best": 0}, {"boxes": 0, "chains": 0, "best": 0}]
var _run := 0

const DA := "res://assets/sprites/strategy2/dots_boxes/"
var _dt: Dictionary = {}

func _load_art() -> void:
	var tid := str(thm["id"])
	_dt["bg"] = load(DA + "bg/bg_%s_512.png" % tid)
	_dt["dot"] = load(DA + "dots/dot_%s_64.png" % tid)
	_dt["ring"] = load(DA + "dots/dot_select_ring_96.png")
	for pl in [1, 2]:
		_dt["box%d" % pl] = load(DA + "boxes/box_%s_p%d_240.png" % [tid, pl])
		for v in [1, 2]:
			_dt["line_p%d_v%d" % [pl, v]] = load(DA + "lines/line_%s_p%d_v%d_h.png" % [tid, pl, v])
	_dt["empty"] = load(DA + "lines/line_%s_empty_h.png" % tid)
	_dt["last"] = load(DA + "lines/last_glow_h.png")
	_dt["hover"] = load(DA + "lines/hover_glow_h.png")

## A 288x48 stroke between two dots (the dot centres sit at x = 16 and x = 272, 256 px apart), drawn up to `frac` of its length.
func _stroke(c: Control, tex: Texture2D, a: Vector2, b: Vector2, frac: float, col: Color = Color.WHITE) -> void:
	var s := a.distance_to(b) / 256.0
	c.draw_set_transform(a, (b - a).angle(), Vector2(s, s))
	c.draw_texture_rect_region(tex, Rect2(-16.0, -24.0, 288.0 * frac, 48.0), Rect2(0, 0, 288.0 * frac, 48), col)
	c.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

func _game_setup() -> void:
	game_id = "dotsAndBoxes"
	sound_pack = "dotsAndBoxes"
	_quality = str(Save.setting("quality"))
	life.points_to_win = 9999
	life.rounds_to_win = 1
	_read_args()
	_load_art()
	_gv = Control.new()
	_gv.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_gv.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_gv.draw.connect(_paint)
	add_child(_gv)
	_layout()
	get_viewport().size_changed.connect(_layout)
	touch.max_per_player = 1
	touch.touch_began.connect(func(_p: int, _i: int, pos: Vector2) -> void: _finger("down", pos))
	touch.touch_moved.connect(func(_p: int, _i: int, pos: Vector2, _r: Vector2) -> void: _finger("move", pos))
	touch.touch_ended.connect(func(_p: int, _i: int, pos: Vector2, _s: Vector2, _h: int, cancelled: bool) -> void:
		if cancelled:
			hover = -1
		else:
			_finger("up", pos))
	_new_game()

func _read_args() -> void:
	var a := Router.args
	var sz := int(str(a.get("boxes", "4")))
	n = sz if [3, 4, 5].has(sz) else 4
	var g := int(str(a.get("games", "1")))
	games = g if [1, 3, 5].has(g) else 1
	thm = DotsData.theme(str(a.get("theme", "paper")))
	first_mode = str(a.get("first", "you"))
	ai_level = DotsAI.level_for_difficulty(difficulty)
	if mode == "ai":
		player_names = [Save.profile_name("You"), "Computer"]
	game_wins = [0, 0]
	game_no = 1
	starter = 0
	if first_mode == "computer":
		starter = 1
	rng.randomize()
	if first_mode == "random":
		starter = rng.randi() % 2
	stats = [{"boxes": 0, "chains": 0, "best": 0}, {"boxes": 0, "chains": 0, "best": 0}]

func _layout() -> void:
	_vp = get_viewport_rect().size
	var avail_w := _vp.x - 150.0
	var avail_h := 1560.0
	_cell = minf(avail_w / float(n), avail_h / float(n))
	_cell = minf(_cell, 260.0)
	var side := _cell * n
	_org = Vector2((_vp.x - side) * 0.5, 470.0 + (avail_h - side) * 0.5)

func _dot_pos(c: int, r: int) -> Vector2:
	return _org + Vector2(c, r) * _cell

func _edge_pts(e: int) -> Array[Vector2]:
	var d := board.edge_dots(e)
	return [_dot_pos(d[0].x, d[0].y), _dot_pos(d[1].x, d[1].y)]

func _human(p: int) -> bool:
	return not (mode == "ai" and p == 1)

func _say(text: String, col: Color = Color.WHITE, secs: float = 1.5) -> void:
	_toast = text
	_toast_col = col
	_toast_t = secs

# ---------------------------------------------------------------- flow
func _new_game() -> void:
	board = DotsBoard.new(n)
	board.current = starter
	_line_age.clear()
	_edge_who.clear()
	_box_age.clear()
	hover = -1
	_run = 0
	_begin_turn()

func _game_reset() -> void:
	_read_args()
	_toast_t = 0.0
	_new_game()

func _begin_turn() -> void:
	if board.is_full():
		_game_over()
		return
	if _human(board.current):
		phase = "play"
		touch.set_zones([{"player": board.current, "rect": Rect2(0.0, 300.0, _vp.x, _vp.y - 300.0)}])
	else:
		phase = "ai"
		_wait = 0.7 if _run == 0 else 0.5
		touch.set_zones([])

func _status() -> String:
	if phase == "over":
		return ""
	var who := board.current
	if phase == "ai":
		return "%s is thinking" % player_names[who]
	if mode == "local":
		return "%s: draw a line" % player_names[who]
	return "Your move: draw a line"

func _finger(kind: String, pos: Vector2) -> void:
	if phase != "play":
		return
	var e := _nearest_edge(pos)
	if kind == "up":
		hover = -1
		if e >= 0:
			_draw_edge(e)
	else:
		hover = e

func _nearest_edge(pos: Vector2) -> int:
	var best := -1
	var bd := _cell * 0.5
	for e in board.free_edges():
		var p := _edge_pts(e)
		var mid := (p[0] + p[1]) * 0.5
		var d := mid.distance_to(pos)
		# distance to the segment too, so long drags near the dots still choose well
		var sd := _seg_dist(pos, p[0], p[1])
		d = minf(d, sd + 20.0)
		if d < bd:
			bd = d
			best = e
	return best

func _seg_dist(p: Vector2, a: Vector2, b: Vector2) -> float:
	var ab := b - a
	var t := clampf((p - a).dot(ab) / ab.length_squared(), 0.0, 1.0)
	return p.distance_to(a + ab * t)

func _draw_edge(e: int) -> void:
	var who := board.current
	var claimed := board.play(e)
	_line_age[e] = 0.0
	_edge_who[e] = who
	for b in claimed:
		_box_age[b] = 0.0
		stats[who]["boxes"] += 1
	if claimed.size() > 0:
		_run += claimed.size()
		stats[who]["best"] = maxi(int(stats[who]["best"]), _run)
		Audio.play("dotsAndBoxes/again" if (claimed.size() > 1 or _run > 2) else "dotsAndBoxes/box", "Gameplay", -3.0)
		Save.haptic(18)
		if claimed.size() > 1:
			_say("Double box!", PLAYER_COLORS[who], 1.3)
		elif _run > 2:
			_say("%d in a row!" % _run, PLAYER_COLORS[who], 1.3)
	else:
		_run = 0
		Audio.play("dotsAndBoxes/line", "Gameplay", -4.0)
	if board.is_full():
		phase = "between"
		_wait = 0.9
		_after = "over"
		touch.set_zones([])
		return
	if claimed.size() > 0:
		_begin_turn()
	else:
		phase = "between"
		_wait = 0.22
		_after = "turn"
		touch.set_zones([])

func _game_step(dt: float) -> void:
	_time += dt
	if _toast_t > 0.0:
		_toast_t -= dt
	for e in _line_age.keys():
		_line_age[e] += dt
	for b in _box_age.keys():
		_box_age[b] += dt
	match phase:
		"ai":
			_wait -= dt
			if _wait <= 0.0:
				var e := DotsAI.choose(board, ai_level, rng)
				if e >= 0:
					_draw_edge(e)
		"between":
			_wait -= dt
			if _wait <= 0.0:
				if _after == "over":
					_game_over()
				else:
					_begin_turn()
		"gameover":
			_wait -= dt
			if _wait <= 0.0:
				_next_game()

func _game_over() -> void:
	var w := board.winner()
	touch.set_zones([])
	if w >= 0:
		game_wins[w] += 1
		_say("%s wins the game %d–%d" % [player_names[w], board.scores[w], board.scores[1 - w]], PLAYER_COLORS[w], 2.6)
	else:
		_say("A draw: %d–%d" % [board.scores[0], board.scores[1]], Tok.GOLD, 2.6)
	var need := (games + 1) / 2
	if w >= 0 and game_wins[w] >= need:
		phase = "over"
		life.scores = [game_wins[0], game_wins[1]]
		if mode == "ai" and w == 1:
			Audio.play("common/lose", "UI", -4.0)
		else:
			Audio.play("common/win", "UI", -4.0)
		var ww := w
		get_tree().create_timer(1.6).timeout.connect(func() -> void:
			if is_inside_tree() and life.state == MatchLifecycle.State.PLAYING:
				life.finish_match(ww))
	elif games == 1 and w < 0:
		phase = "over"
		life.scores = [0, 0]
		get_tree().create_timer(1.6).timeout.connect(func() -> void:
			if is_inside_tree() and life.state == MatchLifecycle.State.PLAYING:
				life.finish_match(-1))
	else:
		phase = "gameover"
		_wait = 2.6

func _next_game() -> void:
	game_no += 1
	starter = 1 - starter
	_new_game()

func _game_round_won(_w: int) -> void:
	pass

func _game_stats_line() -> String:
	return "Boxes %d – %d  ·  Best run %d – %d" % [stats[0]["boxes"], stats[1]["boxes"], stats[0]["best"], stats[1]["best"]]

func _game_process(_d: float, _a: float) -> void:
	_gv.queue_redraw()

# ================================================================ drawing
func _c(hex: String) -> Color:
	return Color(hex)

func _paint() -> void:
	var c := _gv
	c.draw_texture_rect(_dt["bg"], Rect2(Vector2.ZERO, _vp), true)
	if _quality != "low":
		var bw := _cell * n
		var fr := Rect2(_org, Vector2(bw, bw)).grow(14.0)
		var half := Rect2(fr.position, Vector2(fr.size.x, fr.size.y * 0.5))
		ArtLib.duel_wash(c, half, Rect2(fr.position + Vector2(0, half.size.y), half.size), 22.0, 0.08)
		ArtLib.spark(c, fr.get_center(), minf(bw * 0.14, 90.0), Color(Tok.GOLD, 0.2))
	_paint_board(c)
	_paint_hud(c)

func _paint_board(c: Control) -> void:
	# claimed boxes
	for b in n * n:
		var o := board.owner[b]
		if o < 0:
			continue
		var r := b / n
		var col := b % n
		var tl := _dot_pos(col, r)
		var age: float = _box_age.get(b, 1.0)
		var k := clampf(age / 0.3, 0.0, 1.0)
		var pop := 0.7 + 0.4 * sin(k * PI * 0.5) - 0.1 * k
		var size := _cell * 0.9 * minf(1.0, pop)
		var centre := tl + Vector2(_cell, _cell) * 0.5
		var rect := Rect2(centre - Vector2(size, size) * 0.5, Vector2(size, size))
		c.draw_texture_rect(_dt["box%d" % (o + 1)], rect.grow(_cell * 0.02), false, Color(1, 1, 1, minf(1.0, k * 1.6)))
	# almost-complete warning: boxes with three sides
	if phase == "play" and _quality != "low":
		for b in n * n:
			if board.owner[b] < 0 and board.sides(b) == 3:
				var tl2 := _dot_pos(b % n, b / n)
				c.draw_rect(Rect2(tl2 + Vector2(_cell, _cell) * 0.2, Vector2(_cell, _cell) * 0.6), Color(Tok.GOLD, 0.22 + 0.12 * sin(_time * 6.0)))
	# free lines
	var lw := maxf(8.0, _cell * 0.07)
	for e in board.edge_total():
		if board.has(e):
			continue
		var p := _edge_pts(e)
		_stroke(c, _dt["empty"], p[0], p[1], 1.0)
	# hover preview
	if hover >= 0 and phase == "play":
		var hp := _edge_pts(hover)
		_stroke(c, _dt["hover"], hp[0], hp[1], 1.0, Color(PLAYER_COLORS[board.current], 0.9))
		_stroke(c, _dt["line_p%d_v1" % (board.current + 1)], hp[0], hp[1], 1.0, Color(1, 1, 1, 0.55))
	# drawn lines
	for e in board.edge_total():
		if not board.has(e):
			continue
		var p2 := _edge_pts(e)
		var age2: float = _line_age.get(e, 1.0)
		var k2 := clampf(age2 / 0.18, 0.0, 1.0)
		var who := int(_edge_who.get(e, 0))
		if e == board.last_edge:
			_stroke(c, _dt["last"], p2[0], p2[1], k2, Color(1, 1, 1, 1.0 - clampf(age2 / 1.6, 0.0, 0.7)))
		_stroke(c, _dt["line_p%d_v%d" % [who + 1, 1 + e % 2]], p2[0], p2[1], maxf(0.05, k2))
	# dots
	var dc := _c(str(thm["dot"]))
	var dr := maxf(11.0, _cell * 0.075)
	for r in n + 1:
		for col3 in n + 1:
			var dp := _dot_pos(col3, r)
			c.draw_texture_rect(_dt["dot"], Rect2(dp - Vector2(dr, dr) * 1.9, Vector2(dr, dr) * 3.8), false)
	# ai thinking dots
	if phase == "ai":
		var tx := _vp.x * 0.5
		for i in 3:
			c.draw_circle(Vector2(tx - 40.0 + i * 40.0, _org.y + _cell * n + 90.0 - absf(sin(_time * 5.0 + i * 0.8)) * 14.0), 9.0, Color(PLAYER_COLORS[1], 0.9))

func _paint_hud(c: Control) -> void:
	var top_y := 36.0
	var card_h := 176.0
	var cw := _vp.x * 0.5 - 150.0
	_card(c, 0, Rect2(150.0, top_y, cw - 10.0, card_h))
	_card(c, 1, Rect2(150.0 + cw + 10.0, top_y, cw - 10.0, card_h))
	var w := _vp.x - 300.0
	var panel := _c(str(thm["panel"]))
	var label := "DOTS AND BOXES  ·  %dx%d" % [n, n]
	if games > 1:
		label = "GAME %d  ·  BEST OF %d  ·  %dx%d" % [game_no, games, n, n]
	ArtLib.rr(c, Rect2(Vector2(150.0, top_y + card_h + 12.0), Vector2(w, 56.0)), Color(panel, 0.85), 28.0)
	c.draw_string(Tok.FONT, Vector2(150.0, top_y + card_h + 12.0 + 40.0), label, HORIZONTAL_ALIGNMENT_CENTER, w, 30, Tok.IVORY)
	var st := _status()
	if st != "":
		var sy := top_y + card_h + 12.0 + 56.0 + 12.0
		var sr := Rect2(Vector2(150.0, sy), Vector2(w, 60.0))
		ArtLib.rr(c, Rect2(sr.position + Vector2(0, 6), sr.size), Tok.INK_DEEP, 30.0)
		ArtLib.rr(c, sr, Tok.RED if board.current == 0 else Tok.BLUE, 30.0, Tok.INK_DEEP, 6.0)
		ArtLib.rr(c, Rect2(sr.position + Vector2(8, 5), Vector2(sr.size.x - 16, 16)), Color(1, 1, 1, 0.18), 8.0)
		c.draw_string(Tok.FONT, Vector2(150.0, sy + 42.0), st, HORIZONTAL_ALIGNMENT_CENTER, w, 34, Color.WHITE)
	# bottom hint and boxes left
	var by := _org.y + _cell * n + 150.0
	var hint := "SLIDE TO CHOOSE A LINE, LIFT TO DRAW  ·  CLOSE A BOX TO GO AGAIN" if (phase == "play" and _human(board.current)) else ""
	if hint != "":
		var hs := 26
		while Tok.FONT.get_string_size(hint, HORIZONTAL_ALIGNMENT_CENTER, -1, hs).x > _vp.x - 80.0 and hs > 18:
			hs -= 1
		ArtLib.rr(c, Rect2(Vector2(40.0, by), Vector2(_vp.x - 80.0, 58.0)), Color(panel, 0.78), 29.0)
		c.draw_string(Tok.FONT, Vector2(40.0, by + 40.0), hint, HORIZONTAL_ALIGNMENT_CENTER, _vp.x - 80.0, hs, Tok.IVORY)
	c.draw_string(Tok.FONT, Vector2(0, by + 112.0), "%d BOXES LEFT" % board.boxes_left(), HORIZONTAL_ALIGNMENT_CENTER, _vp.x, 30, _c(str(thm["ink"])))
	if _toast_t > 0.0:
		var a := clampf(_toast_t * 3.0, 0.0, 1.0)
		var ts := 70
		while Tok.FONT.get_string_size(_toast, HORIZONTAL_ALIGNMENT_CENTER, -1, ts).x > _vp.x - 80.0 and ts > 30:
			ts -= 4
		var ty := _org.y + _cell * n * 0.5
		c.draw_string_outline(Tok.FONT, Vector2(40.0, ty), _toast, HORIZONTAL_ALIGNMENT_CENTER, _vp.x - 80.0, ts, 18, Color(0, 0, 0, a))
		c.draw_string(Tok.FONT, Vector2(40.0, ty), _toast, HORIZONTAL_ALIGNMENT_CENTER, _vp.x - 80.0, ts, Color(_toast_col, a))

func _card(c: Control, p: int, r: Rect2) -> void:
	var active := board.current == p and phase != "over" and phase != "gameover"
	var panel := _c(str(thm["panel"]))
	var col := Tok.RED if p == 0 else Tok.BLUE
	ArtLib.rr(c, Rect2(r.position + Vector2(0, 8), r.size), Tok.INK_DEEP, 30.0)
	ArtLib.rr(c, r, col.lightened(0.1) if active else col.darkened(0.12), 30.0, Tok.GOLD if active else Tok.INK_DEEP, 6.0)
	ArtLib.rr(c, Rect2(r.position + Vector2(8, 6), Vector2(r.size.x - 16, 22)), Color(1, 1, 1, 0.2 if active else 0.12), 14.0)
	var plate := Rect2(r.position + Vector2(r.size.x - 160.0, 40.0), Vector2(142.0, 100.0))
	ArtLib.rr(c, plate, Tok.INK_DEEP, 26.0, Tok.GOLD if active else Color(1, 1, 1, 0.0), 4.0)
	c.draw_circle(r.position + Vector2(40.0, 44.0), 14.0, Tok.IVORY)
	c.draw_string(Tok.FONT, r.position + Vector2(68.0, 54.0), player_names[p].to_upper(), HORIZONTAL_ALIGNMENT_LEFT, r.size.x * 0.6, 32, Tok.IVORY)
	c.draw_string(Tok.FONT, r.position + Vector2(24.0, 100.0), "YOUR TURN" if active and _human(p) and mode == "ai" else ("PLAYING" if active else "WAITING"), HORIZONTAL_ALIGNMENT_LEFT, r.size.x * 0.6, 26, Tok.GOLD if active else Color(Tok.IVORY, 0.75))
	c.draw_string(Tok.FONT, r.position + Vector2(r.size.x - 150.0, 118.0), str(board.scores[p]), HORIZONTAL_ALIGNMENT_RIGHT, 126.0, 84, Tok.GOLD if active else Tok.IVORY)
	if games > 1:
		c.draw_string(Tok.FONT, r.position + Vector2(24.0, r.size.y - 18.0), "GAMES WON  %d" % game_wins[p], HORIZONTAL_ALIGNMENT_LEFT, r.size.x * 0.7, 26, Color(Tok.IVORY, 0.75))
	else:
		c.draw_string(Tok.FONT, r.position + Vector2(24.0, r.size.y - 18.0), "BOXES", HORIZONTAL_ALIGNMENT_LEFT, r.size.x * 0.7, 26, Color(Tok.IVORY, 0.75))
