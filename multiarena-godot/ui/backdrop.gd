class_name Backdrop
extends Control
## Shell background: deep ink, a faint red/blue arena split and a ring. Static (drawn once) unless animate is set.

@export var animate := false
var _t := 0.0

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	set_process(animate and not bool(Save.setting("reduce_motion")))

func _process(delta: float) -> void:
	_t += delta
	queue_redraw()

func _draw() -> void:
	var s := size
	draw_rect(Rect2(Vector2.ZERO, s), Tok.INK_DEEP)
	var shift := sin(_t * 0.4) * 30.0
	draw_colored_polygon(PackedVector2Array([Vector2(0, 0), Vector2(s.x * 0.62 + shift, 0), Vector2(s.x * 0.18 + shift, s.y), Vector2(0, s.y)]), Color(Tok.RED, 0.10))
	draw_colored_polygon(PackedVector2Array([Vector2(s.x, 0), Vector2(s.x * 0.7 + shift, 0), Vector2(s.x * 0.26 + shift, s.y), Vector2(s.x, s.y)]), Color(Tok.BLUE, 0.12))
	draw_arc(Vector2(s.x * 0.5, s.y * 0.38), s.x * 0.62, 0, TAU, 72, Color(Tok.IVORY, 0.045), 6.0, true)
	draw_arc(Vector2(s.x * 0.5, s.y * 0.38), s.x * 0.86, 0, TAU, 72, Color(Tok.IVORY, 0.03), 4.0, true)
	for i in 14:
		var rng := RandomNumberGenerator.new()
		rng.seed = i * 977
		var p := Vector2(rng.randf() * s.x, fmod(rng.randf() * s.y + _t * (6.0 + rng.randf() * 10.0), s.y))
		draw_circle(p, 3.0 + rng.randf() * 3.0, Color(Tok.IVORY, 0.07))
