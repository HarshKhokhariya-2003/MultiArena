extends GameBase
## Naval Battle scene. Place your fleet (drag a ship to move it, tap it to turn it), then take turns firing at the enemy waters:
## tap a square to aim, press FIRE. Against the computer the other fleet is placed at random; on one device a "pass the device" screen hides the boards.

const PLAYER_COLORS: Array[Color] = [Color("F2554C"), Color("3C8DF0")]
const COLS := "ABCDEFGHIJ"

var n := 10
var fleet := "classic"
var games := 1
var again_on_hit := false
var thm: Dictionary
var ai_level := "medium"
var boards: Array[NavalBoard] = []
var cur := 0
var placer := 0
var phase := "place"          # place, pass, aim, ai, fire, between, gameover, over
var game_wins: Array[int] = [0, 0]
var game_no := 1
var starter := 0
var rng := RandomNumberGenerator.new()
var stats: Array[Dictionary] = []
var cross := -1
var sel_ship := -1
var drag_moved := false
var _drag_off := Vector2i.ZERO
var _drag_pose := {}
var _drag_cell := Vector2i(-1, -1)
var _vp := Vector2(1080, 2409)
var _gv: Control
var _time := 0.0
var _wait := 0.0
var _toast := ""
var _toast_t := 0.0
var _toast_col := Color.WHITE
var _status_extra := ""
var _fx: Array[Dictionary] = []
var _pass_text := ""
var _pass_action := ""
var _after_fire := {}
var _quality := "high"
var _last_cell := [-1, -1]     # last shot per defender board
var _revealed := false

static func _new_stats() -> Dictionary:
	return {"shots": 0, "hits": 0, "sunk": 0}

func _game_setup() -> void:
	game_id = "navalBattle"
	sound_pack = "navalBattle"
	_quality = str(Save.setting("quality"))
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
	touch.touch_ended.connect(func(_p: int, _i: int, pos: Vector2, _s: Vector2, _h: int, cancelled: bool) -> void:
		if cancelled:
			_finger("cancel", pos)
		else:
			_finger("up", pos))
	_new_game()

func _read_args() -> void:
	var a := Router.args
	var sz := int(str(a.get("board", "10")))
	n = sz if [8, 10].has(sz) else 10
	fleet = str(a.get("fleet", "classic"))
	if not NavalBoard.FLEETS.has(fleet):
		fleet = "classic"
	var g := int(str(a.get("games", "1")))
	games = g if [1, 3, 5].has(g) else 1
	again_on_hit = str(a.get("afterhit", "pass")) == "again"
	thm = NavalData.theme(str(a.get("theme", "ocean")))
	ai_level = NavalAI.level_for_difficulty(difficulty)
	if mode == "ai":
		player_names = [Save.profile_name("You"), "Computer"]
	game_wins = [0, 0]
	game_no = 1
	starter = 0
	stats = [_new_stats(), _new_stats()]
	rng.randomize()

# ---- geometry -----------------------------------------------------------------------------
func _layout() -> void:
	_vp = get_viewport_rect().size

func _cs(which: String) -> float:
	match which:
		"target":
			return minf(980.0 / n, 112.0)
		"own":
			return minf(560.0 / n, 70.0)
		_:
			return minf(980.0 / n, 100.0)

func _origin(which: String) -> Vector2:
	var cs := _cs(which)
	match which:
		"target":
			return Vector2((_vp.x - cs * n) * 0.5, 440.0)
		"own":
			return Vector2(56.0, 1560.0)
		_:
			return Vector2((_vp.x - cs * n) * 0.5, 470.0)

func _cell_at(which: String, pos: Vector2) -> Vector2i:
	var o := _origin(which)
	var cs := _cs(which)
	var p := (pos - o) / cs
	var x := floori(p.x)
	var y := floori(p.y)
	if x < 0 or y < 0 or x >= n or y >= n:
		return Vector2i(-1, -1)
	return Vector2i(x, y)

func _cell_center(which: String, x: int, y: int) -> Vector2:
	return _origin(which) + Vector2(x + 0.5, y + 0.5) * _cs(which)

func _viewer() -> int:
	return cur if mode == "local" else 0

func _human(p: int) -> bool:
	return not (mode == "ai" and p == 1)

func _say(text: String, col: Color = Color.WHITE, secs: float = 1.8) -> void:
	_toast = text
	_toast_col = col
	_toast_t = secs

# ---- flow ---------------------------------------------------------------------------------
func _new_game() -> void:
	boards = [NavalBoard.new(n, fleet), NavalBoard.new(n, fleet)]
	boards[0].randomize(rng)
	boards[1].randomize(rng)
	cross = -1
	sel_ship = -1
	_fx.clear()
	_last_cell = [-1, -1]
	_revealed = false
	placer = 0
	cur = starter
	if mode == "local":
		_ask_pass("%s: arrange your fleet" % player_names[0], "place0")
	else:
		phase = "place"
		_set_zones()

