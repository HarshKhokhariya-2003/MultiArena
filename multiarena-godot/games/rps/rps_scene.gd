extends GameBase
## Rock Paper Scissors (with optional Lizard and Spock). Pick a hand and lock in; hands pump to the beat, then reveal together.
## One player against the computer, or two players on one device: hand-off ("private") or both at once from opposite edges.

const BEATS_PER_PUMP := 3
const HEADER_Y := 36.0
const STRIP_TOP := 262.0

var variant := "standard"
var best_of := 3
var level := "medium"
var select_mode := "private"
var timer_s := 0
var hand_pal: Dictionary
var stage: Dictionary
var quick := false

var history: Array = []
var phase := "choose"         # choose, pass, pump, reveal, outcome, over
var picker := 0               # private mode: whose turn it is to pick
var sel: Array[String] = ["", ""]
var locked: Array[bool] = [false, false]
var auto_locked: Array[bool] = [false, false]
var _locks: Array[String] = ["", ""]     # never drawn before the reveal
var timer_left := 0.0
var phase_t := 0.0
var _beat := 0
var _ai_ready_at := 0.0
var _rng := RandomNumberGenerator.new()
var _last: Dictionary = {}    # {p1, p2, outcome, verb} of the round on show
var _show_rules := false
var _toast := ""
var _toast_t := 0.0
var _round_seed := 0
var _vp := Vector2(1080, 2409)
var _sv: Control
var _gv: Control
var _time := 0.0
var _ring_t := 99.0
var _quality := "high"

func _game_setup() -> void:
	game_id = "rockPaperScissors"
	_quality = str(Save.setting("quality"))
	sound_pack = "rps"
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
	_layout()
	get_viewport().size_changed.connect(_layout)
	touch.max_per_player = 2
	touch.touch_began.connect(func(_p: int, _i: int, pos: Vector2) -> void: _tap(pos))
	_new_match()

const RA := "res://assets/sprites/casual2/rps/"
var _rt: Dictionary = {}

func _load_art() -> void:
	_rt.clear()
	var sid := str(stage["id"])
	var hid := str(hand_pal["id"])
	_rt["bg"] = load(RA + "bg_%s.png" % sid)
	_rt["panel"] = load(RA + "panel_%s.png" % sid)
	for pose in RpsRules.choices(variant) + ["fistup", "fistdown"]:
		for pl in [1, 2]:
			_rt["%s_p%d" % [pose, pl]] = load(RA + "hands_%s/%s_p%d.png" % [hid, pose, pl])
	for f in ["fx_burst", "glow_win", "glow_lose", "glow_draw", "hand_shadow"]:
		_rt[f] = load(RA + f + ".png")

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

func _layout() -> void:
	_vp = get_viewport_rect().size
	var zones: Array[Dictionary] = []
	if mode == "local" and select_mode == "opposing":
		zones.append({"player": 1, "rect": Rect2(0, 0, _vp.x, _mid_y())})
		zones.append({"player": 0, "rect": Rect2(0, _mid_y(), _vp.x, _vp.y)})
	else:
		zones.append({"player": 0, "rect": Rect2(Vector2.ZERO, _vp)})
	touch.set_zones(zones)
	if _sv != null:
		_sv.queue_redraw()

func _c(hex: String) -> Color:
	return Color(hex)

# ---- geometry -------------------------------------------------------------------------------
func _strip_h() -> float:
	return clampf((_vp.y - STRIP_TOP - 40.0 - 640.0) * 0.5, 380.0, 560.0)

func _bot_y() -> float:
	return _vp.y - 40.0 - _strip_h()

func _mid_y() -> float:
	return (STRIP_TOP + _bot_y() + _strip_h()) * 0.5

func _stage_rect() -> Rect2:
	var top := STRIP_TOP + _strip_h()
	return Rect2(30.0, top + 6.0, _vp.x - 60.0, _bot_y() - top - 12.0)

func _hand_size() -> float:
	return minf(_stage_rect().size.y * 0.215, 330.0)

func _hand_center(p: int) -> Vector2:
	var off := _stage_rect().size.y * 0.255
	return Vector2(_vp.x * 0.5, _mid_y() + (off if p == 0 else -off))

func _mirror(r: Rect2) -> Rect2:
	return Rect2(Vector2(_vp.x - r.end.x, 2.0 * _mid_y() - r.end.y), r.size)

## Hand buttons of player p, in screen coordinates (player two's strip is player one's turned half a turn).
func _btn_rects(p: int) -> Array[Rect2]:
	var list := RpsRules.choices(variant)
	var n := list.size()
	var gap := 28.0 if n == 3 else 20.0
	var w := (_vp.x - 80.0 - gap * (n - 1)) / n
	var bh := _strip_h() * 0.46
	var y := _bot_y() + 40.0
	var out: Array[Rect2] = []
	for i in n:
		var r := Rect2(40.0 + i * (w + gap), y, w, bh)
		out.append(_mirror(r) if p == 1 else r)
	return out

func _lock_rect(p: int) -> Rect2:
	var bh := _strip_h() * 0.46
	var r := Rect2(190.0, _bot_y() + 40.0 + bh + 26.0, _vp.x - 380.0, _strip_h() * 0.19)
	return _mirror(r) if p == 1 else r

func _timer_rect(p: int) -> Rect2:
	var r := Rect2(60.0, _bot_y() + 8.0, _vp.x - 120.0, 14.0)
	return _mirror(r) if p == 1 else r

