extends GameBase
## Memory Match: flip two cards, keep the pair when they match. Versus the computer or a friend (same device), plus Solo,
## Time Attack, Limited Moves, Preview and a 30-level challenge ladder.

const HEADER_Y := 36.0
const BOARD_TOP := 300.0
const CARD_RATIO := 1.22
const P_COL := [Tok.RED, Tok.BLUE]
const CREAM := Color("F5EFE0")

var mode_id := "versus"
var coll := "animals"
var env: Dictionary
var level := "medium"
var board_id := "medium"
var turn_rule := "again"
var time_s := 90
var move_rule := "normal"
var challenge_no := 1
var quick := false
var engine: MmEngine
var brain: MmAI
var started := false
var _vp := Vector2(1080, 2409)
var _sv: Control
var _gv: Control
var _rects: Array[Rect2] = []
var _panel := Rect2()
var _quality := "high"
var _flip: Array = []
var _shake: Array = []
var _pop: Array = []
var _face_of: Array[int] = []
var _tasks: Array = []
var _fx: Array = []
var _end_t := -1.0
var _time := 0.0
var _session := 0
var _hint := ""
var _hint_t := 0.0
var _title_note := ""

func _game_setup() -> void:
	game_id = "memoryMatch"
	_quality = str(Save.setting("quality"))
	sound_pack = "memory"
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

const MA := "res://assets/sprites/casual2/memory_match/"
var _mt: Dictionary = {}

func _load_art() -> void:
	var eid := str(Router.args.get("env", "wood"))
	if not MmEnv.ENVS.has(eid):
		eid = "wood"
	_mt["bg"] = load(MA + "bg_%s.png" % eid)
	_mt["panel"] = load(MA + "panel_%s.png" % eid)
	_mt["back"] = load(MA + "card_back_%s.png" % coll)
	_mt["blank"] = load(MA + "card_blank.png")
	_mt["shadow"] = load(MA + "card_shadow.png")
	_mt["faces"] = load(MA + "faces_%s.png" % coll)
	_mt["rim"] = load(MA + "rim_match.png")
	_mt["glow"] = load(MA + "glow_match.png")

func _nine(c: CanvasItem, tex: Texture2D, r: Rect2, m: float) -> void:
	var ts := tex.get_size()
	var xs := [r.position.x, r.position.x + m, r.end.x - m, r.end.x]
	var ys := [r.position.y, r.position.y + m, r.end.y - m, r.end.y]
	var sx := [0.0, m, ts.x - m, ts.x]
	var sy := [0.0, m, ts.y - m, ts.y]
	for i in 3:
		for j in 3:
			c.draw_texture_rect_region(tex, Rect2(xs[i], ys[j], xs[i + 1] - xs[i], ys[j + 1] - ys[j]), Rect2(sx[i], sy[j], sx[i + 1] - sx[i], sy[j + 1] - sy[j]))

func _game_reset() -> void:
	_new_match()

func _read_args() -> void:
	var a := Router.args
	mode_id = str(a.get("mode_id", a.get("play", "versus")))
	if not MmConfig.MODES.has(mode_id):
		mode_id = "versus"
	board_id = str(a.get("board", "medium"))
	if not MmConfig.BOARD_IDS.has(board_id):
		board_id = "medium"
	level = MmConfig.level_for(difficulty, str(a.get("strength", "auto")))
	coll = str(a.get("collection", "animals"))
	if not MmFaces.COLLECTIONS.has(coll):
		coll = "animals"
	env = MmEnv.get_env(str(a.get("env", "wood")))
	turn_rule = str(a.get("turnRule", "again"))
	time_s = int(str(a.get("timeLimit", "90")))
	move_rule = str(a.get("moveRule", "normal"))
	challenge_no = clampi(int(str(a.get("challenge", "1"))), 1, MmConfig.LADDER.size())
	quick = str(a.get("motion", "full")) == "quick" or bool(Save.setting("reduce_motion"))

