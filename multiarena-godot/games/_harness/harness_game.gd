extends GameBase
## DEVELOPER HARNESS (debug builds only, reachable from Settings). Not a game: it exists to exercise the shared engine on a device —
## lifecycle, countdown, pause, results, stats, audio and per-touch ownership. Tap in your half to score; first to 5 wins.

var _view: Control
var _live: Dictionary = {}  # touch index -> {player, pos}
var _n := 0

func _game_setup() -> void:
	game_id = "harness"
	sound_pack = "pingPong"
	life.points_to_win = 5
	mode = "local"
	player_names = ["Red", "Blue"]
	var bd := Backdrop.new()
	add_child(bd)
	_view = Control.new()
	_view.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_view.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_view.draw.connect(_paint)
	add_child(_view)
	var s := get_viewport_rect().size
	touch.set_zones([
		{"player": 1, "rect": Rect2(0, 0, s.x, s.y * 0.5)},
		{"player": 0, "rect": Rect2(0, s.y * 0.5, s.x, s.y * 0.5)},
	])
	touch.touch_began.connect(_on_began)
	touch.touch_moved.connect(func(p: int, i: int, pos: Vector2, _r: Vector2) -> void:
		_live[i] = {"player": p, "pos": pos})
	touch.touch_ended.connect(func(_p: int, i: int, _pos: Vector2, _s: Vector2, _h: int, _c: bool) -> void:
		_live.erase(i))
	life.score_changed.connect(func(_p: int, _s2: int) -> void: Audio.play("pingPong/score", "Gameplay", 0.0, 0.05))

func _on_began(p: int, i: int, pos: Vector2) -> void:
	_live[i] = {"player": p, "pos": pos}
	_n += 1
	if life.award_point(p, "tap%d" % _n):
		Audio.play("pingPong/paddleHit", "Gameplay", 0.0, 0.08)
		Save.haptic(12)

func _game_reset() -> void:
	_live.clear()

func _game_round_won(_w: int) -> void:
	var g := life.generation
	await get_tree().create_timer(0.6).timeout
	if g == life.generation:
		finish_round()

func _game_stats_line() -> String:
	return "Developer harness match"

func _game_process(_d: float, _a: float) -> void:
	_view.queue_redraw()

func _paint() -> void:
	var s := _view.size
	_view.draw_line(Vector2(0, s.y * 0.5), Vector2(s.x, s.y * 0.5), Color(Tok.IVORY, 0.35), 6.0)
	for pl in [1, 0]:
		var y := s.y * 0.25 if pl == 1 else s.y * 0.75
		var col: Color = Tok.BLUE if pl == 1 else Tok.RED
		_view.draw_set_transform(Vector2(s.x * 0.5, y), PI if pl == 1 else 0.0, Vector2.ONE)
		_view.draw_string(Tok.FONT, Vector2(-300, 40), "%s  %d" % [player_names[pl], life.scores[pl]], HORIZONTAL_ALIGNMENT_CENTER, 600, 120, col)
		_view.draw_string(Tok.FONT, Vector2(-300, 130), "tap to score", HORIZONTAL_ALIGNMENT_CENTER, 600, 40, Color(Tok.IVORY, 0.5))
		_view.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	for i in _live:
		var t: Dictionary = _live[i]
		var c: Color = Tok.BLUE if int(t["player"]) == 1 else Tok.RED
		_view.draw_circle(t["pos"], 90.0, Color(c, 0.35))
		_view.draw_arc(t["pos"], 90.0, 0, TAU, 32, c, 8.0, true)
		_view.draw_string(Tok.FONT, t["pos"] + Vector2(-40, 14), "#%d" % i, HORIZONTAL_ALIGNMENT_CENTER, 80, 40, Tok.IVORY)
