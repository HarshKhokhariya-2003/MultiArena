extends GameBase
## Hungry Hippos: tap to snap your hippo's jaws and collect the marbles rolling around the shared bowl. Gold marbles are
## worth three. Against the computer the whole screen is your tap zone; with two players each takes one half.

const HEADER_Y := 36.0
const P_COL := [Tok.RED, Tok.BLUE]

var world: HhWorld
var level := "medium"
var arena: Dictionary
var seconds := 60
var amount := "normal"
var speedup := true
var quick := false
var started := false
var _vp := Vector2(1080, 2409)
var _c := Vector2(540, 1325)
var _sv: Control
var _gv: Control
var _fx: Array = []
var _time := 0.0
var _end_t := -1.0
var _bite := [0.0, 0.0]

func _game_setup() -> void:
	game_id = "hungryHippos"
	sound_pack = "hungryHippos"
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
	touch.max_per_player = 4
	touch.touch_began.connect(_on_began)
	_new_match()
	get_viewport().size_changed.connect(_layout)

func _game_reset() -> void:
	_new_match()

func _read_args() -> void:
	var a := Router.args
	level = HhConfig.level_for(difficulty, str(a.get("strength", "auto")))
	seconds = int(str(a.get("seconds", "60")))
	amount = str(a.get("marbles", "normal"))
	if not HhConfig.AMOUNTS.has(amount):
		amount = "normal"
	speedup = str(a.get("speedup", "on")) == "on"
	arena = HhConfig.arena(str(a.get("arena", "wood")))
	quick = str(a.get("motion", "full")) == "quick" or bool(Save.setting("reduce_motion"))

func _new_match() -> void:
	_read_args()
	_fx = []
	_end_t = -1.0
	started = false
	_bite = [0.0, 0.0]
	world = HhWorld.new(randi() & 0x7fffffff, float(seconds), int(HhConfig.AMOUNTS[amount]), speedup, level if mode == "ai" else "")
	_layout()
	if _sv != null:
		_sv.queue_redraw()

func _layout() -> void:
	_vp = get_viewport_rect().size
	_c = Vector2(_vp.x * 0.5, 1325.0)
	var zones: Array[Dictionary] = []
	if mode == "local":
		zones.append({"player": 1, "rect": Rect2(0, 0, _vp.x, _c.y)})
		zones.append({"player": 0, "rect": Rect2(0, _c.y, _vp.x, _vp.y)})
	else:
		zones.append({"player": 0, "rect": Rect2(Vector2.ZERO, _vp)})
	touch.set_zones(zones)
	if _sv != null:
		_sv.queue_redraw()

func _on_began(p: int, _i: int, _pos: Vector2) -> void:
	if not started or life.state != MatchLifecycle.State.PLAYING or world.over:
		return
	snap(p)

## Used by input and the tests.
func snap(p: int) -> bool:
	if world.snap(p):
		Save.haptic(8)
		return true
	return false

func _game_step(dt: float) -> void:
	if not started:
		started = true
	world.step(dt)
	for e in world.drain():
		_on_event(e)
	if world.over and _end_t < 0.0:
		_end_t = 0.0

func _game_process(d: float, _a: float) -> void:
	_time += d
	for f in _fx:
		f["t"] += d
	_fx = _fx.filter(func(f: Dictionary) -> bool: return float(f["t"]) < float(f["life"]))
	for p in 2:
		_bite[p] = maxf(0.0, float(_bite[p]) - d * 5.0)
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
	life.scores = [int(world.hip[0]["score"]), int(world.hip[1]["score"])]
	life.finish_match(world.winner())

func _game_stats_line() -> String:
	var a: Dictionary = world.hip[0]
	var b: Dictionary = world.hip[1]
	return "Marbles %d : %d  ·  Gold %d : %d  ·  Best chomp %d : %d" % [a["caught"], b["caught"], a["golds"], b["golds"], a["best_multi"], b["best_multi"]]

func _on_event(e: Dictionary) -> void:
	match str(e["k"]):
		"snap":
			Audio.play("hungryHippos/snap", "Gameplay", -6.0, 0.06)
			_bite[int(e["p"])] = 1.0
		"catch":
			var p: int = int(e["p"])
			var gold: bool = bool(e["gold"])
			Audio.play("hungryHippos/gold" if gold else "hungryHippos/chomp", "Gameplay", -3.0, 0.06)
			if p == 0 or mode == "local":
				Save.haptic(16 if gold else 10)
			var pos: Vector2 = _c + (e["pos"] as Vector2)
			var txt := "+%d" % int(e["pts"])
			if bool(e["multi"]):
				txt = "DOUBLE +%d" % int(e["pts"])
			elif gold:
				txt = "GOLD +%d" % int(e["pts"])
			_fx.append({"kind": "text", "pos": pos, "text": txt, "t": 0.0, "life": 0.9, "col": Tok.GOLD if gold else Tok.IVORY})
			_fx.append({"kind": "burst", "pos": pos, "t": 0.0, "life": 0.5, "col": P_COL[p]})
		"over":
			Audio.play("hungryHippos/end", "Gameplay", -3.0)

