extends GameBase
## Quick Tap: five reflex challenges on a split screen. The bottom half is player one's, the top half belongs to player two
## (turned half a turn) or to the computer. Modes: Reaction Duel, Speed Tap, Target Rush, Color Reflex, Precision Tap.

const HEADER_Y := 36.0
const TOP := 270.0
const SHAPE_COLORS := ["F0524D", "397FE8", "39B87F", "F5C34D", "7959CF", "F58A3C"]

var mode_id := "duel"
var m: QtModeBase
var level := "medium"
var stage: Dictionary
var false_rule := "lose"
var signal_kind := "visual"
var rounds := 5
var seconds := 10
var quick := false
var started := false
var _vp := Vector2(1080, 2409)
var _sv: Control
var _gv: Control
var _fx: Array = []
var _end_t := -1.0
var _base := Transform2D.IDENTITY
var _time := 0.0
var _now := 0.0
var _last_react := ["", ""]
var _seed := 1
var _flash := [0.0, 0.0]

func _game_setup() -> void:
	game_id = "quickTap"
	sound_pack = "quickTap"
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
	touch.max_per_player = 10
	touch.touch_began.connect(_on_began)
	_read_args()
	_load_art()
	_layout()
	get_viewport().size_changed.connect(_layout)
	_new_match()

const QA := "res://assets/sprites/casual2/quick_tap/"
var _qt: Dictionary = {}

## Every texture a round can need is loaded up front, so showing GO never waits for a file.
func _load_art() -> void:
	var small := mode_id != "speed"
	var sizes := "small" if small else "big"
	var states: Array = ["idle", "wait", "go", "go_audio", "pressed", "false", "locked"] if small else ["wait", "go", "pressed", "locked"]
	for st in states:
		if st == "go_audio" and signal_kind != "audio":
			continue
		if st == "go" and small and signal_kind == "audio":
			continue
		for pl in [1, 2]:
			var key := "pad_%s_%s_p%d" % [sizes, st, pl]
			_qt[key] = load(QA + key + ".png")
	_qt["glow"] = load(QA + "glow_pad_%s.png" % sizes)
	_qt["ripple"] = load(QA + "fx_ripple.png")
	_qt["bg"] = load(QA + "bg_%s.png" % str(stage["id"]))

func _pad_tex(state: String, p: int) -> Texture2D:
	var t = _qt.get("pad_%s_%s_p%d" % ["small" if mode_id != "speed" else "big", state, p + 1])
	return t if t != null else _qt.get("pad_%s_idle_p%d" % ["small", p + 1])

func _game_reset() -> void:
	_new_match()

func _read_args() -> void:
	var a := Router.args
	mode_id = str(a.get("mode_id", a.get("play", "duel")))
	if not QtConfig.MODES.has(mode_id):
		mode_id = "duel"
	level = QtConfig.level_for(difficulty, str(a.get("strength", "auto")))
	false_rule = str(a.get("falseStart", "lose"))
	signal_kind = str(a.get("signal", "visual"))
	rounds = int(str(a.get("count", "5")))
	seconds = QtConfig.effective_duration(mode_id, int(str(a.get("seconds", "10"))))
	stage = QtConfig.stage(str(a.get("stage", "arcade")))
	quick = str(a.get("motion", "full")) == "quick" or bool(Save.setting("reduce_motion"))

func _layout() -> void:
	_vp = get_viewport_rect().size
	var zones: Array[Dictionary] = []
	if mode == "local":
		zones.append({"player": 1, "rect": Rect2(0, 0, _vp.x, _mid())})
	zones.append({"player": 0, "rect": Rect2(0, _mid(), _vp.x, _vp.y)})
	touch.set_zones(zones)
	if _sv != null:
		_sv.queue_redraw()

func _c(hex: String) -> Color:
	return Color(hex)

# ---- geometry -------------------------------------------------------------------------------
func _half() -> float:
	return (_vp.y - 40.0 - TOP) * 0.5

func _mid() -> float:
	return TOP + _half()

func _xf(p: int) -> Transform2D:
	if p == 0:
		return Transform2D(0.0, Vector2(0.0, _mid()))
	# Two players face each other; against the computer its half is simply drawn upright.
	return Transform2D(PI, Vector2(_vp.x, _mid())) if mode == "local" else Transform2D(0.0, Vector2(0.0, TOP))

func to_local(p: int, pos: Vector2) -> Vector2:
	return Vector2(pos.x, pos.y - _mid()) if p == 0 else Vector2(_vp.x - pos.x, _mid() - pos.y)

func to_screen(p: int, v: Vector2) -> Vector2:
	return Vector2(v.x, v.y + _mid()) if p == 0 else Vector2(_vp.x - v.x, _mid() - v.y)

func _play_rect() -> Rect2:
	if mode_id == "color":
		return Rect2(50.0, 40.0, _vp.x - 100.0, _half() - 80.0)
	return Rect2(50.0, 100.0, _vp.x - 100.0, _half() - 150.0)

