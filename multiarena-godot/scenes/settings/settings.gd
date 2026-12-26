extends ArenaScreen
## Sound, music, haptics, graphics quality and reduced motion. Quality never changes rules or physics.

func _ready() -> void:
	build_base()
	var col := VBoxContainer.new()
	col.set_anchors_preset(Control.PRESET_FULL_RECT)
	col.add_theme_constant_override("separation", 28)
	content.add_child(col)
	var top := HBoxContainer.new()
	top.add_theme_constant_override("separation", 24)
	col.add_child(top)
	var back := IconButton.new("back")
	back.pressed.connect(func() -> void: Router.go("res://scenes/home/home.tscn"))
	top.add_child(back)
	var title := Label.new()
	title.text = "SETTINGS"
	title.add_theme_font_size_override("font_size", 84)
	title.add_theme_constant_override("outline_size", 14)
	title.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	top.add_child(title)

	for item in [["sound", "Sound effects"], ["music", "Music"], ["haptics", "Vibration"], ["reduce_motion", "Reduce motion"]]:
		col.add_child(_toggle_row(item[0], item[1]))

	var q := PanelContainer.new()
	col.add_child(q)
	var qv := VBoxContainer.new()
	qv.add_theme_constant_override("separation", 18)
	q.add_child(qv)
	var ql := Label.new()
	ql.text = "Graphics quality"
	qv.add_child(ql)
	var qr := HBoxContainer.new()
	qr.add_theme_constant_override("separation", 14)
	qv.add_child(qr)
	var btns: Dictionary = {}
	for k in ["low", "medium", "high"]:
		var b := Button.new()
		b.theme_type_variation = "Chip"
		b.toggle_mode = true
		b.text = k.capitalize()
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b.custom_minimum_size = Vector2(0, 100)
		b.add_theme_font_size_override("font_size", 40)
		b.button_pressed = Save.setting("quality") == k
		var key: String = k
		b.pressed.connect(func() -> void:
			Save.set_setting("quality", key)
			for kk in btns: (btns[kk] as Button).button_pressed = kk == key)
		qr.add_child(b)
		btns[k] = b
	if OS.is_debug_build():
		var dev := make_button("DEV: ENGINE HARNESS", "ButtonGhost", 110)
		dev.add_theme_font_size_override("font_size", 36)
		dev.pressed.connect(func() -> void: Router.go("res://games/_harness/harness_game.tscn", {"game": "harness", "mode": "local"}))
		col.add_child(dev)
	var note := Label.new()
	note.text = "Quality only changes effects. Rules, physics, AI and timing never change."
	note.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	note.add_theme_font_size_override("font_size", 30)
	note.add_theme_color_override("font_color", Tok.MUTED)
	col.add_child(note)

func _toggle_row(key: String, text: String) -> Control:
	var p := PanelContainer.new()
	var h := HBoxContainer.new()
	p.add_child(h)
	var l := Label.new()
	l.text = text
	l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	h.add_child(l)
	var b := Button.new()
	b.toggle_mode = true
	b.custom_minimum_size = Vector2(220, 100)
	b.button_pressed = bool(Save.setting(key))
	var set_look := func() -> void:
		b.text = "ON" if b.button_pressed else "OFF"
		b.theme_type_variation = "ButtonGreen" if b.button_pressed else "ButtonGhost"
	set_look.call()
	b.toggled.connect(func(on: bool) -> void:
		Save.set_setting(key, on)
		set_look.call()
		if key == "haptics" and on: Input.vibrate_handheld(40))
	h.add_child(b)
	return p
