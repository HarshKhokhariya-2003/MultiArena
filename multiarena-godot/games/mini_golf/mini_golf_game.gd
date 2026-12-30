extends GameBase
## Mini Golf scene. Each player plays the whole hole in turn (identical obstacle timing: the obstacle clock restarts for every turn).
## Drag back from anywhere to aim and set power, release to putt. Physics: GolfSim. Computer: GolfAI (time-sliced planning).

const PULL_FULL := 100.0          # course units of drag for full power
const PUTTERS: Array[Dictionary] = [
	{"id": "classic", "name": "Classic steel", "shaft": "#B9C0C8", "head": "#8A939C", "grip": "#2B2B2B", "trim": "#D93B3B"},
	{"id": "wood", "name": "Hickory", "shaft": "#C79A5E", "head": "#8A5A2B", "grip": "#4A2E15", "trim": "#F5D493"},
	{"id": "carbon", "name": "Carbon", "shaft": "#2D3137", "head": "#1B1E22", "grip": "#E5E5E5", "trim": "#33C3FF"},
	{"id": "gold", "name": "Gold", "shaft": "#E6C25A", "head": "#C9992D", "grip": "#5B3B12", "trim": "#FFF3C2"},
	{"id": "ruby", "name": "Ruby", "shaft": "#C94B5C", "head": "#8F2535", "grip": "#2A1A1A", "trim": "#FFD0D6"},
	{"id": "jade", "name": "Jade", "shaft": "#5CC59A", "head": "#2F8F6B", "grip": "#1F2F28", "trim": "#D6FFF0"},
]

var course_id := "garden"
var course: Dictionary
var ctheme: Dictionary
var holes: Array[int] = []
var fmt := "stroke"
var assist := "short"
var ball_ids: Array[String] = ["classic", "cherry"]
var putter: Dictionary
var ai_level := "medium"

var hole_idx := 0
var playoff := 0
var scores: Array = [[], []]
var po_scores: Array = []
var cur := 0
var hole: GolfHole
var balls: Array[GolfSim.Ball] = [null, null]
var strokes := 0
var pens := 0
var clock := 0.0
var phase := "aiming"        # aiming, thinking, rolling, between, over
var sim: GolfSim
var aim_angle := -PI / 2.0
var aim_pull := 0.0
var guide: Array[Vector2] = []
var _anchor := Vector2.ZERO
var _anchored := false
var _between := 0.0
var _after := ""
var _toast := ""
var _toast_t := 0.0
var _toast_col := Color.WHITE
var _sink := 0.0
var _planner: GolfAI
var _ai_fire_at := 0.0
var _ai_pull_t := 0.0
var _ai_pull_from := 0.0
var stats: Array[Dictionary] = [_new_stats(), _new_stats()]
var _gv: Control
var _vp := Vector2(1080, 2409)
var _s := 3.0
var _o := Vector2.ZERO
var _wall_pts := PackedVector2Array()
var _quality := "high"
var _reduce := false
var _time := 0.0
var _splash: Array[Dictionary] = []
var _trail: Array[Vector2] = []

static func _new_stats() -> Dictionary:
	return {"strokes": 0, "putts": 0, "birdies": 0, "pars": 0, "aces": 0, "penalties": 0}

func _game_setup() -> void:
	game_id = "miniGolf"
	sound_pack = "miniGolf"
	_quality = str(Save.setting("quality"))
	_reduce = bool(Save.setting("reduce_motion"))
	life.points_to_win = 9999
	life.rounds_to_win = 1
	_read_args()
	_gv = Control.new()
	_gv.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_gv.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_gv.draw.connect(_paint)
	add_child(_gv)
	_layout()
	get_viewport().size_changed.connect(_layout)
	touch.max_per_player = 1
	touch.touch_began.connect(func(_p: int, _i: int, pos: Vector2) -> void: _finger("down", pos))
	touch.touch_moved.connect(func(_p: int, _i: int, pos: Vector2, _r: Vector2) -> void: _finger("move", pos))
	touch.touch_ended.connect(func(_p: int, _i: int, pos: Vector2, _st: Vector2, _h: int, cancelled: bool) -> void:
		if cancelled:
			_anchored = false
			aim_pull = 0.0
			guide.clear()
		else:
			_finger("up", pos))
	_begin_turn()

func _read_args() -> void:
	var a := Router.args
	course_id = str(a.get("course", "garden"))
	course = GolfData.course(course_id)
	course_id = str(course["id"])
	ctheme = course["theme"]
	var n := 6 if str(a.get("holes", "3")) == "6" else 3
	holes.clear()
	for i in n:
		holes.append(i)
	fmt = "match" if str(a.get("format", "stroke")) == "match" else "stroke"
	assist = str(a.get("assist", "short"))
	if not ["off", "short", "full"].has(assist):
		assist = "short"
	ball_ids = [str(a.get("ball", "classic")), str(a.get("ball2", "cherry"))]
	var pid := str(a.get("putter", "classic"))
	putter = PUTTERS[0]
	for p in PUTTERS:
		if p["id"] == pid:
			putter = p
	ai_level = GolfAI.level_for_difficulty(difficulty)
	if mode == "ai":
		player_names = [Save.profile_name("You"), "Computer"]
	hole_idx = 0
	playoff = 0
	scores = [[], []]
	po_scores = []
	stats = [_new_stats(), _new_stats()]
	cur = 0