func _game_reset() -> void:
	_read_args()
	_toast_t = 0.0
	_new_game()

func _set_zones() -> void:
	if phase == "place" or phase == "aim" or phase == "pass":
		touch.set_zones([{"player": cur if phase != "place" else placer, "rect": Rect2(0.0, 300.0, _vp.x, _vp.y - 300.0)}])
	else:
		touch.set_zones([])

func _ask_pass(text: String, action: String) -> void:
	phase = "pass"
	_pass_text = text
	_pass_action = action
	_set_zones()

func _pass_done() -> void:
	match _pass_action:
		"place0":
			placer = 0
			phase = "place"
		"place1":
			placer = 1
			phase = "place"
		"battle":
			_begin_turn()
	_set_zones()
	Audio.play("navalBattle/ping", "Gameplay", -8.0)

func _ready_pressed() -> void:
	if phase != "place":
		return
	if mode == "ai":
		_start_battle()
	elif placer == 0:
		_ask_pass("Pass the device to %s to arrange their fleet" % player_names[1], "place1")
	else:
		_start_battle()

func _start_battle() -> void:
	cur = starter
	if mode == "local":
		_ask_pass("Pass the device to %s: battle begins" % player_names[cur], "battle")
	else:
		_begin_turn()
	Audio.play("navalBattle/ping", "Gameplay", -6.0)

func _begin_turn() -> void:
	cross = -1
	if _human(cur):
		phase = "aim"
	else:
		phase = "ai"
		_wait = 1.0
	_set_zones()

func _status() -> String:
	match phase:
		"place":
			return "%s: drag ships to move, tap to turn" % player_names[placer] if mode == "local" else "Arrange your fleet: drag to move, tap to turn"
		"aim":
			return ("%s: pick a square and fire" % player_names[cur]) if mode == "local" else "Pick a square on the enemy waters"
		"ai":
			return "%s is aiming" % player_names[cur]
		"fire":
			return _status_extra
	return _status_extra

# ---- input --------------------------------------------------------------------------------
func _fire_rect() -> Rect2:
	return Rect2(_vp.x * 0.5 - 220.0, _origin("target").y + _cs("target") * n + 24.0, 440.0, 110.0)

func _shuffle_rect() -> Rect2:
	return Rect2(60.0, 1740.0, 440.0, 120.0)

func _ready_rect() -> Rect2:
	return Rect2(_vp.x - 500.0, 1740.0, 440.0, 120.0)

func _pass_rect() -> Rect2:
	return Rect2(_vp.x * 0.5 - 300.0, _vp.y * 0.5 + 60.0, 600.0, 150.0)

func _finger(kind: String, pos: Vector2) -> void:
	if phase == "pass":
		if kind == "up" and _pass_rect().grow(30.0).has_point(pos):
			_pass_done()
		return
	if phase == "place":
		_place_finger(kind, pos)
		return
	if phase != "aim":
		return
	if kind == "down" or kind == "move":
		var c := _cell_at("target", pos)
		if c.x >= 0:
			var idx := boards[1 - cur].cell(c.x, c.y)
			if boards[1 - cur].shots[idx] == NavalBoard.UNKNOWN:
				cross = idx
	elif kind == "up":
		if _fire_rect().grow(20.0).has_point(pos) and cross >= 0:
			_fire(cross)
		else:
			var c2 := _cell_at("target", pos)
			if c2.x >= 0:
				var idx2 := boards[1 - cur].cell(c2.x, c2.y)
				if boards[1 - cur].shots[idx2] == NavalBoard.UNKNOWN:
					cross = idx2

func _place_finger(kind: String, pos: Vector2) -> void:
	var b := boards[placer]
	if kind == "down":
		if _shuffle_rect().has_point(pos):
			b.randomize(rng)
			Audio.play("navalBattle/place", "Gameplay", -6.0)
			return
		if _ready_rect().has_point(pos):
			_ready_pressed()
			return
		var c := _cell_at("place", pos)
		if c.x < 0:
			return
		var j := b.ship_at(b.cell(c.x, c.y))
		if j >= 0:
			sel_ship = j
			drag_moved = false
			var s := b.ships[j]
			_drag_off = Vector2i(c.x - int(s["x"]), c.y - int(s["y"]))
			_drag_pose = {"x": s["x"], "y": s["y"], "horiz": s["horiz"]}
			_drag_cell = c
	elif kind == "move":
		if sel_ship < 0:
			return
		var c2 := _cell_at("place", pos)
		if c2.x < 0:
			return
		if c2 != _drag_cell:
			_drag_moved_to(c2)
	elif kind == "up" or kind == "cancel":
		if sel_ship < 0:
			return
		var s2 := b.ships[sel_ship]
		if kind == "cancel":
			s2["x"] = _drag_pose["x"]
			s2["y"] = _drag_pose["y"]
			s2["horiz"] = _drag_pose["horiz"]
		elif drag_moved:
			# the pose was updated live; keep it only if it is legal
			if b.fits(sel_ship):
				Audio.play("navalBattle/place", "Gameplay", -4.0)
			else:
				s2["x"] = _drag_pose["x"]
				s2["y"] = _drag_pose["y"]
				s2["horiz"] = _drag_pose["horiz"]
				Audio.play("navalBattle/deny", "Gameplay", -6.0)
		else:
			_rotate(sel_ship)
		sel_ship = -1
		drag_moved = false