func _pad_rect() -> Rect2:
	return Rect2(60.0, _half() - 340.0, _vp.x - 120.0, 300.0)

func _bar_rect() -> Rect2:
	return Rect2(90.0, _half() * 0.30, _vp.x - 180.0, 120.0)

func _clock() -> float:
	return Time.get_ticks_usec() / 1000.0

# ---- match ----------------------------------------------------------------------------------
func _new_match() -> void:
	_read_args()
	_seed = randi() & 0x7fffffff
	_fx = []
	_end_t = -1.0
	started = false
	_last_react = ["", ""]
	_flash = [0.0, 0.0]
	var opp := "ai" if mode == "ai" else "human"
	var rect := _play_rect()
	match mode_id:
		"duel":
			m = QtDuel.new(rounds, opp, false_rule, level, _seed, rect)
		"color":
			m = QtColor.new(rounds, opp, false_rule, level, _seed, rect)
		"speed":
			m = QtSpeed.new(seconds, opp, level, _seed)
		"target":
			m = QtTarget.new(seconds, opp, level, _seed, rect)
		_:
			m = QtPrecision.new(rounds, opp, level, _seed)
	if _sv != null:
		_sv.queue_redraw()

func _on_began(_p: int, _i: int, pos: Vector2) -> void:
	if not started or life.state != MatchLifecycle.State.PLAYING or m.is_over():
		return
	var owner := 0 if pos.y >= _mid() else 1
	if owner == 1 and mode != "local":
		return
	var t := _clock()
	_tap(owner, to_local(owner, pos), t)

## Also used by tests: a tap at local coordinates of the given player at clock time t.
func _tap(owner: int, loc: Vector2, t: float) -> void:
	m.tap(owner, loc.x, loc.y, t, t)
	_fx.append({"p": owner, "pos": loc, "kind": "ring", "t": 0.0, "life": 0.35, "col": Color(1, 1, 1, 0.6)})
	if mode_id == "speed":
		Audio.play("quickTap/tap", "Gameplay", -6.0, 0.06)
	Save.haptic(8)

func _game_process(d: float, _a: float) -> void:
	_time += d
	_now = _clock()
	for i in 2:
		_flash[i] = maxf(0.0, float(_flash[i]) - d * 3.0)
	for f in _fx:
		f["t"] += d
	_fx = _fx.filter(func(f: Dictionary) -> bool: return float(f["t"]) < float(f["life"]))
	if life != null and life.state == MatchLifecycle.State.PLAYING:
		if not started:
			started = true
			m.start(_now)
		elif m.is_paused():
			m.resume(_now)
		m.tick(_now)
		for e in m.drain():
			_on_event(e)
		if m.is_over() and _end_t < 0.0:
			_end_t = 0.0
		if _end_t >= 0.0:
			_end_t += d
			if _end_t > 1.2:
				_end_match()
	elif started and not m.is_paused() and life != null and life.state == MatchLifecycle.State.PAUSED:
		m.pause(_now)
	_gv.queue_redraw()

func _end_match() -> void:
	if life.state != MatchLifecycle.State.PLAYING:
		return
	var r := m.result()
	var s: Array = r["rounds_won"] if mode_id == "duel" or mode_id == "color" else r["scores"]
	life.scores = [int(s[0]), int(s[1])]
	var w: String = r["winner"]
	_end_t = -1.0
	life.finish_match(0 if w == "p1" else (1 if w == "p2" else -1))

func _game_stats_line() -> String:
	var s: Dictionary = m.stats[0]
	match mode_id:
		"duel", "color":
			var rs: Array = s["reactions"]
			if rs.is_empty():
				return "No reaction times recorded  ·  False starts %d" % int(s["false_starts"])
			var best := 1e18
			for x in rs:
				best = minf(best, float(x))
			return "Best %d ms  ·  Average %d ms  ·  False starts %d" % [int(best), int(QtModeBase.mean(rs)), int(s["false_starts"])]
		"speed":
			var sp := m as QtSpeed
			return "%d taps  ·  %.1f per second  ·  Peak %d in a second" % [int(sp.counts[0]), sp.taps_per_second(0), sp.peak(0)]
		"target":
			var tg := m as QtTarget
			return "Hits %d  ·  Accuracy %d%%  ·  Best combo %d" % [int(s["hits"]), int(tg.accuracy(0) * 100.0), int(s["highest_combo"])]
	var pr := m as QtPrecision
	var j: Dictionary = s["judgements"]
	return "Perfect %d  ·  Great %d  ·  Good %d  ·  Accuracy %d%%" % [int(j["perfect"]), int(j["great"]), int(j["good"]), int(pr.accuracy(0) * 100.0)]

# ---- events ---------------------------------------------------------------------------------
func _fx_text(p: int, pos: Vector2, text: String, col: Color, life_: float = 0.9) -> void:
	_fx.append({"p": p, "pos": pos, "kind": "text", "text": text, "t": 0.0, "life": life_, "col": col})

