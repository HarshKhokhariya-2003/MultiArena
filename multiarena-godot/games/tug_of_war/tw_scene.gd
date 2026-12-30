extends GameBase
## Tug of War: tap your half of the screen to pull the marker along the rope into your zone. Tapping too fast drains
## stamina and weakens pulls, so find a steady rhythm. Bottom half is player one's; the top half is the computer's or
## player two's (turned half a turn).

const ROPE_X := 540.0
const ROPE_TOP := 640.0
const ROPE_BOT := 1900.0
const P_COL := [Tok.RED, Tok.BLUE]

var world: TwWorld
var level := "medium"
var look: Dictionary
var seconds := 20
var best_of := 3
var stamina_on := true
var started := false
var _vp := Vector2(1080, 2409)
var _sv: Control
var _gv: Control
var _fx: Array = []
var _end_t := -1.0
var _pad := [0.0, 0.0]
var _banner := ""
var _banner_t := 0.0
var _time := 0.0

func _game_setup() -> void:
	game_id = "tugOfWar"
	sound_pack = "tugOfWar"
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
	touch.max_per_player = 5
	touch.touch_began.connect(_on_began)
	_new_match()
	get_viewport().size_changed.connect(_layout)

func _game_reset() -> void:
	_new_match()

func _read_args() -> void:
	var a := Router.args
	level = TwConfig.level_for(difficulty, str(a.get("strength", "auto")))
	seconds = int(str(a.get("time", "20")))
	best_of = int(str(a.get("bestof", "3")))
	stamina_on = str(a.get("stamina", "on")) == "on"
	look = TwConfig.look(str(a.get("look", "meadow")))

func _new_match() -> void:
	_read_args()
	_fx = []
	_end_t = -1.0
	started = false
	_banner = ""
	_pad = [0.0, 0.0]
	world = TwWorld.new(randi() & 0x7fffffff, float(seconds), best_of, stamina_on, level if mode == "ai" else "")
	_layout()
	if _sv != null:
		_sv.queue_redraw()

func _layout() -> void:
	_vp = get_viewport_rect().size
	var zones: Array[Dictionary] = []
	if mode == "local":
		zones.append({"player": 1, "rect": Rect2(0, 0, _vp.x, _vp.y * 0.5)})
		zones.append({"player": 0, "rect": Rect2(0, _vp.y * 0.5, _vp.x, _vp.y)})
	else:
		zones.append({"player": 0, "rect": Rect2(Vector2.ZERO, _vp)})
	touch.set_zones(zones)
	if _sv != null:
		_sv.queue_redraw()

func _on_began(p: int, _i: int, _pos: Vector2) -> void:
	if not started or life.state != MatchLifecycle.State.PLAYING:
		return
	pull(p)

## Used by input and the tests.
func pull(p: int) -> bool:
	return world.tap(p)

func _marker_y() -> float:
	return (ROPE_TOP + ROPE_BOT) * 0.5 + world.m * (ROPE_BOT - ROPE_TOP) * 0.5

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
		_pad[p] = maxf(0.0, float(_pad[p]) - d * 6.0)
	_banner_t = maxf(0.0, _banner_t - d)
	if life != null and life.state == MatchLifecycle.State.PLAYING and _end_t >= 0.0:
		_end_t += d
		if _end_t > 0.4:
			_end_match()
	if _gv != null:
		_gv.queue_redraw()

func _end_match() -> void:
	if life.state != MatchLifecycle.State.PLAYING:
		return
	_end_t = -1.0
	life.scores = [int(world.wins[0]), int(world.wins[1])]
	life.finish_match(world.winner())

func _game_stats_line() -> String:
	return "Rounds %d : %d  ·  Taps %d : %d  ·  Furthest pull %d%% : %d%%" % [world.wins[0], world.wins[1], world.taps[0], world.taps[1], int(round(world.peak[0] * 100.0)), int(round(world.peak[1] * 100.0))]

func _on_event(e: Dictionary) -> void:
	match str(e["k"]):
		"tap":
			var p: int = int(e["p"])
			_pad[p] = 1.0
			Audio.play("tugOfWar/pull", "Gameplay", -9.0 + 4.0 * float(e["eff"]), 0.08)
			if p == 0 or mode == "local":
				Save.haptic(6)
			_fx.append({"kind": "dust", "pos": Vector2(ROPE_X + randf_range(-40.0, 40.0), _marker_y()), "t": 0.0, "life": 0.35, "p": p})
		"go":
			Audio.play("tugOfWar/go", "Gameplay", -4.0)
			_banner = "PULL!"
			_banner_t = 0.8
		"ready":
			_banner = "ROUND %d" % world.round_no
			_banner_t = 1.0
		"round_end":
			var w: int = int(e["w"])
			Audio.play("tugOfWar/round", "Gameplay", -3.0)
			Save.haptic(24)
			_banner = "DRAW — REPLAY" if w < 0 else "%s WINS THE ROUND" % str(player_names[w]).to_upper()
			_banner_t = 1.7
		"over":
			Audio.play("tugOfWar/end", "Gameplay", -3.0)

