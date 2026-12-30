extends GameBase
## Checkers scene (American 8x8 or International 10x10). Tap a piece, then a highlighted square (or drag it); for a multi-jump tap each
## landing square in turn. Captures are mandatory: pieces that must capture glow. Hints, undo, practice mode, resign.

const SEG := 0.18

var game: CkGame
var variant := "american"
var n := 8
var thm: Dictionary
var pst: Dictionary
var level := "medium"
var human_side := 1
var flipped := false
var undo_on := false
var hints_on := false
var practice := false
var phase := "play"             # play, ai, anim, over
var sel := -1
var prefix: Array[int] = []
var targets: Array[int] = []
var hint_move: Dictionary = {}
var undo_req := -1
var stats: Array[Dictionary] = []
var rng := RandomNumberGenerator.new()
var _vp := Vector2(1080, 2409)
var _gv: Control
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
var _count_first := 12

var _quality := "high"

func _game_setup() -> void:
	_quality = str(Save.setting("quality"))
	game_id = "checkers"
	sound_pack = "checkers"
	life.points_to_win = 9999
	life.rounds_to_win = 1
	_gv = Control.new()
	_gv.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_gv.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_gv.draw.connect(_paint)
	add_child(_gv)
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
	variant = "international" if str(a.get("variant", "american")) == "international" else "american"
	thm = CkData.find(CkData.THEMES, str(a.get("theme", "classicWood")))
	pst = CkData.find(CkData.STYLES, str(a.get("pieces", "wooden")))
	level = CkAI.level_for(difficulty, str(a.get("strength", "auto")))
	practice = str(a.get("practice", "off")) == "on"
	undo_on = practice or str(a.get("undo", "off")) == "on"
	hints_on = practice or str(a.get("hints", "off")) == "on"
	var side := str(a.get("side", "first"))
	human_side = (1 if rng.randf() < 0.5 else -1) if side == "random" else (-1 if side == "second" else 1)
	if mode != "ai":
		human_side = 1
	flipped = mode == "ai" and human_side == -1
	if mode == "ai":
		player_names = [Save.profile_name("You"), "Computer"]
	stats = [{"moves": 0, "captures": 0, "kings": 0, "multi": 0, "hints": 0, "undos": 0}, {"moves": 0, "captures": 0, "kings": 0, "multi": 0, "hints": 0, "undos": 0}]
	var start := CkPos.initial(variant)
	n = start.n
	_count_first = n / 2 * int(start.sp["rows"])
	game = CkGame.new(start)
	sel = -1
	prefix = []
	targets = []
	hint_move = {}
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
	sel = -1
	prefix = []
	targets = []
	hint_move = {}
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
	return _box().size.x / n

func _center(sq: int) -> Vector2:
	var r := sq / n
	var c := sq % n
	if flipped:
		r = n - 1 - r
		c = n - 1 - c
	return _box().position + Vector2(c + 0.5, r + 0.5) * _cs()

func _sq_at(pos: Vector2) -> int:
	var b := _box()
	var u := (pos - b.position) / _cs()
	var c := floori(u.x)
	var r := floori(u.y)
	if c < 0 or r < 0 or c >= n or r >= n:
		return -1
	if flipped:
		r = n - 1 - r
		c = n - 1 - c
	return r * n + c

func _btn_rects() -> Array[Rect2]:
	var y := _box().end.y + 60.0
	return [Rect2(60.0, y, 300.0, 110.0), Rect2(390.0, y, 300.0, 110.0), Rect2(720.0, y, 300.0, 110.0)]   # undo, hint, resign

func _prompt_rects() -> Array[Rect2]:
	var y := _box().end.y + 60.0
	return [Rect2(60.0, y, 450.0, 110.0), Rect2(570.0, y, 450.0, 110.0)]

# ---- input ----------------------------------------------------------------------------------
func _movable() -> Dictionary:
	var d := {}
	if phase != "play":
		return d
	for m in game.legal():
		d[m["from"]] = true
	return d