func _rules_chip() -> Rect2:
	return Rect2(_vp.x - 190.0, 196.0, 150.0, 54.0)

func _pass_button() -> Rect2:
	return Rect2(_vp.x * 0.5 - 300.0, _mid_y() + 120.0, 600.0, 150.0)

# ---- match flow -----------------------------------------------------------------------------
func _new_match() -> void:
	var a := Router.args
	_rng.randomize()
	variant = str(a.get("variant", "standard"))
	best_of = int(str(a.get("bestOf", "3")))
	level = RpsAI.level_for(difficulty, str(a.get("strength", "auto")))
	select_mode = str(a.get("select", "private")) if mode == "local" else "private"
	timer_s = int(str(a.get("timer", "0")))
	hand_pal = RpsData.find(RpsData.HANDS, str(a.get("hands", "classic")))
	stage = RpsData.find(RpsData.STAGES, str(a.get("stage", "classic")))
	_load_art()
	quick = str(a.get("motion", "full")) == "quick" or bool(Save.setting("reduce_motion"))
	history = []
	_last = {}
	_show_rules = false
	_round_seed = _rng.randi()
	_layout()
	_begin_round()

func _begin_round() -> void:
	_locks = ["", ""]
	locked = [false, false]
	auto_locked = [false, false]
	sel = ["", ""]
	picker = 0
	phase = "choose"
	phase_t = 0.0
	_beat = 0
	timer_left = float(timer_s)
	_ai_ready_at = _rng.randf_range(0.5, 1.6)
	if mode == "ai":
		var r := RandomNumberGenerator.new()
		r.seed = hash([_round_seed, history.size()])
		_locks[1] = RpsAI.decide(history, r, level, variant)   # decided from completed rounds only
		locked[1] = true
	if _sv != null:
		_sv.queue_redraw()

func _allowed(p: int) -> bool:
	if phase != "choose" or locked[p]:
		return false
	if mode == "ai":
		return p == 0
	return select_mode == "opposing" or picker == p

func _select(p: int, c: String) -> void:
	if not _allowed(p) or not RpsRules.choices(variant).has(c):
		return
	sel[p] = c
	Audio.play("rps/select", "UI", -4.0)
	Save.haptic(8)

func _lock(p: int, c: String, auto: bool = false) -> void:
	if not _allowed(p) or not RpsRules.choices(variant).has(c):
		return
	_locks[p] = c
	locked[p] = true
	sel[p] = c
	auto_locked[p] = auto
	Audio.play("rps/lock", "UI", -2.0)
	Save.haptic(15)
	if locked[0] and locked[1]:
		_start_pump()
	elif mode == "local" and select_mode == "private" and p == 0:
		phase = "pass"
		picker = 1
		phase_t = 0.0

func _dismiss_pass() -> void:
	if phase != "pass":
		return
	phase = "choose"
	phase_t = 0.0
	timer_left = float(timer_s)
	Audio.play("rps/select", "UI", -4.0)

func _start_pump() -> void:
	phase = "pump"
	phase_t = 0.0
	_beat = -1

func _beat_len() -> float:
	return 0.26 if quick else 0.46

func _reveal() -> void:
	phase = "reveal"
	phase_t = 0.0
	var a := _locks[0]
	var b := _locks[1]
	var o := RpsRules.outcome(a, b)
	history.append({"p1": a, "p2": b})
	_last = {"p1": a, "p2": b, "outcome": o, "verb": RpsRules.verb_text(a, b)}
	_ring_t = 0.0
	Audio.play("rps/reveal", "Gameplay", -2.0)
	var t := RpsRules.tally(history)
	life.scores = [int(t["p1"]), int(t["p2"])]
	if o == 0:
		Audio.play("rps/draw", "Gameplay", -3.0)
	elif o > 0 or mode == "local":
		Audio.play("rps/roundwin", "Gameplay", -3.0)
	else:
		Audio.play("rps/lose", "Gameplay", -3.0)
	Audio.play("rps/" + (a if o >= 0 else b), "Gameplay", -4.0)
	Save.haptic(30)

func _after_outcome() -> void:
	var t := RpsRules.tally(history)
	var w := RpsRules.match_winner(int(t["p1"]), int(t["p2"]), best_of)
	if w >= 0:
		phase = "over"
		life.scores = [int(t["p1"]), int(t["p2"])]
		life.finish_match(w)
	else:
		_begin_round()

func _say(text: String, secs: float = 1.4) -> void:
	_toast = text
	_toast_t = secs

# ---- input ----------------------------------------------------------------------------------
func _tap(pos: Vector2) -> void:
	if life.state != MatchLifecycle.State.PLAYING:
		return
	if _show_rules:
		_show_rules = false
		return
	if phase == "pass":
		if _pass_button().has_point(pos):
			_dismiss_pass()
		return
	if _rules_chip().has_point(pos):
		_show_rules = true
		Audio.play("rps/select", "UI", -4.0)
		return
	if phase != "choose":
		return
	for p in 2:
		if not _allowed(p):
			continue
		var list := RpsRules.choices(variant)
		var rs := _btn_rects(p)
		for i in rs.size():
			if rs[i].has_point(pos):
				_select(p, str(list[i]))
				return
		if _lock_rect(p).has_point(pos) and sel[p] != "":
			_lock(p, sel[p])
			return

# ---- per-frame ------------------------------------------------------------------------------
func _game_process(d: float, _a: float) -> void:
	_time += d
	if _toast_t > 0.0:
		_toast_t -= d
	_ring_t += d
	if life != null and life.state == MatchLifecycle.State.PLAYING:
		_advance(minf(d, 0.05))
	_gv.queue_redraw()