# ---- painting -------------------------------------------------------------------------------
func _col(h: String) -> Color:
	return Color(h)

func _paint_static() -> void:
	var c := _sv
	var top := _col(str(arena["bg_top"]))
	var bottom := _col(str(arena["bg_bottom"]))
	var bands := 28
	for i in bands:
		var y0 := _vp.y * i / bands
		c.draw_rect(Rect2(0, y0, _vp.x, _vp.y / bands + 1.0), top.lerp(bottom, float(i) / (bands - 1)))
	var r := RandomNumberGenerator.new()
	r.seed = 9
	for k in 30:
		c.draw_circle(Vector2(r.randf() * _vp.x, r.randf() * _vp.y), r.randf_range(10.0, 40.0), Color(1, 1, 1, 0.04))
	# The bowl: shadow, rim, floor.
	var R := HhWorld.R
	c.draw_circle(_c + Vector2(0, 16), R + 56.0, Color(0, 0, 0, 0.35))
	c.draw_circle(_c, R + 50.0, _col(str(arena["rim"])))
	c.draw_arc(_c, R + 36.0, 0.0, TAU, 96, _col(str(arena["rim2"])), 10.0, true)
	c.draw_circle(_c, R + 8.0, Color(0, 0, 0, 0.35))
	var floor_top := _col(str(arena["top"]))
	var floor_bottom := _col(str(arena["bottom"]))
	var rings := 14
	for i in rings:
		var t := float(i) / (rings - 1)
		c.draw_circle(_c, lerpf(R, 40.0, t), floor_top.lerp(floor_bottom, t))
	c.draw_arc(_c, R * 0.5, 0.0, TAU, 72, Color(1, 1, 1, 0.08), 5.0, true)
	c.draw_arc(_c, R * 0.22, 0.0, TAU, 48, Color(1, 1, 1, 0.1), 5.0, true)
	# Duel identity: red half under player one (bottom), blue half under player two (top).
	for p in 2:
		var half := PackedVector2Array()
		for k in 33:
			var a := PI * float(k) / 32.0 * (1.0 if p == 0 else -1.0)
			half.append(_c + Vector2(cos(a), sin(a)) * R)
		c.draw_colored_polygon(half, Color(P_COL[p], 0.12))
	var floor_c := _col(str(arena["floor"]))
	c.draw_circle(_c, 16.0, Color(floor_c, 0.5))

func _paint() -> void:
	var c := _gv
	if world == null:
		return
	_paint_header(c)
	for p in 2:
		_paint_tray(c, p)
	for m in world.marbles:
		_paint_marble(c, _c + (m["pos"] as Vector2), bool(m["gold"]), int(m["col"]), 1.0)
	for p in 2:
		_paint_hippo(c, p)
	c.draw_set_transform_matrix(Transform2D.IDENTITY)
	for f in _fx:
		_paint_fx(c, f)

func _ltxt(c: CanvasItem, s: String, left: Vector2, size: int, col: Color, w: float = 360.0, align: int = HORIZONTAL_ALIGNMENT_LEFT) -> void:
	c.draw_string(Tok.FONT, left + Vector2(0.0, size * 0.36), s, align, w, size, col)

