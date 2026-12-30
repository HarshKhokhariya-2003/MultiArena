extends "res://games/tic_tac_toe/ttt_game.gd"
## Five in a Row scene: the Tic Tac Toe match flow with stones on the intersections of a 9, 15 or 19 line board.
## Pinch to zoom, drag to move the board, tap an intersection to place a stone (optionally tap to select, then tap again or press PLACE).

const MAX_ZOOM := 3.6
const ZOOM_SLOP := 18.0

var exact_five := false
var confirm_on := false
var pending := -1
var scale_z := 1.0
var off := Vector2.ZERO
var _bv: Control
var _touches := {}
var _starts := {}
var _pinch_prev := 0.0
var _gesture_moved := false

func _init() -> void:
	_pack_id = "fiveInARow"

func _game_setup() -> void:
	super._game_setup()
	_bv = Control.new()
	_bv.clip_contents = true
	_bv.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_bv.draw.connect(_paint_view)
	add_child(_bv)
	_layout()

func _layout() -> void:
	super._layout()
	if _bv != null:
		var b := _box()
		_bv.position = b.position
		_bv.size = b.size

func _game_process(d: float, a: float) -> void:
	super._game_process(d, a)
	if _bv != null:
		_bv.queue_redraw()

func _read_args() -> void:
	super._read_args()
	var a := Router.args
	var bd := G5Data.board(str(a.get("board", "standard")))
	bw = int(bd["size"])
	bh = bw
	bk = 5
	exact_five = str(a.get("rules", "freestyle")) == "exact"
	confirm_on = str(a.get("confirm", "off")) == "on"
	thm = G5Data.theme(str(a.get("theme", "traditionalBamboo")))
	style = str(a.get("style", "traditional"))
	if not TttData.ids(G5Data.STYLES).has(style):
		style = "traditional"

func _new_round() -> void:
	board = LineBoard.new(bw, bw, 5, false, exact_five)
	board.turn = 1
	_anim.clear()
	redo.clear()
	hint_cell = -1
	undo_req = -1
	_flash_cell = -1
	pending = -1
	scale_z = 1.0
	off = Vector2.ZERO
	_begin_turn()

func _title_label() -> String:
	var label := "FIVE IN A ROW  ·  %dx%d" % [bw, bw]
	if games > 1:
		label = "GAME %d  ·  BEST OF %d" % [game_no, games]
	if exact_five:
		label += "  ·  EXACT FIVE"
	return label

func _ai_choose(snap: LineBoard, level: String, seed_: int) -> Dictionary:
	var r := RandomNumberGenerator.new()
	r.seed = seed_
	return GomokuAI.choose(snap, level, r)

func _hint_choose(snap: LineBoard, seed_: int) -> int:
	var r := RandomNumberGenerator.new()
	r.seed = seed_
	return GomokuAI.hint(snap, r)

# ---- geometry -----------------------------------------------------------------------------
func _box() -> Rect2:
	var s := minf(_vp.x - 120.0, 960.0)
	return Rect2((_vp.x - s) * 0.5, 540.0, s, s)

func _cs() -> float:
	return _box().size.x / bw

## Intersection position inside the board view, before zoom.
func _local(cell: int) -> Vector2:
	return Vector2(cell % bw + 0.5, cell / bw + 0.5) * _cs()

## Intersection position on screen (after zoom and pan).
func _center(cell: int) -> Vector2:
	return _box().position + off + _local(cell) * scale_z

func _cell_at(pos: Vector2) -> int:
	var b := _box()
	if not b.has_point(pos):
		return -1
	var l := (pos - b.position - off) / scale_z
	var cs := _cs()
	var col := roundi(l.x / cs - 0.5)
	var row := roundi(l.y / cs - 0.5)
	if col < 0 or col >= bw or row < 0 or row >= bw:
		return -1
	var d := l - Vector2(col + 0.5, row + 0.5) * cs
	return row * bw + col if d.length() <= cs * 0.72 else -1

func _clamp_view() -> void:
	var m := _box().size.x * (1.0 - scale_z)
	off.x = clampf(off.x, m, 0.0)
	off.y = clampf(off.y, m, 0.0)

func _zoom_at(factor: float, focus: Vector2) -> void:
	var nxt := clampf(scale_z * factor, 1.0, MAX_ZOOM)
	var k := nxt / scale_z
	var l := focus - _box().position
	off = l - (l - off) * k
	scale_z = nxt
	_clamp_view()

func _reset_rect() -> Rect2:
	var b := _box()
	return Rect2(b.end.x - 150.0, b.position.y - 70.0, 150.0, 56.0)

func _confirm_rect() -> Rect2:
	var y := _box().end.y + 190.0
	return Rect2(_vp.x * 0.5 - 300.0, y, 600.0, 100.0)

