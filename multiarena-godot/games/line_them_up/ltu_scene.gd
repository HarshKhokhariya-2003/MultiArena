extends GameBase
## Line Them Up: take turns placing a coloured piece anywhere on the board. Complete a new line of matching colours to score
## a point; block your rival's lines. Pieces never move. First to the goal wins.

const BOARD_C := Vector2(540.0, 1210.0)
const BOARD_W := 940.0
const P_COL := [Color("3A82F0"), Color("F0524D")]

var world: LtuWorld
var level := "medium"
var look: Dictionary
var board_n := 6
var colors := 3
var pick := [0, 0]
var started := false
var _vp := Vector2(1080, 2409)
var _sv: Control
var _gv: Control
var _fx: Array = []
var _end_t := -1.0
var _ai_wait := -1.0
var _shown := {}
var _flash := ""
var _flash_t := 0.0
var quick := false

func _game_setup() -> void:
	game_id = "lineThemUp"
	sound_pack = "lineThemUp"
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
	touch.max_per_player = 1
	touch.touch_began.connect(_on_began)
	_new_match()
	get_viewport().size_changed.connect(_layout)

const LA := "res://assets/sprites/arcade2/line_them_up/"
const CNAMES := ["red", "blue", "green", "yellow"]
var _lt: Dictionary = {}

func _load_art() -> void:
	_lt.clear()
	var lid := "wood"
	for k in LtuConfig.LOOKS:
		if LtuConfig.LOOKS[k] == look:
			lid = str(k)
	_lt["fill"] = load(LA + "fill_%s.png" % lid)
	_lt["frame"] = load(LA + "frame_%s.png" % lid)
	_lt["cell"] = load(LA + "cell_%s.png" % lid)
	_lt["cell_alt"] = load(LA + "cell_%s_alt.png" % lid)
	for nm in CNAMES:
		_lt["disc_" + nm] = load(LA + "disc_%s.png" % nm)
		_lt["plain_" + nm] = load(LA + "disc_%s_plain.png" % nm)
	for f in ["disc_shadow", "win_line", "win_ring", "last_ring", "burst_strip"]:
		_lt[f] = load(LA + f + ".png")

func _nine(c: CanvasItem, tex: Texture2D, r: Rect2, m: float, dm: float) -> void:
	var ts := tex.get_size()
	var xs := [r.position.x, r.position.x + dm, r.end.x - dm, r.end.x]
	var ys := [r.position.y, r.position.y + dm, r.end.y - dm, r.end.y]
	var sx := [0.0, m, ts.x - m, ts.x]
	var sy := [0.0, m, ts.y - m, ts.y]
	for i in 3:
		for j in 3:
			if i == 1 and j == 1:
				continue
			c.draw_texture_rect_region(tex, Rect2(xs[i], ys[j], xs[i + 1] - xs[i], ys[j + 1] - ys[j]), Rect2(sx[i], sy[j], sx[i + 1] - sx[i], sy[j + 1] - sy[j]))

func _game_reset() -> void:
	_new_match()

func _read_args() -> void:
	var a := Router.args
	level = LtuConfig.level_for(difficulty, str(a.get("strength", "auto")))
	board_n = int(LtuConfig.SIZES.get(str(a.get("board", "6")), 6))
	colors = clampi(int(str(a.get("colors", "3"))), 3, 4)
	look = LtuConfig.look(str(a.get("look", "wood")))
	quick = str(a.get("motion", "full")) == "quick" or bool(Save.setting("reduce_motion"))
	_load_art()

func _new_match() -> void:
	_read_args()
	var a := Router.args
	var line_len := int(str(a.get("len", "3")))
	var diag := str(a.get("diag", "on")) == "on"
	var goal := int(str(a.get("goal", "5")))
	_fx = []
	_end_t = -1.0
	_ai_wait = -1.0
	_shown = {}
	_flash = ""
	pick = [0, 0]
	started = false
	world = LtuWorld.new(randi() & 0x7fffffff, board_n, line_len, colors, diag, goal, 0)
	_layout()
	if _sv != null:
		_sv.queue_redraw()

func _layout() -> void:
	_vp = get_viewport_rect().size
	touch.set_zones([{"player": 0, "rect": Rect2(Vector2.ZERO, _vp)}])
	if _sv != null:
		_sv.queue_redraw()

func _cs() -> float:
	return BOARD_W / float(world.size)

func _origin() -> Vector2:
	return BOARD_C - Vector2(BOARD_W, BOARD_W) * 0.5