func _drag_moved_to(c: Vector2i) -> void:
	var b := boards[placer]
	var s := b.ships[sel_ship]
	drag_moved = true
	_drag_cell = c
	s["x"] = c.x - _drag_off.x
	s["y"] = c.y - _drag_off.y

func _rotate(j: int) -> void:
	var b := boards[placer]
	var s := b.ships[j]
	var was: bool = s["horiz"]
	var ox := int(s["x"])
	var oy := int(s["y"])
	s["horiz"] = not was
	# nudge back inside the board and look for a legal spot nearby
	var l := int(s["len"])
	var tries: Array[Vector2i] = [Vector2i(ox, oy)]
	for d in range(1, l):
		tries.append(Vector2i(ox - d, oy))
		tries.append(Vector2i(ox, oy - d))
	for t in tries:
		s["x"] = clampi(t.x, 0, n - (1 if not s["horiz"] else l))
		s["y"] = clampi(t.y, 0, n - (1 if s["horiz"] else l))
		if b.fits(j):
			Audio.play("navalBattle/place", "Gameplay", -4.0)
			return
	s["horiz"] = was
	s["x"] = ox
	s["y"] = oy
	Audio.play("navalBattle/deny", "Gameplay", -6.0)
	_say("No room to turn here", Tok.RED, 1.2)

# ---- shooting -----------------------------------------------------------------------------
func _fire(idx: int) -> void:
	var def := 1 - cur
	var res := boards[def].fire(idx)
	if res["result"] == "again":
		return
	stats[cur]["shots"] += 1
	_last_cell[def] = idx
	phase = "fire"
	_wait = 1.15
	cross = -1
	var pos := Vector2(idx % n, idx / n)
	_fx.append({"kind": res["result"], "cell": pos, "board": def, "age": 0.0})
	_after_fire = {"res": res, "def": def, "idx": idx}
	_status_extra = "%s fires at %s%d…" % [player_names[cur], COLS[idx % n], idx / n + 1]
	Audio.play("navalBattle/fire", "Gameplay", -3.0)
	_set_zones()
	var rr: String = res["result"]
	get_tree().create_timer(0.55).timeout.connect(func() -> void:
		if not is_inside_tree():
			return
		if rr == "miss":
			Audio.play("navalBattle/splash", "Gameplay", -3.0)
		elif rr == "hit":
			Audio.play("navalBattle/hit", "Gameplay", -2.0)
		else:
			Audio.play("navalBattle/sunk", "Gameplay", -1.0))

func _game_step(dt: float) -> void:
	_time += dt
	if _toast_t > 0.0:
		_toast_t -= dt
	for f in _fx:
		f["age"] += dt
	for i in range(_fx.size() - 1, -1, -1):
		if float(_fx[i]["age"]) > 1.6:
			_fx.remove_at(i)
	match phase:
		"ai":
			_wait -= dt
			if _wait <= 0.0:
				var c := NavalAI.choose(boards[0], ai_level, rng)
				if c >= 0:
					_fire(c)
		"fire":
			_wait -= dt
			if _wait <= 0.0:
				_resolve_fire()
		"between":
			_wait -= dt
			if _wait <= 0.0:
				_after_between()
		"gameover":
			_wait -= dt
			if _wait <= 0.0:
				_next_game()

func _resolve_fire() -> void:
	var res: Dictionary = _after_fire["res"]
	var def: int = _after_fire["def"]
	var r: String = res["result"]
	var idx: int = _after_fire["idx"]
	var spot := "%s%d" % [COLS[idx % n], idx / n + 1]
	if r == "hit" or r == "sunk":
		stats[cur]["hits"] += 1
	if r == "sunk":
		stats[cur]["sunk"] += 1
		var nm: String = boards[def].ships[int(res["ship"])]["name"]
		_say("%s sank the %s!" % [player_names[cur], nm], PLAYER_COLORS[cur], 2.4)
		_status_extra = "%s: %s sunk" % [spot, nm]
	elif r == "hit":
		_status_extra = "%s: hit!" % spot
		_say("Hit!", Tok.GOLD, 1.0)
	else:
		_status_extra = "%s: miss" % spot
	if boards[def].all_sunk():
		_game_over(cur)
		return
	var again := again_on_hit and (r == "hit" or r == "sunk")
	if again:
		phase = "between"
		_wait = 0.5
		_after_fire["next"] = "same"
	else:
		phase = "between"
		_wait = 0.9 if r == "miss" else 1.1
		_after_fire["next"] = "switch"
	_set_zones()