func _layout() -> void:
	_vp = get_viewport_rect().size
	var top := 330.0
	var bottom := 150.0
	var aw := _vp.x - 24.0
	var ah := _vp.y - top - bottom
	_s = minf(aw / 300.0, ah / 600.0)
	_o = Vector2((_vp.x - 300.0 * _s) * 0.5, top + (ah - 600.0 * _s) * 0.5)

func _to_course(pos: Vector2) -> Vector2:
	return (pos - _o) / _s

func _cur_hole() -> GolfHole:
	var idx := holes[hole_idx] if playoff == 0 else holes[(playoff - 1) % holes.size()]
	return GolfData.hole(course_id, idx)

# ---- turn flow -------------------------------------------------------------------------------------------
func _human_turn() -> bool:
	return not (mode == "ai" and cur == 1)

func _begin_turn() -> void:
	hole = _cur_hole()
	balls[cur] = GolfSim.new_ball(hole.start, 0)
	strokes = 0
	pens = 0
	clock = 0.0
	sim = null
	_sink = 0.0
	guide.clear()
	aim_pull = 0.0
	_anchored = false
	_planner = null
	var tgt := hole.nav_field().waypoint(hole.start.x, hole.start.y, 0, 70.0)
	aim_angle = atan2(tgt.y - hole.start.y, tgt.x - hole.start.x)
	_wall_pts = PackedVector2Array()
	for i in hole.wax.size():
		_wall_pts.append(Vector2(hole.wax[i], hole.way[i]))
		_wall_pts.append(Vector2(hole.wbx[i], hole.wby[i]))
	if _human_turn():
		phase = "aiming"
		touch.set_zones([{"player": cur, "rect": Rect2(Vector2.ZERO, _vp)}])
		_refresh_guide()
	else:
		phase = "thinking"
		touch.set_zones([])
		_planner = GolfAI.new(hole, balls[cur], clock + 2.4, ai_level, hole.number * 101 + strokes * 7 + int(Time.get_ticks_msec() % 997))
		_ai_fire_at = clock + 2.4
		_ai_pull_t = -1.0

func _say(text: String, col: Color = Color.WHITE, secs: float = 1.6) -> void:
	_toast = text
	_toast_col = col
	_toast_t = secs

func _finger(kind: String, pos: Vector2) -> void:
	if phase != "aiming" or not _human_turn():
		return
	if kind == "down":
		_anchor = pos
		_anchored = true
		return
	if not _anchored:
		return
	var v := (pos - _anchor) / _s
	var dist := v.length()
	var power := clampf((dist - 2.0) / PULL_FULL, 0.0, 1.0)
	var ang := atan2(-v.y, -v.x) if dist > 2.0 else aim_angle
	if kind == "move":
		aim_angle = ang
		aim_pull = power
		_refresh_guide()
	elif kind == "up":
		_anchored = false
		if power >= 0.05:
			aim_angle = ang
			aim_pull = power
			_stroke(ang, power)
		else:
			aim_pull = 0.0
			_refresh_guide()

func _refresh_guide() -> void:
	guide.clear()
	if assist == "off" or aim_pull < 0.03:
		return
	guide = predict_path(hole, balls[cur], clock, aim_angle, aim_pull, assist)

static func predict_path(h: GolfHole, b: GolfSim.Ball, t: float, ang: float, pw: float, mode_: String) -> Array[Vector2]:
	var out: Array[Vector2] = []
	if mode_ == "off":
		return out
	var s := GolfSim.new(h, b, t)
	s.emit = false
	s.putt(ang, pw)
	var limit := 0.5 if mode_ == "short" else 1.8
	out.append(Vector2(b.x, b.y))
	var steps := ceili(limit / GolfData.DT)
	var bounces := 0
	var lvx := s.ball.vx
	var lvy := s.ball.vy
	for i in steps:
		if s.outcome != "":
			break
		s.step()
		if i % 6 == 0:
			out.append(Vector2(s.ball.x, s.ball.y))
		if Vector2(s.ball.vx - lvx, s.ball.vy - lvy).length() > 60.0:
			bounces += 1
			out.append(Vector2(s.ball.x, s.ball.y))
			if mode_ == "short" or bounces >= 3:
				break
		lvx = s.ball.vx
		lvy = s.ball.vy
	out.append(Vector2(s.ball.x, s.ball.y))
	return out

func _stroke(ang: float, pw: float) -> void:
	sim = GolfSim.new(hole, balls[cur], clock)
	sim.putt(ang, pw)
	strokes += 1
	stats[cur]["putts"] += 1
	guide.clear()
	aim_pull = 0.0
	_trail.clear()
	phase = "rolling"
	touch.set_zones([])
	Save.haptic(10 + int(pw * 14.0))

func _game_reset() -> void:
	_read_args()
	phase = "aiming"
	_between = 0.0
	_after = ""
	_toast_t = 0.0
	_begin_turn()

func _game_round_won(_w: int) -> void:
	pass

func _game_stats_line() -> String:
	var a := stats[0]
	var b := stats[1]
	return "Strokes %d – %d  ·  Birdies or better %d – %d  ·  Pars %d – %d  ·  Penalties %d – %d" % [a["strokes"], b["strokes"], a["birdies"], b["birdies"], a["pars"], b["pars"], a["penalties"], b["penalties"]]

