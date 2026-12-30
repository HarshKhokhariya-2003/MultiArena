extends GameBase
## Racing Cars scene. Simulation: RacingEngine (pure, tested). Draws the track from cached meshes, the cars, effects, HUD and the
## touch controls. Touch zone ids: 0..4 = player 1 (left, right, gas, brake, nitro), 5..9 = player 2.

const KINDS: Array[String] = ["left", "right", "gas", "brake", "nitro"]
const BAND_H := 560.0
const SUBSTEPS := 2

var eng: RacingEngine
var bot: RacingAI
var _view: Control
var _world: Control
var _vp := Vector2(1080, 1920)
var _vrect := Rect2()
var _cam := Vector2.ZERO
var _zoom := 3.0
var _shared := false
var _trial := false
var _auto := false
var _quality := "high"
var _reduce := false
var _clock := 0.0
var _meshes: Array[Dictionary] = []   # {mesh, ...}
var _decor: Array[Dictionary] = []
var _speck: Array[Vector3] = []
var _btn_c: Array = [[], []]          # per player: Array[Vector2] centre of each button (screen)
var _btn_r: Array = [[], []]
var _down: Array = [[false, false, false, false, false], [false, false, false, false, false]]
var _bands: Array[Rect2] = []
var _shake := 0.0
var _result_sent := false
var _theme: Dictionary
var _snd_low: AudioStreamPlayer
var _snd_high: AudioStreamPlayer
var _snd_skid: AudioStreamPlayer
var _rpm := 0.14
var _gear := 0
var _thr := 0.0
var _skid_lvl := 0.0
var _brake_cd := 0.0
var _mini_pts := PackedVector2Array()

func _game_setup() -> void:
	game_id = "racingCars"
	sound_pack = "racingCars"
	_quality = str(Save.setting("quality"))
	_reduce = bool(Save.setting("reduce_motion"))
	life.points_to_win = 1
	var track_id := str(Router.args.get("arena", RacingData.DEFAULT_TRACK))
	var laps := int(str(Router.args.get("laps", "3")))
	var rmode := str(Router.args.get("raceMode", "quick"))
	_trial = rmode == "trial" and mode == "ai"
	_auto = str(Router.args.get("auto", "off")) == "on"
	var c1 := str(Router.args.get("car", RacingData.DEFAULT_CAR_P1))
	var c2 := str(Router.args.get("car2", ""))
	if c2 == "" or mode == "ai":
		var pool: Array[String] = []
		for k in RacingData.CARS:
			if k["id"] != c1:
				pool.append(str(k["id"]))
		c2 = pool[randi() % pool.size()]
	eng = RacingEngine.new(c1, c2, track_id, laps, "trial" if _trial else "quick", _auto, 1.0, randi())
	_theme = eng.track.def
	if _trial:
		life.rounds_to_win = 1
	if mode == "ai":
		if not _trial:
			bot = RacingAI.new(1, difficulty, randi())
		player_names = [Save.profile_name("You"), "Computer"]
	else:
		player_names = ["Red", "Blue"]
	_shared = mode == "local"
	add_child(Backdrop.new())
	_world = Control.new()
	_world.clip_contents = true
	_world.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_world.draw.connect(_paint_world)
	add_child(_world)
	_view = Control.new()
	_view.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_view.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_view.draw.connect(_paint_ui)
	add_child(_view)
	_build_track_meshes()
	_build_decor()
	_snd_low = _make_loop("racingCars/engineLow")
	_snd_high = _make_loop("racingCars/engineHigh")
	_snd_skid = _make_loop("racingCars/skid")
	_layout()
	_snap_camera()
	get_viewport().size_changed.connect(_layout)
	touch.max_per_player = 1
	touch.touch_began.connect(func(id: int, _i: int, _pos: Vector2) -> void: _press(id, true))
	touch.touch_ended.connect(func(id: int, _i: int, _pos: Vector2, _st: Vector2, _h: int, _c: bool) -> void: _press(id, false))

func _make_loop(id: String) -> AudioStreamPlayer:
	var p := AudioStreamPlayer.new()
	p.bus = "Gameplay"
	p.volume_db = -80.0
	var src := Audio.stream_for(id)
	if src is AudioStreamWAV:
		var w := (src as AudioStreamWAV).duplicate() as AudioStreamWAV
		w.loop_mode = AudioStreamWAV.LOOP_FORWARD
		w.loop_begin = 0
		w.loop_end = w.data.size() / 2
		p.stream = w
	add_child(p)
	if p.stream != null:
		p.play()
	return p

func _press(id: int, down: bool) -> void:
	var p := id / 5
	var k := id % 5
	_down[p][k] = down
	eng.set_button(p, KINDS[k], down)
	if down:
		Save.haptic(8)