func _after_between() -> void:
	if str(_after_fire.get("next", "switch")) == "same":
		_begin_turn()
		return
	cur = 1 - cur
	if mode == "local":
		_ask_pass("Pass the device to %s" % player_names[cur], "battle")
	else:
		_begin_turn()
		Audio.play("navalBattle/ping", "Gameplay", -12.0)

func _game_over(w: int) -> void:
	_revealed = true
	game_wins[w] += 1
	_say("%s wins the battle!" % player_names[w], PLAYER_COLORS[w], 2.8)
	touch.set_zones([])
	var need := (games + 1) / 2
	if game_wins[w] >= need:
		phase = "over"
		life.scores = [game_wins[0], game_wins[1]]
		if mode == "ai" and w == 1:
			Audio.play("common/lose", "UI", -4.0)
		else:
			Audio.play("common/win", "UI", -4.0)
		get_tree().create_timer(2.2).timeout.connect(func() -> void:
			if is_inside_tree() and life.state == MatchLifecycle.State.PLAYING:
				life.finish_match(w))
	else:
		phase = "gameover"
		_wait = 3.0

func _next_game() -> void:
	game_no += 1
	starter = 1 - starter
	_new_game()

func _game_round_won(_w: int) -> void:
	pass

func _game_stats_line() -> String:
	var a := stats[0]
	var b := stats[1]
	var acc0 := int(round(100.0 * float(a["hits"]) / maxf(1.0, float(a["shots"]))))
	var acc1 := int(round(100.0 * float(b["hits"]) / maxf(1.0, float(b["shots"]))))
	return "Shots %d – %d  ·  Accuracy %d%% – %d%%  ·  Ships sunk %d – %d" % [a["shots"], b["shots"], acc0, acc1, a["sunk"], b["sunk"]]

func _game_process(_d: float, _a: float) -> void:
	_gv.queue_redraw()

# ================================================================ drawing
func _c(hex: String) -> Color:
	return Color(hex)

func _poly(c: CanvasItem, pts: PackedVector2Array, col: Color) -> void:
	if pts.size() >= 3 and not Geometry2D.triangulate_polygon(pts).is_empty():
		c.draw_colored_polygon(pts, col)

func _paint() -> void:
	var c := _gv
	var sky: Array = thm["sky"]
	c.draw_polygon(PackedVector2Array([Vector2.ZERO, Vector2(_vp.x, 0), _vp, Vector2(0, _vp.y)]), PackedColorArray([_c(sky[0]), _c(sky[0]), _c(sky[1]), _c(sky[1])]))
	if phase == "pass":
		_paint_hud(c)
		_paint_pass(c)
		return
	if _quality != "low":
		ArtLib.duel_wash(c, Rect2(0.0, 0.0, _vp.x, _vp.y * 0.5), Rect2(0.0, _vp.y * 0.5, _vp.x, _vp.y * 0.5), 0.0, 0.07)
		ArtLib.spark(c, _vp * 0.5, 120.0, Color(Tok.GOLD, 0.2))
	if phase == "place":
		_paint_place(c)
	else:
		_paint_battle(c)
	_paint_hud(c)

func _paint_water(c: Control, which: String, label: bool) -> void:
	var o := _origin(which)
	var cs := _cs(which)
	var wt: Array = thm["water"]
	var rect := Rect2(o, Vector2(cs * n, cs * n))
	ArtLib.rr(c, rect.grow(8.0), Color(_c(str(thm["panel"])), 0.9), 18.0)
	c.draw_polygon(PackedVector2Array([rect.position, Vector2(rect.end.x, rect.position.y), rect.end, Vector2(rect.position.x, rect.end.y)]), PackedColorArray([_c(wt[0]), _c(wt[0]), _c(wt[1]), _c(wt[1])]))
	var lc := Color(_c(str(thm["line"])), 0.45)
	for i in n + 1:
		c.draw_line(o + Vector2(i * cs, 0), o + Vector2(i * cs, n * cs), lc, 1.5)
		c.draw_line(o + Vector2(0, i * cs), o + Vector2(n * cs, i * cs), lc, 1.5)
	if _quality != "low":
		for k in 5:
			var wy := o.y + cs * n * (float(k) + 0.5) / 5.0 + sin(_time * 0.9 + k) * 4.0
			c.draw_line(Vector2(o.x + 10.0, wy), Vector2(o.x + cs * n - 10.0, wy), Color(1, 1, 1, 0.06), 3.0)
	if label:
		var fs := int(clampf(cs * 0.3, 16.0, 30.0))
		var lcol := _c(str(thm["label"]))
		for i in n:
			c.draw_string(Tok.FONT, o + Vector2(i * cs, -8.0), COLS[i], HORIZONTAL_ALIGNMENT_CENTER, cs, fs, lcol)
			c.draw_string(Tok.FONT, o + Vector2(-44.0, i * cs + cs * 0.5 + fs * 0.35), str(i + 1), HORIZONTAL_ALIGNMENT_RIGHT, 36.0, fs, lcol)

