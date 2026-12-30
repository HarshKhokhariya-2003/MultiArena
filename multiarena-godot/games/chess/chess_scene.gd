extends GameBase
## Chess scene. Tap a piece to see its legal moves, then tap a highlighted square (or drag the piece). Promotion chooser, check glow,
## captured pieces, optional clock with increment, hints, undo, draw claim, resign, practice mode, six boards and six piece sets.

const DUR := 0.26
const GLYPH := {1: "", 2: "N", 3: "B", 4: "R", 5: "Q", 6: "K"}

var game: ChessGame
var thm: Dictionary
var pst: Dictionary
var level := "medium"
var human_side := 1
var flipped := false
var undo_on := false
var hints_on := false
var practice := false
var clock_ms := 0
var clock_inc := 0
var clocks := {1: 0.0, -1: 0.0}
var phase := "play"             # play, ai, anim, promo, over
var sel := -1
var targets: Array[int] = []
var promo_pending: Dictionary = {}
var hint_move: Dictionary = {}
var undo_req := -1
var stats: Array[Dictionary] = []
var rng := RandomNumberGenerator.new()
var _vp := Vector2(1080, 2409)
var _gv: Control
var _hv: Control         # HUD layer: cards, buttons, captured pieces, move list, promotion chooser (redrawn only when something changes)
var _hud_t := 0.0
var _idle_t := 0.0
var _sv: Control         # static layer: background, frame, squares, coordinates (redrawn only on layout changes)
var _time := 0.0
var _ai_wait := 0.0
var _thread: Thread
var _hint_busy := false
var _anim := {}
var _end_wait := 0.0
var _toast := ""
var _toast_t := 0.0
var _toast_col := Color.WHITE
var _flash_sq := -1
var _flash_t := 0.0
var _resign_armed := 0.0
var _press_sq := -1
var _press_pos := Vector2.ZERO
var _dragging := false
var _drag_pos := Vector2.ZERO
var _drop_pos := Vector2(-1.0, -1.0)

var _quality := "high"

func _game_setup() -> void:
	_quality = str(Save.setting("quality"))
	game_id = "chess"
	sound_pack = "chess"
	life.points_to_win = 9999
	life.rounds_to_win = 1
	_sv = Control.new()
	_sv.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_sv.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_sv.draw.connect(_paint_static)
	add_child(_sv)
	_gv = Control.new()
	_gv.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_gv.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_gv.draw.connect(_paint)
	add_child(_gv)
	_hv = Control.new()
	_hv.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_hv.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_hv.draw.connect(_paint_hud_layer)
	add_child(_hv)
	_layout()
	get_viewport().size_changed.connect(_layout)
	touch.max_per_player = 1
	touch.touch_began.connect(_on_began)
	touch.touch_moved.connect(_on_moved)
	touch.touch_ended.connect(_on_ended)
	_new_game()

func _exit_tree() -> void:
	if _thread != null and _thread.is_started():
		_thread.wait_to_finish()

func _game_reset() -> void:
	_toast_t = 0.0
	_new_game()

func _layout() -> void:
	_vp = get_viewport_rect().size
	if _sv != null:
		_sv.queue_redraw()

func _c(hex: String) -> Color:
	return Color(hex)

func _say(text: String, col: Color = Color.WHITE, secs: float = 1.5) -> void:
	_toast = text
	_toast_col = col
	_toast_t = secs

# ---- setup ----------------------------------------------------------------------------------
func _new_game() -> void:
	var a := Router.args
	rng.randomize()
	thm = ChessData.find(ChessData.THEMES, str(a.get("theme", "walnut")))
	pst = ChessData.find(ChessData.STYLES, str(a.get("pieces", "staunton")))
	level = ChessAI.level_for(difficulty, str(a.get("strength", "auto")))
	practice = str(a.get("practice", "off")) == "on"
	undo_on = practice or str(a.get("undo", "off")) == "on"
	hints_on = practice or str(a.get("hints", "off")) == "on"
	var ck := ChessData.find(ChessData.CLOCKS, str(a.get("clock", "none")))
	clock_ms = 0 if practice else int(ck["ms"])
	clock_inc = int(ck["inc"])
	clocks = {1: float(clock_ms) / 1000.0, -1: float(clock_ms) / 1000.0}
	var side := str(a.get("side", "white"))
	human_side = (1 if rng.randf() < 0.5 else -1) if side == "random" else (-1 if side == "black" else 1)
	if mode != "ai":
		human_side = 1
	flipped = mode == "ai" and human_side == -1
	if mode == "ai":
		player_names = [Save.profile_name("You"), "Computer"]
	stats = [{"moves": 0, "captures": 0, "checks": 0, "hints": 0, "undos": 0}, {"moves": 0, "captures": 0, "checks": 0, "hints": 0, "undos": 0}]
	game = ChessGame.new()
	if _sv != null:
		_sv.queue_redraw()
	sel = -1
	targets = []
	hint_move = {}
	promo_pending = {}
	undo_req = -1
	_anim = {}
	_resign_armed = 0.0
	_begin_turn()

func _side_of(p: int) -> int:
	if mode == "ai":
		return human_side if p == 0 else -human_side
	return 1 if p == 0 else -1

func _player_of(side: int) -> int:
	if mode == "ai":
		return 0 if side == human_side else 1
	return 0 if side == 1 else 1

func _cur() -> int:
	return _player_of(game.pos.turn)

func _human(p: int) -> bool:
	return not (mode == "ai" and p == 1)

