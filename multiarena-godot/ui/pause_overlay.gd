class_name PauseOverlay
extends Control
## Pause sheet: Resume, Restart, sound/vibration switches, Exit. Restart and Exit ask for a second tap.

signal resume_pressed
signal restart_pressed
signal exit_pressed

var _panel: PanelContainer
var _armed: Dictionary = {}

func _init() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	theme = ArenaTheme.get_theme()
	mouse_filter = Control.MOUSE_FILTER_STOP
	visible = false

func _ready() -> void:
	var dim := ColorRect.new()
	dim.color = Color(Tok.INK_DEEP, 0.84)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(dim)
	_panel = PanelContainer.new()
	_panel.add_theme_stylebox_override("panel", _PanelBox.new())
	_panel.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
	_panel.custom_minimum_size = Vector2(800, 0)
	_panel.grow_horizontal = Control.GROW_DIRECTION_BOTH
	_panel.grow_vertical = Control.GROW_DIRECTION_BOTH
	add_child(_panel)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 22)
	_panel.add_child(v)
	var head := HBoxContainer.new()
	head.alignment = BoxContainer.ALIGNMENT_CENTER
	head.add_theme_constant_override("separation", 18)
	var sym := TextureRect.new()
	sym.texture = load("res://assets/brand/logo_symbol.png")
	sym.custom_minimum_size = Vector2(92, 92)
	sym.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	sym.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	head.add_child(sym)
	var t := Label.new()
	t.text = "PAUSED"
	t.add_theme_font_size_override("font_size", 96)
	head.add_child(t)
	v.add_child(head)
	var res := _btn("RESUME", "ButtonGold", 156, func() -> void: resume_pressed.emit())
	_icon(res, "resume", Tok.INK_DEEP)
	v.add_child(res)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 18)
	v.add_child(row)
	var rs := _confirm_btn("RESTART", "restart", func() -> void: restart_pressed.emit())
	var ex := _confirm_btn("EXIT", "exit", func() -> void: exit_pressed.emit())
	_icon(rs, "restart", Tok.GOLD, 48.0)
	_icon(ex, "home", Tok.GOLD, 48.0)
	rs.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	ex.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.add_child(rs)
	row.add_child(ex)
	v.add_child(_switch_row("Sound", "sound"))
	v.add_child(_switch_row("Vibration", "haptics"))
	visibility_changed.connect(_on_visible)

func _on_visible() -> void:
	_armed.clear()
	if not visible or _panel == null or bool(Save.setting("reduce_motion")):
		return
	_panel.pivot_offset = _panel.size * 0.5
	_panel.scale = Vector2(0.9, 0.9)
	_panel.modulate.a = 0.0
	var tw := create_tween().set_parallel(true).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	tw.tween_property(_panel, "scale", Vector2.ONE, 0.22)
	tw.tween_property(_panel, "modulate:a", 1.0, 0.14)

func _icon(b: Button, kind: String, col: Color, px: float = 60.0) -> void:
	var g := Glyph.Box.new(kind, col, px)
	g.set_anchors_preset(Control.PRESET_CENTER_LEFT)
	g.offset_left = 30.0
	g.offset_right = 30.0 + px
	g.offset_top = -px * 0.5 - 5.0
	g.offset_bottom = px * 0.5 - 5.0
	b.add_child(g)

## Chamfered sheet with a gold top hairline (a StyleBox, so PanelContainer sizes content normally).
class _PanelBox extends StyleBox:
	func _init() -> void:
		content_margin_left = 44.0
		content_margin_right = 44.0
		content_margin_top = 40.0
		content_margin_bottom = 40.0
	func _draw(ci: RID, r: Rect2) -> void:
		ChamferBox.make(Tok.INK_SOFT.darkened(0.42), false, false, 12.0, 40.0).draw(ci, r)
		RenderingServer.canvas_item_add_polyline(ci, PackedVector2Array([r.position + Vector2(60, 8), r.position + Vector2(r.size.x - 36, 8)]), PackedColorArray([Color(Tok.GOLD, 0.9)]), 5.0, true)

func _btn(text: String, variation: String, h: float, cb: Callable) -> Button:
	var b := Button.new()
	b.text = text
	b.theme_type_variation = variation
	b.custom_minimum_size = Vector2(0, h)
	b.pressed.connect(cb)
	return b

## Needs a second tap within 2 seconds; the first tap only arms it ("TAP AGAIN").
func _confirm_btn(text: String, key: String, cb: Callable) -> Button:
	var b := _btn(text, "ButtonGhost", 120, func() -> void: pass)
	b.add_theme_font_size_override("font_size", 40)
	for c in b.pressed.get_connections():
		b.pressed.disconnect(c["callable"])
	b.pressed.connect(func() -> void:
		if _armed.get(key, false):
			_armed[key] = false
			cb.call()
			return
		_armed[key] = true
		b.text = "TAP AGAIN"
		b.theme_type_variation = "ButtonRed"
		await get_tree().create_timer(2.0, true, false, true).timeout
		_armed[key] = false
		b.text = text
		b.theme_type_variation = "ButtonGhost")
	return b

func _switch_row(label: String, key: String) -> Control:
	var h := HBoxContainer.new()
	var l := Label.new()
	l.text = label
	l.theme_type_variation = "Body"
	l.add_theme_font_size_override("font_size", 36)
	l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	h.add_child(l)
	var sw := ToggleSwitch.new(bool(Save.setting(key)))
	sw.toggled.connect(func(on: bool) -> void: Save.set_setting(key, on))
	h.add_child(sw)
	return h