func _on_began(_p: int, _i: int, pos: Vector2) -> void:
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
	var was_drag := _dragging
	_dragging = false
	var from_sq := _press_sq
	_press_sq = -1
	if cancelled:
		return
	if was_drag and from_sq >= 0:
		var sq := _sq_at(pos)
		if targets.has(sq):
			_step(sq)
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
	if phase != "play":
		return
	var rs := _btn_rects()
	if undo_on and rs[0].has_point(pos):
		_undo_pressed()
		return
	if hints_on and rs[1].has_point(pos):
		_hint_pressed()
		return
	if rs[2].has_point(pos):
		_resign_pressed()
		return
	var sq := _sq_at(pos)
	if sq < 0:
		sel = -1
		prefix = []
		targets = []
		return
	if targets.has(sq):
		_step(sq)
		return
	if _movable().has(sq):
		if sel == sq and prefix.is_empty():
			sel = -1
			targets = []
		else:
			_select(sq)
		return
	if sel >= 0 and prefix.is_empty():
		_flash_sq = sq
		_flash_t = 0.4
		Audio.play("checkers/invalid", "Gameplay", -8.0)
	sel = -1
	prefix = []
	targets = []

func _select(sq: int) -> void:
	sel = sq
	prefix = []
	hint_move = {}
	_refresh_targets()
	Audio.play("checkers/select", "Gameplay", -8.0)

func _candidates() -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	if sel < 0:
		return out
	for m in game.legal():
		if m["from"] != sel:
			continue
		var path: Array = m["path"]
		if path.size() < prefix.size():
			continue
		var okp := true
		for i in prefix.size():
			if path[i] != prefix[i]:
				okp = false
				break
		if okp:
			out.append(m)
	return out

func _refresh_targets() -> void:
	targets = []
	for m in _candidates():
		var path: Array = m["path"]
		if path.size() > prefix.size():
			var t: int = path[prefix.size()]
			if not targets.has(t):
				targets.append(t)

func _step(sq: int) -> void:
	prefix.append(sq)
	for m in _candidates():
		if (m["path"] as Array).size() == prefix.size():
			var from := sel
			sel = -1
			var pth: Array = prefix.duplicate()
			prefix = []
			targets = []
			_commit(from, pth, true)
			return
	_refresh_targets()
	Audio.play("checkers/select", "Gameplay", -8.0)

# ---- moves ----------------------------------------------------------------------------------
func _commit(from: int, path: Array, by_human: bool) -> void:
	var side := game.pos.turn
	var p := _player_of(side)
	var before := game.pos
	var m := game.play(from, path)
	if m.is_empty():
		return
	var caps: Array = m["caps"]
	stats[p]["moves"] += 1
	stats[p]["captures"] += caps.size()
	if caps.size() > 1:
		stats[p]["multi"] += 1
	if m["promoted"]:
		stats[p]["kings"] += 1
	hint_move = {}
	var pts: Array[Vector2] = [_center(from)]
	for s in path:
		pts.append(_center(s))
	_anim = {"before": before, "move": m, "t": 0.0, "pts": pts, "side": side}
	phase = "anim"
	touch.set_zones([])
	var sound := "move"
	if caps.size() > 1:
		sound = "multi"
	elif caps.size() == 1:
		sound = "capture"
	Audio.play("checkers/" + sound, "Gameplay", -4.0, 0.04)
	Save.haptic(10 + 6 * caps.size())

func _finish_anim() -> void:
	var m: Dictionary = _anim["move"]
	_anim = {}
	if m["promoted"]:
		Audio.play("checkers/king", "Gameplay", -4.0)
	_begin_turn()

func _finish(st: Dictionary) -> void:
	phase = "over"
	touch.set_zones([])
	_end_wait = 1.6
	var w: int = st["winner"]
	if w == 0:
		_say("Draw", Tok.GOLD, 2.0)
		Audio.play("checkers/draw", "Gameplay", -3.0)
	else:
		var wp := _player_of(w)
		_say("%s wins!" % player_names[wp], Tok.GOLD, 2.0)
		Audio.play("checkers/win" if (_human(wp) or mode == "local") else "checkers/lose", "Gameplay", -3.0)