func _begin_turn() -> void:
	_dirty()
	sel = -1
	targets = []
	hint_move = {}
	promo_pending = {}
	var st := game.status()
	if bool(st["over"]):
		_finish(st)
		return
	var p := _cur()
	if _human(p):
		phase = "play"
		touch.set_zones([{"player": p, "rect": Rect2(0.0, 300.0, _vp.x, _vp.y - 300.0)}])
	else:
		phase = "ai"
		_ai_wait = 0.5
		touch.set_zones([])

# ---- geometry -------------------------------------------------------------------------------
func _box() -> Rect2:
	var s := minf(_vp.x - 110.0, 980.0)
	return Rect2((_vp.x - s) * 0.5, 540.0, s, s)

func _cs() -> float:
	return _box().size.x / 8.0

func _center(sq: int) -> Vector2:
	var r := sq >> 3
	var c := sq & 7
	if flipped:
		r = 7 - r
		c = 7 - c
	return _box().position + Vector2(c + 0.5, r + 0.5) * _cs()

func _sq_at(pos: Vector2) -> int:
	var b := _box()
	var u := (pos - b.position) / _cs()
	var c := floori(u.x)
	var r := floori(u.y)
	if c < 0 or r < 0 or c >= 8 or r >= 8:
		return -1
	if flipped:
		r = 7 - r
		c = 7 - c
	return r * 8 + c

func _btn_rects() -> Array[Rect2]:
	var y := _box().end.y + 150.0
	var w := 230.0
	var x0 := (_vp.x - 4.0 * w - 3.0 * 20.0) * 0.5
	var out: Array[Rect2] = []
	for i in 4:
		out.append(Rect2(x0 + i * (w + 20.0), y, w, 100.0))
	return out   # undo, hint, draw, resign

func _prompt_rects() -> Array[Rect2]:
	var y := _box().end.y + 150.0
	return [Rect2(60.0, y, 450.0, 100.0), Rect2(570.0, y, 450.0, 100.0)]

func _promo_rects() -> Array[Rect2]:
	var b := _box()
	var s := 190.0
	var x0 := b.position.x + (b.size.x - 4.0 * s - 3.0 * 16.0) * 0.5
	var out: Array[Rect2] = []
	for i in 4:
		out.append(Rect2(x0 + i * (s + 16.0), b.position.y + b.size.y * 0.5 - s * 0.5, s, s))
	return out

const PROMO_ORDER := [5, 4, 3, 2]

# ---- input ----------------------------------------------------------------------------------
func _movable() -> Dictionary:
	var d := {}
	if phase != "play":
		return d
	for m in game.legal():
		d[m["from"]] = true
	return d

func _on_began(_p: int, _i: int, pos: Vector2) -> void:
	_dirty()
	_press_pos = pos
	_press_sq = -1
	_dragging = false
	if phase != "play" or undo_req >= 0:
		return
	var sq := _sq_at(pos)
	if sq >= 0 and _movable().has(sq):
		_press_sq = sq

func _on_moved(_p: int, _i: int, pos: Vector2, _rel: Vector2) -> void:
	if _press_sq < 0 or phase != "play":
		return
	if not _dragging and pos.distance_to(_press_pos) > 28.0:
		_dragging = true
		if sel != _press_sq:
			_select(_press_sq)
	if _dragging:
		_drag_pos = pos

func _on_ended(_p: int, _i: int, pos: Vector2, _s: Vector2, _h: int, cancelled: bool) -> void:
	_dirty()
	var was_drag := _dragging
	_dragging = false
	var from_sq := _press_sq
	_press_sq = -1
	if cancelled:
		return
	if was_drag and from_sq >= 0:
		var sq := _sq_at(pos)
		if targets.has(sq):
			_drop_pos = pos - Vector2(0, _cs() * 0.3)
			_choose_target(sq)
		return
	_tap(pos)

func _tap(pos: Vector2) -> void:
	if undo_req >= 0:
		var pr := _prompt_rects()
		if pr[0].has_point(pos):
			_do_undo()
			undo_req = -1
		elif pr[1].has_point(pos):
			undo_req = -1
			_say("Undo refused", Tok.RED, 1.2)
		return
	if phase == "promo":
		var rs := _promo_rects()
		for i in 4:
			if rs[i].has_point(pos):
				var pend := promo_pending
				promo_pending = {}
				_commit(pend["from"], pend["to"], PROMO_ORDER[i])
				return
		promo_pending = {}
		sel = -1
		targets = []
		phase = "play"
		return
	if phase != "play":
		return
	var bs := _btn_rects()
	if undo_on and bs[0].has_point(pos):
		_undo_pressed()
		return
	if hints_on and bs[1].has_point(pos):
		_hint_pressed()
		return
	if bs[2].has_point(pos) and game.claimable() != "":
		game.claim_draw()
		_begin_turn()
		return
	if bs[3].has_point(pos):
		_resign_pressed()
		return
	var sq := _sq_at(pos)
	if sq < 0:
		sel = -1
		targets = []
		return
	if targets.has(sq):
		_choose_target(sq)
		return
	if _movable().has(sq):
		if sel == sq:
			sel = -1
			targets = []
		else:
			_select(sq)
		return
	if sel >= 0:
		_flash_sq = sq
		_flash_t = 0.4
		Audio.play("chess/invalid", "Gameplay", -8.0)
	sel = -1
	targets = []

func _select(sq: int) -> void:
	sel = sq
	hint_move = {}
	targets = []
	for m in game.legal():
		if m["from"] == sq and not targets.has(int(m["to"])):
			targets.append(int(m["to"]))
	Audio.play("chess/select", "Gameplay", -8.0)

func _choose_target(to: int) -> void:
	var from := sel
	for m in game.legal():
		if m["from"] == from and m["to"] == to and m["promo"] != 0:
			promo_pending = {"from": from, "to": to}
			phase = "promo"
			return
	sel = -1
	targets = []
	_commit(from, to, 0)