func _hull(len: int, cs: float, horiz: bool, origin: Vector2) -> PackedVector2Array:
	var l := len * cs
	var m := cs * 0.14
	var pts := PackedVector2Array([Vector2(m, m + cs * 0.06), Vector2(l - cs * 0.55, m), Vector2(l - m, cs * 0.5), Vector2(l - cs * 0.55, cs - m), Vector2(m, cs - m - cs * 0.06)])
	var out := PackedVector2Array()
	for p in pts:
		out.append(origin + (p if horiz else Vector2(p.y, p.x)))
	return out

func _draw_ship(c: Control, s: Dictionary, o: Vector2, cs: float, alpha: float, tint: Color = Color(0, 0, 0, 0), ok_pose: bool = true) -> void:
	var org := o + Vector2(int(s["x"]), int(s["y"])) * cs
	var horiz: bool = s["horiz"]
	var len := int(s["len"])
	var hull := _c(str(thm["hull"]))
	var deck := _c(str(thm["deck"]))
	if not ok_pose:
		hull = Color("C95A5A")
		deck = Color("A84444")
	c.draw_colored_polygon(_hull(len, cs, horiz, org + Vector2(cs * 0.05, cs * 0.07)), Color(0, 0, 0, 0.28 * alpha))
	var body := _hull(len, cs, horiz, org)
	_poly(c, body, Color(hull, alpha))
	c.draw_polyline(PackedVector2Array(Array(body) + [body[0]]), Color(0, 0, 0, 0.55 * alpha), 2.5)
	# deck: a strip with a cabin and a gun
	var l := len * cs
	var axis := Vector2(1, 0) if horiz else Vector2(0, 1)
	var perp := Vector2(0, 1) if horiz else Vector2(1, 0)
	var mid := org + perp * cs * 0.5
	c.draw_line(mid + axis * cs * 0.3, mid + axis * (l - cs * 0.6), Color(deck, alpha), cs * 0.36)
	if len >= 3:
		var cab := mid + axis * l * 0.42
		c.draw_rect(Rect2(cab - Vector2(cs * 0.22, cs * 0.22), Vector2(cs * 0.44, cs * 0.44)), Color(hull.lightened(0.2), alpha))
	c.draw_circle(mid + axis * l * 0.22, cs * 0.12, Color(deck.darkened(0.3), alpha))
	if len >= 4:
		c.draw_circle(mid + axis * l * 0.66, cs * 0.12, Color(deck.darkened(0.3), alpha))
	if tint.a > 0.0:
		_poly(c, body, tint)

func _paint_place(c: Control) -> void:
	_paint_water(c, "place", true)
	var b := boards[placer]
	var o := _origin("place")
	var cs := _cs("place")
	for i in b.ships.size():
		var s := b.ships[i]
		var legal := b.fits(i)
		_draw_ship(c, s, o, cs, 0.95 if i != sel_ship else 0.8, Color(0, 0, 0, 0), legal)
		if i == sel_ship:
			for cc in b.ship_cells(s):
				if cc >= 0 and cc < n * n:
					c.draw_rect(Rect2(o + Vector2(cc % n, cc / n) * cs, Vector2(cs, cs)), Color(Tok.GOLD, 0.25))
	# buttons
	_button(c, _shuffle_rect(), "SHUFFLE", false)
	_button(c, _ready_rect(), "READY", true)
	# fleet list
	var y := 1940.0
	c.draw_string(Tok.FONT, Vector2(60.0, y), "YOUR FLEET", HORIZONTAL_ALIGNMENT_LEFT, 400.0, 30, _c(str(thm["label"])))
	var x := 60.0
	for s in b.ships:
		var w := float(s["len"]) * 42.0
		_draw_ship(c, {"x": 0, "y": 0, "len": s["len"], "horiz": true}, Vector2(x, y + 26.0), 42.0, 0.95)
		x += w + 26.0

