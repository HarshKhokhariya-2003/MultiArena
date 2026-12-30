class_name ResultsOverlay
extends Control
## Match result: winner, score, statistics lines, Play Again / Home.

signal again_pressed
signal home_pressed

var _title: Label
var _score: Label
var _stats: Label

func _init() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	theme = ArenaTheme.get_theme()
	mouse_filter = Control.MOUSE_FILTER_STOP
	visible = false

func _ready() -> void:
	var dim := ColorRect.new()
	dim.color = Color(Tok.INK_DEEP, 0.86)
	dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(dim)
	var panel := PanelContainer.new()
	panel.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
	panel.custom_minimum_size = Vector2(860, 0)
	panel.grow_horizontal = Control.GROW_DIRECTION_BOTH
	panel.grow_vertical = Control.GROW_DIRECTION_BOTH
	add_child(panel)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 24)
	panel.add_child(v)
	_title = Label.new()
	_title.add_theme_font_size_override("font_size", 110)
	_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(_title)
	_score = Label.new()
	_score.add_theme_font_size_override("font_size", 170)
	_score.add_theme_color_override("font_color", Tok.GOLD)
	_score.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(_score)
	_stats = Label.new()
	_stats.theme_type_variation = "Caption"
	_stats.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_stats.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(_stats)
	var again := Button.new()
	again.text = "PLAY AGAIN"
	again.theme_type_variation = "ButtonGold"
	again.custom_minimum_size = Vector2(0, 150)
	again.pressed.connect(func() -> void: again_pressed.emit())
	v.add_child(again)
	var home := Button.new()
	home.text = "HOME"
	home.theme_type_variation = "ButtonGhost"
	home.custom_minimum_size = Vector2(0, 120)
	home.pressed.connect(func() -> void: home_pressed.emit())
	v.add_child(home)

func show_result(winner: int, scores: Array, names: Array, stats_line: String, title_override: String = "", score_override: String = "") -> void:
	_title.text = ("%s %s!" % [str(names[winner]).to_upper(), "WIN" if str(names[winner]) == "You" else "WINS"]) if winner >= 0 else "DRAW"
	_title.add_theme_color_override("font_color", Tok.RED if winner == 0 else (Tok.BLUE if winner == 1 else Tok.IVORY))
	_score.text = "%d : %d" % [scores[0], scores[1]]
	if title_override != "":
		_title.text = title_override
		_title.add_theme_color_override("font_color", Tok.GREEN if winner == 0 else Tok.GOLD)
	if score_override != "":
		_score.text = score_override
	_stats.text = stats_line
	visible = true
	_burst_t = 0.0
	_confetti.clear()
	if winner >= 0 and not bool(Save.setting("reduce_motion")):
		var rng := RandomNumberGenerator.new()
		rng.randomize()
		var base := Tok.RED if winner == 0 else Tok.BLUE
		for i in (46 if Save.setting("quality") != "low" else 16):
			_confetti.append({"p": Vector2(rng.randf() * size.x, -rng.randf() * 500.0), "v": Vector2(rng.randf_range(-60.0, 60.0), rng.randf_range(260.0, 620.0)), "r": rng.randf() * TAU, "w": rng.randf_range(-6.0, 6.0), "c": [base, Tok.GOLD, Tok.IVORY, base.lightened(0.3)][i % 4], "s": rng.randf_range(12.0, 26.0)})
	set_process(not _confetti.is_empty())

var _confetti: Array[Dictionary] = []
var _burst_t := 0.0

func _process(delta: float) -> void:
	_burst_t += delta
	for c in _confetti:
		c["p"] = (c["p"] as Vector2) + (c["v"] as Vector2) * delta
		c["r"] = float(c["r"]) + float(c["w"]) * delta
	queue_redraw()
	if _burst_t > 4.0:
		_confetti.clear()
		set_process(false)

func _draw() -> void:
	for c in _confetti:
		var p: Vector2 = c["p"]
		var s: float = c["s"]
		draw_set_transform(p, float(c["r"]), Vector2.ONE)
		draw_rect(Rect2(Vector2(-s, -s * 0.5), Vector2(s * 2.0, s)), Color(c["c"], clampf(1.0 - (_burst_t - 3.0), 0.0, 1.0)))
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