# ---- moves ----------------------------------------------------------------------------------
func _commit(from: int, to: int, promo: int) -> void:
	_dirty()
	var side := game.pos.turn
	var p := _player_of(side)
	var before := game.pos
	var m := game.play(from, to, promo)
	if m.is_empty():
		_begin_turn()
		return
	stats[p]["moves"] += 1
	if m["cap"] != 0:
		stats[p]["captures"] += 1
	sel = -1
	targets = []
	hint_move = {}
	if clock_ms > 0:
		clocks[side] += float(clock_inc) / 1000.0
	_anim = {"before": before, "move": m, "t": 0.0, "side": side, "from_pos": _drop_pos}
	_drop_pos = Vector2(-1.0, -1.0)
	phase = "anim"
	touch.set_zones([])
	var sound := "move"
	if m["flag"] == ChessPos.F_CK or m["flag"] == ChessPos.F_CQ:
		sound = "castle"
	elif m["promo"] != 0:
		sound = "promote"
	elif m["cap"] != 0:
		sound = "capture"
	Audio.play("chess/" + sound, "Gameplay", -4.0, 0.03)
	Save.haptic(12 if m["cap"] == 0 else 22)

func _finish_anim() -> void:
	_anim = {}
	var st := game.status()
	if bool(st["check"]) and not bool(st["over"]):
		var who := _player_of(-game.pos.turn)
		stats[who]["checks"] += 1
		_say("Check!", Tok.RED, 1.0)
		Audio.play("chess/check", "Gameplay", -4.0)
	_begin_turn()

const REASONS := {"checkmate": "Checkmate", "stalemate": "Stalemate", "insufficient-material": "Not enough material", "fivefold": "Fivefold repetition", "seventyfive": "75-move rule", "threefold": "Draw claimed", "fifty": "Draw claimed", "resignation": "Resignation", "timeout": "Out of time", "timeout-insufficient": "Out of time, no mating material", "agreement": "Draw agreed"}

func _finish(st: Dictionary) -> void:
	phase = "over"
	touch.set_zones([])
	_end_wait = 1.8
	var w: int = st["winner"]
	var why := str(REASONS.get(st["reason"], ""))
	if w == 0:
		_say("Draw · " + why, Tok.GOLD, 2.2)
		Audio.play("chess/draw", "Gameplay", -3.0)
	else:
		var wp := _player_of(w)
		_say("%s wins · %s" % [player_names[wp], why], Tok.GOLD, 2.2)
		Audio.play("chess/win" if (_human(wp) or mode == "local") else "chess/lose", "Gameplay", -3.0)

func _end_match() -> void:
	if life.state != MatchLifecycle.State.PLAYING:
		return
	var w: int = game.status()["winner"]
	if w == 0:
		life.scores = [0, 0]
		life.finish_match(-1)
	else:
		var wp := _player_of(w)
		life.scores = [1, 0] if wp == 0 else [0, 1]
		life.finish_match(wp)

# ---- undo, hint, resign ---------------------------------------------------------------------
func _undo_pressed() -> void:
	if game.move_count() == 0:
		return
	if mode == "ai":
		if game.move_count() == 1 and game.pos.turn == human_side:
			return
		_do_undo()
	elif practice:
		_do_undo()
	else:
		undo_req = _cur()
		_say("%s asks to undo" % player_names[undo_req], Tok.GOLD, 1.5)

func _do_undo() -> void:
	if game.move_count() == 0:
		return
	var asker := _cur()
	if mode == "ai":
		game.undo()
		while game.move_count() > 0 and game.pos.turn != human_side:
			game.undo()
	else:
		game.undo()
	stats[asker]["undos"] += 1
	_say("Move taken back", Tok.IVORY, 1.0)
	_begin_turn()

func _hint_pressed() -> void:
	if _hint_busy:
		return
	_hint_busy = true
	stats[_cur()]["hints"] += 1
	var snap := game.pos.clone()
	var seed_ := rng.randi()
	var t := Thread.new()
	t.start(func() -> Dictionary:
		var r := RandomNumberGenerator.new()
		r.seed = seed_
		return ChessAI.choose(snap, "hard", r, 0.7), Thread.PRIORITY_LOW)
	while t.is_alive():
		await get_tree().process_frame
		if not is_inside_tree():
			t.wait_to_finish()
			return
	var res: Dictionary = t.wait_to_finish()
	_hint_busy = false
	if phase == "play":
		hint_move = res["move"]
		sel = -1
		targets = []

func _resign_pressed() -> void:
	if _resign_armed > 0.0:
		_resign_armed = 0.0
		game.resign(game.pos.turn)
		_begin_turn()
	else:
		_resign_armed = 3.0
		_say("Tap RESIGN again to give up", Tok.RED, 1.8)