# ---- simulation ----------------------------------------------------------------------------------------------
func _game_step(dt: float) -> void:
	if phase == "rolling" and sim != null:
		var n := maxi(1, roundi(dt / GolfData.DT))
		for i in n:
			sim.step()
			if sim.outcome != "":
				break
		clock = sim.t
		_trail.append(Vector2(sim.ball.x, sim.ball.y))
		if _trail.size() > 14:
			_trail.pop_front()
		for e in sim.take_events():
			_on_event(e)
		if sim.outcome != "":
			_stroke_end()
	elif phase == "aiming" or phase == "thinking":
		clock += dt
		if phase == "thinking" and _planner != null and _planner.done and _ai_pull_t >= 0.0:
			_ai_aim_step(dt)
	elif phase == "between":
		clock += dt
		_between -= dt
		_sink = maxf(0.0, _sink - dt)
		if _trail.size() > 0:
			_trail.pop_front()
		if _between <= 0.0:
			_between_done()
	if _toast_t > 0.0:
		_toast_t -= dt
	_time += dt
	for i in range(_splash.size() - 1, -1, -1):
		_splash[i]["age"] += dt
		if float(_splash[i]["age"]) > 0.7:
			_splash.remove_at(i)

func _game_process(delta: float, _a: float) -> void:
	if life.state == MatchLifecycle.State.PLAYING and phase == "thinking" and _planner != null and not _planner.done:
		if _planner.work(6.0):
			_ai_pull_t = 0.0
			_ai_pull_from = _planner.angle
			aim_angle = _planner.angle
			aim_pull = 0.0
	_gv.queue_redraw()

func _ai_aim_step(dt: float) -> void:
	# the pull-back is stretched so the putt leaves exactly when the obstacle clock reaches the planned time
	var remaining := _ai_fire_at - clock
	var total := maxf(0.5, 0.9)
	if remaining <= 0.0 or _ai_pull_t >= total:
		aim_pull = _planner.power
		_stroke(_planner.angle, _planner.power)
		_planner = null
		return
	_ai_pull_t += dt
	var frac := clampf(_ai_pull_t / maxf(0.2, minf(total, remaining + _ai_pull_t)), 0.0, 1.0)
	aim_pull = _planner.power * frac
	if remaining <= 0.02:
		_ai_pull_t = total

func _on_event(e: Dictionary) -> void:
	var sp := float(e.get("speed", 0.0))
	match str(e["type"]):
		"putt":
			Audio.play("miniGolf/putt", "Gameplay", lerpf(-14.0, -3.0, clampf(sp / 560.0, 0.0, 1.0)), 0.04)
		"wall":
			Audio.play("miniGolf/wallA" if int(float(e["x"]) + float(e["y"])) % 2 == 0 else "miniGolf/wallB", "Gameplay", lerpf(-22.0, -4.0, clampf(sp / 360.0, 0.0, 1.0)), 0.05)
		"bumper":
			Audio.play("miniGolf/bumper", "Gameplay", -4.0)
			Save.haptic(12)
		"blade":
			Audio.play("miniGolf/wallB", "Gameplay", -8.0)
		"sand":
			Audio.play("miniGolf/sand", "Gameplay", -8.0)
		"splash":
			Audio.play("miniGolf/splash", "Gameplay", -3.0)
			Save.haptic(30)
			_splash.append({"p": Vector2(float(e["x"]), float(e["y"])), "age": 0.0})
		"hole":
			Audio.play("miniGolf/hole", "Gameplay", -3.0)
			Save.haptic(30)
		"lip":
			Audio.play("miniGolf/lip", "Gameplay", -6.0)
		"launch":
			Audio.play("miniGolf/whoosh", "Gameplay", -5.0)
		"land":
			Audio.play("miniGolf/wallA", "Gameplay", lerpf(-24.0, -8.0, clampf(sp / 400.0, 0.0, 1.0)))

func _stroke_end() -> void:
	var o := sim.outcome
	balls[cur] = sim.ball.copy()
	balls[cur].vx = 0.0
	balls[cur].vy = 0.0
	if o == "holed":
		_finish_player(strokes + pens * hole.penalty, false)
		return
	if o == "water" or o == "oob":
		pens += 1
		stats[cur]["penalties"] += 1
		_say("Water! +%d penalty" % hole.penalty if o == "water" else "Out of bounds! +%d penalty" % hole.penalty, Color("6EC6FF") if o == "water" else Tok.RED, 1.6)
		var lvl := balls[cur].level
		balls[cur] = GolfSim.new_ball(sim.stroke_start, lvl)
	if strokes + pens * hole.penalty >= hole.max_strokes:
		_say("Pick up: stroke limit reached", Tok.RED, 1.6)
		_finish_player(hole.max_strokes, true)
		return
	sim = null
	var tgt := hole.nav_field().waypoint(balls[cur].x, balls[cur].y, balls[cur].level, 70.0)
	aim_angle = atan2(tgt.y - balls[cur].y, tgt.x - balls[cur].x)
	aim_pull = 0.0
	if _human_turn():
		phase = "aiming"
		touch.set_zones([{"player": cur, "rect": Rect2(Vector2.ZERO, _vp)}])
		_refresh_guide()
	else:
		phase = "thinking"
		_ai_fire_at = clock + 2.4
		_planner = GolfAI.new(hole, balls[cur], _ai_fire_at, ai_level, hole.number * 101 + strokes * 7 + int(clock * 10.0) + 3)
		_ai_pull_t = -1.0

