class_name ArenaScreen
extends Control
## Base for shell screens: shared theme, backdrop and a content root inset by the device safe area.

var content: Control

func _init() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	theme = ArenaTheme.get_theme()

## Safe-area insets in viewport units (see SafeArea).
func safe_insets() -> Vector4:
	return SafeArea.insets(get_viewport_rect().size)

func build_base(animate_backdrop: bool = false, floor_grid: bool = true) -> void:
	var bd := Backdrop.new()
	bd.animate = animate_backdrop
	bd.floor_grid = floor_grid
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