# ---- stepping -------------------------------------------------------------------------------
func _game_step(dt: float) -> void:
	_time += dt
	if _toast_t > 0.0:
		_toast_t -= dt
	if _flash_t > 0.0:
		_flash_t -= dt
	if _resign_armed > 0.0:
		_resign_armed -= dt
	if clock_ms > 0 and phase in ["play", "ai", "promo"] and undo_req < 0:
		var side := game.pos.turn
		clocks[side] = maxf(0.0, float(clocks[side]) - dt)
		if float(clocks[side]) <= 0.0:
			game.timeout(side)
			_begin_turn()
			return
	match phase:
		"ai":
			_ai_wait -= dt
			if _ai_wait <= 0.0 and _thread == null:
				var snap := game.pos.clone()
				var seed_ := rng.randi()
				var lv := level
				var scale := 1.0
				if clock_ms > 0:
					scale = clampf(float(clocks[game.pos.turn]) / 30.0, 0.15, 1.0)
				_thread = Thread.new()
				_thread.start(func() -> Dictionary:
					var r := RandomNumberGenerator.new()
					r.seed = seed_
					return ChessAI.choose(snap, lv, r, scale), Thread.PRIORITY_LOW)
			elif _thread != null and not _thread.is_alive():
				var res: Dictionary = _thread.wait_to_finish()
				_thread = null
				var mv: Dictionary = res["move"]
				if mv.is_empty():
					_begin_turn()
				else:
					_commit(mv["from"], mv["to"], mv["promo"])
		"over":
			_end_wait -= dt
			if _end_wait <= 0.0:
				_end_match()

func _game_round_won(_w: int) -> void:
	pass

func _game_stats_line() -> String:
	return "Moves %d – %d  ·  Captures %d – %d  ·  Checks %d – %d" % [stats[0]["moves"], stats[1]["moves"], stats[0]["captures"], stats[1]["captures"], stats[0]["checks"], stats[1]["checks"]]

func _game_process(d: float, _a: float) -> void:
	if phase == "anim" and life.state == MatchLifecycle.State.PLAYING and not _anim.is_empty():
		_anim["t"] += minf(d, 0.05)
		if float(_anim["t"]) >= DUR:
			_finish_anim()
	# the board layer redraws every frame only while something moves; otherwise a few times a second
	_idle_t += d
	var busy := phase == "anim" or _dragging or _toast_t > 0.0 or _flash_t > 0.0 or not hint_move.is_empty()
	if busy or _idle_t > 0.12:
		_idle_t = 0.0
		_gv.queue_redraw()
	_hud_t += d
	if phase != "anim" and _hud_t > 0.2:
		_hud_t = 0.0
		_hv.queue_redraw()

# ================================================================ drawing
func _paint_static() -> void:
	var c := _sv
	var bg: Array = thm["bg"]
	c.draw_polygon(PackedVector2Array([Vector2.ZERO, Vector2(_vp.x, 0), _vp, Vector2(0, _vp.y)]), PackedColorArray([_c(bg[0]), _c(bg[0]), _c(bg[1]), _c(bg[1])]))
	var b := _box()
	var cs := _cs()
	var neon := str(thm["id"]) == "neon"
	ArtLib.rr(c, Rect2(b.position + Vector2(0, 10), b.size).grow(24.0), Color(0, 0, 0, 0.35), 30.0)
	ArtLib.rr(c, b.grow(24.0), _c(str(thm["frame"])), 30.0)
	_duel_edge(c, b.grow(24.0))
	ArtLib.rr(c, b.grow(12.0), _c(str(thm["frame2"])), 24.0)
	for r in 8:
		for cc in 8:
			var sq := r * 8 + cc
			var rect := _sq_rect(sq)
			var dark := (r + cc) % 2 == 1
			c.draw_rect(rect, _c(str(thm["dark"])) if dark else _c(str(thm["light"])))
			if neon:
				c.draw_rect(rect.grow(-2.0), Color(_c(str(thm["ink"])), 0.12), false, 2.0)
	var lab := Color(_c(str(thm["ink"])), 0.8)
	for i in 8:
		var file_i := 7 - i if flipped else i
		var rank_i := i if flipped else 7 - i
		c.draw_string(Tok.FONT, b.position + Vector2(i * cs + cs * 0.5 - 8.0, 8.0 * cs + 18.0), char(97 + file_i), HORIZONTAL_ALIGNMENT_LEFT, -1, 20, lab)
		c.draw_string(Tok.FONT, b.position + Vector2(-20.0, i * cs + cs * 0.5 + 8.0), str(rank_i + 1), HORIZONTAL_ALIGNMENT_LEFT, -1, 20, lab)

func _paint() -> void:
	var c := _gv
	_paint_board(c)
	_paint_pieces(c)
	if _toast_t > 0.0:
		var a := clampf(_toast_t * 3.0, 0.0, 1.0)
		var ts := 64
		while Tok.FONT.get_string_size(_toast, HORIZONTAL_ALIGNMENT_CENTER, -1, ts).x > _vp.x - 80.0 and ts > 28:
			ts -= 4
		c.draw_string_outline(Tok.FONT, Vector2(40.0, 470.0), _toast, HORIZONTAL_ALIGNMENT_CENTER, _vp.x - 80.0, ts, 18, Color(0, 0, 0, a))
		c.draw_string(Tok.FONT, Vector2(40.0, 470.0), _toast, HORIZONTAL_ALIGNMENT_CENTER, _vp.x - 80.0, ts, Color(_toast_col, a))

func _paint_hud_layer() -> void:
	var c := _hv
	_paint_captured(c)
	_paint_buttons(c)
	_paint_hud(c)
	_paint_info(c)
	if phase == "promo":
		_paint_promo(c)

func _dirty() -> void:
	_hud_t = 99.0
	_idle_t = 99.0

func _status() -> String:
	if undo_req >= 0:
		return "%s: allow the undo?" % player_names[1 - undo_req]
	match phase:
		"play":
			var who := "%s: " % player_names[_cur()] if mode == "local" else ""
			if bool(game.status()["check"]):
				return who + "you are in check"
			return who + "tap a piece, then a square"
		"promo":
			return "Choose what the pawn becomes"
		"ai":
			return "Computer is thinking…"
	return ""