func _on_event(e: Dictionary) -> void:
	var who: int = int(e.get("who", 0))
	match str(e["k"]):
		"wait":
			Audio.play("quickTap/ready", "Gameplay", -6.0)
		"go":
			if mode_id == "duel" or mode_id == "color":
				if signal_kind == "audio":
					Audio.play("quickTap/go", "Gameplay", 0.0)
				else:
					Audio.play("quickTap/go", "Gameplay", -14.0)
				_flash = [1.0, 1.0]
		"reaction":
			_last_react[who] = "%d ms" % int(float(e["ms"]))
			if not bool(e["late"]):
				Audio.play("quickTap/tap", "Gameplay", -3.0)
		"falseStart":
			Audio.play("quickTap/false", "Gameplay", -2.0)
			Save.haptic(40)
			if floating_false_start_text(mode_id):
				_fx_text(who, Vector2(_vp.x * 0.5, _half() * 0.45), "FALSE START", Tok.RED, 1.2)
		"wrong":
			Audio.play("quickTap/bad", "Gameplay", -3.0)
			_fx_text(who, Vector2(_vp.x * 0.5, _half() * 0.45), "WRONG ONE", Tok.RED, 1.0)
		"roundEnd":
			Audio.play("quickTap/round", "Gameplay", -3.0)
		"hit":
			Audio.play("quickTap/combo" if int(e["combo"]) >= 5 and int(e["combo"]) % 5 == 0 else "quickTap/hit", "Gameplay", -4.0, 0.05)
			var tag := "+%d" % int(e["points"])
			_fx_text(who, Vector2(float(e["x"]), float(e["y"]) - 30.0), tag + ("  x%d" % int(e["mult"]) if int(e["mult"]) > 1 else ""), Tok.GOLD, 0.8)
			_fx.append({"p": who, "pos": Vector2(float(e["x"]), float(e["y"])), "kind": "ring", "t": 0.0, "life": 0.4, "col": Color(Tok.GOLD, 0.9)})
		"miss":
			if who == 0 or mode == "local":
				Audio.play("quickTap/bad", "Gameplay", -9.0)
		"distractor":
			Audio.play("quickTap/bad", "Gameplay", -4.0)
			_fx_text(who, Vector2(float(e["x"]), float(e["y"]) - 30.0), "-15", Tok.RED, 0.8)
		"judge":
			var j := str(e["j"])
			Audio.play("quickTap/perfect" if j == "perfect" else ("quickTap/hit" if j != "miss" else "quickTap/bad"), "Gameplay", -3.0)
			_last_react[who] = j.to_upper()
			_fx_text(who, Vector2(_vp.x * 0.5, _bar_rect().end.y + 70.0), j.to_upper() + ("  +%d" % int(e["points"]) if int(e["points"]) > 0 else ""), Tok.GOLD if j != "miss" else Tok.RED, 1.1)
		"void":
			_fx_text(0, Vector2(_vp.x * 0.5, _half() * 0.45), "ROUND REPLAYED", Tok.MUTED, 1.5)
		"replay":
			if str(e["reason"]) == "tie":
				_fx_text(0, Vector2(_vp.x * 0.5, _half() * 0.45), "TIE: REPLAY", Tok.GOLD, 1.2)
				_fx_text(1, Vector2(_vp.x * 0.5, _half() * 0.45), "TIE: REPLAY", Tok.GOLD, 1.2)

# ---- painting -------------------------------------------------------------------------------
func _txt(c: CanvasItem, s: String, ctr: Vector2, size: int, col: Color, outline: int = 0, w: float = 900.0) -> void:
	c.draw_set_transform_matrix(_base * Transform2D(0.0, ctr))
	var b := Vector2(-w * 0.5, size * 0.36)
	if outline > 0:
		c.draw_string_outline(Tok.FONT, b, s, HORIZONTAL_ALIGNMENT_CENTER, w, size, outline, Tok.INK_DEEP)
	c.draw_string(Tok.FONT, b, s, HORIZONTAL_ALIGNMENT_CENTER, w, size, col)
	c.draw_set_transform_matrix(_base)

func _ltxt(c: CanvasItem, s: String, left: Vector2, size: int, col: Color, w: float = 360.0) -> void:
	c.draw_string(Tok.FONT, left + Vector2(0.0, size * 0.36), s, HORIZONTAL_ALIGNMENT_LEFT, w, size, col)