func _end_match() -> void:
	var st := game.status()
	var w: int = st["winner"]
	if life.state != MatchLifecycle.State.PLAYING:
		return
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
	var seen := game.seen()
	var seed_ := rng.randi()
	var t := Thread.new()
	t.start(func() -> Dictionary:
		var r := RandomNumberGenerator.new()
		r.seed = seed_
		return CkAI.choose(snap, "hard", r, seen, 0.6))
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
		prefix = []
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
	match phase:
		"ai":
			_ai_wait -= dt
			if _ai_wait <= 0.0 and _thread == null:
				var snap := game.pos.clone()
				var seen := game.seen()
				var seed_ := rng.randi()
				var lv := level
				_thread = Thread.new()
				_thread.start(func() -> Dictionary:
					var r := RandomNumberGenerator.new()
					r.seed = seed_
					return CkAI.choose(snap, lv, r, seen), Thread.PRIORITY_LOW)
			elif _thread != null and not _thread.is_alive():
				var res: Dictionary = _thread.wait_to_finish()
				_thread = null
				var mv: Dictionary = res["move"]
				if mv.is_empty():
					_begin_turn()
				else:
					_commit(mv["from"], mv["path"], false)
		"over":
			_end_wait -= dt
			if _end_wait <= 0.0:
				_end_match()

func _game_round_won(_w: int) -> void:
	pass

func _game_stats_line() -> String:
	return "Moves %d – %d  ·  Captured %d – %d  ·  Kings %d – %d  ·  Multi-jumps %d – %d" % [stats[0]["moves"], stats[1]["moves"], stats[0]["captures"], stats[1]["captures"], stats[0]["kings"], stats[1]["kings"], stats[0]["multi"], stats[1]["multi"]]

func _game_process(d: float, _a: float) -> void:
	if phase == "anim" and life.state == MatchLifecycle.State.PLAYING and not _anim.is_empty():
		_anim["t"] += minf(d, 0.05)
		var total: float = SEG * float((_anim["pts"] as Array).size() - 1)
		if float(_anim["t"]) >= total:
			_finish_anim()
	_gv.queue_redraw()

# ================================================================ drawing
func _paint() -> void:
	var c := _gv
	var bg: Array = thm["bg"]
	c.draw_polygon(PackedVector2Array([Vector2.ZERO, Vector2(_vp.x, 0), _vp, Vector2(0, _vp.y)]), PackedColorArray([_c(bg[0]), _c(bg[0]), _c(bg[1]), _c(bg[1])]))
	_paint_board(c)
	_paint_pieces(c)
	_paint_buttons(c)
	_paint_hud(c)
	_paint_info(c)
	if _toast_t > 0.0:
		var a := clampf(_toast_t * 3.0, 0.0, 1.0)
		var ts := 70
		while Tok.FONT.get_string_size(_toast, HORIZONTAL_ALIGNMENT_CENTER, -1, ts).x > _vp.x - 80.0 and ts > 30:
			ts -= 4
		c.draw_string_outline(Tok.FONT, Vector2(40.0, 470.0), _toast, HORIZONTAL_ALIGNMENT_CENTER, _vp.x - 80.0, ts, 18, Color(0, 0, 0, a))
		c.draw_string(Tok.FONT, Vector2(40.0, 470.0), _toast, HORIZONTAL_ALIGNMENT_CENTER, _vp.x - 80.0, ts, Color(_toast_col, a))

func _status() -> String:
	if undo_req >= 0:
		return "%s: allow the undo?" % player_names[1 - undo_req]
	match phase:
		"play":
			var must := not game.legal().is_empty() and (game.legal()[0]["caps"] as Array).size() > 0
			var who := "%s: " % player_names[_cur()] if mode == "local" else ""
			if sel >= 0 and not prefix.is_empty():
				return who + "keep jumping: tap the next square"
			if must:
				return who + "you must capture"
			return who + "tap a piece, then a square"
		"ai":
			return "Computer is thinking…"
	return ""

