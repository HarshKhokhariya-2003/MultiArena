extends ArenaScreen
## Arcade hub: compact brand header, a fanned showcase of illustrated games, and the main routes.

var _hero: Showcase

func _ready() -> void:
	build_base(true)
	var col := VBoxContainer.new()
	col.set_anchors_preset(Control.PRESET_FULL_RECT)
	col.add_theme_constant_override("separation", 22)
	content.add_child(col)

	col.add_child(_header())

	_hero = Showcase.new()
	_hero.custom_minimum_size = Vector2(0, 880)
	_hero.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_hero.chosen.connect(func(id: String) -> void: Router.go("res://scenes/setup/setup.tscn", {"game": id}))
	col.add_child(_hero)

	col.add_child(_category_strip())
	col.add_child(_recent_row())

	var row1 := HBoxContainer.new()
	row1.add_theme_constant_override("separation", 22)
	col.add_child(row1)
	var one := make_button("ONE PLAYER", "ButtonGold", 190)
	_glyph_in(one, "person", Tok.GOLD)
	one.add_theme_font_size_override("font_size", 56)
	one.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	one.pressed.connect(func() -> void: Router.go("res://scenes/collection/collection.tscn", {"mode": "ai"}))
	row1.add_child(one)
	var two := make_button("TWO PLAYERS", "ButtonBlue", 190)
	_glyph_in(two, "people", Tok.BLUE)
	two.add_theme_font_size_override("font_size", 56)
	two.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	two.pressed.connect(func() -> void: Router.go("res://scenes/collection/collection.tscn", {"mode": "local"}))
	row1.add_child(two)

	var row2 := HBoxContainer.new()
	row2.add_theme_constant_override("separation", 22)
	col.add_child(row2)
	var quick := make_button("QUICK PLAY", "ButtonGreen", 140)
	_glyph_in(quick, "bolt", Tok.GREEN, 60.0)
	quick.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	quick.add_theme_font_size_override("font_size", 44)
	quick.pressed.connect(_quick_play)
	row2.add_child(quick)
	var coll := make_button("ALL GAMES", "ButtonGhost", 140)
	_glyph_in(coll, "grid", Tok.INK_SOFT, 60.0, Tok.GOLD)
	coll.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	coll.add_theme_font_size_override("font_size", 38)
	coll.pressed.connect(func() -> void: Router.go("res://scenes/collection/collection.tscn", {"mode": Save.data["last_match"]["mode"]}))
	row2.add_child(coll)

## Puts a glyph at the left edge of a button, vertically centred above the face (the slab takes the bottom 10 px).
func _glyph_in(b: Button, kind: String, face: Color, px: float = 76.0, col: Color = Tok.INK_DEEP) -> void:
	var ml := int(38.0 + px + 20.0)
	var sbs := {"normal": [false, false, 14, 24], "hover": [false, false, 14, 24], "pressed": [true, false, 20, 18], "disabled": [false, true, 14, 24]}
	for k in sbs:
		var v: Array = sbs[k]
		var sb := ArenaTheme._chamfer(face, v[0], v[1], v[2], v[3])
		sb.content_margin_left = ml
		b.add_theme_stylebox_override(k, sb)
	var g := Glyph.Box.new(kind, col, px)
	g.set_anchors_preset(Control.PRESET_CENTER_LEFT)
	g.offset_left = 38.0
	g.offset_right = 38.0 + px
	g.offset_top = -px * 0.5 - 5.0
	g.offset_bottom = px * 0.5 - 5.0
	b.add_child(g)

const CATS := [["sports", "trophy"], ["action", "bolt"], ["board", "grid"], ["strategy", "crown"], ["reaction", "timer"], ["puzzle", "flag"]]

func _category_strip() -> Control:
	var grid := GridContainer.new()
	grid.columns = 3
	grid.add_theme_constant_override("h_separation", 14)
	grid.add_theme_constant_override("v_separation", 14)
	for cv in CATS:
		var t := CatTile.new().setup(str(cv[0]), str(cv[1]))
		t.custom_minimum_size = Vector2(0, 112)
		t.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		t.pressed.connect(func(cat: String) -> void: Router.go("res://scenes/collection/collection.tscn", {"mode": Save.data["last_match"]["mode"], "cat": cat}))
		grid.add_child(t)
	return grid