func _paint_static() -> void:
	var c := _sv
	var top := _c(stage["top"])
	var bottom := _c(stage["bottom"])
	if _qt.get("bg") != null:
		c.draw_texture_rect(_qt["bg"], Rect2(Vector2.ZERO, _vp), false)
		return
	var bands := 24
	for i in bands:
		var y0 := _vp.y * i / bands
		c.draw_rect(Rect2(0, y0, _vp.x, _vp.y / bands + 1.0), top.lerp(bottom, float(i) / (bands - 1)))
	var r := RandomNumberGenerator.new()
	r.seed = 21
	match str(stage["deco"]):
		"dots":
			for k in 40:
				c.draw_circle(Vector2(r.randf() * _vp.x, r.randf() * _vp.y), r.randf_range(8.0, 30.0), Color(1, 1, 1, 0.05))
		"circuit":
			for gx in range(0, int(_vp.x) + 1, 120):
				c.draw_line(Vector2(gx, 0), Vector2(gx, _vp.y), Color("35F0D2", 0.06), 3.0)
			for gy in range(0, int(_vp.y) + 1, 120):
				c.draw_line(Vector2(0, gy), Vector2(_vp.x, gy), Color("F0524D", 0.05), 3.0)
		"stripes":
			for k in range(0, 20, 2):
				c.draw_rect(Rect2(0, k * _vp.y / 20.0, _vp.x, _vp.y / 20.0), Color(1, 1, 1, 0.04))
		"stars":
			for k in 90:
				c.draw_circle(Vector2(r.randf() * _vp.x, r.randf() * _vp.y), r.randf_range(1.5, 4.0), Color(1, 1, 1, r.randf_range(0.2, 0.85)))
		"hazard":
			for k in range(-20, 30):
				c.draw_line(Vector2(k * 90.0, 0), Vector2(k * 90.0 + _vp.y * 0.6, _vp.y), Color(0, 0, 0, 0.07), 26.0)
		"spots":
			for k in 3:
				c.draw_circle(Vector2(_vp.x * (0.2 + 0.3 * k), _mid()), 520.0, Color(1, 1, 1, 0.025))

func _paint() -> void:
	var c := _gv
	_base = Transform2D.IDENTITY
	c.draw_set_transform_matrix(_base)
	_paint_header(c)
	for p in 2:
		_base = _xf(p)
		c.draw_set_transform_matrix(_base)
		_paint_area(c, p)
		_paint_fx(c, p)
	_base = Transform2D.IDENTITY
	c.draw_set_transform_matrix(_base)
	c.draw_line(Vector2(40, _mid()), Vector2(_vp.x - 40, _mid()), Color(1, 1, 1, 0.15), 4.0)
	ArtLib.spark(c, Vector2(_vp.x * 0.5, _mid()), 38.0, Color(Tok.GOLD, 0.3))

func _score(p: int) -> int:
	if mode_id == "duel" or mode_id == "color":
		return int(m.rounds_won[p])
	return int(m.scores[p])

func _paint_header(c: Control) -> void:
	for p in 2:
		var x := 124.0 + p * 522.0   # 110 px gap at the centre keeps the camera cutout clear
		var r := Rect2(x, HEADER_Y, 410.0, 144.0)
		var pc: Color = Tok.RED if p == 0 else Tok.BLUE
		var lead := _score(p) > _score(1 - p)
		ArtLib.rr(c, Rect2(r.position + Vector2(0, 8), r.size), Tok.INK_DEEP, 30)
		ArtLib.rr(c, r, pc.lightened(0.1) if lead else pc, 30, Tok.GOLD if lead else Tok.INK_DEEP, 6.0)
		ArtLib.rr(c, Rect2(r.position + Vector2(8, 6), Vector2(r.size.x - 16, 36.0)), Color(1, 1, 1, 0.16), 18)
		ArtLib.rr(c, Rect2(r.end.x - 48.0 - 200.0, r.position.y + 14.0, 214.0, 116.0), Tok.INK_DEEP, 30)
		var nm := player_names[p].to_upper()
		c.draw_string_outline(Tok.FONT, Vector2(x + 30.0, r.position.y + 52.0 + 40 * 0.36), nm, HORIZONTAL_ALIGNMENT_LEFT, 190.0, 40, 12, Tok.INK_DEEP)
		_ltxt(c, nm, Vector2(x + 30.0, r.position.y + 52.0), 40, Tok.IVORY, 190.0)
		var lr := str(_last_react[p])
		c.draw_string_outline(Tok.FONT, Vector2(x + 30.0, r.position.y + 106.0 + 30 * 0.36), lr, HORIZONTAL_ALIGNMENT_LEFT, 190.0, 30, 10, Tok.INK_DEEP)
		_ltxt(c, lr, Vector2(x + 30.0, r.position.y + 106.0), 30, Tok.GOLD if lead else Tok.IVORY, 190.0)
		c.draw_set_transform(Vector2(r.end.x - 48.0, r.position.y + 100.0), 0.0, Vector2.ONE)
		var txt := str(_score(p))
		var fs := 96 if txt.length() < 4 else 64
		c.draw_string(Tok.FONT, Vector2(-190.0, 0.0), txt, HORIZONTAL_ALIGNMENT_RIGHT, 190.0, fs, Tok.GOLD if lead else Tok.IVORY)
		c.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	var info: String = str(QtConfig.MODE_NAMES[mode_id]).to_upper()
	if mode_id == "speed" or mode_id == "target":
		var left := 0.0
		if started:
			left = (m as QtSpeed).remaining_ms(_now) if mode_id == "speed" else (m as QtTarget).remaining_ms(_now)
		else:
			left = seconds * 1000.0
		info += "  ·  %.1f s" % (left / 1000.0)
	else:
		info += "  ·  ROUND %d OF %d" % [maxi(1, m.round_no), rounds]
	var pill := Rect2(150.0, 196.0, _vp.x - 150.0 - 210.0, 54.0)
	ArtLib.rr(c, pill, Color(Tok.INK_DEEP, 0.7), 27, Color(Tok.GOLD, 0.4), 3.0)
	c.draw_set_transform(pill.get_center(), 0.0, Vector2.ONE)
	c.draw_string(Tok.FONT, Vector2(-pill.size.x * 0.5, 10.0), info, HORIZONTAL_ALIGNMENT_CENTER, pill.size.x, 28, Tok.IVORY)
	c.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