func _new_match() -> void:
	_read_args()
	_load_art()
	_session += 1
	_tasks = []
	_fx = []
	_end_t = -1.0
	_hint = ""
	started = false
	var seed_ := randi() & 0x7fffffff
	var cfg := MmConfig.engine_config(mode_id, board_id, turn_rule, time_s, move_rule, seed_, true, challenge_no)
	engine = MmEngine.new(cfg)
	brain = MmAI.new(level, seed_ + 17)
	# Which pictures appear: a seeded pick from the collection, one per pair.
	var n := MmFaces.face_count(coll)
	var order := MmEngine.order(n, seed_ + 5)
	_face_of = []
	for p in engine.pairs():
		_face_of.append(order[p % n])
	_flip = []
	_shake = []
	_pop = []
	for i in engine.card_count():
		_flip.append(0.0)
		_shake.append(0.0)
		_pop.append(0.0)
	if engine.phase == "preview":
		for i in engine.card_count():
			brain.observe(i, engine.identity[i])
	_layout()
	if _sv != null:
		_sv.queue_redraw()

func _two_players() -> bool:
	return int(engine.cfg["players"]) == 2

func _vs_ai() -> bool:
	return _two_players() and mode == "ai"

func _layout() -> void:
	_vp = get_viewport_rect().size
	touch.set_zones([{"player": 0, "rect": Rect2(Vector2.ZERO, _vp)}])
	_rects = []
	if engine == null:
		return
	var rows := int(engine.cfg["rows"])
	var cols := int(engine.cfg["cols"])
	var avail := Rect2(40.0, BOARD_TOP + 30.0, _vp.x - 80.0, _vp.y - BOARD_TOP - 110.0)
	var gap := 14.0 if rows * cols > 24 else 20.0
	var cw := (avail.size.x - gap * (cols - 1)) / cols
	cw = minf(cw, 300.0)
	# Cards grow taller (up to 1.45x their width) to use the free height, and shrink to fit when short of it.
	var ch := clampf((avail.size.y - gap * (rows - 1)) / rows, cw * 1.15, cw * 1.45)
	if ch * rows + gap * (rows - 1) > avail.size.y:
		ch = (avail.size.y - gap * (rows - 1)) / rows
		cw = minf(cw, ch / 1.15)
	var gw := cw * cols + gap * (cols - 1)
	var gh := ch * rows + gap * (rows - 1)
	var o := Vector2(avail.position.x + (avail.size.x - gw) * 0.5, avail.position.y + (avail.size.y - gh) * 0.3)
	for r in rows:
		for c in cols:
			_rects.append(Rect2(o + Vector2(c * (cw + gap), r * (ch + gap)), Vector2(cw, ch)))
	_panel = Rect2(o - Vector2(26, 26), Vector2(gw + 52, gh + 52))
	if _sv != null:
		_sv.queue_redraw()

# ---- timing ---------------------------------------------------------------------------------
func _after(sec: float, fn: Callable) -> void:
	_tasks.append({"left": sec, "fn": fn, "session": _session})

func _run_tasks(d: float) -> void:
	for t in _tasks:
		t["left"] = float(t["left"]) - d
	for guard in 32:
		var idx := -1
		for i in _tasks.size():
			if float(_tasks[i]["left"]) <= 0.0 and (idx < 0 or float(_tasks[i]["left"]) < float(_tasks[idx]["left"])):
				idx = i
		if idx < 0:
			return
		var t: Dictionary = _tasks[idx]
		_tasks.remove_at(idx)
		if int(t["session"]) == _session:
			(t["fn"] as Callable).call()

func _game_process(d: float, _a: float) -> void:
	_time += d
	if _hint_t > 0.0:
		_hint_t = maxf(0.0, _hint_t - d)
	var spd := (1.0 / 0.12) if quick else (1.0 / 0.26)
	for i in _flip.size():
		var target := _target_flip(i)
		_flip[i] = move_toward(float(_flip[i]), target, d * spd)
		_shake[i] = maxf(0.0, float(_shake[i]) - d)
		_pop[i] = maxf(0.0, float(_pop[i]) - d * 2.0)
	for f in _fx:
		f["t"] += d
	_fx = _fx.filter(func(f: Dictionary) -> bool: return float(f["t"]) < float(f["life"]))
	if life != null and life.state == MatchLifecycle.State.PLAYING:
		if not started:
			started = true
			if engine.phase == "playing":
				_after(0.2, _maybe_ai_turn)
		var r := engine.tick(d * 1000.0)
		if bool(r["preview_ended"]):
			Audio.play("memory/select", "Gameplay", -4.0)
			_after(0.9, _maybe_ai_turn)
		if not (r["auto"] as Dictionary).is_empty():
			_after_resolve(r["auto"])
		_run_tasks(d)
		if engine.is_over() and _end_t < 0.0:
			_end_t = 0.0
		if _end_t >= 0.0:
			_end_t += d
			if _end_t > 1.1:
				_end_match()
	_gv.queue_redraw()

