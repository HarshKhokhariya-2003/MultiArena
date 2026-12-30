class_name ThumbCard
extends Control
## A game's illustrated thumbnail (assets/thumbs/<id>.png) with rounded corners (a rounded panel clips its child).
## Falls back to the vector art if the thumbnail is missing.

static var _cache: Dictionary = {}

var game_id := ""
var radius := 28.0
var _tex: Texture2D
var _dim := 0.0
var _poly := PackedVector2Array()
var _poly_for := Vector2.ZERO

static func texture_for(id: String) -> Texture2D:
	if _cache.has(id):
		return _cache[id]
	var path := "res://assets/thumbs/%s.png" % id
	var t: Texture2D = load(path) if ResourceLoader.exists(path) else null
	_cache[id] = t
	return t

func setup(id: String, r: float = 28.0, dimmed: float = 0.0) -> ThumbCard:
	game_id = id
	radius = r
	_dim = dimmed
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_tex = texture_for(id)
	return self

func set_game(id: String) -> void:
	game_id = id
	_tex = texture_for(id)
	queue_redraw()

## Rounded rectangle outline (clockwise) used both as the textured polygon and the rim.
func _outline() -> PackedVector2Array:
	if _poly_for == size and _poly.size() > 0:
		return _poly
	_poly_for = size
	_poly = PackedVector2Array()
	var r := minf(radius, minf(size.x, size.y) * 0.5)
	var corners := [Vector2(size.x - r, r), Vector2(size.x - r, size.y - r), Vector2(r, size.y - r), Vector2(r, r)]
	for k in 4:
		var a0 := -PI * 0.5 + k * PI * 0.5
		for j in 9:
			var a := a0 + PI * 0.5 * j / 8.0
			_poly.append(corners[k] + Vector2(cos(a), sin(a)) * r)
	return _poly

## One textured polygon per card (no off-screen clip buffers, so lists of cards stay cheap).
func _draw() -> void:
	if _tex != null:
		var pts := _outline()
		var ts := _tex.get_size()
		var box := size.x / maxf(size.y, 1.0)
		var tex_a := ts.x / ts.y
		var src := ts
		if box > tex_a:
			src.y = ts.x / box
		else:
			src.x = ts.y * box
		var o := (ts - src) * 0.5
		var uvs := PackedVector2Array()
		for p in pts:
			uvs.append((o + Vector2(p.x / size.x * src.x, p.y / size.y * src.y)) / ts)
		var col := Color(1, 1, 1).lerp(Color(0.25, 0.28, 0.34), _dim)
		draw_polygon(pts, PackedColorArray([col]), uvs, _tex)
		var rim := pts.duplicate()
		rim.append(pts[0])
		draw_polyline(rim, Color(Tok.INK_DEEP, 0.55), 2.0, true)
		return
	var g: Dictionary = Games.by_id.get(game_id, {})
	if g.is_empty():
		return
	ArtLib.rr(self, Rect2(Vector2.ZERO, size), Tok.hex(g["bg"][0]).darkened(0.25), int(radius))
	ArtLib.game(self, game_id, Rect2(Vector2(14, 10), size - Vector2(28, 20)))