func _finish_player(score: int, picked_up: bool) -> void:
	var p := cur
	if playoff > 0:
		while po_scores.size() < playoff:
			po_scores.append([0, 0])
		(po_scores[playoff - 1] as Array)[p] = score
	else:
		(scores[p] as Array).append(score)
	var term := GolfRules.score_term(strokes, hole.par)
	stats[p]["strokes"] += score
	if not picked_up:
		if strokes == 1:
			stats[p]["aces"] += 1
		if score - hole.par <= -1:
			stats[p]["birdies"] += 1
		if score == hole.par:
			stats[p]["pars"] += 1
		_say("%s: %s (%d)" % [player_names[p], term, score], Tok.GOLD, 2.2)
		var under := score - hole.par
		Audio.play("miniGolf/ace" if strokes == 1 else ("miniGolf/eagle" if under <= -2 else ("miniGolf/birdie" if under == -1 else "miniGolf/hole")), "Gameplay", -3.0)
	phase = "between"
	_sink = 0.35 if not picked_up else 0.0
	_between = 2.4
	_after = "next_player" if p == 0 else "hole_done"
	sim = null
	touch.set_zones([])

func _between_done() -> void:
	if _after == "next_player":
		cur = 1
		_begin_turn()
	elif _after == "hole_done":
		_hole_done()

func _hole_done() -> void:
	var n := holes.size()
	if playoff > 0:
		var e: Array = po_scores[playoff - 1]
		var w := 1 if int(e[0]) < int(e[1]) else (2 if int(e[1]) < int(e[0]) else 0)
		if w != 0 or playoff >= GolfData.MAX_PLAYOFFS:
			_settle(w)
			return
		playoff += 1
		_say("Playoff hole %d" % playoff, Tok.GOLD, 2.0)
		cur = 0
		_begin_turn()
		return
	var a: Array = scores[0]
	var b: Array = scores[1]
	var left := n - a.size()
	if fmt == "match":
		var d := GolfRules.match_decided(GolfRules.match_tally(a, b), left)
		if d != 0:
			_settle(d)
			return
	if left > 0:
		hole_idx += 1
		cur = 0
		_begin_turn()
		return
	var w2 := 0
	if fmt == "match":
		var t := GolfRules.match_tally(a, b)
		w2 = 1 if t[0] > t[1] else (2 if t[1] > t[0] else 0)
	else:
		w2 = GolfRules.stroke_winner(a, b)
	if w2 == 0:
		playoff = 1
		_say("Tied! Playoff hole", Tok.GOLD, 2.0)
		cur = 0
		_begin_turn()
		return
	_settle(w2)

func _settle(w: int) -> void:
	phase = "over"
	touch.set_zones([])
	if fmt == "match":
		var t := GolfRules.match_tally(scores[0], scores[1])
		life.scores = [t[0], t[1]]
	else:
		life.scores = [GolfRules.total(scores[0]), GolfRules.total(scores[1])]
	if mode == "ai" and w == 2:
		Audio.play("common/lose", "UI", -4.0)
	else:
		Audio.play("miniGolf/course", "Gameplay", -3.0)
	life.finish_match(w - 1)

# ---- drawing --------------------------------------------------------------------------------------------------------------
func _c(hex: String) -> Color:
	return Color(hex)

func _poly(c: CanvasItem, pts: PackedVector2Array, col: Color) -> void:
	if pts.size() >= 3 and not Geometry2D.triangulate_polygon(pts).is_empty():
		c.draw_colored_polygon(pts, col)

func _shape(c: CanvasItem, s: Dictionary, col: Color) -> void:
	var t: String = s["t"]
	if t == "rect":
		c.draw_rect(Rect2(s["x"], s["y"], s["w"], s["h"]), col)
	elif t == "circle":
		c.draw_circle(Vector2(s["x"], s["y"]), s["r"], col)
	else:
		_poly(c, s["pts"], col)

func _paint() -> void:
	var c := _gv
	# sky and backdrop
	var sky: Array = ctheme["sky"]
	c.draw_polygon(PackedVector2Array([Vector2.ZERO, Vector2(_vp.x, 0), _vp, Vector2(0, _vp.y)]), PackedColorArray([_c(sky[0]), _c(sky[0]), _c(sky[1]), _c(sky[1])]))
	if ctheme.get("grid", false):
		var gc := Color(_c(str(ctheme["accent"])), 0.12)
		var x := 0.0
		while x < _vp.x:
			c.draw_line(Vector2(x, 0), Vector2(x, _vp.y), gc, 2.0)
			x += 90.0
		var y := 0.0
		while y < _vp.y:
			c.draw_line(Vector2(0, y), Vector2(_vp.x, y), gc, 2.0)
			y += 90.0
	if hole != null:
		c.draw_set_transform(_o, 0.0, Vector2(_s, _s))
		_paint_hole(c)
		c.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	_paint_hud(c)