# ---- layout ---------------------------------------------------------------------------------
func _layout() -> void:
	_vp = get_viewport_rect().size
	_bands.clear()
	var b0 := Rect2(0.0, _vp.y - BAND_H, _vp.x, BAND_H)
	_bands.append(b0)
	if mode == "local":
		_bands.append(Rect2(0.0, 0.0, _vp.x, BAND_H))
		_vrect = Rect2(0.0, BAND_H, _vp.x, _vp.y - 2.0 * BAND_H)
	else:
		_vrect = Rect2(0.0, 0.0, _vp.x, _vp.y - BAND_H)
	_world.position = _vrect.position
	_world.size = _vrect.size
	countdown_offset = Vector2(0.0, _vrect.get_center().y - _vp.y * 0.5 - 40.0)
	# buttons in band-local coordinates (x, ly) then mapped to the screen per player
	var w := _vp.x
	var ly := 335.0
	var defs: Array[Array] = [
		[w * 0.12, ly, 95.0], [w * 0.325, ly, 95.0],
		[w * 0.875, ly, 108.0], [w * 0.51, ly + 10.0, 85.0], [w * 0.675, ly - 5.0, 85.0],
	]
	if _auto:
		defs = [[w * 0.15, ly, 108.0], [w * 0.39, ly, 108.0], [0.0, 0.0, 0.0], [w * 0.64, ly + 10.0, 100.0], [w * 0.86, ly, 112.0]]
	var zones: Array[Dictionary] = []
	for p in (2 if mode == "local" else 1):
		var cs: Array[Vector2] = []
		var rs: Array[float] = []
		for k in 5:
			var d: Array = defs[k]
			var lx: float = d[0]
			var lyy: float = d[1]
			var r: float = d[2]
			var c := Vector2(lx, _vp.y - BAND_H + lyy) if p == 0 else Vector2(_vp.x - lx, BAND_H - lyy)
			cs.append(c)
			rs.append(r)
			if r > 0.0:
				zones.append({"player": p * 5 + k, "rect": Rect2(c - Vector2(r, r) * 1.12, Vector2(r, r) * 2.24)})
		_btn_c[p] = cs
		_btn_r[p] = rs
	touch.set_zones(zones)
	_mini_pts = PackedVector2Array()

# ---- camera -----------------------------------------------------------------------------------
func _shared_zoom() -> float:
	var b := eng.track.bounds
	return minf(_vrect.size.x / b.size.x, _vrect.size.y / b.size.y) * 0.97

func _follow_zoom(speed: float) -> float:
	return (_vp.x / 360.0) * 0.95 * (1.0 - 0.2 * minf(1.0, speed / 300.0))

func _snap_camera() -> void:
	if _shared:
		_cam = eng.track.bounds.get_center()
		_zoom = _shared_zoom()
	else:
		var c := eng.cars[0]
		_cam = Vector2(c.x, c.y)
		_zoom = _follow_zoom(0.0)

func _update_camera(dt: float) -> void:
	var b := eng.track.bounds
	if _shared:
		_cam = b.get_center()
		_zoom = _shared_zoom()
		return
	var c := eng.cars[0]
	var tgt := Vector2(c.x + c.vx * 0.28, c.y + c.vy * 0.28)
	var d := minf(dt, 0.1)
	_cam += (tgt - _cam) * (1.0 - exp(-4.0 * d))
	_zoom += (_follow_zoom(c.speed) - _zoom) * (1.0 - exp(-1.4 * d))
	var hw := _vrect.size.x / 2.0 / _zoom
	var hh := _vrect.size.y / 2.0 / _zoom
	var bx0 := b.position.x - 40.0
	var bx1 := b.end.x + 40.0
	var by0 := b.position.y - 40.0
	var by1 := b.end.y + 40.0
	_cam.x = (bx0 + bx1) / 2.0 if bx1 - bx0 <= hw * 2.0 else clampf(_cam.x, bx0 + hw, bx1 - hw)
	_cam.y = (by0 + by1) / 2.0 if by1 - by0 <= hh * 2.0 else clampf(_cam.y, by0 + hh, by1 - hh)

# ---- track meshes -----------------------------------------------------------------------------
func _strip(lat_a: Callable, lat_b: Callable, colf: Callable) -> ArrayMesh:
	var tr := eng.track
	var verts := PackedVector2Array()
	var cols := PackedColorArray()
	for i in tr.n:
		var j := (i + 1) % tr.n
		var col: Color = colf.call(i)
		if col.a <= 0.0:
			continue
		var a0 := tr.point_at(i, float(lat_a.call(i)))
		var b0 := tr.point_at(i, float(lat_b.call(i)))
		var a1 := tr.point_at(j, float(lat_a.call(j)))
		var b1 := tr.point_at(j, float(lat_b.call(j)))
		verts.append_array([a0, b0, b1, a0, b1, a1])
		for _k in 6:
			cols.append(col)
	var mesh := ArrayMesh.new()
	if verts.size() == 0:
		return mesh
	var arr: Array = []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = verts
	arr[Mesh.ARRAY_COLOR] = cols
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	return mesh