func _paint_header(c: Control) -> void:
	for p in 2:
		var x := 150.0 + p * 466.0
		var r := Rect2(x, HEADER_Y, 440.0, 144.0)
		var lead: bool = int(world.hip[p]["score"]) > int(world.hip[1 - p]["score"])
		ArtLib.rr(c, Rect2(r.position + Vector2(0, 8), r.size), Tok.INK_DEEP, 30)
		ArtLib.rr(c, r, P_COL[p].lightened(0.1) if lead else P_COL[p], 30, Tok.GOLD if lead else Tok.INK_DEEP, 6.0)
		ArtLib.rr(c, Rect2(r.position + Vector2(8, 6), Vector2(r.size.x - 16, 36.0)), Color(1, 1, 1, 0.16), 18)
		ArtLib.rr(c, Rect2(r.end.x - 40.0 - 200.0, r.position.y + 14.0, 214.0, 116.0), Tok.INK_DEEP, 30)
		c.draw_string_outline(Tok.FONT, Vector2(x + 30.0, r.position.y + 46.0 + 38 * 0.36), str(player_names[p]).to_upper(), HORIZONTAL_ALIGNMENT_LEFT, 190.0, 38, 12, Tok.INK_DEEP)
		_ltxt(c, str(player_names[p]).to_upper(), Vector2(x + 30.0, r.position.y + 46.0), 38, Tok.IVORY, 190.0)
		c.draw_string_outline(Tok.FONT, Vector2(x + 30.0, r.position.y + 106.0 + 30 * 0.36), "Marbles %d" % int(world.hip[p]["caught"]), HORIZONTAL_ALIGNMENT_LEFT, 190.0, 30, 10, Tok.INK_DEEP)
		_ltxt(c, "Marbles %d" % int(world.hip[p]["caught"]), Vector2(x + 30.0, r.position.y + 106.0), 30, Tok.IVORY, 190.0)
		var txt := str(int(world.hip[p]["score"]))
		var fs := 96 if txt.length() < 4 else 64
		c.draw_string(Tok.FONT, Vector2(r.end.x - 40.0 - 190.0, r.position.y + 104.0), txt, HORIZONTAL_ALIGNMENT_RIGHT, 190.0, fs, Tok.GOLD if lead else Tok.IVORY)
	var left := world.time_left()
	var info := "%d:%02d LEFT" % [int(ceil(left)) / 60, int(ceil(left)) % 60]
	if speedup:
		info += "  ·  SPEED x%.1f" % world.speed_factor()
	var pill := Rect2(150.0, 196.0, _vp.x - 150.0 - 24.0, 54.0)
	ArtLib.rr(c, pill, Color(Tok.INK_DEEP, 0.7), 27, Color(Tok.GOLD, 0.4), 3.0)
	_ltxt(c, info, pill.position + Vector2(0, 27), 28, Tok.RED if left < 10.0 else Tok.IVORY, pill.size.x, HORIZONTAL_ALIGNMENT_CENTER)

func _paint_marble(c: CanvasItem, pos: Vector2, gold: bool, col_i: int, s: float) -> void:
	var r := HhWorld.MR * s
	c.draw_circle(pos + Vector2(3, 6), r, Color(0, 0, 0, 0.3))
	var base := Color("F5C23A") if gold else _col(str(HhConfig.MARBLE_COLORS[col_i]))
	c.draw_circle(pos, r, base.darkened(0.35))
	c.draw_circle(pos, r * 0.88, base)
	c.draw_circle(pos + Vector2(-r * 0.3, -r * 0.35), r * 0.3, Color(1, 1, 1, 0.65))
	if gold:
		var star := PackedVector2Array()
		for k in 10:
			var a := -PI * 0.5 + TAU * k / 10.0
			star.append(pos + Vector2(cos(a), sin(a)) * (r * (0.5 if k % 2 == 0 else 0.22)))
		c.draw_colored_polygon(star, Color("FFF3B0"))

func _paint_tray(c: Control, p: int) -> void:
	var r := Rect2(60.0, 285.0 if p == 1 else 2095.0, _vp.x - 120.0, 270.0)
	ArtLib.rr(c, Rect2(r.position + Vector2(0, 8), r.size), Color(0, 0, 0, 0.3), 36)
	ArtLib.rr(c, r, Color(0, 0, 0, 0.38), 36, Color(P_COL[p], 0.7), 5.0)
	var items: Array = world.tray[p]
	var per_row := 15
	for i in items.size():
		var row := i / per_row
		var col := i % per_row
		var pos := Vector2(r.position.x + 56.0 + col * 62.0, r.position.y + 50.0 + row * 54.0)
		_paint_marble(c, pos, bool(items[i]["gold"]), int(items[i]["col"]), 0.72)
	if items.is_empty():
		_ltxt(c, "TAP TO CHOMP!" if (p == 0 or mode == "local") else "COMPUTER", r.position + Vector2(0, r.size.y * 0.5), 44, Color(1, 1, 1, 0.35), r.size.x, HORIZONTAL_ALIGNMENT_CENTER)