func _paint_info(c: Control) -> void:
	var st := _status()
	if st != "":
		ArtLib.rr(c, Rect2(Vector2(40.0, 2200.0), Vector2(_vp.x - 80.0, 80.0)), Color(0, 0, 0, 0.55), 40.0, _c(str(thm["frame2"])), 3.0)
		c.draw_string(Tok.FONT, Vector2(40.0, 2252.0), st, HORIZONTAL_ALIGNMENT_CENTER, _vp.x - 80.0, 32, _c(str(thm["ink"])))
	# last moves
	var y0 := _box().end.y + 220.0
	var notes: Array[String] = []
	for i in range(maxi(0, game.plies.size() - 6), game.plies.size()):
		notes.append("%d. %s" % [i + 1, game.plies[i]["note"]])
	if notes.size() > 0:
		c.draw_string(Tok.FONT, Vector2(60.0, y0), "MOVES", HORIZONTAL_ALIGNMENT_LEFT, 200.0, 26, Color(_c(str(thm["ink"])), 0.6))
		c.draw_string(Tok.FONT, Vector2(60.0, y0 + 46.0), "   ".join(notes), HORIZONTAL_ALIGNMENT_LEFT, _vp.x - 120.0, 30, _c(str(thm["ink"])))

func _sq_rect(sq: int) -> Rect2:
	var cs := _cs()
	return Rect2(_center(sq) - Vector2(cs, cs) * 0.5, Vector2(cs, cs))

func _paint_board(c: Control) -> void:
	var b := _box()
	var cs := _cs()
	var neon := str(thm["id"]) == "neon"
	ArtLib.rr(c, Rect2(b.position + Vector2(0, 10), b.size).grow(22.0), Color(0, 0, 0, 0.35), 30.0)
	ArtLib.rr(c, b.grow(22.0), _c(str(thm["frame"])), 30.0)
	_duel_edge(c, b.grow(22.0))
	ArtLib.rr(c, b.grow(10.0), _c(str(thm["frame2"])), 24.0)
	for r in n:
		for cc in n:
			var sq := r * n + cc
			var rect := _sq_rect(sq)
			var dark := (r + cc) % 2 == 1
			c.draw_rect(rect, _c(str(thm["dark"])) if dark else _c(str(thm["light"])))
			if neon and dark:
				c.draw_rect(rect.grow(-3.0), Color(_c(str(thm["frame2"])), 0.35), false, 3.0)
	# last move, selection
	if game.move_count() > 0 and phase != "anim":
		var lm := game.last_move()
		c.draw_rect(_sq_rect(lm["from"]), Color(_c(str(thm["accent"])), 0.28))
		c.draw_rect(_sq_rect((lm["path"] as Array).back()), Color(_c(str(thm["accent"])), 0.4))
	if sel >= 0:
		c.draw_rect(_sq_rect(sel), Color(_c(str(thm["accent"])), 0.55))
		for s in prefix:
			c.draw_rect(_sq_rect(s), Color(_c(str(thm["accent"])), 0.35))
	if _flash_t > 0.0 and _flash_sq >= 0:
		c.draw_rect(_sq_rect(_flash_sq), Color(1, 0.3, 0.3, 0.5 * _flash_t / 0.4))
	if not hint_move.is_empty():
		var pulse := 0.5 + 0.5 * sin(_time * 6.0)
		c.draw_rect(_sq_rect(hint_move["from"]), Color(_c(str(thm["accent"])), 0.3 + 0.3 * pulse))
		var hp: Array = hint_move["path"]
		for s in hp:
			c.draw_rect(_sq_rect(s), Color(_c(str(thm["accent"])), 0.2 + 0.25 * pulse))
		var pts: Array[Vector2] = [_center(hint_move["from"])]
		for s in hp:
			pts.append(_center(s))
		for i in pts.size() - 1:
			c.draw_line(pts[i], pts[i + 1], Color(_c(str(thm["accent"])), 0.8), 8.0)
	var must := phase == "play" and sel < 0 and not game.legal().is_empty() and (game.legal()[0]["caps"] as Array).size() > 0
	if must:
		var pu := 0.5 + 0.5 * sin(_time * 5.0)
		for k in _movable().keys():
			var ctr := _center(k)
			c.draw_arc(ctr, cs * 0.46, 0.0, TAU, 32, Color(_c(str(thm["accent"])), 0.4 + 0.5 * pu), 6.0)
	for t in targets:
		var tc := _center(t)
		c.draw_circle(tc, cs * 0.17, Color(0, 0, 0, 0.35))
		c.draw_circle(tc, cs * 0.12, Color(_c(str(thm["accent"])), 0.95))