# ---- input --------------------------------------------------------------------------------
func _input(e: InputEvent) -> void:
	super._input(e)
	if e is InputEventScreenTouch:
		var te := e as InputEventScreenTouch
		if te.pressed:
			_touches[te.index] = te.position
			_starts[te.index] = te.position
			if _touches.size() == 1:
				_gesture_moved = false
			else:
				_gesture_moved = true
				_pinch_prev = _pinch_dist()
		else:
			_touches.erase(te.index)
	elif e is InputEventScreenDrag:
		var de := e as InputEventScreenDrag
		_touches[de.index] = de.position
		if _touches.size() >= 2:
			var d := _pinch_dist()
			if _pinch_prev > 1.0 and d > 1.0:
				_zoom_at(d / _pinch_prev, _pinch_mid())
			_pinch_prev = d
			off += de.relative * 0.5
			_clamp_view()
			_gesture_moved = true
		elif scale_z > 1.02 and _starts.has(de.index) and _box().has_point(_starts[de.index]) and (de.position - _starts[de.index]).length() > ZOOM_SLOP:
			off += de.relative
			_clamp_view()
			_gesture_moved = true

func _pinch_dist() -> float:
	var v: Array = _touches.values()
	return (v[0] as Vector2).distance_to(v[1] as Vector2) if v.size() >= 2 else 0.0

func _pinch_mid() -> Vector2:
	var v: Array = _touches.values()
	return ((v[0] as Vector2) + (v[1] as Vector2)) * 0.5 if v.size() >= 2 else Vector2.ZERO

func _tap(pos: Vector2) -> void:
	if undo_req >= 0:
		super._tap(pos)
		return
	if _gesture_moved:
		return
	if phase != "play":
		return
	if scale_z > 1.02 and _reset_rect().has_point(pos):
		scale_z = 1.0
		off = Vector2.ZERO
		return
	var rs := _btn_rects()
	if (undo_on and rs[0].has_point(pos)) or (hints_on and rs[1].has_point(pos)) or (practice and rs[2].has_point(pos)):
		pending = -1
		super._tap(pos)
		return
	if confirm_on and _confirm_rect().has_point(pos):
		if pending >= 0 and board.cells[pending] == 0:
			var c := pending
			pending = -1
			_place(c)
		return
	var cell := _cell_at(pos)
	if cell < 0:
		return
	if board.cells[cell] != 0:
		_flash_cell = cell
		_flash_t = 0.4
		Audio.play(sound_pack + "/invalid", "Gameplay", -6.0)
		return
	if confirm_on:
		if pending == cell:
			pending = -1
			_place(cell)
		else:
			pending = cell
		return
	_place(cell)

func _place(move: int) -> void:
	var p := _cur_player()
	pending = -1
	super._place(move)
	if mode == "ai" and p == 1 and hints_on and board.outcome == 0 and board.history.size() > 0 and _threat(board.history.back()):
		_say("Threat!", Tok.RED, 1.3)
		Audio.play(sound_pack + "/threat", "Gameplay", -4.0)

## After the computer moves: has its last stone made a four, or an open three, that must be answered?
func _threat(cell: int) -> bool:
	var me := board.cells[cell]
	for d: Vector2i in [Vector2i(1, 0), Vector2i(0, 1), Vector2i(1, 1), Vector2i(1, -1)]:
		var run := 1
		var open_ends := 0
		for sgn in [1, -1]:
			var x: int = cell % bw + d.x * sgn
			var y: int = cell / bw + d.y * sgn
			while x >= 0 and x < bw and y >= 0 and y < bw and board.cells[y * bw + x] == me:
				run += 1
				x += d.x * sgn
				y += d.y * sgn
			if x >= 0 and x < bw and y >= 0 and y < bw and board.cells[y * bw + x] == 0:
				open_ends += 1
		if run >= 4 or (run == 3 and open_ends == 2):
			return true
	return false

func _status() -> String:
	if undo_req >= 0:
		return "%s: allow the undo?" % player_names[1 - undo_req]
	match phase:
		"play":
			var who := "%s: " % player_names[_cur_player()] if mode == "local" else ""
			if confirm_on:
				return who + ("tap again or press Place" if pending >= 0 else "tap an intersection to select")
			return who + "tap an intersection"
		"ai":
			return "Computer is thinking…"
	return ""

# ---- drawing --------------------------------------------------------------------------------
func _paint_board(c: Control) -> void:
	var b := _box()
	ArtLib.rr(c, Rect2(b.position + Vector2(0, 8), b.size).grow(12.0), Color(0, 0, 0, 0.3), 24.0)
	ArtLib.rr(c, b.grow(14.0), _c(str(thm["edge"])), 24.0)
	_duel_edge(c, b.grow(14.0))

