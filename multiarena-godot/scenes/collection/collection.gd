extends ArenaScreen
## All 27 games in a two-column grid with category chips. Tap a tile for its setup screen.

var _mode := "ai"
var _cat := "all"
var _only_fav := false
var _grid: GridContainer
var _chips: Dictionary = {}

func _ready() -> void:
	_mode = str(Router.args.get("mode", Save.data["last_match"]["mode"]))
	_only_fav = bool(Router.args.get("favorites", false))
	build_base()
	var col := VBoxContainer.new()
	col.set_anchors_preset(Control.PRESET_FULL_RECT)
	col.add_theme_constant_override("separation", 24)
	content.add_child(col)

	var top := HBoxContainer.new()
	top.add_theme_constant_override("separation", 24)
	col.add_child(top)
	var back := IconButton.new("back")
	back.pressed.connect(func() -> void: Router.go("res://scenes/home/home.tscn"))
	top.add_child(back)
	var title := Label.new()
	title.text = "FAVORITES" if _only_fav else "GAMES"
	title.add_theme_font_size_override("font_size", 84)
	title.add_theme_constant_override("outline_size", 14)
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	title.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	top.add_child(title)
	var badge := Button.new()
	badge.theme_type_variation = "ButtonRed" if _mode == "ai" else "ButtonBlue"
	badge.text = "1 PLAYER" if _mode == "ai" else "2 PLAYERS"
	badge.add_theme_font_size_override("font_size", 32)
	badge.custom_minimum_size = Vector2(0, 100)
	badge.pressed.connect(func() -> void:
		_mode = "local" if _mode == "ai" else "ai"
		badge.theme_type_variation = "ButtonRed" if _mode == "ai" else "ButtonBlue"
		badge.text = "1 PLAYER" if _mode == "ai" else "2 PLAYERS")
	top.add_child(badge)

	var chip_scroll := ScrollContainer.new()
	chip_scroll.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	chip_scroll.custom_minimum_size = Vector2(0, 96)
	chip_scroll.get_h_scroll_bar().modulate.a = 0.0
	col.add_child(chip_scroll)
	TouchScroll.attach(chip_scroll)
	var chip_row := HBoxContainer.new()
	chip_row.add_theme_constant_override("separation", 16)
	chip_scroll.add_child(chip_row)
	var names: Array[String] = ["all", "recent"]
	names.append_array(Games.categories())
	for n in names:
		var b := Button.new()
		b.theme_type_variation = "Chip"
		b.toggle_mode = true
		b.text = n.capitalize()
		b.button_pressed = n == _cat
		b.pressed.connect(func() -> void: _set_cat(n))
		chip_row.add_child(b)
		_chips[n] = b

	var scroll := ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	col.add_child(scroll)
	_grid = GridContainer.new()
	_grid.columns = 2
	_grid.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_grid.add_theme_constant_override("h_separation", 28)
	_grid.add_theme_constant_override("v_separation", 28)
	scroll.add_child(_grid)
	_fill()

func _set_cat(n: String) -> void:
	_cat = n
	for k in _chips:
		(_chips[k] as Button).button_pressed = k == n
	_fill()

func _fill() -> void:
	for c in _grid.get_children():
		c.queue_free()
	var list: Array = Games.all
	if _cat == "recent":
		list = []
		for id in Save.data["recent"]:
			if Games.by_id.has(id):
				list.append(Games.by_id[id])
		if list.is_empty():
			var l := Label.new()
			l.text = "Games you play show up here."
			l.add_theme_color_override("font_color", Tok.MUTED)
			l.add_theme_font_size_override("font_size", 40)
			_grid.add_child(l)
	for g in list:
		if _cat != "all" and _cat != "recent" and g["category"] != _cat:
			continue
		if _only_fav and not Save.is_favorite(g["id"]):
			continue
		var t := GameTile.new().setup(g)
		t.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		t.chosen.connect(func(id: String) -> void: Router.go("res://scenes/setup/setup.tscn", {"game": id, "mode": _mode}))
		_grid.add_child(t)