func _paint_hole(c: Control) -> void:
	var th := ctheme
	var ground: Array = th["ground"]
	var wallc: Array = th["wall"]
	var accent := _c(str(th["accent"]))
	# footprints
	for pass_level in 2:
		for f in hole.footprints:
			if bool(f["bridge"]) or int(f["level"]) != pass_level:
				continue
			var pts: PackedVector2Array = f["pts"]
			if pass_level == 1:
				var sh := PackedVector2Array()
				for p in pts:
					sh.append(p + Vector2(3, 5))
				_poly(c, sh, Color(0, 0, 0, 0.3))
			_poly(c, pts, _c(ground[0]) if pass_level == 0 else _c(ground[0]).lightened(0.12))
	var stripe := Color(_c(ground[1]), 0.5)
	for f in hole.footprints:
		if bool(f["bridge"]) or int(f["level"]) != 0:
			continue
		var pts2: PackedVector2Array = f["pts"]
		var bb := Rect2(pts2[0], Vector2.ZERO)
		for p in pts2:
			bb = bb.expand(p)
		var yy := bb.position.y
		var k := 0
		while yy < bb.end.y:
			if k % 2 == 0:
				var band := Geometry2D.intersect_polygons(pts2, PackedVector2Array([Vector2(bb.position.x, yy), Vector2(bb.end.x, yy), Vector2(bb.end.x, yy + 30.0), Vector2(bb.position.x, yy + 30.0)]))
				for poly in band:
					_poly(c, poly, stripe)
			yy += 30.0
			k += 1
	# surfaces
	for r in hole.regions:
		var sdef: Dictionary = GolfData.SURFACES[r["surface"]]
		_shape(c, r["shape"], _c(str(sdef["a"])))
	# water
	for hz in hole.hazards:
		var active := GolfSim.water_active(hz, clock if phase != "rolling" or sim == null else sim.t)
		var wc := Color("3FA7E0") if active else Color(0.25, 0.65, 0.88, 0.25)
		_shape(c, hz["shape"], wc)
		if active:
			var sh: Dictionary = hz["shape"]
			if sh["t"] == "rect":
				var yy2: float = sh["y"] + 8.0 + fposmod(_time * 8.0, 14.0)
				while yy2 < sh["y"] + sh["h"]:
					c.draw_line(Vector2(sh["x"] + 6.0, yy2), Vector2(sh["x"] + sh["w"] - 6.0, yy2), Color(1, 1, 1, 0.18), 1.5)
					yy2 += 14.0
	for f in hole.footprints:
		if bool(f["bridge"]):
			var w2: Dictionary = GolfData.SURFACES["wood"]
			_poly(c, f["pts"], _c(str(w2["a"])))
			var bp: PackedVector2Array = f["pts"]
			var bl := bp.duplicate()
			bl.append(bp[0])
			c.draw_polyline(bl, _c(str(w2["b"])), 1.5)
	# slopes
	for s in hole.slopes:
		_paint_slope(c, s)
	# ramps
	for r in hole.ramps:
		_paint_ramp(c, r, accent)
	# walls
	if _wall_pts.size() > 0:
		c.draw_multiline(_wall_pts, _c(wallc[1]), 8.0)
		c.draw_multiline(_wall_pts, _c(wallc[0]), 5.0)
	# movers
	var t := clock if (phase != "rolling" or sim == null) else sim.t
	for m in hole.movers:
		_paint_mover(c, m, t, accent, wallc)
	# cup, tee, flag
	var hp := hole.hole
	c.draw_circle(hp, GolfData.HOLE_R + 1.5, Color(0, 0, 0, 0.35))
	c.draw_circle(hp, GolfData.HOLE_R, Color("151515"))
	c.draw_arc(hp, GolfData.HOLE_R, 0.0, TAU, 28, Color(1, 1, 1, 0.35), 1.2)
	c.draw_circle(hole.start, 6.0, Color(1, 1, 1, 0.22))
	c.draw_arc(hole.start, 6.0, 0.0, TAU, 20, Color(1, 1, 1, 0.5), 1.0)
	c.draw_line(hp, hp + Vector2(0, -34), Color("EDEDED"), 1.6)
	c.draw_colored_polygon(PackedVector2Array([hp + Vector2(0, -34), hp + Vector2(16, -29), hp + Vector2(0, -24)]), accent if str(ctheme["accent"]) != "#E9F3FA" else Tok.RED)
	# splash rings
	for sp in _splash:
		var a := float(sp["age"]) / 0.7
		c.draw_arc(sp["p"], 4.0 + a * 16.0, 0.0, TAU, 20, Color(1, 1, 1, 1.0 - a), 1.5)
	# guide
	if guide.size() > 1 and phase == "aiming":
		for i in range(1, guide.size()):
			c.draw_circle(guide[i], 1.8, Color(1, 1, 1, 0.9 * (1.0 - float(i) / guide.size() * 0.5)))
	# balls (the other player's ball is not in play on this hole)
	var b := balls[cur]
	if phase == "rolling" and sim != null:
		b = sim.ball            # the live ball, so the roll is visible every frame
	if b != null:
		if phase == "aiming" or phase == "thinking":
			_paint_putter(c, b)
		if _trail.size() > 2 and _quality != "low":
			for i in range(1, _trail.size()):
				var f := float(i) / _trail.size()
				c.draw_line(_trail[i - 1], _trail[i], Color(1, 1, 1, 0.35 * f), 2.2 * f + 0.6)
		if not b.holed:
			_paint_ball(c, b, ball_ids[cur], 1.0)
		elif _sink > 0.0:
			var k := _sink / 0.35
			_paint_ball(c, b, ball_ids[cur], k, k)