func _paint_area(c: Control, p: int) -> void:
	var h := _half()
	var panel := Rect2(20.0, 10.0, _vp.x - 40.0, h - 20.0)
	var flash: float = float(_flash[p]) if signal_kind == "visual" and (mode_id == "duel" or mode_id == "color") else 0.0
	ArtLib.rr(c, Rect2(panel.position + Vector2(0, 8), panel.size), Color(0, 0, 0, 0.3), 44)
	var pcol: Color = Tok.RED if p == 0 else Tok.BLUE
	ArtLib.rr(c, panel, _c(stage["panel"]).lerp(Tok.GREEN, flash * 0.35), 44, Color(pcol, 0.55), 5.0)
	ArtLib.rr(c, panel, Color(pcol, 0.1), 44)
	var label := "YOU" if mode == "ai" and p == 0 else player_names[p].to_upper()
	_txt(c, label, Vector2(130.0, h - 34.0), 28, Color(1, 1, 1, 0.45), 0, 220.0)
	match mode_id:
		"duel":
			_paint_duel(c, p)
		"color":
			_paint_color(c, p)
		"speed":
			_paint_speed(c, p)
		"target":
			_paint_target(c, p)
		_:
			_paint_precision(c, p)

# ---- Reaction Duel / Color Reflex -----------------------------------------------------------
func _paint_duel(c: Control, p: int) -> void:
	var d := m as QtDuel
	var h := _half()
	var ctr := Vector2(_vp.x * 0.5, h * 0.30)
	var audio := signal_kind == "audio"
	var lamp: Color = Tok.MUTED
	var big := ""
	var small := ""
	match d.phase:
		"wait":
			lamp = Tok.RED if not audio else Tok.MUTED
			big = "WAIT…" if not audio else "LISTEN…"
			small = "Tap only after GO"
		"go":
			lamp = Tok.GREEN if not audio else Tok.GOLD
			big = "GO!" if not audio else "NOW!"
		"between":
			lamp = Tok.GOLD
			big = _duel_result(d, p)
			small = _duel_times(d, p)
		_:
			big = "READY"
	if mode_id == "duel":
		var rr := 120.0 + (14.0 * sin(_time * 5.0) if d.phase == "wait" else 0.0)
		c.draw_circle(ctr, rr + 22.0, Color(0, 0, 0, 0.35))
		c.draw_circle(ctr, rr, lamp.darkened(0.15))
		c.draw_circle(ctr, rr * 0.8, lamp)
		c.draw_circle(ctr + Vector2(-rr * 0.25, -rr * 0.3), rr * 0.25, Color(1, 1, 1, 0.3))
		_txt(c, big, ctr + Vector2(0, 230.0), 96, Tok.IVORY, 14)
		_txt(c, small, ctr + Vector2(0, 330.0), 40, Tok.IVORY, 8)
	_paint_pad(c, p, d)

## The duel pad already prints FALSE START / THEY JUMPED as its big status line, so a second floating label would double it.
static func floating_false_start_text(mode_id: String) -> bool:
	return mode_id != "duel"

func _duel_result(d: QtDuel, p: int) -> String:
	if d.last_reason == "falseStart":
		return "FALSE START" if d.last_false_starter == p else "THEY JUMPED"
	if d.last_reason == "timeout":
		return "TOO SLOW"
	if d.last_reason == "tie":
		return "TIE"
	return "WINNER" if d.last_winner == p else "TOO SLOW"

func _duel_times(d: QtDuel, p: int) -> String:
	var mine := float(d.shown[p])
	var theirs := float(d.shown[p ^ 1])
	if mine < 0.0 and theirs < 0.0:
		return ""
	var s := ""
	if mine >= 0.0:
		s = "%d ms" % int(mine)
	if theirs >= 0.0:
		s += ("   vs   " if s != "" else "") + "%d ms" % int(theirs)
	return s