func _paint_pieces(c: Control) -> void:
	var cs := _cs()
	var r := cs * 0.37
	var pos := game.pos
	var skip := -1
	var ghosts: Array[int] = []
	var tdone := 0.0
	if not _anim.is_empty():
		pos = _anim["before"]
		var m: Dictionary = _anim["move"]
		skip = m["from"]
		tdone = _anim["t"]
		ghosts = []
		var caps: Array = m["caps"]
		for i in caps.size():
			if tdone < SEG * float(i + 1) - 0.04:
				ghosts.append(caps[i])
	var must_drop := _dragging and sel >= 0
	for sq in n * n:
		var v := pos.board[sq]
		if v == 0 or sq == skip:
			continue
		if not _anim.is_empty():
			var caps2: Array = (_anim["move"] as Dictionary)["caps"]
			if caps2.has(sq) and not ghosts.has(sq):
				continue
		if must_drop and sq == sel:
			continue
		var lift := 0.0
		if sq == sel and not _dragging:
			lift = cs * 0.08
		_piece(c, _center(sq) - Vector2(0, lift), r, absi(v) == 2, v > 0, 1.0)
	if not _anim.is_empty():
		var pts: Array = _anim["pts"]
		var segs := pts.size() - 1
		var u := clampf(tdone / SEG, 0.0, float(segs))
		var i := mini(int(u), segs - 1)
		var f := u - float(i)
		f = 1.0 - pow(1.0 - f, 2.5)
		var p0: Vector2 = pts[i]
		var p1: Vector2 = pts[i + 1]
		var arc := 0.0
		if (_anim["move"]["caps"] as Array).size() > 0:
			arc = sin(f * PI) * cs * 0.25
		var v2 := pos.board[skip]
		var crowned := bool(_anim["move"]["promoted"]) and u >= float(segs) - 0.02
		_piece(c, p0.lerp(p1, f) - Vector2(0, arc), r * (1.0 + 0.05 * sin(f * PI)), absi(v2) == 2 or crowned, v2 > 0, 1.0)
	if must_drop:
		var v3 := pos.board[sel]
		_piece(c, _drag_pos - Vector2(0, cs * 0.25), r * 1.1, absi(v3) == 2, v3 > 0, 1.0)

