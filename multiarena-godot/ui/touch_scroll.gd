class_name TouchScroll
extends Node
## Finger-drag scrolling for a ScrollContainer whose children are Buttons. Buttons swallow the touch, so the container never sees the
## drag by itself. This node watches touches inside the container, scrolls it once the finger has moved a little, and cancels any
## button press that started under the finger so a scroll is never also a tap.

const THRESHOLD := 24.0

var target: ScrollContainer
var _active := false
var _moved := false
var _acc := Vector2.ZERO
## Axis of the current gesture ('h', 'v' or ''), shared by nested scrollers so a sideways swipe on a horizontal row does not also scroll the page.
static var axis := ""

static func attach(sc: ScrollContainer) -> TouchScroll:
	var t := TouchScroll.new()
	t.target = sc
	sc.add_child(t)
	return t

func _input(e: InputEvent) -> void:
	if target == null or not target.is_visible_in_tree():
		return
	if e is InputEventScreenTouch:
		var te := e as InputEventScreenTouch
		if te.pressed:
			_active = target.get_global_rect().has_point(te.position)
			axis = ""
			_moved = false
			_acc = Vector2.ZERO
		else:
			_active = false
	elif e is InputEventScreenDrag and _active:
		var de := e as InputEventScreenDrag
		if not _moved:
			_acc += de.relative
			if _acc.length() < THRESHOLD:
				return
			_moved = true
			if axis == "":
				axis = "h" if absf(_acc.x) > absf(_acc.y) else "v"
			_cancel_presses()
			_scroll(_acc)
		else:
			_scroll(de.relative)

func _scroll(rel: Vector2) -> void:
	if target.vertical_scroll_mode != ScrollContainer.SCROLL_MODE_DISABLED and axis != "h":
		target.scroll_vertical -= int(rel.y)
	if target.horizontal_scroll_mode != ScrollContainer.SCROLL_MODE_DISABLED and axis != "v":
		target.scroll_horizontal -= int(rel.x)

func _cancel_presses() -> void:
	for n in target.find_children("*", "BaseButton", true, false):
		var b := n as BaseButton
		if not b.disabled:
			b.disabled = true
			b.disabled = false
