class_name ControlArt
extends RefCounted
## Tactile on-screen controls as stateless painters. Games keep their own touch routing (TouchRouter, per-touch ownership,
## multi-touch) and call these with the current state, so every game shares one look and no input logic is touched.
## All take a CanvasItem `ci` (call inside its _draw). Colours: pass the player colour as `col`.

## Raised round button. state: {"down":bool, "disabled":bool, "cooldown":0..1 (1 = just used), "active":bool}
static func _round_button_raw(ci: CanvasItem, c: Vector2, r: float, col: Color, icon: String, state: Dictionary) -> void:
	var down: bool = state.get("down", false)
	var dis: bool = state.get("disabled", false)
	var cd: float = state.get("cooldown", 0.0)
	var active: bool = state.get("active", false)
	var face := col.darkened(0.55).lerp(Tok.MUTED, 0.2) if dis else col
	var dy := 7.0 if down else 0.0
	# well + soft shadow
	ci.draw_circle(c + Vector2(0, 12), r + 2.0, Color(0, 0, 0, 0.32))
	ci.draw_circle(c + Vector2(0, 7), r, face.darkened(0.5))
	# bezel: thin light ring with eight tick marks around the cap (cached in the skin, so free at run time)
	ci.draw_arc(c + Vector2(0, 3), r + 7.0, 0.0, TAU, 48, Color(Tok.IVORY, 0.22 if not dis else 0.08), 3.0, true)
	for k in 8:
		var a := TAU * k / 8.0 + PI / 8.0
		ci.draw_line(c + Vector2(0, 3) + Vector2(cos(a), sin(a)) * (r + 2.0), c + Vector2(0, 3) + Vector2(cos(a), sin(a)) * (r + 7.0), Color(Tok.IVORY, 0.3 if not dis else 0.1), 3.0, true)
	# cap
	ci.draw_circle(c + Vector2(0, dy), r, face.darkened(0.12 if down else 0.0))
	ci.draw_circle(c + Vector2(0, dy), r * 0.86, face.lightened(0.07 if not down else 0.0))
	ci.draw_arc(c + Vector2(0, dy), r * 0.93, PI * 1.08, PI * 1.92, 28, Color(1, 1, 1, 0.38 if not dis else 0.1), maxf(3.0, r * 0.06), true)
	if active:
		ci.draw_arc(c, r + 8.0, 0.0, TAU, 40, Color(Tok.GOLD, 0.9), 6.0, true)
	icon(ci, icon, c + Vector2(0, dy), r * 0.46, Tok.IVORY if not dis else Color(Tok.IVORY, 0.45), face.darkened(0.55))


# ---- cached skins -----------------------------------------------------------------------------------
# Drawing a button from ~15 primitives every frame is slow on some GPUs/drivers, so each distinct look is painted once into a
# texture (SubViewport, UPDATE_ONCE) and then drawn as a single quad. Only things that change per frame (cooldown sweep, thumb) stay live.
const SKIN_SCALE := 1.5
static var _skins: Dictionary = {}

class SkinPainter extends Control:
	var fn: Callable
	func _draw() -> void:
		draw_set_transform(Vector2.ZERO, 0.0, Vector2(SKIN_SCALE, SKIN_SCALE))
		fn.call(self, size / (2.0 * SKIN_SCALE))

static func _skin(key: String, half: Vector2, paint: Callable) -> Texture2D:
	if _skins.has(key):
		return _skins[key]
	var loop := Engine.get_main_loop()
	if not (loop is SceneTree):
		return null
	var root := (loop as SceneTree).root
	var vp := SubViewport.new()
	vp.size = Vector2i(half * 2.0 * SKIN_SCALE)
	vp.transparent_bg = true
	vp.disable_3d = true
	vp.render_target_update_mode = SubViewport.UPDATE_ONCE
	var sp := SkinPainter.new()
	sp.fn = paint
	sp.size = Vector2(vp.size)
	vp.add_child(sp)
	root.add_child.call_deferred(vp)
	var t := vp.get_texture()
	_skins[key] = t
	return t

static func _ckey(col: Color) -> String:
	return col.to_html()

