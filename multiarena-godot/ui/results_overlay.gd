class_name ResultsOverlay
extends Control
## Match result card. Sits in the lower part of the screen so the final board/arena stays readable above it.
## Emblem (crown / robot / people), verdict, one plate per player with a count-up score, a statistics line, Play Again / Home.
## Overrides (racing, pool, golf...) replace the plates with one centred result plate.

signal again_pressed
signal home_pressed

const CARD_W := 940.0
const CARD_H := 760.0

var _winner := -1
var _scores: Array = [0, 0]
var _names: Array = ["Player 1", "Player 2"]
var _title := ""
var _override := ""
var _stats := ""
var _vs_ai := false
var _reveal := 1.0          # 0..1 score count-up
var _intro := 1.0           # 0..1 card slide-in
var _card: Control
var _again: Button
var _home: Button
var _tween: Tween
var _confetti: Array[Dictionary] = []
var _burst_t := 0.0

func _init() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	theme = ArenaTheme.get_theme()
	mouse_filter = Control.MOUSE_FILTER_STOP
	visible = false

func _ready() -> void:
	_card = Control.new()
	_card.size = Vector2(CARD_W, CARD_H)
	_card.mouse_filter = Control.MOUSE_FILTER_PASS
	_card.draw.connect(_paint_card)
	add_child(_card)
	_again = _button("PLAY AGAIN", "ButtonGold", "restart", Tok.INK_DEEP)
	_again.pressed.connect(func() -> void: again_pressed.emit())
	_card.add_child(_again)
	_home = _button("HOME", "ButtonGhost", "home", Tok.GOLD)
	_home.pressed.connect(func() -> void: home_pressed.emit())
	_card.add_child(_home)
	resized.connect(_layout)
	_layout()

func _button(text: String, variation: String, glyph: String, gcol: Color) -> Button:
	var b := Button.new()
	b.text = text
	b.theme_type_variation = variation
	b.add_theme_font_size_override("font_size", 50)
	b.add_child(_glyph_host(glyph, gcol))
	return b

func _glyph_host(kind: String, col: Color) -> Control:
	var g := Glyph.Box.new(kind, col, 56.0)
	g.set_anchors_preset(Control.PRESET_CENTER_LEFT)
	g.offset_left = 34.0
	g.offset_right = 90.0
	g.offset_top = -33.0
	g.offset_bottom = 23.0
	return g

func _layout() -> void:
	if _card == null:
		return
	var vp := get_viewport_rect().size if is_inside_tree() else size
	var ins := SafeArea.insets(vp)
	var w := minf(CARD_W, vp.x - 80.0)
	_card.size = Vector2(w, CARD_H)
	_card.position = Vector2((vp.x - w) * 0.5, vp.y - CARD_H - ins.w - 70.0 + (1.0 - _intro) * 240.0)
	var by := CARD_H - 178.0
	var bw := (w - 72.0 - 24.0) * 0.5
	_again.position = Vector2(36.0, by)
	_again.size = Vector2(bw, 146.0)
	_home.position = Vector2(36.0 + bw + 24.0, by)
	_home.size = Vector2(bw, 146.0)

func _verdict_color() -> Color:
	if _winner == 0:
		return Tok.GREEN.lightened(0.15) if _vs_ai else Tok.RED
	if _winner == 1:
		return Tok.RED if _vs_ai else Tok.BLUE
	return Tok.GOLD

func show_result(winner: int, scores: Array, names: Array, stats_line: String, title_override: String = "", score_override: String = "") -> void:
	_winner = winner
	_scores = [int(scores[0]), int(scores[1])]
	_names = [str(names[0]), str(names[1])]
	_vs_ai = _names[0] == "You" or _names[1] == "Computer"
	_override = score_override
	_stats = stats_line
	if title_override != "":
		_title = title_override
	elif winner < 0:
		_title = "DRAW"
	elif _vs_ai:
		_title = "VICTORY" if winner == 0 else "DEFEAT"
	else:
		_title = "%s WINS" % str(_names[winner]).to_upper()
	visible = true
	_burst_t = 0.0
	_confetti.clear()
	var calm := bool(Save.setting("reduce_motion"))
	if _tween:
		_tween.kill()
	_reveal = 1.0 if calm else 0.0
	_intro = 1.0 if calm else 0.0
	if not calm:
		_tween = create_tween()
		_tween.tween_method(func(v: float) -> void:
			_intro = v
			_layout(), 0.0, 1.0, 0.32).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
		_tween.tween_method(func(v: float) -> void:
			_reveal = v
			_card.queue_redraw(), 0.0, 1.0, 0.6).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	_layout()
	_card.queue_redraw()
	queue_redraw()
	var win_vs_ai := winner == 0 or not _vs_ai
	if winner >= 0 and win_vs_ai and not calm:
		var rng := RandomNumberGenerator.new()
		rng.randomize()
		var base := Tok.RED if winner == 0 else Tok.BLUE
		for i in (46 if Save.setting("quality") != "low" else 16):
			_confetti.append({"p": Vector2(rng.randf() * size.x, -rng.randf() * 500.0), "v": Vector2(rng.randf_range(-60.0, 60.0), rng.randf_range(260.0, 620.0)), "r": rng.randf() * TAU, "w": rng.randf_range(-6.0, 6.0), "c": [base, Tok.GOLD, Tok.IVORY, base.lightened(0.3)][i % 4], "s": rng.randf_range(12.0, 26.0)})
	set_process(not _confetti.is_empty())