# ---- painting -------------------------------------------------------------------------------
func _ltxt(c: CanvasItem, s: String, left: Vector2, size_: int, col: Color, w: float = 360.0, align: int = HORIZONTAL_ALIGNMENT_LEFT) -> void:
	c.draw_string(Tok.FONT, left + Vector2(0.0, size_ * 0.36), s, align, w, size_, col)

func _paint_static() -> void:
	var c := _sv
	var top := Color(str(look["top"]))
	var bottom := Color(str(look["bottom"]))
	var bands := 28
	for i in bands:
		var y0 := _vp.y * i / bands
		c.draw_rect(Rect2(0, y0, _vp.x, _vp.y / bands + 1.0), top.lerp(bottom, float(i) / (bands - 1)))
	var r := RandomNumberGenerator.new()
	r.seed = 33
	for k in 22:
		c.draw_circle(Vector2(r.randf() * _vp.x, r.randf() * _vp.y), r.randf_range(12.0, 44.0), Color(1, 1, 1, 0.08))
	var halfh := _vp.y * 0.5
	ArtLib.duel_wash(c, Rect2(0, 0, _vp.x, halfh), Rect2(0, halfh, _vp.x, halfh), 0.0, 0.1)
	ArtLib.spark(c, Vector2(ROPE_X, (ROPE_TOP + ROPE_BOT) * 0.5), 150.0, Color(Tok.GOLD, 0.22))
	# Winning zones at each end of the rope.
	for p in 2:
		var zr := Rect2(80.0, ROPE_TOP - 30.0 if p == 1 else ROPE_BOT - 150.0, _vp.x - 160.0, 180.0)
		ArtLib.rr(c, zr, Color(P_COL[p], 0.28), 60, Color(P_COL[p], 0.7), 6.0)

func _paint() -> void:
	if world == null:
		return
	var c := _gv
	_paint_header(c)
	_paint_rope(c)
	for p in 2:
		_paint_pad(c, p)
	for f in _fx:
		_paint_fx(c, f)
	if _banner_t > 0.0:
		var a := minf(1.0, _banner_t / 0.3)
		var r := Rect2(120.0, 1105.0, _vp.x - 240.0, 130.0)
		ArtLib.rr(c, r, Color(Tok.INK_DEEP, 0.92 * a), 50, Color(Tok.GOLD, a), 6.0)
		_ltxt(c, _banner, r.position + Vector2(0, 65), 54, Color(Tok.GOLD, a), r.size.x, HORIZONTAL_ALIGNMENT_CENTER)

func _paint_header(c: Control) -> void:
	for p in 2:
		var x := 150.0 + p * 466.0
		var r := Rect2(x, 36.0, 440.0, 144.0)
		var lead: bool = int(world.wins[p]) > int(world.wins[1 - p])
		ArtLib.rr(c, Rect2(r.position + Vector2(0, 8), r.size), Tok.INK_DEEP, 30)
		ArtLib.rr(c, r, P_COL[p].lightened(0.1) if lead else P_COL[p], 30, Tok.GOLD if lead else Tok.INK_DEEP, 6.0)
		ArtLib.rr(c, Rect2(r.position + Vector2(8, 6), Vector2(r.size.x - 16, 36.0)), Color(1, 1, 1, 0.16), 18)
		ArtLib.rr(c, Rect2(r.end.x - 40.0 - 200.0, r.position.y + 14.0, 214.0, 116.0), Tok.INK_DEEP, 30)
		var nm := str(player_names[p]).to_upper()
		c.draw_string_outline(Tok.FONT, Vector2(x + 30.0, r.position.y + 46.0 + 38 * 0.36), nm, HORIZONTAL_ALIGNMENT_LEFT, 190.0, 38, 12, Tok.INK_DEEP)
		_ltxt(c, nm, Vector2(x + 30.0, r.position.y + 46.0), 38, Tok.IVORY, 190.0)
		var tp := "Taps %d" % int(world.taps[p])
		c.draw_string_outline(Tok.FONT, Vector2(x + 30.0, r.position.y + 106.0 + 28 * 0.36), tp, HORIZONTAL_ALIGNMENT_LEFT, 190.0, 28, 10, Tok.INK_DEEP)
		_ltxt(c, tp, Vector2(x + 30.0, r.position.y + 106.0), 28, Tok.IVORY, 190.0)
		var txt := str(int(world.wins[p]))
		c.draw_string(Tok.FONT, Vector2(r.end.x - 230.0, r.position.y + 104.0), txt, HORIZONTAL_ALIGNMENT_RIGHT, 190.0, 96, Tok.GOLD if lead else Tok.IVORY)
	var pill := Rect2(150.0, 196.0, _vp.x - 174.0, 54.0)
	ArtLib.rr(c, pill, Color(Tok.INK_DEEP, 0.7), 27, Color(Tok.GOLD, 0.4), 3.0)
	var left := maxf(0.0, world.limit - world.clock)
	var bar := Rect2(pill.position + Vector2(10, 40), Vector2(pill.size.x - 20.0, 7.0))
	c.draw_rect(bar, Color(1, 1, 1, 0.15))
	c.draw_rect(Rect2(bar.position, Vector2(bar.size.x * left / world.limit, bar.size.y)), Tok.RED if left < 5.0 else Tok.GOLD)
	_ltxt(c, "FIRST TO %d  ·  %d s" % [world.need(), int(ceil(left))], pill.position + Vector2(0, 20), 26, Tok.IVORY, pill.size.x, HORIZONTAL_ALIGNMENT_CENTER)

