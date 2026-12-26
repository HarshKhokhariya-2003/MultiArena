class_name PauseOverlay
extends Control
## Pause sheet: Resume, Restart, sound and vibration switches, Exit.

signal resume_pressed
signal restart_pressed
signal exit_pressed

func _init() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	theme = ArenaTheme.get_theme()
	mouse_filter = Control.MOUSE_FILTER_STOP
	visible = false

func _ready() -> void:
	var dim := ColorRect.new()
	dim.color = Color(Tok.INK_DEEP, 0.82)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(dim)
	var panel := PanelContainer.new()
	panel.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
	panel.custom_minimum_size = Vector2(820, 0)
	panel.grow_horizontal = Control.GROW_DIRECTION_BOTH
	panel.grow_vertical = Control.GROW_DIRECTION_BOTH
	add_child(panel)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 24)
	panel.add_child(v)
	var t := Label.new()
	t.text = "PAUSED"
	t.add_theme_font_size_override("font_size", 90)
	t.add_theme_constant_override("outline_size", 14)
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(t)
	v.add_child(_btn("RESUME", "ButtonGold", func() -> void: resume_pressed.emit()))
	v.add_child(_btn("RESTART", "ButtonBlue", func() -> void: restart_pressed.emit()))
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 20)
	v.add_child(row)
	row.add_child(_toggle("Sound", "sound"))
	row.add_child(_toggle("Vibration", "haptics"))
	v.add_child(_btn("EXIT", "ButtonRed", func() -> void: exit_pressed.emit()))

func _btn(text: String, variation: String, cb: Callable) -> Button:
	var b := Button.new()
	b.text = text
	b.theme_type_variation = variation
	b.custom_minimum_size = Vector2(0, 130)
	b.pressed.connect(cb)
	return b

func _toggle(label: String, key: String) -> Button:
	var b := Button.new()
	b.toggle_mode = true
	b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b.custom_minimum_size = Vector2(0, 110)
	b.add_theme_font_size_override("font_size", 38)
	b.button_pressed = bool(Save.setting(key))
	var look := func() -> void:
		b.text = "%s %s" % [label, "ON" if b.button_pressed else "OFF"]
		b.theme_type_variation = "ButtonGreen" if b.button_pressed else "ButtonGhost"
	look.call()
	b.toggled.connect(func(on: bool) -> void:
		Save.set_setting(key, on)
		look.call())
	return b
