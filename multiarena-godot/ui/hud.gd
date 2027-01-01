class_name Hud
extends RefCounted
## Shared scoreboard/HUD surfaces. Every game keeps its own layout and content; the plate body, the active-player cue
## and the small parts (pips, match dots, AI tag) come from here so all 27 games read as one broadcast package.
## All drawing is plain polygons/lines (no textures, no per-frame allocation beyond a few small arrays).

static func player_color(p: int) -> Color:
	return Tok.RED if p == 0 else Tok.BLUE

## Chamfered player plate: coloured body, lit top edge, dark base slab; active = brighter body plus a gold outline.
## `pulse` (0..1) adds a short lift for score changes. Draws on the current canvas transform (so rotate first for a top player).
static func plate(ci: CanvasItem, r: Rect2, pcol: Color, active: bool = false, pulse: float = 0.0, bright: bool = false) -> void:
	var cut := minf(r.size.y * 0.3, 34.0)
	var lift := pulse * 6.0
	var rr := Rect2(r.position + Vector2(0, -lift), r.size)
	var base := pcol.lightened(0.04) if (active or bright) else pcol.darkened(0.3)
	var slab := ChamferBox.outline(Rect2(rr.position + Vector2(0, 9.0), rr.size), cut, cut * 0.34)
	ci.draw_colored_polygon(slab, Color(0, 0, 0, 0.4))
	var pts := ChamferBox.outline(rr, cut, cut * 0.34)
	var cols := PackedColorArray()
	for p in pts:
		cols.append(base.lightened(0.14).lerp(base.darkened(0.12), clampf((p.y - rr.position.y) / maxf(rr.size.y, 1.0), 0.0, 1.0)))
	ci.draw_polygon(pts, cols)
	var loop := pts.duplicate()
	loop.append(pts[0])
	ci.draw_polyline(loop, Tok.GOLD if active else Color(Tok.INK_DEEP, 0.9), 5.0 if active else 4.0, true)
	ci.draw_line(rr.position + Vector2(cut + 8.0, 8.0), rr.position + Vector2(rr.size.x - cut * 0.34 - 8.0, 8.0), Color(1, 1, 1, 0.3 if active else 0.16), 3.0, true)

## Dark neutral bar (title / turn strip / timer) with the same cut-corner shape.
static func strip(ci: CanvasItem, r: Rect2, tint: Color = Tok.INK_DEEP, alpha: float = 0.92) -> void:
	ci.draw_colored_polygon(ChamferBox.outline(r, minf(r.size.y * 0.4, 20.0), minf(r.size.y * 0.4, 20.0) * 0.34), Color(tint, alpha))

## Row of round-win pips: `won` filled gold, the rest hollow. `c` is the centre of the row.
static func pips(ci: CanvasItem, c: Vector2, total: int, won: int, r: float = 13.0, gap: float = 36.0) -> void:
	var x0 := c.x - gap * (total - 1) * 0.5
	for k in total:
		var p := Vector2(x0 + k * gap, c.y)
		if k < won:
			ci.draw_circle(p, r, Tok.GOLD)
			ci.draw_arc(p, r, PI * 1.1, PI * 1.9, 8, Color(1, 1, 1, 0.55), 2.5, true)
		else:
			ci.draw_circle(p, r, Tok.INK_DEEP)
			ci.draw_arc(p, r, 0.0, TAU, 16, Color(1, 1, 1, 0.3), 2.0, true)

## Small "AI" tag for the computer's plate.
static func ai_tag(ci: CanvasItem, at: Vector2) -> void:
	var r := Rect2(at, Vector2(58.0, 32.0))
	ci.draw_colored_polygon(ChamferBox.outline(r, 9.0, 3.0), Color(Tok.INK_DEEP, 0.85))
	ci.draw_string(Tok.FONT_BOLD, at + Vector2(0, 24.0), "AI", HORIZONTAL_ALIGNMENT_CENTER, r.size.x, 22, Tok.GOLD)

## "MATCH POINT" flag above a plate (call when a player is one win from the match).
static func match_point(ci: CanvasItem, r: Rect2) -> void:
	var f := Rect2(Vector2(r.position.x + 24.0, r.position.y - 30.0), Vector2(190.0, 34.0))
	ci.draw_colored_polygon(ChamferBox.outline(f, 10.0, 4.0), Tok.GOLD)
	ci.draw_string(Tok.FONT_BOLD, f.position + Vector2(0, 26.0), "MATCH POINT", HORIZONTAL_ALIGNMENT_CENTER, f.size.x, 22, Tok.INK_DEEP)
