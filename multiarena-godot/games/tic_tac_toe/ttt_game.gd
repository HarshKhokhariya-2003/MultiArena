extends GameBase
## Tic Tac Toe scene (3x3, 4x4, 5x5). Tap a square to place your mark. Optional turn timer, hints, undo (asks the other player in
## two-player games), practice mode (hints, undo and redo, no timer), best of 1/3/5, five themes and six mark styles.

var board: LineBoard
var bw := 3
var bh := 3
var bk := 3
var _pack_id := "ticTacToe"
var thm: Dictionary
var style := "classic"
var games := 1
var timer_limit := 0
var practice := false
var undo_on := false
var hints_on := false
var ai_level := "medium"
var phase := "play"             # play, ai, win, gap, over
var game_wins: Array[int] = [0, 0]
var draws := 0
var game_no := 1
var starter := 0
var rng := RandomNumberGenerator.new()
var stats: Array[Dictionary] = []
var hint_cell := -1
var redo: Array[int] = []
var undo_req := -1              # player index asking, -1 none
var _vp := Vector2(1080, 2409)
var _gv: Control
var _time := 0.0
var _wait := 0.0
var _turn_left := 0.0
var _toast := ""
var _toast_t := 0.0
var _toast_col := Color.WHITE
var _anim := {}                 # cell -> age
var _thread: Thread
var _ai_out := {}
var _ai_wait := 0.0
var _flash_cell := -1
var _flash_t := 0.0
var _hint_busy := false

var _quality := "high"

func _game_setup() -> void:
	_quality = str(Save.setting("quality"))
	game_id = _pack_id
	sound_pack = _pack_id
	life.points_to_win = 9999
	life.rounds_to_win = 1
	_read_args()
	_gv = Control.new()
	_gv.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_gv.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_gv.draw.connect(_paint)
	add_child(_gv)
	_layout()
	get_viewport().size_changed.connect(_layout)
	touch.max_per_player = 1
	touch.touch_ended.connect(func(_p: int, _i: int, pos: Vector2, _s: Vector2, _h: int, cancelled: bool) -> void:
		if not cancelled:
			_tap(pos))
	_new_round()

func _exit_tree() -> void:
	if _thread != null and _thread.is_started():
		_thread.wait_to_finish()

func _read_args() -> void:
	var a := Router.args
	var bd := TttData.board(str(a.get("board", "classic")))
	bw = int(bd["size"])
	bk = int(bd["win"])
	var g := int(str(a.get("games", "1")))
	games = g if [1, 3, 5].has(g) else 1
	thm = TttData.theme(str(a.get("theme", "arcadeFlat")))
	style = str(a.get("style", "classic"))
	if not TttData.ids(TttData.STYLES).has(style):
		style = "classic"
	var tm := int(str(a.get("timer", "0")))
	practice = str(a.get("practice", "off")) == "on"
	timer_limit = 0 if practice else (tm if TttData.TIMERS.has(tm) else 0)
	undo_on = practice or str(a.get("undo", "off")) == "on"
	hints_on = practice or str(a.get("hints", "off")) == "on"
	ai_level = LineAI.level_for_difficulty(difficulty)
	if mode == "ai":
		player_names = [Save.profile_name("You"), "Computer"]
	var f := str(a.get("first", "you"))
	starter = 1 if f == "computer" else (rng.randi() % 2 if f == "random" else 0)
	game_wins = [0, 0]
	draws = 0
	game_no = 1
	stats = [{"moves": 0, "hints": 0, "undos": 0, "timeouts": 0}, {"moves": 0, "hints": 0, "undos": 0, "timeouts": 0}]
	rng.randomize()

# ---- geometry -----------------------------------------------------------------------------
func _layout() -> void:
	_vp = get_viewport_rect().size

func _box() -> Rect2:
	var s := minf(_vp.x - 120.0, 980.0)
	return Rect2((_vp.x - s) * 0.5, 540.0, s, s)

func _cs() -> float:
	return _box().size.x / bw

func _center(cell: int) -> Vector2:
	var b := _box()
	return b.position + Vector2(cell % bw + 0.5, cell / bw + 0.5) * _cs()

func _cell_at(pos: Vector2) -> int:
	var b := _box()
	var u := (pos - b.position) / _cs()
	var x := floori(u.x)
	var y := floori(u.y)
	if x < 0 or y < 0 or x >= bw or y >= bw:
		return -1
	return y * bw + x

