class_name TestCase
extends RefCounted
## Base class for unit tests. Methods named test_* are run by tests/run_all.gd; they may await.

var tree: SceneTree
var failures: Array[String] = []
var checks := 0

func node(path: String) -> Node:
	return tree.root.get_node(path)

func ok(cond: bool, msg: String) -> void:
	checks += 1
	if not cond:
		failures.append(msg)

func eq(a: Variant, b: Variant, msg: String) -> void:
	checks += 1
	if a != b:
		failures.append("%s (got %s, expected %s)" % [msg, str(a), str(b)])

func near(a: float, b: float, eps: float, msg: String) -> void:
	checks += 1
	if absf(a - b) > eps:
		failures.append("%s (got %f, expected %f)" % [msg, a, b])

func touch_down(idx: int, pos: Vector2) -> InputEventScreenTouch:
	var e := InputEventScreenTouch.new()
	e.index = idx
	e.position = pos
	e.pressed = true
	return e

func touch_up(idx: int, pos: Vector2) -> InputEventScreenTouch:
	var e := touch_down(idx, pos)
	e.pressed = false
	return e

func drag(idx: int, pos: Vector2, rel: Vector2) -> InputEventScreenDrag:
	var e := InputEventScreenDrag.new()
	e.index = idx
	e.position = pos
	e.relative = rel
	return e

func wait(seconds: float) -> void:
	await tree.create_timer(seconds).timeout

## Waits real elapsed milliseconds (timers use scaled frame time and can lag in headless runs).
func wait_ms(ms: int) -> void:
	var end := Time.get_ticks_msec() + ms
	while Time.get_ticks_msec() < end:
		await tree.process_frame
