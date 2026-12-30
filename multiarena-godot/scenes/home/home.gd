extends ArenaScreen
## Arcade hub: compact brand header, a fanned showcase of illustrated games, and the main routes.

var _hero: Showcase

func _ready() -> void:
	build_base(true)
	var col := VBoxContainer.new()
	col.set_anchors_preset(Control.PRESET_FULL_RECT)
	col.add_theme_constant_override("separation", 26)
	content.add_child(col)

	col.add_child(_header())

	_hero = Showcase.new()
	_hero.custom_minimum_size = Vector2(0, 700)
	_hero.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_hero.chosen.connect(func(id: String) -> void: Router.go("res://scenes/setup/setup.tscn", {"game": id}))
	col.add_child(_hero)

	col.add_child(_recent_row())

	var row1 := HBoxContainer.new()
	row1.add_theme_constant_override("separation", 22)
	col.add_child(row1)
	var one := make_button("ONE PLAYER", "ButtonGold", 168)
	one.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	one.pressed.connect(func() -> void: Router.go("res://scenes/collection/collection.tscn", {"mode": "ai"}))
	row1.add_child(one)
	var two := make_button("TWO PLAYERS", "ButtonBlue", 168)
	two.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	two.pressed.connect(func() -> void: Router.go("res://scenes/collection/collection.tscn", {"mode": "local"}))
	row1.add_child(two)

	var row2 := HBoxContainer.new()
	row2.add_theme_constant_override("separation", 22)
	col.add_child(row2)
	var quick := make_button("QUICK PLAY", "ButtonGreen", 130)
	quick.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	quick.add_theme_font_size_override("font_size", 44)
	quick.pressed.connect(_quick_play)
	row2.add_child(quick)
	var coll := make_button("ALL GAMES", "ButtonGhost", 130)
	coll.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	coll.add_theme_font_size_override("font_size", 38)
	coll.pressed.connect(func() -> void: Router.go("res://scenes/collection/collection.tscn", {"mode": Save.data["last_match"]["mode"]}))
	row2.add_child(coll)

func _recent_row() -> Control:
	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 10)
	var ids: Array = []
	for id in Save.data["recent"]:
		if Games.by_id.has(id) and ids.size() < 4:
			ids.append(id)
	var heading := "PLAY AGAIN"
	if ids.is_empty():
		ids = ["spinnerBattle", "chess", "airHockey", "miniGolf"]
		heading = "POPULAR"
	var l := Label.new()
	l.text = heading
	l.theme_type_variation = "Caption"
	l.add_theme_font_override("font", Tok.FONT_BOLD)
	l.add_theme_font_size_override("font_size", 30)
	l.add_theme_color_override("font_color", Tok.GOLD)
	box.add_child(l)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 16)
	box.add_child(row)
	for id in ids:
		row.add_child(MiniCard.new().setup(id))
	return box

class MiniCard extends Control:
	var gid := ""
	func setup(id: String) -> MiniCard:
		gid = id
		custom_minimum_size = Vector2(0, 210)
		size_flags_horizontal = Control.SIZE_EXPAND_FILL
		mouse_filter = Control.MOUSE_FILTER_STOP
		var c := ThumbCard.new().setup(id, 24.0)
		c.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		add_child(c)
		var pl := _Plate.new()
		pl.gid = id
		pl.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		pl.mouse_filter = Control.MOUSE_FILTER_IGNORE
		add_child(pl)
		return self
	class _Plate extends Control:
		var gid := ""
		func _draw() -> void:
			var t: String = Games.by_id[gid]["title"]
			var plate := Rect2(Vector2(8, size.y - 54), Vector2(size.x - 16, 46))
			ArtLib.rr(self, plate, Color(Tok.INK_DEEP, 0.8), 14)
			draw_string(Tok.FONT_BOLD, plate.position + Vector2(0, 34), t, HORIZONTAL_ALIGNMENT_CENTER, plate.size.x, 30, Tok.IVORY)
	func _gui_input(e: InputEvent) -> void:
		if e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT and not e.pressed:
			Save.haptic(15)
			Router.go("res://scenes/setup/setup.tscn", {"game": gid})