func _target_flip(i: int) -> float:
	if engine.phase == "preview" and not started:
		return 0.0
	return 0.0 if engine.state[i] == MmEngine.DOWN else 1.0

# ---- input and moves ------------------------------------------------------------------------
func _card_at(pos: Vector2) -> int:
	for i in _rects.size():
		if _rects[i].has_point(pos):
			return i
	return -1

func _on_began(_p: int, _i: int, pos: Vector2) -> void:
	if not started or life.state != MatchLifecycle.State.PLAYING:
		return
	if engine.phase == "preview":
		engine.end_preview()
		Audio.play("memory/select", "Gameplay", -4.0)
		_after(0.5, _maybe_ai_turn)
		return
	if _vs_ai() and engine.current == 1:
		_hint = "Wait for the computer"
		_hint_t = 1.0
		return
	var i := _card_at(pos)
	if i >= 0:
		_flip_card(i)

## Used by input, the computer and the tests: flips card i for whoever's turn it is.
func _flip_card(i: int) -> bool:
	var r := engine.select(i)
	if not bool(r["ok"]):
		return false
	brain.observe(i, int(r["identity"]))
	Audio.play("memory/flip", "Gameplay", -3.0, 0.05)
	Save.haptic(6)
	if str(r["stage"]) == "second":
		var pair := bool(r["match"])
		var fa := int(r["first"])
		if not pair:
			_after(0.32, func() -> void:
				Audio.play("memory/miss", "Gameplay", -6.0)
				_shake[fa] = 0.4
				_shake[i] = 0.4)
		_after(0.55 if pair else 0.95, _resolve_pending)
	return true

func _resolve_pending() -> void:
	if engine == null or not engine.resolving():
		return
	_after_resolve(engine.resolve())

func _after_resolve(res: Dictionary) -> void:
	if res.is_empty():
		return
	var a: int = res["a"]
	var b: int = res["b"]
	if bool(res["match"]):
		brain.discard([a, b])
		_pop[a] = 1.0
		_pop[b] = 1.0
		var streak := int(res["streak"])
		Audio.play("memory/combo" if streak >= 2 else "memory/match", "Gameplay", -2.0)
		Save.haptic(18)
		var mid := (_rects[a].get_center() + _rects[b].get_center()) * 0.5
		_fx.append({"kind": "burst", "pos": mid, "t": 0.0, "life": 0.7, "col": P_COL[int(res["seat"])] if _two_players() else Tok.GOLD})
		_fx.append({"kind": "text", "pos": mid, "text": "MATCH!" if streak < 2 else "x%d STREAK" % streak, "t": 0.0, "life": 1.0, "col": Tok.GOLD})
	brain.end_turn()
	if str(res["ended"]) != "":
		return
	if int(res["next"]) != int(res["seat"]) and _two_players():
		_hint = ""
	_after(0.45, _maybe_ai_turn)

# ---- the computer's turn --------------------------------------------------------------------
func _ai_active() -> bool:
	return engine != null and _vs_ai() and engine.current == 1 and engine.phase == "playing" and not engine.resolving()

func _maybe_ai_turn() -> void:
	if not _ai_active() or engine.first_index() >= 0:
		return
	var s := _session
	_after(brain.think_ms() / 1000.0, func() -> void:
		if s == _session:
			_ai_first())

func _ai_first() -> void:
	if not _ai_active() or engine.first_index() >= 0:
		return
	var a := brain.choose_first(engine.face_down_indices())
	if not _flip_card(a):
		return
	var s := _session
	_after(brain.think_ms() / 1000.0 * 0.85, func() -> void:
		if s == _session:
			_ai_second(a))

func _ai_second(a: int) -> void:
	if not _ai_active() or engine.first_index() != a:
		return
	var b := brain.choose_second(engine.face_down_indices(), a, engine.identity[a])
	_flip_card(b)

