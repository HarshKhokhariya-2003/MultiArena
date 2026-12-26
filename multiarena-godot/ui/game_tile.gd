class_name GameTile
extends Control
## Collection tile: coloured sticker card with the game illustration, title, favourite star and status ribbon.

signal chosen(id: String)

var game: Dictionary
var status := "soon"
var _down := false
var _press_pos := Vector2.ZERO
var _moved := false

func setup(g: Dictionary) -> GameTile:
	game = g
	status = Games.status(g)
	custom_minimum_size = Vector2(450, 470)
	mouse_filter = Control.MOUSE_FILTER_PASS
	pivot_offset = custom_minimum_size * 0.5
	return self

func _gui_input(e: InputEvent) -> void:
	if e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT:
		if e.pressed:
			_down = true
			_moved = false
			_press_pos = e.position
			scale = Vector2(0.96, 0.96)
			queue_redraw()
		else:
			scale = Vector2.ONE
			var was := _down and not _moved
			_down = false
			queue_redraw()
			if not was:
				return
			if e.position.x > size.x - 130.0 and e.position.y < 130.0:
				Save.toggle_favorite(game["id"])
				Save.haptic(15)
				queue_redraw()
			else:
				chosen.emit(game["id"])
	elif e is InputEventMouseMotion and _down:
		if e.position.distance_to(_press_pos) > 24.0:
			_moved = true
			_down = false
			scale = Vector2.ONE
			queue_redraw()

func _draw() -> void:
	var s := size
	var c1 := Tok.hex(game["bg"][0])
	var c2 := Tok.hex(game["bg"][1])
	var dim := 0.55 if status == "soon" else 1.0
	ArtLib.rr(self, Rect2(Vector2(0, 14), s - Vector2(0, 14)), Tok.INK_DEEP, 40)
	ArtLib.rr(self, Rect2(Vector2.ZERO, s - Vector2(0, 14)), c1.darkened(0.18 * (1.0 - dim) + 0.0), 40, Tok.INK_DEEP, 6)
	var inner := Rect2(Vector2(14, 14), Vector2(s.x - 28, s.y - 14 - 28 - 100))
	ArtLib.rr(self, inner, c2, 28)
	ArtLib.rr(self, Rect2(inner.position, Vector2(inner.size.x, inner.size.y * 0.45)), Color(1, 1, 1, 0.10), 28)
	ArtLib.game(self, game["id"], Rect2(inner.position + Vector2(10, 6), inner.size - Vector2(20, 12)))
	if status == "soon":
		draw_rect(inner, Color(Tok.INK_DEEP, 0.55))
	# title plate
	var plate := Rect2(Vector2(14, s.y - 14 - 108), Vector2(s.x - 28, 96))
	ArtLib.rr(self, plate, Tok.INK_DEEP, 26)
	var title: String = game["title"]
	var fs := 44
	while Tok.FONT.get_string_size(title, HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x > plate.size.x - 28 and fs > 26:
		fs -= 2
	draw_string(Tok.FONT, plate.position + Vector2(0, plate.size.y * 0.5 + fs * 0.34), title, HORIZONTAL_ALIGNMENT_CENTER, plate.size.x, fs, Tok.IVORY)
	# status ribbon
	if status != "ready":
		var label := "SOON" if status == "soon" else "REBUILDING"
		var tw := Tok.FONT.get_string_size(label, HORIZONTAL_ALIGNMENT_LEFT, -1, 28).x + 34
		var rb := Rect2(Vector2(26, 26), Vector2(tw, 52))
		ArtLib.rr(self, rb, Tok.GOLD if status == "rebuilding" else Tok.MUTED, 18, Tok.INK_DEEP, 4)
		draw_string(Tok.FONT, rb.position + Vector2(0, 38), label, HORIZONTAL_ALIGNMENT_CENTER, rb.size.x, 28, Tok.INK)
	# favourite star
	var sc := Vector2(s.x - 64, 64)
	ArtLib.disc(self, sc, 40, Tok.INK_SOFT, Tok.INK_DEEP)
	var fav := Save.is_favorite(game["id"])
	var star := PackedVector2Array()
	for i in 10:
		var rad := 22.0 if i % 2 == 0 else 9.5
		var an := -PI / 2.0 + TAU * i / 10.0
		star.append(sc + Vector2(cos(an), sin(an)) * rad)
	draw_colored_polygon(star, Tok.GOLD if fav else Color(Tok.IVORY, 0.35))
