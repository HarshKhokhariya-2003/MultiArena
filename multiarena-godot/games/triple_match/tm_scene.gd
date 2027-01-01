extends GameBase
## Triple Match: tap three objects of the same kind to clear them and score; back-to-back groups build a streak bonus. Each
## player has their own board (identical layout and refills), so it is a race: bottom board yours, top board the computer's
## or player two's (turned half a turn for sitting opposite).

const B0 := Vector2(60.0, 1290.0)
const BW := 960.0
const CY := 1270.0
const P_COL := [Tok.RED, Tok.BLUE]

var world: TmWorld
var level := "medium"
var look: Dictionary
var seconds := 90
var size_id := "normal"
var kind_id := "normal"
var quick := false
var started := false
var _vp := Vector2(1080, 2409)
var _sv: Control
var _gv: Control
var _fx: Array = []
var _end_t := -1.0
var _shake := [0.0, 0.0]
var _pop := {}
var _quality := "high"
var _time_s := 0.0

func _game_setup() -> void:
	game_id = "tripleMatch"
	_quality = str(Save.setting("quality"))
	sound_pack = "tripleMatch"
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
	touch.max_per_player = 3
	touch.touch_began.connect(_on_began)
	_new_match()
	get_viewport().size_changed.connect(_layout)

const TA := "res://assets/sprites/arcade2/triple_match/"
var _tt: Dictionary = {}

func _load_art() -> void:
	_tt.clear()
	var lid := "mint"
	for k in TmConfig.THEMES:
		if TmConfig.THEMES[k] == look:
			lid = str(k)
	_tt["plate"] = load(TA + "plate_%s.png" % lid)
	_tt["tray"] = load(TA + "tray_%s.png" % lid)
	for i in TmConfig.KINDS.size():
		_tt["gem_%d" % i] = load(TA + "gem_%d_%s.png" % [i, str(TmConfig.KINDS[i]["shape"])])
	for f in ["gem_shadow", "glow_selected", "glow_matched", "combo_burst_strip"]:
		_tt[f] = load(TA + f + ".png")

func _nine(c: CanvasItem, tex: Texture2D, r: Rect2, m: float, dm: float) -> void:
	var ts := tex.get_size()
	var xs := [r.position.x, r.position.x + dm, r.end.x - dm, r.end.x]
	var ys := [r.position.y, r.position.y + dm, r.end.y - dm, r.end.y]
	var sx := [0.0, m, ts.x - m, ts.x]
	var sy := [0.0, m, ts.y - m, ts.y]
	for i in 3:
		for j in 3:
			c.draw_texture_rect_region(tex, Rect2(xs[i], ys[j], xs[i + 1] - xs[i], ys[j + 1] - ys[j]), Rect2(sx[i], sy[j], sx[i + 1] - sx[i], sy[j + 1] - sy[j]))

func _game_reset() -> void:
	_new_match()

func _read_args() -> void:
	var a := Router.args
	level = TmConfig.level_for(difficulty, str(a.get("strength", "auto")))
	seconds = int(str(a.get("seconds", "90")))
	size_id = str(a.get("size", "normal"))
	if not TmConfig.SIZES.has(size_id):
		size_id = "normal"
	kind_id = str(a.get("kinds", "normal"))
	if not TmConfig.KIND_COUNT.has(kind_id):
		kind_id = "normal"
	look = TmConfig.theme(str(a.get("theme", "mint")))
	_load_art()
	quick = str(a.get("motion", "full")) == "quick" or bool(Save.setting("reduce_motion"))

func _new_match() -> void:
	_read_args()
	_fx = []
	_end_t = -1.0
	started = false
	_shake = [0.0, 0.0]
	_pop = {}
	var sz: Array = TmConfig.SIZES[size_id]
	world = TmWorld.new(randi() & 0x7fffffff, float(seconds), int(sz[0]), int(sz[1]), int(TmConfig.KIND_COUNT[kind_id]), level if mode == "ai" else "")
	_layout()
	if _sv != null:
		_sv.queue_redraw()

func _layout() -> void:
	_vp = get_viewport_rect().size
	var zones: Array[Dictionary] = []
	if mode == "local":
		zones.append({"player": 1, "rect": Rect2(0, 0, _vp.x, CY)})
		zones.append({"player": 0, "rect": Rect2(0, CY, _vp.x, _vp.y)})
	else:
		zones.append({"player": 0, "rect": Rect2(Vector2.ZERO, _vp)})
	touch.set_zones(zones)
	if _sv != null:
		_sv.queue_redraw()

func _cell() -> float:
	return BW / float(world.cols)