func _build_track_meshes() -> void:
	var tr := eng.track
	var t := _theme
	var run := RacingData.RUNOFF
	var kerb := RacingData.KERB
	var bar := RacingData.BARRIER
	var off := Color(str(t["off"]))
	var asphalt := Color(str(t["asphalt"]))
	var dirt := Color(str(t["dirt"]))
	var line := Color(str(t["line"]))
	var ka := Color(str(t["kerb_a"]))
	var kb := Color(str(t["kerb_b"]))
	var ba := Color(str(t["bar_a"]))
	var bb := Color(str(t["bar_b"]))
	_meshes.clear()
	# run-off area (the surface that slows you), a touch lighter near the road
	_meshes.append({"m": _strip(func(i: int) -> float: return -(tr.hw[i] + run), func(i: int) -> float: return tr.hw[i] + run, func(_i: int) -> Color: return off)})
	_meshes.append({"m": _strip(func(i: int) -> float: return -(tr.hw[i] + run * 0.5), func(i: int) -> float: return tr.hw[i] + run * 0.5, func(_i: int) -> Color: return off.lightened(0.05))})
	# kerbs on sharp corners
	for sgn in [-1.0, 1.0]:
		var sg: float = sgn
		_meshes.append({"m": _strip(
			func(i: int) -> float: return sg * tr.hw[i],
			func(i: int) -> float: return sg * (tr.hw[i] + kerb),
			func(i: int) -> Color:
				if absf(tr.curv[i]) <= 1.0 / 420.0:
					return Color(line, 0.0)
				return ka if (i / 3) % 2 == 0 else kb)})
	# road, with its surface colour per stretch
	_meshes.append({"m": _strip(func(i: int) -> float: return -tr.hw[i], func(i: int) -> float: return tr.hw[i], func(i: int) -> Color:
		match tr.surface_kind_at(i):
			"dirt": return dirt
			"gravel": return dirt.darkened(0.1)
			"snow": return Color("DCE7EF")
			"ice": return Color("B9DDF5")
		return asphalt)})
	# edge lines
	for sgn2 in [-1.0, 1.0]:
		var s2: float = sgn2
		_meshes.append({"m": _strip(
			func(i: int) -> float: return s2 * (tr.hw[i] - 5.0) - 0.7,
			func(i: int) -> float: return s2 * (tr.hw[i] - 5.0) + 0.7,
			func(i: int) -> Color:
				var sharp := absf(tr.curv[i]) > 1.0 / 420.0
				return Color(line, 0.0 if sharp else 0.8))})
	# centre dashes
	_meshes.append({"m": _strip(func(_i: int) -> float: return -1.1, func(_i: int) -> float: return 1.1, func(i: int) -> Color:
		return Color(line, 0.0 if (i / 3) % 2 == 1 or tr.surface_kind_at(i) == "snow" or tr.surface_kind_at(i) == "ice" else 0.65))})
	# barriers
	for sgn3 in [-1.0, 1.0]:
		var s3: float = sgn3
		_meshes.append({"m": _strip(
			func(i: int) -> float: return s3 * (tr.hw[i] + run),
			func(i: int) -> float: return s3 * (tr.hw[i] + run + bar),
			func(i: int) -> Color: return ba if (i / 4) % 2 == 0 else bb)})
		_meshes.append({"m": _strip(
			func(i: int) -> float: return s3 * (tr.hw[i] + run + bar),
			func(i: int) -> float: return s3 * (tr.hw[i] + run + bar + 3.0),
			func(_i: int) -> Color: return Color(0, 0, 0, 0.25))})

func _build_decor() -> void:
	var tr := eng.track
	var rs := RandomNumberGenerator.new()
	rs.seed = hash(str(tr.def["id"]))
	_decor.clear()
	_speck.clear()
	var b := tr.bounds.grow(260.0)
	for i in 260:
		_speck.append(Vector3(rs.randf_range(b.position.x, b.end.x), rs.randf_range(b.position.y, b.end.y), rs.randf()))
	var tries := 0
	while _decor.size() < 140 and tries < 3000:
		tries += 1
		var p := Vector2(rs.randf_range(b.position.x, b.end.x), rs.randf_range(b.position.y, b.end.y))
		# keep clear of the road, its run-off and the barrier
		var min_d := INF
		for k in range(0, tr.n, 2):
			min_d = minf(min_d, p.distance_to(Vector2(tr.xs[k], tr.ys[k])) - tr.hw[k])
		if min_d < RacingData.RUNOFF + RacingData.BARRIER + 26.0:
			continue
		_decor.append({"p": p, "r": rs.randf_range(0.8, 1.3), "k": rs.randi() % 3})

# ---- input / step -----------------------------------------------------------------------------
func _game_reset() -> void:
	eng.reset_round()
	if bot != null:
		bot.reset()
	_result_sent = false
	for p in 2:
		for k in 5:
			_down[p][k] = false
	_snap_camera()
	_rpm = 0.14

func _game_step(dt: float) -> void:
	for _i in SUBSTEPS:
		if bot != null:
			bot.update(eng, dt / SUBSTEPS)
		eng.step(dt / SUBSTEPS)
	for ev in eng.take_events():
		_on_event(ev)
	if _brake_cd > 0.0:
		_brake_cd -= dt
	for c in eng.cars:
		if c.active and c.brake_amt > 0.85 and c.forward > 110.0 and c.contact_t <= 0.0 and _brake_cd <= 0.0:
			Audio.play("racingCars/brake", "Gameplay", -8.0 + minf(4.0, (c.forward - 90.0) / 60.0), 0.04)
			_brake_cd = 0.9
	if not _result_sent and not eng.result.is_empty():
		_result_sent = true
		var w := int(eng.result["winner"])
		life.award_point(maxi(w, 0), "rc-r%d" % life.round_no)

func _on_event(ev: Dictionary) -> void:
	match str(ev["type"]):
		"crash":
			var imp := float(ev["impact"])
			Audio.play("racingCars/crash", "Gameplay", lerpf(-12.0, -1.0, clampf(imp / 200.0, 0.0, 1.0)), 0.05)
			Save.haptic(40 if imp > 120.0 else 20)
			if not _reduce and (mode == "local" or int(ev["who"]) == 0 or int(ev["who"]) == -1):
				_shake = maxf(_shake, clampf(imp / 20.0, 2.0, 9.0))
		"nitro":
			Audio.play("racingCars/nitro", "Gameplay", -4.0, 0.03)
			Save.haptic(15)
		"lap":
			if mode == "local" or int(ev["who"]) == 0:
				Audio.play("racingCars/lap", "Gameplay", -4.0)
		"finish":
			Audio.play("racingCars/raceWin", "Gameplay", -3.0)
			Save.haptic(60)

func _game_round_won(_w: int) -> void:
	var g := life.generation
	await get_tree().create_timer(1.0).timeout
	if g == life.generation:
		finish_round()

