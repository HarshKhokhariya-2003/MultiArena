extends GameBase
## Barrier Battle scene. Each turn: step your pawn (tap a lit cell) or place a barrier (WALL mode: slide to the groove, lift to drop it).
## Reach the far side first. Barriers may never wall a pawn in completely.

const PLAYER_COLORS: Array[Color] = [Color("F2554C"), Color("3C8DF0")]

var n := 9
var walls := 10
var games := 1
var thm: Dictionary
var ai_level := "medium"
var board: BarrierBoard
var phase := "play"             # play, ai, between, over
var mode_wall := false
var game_wins: Array[int] = [0, 0]
var game_no := 1
var starter := 0
var rng := RandomNumberGenerator.new()
var stats: Array[Dictionary] = []
var hover := {}                 # {h, c, r, legal} while sliding in wall mode
var _vp := Vector2(1080, 2409)
var _gv: Control
var _time := 0.0
var _wait := 0.0
var _toast := ""
var _toast_t := 0.0
var _toast_col := Color.WHITE
var _disp: Array[Vector2] = [Vector2.ZERO, Vector2.ZERO]
var _wall_age := {}
var _last_move := [Vector2i(-1, -1), Vector2i(-1, -1)]
var _quality := "high"
var _thinking := false

const BA := "res://assets/sprites/strategy2/barrier_battle/"
var _bt: Dictionary = {}

func _load_art() -> void:
	var tid := str(thm["id"])
	_bt["cell_a"] = load(BA + "board/cell_%s_a_112.png" % tid)
	_bt["cell_b"] = load(BA + "board/cell_%s_b_112.png" % tid)
	_bt["frame"] = load(BA + "board/frame_%s_128.png" % tid)
	for k in ["goal_p1_112", "goal_p2_112", "move_dot_p1_96", "move_dot_p2_96", "turn_ring_128", "slot_valid_h", "slot_valid_v", "slot_invalid_h", "slot_invalid_v"]:
		_bt[k] = load(BA + "markers/%s.png" % k)
	_bt["pawn1"] = load(BA + "pieces/pawn_p1.png")
	_bt["pawn2"] = load(BA + "pieces/pawn_p2.png")
	for kind in ["", "_ghost", "_invalid"]:
		for o in ["h", "v"]:
			_bt["wall%s_%s" % [kind, o]] = load(BA + "walls/wall_%s%s_%s.png" % [tid, kind, o])

func _nine(c: CanvasItem, tex: Texture2D, r: Rect2, m: float) -> void:
	var ts := tex.get_size()
	var xs := [r.position.x, r.position.x + m, r.end.x - m, r.end.x]
	var ys := [r.position.y, r.position.y + m, r.end.y - m, r.end.y]
	var sx := [0.0, m, ts.x - m, ts.x]
	var sy := [0.0, m, ts.y - m, ts.y]
	for i in 3:
		for j in 3:
			c.draw_texture_rect_region(tex, Rect2(xs[i], ys[j], xs[i + 1] - xs[i], ys[j + 1] - ys[j]), Rect2(sx[i], sy[j], sx[i + 1] - sx[i], sy[j + 1] - sy[j]))

func _game_setup() -> void:
	game_id = "barrierBattle"
	sound_pack = "barrierBattle"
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
		_finger("cancel" if cancelled else "up", pos))
	_new_game()

func _read_args() -> void:
	var a := Router.args
	var sz := int(str(a.get("size", "9")))
	n = sz if [7, 9].has(sz) else 9
	var w := int(str(a.get("walls", "10")))
	walls = w if [6, 8, 10].has(w) else 10
	var g := int(str(a.get("games", "1")))
	games = g if [1, 3, 5].has(g) else 1
	thm = BarrierData.theme(str(a.get("theme", "mint")))
	ai_level = BarrierAI.level_for_difficulty(difficulty)
	if mode == "ai":
		player_names = [Save.profile_name("You"), "Computer"]
	game_wins = [0, 0]
	game_no = 1
	var f := str(a.get("first", "you"))
	starter = 1 if f == "computer" else (rng.randi() % 2 if f == "random" else 0)
	stats = [{"steps": 0, "walls": 0}, {"steps": 0, "walls": 0}]
	rng.randomize()

# ---- geometry -----------------------------------------------------------------------------
func _layout() -> void:
	_vp = get_viewport_rect().size

func _cs() -> float:
	return minf(980.0 / n, 112.0)

