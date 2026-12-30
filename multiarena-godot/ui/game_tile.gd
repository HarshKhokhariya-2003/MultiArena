class_name GameTile
extends Control
## Collection tile: the game's illustrated thumbnail, a floating title plate, a favourite heart and an availability tag.

signal chosen(id: String)

var game: Dictionary
var status := "soon"
var _down := false
var _press_pos := Vector2.ZERO
var _moved := false
var _card: ThumbCard
var _ov: Control

func setup(g: Dictionary) -> GameTile:
	game = g
	status = Games.status(g)
	custom_minimum_size = Vector2(450, 400)
	mouse_filter = Control.MOUSE_FILTER_PASS
	pivot_offset = custom_minimum_size * 0.5
	_card = ThumbCard.new().setup(g["id"], 30.0, 0.5 if status == "soon" else 0.0)
	_card.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(_card)
	_ov = _Overlay.new()
	_ov.tile = self
	_ov.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_ov.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_ov)
	return self

func _gui_input(e: InputEvent) -> void:
	if e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT:
		if e.pressed:
			_down = true
			_moved = false
			_press_pos = e.position
			create_tween().tween_property(self, "scale", Vector2(0.965, 0.965), 0.08)
		else:
			create_tween().tween_property(self, "scale", Vector2.ONE, 0.12).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
			var was := _down and not _moved
			_down = false
			if not was:
				return
			if e.position.x > size.x - 120.0 and e.position.y < 120.0:
				Save.toggle_favorite(game["id"])
				Save.haptic(15)
				_ov.queue_redraw()
			else:
				chosen.emit(game["id"])
	elif e is InputEventMouseMotion and _down:
		if e.position.distance_to(_press_pos) > 24.0:
			_moved = true
			_down = false
			scale = Vector2.ONE

class _Overlay extends Control:
	var tile: GameTile
	func _draw() -> void:
		var s := size
		# soft shade so the plate and heart read on any art
		draw_polygon(PackedVector2Array([Vector2(0, s.y * 0.55), Vector2(s.x, s.y * 0.55), Vector2(s.x, s.y - 30), Vector2(0, s.y - 30)]),
				PackedColorArray([Color(0, 0, 0, 0), Color(0, 0, 0, 0), Color(0.05, 0.08, 0.13, 0.55), Color(0.05, 0.08, 0.13, 0.55)]))
		var plate := Rect2(Vector2(14, s.y - 86), Vector2(s.x - 28, 72))
		ArtLib.rr(self, plate, Color(Tok.INK_DEEP, 0.82), 24)
		var title: String = tile.game["title"]
		var fs := 46
		while Tok.FONT.get_string_size(title, HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x > plate.size.x - 36 and fs > 28:
			fs -= 2
		draw_string(Tok.FONT, plate.position + Vector2(0, plate.size.y * 0.5 + fs * 0.34), title, HORIZONTAL_ALIGNMENT_CENTER, plate.size.x, fs, Tok.IVORY)
		if tile.status != "ready":
			var label := "SOON" if tile.status == "soon" else "REBUILDING"
			var tw := Tok.FONT_BOLD.get_string_size(label, HORIZONTAL_ALIGNMENT_LEFT, -1, 30).x + 36
			var rb := Rect2(Vector2(18, 18), Vector2(tw, 50))
			ArtLib.rr(self, rb, Tok.GOLD if tile.status == "rebuilding" else Tok.MUTED, 25)
			draw_string(Tok.FONT_BOLD, rb.position + Vector2(0, 36), label, HORIZONTAL_ALIGNMENT_CENTER, rb.size.x, 30, Tok.INK)
		var hc := Vector2(s.x - 56, 56)
		draw_circle(hc, 34, Color(Tok.INK_DEEP, 0.62))
		var fav := Save.is_favorite(tile.game["id"])
		_heart(hc, 17.0, Tok.RED if fav else Color(Tok.IVORY, 0.7), fav)
	func _heart(c: Vector2, r: float, col: Color, filled: bool) -> void:
		var pts := PackedVector2Array()
		for i in 28:
			var t := TAU * i / 28.0
			pts.append(c + Vector2(16.0 * pow(sin(t), 3), -(13.0 * cos(t) - 5.0 * cos(2.0 * t) - 2.0 * cos(3.0 * t) - cos(4.0 * t))) * (r / 17.0) + Vector2(0, 2))
		if filled:
			draw_colored_polygon(pts, col)
		else:
			pts.append(pts[0])
			draw_polyline(pts, col, 3.5, true)
