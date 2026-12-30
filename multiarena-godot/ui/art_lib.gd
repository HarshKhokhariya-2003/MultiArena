class_name ArtLib
extends RefCounted
## Original vector artwork drawn with CanvasItem primitives: the MultiArena mark and one illustration per game.

static var _sb := StyleBoxFlat.new()

static func rr(ci: CanvasItem, r: Rect2, col: Color, radius: float, edge: Color = Color(0, 0, 0, 0), edge_w: float = 0.0) -> void:
	_sb.bg_color = col
	_sb.set_corner_radius_all(int(radius))
	_sb.border_color = edge
	_sb.set_border_width_all(int(edge_w))
	_sb.anti_aliasing = true
	ci.draw_style_box(_sb, r)

static func shadow(ci: CanvasItem, c: Vector2, rx: float, ry: float, a: float = 0.28) -> void:
	var pts := PackedVector2Array()
	for i in 24:
		var an := TAU * i / 24.0
		pts.append(c + Vector2(cos(an) * rx, sin(an) * ry))
	ci.draw_colored_polygon(pts, Color(0, 0, 0, a))

static func disc(ci: CanvasItem, c: Vector2, r: float, col: Color, rim: Color = Color(0, 0, 0, 0.35)) -> void:
	ci.draw_circle(c, r, rim)
	ci.draw_circle(c, r * 0.9, col)
	ci.draw_circle(c + Vector2(-r * 0.28, -r * 0.3), r * 0.28, Color(1, 1, 1, 0.28))

## The MultiArena mark: a red and a blue arc closing into an arena ring around a gold spark.
## slide: 0..1 arcs sliding in. pop: 0..1 spark scale.
static func logo(ci: CanvasItem, c: Vector2, r: float, slide: float = 1.0, pop: float = 1.0) -> void:
	var e := ease(clampf(slide, 0.0, 1.0), 0.35)
	var w := r * 0.30
	var off := (1.0 - e) * r * 1.7
	var a := e
	shadow(ci, c + Vector2(0, r * 1.02), r * 0.9, r * 0.16, 0.3 * a)
	ci.draw_arc(c + Vector2(-off, 0), r, PI * 0.66, PI * 1.34, 40, Color(Tok.RED, a), w, true)
	ci.draw_arc(c + Vector2(off, 0), r, -PI * 0.34, PI * 0.34, 40, Color(Tok.BLUE, a), w, true)
	ci.draw_arc(c + Vector2(-off, 0), r + w * 0.5, PI * 0.66, PI * 1.34, 40, Color(Tok.INK_DEEP, a * 0.8), 5.0, true)
	ci.draw_arc(c + Vector2(off, 0), r + w * 0.5, -PI * 0.34, PI * 0.34, 40, Color(Tok.INK_DEEP, a * 0.8), 5.0, true)
	if pop > 0.02:
		var s := r * 0.62 * ease(clampf(pop, 0.0, 1.0), -2.0)
		var star := PackedVector2Array()
		for i in 8:
			var rad := s if i % 2 == 0 else s * 0.34
			var an := -PI / 2.0 + TAU * i / 8.0
			star.append(c + Vector2(cos(an), sin(an)) * rad)
		ci.draw_colored_polygon(star, Tok.GOLD)
		star.append(star[0])
		ci.draw_polyline(star, Tok.INK_DEEP, 4.0, true)

## Gold four-point spark used as the brand accent (logo shape).
static func spark(ci: CanvasItem, c: Vector2, r: float, col: Color, edge: Color = Color(0, 0, 0, 0), edge_w: float = 0.0) -> void:
	var star := PackedVector2Array()
	for i in 8:
		var rad := r if i % 2 == 0 else r * 0.34
		var an := -PI / 2.0 + TAU * i / 8.0
		star.append(c + Vector2(cos(an), sin(an)) * rad)
	ci.draw_colored_polygon(star, col)
	if edge_w > 0.0:
		star.append(star[0])
		ci.draw_polyline(star, edge, edge_w, true)

## Red half (bottom, player one) and blue half (top, player two) wash over an arena, with the logo spark at the centre.
static func duel_wash(ci: CanvasItem, top: Rect2, bottom: Rect2, radius: float, strength: float = 0.2) -> void:
	rr(ci, top, Color(Tok.BLUE, strength), radius)
	rr(ci, bottom, Color(Tok.RED, strength), radius)

