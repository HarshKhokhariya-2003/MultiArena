extends CanvasLayer
## Scene transitions with a short fade. `args` carries values to the next scene.

var args: Dictionary = {}
var _fade: ColorRect
var _busy := false

func _ready() -> void:
	layer = 100
	_fade = ColorRect.new()
	_fade.color = Color("141923")
	_fade.modulate.a = 0.0
	_fade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_fade.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(_fade)

func go(path: String, new_args: Dictionary = {}) -> void:
	if _busy:
		return
	_busy = true
	args = new_args
	var dur := 0.0 if bool(Save.setting("reduce_motion")) else 0.14
	_fade.mouse_filter = Control.MOUSE_FILTER_STOP
	var t := create_tween()
	t.tween_property(_fade, "modulate:a", 1.0, dur)
	await t.finished
	var err := get_tree().change_scene_to_file(path)
	if err != OK:
		push_error("Router: cannot load %s (%d)" % [path, err])
	await get_tree().process_frame
	var t2 := create_tween()
	t2.tween_property(_fade, "modulate:a", 0.0, dur)
	await t2.finished
	_fade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_busy = false