static func round_button(ci: CanvasItem, c: Vector2, r: float, col: Color, icon: String, state: Dictionary = {}) -> void:
	var down: bool = state.get("down", false)
	var dis: bool = state.get("disabled", false)
	var act: bool = state.get("active", false)
	var cd: float = state.get("cooldown", 0.0)
	var half := Vector2.ONE * (r + 34.0)   # bezel (r+7) and shadow fit inside
	var key := "btn|%d|%s|%s|%d%d%d" % [int(r), _ckey(col), icon, int(down), int(dis), int(act)]
	var tex := _skin(key, half, func(node: CanvasItem, ctr: Vector2) -> void: _round_button_raw(node, ctr, r, col, icon, {"down": down, "disabled": dis, "active": act}))
	if tex == null:
		_round_button_raw(ci, c, r, col, icon, state)
	else:
		ci.draw_texture_rect(tex, Rect2(c - half, half * 2.0), false)
	if cd > 0.0:
		var dy := 7.0 if down else 0.0
		var pts := PackedVector2Array([c + Vector2(0, dy)])
		var a0 := -PI * 0.5
		var a1 := a0 + TAU * cd
		for i in 25:
			var a := lerpf(a0, a1, i / 24.0)
			pts.append(c + Vector2(0, dy) + Vector2(cos(a), sin(a)) * r * 0.92)
		ci.draw_colored_polygon(pts, Color(0, 0, 0, 0.5))

static func joystick(ci: CanvasItem, c: Vector2, r: float, thumb: Vector2, active: bool, col: Color) -> void:
	var half := Vector2.ONE * (r + 30.0)
	var base_key := "joyb|%d|%s|%d" % [int(r), _ckey(col), int(active)]
	var base := _skin(base_key, half, func(node: CanvasItem, ctr: Vector2) -> void: _joystick_raw(node, ctr, r, ctr, active, col, 1))
	var tr := r * 0.42
	var thalf := Vector2.ONE * (tr + 16.0)
	var thumb_key := "joyt|%d|%s" % [int(r), _ckey(col)]
	var tt := _skin(thumb_key, thalf, func(node: CanvasItem, ctr: Vector2) -> void: _joystick_raw(node, ctr, r, ctr, false, col, 2))
	if base == null or tt == null:
		_joystick_raw(ci, c, r, thumb, active, col)
		return
	ci.draw_texture_rect(base, Rect2(c - half, half * 2.0), false, Color(1, 1, 1, 1.0 if active else 0.8))
	var t := c + (thumb - c).limit_length(r) if active else c
	ci.draw_texture_rect(tt, Rect2(t - thalf, thalf * 2.0), false)

static func spin_selector(ci: CanvasItem, c: Vector2, r: float, offset: Vector2, active: bool = false) -> void:
	var half := Vector2.ONE * (r + 14.0)
	var key := "spin|%d|%d" % [int(r), int(active)]
	var tex := _skin(key, half, func(node: CanvasItem, ctr: Vector2) -> void: _spin_raw(node, ctr, r, Vector2.ZERO, active, false))
	if tex == null:
		_spin_raw(ci, c, r, offset, active, true)
		return
	ci.draw_texture_rect(tex, Rect2(c - half, half * 2.0), false)
	var p := c + offset.limit_length(1.0) * r * 0.78
	ci.draw_circle(p, r * 0.17, Color(Tok.RED, 0.95))
	ci.draw_arc(p, r * 0.17, 0.0, TAU, 16, Color(1, 1, 1, 0.9), 3.0, true)

## Floating joystick: ring base + domed thumb. `thumb` is the finger position (absolute); idle thumb sits at the centre.
static func _joystick_raw(ci: CanvasItem, c: Vector2, r: float, thumb: Vector2, active: bool, col: Color, part: int = 0) -> void:
	var t := c + (thumb - c).limit_length(r) if active else c
	if part != 2:
		_joystick_base(ci, c, r, active, col)
	if part != 1:
		_joystick_thumb(ci, t, r, col)