# ---- match end ------------------------------------------------------------------------------
func _end_match() -> void:
	if life.state != MatchLifecycle.State.PLAYING:
		return
	_end_t = -1.0
	var w := engine.winner()
	life.scores = [int(engine.scores[0]), int(engine.scores[1])]
	result_title = ""
	result_score = ""
	if not _two_players():
		if w == 0:
			Audio.play("memory/done", "Gameplay", -2.0)
			result_title = "CLEARED!"
			result_score = "%d tries" % engine.attempts
		else:
			result_title = "TIME'S UP" if engine.end_reason == "timeout" else "OUT OF TRIES"
			result_score = "%d / %d pairs" % [engine.scores[0], engine.pairs()]
		life.finish_match(0 if w == 0 else -1)
	else:
		life.finish_match(w)

func _clock_text(ms: float) -> String:
	var s := int(ceil(ms / 1000.0)) if ms >= 0.0 else 0
	return "%d:%02d" % [s / 60, s % 60]

func _game_stats_line() -> String:
	var sec := int(engine.clock_ms / 1000.0)
	if _two_players():
		return "Pairs %d : %d  ·  Longest streak %d : %d  ·  %d tries" % [engine.scores[0], engine.scores[1], engine.longest[0], engine.longest[1], engine.attempts]
	return "%d / %d pairs  ·  %d tries  ·  Accuracy %d%%  ·  %d:%02d  ·  Longest streak %d" % [engine.scores[0], engine.pairs(), engine.attempts, int(engine.accuracy(0) * 100.0), sec / 60, sec % 60, engine.longest[0]]

# ---- painting -------------------------------------------------------------------------------
func _c(hex: String) -> Color:
	return Color(hex)

func _paint_static() -> void:
	var c := _sv
	var top := _c(str(env["top"]))
	var bottom := _c(str(env["bottom"]))
	if _mt.get("bg") != null:
		c.draw_texture_rect(_mt["bg"], Rect2(Vector2.ZERO, _vp), false)
		if _panel.size.x > 0.0:
			_nine(c, _mt["panel"], _panel.grow(22.0), 84.0)
		return
	var bands := 28
	for i in bands:
		var y0 := _vp.y * i / bands
		c.draw_rect(Rect2(0, y0, _vp.x, _vp.y / bands + 1.0), top.lerp(bottom, float(i) / (bands - 1)))
	var r := RandomNumberGenerator.new()
	r.seed = 33
	match str(env["deco"]):
		"planks":
			for k in range(0, 14):
				var x := k * _vp.x / 13.0
				c.draw_rect(Rect2(x - 2, 0, 5, _vp.y), Color(0, 0, 0, 0.22))
				for g in 5:
					var gx := x + r.randf_range(14.0, _vp.x / 13.0 - 14.0)
					c.draw_line(Vector2(gx, 0), Vector2(gx + r.randf_range(-20, 20), _vp.y), Color(0, 0, 0, 0.07), 3.0)
		"veins":
			for k in 9:
				var p := Vector2(r.randf() * _vp.x, 0)
				var pts := PackedVector2Array()
				for s in 24:
					p += Vector2(r.randf_range(-40, 40), _vp.y / 23.0)
					pts.append(p)
				c.draw_polyline(pts, Color(0.35, 0.3, 0.5, 0.12), 3.0, true)
		"stripes":
			for k in range(0, 14):
				c.draw_rect(Rect2(k * _vp.x / 13.0 - 30.0, 0, 60, _vp.y), Color(1, 1, 1, 0.09))
		"panels":
			for gx in range(0, int(_vp.x) + 1, 270):
				c.draw_line(Vector2(gx, 0), Vector2(gx, _vp.y), Color(1, 1, 1, 0.07), 4.0)
			for gy in range(0, int(_vp.y) + 1, 270):
				c.draw_line(Vector2(0, gy), Vector2(_vp.x, gy), Color(1, 1, 1, 0.07), 4.0)
			for gx in range(0, int(_vp.x) + 1, 270):
				for gy in range(0, int(_vp.y) + 1, 270):
					c.draw_circle(Vector2(gx + 14, gy + 14), 5.0, Color(1, 1, 1, 0.12))
		"waves":
			for k in 16:
				var y := _vp.y * (0.06 + k * 0.06)
				var pts := PackedVector2Array()
				for s in 28:
					pts.append(Vector2(s * _vp.x / 27.0, y + sin(s * 0.9 + k) * 14.0))
				c.draw_polyline(pts, Color(1, 1, 1, 0.12), 4.0, true)
		"grid":
			for gx in range(0, int(_vp.x) + 1, 120):
				c.draw_line(Vector2(gx, 0), Vector2(gx, _vp.y), Color("35F0D2", 0.07), 3.0)
			for gy in range(0, int(_vp.y) + 1, 120):
				c.draw_line(Vector2(0, gy), Vector2(_vp.x, gy), Color("F052D2", 0.06), 3.0)
	if _panel.size.x > 0.0:
		var pc := _c(str(env["panel"]))
		ArtLib.rr(c, Rect2(_panel.position + Vector2(0, 10), _panel.size), Color(0, 0, 0, 0.35), 48)
		ArtLib.rr(c, _panel, pc, 48, Color(1, 1, 1, 0.14), 4.0)
		if _quality != "low":
			var ph := Rect2(_panel.position, Vector2(_panel.size.x, _panel.size.y * 0.5))
			ArtLib.duel_wash(c, ph, Rect2(ph.position + Vector2(0, ph.size.y), ph.size), 48, 0.07 if _two_players() else 0.0)
			ArtLib.spark(c, _panel.get_center(), 110.0, Color(Tok.GOLD, 0.2))