func _org() -> Vector2:
	return Vector2((_vp.x - _cs() * n) * 0.5, 470.0)

func _center(c: Vector2i) -> Vector2:
	return _org() + (Vector2(c) + Vector2(0.5, 0.5)) * _cs()

func _cell_at(pos: Vector2) -> Vector2i:
	var u := (pos - _org()) / _cs()
	var x := floori(u.x)
	var y := floori(u.y)
	if x < 0 or y < 0 or x >= n or y >= n:
		return Vector2i(-1, -1)
	return Vector2i(x, y)

## Barrier nearest to a finger position: centred on the nearest grid corner, orientation from the nearer groove.
func _wall_at(pos: Vector2) -> Dictionary:
	var u := (pos - _org()) / _cs()
	if u.x < -0.3 or u.y < -0.3 or u.x > n + 0.3 or u.y > n + 0.3:
		return {}
	var ix := clampi(roundi(u.x), 1, n - 1)
	var iy := clampi(roundi(u.y), 1, n - 1)
	var horiz := absf(u.y - iy) <= absf(u.x - ix)
	var c := ix - 1
	var r := iy - 1
	return {"h": horiz, "c": c, "r": r, "legal": board.can_wall(board.turn, horiz, c, r)}

func _say(text: String, col: Color = Color.WHITE, secs: float = 1.8) -> void:
	_toast = text
	_toast_col = col
	_toast_t = secs

func _human(p: int) -> bool:
	return not (mode == "ai" and p == 1)

# ---- flow ---------------------------------------------------------------------------------
func _new_game() -> void:
	board = BarrierBoard.new(n, walls)
	board.turn = starter
	_wall_age.clear()
	hover = {}
	mode_wall = false
	_last_move = [Vector2i(-1, -1), Vector2i(-1, -1)]
	for p in 2:
		_disp[p] = _center(board.pos[p])
	_begin_turn()

func _game_reset() -> void:
	_read_args()
	_toast_t = 0.0
	_new_game()

func _begin_turn() -> void:
	mode_wall = false
	hover = {}
	if _human(board.turn):
		phase = "play"
		touch.set_zones([{"player": board.turn, "rect": Rect2(0.0, 300.0, _vp.x, _vp.y - 300.0)}])
	else:
		phase = "ai"
		_wait = 0.8
		touch.set_zones([])

func _mode_rect(wall: bool) -> Rect2:
	var y := _org().y + _cs() * n + 40.0
	return Rect2(_vp.x * 0.5 - 460.0 if not wall else _vp.x * 0.5 + 20.0, y, 440.0, 120.0)

func _finger(kind: String, pos: Vector2) -> void:
	if phase != "play":
		return
	if kind == "down":
		if _mode_rect(false).has_point(pos):
			mode_wall = false
			hover = {}
			return
		if _mode_rect(true).has_point(pos) and board.walls_left[board.turn] > 0:
			mode_wall = true
			return
	if mode_wall:
		if kind == "down" or kind == "move":
			hover = _wall_at(pos)
		elif kind == "up":
			var h := _wall_at(pos)
			hover = {}
			if not h.is_empty() and h["legal"]:
				_do({"t": "w", "h": h["h"], "c": h["c"], "r": h["r"]})
			elif not h.is_empty():
				Audio.play("barrierBattle/deny", "Gameplay", -6.0)
				_say("A barrier can't go there", Tok.RED, 1.2)
		elif kind == "cancel":
			hover = {}
	elif kind == "up":
		var c := _cell_at(pos)
		if c.x >= 0 and board.moves(board.turn).has(c):
			_do({"t": "m", "to": c})

func _do(a: Dictionary) -> void:
	var p := board.turn
	if not board.apply(a):
		return
	if a["t"] == "m":
		stats[p]["steps"] += 1
		_last_move[p] = board.pos[p]
		Audio.play("barrierBattle/step", "Gameplay", -4.0, 0.06)
	else:
		stats[p]["walls"] += 1
		_wall_age["%s%d_%d" % ["h" if a["h"] else "v", a["c"], a["r"]]] = 0.0
		Audio.play("barrierBattle/wall", "Gameplay", -2.0)
	var w := board.winner()
	if w >= 0:
		_game_over(w)
		return
	phase = "between"
	_wait = 0.25
	touch.set_zones([])

