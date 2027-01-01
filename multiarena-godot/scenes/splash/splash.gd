extends ArenaScreen
## Brand reveal: the crest drops in and lands with a gold flare, the wordmark wipes in, the tagline follows.
## The scene change waits for the home scene to load in the background and for the reveal to finish; a tap skips it.
## No artificial delay beyond the ~2 s reveal itself. Reduce Motion shows the finished logo immediately.

const NEXT := "res://scenes/home/home.tscn"
const DURATION := 2.2
const TAGLINE := "ONE SCREEN. ENDLESS RIVALRIES."

var _t := 0.0
var _sparks: Array[Dictionary] = []
var _landed := false
var _left := false
var _art: Control
var _shake := 0.0
var _paths: Array[String] = []   # everything being loaded in the background; the bar shows their real combined progress
var _real := 0.0                 # 0..1 measured from ResourceLoader
var _shown := 0.0                # the bar follows _real but never runs ahead of it
var _sym: Texture2D = load("res://assets/brand/logo_symbol.png")
var _word: Texture2D = load("res://assets/brand/wordmark.png")

func _ready() -> void:
	build_base(true, false)
	content.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_art = Control.new()
	_art.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_art.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_art.draw.connect(_paint)
	add_child(_art)
	ResourceLoader.load_threaded_request(NEXT)
	_paths.append(NEXT)
	# Decode every thumbnail on a worker thread during the reveal so the collection opens without a load hitch.
	for g in Games.all:
		var tp := "res://assets/thumbs/%s.png" % g["id"]
		if ResourceLoader.exists(tp):
			ResourceLoader.load_threaded_request(tp)
			_paths.append(tp)
	if bool(Save.setting("reduce_motion")):
		_t = DURATION
		_landed = true
	print("MULTIARENA_BOOT godot=", Engine.get_version_info().string)

## Measured loading progress: mean of each resource's own progress (finished = 1).
func _measure() -> float:
	if _paths.is_empty():
		return 1.0
	var sum := 0.0
	var prog: Array = []
	for pth in _paths:
		prog.clear()
		var st := ResourceLoader.load_threaded_get_status(pth, prog)
		if st == ResourceLoader.THREAD_LOAD_LOADED or st == ResourceLoader.THREAD_LOAD_FAILED:
			sum += 1.0
		elif st == ResourceLoader.THREAD_LOAD_IN_PROGRESS and not prog.is_empty():
			sum += float(prog[0])
	return sum / float(_paths.size())

func _process(delta: float) -> void:
	_t += delta
	_real = _measure()
	_shown = minf(_real, _shown + delta * 2.5)
	if _t > 0.55 and not _landed:
		_landed = true
		_shake = 1.0
		Save.haptic(30)
		var rng := RandomNumberGenerator.new()
		rng.seed = 11
		var n := 10 if Save.setting("quality") == "low" else 30
		for i in n:
			var a := rng.randf() * TAU
			_sparks.append({"p": _center(), "v": Vector2(cos(a), sin(a) * 0.7) * rng.randf_range(300.0, 950.0), "life": rng.randf_range(0.4, 0.8), "age": 0.0, "col": Tok.GOLD if i % 3 == 0 else (Tok.RED if i % 3 == 1 else Tok.BLUE)})
	_shake = maxf(0.0, _shake - delta * 4.5)
	for s in _sparks:
		s["age"] = float(s["age"]) + delta
		s["p"] = (s["p"] as Vector2) + (s["v"] as Vector2) * delta
		s["v"] = (s["v"] as Vector2) * 0.93
	_art.queue_redraw()
	if _t >= DURATION and not _left and ResourceLoader.load_threaded_get_status(NEXT) == ResourceLoader.THREAD_LOAD_LOADED:
		_left = true
		Router.go(NEXT)

func _center() -> Vector2:
	return Vector2(size.x * 0.5, size.y * 0.40)

func _gui_input(e: InputEvent) -> void:
	if e is InputEventMouseButton and e.pressed:
		_t = maxf(_t, DURATION)
		_landed = true

static func _ease_out_back(x: float) -> float:
	var c1 := 1.70158
	var c3 := c1 + 1.0
	return 1.0 + c3 * pow(x - 1.0, 3.0) + c1 * pow(x - 1.0, 2.0)