func _piece(c: Control, ctr: Vector2, r: float, king: bool, first: bool, a: float) -> void:
	var top := _c(str(pst["t1"] if first else pst["t2"]))
	var hi := _c(str(pst["h1"] if first else pst["h2"]))
	var side := _c(str(pst["s1"] if first else pst["s2"]))
	var th := r * 0.3
	var fin := str(pst["finish"])
	c.draw_circle(ctr + Vector2(r * 0.06, th + r * 0.2), r * 1.04, Color(0, 0, 0, 0.3 * a))
	var layers := 2 if king else 1
	for k in layers:
		var o := Vector2(0, -float(k) * th * 1.1)
		var edge := side.darkened(0.45)
		c.draw_circle(ctr + o + Vector2(0, th), r, Color(edge, a))
		c.draw_rect(Rect2(ctr.x - r, ctr.y + o.y, r * 2.0, th), Color(side, a))
		c.draw_circle(ctr + o + Vector2(0, th), r * 0.985, Color(side, a))
		c.draw_circle(ctr + o, r, Color(edge, a))
		c.draw_circle(ctr + o, r * 0.94, Color(top, a * (0.8 if fin == "crystal" else 1.0)))
		c.draw_arc(ctr + o, r * 0.7, 0.0, TAU, 32, Color(hi, 0.5 * a), maxf(2.0, r * 0.06))
		match fin:
			"wood":
				c.draw_arc(ctr + o, r * 0.45, 0.0, TAU, 28, Color(side, 0.55 * a), maxf(2.0, r * 0.05))
				c.draw_arc(ctr + o, r * 0.82, 0.5, 4.0, 20, Color(side, 0.35 * a), maxf(1.5, r * 0.04))
			"gloss":
				c.draw_arc(ctr + o, r * 0.55, 3.4, 5.6, 14, Color(1, 1, 1, 0.55 * a), maxf(3.0, r * 0.1))
			"metal":
				c.draw_arc(ctr + o, r * 0.86, 0.0, TAU, 32, Color(hi, 0.8 * a), maxf(2.0, r * 0.07))
				for q in 12:
					var ang := TAU * float(q) / 12.0
					c.draw_line(ctr + o + Vector2(cos(ang), sin(ang)) * r * 0.86, ctr + o + Vector2(cos(ang), sin(ang)) * r * 0.94, Color(side, 0.8 * a), 2.0)
			"marble":
				c.draw_arc(ctr + o + Vector2(r * 0.1, 0), r * 0.5, 0.6, 2.5, 12, Color(hi, 0.5 * a), maxf(1.5, r * 0.05))
				c.draw_arc(ctr + o - Vector2(r * 0.12, 0), r * 0.3, 3.3, 5.3, 10, Color(side, 0.5 * a), maxf(1.5, r * 0.04))
			"crystal":
				for q in 6:
					var ang2 := TAU * float(q) / 6.0 + 0.3
					c.draw_line(ctr + o, ctr + o + Vector2(cos(ang2), sin(ang2)) * r * 0.9, Color(1, 1, 1, 0.4 * a), maxf(1.2, r * 0.04))
			"champion":
				var pts := PackedVector2Array()
				for i in 10:
					var rad := r * 0.42 if i % 2 == 0 else r * 0.18
					var ang3 := -PI / 2.0 + TAU * float(i) / 10.0
					pts.append(ctr + o + Vector2(cos(ang3), sin(ang3)) * rad)
				if not Geometry2D.triangulate_polygon(pts).is_empty():
					c.draw_colored_polygon(pts, Color(hi, 0.9 * a))
		c.draw_circle(ctr + o - Vector2(r * 0.32, r * 0.36), r * 0.13, Color(1, 1, 1, 0.5 * a))
	if king:
		var o2 := Vector2(0, -th * 1.1)
		var cr := PackedVector2Array([
			ctr + o2 + Vector2(-r * 0.4, r * 0.18), ctr + o2 + Vector2(-r * 0.46, -r * 0.3), ctr + o2 + Vector2(-r * 0.2, -r * 0.08),
			ctr + o2 + Vector2(0, -r * 0.42), ctr + o2 + Vector2(r * 0.2, -r * 0.08), ctr + o2 + Vector2(r * 0.46, -r * 0.3), ctr + o2 + Vector2(r * 0.4, r * 0.18)])
		if not Geometry2D.triangulate_polygon(cr).is_empty():
			var gold := Color("F5C542")
			c.draw_colored_polygon(cr, Color(gold.darkened(0.45), a))
			var inner := PackedVector2Array()
			for p in cr:
				inner.append(ctr + o2 + (p - ctr - o2) * 0.82)
			c.draw_colored_polygon(inner, Color(gold, a))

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
	_btn(c, rs[2], "RESIGN?" if _resign_armed > 0.0 else "RESIGN", _resign_armed > 0.0, live)