func _game_stats_line() -> String:
	var a := eng.cars[0]
	var b := eng.cars[1]
	if _trial:
		return "Time %s  ·  Best lap %s  ·  Top speed %d km/h  ·  Hits %d" % [_fmt(a.finish_time + a.penalty if a.finished else eng.clock), _fmt(a.best_lap if a.best_lap < INF else 0.0), int(a.max_speed * RacingData.KMH), a.collisions]
	return "Time %s – %s  ·  Best lap %s – %s  ·  Top speed %d – %d km/h  ·  Hits %d – %d" % [_fmt(_tm(a)), _fmt(_tm(b)), _fmt(a.best_lap if a.best_lap < INF else 0.0), _fmt(b.best_lap if b.best_lap < INF else 0.0), int(a.max_speed * RacingData.KMH), int(b.max_speed * RacingData.KMH), a.collisions, b.collisions]

func _tm(c: RacingEngine.Car) -> float:
	return c.finish_time if c.finished else eng.clock + c.penalty

func _fmt(t: float) -> String:
	var m := int(t / 60.0)
	return "%d:%04.1f" % [m, t - m * 60.0]

func _game_process(delta: float, _a: float) -> void:
	_clock += delta
	_update_camera(delta)
	_shake = maxf(0.0, _shake - delta * 24.0)
	_update_sound(delta)
	_world.queue_redraw()
	_view.queue_redraw()

func _update_sound(delta: float) -> void:
	var live := life.state == MatchLifecycle.State.PLAYING and eng.resolution.is_empty()
	if not live:
		for p in [_snd_low, _snd_high, _snd_skid]:
			(p as AudioStreamPlayer).volume_db = -80.0
		return
	var d := eng.cars[0]
	if mode == "local" and eng.cars[1].active and eng.cars[1].speed > d.speed:
		d = eng.cars[1]
	var top: float = float(d.spec["vmax"]) * (1.0 + float(d.spec["nitro_speed"]) * d.nitro_level)
	var ratio := clampf(absf(d.forward) / top, 0.0, 1.0)
	var pos := ratio * 5.0
	var gear := mini(4, int(pos))
	var frac := minf(1.0, pos - gear)
	var target := clampf(0.14 + 0.86 * (0.28 + 0.72 * frac) * (0.5 + 0.5 * d.throttle), 0.0, 1.0)
	var k := 1.0 - exp(-(20.0 if gear < _gear else 7.0) * delta)
	_rpm += (target - _rpm) * k
	_gear = gear
	_thr += (d.throttle - _thr) * (1.0 - exp(-8.0 * delta))
	var low := clampf((1.0 - _rpm) * (0.55 + 0.45 * _thr) + 0.12, 0.0, 1.0)
	var high := clampf(_rpm * (0.35 + 0.65 * _thr), 0.0, 1.0)
	_set_loop(_snd_low, low * 0.8, 0.82 + _rpm * 0.5)
	_set_loop(_snd_high, high * 0.7, 0.8 + _rpm * 0.55)
	var slip := 0.0
	for c in eng.cars:
		if c.active and c.speed > 40.0:
			slip = maxf(slip, c.slip)
	_skid_lvl += (slip - _skid_lvl) * (1.0 - exp(-(14.0 if slip > _skid_lvl else 6.0) * delta))
	_set_loop(_snd_skid, clampf(_skid_lvl * 0.85, 0.0, 0.85) if _skid_lvl > 0.06 else 0.0, 1.0)

func _set_loop(p: AudioStreamPlayer, lin: float, pitch: float) -> void:
	p.volume_db = -80.0 if lin <= 0.001 else linear_to_db(lin) - 6.0
	p.pitch_scale = clampf(pitch, 0.5, 2.0)
	if p.stream != null and not p.playing:
		p.play()

# ---- drawing: world ---------------------------------------------------------------------------
func _setw(v: CanvasItem, off: Vector2 = Vector2.ZERO) -> void:
	var sh := Vector2(randf_range(-1, 1), randf_range(-1, 1)) * _shake if _shake > 0.0 else Vector2.ZERO
	v.draw_set_transform(_vrect.size / 2.0 - _cam * _zoom + sh + off * _zoom, 0.0, Vector2(_zoom, _zoom))

func _paint_world() -> void:
	var v := _world
	var tr := eng.track
	var ground := Color(str(_theme["ground"]))
	v.draw_rect(Rect2(Vector2.ZERO, _vrect.size), ground)
	_setw(v)
	var big := tr.bounds.grow(1600.0)
	v.draw_rect(big, ground)
	if _quality != "low":
		var g2 := Color(str(_theme["ground2"]))
		for sp in _speck:
			v.draw_circle(Vector2(sp.x, sp.y), 5.0 + sp.z * 10.0, g2)
	for m in _meshes:
		v.draw_mesh(m["m"], null)
	_draw_start_line(v)
	_draw_marks(v)
	if _quality != "low":
		_draw_decor(v)
	var order: Array[RacingEngine.Car] = []
	for c in eng.cars:
		if c.active:
			order.append(c)
	for c in order:
		_draw_car_shadow(v, c)
	for p in eng.fx:
		var t := float(p["t"]) / float(p["max"])
		var col: Color = p["c"]
		v.draw_circle(p["p"], float(p["r"]) * (1.0 + (1.0 if col.r > 0.8 and col.g > 0.8 else 0.0) * t), Color(col, (1.0 - t) * (0.55 if col.r > 0.8 and col.g > 0.8 and col.b > 0.8 else 0.9)))
	for c in order:
		_draw_car(v, c)
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