static func _joystick_base(ci: CanvasItem, c: Vector2, r: float, active: bool, col: Color) -> void:
	ci.draw_circle(c + Vector2(0, 8), r, Color(0, 0, 0, 0.30))
	ci.draw_circle(c, r, Color(Tok.INK_DEEP, 0.62))
	ci.draw_arc(c, r - 2.0, 0.0, TAU, 56, Color(col, 0.85 if active else 0.5), 6.0, true)
	ci.draw_arc(c, r * 0.62, 0.0, TAU, 40, Color(Tok.IVORY, 0.10), 3.0, true)
	for k in 4:     # direction ticks
		var a := k * PI * 0.5 - PI * 0.25 + PI * 0.25
		ci.draw_line(c + Vector2(cos(a), sin(a)) * (r * 0.74), c + Vector2(cos(a), sin(a)) * (r * 0.9), Color(Tok.IVORY, 0.22), 4.0, true)

static func _joystick_thumb(ci: CanvasItem, t: Vector2, r: float, col: Color) -> void:
	var tr := r * 0.42
	ci.draw_circle(t + Vector2(0, 7), tr, Color(0, 0, 0, 0.38))
	ci.draw_circle(t, tr, col.darkened(0.25))
	ci.draw_circle(t, tr * 0.86, col)
	ci.draw_arc(t, tr * 0.7, PI * 1.12, PI * 1.88, 18, Color(1, 1, 1, 0.45), 4.0, true)

## Four-way directional pad. `dir`: Vector2i of the pressed direction (zero when idle).
static func dpad(ci: CanvasItem, c: Vector2, size: float, dir: Vector2i, col: Color) -> void:
	var arm := size * 0.34
	ci.draw_circle(c + Vector2(0, 8), size * 0.52, Color(0, 0, 0, 0.3))
	ci.draw_circle(c, size * 0.52, Color(Tok.INK_DEEP, 0.7))
	var dirs := [Vector2i(0, -1), Vector2i(1, 0), Vector2i(0, 1), Vector2i(-1, 0)]
	for d in dirs:
		var on: bool = d == dir
		var v := Vector2(d.x, d.y)
		var p := c + v * size * 0.3
		var rc := Rect2(p - Vector2(arm, arm) * 0.5, Vector2(arm, arm))
		ArtLib.rr(ci, rc, col if on else Tok.INK_SOFT, int(arm * 0.3))
		var tri := PackedVector2Array([p + v * arm * 0.28, p + v.orthogonal() * arm * 0.22 - v * arm * 0.12, p - v.orthogonal() * arm * 0.22 - v * arm * 0.12])
		ci.draw_colored_polygon(tri, Tok.INK_DEEP if on else Color(Tok.IVORY, 0.7))

## Vertical or horizontal power slider. value 0..1 fills from the start. `rect` is the whole track.
static func power_slider(ci: CanvasItem, rect: Rect2, value: float, col: Color, vertical: bool = true, active: bool = false) -> void:
	ArtLib.rr(ci, Rect2(rect.position + Vector2(0, 6), rect.size), Color(0, 0, 0, 0.3), int(minf(rect.size.x, rect.size.y) * 0.5))
	ArtLib.rr(ci, rect, Color(Tok.INK_DEEP, 0.85), int(minf(rect.size.x, rect.size.y) * 0.5), Color(Tok.IVORY, 0.14), 2)
	var pad := 8.0
	var inner := rect.grow(-pad)
	var v := clampf(value, 0.0, 1.0)
	var fill := inner
	if vertical:
		fill.size.y = inner.size.y * v
		fill.position.y = inner.end.y - fill.size.y
	else:
		fill.size.x = inner.size.x * v
	if v > 0.01:
		var hot := col.lerp(Tok.RED, v * v)
		ArtLib.rr(ci, fill, hot, int(minf(inner.size.x, inner.size.y) * 0.5))
	for k in [0.25, 0.5, 0.75]:
		var p: float = inner.end.y - inner.size.y * k if vertical else inner.position.x + inner.size.x * k
		if vertical:
			ci.draw_line(Vector2(inner.position.x + 6, p), Vector2(inner.end.x - 6, p), Color(Tok.IVORY, 0.18), 2.0)
		else:
			ci.draw_line(Vector2(p, inner.position.y + 6), Vector2(p, inner.end.y - 6), Color(Tok.IVORY, 0.18), 2.0)
	var hc := Vector2(rect.get_center().x, inner.end.y - inner.size.y * v) if vertical else Vector2(inner.position.x + inner.size.x * v, rect.get_center().y)
	var hr := minf(rect.size.x, rect.size.y) * 0.5 + (4.0 if active else 0.0)
	ci.draw_circle(hc + Vector2(0, 5), hr, Color(0, 0, 0, 0.35))
	ci.draw_circle(hc, hr, Tok.IVORY)
	ci.draw_circle(hc, hr * 0.62, col)

