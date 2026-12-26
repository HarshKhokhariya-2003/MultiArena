class_name ArenaTheme
extends RefCounted
## Builds the shared Theme. tools/build_theme.gd saves it to resources/themes/arena_theme.tres.

const THEME_PATH := "res://resources/themes/arena_theme.tres"
static var _t: Theme

static func get_theme() -> Theme:
	if _t == null:
		_t = load(THEME_PATH) if ResourceLoader.exists(THEME_PATH) else build()
	return _t

static func _box(bg: Color, edge: Color, edge_bottom: int, top: int, bottom: int, radius: int = 30) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = bg
	s.set_corner_radius_all(radius)
	s.border_color = edge
	s.border_width_bottom = edge_bottom
	s.content_margin_left = 40
	s.content_margin_right = 40
	s.content_margin_top = top
	s.content_margin_bottom = bottom
	s.anti_aliasing = true
	return s

static func _variant(t: Theme, name: String, face: Color, text: Color) -> void:
	var edge := face.darkened(0.38)
	t.set_type_variation(name, "Button")
	t.set_stylebox("normal", name, _box(face, edge, 12, 18, 18))
	t.set_stylebox("hover", name, _box(face.lightened(0.06), edge, 12, 18, 18))
	t.set_stylebox("pressed", name, _box(face.darkened(0.06), edge, 3, 27, 9))
	t.set_stylebox("focus", name, StyleBoxEmpty.new())
	var dis := _box(face.darkened(0.55).lerp(Tok.MUTED, 0.25), Tok.INK_DEEP, 8, 18, 18)
	t.set_stylebox("disabled", name, dis)
	for c in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color"]:
		t.set_color(c, name, text)
	t.set_color("font_disabled_color", name, Tok.IVORY.darkened(0.35))
	t.set_color("font_outline_color", name, edge)
	t.set_constant("outline_size", name, 0)

static func build() -> Theme:
	var t := Theme.new()
	t.default_font = Tok.FONT
	t.default_font_size = 40
	t.set_color("font_color", "Label", Tok.IVORY)
	t.set_color("font_outline_color", "Label", Tok.INK_DEEP)
	t.set_font_size("font_size", "Label", 40)
	t.set_font("font", "Button", Tok.FONT)
	t.set_font_size("font_size", "Button", 48)
	_variant(t, "ButtonGold", Tok.GOLD, Tok.INK)
	_variant(t, "ButtonRed", Tok.RED, Tok.IVORY)
	_variant(t, "ButtonBlue", Tok.BLUE, Tok.IVORY)
	_variant(t, "ButtonGreen", Tok.GREEN, Tok.INK)
	_variant(t, "ButtonPurple", Tok.PURPLE, Tok.IVORY)
	_variant(t, "ButtonGhost", Tok.INK_SOFT, Tok.IVORY)
	# Chips: toggle buttons that turn gold when selected.
	t.set_type_variation("Chip", "Button")
	t.set_font_size("font_size", "Chip", 34)
	t.set_stylebox("normal", "Chip", _box(Tok.INK_SOFT, Tok.INK_DEEP, 6, 8, 12, 22))
	t.set_stylebox("hover", "Chip", _box(Tok.INK_SOFT.lightened(0.08), Tok.INK_DEEP, 6, 8, 12, 22))
	t.set_stylebox("pressed", "Chip", _box(Tok.GOLD, Tok.GOLD.darkened(0.38), 6, 8, 12, 22))
	t.set_stylebox("hover_pressed", "Chip", _box(Tok.GOLD, Tok.GOLD.darkened(0.38), 6, 8, 12, 22))
	t.set_stylebox("focus", "Chip", StyleBoxEmpty.new())
	t.set_color("font_color", "Chip", Tok.IVORY)
	t.set_color("font_hover_color", "Chip", Tok.IVORY)
	t.set_color("font_pressed_color", "Chip", Tok.INK)
	t.set_color("font_hover_pressed_color", "Chip", Tok.INK)
	var panel := _box(Tok.INK_SOFT, Tok.INK_DEEP, 8, 24, 24, Tok.R_BIG)
	t.set_stylebox("panel", "PanelContainer", panel)
	return t