func _button(c: Control, r: Rect2, text: String, primary: bool) -> void:
	ArtLib.rr(c, Rect2(r.position + Vector2(0, 6), r.size), Color(0, 0, 0, 0.3), 36.0)
	ArtLib.rr(c, r, Tok.GOLD if primary else Color(_c(str(thm["panel"])), 0.95), 36.0, Tok.GOLD if not primary else Color(1, 1, 1, 0.5), 4.0)
	c.draw_string(Tok.FONT, Vector2(r.position.x, r.position.y + r.size.y * 0.5 + 14.0), text, HORIZONTAL_ALIGNMENT_CENTER, r.size.x, 42, Tok.INK_DEEP if primary else Tok.IVORY)

func _paint_battle(c: Control) -> void:
	var v := _viewer()
	# in a computer game the enemy waters are always the computer's; in local play the enemy of the player at the controls
	var enemy := 1 - v
	_paint_water(c, "target", true)
	var tb := boards[enemy]
	var to := _origin("target")
	var tcs := _cs("target")
	for i in tb.ships.size():
		if tb.is_sunk(i):
			_draw_ship(c, tb.ships[i], to, tcs, 0.9, Color(0.7, 0.1, 0.1, 0.35))
		elif _revealed:
			_draw_ship(c, tb.ships[i], to, tcs, 0.55)
	_paint_shots(c, tb, to, tcs, int(_last_cell[enemy]))
	if cross >= 0 and phase == "aim":
		var cp := to + Vector2(cross % n, cross / n) * tcs + Vector2(tcs, tcs) * 0.5
		var pulse := 1.0 + 0.08 * sin(_time * 8.0)
		c.draw_arc(cp, tcs * 0.42 * pulse, 0.0, TAU, 28, Tok.GOLD, 5.0)
		c.draw_line(cp - Vector2(tcs * 0.6, 0), cp + Vector2(tcs * 0.6, 0), Tok.GOLD, 3.0)
		c.draw_line(cp - Vector2(0, tcs * 0.6), cp + Vector2(0, tcs * 0.6), Tok.GOLD, 3.0)
	c.draw_string(Tok.FONT, Vector2(to.x, to.y - 52.0), "ENEMY WATERS", HORIZONTAL_ALIGNMENT_LEFT, 500.0, 28, _c(str(thm["label"])))
	# fire button
	var fr := _fire_rect()
	var can := phase == "aim" and cross >= 0
	ArtLib.rr(c, Rect2(fr.position + Vector2(0, 6), fr.size), Color(0, 0, 0, 0.3), 40.0)
	ArtLib.rr(c, fr, Tok.RED if can else Color(_c(str(thm["panel"])), 0.8), 40.0, Color(1, 1, 1, 0.5 if can else 0.15), 4.0)
	var ft := "FIRE  %s%d" % [COLS[cross % n], cross / n + 1] if can else ("TAP A SQUARE" if phase == "aim" else "…")
	c.draw_string(Tok.FONT, Vector2(fr.position.x, fr.position.y + fr.size.y * 0.5 + 15.0), ft, HORIZONTAL_ALIGNMENT_CENTER, fr.size.x, 44, Tok.IVORY if can else Tok.MUTED)
	# own waters
	var ob := boards[v]
	var oo := _origin("own")
	var ocs := _cs("own")
	_paint_water(c, "own", false)
	for i in ob.ships.size():
		_draw_ship(c, ob.ships[i], oo, ocs, 0.95, Color(0.7, 0.1, 0.1, 0.4) if ob.is_sunk(i) else Color(0, 0, 0, 0))
	_paint_shots(c, ob, oo, ocs, int(_last_cell[v]))
	c.draw_string(Tok.FONT, Vector2(oo.x, oo.y - 22.0), "YOUR FLEET" if mode == "ai" else "%s'S FLEET" % player_names[v].to_upper(), HORIZONTAL_ALIGNMENT_LEFT, 500.0, 28, _c(str(thm["label"])))
	# fleet status: enemy ships still afloat
	var px := 760.0
	var py := 1560.0
	c.draw_string(Tok.FONT, Vector2(px, py), "ENEMY SHIPS", HORIZONTAL_ALIGNMENT_LEFT, 300.0, 28, _c(str(thm["label"])))
	var yy := py + 22.0
	for i in tb.ships.size():
		var sunk := tb.is_sunk(i)
		var l := int(tb.ships[i]["len"])
		for k in l:
			c.draw_rect(Rect2(Vector2(px + k * 34.0, yy), Vector2(30.0, 26.0)), Color(Tok.RED, 0.8) if sunk else Color(_c(str(thm["hull"])), 0.95))
		c.draw_string(Tok.FONT, Vector2(px + l * 34.0 + 10.0, yy + 22.0), "SUNK" if sunk else "", HORIZONTAL_ALIGNMENT_LEFT, 120.0, 20, Tok.RED)
		yy += 42.0
	# effects
	for f in _fx:
		_paint_fx(c, f)
	# message strip
	var st := _status()
	if st != "":
		var sr := Rect2(Vector2(40.0, 2200.0), Vector2(_vp.x - 80.0, 80.0))
		var scol := Tok.RED if (placer if phase == "place" else cur) == 0 else Tok.BLUE
		ArtLib.rr(c, Rect2(sr.position + Vector2(0, 6), sr.size), Tok.INK_DEEP, 40.0)
		ArtLib.rr(c, sr, Color(_c(str(thm["panel"])), 0.96), 40.0, scol, 6.0)
		ArtLib.rr(c, Rect2(sr.position + Vector2(10, 6), Vector2(sr.size.x - 20, 14)), Color(1, 1, 1, 0.08), 7.0)
		c.draw_string(Tok.FONT, Vector2(40.0, 2252.0), st, HORIZONTAL_ALIGNMENT_CENTER, _vp.x - 80.0, 34, Tok.IVORY)
	if _toast_t > 0.0:
		var a := clampf(_toast_t * 3.0, 0.0, 1.0)
		var ts := 66
		while Tok.FONT.get_string_size(_toast, HORIZONTAL_ALIGNMENT_CENTER, -1, ts).x > _vp.x - 80.0 and ts > 30:
			ts -= 4
		c.draw_string_outline(Tok.FONT, Vector2(40.0, 900.0), _toast, HORIZONTAL_ALIGNMENT_CENTER, _vp.x - 80.0, ts, 18, Color(0, 0, 0, a))
		c.draw_string(Tok.FONT, Vector2(40.0, 900.0), _toast, HORIZONTAL_ALIGNMENT_CENTER, _vp.x - 80.0, ts, Color(_toast_col, a))