func _header() -> Control:
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 18)
	h.custom_minimum_size = Vector2(0, 124)
	var sym := TextureRect.new()
	sym.texture = load("res://assets/brand/logo_symbol.png")
	sym.custom_minimum_size = Vector2(112, 112)
	sym.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	sym.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	sym.pivot_offset = Vector2(56, 56)
	h.add_child(sym)
	var wm := TextureRect.new()
	wm.texture = load("res://assets/brand/wordmark.png")
	wm.custom_minimum_size = Vector2(340, 112)
	wm.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	wm.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	h.add_child(wm)
	var sp := Control.new()
	sp.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	h.add_child(sp)
	var snd := IconButton.new("sound")
	snd.custom_minimum_size = Vector2(96, 96)
	snd.on = bool(Save.setting("sound"))
	snd.pressed.connect(func() -> void:
		snd.on = not snd.on
		Save.set_setting("sound", snd.on)
		snd.queue_redraw())
	var fav := IconButton.new("heart")
	fav.custom_minimum_size = Vector2(96, 96)
	fav.pressed.connect(func() -> void: Router.go("res://scenes/collection/collection.tscn", {"mode": Save.data["last_match"]["mode"], "favorites": true}))
	var me := IconButton.new("person")
	me.custom_minimum_size = Vector2(96, 96)
	me.pressed.connect(func() -> void: Router.go("res://scenes/profile/profile.tscn"))
	var gear := IconButton.new("gear")
	gear.custom_minimum_size = Vector2(96, 96)
	gear.pressed.connect(func() -> void: Router.go("res://scenes/settings/settings.tscn"))
	for b in [snd, fav, me, gear]:
		h.add_child(b)
	if not bool(Save.setting("reduce_motion")):
		var tw := sym.create_tween().set_loops()
		tw.tween_interval(4.5)      # a short pulse now and then (a constant animation keeps the GPU drawing every frame)
		tw.tween_property(sym, "scale", Vector2(1.08, 1.08), 0.35).set_trans(Tween.TRANS_SINE)
		tw.tween_property(sym, "scale", Vector2.ONE, 0.45).set_trans(Tween.TRANS_SINE)
	return h

func _quick_play() -> void:
	var ready := Games.ready_games()
	if ready.is_empty():
		_hero.flash_note("No game has been rebuilt in Godot yet")
		return
	var g: Dictionary = ready[randi() % ready.size()]
	Router.go("res://scenes/setup/setup.tscn", {"game": g["id"], "quick": true})