func _paint() -> void:
	var c := _center()
	var jolt := Vector2(sin(_t * 90.0), cos(_t * 77.0)) * 14.0 * _shake
	var fall := clampf(_t / 0.55, 0.0, 1.0)
	var y_off := (1.0 - _ease_out_back(fall)) * -(size.y * 0.5)
	var s_px := 420.0
	var sc := 1.0 + (1.0 - fall) * 0.25
	# soft glow behind the crest once it lands
	var glow := clampf((_t - 0.55) / 0.5, 0.0, 1.0)
	if glow > 0.0:
		for i in 6:
			_art.draw_circle(c + jolt, s_px * (0.55 + i * 0.12), Color(Tok.GOLD, 0.05 * (1.0 - i / 6.0) * glow))
		var ring := clampf((_t - 0.55) / 0.55, 0.0, 1.0)
		_art.draw_arc(c + jolt, 120.0 + ring * 520.0, 0.0, TAU, 64, Color(Tok.GOLD, 0.6 * (1.0 - ring)), 10.0 * (1.0 - ring) + 2.0, true)
	var r := Rect2(c + jolt + Vector2(0, y_off) - Vector2(s_px, s_px) * 0.5 * sc, Vector2(s_px, s_px) * sc)
	_art.draw_texture_rect(_sym, Rect2(r.position + Vector2(0, 18), r.size), false, Color(0, 0, 0, 0.35 * fall))
	_art.draw_texture_rect(_sym, r, false)
	# wordmark wipes in from the left
	var wp := clampf((_t - 0.75) / 0.5, 0.0, 1.0)
	if wp > 0.0:
		var ww := minf(size.x - 160.0, 780.0)
		var wh := ww * float(_word.get_height()) / float(_word.get_width())
		var wpos := Vector2((size.x - ww) * 0.5, c.y + s_px * 0.5 + 70.0 + (1.0 - wp) * 24.0)
		var e := 1.0 - pow(1.0 - wp, 3.0)
		_art.draw_texture_rect_region(_word, Rect2(wpos, Vector2(ww * e, wh)), Rect2(Vector2.ZERO, Vector2(_word.get_width() * e, _word.get_height())), Color(1, 1, 1, wp))
		var tp := clampf((_t - 1.2) / 0.5, 0.0, 1.0)
		if tp > 0.0:
			_art.draw_string(Tok.BODY, Vector2(0, wpos.y + wh + 70.0), TAGLINE, HORIZONTAL_ALIGNMENT_CENTER, size.x, 30, Color(Tok.IVORY, 0.75 * tp))
	_paint_progress(c.y + s_px * 0.5)
	for sp in _sparks:
		var k := 1.0 - float(sp["age"]) / float(sp["life"])
		if k > 0.0:
			_art.draw_circle(sp["p"], 3.0 + 9.0 * k, Color(sp["col"], k))

## Slim chamfered loading bar under the tagline. Fills with measured progress only; fades out once full.
func _paint_progress(_crest_bottom: float) -> void:
	var appear := clampf((_t - 1.0) / 0.4, 0.0, 1.0)
	var done := _shown >= 0.999
	var fade := appear * (0.0 if (done and _t >= DURATION + 0.25) else 1.0)
	if fade <= 0.01:
		return
	var w := minf(size.x - 320.0, 560.0)
	var r := Rect2(Vector2((size.x - w) * 0.5, size.y * 0.86), Vector2(w, 16.0))
	var outline := ChamferBox.outline(r, 7.0, 3.0)
	_art.draw_colored_polygon(outline, Color(Tok.INK_DEEP, 0.85 * fade))
	if _shown > 0.01:
		var fr := Rect2(r.position + Vector2(3, 3), Vector2((r.size.x - 6.0) * _shown, r.size.y - 6.0))
		if fr.size.x > 8.0:
			_art.draw_colored_polygon(ChamferBox.outline(fr, 4.0, 2.0), Color(Tok.GOLD, fade))
	_art.draw_string(Tok.FONT_BOLD, Vector2(0, r.position.y - 20.0), "READY" if done else "LOADING", HORIZONTAL_ALIGNMENT_CENTER, size.x, 24, Color(Tok.IVORY, 0.7 * fade))