## Player scoreboard badge, drawn around the origin (caller sets the transform): player colour slab, name, dark score plate.
static func score_badge(ci: CanvasItem, nm: String, score: String, col: Color, lit: bool, w: float = 520.0, h: float = 128.0) -> void:
	var chip := Rect2(Vector2(-w * 0.5, -h * 0.5), Vector2(w, h))
	rr(ci, Rect2(chip.position + Vector2(0, 9), chip.size), Tok.INK_DEEP, h * 0.34)
	rr(ci, chip, col.lightened(0.12) if lit else col, h * 0.34, Tok.INK_DEEP, 6.0)
	rr(ci, Rect2(chip.position + Vector2(8, 6), Vector2(chip.size.x - 16, h * 0.36)), Color(1, 1, 1, 0.16), h * 0.2)
	var plate := Rect2(Vector2(w * 0.5 - h * 1.08, -h * 0.5 + 10), Vector2(h * 1.0, h - 20))
	rr(ci, plate, Tok.INK_DEEP, (h - 20) * 0.34, Tok.GOLD if lit else Color(1, 1, 1, 0.0), 4.0)
	var nf := 52 if nm.length() < 8 else 40
	var nx := -w * 0.5 + 34.0
	ci.draw_string_outline(Tok.FONT, Vector2(nx, 18.0), nm, HORIZONTAL_ALIGNMENT_LEFT, w - h * 1.3, nf, 14, Tok.INK_DEEP)
	ci.draw_string(Tok.FONT, Vector2(nx, 18.0), nm, HORIZONTAL_ALIGNMENT_LEFT, w - h * 1.3, nf, Tok.IVORY)
	ci.draw_string(Tok.FONT, Vector2(plate.position.x, 34.0 if not lit else 40.0), score, HORIZONTAL_ALIGNMENT_CENTER, plate.size.x, 88 if not lit else 100, Tok.GOLD if lit else Tok.IVORY)

static func wordmark(ci: CanvasItem, c: Vector2, size: int, alpha: float = 1.0) -> void:
	var f := Tok.FONT
	var m := f.get_string_size("MULTI", HORIZONTAL_ALIGNMENT_LEFT, -1, size)
	var a := f.get_string_size("ARENA", HORIZONTAL_ALIGNMENT_LEFT, -1, size)
	var total := m.x + a.x + size * 0.12
	var x := c.x - total * 0.5
	var y := c.y + size * 0.35
	ci.draw_string_outline(f, Vector2(x, y), "MULTI", HORIZONTAL_ALIGNMENT_LEFT, -1, size, int(size * 0.22), Color(Tok.INK_DEEP, alpha))
	ci.draw_string(f, Vector2(x, y), "MULTI", HORIZONTAL_ALIGNMENT_LEFT, -1, size, Color(Tok.IVORY, alpha))
	var x2 := x + m.x + size * 0.12
	ci.draw_string_outline(f, Vector2(x2, y), "ARENA", HORIZONTAL_ALIGNMENT_LEFT, -1, size, int(size * 0.22), Color(Tok.INK_DEEP, alpha))
	ci.draw_string(f, Vector2(x2, y), "ARENA", HORIZONTAL_ALIGNMENT_LEFT, -1, size, Color(Tok.GOLD, alpha))

static func _p(r: Rect2, x: float, y: float) -> Vector2:
	return r.position + Vector2(x * r.size.x, y * r.size.y)

static func _s(r: Rect2, x: float, y: float) -> Vector2:
	return Vector2(x * r.size.x, y * r.size.y)

