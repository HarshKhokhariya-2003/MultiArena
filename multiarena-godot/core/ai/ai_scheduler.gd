class_name AiScheduler
extends RefCounted
## Delayed AI actions that cancel safely. A callback runs only if cancel_all() was not called after it was scheduled.

var _tree: SceneTree
var _gen := 0

func _init(tree: SceneTree) -> void:
	_tree = tree

func after(seconds: float, action: Callable) -> void:
	var g := _gen
	await _tree.create_timer(maxf(seconds, 0.0), true, false, false).timeout
	if g == _gen:
		action.call()

func cancel_all() -> void:
	_gen += 1
