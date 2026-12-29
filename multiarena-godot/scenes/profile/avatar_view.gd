class_name AvatarView
extends Control
## A small animal face on a coloured disc. Original art drawn in code.

signal picked

const IDS := ["fox", "cat", "bear", "panda", "frog", "owl"]
const COLORS := {
	"coral": "F0524D", "blue": "3A82F0", "green": "39B87F", "gold": "F5C34D", "purple": "9B5BE0", "teal": "35C9D6",
}

var avatar := "fox"
var color_id := "coral"
var selected := false
var tappable := false

func _init(a: String = "fox", c: String = "coral", pick: bool = false) -> void:
	avatar = a
	color_id = c
	tappable = pick
	custom_minimum_size = Vector2(150, 150)
	mouse_filter = Control.MOUSE_FILTER_STOP if pick else Control.MOUSE_FILTER_IGNORE

func _gui_input(e: InputEvent) -> void:
	if tappable and e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT and not e.pressed:
		if Rect2(Vector2.ZERO, size).has_point(e.position):
			Save.haptic(12)
			picked.emit()

static func color_of(id: String) -> Color:
	return Color(str(COLORS.get(id, COLORS["coral"])))

func _draw() -> void:
	var c := size * 0.5
	var r := minf(size.x, size.y) * 0.5 - 6.0
	var bg := color_of(color_id)
	draw_circle(c + Vector2(0, 6), r, Tok.INK_DEEP)
	draw_circle(c, r, bg.darkened(0.3))
	draw_circle(c, r * 0.94, bg)
	if selected:
		draw_arc(c, r + 2.0, 0.0, TAU, 48, Tok.GOLD, 9.0, true)
	var u := r * 0.01
	_face(c + Vector2(0, 4.0 * u), u)

func _eye(p: Vector2, u: float, big: float = 7.0) -> void:
	draw_circle(p, big * u, Color.WHITE)
	draw_circle(p + Vector2(0, 0.6 * u), big * 0.55 * u, Tok.INK_DEEP)

func _face(c: Vector2, u: float) -> void:
	match avatar:
		"fox":
			var o := Color("F08A3C")
			draw_colored_polygon(PackedVector2Array([c + Vector2(-52, -10) * u, c + Vector2(-44, -64) * u, c + Vector2(-12, -34) * u]), o)
			draw_colored_polygon(PackedVector2Array([c + Vector2(52, -10) * u, c + Vector2(44, -64) * u, c + Vector2(12, -34) * u]), o)
			draw_circle(c, 50.0 * u, o)
			draw_colored_polygon(PackedVector2Array([c + Vector2(-48, 8) * u, c + Vector2(0, 52) * u, c + Vector2(48, 8) * u, c + Vector2(0, -2) * u]), Color("FFF2E2"))
			_eye(c + Vector2(-20, -8) * u, u, 6.0)
			_eye(c + Vector2(20, -8) * u, u, 6.0)
			draw_circle(c + Vector2(0, 34) * u, 6.0 * u, Tok.INK_DEEP)
		"cat":
			var g := Color("9AA3B5")
			draw_colored_polygon(PackedVector2Array([c + Vector2(-50, -6) * u, c + Vector2(-40, -62) * u, c + Vector2(-8, -36) * u]), g)
			draw_colored_polygon(PackedVector2Array([c + Vector2(50, -6) * u, c + Vector2(40, -62) * u, c + Vector2(8, -36) * u]), g)
			draw_circle(c, 50.0 * u, g)
			_eye(c + Vector2(-20, -6) * u, u, 7.0)
			_eye(c + Vector2(20, -6) * u, u, 7.0)
			draw_colored_polygon(PackedVector2Array([c + Vector2(-6, 14) * u, c + Vector2(6, 14) * u, c + Vector2(0, 22) * u]), Color("F08AA8"))
			for sx in [-1.0, 1.0]:
				draw_line(c + Vector2(sx * 22, 22) * u, c + Vector2(sx * 56, 16) * u, Color.WHITE, 3.0 * u, true)
				draw_line(c + Vector2(sx * 22, 28) * u, c + Vector2(sx * 56, 32) * u, Color.WHITE, 3.0 * u, true)
		"bear":
			var b := Color("A8703E")
			draw_circle(c + Vector2(-38, -38) * u, 17.0 * u, b)
			draw_circle(c + Vector2(38, -38) * u, 17.0 * u, b)
			draw_circle(c, 50.0 * u, b)
			draw_circle(c + Vector2(0, 16) * u, 22.0 * u, Color("E8C79A"))
			_eye(c + Vector2(-20, -8) * u, u, 5.5)
			_eye(c + Vector2(20, -8) * u, u, 5.5)
			draw_circle(c + Vector2(0, 10) * u, 7.0 * u, Tok.INK_DEEP)
		"panda":
			draw_circle(c + Vector2(-38, -38) * u, 17.0 * u, Color("26262E"))
			draw_circle(c + Vector2(38, -38) * u, 17.0 * u, Color("26262E"))
			draw_circle(c, 50.0 * u, Color("FFFFFF"))
			for sx in [-1.0, 1.0]:
				draw_circle(c + Vector2(sx * 22, -6) * u, 15.0 * u, Color("26262E"))
				draw_circle(c + Vector2(sx * 22, -8) * u, 6.0 * u, Color.WHITE)
				draw_circle(c + Vector2(sx * 22, -8) * u, 3.0 * u, Tok.INK_DEEP)
			draw_circle(c + Vector2(0, 18) * u, 8.0 * u, Color("26262E"))
		"frog":
			var f := Color("52C26B")
			draw_circle(c + Vector2(0, 6) * u, 48.0 * u, f)
			for sx in [-1.0, 1.0]:
				draw_circle(c + Vector2(sx * 28, -36) * u, 20.0 * u, f)
				_eye(c + Vector2(sx * 28, -36) * u, u, 14.0)
			draw_arc(c + Vector2(0, 14) * u, 28.0 * u, 0.2, PI - 0.2, 16, Tok.INK_DEEP, 4.0 * u, true)
			for sx in [-1.0, 1.0]:
				draw_circle(c + Vector2(sx * 12, 2) * u, 3.0 * u, Tok.INK_DEEP)
		_:
			var w := Color("8A5A3A")
			draw_circle(c, 50.0 * u, w)
			draw_colored_polygon(PackedVector2Array([c + Vector2(-48, -26) * u, c + Vector2(-32, -58) * u, c + Vector2(-14, -40) * u]), w)
			draw_colored_polygon(PackedVector2Array([c + Vector2(48, -26) * u, c + Vector2(32, -58) * u, c + Vector2(14, -40) * u]), w)
			draw_circle(c + Vector2(0, 18) * u, 26.0 * u, Color("D9B27C"))
			for sx in [-1.0, 1.0]:
				draw_circle(c + Vector2(sx * 22, -8) * u, 18.0 * u, Color("F5E6C8"))
				_eye(c + Vector2(sx * 22, -8) * u, u, 11.0)
			draw_colored_polygon(PackedVector2Array([c + Vector2(-7, 8) * u, c + Vector2(7, 8) * u, c + Vector2(0, 22) * u]), Color("F5C34D"))