func _game_step(dt: float) -> void:
	_time += dt
	if _toast_t > 0.0:
		_toast_t -= dt
	for k in _wall_age.keys():
		_wall_age[k] += dt
	for p in 2:
		var target := _center(board.pos[p])
		_disp[p] = _disp[p].lerp(target, minf(1.0, dt * 14.0))
	match phase:
		"ai":
			_wait -= dt
			if _wait <= 0.0:
				var a := BarrierAI.choose(board, ai_level, rng)
				if a.is_empty():
					var mv := board.moves(board.turn)
					a = {"t": "m", "to": mv[0]}
				_do(a)
		"between":
			_wait -= dt
			if _wait <= 0.0:
				_begin_turn()
		"gameover":
			_wait -= dt
			if _wait <= 0.0:
				game_no += 1
				starter = 1 - starter
				_new_game()

func _game_over(w: int) -> void:
	game_wins[w] += 1
	_say("%s reached the far side!" % player_names[w], PLAYER_COLORS[w], 2.6)
	Audio.play("barrierBattle/goal", "Gameplay", -3.0)
	touch.set_zones([])
	var need := (games + 1) / 2
	if game_wins[w] >= need:
		phase = "over"
		life.scores = [game_wins[0], game_wins[1]]
		get_tree().create_timer(2.0).timeout.connect(func() -> void:
			if is_inside_tree() and life.state == MatchLifecycle.State.PLAYING:
				life.finish_match(w))
	else:
		phase = "gameover"
		_wait = 2.8

func _game_round_won(_w: int) -> void:
	pass

func _game_stats_line() -> String:
	return "Steps %d – %d  ·  Barriers placed %d – %d" % [stats[0]["steps"], stats[1]["steps"], stats[0]["walls"], stats[1]["walls"]]

func _game_process(_d: float, _a: float) -> void:
	_gv.queue_redraw()

# ================================================================ drawing
func _c(hex: String) -> Color:
	return Color(hex)

func _status() -> String:
	match phase:
		"play":
			var who := player_names[board.turn]
			if mode_wall:
				return "%s: slide to a groove, lift to drop the barrier" % who if mode == "local" else "Slide to a groove, lift to drop the barrier"
			return "%s: tap a lit square to step" % who if mode == "local" else "Your move: step, or place a barrier"
		"ai", "between":
			return "%s is thinking…" % player_names[board.turn] if phase == "ai" else ""
	return ""

