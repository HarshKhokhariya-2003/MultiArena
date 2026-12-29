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

## Android Back: pause or leave a game, step out of a menu to Home, quit from Home.
func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_GO_BACK_REQUEST:
		on_back()

func on_back() -> void:
	if _busy:
		return
	var s := get_tree().current_scene
	if s == null:
		return
	var p := s.scene_file_path
	if p.ends_with("home.tscn") or p.ends_with("splash.tscn"):
		get_tree().quit()
		return
	if s is GameBase:
		var g := s as GameBase
		match g.life.state:
			MatchLifecycle.State.PLAYING, MatchLifecycle.State.COUNTDOWN:
				g.pause_game()
			MatchLifecycle.State.PAUSED:
				g.resume_game()
			_:
				g.exit_game()
		return
	go("res://scenes/home/home.tscn")