## Cue-ball spin selector: a ball face with the impact point. `offset` is -1..1 on both axes (x right, y up is -y screen).
static func _spin_raw(ci: CanvasItem, c: Vector2, r: float, offset: Vector2, active: bool, dot: bool) -> void:
	ci.draw_circle(c + Vector2(0, 7), r + 4.0, Color(0, 0, 0, 0.35))
	ci.draw_circle(c, r + 6.0, Tok.INK_DEEP)
	ci.draw_arc(c, r + 3.0, 0.0, TAU, 48, Color(Tok.GOLD, 0.9 if active else 0.45), 4.0, true)
	ci.draw_circle(c, r, Color("F4F1E8"))
	ci.draw_arc(c, r * 0.78, PI * 1.1, PI * 1.9, 24, Color(1, 1, 1, 0.9), r * 0.08, true)
	ci.draw_line(c - Vector2(r * 0.86, 0), c + Vector2(r * 0.86, 0), Color(0.55, 0.58, 0.64, 0.45), 2.0)
	ci.draw_line(c - Vector2(0, r * 0.86), c + Vector2(0, r * 0.86), Color(0.55, 0.58, 0.64, 0.45), 2.0)
	ci.draw_arc(c, r * 0.5, 0.0, TAU, 32, Color(0.55, 0.58, 0.64, 0.4), 2.0, true)
	if not dot:
		return
	var p := c + offset.limit_length(1.0) * r * 0.78
	ci.draw_circle(p, r * 0.17, Color(Tok.RED, 0.95))
	ci.draw_arc(p, r * 0.17, 0.0, TAU, 16, Color(1, 1, 1, 0.9), 3.0, true)

## Wide reaction pad (e.g. tap surfaces). state as round_button; label drawn centred.
static func pad(ci: CanvasItem, rect: Rect2, col: Color, label: String, state: Dictionary = {}) -> void:
	var down: bool = state.get("down", false)
	var dis: bool = state.get("disabled", false)
	var face := col.darkened(0.55).lerp(Tok.MUTED, 0.2) if dis else col
	var dy := 6.0 if down else 0.0
	ArtLib.rr(ci, Rect2(rect.position + Vector2(0, 10), rect.size), Color(0, 0, 0, 0.3), 36)
	ArtLib.rr(ci, Rect2(rect.position + Vector2(0, 7), rect.size), face.darkened(0.5), 36)
	ArtLib.rr(ci, Rect2(rect.position + Vector2(0, dy), rect.size), face, 36)
	ArtLib.rr(ci, Rect2(rect.position + Vector2(10, 10 + dy), Vector2(rect.size.x - 20, rect.size.y * 0.38)), Color(1, 1, 1, 0.14), 28)
	ci.draw_string(Tok.FONT, rect.position + Vector2(0, rect.size.y * 0.5 + 18 + dy), label, HORIZONTAL_ALIGNMENT_CENTER, rect.size.x, 54, Tok.INK_DEEP if face.get_luminance() > 0.5 else Tok.IVORY)