## Board space (0..BW) to screen space, per player.
func _xf(p: int) -> Transform2D:
	if p == 0:
		return Transform2D(0.0, B0)
	if mode == "local":
		return Transform2D(PI, Vector2(2.0 * 540.0 - B0.x, 2.0 * CY - B0.y))
	return Transform2D(0.0, Vector2(B0.x, 2.0 * CY - B0.y - BW))

func _cell_at(p: int, pos: Vector2) -> int:
	var q := _xf(p).affine_inverse() * pos
	var cs := _cell()
	if q.x < 0.0 or q.y < 0.0:
		return -1
	var cx := int(q.x / cs)
	var cy := int(q.y / cs)
	if cx >= world.cols or cy >= world.rows:
		return -1
	return cy * world.cols + cx

func _on_began(p: int, _i: int, pos: Vector2) -> void:
	if not started or life.state != MatchLifecycle.State.PLAYING or world.over:
		return
	var idx := _cell_at(p, pos)
	if idx >= 0:
		pick(p, idx)

## Used by input and the tests.
func pick(p: int, idx: int) -> bool:
	return world.tap(p, idx)

func _game_step(dt: float) -> void:
	if not started:
		started = true
	world.step(dt)
	for e in world.drain():
		_on_event(e)
	if world.over and _end_t < 0.0:
		_end_t = 0.0

func _game_process(d: float, _a: float) -> void:
	_time_s += d
	for f in _fx:
		f["t"] += d
	_fx = _fx.filter(func(f: Dictionary) -> bool: return float(f["t"]) < float(f["life"]))
	for p in 2:
		_shake[p] = maxf(0.0, float(_shake[p]) - d * 3.0)
	for k in _pop.keys():
		_pop[k] = float(_pop[k]) - d * 4.0
		if float(_pop[k]) <= 0.0:
			_pop.erase(k)
	if life != null and life.state == MatchLifecycle.State.PLAYING and _end_t >= 0.0:
		_end_t += d
		if _end_t > 1.0:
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
	return "Groups %d : %d  ·  Best streak %d : %d  ·  Slips %d : %d" % [world.groups[0], world.groups[1], world.best_streak[0], world.best_streak[1], world.errors[0], world.errors[1]]

func _on_event(e: Dictionary) -> void:
	var p: int = int(e.get("p", 0))
	match str(e["k"]):
		"select":
			Audio.play("tripleMatch/pick", "Gameplay", -9.0, 0.05)
			_pop[Vector2i(p, int(e["i"]))] = 1.0
			if p == 0 or mode == "local":
				Save.haptic(6)
		"deselect":
			Audio.play("tripleMatch/pick", "Gameplay", -12.0, 0.1)
		"clear":
			var st: int = int(e["streak"])
			Audio.play("tripleMatch/combo" if st >= 3 else "tripleMatch/clear", "Gameplay", -4.0, 0.04)
			if p == 0 or mode == "local":
				Save.haptic(18)
			var mid := Vector2.ZERO
			for i in e["cells"]:
				mid += _cell_centre(int(i))
				_fx.append({"kind": "burst", "p": p, "pos": _cell_centre(int(i)), "t": 0.0, "life": 0.5, "col": Color(str(TmConfig.KINDS[int(e["kind"])]["col"]))})
			mid /= 3.0
			var txt := "+%d" % int(e["pts"])
			if st >= 2:
				txt += "  x%d" % st
			_fx.append({"kind": "text", "p": p, "pos": mid, "text": txt, "t": 0.0, "life": 0.9})
		"wrong":
			Audio.play("tripleMatch/wrong", "Gameplay", -5.0)
			_shake[p] = 1.0
			if p == 0 or mode == "local":
				Save.haptic(30)
		"over":
			Audio.play("tripleMatch/end", "Gameplay", -3.0)

func _cell_centre(i: int) -> Vector2:
	var cs := _cell()
	return Vector2((i % world.cols + 0.5) * cs, (i / world.cols + 0.5) * cs)

# ---- painting -------------------------------------------------------------------------------
func _paint_static() -> void:
	var c := _sv
	var top := Color(str(look["top"]))
	var bottom := Color(str(look["bottom"]))
	var bands := 28
	for i in bands:
		var y0 := _vp.y * i / bands
		c.draw_rect(Rect2(0, y0, _vp.x, _vp.y / bands + 1.0), top.lerp(bottom, float(i) / (bands - 1)))
	var r := RandomNumberGenerator.new()
	r.seed = 4
	for k in 26:
		c.draw_circle(Vector2(r.randf() * _vp.x, r.randf() * _vp.y), r.randf_range(14.0, 50.0), Color(1, 1, 1, 0.07))
	if _quality != "low":
		ArtLib.duel_wash(c, Rect2(0.0, 0.0, _vp.x, _vp.y * 0.5), Rect2(0.0, _vp.y * 0.5, _vp.x, _vp.y * 0.5), 0.0, 0.09)
		ArtLib.spark(c, _vp * 0.5, 130.0, Color(Tok.GOLD, 0.2))