func _paint_info(c: Control) -> void:
	var st := _status()
	if st != "":
		ArtLib.rr(c, Rect2(Vector2(40.0, 2200.0), Vector2(_vp.x - 80.0, 80.0)), Color(0, 0, 0, 0.55), 40.0, _c(str(thm["frame2"])), 3.0)
		c.draw_string(Tok.FONT, Vector2(40.0, 2252.0), st, HORIZONTAL_ALIGNMENT_CENTER, _vp.x - 80.0, 32, _c(str(thm["ink"])))
	var y0 := _box().end.y + 310.0
	var parts: Array[String] = []
	var from_i := maxi(0, game.plies.size() - 8)
	from_i -= from_i % 2
	for i in range(from_i, game.plies.size()):
		var txt: String = game.plies[i]["san"]
		parts.append(("%d. %s" % [i / 2 + 1, txt]) if i % 2 == 0 else txt)
	if parts.size() > 0:
		c.draw_string(Tok.FONT, Vector2(60.0, y0), "MOVES", HORIZONTAL_ALIGNMENT_LEFT, 200.0, 26, Color(_c(str(thm["ink"])), 0.6))
		c.draw_string(Tok.FONT, Vector2(60.0, y0 + 46.0), "  ".join(parts), HORIZONTAL_ALIGNMENT_LEFT, _vp.x - 120.0, 30, _c(str(thm["ink"])))

func _sq_rect(sq: int) -> Rect2:
	var cs := _cs()
	return Rect2(_center(sq) - Vector2(cs, cs) * 0.5, Vector2(cs, cs))

func _paint_board(c: Control) -> void:
	var cs := _cs()
	var acc := _c(str(thm["accent"]))
	if game.move_count() > 0 and phase != "anim":
		var lm := game.last_move()
		c.draw_rect(_sq_rect(lm["from"]), Color(acc, 0.3))
		c.draw_rect(_sq_rect(lm["to"]), Color(acc, 0.42))
	if bool(game.status()["check"]) and phase != "anim":
		var ks := game.pos.king_square(game.pos.turn)
		if ks >= 0:
			var kc := _center(ks)
			c.draw_circle(kc, cs * 0.62, Color(_c(str(thm["check"])), 0.25))
			c.draw_circle(kc, cs * 0.46, Color(_c(str(thm["check"])), 0.45))
	if sel >= 0:
		c.draw_rect(_sq_rect(sel), Color(acc, 0.55))
	if _flash_t > 0.0 and _flash_sq >= 0:
		c.draw_rect(_sq_rect(_flash_sq), Color(1, 0.3, 0.3, 0.5 * _flash_t / 0.4))
	if not hint_move.is_empty():
		var pulse := 0.5 + 0.5 * sin(_time * 6.0)
		c.draw_rect(_sq_rect(hint_move["from"]), Color(acc, 0.3 + 0.3 * pulse))
		c.draw_rect(_sq_rect(hint_move["to"]), Color(acc, 0.3 + 0.3 * pulse))
		c.draw_line(_center(hint_move["from"]), _center(hint_move["to"]), Color(acc, 0.85), 10.0)
	for t in targets:
		var tc := _center(t)
		if game.pos.board[t] != 0 or (sel >= 0 and absi(game.pos.board[sel]) == 1 and (t & 7) != (sel & 7)):
			c.draw_arc(tc, cs * 0.42, 0.0, TAU, 32, Color(acc, 0.95), 7.0)
		else:
			c.draw_circle(tc, cs * 0.16, Color(0, 0, 0, 0.3))
			c.draw_circle(tc, cs * 0.11, Color(acc, 0.95))

func _paint_pieces(c: Control) -> void:
	var cs := _cs()
	var pos := game.pos
	var skip: Array[int] = []
	var gone := -1
	var u := 0.0
	var m: Dictionary = {}
	if not _anim.is_empty():
		pos = _anim["before"]
		m = _anim["move"]
		skip.append(int(m["from"]))
		if m["flag"] == ChessPos.F_CK:
			skip.append(int(m["to"]) + 1)
		elif m["flag"] == ChessPos.F_CQ:
			skip.append(int(m["to"]) - 2)
		u = clampf(float(_anim["t"]) / DUR, 0.0, 1.0)
		u = 1.0 - pow(1.0 - u, 3.0)
		if m["cap"] != 0:
			gone = int(m["to"]) + ((8 if int(_anim["side"]) == 1 else -8) if m["flag"] == ChessPos.F_EP else 0)
	var drag_from := sel if (_dragging and sel >= 0) else -1
	for sq in 64:
		var v := pos.board[sq]
		if v == 0 or skip.has(sq) or sq == drag_from:
			continue
		var a := 1.0
		if sq == gone:
			a = clampf(1.0 - u * 1.4, 0.0, 1.0)
			if a <= 0.0:
				continue
		var lift := cs * 0.06 if (sq == sel and not _dragging) else 0.0
		_piece(c, _center(sq) - Vector2(0, lift), cs * 0.9, absi(v), v > 0, a)
	if not _anim.is_empty():
		var v2 := pos.board[m["from"]]
		var p0 := _center(m["from"])
		var fp: Vector2 = _anim["from_pos"]
		if fp.x >= 0.0:
			p0 = fp
		var p1 := _center(m["to"])
		var type := absi(v2)
		var hop := sin(u * PI) * cs * (0.22 if type == 2 else 0.06)
		_piece(c, p0.lerp(p1, u) - Vector2(0, hop), cs * 0.9, type, v2 > 0, 1.0)
		if m["flag"] == ChessPos.F_CK or m["flag"] == ChessPos.F_CQ:
			var rf: int = int(m["to"]) + 1 if m["flag"] == ChessPos.F_CK else int(m["to"]) - 2
			var rt: int = int(m["to"]) - 1 if m["flag"] == ChessPos.F_CK else int(m["to"]) + 1
			_piece(c, _center(rf).lerp(_center(rt), u), cs * 0.9, 4, v2 > 0, 1.0)
	if drag_from >= 0:
		var v3 := pos.board[drag_from]
		_piece(c, _drag_pos - Vector2(0, cs * 0.3), cs * 1.05, absi(v3), v3 > 0, 1.0)

