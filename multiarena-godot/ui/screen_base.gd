class_name ArenaScreen
extends Control
## Base for shell screens: shared theme, backdrop and a content root inset by the device safe area.

var content: Control

func _init() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	theme = ArenaTheme.get_theme()

## Safe-area insets in viewport units (zero on desktop).
func safe_insets() -> Vector4:
	if not OS.has_feature("mobile"):
		return Vector4.ZERO
	var vp := get_viewport_rect().size
	var win := Vector2(DisplayServer.window_get_size())
	var scr := Vector2(DisplayServer.screen_get_size())
	var sa := DisplayServer.get_display_safe_area()
	if win.x <= 0.0 or scr.x <= 0.0:
		return Vector4.ZERO
	var k := Vector2(vp.x / win.x, vp.y / win.y)
	return Vector4(sa.position.x * k.x, sa.position.y * k.y, (scr.x - sa.end.x) * k.x, (scr.y - sa.end.y) * k.y)

func build_base(animate_backdrop: bool = false) -> void:
	var bd := Backdrop.new()
	bd.animate = animate_backdrop
	add_child(bd)
	content = Control.new()
	content.set_anchors_preset(Control.PRESET_FULL_RECT)
	var ins := safe_insets()
	content.offset_left = ins.x + Tok.PAD
	content.offset_top = ins.y + Tok.PAD
	content.offset_right = -(ins.z + Tok.PAD)
	content.offset_bottom = -(ins.w + Tok.PAD)
	add_child(content)

func make_button(text: String, variation: String, min_h: float = 150.0) -> Button:
	var b := Button.new()
	b.text = text
	b.theme_type_variation = variation
	b.custom_minimum_size = Vector2(0, min_h)
	b.pressed.connect(func() -> void: Save.haptic(15))
	return b
