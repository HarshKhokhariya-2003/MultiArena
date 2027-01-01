class_name ArenaTheme
extends RefCounted
## Builds the shared Theme. tools/build_theme.gd saves it to resources/themes/arena_theme.tres.

const THEME_PATH := "res://resources/themes/arena_theme.tres"
static var _t: Theme

static func get_theme() -> Theme:
	if _t == null:
		_t = build()
	return _t

static func _box(bg: Color, edge: Color, edge_bottom: int, top: int, bottom: int, radius: int = 26, side: int = 36) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = bg
	s.set_corner_radius_all(radius)
	s.border_color = edge
	s.border_width_bottom = edge_bottom
	s.content_margin_left = side
	s.content_margin_right = side
	s.content_margin_top = top
	s.content_margin_bottom = bottom
	s.anti_aliasing = true
	s.shadow_color = Color(0, 0, 0, 0.28)
	s.shadow_size = 10
	s.shadow_offset = Vector2(0, 6)
	return s

static func _chamfer(face: Color, is_pressed: bool, is_disabled: bool, top: int, bottom: int, side: int = 44) -> ChamferBox:
	var b := ChamferBox.make(face, is_pressed, is_disabled)
	# the slab sits under the face, so the bottom margin must leave room for it (10 px) and pressed buttons sink by the same amount
	b.content_margin_left = side
	b.content_margin_right = side
	b.content_margin_top = top
	b.content_margin_bottom = bottom
	return b

static func _variant(t: Theme, name: String, face: Color, text: Color, font: Font = Tok.FONT) -> void:
	t.set_type_variation(name, "Button")
	t.set_font("font", name, font)
	t.set_stylebox("normal", name, _chamfer(face, false, false, 14, 24))
	t.set_stylebox("hover", name, _chamfer(face.lightened(0.04), false, false, 14, 24))
	t.set_stylebox("pressed", name, _chamfer(face, true, false, 20, 18))
	t.set_stylebox("focus", name, StyleBoxEmpty.new())
	t.set_stylebox("disabled", name, _chamfer(face, false, true, 14, 24))
	for c in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color"]:
		t.set_color(c, name, text)
	t.set_color("font_disabled_color", name, Tok.IVORY.darkened(0.4))
	t.set_constant("outline_size", name, 0)