func _paint_pad(c: Control, p: int, d: QtDuel) -> void:
	var pad := _pad_rect()
	var col: Color = Tok.INK_SOFT
	var txt := "TAP"
	var tp = d.taps[p]
	if d.phase == "go":
		col = Tok.GREEN if signal_kind == "visual" else Tok.GOLD
		txt = "TAP!"
	elif d.phase == "wait":
		col = Tok.RED.darkened(0.35)
	if tp != null:
		col = Tok.BLUE
		txt = "%d ms" % int(float(tp["ms"]))
	elif float(d.shown[p]) >= 0.0:
		col = Tok.BLUE.darkened(0.3)
		txt = "%d ms" % int(float(d.shown[p]))
	if float(d.lock_until[p]) > _now and mode_id == "color":
		col = Tok.INK_DEEP
		txt = "LOCKED"
	var state := "idle"
	if float(d.lock_until[p]) > _now and mode_id == "color":
		state = "locked"
	elif tp != null or float(d.shown[p]) >= 0.0:
		state = "false" if (d.phase == "between" and d.last_reason == "falseStart" and d.last_false_starter == p and tp == null) else "pressed"
	elif d.phase == "go":
		state = "go" if signal_kind == "visual" else "go_audio"
	elif d.phase == "wait":
		state = "wait"
	if d.phase == "between" and d.last_reason == "falseStart" and d.last_false_starter == p:
		state = "false"
	var pad_off := Vector2(0, 6) if state == "pressed" else Vector2.ZERO
	if state in ["go", "go_audio", "false"]:
		var gcol := Color("39B87F") if state == "go" else (Color("F5C34D") if state == "go_audio" else Color("F0524D"))
		c.draw_texture_rect(_qt["glow"], Rect2(pad.position - Vector2(48, 48), pad.size + Vector2(96, 96)), false, Color(gcol, 0.55 + 0.35 * sin(_time * 8.0)))
	c.draw_texture_rect(_pad_tex(state, p), Rect2(pad.position - Vector2(24, 24) + pad_off, pad.size + Vector2(48, 48)), false)
	if mode_id == "duel":
		_txt(c, txt, pad.get_center(), 110, Tok.IVORY, 14)
	else:
		_txt(c, txt if tp != null or float(d.lock_until[p]) > _now else "TAP THE MATCH", pad.get_center(), 70, Tok.IVORY, 12)

func _paint_color(c: Control, p: int) -> void:
	var d := m as QtColor
	var h := _half()
	var b: Dictionary = d.board
	if b.is_empty():
		return
	var play := _play_rect()
	var target: Dictionary = b["target"]
	var py: float = b["prompt_y"]
	_txt(c, "FIND", Vector2(play.position.x + 160.0, py), 44, Tok.IVORY, 8, 240.0)
	_shape(c, int(target["shape"]), Vector2(play.position.x + 330.0, py), 34.0, _c(SHAPE_COLORS[int(target["color"])]))
	_txt(c, "%s %s" % [QtColor.COLOR_NAMES[int(target["color"])], QtColor.SHAPE_NAMES[int(target["shape"])]], Vector2(play.position.x + 700.0, py), 40, Tok.IVORY, 8, 560.0)
	var show := d.phase == "go" or d.phase == "between"
	if not show:
		_txt(c, "WAIT FOR GO…" if signal_kind == "visual" else "LISTEN FOR GO…", Vector2(_vp.x * 0.5, h * 0.5), 76, Tok.IVORY, 12)
		return
	var items: Array = b["items"]
	var locked := float(d.lock_until[p]) > _now
	for i in items.size():
		var it: Dictionary = items[i]
		var pos := Vector2(float(it["x"]), float(it["y"]))
		var sz := float(it["size"]) * 0.5
		var col := _c(SHAPE_COLORS[int(it["color"])])
		if locked or (d.phase == "between" and i != int(b["target_index"])):
			col = col.lerp(Color(0.1, 0.1, 0.15), 0.55)
		_shape(c, int(it["shape"]), pos, sz, col)
		if d.phase == "between" and i == int(b["target_index"]):
			c.draw_arc(pos, sz * 1.3, 0.0, TAU, 40, Tok.GOLD, 8.0, true)
	_paint_status_line(c, p, d)

func _paint_status_line(c: Control, p: int, d: QtDuel) -> void:
	if d.phase != "between":
		return
	_txt(c, _duel_result(d, p) + ("  ·  " + _duel_times(d, p) if _duel_times(d, p) != "" else ""), Vector2(_vp.x * 0.5, _half() - 70.0), 44, Tok.GOLD, 10, 900.0)

func _shape(c: CanvasItem, shape: int, ctr: Vector2, r: float, col: Color) -> void:
	var edge := Tok.INK_DEEP
	var pts_out := _shape_pts(shape, ctr, r * 1.1)
	var pts_in := _shape_pts(shape, ctr, r)
	if shape == 0:
		c.draw_circle(ctr, r * 1.08, edge)
		c.draw_circle(ctr, r, col)
		c.draw_circle(ctr + Vector2(-r * 0.3, -r * 0.3), r * 0.22, Color(1, 1, 1, 0.3))
		return
	if Geometry2D.triangulate_polygon(pts_out).size() >= 3:
		c.draw_colored_polygon(pts_out, edge)
	if Geometry2D.triangulate_polygon(pts_in).size() >= 3:
		c.draw_colored_polygon(pts_in, col)