func _btn_rects() -> Array[Rect2]:
	var y := _box().end.y + 50.0
	return [Rect2(60.0, y, 300.0, 110.0), Rect2(390.0, y, 300.0, 110.0), Rect2(720.0, y, 300.0, 110.0)]   # undo, hint, redo

func _prompt_rects() -> Array[Rect2]:
	var y := _box().end.y + 50.0
	return [Rect2(60.0, y, 450.0, 110.0), Rect2(570.0, y, 450.0, 110.0)]   # allow, refuse

func _mark_of(p: int) -> int:
	return p + 1

func _human(p: int) -> bool:
	return not (mode == "ai" and p == 1)

func _cur() -> int:
	return board.turn - 1

func _say(text: String, col: Color = Color.WHITE, secs: float = 1.6) -> void:
	_toast = text
	_toast_col = col
	_toast_t = secs

func _c(hex: String) -> Color:
	return Color(hex)

# ---- flow ---------------------------------------------------------------------------------
func _new_round() -> void:
	board = LineBoard.new(bw, bw, bk, false)
	# the starter plays the first mark (X); marks follow the starter
	board.turn = 1
	_anim.clear()
	redo.clear()
	hint_cell = -1
	undo_req = -1
	_flash_cell = -1
	_begin_turn()

func _game_reset() -> void:
	_read_args()
	_toast_t = 0.0
	_new_round()

func _player_of_mark(mark: int) -> int:
	# mark 1 belongs to the round starter, mark 2 to the other player
	return starter if mark == 1 else 1 - starter

func _cur_player() -> int:
	return _player_of_mark(board.turn)

func _begin_turn() -> void:
	hint_cell = -1
	_turn_left = float(timer_limit)
	var p := _cur_player()
	if _human(p):
		phase = "play"
		touch.set_zones([{"player": p, "rect": Rect2(0.0, 300.0, _vp.x, _vp.y - 300.0)}])
	else:
		phase = "ai"
		_ai_wait = 0.55
		_ai_out = {}
		touch.set_zones([])

func _tap(pos: Vector2) -> void:
	if undo_req >= 0:
		var pr := _prompt_rects()
		if pr[0].has_point(pos):
			_do_undo(undo_req)
			undo_req = -1
		elif pr[1].has_point(pos):
			undo_req = -1
			_say("Undo refused", Tok.RED, 1.2)
		return
	if phase != "play":
		return
	var rs := _btn_rects()
	if undo_on and rs[0].has_point(pos):
		_undo_pressed()
		return
	if hints_on and rs[1].has_point(pos):
		_hint_pressed()
		return
	if practice and rs[2].has_point(pos):
		_redo_pressed()
		return
	var c := _cell_at(pos)
	if c < 0:
		return
	if board.cells[c] != 0:
		_flash_cell = c
		_flash_t = 0.4
		Audio.play(sound_pack + "/invalid", "Gameplay", -6.0)
		return
	_place(c)

func _place(c: int) -> void:
	var p := _cur_player()
	var mark := board.turn
	if board.play(c) < 0:
		return
	redo.clear()
	hint_cell = -1
	stats[p]["moves"] += 1
	_anim[c] = 0.0
	Audio.play(sound_pack + "/placeX" if mark == 1 else sound_pack + "/placeO", "Gameplay", -4.0)
	Save.haptic(12)
	if board.outcome != 0:
		_round_end()
		return
	phase = "gap"
	_wait = 0.2
	touch.set_zones([])

func _round_end() -> void:
	touch.set_zones([])
	phase = "win"
	_wait = 1.8
	if board.outcome == 3:
		draws += 1
		_say("Draw", Tok.GOLD, 1.8)
		Audio.play(sound_pack + "/draw", "Gameplay", -3.0)
	else:
		var w := _player_of_mark(board.outcome)
		game_wins[w] += 1
		_say("%s wins!" % player_names[w], _pcol(w), 1.8)
		Audio.play(sound_pack + "/win", "Gameplay", -3.0)

func _pcol(p: int) -> Color:
	return _c(str(thm["p1"])) if _mark_of_player(p) == 1 else _c(str(thm["p2"]))

func _mark_of_player(p: int) -> int:
	return 1 if p == starter else 2