func _paint_marks(c: Control) -> void:
	# the board itself is drawn by the clipped view; this adds the zoom label and the confirm button on the main canvas
	var b := _box()
	if scale_z > 1.02:
		var r := _reset_rect()
		ArtLib.rr(c, r, Color(0, 0, 0, 0.6), 28.0, Color(1, 1, 1, 0.3), 3.0)
		c.draw_string(Tok.FONT, Vector2(r.position.x, r.position.y + 38.0), "%.1fx  RESET" % scale_z, HORIZONTAL_ALIGNMENT_CENTER, r.size.x, 24, Tok.IVORY)
	if confirm_on and phase == "play":
		var cr := _confirm_rect()
		var can := pending >= 0 and board.cells[pending] == 0
		ArtLib.rr(c, Rect2(cr.position + Vector2(0, 6), cr.size), Color(0, 0, 0, 0.3), 34.0)
		ArtLib.rr(c, cr, Tok.GOLD if can else Color(0, 0, 0, 0.45), 34.0, Color(1, 1, 1, 0.4), 3.0)
		c.draw_string(Tok.FONT, Vector2(cr.position.x, cr.position.y + 62.0), "PLACE STONE" if can else "SELECT A SPOT", HORIZONTAL_ALIGNMENT_CENTER, cr.size.x, 38, Tok.INK_DEEP if can else Tok.MUTED)
	b = b

func _paint_view() -> void:
	var v := _bv
	var cs := _cs()
	var size := _box().size.x
	v.draw_set_transform(off, 0.0, Vector2(scale_z, scale_z))
	v.draw_rect(Rect2(0, 0, size, size), _c(str(thm["surface"])))
	for i in 18:
		v.draw_rect(Rect2(0, i * size / 18.0, size, size / 36.0), Color(_c(str(thm["surface2"])), 0.55))
	var grid := _c(str(thm["grid"]))
	var lw := maxf(1.4, 3.2 - bw * 0.08)
	for i in bw:
		var o := (i + 0.5) * cs
		if bool(thm["glow"]):
			v.draw_line(Vector2(o, cs * 0.5), Vector2(o, size - cs * 0.5), Color(grid, 0.18), lw * 4.0)
			v.draw_line(Vector2(cs * 0.5, o), Vector2(size - cs * 0.5, o), Color(grid, 0.18), lw * 4.0)
		v.draw_line(Vector2(o, cs * 0.5), Vector2(o, size - cs * 0.5), grid, lw)
		v.draw_line(Vector2(cs * 0.5, o), Vector2(size - cs * 0.5, o), grid, lw)
	var marks: Array[int] = [3, 9, 15]
	if bw <= 9:
		marks = [2, 4, 6]
	elif bw <= 15:
		marks = [3, 7, 11]
	for r in marks:
		for q in marks:
			v.draw_circle(_local(r * bw + q), maxf(3.0, cs * 0.11), grid)
	var stone_r := cs * 0.46
	var won: Array[int] = board.win_cells
	var over := board.outcome in [1, 2]
	for i in board.cells.size():
		var m := board.cells[i]
		if m == 0:
			continue
		var age: float = _anim.get(i, 9.0)
		var a := clampf(age / 0.22, 0.0, 1.0)
		var ctr := _local(i) - Vector2(0, (1.0 - a) * cs * 0.4)
		_mark(v, ctr, stone_r * (0.75 + 0.25 * a), m, 0.4 + 0.6 * a, 0.45 if (over and not won.has(i)) else 1.0)
	if not over and board.history.size() > 0 and phase != "win":
		var last: int = board.history.back()
		v.draw_arc(_local(last), stone_r * 0.5, 0.0, TAU, 24, _c(str(thm["accent"])), maxf(2.0, cs * 0.08))
	if pending >= 0 and board.cells[pending] == 0 and not over:
		_mark(v, _local(pending), stone_r, board.turn, 0.55, 1.0)
		v.draw_arc(_local(pending), stone_r * 1.15, 0.0, TAU, 28, _c(str(thm["accent"])), maxf(2.0, cs * 0.08))
	if hint_cell >= 0 and board.cells[hint_cell] == 0:
		var pulse := 0.5 + 0.5 * sin(_time * 6.0)
		_mark(v, _local(hint_cell), stone_r, board.turn, 0.45, 1.0)
		v.draw_arc(_local(hint_cell), stone_r * 1.2, 0.0, TAU, 28, Color(_c(str(thm["accent"])), 0.5 + 0.5 * pulse), maxf(2.5, cs * 0.1))
	if _flash_t > 0.0 and _flash_cell >= 0:
		v.draw_arc(_local(_flash_cell), stone_r * 1.1, 0.0, TAU, 24, Color(1, 0.3, 0.3, _flash_t / 0.4), maxf(3.0, cs * 0.1))
	if over and won.size() >= 2:
		var lo := won[0]
		var hi := won[0]
		for w in won:
			if _local(w).x + _local(w).y * 0.0001 < _local(lo).x + _local(lo).y * 0.0001:
				lo = w
			if _local(w).x + _local(w).y * 0.0001 > _local(hi).x + _local(hi).y * 0.0001:
				hi = w
		var a2 := _local(lo)
		var z := _local(hi)
		var dirn := (z - a2).normalized()
		v.draw_line(a2 - dirn * stone_r, z + dirn * stone_r, Color(0, 0, 0, 0.3), maxf(8.0, cs * 0.16) + 5.0)
		v.draw_line(a2 - dirn * stone_r, z + dirn * stone_r, _c(str(thm["accent"])), maxf(6.0, cs * 0.12))
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

