class_name StickInput
extends RefCounted
## Floating joystick maths: the stick centre is where the finger first landed. `value` is a vector of length 0..1 after the dead zone.

var radius := 140.0
var dead_zone := 0.12
var center := Vector2.ZERO
var value := Vector2.ZERO
var active := false

func _init(r: float = 140.0, dz: float = 0.12) -> void:
	radius = r
	dead_zone = dz

func begin(pos: Vector2) -> void:
	center = pos
	active = true
	value = Vector2.ZERO

func move(pos: Vector2) -> void:
	if not active:
		return
	var v := (pos - center) / radius
	var len := v.length()
	if len > 1.0:
		v = v / len
		len = 1.0
	if len < dead_zone:
		value = Vector2.ZERO
	else:
		value = v.normalized() * ((len - dead_zone) / (1.0 - dead_zone))

func end() -> void:
	active = false
	value = Vector2.ZERO