## Three fanned thumbnails (left / centre / right) that rotate through a curated order of games.
class Showcase extends Control:
	signal chosen(id: String)
	const CARD := Vector2(680, 520)
	var _order: Array[String] = ["pool", "pingPong", "racingCars", "chess", "sumoBattle", "miniGolf", "airHockey", "basketball"]
	var _i := 0
	var _cards: Array[ThumbCard] = []   # [left, centre, right]
	var _timer: Timer
	var _busy := false
	var _note := ""

	func _ready() -> void:
		mouse_filter = Control.MOUSE_FILTER_STOP
		for k in 3:
			var c := ThumbCard.new().setup(_order[(_i + k - 1 + _order.size()) % _order.size()], 34.0)
			c.size = CARD
			c.custom_minimum_size = CARD
			c.pivot_offset = CARD * 0.5
			add_child(c)
			_cards.append(c)
		resized.connect(func() -> void: _place(false))
		_place(false)
		_timer = Timer.new()
		_timer.wait_time = 3.6
		_timer.autostart = not bool(Save.setting("reduce_motion"))
		_timer.timeout.connect(func() -> void: _advance(1))
		add_child(_timer)

	func _slot(k: int) -> Dictionary:
		var cx := size.x * 0.5
		match k:
			0: return {"pos": Vector2(cx - size.x * 0.31, size.y * 0.40 + 30), "scale": 0.72, "rot": -0.17, "z": 0, "mod": Color(0.62, 0.66, 0.74)}
			2: return {"pos": Vector2(cx + size.x * 0.31, size.y * 0.40 + 30), "scale": 0.72, "rot": 0.17, "z": 0, "mod": Color(0.62, 0.66, 0.74)}
		return {"pos": Vector2(cx, size.y * 0.40), "scale": 1.0, "rot": 0.0, "z": 2, "mod": Color.WHITE}

	func _place(animate: bool) -> void:
		for k in 3:
			var d := _slot(k)
			var c := _cards[k]
			c.z_index = d["z"]
			if animate:
				var tw := c.create_tween().set_parallel(true).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
				tw.tween_property(c, "position", d["pos"] - CARD * 0.5, 0.42)
				tw.tween_property(c, "scale", Vector2.ONE * d["scale"], 0.42)
				tw.tween_property(c, "rotation", d["rot"], 0.42)
				tw.tween_property(c, "modulate", d["mod"], 0.42)
			else:
				c.position = d["pos"] - CARD * 0.5
				c.scale = Vector2.ONE * d["scale"]
				c.rotation = d["rot"]
				c.modulate = d["mod"]
		queue_redraw()

	## dir = +1: right card comes to the centre; -1: left card does.
	func _advance(dir: int) -> void:
		if _busy:
			return
		_busy = true
		_i = (_i + dir + _order.size()) % _order.size()
		if dir > 0:
			var gone := _cards[0]                       # left card jumps to the far right with the next game
			_cards = [_cards[1], _cards[2], gone]
			gone.set_game(_order[(_i + 1) % _order.size()])
		else:
			var gone2 := _cards[2]
			_cards = [gone2, _cards[0], _cards[1]]
			gone2.set_game(_order[(_i - 1 + _order.size()) % _order.size()])
		var fresh := _cards[2] if dir > 0 else _cards[0]
		fresh.modulate.a = 0.0
		fresh.position = _slot(2 if dir > 0 else 0)["pos"] - CARD * 0.5
		fresh.rotation = _slot(2 if dir > 0 else 0)["rot"]
		fresh.scale = Vector2.ONE * 0.72
		_place(true)
		fresh.create_tween().tween_property(fresh, "modulate:a", 1.0, 0.3)
		await get_tree().create_timer(0.45).timeout
		_busy = false

	func flash_note(s: String) -> void:
		_note = s
		queue_redraw()
		await get_tree().create_timer(2.2).timeout
		_note = ""
		queue_redraw()

	func _gui_input(e: InputEvent) -> void:
		if e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT and not e.pressed:
			Save.haptic(15)
			for k in [1, 0, 2]:
				var c := _cards[k]
				if Rect2(Vector2.ZERO, CARD).has_point(c.get_transform().affine_inverse() * e.position):
					if k == 1:
						chosen.emit(_order[_i])
					else:
						_advance(-1 if k == 0 else 1)
					return

	func _draw() -> void:
		var g: Dictionary = Games.by_id[_order[_i]]
		var cx := size.x * 0.5
		var ty := size.y * 0.40 + CARD.y * 0.5 + 118.0
		draw_string(Tok.FONT, Vector2(0, ty), g["title"].to_upper(), HORIZONTAL_ALIGNMENT_CENTER, size.x, 96, Tok.IVORY)
		draw_string(Tok.BODY, Vector2(0, ty + 54), "%s  ·  TAP TO PLAY" % str(g["category"]).to_upper(), HORIZONTAL_ALIGNMENT_CENTER, size.x, 28, Tok.GOLD)
		for k in _order.size():
			var on := k == _i
			draw_circle(Vector2(cx + (k - (_order.size() - 1) * 0.5) * 34.0, ty + 100.0), 7.0 if on else 5.0, Tok.GOLD if on else Color(Tok.IVORY, 0.25))
		if _note != "":
			var f := 38
			var w := Tok.BODY.get_string_size(_note, HORIZONTAL_ALIGNMENT_LEFT, -1, f).x + 60
			var rb := Rect2(Vector2((size.x - w) * 0.5, size.y * 0.4), Vector2(w, 100))
			ArtLib.rr(self, rb, Tok.INK_DEEP, 30, Tok.GOLD, 3)
			draw_string(Tok.BODY, rb.position + Vector2(0, 64), _note, HORIZONTAL_ALIGNMENT_CENTER, rb.size.x, f, Tok.IVORY)