## Vector icons for controls. kinds: attack, guard, boost, brake, gas, steer_left, steer_right, shot, charge, bolt
static func icon(ci: CanvasItem, kind: String, c: Vector2, s: float, col: Color, shade: Color = Color(0, 0, 0, 0.3)) -> void:
	match kind:
		"attack", "charge":
			var tip := c + Vector2(0, -s)
			ci.draw_colored_polygon(PackedVector2Array([tip, c + Vector2(s * 0.34, -s * 0.2), c + Vector2(s * 0.12, -s * 0.2), c + Vector2(s * 0.12, s * 0.5), c + Vector2(-s * 0.12, s * 0.5), c + Vector2(-s * 0.12, -s * 0.2), c + Vector2(-s * 0.34, -s * 0.2)]), col)
			ci.draw_rect(Rect2(c + Vector2(-s * 0.4, s * 0.5), Vector2(s * 0.8, s * 0.16)), col)
		"guard":
			var pts := PackedVector2Array([c + Vector2(0, -s), c + Vector2(s * 0.85, -s * 0.55), c + Vector2(s * 0.7, s * 0.25), c + Vector2(0, s), c + Vector2(-s * 0.7, s * 0.25), c + Vector2(-s * 0.85, -s * 0.55)])
			ci.draw_colored_polygon(pts, col)
			ci.draw_colored_polygon(PackedVector2Array([c + Vector2(0, -s * 0.6), c + Vector2(s * 0.5, -s * 0.3), c + Vector2(s * 0.4, s * 0.15), c + Vector2(0, s * 0.6)]), shade)
		"boost", "bolt":
			ci.draw_colored_polygon(PackedVector2Array([c + Vector2(s * 0.2, -s), c + Vector2(-s * 0.55, s * 0.12), c + Vector2(-s * 0.05, s * 0.12), c + Vector2(-s * 0.25, s), c + Vector2(s * 0.6, -s * 0.2), c + Vector2(s * 0.08, -s * 0.2)]), col)
		"brake":
			ArtLib.rr(ci, Rect2(c - Vector2(s * 0.8, s * 0.5), Vector2(s * 1.6, s)), col, int(s * 0.18))
			ci.draw_rect(Rect2(c + Vector2(-s * 0.4, -s * 0.18), Vector2(s * 0.8, s * 0.36)), shade)
		"gas":
			ci.draw_colored_polygon(PackedVector2Array([c + Vector2(-s * 0.5, s), c + Vector2(s * 0.5, s), c + Vector2(s * 0.34, -s), c + Vector2(-s * 0.34, -s)]), col)
			for i in 3:
				ci.draw_line(c + Vector2(-s * 0.28, -s * 0.5 + i * s * 0.5), c + Vector2(s * 0.28, -s * 0.5 + i * s * 0.5), shade, s * 0.12)
		"steer_left", "steer_right":
			var d := -1.0 if kind == "steer_left" else 1.0
			ci.draw_colored_polygon(PackedVector2Array([c + Vector2(d * s * 0.9, 0), c + Vector2(-d * s * 0.2, -s * 0.8), c + Vector2(-d * s * 0.2, -s * 0.3), c + Vector2(-d * s * 0.9, -s * 0.3), c + Vector2(-d * s * 0.9, s * 0.3), c + Vector2(-d * s * 0.2, s * 0.3), c + Vector2(-d * s * 0.2, s * 0.8)]), col)
		"dodge":
			ci.draw_arc(c, s * 0.75, PI * 0.15, PI * 1.55, 22, col, s * 0.22, true)
			ci.draw_colored_polygon(PackedVector2Array([c + Vector2(-s * 0.95, -s * 0.05), c + Vector2(-s * 0.35, -s * 0.05), c + Vector2(-s * 0.65, s * 0.45)]), col)
		"shot":
			ci.draw_arc(c, s * 0.8, 0.0, TAU, 28, col, s * 0.2, true)
			ci.draw_circle(c, s * 0.28, col)
		_:
			ci.draw_circle(c, s * 0.5, col)

## Compact scoreboard plate centred on the origin (call after draw_set_transform). ~420x96, name left, score right.
static func score_plate(ci: CanvasItem, name: String, score: int, col: Color, lit: bool = false) -> void:
	var r := Rect2(Vector2(-210.0, -46.0), Vector2(420.0, 92.0))
	ArtLib.rr(ci, Rect2(r.position + Vector2(0, 6), r.size), Color(0, 0, 0, 0.35), 46)
	ArtLib.rr(ci, r, Color(Tok.INK_DEEP, 0.92), 46, Color(col, 0.95 if lit else 0.6), 4 if lit else 3)
	ci.draw_circle(r.position + Vector2(46, 46), 20.0, col)
	ci.draw_arc(r.position + Vector2(46, 46), 20.0, PI * 1.1, PI * 1.9, 12, Color(1, 1, 1, 0.5), 3.0, true)
	ci.draw_string(Tok.FONT_BOLD, r.position + Vector2(84, 58), name, HORIZONTAL_ALIGNMENT_LEFT, 200, 40, Tok.IVORY)
	ci.draw_string(Tok.FONT, r.position + Vector2(250, 70), str(score), HORIZONTAL_ALIGNMENT_CENTER, 140, 78, Tok.GOLD if lit else Tok.IVORY)

