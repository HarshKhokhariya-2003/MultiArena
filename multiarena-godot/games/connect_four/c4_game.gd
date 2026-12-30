extends "res://games/tic_tac_toe/ttt_game.gd"
## Connect Four scene: the Tic Tac Toe match flow (timer, hints, undo, practice, best of N) with a gravity board.
## Slide along the top to choose a column, lift to drop the disc.

const FALL := 0.5

var preview_col := -1
var _col_flash := -1

func _init() -> void:
	_pack_id = "connectFour"

func _game_setup() -> void:
	super._game_setup()
	touch.touch_began.connect(func(_p: int, _i: int, pos: Vector2) -> void: preview_col = _col_at(pos))
	touch.touch_moved.connect(func(_p: int, _i: int, pos: Vector2, _r: Vector2) -> void: preview_col = _col_at(pos))

func _read_args() -> void:
	super._read_args()
	var a := Router.args
	var bd := C4Data.board(str(a.get("board", "classic")))
	bw = int(bd["w"])
	bh = int(bd["h"])
	bk = int(bd["win"])
	thm = C4Data.theme(str(a.get("theme", "classicBlue")))
	style = str(a.get("style", "classicSolid"))
	if not TttData.ids(C4Data.STYLES).has(style):
		style = "classicSolid"

func _new_round() -> void:
	board = LineBoard.new(bw, bh, bk, true)
	board.turn = 1
	_anim.clear()
	redo.clear()
	hint_cell = -1
	undo_req = -1
	_flash_cell = -1
	preview_col = -1
	_begin_turn()

func _title_label() -> String:
	var label := "CONNECT %s  ·  %dx%d" % ["FOUR" if bk == 4 else "FIVE", bw, bh]
	if games > 1:
		label = "GAME %d  ·  BEST OF %d" % [game_no, games]
	return label

# ---- geometry -----------------------------------------------------------------------------
func _cs() -> float:
	return minf(960.0 / bw, 860.0 / bh)

func _box() -> Rect2:
	var cs := _cs()
	return Rect2(Vector2((_vp.x - cs * bw) * 0.5, 640.0), Vector2(cs * bw, cs * bh))

func _center(cell: int) -> Vector2:
	return _box().position + Vector2(cell % bw + 0.5, cell / bw + 0.5) * _cs()

func _col_at(pos: Vector2) -> int:
	var b := _box()
	if pos.y < b.position.y - 260.0 or pos.y > b.end.y + 40.0:
		return -1
	var col := floori((pos.x - b.position.x) / _cs())
	return col if col >= 0 and col < bw else -1

# ---- input / moves --------------------------------------------------------------------------
func _tap(pos: Vector2) -> void:
	preview_col = -1
	if undo_req >= 0:
		super._tap(pos)
		return
	if phase != "play":
		return
	var rs := _btn_rects()
	if (undo_on and rs[0].has_point(pos)) or (hints_on and rs[1].has_point(pos)) or (practice and rs[2].has_point(pos)):
		super._tap(pos)
		return
	var col := _col_at(pos)
	if col < 0:
		return
	if not board.is_legal(col):
		_col_flash = col
		_flash_t = 0.45
		Audio.play(sound_pack + "/invalid", "Gameplay", -6.0)
		return
	_place(col)

func _place(move: int) -> void:
	var p := _cur_player()
	var mark := board.turn
	var cell := board.play(move)
	if cell < 0:
		return
	redo.clear()
	hint_cell = -1
	preview_col = -1
	stats[p]["moves"] += 1
	_anim[cell] = 0.0
	Audio.play(sound_pack + "/placeX" if mark == 1 else sound_pack + "/placeO", "Gameplay", -4.0)
	Save.haptic(12)
	if board.outcome != 0:
		_round_end()
		return
	phase = "gap"
	_wait = 0.35
	touch.set_zones([])

func _status() -> String:
	if undo_req >= 0:
		return "%s: allow the undo?" % player_names[1 - undo_req]
	match phase:
		"play":
			return "%s: pick a column" % player_names[_cur_player()] if mode == "local" else "Your move: pick a column"
		"ai":
			return "Computer is thinking…"
	return ""