func _after_round() -> void:
	var need := (games + 1) / 2
	var w := -1
	if game_wins[0] >= need:
		w = 0
	elif game_wins[1] >= need:
		w = 1
	if w >= 0 or (game_no >= games and games == 1):
		phase = "over"
		if w < 0:
			w = -1
		life.scores = [game_wins[0], game_wins[1]]
		if life.state == MatchLifecycle.State.PLAYING:
			life.finish_match(w)
		return
	if game_no >= games * 2 + 2:
		life.finish_match(-1)
		return
	game_no += 1
	starter = 1 - starter
	_new_round()

# ---- undo, redo, hints ----------------------------------------------------------------------
func _undo_pressed() -> void:
	if board.history.is_empty():
		return
	var p := _cur_player()
	if mode == "ai" and not _has_move_of(p):
		return
	if mode == "ai" or practice:
		_do_undo(p)
	else:
		undo_req = p
		_say("%s asks to undo" % player_names[p], Tok.GOLD, 1.5)

func _has_move_of(p: int) -> bool:
	for i in board.history.size():
		if _player_of_mark(1 if i % 2 == 0 else 2) == p:
			return true
	return false

func _do_undo(asker: int) -> void:
	if board.history.is_empty():
		return
	if mode == "ai":
		# take back the computer's reply and your own move
		var mine := 0
		while not board.history.is_empty() and mine < 1:
			var last_mark := 3 - board.turn
			var owner := _player_of_mark(last_mark)
			redo.append(board.moves_played.back())
			board.undo()
			if owner == asker:
				mine += 1
	else:
		redo.append(board.moves_played.back())
		board.undo()
	stats[asker]["undos"] += 1
	_anim.clear()
	hint_cell = -1
	_say("Move taken back", Tok.IVORY, 1.0)
	_begin_turn()

func _redo_pressed() -> void:
	if redo.is_empty():
		return
	var m: int = redo.pop_back()
	var keep := redo.duplicate()
	_place(m)
	redo = keep

func _hint_pressed() -> void:
	if _hint_busy:
		return
	_hint_busy = true
	var p := _cur_player()
	stats[p]["hints"] += 1
	var snap := board.clone()
	var seed_ := rng.randi()
	var t := Thread.new()
	t.start(func() -> int: return _hint_choose(snap, seed_))
	while t.is_alive():
		await get_tree().process_frame
		if not is_inside_tree():
			t.wait_to_finish()
			return
	hint_cell = t.wait_to_finish()
	_hint_busy = false

# ---- stepping -------------------------------------------------------------------------------
func _game_step(dt: float) -> void:
	_time += dt
	if _toast_t > 0.0:
		_toast_t -= dt
	if _flash_t > 0.0:
		_flash_t -= dt
	for k in _anim.keys():
		_anim[k] += dt
	match phase:
		"play":
			if timer_limit > 0 and undo_req < 0:
				_turn_left -= dt
				if _turn_left <= 0.0:
					_timeout()
		"ai":
			_ai_wait -= dt
			if _ai_wait <= 0.0 and _thread == null:
				var snap := board.clone()
				var seed_ := rng.randi()
				var lv := ai_level
				_thread = Thread.new()
				_thread.start(func() -> Dictionary: return _ai_choose(snap, lv, seed_))
			elif _thread != null and not _thread.is_alive():
				var res: Dictionary = _thread.wait_to_finish()
				_thread = null
				var m := int(res.get("move", -1))
				if m < 0:
					var lm := board.legal_moves()
					m = lm[0] if lm.size() > 0 else -1
				if m >= 0:
					_place(m)
		"gap":
			_wait -= dt
			if _wait <= 0.0:
				_begin_turn()
				Audio.play(sound_pack + "/turn", "Gameplay", -14.0)
		"win":
			_wait -= dt
			if _wait <= 0.0:
				_after_round()

## The computer's move for a position (runs on a worker thread, so it must not touch the scene). Overridden by games with their own search.
func _ai_choose(snap: LineBoard, level: String, seed_: int) -> Dictionary:
	var r := RandomNumberGenerator.new()
	r.seed = seed_
	return LineAI.choose(snap, level, r)

func _hint_choose(snap: LineBoard, seed_: int) -> int:
	var r := RandomNumberGenerator.new()
	r.seed = seed_
	return LineAI.hint(snap, r)