func _cell_at(pos: Vector2) -> int:
	var q := pos - _origin()
	if q.x < 0.0 or q.y < 0.0 or q.x >= BOARD_W or q.y >= BOARD_W:
		return -1
	return int(q.y / _cs()) * world.size + int(q.x / _cs())

func _cell_centre(i: int) -> Vector2:
	return _origin() + Vector2((i % world.size + 0.5) * _cs(), (i / world.size + 0.5) * _cs())

func _palette_rect(p: int, k: int) -> Rect2:
	var w := 200.0
	var gap := 40.0
	var total := colors * w + (colors - 1) * gap
	var x0 := 540.0 - total * 0.5 + k * (w + gap)
	return Rect2(x0, 2090.0 if p == 0 else 300.0, w, 170.0)

func _human_turn() -> bool:
	return mode == "local" or world.current == 0

func _on_began(_p: int, _i: int, pos: Vector2) -> void:
	if not started or life.state != MatchLifecycle.State.PLAYING or world.over or not _human_turn():
		return
	var p: int = world.current
	for k in colors:
		if _palette_rect(p, k).grow(14.0).has_point(pos):
			if pick[p] != k:
				pick[p] = k
				Audio.play("lineThemUp/pick", "Gameplay", -8.0)
			return
	var cell := _cell_at(pos)
	if cell >= 0:
		play_move(cell, int(pick[p]))

## Used by input, the computer and the tests.
func play_move(cell: int, colour: int) -> bool:
	if not world.is_empty(cell) or world.over:
		return false
	world.place(cell, colour)
	for e in world.drain():
		_on_event(e)
	if world.over:
		_end_t = 0.0
	elif mode == "ai" and world.current == 1:
		_ai_wait = randf_range(float(LtuConfig.AI[level]["think"][0]), float(LtuConfig.AI[level]["think"][1]))
	return true

func _game_step(dt: float) -> void:
	if not started:
		started = true
	if _ai_wait >= 0.0 and not world.over:
		_ai_wait -= dt
		if _ai_wait < 0.0:
			var m := world.ai_move(level)
			if not m.is_empty():
				play_move(int(m[0]), int(m[1]))

func _game_process(d: float, _a: float) -> void:
	for f in _fx:
		f["t"] += d
	_fx = _fx.filter(func(f: Dictionary) -> bool: return float(f["t"]) < float(f["life"]))
	_flash_t = maxf(0.0, _flash_t - d)
	for k in _shown.keys():
		_shown[k] = minf(1.0, float(_shown[k]) + d * (6.0 if not quick else 20.0))
	if life != null and life.state == MatchLifecycle.State.PLAYING and _end_t >= 0.0:
		_end_t += d
		if _end_t > 1.4:
			_end_match()
	if _gv != null:
		_gv.queue_redraw()

func _end_match() -> void:
	if life.state != MatchLifecycle.State.PLAYING:
		return
	_end_t = -1.0
	life.scores = [int(world.score[0]), int(world.score[1])]
	life.finish_match(world.winner())

func _game_stats_line() -> String:
	return "Lines %d : %d  ·  Pieces placed %d" % [world.lines_made[0], world.lines_made[1], world.moves]

func _on_event(e: Dictionary) -> void:
	if str(e["k"]) == "place":
		_shown[int(e["cell"])] = 0.0
		var lines: Array = e["lines"]
		var p: int = int(e["p"])
		if lines.is_empty():
			Audio.play("lineThemUp/place", "Gameplay", -5.0, 0.05)
			Save.haptic(8)
		else:
			Audio.play("lineThemUp/line", "Gameplay", -3.0)
			Save.haptic(24)
			_flash = "%s  +%d" % [str(player_names[p]).to_upper(), lines.size()]
			_flash_t = 1.4
			for ln in lines:
				_fx.append({"kind": "line", "cells": ln, "p": p, "t": 0.0, "life": 1.2})
	elif str(e["k"]) == "over":
		Audio.play("lineThemUp/end", "Gameplay", -3.0)

# ---- painting -------------------------------------------------------------------------------
func _col(i: int) -> Color:
	return Color(str(LtuConfig.COLORS[i]["col"]))