func _paint() -> void:
	var c := _gv
	if world == null:
		return
	_paint_header(c)
	for p in 2:
		_paint_board(c, p)

func _ltxt(c: CanvasItem, s: String, left: Vector2, size: int, col: Color, w: float = 360.0, align: int = HORIZONTAL_ALIGNMENT_LEFT) -> void:
	c.draw_string(Tok.FONT, left + Vector2(0.0, size * 0.36), s, align, w, size, col)

func _paint_header(c: Control) -> void:
	for p in 2:
		var x := 124.0 + p * 522.0   # 110 px gap at the centre keeps the camera cutout clear
		var r := Rect2(x, 36.0, 410.0, 144.0)
		var lead: bool = int(world.score[p]) > int(world.score[1 - p])
		var pcol: Color = P_COL[p]
		ArtLib.rr(c, Rect2(r.position + Vector2(0, 8), r.size), Tok.INK_DEEP, 30)
		ArtLib.rr(c, r, pcol.lightened(0.1) if lead else pcol.darkened(0.1), 30, Tok.GOLD if lead else Tok.INK_DEEP, 6.0)
		ArtLib.rr(c, Rect2(r.position + Vector2(8, 6), Vector2(r.size.x - 16, 22)), Color(1, 1, 1, 0.2 if lead else 0.12), 14)
		ArtLib.rr(c, Rect2(r.end.x - 240.0, r.position.y + 22.0, 210.0, 100.0), Tok.INK_DEEP, 26, Tok.GOLD if lead else Color(1, 1, 1, 0.0), 4.0)
		c.draw_circle(Vector2(x + 34.0, r.position.y + 46.0), 12.0, Tok.IVORY)
		_ltxt(c, str(player_names[p]).to_upper(), Vector2(x + 56.0, r.position.y + 46.0), 38, Tok.IVORY, 220.0)
		var sk := "Streak x%d" % int(world.streak[p]) if int(world.streak[p]) >= 2 else "Groups %d" % int(world.groups[p])
		_ltxt(c, sk, Vector2(x + 30.0, r.position.y + 106.0), 30, Tok.GOLD if lead else Tok.IVORY, 250.0)
		var txt := str(int(world.score[p]))
		var fs := 96 if txt.length() < 4 else 64
		c.draw_string_outline(Tok.FONT, Vector2(r.end.x - 230.0, r.position.y + 104.0), txt, HORIZONTAL_ALIGNMENT_RIGHT, 190.0, fs, 12, Color(0, 0, 0, 0.6))
		c.draw_string(Tok.FONT, Vector2(r.end.x - 230.0, r.position.y + 104.0), txt, HORIZONTAL_ALIGNMENT_RIGHT, 190.0, fs, Tok.GOLD if lead else Tok.IVORY)
	var left := world.time_left()
	var pill := Rect2(150.0, 196.0, _vp.x - 174.0, 54.0)
	ArtLib.rr(c, pill, Color(0, 0, 0, 0.5), 27, Color(Tok.GOLD, 0.45), 3.0)
	var bar := Rect2(pill.position + Vector2(10, 40), Vector2(pill.size.x - 20.0, 7.0))
	c.draw_rect(bar, Color(1, 1, 1, 0.15))
	c.draw_rect(Rect2(bar.position, Vector2(bar.size.x * left / world.limit, bar.size.y)), Tok.RED if left < 10.0 else Tok.GOLD)
	_ltxt(c, "%d:%02d LEFT" % [int(ceil(left)) / 60, int(ceil(left)) % 60], pill.position + Vector2(0, 20), 26, Tok.IVORY, pill.size.x, HORIZONTAL_ALIGNMENT_CENTER)