func _paint_hippo(c: Control, p: int) -> void:
	var hp: Dictionary = world.hip[p]
	var pal: Dictionary = HhConfig.HIPPOS[p]
	var body := _col(str(pal["body"]))
	var dark := _col(str(pal["dark"]))
	var belly := _col(str(pal["belly"]))
	var ext: float = float(hp["ext"])
	# Drawn for the bottom hippo; the top one is the same picture mirrored about the bowl's centre line.
	var xf := Transform2D(0.0, Vector2.ONE, 0.0, _c) if p == 0 else Transform2D(0.0, Vector2(1, -1), 0.0, _c)
	c.draw_set_transform_matrix(xf)
	var base_y := HhWorld.BASE
	var tip_y := base_y - HhWorld.REACH * ext
	# Body behind the bowl rim.
	c.draw_circle(Vector2(0, base_y + 96.0), 1.0, Color(0, 0, 0, 0))
	_ellipse(c, Vector2(0, base_y + 100.0), 200.0, 118.0, dark)
	_ellipse(c, Vector2(0, base_y + 92.0), 184.0, 106.0, body)
	_ellipse(c, Vector2(0, base_y + 128.0), 112.0, 52.0, belly)
	# Neck.
	ArtLib.rr(c, Rect2(-72.0, tip_y, 144.0, base_y + 60.0 - tip_y), body, 60.0, dark, 5.0)
	# Head.
	_ellipse(c, Vector2(0, tip_y), 108.0, 96.0, dark)
	_ellipse(c, Vector2(0, tip_y), 100.0, 88.0, body)
	# Ears and eyes sit at the back of the head.
	for sx in [-1.0, 1.0]:
		c.draw_circle(Vector2(sx * 74.0, tip_y + 62.0), 22.0, dark)
		c.draw_circle(Vector2(sx * 74.0, tip_y + 62.0), 14.0, belly)
		c.draw_circle(Vector2(sx * 46.0, tip_y + 30.0), 20.0, Color.WHITE)
		c.draw_circle(Vector2(sx * 46.0, tip_y + 26.0), 10.0, Tok.INK_DEEP)
		c.draw_circle(Vector2(sx * 42.0, tip_y + 22.0), 3.5, Color.WHITE)
		_ellipse(c, Vector2(sx * 28.0, tip_y - 66.0), 9.0, 6.0, dark)
	# Mouth at the front (towards the bowl's centre). Open while ready, wide on the lunge, shut on the bite.
	var st := str(hp["state"])
	var open := 0.75
	match st:
		"out":
			open = 1.0
		"hold":
			open = clampf(1.0 - float(hp["t"]) / HhWorld.HOLD_T, 0.0, 1.0) * 0.9 + 0.05
		"back":
			open = lerpf(0.05, 0.75, clampf(float(hp["t"]) / 0.2, 0.0, 1.0))
	var mw := 70.0
	var mh := 14.0 + 40.0 * open
	var mc := Vector2(0, tip_y - 42.0)
	_ellipse(c, mc, mw, mh, Color("5B1A2A"))
	if open > 0.3:
		_ellipse(c, mc + Vector2(0, mh * 0.35), mw * 0.6, mh * 0.45, Color("F08AA0"))
		for k in 5:
			var tx := -mw * 0.7 + k * mw * 0.35
			c.draw_colored_polygon(PackedVector2Array([Vector2(tx - 9, mc.y - mh * 0.8), Vector2(tx + 9, mc.y - mh * 0.8), Vector2(tx, mc.y - mh * 0.8 + 14)]), Color.WHITE)
	else:
		c.draw_line(mc + Vector2(-mw, 0), mc + Vector2(mw, 0), Tok.INK_DEEP, 8.0, true)
	c.draw_set_transform_matrix(Transform2D.IDENTITY)

func _ellipse(c: CanvasItem, ctr: Vector2, rx: float, ry: float, col: Color) -> void:
	var pts := PackedVector2Array()
	for i in 36:
		var a := TAU * i / 36.0
		pts.append(ctr + Vector2(cos(a) * rx, sin(a) * ry))
	c.draw_colored_polygon(pts, col)

func _paint_fx(c: Control, f: Dictionary) -> void:
	var t := float(f["t"]) / float(f["life"])
	var pos: Vector2 = f["pos"]
	match str(f["kind"]):
		"text":
			var col: Color = f["col"]
			col.a = 1.0 - maxf(0.0, (t - 0.55) / 0.45)
			var p := pos + Vector2(0, -90.0 * t - 30.0)
			c.draw_string_outline(Tok.FONT, p + Vector2(-300, 0), str(f["text"]), HORIZONTAL_ALIGNMENT_CENTER, 600.0, 56, 10, Color(0, 0, 0, col.a * 0.6))
			c.draw_string(Tok.FONT, p + Vector2(-300, 0), str(f["text"]), HORIZONTAL_ALIGNMENT_CENTER, 600.0, 56, col)
		"burst":
			var col2: Color = f["col"]
			for k in 10:
				var ang := TAU * k / 10.0
				c.draw_circle(pos + Vector2(cos(ang), sin(ang)) * (30.0 + 110.0 * t), 11.0 * (1.0 - t), Color(col2, 1.0 - t))
