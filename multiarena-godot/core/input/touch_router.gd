class_name TouchRouter
extends RefCounted
## Routes raw screen touches to players by *touch index*. A touch belongs to the player whose zone it started in and keeps
## that owner until released, even if it drags into the other zone. Works only with InputEventScreenTouch/Drag, never mouse.

signal touch_began(player: int, index: int, pos: Vector2)
signal touch_moved(player: int, index: int, pos: Vector2, relative: Vector2)
signal touch_ended(player: int, index: int, pos: Vector2, start: Vector2, held_ms: int, cancelled: bool)

## Each zone: {"player": int, "rect": Rect2}. First matching zone wins.
var zones: Array[Dictionary] = []
var max_per_player := 99
var _touches: Dictionary = {}  # index -> {player, start, begin_ms}

func set_zones(z: Array[Dictionary]) -> void:
	zones = z

func owner_of(index: int) -> int:
	return int((_touches[index] as Dictionary)["player"]) if _touches.has(index) else -1

func count_for(player: int) -> int:
	var n := 0
	for k in _touches:
		if int((_touches[k] as Dictionary)["player"]) == player:
			n += 1
	return n

func active_count() -> int:
	return _touches.size()

func _zone_player(pos: Vector2) -> int:
	for z in zones:
		if (z["rect"] as Rect2).has_point(pos):
			return int(z["player"])
	return -1

## Feed every input event. Returns true when the event was a touch event this router handled.
func handle(e: InputEvent, now_ms: int = -1) -> bool:
	if now_ms < 0:
		now_ms = Time.get_ticks_msec()
	if e is InputEventScreenTouch:
		var t := e as InputEventScreenTouch
		if t.canceled:
			_end(t.index, t.position, true, now_ms)
			return true
		if t.pressed:
			if _touches.has(t.index):
				return true  # duplicate down for an index we already own
			var p := _zone_player(t.position)
			if p < 0 or count_for(p) >= max_per_player:
				return false
			_touches[t.index] = {"player": p, "start": t.position, "begin_ms": now_ms}
			touch_began.emit(p, t.index, t.position)
		else:
			_end(t.index, t.position, false, now_ms)
		return true
	if e is InputEventScreenDrag:
		var d := e as InputEventScreenDrag
		if _touches.has(d.index):
			touch_moved.emit(int((_touches[d.index] as Dictionary)["player"]), d.index, d.position, d.relative)
			return true
	return false

func _end(index: int, pos: Vector2, cancelled: bool, now_ms: int) -> void:
	if not _touches.has(index):
		return
	var info: Dictionary = _touches[index]
	_touches.erase(index)
	touch_ended.emit(int(info["player"]), index, pos, info["start"], now_ms - int(info["begin_ms"]), cancelled)

## Cancels every active touch (app backgrounded, pause, scene exit).
func cancel_all() -> void:
	for k in _touches.keys():
		var info: Dictionary = _touches[k]
		touch_ended.emit(int(info["player"]), int(k), info["start"], info["start"], 0, true)
	_touches.clear()