func _paint_static() -> void:
	var c := _sv
	var top := Color(str(look["top"]))
	var bottom := Color(str(look["bottom"]))
	var bands := 28
	for i in bands:
		var y0 := _vp.y * i / bands
		c.draw_rect(Rect2(0, y0, _vp.x, _vp.y / bands + 1.0), top.lerp(bottom, float(i) / (bands - 1)))
	var r := RandomNumberGenerator.new()
	r.seed = 21
	for k in 24:
		c.draw_circle(Vector2(r.randf() * _vp.x, r.randf() * _vp.y), r.randf_range(14.0, 50.0), Color(1, 1, 1, 0.05))

func _ltxt(c: CanvasItem, s: String, left: Vector2, size_: int, col: Color, w: float = 360.0, align: int = HORIZONTAL_ALIGNMENT_LEFT) -> void:
	c.draw_string(Tok.FONT, left + Vector2(0.0, size_ * 0.36), s, align, w, size_, col)

func _paint() -> void:
	if world == null:
		return
	var c := _gv
	_paint_header(c)
	_paint_board(c)
	for p in 2:
		if mode == "local" or p == 0:
			_paint_palette(c, p)
	if mode == "ai":
		var t := "YOUR MOVE" if world.current == 0 else "COMPUTER IS THINKING…"
		_ltxt(c, t, Vector2(0, 640), 40, Tok.GOLD if world.current == 0 else Color(1, 1, 1, 0.8), _vp.x, HORIZONTAL_ALIGNMENT_CENTER)
	if _flash_t > 0.0:
		var a := minf(1.0, _flash_t / 0.4)
		var r := Rect2(240.0, 2290.0, _vp.x - 480.0, 90.0)
		ArtLib.rr(c, r, Color(Tok.INK_DEEP, 0.92 * a), 36, Color(Tok.GOLD, a), 6.0)
		_ltxt(c, _flash, r.position + Vector2(0, 45), 42, Color(Tok.GOLD, a), r.size.x, HORIZONTAL_ALIGNMENT_CENTER)

func _paint_header(c: Control) -> void:
	for p in 2:
		var x := 124.0 + p * 522.0   # 110 px gap at the centre keeps the camera cutout clear
		var r := Rect2(x, 36.0, 410.0, 144.0)
		var active: bool = world.current == p and not world.over
		var pc: Color = P_COL[p]
		ArtLib.rr(c, Rect2(r.position + Vector2(0, 8), r.size), Tok.INK_DEEP, 30)
		ArtLib.rr(c, r, pc.lightened(0.05) if active else pc.darkened(0.3), 30, Tok.GOLD if active else Tok.INK_DEEP, 6.0)
		ArtLib.rr(c, Rect2(r.position + Vector2(8, 6), Vector2(r.size.x - 16, 24)), Color(1, 1, 1, 0.2 if active else 0.12), 14.0)
		ArtLib.rr(c, Rect2(r.end - Vector2(150.0, 126.0), Vector2(126.0, 108.0)), Tok.INK_DEEP, 28.0, Tok.GOLD if active else Color(1, 1, 1, 0.0), 4.0)
		c.draw_circle(Vector2(x + 34.0, r.position.y + 46.0), 12.0, Tok.IVORY)
		c.draw_arc(Vector2(x + 34.0, r.position.y + 46.0), 12.0, 0.0, TAU, 20, Tok.INK_DEEP, 3.0)
		_ltxt(c, str(player_names[p]).to_upper(), Vector2(x + 56.0, r.position.y + 46.0), 38, Tok.IVORY, 220.0)
		_ltxt(c, "First to %d" % world.goal, Vector2(x + 30.0, r.position.y + 106.0), 28, Tok.GOLD, 250.0)
		var txt := str(int(world.score[p]))
		c.draw_string_outline(Tok.FONT, Vector2(r.end.x - 230.0, r.position.y + 104.0), txt, HORIZONTAL_ALIGNMENT_RIGHT, 190.0, 96, 12, Color(0, 0, 0, 0.6))
		c.draw_string(Tok.FONT, Vector2(r.end.x - 230.0, r.position.y + 104.0), txt, HORIZONTAL_ALIGNMENT_RIGHT, 190.0, 96, Tok.IVORY)

