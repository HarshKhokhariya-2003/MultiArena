class_name IconButton
extends Control
## Round tactile icon button drawn in code. kinds: back, gear, sound, heart, star

signal pressed

var kind := "back"
var on := true
var _down := false

func _init(k: String = "back") -> void:
	kind = k
	custom_minimum_size = Vector2(120, 120)
	mouse_filter = Control.MOUSE_FILTER_STOP

func _gui_input(e: InputEvent) -> void:
	if e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT:
		if e.pressed:
			_down = true
			queue_redraw()
		else:
			var inside := Rect2(Vector2.ZERO, size).has_point(e.position)
			_down = false
			queue_redraw()
			if inside:
				Save.haptic(15)
				pressed.emit()

func _draw() -> void:
	var c := size * 0.5
	var r := minf(size.x, size.y) * 0.5 - 6.0
	var dy := 8.0 if _down else 0.0
	draw_circle(c + Vector2(0, 9), r, Color(0, 0, 0, 0.35))
	draw_circle(c + Vector2(0, dy), r, Tok.INK_SOFT.lightened(0.08 if _down else 0.0))
	draw_arc(c + Vector2(0, dy), r - 2.0, 0.0, TAU, 48, Color(Tok.IVORY, 0.16), 3.0, true)
	draw_arc(c + Vector2(0, dy), r - 5.0, PI * 1.12, PI * 1.88, 24, Color(Tok.IVORY, 0.14), 4.0, true)
	var p := c + Vector2(0, dy)
	var col := Tok.IVORY
	match kind:
		"back":
			draw_polyline(PackedVector2Array([p + Vector2(r * 0.22, -r * 0.42), p + Vector2(-r * 0.24, 0), p + Vector2(r * 0.22, r * 0.42)]), col, 12.0, true)
		"gear":
			for i in 8:
				var a := TAU * i / 8.0
				draw_line(p + Vector2(cos(a), sin(a)) * r * 0.42, p + Vector2(cos(a), sin(a)) * r * 0.64, col, 14.0)
			draw_circle(p, r * 0.46, col)
			draw_circle(p, r * 0.2, Tok.INK_SOFT)
		"sound":
			draw_colored_polygon(PackedVector2Array([p + Vector2(-r * 0.5, -r * 0.2), p + Vector2(-r * 0.2, -r * 0.2), p + Vector2(r * 0.12, -r * 0.5), p + Vector2(r * 0.12, r * 0.5), p + Vector2(-r * 0.2, r * 0.2), p + Vector2(-r * 0.5, r * 0.2)]), col)
			if on:
				draw_arc(p + Vector2(r * 0.1, 0), r * 0.32, -0.9, 0.9, 10, col, 8.0, true)
				draw_arc(p + Vector2(r * 0.1, 0), r * 0.55, -0.9, 0.9, 10, col, 8.0, true)
			else:
				draw_line(p + Vector2(r * 0.3, -r * 0.3), p + Vector2(r * 0.7, r * 0.3), Tok.RED, 10.0, true)
				draw_line(p + Vector2(r * 0.7, -r * 0.3), p + Vector2(r * 0.3, r * 0.3), Tok.RED, 10.0, true)
		"person":
			draw_circle(p + Vector2(0, -r * 0.2), r * 0.24, col)
			draw_arc(p + Vector2(0, r * 0.62), r * 0.5, PI, TAU, 16, col, 14.0, true)
		"pause":
			draw_rect(Rect2(p + Vector2(-r * 0.32, -r * 0.4), Vector2(r * 0.22, r * 0.8)), col)
			draw_rect(Rect2(p + Vector2(r * 0.1, -r * 0.4), Vector2(r * 0.22, r * 0.8)), col)
		"heart":
			draw_circle(p + Vector2(-r * 0.22, -r * 0.1), r * 0.26, Tok.RED)
			draw_circle(p + Vector2(r * 0.22, -r * 0.1), r * 0.26, Tok.RED)
			draw_colored_polygon(PackedVector2Array([p + Vector2(-r * 0.46, -r * 0.02), p + Vector2(r * 0.46, -r * 0.02), p + Vector2(0, r * 0.5)]), Tok.RED)