# ---- additional controls ---------------------------------------------------------------------------

## Responsive scale factor for control sizes (designed at 1080 px wide).
static func unit(vp: Vector2) -> float:
	return clampf(vp.x / 1080.0, 0.7, 1.6)

## Short haptic pulse for a control press (respects the vibration setting inside Save.haptic).
static func buzz(ms: int = 10) -> void:
	Save.haptic(ms)

## Steering wheel. `angle` in radians (-1.2..1.2 typical); `down` while a finger holds it.
static func steering_wheel(ci: CanvasItem, c: Vector2, r: float, angle: float, down: bool, col: Color = Tok.RED, disabled: bool = false) -> void:
	var rim := Tok.MUTED if disabled else Tok.IVORY
	ci.draw_circle(c + Vector2(0, 10), r + 4.0, Color(0, 0, 0, 0.32))
	ci.draw_circle(c, r, Color(Tok.INK_DEEP, 0.7))
	ci.draw_set_transform(c, angle, Vector2.ONE)
	ci.draw_arc(Vector2.ZERO, r * 0.86, 0.0, TAU, 56, Color(rim, 0.95), r * 0.16, true)
	ci.draw_arc(Vector2.ZERO, r * 0.86, -PI * 0.5 - 0.18, -PI * 0.5 + 0.18, 8, col, r * 0.18, true)   # top marker
	for a in [PI * 0.0, PI * 0.5, PI * 1.0]:
		ci.draw_line(Vector2.ZERO, Vector2(cos(a), sin(a)) * r * 0.8, Color(rim, 0.9), r * 0.12, true)
	ci.draw_circle(Vector2.ZERO, r * 0.22, Color(col, 0.95) if not disabled else Tok.SLATE_HI)
	ci.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	if down:
		ci.draw_arc(c, r + 6.0, 0.0, TAU, 48, Color(Tok.GOLD, 0.85), 5.0, true)

## Pedal (accelerator, brake, handbrake). kind: gas | brake | handbrake. state as round_button.
static func pedal(ci: CanvasItem, rect: Rect2, kind: String, col: Color, state: Dictionary = {}) -> void:
	var down: bool = state.get("down", false)
	var dis: bool = state.get("disabled", false)
	var cd: float = state.get("cooldown", 0.0)
	var face := col.darkened(0.55).lerp(Tok.MUTED, 0.2) if dis else col
	var dy := 6.0 if down else 0.0
	ArtLib.rr(ci, Rect2(rect.position + Vector2(0, 12), rect.size), Color(0, 0, 0, 0.32), 30)
	ArtLib.rr(ci, Rect2(rect.position + Vector2(0, 7), rect.size), face.darkened(0.5), 30)
	ArtLib.rr(ci, Rect2(rect.position + Vector2(0, dy), rect.size), face, 30)
	for i in 4:    # grip ribs
		var y := rect.position.y + dy + rect.size.y * (0.2 + i * 0.2)
		ci.draw_line(Vector2(rect.position.x + 22, y), Vector2(rect.end.x - 22, y), Color(0, 0, 0, 0.14), 4.0)
	icon(ci, kind if kind != "handbrake" else "brake", rect.get_center() + Vector2(0, dy), minf(rect.size.x, rect.size.y) * 0.3, Tok.IVORY if not dis else Color(Tok.IVORY, 0.4), face.darkened(0.55))
	if cd > 0.0:
		ArtLib.rr(ci, Rect2(rect.position, Vector2(rect.size.x, rect.size.y * cd)), Color(0, 0, 0, 0.45), 30)

## Dodge / roll icon button shortcut.
static func dodge_button(ci: CanvasItem, c: Vector2, r: float, col: Color, state: Dictionary = {}) -> void:
	round_button(ci, c, r, col, "dodge", state)

## Tap target (ring that pulses). `life` 0..1 is its remaining time, `hit` flashes green.
static func tap_target(ci: CanvasItem, c: Vector2, r: float, col: Color, life: float = 1.0, hit: bool = false) -> void:
	ci.draw_circle(c + Vector2(0, 8), r, Color(0, 0, 0, 0.3))
	ci.draw_circle(c, r, Tok.GREEN if hit else col)
	ci.draw_circle(c, r * 0.72, Color(1, 1, 1, 0.18))
	ci.draw_arc(c, r + 10.0, -PI * 0.5, -PI * 0.5 + TAU * clampf(life, 0.0, 1.0), 40, Tok.GOLD, 7.0, true)
	ci.draw_circle(c, r * 0.18, Tok.IVORY)