static func build() -> Theme:
	var t := Theme.new()
	t.default_font = Tok.FONT
	t.default_font_size = 40
	t.set_color("font_color", "Label", Tok.IVORY)
	t.set_font_size("font_size", "Label", 40)
	# body copy: Manrope, no outline, calm
	t.set_type_variation("Body", "Label")
	t.set_font("font", "Body", Tok.BODY)
	t.set_font_size("font_size", "Body", 34)
	t.set_color("font_color", "Body", Tok.IVORY)
	t.set_type_variation("Caption", "Label")
	t.set_font("font", "Caption", Tok.BODY_REG)
	t.set_font_size("font_size", "Caption", 28)
	t.set_color("font_color", "Caption", Tok.MUTED)
	t.set_font("font", "Button", Tok.FONT)
	t.set_font_size("font_size", "Button", 52)
	_variant(t, "ButtonGold", Tok.GOLD, Tok.INK)
	_variant(t, "ButtonRed", Tok.RED, Tok.INK_DEEP)
	_variant(t, "ButtonBlue", Tok.BLUE, Tok.INK_DEEP)
	_variant(t, "ButtonGreen", Tok.GREEN, Tok.INK_DEEP)
	_variant(t, "ButtonPurple", Tok.PURPLE, Tok.INK_DEEP)
	_variant(t, "ButtonGhost", Tok.INK_SOFT, Tok.IVORY, Tok.BODY)
	# Chips: pill toggles that fill gold when selected.
	t.set_type_variation("Chip", "Button")
	t.set_font("font", "Chip", Tok.FONT_BOLD)
	t.set_font_size("font_size", "Chip", 38)
	var chip := _box(Tok.INK_SOFT, Color(Tok.IVORY, 0.12), 2, 6, 8, 40, 34)
	chip.shadow_size = 0
	chip.border_width_left = 2
	chip.border_width_right = 2
	chip.border_width_top = 2
	var chip_on := _box(Tok.GOLD, Tok.GOLD.darkened(0.3), 4, 6, 8, 40, 34)
	chip_on.shadow_size = 0
	t.set_stylebox("normal", "Chip", chip)
	t.set_stylebox("hover", "Chip", chip)
	t.set_stylebox("pressed", "Chip", chip_on)
	t.set_stylebox("hover_pressed", "Chip", chip_on)
	t.set_stylebox("focus", "Chip", StyleBoxEmpty.new())
	t.set_color("font_color", "Chip", Tok.IVORY)
	t.set_color("font_hover_color", "Chip", Tok.IVORY)
	t.set_color("font_pressed_color", "Chip", Tok.INK)
	t.set_color("font_hover_pressed_color", "Chip", Tok.INK)
	# Segmented selector: a dark track holding pills; the picked pill fills gold.
	t.set_type_variation("Seg", "Button")
	t.set_font("font", "Seg", Tok.FONT_BOLD)
	t.set_font_size("font_size", "Seg", 44)
	var seg := _box(Color(0, 0, 0, 0), Color(0, 0, 0, 0), 0, 12, 12, 24, 20)
	seg.shadow_size = 0
	var seg_on := _box(Tok.GOLD, Tok.GOLD.darkened(0.3), 5, 12, 12, 24, 20)
	seg_on.shadow_size = 0
	t.set_stylebox("normal", "Seg", seg)
	t.set_stylebox("hover", "Seg", seg)
	t.set_stylebox("pressed", "Seg", seg_on)
	t.set_stylebox("hover_pressed", "Seg", seg_on)
	t.set_stylebox("focus", "Seg", StyleBoxEmpty.new())
	t.set_color("font_color", "Seg", Tok.MUTED)
	t.set_color("font_hover_color", "Seg", Tok.MUTED)
	t.set_color("font_pressed_color", "Seg", Tok.INK)
	t.set_color("font_hover_pressed_color", "Seg", Tok.INK)
	var track := _box(Color(Tok.INK_DEEP, 0.7), Color(Tok.IVORY, 0.08), 2, 8, 8, 34, 8)
	track.shadow_size = 0
	track.set_border_width_all(2)
	t.set_type_variation("Track", "PanelContainer")
	t.set_stylebox("panel", "Track", track)
	# Option row: label on the left (child Label), current value right-aligned in gold.
	t.set_type_variation("Row", "Button")
	t.set_font("font", "Row", Tok.BODY)
	t.set_font_size("font_size", "Row", 32)
	var row := _box(Color(Tok.INK_SOFT, 0.85), Color(Tok.IVORY, 0.06), 2, 10, 10, 22, 28)
	row.shadow_size = 0
	var row_p := _box(Tok.SLATE_HI, Color(Tok.IVORY, 0.1), 2, 10, 10, 22, 28)
	row_p.shadow_size = 0
	t.set_stylebox("normal", "Row", row)
	t.set_stylebox("hover", "Row", row)
	t.set_stylebox("pressed", "Row", row_p)
	t.set_stylebox("focus", "Row", StyleBoxEmpty.new())
	for c in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color"]:
		t.set_color(c, "Row", Tok.GOLD)
	# scroll bars are never shown: content scrolls by finger drag (TouchScroll)
	for sb in ["VScrollBar", "HScrollBar"]:
		for part in ["scroll", "scroll_focus", "grabber", "grabber_highlight", "grabber_pressed"]:
			t.set_stylebox(part, sb, StyleBoxEmpty.new())
	var panel := _box(Tok.INK_SOFT, Color(Tok.IVORY, 0.08), 2, 28, 28, Tok.R_MED, 32)
	panel.shadow_size = 14
	t.set_stylebox("panel", "PanelContainer", panel)
	return t