func _paint() -> void:
	var c := _gv
	var bg: Array = thm["bg"]
	c.draw_polygon(PackedVector2Array([Vector2.ZERO, Vector2(_vp.x, 0), _vp, Vector2(0, _vp.y)]), PackedColorArray([_c(bg[0]), _c(bg[0]), _c(bg[1]), _c(bg[1])]))
	var o := _org()
	var cs := _cs()
	var side := cs * n
	_nine(c, _bt["frame"], Rect2(o, Vector2(side, side)).grow(14.0), 30.0)
	var legal: Array[Vector2i] = []
	if phase == "play" and not mode_wall:
		legal = board.moves(board.turn)
	var ck := cs / 112.0
	# all "a" cells, then all "b" cells: two texture batches instead of 81
	for pass_i in 2:
		var tex: Texture2D = _bt["cell_a" if pass_i == 0 else "cell_b"]
		for y in n:
			for x in n:
				if (x + y) % 2 == pass_i:
					c.draw_texture_rect(tex, Rect2(o + Vector2(x, y) * cs, Vector2(cs, cs)), false)
	var half_rows := n / 2
	ArtLib.duel_wash(c, Rect2(o, Vector2(side, cs * half_rows)), Rect2(o + Vector2(0.0, cs * (n - half_rows)), Vector2(side, cs * half_rows)), 10.0, 0.11)
	if _quality != "low":
		ArtLib.spark(c, o + Vector2(side, side) * 0.5, cs * 0.5, Color(Tok.GOLD, 0.22))
	# goal rows
	for p in 2:
		var gy := board.goal_row(p)
		c.draw_rect(Rect2(o + Vector2(0, gy) * cs + Vector2(0, cs * 0.5 - 4.0), Vector2(side, 8.0)).grow(0.0), Color(PLAYER_COLORS[p], 0.0))
		for x in n:
			c.draw_texture_rect(_bt["goal_p%d_112" % (p + 1)], Rect2(o + Vector2(x, gy) * cs, Vector2(cs, cs)), false, Color(1, 1, 1, 0.85))
	for m in legal:
		var ctr := _center(m)
		var ds := cs * (0.62 + 0.03 * sin(_time * 6.0))
		c.draw_texture_rect(_bt["move_dot_p%d_96" % (board.turn + 1)], Rect2(ctr - Vector2(ds, ds) * 0.5, Vector2(ds, ds)), false)
	# barriers
	for r in n - 1:
		for cc in n - 1:
			if board.hw[r * n + cc]:
				_paint_wall(c, true, cc, r, 1.0, _wall_age.get("h%d_%d" % [cc, r], 9.0))
			if board.vw[r * n + cc]:
				_paint_wall(c, false, cc, r, 1.0, _wall_age.get("v%d_%d" % [cc, r], 9.0))
	if not hover.is_empty():
		_paint_wall(c, hover["h"], hover["c"], hover["r"], 0.7, 9.0, Color("E8483C") if not hover["legal"] else Color(0, 0, 0, 0))
	# pawns
	for p in 2:
		var ctr2 := _disp[p]
		var rad := cs * 0.34
		var pk := ck * 0.95
		if board.turn == p and phase != "over" and phase != "gameover":
			var rs := cs * (1.0 + 0.04 * sin(_time * 6.0))
			c.draw_texture_rect(_bt["turn_ring_128"], Rect2(ctr2 - Vector2(rs, rs) * 0.5, Vector2(rs, rs)), false)
		c.draw_texture_rect(_bt["pawn%d" % (p + 1)], Rect2(ctr2 - Vector2(64.0, 118.0) * pk, Vector2(128.0, 160.0) * pk), false)
		rad = rad
	_paint_buttons(c)
	_paint_hud(c)
	var st := _status()
	if st != "":
		ArtLib.rr(c, Rect2(Vector2(40.0, 2200.0), Vector2(_vp.x - 80.0, 80.0)), Color(_c(str(thm["panel"])), 0.88), 40.0)
		c.draw_string(Tok.FONT, Vector2(40.0, 2252.0), st, HORIZONTAL_ALIGNMENT_CENTER, _vp.x - 80.0, 32, Tok.IVORY)
	if _toast_t > 0.0:
		var a := clampf(_toast_t * 3.0, 0.0, 1.0)
		var ts := 64
		while Tok.FONT.get_string_size(_toast, HORIZONTAL_ALIGNMENT_CENTER, -1, ts).x > _vp.x - 80.0 and ts > 30:
			ts -= 4
		c.draw_string_outline(Tok.FONT, Vector2(40.0, 1950.0), _toast, HORIZONTAL_ALIGNMENT_CENTER, _vp.x - 80.0, ts, 18, Color(0, 0, 0, a))
		c.draw_string(Tok.FONT, Vector2(40.0, 1950.0), _toast, HORIZONTAL_ALIGNMENT_CENTER, _vp.x - 80.0, ts, Color(_toast_col, a))

func _paint_wall(c: Control, horiz: bool, cc: int, r: int, alpha: float, age: float, tint: Color = Color(0, 0, 0, 0)) -> void:
	var o := _org()
	var cs := _cs()
	var ctr := o + Vector2(cc + 1, r + 1) * cs
	var k := cs / 112.0
	var grow := clampf(age / 0.15, 0.0, 1.0)
	var o_key := "h" if horiz else "v"
	var kind := ""
	if alpha < 1.0:
		kind = "_invalid" if tint.a > 0.0 else "_ghost"
		c.draw_texture_rect(_bt["slot_%s_%s" % ["invalid" if tint.a > 0.0 else "valid", o_key]], Rect2(ctr - (Vector2(256, 48) if horiz else Vector2(48, 256)) * k * 0.5, (Vector2(256, 48) if horiz else Vector2(48, 256)) * k), false, Color(1, 1, 1, 0.9))
	var tex: Texture2D = _bt["wall%s_%s" % [kind, o_key]]
	var sz := (Vector2(256, 48) if horiz else Vector2(48, 256)) * k
	var gsz := Vector2(sz.x * grow, sz.y) if horiz else Vector2(sz.x, sz.y * grow)
	if grow < 1.0:
		c.draw_texture_rect(tex, Rect2(ctr - gsz * 0.5, gsz), false, Color(1, 1, 1, alpha))
	else:
		c.draw_texture_rect(tex, Rect2(ctr - sz * 0.5, sz), false, Color(1, 1, 1, alpha))

