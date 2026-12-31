class_name GameTile
extends Control
## Collection tile: the game's illustrated thumbnail, a floating title plate, a favourite heart and an availability tag.

signal chosen(id: String)

var game: Dictionary
var status := "soon"
var _down := false
var _press_pos := Vector2.ZERO
var _moved := false
var _ov: Control

func setup(g: Dictionary) -> GameTile:
	game = g
	status = Games.status(g)
	custom_minimum_size = Vector2(450, 400)
	mouse_filter = Control.MOUSE_FILTER_PASS
	pivot_offset = custom_minimum_size * 0.5
	_ov = _Face.new()
	_ov.tile = self
	_ov.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_ov.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_ov)
	return self

# ---- baked tiles ------------------------------------------------------------------------------------
# A tile is a thumbnail + shade + title plate (+ tag): ~10 draw commands. Painted once into a texture per game and size
# (SubViewport UPDATE_ONCE) so scrolling the collection costs one quad per tile. Only the favourite heart stays live.
const BAKE_SCALE := 1.5
static var _bakes: Dictionary = {}
static var _budget_frame := -1
static var _budget_used := 0
## Profiling switch only: `user://no_bake` present disables baking so before/after can be measured on one build.
static var _no_bake := FileAccess.file_exists("user://no_bake")

class _Static extends Control:
	var game: Dictionary
	var status := "ready"
	func _draw() -> void:
		GameTile.paint_static(self, size, game, status)

static func paint_static(ci: CanvasItem, s: Vector2, game: Dictionary, status: String) -> void:
	# soft shade so the plate and heart read on any art
	ci.draw_polygon(PackedVector2Array([Vector2(0, s.y * 0.55), Vector2(s.x, s.y * 0.55), Vector2(s.x, s.y - 30), Vector2(0, s.y - 30)]),
			PackedColorArray([Color(0, 0, 0, 0), Color(0, 0, 0, 0), Color(0.05, 0.08, 0.13, 0.55), Color(0.05, 0.08, 0.13, 0.55)]))
	var plate := Rect2(Vector2(14, s.y - 86), Vector2(s.x - 28, 72))
	ArtLib.rr(ci, plate, Color(Tok.INK_DEEP, 0.82), 24)
	var title: String = game["title"]
	var fs := 46
	while Tok.FONT.get_string_size(title, HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x > plate.size.x - 36 and fs > 28:
		fs -= 2
	ci.draw_string(Tok.FONT, plate.position + Vector2(0, plate.size.y * 0.5 + fs * 0.34), title, HORIZONTAL_ALIGNMENT_CENTER, plate.size.x, fs, Tok.IVORY)
	if status != "ready":
		var label := "SOON" if status == "soon" else "REBUILDING"
		var tw := Tok.FONT_BOLD.get_string_size(label, HORIZONTAL_ALIGNMENT_LEFT, -1, 30).x + 36
		var rb := Rect2(Vector2(18, 18), Vector2(tw, 50))
		ArtLib.rr(ci, rb, Tok.GOLD if status == "rebuilding" else Tok.MUTED, 25)
		ci.draw_string(Tok.FONT_BOLD, rb.position + Vector2(0, 36), label, HORIZONTAL_ALIGNMENT_CENTER, rb.size.x, 30, Tok.INK)

static func bake_key(game: Dictionary, status: String, size: Vector2) -> String:
	return "%s|%d|%d|%s" % [game["id"], int(size.x), int(size.y), status]

## Returns {"tex": Texture2D, "frame": int} for this tile look, starting the one-off bake if needed. Null when no SceneTree.
static func bake(game: Dictionary, status: String, size: Vector2) -> Dictionary:
	if _no_bake:
		return {}
	var key := bake_key(game, status, size)
	if _bakes.has(key):
		return _bakes[key]
	var loop := Engine.get_main_loop()
	if not (loop is SceneTree) or size.x < 8.0 or size.y < 8.0:
		return {}
	# At most 2 new bakes per frame, so opening the collection never stalls on 27 renders at once.
	var fr := Engine.get_frames_drawn()
	if fr != _budget_frame:
		_budget_frame = fr
		_budget_used = 0
	if _budget_used >= 2:
		return {}
	_budget_used += 1
	var vp := SubViewport.new()
	vp.size = Vector2i(size * BAKE_SCALE)
	vp.transparent_bg = true
	vp.disable_3d = true
	vp.render_target_update_mode = SubViewport.UPDATE_ONCE
	var holder := Control.new()
	holder.size = size
	holder.scale = Vector2(BAKE_SCALE, BAKE_SCALE)
	vp.add_child(holder)
	var card := ThumbCard.new().setup(game["id"], 30.0, 0.5 if status == "soon" else 0.0)
	card.size = size
	holder.add_child(card)
	var st := _Static.new()
	st.game = game
	st.status = status
	st.size = size
	holder.add_child(st)
	(loop as SceneTree).root.add_child.call_deferred(vp)
	var d := {"tex": vp.get_texture(), "frame": Engine.get_frames_drawn()}
	_bakes[key] = d
	return d

class _Face extends Control:
	var tile: GameTile
	func _process(_d: float) -> void:
		# only tiles near the screen bake (the rest wait until they scroll close)
		var gr := get_global_rect()
		var vr := get_viewport_rect().grow(600.0)
		if not vr.intersects(gr):
			return
		var b := GameTile.bake(tile.game, tile.status, size)
		if not b.is_empty() and Engine.get_frames_drawn() > int(b["frame"]) + 2:
			set_process(false)
			queue_redraw()
	func _ready() -> void:
		set_process(true)
	func _draw() -> void:
		var s := size
		var b: Dictionary = GameTile._bakes.get(GameTile.bake_key(tile.game, tile.status, s), {})
		if not b.is_empty() and Engine.get_frames_drawn() > int(b["frame"]) + 2:
			draw_texture_rect(b["tex"], Rect2(Vector2.ZERO, s), false)
		else:
			# first frames while the bake renders: draw it directly
			var tex := ThumbCard.texture_for(tile.game["id"])
			if tex != null:
				draw_texture_rect(tex, Rect2(Vector2.ZERO, s), false, Color(1, 1, 1) if tile.status != "soon" else Color(0.6, 0.62, 0.68))
			GameTile.paint_static(self, s, tile.game, tile.status)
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