func _paint_card() -> void:
	var c := _card
	var w := c.size.x
	var vc := _verdict_color()
	# card body with a coloured top edge
	var body := Rect2(Vector2(0, 70), Vector2(w, CARD_H - 70))
	ChamferBox.make(Tok.INK_SOFT.darkened(0.42), false, false, 14.0, 38.0).draw(c.get_canvas_item(), body)
	c.draw_line(body.position + Vector2(48, 7), body.position + Vector2(w - 30, 7), Color(vc, 0.9), 5.0, true)
	# emblem
	var ec := Vector2(w * 0.5, 70.0)
	c.draw_circle(ec + Vector2(0, 8), 86.0, Color(0, 0, 0, 0.35))
	c.draw_circle(ec, 86.0, Tok.INK_DEEP)
	c.draw_circle(ec, 74.0, vc)
	c.draw_arc(ec, 74.0, PI * 1.1, PI * 1.9, 20, Color(1, 1, 1, 0.45), 6.0, true)
	var kind := "people"
	if _winner == 0:
		kind = "crown" if true else "people"
	elif _winner == 1:
		kind = "robot" if _vs_ai else "crown"
	c.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	Glyph.draw(c, kind, ec, 38.0, Tok.INK_DEEP)
	# verdict
	var tf := 104
	while tf > 52 and Tok.FONT.get_string_size(_title, HORIZONTAL_ALIGNMENT_LEFT, -1, tf).x > w - 80.0:
		tf -= 4
	c.draw_string_outline(Tok.FONT, Vector2(0, 232.0), _title, HORIZONTAL_ALIGNMENT_CENTER, w, tf, 14, Color(Tok.INK_DEEP, 0.9))
	c.draw_string(Tok.FONT, Vector2(0, 232.0), _title, HORIZONTAL_ALIGNMENT_CENTER, w, tf, vc if _winner >= 0 else Tok.IVORY)
	if _override != "":
		var pr := Rect2(Vector2(60.0, 262.0), Vector2(w - 120.0, 150.0))
		ChamferBox.make(Tok.INK_DEEP, false, false, 0.0, 30.0).draw(c.get_canvas_item(), pr)
		var of := 84
		while of > 40 and Tok.FONT.get_string_size(_override, HORIZONTAL_ALIGNMENT_LEFT, -1, of).x > pr.size.x - 40.0:
			of -= 4
		c.draw_string(Tok.FONT, pr.position + Vector2(0, pr.size.y * 0.5 + of * 0.32), _override, HORIZONTAL_ALIGNMENT_CENTER, pr.size.x, of, Tok.GOLD)
	else:
		var pw := (w - 120.0 - 36.0) * 0.5
		for p in 2:
			var r := Rect2(Vector2(60.0 + p * (pw + 36.0), 262.0), Vector2(pw, 160.0))
			var pc := Tok.RED if p == 0 else Tok.BLUE
			var win := _winner == p
			ChamferBox.make(pc.darkened(0.3 if win else 0.5), false, false, 0.0, 30.0).draw(c.get_canvas_item(), r)
			if win:
				c.draw_polyline(ChamferBox.outline(r.grow(-2.0), minf(30.0, r.size.y * 0.42), 10.0) + PackedVector2Array([ChamferBox.outline(r.grow(-2.0), 30.0, 10.0)[0]]), Tok.GOLD, 4.0, true)
			var nm: String = str(_names[p]).to_upper()
			c.draw_string(Tok.FONT_BOLD, r.position + Vector2(24, 50), nm, HORIZONTAL_ALIGNMENT_LEFT, pw - 120.0, 34, Tok.IVORY)
			var shown := int(round(float(_scores[p]) * _reveal))
			c.draw_string(Tok.FONT, r.position + Vector2(0, 138), str(shown), HORIZONTAL_ALIGNMENT_RIGHT, pw - 34.0, 120, Tok.GOLD if win else Tok.IVORY)
			if win:
				Glyph.draw(c, "crown", r.position + Vector2(pw - 70.0, 34.0), 16.0, Tok.GOLD)
	# statistics
	if _stats != "":
		c.draw_string(Tok.BODY_REG, Vector2(40, 470.0), _stats, HORIZONTAL_ALIGNMENT_CENTER, w - 80.0, 26, Tok.MUTED)

func _process(delta: float) -> void:
	_burst_t += delta
	for c in _confetti:
		c["p"] = (c["p"] as Vector2) + (c["v"] as Vector2) * delta
		c["r"] = float(c["r"]) + float(c["w"]) * delta
	queue_redraw()
	if _burst_t > 4.0:
		_confetti.clear()
		set_process(false)
		queue_redraw()

func _draw() -> void:
	# one uniform scrim (a second band made a visible seam across the board)
	draw_rect(Rect2(Vector2.ZERO, size), Color(Tok.INK_DEEP, 0.4))
	for c in _confetti:
		var p: Vector2 = c["p"]
		var s: float = c["s"]
		draw_set_transform(p, float(c["r"]), Vector2.ONE)
		draw_rect(Rect2(Vector2(-s, -s * 0.5), Vector2(s * 2.0, s)), Color(c["c"], clampf(1.0 - (_burst_t - 3.0), 0.0, 1.0)))
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