func _paint_captured(c: Control) -> void:
	var mat := game.pos.material()
	var lost: Dictionary = mat["lost"]
	var y0 := _box().end.y + 62.0
	for p in 2:
		var side := _side_of(p)
		var taken: Array = lost[-side]     # opponent pieces this player has captured
		var x := 70.0
		var y := y0 + p * 60.0
		c.draw_circle(Vector2(52.0, y + 2.0), 10.0, Tok.RED if p == 0 else Tok.BLUE)
		c.draw_arc(Vector2(52.0, y + 2.0), 10.0, 0.0, TAU, 20, Tok.INK_DEEP, 3.0)
		c.draw_string(Tok.FONT, Vector2(x, y + 10.0), player_names[p].to_upper(), HORIZONTAL_ALIGNMENT_LEFT, 170.0, 22, Color(_c(str(thm["ink"])), 0.7))
		x += 190.0
		for t in taken:
			_piece(c, Vector2(x, y), 52.0, int(t), -side > 0, 1.0)
			x += 38.0
		var diff: int = int(mat["diff"]) * side
		if diff > 0:
			c.draw_string(Tok.FONT, Vector2(x + 10.0, y + 10.0), "+%d" % diff, HORIZONTAL_ALIGNMENT_LEFT, 100.0, 28, Tok.GOLD)

func _paint_promo(c: Control) -> void:
	var b := _box()
	c.draw_rect(b, Color(0, 0, 0, 0.55))
	var rs := _promo_rects()
	var white := game.pos.turn == 1
	for i in 4:
		ArtLib.rr(c, rs[i], Color(_c(str(thm["frame"])), 0.95), 28.0, _c(str(thm["accent"])), 4.0)
		_piece(c, rs[i].get_center() + Vector2(0, 6), 150.0, PROMO_ORDER[i], white, 1.0)

func _piece_tone(white: bool, key: String) -> Color:
	return _c(str(pst[("l" if white else "d") + key]))

static var _pdata := {}

static func _rect_pts(x0: float, y0: float, x1: float, y1: float) -> Array:
	return [Vector2(x0, y0), Vector2(x1, y0), Vector2(x1, y1), Vector2(x0, y1)]

static func _ellipse(cx: float, cy: float, rx: float, ry: float) -> Array:
	var out: Array = []
	for i in 20:
		var a := TAU * float(i) / 20.0
		out.append(Vector2(cx + cos(a) * rx, cy + sin(a) * ry))
	return out

## Shapes of one piece in unit coordinates (y down, base near +0.42), built into meshes once and reused every frame.
static func _piece_data(type: int) -> Dictionary:
	if _pdata.has(type):
		return _pdata[type]
	var shapes: Array = []
	var balls: Array = []
	match type:
		1:
			shapes = [[Vector2(-0.2, 0.28), Vector2(-0.12, -0.04), Vector2(0.12, -0.04), Vector2(0.2, 0.28)], _ellipse(0.0, -0.2, 0.14, 0.14), _rect_pts(-0.16, -0.1, 0.16, -0.03)]
		2:
			shapes = [[Vector2(-0.26, 0.28), Vector2(-0.22, 0.0), Vector2(-0.36, -0.04), Vector2(-0.38, -0.14), Vector2(-0.16, -0.36), Vector2(-0.12, -0.46), Vector2(-0.02, -0.38), Vector2(0.12, -0.3), Vector2(0.24, -0.08), Vector2(0.24, 0.28)]]
		3:
			shapes = [[Vector2(-0.2, 0.28), Vector2(-0.1, -0.08), Vector2(0.1, -0.08), Vector2(0.2, 0.28)], _ellipse(0.0, -0.26, 0.13, 0.19), _rect_pts(-0.15, -0.12, 0.15, -0.05)]
			balls = [[Vector2(0, -0.48), 0.05]]
		4:
			shapes = [[Vector2(-0.22, 0.28), Vector2(-0.16, -0.18), Vector2(0.16, -0.18), Vector2(0.22, 0.28)], _rect_pts(-0.26, -0.3, 0.26, -0.17), _rect_pts(-0.26, -0.42, -0.14, -0.3), _rect_pts(-0.06, -0.42, 0.06, -0.3), _rect_pts(0.14, -0.42, 0.26, -0.3)]
		5:
			shapes = [[Vector2(-0.22, 0.28), Vector2(-0.12, -0.06), Vector2(0.12, -0.06), Vector2(0.22, 0.28)], [Vector2(-0.22, -0.05), Vector2(-0.28, -0.34), Vector2(-0.14, -0.2), Vector2(-0.07, -0.4), Vector2(0.0, -0.22), Vector2(0.07, -0.4), Vector2(0.14, -0.2), Vector2(0.28, -0.34), Vector2(0.22, -0.05)]]
			balls = [[Vector2(-0.28, -0.38), 0.045], [Vector2(-0.07, -0.44), 0.045], [Vector2(0.07, -0.44), 0.045], [Vector2(0.28, -0.38), 0.045]]
		6:
			shapes = [[Vector2(-0.22, 0.28), Vector2(-0.12, -0.06), Vector2(0.12, -0.06), Vector2(0.22, 0.28)], [Vector2(-0.2, -0.05), Vector2(-0.22, -0.24), Vector2(-0.08, -0.32), Vector2(0.08, -0.32), Vector2(0.22, -0.24), Vector2(0.2, -0.05)], _rect_pts(-0.03, -0.54, 0.03, -0.3), _rect_pts(-0.1, -0.48, 0.1, -0.42)]
	var foot: Array = [_rect_pts(-0.32, 0.3, 0.32, 0.4), _rect_pts(-0.25, 0.26, 0.25, 0.31)]
	var all: Array = foot + shapes
	var verts := PackedVector2Array()
	var idx := PackedInt32Array()
	var lines: Array[PackedVector2Array] = []
	var lights: Array[Vector2] = []
	for sh in all:
		var pts := PackedVector2Array()
		for q in sh:
			pts.append(q as Vector2)
		var tri := Geometry2D.triangulate_polygon(pts)
		if tri.is_empty():
			continue
		var base := verts.size()
		verts.append_array(pts)
		for t in tri:
			idx.append(base + t)
		var closed := pts.duplicate()
		closed.append(pts[0])
		lines.append(closed)
	for sh in shapes:
		var minx := 9.0
		var maxx := -9.0
		var sy := 0.0
		for q in sh:
			minx = minf(minx, (q as Vector2).x)
			maxx = maxf(maxx, (q as Vector2).x)
			sy += (q as Vector2).y
		if maxx - minx > 0.12:
			lights.append(Vector2(minx + (maxx - minx) * 0.28, sy / float(sh.size()) - 0.02))
	var mesh := ArrayMesh.new()
	var arr := []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = verts
	arr[Mesh.ARRAY_INDEX] = idx
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	var sp := PackedVector2Array()
	for q in _ellipse(0.03, 0.43, 0.36, 0.06):
		sp.append(q as Vector2)
	var sarr := []
	sarr.resize(Mesh.ARRAY_MAX)
	sarr[Mesh.ARRAY_VERTEX] = sp
	sarr[Mesh.ARRAY_INDEX] = Geometry2D.triangulate_polygon(sp)
	var smesh := ArrayMesh.new()
	smesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, sarr)
	var d := {"mesh": mesh, "shadow": smesh, "lines": lines, "balls": balls, "lights": lights}
	_pdata[type] = d
	return d