func _ltxt(c: CanvasItem, s: String, left: Vector2, size: int, col: Color, w: float = 360.0, align: int = HORIZONTAL_ALIGNMENT_LEFT) -> void:
	c.draw_string(Tok.FONT, left + Vector2(0.0, size * 0.36), s, align, w, size, col)

func _num(c: CanvasItem, s: String, right_x: float, base_y: float, size: int, w: float = 220.0, col: Color = Tok.IVORY) -> void:
	c.draw_string_outline(Tok.FONT, Vector2(right_x - w, base_y), s, HORIZONTAL_ALIGNMENT_RIGHT, w, size, 12, Color(0, 0, 0, 0.6))
	c.draw_string(Tok.FONT, Vector2(right_x - w, base_y), s, HORIZONTAL_ALIGNMENT_RIGHT, w, size, col)

func _paint() -> void:
	var c := _gv
	if engine == null:
		return
	_paint_header(c)
	for i in _rects.size():
		_paint_card(c, i)
	c.draw_set_transform_matrix(Transform2D.IDENTITY)
	for f in _fx:
		_paint_fx(c, f)
	if _hint_t > 0.0 and _hint != "":
		var pill := Rect2(_vp.x * 0.5 - 300.0, _panel.end.y + 22.0, 600.0, 60.0)
		ArtLib.rr(c, pill, Color(0, 0, 0, 0.6), 30)
		_ltxt(c, _hint, pill.position + Vector2(0, 30), 30, Tok.IVORY, pill.size.x, HORIZONTAL_ALIGNMENT_CENTER)