func _advance(d: float) -> void:
	phase_t += d
	match phase:
		"choose":
			if timer_s > 0:
				var before := timer_left
				timer_left = maxf(0.0, timer_left - d)
				if timer_left <= 3.0 and int(ceil(timer_left)) != int(ceil(before)) and timer_left > 0.0:
					Audio.play("rps/beat", "UI", -8.0)
				if timer_left <= 0.0:
					_time_up()
		"pump":
			var b := int(phase_t / _beat_len())
			if b != _beat and b < BEATS_PER_PUMP:
				_beat = b
				Audio.play("rps/beat", "Gameplay", -3.0, 0.04)
			if phase_t >= _beat_len() * BEATS_PER_PUMP + 0.12:
				_reveal()
		"reveal":
			if phase_t >= (0.35 if quick else 0.55):
				phase = "outcome"
				phase_t = 0.0
		"outcome":
			if phase_t >= (0.9 if quick else 1.7):
				_after_outcome()

func _time_up() -> void:
	var list := RpsRules.choices(variant)
	for p in 2:
		if _allowed(p):
			var c := sel[p] if sel[p] != "" else str(list[_rng.randi_range(0, list.size() - 1)])
			_lock(p, c, true)
	_say("Time's up", 1.2)

func _game_stats_line() -> String:
	var t := RpsRules.tally(history)
	return "Rounds %d  ·  Draws %d  ·  Best streak %d" % [int(t["decisive"]), int(t["draws"]), int(t["longest"])]

# ---- painting -------------------------------------------------------------------------------
func _txt(c: CanvasItem, s: String, ctr: Vector2, size: int, col: Color, rot: float = 0.0, outline: int = 0, w: float = 900.0) -> void:
	c.draw_set_transform(ctr, rot, Vector2.ONE)
	var base := Vector2(-w * 0.5, size * 0.36)
	if outline > 0:
		c.draw_string_outline(Tok.FONT, base, s, HORIZONTAL_ALIGNMENT_CENTER, w, size, outline, Tok.INK_DEEP)
	c.draw_string(Tok.FONT, base, s, HORIZONTAL_ALIGNMENT_CENTER, w, size, col)
	c.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

## Left-aligned text with its vertical centre on y.
func _ltxt(c: CanvasItem, s_: String, left: Vector2, size: int, col: Color, w: float = 360.0) -> void:
	c.draw_string(Tok.FONT, left + Vector2(0.0, size * 0.36), s_, HORIZONTAL_ALIGNMENT_LEFT, w, size, col)

func _paint_static() -> void:
	var c := _sv
	var top := _c(stage["top"])
	var bottom := _c(stage["bottom"])
	if _rt.get("bg") != null:
		c.draw_texture_rect(_rt["bg"], Rect2(Vector2.ZERO, _vp), false)
		return
	var bands := 24
	for i in bands:
		var y0 := _vp.y * i / bands
		c.draw_rect(Rect2(0, y0, _vp.x, _vp.y / bands + 1.0), top.lerp(bottom, float(i) / (bands - 1)))
	var r := RandomNumberGenerator.new()
	r.seed = 11
	match str(stage["deco"]):
		"spot":
			for k in 5:
				c.draw_circle(Vector2(_vp.x * 0.5, _mid_y()), 900.0 - k * 150.0, Color(1, 1, 1, 0.025))
		"ropes":
			for k in 3:
				var y := _mid_y() - 560.0 + k * 40.0
				c.draw_line(Vector2(0, y), Vector2(_vp.x, y), Color("F0524D", 0.55), 10.0)
				var y2 := _mid_y() + 560.0 - k * 40.0
				c.draw_line(Vector2(0, y2), Vector2(_vp.x, y2), Color("F6F1E7", 0.35), 10.0)
		"grid":
			for gx in range(0, int(_vp.x) + 1, 90):
				c.draw_line(Vector2(gx, 0), Vector2(gx, _vp.y), Color(1, 1, 1, 0.05), 3.0)
			for gy in range(0, int(_vp.y) + 1, 90):
				c.draw_line(Vector2(0, gy), Vector2(_vp.x, gy), Color(1, 1, 1, 0.05), 3.0)
		"bricks":
			var row := 0
			for by in range(0, int(_vp.y), 110):
				c.draw_line(Vector2(0, by), Vector2(_vp.x, by), Color(0, 0, 0, 0.18), 4.0)
				for bx in range(-(row % 2) * 90, int(_vp.x), 180):
					c.draw_line(Vector2(bx, by), Vector2(bx, by + 110), Color(0, 0, 0, 0.14), 4.0)
				row += 1
		"neon":
			for k in 7:
				var yy := _mid_y() + k * 90.0 - 270.0
				c.draw_line(Vector2(0, yy), Vector2(_vp.x, yy), Color("35F0D2", 0.05 + 0.02 * k), 4.0)
			c.draw_circle(Vector2(_vp.x * 0.5, _mid_y()), 520.0, Color("F0524D", 0.05))
			c.draw_circle(Vector2(_vp.x * 0.5, _mid_y()), 340.0, Color("35F0D2", 0.05))
		"stars":
			for k in 90:
				var sp := Vector2(r.randf() * _vp.x, r.randf() * _vp.y)
				c.draw_circle(sp, r.randf_range(1.5, 4.0), Color(1, 1, 1, r.randf_range(0.2, 0.85)))