## Illustration for a game inside rect `r` (art area only; the caller draws the tile background).
static func game(ci: CanvasItem, id: String, r: Rect2) -> void:
	var u := minf(r.size.x, r.size.y)
	match id:
		"pingPong":
			rr(ci, Rect2(_p(r, 0.12, 0.2), _s(r, 0.76, 0.6)), Color("1F6B47"), u * 0.05, Color("F6F1E7"), u * 0.012)
			ci.draw_line(_p(r, 0.5, 0.2), _p(r, 0.5, 0.8), Color(1, 1, 1, 0.9), u * 0.012)
			rr(ci, Rect2(_p(r, 0.12, 0.8), _s(r, 0.76, 0.05)), Color("123F2A"), u * 0.02)
			rr(ci, Rect2(_p(r, 0.24, 0.36), _s(r, 0.17, 0.05)), Tok.RED, u * 0.025, Tok.INK_DEEP, u * 0.01)
			rr(ci, Rect2(_p(r, 0.62, 0.62), _s(r, 0.17, 0.05)), Tok.BLUE, u * 0.025, Tok.INK_DEEP, u * 0.01)
			shadow(ci, _p(r, 0.54, 0.56), u * 0.04, u * 0.015)
			disc(ci, _p(r, 0.52, 0.5), u * 0.045, Color("FFF3D6"))
		"airHockey":
			rr(ci, Rect2(_p(r, 0.18, 0.12), _s(r, 0.64, 0.76)), Color("DDEFF5"), u * 0.07, Color("3B4A66"), u * 0.025)
			ci.draw_line(_p(r, 0.18, 0.5), _p(r, 0.82, 0.5), Tok.RED, u * 0.012)
			ci.draw_arc(_p(r, 0.5, 0.5), u * 0.11, 0, TAU, 32, Tok.BLUE, u * 0.012, true)
			rr(ci, Rect2(_p(r, 0.38, 0.1), _s(r, 0.24, 0.035)), Tok.INK_DEEP, u * 0.01)
			rr(ci, Rect2(_p(r, 0.38, 0.855), _s(r, 0.24, 0.035)), Tok.INK_DEEP, u * 0.01)
			shadow(ci, _p(r, 0.5, 0.74), u * 0.09, u * 0.03)
			disc(ci, _p(r, 0.5, 0.7), u * 0.09, Tok.RED)
			disc(ci, _p(r, 0.5, 0.3), u * 0.09, Tok.BLUE)
			ci.draw_circle(_p(r, 0.56, 0.5), u * 0.04, Tok.INK_DEEP)
		"spinnerBattle":
			var c := _p(r, 0.5, 0.52)
			shadow(ci, c + Vector2(0, u * 0.32), u * 0.34, u * 0.07)
			ci.draw_circle(c, u * 0.4, Tok.INK_DEEP)
			ci.draw_circle(c, u * 0.36, Color("5A667F"))
			for i in 6:
				var a0 := TAU * i / 6.0
				ci.draw_arc(c, u * 0.27, a0, a0 + TAU / 6.0 * 0.7, 10, Tok.GOLD if i % 2 == 0 else Tok.RED, u * 0.1, true)
			ci.draw_circle(c, u * 0.15, Color("C9D1E0"))
			ci.draw_circle(c, u * 0.08, Tok.INK_DEEP)
			ci.draw_circle(c + Vector2(-u * 0.03, -u * 0.03), u * 0.03, Color(1, 1, 1, 0.7))
		"pool":
			rr(ci, Rect2(_p(r, 0.08, 0.2), _s(r, 0.84, 0.6)), Color("6B3E1E"), u * 0.07)
			rr(ci, Rect2(_p(r, 0.13, 0.26), _s(r, 0.74, 0.48)), Color("1C8A52"), u * 0.04)
			for pos in [Vector2(0.13, 0.26), Vector2(0.87, 0.26), Vector2(0.13, 0.74), Vector2(0.87, 0.74)]:
				ci.draw_circle(_p(r, pos.x, pos.y), u * 0.04, Tok.INK_DEEP)
			var cols := [Tok.RED, Tok.GOLD, Tok.BLUE, Tok.PURPLE, Color("111111"), Tok.GREEN]
			var k := 0
			for row in 3:
				for j in row + 1:
					disc(ci, _p(r, 0.62 + row * 0.07, 0.5 + (j - row * 0.5) * 0.085), u * 0.04, cols[k % cols.size()])
					k += 1
			disc(ci, _p(r, 0.3, 0.5), u * 0.04, Color("FFFDF3"))
			ci.draw_line(_p(r, 0.2, 0.5), _p(r, 0.04, 0.5), Color("E8C28A"), u * 0.016)
		"ticTacToe":
			var gcol := Color("0E4C66")
			for i in [1, 2]:
				rr(ci, Rect2(_p(r, 0.2 + i * 0.2 - 0.012, 0.16), _s(r, 0.024, 0.68)), gcol, u * 0.012)
				rr(ci, Rect2(_p(r, 0.2, 0.16 + i * 0.227 - 0.012), _s(r, 0.6, 0.026)), gcol, u * 0.012)
			ci.draw_line(_p(r, 0.24, 0.2), _p(r, 0.36, 0.34), Tok.RED, u * 0.04, true)
			ci.draw_line(_p(r, 0.36, 0.2), _p(r, 0.24, 0.34), Tok.RED, u * 0.04, true)
			ci.draw_arc(_p(r, 0.5, 0.5), u * 0.065, 0, TAU, 28, Tok.IVORY, u * 0.035, true)
			ci.draw_line(_p(r, 0.64, 0.66), _p(r, 0.76, 0.8), Tok.RED, u * 0.04, true)
			ci.draw_line(_p(r, 0.76, 0.66), _p(r, 0.64, 0.8), Tok.RED, u * 0.04, true)
			ci.draw_arc(_p(r, 0.3, 0.72), u * 0.065, 0, TAU, 28, Tok.IVORY, u * 0.035, true)
		"snakeBattle":
			var pts: Array[Vector2] = []
			for i in 14:
				var t := i / 13.0
				pts.append(_p(r, 0.14 + t * 0.62, 0.62 - sin(t * PI * 1.6) * 0.2))
			for i in range(pts.size() - 1, -1, -1):
				var rad := u * (0.035 + 0.03 * (1.0 - float(i) / 13.0) + (0.02 if i == 13 else 0.0))
				ci.draw_circle(pts[i], rad * 1.15, Tok.INK_DEEP)
				ci.draw_circle(pts[i], rad, Color("B8F26A") if i % 2 == 0 else Color("7ED957"))
			var h := pts[13]
			ci.draw_circle(h + Vector2(u * 0.02, -u * 0.025), u * 0.02, Tok.IVORY)
			ci.draw_circle(h + Vector2(u * 0.02, u * 0.025), u * 0.02, Tok.IVORY)
			ci.draw_circle(h + Vector2(u * 0.028, -u * 0.025), u * 0.009, Tok.INK_DEEP)
			ci.draw_circle(h + Vector2(u * 0.028, u * 0.025), u * 0.009, Tok.INK_DEEP)
			disc(ci, _p(r, 0.84, 0.3), u * 0.055, Tok.RED)
			ci.draw_line(_p(r, 0.84, 0.25), _p(r, 0.85, 0.2), Color("6B3E1E"), u * 0.012)
		"penaltyShootout":
			rr(ci, Rect2(_p(r, 0.14, 0.18), _s(r, 0.72, 0.44)), Color(1, 1, 1, 0.12), u * 0.01)
			for i in range(1, 9):
				ci.draw_line(_p(r, 0.14 + i * 0.08, 0.18), _p(r, 0.14 + i * 0.08, 0.62), Color(1, 1, 1, 0.35), u * 0.006)
			for i in range(1, 5):
				ci.draw_line(_p(r, 0.14, 0.18 + i * 0.088), _p(r, 0.86, 0.18 + i * 0.088), Color(1, 1, 1, 0.35), u * 0.006)
			ci.draw_polyline(PackedVector2Array([_p(r, 0.14, 0.62), _p(r, 0.14, 0.18), _p(r, 0.86, 0.18), _p(r, 0.86, 0.62)]), Tok.IVORY, u * 0.03, true)
			rr(ci, Rect2(_p(r, 0.0, 0.7), _s(r, 1.0, 0.3)), Color("1E8E3E"), 0)
			shadow(ci, _p(r, 0.5, 0.84), u * 0.07, u * 0.02)
			disc(ci, _p(r, 0.5, 0.78), u * 0.07, Tok.IVORY)
			ci.draw_circle(_p(r, 0.5, 0.78), u * 0.026, Tok.INK_DEEP)
		"sumoBattle":
			ci.draw_circle(_p(r, 0.5, 0.56), u * 0.4, Color("8A5A2B"))
			ci.draw_circle(_p(r, 0.5, 0.56), u * 0.36, Color("E1BC7B"))
			ci.draw_arc(_p(r, 0.5, 0.56), u * 0.36, 0, TAU, 40, Tok.IVORY, u * 0.014, true)
			for side in [-1, 1]:
				var cc := _p(r, 0.5 + side * 0.15, 0.54)
				var col: Color = Tok.RED if side < 0 else Tok.BLUE
				shadow(ci, cc + Vector2(0, u * 0.14), u * 0.15, u * 0.04)
				ci.draw_circle(cc, u * 0.16, Tok.INK_DEEP)
				ci.draw_circle(cc, u * 0.145, Color("F1C9A2"))
				rr(ci, Rect2(cc + Vector2(-u * 0.14, u * 0.04), Vector2(u * 0.28, u * 0.075)), col, u * 0.03)
				ci.draw_circle(cc + Vector2(-u * 0.02 * side, -u * 0.08), u * 0.07, Color("F1C9A2"))
				ci.draw_circle(cc + Vector2(side * -u * 0.0, -u * 0.095), u * 0.05, Tok.INK_DEEP)
		"chess":
			var pc := _p(r, 0.5, 0.5)
			shadow(ci, pc + Vector2(0, u * 0.36), u * 0.28, u * 0.05)
			var body := PackedVector2Array([pc + Vector2(-u * 0.1, u * 0.28), pc + Vector2(-u * 0.05, -u * 0.02), pc + Vector2(u * 0.05, -u * 0.02), pc + Vector2(u * 0.1, u * 0.28)])
			ci.draw_colored_polygon(body, Color("F3E3C0"))
			ci.draw_polyline(PackedVector2Array([body[0], body[1], body[2], body[3]]), Tok.INK_DEEP, u * 0.014, true)
			rr(ci, Rect2(pc + Vector2(-u * 0.2, u * 0.27), Vector2(u * 0.4, u * 0.08)), Color("E4CE9A"), u * 0.03, Tok.INK_DEEP, u * 0.012)
			rr(ci, Rect2(pc + Vector2(-u * 0.09, -u * 0.03), Vector2(u * 0.18, u * 0.04)), Color("E4CE9A"), u * 0.015, Tok.INK_DEEP, u * 0.01)
			disc(ci, pc + Vector2(0, -u * 0.14), u * 0.12, Color("F3E3C0"), Tok.INK_DEEP)
			ci.draw_circle(pc + Vector2(0, -u * 0.31), u * 0.026, Tok.GOLD)
		"connectFour":
			rr(ci, Rect2(_p(r, 0.12, 0.14), _s(r, 0.76, 0.72)), Color("2457D6"), u * 0.06, Tok.INK_DEEP, u * 0.016)
			for cx in 5:
				for cy in 4:
					var cp := _p(r, 0.22 + cx * 0.14, 0.26 + cy * 0.16)
					var fill := Color("172E75")
					if cy == 3 and cx in [1, 2, 3]: fill = Tok.RED
					elif cy == 2 and cx in [2, 3]: fill = Tok.GOLD
					elif cy == 3 and cx == 4: fill = Tok.GOLD
					ci.draw_circle(cp, u * 0.055, fill)
					if fill != Color("172E75"):
						ci.draw_circle(cp + Vector2(-u * 0.015, -u * 0.015), u * 0.016, Color(1, 1, 1, 0.35))
		"miniGolf":
			rr(ci, Rect2(_p(r, 0.06, 0.2), _s(r, 0.88, 0.62)), Color("3FA03A"), u * 0.1, Color("7A4B20"), u * 0.03)
			ci.draw_circle(_p(r, 0.72, 0.52), u * 0.05, Tok.INK_DEEP)
			ci.draw_line(_p(r, 0.72, 0.52), _p(r, 0.72, 0.22), Tok.IVORY, u * 0.014)
			ci.draw_colored_polygon(PackedVector2Array([_p(r, 0.72, 0.22), _p(r, 0.72, 0.34), _p(r, 0.84, 0.28)]), Tok.RED)
			shadow(ci, _p(r, 0.27, 0.66), u * 0.045, u * 0.015)
			disc(ci, _p(r, 0.26, 0.62), u * 0.045, Tok.IVORY)
			for i in 6:
				ci.draw_circle(_p(r, 0.36 + i * 0.05, 0.62 - i * 0.015), u * 0.007, Color(1, 1, 1, 0.55))
		"racingCars":
			ci.draw_colored_polygon(PackedVector2Array([_p(r, 0.3, 1.0), _p(r, 0.7, 1.0), _p(r, 0.58, 0.0), _p(r, 0.42, 0.0)]), Color("2A2F3F"))
			for i in 4:
				ci.draw_line(_p(r, 0.5, 0.06 + i * 0.26), _p(r, 0.5, 0.16 + i * 0.26), Tok.GOLD, u * 0.014)
			var cc := _p(r, 0.5, 0.58)
			shadow(ci, cc + Vector2(u * 0.02, u * 0.04), u * 0.16, u * 0.26, 0.35)
			for dx in [-0.145, 0.145]:
				for dy in [-0.14, 0.14]:
					rr(ci, Rect2(cc + Vector2(dx * u - u * 0.025, dy * u - u * 0.045), Vector2(u * 0.05, u * 0.09)), Tok.INK_DEEP, u * 0.012)
			rr(ci, Rect2(cc + Vector2(-u * 0.12, -u * 0.25), Vector2(u * 0.24, u * 0.5)), Tok.RED, u * 0.07, Tok.INK_DEEP, u * 0.014)
			rr(ci, Rect2(cc + Vector2(-u * 0.085, -u * 0.1), Vector2(u * 0.17, u * 0.17)), Color("9ED8F5"), u * 0.04, Tok.INK_DEEP, u * 0.01)
			rr(ci, Rect2(cc + Vector2(-u * 0.02, -u * 0.23), Vector2(u * 0.04, u * 0.46)), Color(1, 1, 1, 0.8), 0)
		"checkers":
			for cx in 4:
				for cy in 4:
					var dark := (cx + cy) % 2 == 1
					rr(ci, Rect2(_p(r, 0.14 + cx * 0.18, 0.14 + cy * 0.18), _s(r, 0.18, 0.18)), Color("5B2E1B") if dark else Color("F0D9A8"), 0)
			ci.draw_rect(Rect2(_p(r, 0.14, 0.14), _s(r, 0.72, 0.72)), Tok.INK_DEEP, false, u * 0.012)
			shadow(ci, _p(r, 0.32, 0.6), u * 0.07, u * 0.02)
			disc(ci, _p(r, 0.32, 0.55), u * 0.07, Tok.RED)
			disc(ci, _p(r, 0.68, 0.37), u * 0.07, Color("2B2B33"))
			disc(ci, _p(r, 0.68, 0.73), u * 0.07, Tok.RED)
			ci.draw_circle(_p(r, 0.68, 0.73), u * 0.03, Tok.GOLD)
		"basketball":
			rr(ci, Rect2(_p(r, 0.2, 0.08), _s(r, 0.6, 0.38)), Color("EDEFF5"), u * 0.03, Tok.INK_DEEP, u * 0.018)
			rr(ci, Rect2(_p(r, 0.38, 0.2), _s(r, 0.24, 0.16)), Color(0, 0, 0, 0), u * 0.01, Tok.RED, u * 0.012)
			ci.draw_arc(_p(r, 0.5, 0.5), u * 0.13, 0, PI, 20, Tok.IVORY, u * 0.01, true)
			ci.draw_line(_p(r, 0.37, 0.5), _p(r, 0.43, 0.7), Color(1, 1, 1, 0.8), u * 0.01)
			ci.draw_line(_p(r, 0.63, 0.5), _p(r, 0.57, 0.7), Color(1, 1, 1, 0.8), u * 0.01)
			ci.draw_line(_p(r, 0.4, 0.5), _p(r, 0.6, 0.5), Tok.RED, u * 0.03, true)
			shadow(ci, _p(r, 0.5, 0.92), u * 0.1, u * 0.025)
			disc(ci, _p(r, 0.5, 0.76), u * 0.1, Color("F48A2A"))
			ci.draw_arc(_p(r, 0.5, 0.76), u * 0.09, 0, TAU, 24, Tok.INK_DEEP, u * 0.008, true)
			ci.draw_line(_p(r, 0.4, 0.76), _p(r, 0.6, 0.76), Tok.INK_DEEP, u * 0.008)
			ci.draw_line(_p(r, 0.5, 0.66), _p(r, 0.5, 0.86), Tok.INK_DEEP, u * 0.008)
		"rockPaperScissors":
			var f := _p(r, 0.34, 0.58)
			rr(ci, Rect2(f + Vector2(-u * 0.14, -u * 0.12), Vector2(u * 0.28, u * 0.3)), Color("F1C9A2"), u * 0.08, Tok.INK_DEEP, u * 0.014)
			for i in 4:
				ci.draw_circle(f + Vector2(-u * 0.1 + i * u * 0.067, -u * 0.12), u * 0.036, Color("F1C9A2"))
				ci.draw_arc(f + Vector2(-u * 0.1 + i * u * 0.067, -u * 0.12), u * 0.036, PI, TAU, 8, Tok.INK_DEEP, u * 0.01)
			rr(ci, Rect2(f + Vector2(-u * 0.16, u * 0.14), Vector2(u * 0.32, u * 0.1)), Tok.RED, u * 0.03)
			var o := _p(r, 0.68, 0.5)
			rr(ci, Rect2(o + Vector2(-u * 0.12, -u * 0.02), Vector2(u * 0.24, u * 0.3)), Color("F1C9A2"), u * 0.06, Tok.INK_DEEP, u * 0.014)
			for i in 4:
				rr(ci, Rect2(o + Vector2(-u * 0.115 + i * u * 0.06, -u * 0.26 + abs(i - 1.5) * u * 0.03), Vector2(u * 0.045, u * 0.26)), Color("F1C9A2"), u * 0.022, Tok.INK_DEEP, u * 0.01)
			rr(ci, Rect2(o + Vector2(-u * 0.14, u * 0.26), Vector2(u * 0.28, u * 0.09)), Tok.BLUE, u * 0.03)
		"quickTap":
			var qc := _p(r, 0.5, 0.52)
			shadow(ci, qc + Vector2(0, u * 0.3), u * 0.3, u * 0.06)
			ci.draw_circle(qc, u * 0.36, Tok.INK_DEEP)
			ci.draw_circle(qc, u * 0.32, Color("1FA95B"))
			ci.draw_circle(qc + Vector2(0, -u * 0.015), u * 0.28, Color("4BE283"))
			ci.draw_string(Tok.FONT, qc + Vector2(-u * 0.2, u * 0.07), "GO!", HORIZONTAL_ALIGNMENT_CENTER, u * 0.4, int(u * 0.2), Tok.INK_DEEP)
			for i in 3:
				ci.draw_arc(qc, u * 0.43 + i * u * 0.04, -0.6, 0.6, 8, Color(Tok.GOLD, 0.9 - i * 0.25), u * 0.014, true)
		"memoryMatch":
			for side in [-1, 1]:
				var cp := _p(r, 0.5 + side * 0.17, 0.52)
				var ang: float = side * 0.12
				ci.draw_set_transform(cp, ang, Vector2.ONE)
				rr(ci, Rect2(Vector2(-u * 0.14, -u * 0.2), Vector2(u * 0.28, u * 0.4)), Color("F6F1E7") if side > 0 else Tok.BLUE, u * 0.04, Tok.INK_DEEP, u * 0.014)
				if side < 0:
					ci.draw_circle(Vector2.ZERO, u * 0.07, Color(1, 1, 1, 0.35))
				else:
					var star := PackedVector2Array()
					for i in 10:
						var rad := u * (0.1 if i % 2 == 0 else 0.045)
						var an := -PI / 2.0 + TAU * i / 10.0
						star.append(Vector2(cos(an), sin(an)) * rad)
					ci.draw_colored_polygon(star, Tok.GOLD)
				ci.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
		"dotsAndBoxes":
			for cx in 4:
				for cy in 4:
					ci.draw_circle(_p(r, 0.22 + cx * 0.19, 0.22 + cy * 0.19), u * 0.02, Tok.INK)
			rr(ci, Rect2(_p(r, 0.22, 0.22), _s(r, 0.19, 0.19)), Color(Tok.RED, 0.6), 0)
			for seg in [[0, 0, 1, 0], [0, 0, 0, 1], [1, 0, 1, 1], [0, 1, 1, 1], [2, 1, 2, 2], [1, 2, 2, 2]]:
				ci.draw_line(_p(r, 0.22 + seg[0] * 0.19, 0.22 + seg[1] * 0.19), _p(r, 0.22 + seg[2] * 0.19, 0.22 + seg[3] * 0.19), Tok.RED if seg[0] < 2 else Tok.BLUE, u * 0.024, true)
		"navalBattle":
			ci.draw_rect(Rect2(_p(r, 0.0, 0.58), _s(r, 1.0, 0.42)), Color("1B5E9E"))
			for i in 3:
				ci.draw_arc(_p(r, 0.2 + i * 0.3, 0.7), u * 0.07, PI, TAU, 8, Color(1, 1, 1, 0.5), u * 0.012, true)
			ci.draw_colored_polygon(PackedVector2Array([_p(r, 0.2, 0.52), _p(r, 0.8, 0.52), _p(r, 0.7, 0.68), _p(r, 0.3, 0.68)]), Color("6C7A92"))
			rr(ci, Rect2(_p(r, 0.42, 0.36), _s(r, 0.2, 0.16)), Color("DDE3EE"), u * 0.02, Tok.INK_DEEP, u * 0.01)
			ci.draw_line(_p(r, 0.55, 0.36), _p(r, 0.55, 0.22), Tok.INK_DEEP, u * 0.014)
		"fiveInARow":
			for i in 7:
				ci.draw_line(_p(r, 0.14 + i * 0.12, 0.14), _p(r, 0.14 + i * 0.12, 0.86), Color("6B4217"), u * 0.008)
				ci.draw_line(_p(r, 0.14, 0.14 + i * 0.12), _p(r, 0.86, 0.14 + i * 0.12), Color("6B4217"), u * 0.008)
			for i in 5:
				disc(ci, _p(r, 0.14 + (i + 1) * 0.12, 0.14 + (i + 1) * 0.12), u * 0.05, Color("1D1D22"))
			disc(ci, _p(r, 0.26, 0.62), u * 0.05, Tok.IVORY)
			disc(ci, _p(r, 0.62, 0.26), u * 0.05, Tok.IVORY)
			disc(ci, _p(r, 0.74, 0.5), u * 0.05, Tok.IVORY)
		"hungryHippos":
			var hc := _p(r, 0.5, 0.56)
			ci.draw_circle(hc + Vector2(-u * 0.22, -u * 0.24), u * 0.07, Color("7C8CA8"))
			ci.draw_circle(hc + Vector2(u * 0.22, -u * 0.24), u * 0.07, Color("7C8CA8"))
			rr(ci, Rect2(hc + Vector2(-u * 0.3, -u * 0.28), Vector2(u * 0.6, u * 0.28)), Color("8E9DB8"), u * 0.12, Tok.INK_DEEP, u * 0.014)
			rr(ci, Rect2(hc + Vector2(-u * 0.26, -u * 0.02), Vector2(u * 0.52, u * 0.28)), Color("5B1F2E"), u * 0.1, Tok.INK_DEEP, u * 0.014)
			ci.draw_circle(hc + Vector2(-u * 0.14, -u * 0.2), u * 0.04, Tok.IVORY)
			ci.draw_circle(hc + Vector2(u * 0.14, -u * 0.2), u * 0.04, Tok.IVORY)
			ci.draw_circle(hc + Vector2(-u * 0.14, -u * 0.19), u * 0.018, Tok.INK_DEEP)
			ci.draw_circle(hc + Vector2(u * 0.14, -u * 0.19), u * 0.018, Tok.INK_DEEP)
			disc(ci, hc + Vector2(0, u * 0.2), u * 0.06, Tok.GOLD)
		"barrierBattle":
			for i in 3:
				rr(ci, Rect2(_p(r, 0.2 + i * 0.22, 0.2 + (i % 2) * 0.22), _s(r, 0.12, 0.36)), Color("F6F1E7"), u * 0.03, Tok.INK_DEEP, u * 0.014)
			disc(ci, _p(r, 0.2, 0.82), u * 0.06, Tok.RED)
			disc(ci, _p(r, 0.8, 0.18), u * 0.06, Tok.BLUE)
		"tripleMatch":
			var cols2 := [Tok.RED, Tok.BLUE, Tok.GOLD]
			for i in 3:
				var bp := _p(r, 0.22 + i * 0.2, 0.56 - (i % 2) * 0.1)
				rr(ci, Rect2(bp, _s(r, 0.18, 0.28)), cols2[i], u * 0.04, Tok.INK_DEEP, u * 0.014)
				ci.draw_circle(bp + _s(r, 0.09, 0.14), u * 0.035, Color(1, 1, 1, 0.5))
		"numberClash":
			for i in 3:
				var np := _p(r, 0.14 + i * 0.25, 0.34)
				var vals := ["2", "2", "4"]
				rr(ci, Rect2(np, _s(r, 0.22, 0.32)), [Color("F4D35E"), Color("F4D35E"), Color("F29A4B")][i], u * 0.04, Tok.INK_DEEP, u * 0.014)
				ci.draw_string(Tok.FONT, np + Vector2(0, u * 0.2), vals[i], HORIZONTAL_ALIGNMENT_CENTER, r.size.x * 0.22, int(u * 0.2), Tok.INK_DEEP)
		"lineThemUp":
			ci.draw_line(_p(r, 0.14, 0.5), _p(r, 0.86, 0.5), Color(Tok.INK, 0.5), u * 0.012)
			var cc2 := [Tok.RED, Tok.RED, Tok.RED, Tok.RED]
			for i in 4:
				disc(ci, _p(r, 0.2 + i * 0.2, 0.5), u * 0.075, cc2[i])
			disc(ci, _p(r, 0.5, 0.78), u * 0.075, Tok.BLUE)
			disc(ci, _p(r, 0.3, 0.24), u * 0.075, Tok.BLUE)
		"swordDuel":
			for side in [-1, 1]:
				ci.draw_set_transform(_p(r, 0.5, 0.55), side * 0.7, Vector2.ONE)
				rr(ci, Rect2(Vector2(-u * 0.022, -u * 0.34), Vector2(u * 0.044, u * 0.5)), Color("DFE6F2"), u * 0.02, Tok.INK_DEEP, u * 0.01)
				rr(ci, Rect2(Vector2(-u * 0.09, u * 0.15), Vector2(u * 0.18, u * 0.04)), Tok.GOLD, u * 0.015, Tok.INK_DEEP, u * 0.01)
				rr(ci, Rect2(Vector2(-u * 0.016, u * 0.19), Vector2(u * 0.032, u * 0.11)), Color("7A4B20"), u * 0.01)
				ci.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
			ci.draw_circle(_p(r, 0.5, 0.55), u * 0.03, Tok.RED)
		"tugOfWar":
			ci.draw_line(_p(r, 0.06, 0.55), _p(r, 0.94, 0.55), Color("C9A15A"), u * 0.03, true)
			ci.draw_colored_polygon(PackedVector2Array([_p(r, 0.5, 0.55), _p(r, 0.5, 0.35), _p(r, 0.6, 0.42)]), Tok.GOLD)
			disc(ci, _p(r, 0.2, 0.55), u * 0.09, Tok.RED)
			disc(ci, _p(r, 0.8, 0.55), u * 0.09, Tok.BLUE)
		_:
			ci.draw_circle(_p(r, 0.5, 0.5), u * 0.25, Tok.GOLD)