func _paint_shots(c: Control, b: NavalBoard, o: Vector2, cs: float, last: int) -> void:
	for idx in b.shots.size():
		var s := b.shots[idx]
		if s == NavalBoard.UNKNOWN:
			continue
		var ctr := o + Vector2(idx % n, idx / n) * cs + Vector2(cs, cs) * 0.5
		if s == NavalBoard.MISS:
			c.draw_circle(ctr, cs * 0.16, Color(1, 1, 1, 0.85))
			c.draw_arc(ctr, cs * 0.3, 0.0, TAU, 16, Color(1, 1, 1, 0.4), 2.0)
		else:
			var col := Color("FF8A2A") if s == NavalBoard.HIT else Color("D63A2A")
			c.draw_circle(ctr, cs * 0.3, Color(col, 0.95))
			c.draw_circle(ctr, cs * 0.16, Color("FFE08A"))
			if s == NavalBoard.SUNK:
				c.draw_line(ctr + Vector2(-1, -1) * cs * 0.3, ctr + Vector2(1, 1) * cs * 0.3, Color(0, 0, 0, 0.7), 3.0)
				c.draw_line(ctr + Vector2(1, -1) * cs * 0.3, ctr + Vector2(-1, 1) * cs * 0.3, Color(0, 0, 0, 0.7), 3.0)
	if last >= 0:
		var lc := o + Vector2(last % n, last / n) * cs + Vector2(cs, cs) * 0.5
		c.draw_arc(lc, cs * 0.46 + sin(_time * 6.0) * 2.0, 0.0, TAU, 24, Tok.GOLD, 3.5)

func _paint_fx(c: Control, f: Dictionary) -> void:
	var which := "target" if int(f["board"]) == 1 - _viewer() else "own"
	if int(f["board"]) != 1 - _viewer() and int(f["board"]) != _viewer():
		return
	var cell: Vector2 = f["cell"]
	var cs := _cs(which)
	var ctr := _cell_center(which, int(cell.x), int(cell.y))
	var age: float = f["age"]
	# shell in flight for the first 0.55 s
	if age < 0.55:
		var k := age / 0.55
		var from := Vector2(_vp.x * 0.5, _vp.y + 40.0) if which == "target" else Vector2(_vp.x * 0.5, -40.0)
		var p := from.lerp(ctr, k * k)
		c.draw_circle(p, 10.0 * (1.0 - k * 0.4), Color("FFE9B0"))
		return
	var t := (age - 0.55) / 1.0
	if f["kind"] == "miss":
		for i in 3:
			var r := cs * (0.2 + t * 0.9 + i * 0.18)
			c.draw_arc(ctr, r, 0.0, TAU, 24, Color(1, 1, 1, clampf(0.8 - t - i * 0.15, 0.0, 1.0)), 3.0)
	else:
		var r2 := cs * (0.2 + 0.7 * minf(1.0, t * 2.0))
		c.draw_circle(ctr, r2, Color("FFB347", clampf(1.0 - t, 0.0, 1.0)))
		c.draw_circle(ctr, r2 * 0.55, Color("FFF3C4", clampf(1.0 - t * 1.4, 0.0, 1.0)))
		if _quality != "low":
			for i in 8:
				var a := TAU * float(i) / 8.0
				c.draw_circle(ctr + Vector2(cos(a), sin(a)) * r2 * (1.0 + t), cs * 0.06, Color("FF7A1A", clampf(1.0 - t, 0.0, 1.0)))
		if f["kind"] == "sunk":
			c.draw_arc(ctr, cs * (0.6 + t * 1.6), 0.0, TAU, 28, Color("FF5A3A", clampf(1.0 - t, 0.0, 1.0)), 5.0)