func _draw_start_line(v: Control) -> void:
	var tr := eng.track
	var h := tr.heading_at(0)
	var c := Vector2(tr.xs[0], tr.ys[0])
	v.draw_set_transform(_vrect.size / 2.0 - _cam * _zoom + c * _zoom, h, Vector2(_zoom, _zoom))
	var w := tr.hw[0]
	var cell := 6.0
	var cols := int(ceil(w * 2.0 / cell))
	for r in 2:
		for k in cols:
			var white := (k + r) % 2 == 0
			v.draw_rect(Rect2(-cell + r * cell, -w + k * cell, cell, minf(cell, w - (-w + k * cell))), Color.WHITE if white else Color("1B1B1B"))
	# arch posts
	v.draw_rect(Rect2(-3.0, -w - 12.0, 6.0, 12.0), Color("E63946"))
	v.draw_rect(Rect2(-3.0, w, 6.0, 12.0), Color("E63946"))
	_setw(v)

func _draw_marks(v: Control) -> void:
	for m in eng.marks:
		var a := clampf(1.0 - float(m["age"]) / 14.0, 0.0, 1.0)
		if a > 0.0:
			v.draw_line(m["a"], m["b"], Color(0, 0, 0, 0.32 * a), 1.6)

func _draw_decor(v: Control) -> void:
	var half := _vrect.size / 2.0 / _zoom + Vector2(80, 80)
	var area := Rect2(_cam - half, half * 2.0)
	var kind := str(_theme["decor"])
	for d in _decor:
		var p: Vector2 = d["p"]
		if not area.has_point(p):
			continue
		var r: float = d["r"]
		match kind:
			"tree":
				v.draw_circle(p + Vector2(3, 5), 16.0 * r, Color(0, 0, 0, 0.22))
				v.draw_circle(p, 15.0 * r, Color("2F7D32"))
				v.draw_circle(p + Vector2(-3, -3), 10.0 * r, Color("3C9A3F"))
				v.draw_circle(p + Vector2(-5, -6), 4.0 * r, Color("6BC46B", 0.7))
			"pine", "snowpine":
				var snow := kind == "snowpine"
				v.draw_circle(p + Vector2(3, 5), 13.0 * r, Color(0, 0, 0, 0.22))
				v.draw_circle(p, 13.0 * r, Color("1F5A2C") if not snow else Color("2D6A4F"))
				v.draw_circle(p, 8.5 * r, Color("2C7A3E") if not snow else Color("E8F4FA"))
				v.draw_circle(p, 3.5 * r, Color("6B4A2B") if not snow else Color("FFFFFF"))
			"cactus":
				v.draw_circle(p + Vector2(3, 5), 9.0 * r, Color(0, 0, 0, 0.2))
				v.draw_rect(Rect2(p + Vector2(-3, -10) * r, Vector2(6, 20) * r), Color("3D8B4A"))
				v.draw_rect(Rect2(p + Vector2(-10, -4) * r, Vector2(8, 4) * r), Color("3D8B4A"))
				v.draw_rect(Rect2(p + Vector2(2, -9) * r, Vector2(8, 4) * r), Color("3D8B4A"))
			"building":
				var sz := Vector2(34, 26) * r
				v.draw_rect(Rect2(p - sz / 2.0 + Vector2(4, 6), sz), Color(0, 0, 0, 0.25))
				v.draw_rect(Rect2(p - sz / 2.0, sz), Color("5B6070") if int(d["k"]) == 0 else (Color("7A6F66") if int(d["k"]) == 1 else Color("4F5D6E")))
				v.draw_rect(Rect2(p - sz / 2.0 + Vector2(4, 4), sz - Vector2(8, 8)), Color("8892A6", 0.55))
				for q in 3:
					v.draw_rect(Rect2(p - sz / 2.0 + Vector2(7 + q * 8.0 * r, 8), Vector2(4, 4)), Color("FFE9A8", 0.8))
			"stand":
				var sz2 := Vector2(46, 18) * r
				v.draw_rect(Rect2(p - sz2 / 2.0 + Vector2(4, 6), sz2), Color(0, 0, 0, 0.25))
				v.draw_rect(Rect2(p - sz2 / 2.0, sz2), Color("C7CCD6"))
				v.draw_rect(Rect2(p - sz2 / 2.0 + Vector2(0, 8), Vector2(sz2.x, 10 * r)), Color("2D4A8C"))
				for q in 9:
					v.draw_circle(p - sz2 / 2.0 + Vector2(4 + q * 5.0 * r, 5), 1.6, [Color("E63946"), Color("FFD84A"), Color("F5F5F5")][q % 3])

func _car_xf(v: Control, c: RacingEngine.Car, off: Vector2 = Vector2.ZERO) -> void:
	var sh := Vector2(randf_range(-1, 1), randf_range(-1, 1)) * _shake if _shake > 0.0 else Vector2.ZERO
	v.draw_set_transform(_vrect.size / 2.0 - _cam * _zoom + (Vector2(c.x, c.y) + off) * _zoom + sh, c.heading, Vector2(_zoom, _zoom))

func _body_poly(c: RacingEngine.Car, inset: float) -> PackedVector2Array:
	var L: float = float(c.spec["length"])
	var W: float = float(c.spec["width"])
	var nose: float = float(c.model["nose"])
	var hw := W * 0.5 - inset
	var tip := maxf(hw * nose * 0.85, 1.5)
	var pts := PackedVector2Array([
		Vector2(-L * 0.5 + inset, -hw * 0.86), Vector2(-L * 0.5 + 1.5 + inset, -hw), Vector2(-L * 0.18, -hw), Vector2(L * 0.14, -hw),
		Vector2(L * 0.34, -hw * (0.55 + 0.45 * nose)), Vector2(L * 0.5 - inset - 1.0, -tip), Vector2(L * 0.5 - inset, -tip * 0.6),
		Vector2(L * 0.5 - inset, tip * 0.6), Vector2(L * 0.5 - inset - 1.0, tip),
		Vector2(L * 0.34, hw * (0.55 + 0.45 * nose)), Vector2(L * 0.14, hw), Vector2(-L * 0.18, hw), Vector2(-L * 0.5 + 1.5 + inset, hw), Vector2(-L * 0.5 + inset, hw * 0.86),
	])
	return pts

