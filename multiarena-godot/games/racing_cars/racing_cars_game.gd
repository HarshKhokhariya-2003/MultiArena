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
	_world.texture_repeat = CanvasItem.TEXTURE_REPEAT_ENABLED
	_world.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	_load_art()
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
		if p == 1:
			_pack_clear_of_pause(cs, rs)
			for k in 5:
				if rs[k] > 0.0:
					for z in zones:
						if int(z["player"]) == 5 + k:
							z["rect"] = Rect2(cs[k] - Vector2(rs[k], rs[k]) * 1.12, Vector2(rs[k], rs[k]) * 2.24)
		_btn_c[p] = cs
		_btn_r[p] = rs
	touch.set_zones(zones)
	_mini_pts = PackedVector2Array()

## The top player's mirrored row puts a pedal under the pause button. Pack the row left to right, starting clear of it,
## with a small gap between circles (the row is wide enough: the last button lands inside the screen edge).
func _pack_clear_of_pause(cs: Array[Vector2], rs: Array[float]) -> void:
	var order: Array[int] = []
	var hw: Array[float] = []
	for k in cs.size():
		hw.append(rs[k] * (0.8 if k == 2 else 1.0))  # the gas pedal is a tall rectangle, narrower than its touch circle
		if rs[k] > 0.0:
			order.append(k)
	order.sort_custom(func(a: int, b: int) -> bool: return cs[a].x < cs[b].x)
	var prev_end := -1.0
	for k in order:
		var c := clear_of_pause(cs[k], hw[k])
		var x := maxf(c.x, prev_end + hw[k] + 6.0) if prev_end > 0.0 else c.x
		x = minf(x, _vp.x - hw[k] - 4.0)
		cs[k] = Vector2(x, cs[k].y)
		prev_end = x + hw[k]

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
const RC_ART := "res://assets/sprites/racing2/"
var _tt: Dictionary = {}              # track textures by role
var _ground_mesh: ArrayMesh
var _car_tex: Dictionary = {}          # "<id>_p1" etc -> Texture2D
var _prop_tex: Dictionary = {}
var _fx_tex: Dictionary = {}
var _cum := PackedFloat32Array()
var _wheel_tex: Texture2D

func _tex(path: String) -> Texture2D:
	return load(path) as Texture2D

func _load_art() -> void:
	var tid := str(_theme["id"])
	for role in ["ground", "off", "asphalt", "kerb", "edge", "dash", "barrier"]:
		_tt[role] = _tex("%stracks/%s_%s.png" % [RC_ART, tid, role])
	_tt["dirt"] = _tex(RC_ART + "tracks/desert_dirt.png")
	_tt["snow"] = _tex(RC_ART + "tracks/snow_snow.png")
	_tt["ice"] = _tex(RC_ART + "tracks/snow_ice.png")
	_tt["chequer"] = _tex(RC_ART + "tracks/finish_chequer.png")
	_wheel_tex = _tex(RC_ART + "wheel.png")
	for c in eng.cars:
		var id := str(c.model["id"])
		var alt := not c.color.is_equal_approx(Color(str(c.model["c1"])))
		var key := "%s_%s" % [id, "p2" if alt else "p1"]
		_car_tex[id + ("_alt" if alt else "")] = {
			"body": _tex("%scar_%s.png" % [RC_ART, key]), "shadow": _tex("%sshadow_%s.png" % [RC_ART, id]), "brake": _tex("%sbrake_%s.png" % [RC_ART, id])}
	for n in ["smoke", "dust", "spark", "boost"]:
		_fx_tex[n] = _tex("%sfx_%s_strip.png" % [RC_ART, n])
	var kind := str(_theme["decor"])
	for k in ["a", "b", "c"]:
		var t := _tex("%sprops/%s_%s.png" % [RC_ART, kind, k])
		if t != null:
			_prop_tex["%s_%s" % [kind, k]] = t