func _paint() -> void:
	var c := _gv
	_paint_header(c)
	_paint_stage(c)
	_paint_strips(c)
	if _toast_t > 0.0:
		_txt(c, _toast, Vector2(_vp.x * 0.5, _mid_y() - 8.0), 56, Color(Tok.GOLD, minf(1.0, _toast_t * 2.5)), 0.0, 14)
	if phase == "pass":
		_paint_pass(c)
	if _show_rules:
		_paint_rules(c)

func _paint_header(c: Control) -> void:
	var t := RpsRules.tally(history)
	for p in 2:
		var x := 124.0 + p * 522.0   # 110 px gap at the centre keeps the camera cutout clear
		var r := Rect2(x, HEADER_Y, 410.0, 144.0)
		var active := phase == "choose" and ((mode == "local" and select_mode == "private" and picker == p) or select_mode == "opposing" and mode == "local")
		var pcol := Tok.RED if p == 0 else Tok.BLUE
		ArtLib.rr(c, Rect2(r.position + Vector2(0, 8), r.size), Tok.INK_DEEP, 30)
		ArtLib.rr(c, r, pcol.lightened(0.1) if active else pcol.darkened(0.1), 30, Tok.GOLD if active else Tok.INK_DEEP, 6.0)
		ArtLib.rr(c, Rect2(r.position + Vector2(8, 6), Vector2(r.size.x - 16, 22)), Color(1, 1, 1, 0.2 if active else 0.12), 14)
		ArtLib.rr(c, Rect2(r.end.x - 160.0, r.position.y + 22.0, 130.0, 100.0), Tok.INK_DEEP, 26, Tok.GOLD if active else Color(1, 1, 1, 0.0), 4.0)
		_ltxt(c, player_names[p].to_upper(), Vector2(x + 30.0, r.position.y + 52.0), 40, Tok.IVORY, 250.0)
		var sub := ""
		if phase == "choose" or phase == "pass":
			if mode == "ai":
				sub = "PICK A HAND" if p == 0 else ("READY" if _ai_shown() else "THINKING")
			elif select_mode == "private":
				sub = "PICK IN SECRET" if picker == p and phase == "choose" else ("LOCKED" if locked[p] else "WAITING")
			else:
				sub = "LOCKED" if locked[p] else "PICKING"
		elif phase == "pump":
			sub = "LOCKED"
		_ltxt(c, sub, Vector2(x + 30.0, r.position.y + 106.0), 30, Tok.GOLD if sub == "LOCKED" or sub == "READY" else Color(Tok.IVORY, 0.8), 250.0)
		var sc := int(t["p1"]) if p == 0 else int(t["p2"])
		c.draw_set_transform(Vector2(r.end.x - 48.0, r.position.y + 100.0), 0.0, Vector2.ONE)
		c.draw_string_outline(Tok.FONT, Vector2(-100.0, 0.0), str(sc), HORIZONTAL_ALIGNMENT_RIGHT, 100.0, 96, 12, Color(0, 0, 0, 0.6))
		c.draw_string(Tok.FONT, Vector2(-100.0, 0.0), str(sc), HORIZONTAL_ALIGNMENT_RIGHT, 100.0, 96, Tok.GOLD if active else Tok.IVORY)
		c.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	var info := "ENDLESS  ·  ROUND %d" % (int(t["decisive"]) + 1) if best_of == 0 else "BEST OF %d  ·  ROUND %d  ·  FIRST TO %d" % [best_of, int(t["decisive"]) + 1, RpsRules.wins_needed(best_of)]
	var pill := Rect2(150.0, 196.0, _vp.x - 150.0 - 210.0, 54.0)
	ArtLib.rr(c, pill, Color(0, 0, 0, 0.55), 27, Color(Tok.GOLD, 0.45), 3.0)
	_txt(c, info, pill.get_center(), 28, Tok.IVORY, 0.0, 0, pill.size.x)
	var chip := _rules_chip()
	ArtLib.rr(c, chip, Tok.INK_SOFT, 27, Tok.GOLD, 3.0)
	_txt(c, "RULES", chip.get_center(), 28, Tok.GOLD, 0.0, 0, chip.size.x)

func _ai_shown() -> bool:
	return phase_t >= _ai_ready_at or phase != "choose"

