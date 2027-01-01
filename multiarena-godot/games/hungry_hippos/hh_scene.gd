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

const HA := "res://assets/sprites/arcade2/hungry_hippos/"
var _ht: Dictionary = {}

func _load_art() -> void:
	_ht.clear()
	var aid := "wood"
	for k in HhConfig.ARENAS:
		if HhConfig.ARENAS[k] == arena:
			aid = str(k)
	_ht["bowl"] = load(HA + "bowl_%s.png" % aid)
	for pl in [1, 2]:
		_ht["body%d" % pl] = load(HA + "body_p%d.png" % pl)
		_ht["neck%d" % pl] = load(HA + "neck_p%d.png" % pl)
		_ht["tray%d" % pl] = load(HA + "tray_p%d.png" % pl)
		for st in ["open0", "open1", "open2", "open3", "open4", "open5", "happy", "sad"]:
			_ht["head%d_%s" % [pl, st]] = load(HA + "head_p%d_%s.png" % [pl, st])
	for i in 7:
		_ht["marble_%d" % i] = load(HA + "marble_%d.png" % i)
	for f in ["marble_gold", "marble_shadow", "chomp_burst_strip", "gold_sparkle_strip"]:
		_ht[f] = load(HA + f + ".png")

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
	_load_art()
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
	# The bowl: one baked sprite (shadow, rim, floor and guide rings), 1 px = 1 game unit.
	c.draw_texture_rect(_ht["bowl"], Rect2(_c - Vector2(560, 560), Vector2(1120, 1120)), false)
	# Duel identity: red half under player one (bottom), blue half under player two (top).
	for p in 2:
		var half := PackedVector2Array()
		for k in 33:
			var a := PI * float(k) / 32.0 * (1.0 if p == 0 else -1.0)
			half.append(_c + Vector2(cos(a), sin(a)) * HhWorld.R)
		c.draw_colored_polygon(half, Color(P_COL[p], 0.10))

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
		var x := 124.0 + p * 522.0   # 110 px gap at the centre keeps the camera cutout clear
		var r := Rect2(x, HEADER_Y, 410.0, 144.0)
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
	var sz := 2.5 * HhWorld.MR * s
	var sh: Texture2D = _ht["marble_shadow"]
	c.draw_texture_rect(sh, Rect2(pos + Vector2(3, 6) - Vector2(sz, sz) * 0.5, Vector2(sz, sz)), false)
	var tex: Texture2D = _ht["marble_gold"] if gold else _ht["marble_%d" % (col_i % 7)]
	c.draw_texture_rect(tex, Rect2(pos - Vector2(sz, sz) * 0.5, Vector2(sz, sz)), false)

func _paint_tray(c: Control, p: int) -> void:
	var r := Rect2(60.0, 285.0 if p == 1 else 2095.0, _vp.x - 120.0, 270.0)
	c.draw_texture_rect(_ht["tray%d" % (p + 1)], r, false)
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
	var ext: float = float(hp["ext"])
	var pl := p + 1
	# Drawn for the bottom hippo; the top one is the same picture mirrored about the bowl's centre line.
	var xf := Transform2D(0.0, Vector2.ONE, 0.0, _c) if p == 0 else Transform2D(0.0, Vector2(1, -1), 0.0, _c)
	c.draw_set_transform_matrix(xf)
	var base_y := HhWorld.BASE
	var tip_y := base_y - HhWorld.REACH * ext
	# Body behind the bowl rim.
	var bt: Texture2D = _ht["body%d" % pl]
	c.draw_texture_rect(bt, Rect2(Vector2(-240.0, base_y + 100.0 - 160.0), Vector2(480, 320)), false)
	# Neck: a vertical strip, 144 units wide, tiled along its length.
	var neck_top := tip_y + 105.0
	var neck_len := base_y + 60.0 - neck_top
	if neck_len > 0.0:
		c.draw_set_transform_matrix(xf * Transform2D(0.0, Vector2(0.8, 0.8), 0.0, Vector2(0.0, neck_top)))
		c.draw_texture_rect(_ht["neck%d" % pl], Rect2(-90.0, 0.0, 180.0, neck_len / 0.8), true)
		c.draw_set_transform_matrix(xf)
	# Head frame from the engine's bite state (visual only).
	var st := str(hp["state"])
	var frame := "open4"
	match st:
		"out":
			frame = "open5"
		"hold":
			frame = "open%d" % clampi(int(round(5.0 * (1.0 - float(hp["t"]) / HhWorld.HOLD_T))), 0, 5)
		"back":
			frame = "open%d" % clampi(int(round(4.0 * clampf(float(hp["t"]) / 0.2, 0.0, 1.0))), 0, 4)
	if world.over:
		var mine := int(world.hip[p]["score"])
		var theirs := int(world.hip[1 - p]["score"])
		frame = "happy" if mine > theirs else ("sad" if mine < theirs else "open4")
	c.draw_texture_rect(_ht["head%d_%s" % [pl, frame]], Rect2(Vector2(-160.0, tip_y + 105.0 - 215.0), Vector2(320, 320)), false)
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
			var fi := mini(7, int(t * 8.0))
			c.draw_texture_rect_region(_ht["chomp_burst_strip"], Rect2(pos - Vector2(128, 128), Vector2(256, 256)), Rect2(fi * 256.0, 0, 256, 256), Color(f["col"], 1.0 - t * 0.4))