## One stone of the chosen style.
func _mark(c: Control, ctr: Vector2, r: float, mark: int, a: float, dim: float) -> void:
	var col := _c(str(thm["p1"])) if mark == 1 else _c(str(thm["p2"]))
	var alpha := a * dim
	var dark := col.darkened(0.45)
	var light := col.lightened(0.35)
	if style == "neon":
		c.draw_circle(ctr, r * 1.25, Color(col, 0.14 * alpha))
		c.draw_circle(ctr, r * 1.0, Color(col, 0.35 * alpha))
		c.draw_circle(ctr, r * 0.62, Color(col, 0.9 * alpha))
		c.draw_circle(ctr - Vector2(r * 0.18, r * 0.2), r * 0.2, Color(1, 1, 1, 0.85 * alpha))
		return
	c.draw_circle(ctr + Vector2(r * 0.08, r * 0.14), r, Color(0, 0, 0, 0.3 * alpha))
	match style:
		"metallic":
			col = Color("8A929C") if mark == 1 else Color("E4E8EE")
			c.draw_circle(ctr, r, Color(col.darkened(0.4), alpha))
			c.draw_circle(ctr, r * 0.9, Color(col, alpha))
			c.draw_arc(ctr, r * 0.6, 0.0, TAU, 28, Color(col.lightened(0.4), 0.7 * alpha), r * 0.14)
			c.draw_arc(ctr, r * 0.35, 0.0, TAU, 20, Color(col.darkened(0.3), 0.6 * alpha), r * 0.1)
			c.draw_circle(ctr - Vector2(r * 0.3, r * 0.34), r * 0.14, Color(1, 1, 1, 0.7 * alpha))
		"wooden":
			var wood := Color("5B3A1F") if mark == 1 else Color("E0BD84")
			c.draw_circle(ctr, r, Color(wood.darkened(0.4), alpha))
			c.draw_circle(ctr, r * 0.92, Color(wood, alpha))
			for i in 4:
				c.draw_arc(ctr, r * (0.25 + 0.2 * i), 0.4 * i, 0.4 * i + 4.4, 18, Color(wood.darkened(0.3), 0.5 * alpha), maxf(1.5, r * 0.06))
			c.draw_circle(ctr - Vector2(r * 0.3, r * 0.34), r * 0.12, Color(1, 1, 1, 0.3 * alpha))
		"crystal":
			c.draw_circle(ctr, r, Color(dark, 0.85 * alpha))
			c.draw_circle(ctr, r * 0.92, Color(col.lightened(0.25), 0.72 * alpha))
			for i in 6:
				var ang := TAU * float(i) / 6.0 + 0.3
				c.draw_line(ctr, ctr + Vector2(cos(ang), sin(ang)) * r * 0.9, Color(1, 1, 1, 0.35 * alpha), maxf(1.2, r * 0.05))
			c.draw_circle(ctr - Vector2(r * 0.3, r * 0.34), r * 0.16, Color(1, 1, 1, 0.75 * alpha))
		"marble":
			c.draw_circle(ctr, r, Color(dark, alpha))
			c.draw_circle(ctr, r * 0.94, Color(col, alpha))
			c.draw_arc(ctr + Vector2(r * 0.1, 0), r * 0.55, 0.6, 2.4, 14, Color(light, 0.45 * alpha), maxf(1.5, r * 0.07))
			c.draw_arc(ctr - Vector2(r * 0.15, 0), r * 0.35, 3.3, 5.2, 12, Color(dark, 0.4 * alpha), maxf(1.2, r * 0.05))
			c.draw_circle(ctr - Vector2(r * 0.32, r * 0.36), r * 0.16, Color(1, 1, 1, 0.55 * alpha))
		_:
			c.draw_circle(ctr, r, Color(dark, alpha))
			c.draw_circle(ctr - Vector2(0, r * 0.04), r * 0.94, Color(col, alpha))
			c.draw_circle(ctr - Vector2(r * 0.3, r * 0.34), r * 0.2, Color(1, 1, 1, (0.4 if mark == 1 else 0.6) * alpha))