func _draw_car_shadow(v: Control, c: RacingEngine.Car) -> void:
	_car_xf(v, c, Vector2(2.2, 3.2))
	v.draw_colored_polygon(_body_poly(c, -0.6), Color(0, 0, 0, 0.3))
	_setw(v)

func _draw_car(v: Control, c: RacingEngine.Car) -> void:
	var L: float = float(c.spec["length"])
	var W: float = float(c.spec["width"])
	var body := c.color
	var sec := Color(str(c.model["c2"]))
	var flash := c.flash
	_car_xf(v, c)
	# nitro flame
	if c.nitro_level > 0.05:
		var fl := c.nitro_level * (0.8 + 0.3 * sin(_clock * 60.0))
		v.draw_colored_polygon(PackedVector2Array([Vector2(-L * 0.5, -W * 0.22), Vector2(-L * 0.5 - 15.0 * fl, 0.0), Vector2(-L * 0.5, W * 0.22)]), Color("3DD6FF", 0.9))
		v.draw_colored_polygon(PackedVector2Array([Vector2(-L * 0.5, -W * 0.12), Vector2(-L * 0.5 - 9.0 * fl, 0.0), Vector2(-L * 0.5, W * 0.12)]), Color(1, 1, 1, 0.95))
	# wheels
	var wr: float = 4.4
	var wl: float = L * 0.2
	var wx: float = float(c.spec["a"]) * 0.95
	for fx_i in [-1.0, 1.0]:
		for ax_i in [-1.0, 1.0]:
			var wp := Vector2(ax_i * wx, fx_i * (W * 0.5 - 0.4))
			var ang := c.steer if ax_i > 0.0 else 0.0
			v.draw_set_transform(_vrect.size / 2.0 - _cam * _zoom + (Vector2(c.x, c.y) + wp.rotated(c.heading)) * _zoom, c.heading + ang, Vector2(_zoom, _zoom))
			ArtLib.rr(v, Rect2(Vector2(-wl * 0.5, -2.4), Vector2(wl, 4.8)), Color("15161B"), 1.6)
			v.draw_rect(Rect2(Vector2(-wl * 0.5 + 1.0, -1.6), Vector2(wl - 2.0, 1.0)), Color(1, 1, 1, 0.08))
	_car_xf(v, c)
	# body: dark rim then paint, with a lighter hood
	var rim := body.darkened(0.45)
	v.draw_colored_polygon(_body_poly(c, 0.0), rim)
	v.draw_colored_polygon(_body_poly(c, 0.9), body.lerp(Color.WHITE, flash * 0.6))
	v.draw_colored_polygon(_body_poly(c, 3.0), body.lightened(0.12).lerp(Color.WHITE, flash * 0.6))
	# racing stripe
	if bool(c.model["stripe"]):
		v.draw_rect(Rect2(Vector2(-L * 0.46, -W * 0.09), Vector2(L * 0.92, W * 0.18)), sec)
	# cabin and glass
	var cab := float(c.model.get("cabin", 0.0))
	var cx := -L * 0.04 + cab * L * 0.3
	var glass := Color("1A2433")
	var roof := body.darkened(0.12)
	v.draw_colored_polygon(PackedVector2Array([Vector2(cx + L * 0.2, -W * 0.36), Vector2(cx + L * 0.06, -W * 0.4), Vector2(cx - L * 0.18, -W * 0.38), Vector2(cx - L * 0.22, -W * 0.3), Vector2(cx - L * 0.22, W * 0.3), Vector2(cx - L * 0.18, W * 0.38), Vector2(cx + L * 0.06, W * 0.4), Vector2(cx + L * 0.2, W * 0.36)]), glass)
	v.draw_rect(Rect2(Vector2(cx - L * 0.14, -W * 0.3), Vector2(L * 0.2, W * 0.6)), roof)
	v.draw_rect(Rect2(Vector2(cx - L * 0.12, -W * 0.27), Vector2(L * 0.07, W * 0.54)), Color(1, 1, 1, 0.1))
	# spoiler
	if bool(c.model["spoiler"]):
		v.draw_rect(Rect2(Vector2(-L * 0.5 - 1.0, -W * 0.5 - 0.6), Vector2(3.2, W + 1.2)), rim)
		v.draw_rect(Rect2(Vector2(-L * 0.5 - 0.6, -W * 0.5), Vector2(2.2, W)), sec)
	# lights
	v.draw_rect(Rect2(Vector2(L * 0.5 - 2.6, -W * 0.4), Vector2(2.0, 2.6)), Color("FFF3B0"))
	v.draw_rect(Rect2(Vector2(L * 0.5 - 2.6, W * 0.4 - 2.6), Vector2(2.0, 2.6)), Color("FFF3B0"))
	var tail := Color("FF3B3B") if not c.braking else Color("FF1111")
	v.draw_rect(Rect2(Vector2(-L * 0.5 + 0.2, -W * 0.42), Vector2(1.8, 3.0)), tail)
	v.draw_rect(Rect2(Vector2(-L * 0.5 + 0.2, W * 0.42 - 3.0), Vector2(1.8, 3.0)), tail)
	if c.braking:
		v.draw_circle(Vector2(-L * 0.5 - 2.0, 0.0), 6.0, Color("FF2020", 0.18))
	# gloss
	v.draw_colored_polygon(PackedVector2Array([Vector2(L * 0.1, -W * 0.46), Vector2(L * 0.3, -W * 0.38), Vector2(L * 0.12, -W * 0.3)]), Color(1, 1, 1, 0.16))
	_setw(v)

