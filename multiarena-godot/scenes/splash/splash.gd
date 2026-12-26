extends Control
## Stage A smoke scene: proves the Godot project boots, renders and reads touch input.

var _touches: Dictionary = {}

func _ready() -> void:
	print("MULTIARENA_BOOT godot=", Engine.get_version_info().string, " renderer=", RenderingServer.get_video_adapter_api_version())

func _input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		if event.pressed:
			_touches[event.index] = event.position
		else:
			_touches.erase(event.index)
		queue_redraw()
	elif event is InputEventScreenDrag:
		_touches[event.index] = event.position
		queue_redraw()

func _draw() -> void:
	draw_rect(Rect2(Vector2.ZERO, size), Color("202632"))
	for i in _touches:
		draw_circle(_touches[i], 70.0, Color("F0524D") if i % 2 == 0 else Color("397FE8"))