func _paint_stage(c: Control) -> void:
	var sr := _stage_rect()
	_nine(c, _rt["panel"], sr.grow(22.0), 84.0)
	var mid := Vector2(_vp.x * 0.5, _mid_y())
	if _quality != "low":
		var hh := sr.size.y * 0.5
		ArtLib.duel_wash(c, Rect2(sr.position, Vector2(sr.size.x, hh)), Rect2(sr.position + Vector2(0, hh), Vector2(sr.size.x, hh)), 48.0, 0.1)
		ArtLib.spark(c, mid, 70.0, Color(Tok.GOLD, 0.2))
	c.draw_line(Vector2(sr.position.x + 60.0, mid.y), Vector2(sr.end.x - 60.0, mid.y), Color(1, 1, 1, 0.10), 5.0)
	var sz := _hand_size()
	var amp := 0.0
	var show_real := phase == "reveal" or phase == "outcome" or phase == "over"
	if phase == "pump":
		var ph := fmod(phase_t, _beat_len()) / _beat_len()
		amp = sin(ph * PI) * sz * 0.22
	var o := int(_last.get("outcome", 0)) if show_real else 0
	for p in 2:
		var ctr := _hand_center(p)
		var rot := 0.0 if p == 0 else PI
		var dir := -1.0 if p == 0 else 1.0     # towards the middle
		var kind := "rock"
		if phase == "pump":
			var ph2 := fmod(phase_t, _beat_len()) / _beat_len()
			kind = "fistup" if ph2 < 0.5 else "fistdown"
		var sc := 1.0
		var dim := 0.0
		var shake := Vector2.ZERO
		ctr.y += dir * amp
		if phase == "choose" or phase == "pass":
			ctr.y -= dir * sin(_time * 2.2 + p) * 6.0
			if sel[p] != "" and not locked[p]:
				kind = sel[p]
		if show_real:
			kind = str(_last["p1"] if p == 0 else _last["p2"])
			var pop := clampf(phase_t / 0.18, 0.0, 1.0)
			sc = 1.0 + 0.28 * (1.0 - pop)
			var mine := o if p == 0 else -o
			if mine > 0:
				sc *= 1.08
				ctr.y += dir * sz * 0.10
			elif mine < 0:
				dim = 0.45
				ctr.y -= dir * sz * 0.06
			elif not quick:
				shake = Vector2(sin(_time * 60.0) * 6.0 * maxf(0.0, 1.0 - phase_t * 1.2), 0.0)
			var gk := "glow_win" if mine > 0 else ("glow_lose" if mine < 0 else "glow_draw")
			var gcol := Tok.GOLD if mine > 0 else (Tok.RED if mine < 0 else Color("B9C7E0"))
			var gsz := sz * 1.5 * sc
			c.draw_texture_rect(_rt[gk], Rect2(ctr - Vector2(gsz, gsz) * 0.5, Vector2(gsz, gsz)), false, Color(gcol, 0.5 + 0.2 * sin(_time * 6.0) if mine > 0 else 0.35))
			if mine > 0 and phase_t < 0.6:
				var bk := 0.3 + 1.1 * phase_t / 0.6
				var bsz := sz * 1.6 * bk
				c.draw_texture_rect(_rt["fx_burst"], Rect2(ctr - Vector2(bsz, bsz) * 0.5, Vector2(bsz, bsz)), false, Color(Tok.GOLD, 1.0 - phase_t / 0.6))
		_hand(c, kind, ctr + shake, sz * sc, rot, dim)
		if (phase == "choose" or phase == "pass") and locked[p] and not (p == 1 and mode == "ai" and not _ai_shown()):
			var badge := Rect2(ctr.x - 120.0, ctr.y + (sz * 0.78 if p == 0 else -sz * 0.78) - 28.0, 240.0, 56.0)
			ArtLib.rr(c, badge, Tok.GREEN, 28, Tok.INK_DEEP, 4.0)
			_txt(c, "LOCKED IN", badge.get_center(), 30, Tok.IVORY, rot if mode == "local" else 0.0, 0, 240.0)
	# middle message
	var msg := "VS"
	var sub := ""
	var col: Color = Tok.GOLD
	if phase == "pump":
		var words := ["ROCK", "PAPER", "SCISSORS"]
		msg = str(words[clampi(_beat, 0, 2)]) if _beat >= 0 else ""
		if phase_t >= _beat_len() * BEATS_PER_PUMP:
			msg = "SHOOT!"
	elif show_real:
		if o == 0:
			msg = "DRAW"
			sub = "Same hand. Go again!"
		else:
			var winner := 0 if o > 0 else 1
			msg = ("YOU WIN" if winner == 0 else "COMPUTER WINS") if mode == "ai" else "%s WINS" % player_names[winner].to_upper()
			if mode == "ai" and winner == 1:
				col = Tok.RED
			sub = str(_last["verb"])
		var pop2 := ease(clampf(phase_t / 0.25, 0.0, 1.0), -2.0)
		col = Color(col, pop2)
	if msg != "":
		var s := 1.0
		if show_real:
			s = 0.6 + 0.4 * ease(clampf(phase_t / 0.25, 0.0, 1.0), -2.0)
		_txt(c, msg, mid, int(84.0 * s), col, 0.0, 16)
	if sub != "":
		_txt(c, sub.to_upper(), mid + Vector2(0, 74.0), 38, Color(Tok.IVORY, col.a), 0.0, 10)
	if _ring_t < 0.6:
		var rr_ := _ring_t / 0.6
		c.draw_arc(mid, 60.0 + rr_ * 520.0, 0.0, TAU, 64, Color(Tok.GOLD, 0.7 * (1.0 - rr_)), 14.0 * (1.0 - rr_) + 2.0, true)

func _paint_strips(c: Control) -> void:
	var opposing := mode == "local" and select_mode == "opposing"
	_strip(c, 0)
	if opposing:
		_strip(c, 1)
	else:
		_paint_top_panel(c)