func _paint_pass(c: Control) -> void:
	c.draw_rect(Rect2(Vector2.ZERO, _vp), Color(_c(str(thm["panel"])), 0.98))
	var ts := 64
	var lines := _wrap(_pass_text, _vp.x - 160.0, ts)
	var y := _vp.y * 0.5 - 140.0 - lines.size() * 40.0
	for i in lines.size():
		c.draw_string(Tok.FONT, Vector2(80.0, y + i * (ts + 14.0)), lines[i], HORIZONTAL_ALIGNMENT_CENTER, _vp.x - 160.0, ts, Tok.IVORY)
	_button(c, _pass_rect(), "I'M READY", true)
	c.draw_string(Tok.FONT, Vector2(80.0, _pass_rect().end.y + 90.0), "Boards stay hidden until you tap", HORIZONTAL_ALIGNMENT_CENTER, _vp.x - 160.0, 30, Tok.MUTED)

func _wrap(text: String, width: float, size: int) -> Array[String]:
	var out: Array[String] = []
	var cur_line := ""
	for word in text.split(" "):
		var t := word if cur_line == "" else cur_line + " " + word
		if Tok.FONT.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x > width and cur_line != "":
			out.append(cur_line)
			cur_line = word
		else:
			cur_line = t
	if cur_line != "":
		out.append(cur_line)
	return out

func _paint_hud(c: Control) -> void:
	var top_y := 36.0
	var card_h := 150.0
	var cw := _vp.x * 0.5 - 150.0
	_card(c, 0, Rect2(150.0, top_y, cw - 10.0, card_h))
	_card(c, 1, Rect2(150.0 + cw + 10.0, top_y, cw - 10.0, card_h))
	var w := _vp.x - 300.0
	var label := "NAVAL BATTLE  ·  %dx%d" % [n, n]
	if games > 1:
		label = "GAME %d  ·  BEST OF %d" % [game_no, games]
	ArtLib.rr(c, Rect2(Vector2(150.0, top_y + card_h + 12.0), Vector2(w, 56.0)), Color(_c(str(thm["panel"])), 0.88), 28.0)
	c.draw_string(Tok.FONT, Vector2(150.0, top_y + card_h + 12.0 + 40.0), label, HORIZONTAL_ALIGNMENT_CENTER, w, 30, Tok.IVORY)

func _card(c: Control, p: int, r: Rect2) -> void:
	var active := (phase == "place" and placer == p) or (phase != "place" and phase != "pass" and cur == p and phase != "over")
	var col := Tok.RED if p == 0 else Tok.BLUE
	ArtLib.rr(c, Rect2(r.position + Vector2(0, 8), r.size), Tok.INK_DEEP, 28.0)
	ArtLib.rr(c, r, col.lightened(0.1) if active else col.darkened(0.12), 28.0, Tok.GOLD if active else Tok.INK_DEEP, 6.0)
	ArtLib.rr(c, Rect2(r.position + Vector2(8, 6), Vector2(r.size.x - 16, 20)), Color(1, 1, 1, 0.2 if active else 0.12), 12.0)
	if games > 1:
		ArtLib.rr(c, Rect2(r.position + Vector2(r.size.x - 130.0, 36.0), Vector2(108.0, 96.0)), Tok.INK_DEEP, 24.0, Tok.GOLD if active else Color(1, 1, 1, 0.0), 4.0)
	c.draw_circle(r.position + Vector2(40.0, 42.0), 13.0, Tok.IVORY)
	c.draw_string(Tok.FONT, r.position + Vector2(66.0, 52.0), player_names[p].to_upper(), HORIZONTAL_ALIGNMENT_LEFT, r.size.x * 0.6, 30, Tok.IVORY)
	var left := boards[p].ships_left() if boards.size() > 1 else 0
	c.draw_string(Tok.FONT, r.position + Vector2(24.0, 98.0), "SHIPS AFLOAT  %d" % left, HORIZONTAL_ALIGNMENT_LEFT, r.size.x * 0.75, 25, Tok.GOLD if active else Color(Tok.IVORY, 0.75))
	if games > 1:
		c.draw_string(Tok.FONT, r.position + Vector2(r.size.x - 120.0, 100.0), str(game_wins[p]), HORIZONTAL_ALIGNMENT_RIGHT, 96.0, 72, Tok.GOLD if active else Tok.IVORY)