func _paint_slope(c: Control, s: Dictionary) -> void:
	var dir := Vector2(s["ax"], s["ay"])
	if dir.length() < 1.0:
		return
	var d := dir.normalized()
	var perp := Vector2(-d.y, d.x)
	var bb := Rect2(0, 0, 300, 600)
	var sh: Dictionary = s["shape"]
	var x := 0.0
	while x < 300.0:
		var y := 0.0
		while y < 600.0:
			if GolfHole.in_shape(sh, x + 14.0, y + 14.0):
				var ctr := Vector2(x + 14.0, y + 14.0)
				var ph := fposmod(_time * 30.0, 14.0) / 14.0
				var p := ctr + d * (ph - 0.5) * 12.0
				c.draw_polyline(PackedVector2Array([p - d * 4.0 + perp * 5.0, p + d * 3.0, p - d * 4.0 - perp * 5.0]), Color(1, 1, 1, 0.3), 1.4)
			y += 28.0
		x += 28.0
	bb.size = bb.size

func _paint_ramp(c: Control, r: Dictionary, accent: Color) -> void:
	var rect := Rect2(r["x"], r["y"], r["w"], r["h"])
	var launch := float(r["launch"]) > 0.0
	c.draw_rect(rect, Color("FF9A3D") if launch else Color(0.85, 0.8, 0.65))
	var dir: Vector2 = r["dir"]
	var cen := rect.get_center()
	var perp := Vector2(-dir.y, dir.x)
	var ln := absf(rect.size.x * dir.x) + absf(rect.size.y * dir.y)
	var wd := absf(rect.size.x * perp.x) + absf(rect.size.y * perp.y)
	for i in 4:
		var o := (float(i) / 3.0 - 0.5) * ln * 0.7
		var p := cen + dir * o
		c.draw_polyline(PackedVector2Array([p - dir * 4.0 + perp * wd * 0.3, p + dir * 3.0, p - dir * 4.0 - perp * wd * 0.3]), Color(0, 0, 0, 0.3), 2.0)
	c.draw_rect(rect, Color(0, 0, 0, 0.25), false, 1.5)

func _paint_mover(c: Control, m: Dictionary, t: float, accent: Color, wallc: Array) -> void:
	var k: String = m["t"]
	var st := GolfSim.mover_state(m, t)
	if k == "windmill":
		var mx: float = m["x"]
		var my: float = m["y"]
		var ln: float = m["len"]
		var th: float = float(m.get("thick", 5.0))
		var ang: float = st["angle"]
		var n: int = int(m["blades"])
		c.draw_circle(Vector2(mx, my) + Vector2(2, 3), 9.0, Color(0, 0, 0, 0.3))
		for i in n:
			var a := ang + i * TAU / n
			var e := Vector2(mx + cos(a) * ln, my + sin(a) * ln)
			c.draw_line(Vector2(mx, my) + Vector2(2, 3), e + Vector2(2, 3), Color(0, 0, 0, 0.25), th + 1.0)
			c.draw_line(Vector2(mx, my), e, _c(wallc[1]), th + 1.5)
			c.draw_line(Vector2(mx, my), e, accent, th)
		c.draw_circle(Vector2(mx, my), 7.0, _c(wallc[1]))
		c.draw_circle(Vector2(mx, my), 4.0, accent.lightened(0.3))
	elif k == "slider":
		var r := Rect2(float(st["cx"]) - float(m["w"]) / 2.0, float(st["cy"]) - float(m["h"]) / 2.0, m["w"], m["h"])
		c.draw_rect(Rect2(r.position + Vector2(2, 3), r.size), Color(0, 0, 0, 0.3))
		c.draw_rect(r, _c(wallc[1]))
		c.draw_rect(r.grow(-1.5), accent)
	elif k == "gate":
		var r2 := Rect2(m["x"], m["y"], m["w"], m["h"])
		if bool(st["open"]):
			c.draw_rect(r2, Color(accent, 0.15))
			c.draw_rect(r2, Color(accent, 0.5), false, 1.2)
		else:
			c.draw_rect(Rect2(r2.position + Vector2(2, 3), r2.size), Color(0, 0, 0, 0.3))
			c.draw_rect(r2, accent)
			c.draw_rect(r2, _c(wallc[1]), false, 1.5)
	elif k == "bumper":
		var p := Vector2(m["x"], m["y"])
		var rad: float = m["r"]
		c.draw_circle(p + Vector2(2, 3), rad, Color(0, 0, 0, 0.3))
		c.draw_circle(p, rad, _c(wallc[1]))
		c.draw_circle(p, rad - 2.5, accent)
		c.draw_circle(p + Vector2(-rad * 0.25, -rad * 0.25), rad * 0.3, Color(1, 1, 1, 0.5))
	elif k == "block":
		var r3 := Rect2(m["x"], m["y"], m["w"], m["h"])
		c.draw_rect(Rect2(r3.position + Vector2(2, 3), r3.size), Color(0, 0, 0, 0.3))
		c.draw_rect(r3, _c(wallc[1]))
		c.draw_rect(r3.grow(-2.0), _c(wallc[0]))