func _paint_header(c: Control) -> void:
	var solo := not _two_players()
	if not solo:
		for p in 2:
			var x := 124.0 + p * 522.0   # 110 px gap at the centre keeps the camera cutout clear
			var r := Rect2(x, HEADER_Y, 410.0, 144.0)
			var active := engine.current == p and engine.phase == "playing"
			var pcol: Color = P_COL[p]
			ArtLib.rr(c, Rect2(r.position + Vector2(0, 8), r.size), Tok.INK_DEEP, 30)
			ArtLib.rr(c, r, pcol.lightened(0.1) if active else pcol.darkened(0.1), 30, Tok.GOLD if active else Tok.INK_DEEP, 6.0)
			ArtLib.rr(c, Rect2(r.position + Vector2(8, 6), Vector2(r.size.x - 16, 22)), Color(1, 1, 1, 0.2 if active else 0.12), 14)
			ArtLib.rr(c, Rect2(r.end.x - 190.0, r.position.y + 22.0, 160.0, 100.0), Tok.INK_DEEP, 26, Tok.GOLD if active else Color(1, 1, 1, 0.0), 4.0)
			c.draw_circle(Vector2(x + 34.0, r.position.y + 46.0), 12.0, Tok.IVORY)
			_ltxt(c, str(player_names[p]).to_upper(), Vector2(x + 56.0, r.position.y + 46.0), 38, Tok.IVORY, 220.0)
			_ltxt(c, "Streak %d" % int(engine.streak[p]) if int(engine.streak[p]) > 1 else "Tries %d" % int(engine.attempts_by[p]), Vector2(x + 30.0, r.position.y + 106.0), 30, Tok.GOLD if active else Tok.IVORY, 250.0)
			_num(c, str(int(engine.scores[p])), r.end.x - 40.0, r.position.y + 104.0, 96, 220.0, Tok.GOLD if active else Tok.IVORY)
	else:
		var r := Rect2(150.0, HEADER_Y, 906.0, 144.0)
		ArtLib.rr(c, Rect2(r.position + Vector2(0, 8), r.size), Tok.INK_DEEP, 30)
		ArtLib.rr(c, r, Tok.INK_DEEP, 30, Tok.RED, 6.0)
		ArtLib.rr(c, Rect2(r.position + Vector2(8, 6), Vector2(r.size.x - 16, 18)), Color(Tok.RED, 0.35), 12)
		var pairs_s := "%d/%d" % [engine.scores[0], engine.pairs()]
		var moves_s := str(engine.attempts)
		if int(engine.cfg["move_limit"]) >= 0:
			moves_s = "%d left" % engine.moves_left()
		var time_s_ := _clock_text(engine.clock_ms)
		if int(engine.cfg["time_limit_ms"]) >= 0:
			time_s_ = _clock_text(engine.time_left_ms())
		var cols := [["PAIRS", pairs_s], ["TRIES", moves_s], ["TIME", time_s_]]
		for k in 3:
			var cx := r.position.x + 151.0 + k * 302.0 + (46.0 if k == 1 else 0.0)   # middle column clears the camera cutout
			_ltxt(c, str(cols[k][0]), Vector2(cx - 140.0, r.position.y + 34.0), 28, Tok.MUTED, 280.0, HORIZONTAL_ALIGNMENT_CENTER)
			var urgent := k == 2 and int(engine.cfg["time_limit_ms"]) >= 0 and engine.time_left_ms() < 10000.0
			_ltxt(c, str(cols[k][1]), Vector2(cx - 140.0, r.position.y + 90.0), 64, Tok.RED if urgent else Tok.IVORY, 280.0, HORIZONTAL_ALIGNMENT_CENTER)
	var pill := Rect2(150.0, 196.0, _vp.x - 150.0 - 24.0, 54.0)
	ArtLib.rr(c, pill, Color(0, 0, 0, 0.55), 27, Color(Tok.GOLD, 0.45), 3.0)
	_ltxt(c, _info_text(), pill.position + Vector2(0, 27), 28, Tok.IVORY, pill.size.x, HORIZONTAL_ALIGNMENT_CENTER)

func _info_text() -> String:
	if engine.phase == "preview":
		return "MEMORISE THE CARDS  ·  %.1f s  ·  TAP TO START" % maxf(0.0, engine.preview_left_ms / 1000.0) if started else "GET READY TO MEMORISE"
	if _two_players():
		if engine.current == 0:
			return ("YOUR TURN" if mode == "ai" else "%s'S TURN" % str(player_names[0]).to_upper())
		return "COMPUTER IS THINKING..." if mode == "ai" else "%s'S TURN" % str(player_names[1]).to_upper()
	if mode_id == "progressive":
		return "LEVEL %d  ·  %s" % [challenge_no, str(MmConfig.challenge(challenge_no)["title"]).to_upper()]
	return "%s  ·  %s" % [str(MmConfig.MODE_NAMES[mode_id]).to_upper(), str(MmConfig.BOARDS[board_id]["label"]).to_upper()]