func _timeout() -> void:
	var p := _cur_player()
	stats[p]["timeouts"] += 1
	var moves := board.legal_moves()
	if moves.is_empty():
		return
	_say("Time's up for %s" % player_names[p], Tok.RED, 1.2)
	_place(moves[rng.randi() % moves.size()])

func _game_round_won(_w: int) -> void:
	pass

func _game_stats_line() -> String:
	return "Moves %d – %d  ·  Draws %d  ·  Hints %d  ·  Undos %d" % [stats[0]["moves"], stats[1]["moves"], draws, int(stats[0]["hints"]) + int(stats[1]["hints"]), int(stats[0]["undos"]) + int(stats[1]["undos"])]

func _game_process(_d: float, _a: float) -> void:
	_gv.queue_redraw()

# ================================================================ drawing
func _paint() -> void:
	var c := _gv
	var bg: Array = thm["bg"]
	c.draw_polygon(PackedVector2Array([Vector2.ZERO, Vector2(_vp.x, 0), _vp, Vector2(0, _vp.y)]), PackedColorArray([_c(bg[0]), _c(bg[0]), _c(bg[1]), _c(bg[1])]))
	_paint_board(c)
	_paint_marks(c)
	_paint_buttons(c)
	_paint_hud(c)
	var st := _status()
	if st != "":
		var tcol := _c(str(thm["text"]))
		ArtLib.rr(c, Rect2(Vector2(40.0, 2200.0), Vector2(_vp.x - 80.0, 80.0)), Color(_c(str(thm["surface"])), 0.9), 40.0, _c(str(thm["edge"])), 3.0)
		c.draw_string(Tok.FONT, Vector2(40.0, 2252.0), st, HORIZONTAL_ALIGNMENT_CENTER, _vp.x - 80.0, 32, tcol)
	if _toast_t > 0.0:
		var a := clampf(_toast_t * 3.0, 0.0, 1.0)
		var ts := 70
		while Tok.FONT.get_string_size(_toast, HORIZONTAL_ALIGNMENT_CENTER, -1, ts).x > _vp.x - 80.0 and ts > 30:
			ts -= 4
		c.draw_string_outline(Tok.FONT, Vector2(40.0, 440.0), _toast, HORIZONTAL_ALIGNMENT_CENTER, _vp.x - 80.0, ts, 18, Color(0, 0, 0, a))
		c.draw_string(Tok.FONT, Vector2(40.0, 440.0), _toast, HORIZONTAL_ALIGNMENT_CENTER, _vp.x - 80.0, ts, Color(_toast_col, a))

func _status() -> String:
	if undo_req >= 0:
		return "%s: allow the undo?" % player_names[1 - undo_req]
	match phase:
		"play":
			return "%s: tap a square" % player_names[_cur_player()] if mode == "local" else "Your move: tap a square"
		"ai":
			return "Computer is thinking…"
	return ""

func _paint_board(c: Control) -> void:
	var b := _box()
	var cs := _cs()
	var grid := _c(str(thm["grid"]))
	if not bool(thm["flat"]):
		ArtLib.rr(c, Rect2(b.position + Vector2(0, 8), b.size).grow(14.0), Color(0, 0, 0, 0.28), 30.0)
		ArtLib.rr(c, b.grow(14.0), _c(str(thm["edge"])), 30.0)
		_duel_edge(c, b.grow(14.0))
		ArtLib.rr(c, b.grow(6.0), _c(str(thm["surface"])), 24.0)
	for i in range(1, bw):
		var o := cs * i
		if bool(thm["glow"]):
			c.draw_line(b.position + Vector2(o, 16), b.position + Vector2(o, b.size.y - 16), Color(grid, 0.18), 14.0)
			c.draw_line(b.position + Vector2(16, o), b.position + Vector2(b.size.x - 16, o), Color(grid, 0.18), 14.0)
		var wdt := 13.0 if bool(thm["flat"]) else 6.0
		c.draw_line(b.position + Vector2(o, 16), b.position + Vector2(o, b.size.y - 16), grid, wdt)
		c.draw_line(b.position + Vector2(16, o), b.position + Vector2(b.size.x - 16, o), grid, wdt)
	if _flash_t > 0.0 and _flash_cell >= 0:
		ArtLib.rr(c, Rect2(b.position + Vector2(_flash_cell % bw, _flash_cell / bw) * cs, Vector2(cs, cs)).grow(-8.0), Color(1, 0.3, 0.3, 0.4 * _flash_t / 0.4), 16.0)