func _paint_rope(c: Control) -> void:
	var rope := Color(str(look["rope"]))
	var my := _marker_y()
	var sag := sin(_time * 3.0) * 4.0 * (1.0 - absf(world.m))
	c.draw_line(Vector2(ROPE_X, ROPE_TOP), Vector2(ROPE_X, ROPE_BOT), rope.darkened(0.4), 26.0, true)
	c.draw_line(Vector2(ROPE_X, ROPE_TOP), Vector2(ROPE_X, ROPE_BOT), rope, 20.0, true)
	var n := 40
	for i in n:
		var y := lerpf(ROPE_TOP, ROPE_BOT, float(i) / n) + fmod(world.m * 400.0, 30.0)
		if y > ROPE_TOP and y < ROPE_BOT:
			c.draw_line(Vector2(ROPE_X - 10.0, y), Vector2(ROPE_X + 10.0, y + 12.0), rope.darkened(0.3), 4.0, true)
	# Centre line and the marker flag.
	var cy := (ROPE_TOP + ROPE_BOT) * 0.5
	c.draw_line(Vector2(ROPE_X - 120.0, cy), Vector2(ROPE_X + 120.0, cy), Color(1, 1, 1, 0.55), 6.0, true)
	var mc := Color(str(look["mark"]))
	c.draw_circle(Vector2(ROPE_X, my + 6.0), 46.0, Color(0, 0, 0, 0.3))
	c.draw_circle(Vector2(ROPE_X, my), 46.0, mc.darkened(0.3))
	c.draw_circle(Vector2(ROPE_X, my), 38.0, mc)
	c.draw_colored_polygon(PackedVector2Array([Vector2(ROPE_X + 36.0, my - 70.0 + sag), Vector2(ROPE_X + 36.0 + 110.0, my - 40.0 + sag), Vector2(ROPE_X + 36.0, my - 10.0 + sag)]), Color(1, 1, 1, 0.9))
	c.draw_line(Vector2(ROPE_X + 36.0, my - 80.0), Vector2(ROPE_X + 36.0, my), Tok.INK_DEEP, 6.0, true)
	# Who is winning: arrow hint on the near zone.
	for p in 2:
		var near: float = world.m if p == 0 else -world.m
		var zy := ROPE_BOT - 60.0 if p == 0 else ROPE_TOP + 60.0
		var a := clampf(near, 0.0, 1.0)
		if a > 0.05:
			c.draw_circle(Vector2(ROPE_X, zy), 40.0 + 30.0 * a, Color(P_COL[p], 0.25 * a))

func _paint_pad(c: Control, p: int) -> void:
	var ctr := Vector2(ROPE_X, 2170.0) if p == 0 else Vector2(ROPE_X, 410.0)
	var s := 1.0 + 0.12 * float(_pad[p])
	var col: Color = P_COL[p]
	var stam: float = world.st[p]
	var weak := stam < 0.3 and world.stamina_on
	c.draw_circle(ctr + Vector2(0, 10), 120.0 * s, Color(0, 0, 0, 0.3))
	c.draw_circle(ctr, 120.0 * s, col.darkened(0.35))
	c.draw_circle(ctr, 104.0 * s, col)
	c.draw_circle(ctr + Vector2(-30, -34), 28.0, Color(1, 1, 1, 0.3))
	var lab := "TAP!" if not weak else "EASE OFF"
	var rot := PI if (p == 1 and mode == "local") else 0.0
	c.draw_set_transform_matrix(Transform2D(rot, ctr))
	_ltxt(c, lab, Vector2(-100, 0), 40 if not weak else 28, Tok.IVORY, 200.0, HORIZONTAL_ALIGNMENT_CENTER)
	c.draw_set_transform_matrix(Transform2D.IDENTITY)
	if world.stamina_on:
		c.draw_arc(ctr, 142.0, -PI / 2.0, -PI / 2.0 + TAU, 48, Color(0, 0, 0, 0.35), 14.0, true)
		var sc := Color("6BE08B") if stam > 0.5 else (Tok.GOLD if stam > 0.25 else Tok.RED)
		if stam > 0.01:
			c.draw_arc(ctr, 142.0, -PI / 2.0, -PI / 2.0 + TAU * stam, 48, sc, 14.0, true)

func _paint_fx(c: Control, f: Dictionary) -> void:
	var t := float(f["t"]) / float(f["life"])
	var col: Color = P_COL[int(f["p"])]
	var pos: Vector2 = f["pos"]
	for k in 5:
		var ang := TAU * k / 5.0 + 0.7
		c.draw_circle(pos + Vector2(cos(ang), sin(ang)) * (24.0 + 60.0 * t), 9.0 * (1.0 - t), Color(col, 0.8 * (1.0 - t)))