# ---- drawing --------------------------------------------------------------------------------
func _paint_board(c: Control) -> void:
	var b := _box()
	var cs := _cs()
	var edge := _c(str(thm["edge"]))
	var surf := _c(str(thm["surface"]))
	var hole := Color("05030F") if bool(thm["glow"]) else _c(str(thm["grid"]))
	if preview_col >= 0 and phase == "play" and board.outcome == 0:
		c.draw_rect(Rect2(b.position + Vector2(preview_col * cs, -cs * 0.2), Vector2(cs, b.size.y + cs * 0.2)), Color(1, 1, 1, 0.1))
	ArtLib.rr(c, Rect2(b.position + Vector2(0, 10), b.size).grow(16.0), Color(0, 0, 0, 0.3), 28.0)
	ArtLib.rr(c, b.grow(14.0), edge, 28.0)
	_duel_edge(c, b.grow(14.0))
	ArtLib.rr(c, b.grow(6.0), surf, 22.0)
	for i in bw * bh:
		var ctr := _center(i)
		var rad := cs * 0.4
		c.draw_circle(ctr + Vector2(0, 2), rad + 2.0, Color(0, 0, 0, 0.18))
		c.draw_circle(ctr, rad, hole)
		c.draw_arc(ctr, rad, 0.0, TAU, 32, edge if bool(thm["glow"]) else surf.darkened(0.15), 3.0)
	if _flash_t > 0.0 and _col_flash >= 0:
		var k := _flash_t / 0.45
		c.draw_rect(Rect2(b.position + Vector2(_col_flash * cs + sin(_flash_t * 60.0) * 5.0 * k, -6.0), Vector2(cs, b.size.y + 12.0)), Color(1, 0.3, 0.3, 0.28 * k))

func _drop_y(row: int, u: float) -> float:
	var b := _box()
	var cs := _cs()
	var top := b.position.y - cs * 0.55
	var target := b.position.y + (row + 0.5) * cs
	var fall := 0.74
	if u < fall:
		var k := u / fall
		return top + (target - top) * k * k
	var v := minf(1.0, (u - fall) / (1.0 - fall))
	return target - sin(v * PI) * cs * 0.1 * (1.0 - v)

func _paint_marks(c: Control) -> void:
	var cs := _cs()
	var r := cs * 0.4
	var won: Array[int] = board.win_cells
	var over := board.outcome in [1, 2]
	for i in board.cells.size():
		var v := board.cells[i]
		if v == 0:
			continue
		var ctr := _center(i)
		var age: float = _anim.get(i, 9.0)
		if age < FALL:
			ctr.y = _drop_y(i / bw, age / FALL)
		_mark(c, ctr, r, v, 1.0, 0.4 if (over and not won.has(i)) else 1.0)
	if preview_col >= 0 and phase == "play" and board.outcome == 0 and board.is_legal(preview_col):
		var row := -1
		for rr in range(bh - 1, -1, -1):
			if board.cells[rr * bw + preview_col] == 0:
				row = rr
				break
		var b := _box()
		_mark(c, Vector2(b.position.x + (preview_col + 0.5) * cs, b.position.y - cs * 0.55), r * 0.9, board.turn, 0.85, 1.0)
		if row >= 0:
			c.draw_arc(Vector2(b.position.x + (preview_col + 0.5) * cs, b.position.y + (row + 0.5) * cs), r, 0.0, TAU, 32, _c(str(thm["accent"])), 4.0)
	if hint_cell >= 0 and board.is_legal(hint_cell):
		var b2 := _box()
		var pulse := 0.5 + 0.5 * sin(_time * 6.0)
		var hx := b2.position.x + (hint_cell + 0.5) * cs
		c.draw_string(Tok.FONT, Vector2(hx - 30.0, b2.position.y - cs * 0.55 + 14.0), "▼", HORIZONTAL_ALIGNMENT_CENTER, 60.0, 44, Color(_c(str(thm["accent"])), 0.4 + 0.6 * pulse))
		for rr in range(bh - 1, -1, -1):
			if board.cells[rr * bw + hint_cell] == 0:
				c.draw_arc(Vector2(hx, b2.position.y + (rr + 0.5) * cs), r * 1.05, 0.0, TAU, 32, Color(_c(str(thm["accent"])), 0.4 + 0.6 * pulse), 6.0)
				break
	if over and won.size() >= 2:
		var lo := won[0]
		var hi := won[0]
		for w in won:
			if _center(w).x + _center(w).y * 0.0001 < _center(lo).x + _center(lo).y * 0.0001:
				lo = w
			if _center(w).x + _center(w).y * 0.0001 > _center(hi).x + _center(hi).y * 0.0001:
				hi = w
		if absi(lo % bw - hi % bw) == 0:
			lo = won.min()
			hi = won.max()
		var a2 := _center(lo)
		var z := _center(hi)
		var dirn := (z - a2).normalized()
		c.draw_line(a2 - dirn * cs * 0.4, z + dirn * cs * 0.4, Color(0, 0, 0, 0.35), maxf(10.0, cs * 0.12) + 6.0)
		c.draw_line(a2 - dirn * cs * 0.4, z + dirn * cs * 0.4, _c(str(thm["accent"])), maxf(8.0, cs * 0.09))