func _button(c: Control, r: Rect2, text: String, active: bool, enabled: bool) -> void:
	ArtLib.rr(c, Rect2(r.position + Vector2(0, 6), r.size), Color(0, 0, 0, 0.3), 36.0)
	ArtLib.rr(c, r, Tok.GOLD if active else Color(_c(str(thm["panel"])), 0.95), 36.0, Color(1, 1, 1, 0.5) if active else Tok.GOLD if enabled else Color(1, 1, 1, 0.15), 4.0)
	c.draw_string(Tok.FONT, Vector2(r.position.x, r.position.y + r.size.y * 0.5 + 14.0), text, HORIZONTAL_ALIGNMENT_CENTER, r.size.x, 40, Tok.INK_DEEP if active else (Tok.IVORY if enabled else Tok.MUTED))

func _paint_buttons(c: Control) -> void:
	var me := board.turn
	var can := phase == "play"
	_button(c, _mode_rect(false), "STEP", can and not mode_wall, can)
	var left := board.walls_left[me]
	_button(c, _mode_rect(true), "BARRIER  %d" % left, can and mode_wall, can and left > 0)

func _paint_hud(c: Control) -> void:
	var top_y := 36.0
	var card_h := 150.0
	var cw := _vp.x * 0.5 - 150.0
	_card(c, 0, Rect2(150.0, top_y, cw - 10.0, card_h))
	_card(c, 1, Rect2(150.0 + cw + 10.0, top_y, cw - 10.0, card_h))
	var w := _vp.x - 300.0
	var label := "BARRIER BATTLE  ·  %dx%d" % [n, n]
	if games > 1:
		label = "GAME %d  ·  BEST OF %d" % [game_no, games]
	ArtLib.rr(c, Rect2(Vector2(150.0, top_y + card_h + 12.0), Vector2(w, 56.0)), Color(_c(str(thm["panel"])), 0.88), 28.0)
	c.draw_string(Tok.FONT, Vector2(150.0, top_y + card_h + 12.0 + 40.0), label, HORIZONTAL_ALIGNMENT_CENTER, w, 30, Tok.IVORY)

func _card(c: Control, p: int, r: Rect2) -> void:
	var active := board.turn == p and phase != "over" and phase != "gameover"
	var col: Color = Tok.RED if p == 0 else Tok.BLUE
	ArtLib.rr(c, Rect2(r.position + Vector2(0, 8), r.size), Tok.INK_DEEP, 28.0)
	ArtLib.rr(c, r, col.lightened(0.1) if active else col, 28.0, Tok.GOLD if active else Tok.INK_DEEP, 6.0)
	ArtLib.rr(c, Rect2(r.position + Vector2(8, 6), Vector2(r.size.x - 16, 30)), Color(1, 1, 1, 0.16), 15.0)
	ArtLib.rr(c, Rect2(r.position + Vector2(10, 62), Vector2(r.size.x - 20, r.size.y - 72)), Color(Tok.INK_DEEP, 0.6), 18.0)
	ArtLib.spark(c, r.position + Vector2(40.0, 34.0), 22.0, Tok.GOLD, Tok.INK_DEEP, 3.0)
	c.draw_string_outline(Tok.FONT, r.position + Vector2(76.0, 50.0), player_names[p].to_upper(), HORIZONTAL_ALIGNMENT_LEFT, r.size.x * 0.6, 30, 10, Tok.INK_DEEP)
	c.draw_string(Tok.FONT, r.position + Vector2(76.0, 50.0), player_names[p].to_upper(), HORIZONTAL_ALIGNMENT_LEFT, r.size.x * 0.6, 30, Tok.IVORY)
	c.draw_string(Tok.FONT, r.position + Vector2(24.0, 98.0), "STEPS TO GO  %d" % maxi(0, board.dist(p)), HORIZONTAL_ALIGNMENT_LEFT, r.size.x * 0.8, 25, Tok.GOLD if active else Tok.MUTED)
	c.draw_string(Tok.FONT, r.position + Vector2(24.0, 132.0), "BARRIERS  %d" % board.walls_left[p], HORIZONTAL_ALIGNMENT_LEFT, r.size.x * 0.8, 25, Tok.GOLD if active else Tok.MUTED)
	if games > 1:
		c.draw_string(Tok.FONT, r.position + Vector2(r.size.x - 120.0, 100.0), str(game_wins[p]), HORIZONTAL_ALIGNMENT_RIGHT, 96.0, 72, Tok.IVORY)
