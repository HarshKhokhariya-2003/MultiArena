class_name Backdrop
extends Control
## Shell background: the arcade hall. Midnight gradient, a warm spotlight from above, a faint perspective floor and dust.
## No player-colour split. Games that have their own environment replace it. Static unless `animate` is set.

@export var animate := false
## The perspective floor (a darker band with grid lines at two thirds of the height). The splash turns it off.
@export var floor_grid := true
## Optional environment tint (e.g. a game's accent). Alpha is applied internally.
@export var tint := Tok.SLATE_HI
var _t := 0.0

## Draws the artwork into a CanvasItem (used live when animated, or once into a cached texture when static).
class Art extends Control:
	var owner_bd: Backdrop
	func _draw() -> void:
		owner_bd.paint(self, size)

var _vp: SubViewport
var _shown: TextureRect

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var live := animate and not bool(Save.setting("reduce_motion"))
	set_process(live)
	if live:
		resized.connect(queue_redraw)
		return
	# Static backdrop: render the ~60 draw commands once into a texture so every later frame costs a single quad.
	_vp = SubViewport.new()
	_vp.transparent_bg = false
	_vp.disable_3d = true
	_vp.render_target_update_mode = SubViewport.UPDATE_ONCE
	add_child(_vp)
	var art := Art.new()
	art.owner_bd = self
	art.mouse_filter = Control.MOUSE_FILTER_IGNORE
	art.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_vp.add_child(art)
	_shown = TextureRect.new()
	_shown.texture = _vp.get_texture()
	_shown.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_shown.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_shown.stretch_mode = TextureRect.STRETCH_SCALE
	_shown.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_shown)
	resized.connect(_refresh)
	_refresh.call_deferred()

func _refresh() -> void:
	if _vp == null:
		return
	var sz := Vector2i(maxi(int(size.x), 2), maxi(int(size.y), 2))
	if _vp.size != sz:
		_vp.size = sz
	_vp.render_target_update_mode = SubViewport.UPDATE_ONCE
	for c in _vp.get_children():
		(c as CanvasItem).queue_redraw()

func _process(delta: float) -> void:
	_t += delta
	queue_redraw()

func _draw() -> void:
	if _vp == null:
		paint(self, size)

func paint(ci: CanvasItem, s: Vector2) -> void:
	var top := Tok.INK_SOFT.lerp(tint, 0.25)
	var pts := PackedVector2Array([Vector2.ZERO, Vector2(s.x, 0), s, Vector2(0, s.y)])
	ci.draw_polygon(pts, PackedColorArray([top, top, Tok.INK_DEEP, Tok.INK_DEEP]))
	# spotlight cone from above the centre
	var cx := s.x * 0.5 + sin(_t * 0.35) * 40.0
	var cone := PackedVector2Array([Vector2(cx - s.x * 0.08, 0), Vector2(cx + s.x * 0.08, 0), Vector2(cx + s.x * 0.62, s.y * 0.78), Vector2(cx - s.x * 0.62, s.y * 0.78)])
	ci.draw_polygon(cone, PackedColorArray([Color(Tok.GOLD, 0.10), Color(Tok.GOLD, 0.10), Color(Tok.GOLD, 0.0), Color(Tok.GOLD, 0.0)]))
	# perspective floor
	var horizon := s.y * 0.66
	if floor_grid:
		_paint_floor(ci, s, horizon)
	_paint_rest(ci, s)

func _paint_floor(ci: CanvasItem, s: Vector2, horizon: float) -> void:
	ci.draw_rect(Rect2(0, horizon, s.x, s.y - horizon), Color(0, 0, 0, 0.22))
	for i in range(-7, 8):
		ci.draw_line(Vector2(s.x * 0.5 + i * s.x * 0.22, s.y), Vector2(s.x * 0.5 + i * s.x * 0.05, horizon), Color(Tok.IVORY, 0.05), 2.0)
	for j in 6:
		var y := horizon + (s.y - horizon) * pow(j / 6.0, 1.7)
		ci.draw_line(Vector2(0, y), Vector2(s.x, y), Color(Tok.IVORY, 0.05), 2.0)

func _paint_rest(ci: CanvasItem, s: Vector2) -> void:
	# edge vignette
	ci.draw_polygon(PackedVector2Array([Vector2.ZERO, Vector2(s.x, 0), Vector2(s.x, s.y * 0.14), Vector2(0, s.y * 0.14)]), PackedColorArray([Color(0, 0, 0, 0.35), Color(0, 0, 0, 0.35), Color(0, 0, 0, 0), Color(0, 0, 0, 0)]))
	ci.draw_polygon(PackedVector2Array([Vector2(0, s.y * 0.86), Vector2(s.x, s.y * 0.86), s, Vector2(0, s.y)]), PackedColorArray([Color(0, 0, 0, 0), Color(0, 0, 0, 0), Color(0, 0, 0, 0.4), Color(0, 0, 0, 0.4)]))
	for i in 16:
		var rng := RandomNumberGenerator.new()
		rng.seed = i * 977
		var p := Vector2(rng.randf() * s.x, fmod(rng.randf() * s.y - _t * (5.0 + rng.randf() * 9.0) + s.y * 4.0, s.y))
		ci.draw_circle(p, 2.0 + rng.randf() * 3.0, Color(Tok.GOLD, 0.10 + rng.randf() * 0.08))