func _btn(c: Control, r: Rect2, text: String, primary: bool, enabled: bool) -> void:
	ArtLib.rr(c, Rect2(r.position + Vector2(0, 6), r.size), Color(0, 0, 0, 0.3), 34.0)
	ArtLib.rr(c, r, Tok.GOLD if primary else Color(_c(str(thm["frame"])), 0.95), 34.0, _c(str(thm["frame2"])), 4.0)
	var tc := Tok.INK_DEEP if primary else _c(str(thm["ink"]))
	if not enabled:
		tc = Color(tc, 0.4)
	c.draw_string(Tok.FONT, Vector2(r.position.x, r.position.y + r.size.y * 0.5 + 13.0), text, HORIZONTAL_ALIGNMENT_CENTER, r.size.x, 38, tc)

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
	var label := "%s  ·  %dx%d" % ["CHECKERS" if variant == "american" else "INTERNATIONAL DRAUGHTS", n, n]
	ArtLib.rr(c, Rect2(Vector2(150.0, top_y + card_h + 12.0), Vector2(w, 56.0)), Color(0, 0, 0, 0.55), 28.0)
	if _quality != "low":
		var sy := top_y + card_h + 12.0 + 28.0
		ArtLib.spark(c, Vector2(150.0 + 34.0, sy), 14.0, Color(Tok.GOLD, 0.8))
		ArtLib.spark(c, Vector2(150.0 + w - 34.0, sy), 14.0, Color(Tok.GOLD, 0.8))
	c.draw_string(Tok.FONT, Vector2(150.0, top_y + card_h + 12.0 + 40.0), label, HORIZONTAL_ALIGNMENT_CENTER, w, 28, Tok.IVORY)

func _card(c: Control, p: int, r: Rect2) -> void:
	var side := _side_of(p)
	var active := _cur() == p and phase in ["play", "ai", "anim"] and not bool(game.status()["over"])
	var pcol := Tok.RED if p == 0 else Tok.BLUE
	ArtLib.rr(c, Rect2(r.position + Vector2(0, 8), r.size), Tok.INK_DEEP, 28.0)
	ArtLib.rr(c, r, pcol.lightened(0.08) if active else pcol.darkened(0.25), 28.0, Tok.GOLD if active else Tok.INK_DEEP, 6.0)
	ArtLib.rr(c, Rect2(r.position + Vector2(8, 6), Vector2(r.size.x - 16, 22)), Color(1, 1, 1, 0.2 if active else 0.12), 14.0)
	_piece(c, r.position + Vector2(48.0, 50.0), 18.0, false, side == 1, 1.0)
	var nm := player_names[p].to_upper()
	var nfs := 30
	while nfs > 18 and Tok.FONT.get_string_size(nm, HORIZONTAL_ALIGNMENT_LEFT, -1, nfs).x > r.size.x - 86.0 - 150.0:
		nfs -= 2
	c.draw_string(Tok.FONT, r.position + Vector2(86.0, 60.0), nm, HORIZONTAL_ALIGNMENT_LEFT, r.size.x - 86.0 - 150.0, nfs, Tok.IVORY)
	var cnt := game.pos.count(side)
	var left := int(cnt["men"]) + int(cnt["kings"])
	var sub := "YOUR TURN" if active else ""
	c.draw_string(Tok.FONT, r.position + Vector2(24.0, 112.0), sub, HORIZONTAL_ALIGNMENT_LEFT, r.size.x * 0.6, 26, Tok.GOLD)
	ArtLib.rr(c, Rect2(r.end - Vector2(136.0, 128.0), Vector2(122.0, 84.0)), Tok.INK_DEEP, 24.0, Tok.GOLD if active else Color(1, 1, 1, 0.0), 4.0)
	c.draw_string(Tok.FONT, r.position + Vector2(r.size.x - 130.0, 108.0), str(left), HORIZONTAL_ALIGNMENT_RIGHT, 106.0, 72, Tok.IVORY)