func _paint_card(c: Control, i: int) -> void:
	var r: Rect2 = _rects[i]
	var f: float = _flip[i]
	var sx := absf(cos(f * PI))
	var lift := 1.0 + 0.07 * sin(f * PI)
	var pop: float = float(_pop[i])
	var sc := (0.93 if engine.state[i] == MmEngine.MATCHED else 1.0) + 0.1 * sin(pop * PI)
	var off := Vector2(sin(_time * 70.0) * 9.0 * minf(1.0, float(_shake[i]) * 3.0), 0.0)
	var ctr := r.get_center() + off
	var xf := Transform2D(0.0, Vector2(maxf(0.02, sx) * sc, lift * sc), 0.0, ctr)
	c.draw_set_transform_matrix(xf)
	var local := Rect2(-r.size * 0.5, r.size)
	var k := Vector2(r.size.x / 300.0, r.size.y / 390.0)
	var shadow_sz := Vector2(360.0, 450.0) * k
	c.draw_texture_rect(_mt["shadow"], Rect2(-shadow_sz * 0.5 + Vector2(0, 8), shadow_sz), false)
	var matched: bool = engine.state[i] == MmEngine.MATCHED
	if f < 0.5:
		# hidden side only: nothing about the card's identity is drawn before the flip passes the edge
		c.draw_texture_rect(_mt["back"], local, false)
	else:
		var tint := Color.WHITE if not matched else Color(0.95, 0.95, 0.95)
		c.draw_texture_rect(_mt["blank"], local, false, tint)
		var fid: int = _face_of[engine.identity[i]]
		var cell := Vector2(192.0, 192.0)
		var fs := minf(r.size.x, r.size.y) * 0.86
		var face_rect := Rect2(Vector2(-fs, -fs) * 0.5, Vector2(fs, fs))
		c.draw_texture_rect_region(_mt["faces"], face_rect, Rect2(Vector2(fid % 6, fid / 6) * cell, cell), Color(1, 1, 1, 0.9 if matched else 1.0))
		if matched:
			var edge: Color = P_COL[int(engine.owner[i])] if _two_players() else Tok.GOLD
			c.draw_texture_rect(_mt["rim"], local, false, edge)
		elif _shake[i] > 0.0:
			c.draw_texture_rect(_mt["rim"], local, false, Tok.RED)
	if matched and f >= 0.5:
		var gcol: Color = P_COL[int(engine.owner[i])] if _two_players() else Tok.GOLD
		var gsz := Vector2(420.0, 510.0) * k
		c.draw_texture_rect(_mt["glow"], Rect2(-gsz * 0.5, gsz), false, Color(gcol, 0.25 + 0.2 * sin(_time * 3.0 + float(i))))
	c.draw_set_transform_matrix(Transform2D.IDENTITY)

func _paint_back(c: Control, local: Rect2, radius: float) -> void:
	var cols := MmFaces.back_colors(coll)
	var a: Color = cols[0]
	var b: Color = cols[1]
	ArtLib.rr(c, local, a, radius, Color("2B1B3A"), 4.0)
	var inner := local.grow(-local.size.x * 0.07)
	ArtLib.rr(c, inner, a.lightened(0.08), radius * 0.7, b, 4.0)
	var step := local.size.x * 0.2
	var ctr := local.get_center()
	for gy in range(-3, 4):
		for gx in range(-2, 3):
			var p := ctr + Vector2(gx * step, gy * step * 0.9)
			if not inner.grow(-step * 0.35).has_point(p):
				continue
			var q := step * 0.2
			c.draw_colored_polygon(PackedVector2Array([p + Vector2(0, -q), p + Vector2(q, 0), p + Vector2(0, q), p + Vector2(-q, 0)]), Color(b, 0.5))
	var star := PackedVector2Array()
	for k in 10:
		var ang := -PI * 0.5 + TAU * k / 10.0
		star.append(ctr + Vector2(cos(ang), sin(ang)) * (local.size.x * (0.2 if k % 2 == 0 else 0.09)))
	c.draw_colored_polygon(star, b)
	c.draw_polyline(_closed_pts(star), Color("2B1B3A"), 3.0, true)

func _closed_pts(p: PackedVector2Array) -> PackedVector2Array:
	var l := p.duplicate()
	l.append(p[0])
	return l

func _paint_fx(c: Control, f: Dictionary) -> void:
	var t := float(f["t"]) / float(f["life"])
	var pos: Vector2 = f["pos"]
	match str(f["kind"]):
		"text":
			var col: Color = f["col"]
			col.a = 1.0 - maxf(0.0, (t - 0.6) / 0.4)
			var p := pos + Vector2(0, -60.0 * t)
			c.draw_string_outline(Tok.FONT, p + Vector2(-300, 0), str(f["text"]), HORIZONTAL_ALIGNMENT_CENTER, 600.0, 56, 10, Color(0, 0, 0, col.a * 0.6))
			c.draw_string(Tok.FONT, p + Vector2(-300, 0), str(f["text"]), HORIZONTAL_ALIGNMENT_CENTER, 600.0, 56, col)
		"burst":
			var col2: Color = f["col"]
			for k in 12:
				var ang := TAU * k / 12.0
				var d := 40.0 + 150.0 * t
				c.draw_circle(pos + Vector2(cos(ang), sin(ang)) * d, 12.0 * (1.0 - t), Color(col2, 1.0 - t))