func _strip(c: Control, p: int) -> void:
	var list := RpsRules.choices(variant)
	var rot := 0.0 if p == 0 else PI
	var lift := Vector2(0, -14.0 if p == 0 else 14.0)
	var rs := _btn_rects(p)
	var active := _allowed(p)
	var hide_pick := phase == "pass" or (mode == "local" and select_mode == "private" and picker != p)
	for i in rs.size():
		var r := rs[i]
		var ch := str(list[i])
		var chosen := sel[p] == ch and not hide_pick
		var dim := locked[p] and not chosen and not hide_pick
		if chosen:
			r.position += lift
		ArtLib.rr(c, Rect2(r.position + Vector2(0, 8), r.size), Color(0, 0, 0, 0.35), 30)
		var fillc: Color = Tok.INK_SOFT.lightened(0.12) if chosen else Tok.INK_DEEP
		var edge: Color = Tok.GREEN if (chosen and locked[p]) else (Tok.GOLD if chosen else Tok.INK_SOFT)
		ArtLib.rr(c, r, fillc, 30, edge, 6.0)
		var hs := minf(r.size.x * 0.34, r.size.y * 0.34)
		_hand(c, ch, r.get_center() + Vector2(0, -r.size.y * 0.06 * (1.0 if p == 0 else -1.0)), hs, rot, 0.55 if dim else (0.0 if not hide_pick else 0.3))
		_txt(c, str(RpsRules.LABEL[ch]).to_upper(), r.get_center() + Vector2(0, r.size.y * 0.38 * (1.0 if p == 0 else -1.0)), 28 if list.size() == 5 else 34, Tok.GOLD if chosen else Tok.IVORY, rot, 0, r.size.x)
	var lk := _lock_rect(p)
	var can := active and sel[p] != ""
	ArtLib.rr(c, Rect2(lk.position + Vector2(0, 8), lk.size), Color(0, 0, 0, 0.35), 40)
	var lc: Color = Tok.GREEN if locked[p] and not hide_pick else (Tok.GOLD if can else Tok.INK_SOFT)
	ArtLib.rr(c, lk, lc, 40, Tok.INK_DEEP, 6.0)
	var ltxt := "LOCK IN"
	if locked[p] and not hide_pick:
		ltxt = "LOCKED  ✓"
	elif not active:
		ltxt = "WAIT…" if not hide_pick else "LOCK IN"
	_txt(c, ltxt, lk.get_center(), 44, Tok.INK_DEEP if can else (Tok.IVORY if locked[p] else Tok.MUTED), rot, 0, lk.size.x)
	if timer_s > 0 and phase == "choose" and active:
		var tr := _timer_rect(p)
		ArtLib.rr(c, tr, Color(0, 0, 0, 0.4), 7)
		var f := clampf(timer_left / float(timer_s), 0.0, 1.0)
		var bar := Rect2(tr.position, Vector2(tr.size.x * f, tr.size.y))
		if p == 1:
			bar = Rect2(Vector2(tr.end.x - tr.size.x * f, tr.position.y), Vector2(tr.size.x * f, tr.size.y))
		if f > 0.0:
			ArtLib.rr(c, bar, Tok.RED if f < 0.34 else Tok.GOLD, 7)
	var hint := ""
	if p == 0 or mode == "local":
		if phase == "choose" and active:
			hint = "Pick a hand, then lock in" if sel[p] == "" else "Tap LOCK IN to confirm"
			if timer_s > 0:
				hint += "  ·  %d" % int(ceil(timer_left))
		elif phase == "choose" and locked[p]:
			hint = "Waiting for the other player" if mode == "local" else ""
	if hint != "":
		_txt(c, hint, lk.get_center() + Vector2(0, (_strip_h() * 0.19 * 0.5 + 40.0) * (1.0 if p == 0 else -1.0)), 30, Tok.MUTED, rot, 0, _vp.x - 100.0)

## Top area in the single-player and hand-off modes: recent rounds and a reminder of the turn.
func _paint_top_panel(c: Control) -> void:
	var r := Rect2(40.0, STRIP_TOP + 6.0, _vp.x - 80.0, _strip_h() - 18.0)
	ArtLib.rr(c, r, Color(0, 0, 0, 0.30), 36)
	var title := "RECENT ROUNDS"
	if mode == "local" and select_mode == "private" and phase != "pump" and not (phase == "reveal" or phase == "outcome"):
		title = "%s IS PICKING  ·  NO PEEKING" % player_names[picker].to_upper()
	_txt(c, title, Vector2(r.get_center().x, r.position.y + 48.0), 36, Tok.GOLD, 0.0, 0, r.size.x)
	if history.is_empty():
		_txt(c, "First round: show them what you've got", Vector2(r.get_center().x, r.get_center().y + 20.0), 34, Tok.MUTED, 0.0, 0, r.size.x)
		return
	var n := mini(history.size(), 8)
	var cell := minf(110.0, (r.size.x - 40.0) / 8.0)
	var x0 := r.get_center().x - cell * n * 0.5
	var y0 := r.position.y + 110.0
	for k in n:
		var e: Dictionary = history[history.size() - n + k]
		var o := RpsRules.outcome(str(e["p1"]), str(e["p2"]))
		var cr := Rect2(x0 + k * cell + 4.0, y0, cell - 8.0, cell * 1.55)
		var edge: Color = Tok.GREEN if o > 0 else (Tok.RED if o < 0 else Tok.MUTED)
		ArtLib.rr(c, cr, Tok.INK_DEEP, 18, edge, 5.0)
		_hand(c, str(e["p1"]), cr.position + Vector2(cr.size.x * 0.5, cr.size.y * 0.30), cell * 0.27, 0.0, 0.0)
		_hand(c, str(e["p2"]), cr.position + Vector2(cr.size.x * 0.5, cr.size.y * 0.72), cell * 0.27, PI, 0.0)
	var t := RpsRules.tally(history)
	_txt(c, "%s %d  ·  DRAWS %d  ·  %s %d" % [player_names[0].to_upper(), int(t["p1"]), int(t["draws"]), player_names[1].to_upper(), int(t["p2"])], Vector2(r.get_center().x, r.end.y - 52.0), 30, Tok.IVORY, 0.0, 0, r.size.x)

