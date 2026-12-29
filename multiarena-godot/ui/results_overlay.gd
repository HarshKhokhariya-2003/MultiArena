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
	_title.add_theme_font_size_override("font_size", 84)
	_title.add_theme_constant_override("outline_size", 14)
	_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(_title)
	_score = Label.new()
	_score.add_theme_font_size_override("font_size", 130)
	_score.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(_score)
	_stats = Label.new()
	_stats.add_theme_font_size_override("font_size", 34)
	_stats.add_theme_color_override("font_color", Tok.MUTED)
	_stats.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(_stats)
	var again := Button.new()
	again.text = "PLAY AGAIN"
	again.theme_type_variation = "ButtonGold"
	again.custom_minimum_size = Vector2(0, 140)
	again.pressed.connect(func() -> void: again_pressed.emit())
	v.add_child(again)
	var home := Button.new()
	home.text = "HOME"
	home.theme_type_variation = "ButtonPurple"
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