func _shape_pts(shape: int, ctr: Vector2, r: float) -> PackedVector2Array:
	var pts := PackedVector2Array()
	match shape:
		1:
			var s := r * 0.88
			pts = PackedVector2Array([ctr + Vector2(-s, -s), ctr + Vector2(s, -s), ctr + Vector2(s, s), ctr + Vector2(-s, s)])
		2:
			pts = PackedVector2Array([ctr + Vector2(0, -r), ctr + Vector2(r * 0.95, r * 0.8), ctr + Vector2(-r * 0.95, r * 0.8)])
		3:
			pts = PackedVector2Array([ctr + Vector2(0, -r * 1.05), ctr + Vector2(r * 0.85, 0), ctr + Vector2(0, r * 1.05), ctr + Vector2(-r * 0.85, 0)])
		4:
			for i in 10:
				var a := -PI * 0.5 + TAU * i / 10.0
				var rr := r * (1.0 if i % 2 == 0 else 0.45)
				pts.append(ctr + Vector2(cos(a), sin(a)) * rr)
		5:
			for i in 6:
				var a2 := TAU * i / 6.0
				pts.append(ctr + Vector2(cos(a2), sin(a2)) * r)
	return pts

# ---- Speed Tap ------------------------------------------------------------------------------
func _paint_speed(c: Control, p: int) -> void:
	var sp := m as QtSpeed
	var h := _half()
	var pad := Rect2(60.0, 70.0, _vp.x - 120.0, h - 150.0)
	var pulse := 0.0
	for f in _fx:
		if int(f["p"]) == p and f["kind"] == "ring":
			pulse = maxf(pulse, 1.0 - float(f["t"]) / float(f["life"]))
	var col: Color = Tok.RED if p == 0 else Tok.BLUE
	var sstate := "wait"
	if sp.phase == "playing":
		sstate = "pressed" if pulse > 0.35 else "go"
	elif sp.phase == "over":
		sstate = "locked"
	c.draw_texture_rect(_pad_tex(sstate, p), Rect2(pad.position - Vector2(24, 24) + Vector2(0, 8.0 * pulse), pad.size + Vector2(48, 48)), false)
	col = col
	_txt(c, str(int(sp.counts[p])), pad.get_center() + Vector2(0, -30.0), 280, Tok.IVORY, 18)
	var rate := 0.0
	var ts: Array = sp.times[p]
	var n := 0
	for i in range(ts.size() - 1, -1, -1):
		if _now - float(ts[i]) <= 1000.0:
			n += 1
		else:
			break
	rate = float(n)
	_txt(c, "TAP TAP TAP!" if sp.phase == "playing" else ("DONE" if sp.phase == "over" else "READY"), pad.get_center() + Vector2(0, 170.0), 60, Tok.IVORY, 10)
	_txt(c, "%d per second" % int(rate), pad.get_center() + Vector2(0, 250.0), 40, Color(1, 1, 1, 0.8), 8)

# ---- Target Rush ----------------------------------------------------------------------------
func _paint_target(c: Control, p: int) -> void:
	var tg := m as QtTarget
	var f: Dictionary = tg.fields[p]
	var el := tg.elapsed(_now) if started else 0.0
	var field_rect := _play_rect()
	ArtLib.rr(c, field_rect.grow(14.0), Color(0, 0, 0, 0.22), 30)
	_txt(c, "SCORE %d" % int(f["score"]), Vector2(300.0, 52.0), 48, Tok.IVORY, 8, 500.0)
	var combo: int = f["combo"]
	if combo >= 2:
		_txt(c, "COMBO %d  x%d" % [combo, QtTarget.combo_multiplier(combo)], Vector2(_vp.x - 300.0, 52.0), 44, Tok.GOLD, 8, 500.0)
	if tg.phase != "playing":
		if tg.phase == "over":
			_txt(c, "TIME!", Vector2(_vp.x * 0.5, _half() * 0.5), 120, Tok.IVORY, 16)
		return
	for sp in f["live"]:
		if (f["consumed"] as Dictionary).has(sp["id"]):
			continue
		var since := el - float(sp["at"])
		if since < 0.0 or since > float(sp["life"]):
			continue
		var pos := QtTarget.target_pos(sp, since, tg.rect)
		var r := QtTarget.radius_at(sp, since)
		var alpha := clampf(since / 120.0, 0.0, 1.0)
		var left := float(sp["life"]) - since
		if left < 350.0:
			alpha *= 0.55 + 0.45 * sin(left * 0.04)
		_draw_target(c, str(sp["kind"]), pos, r, alpha)