# ---- drawing: UI ------------------------------------------------------------------------------
func _paint_ui() -> void:
	var v := _view
	for p in _bands.size():
		_draw_band(v, p)
	_draw_banner(v)
	if mode == "ai":
		_draw_opp_tag(v)
		_draw_minimap(v)

func _pcol(p: int) -> Color:
	return Tok.RED if p == 0 else Tok.BLUE

func _bp(p: int, lx: float, ly: float) -> Vector2:
	return Vector2(lx, _vp.y - BAND_H + ly) if p == 0 else Vector2(_vp.x - lx, BAND_H - ly)

func _draw_band(v: Control, p: int) -> void:
	var r := _bands[p]
	v.draw_rect(r, Color(Tok.INK_DEEP, 0.94))
	var edge := r.position.y if p == 0 else r.end.y
	v.draw_line(Vector2(0, edge), Vector2(_vp.x, edge), _pcol(p), 8.0)
	_draw_chip(v, p)
	for k in 5:
		if float((_btn_r[p] as Array)[k]) > 0.0:
			_draw_button(v, p, k)

func _draw_chip(v: Control, p: int) -> void:
	var c := eng.cars[p]
	var pos := _bp(p, _vp.x * 0.5, 82.0)
	var rot := 0.0 if p == 0 else PI
	v.draw_set_transform(pos, rot, Vector2.ONE)
	var col := _pcol(p)
	var chip := Rect2(Vector2(-_vp.x * 0.46, -60.0), Vector2(_vp.x * 0.92, 120.0))
	ArtLib.rr(v, Rect2(chip.position + Vector2(0, 8), chip.size), Color(0, 0, 0, 0.4), 36.0)
	ArtLib.rr(v, chip, col, 36.0, Tok.INK_DEEP, 6.0)
	ArtLib.rr(v, Rect2(chip.position + Vector2(10, 6), Vector2(chip.size.x - 20, 28)), Color(1, 1, 1, 0.16), 14.0)
	ArtLib.rr(v, chip.grow(-12.0), Color(Tok.INK_DEEP, 0.78), 26.0)
	ArtLib.spark(v, Vector2(chip.end.x - 30.0, chip.position.y + 12.0), 14.0, Color(Tok.GOLD, 0.8))
	var place := "%d%s" % [c.position, "st" if c.position == 1 else "nd"]
	if _trial:
		place = "TRIAL"
	v.draw_string(Tok.FONT, Vector2(chip.position.x + 26.0, 22.0), place.to_upper(), HORIZONTAL_ALIGNMENT_LEFT, 150, 54, Tok.GOLD)
	var lap := mini(c.laps + 1, eng.total_laps)
	v.draw_string(Tok.FONT, Vector2(chip.position.x + 190.0, -6.0), "LAP %d/%d" % [lap, eng.total_laps], HORIZONTAL_ALIGNMENT_LEFT, 220, 34, Tok.IVORY)
	v.draw_string(Tok.FONT, Vector2(chip.position.x + 190.0, 34.0), _fmt(_tm(c)), HORIZONTAL_ALIGNMENT_LEFT, 220, 30, Tok.MUTED)
	var nf := c.nitro / RacingData.NITRO_CAP
	var bar := Rect2(Vector2(chip.position.x + 430.0, -4.0), Vector2(250.0, 24.0))
	ArtLib.rr(v, bar, Tok.INK_DEEP, 12.0)
	if nf > 0.01:
		ArtLib.rr(v, Rect2(bar.position, Vector2(bar.size.x * nf, bar.size.y)), Color("3DD6FF") if nf > 0.2 else Tok.GOLD, 12.0)
	v.draw_string(Tok.FONT, Vector2(bar.position.x, 52.0), "NITRO", HORIZONTAL_ALIGNMENT_LEFT, 120, 20, Tok.MUTED)
	v.draw_string(Tok.FONT, Vector2(chip.end.x - 250.0, 30.0), "%d km/h" % int(c.speed * RacingData.KMH), HORIZONTAL_ALIGNMENT_RIGHT, 224, 40, Tok.IVORY)
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

