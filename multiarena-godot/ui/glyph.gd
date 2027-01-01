class_name Glyph
extends RefCounted
## One icon family for the shell and the HUD: solid silhouettes with a single round-cap stroke weight (s * 0.17),
## drawn in code so they scale crisply at any size. `s` is the half-size (the icon fits a 2s box around `c`).
## kinds: person, people, bolt, grid, trophy, timer, restart, play, home, resume, crown, flag, robot, heart, skull, check

static func draw(ci: CanvasItem, kind: String, c: Vector2, s: float, col: Color) -> void:
	var w := maxf(s * 0.17, 2.0)
	match kind:
		"person":
			ci.draw_circle(c + Vector2(0, -s * 0.42), s * 0.32, col)
			_body(ci, c + Vector2(0, s * 0.95), s * 0.62, s * 0.5, col)
		"people":
			ci.draw_circle(c + Vector2(-s * 0.42, -s * 0.44), s * 0.27, col)
			_body(ci, c + Vector2(-s * 0.42, s * 0.85), s * 0.5, s * 0.42, col)
			ci.draw_circle(c + Vector2(s * 0.42, -s * 0.44), s * 0.27, col.darkened(0.12))
			_body(ci, c + Vector2(s * 0.42, s * 0.85), s * 0.5, s * 0.42, col.darkened(0.12))
		"bolt":
			ci.draw_colored_polygon(PackedVector2Array([c + Vector2(s * 0.25, -s), c + Vector2(-s * 0.6, s * 0.12), c + Vector2(-s * 0.06, s * 0.12), c + Vector2(-s * 0.3, s), c + Vector2(s * 0.62, -s * 0.2), c + Vector2(s * 0.08, -s * 0.2)]), col)
		"grid":
			for i in 2:
				for j in 2:
					ArtLib.rr(ci, Rect2(c + Vector2(-s * 0.85 + i * s * 0.95, -s * 0.85 + j * s * 0.95), Vector2(s * 0.75, s * 0.75)), col, s * 0.16)
		"trophy":
			ci.draw_colored_polygon(PackedVector2Array([c + Vector2(-s * 0.55, -s * 0.8), c + Vector2(s * 0.55, -s * 0.8), c + Vector2(s * 0.42, s * 0.1), c + Vector2(s * 0.12, s * 0.38), c + Vector2(-s * 0.12, s * 0.38), c + Vector2(-s * 0.42, s * 0.1)]), col)
			ci.draw_arc(c + Vector2(-s * 0.55, -s * 0.42), s * 0.3, PI * 0.5, PI * 1.5, 10, col, w, true)
			ci.draw_arc(c + Vector2(s * 0.55, -s * 0.42), s * 0.3, -PI * 0.5, PI * 0.5, 10, col, w, true)
			ci.draw_rect(Rect2(c + Vector2(-s * 0.1, s * 0.36), Vector2(s * 0.2, s * 0.34)), col)
			ArtLib.rr(ci, Rect2(c + Vector2(-s * 0.45, s * 0.66), Vector2(s * 0.9, s * 0.24)), col, s * 0.08)
		"timer":
			ci.draw_arc(c + Vector2(0, s * 0.1), s * 0.72, 0.0, TAU, 32, col, w, true)
			ci.draw_line(c + Vector2(0, s * 0.1), c + Vector2(0, -s * 0.38), col, w, true)
			ci.draw_line(c + Vector2(0, s * 0.1), c + Vector2(s * 0.3, s * 0.3), col, w, true)
			ArtLib.rr(ci, Rect2(c + Vector2(-s * 0.22, -s * 0.98), Vector2(s * 0.44, s * 0.16)), col, s * 0.06)
		"restart":
			ci.draw_arc(c, s * 0.68, -PI * 0.35, PI * 1.45, 28, col, w, true)
			ci.draw_colored_polygon(PackedVector2Array([c + Vector2(s * 0.95, -s * 0.22), c + Vector2(s * 0.3, -s * 0.2), c + Vector2(s * 0.68, s * 0.42)]), col)
		"play", "resume":
			ci.draw_colored_polygon(PackedVector2Array([c + Vector2(-s * 0.55, -s * 0.8), c + Vector2(s * 0.85, 0), c + Vector2(-s * 0.55, s * 0.8)]), col)
		"home":
			ci.draw_colored_polygon(PackedVector2Array([c + Vector2(0, -s * 0.95), c + Vector2(s * 0.95, -s * 0.05), c + Vector2(-s * 0.95, -s * 0.05)]), col)
			ci.draw_rect(Rect2(c + Vector2(-s * 0.62, -s * 0.08), Vector2(s * 1.24, s * 0.95)), col)
			ci.draw_rect(Rect2(c + Vector2(-s * 0.16, s * 0.3), Vector2(s * 0.32, s * 0.57)), Color(0, 0, 0, 0.35))
		"crown":
			ci.draw_colored_polygon(PackedVector2Array([c + Vector2(-s * 0.9, s * 0.6), c + Vector2(-s * 0.9, -s * 0.5), c + Vector2(-s * 0.4, 0), c + Vector2(0, -s * 0.8), c + Vector2(s * 0.4, 0), c + Vector2(s * 0.9, -s * 0.5), c + Vector2(s * 0.9, s * 0.6)]), col)
		"flag":
			ci.draw_line(c + Vector2(-s * 0.6, s), c + Vector2(-s * 0.6, -s), col, w, true)
			ci.draw_colored_polygon(PackedVector2Array([c + Vector2(-s * 0.6, -s), c + Vector2(s * 0.85, -s * 0.5), c + Vector2(-s * 0.6, 0)]), col)
		"robot":
			ArtLib.rr(ci, Rect2(c + Vector2(-s * 0.8, -s * 0.5), Vector2(s * 1.6, s * 1.3)), col, s * 0.24)
			ci.draw_line(c + Vector2(0, -s * 0.5), c + Vector2(0, -s * 0.9), col, w, true)
			ci.draw_circle(c + Vector2(0, -s * 0.95), s * 0.13, col)
			ci.draw_circle(c + Vector2(-s * 0.32, s * 0.05), s * 0.18, Color(0, 0, 0, 0.45))
			ci.draw_circle(c + Vector2(s * 0.32, s * 0.05), s * 0.18, Color(0, 0, 0, 0.45))
		"heart":
			ci.draw_circle(c + Vector2(-s * 0.3, -s * 0.22), s * 0.4, col)
			ci.draw_circle(c + Vector2(s * 0.3, -s * 0.22), s * 0.4, col)
			ci.draw_colored_polygon(PackedVector2Array([c + Vector2(-s * 0.68, -s * 0.02), c + Vector2(s * 0.68, -s * 0.02), c + Vector2(0, s * 0.8)]), col)
		"skull":
			ci.draw_circle(c + Vector2(0, -s * 0.15), s * 0.7, col)
			ci.draw_rect(Rect2(c + Vector2(-s * 0.36, s * 0.3), Vector2(s * 0.72, s * 0.5)), col)
			ci.draw_circle(c + Vector2(-s * 0.26, -s * 0.12), s * 0.2, Color(0, 0, 0, 0.55))
			ci.draw_circle(c + Vector2(s * 0.26, -s * 0.12), s * 0.2, Color(0, 0, 0, 0.55))
		"check":
			ci.draw_polyline(PackedVector2Array([c + Vector2(-s * 0.7, 0), c + Vector2(-s * 0.2, s * 0.55), c + Vector2(s * 0.75, -s * 0.5)]), col, w * 1.3, true)
		_:
			ci.draw_circle(c, s * 0.5, col)

static func _body(ci: CanvasItem, base: Vector2, rx: float, ry: float, col: Color) -> void:
	var pts := PackedVector2Array()
	for i in 13:
		var a := PI + PI * i / 12.0
		pts.append(base + Vector2(cos(a) * rx, sin(a) * ry * 1.5))
	ci.draw_colored_polygon(pts, col)

## A Control that just shows one glyph (drop it inside a Button; it ignores the mouse).
class Box extends Control:
	var kind := "person"
	var col := Tok.INK_DEEP
	func _init(k: String = "person", c: Color = Tok.INK_DEEP, px: float = 72.0) -> void:
		kind = k
		col = c
		custom_minimum_size = Vector2(px, px)
		size = Vector2(px, px)
		mouse_filter = Control.MOUSE_FILTER_IGNORE
	func _draw() -> void:
		Glyph.draw(self, kind, size * 0.5, minf(size.x, size.y) * 0.42, col)