func _draw_target(c: CanvasItem, kind: String, pos: Vector2, r: float, a: float) -> void:
	c.draw_circle(pos + Vector2(0, r * 0.12), r * 1.05, Color(0, 0, 0, 0.3 * a))
	match kind:
		"bonus":
			c.draw_circle(pos, r * 1.05, Color(Tok.INK_DEEP, a))
			c.draw_circle(pos, r, Color(Tok.GOLD, a))
			var pts := PackedVector2Array()
			for i in 10:
				var an := -PI * 0.5 + TAU * i / 10.0
				pts.append(pos + Vector2(cos(an), sin(an)) * r * (0.78 if i % 2 == 0 else 0.34))
			if Geometry2D.triangulate_polygon(pts).size() >= 3:
				c.draw_colored_polygon(pts, Color(Tok.IVORY, a))
		"distractor":
			c.draw_circle(pos, r * 1.05, Color(Tok.INK_DEEP, a))
			c.draw_circle(pos, r, Color(Tok.RED.darkened(0.25), a))
			c.draw_line(pos + Vector2(-r, -r) * 0.5, pos + Vector2(r, r) * 0.5, Color(Tok.IVORY, a), r * 0.22, true)
			c.draw_line(pos + Vector2(r, -r) * 0.5, pos + Vector2(-r, r) * 0.5, Color(Tok.IVORY, a), r * 0.22, true)
		_:
			var col: Color = Tok.RED
			if kind == "moving":
				col = Tok.BLUE
			elif kind == "shrinking":
				col = Tok.GREEN
			c.draw_circle(pos, r * 1.05, Color(Tok.INK_DEEP, a))
			c.draw_circle(pos, r, Color(col, a))
			c.draw_circle(pos, r * 0.68, Color(Tok.IVORY, a))
			c.draw_circle(pos, r * 0.38, Color(col, a))

# ---- Precision Tap --------------------------------------------------------------------------
func _paint_precision(c: Control, p: int) -> void:
	var pr := m as QtPrecision
	var bar := _bar_rect()
	var cfg: Dictionary = pr.cfg
	_txt(c, "SCORE %d" % int(pr.scores[p]), Vector2(_vp.x * 0.5, 80.0), 56, Tok.IVORY, 10)
	if not cfg.is_empty():
		ArtLib.rr(c, Rect2(bar.position + Vector2(0, 8), bar.size), Color(0, 0, 0, 0.4), 40)
		ArtLib.rr(c, bar, Tok.INK_DEEP, 40, Tok.INK_SOFT, 6.0)
		var zc := float(cfg["center"])
		var zh := float(cfg["half"])
		var zr := Rect2(bar.position.x + bar.size.x * (zc - zh), bar.position.y + 8.0, bar.size.x * zh * 2.0, bar.size.y - 16.0)
		ArtLib.rr(c, zr, Color(Tok.GOLD, 0.35), 20)
		var zp := Rect2(bar.position.x + bar.size.x * (zc - zh * 0.2), bar.position.y + 8.0, bar.size.x * zh * 0.4, bar.size.y - 16.0)
		ArtLib.rr(c, zp, Tok.GOLD, 12)
		var show := pr.phase == "playing" or pr.phase == "between"
		var mk := 0.0
		var tp = pr.tapped[p]
		if show:
			mk = float(tp["marker"]) if tp != null else pr.marker_now(_now)
			var mx := bar.position.x + bar.size.x * mk
			c.draw_line(Vector2(mx, bar.position.y - 14.0), Vector2(mx, bar.end.y + 14.0), Tok.IVORY, 10.0, true)
			c.draw_colored_polygon(PackedVector2Array([Vector2(mx - 22.0, bar.position.y - 40.0), Vector2(mx + 22.0, bar.position.y - 40.0), Vector2(mx, bar.position.y - 8.0)]), Tok.IVORY)
	var msg := ""
	match pr.phase:
		"wait":
			msg = "GET READY…"
		"playing":
			msg = "TAP IN THE GOLD!" if pr.tapped[p] == null else "LOCKED"
		"between":
			msg = "ROUND %d DONE" % pr.round_no
	_txt(c, msg, Vector2(_vp.x * 0.5, _bar_rect().end.y + 200.0), 56, Tok.IVORY, 10)
	var pad := _pad_rect()
	var tp2 = pr.tapped[p]
	var col: Color = Tok.BLUE if tp2 == null else Tok.GREEN
	ArtLib.rr(c, Rect2(pad.position + Vector2(0, 10), pad.size), Color(0, 0, 0, 0.4), 60)
	ArtLib.rr(c, pad, col if pr.phase == "playing" else Tok.INK_SOFT, 60, Tok.INK_DEEP, 8.0)
	_txt(c, ("TAP" if tp2 == null else str(tp2["j"]).to_upper()), pad.get_center(), 100, Tok.IVORY, 14)

# ---- effects --------------------------------------------------------------------------------
func _paint_fx(c: Control, p: int) -> void:
	for f in _fx:
		if int(f["p"]) != p:
			continue
		var k := float(f["t"]) / float(f["life"])
		var pos: Vector2 = f["pos"]
		if f["kind"] == "ring":
			c.draw_arc(pos, 20.0 + k * 90.0, 0.0, TAU, 32, Color(f["col"], (1.0 - k) * float((f["col"] as Color).a)), 6.0 * (1.0 - k) + 1.0, true)
		else:
			var rise := 0.0 if quick else k * 50.0
			_txt(c, str(f["text"]), pos - Vector2(0, rise), 52, Color(f["col"], 1.0 - k * k), 10, 700.0)