func _paint_board(c: Control) -> void:
	var cs := _cs()
	var o := _origin()
	var fr := Rect2(o - Vector2(34, 34), Vector2(BOARD_W + 68, BOARD_W + 68))
	ArtLib.rr(c, Rect2(fr.position + Vector2(0, 8), fr.size), Color(0, 0, 0, 0.3), 44)
	c.draw_texture_rect(_lt["fill"], Rect2(o - Vector2(8, 8), Vector2(BOARD_W + 16, BOARD_W + 16)), true)
	_nine(c, _lt["frame"], fr, 76.0, 76.0 * 0.44)
	if str(Save.setting("quality")) != "low":
		c.draw_line(Vector2(fr.position.x + 44.0, fr.end.y - 5.0), Vector2(fr.end.x - 44.0, fr.end.y - 5.0), Color(Tok.RED, 0.9), 6.0)
		c.draw_line(Vector2(fr.position.x + 44.0, fr.position.y + 5.0), Vector2(fr.end.x - 44.0, fr.position.y + 5.0), Color(Tok.BLUE, 0.9), 6.0)
	for pass_i in 2:
		var ctex: Texture2D = _lt["cell"] if pass_i == 1 else _lt["cell_alt"]
		for i in world.cells.size():
			if ((i % world.size + i / world.size) % 2 == 0) == (pass_i == 0):
				c.draw_texture_rect(ctex, Rect2(_cell_centre(i) - Vector2(cs, cs) * 0.5, Vector2(cs, cs)), false)
	for i in world.cells.size():
		var ctr := _cell_centre(i)
		var v: int = int(world.cells[i])
		if v >= 0:
			var k := float(_shown.get(i, 1.0))
			var grow := 1.0 + (1.0 - k) * 0.35
			_piece(c, ctr, cs * 0.36 * grow, v, 0.3 + 0.7 * k)
			if i == world.last_cell:
				var lsz := cs * 0.36 * 2.0 / 0.875 * 1.05
				c.draw_texture_rect(_lt["last_ring"], Rect2(ctr - Vector2(lsz, lsz) * 0.5, Vector2(lsz, lsz)), false)
	for f in _fx:
		var t := float(f["t"]) / float(f["life"])
		var a := 1.0 - t
		var pts: Array = f["cells"]
		for j in range(pts.size() - 1):
			var pa := _cell_centre(int(pts[j]))
			var pb := _cell_centre(int(pts[j + 1]))
			var ln := pa.distance_to(pb)
			c.draw_set_transform((pa + pb) * 0.5, (pb - pa).angle(), Vector2.ONE)
			c.draw_texture_rect(_lt["win_line"], Rect2(-ln * 0.5 - cs * 0.3, -cs * 0.17, ln + cs * 0.6, cs * 0.34), false, Color(P_COL[int(f["p"])], a))
			c.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
		for q in pts:
			var rs := cs * (0.9 + 0.35 * t)
			var qc := _cell_centre(int(q))
			c.draw_texture_rect(_lt["win_ring"], Rect2(qc - Vector2(rs, rs) * 0.5, Vector2(rs, rs)), false, Color(1, 1, 1, a))
			var bi := mini(5, int(t * 6.0))
			var bsz := cs * 1.1
			c.draw_texture_rect_region(_lt["burst_strip"], Rect2(qc - Vector2(bsz, bsz) * 0.5, Vector2(bsz, bsz)), Rect2(bi * 192.0, 0, 192, 192))

func _piece(c: CanvasItem, ctr: Vector2, r: float, ci: int, alpha: float) -> void:
	var sz := 2.0 * r / 0.875
	var rect := Rect2(ctr - Vector2(sz, sz) * 0.5, Vector2(sz, sz))
	c.draw_texture_rect(_lt["disc_shadow"], Rect2(rect.position + Vector2(r * 0.05, r * 0.1), rect.size), false, Color(1, 1, 1, alpha))
	c.draw_texture_rect(_lt["disc_" + str(CNAMES[ci])], rect, false, Color(1, 1, 1, alpha))

func _paint_palette(c: Control, p: int) -> void:
	var active: bool = world.current == p and not world.over
	var flip := p == 1
	if flip:
		c.draw_set_transform_matrix(Transform2D(PI, Vector2(1080.0, 2.0 * 385.0)))
	for k in colors:
		var r := _palette_rect(p, k)
		var sel: bool = int(pick[p]) == k
		var rr := r
		if flip:
			rr = _palette_rect(1, k)
		ArtLib.rr(c, Rect2(rr.position + Vector2(0, 6), rr.size), Color(0, 0, 0, 0.3), 36)
		ArtLib.rr(c, rr, Color(0, 0, 0, 0.35 if active else 0.2), 36, Tok.GOLD if (sel and active) else Color(1, 1, 1, 0.2), 8.0 if (sel and active) else 3.0)
		_piece(c, rr.get_center(), 52.0 if sel else 44.0, k, 1.0 if active else 0.5)
	c.draw_set_transform_matrix(Transform2D.IDENTITY)