## One textured strip along the track. mode "w": world-space UVs (period = units per tile); mode "a": u runs a..b across the strip
## and v along the road (period = units per repeat). Vertex colour is a modulate; alpha 0 skips the segment.
func _strip(lat_a: Callable, lat_b: Callable, colf: Callable, mode := "", ua := 0.0, ub := 1.0, period := 128.0) -> ArrayMesh:
	var tr := eng.track
	var verts := PackedVector2Array()
	var cols := PackedColorArray()
	var uvs := PackedVector2Array()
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
		if mode == "w":
			var s := 1.0 / period
			uvs.append_array([a0 * s, b0 * s, b1 * s, a0 * s, b1 * s, a1 * s])
		elif mode == "a":
			var v0 := _cum[i] / period
			var v1 := (_cum[i] + Vector2(tr.xs[i], tr.ys[i]).distance_to(Vector2(tr.xs[j], tr.ys[j]))) / period
			uvs.append_array([Vector2(ua, v0), Vector2(ub, v0), Vector2(ub, v1), Vector2(ua, v0), Vector2(ub, v1), Vector2(ua, v1)])
		for _k in 6:
			cols.append(col)
	var mesh := ArrayMesh.new()
	if verts.size() == 0:
		return mesh
	var arr: Array = []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = verts
	arr[Mesh.ARRAY_COLOR] = cols
	if uvs.size() == verts.size():
		arr[Mesh.ARRAY_TEX_UV] = uvs
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	return mesh

func _quad_mesh(r: Rect2, period: float) -> ArrayMesh:
	var p := PackedVector2Array([r.position, Vector2(r.end.x, r.position.y), r.end, r.position, r.end, Vector2(r.position.x, r.end.y)])
	var uv := PackedVector2Array()
	for q in p:
		uv.append(q / period)
	var cols := PackedColorArray()
	for _k in 6:
		cols.append(Color.WHITE)
	var arr: Array = []
	arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = p
	arr[Mesh.ARRAY_TEX_UV] = uv
	arr[Mesh.ARRAY_COLOR] = cols
	var m := ArrayMesh.new()
	m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	return m

func _build_track_meshes() -> void:
	var tr := eng.track
	var t := _theme
	var run := RacingData.RUNOFF
	var kerb := RacingData.KERB
	var bar := RacingData.BARRIER
	var W := Color.WHITE
	var clear := Color(1, 1, 1, 0)
	_cum = PackedFloat32Array()
	_cum.resize(tr.n)
	var acc := 0.0
	for i in tr.n:
		_cum[i] = acc
		var j := (i + 1) % tr.n
		acc += Vector2(tr.xs[i], tr.ys[i]).distance_to(Vector2(tr.xs[j], tr.ys[j]))
	_meshes.clear()
	_ground_mesh = _quad_mesh(tr.bounds.grow(1600.0), 128.0)
	# run-off area (the surface that slows you)
	_meshes.append({"m": _strip(func(i: int) -> float: return -(tr.hw[i] + run), func(i: int) -> float: return tr.hw[i] + run, func(_i: int) -> Color: return W, "w"), "t": _tt["off"]})
	# kerbs on sharp corners (u 0 = road edge)
	for sgn in [-1.0, 1.0]:
		var sg: float = sgn
		_meshes.append({"m": _strip(
			func(i: int) -> float: return sg * tr.hw[i],
			func(i: int) -> float: return sg * (tr.hw[i] + kerb),
			func(i: int) -> Color: return clear if absf(tr.curv[i]) <= 1.0 / 420.0 else W, "a", 0.0, 1.0, 12.0), "t": _tt["kerb"]})
	# road: asphalt everywhere, then the zone surfaces on top
	for kind in ["asphalt", "dirt", "gravel", "snow", "ice"]:
		var kk: String = kind
		var m := _strip(func(i: int) -> float: return -tr.hw[i], func(i: int) -> float: return tr.hw[i],
			func(i: int) -> Color:
				if kk == "asphalt":
					return W
				return W if tr.surface_kind_at(i) == kk else clear, "w", 0.0, 1.0, 128.0)
		if kk == "asphalt":
			_meshes.append({"m": m, "t": _tt["asphalt"]})
		elif m.get_surface_count() > 0:
			_meshes.append({"m": m, "t": _tt["dirt" if kk == "gravel" else kk], "mod": Color(0.82, 0.8, 0.78) if kk == "gravel" else W})
	# edge lines
	for sgn2 in [-1.0, 1.0]:
		var s2: float = sgn2
		_meshes.append({"m": _strip(
			func(i: int) -> float: return s2 * (tr.hw[i] - 5.0) - 1.2,
			func(i: int) -> float: return s2 * (tr.hw[i] - 5.0) + 1.2,
			func(i: int) -> Color: return clear if absf(tr.curv[i]) > 1.0 / 420.0 else Color(1, 1, 1, 0.9), "a", 0.0, 1.0, 32.0), "t": _tt["edge"]})
	# centre dashes (the texture carries the dash / gap pattern)
	_meshes.append({"m": _strip(func(_i: int) -> float: return -2.0, func(_i: int) -> float: return 2.0, func(i: int) -> Color:
		var k := tr.surface_kind_at(i)
		return clear if k == "snow" or k == "ice" else Color(1, 1, 1, 0.85), "a", 0.0, 1.0, 32.0), "t": _tt["dash"]})
	# barriers: textured wall plus a soft shadow behind it
	for sgn3 in [-1.0, 1.0]:
		var s3: float = sgn3
		_meshes.append({"m": _strip(
			func(i: int) -> float: return s3 * (tr.hw[i] + run + bar),
			func(i: int) -> float: return s3 * (tr.hw[i] + run + bar + 3.0),
			func(_i: int) -> Color: return Color(0, 0, 0, 0.25))})
		_meshes.append({"m": _strip(
			func(i: int) -> float: return s3 * (tr.hw[i] + run),
			func(i: int) -> float: return s3 * (tr.hw[i] + run + bar),
			func(_i: int) -> Color: return W, "a", 0.0, 1.0, 32.0), "t": _tt["barrier"]})