func _paint_pass(c: Control) -> void:
	var cover := Rect2(0, STRIP_TOP, _vp.x, _vp.y - STRIP_TOP)
	c.draw_rect(cover, Color(_c(stage["bottom"]), 0.97))
	var mid := Vector2(_vp.x * 0.5, _mid_y())
	_txt(c, "PASS TO", mid + Vector2(0, -230), 56, Tok.MUTED)
	_txt(c, player_names[1].to_upper(), mid + Vector2(0, -130), 120, Tok.GOLD, 0.0, 16)
	_txt(c, "%s has locked in a hand." % player_names[0], mid + Vector2(0, -10), 38, Tok.IVORY)
	_txt(c, "Take the device. Nobody peeks!", mid + Vector2(0, 50), 38, Tok.IVORY)
	var b := _pass_button()
	ArtLib.rr(c, Rect2(b.position + Vector2(0, 10), b.size), Color(0, 0, 0, 0.4), 60)
	ArtLib.rr(c, b, Tok.GOLD, 60, Tok.INK_DEEP, 6.0)
	_txt(c, "I'M READY", b.get_center(), 64, Tok.INK_DEEP, 0.0, 0, b.size.x)

func _paint_rules(c: Control) -> void:
	c.draw_rect(Rect2(Vector2.ZERO, _vp), Color(0, 0, 0, 0.82))
	var pairs: Array = []
	for pr in RpsRules.BEATS:
		if variant == "advanced" or bool(pr["std"]):
			pairs.append(pr)
	var row := 150.0 if pairs.size() <= 3 else 130.0
	var h := 250.0 + row * pairs.size()
	var r := Rect2(60.0, _vp.y * 0.5 - h * 0.5, _vp.x - 120.0, h)
	ArtLib.rr(c, r, Tok.INK_DEEP, 40, Tok.GOLD, 6.0)
	_txt(c, "HOW HANDS BEAT", Vector2(r.get_center().x, r.position.y + 70.0), 60, Tok.GOLD, 0.0, 0, r.size.x)
	for i in pairs.size():
		var pr: Dictionary = pairs[i]
		var cy := r.position.y + 170.0 + row * i + row * 0.4
		_hand(c, str(pr["w"]), Vector2(r.position.x + 130.0, cy), 64.0, 0.0, 0.0)
		_txt(c, RpsRules.verb_text(str(pr["w"]), str(pr["l"])).to_upper(), Vector2(r.get_center().x, cy), 32, Tok.IVORY, 0.0, 0, 520.0)
		_hand(c, str(pr["l"]), Vector2(r.end.x - 130.0, cy), 64.0, 0.0, 0.45)
	_txt(c, "Tap anywhere to close", Vector2(r.get_center().x, r.end.y - 44.0), 30, Tok.MUTED, 0.0, 0, r.size.x)

# ---- hands ----------------------------------------------------------------------------------
static var _hand_cache := {}