func _paint_ball(c: Control, b: GolfSim.Ball, id: String, alpha: float, scale: float = 1.0) -> void:
	var d := GolfData.ball(id)
	var pos := Vector2(b.x, b.y)
	var lift := b.z
	var r := GolfData.BALL_R * (1.0 + lift / 80.0) * scale
	var col := _c(str(d["color"]))
	var acc := _c(str(d["accent"]))
	c.draw_circle(pos + Vector2(1.5, 2.5 + lift * 0.4), GolfData.BALL_R * 0.95, Color(0, 0, 0, 0.3 * alpha))
	var ctr := pos + Vector2(0, -lift * 0.5)
	c.draw_circle(ctr, r, Color(col, alpha))
	match str(d["pattern"]):
		"stripe":
			c.draw_line(ctr + Vector2(-r * 0.8, 0), ctr + Vector2(r * 0.8, 0), acc, r * 0.5)
		"dots":
			for q in [Vector2(-0.4, -0.3), Vector2(0.4, -0.1), Vector2(0.0, 0.45)]:
				c.draw_circle(ctr + q * r, r * 0.17, acc)
		"ring":
			c.draw_arc(ctr, r * 0.6, 0.0, TAU, 14, acc, r * 0.22)
		"half":
			c.draw_arc(ctr, r * 0.5, 0.0, PI, 10, acc, r)
		"star":
			c.draw_circle(ctr, r * 0.32, acc)
	c.draw_arc(ctr, r, 0.0, TAU, 18, Color(0, 0, 0, 0.45), 1.0)
	c.draw_circle(ctr + Vector2(-r * 0.3, -r * 0.35), r * 0.22, Color(1, 1, 1, 0.55))

func _paint_putter(c: Control, b: GolfSim.Ball) -> void:
	var dir := Vector2(cos(aim_angle), sin(aim_angle))
	var back := -dir
	var pos := Vector2(b.x, b.y)
	if aim_pull < 0.02:
		# a faint aim arrow when not pulling
		var tip := pos + dir * 34.0
		c.draw_line(pos + dir * 10.0, tip, Color(1, 1, 1, 0.55), 1.6)
		c.draw_colored_polygon(PackedVector2Array([tip + dir * 6.0, tip + dir.rotated(2.5) * 5.0, tip + dir.rotated(-2.5) * 5.0]), Color(1, 1, 1, 0.7))
	var off := 9.0 + aim_pull * 38.0
	var head := pos + back * off
	var perp := Vector2(-back.y, back.x)
	var shaft_end := head + back * 52.0 + perp * 6.0
	c.draw_line(head, shaft_end, _c(str(putter["shaft"])), 2.2)
	c.draw_line(head + back * 38.0 + perp * 4.4, shaft_end, _c(str(putter["grip"])), 3.4)
	var hs := PackedVector2Array([head + perp * 9.0 - back * 1.0, head - perp * 9.0 - back * 1.0, head - perp * 9.0 + back * 4.0, head + perp * 9.0 + back * 4.0])
	_poly(c, hs, _c(str(putter["head"])))
	c.draw_line(head + perp * 8.0, head - perp * 8.0, _c(str(putter["trim"])), 1.2)

# ---- HUD (screen space) ------------------------------------------------------------------------------------
func _card_value(p: int) -> int:
	if fmt == "match":
		var t := GolfRules.match_tally(scores[0], scores[1])
		return t[p]
	var done := GolfRules.total(scores[p])
	if p == cur and phase != "between" and phase != "over":
		return done + strokes + pens * (hole.penalty if hole != null else 1)
	return done