## Thin red (player one, bottom) and blue (player two, top) accent along the board border.
func _duel_edge(c: Control, r: Rect2) -> void:
	if _quality == "low":
		return
	c.draw_line(Vector2(r.position.x + 30.0, r.end.y - 3.0), Vector2(r.end.x - 30.0, r.end.y - 3.0), Color(Tok.RED, 0.9), 6.0)
	c.draw_line(Vector2(r.position.x + 30.0, r.position.y + 3.0), Vector2(r.end.x - 30.0, r.position.y + 3.0), Color(Tok.BLUE, 0.9), 6.0)

func _paint_marks(c: Control) -> void:
	var cs := _cs()
	var r := cs * 0.3
	var won: Array[int] = board.win_cells
	for i in board.cells.size():
		var v := board.cells[i]
		if v == 0:
			continue
		var age: float = _anim.get(i, 1.0)
		var a := clampf(age / 0.28, 0.0, 1.0)
		var sc := 0.8 + 0.2 * (1.0 - pow(1.0 - a, 3.0))
		var dim := board.outcome in [1, 2] and not won.has(i)
		_mark(c, _center(i), r * sc, v, a, 0.45 if dim else 1.0)
	if hint_cell >= 0 and board.cells[hint_cell] == 0:
		var ctr := _center(hint_cell)
		var pulse := 0.5 + 0.5 * sin(_time * 6.0)
		ArtLib.rr(c, Rect2(ctr - Vector2(cs, cs) * 0.5, Vector2(cs, cs)).grow(-10.0), Color(_c(str(thm["accent"])), 0.2 + 0.2 * pulse), 18.0, _c(str(thm["accent"])), 5.0)
		_mark(c, ctr, r, board.turn, 1.0, 0.45)
	if board.outcome in [1, 2] and won.size() >= 2:
		var t := clampf((_time - 0.0) * 0.0 + 1.0, 0.0, 1.0)
		var a2 := _center(won[0])
		var z := _center(won[won.size() - 1])
		# order the run along its axis
		var lo := won[0]
		var hi := won[0]
		for w in won:
			var cw := _center(w)
			if (cw.x + cw.y * 1.0001) < (_center(lo).x + _center(lo).y * 1.0001):
				lo = w
			if (cw.x + cw.y * 1.0001) > (_center(hi).x + _center(hi).y * 1.0001):
				hi = w
		a2 = _center(lo)
		z = _center(hi)
		if absf(a2.y - z.y) > 1.0 and absf(a2.x - z.x) > 1.0 and (a2.x - z.x) * (a2.y - z.y) < 0:
			# anti-diagonal: run from top-right to bottom-left, recompute with y ordering
			var top := won[0]
			var bot := won[0]
			for w in won:
				if _center(w).y < _center(top).y:
					top = w
				if _center(w).y > _center(bot).y:
					bot = w
			a2 = _center(top)
			z = _center(bot)
		var dirn := (z - a2).normalized()
		c.draw_line(a2 - dirn * cs * 0.36, z + dirn * cs * 0.36, Color(0, 0, 0, 0.35), maxf(10.0, cs * 0.09) + 6.0)
		c.draw_line(a2 - dirn * cs * 0.36, z + dirn * cs * 0.36, _c(str(thm["accent"])), maxf(8.0, cs * 0.07))