static func _hand_parts(kind: String) -> Array:
	if _hand_cache.has(kind):
		return _hand_cache[kind]
	var P: Array = []
	var cuff := {"k": "cap", "a": Vector2(-0.30, 0.78), "b": Vector2(0.30, 0.78), "w": 0.24, "r": "cuff"}
	match kind:
		"rock":
			P = [
				{"k": "cap", "a": Vector2(-0.22, 0.22), "b": Vector2(0.22, 0.22), "w": 0.74, "r": "skin"},
				{"k": "cap", "a": Vector2(-0.31, -0.18), "b": Vector2(-0.31, -0.18), "w": 0.27, "r": "skin"},
				{"k": "cap", "a": Vector2(-0.10, -0.23), "b": Vector2(-0.10, -0.23), "w": 0.27, "r": "skin"},
				{"k": "cap", "a": Vector2(0.11, -0.23), "b": Vector2(0.11, -0.23), "w": 0.27, "r": "skin"},
				{"k": "cap", "a": Vector2(0.32, -0.17), "b": Vector2(0.32, -0.17), "w": 0.26, "r": "skin"},
				{"k": "cap", "a": Vector2(-0.34, 0.34), "b": Vector2(0.12, 0.12), "w": 0.24, "r": "skin"},
				cuff,
				{"k": "line", "a": Vector2(-0.205, -0.15), "b": Vector2(-0.205, 0.04), "w": 0.022},
				{"k": "line", "a": Vector2(0.005, -0.18), "b": Vector2(0.005, 0.02), "w": 0.022},
				{"k": "line", "a": Vector2(0.215, -0.15), "b": Vector2(0.215, 0.04), "w": 0.022},
			]
		"paper":
			P = [
				{"k": "cap", "a": Vector2(-0.28, 0.0), "b": Vector2(-0.30, -0.42), "w": 0.17, "r": "skin"},
				{"k": "cap", "a": Vector2(-0.09, -0.02), "b": Vector2(-0.10, -0.56), "w": 0.17, "r": "skin"},
				{"k": "cap", "a": Vector2(0.10, -0.02), "b": Vector2(0.11, -0.52), "w": 0.17, "r": "skin"},
				{"k": "cap", "a": Vector2(0.29, 0.02), "b": Vector2(0.32, -0.36), "w": 0.16, "r": "skin"},
				{"k": "cap", "a": Vector2(-0.14, 0.30), "b": Vector2(0.14, 0.30), "w": 0.62, "r": "skin"},
				{"k": "cap", "a": Vector2(-0.34, 0.36), "b": Vector2(-0.62, 0.06), "w": 0.18, "r": "skin"},
				cuff,
				{"k": "line", "a": Vector2(-0.19, -0.08), "b": Vector2(-0.19, 0.22), "w": 0.02},
				{"k": "line", "a": Vector2(0.0, -0.08), "b": Vector2(0.0, 0.22), "w": 0.02},
				{"k": "line", "a": Vector2(0.195, -0.08), "b": Vector2(0.195, 0.22), "w": 0.02},
			]
		"scissors":
			P = [
				{"k": "cap", "a": Vector2(0.30, 0.10), "b": Vector2(0.30, 0.10), "w": 0.22, "r": "skin"},
				{"k": "cap", "a": Vector2(0.27, 0.27), "b": Vector2(0.27, 0.27), "w": 0.20, "r": "skin"},
				{"k": "cap", "a": Vector2(-0.07, 0.04), "b": Vector2(-0.30, -0.56), "w": 0.17, "r": "skin"},
				{"k": "cap", "a": Vector2(0.07, 0.04), "b": Vector2(0.30, -0.56), "w": 0.17, "r": "skin"},
				{"k": "cap", "a": Vector2(-0.16, 0.30), "b": Vector2(0.14, 0.30), "w": 0.58, "r": "skin"},
				{"k": "cap", "a": Vector2(-0.30, 0.42), "b": Vector2(0.06, 0.28), "w": 0.20, "r": "skin"},
				cuff,
				{"k": "line", "a": Vector2(0.0, 0.02), "b": Vector2(0.0, 0.14), "w": 0.02},
			]
		"lizard":
			P = [
				{"k": "cap", "a": Vector2(-0.05, 0.34), "b": Vector2(0.22, 0.34), "w": 0.56, "r": "skin"},
				{"k": "cap", "a": Vector2(0.12, 0.12), "b": Vector2(-0.30, -0.42), "w": 0.34, "r": "skin"},
				{"k": "cap", "a": Vector2(0.08, 0.46), "b": Vector2(-0.40, 0.14), "w": 0.20, "r": "skin"},
				{"k": "cap", "a": Vector2(-0.07, 0.58), "b": Vector2(0.30, 0.58), "w": 0.10, "r": "skin"},
				cuff,
				{"k": "poly", "pts": PackedVector2Array([Vector2(-0.16, 0.06), Vector2(-0.40, -0.10), Vector2(-0.45, 0.10), Vector2(-0.30, 0.20)]), "col": Color("3A1420")},
				{"k": "dot", "p": Vector2(-0.18, -0.30), "r": 0.045, "col": Color("141923")},
				{"k": "dot", "p": Vector2(-0.19, -0.32), "r": 0.015, "col": Color.WHITE},
				{"k": "line", "a": Vector2(-0.07, -0.05), "b": Vector2(0.06, -0.20), "w": 0.02},
			]
		"spock":
			P = [
				{"k": "cap", "a": Vector2(-0.30, 0.12), "b": Vector2(-0.43, -0.40), "w": 0.15, "r": "skin"},
				{"k": "cap", "a": Vector2(-0.11, 0.08), "b": Vector2(-0.16, -0.56), "w": 0.15, "r": "skin"},
				{"k": "cap", "a": Vector2(0.11, 0.08), "b": Vector2(0.17, -0.54), "w": 0.15, "r": "skin"},
				{"k": "cap", "a": Vector2(0.29, 0.12), "b": Vector2(0.43, -0.32), "w": 0.14, "r": "skin"},
				{"k": "cap", "a": Vector2(-0.14, 0.32), "b": Vector2(0.14, 0.32), "w": 0.62, "r": "skin"},
				{"k": "cap", "a": Vector2(-0.34, 0.40), "b": Vector2(-0.64, 0.12), "w": 0.17, "r": "skin"},
				cuff,
				{"k": "line", "a": Vector2(-0.205, 0.0), "b": Vector2(-0.23, 0.20), "w": 0.02},
				{"k": "line", "a": Vector2(0.205, 0.0), "b": Vector2(0.22, 0.20), "w": 0.02},
			]
	_hand_cache[kind] = P
	return P

static func _capsule(c: CanvasItem, a: Vector2, b: Vector2, w: float, col: Color) -> void:
	var d := b - a
	if d.length() > 0.5:
		var n := Vector2(-d.y, d.x).normalized() * w * 0.5
		c.draw_colored_polygon(PackedVector2Array([a + n, b + n, b - n, a - n]), col)
	c.draw_circle(a, w * 0.5, col)
	if d.length() > 0.5:
		c.draw_circle(b, w * 0.5, col)

## Draws one hand in local units (about one unit tall) at ctr, turned by rot, sz pixels per unit. dim 0..1 greys it out.
func _hand(c: CanvasItem, kind: String, ctr: Vector2, sz: float, rot: float, dim: float) -> void:
	var pl := 2 if cos(rot) < 0.0 else 1
	var tex: Texture2D = _rt.get("%s_p%d" % [kind, pl])
	if tex == null:
		return
	var k := sz / 200.0
	var tint := Color.WHITE.lerp(Color(0.35, 0.37, 0.45), clampf(dim / 0.45, 0.0, 1.0))
	c.draw_set_transform(ctr, rot, Vector2.ONE)
	if sz > 100.0:
		var shs := Vector2(256.0, 96.0) * k
		c.draw_texture_rect(_rt["hand_shadow"], Rect2(Vector2(-shs.x * 0.5, 60.0 * k - shs.y * 0.5), shs), false, Color(1, 1, 1, 0.5))
	c.draw_texture_rect(tex, Rect2(-Vector2(160.0, 160.0) * k, Vector2(320.0, 360.0) * k), false, tint)
	c.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
