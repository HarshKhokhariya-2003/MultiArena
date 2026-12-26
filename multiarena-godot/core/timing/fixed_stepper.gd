class_name FixedStepper
extends RefCounted
## Accumulates frame time into fixed simulation steps. Caps steps per frame so a slow frame cannot cause a spiral.

var step := 1.0 / 120.0
var max_steps := 8
var _acc := 0.0

func _init(step_seconds: float = 1.0 / 120.0, max_per_frame: int = 8) -> void:
	step = step_seconds
	max_steps = max_per_frame

## Returns how many fixed steps to run for this frame.
func advance(delta: float) -> int:
	_acc += minf(delta, step * max_steps)
	var n := int(_acc / step)
	n = mini(n, max_steps)
	_acc -= n * step
	return n

## 0..1 position between the last and next step, for render interpolation.
func alpha() -> float:
	return _acc / step

func reset() -> void:
	_acc = 0.0