func _build_decor() -> void:
	var tr := eng.track
	var rs := RandomNumberGenerator.new()
	rs.seed = hash(str(tr.def["id"]))
	_decor.clear()
	var b := tr.bounds.grow(260.0)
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
	v.draw_rect(Rect2(Vector2.ZERO, _vrect.size), Color(str(_theme["ground"])))
	_setw(v)
	v.draw_mesh(_ground_mesh, _tt["ground"])
	for m in _meshes:
		v.draw_mesh(m["m"], m.get("t", null), Transform2D.IDENTITY, m.get("mod", Color.WHITE))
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
	_draw_fx(v)
	for c in order:
		_draw_car(v, c)
	v.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

func _draw_start_line(v: Control) -> void:
	var tr := eng.track
	var h := tr.heading_at(0)
	var c := Vector2(tr.xs[0], tr.ys[0])
	v.draw_set_transform(_vrect.size / 2.0 - _cam * _zoom + c * _zoom, h, Vector2(_zoom, _zoom))
	var w := tr.hw[0]
	# chequered strip: the texture is 4 px per unit, so draw it in pixel space (scale zoom/4)
	v.draw_set_transform(_vrect.size / 2.0 - _cam * _zoom + c * _zoom, h, Vector2(_zoom, _zoom) * 0.25)
	v.draw_texture_rect(_tt["chequer"], Rect2(Vector2(-24.0, -w * 4.0), Vector2(48.0, w * 8.0)), true)
	v.draw_set_transform(_vrect.size / 2.0 - _cam * _zoom + c * _zoom, h, Vector2(_zoom, _zoom))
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
	var vk := ["a", "b", "c"]
	for d in _decor:
		var p: Vector2 = d["p"]
		if not area.has_point(p):
			continue
		var tex: Texture2D = _prop_tex.get("%s_%s" % [kind, vk[int(d["k"]) % 3]])
		if tex == null:
			continue
		var sz := tex.get_size() * 0.25 * float(d["r"])
		v.draw_texture_rect(tex, Rect2(p - sz * 0.5, sz), false)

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

func _car_art(c: RacingEngine.Car) -> Dictionary:
	var id := str(c.model["id"])
	return _car_tex[id + ("_alt" if not c.color.is_equal_approx(Color(str(c.model["c1"]))) else "")]

func _draw_car_shadow(v: Control, c: RacingEngine.Car) -> void:
	var tex: Texture2D = _car_art(c)["shadow"]
	_car_xf(v, c, Vector2(2.2, 3.2))
	var sz := tex.get_size() / 6.0
	v.draw_texture_rect(tex, Rect2(-sz * 0.5, sz), false)
	_setw(v)