## One disc of the chosen style, radius r, in a player's colour.
func _mark(c: Control, ctr: Vector2, r: float, mark: int, a: float, dim: float) -> void:
	var col := _c(str(thm["p1"])) if mark == 1 else _c(str(thm["p2"]))
	var dark := col.darkened(0.4)
	var alpha := a * dim
	match style:
		"neonRing":
			c.draw_arc(ctr, r * 0.82, 0.0, TAU, 40, Color(col, 0.16 * alpha), r * 0.5)
			c.draw_arc(ctr, r * 0.82, 0.0, TAU, 40, Color(col, 0.4 * alpha), r * 0.3)
			c.draw_arc(ctr, r * 0.82, 0.0, TAU, 40, Color(1, 1, 1, 0.9 * alpha), r * 0.1)
			return
		"metallicCoin":
			c.draw_circle(ctr + Vector2(2, 4), r, Color(0, 0, 0, 0.25 * alpha))
			c.draw_circle(ctr, r, Color(dark, alpha))
			c.draw_circle(ctr - Vector2(0, 1), r * 0.94, Color(col.lightened(0.15), alpha))
			for i in 28:
				var ang := TAU * float(i) / 28.0
				c.draw_line(ctr + Vector2(cos(ang), sin(ang)) * r * 0.86, ctr + Vector2(cos(ang), sin(ang)) * r * 0.97, Color(dark, 0.7 * alpha), 2.0)
			c.draw_circle(ctr, r * 0.68, Color(col, alpha))
			c.draw_arc(ctr, r * 0.68, 0.0, TAU, 32, Color(dark, 0.6 * alpha), 2.5)
			c.draw_circle(ctr - Vector2(r * 0.25, r * 0.3), r * 0.14, Color(1, 1, 1, 0.5 * alpha))
			return
		"woodenToken":
			var wood := col.lerp(Color("B5783E"), 0.35)
			c.draw_circle(ctr + Vector2(2, 4), r, Color(0, 0, 0, 0.25 * alpha))
			c.draw_circle(ctr, r, Color(wood.darkened(0.45), alpha))
			c.draw_circle(ctr - Vector2(0, 1), r * 0.92, Color(wood, alpha))
			for i in 5:
				c.draw_arc(ctr, r * (0.2 + 0.15 * i), 0.3 * i, 0.3 * i + 4.2, 20, Color(wood.darkened(0.3), 0.45 * alpha), 2.0)
			return
		"crystalDisc":
			c.draw_circle(ctr + Vector2(2, 4), r, Color(0, 0, 0, 0.2 * alpha))
			c.draw_circle(ctr, r, Color(dark, 0.85 * alpha))
			c.draw_circle(ctr, r * 0.92, Color(col.lightened(0.2), 0.7 * alpha))
			for i in 6:
				var ang2 := TAU * float(i) / 6.0
				c.draw_line(ctr, ctr + Vector2(cos(ang2), sin(ang2)) * r * 0.9, Color(1, 1, 1, 0.35 * alpha), 2.0)
			c.draw_circle(ctr, r * 0.4, Color(col, 0.55 * alpha))
			c.draw_circle(ctr - Vector2(r * 0.3, r * 0.35), r * 0.16, Color(1, 1, 1, 0.7 * alpha))
			return
		"championshipMedal":
			c.draw_circle(ctr + Vector2(2, 4), r, Color(0, 0, 0, 0.25 * alpha))
			c.draw_circle(ctr, r, Color(dark, alpha))
			c.draw_circle(ctr, r * 0.9, Color(col, alpha))
			c.draw_arc(ctr, r * 0.72, 0.0, TAU, 32, Color(dark, 0.6 * alpha), 2.5)
			var pts := PackedVector2Array()
			for i in 10:
				var rad := r * 0.5 if i % 2 == 0 else r * 0.2
				var ang3 := -PI / 2.0 + TAU * float(i) / 10.0
				pts.append(ctr + Vector2(cos(ang3), sin(ang3)) * rad)
			if not Geometry2D.triangulate_polygon(pts).is_empty():
				c.draw_colored_polygon(pts, Color(dark, 0.85 * alpha))
			return
	# classic solid
	c.draw_circle(ctr + Vector2(2, 4), r, Color(0, 0, 0, 0.25 * alpha))
	c.draw_circle(ctr, r, Color(dark, alpha))
	c.draw_circle(ctr - Vector2(0, 2), r * 0.92, Color(col, alpha))
	c.draw_arc(ctr, r * 0.62, 0.0, TAU, 32, Color(dark, 0.45 * alpha), 3.0)
	c.draw_circle(ctr - Vector2(r * 0.3, r * 0.35), r * 0.16, Color(1, 1, 1, 0.5 * alpha))