func _mark(c: Control, ctr: Vector2, r: float, mark: int, a: float, dim: float) -> void:
	var col := _c(str(thm["p1"])) if mark == 1 else _c(str(thm["p2"]))
	var th := r * 0.42
	var alpha := a * dim
	var dark := col.darkened(0.45)
	match style:
		"metallic":
			col = Color("B7C2CE") if mark == 1 else Color("D98F55")
			dark = Color("5E6A77") if mark == 1 else Color("7F4A22")
		"neon":
			col = Color("27E8FF") if mark == 1 else Color("FF3FA8")
			dark = col
		"wooden":
			col = Color("B5783E") if mark == 1 else Color("8A5328")
			dark = Color("4C2C12")
		"crystal":
			col = Color("8FE3FF") if mark == 1 else Color("FFA3D7")
			dark = col.darkened(0.35)
		"starMoon":
			col = Color("FFD25A") if mark == 1 else Color("DDE6FF")
			dark = col.darkened(0.45)
	if style == "starMoon":
		_star_moon(c, ctr, r, mark, col, dark, alpha)
		return
	if style == "neon":
		_shape(c, ctr, r, mark, Color(col, 0.16 * alpha), th * 2.6)
		_shape(c, ctr, r, mark, Color(col, 0.35 * alpha), th * 1.6)
		_shape(c, ctr, r, mark, Color(1, 1, 1, 0.9 * alpha), th * 0.5)
		return
	_shape(c, ctr + Vector2(2, 5), r, mark, Color(0, 0, 0, 0.25 * alpha), th)
	_shape(c, ctr, r, mark, Color(dark, alpha), th)
	_shape(c, ctr - Vector2(0, 2), r, mark, Color(col, alpha * (0.62 if style == "crystal" else 1.0)), th * 0.74)
	if style == "metallic" or style == "crystal":
		_shape(c, ctr - Vector2(2, 5), r, mark, Color(1, 1, 1, 0.32 * alpha), th * 0.22)
	if style == "wooden":
		_shape(c, ctr, r, mark, Color(dark, 0.35 * alpha), th * 0.12)

func _shape(c: Control, ctr: Vector2, r: float, mark: int, col: Color, w: float) -> void:
	if mark == 1:
		c.draw_line(ctr + Vector2(-r, -r), ctr + Vector2(r, r), col, w)
		c.draw_line(ctr + Vector2(r, -r), ctr + Vector2(-r, r), col, w)
		c.draw_circle(ctr + Vector2(-r, -r), w * 0.5, col)
		c.draw_circle(ctr + Vector2(r, r), w * 0.5, col)
		c.draw_circle(ctr + Vector2(r, -r), w * 0.5, col)
		c.draw_circle(ctr + Vector2(-r, r), w * 0.5, col)
	else:
		c.draw_arc(ctr, r * 1.02, 0.0, TAU, 40, col, w)

func _star_moon(c: Control, ctr: Vector2, r: float, mark: int, col: Color, dark: Color, alpha: float) -> void:
	if mark == 1:
		var pts := PackedVector2Array()
		for i in 10:
			var rad := r * 1.15 if i % 2 == 0 else r * 0.5
			var ang := -PI / 2.0 + TAU * float(i) / 10.0
			pts.append(ctr + Vector2(cos(ang), sin(ang)) * rad)
		if not Geometry2D.triangulate_polygon(pts).is_empty():
			c.draw_colored_polygon(pts, Color(dark, alpha))
			var inner := PackedVector2Array()
			for p in pts:
				inner.append(ctr + (p - ctr) * 0.84)
			c.draw_colored_polygon(inner, Color(col, alpha))
	else:
		c.draw_circle(ctr, r * 1.05, Color(dark, alpha))
		c.draw_circle(ctr, r * 0.93, Color(col, alpha))
		c.draw_circle(ctr + Vector2(r * 0.5, -r * 0.25), r * 0.82, _c(str(thm["surface"])) if not bool(thm["flat"]) else _c(str(thm["bg"][0])))

func _paint_buttons(c: Control) -> void:
	var tcol := _c(str(thm["text"]))
	if undo_req >= 0:
		var pr := _prompt_rects()
		_btn(c, pr[0], "ALLOW", true, true)
		_btn(c, pr[1], "REFUSE", false, true)
		return
	var rs := _btn_rects()
	var live := phase == "play"
	if undo_on:
		_btn(c, rs[0], "UNDO", false, live and not board.history.is_empty())
	if hints_on:
		_btn(c, rs[1], "HINT", false, live and not _hint_busy)
	if practice:
		_btn(c, rs[2], "REDO", false, live and not redo.is_empty())
	tcol = tcol

func _btn(c: Control, r: Rect2, text: String, primary: bool, enabled: bool) -> void:
	var edge := _c(str(thm["edge"])) if not bool(thm["flat"]) else _c(str(thm["grid"]))
	ArtLib.rr(c, Rect2(r.position + Vector2(0, 6), r.size), Color(0, 0, 0, 0.3), 34.0)
	ArtLib.rr(c, r, Tok.GOLD if primary else Color(_c(str(thm["surface"])), 0.95), 34.0, edge, 4.0)
	var tc := Tok.INK_DEEP if primary else _c(str(thm["text"]))
	if bool(thm["glow"]) or str(thm["id"]) == "marbleElite" or str(thm["id"]) == "chalkboard":
		tc = Tok.INK_DEEP if primary else (_c(str(thm["text"])))
	if not enabled:
		tc = Color(tc, 0.4)
	c.draw_string(Tok.FONT, Vector2(r.position.x, r.position.y + r.size.y * 0.5 + 13.0), text, HORIZONTAL_ALIGNMENT_CENTER, r.size.x, 38, tc)

