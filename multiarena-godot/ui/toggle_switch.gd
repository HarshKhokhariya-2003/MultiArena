class_name ToggleSwitch
extends Control
## Sliding on/off switch. Emits toggled(on). Honors Reduce Motion (jumps instead of sliding).

signal toggled(on: bool)

var on := false : set = set_on
var _k := 0.0
var _down := false

func _init(initial: bool = false) -> void:
	custom_minimum_size = Vector2(150, 84)
	mouse_filter = Control.MOUSE_FILTER_STOP
	on = initial
	_k = 1.0 if initial else 0.0

func set_on(v: bool) -> void:
	on = v
	queue_redraw()

func _gui_input(e: InputEvent) -> void:
	if e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT:
		if e.pressed:
			_down = true
			queue_redraw()
		else:
			var inside := Rect2(Vector2.ZERO, size).has_point(e.position)
			_down = false
			if inside:
				on = not on
				Save.haptic(15)
				toggled.emit(on)
				if bool(Save.setting("reduce_motion")):
					_k = 1.0 if on else 0.0
				else:
					create_tween().tween_property(self, "_k", 1.0 if on else 0.0, 0.14).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
			queue_redraw()

func _process(_d: float) -> void:
	queue_redraw()

func _ready() -> void:
	set_process(true)

func _draw() -> void:
	var h := size.y
	var r := h * 0.5
	var track := Tok.INK_DEEP.lerp(Tok.GREEN, _k)
	ArtLib.rr(self, Rect2(Vector2(0, 4), Vector2(size.x, h - 8)), Color(0, 0, 0, 0.3), int(r))
	ArtLib.rr(self, Rect2(Vector2.ZERO, Vector2(size.x, h - 8)), track, int(r), Color(Tok.IVORY, 0.14), 2)
	var cx := lerpf(r - 4.0, size.x - r + 4.0, _k)
	var cy := (h - 8.0) * 0.5
	draw_circle(Vector2(cx, cy + 4), r - 12.0, Color(0, 0, 0, 0.3))
	draw_circle(Vector2(cx, cy), r - 12.0 + (3.0 if _down else 0.0), Tok.IVORY)
	draw_circle(Vector2(cx - 6, cy - 7), (r - 12.0) * 0.35, Color(1, 1, 1, 0.6))
