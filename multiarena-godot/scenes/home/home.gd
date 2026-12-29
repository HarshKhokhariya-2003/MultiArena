extends ArenaScreen
## Game-first hub: brand, a rotating featured-game card and the main routes.

var _hero: HeroCard

func _ready() -> void:
	build_base(true)
	var col := VBoxContainer.new()
	col.set_anchors_preset(Control.PRESET_FULL_RECT)
	col.add_theme_constant_override("separation", 28)
	content.add_child(col)

	var brand := BrandBar.new()
	brand.custom_minimum_size = Vector2(0, 340)
	col.add_child(brand)

	_hero = HeroCard.new()
	_hero.custom_minimum_size = Vector2(0, 640)
	_hero.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_hero.chosen.connect(func(id: String) -> void: Router.go("res://scenes/setup/setup.tscn", {"game": id}))
	col.add_child(_hero)

	var one := make_button("ONE PLAYER", "ButtonGold", 170)
	one.pressed.connect(func() -> void: Router.go("res://scenes/collection/collection.tscn", {"mode": "ai"}))
	col.add_child(one)
	var two := make_button("TWO PLAYERS", "ButtonBlue", 170)
	two.pressed.connect(func() -> void: Router.go("res://scenes/collection/collection.tscn", {"mode": "local"}))
	col.add_child(two)

	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 24)
	col.add_child(row)
	var quick := make_button("QUICK PLAY", "ButtonGreen", 140)
	quick.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	quick.add_theme_font_size_override("font_size", 40)
	quick.pressed.connect(_quick_play)
	row.add_child(quick)
	var coll := make_button("ALL GAMES", "ButtonPurple", 140)
	coll.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	coll.add_theme_font_size_override("font_size", 40)
	coll.pressed.connect(func() -> void: Router.go("res://scenes/collection/collection.tscn", {"mode": Save.data["last_match"]["mode"]}))
	row.add_child(coll)

	var bottom := HBoxContainer.new()
	bottom.alignment = BoxContainer.ALIGNMENT_CENTER
	bottom.add_theme_constant_override("separation", 36)
	bottom.custom_minimum_size = Vector2(0, 150)
	col.add_child(bottom)
	var fav := IconButton.new("heart")
	fav.pressed.connect(func() -> void: Router.go("res://scenes/collection/collection.tscn", {"mode": Save.data["last_match"]["mode"], "favorites": true}))
	bottom.add_child(fav)
	var snd := IconButton.new("sound")
	snd.on = bool(Save.setting("sound"))
	snd.pressed.connect(func() -> void:
		snd.on = not snd.on
		Save.set_setting("sound", snd.on)
		snd.queue_redraw())
	bottom.add_child(snd)
	var me := IconButton.new("person")
	me.pressed.connect(func() -> void: Router.go("res://scenes/profile/profile.tscn"))
	bottom.add_child(me)
	var gear := IconButton.new("gear")
	gear.pressed.connect(func() -> void: Router.go("res://scenes/settings/settings.tscn"))
	bottom.add_child(gear)

func _quick_play() -> void:
	var ready := Games.ready_games()
	if ready.is_empty():
		_hero.flash_note("No game has been rebuilt in Godot yet")
		return
	var g: Dictionary = ready[randi() % ready.size()]
	Router.go("res://scenes/setup/setup.tscn", {"game": g["id"], "quick": true})

class BrandBar extends Control:
	func _draw() -> void:
		var c := Vector2(size.x * 0.5, 120.0)
		ArtLib.logo(self, c, 82.0)
		ArtLib.wordmark(self, Vector2(size.x * 0.5, 262.0), 96)

class HeroCard extends Control:
	signal chosen(id: String)
	var _index := 0
	var _off := 0.0
	var _note := ""
	var _timer: Timer
	var _order: Array[String] = ["pingPong", "spinnerBattle", "pool", "airHockey", "racingCars", "penaltyShootout", "chess", "miniGolf"]

	func _ready() -> void:
		mouse_filter = Control.MOUSE_FILTER_STOP
		_timer = Timer.new()
		_timer.wait_time = 3.4
		_timer.autostart = not bool(Save.setting("reduce_motion"))
		_timer.timeout.connect(_advance)
		add_child(_timer)

	func _advance() -> void:
		var t := create_tween()
		t.tween_property(self, "_off", size.x, 0.45).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN_OUT)
		await t.finished
		_index = (_index + 1) % _order.size()
		_off = 0.0
		queue_redraw()

	func flash_note(s: String) -> void:
		_note = s
		queue_redraw()
		await get_tree().create_timer(2.2).timeout
		_note = ""
		queue_redraw()

	func _gui_input(e: InputEvent) -> void:
		if e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT and not e.pressed:
			Save.haptic(15)
			chosen.emit(_order[_index])

	func _process(_d: float) -> void:
		if _off > 0.0:
			queue_redraw()

	func _slide(idx: int, x: float) -> void:
		var g: Dictionary = Games.by_id[_order[idx]]
		var r := Rect2(Vector2(x, 0), Vector2(size.x, size.y - 14))
		ArtLib.rr(self, Rect2(r.position + Vector2(0, 14), r.size), Tok.INK_DEEP, 48)
		ArtLib.rr(self, r, Tok.hex(g["bg"][0]), 48, Tok.INK_DEEP, 6)
		ArtLib.rr(self, Rect2(r.position + Vector2(16, 16), r.size - Vector2(32, 32)), Tok.hex(g["bg"][1]), 34)
		ArtLib.rr(self, Rect2(r.position + Vector2(16, 16), Vector2(r.size.x - 32, r.size.y * 0.4)), Color(1, 1, 1, 0.1), 34)
		ArtLib.game(self, g["id"], Rect2(r.position + Vector2(40, 20), Vector2(r.size.x - 80, r.size.y - 150)))
		var plate := Rect2(r.position + Vector2(40, r.size.y - 140), Vector2(r.size.x - 80, 100))
		ArtLib.rr(self, plate, Tok.INK_DEEP, 30)
		draw_string(Tok.FONT, plate.position + Vector2(0, 68), g["title"], HORIZONTAL_ALIGNMENT_CENTER, plate.size.x, 56, Tok.IVORY)

	func _draw() -> void:
		_slide(_index, -_off)
		if _off > 0.0:
			_slide((_index + 1) % _order.size(), size.x - _off)
		if _note != "":
			var f := 38
			var w := Tok.FONT.get_string_size(_note, HORIZONTAL_ALIGNMENT_LEFT, -1, f).x + 60
			var rb := Rect2(Vector2((size.x - w) * 0.5, size.y * 0.5 - 50), Vector2(w, 100))
			ArtLib.rr(self, rb, Tok.INK_DEEP, 30, Tok.GOLD, 4)
			draw_string(Tok.FONT, rb.position + Vector2(0, 64), _note, HORIZONTAL_ALIGNMENT_CENTER, rb.size.x, f, Tok.IVORY)
