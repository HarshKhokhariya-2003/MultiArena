extends ArenaScreen
## Brand reveal. The scene change waits for the home scene to be loaded in the background and for the reveal to finish;
## a tap skips the animation. No artificial delay is added beyond the ~1.9 s reveal itself.

const NEXT := "res://scenes/home/home.tscn"
const DURATION := 1.9

var _t := 0.0
var _sparks: Array[Dictionary] = []
var _burst := false
var _left := false
var _art: Control

func _ready() -> void:
	build_base()
	content.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_art = Control.new()
	_art.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_art.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_art.draw.connect(_paint)
	add_child(_art)
	ResourceLoader.load_threaded_request(NEXT)
	if bool(Save.setting("reduce_motion")):
		_t = DURATION
	print("MULTIARENA_BOOT godot=", Engine.get_version_info().string)

func _process(delta: float) -> void:
	_t += delta
	if _t > 0.62 and not _burst:
		_burst = true
		var rng := RandomNumberGenerator.new()
		rng.seed = 7
		var n := 10 if Save.setting("quality") == "low" else 26
		for i in n:
			var a := rng.randf() * TAU
			_sparks.append({"p": _center(), "v": Vector2(cos(a), sin(a)) * rng.randf_range(260.0, 760.0), "life": rng.randf_range(0.35, 0.7), "age": 0.0, "col": Tok.GOLD if i % 3 == 0 else (Tok.RED if i % 3 == 1 else Tok.BLUE)})
		Save.haptic(25)
	for s in _sparks:
		s["age"] = float(s["age"]) + delta
		s["p"] = (s["p"] as Vector2) + (s["v"] as Vector2) * delta
		s["v"] = (s["v"] as Vector2) * 0.94
	_art.queue_redraw()
	if _t >= DURATION and not _left and ResourceLoader.load_threaded_get_status(NEXT) == ResourceLoader.THREAD_LOAD_LOADED:
		_left = true
		Router.go(NEXT)

func _center() -> Vector2:
	return Vector2(size.x * 0.5, size.y * 0.42)

func _gui_input(e: InputEvent) -> void:
	if e is InputEventMouseButton and e.pressed:
		_t = maxf(_t, DURATION)

func _paint() -> void:
	var c := _center()
	var slide := clampf(_t / 0.6, 0.0, 1.0)
	var pop := clampf((_t - 0.62) / 0.35, 0.0, 1.0)
	ArtLib.logo(_art, c, 250.0, slide, pop)
	if _t > 0.62 and _t < 0.82:
		_art.draw_circle(c, 420.0 * (_t - 0.62) / 0.2, Color(1, 1, 1, 0.35 * (1.0 - (_t - 0.62) / 0.2)))
	var wa := clampf((_t - 0.85) / 0.4, 0.0, 1.0)
	ArtLib.wordmark(_art, c + Vector2(0, 470.0 - 40.0 * (1.0 - wa)), 150, wa)
	if wa > 0.0:
		_art.draw_string(Tok.FONT, c + Vector2(-size.x * 0.5, 690.0), "TWO PLAYERS. ONE SCREEN.", HORIZONTAL_ALIGNMENT_CENTER, size.x, 44, Color(Tok.IVORY, 0.7 * wa))
	for s in _sparks:
		var k := 1.0 - float(s["age"]) / float(s["life"])
		if k > 0.0:
			_art.draw_circle(s["p"], 14.0 * k, Color(s["col"], k))