func _draw_fx(v: Control) -> void:
	for p in eng.fx:
		var t := float(p["t"]) / float(p["max"])
		var col: Color = p["c"]
		var pos: Vector2 = p["p"]
		var r := float(p["r"])
		if absf(col.r - 0.85) < 0.05 and absf(col.g - 0.85) < 0.05:
			# tyre smoke: four frames, grows and fades
			var tex: Texture2D = _fx_tex["smoke"]
			var fr := mini(3, int(t * 4.0))
			var d := r * 5.0 * (0.8 + t)
			v.draw_texture_rect_region(tex, Rect2(pos - Vector2(d, d) * 0.5, Vector2(d, d)), Rect2(fr * 96.0, 0.0, 96.0, 96.0), Color(1, 1, 1, (1.0 - t) * 0.8))
		else:
			var hot := col.r > 0.8 and col.g > 0.8
			v.draw_circle(pos, r * (1.0 + (1.0 if hot else 0.0) * t), Color(col, (1.0 - t) * (0.55 if hot and col.b > 0.8 else 0.9)))

func _draw_car(v: Control, c: RacingEngine.Car) -> void:
	var L: float = float(c.spec["length"])
	var W: float = float(c.spec["width"])
	var art := _car_art(c)
	_car_xf(v, c)
	# nitro flame (sprite strip, anchored at the rear bumper)
	if c.nitro_level > 0.05:
		var fl := c.nitro_level * (0.8 + 0.3 * sin(_clock * 60.0))
		var fr := int(_clock * 20.0) % 4
		var fw := 16.0 * fl + 4.0
		v.draw_texture_rect_region(_fx_tex["boost"], Rect2(Vector2(-L * 0.5 - fw + 1.0, -4.0), Vector2(fw, 8.0)), Rect2(fr * 96.0, 0.0, 96.0, 48.0))
	# wheels (steered pair at the front)
	var wx: float = float(c.spec["a"]) * 0.95
	var wsz := Vector2(7.3, 5.3)
	for side in [-1.0, 1.0]:
		for ax_i in [-1.0, 1.0]:
			var wp := Vector2(ax_i * wx, side * (W * 0.5 - 0.4))
			var ang := c.steer if ax_i > 0.0 else 0.0
			v.draw_set_transform(_vrect.size / 2.0 - _cam * _zoom + (Vector2(c.x, c.y) + wp.rotated(c.heading)) * _zoom, c.heading + ang, Vector2(_zoom, _zoom) * Vector2(1.0, side))
			v.draw_texture_rect(_wheel_tex, Rect2(-wsz * 0.5, wsz), false)
	_car_xf(v, c)
	var body: Texture2D = art["body"]
	var sz := body.get_size() / 6.0
	v.draw_texture_rect(body, Rect2(-sz * 0.5, sz), false, Color.WHITE.lerp(Color(1.0, 0.6, 0.55), clampf(c.flash, 0.0, 1.0)))
	if c.braking:
		v.draw_texture_rect(art["brake"], Rect2(-sz * 0.5, sz), false)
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
	var r: float = (_btn_r[p] as Array)[k]
	var pressed: bool = (_down[p] as Array)[k]
	var col := _pcol(p)
	var rot := 0.0 if p == 0 else PI
	v.draw_set_transform(c, rot, Vector2.ONE)
	match k:
		0, 1:
			ControlArt.round_button(v, Vector2.ZERO, r, col, "steer_left" if k == 0 else "steer_right", {"down": pressed})
		2:
			ControlArt.pedal(v, Rect2(Vector2(-r * 0.78, -r * 1.12), Vector2(r * 1.56, r * 2.24)), "gas", Color("4CD964"), {"down": pressed})
			v.draw_string(Tok.FONT, Vector2(-r, r * 0.98), "GAS", HORIZONTAL_ALIGNMENT_CENTER, r * 2.0, 26, Color(Tok.INK_DEEP, 0.8))
		3:
			ControlArt.pedal(v, Rect2(Vector2(-r * 0.9, -r * 0.9), Vector2(r * 1.8, r * 1.8)), "brake", Color("FF8A3D"), {"down": pressed})
			v.draw_string(Tok.FONT, Vector2(-r, r * 0.78), "BRAKE", HORIZONTAL_ALIGNMENT_CENTER, r * 2.0, 24, Color(Tok.INK_DEEP, 0.8))
		4:
			var can: bool = eng.cars[p].nitro >= RacingData.NITRO_MIN_START or eng.cars[p].nitro_active
			ControlArt.round_button(v, Vector2.ZERO, r, Color("3DD6FF"), "boost", {"down": pressed, "disabled": not can, "active": eng.cars[p].nitro_active})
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