func _paint_board(c: Control, p: int) -> void:
	var cs := _cell()
	var h := cs * world.rows
	var sh := float(_shake[p])
	var off := Vector2(sin(sh * 40.0) * 14.0 * sh, 0.0)
	c.draw_set_transform_matrix(_xf(p) * Transform2D(0.0, off))
	_nine(c, _tt["tray"], Rect2(-14, -14, BW + 28, h + 28), 48.0, 24.0)
	ArtLib.rr(c, Rect2(-14, -14, BW + 28, h + 28), Color(0, 0, 0, 0.0), 36, Color(P_COL[p], 0.85), 5.0)
	var b: Array = world.boards[p]
	var sel: Array = world.sel[p]
	for i in b.size():
		var r := Rect2((i % world.cols) * cs + 7.0, (i / world.cols) * cs + 7.0, cs - 14.0, cs - 14.0)
		var chosen := sel.has(i)
		var pop := float(_pop.get(Vector2i(p, i), 0.0))
		var grow := pop * 0.08 + (0.06 if chosen else 0.0)
		var rr := r.grow(r.size.x * grow)
		if chosen:
			var gz := rr.size * 1.333
			c.draw_texture_rect(_tt["glow_selected"], Rect2(rr.get_center() - gz * 0.5, gz), false, Color(1, 1, 1, 0.7 + 0.3 * sin(_time_s * 8.0)))
		c.draw_texture_rect(_tt["plate"], rr, false)
		_shape(c, rr.get_center(), rr.size.x * 0.32, int(b[i]), chosen)
	if float(world.lock[p]) > 0.0:
		ArtLib.rr(c, Rect2(-14, -14, BW + 28, h + 28), Color(Tok.RED, 0.18), 36)
	for f in _fx:
		if int(f["p"]) == p:
			_paint_fx(c, f)
	c.draw_set_transform_matrix(Transform2D.IDENTITY)

func _shape(c: CanvasItem, ctr: Vector2, r: float, kind: int, hot: bool) -> void:
	var sz := 2.5 * r
	var rect := Rect2(ctr - Vector2(sz, sz) * 0.5, Vector2(sz, sz))
	c.draw_texture_rect(_tt["gem_shadow"], Rect2(rect.position + Vector2(0, r * 0.06), rect.size), false)
	c.draw_texture_rect(_tt["gem_%d" % kind], rect, false)

func _outline(shape: String, r: float) -> PackedVector2Array:
	var pts := PackedVector2Array()
	match shape:
		"circle":
			for i in 32:
				var a := TAU * i / 32.0
				pts.append(Vector2(cos(a), sin(a)) * r)
		"triangle":
			for i in 3:
				var a := -PI / 2.0 + TAU * i / 3.0
				pts.append(Vector2(cos(a), sin(a)) * r * 1.15 + Vector2(0, r * 0.12))
		"square":
			for i in 4:
				var a := PI / 4.0 + TAU * i / 4.0
				pts.append(Vector2(cos(a), sin(a)) * r * 1.3)
		"star":
			for i in 10:
				var a := -PI / 2.0 + TAU * i / 10.0
				pts.append(Vector2(cos(a), sin(a)) * r * (1.25 if i % 2 == 0 else 0.55))
		"diamond":
			pts = PackedVector2Array([Vector2(0, -r * 1.3), Vector2(r * 0.95, 0), Vector2(0, r * 1.3), Vector2(-r * 0.95, 0)])
		"heart":
			for i in 40:
				var t := TAU * i / 40.0
				pts.append(Vector2(16.0 * pow(sin(t), 3.0), -(13.0 * cos(t) - 5.0 * cos(2.0 * t) - 2.0 * cos(3.0 * t) - cos(4.0 * t))) * r / 14.0 + Vector2(0, -r * 0.05))
		_:
			for i in 6:
				var a := TAU * i / 6.0
				pts.append(Vector2(cos(a), sin(a)) * r * 1.2)
	return pts

func _paint_fx(c: Control, f: Dictionary) -> void:
	var t := float(f["t"]) / float(f["life"])
	var pos: Vector2 = f["pos"]
	if str(f["kind"]) == "text":
		var a := 1.0 - maxf(0.0, (t - 0.55) / 0.45)
		var at := pos + Vector2(-300, -70.0 * t)
		c.draw_string_outline(Tok.FONT, at, str(f["text"]), HORIZONTAL_ALIGNMENT_CENTER, 600.0, 64, 12, Color(0, 0, 0, a * 0.6))
		c.draw_string(Tok.FONT, at, str(f["text"]), HORIZONTAL_ALIGNMENT_CENTER, 600.0, 64, Color(Tok.GOLD, a))
	else:
		var fi := mini(7, int(t * 8.0))
		var bs := _cell() * 1.4
		c.draw_texture_rect_region(_tt["combo_burst_strip"], Rect2(pos - Vector2(bs, bs) * 0.5, Vector2(bs, bs)), Rect2(fi * 256.0, 0, 256, 256), Color(1, 1, 1, 1.0 - t * 0.5))