func _draw_button(v: Control, p: int, k: int) -> void:
	var c: Vector2 = (_btn_c[p] as Array)[k]
	var r0: float = (_btn_r[p] as Array)[k]
	var pressed: bool = (_down[p] as Array)[k]
	var r := r0 * (0.93 if pressed else 1.0)
	var col := _pcol(p)
	match k:
		2: col = Color("4CD964")
		3: col = Color("FF8A3D")
		4: col = Color("3DD6FF")
	var can := true
	if k == 4:
		can = eng.cars[p].nitro >= RacingData.NITRO_MIN_START or eng.cars[p].nitro_active
	v.draw_circle(c + Vector2(0, 9), r, Color(0, 0, 0, 0.4))
	v.draw_circle(c, r, (col if can else col.darkened(0.55)).darkened(0.38))
	v.draw_circle(c - Vector2(0, 5), r * 0.9, col.lightened(0.1 if pressed else 0.0) if can else col.darkened(0.5))
	v.draw_arc(c - Vector2(0, 5), r * 0.72, PI * 1.1, PI * 1.6, 12, Color(1, 1, 1, 0.3), 6.0, true)
	v.draw_set_transform(c, 0.0 if p == 0 else PI, Vector2.ONE)
	var ic := Tok.IVORY if can else Color(Tok.IVORY, 0.4)
	match k:
		0:
			v.draw_colored_polygon(PackedVector2Array([Vector2(-r * 0.42, 0), Vector2(r * 0.18, -r * 0.46), Vector2(r * 0.18, r * 0.46)]), ic)
		1:
			v.draw_colored_polygon(PackedVector2Array([Vector2(r * 0.42, 0), Vector2(-r * 0.18, -r * 0.46), Vector2(-r * 0.18, r * 0.46)]), ic)
		2:
			v.draw_colored_polygon(PackedVector2Array([Vector2(-r * 0.42, r * 0.1), Vector2(0, -r * 0.42), Vector2(r * 0.42, r * 0.1), Vector2(r * 0.2, r * 0.1), Vector2(0, -r * 0.14), Vector2(-r * 0.2, r * 0.1)]), ic)
			v.draw_string(Tok.FONT, Vector2(-r, r * 0.62), "GAS", HORIZONTAL_ALIGNMENT_CENTER, r * 2.0, 28, ic)
		3:
			v.draw_rect(Rect2(Vector2(-r * 0.36, -r * 0.4), Vector2(r * 0.72, r * 0.5)), ic)
			v.draw_string(Tok.FONT, Vector2(-r, r * 0.62), "BRAKE", HORIZONTAL_ALIGNMENT_CENTER, r * 2.0, 26, ic)
		4:
			v.draw_colored_polygon(PackedVector2Array([Vector2(r * 0.14, -r * 0.5), Vector2(-r * 0.34, r * 0.06), Vector2(-r * 0.04, r * 0.06), Vector2(-r * 0.14, r * 0.5), Vector2(r * 0.34, -r * 0.1), Vector2(r * 0.04, -r * 0.1)]), ic)
			v.draw_string(Tok.FONT, Vector2(-r, r * 0.74), "NITRO", HORIZONTAL_ALIGNMENT_CENTER, r * 2.0, 24, ic)
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

func _draw_banner(v: Control) -> void:
	if eng.banner == "":
		return
	var al := clampf(eng.banner_t * 2.5, 0.0, 1.0)
	var pos := Vector2(0.0, _vrect.position.y + _vrect.size.y * 0.3)
	v.draw_string_outline(Tok.FONT, pos, eng.banner, HORIZONTAL_ALIGNMENT_CENTER, _vp.x, 110, 22, Color(Tok.INK_DEEP, al))
	v.draw_string(Tok.FONT, pos, eng.banner, HORIZONTAL_ALIGNMENT_CENTER, _vp.x, 110, Color(eng.banner_color, al))

func _draw_opp_tag(v: Control) -> void:
	if _trial:
		return
	var o := eng.cars[1]
	var rect := Rect2(Vector2(_vp.x * 0.5 - 250.0, 28.0), Vector2(500.0, 84.0))
	ArtLib.rr(v, Rect2(rect.position + Vector2(0, 7), rect.size), Color(0, 0, 0, 0.4), 30.0)
	ArtLib.rr(v, rect, Tok.BLUE, 30.0, Tok.INK_DEEP, 6.0)
	ArtLib.rr(v, Rect2(rect.position + Vector2(8, 5), Vector2(rect.size.x - 16, 22)), Color(1, 1, 1, 0.16), 11.0)
	ArtLib.rr(v, rect.grow(-10.0), Color(Tok.INK_DEEP, 0.78), 22.0)
	var place := "%d%s" % [o.position, "st" if o.position == 1 else "nd"]
	v.draw_string(Tok.FONT, rect.position + Vector2(24.0, 56.0), place.to_upper(), HORIZONTAL_ALIGNMENT_LEFT, 90, 40, Tok.GOLD)
	v.draw_string(Tok.FONT, rect.position + Vector2(130.0, 36.0), "COMPUTER", HORIZONTAL_ALIGNMENT_LEFT, 200, 26, Tok.IVORY)
	v.draw_string(Tok.FONT, rect.position + Vector2(130.0, 68.0), "LAP %d/%d" % [mini(o.laps + 1, eng.total_laps), eng.total_laps], HORIZONTAL_ALIGNMENT_LEFT, 200, 24, Tok.MUTED)
	v.draw_circle(rect.position + Vector2(440.0, 42.0), 16.0, o.color)

func _draw_minimap(v: Control) -> void:
	var tr := eng.track
	var box := Rect2(Vector2(_vp.x - 215.0, 24.0), Vector2(190.0, 190.0))
	ArtLib.rr(v, box, Color(Tok.INK_DEEP, 0.7), 26.0)
	var b := tr.bounds
	var sc := minf((box.size.x - 30.0) / b.size.x, (box.size.y - 30.0) / b.size.y)
	var org := box.get_center() - b.get_center() * sc
	if _mini_pts.size() == 0:
		for i in range(0, tr.n, 3):
			_mini_pts.append(Vector2(tr.xs[i], tr.ys[i]))
		_mini_pts.append(_mini_pts[0])
	var pts := PackedVector2Array()
	for q in _mini_pts:
		pts.append(org + q * sc)
	v.draw_polyline(pts, Color(Tok.IVORY, 0.85), 5.0, true)
	for c in eng.cars:
		if c.active:
			v.draw_circle(org + Vector2(c.x, c.y) * sc, 9.0, c.color)
			v.draw_arc(org + Vector2(c.x, c.y) * sc, 9.0, 0.0, TAU, 16, Color.WHITE, 2.5, true)
