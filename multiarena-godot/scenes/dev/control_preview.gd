extends Control
## Internal control gallery: every ControlArt control in each state (top), plus a live multi-touch panel (bottom) where each
## control reacts to its own touch index at the same time. Open from Settings > About (tap the version line 5 times) or run the scene.

var _vp := Vector2(1080, 2400)
var _touches: Dictionary = {}     # touch index -> role
var _stick_c := Vector2.ZERO
var _stick_p := Vector2.ZERO
var _stick_on := false
var _wheel := 0.0
var _slider := 0.2
var _spin := Vector2.ZERO
var _btn_down: Dictionary = {}
var _cool := 0.0
var _clock := 0.0
var _scroll := 0.0
var _fps_label := 0.0

func _ready() -> void:
	var bd := Backdrop.new()
	bd.show_behind_parent = true
	add_child(bd)
	var back := IconButton.new()
	back.kind = "back"
	back.position = Vector2(20, 20)
	back.pressed.connect(func() -> void: Router.go("res://scenes/settings/settings.tscn"))
	add_child(back)
	mouse_filter = Control.MOUSE_FILTER_STOP

func _process(delta: float) -> void:
	_clock += delta
	_cool = maxf(0.0, _cool - delta * 0.5)
	queue_redraw()

func _live_rects() -> Dictionary:
	var y := _vp.y - 560.0
	return {
		"stick": Rect2(0, y, 440, 560),
		"attack": Rect2(Vector2(560, y + 60) - Vector2(100, 100), Vector2(200, 200)),
		"guard": Rect2(Vector2(790, y + 60) - Vector2(100, 100), Vector2(200, 200)),
		"boost": Rect2(Vector2(560, y + 300) - Vector2(100, 100), Vector2(200, 200)),
		"dodge": Rect2(Vector2(790, y + 300) - Vector2(100, 100), Vector2(200, 200)),
		"slider": Rect2(950, y + 20, 90, 500),
		"wheel": Rect2(Vector2(220, y - 160) - Vector2(150, 150), Vector2(300, 300)),
		"spin": Rect2(Vector2(870, y - 170) - Vector2(100, 100), Vector2(200, 200)),
	}

func _role_at(p: Vector2) -> String:
	var rs := _live_rects()
	for k in ["attack", "guard", "boost", "dodge", "slider", "spin", "wheel", "stick"]:
		if (rs[k] as Rect2).has_point(p):
			return k
	return ""

func _input(e: InputEvent) -> void:
	if e is InputEventScreenTouch:
		var t := e as InputEventScreenTouch
		if t.pressed:
			var role := _role_at(t.position)
			if role == "":
				return
			_touches[t.index] = role
			ControlArt.buzz(8)
			_apply(role, t.position, true)
		elif _touches.has(t.index):
			var r: String = _touches[t.index]
			_touches.erase(t.index)
			_release(r)
	elif e is InputEventScreenDrag and _touches.has((e as InputEventScreenDrag).index):
		_apply(_touches[(e as InputEventScreenDrag).index], (e as InputEventScreenDrag).position, false)

func _apply(role: String, pos: Vector2, begin: bool) -> void:
	var rs := _live_rects()
	match role:
		"stick":
			if begin:
				_stick_c = pos
				_stick_on = true
			_stick_p = _stick_c + (pos - _stick_c).limit_length(140.0)
		"wheel":
			var c := (rs["wheel"] as Rect2).get_center()
			_wheel = clampf((pos.x - c.x) / 150.0, -1.0, 1.0) * 1.2
		"slider":
			var r: Rect2 = rs["slider"]
			_slider = clampf(1.0 - (pos.y - r.position.y) / r.size.y, 0.0, 1.0)
		"spin":
			var c2 := (rs["spin"] as Rect2).get_center()
			_spin = ((pos - c2) / 80.0).limit_length(1.0)
		_:
			_btn_down[role] = true
			if role == "boost":
				_cool = 1.0

func _release(role: String) -> void:
	match role:
		"stick":
			_stick_on = false
		"wheel":
			_wheel = 0.0
		"slider", "spin":
			pass
		_:
			_btn_down[role] = false

func _label(p: Vector2, t: String) -> void:
	draw_string(Tok.BODY, p, t, HORIZONTAL_ALIGNMENT_LEFT, -1, 24, Tok.MUTED)