## Category tile: chamfered plate, gold glyph, label and the number of games. Pressed sinks like a button.
class CatTile extends Control:
	signal pressed(cat: String)
	var cat := ""
	var kind := ""
	var _down := false
	var _n := 0
	func setup(c: String, k: String) -> CatTile:
		cat = c
		kind = k
		for g in Games.all:
			if g["category"] == c:
				_n += 1
		mouse_filter = Control.MOUSE_FILTER_STOP
		return self
	func _gui_input(e: InputEvent) -> void:
		if e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT:
			if e.pressed:
				_down = true
				queue_redraw()
			else:
				var inside := Rect2(Vector2.ZERO, size).has_point(e.position)
				_down = false
				queue_redraw()
				if inside:
					Save.haptic(15)
					pressed.emit(cat)
	func _draw() -> void:
		var sb := ChamferBox.make(Tok.INK_SOFT, _down, false, 9.0, 22.0)
		sb.draw(get_canvas_item(), Rect2(Vector2.ZERO, size))
		var dy := 5.0 if _down else 0.0
		var cy := (size.y - 9.0) * 0.5 + dy
		draw_circle(Vector2(60.0, cy), 35.0, Tok.INK_DEEP)
		Glyph.draw(self, kind, Vector2(60.0, cy), 21.0, Tok.GOLD)
		draw_string(Tok.FONT, Vector2(112.0, cy + 2.0), cat.to_upper(), HORIZONTAL_ALIGNMENT_LEFT, size.x - 120.0, 36, Tok.IVORY)
		draw_string(Tok.BODY, Vector2(112.0, cy + 34.0), "%d games" % _n, HORIZONTAL_ALIGNMENT_LEFT, size.x - 120.0, 23, Tok.MUTED)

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
		custom_minimum_size = Vector2(0, 250)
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