## One piece. `size` is the piece's width in pixels (about one board square).
func _piece(c: Control, ctr: Vector2, size: float, type: int, white: bool, a: float) -> void:
	var d := _piece_data(type)
	var base := _piece_tone(white, "b")
	var hi := _piece_tone(white, "h")
	var lo := _piece_tone(white, "l")
	var edge := _piece_tone(white, "e")
	var fin := str(pst["finish"])
	var s := size
	var o := ctr + Vector2(0, -0.02 * s)
	if fin == "crystal":
		base = Color(base, 0.8)
	var sc := Vector2(s, s)
	c.draw_mesh(d["shadow"], null, Transform2D(0.0, sc, 0.0, o), Color(0, 0, 0, 0.25 * a))
	c.draw_mesh(d["mesh"], null, Transform2D(0.0, sc, 0.0, o + Vector2(0.02, 0.025) * s), Color(lo, a))
	c.draw_mesh(d["mesh"], null, Transform2D(0.0, sc, 0.0, o), Color(base, a))
	for b in d["balls"]:
		c.draw_circle(o + (b[0] as Vector2) * s, float(b[1]) * s, Color(base, a))
	for l in d["lights"]:
		c.draw_circle(o + (l as Vector2) * s, 0.045 * s, Color(hi, 0.7 * a))
	match fin:
		"wood":
			for k in 3:
				c.draw_arc(o + Vector2(0, 0.1) * s, (0.08 + 0.05 * k) * s, 0.2, 2.9, 10, Color(lo, 0.35 * a), maxf(1.2, 0.012 * s))
		"metal":
			c.draw_line(o + Vector2(-0.3, 0.35) * s, o + Vector2(0.3, 0.35) * s, Color(hi, 0.8 * a), maxf(1.5, 0.014 * s))
		"marble":
			c.draw_line(o + Vector2(-0.12, 0.2) * s, o + Vector2(0.1, -0.02) * s, Color(lo, 0.45 * a), maxf(1.2, 0.01 * s))
			c.draw_line(o + Vector2(0.08, 0.24) * s, o + Vector2(0.16, 0.08) * s, Color(lo, 0.4 * a), maxf(1.2, 0.01 * s))
		"carved":
			c.draw_line(o + Vector2(-0.15, 0.1) * s, o + Vector2(0.15, 0.1) * s, Color(lo, 0.55 * a), maxf(1.5, 0.014 * s))
			c.draw_line(o + Vector2(-0.12, 0.17) * s, o + Vector2(0.12, 0.17) * s, Color(lo, 0.45 * a), maxf(1.5, 0.012 * s))
	c.draw_set_transform(o, 0.0, sc)
	var lw := maxf(1.6, 0.014 * s) / s
	for pl in d["lines"]:
		c.draw_polyline(pl, Color(edge, 0.85 * a), lw)
	c.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	if type == 2:
		c.draw_circle(o + Vector2(-0.17, -0.22) * s, 0.025 * s, Color(edge, a))
	if type == 3:
		c.draw_line(o + Vector2(-0.03, -0.32) * s, o + Vector2(0.07, -0.2) * s, Color(edge, a), maxf(2.0, 0.02 * s))