func _paint_hud(c: Control) -> void:
	var top_y := 36.0
	var card_h := 150.0
	var cw := _vp.x * 0.5 - 150.0
	_card(c, 0, Rect2(150.0, top_y, cw - 10.0, card_h))
	_card(c, 1, Rect2(150.0 + cw + 10.0, top_y, cw - 10.0, card_h))
	var w := _vp.x - 300.0
	var label := _title_label()
	ArtLib.rr(c, Rect2(Vector2(150.0, top_y + card_h + 12.0), Vector2(w, 56.0)), Color(0, 0, 0, 0.55), 28.0)
	if _quality != "low":
		var sy := top_y + card_h + 12.0 + 28.0
		ArtLib.spark(c, Vector2(150.0 + 34.0, sy), 14.0, Color(Tok.GOLD, 0.8))
		ArtLib.spark(c, Vector2(150.0 + w - 34.0, sy), 14.0, Color(Tok.GOLD, 0.8))
	c.draw_string(Tok.FONT, Vector2(150.0, top_y + card_h + 12.0 + 40.0), label, HORIZONTAL_ALIGNMENT_CENTER, w, 28, Tok.IVORY)

func _title_label() -> String:
	var label := "TIC TAC TOE  ·  %dx%d" % [bw, bw]
	if games > 1:
		label = "GAME %d  ·  BEST OF %d" % [game_no, games]
	if bk != bw:
		label += "  ·  %d IN A ROW" % bk
	return label

func _card(c: Control, p: int, r: Rect2) -> void:
	var mark := _mark_of_player(p)
	var active := _cur_player() == p and phase in ["play", "ai", "gap"] and board.outcome == 0
	var pcol := Tok.RED if p == 0 else Tok.BLUE
	ArtLib.rr(c, Rect2(r.position + Vector2(0, 8), r.size), Tok.INK_DEEP, 28.0)
	ArtLib.rr(c, r, pcol.lightened(0.08) if active else pcol.darkened(0.25), 28.0, Tok.GOLD if active else Tok.INK_DEEP, 6.0)
	ArtLib.rr(c, Rect2(r.position + Vector2(8, 6), Vector2(r.size.x - 16, 22)), Color(1, 1, 1, 0.2 if active else 0.12), 14.0)
	_mark(c, r.position + Vector2(48.0, 52.0), 20.0, mark, 1.0, 1.0)
	var nmw := r.size.x - 86.0 - (150.0 if games > 1 else 20.0)
	var nm := player_names[p].to_upper()
	var nfs := 30
	while nfs > 18 and Tok.FONT.get_string_size(nm, HORIZONTAL_ALIGNMENT_LEFT, -1, nfs).x > nmw:
		nfs -= 2
	c.draw_string(Tok.FONT, r.position + Vector2(86.0, 60.0), nm, HORIZONTAL_ALIGNMENT_LEFT, nmw, nfs, Tok.IVORY)
	var sub := "YOUR TURN" if active else ""
	if active and timer_limit > 0 and phase == "play":
		sub = "%d s" % maxi(0, ceili(_turn_left))
	c.draw_string(Tok.FONT, r.position + Vector2(24.0, 112.0), sub, HORIZONTAL_ALIGNMENT_LEFT, r.size.x * 0.6, 26, Tok.GOLD)
	if games > 1:
		ArtLib.rr(c, Rect2(r.end - Vector2(136.0, 128.0), Vector2(122.0, 84.0)), Tok.INK_DEEP, 24.0, Tok.GOLD if active else Color(1, 1, 1, 0.0), 4.0)
		c.draw_string(Tok.FONT, r.position + Vector2(r.size.x - 120.0, 108.0), str(game_wins[p]), HORIZONTAL_ALIGNMENT_RIGHT, 96.0, 72, Tok.IVORY)