## Arcade marquee: one large framed poster (gold chamfered frame, chasing marquee bulbs, game art, title plate) that rotates through a
## curated order of games. Swipe or use the arrows to change, tap the poster or PLAY NOW to open the game's setup.
class Showcase extends Control:
	signal chosen(id: String)
	var _order: Array[String] = ["pool", "pingPong", "racingCars", "chess", "sumoBattle", "miniGolf", "airHockey", "basketball"]
	var _i := 0
	var _prev := -1
	var _fade := 1.0            # 0..1 crossfade from the previous poster
	var _bulb := 0
	var _timer: Timer
	var _bulb_timer: Timer
	var _note := ""
	var _press := Vector2.ZERO
	var _pressing := false
	var _frame := Rect2()
	var _play_rect := Rect2()
	var _left_rect := Rect2()
	var _right_rect := Rect2()
	var _tw: Tween

	func _ready() -> void:
		mouse_filter = Control.MOUSE_FILTER_STOP
		var calm := bool(Save.setting("reduce_motion"))
		_timer = Timer.new()
		_timer.wait_time = 4.2
		_timer.autostart = not calm
		_timer.timeout.connect(func() -> void: _advance(1))
		add_child(_timer)
		if not calm:
			_bulb_timer = Timer.new()
			_bulb_timer.wait_time = 0.35
			_bulb_timer.autostart = true
			_bulb_timer.timeout.connect(func() -> void:
				_bulb = (_bulb + 1) % 3
				queue_redraw())
			add_child(_bulb_timer)

	func _advance(dir: int) -> void:
		_prev = _i
		_i = (_i + dir + _order.size()) % _order.size()
		_timer.start()
		if _tw:
			_tw.kill()
		if bool(Save.setting("reduce_motion")):
			_fade = 1.0
			queue_redraw()
			return
		_fade = 0.0
		_tw = create_tween()
		_tw.tween_method(func(v: float) -> void:
			_fade = v
			queue_redraw(), 0.0, 1.0, 0.35).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)

	func flash_note(s: String) -> void:
		_note = s
		queue_redraw()
		await get_tree().create_timer(2.2).timeout
		_note = ""
		queue_redraw()

	func _gui_input(e: InputEvent) -> void:
		if e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT:
			if e.pressed:
				_press = e.position
				_pressing = true
				_timer.stop()
			elif _pressing:
				_pressing = false
				_timer.start()
				var d: Vector2 = e.position - _press
				Save.haptic(15)
				if absf(d.x) > 70.0 and absf(d.x) > absf(d.y):
					_advance(-1 if d.x > 0.0 else 1)
				elif _play_rect.has_point(e.position) or _frame.has_point(e.position):
					chosen.emit(_order[_i])
				elif _left_rect.grow(24.0).has_point(e.position):
					_advance(-1)
				elif _right_rect.grow(24.0).has_point(e.position):
					_advance(1)

	func _cover_uv(pts: PackedVector2Array, r: Rect2, tex: Texture2D) -> PackedVector2Array:
		var ta := float(tex.get_width()) / float(tex.get_height())
		var ra := r.size.x / r.size.y
		var u0 := 0.0
		var v0 := 0.0
		var uw := 1.0
		var vh := 1.0
		if ta > ra:
			uw = ra / ta
			u0 = (1.0 - uw) * 0.5
		else:
			vh = ta / ra
			v0 = (1.0 - vh) * 0.5
		var uv := PackedVector2Array()
		for p in pts:
			uv.append(Vector2(u0 + (p.x - r.position.x) / r.size.x * uw, v0 + (p.y - r.position.y) / r.size.y * vh))
		return uv

	func _poster(pts: PackedVector2Array, r: Rect2, id: String, a: float) -> void:
		var tex := ThumbCard.texture_for(id)
		if tex == null or a <= 0.01:
			return
		draw_polygon(pts, PackedColorArray([Color(1, 1, 1, a)]), _cover_uv(pts, r, tex), tex)

	func _draw() -> void:
		var W := size.x
		var fh := clampf(size.y - 236.0, 420.0, 860.0)
		_frame = Rect2(Vector2(10.0, 10.0), Vector2(W - 20.0, fh))
		var id := _order[_i]
		var g: Dictionary = Games.by_id[id]
		var accent := Color(str(g.get("accent", "#F3C66C")))
		# frame: shadow, gold rim, navy bed, art
		draw_colored_polygon(ChamferBox.outline(Rect2(_frame.position + Vector2(0, 14), _frame.size), 64.0, 18.0), Color(0, 0, 0, 0.4))
		var rim := ChamferBox.outline(_frame, 64.0, 18.0)
		var rc := PackedColorArray()
		for p in rim:
			rc.append(Color("FFE3A0").lerp(Color("B07A22"), clampf((p.y - _frame.position.y) / _frame.size.y, 0.0, 1.0)))
		draw_polygon(rim, rc)
		var bed := Rect2(_frame.position + Vector2(12, 12), _frame.size - Vector2(24, 24))
		draw_colored_polygon(ChamferBox.outline(bed, 54.0, 12.0), Tok.INK_DEEP)
		var art := Rect2(bed.position + Vector2(14, 14), bed.size - Vector2(28, 28))
		var apts := ChamferBox.outline(art, 44.0, 8.0)
		if _prev >= 0 and _fade < 1.0:
			_poster(apts, art, _order[_prev], 1.0)
		_poster(apts, art, id, _fade if _prev >= 0 else 1.0)
		# lower shade for the title plate
		var sh := Rect2(Vector2(art.position.x, art.end.y - 300.0), Vector2(art.size.x, 300.0))
		draw_polygon(PackedVector2Array([sh.position, Vector2(sh.end.x, sh.position.y), Vector2(sh.end.x, sh.end.y - 8.0), Vector2(sh.position.x + 8.0, sh.end.y)]), PackedColorArray([Color(Tok.INK_DEEP, 0.0), Color(Tok.INK_DEEP, 0.0), Color(Tok.INK_DEEP, 0.92), Color(Tok.INK_DEEP, 0.92)]))
		# marquee bulbs along the top of the rim
		var n := 13
		for k in n:
			var bx := _frame.position.x + 90.0 + (_frame.size.x - 180.0) * k / float(n - 1)
			var lit := (k + _bulb) % 3 == 0
			draw_circle(Vector2(bx, _frame.position.y + 6.0), 5.5, Color("FFF6D6") if lit else Color("8A5E16"))
		# title, tags
		var tx := art.position.x + 40.0
		var ty := art.end.y - 118.0
		var title := str(g["title"]).to_upper()
		var tf := 104
		while tf > 56 and Tok.FONT.get_string_size(title, HORIZONTAL_ALIGNMENT_LEFT, -1, tf).x > art.size.x - 80.0:
			tf -= 4
		draw_string_outline(Tok.FONT, Vector2(tx, ty), title, HORIZONTAL_ALIGNMENT_LEFT, art.size.x - 80.0, tf, 12, Color(Tok.INK_DEEP, 0.85))
		draw_string(Tok.FONT, Vector2(tx, ty), title, HORIZONTAL_ALIGNMENT_LEFT, art.size.x - 80.0, tf, Tok.IVORY)
		var cat := str(g["category"]).to_upper()
		var chips: Array = [[cat, Tok.GOLD], ["1P  ·  2P", Tok.IVORY]]
		var cx := tx
		for c in chips:
			var cw := Tok.FONT_BOLD.get_string_size(str(c[0]), HORIZONTAL_ALIGNMENT_LEFT, -1, 28).x + 44.0
			var cr := Rect2(Vector2(cx, ty + 26.0), Vector2(cw, 50.0))
			draw_colored_polygon(ChamferBox.outline(cr, 14.0, 5.0), Color(Tok.INK_SOFT, 0.95))
			draw_string(Tok.FONT_BOLD, cr.position + Vector2(0, 36.0), str(c[0]), HORIZONTAL_ALIGNMENT_CENTER, cw, 28, c[1])
			cx += cw + 12.0
		# arrows on the frame sides
		var ay := _frame.position.y + fh * 0.42
		_left_rect = Rect2(Vector2(_frame.position.x + 22.0, ay - 44.0), Vector2(76.0, 88.0))
		_right_rect = Rect2(Vector2(_frame.end.x - 98.0, ay - 44.0), Vector2(76.0, 88.0))
		for k in 2:
			var ar := _left_rect if k == 0 else _right_rect
			draw_colored_polygon(ChamferBox.outline(ar, 22.0, 8.0), Color(Tok.INK_DEEP, 0.7))
			var d := -1.0 if k == 0 else 1.0
			var cc := ar.get_center()
			draw_polyline(PackedVector2Array([cc + Vector2(-d * 11.0, -22.0), cc + Vector2(d * 11.0, 0.0), cc + Vector2(-d * 11.0, 22.0)]), Tok.GOLD, 8.0, true)
		# dots and PLAY NOW
		var dy := _frame.end.y + 44.0
		for k in _order.size():
			var on := k == _i
			draw_circle(Vector2(W * 0.5 + (k - (_order.size() - 1) * 0.5) * 34.0, dy), 8.0 if on else 5.5, accent.lightened(0.2) if on else Color(Tok.IVORY, 0.25))
		_play_rect = Rect2(Vector2(W * 0.5 - 230.0, dy + 34.0), Vector2(460.0, 112.0))
		ChamferBox.make(Tok.GOLD, false, false, 10.0, 30.0).draw(get_canvas_item(), _play_rect)
		Glyph.draw(self, "play", _play_rect.position + Vector2(96.0, 50.0), 22.0, Tok.INK_DEEP)
		draw_string(Tok.FONT, _play_rect.position + Vector2(0, 72.0), "PLAY NOW", HORIZONTAL_ALIGNMENT_CENTER, _play_rect.size.x + 70.0, 58, Tok.INK)
		if _note != "":
			var f := 38
			var w := Tok.BODY.get_string_size(_note, HORIZONTAL_ALIGNMENT_LEFT, -1, f).x + 60
			var rb := Rect2(Vector2((W - w) * 0.5, _frame.position.y + fh * 0.4), Vector2(w, 100))
			ArtLib.rr(self, rb, Tok.INK_DEEP, 30, Tok.GOLD, 3)
			draw_string(Tok.BODY, rb.position + Vector2(0, 64), _note, HORIZONTAL_ALIGNMENT_CENTER, rb.size.x, f, Tok.IVORY)
