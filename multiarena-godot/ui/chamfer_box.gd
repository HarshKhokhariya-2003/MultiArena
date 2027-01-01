class_name ChamferBox
extends StyleBox
## Arena-hardware button/plate surface: cut corners (large at top-left and bottom-right, small at the other two),
## a lit top face, a darker base slab that the face sinks into when pressed, and a thin gold-free hairline.
## Drawn straight to the canvas item (two polygons and two polylines), so a button costs a handful of draw commands.

var face := Tok.GOLD
var pressed := false
var disabled := false
var depth := 10.0
var cut := 26.0
var hairline := true

static func make(face_col: Color, is_pressed: bool = false, is_disabled: bool = false, depth_px: float = 10.0, cut_px: float = 26.0) -> ChamferBox:
	var b := ChamferBox.new()
	b.face = face_col
	b.pressed = is_pressed
	b.disabled = is_disabled
	b.depth = depth_px
	b.cut = cut_px
	return b

static func outline(r: Rect2, c_big: float, c_small: float) -> PackedVector2Array:
	var x0 := r.position.x
	var y0 := r.position.y
	var x1 := r.end.x
	var y1 := r.end.y
	return PackedVector2Array([
		Vector2(x0 + c_big, y0), Vector2(x1 - c_small, y0), Vector2(x1, y0 + c_small),
		Vector2(x1, y1 - c_big), Vector2(x1 - c_big, y1), Vector2(x0 + c_small, y1),
		Vector2(x0, y1 - c_small), Vector2(x0, y0 + c_big)])

func _draw(ci: RID, rect: Rect2) -> void:
	var col := face
	if disabled:
		col = face.darkened(0.55).lerp(Tok.MUTED, 0.15)
	var d := depth * (0.25 if pressed else 1.0)
	var body := Rect2(rect.position + Vector2(0, depth - d), Vector2(rect.size.x, maxf(rect.size.y - depth, 8.0)))
	var cb := minf(cut, body.size.y * 0.42)
	var cs := cb * 0.34
	# ground shadow and base slab
	var slab := outline(Rect2(body.position + Vector2(0, d), body.size), cb, cs)
	if not disabled:
		var sh := outline(Rect2(body.position + Vector2(0, d + 6.0), body.size), cb, cs)
		RenderingServer.canvas_item_add_polygon(ci, sh, PackedColorArray([Color(0, 0, 0, 0.28)]))
	RenderingServer.canvas_item_add_polygon(ci, slab, PackedColorArray([col.darkened(0.5)]))
	# face with a vertical gradient (lit top, deeper bottom)
	var pts := outline(body, cb, cs)
	var top := col.lightened(0.16 if not pressed else 0.04)
	var bot := col.darkened(0.06 if not pressed else 0.14)
	var cols := PackedColorArray()
	for p in pts:
		cols.append(top.lerp(bot, clampf((p.y - body.position.y) / maxf(body.size.y, 1.0), 0.0, 1.0)))
	RenderingServer.canvas_item_add_polygon(ci, pts, cols)
	if hairline:
		var edge := col.darkened(0.6)
		var loop := pts.duplicate()
		loop.append(pts[0])
		RenderingServer.canvas_item_add_polyline(ci, loop, PackedColorArray([edge]), 3.0, true)
		if not disabled and not pressed:
			var hl := PackedVector2Array([Vector2(body.position.x + cb + 6.0, body.position.y + 5.0), Vector2(body.end.x - cs - 6.0, body.position.y + 5.0)])
			RenderingServer.canvas_item_add_polyline(ci, hl, PackedColorArray([Color(1, 1, 1, 0.38)]), 3.0, true)
