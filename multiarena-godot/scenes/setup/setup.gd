extends ArenaScreen
## Game details + match setup: mode, difficulty, start. Remembers the last valid configuration.

var _id := ""
var _g: Dictionary
var _mode := "ai"
var _diff := "medium"
var _diff_row: HBoxContainer
var _start: Button
var _mode_btns: Dictionary = {}
var _diff_btns: Dictionary = {}

func _ready() -> void:
	_id = str(Router.args.get("game", "pingPong"))
	_g = Games.by_id.get(_id, Games.all[0])
	_mode = str(Router.args.get("mode", Save.data["last_match"]["mode"]))
	_diff = str(Save.data["last_match"]["difficulty"])
	build_base()
	var col := VBoxContainer.new()
	col.set_anchors_preset(Control.PRESET_FULL_RECT)
	col.add_theme_constant_override("separation", 26)
	content.add_child(col)

	var top := HBoxContainer.new()
	col.add_child(top)
	var back := IconButton.new("back")
	back.pressed.connect(func() -> void: Router.go("res://scenes/collection/collection.tscn", {"mode": _mode}))
	top.add_child(back)

	var banner := Banner.new()
	banner.game = _g
	banner.custom_minimum_size = Vector2(0, 600)
	col.add_child(banner)

	var info := Label.new()
	info.text = _g["short"]
	info.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	info.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	info.add_theme_font_size_override("font_size", 42)
	col.add_child(info)

	var modes := HBoxContainer.new()
	modes.add_theme_constant_override("separation", 20)
	col.add_child(modes)
	for m in [["ai", "ONE PLAYER", "ButtonRed"], ["local", "TWO PLAYERS", "ButtonBlue"]]:
		var b := Button.new()
		b.text = m[1]
		b.theme_type_variation = m[2]
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b.custom_minimum_size = Vector2(0, 130)
		b.add_theme_font_size_override("font_size", 40)
		var key: String = m[0]
		b.pressed.connect(func() -> void: _set_mode(key))
		modes.add_child(b)
		_mode_btns[key] = b

	_diff_row = HBoxContainer.new()
	_diff_row.add_theme_constant_override("separation", 16)
	col.add_child(_diff_row)
	for d in ["easy", "medium", "hard"]:
		var b := Button.new()
		b.theme_type_variation = "Chip"
		b.toggle_mode = true
		b.text = d.capitalize()
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b.custom_minimum_size = Vector2(0, 100)
		b.add_theme_font_size_override("font_size", 40)
		var key2: String = d
		b.pressed.connect(func() -> void: _set_diff(key2))
		_diff_row.add_child(b)
		_diff_btns[d] = b

	var how := PanelContainer.new()
	how.size_flags_vertical = Control.SIZE_EXPAND_FILL
	col.add_child(how)
	var hv := VBoxContainer.new()
	hv.add_theme_constant_override("separation", 12)
	how.add_child(hv)
	var hl := Label.new()
	hl.text = "HOW TO PLAY"
	hl.add_theme_color_override("font_color", Tok.GOLD)
	hv.add_child(hl)
	var n := 1
	for line in _g.get("how", []):
		var t := Label.new()
		t.text = "%d  %s" % [n, line]
		t.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		t.add_theme_font_size_override("font_size", 32)
		hv.add_child(t)
		n += 1
	var wl := Label.new()
	wl.text = str(_g.get("win", ""))
	wl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	wl.add_theme_font_size_override("font_size", 30)
	wl.add_theme_color_override("font_color", Tok.MUTED)
	hv.add_child(wl)
	var status := Games.status(_g)
	_start = make_button("START", "ButtonGold", 180)
	if status != "ready":
		_start.disabled = true
		_start.text = "REBUILDING IN GODOT" if status == "rebuilding" else "COMING SOON"
		_start.add_theme_font_size_override("font_size", 44)
	_start.pressed.connect(_on_start)
	col.add_child(_start)
	_refresh()

func _set_mode(m: String) -> void:
	_mode = m
	_refresh()

func _set_diff(d: String) -> void:
	_diff = d
	_refresh()

func _refresh() -> void:
	for k in _mode_btns:
		var b: Button = _mode_btns[k]
		b.modulate = Color.WHITE if k == _mode else Color(1, 1, 1, 0.45)
	_diff_row.visible = _mode == "ai"
	for k in _diff_btns:
		(_diff_btns[k] as Button).button_pressed = k == _diff

func _on_start() -> void:
	Save.set_last_match(_mode, _diff)
	Save.add_recent(_id)
	var scene := str(_g.get("scene", ""))
	if scene == "":
		push_warning("No Godot game scene for %s yet" % _id)
		return
	Router.go(scene, {"game": _id, "mode": _mode, "difficulty": _diff, "points": 7, "rounds": 1})

class Banner extends Control:
	var game: Dictionary
	func _draw() -> void:
		var r := Rect2(Vector2.ZERO, size - Vector2(0, 14))
		ArtLib.rr(self, Rect2(Vector2(0, 14), r.size), Tok.INK_DEEP, 48)
		ArtLib.rr(self, r, Tok.hex(game["bg"][0]), 48, Tok.INK_DEEP, 6)
		ArtLib.rr(self, Rect2(r.position + Vector2(16, 16), r.size - Vector2(32, 32)), Tok.hex(game["bg"][1]), 34)
		ArtLib.rr(self, Rect2(r.position + Vector2(16, 16), Vector2(r.size.x - 32, r.size.y * 0.4)), Color(1, 1, 1, 0.1), 34)
		ArtLib.game(self, game["id"], Rect2(r.position + Vector2(40, 130), r.size - Vector2(80, 150)))
		var f := 78
		while Tok.FONT.get_string_size(game["title"], HORIZONTAL_ALIGNMENT_LEFT, -1, f).x > r.size.x - 80 and f > 40:
			f -= 4
		draw_string_outline(Tok.FONT, Vector2(0, 88), game["title"], HORIZONTAL_ALIGNMENT_CENTER, size.x, f, 16, Tok.INK_DEEP)
		draw_string(Tok.FONT, Vector2(0, 88), game["title"], HORIZONTAL_ALIGNMENT_CENTER, size.x, f, Tok.IVORY)