func _draw() -> void:
	_vp = size
	draw_string(Tok.FONT, Vector2(0, 100), "CONTROL PREVIEW", HORIZONTAL_ALIGNMENT_CENTER, _vp.x, 64, Tok.IVORY)
	var col := Tok.RED
	var x0 := 70.0
	var y := 200.0
	# --- state gallery
	var states := [["normal", {}], ["pressed", {"down": true}], ["active", {"active": true}], ["disabled", {"disabled": true}], ["cooldown", {"cooldown": 0.6}]]
	_label(Vector2(x0, y), "ROUND BUTTONS: normal · pressed · active · disabled · cooldown")
	for i in states.size():
		ControlArt.round_button(self, Vector2(x0 + 80 + i * 195, y + 110), 70.0, col, "attack" if i % 2 == 0 else "guard", states[i][1])
	y += 205.0
	for i in states.size():
		var icons := ["boost", "dodge", "charge", "brake", "gas"]
		ControlArt.round_button(self, Vector2(x0 + 80 + i * 195, y + 60), 70.0, Tok.BLUE, icons[i], states[i][1])
	y += 150.0
	_label(Vector2(x0, y), "JOYSTICK idle · active · D-PAD idle · pressed")
	ControlArt.joystick(self, Vector2(x0 + 110, y + 140), 100.0, Vector2.ZERO, false, col)
	ControlArt.joystick(self, Vector2(x0 + 340, y + 150), 100.0, Vector2(x0 + 400, y + 110), true, col)
	ControlArt.dpad(self, Vector2(x0 + 590, y + 150), 200.0, Vector2i.ZERO, col)
	ControlArt.dpad(self, Vector2(x0 + 840, y + 150), 200.0, Vector2i(1, 0), col)
	y += 290.0
	_label(Vector2(x0, y), "STEERING WHEEL · STEER BUTTONS · PEDALS (gas, brake, handbrake)")
	ControlArt.steering_wheel(self, Vector2(x0 + 100, y + 130), 90.0, 0.5, true, col)
	ControlArt.steer_buttons(self, Vector2(x0 + 290, y + 130), Vector2(x0 + 440, y + 130), 62.0, 1, col)
	ControlArt.pedal(self, Rect2(x0 + 540, y + 40, 130, 190), "gas", Tok.GREEN)
	ControlArt.pedal(self, Rect2(x0 + 690, y + 40, 130, 190), "brake", Tok.RED, {"down": true})
	ControlArt.pedal(self, Rect2(x0 + 840, y + 40, 130, 190), "handbrake", Tok.GOLD, {"disabled": true})
	y += 250.0
	_label(Vector2(x0, y), "POWER · SPIN · PRECISION · DRAG · TAP · REACTION")
	ControlArt.power_slider(self, Rect2(x0, y + 30, 70, 230), 0.65, Tok.GREEN, true)
	ControlArt.spin_selector(self, Vector2(x0 + 220, y + 140), 80.0, Vector2(0.3, -0.4), true)
	ControlArt.precision_aim(self, Rect2(x0 + 340, y + 90, 380, 90), 0.3, 1)
	ControlArt.drag_indicator(self, Vector2(x0 + 780, y + 220), Vector2(x0 + 900, y + 80), 0.7)
	ControlArt.tap_target(self, Vector2(x0 + 960, y + 210), 40.0, Tok.PURPLE, fposmod(_clock * 0.5, 1.0), false)
	y += 250.0
	ControlArt.reaction_pad(self, Rect2(x0, y, 440, 150), "TAP!", true, false)
	ControlArt.reaction_pad(self, Rect2(x0 + 480, y, 440, 150), "WAIT", false, true)
	# --- live multi-touch panel
	var rs := _live_rects()
	var py := (rs["stick"] as Rect2).position.y
	draw_rect(Rect2(0, py - 330, _vp.x, _vp.y - py + 360), Color(0, 0, 0, 0.35))
	_label(Vector2(20, py - 305), "LIVE: touch several controls at the same time")
	var sc: Vector2 = _stick_c if _stick_on else Vector2(220, py + 280)
	ControlArt.joystick(self, sc, 140.0, _stick_p if _stick_on else sc, _stick_on, col)
	ControlArt.steering_wheel(self, (rs["wheel"] as Rect2).get_center(), 130.0, _wheel, _touches.values().has("wheel"), col)
	ControlArt.round_button(self, (rs["attack"] as Rect2).get_center(), 90.0, Tok.RED, "attack", {"down": _btn_down.get("attack", false)})
	ControlArt.round_button(self, (rs["guard"] as Rect2).get_center(), 90.0, Tok.SLATE_HI, "guard", {"down": _btn_down.get("guard", false), "active": _btn_down.get("guard", false)})
	ControlArt.round_button(self, (rs["boost"] as Rect2).get_center(), 90.0, Tok.GOLD, "boost", {"down": _btn_down.get("boost", false), "cooldown": _cool})
	ControlArt.round_button(self, (rs["dodge"] as Rect2).get_center(), 90.0, Tok.BLUE, "dodge", {"down": _btn_down.get("dodge", false)})
	ControlArt.power_slider(self, rs["slider"], _slider, Tok.GREEN, true, _touches.values().has("slider"))
	ControlArt.spin_selector(self, (rs["spin"] as Rect2).get_center(), 80.0, _spin, _touches.values().has("spin"))
	draw_string(Tok.BODY, Vector2(20, _vp.y - 20), "active touches: %d" % _touches.size(), HORIZONTAL_ALIGNMENT_LEFT, -1, 28, Tok.GOLD)