## Precision aiming control: a fine-adjust dial. `value` -1..1 shows the nudge position, arrows highlight on `dir` (-1/0/1).
static func precision_aim(ci: CanvasItem, rect: Rect2, value: float, dir: int, col: Color = Tok.GOLD, disabled: bool = false) -> void:
	ArtLib.rr(ci, Rect2(rect.position + Vector2(0, 6), rect.size), Color(0, 0, 0, 0.3), int(rect.size.y * 0.5))
	ArtLib.rr(ci, rect, Color(Tok.INK_DEEP, 0.9), int(rect.size.y * 0.5), Color(Tok.IVORY, 0.2 if disabled else 0.4), 3)
	var cy := rect.get_center().y
	var a := rect.size.y * 0.22
	var lx := rect.position.x + rect.size.y * 0.55
	var rx := rect.end.x - rect.size.y * 0.55
	var on_l := dir < 0
	var on_r := dir > 0
	ci.draw_colored_polygon(PackedVector2Array([Vector2(lx - a, cy), Vector2(lx + a * 0.6, cy - a), Vector2(lx + a * 0.6, cy + a)]), col if on_l else Color(Tok.IVORY, 0.35 if disabled else 0.8))
	ci.draw_colored_polygon(PackedVector2Array([Vector2(rx + a, cy), Vector2(rx - a * 0.6, cy - a), Vector2(rx - a * 0.6, cy + a)]), col if on_r else Color(Tok.IVORY, 0.35 if disabled else 0.8))
	var x0 := lx + a * 2.0
	var x1 := rx - a * 2.0
	for i in 21:
		var x := lerpf(x0, x1, i / 20.0)
		var tall := 0.5 if i % 5 == 0 else 0.25
		ci.draw_line(Vector2(x, cy - rect.size.y * tall * 0.5), Vector2(x, cy + rect.size.y * tall * 0.5), Color(Tok.IVORY, 0.35), 2.0)
	var mx := lerpf(x0, x1, clampf(value * 0.5 + 0.5, 0.0, 1.0))
	ci.draw_line(Vector2(mx, cy - rect.size.y * 0.36), Vector2(mx, cy + rect.size.y * 0.36), col if not disabled else Tok.MUTED, 5.0, true)

## Drag indicator: a pull-back arrow from `start` to `now`, strongest when `power` is 1. Typically drawn for slingshot-style shots.
static func drag_indicator(ci: CanvasItem, start: Vector2, now: Vector2, power: float, col: Color = Tok.GOLD) -> void:
	var d := now - start
	if d.length() < 6.0:
		return
	var n := d.normalized()
	var dots := int(d.length() / 28.0)
	for i in dots:
		var p := start + n * (i + 0.5) * 28.0
		ci.draw_circle(p, 5.0 + 5.0 * float(i) / maxf(dots, 1), Color(col, 0.35 + 0.55 * power))
	ci.draw_circle(start, 16.0, Color(Tok.IVORY, 0.9))
	ci.draw_arc(now, 24.0, 0.0, TAU, 20, Color(col, 0.9), 5.0, true)

## Large reaction pad with a countdown/ready tint. `ready` turns it green, `false_start` red.
static func reaction_pad(ci: CanvasItem, rect: Rect2, label: String, ready: bool, false_start: bool, down: bool = false) -> void:
	var col := Tok.GREEN if ready else (Tok.RED if false_start else Tok.SLATE_HI)
	pad(ci, rect, col, label, {"down": down})

## Two-button steering (left/right chevrons). dir: -1 left held, 1 right held, 0 none.
static func steer_buttons(ci: CanvasItem, left_c: Vector2, right_c: Vector2, r: float, dir: int, col: Color, disabled: bool = false) -> void:
	round_button(ci, left_c, r, col, "steer_left", {"down": dir < 0, "disabled": disabled})
	round_button(ci, right_c, r, col, "steer_right", {"down": dir > 0, "disabled": disabled})