func _paint_buttons(c: Control) -> void:
	if undo_req >= 0:
		var pr := _prompt_rects()
		_btn(c, pr[0], "ALLOW", true, true)
		_btn(c, pr[1], "REFUSE", false, true)
		return
	var rs := _btn_rects()
	var live := phase == "play"
	if undo_on:
		_btn(c, rs[0], "UNDO", false, live and game.move_count() > 0)
	if hints_on:
		_btn(c, rs[1], "HINT", false, live and not _hint_busy)
	var cl := game.claimable()
	if cl != "":
		_btn(c, rs[2], "CLAIM DRAW", true, live)
	_btn(c, rs[3], "RESIGN?" if _resign_armed > 0.0 else "RESIGN", _resign_armed > 0.0, live)

func _btn(c: Control, r: Rect2, text: String, primary: bool, enabled: bool) -> void:
	ArtLib.rr(c, Rect2(r.position + Vector2(0, 6), r.size), Color(0, 0, 0, 0.3), 32.0)
	ArtLib.rr(c, r, Tok.GOLD if primary else Color(_c(str(thm["frame"])), 0.95), 32.0, _c(str(thm["frame2"])), 4.0)
	var tc := Tok.INK_DEEP if primary else _c(str(thm["ink"]))
	if not enabled:
		tc = Color(tc, 0.4)
	var fs := 34
	while Tok.FONT.get_string_size(text, HORIZONTAL_ALIGNMENT_CENTER, -1, fs).x > r.size.x - 20.0 and fs > 18:
		fs -= 2
	c.draw_string(Tok.FONT, Vector2(r.position.x, r.position.y + r.size.y * 0.5 + fs * 0.35), text, HORIZONTAL_ALIGNMENT_CENTER, r.size.x, fs, tc)

## Thin red (player one, bottom) and blue (player two, top) accent along the board frame.
func _duel_edge(c: Control, r: Rect2) -> void:
	if _quality == "low":
		return
	c.draw_line(Vector2(r.position.x + 34.0, r.end.y - 3.0), Vector2(r.end.x - 34.0, r.end.y - 3.0), Color(Tok.RED, 0.9), 6.0)
	c.draw_line(Vector2(r.position.x + 34.0, r.position.y + 3.0), Vector2(r.end.x - 34.0, r.position.y + 3.0), Color(Tok.BLUE, 0.9), 6.0)

func _paint_hud(c: Control) -> void:
	var top_y := 36.0
	var card_h := 150.0
	var cw := _vp.x * 0.5 - 150.0
	_card(c, 0, Rect2(150.0, top_y, cw - 10.0, card_h))
	_card(c, 1, Rect2(150.0 + cw + 10.0, top_y, cw - 10.0, card_h))
	var w := _vp.x - 300.0
	var label := "CHESS"
	if clock_ms > 0:
		label += "  ·  %s" % ChessData.find(ChessData.CLOCKS, str(Router.args.get("clock", "none")))["name"]
	ArtLib.rr(c, Rect2(Vector2(150.0, top_y + card_h + 12.0), Vector2(w, 56.0)), Color(0, 0, 0, 0.55), 28.0)
	if _quality != "low":
		var sy := top_y + card_h + 12.0 + 28.0
		ArtLib.spark(c, Vector2(150.0 + 34.0, sy), 14.0, Color(Tok.GOLD, 0.8))
		ArtLib.spark(c, Vector2(150.0 + w - 34.0, sy), 14.0, Color(Tok.GOLD, 0.8))
	c.draw_string(Tok.FONT, Vector2(150.0, top_y + card_h + 12.0 + 40.0), label, HORIZONTAL_ALIGNMENT_CENTER, w, 28, Tok.IVORY)

func _fmt(sec: float) -> String:
	if sec < 10.0:
		return "%.1f" % sec
	var t := int(ceil(sec))
	return "%d:%02d" % [t / 60, t % 60]

func _card(c: Control, p: int, r: Rect2) -> void:
	var side := _side_of(p)
	var active := _cur() == p and phase in ["play", "ai", "anim", "promo"] and not bool(game.status()["over"])
	var pcol := Tok.RED if p == 0 else Tok.BLUE
	ArtLib.rr(c, Rect2(r.position + Vector2(0, 8), r.size), Tok.INK_DEEP, 28.0)
	ArtLib.rr(c, r, pcol.lightened(0.08) if active else pcol.darkened(0.25), 28.0, Tok.GOLD if active else Tok.INK_DEEP, 6.0)
	ArtLib.rr(c, Rect2(r.position + Vector2(8, 6), Vector2(r.size.x - 16, 22)), Color(1, 1, 1, 0.2 if active else 0.12), 14.0)
	_piece(c, r.position + Vector2(48.0, 54.0), 70.0, 6, side == 1, 1.0)
	c.draw_string(Tok.FONT, r.position + Vector2(92.0, 60.0), player_names[p].to_upper(), HORIZONTAL_ALIGNMENT_LEFT, r.size.x * 0.55, 30, Tok.IVORY)
	var sub := "YOUR TURN" if active else ""
	c.draw_string(Tok.FONT, r.position + Vector2(24.0, 112.0), sub, HORIZONTAL_ALIGNMENT_LEFT, r.size.x * 0.5, 26, Tok.GOLD)
	if clock_ms > 0:
		var low := float(clocks[side]) < 20.0
		ArtLib.rr(c, Rect2(r.end - Vector2(206.0, 90.0), Vector2(192.0, 64.0)), Tok.INK_DEEP, 24.0, Tok.GOLD if active else Color(1, 1, 1, 0.0), 4.0)
		c.draw_string(Tok.FONT, r.position + Vector2(r.size.x - 200.0, 108.0), _fmt(float(clocks[side])), HORIZONTAL_ALIGNMENT_RIGHT, 176.0, 56, Tok.RED if low else Tok.IVORY)