func _paint_hud(c: Control) -> void:
	var top_y := 40.0
	var card_h := 150.0
	var cw := _vp.x * 0.5 - 150.0
	_card(c, 0, Rect2(150.0, top_y, cw - 10.0, card_h))
	_card(c, 1, Rect2(150.0 + cw + 10.0, top_y, cw - 10.0, card_h))
	var w := _vp.x - 300.0
	var label := ""
	if hole != null:
		var hn := ("PLAYOFF %d" % playoff) if playoff > 0 else ("HOLE %d / %d" % [hole_idx + 1, holes.size()])
		label = "%s  ·  %s  ·  PAR %d" % [hn, str(hole.hole_name).to_upper(), hole.par]
	var size := 36
	while Tok.FONT.get_string_size(label, HORIZONTAL_ALIGNMENT_CENTER, -1, size).x > w - 30.0 and size > 22:
		size -= 2
	ArtLib.rr(c, Rect2(Vector2(150.0, top_y + card_h + 14.0), Vector2(w, 66.0)), Color(Tok.INK_DEEP, 0.82), 30.0, Color(Tok.GOLD, 0.45), 3.0)
	c.draw_string(Tok.FONT, Vector2(150.0, top_y + card_h + 14.0 + 45.0), label, HORIZONTAL_ALIGNMENT_CENTER, w, size, Tok.IVORY)
	var sub := "%s  ·  %s" % [str(course["name"]).to_upper(), "MATCH PLAY" if fmt == "match" else "STROKE PLAY"]
	c.draw_string(Tok.FONT, Vector2(150.0, top_y + card_h + 14.0 + 66.0 + 34.0), sub, HORIZONTAL_ALIGNMENT_CENTER, w, 28, Color(Tok.INK_DEEP, 0.85))
	# power meter and hint
	var by := _vp.y - 100.0
	var bw := _vp.x - 240.0
	ArtLib.rr(c, Rect2(Vector2(120.0, by), Vector2(bw, 34.0)), Color(Tok.INK_DEEP, 0.75), 17.0)
	if aim_pull > 0.01:
		var col := Tok.GREEN.lerp(Tok.GOLD, clampf(aim_pull * 2.0, 0.0, 1.0)).lerp(Tok.RED, clampf(aim_pull * 2.0 - 1.0, 0.0, 1.0))
		ArtLib.rr(c, Rect2(Vector2(124.0, by + 4.0), Vector2(maxf(26.0, (bw - 8.0) * aim_pull), 26.0)), col, 13.0)
	var hint := "DRAG BACK TO AIM  ·  RELEASE TO PUTT"
	if phase == "thinking" or (phase == "rolling" and not _human_turn()):
		hint = "%s IS PUTTING…" % player_names[cur].to_upper()
	elif phase == "rolling":
		hint = ""
	if hint != "":
		ArtLib.rr(c, Rect2(Vector2(120.0, by - 84.0), Vector2(bw, 64.0)), Color(Tok.INK_DEEP, 0.78), 30.0)
		c.draw_string(Tok.FONT, Vector2(120.0, by - 84.0 + 43.0), hint, HORIZONTAL_ALIGNMENT_CENTER, bw, 32, Tok.IVORY)
	if _toast_t > 0.0:
		var a := clampf(_toast_t * 3.0, 0.0, 1.0)
		var ts := 74
		while Tok.FONT.get_string_size(_toast, HORIZONTAL_ALIGNMENT_CENTER, -1, ts).x > _vp.x - 80.0 and ts > 32:
			ts -= 4
		c.draw_string_outline(Tok.FONT, Vector2(40.0, _vp.y * 0.5), _toast, HORIZONTAL_ALIGNMENT_CENTER, _vp.x - 80.0, ts, 20, Color(Tok.INK_DEEP, a))
		c.draw_string(Tok.FONT, Vector2(40.0, _vp.y * 0.5), _toast, HORIZONTAL_ALIGNMENT_CENTER, _vp.x - 80.0, ts, Color(_toast_col, a))

func _card(c: Control, p: int, r: Rect2) -> void:
	var col := Tok.RED if p == 0 else Tok.BLUE
	var active := cur == p and phase != "over"
	ArtLib.rr(c, Rect2(r.position + Vector2(0, 8), r.size), Tok.INK_DEEP, 30.0)
	ArtLib.rr(c, r, col.lightened(0.1) if active else col, 30.0, Tok.GOLD if active else Tok.INK_DEEP, 6.0)
	ArtLib.rr(c, Rect2(r.position + Vector2(8, 6), Vector2(r.size.x - 16, r.size.y * 0.26)), Color(1, 1, 1, 0.16), 18.0)
	ArtLib.rr(c, Rect2(r.position + Vector2(r.size.x - 170.0, 12.0), Vector2(158.0, 104.0)), Tok.INK_DEEP, 28.0)
	c.draw_string_outline(Tok.FONT, r.position + Vector2(24.0, 50.0), player_names[p].to_upper(), HORIZONTAL_ALIGNMENT_LEFT, r.size.x * 0.55, 34, 12, Tok.INK_DEEP)
	c.draw_string(Tok.FONT, r.position + Vector2(24.0, 50.0), player_names[p].to_upper(), HORIZONTAL_ALIGNMENT_LEFT, r.size.x * 0.55, 34, Tok.IVORY)
	var role := "NEXT" if not active else "PLAYING"
	if active and hole != null:
		role = "STROKES %d" % (strokes + pens * hole.penalty)
	elif (scores[p] as Array).size() > 0 and fmt != "match":
		var lastv: int = (scores[p] as Array)[(scores[p] as Array).size() - 1]
		role = "LAST HOLE %d" % lastv
	c.draw_string(Tok.FONT, r.position + Vector2(24.0, 92.0), role, HORIZONTAL_ALIGNMENT_LEFT, r.size.x * 0.6, 27, Tok.GOLD if active else Color(Tok.IVORY, 0.85))
	c.draw_string(Tok.FONT, r.position + Vector2(r.size.x - 150.0, 100.0), str(_card_value(p)), HORIZONTAL_ALIGNMENT_RIGHT, 126.0, 84, Tok.GOLD if active else Tok.IVORY)
	var line := ""
	if fmt == "match":
		line = "HOLES WON"
	else:
		var pars: Array = []
		for i in (scores[p] as Array).size():
			pars.append(GolfData.hole(course_id, holes[i]).par)
		var vp := GolfRules.vs_par(scores[p], pars)
		line = "TOTAL  %s" % ("E" if vp == 0 else ("%+d" % vp))
	c.draw_string(Tok.FONT, r.position + Vector2(24.0, r.size.y - 18.0), line, HORIZONTAL_ALIGNMENT_LEFT, r.size.x * 0.6, 26, Color(Tok.IVORY, 0.85))
