class_name GameBase
extends Control
## Base scene for every game. Owns the lifecycle, touch router, fixed-step simulation, countdown, pause, results and cleanup.
## Subclasses override the _game_* hooks and never talk to the router/overlays directly.
##
## Config (from Router.args): game, mode ("ai"|"local"), difficulty, points, rounds.

signal exited

var game_id := ""
var mode := "ai"
var difficulty := "medium"
var life: MatchLifecycle
var touch := TouchRouter.new()
var stepper := FixedStepper.new(1.0 / 120.0, 8)
var ai: AiScheduler
var player_names: Array[String] = ["Player 1", "Player 2"]
var sound_pack := ""
## Games whose action is not screen-centred move the 3-2-1 text here (pixels from the screen centre).
var countdown_offset := Vector2.ZERO

## Safe-area insets (left, top, right, bottom) in viewport units, refreshed on resize. HUD and buttons stay inside.
var safe := Vector4.ZERO
var _hud: CanvasLayer
var _pause: PauseOverlay
var _results: ResultsOverlay
var _count_label: Label
var _pause_btn: IconButton
var _started_ms := 0
var _recorded := false
## Optional headline/score replacements for single-player outcomes (set before finishing the match).
var result_title := ""
var result_score := ""

# ---- hooks for subclasses -------------------------------------------------
func _game_setup() -> void: pass                        # build the scene, set touch zones, configure life
func _game_reset() -> void: pass                        # new match / new round: reset positions
func _game_step(_dt: float) -> void: pass               # fixed simulation step, PLAYING only
func _game_process(_delta: float, _alpha: float) -> void: pass  # visual interpolation, every frame while visible
func _game_round_won(_winner: int) -> void: pass        # play a celebration, then call life.advance()
func _game_stats_line() -> String: return ""

func _init() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	theme = ArenaTheme.get_theme()

func _ready() -> void:
	game_id = str(Router.args.get("game", game_id))
	mode = str(Router.args.get("mode", mode))
	difficulty = str(Router.args.get("difficulty", difficulty))
	if mode == "ai":
		player_names = [Save.profile_name("You"), "Computer"]
	else:
		player_names[0] = Save.profile_name("Player 1")
	life = MatchLifecycle.new(int(Router.args.get("points", 7)), int(Router.args.get("rounds", 1)))
	ai = AiScheduler.new(get_tree())
	if sound_pack != "":
		Audio.load_pack(sound_pack)
	Audio.load_pack("common")
	life.state_changed.connect(func(from: int, _to: int) -> void:
		if from == MatchLifecycle.State.PLAYING:
			touch.cancel_all())  # fingers down when play stops must not stay "held"
	life.round_won.connect(_on_round_won)
	life.match_won.connect(_on_match_won)
	_build_hud()
	_game_setup()
	life.mark_ready()
	_begin_countdown()

func _build_hud() -> void:
	_hud = CanvasLayer.new()
	_hud.layer = 10
	add_child(_hud)
	var root := Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.theme = ArenaTheme.get_theme()
	_hud.add_child(root)
	_count_label = Label.new()
	_count_label.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_count_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_count_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_count_label.add_theme_font_size_override("font_size", 260)
	_count_label.add_theme_constant_override("outline_size", 30)
	_count_label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(_count_label)
	_pause_btn = IconButton.new("pause")
	_pause_btn.custom_minimum_size = Vector2(100, 100)
	safe = SafeArea.insets(get_viewport_rect().size)
	_pause_btn.position = Vector2(safe.x + 16.0, safe.y + 12.0)
	_pause_btn.pressed.connect(pause_game)
	root.add_child(_pause_btn)
	_pause = PauseOverlay.new()
	_pause.resume_pressed.connect(resume_game)
	_pause.restart_pressed.connect(restart_match)
	_pause.exit_pressed.connect(exit_game)
	root.add_child(_pause)
	_results = ResultsOverlay.new()
	_results.again_pressed.connect(restart_match)
	_results.home_pressed.connect(exit_game)
	root.add_child(_results)

# ---- lifecycle control ----------------------------------------------------
func _begin_countdown() -> void:
	if not life.start_countdown():
		return
	_game_reset()
	var g := life.generation
	for n in [3, 2, 1]:
		if not await _count_step(str(n), g):
			return
		Audio.play("common/countdown", "UI")
	if not await _count_step("GO!", g):
		return
	Audio.play("common/go", "UI")
	_count_label.text = ""
	stepper.reset()
	life.begin_play()
	_started_ms = Time.get_ticks_msec() if _started_ms == 0 else _started_ms

## One countdown tick. Returns false when the match was restarted/disposed or paused meanwhile (a pause restarts the count).
func _count_step(text: String, gen: int) -> bool:
	_count_label.text = text
	_count_label.offset_left = countdown_offset.x
	_count_label.offset_right = countdown_offset.x
	_count_label.offset_top = countdown_offset.y
	_count_label.offset_bottom = countdown_offset.y
	_count_label.pivot_offset = _count_label.size * 0.5
	if not bool(Save.setting("reduce_motion")):
		_count_label.scale = Vector2(1.4, 1.4)
		create_tween().tween_property(_count_label, "scale", Vector2.ONE, 0.35).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	await get_tree().create_timer(0.8).timeout
	return gen == life.generation and life.state == MatchLifecycle.State.COUNTDOWN

func pause_game() -> void:
	if life.pause():
		touch.cancel_all()
		ai.cancel_all()
		Audio.stop_all()
		_pause.visible = true

func resume_game() -> void:
	if life.state != MatchLifecycle.State.PAUSED:
		return
	_pause.visible = false
	if life.resume() and life.state == MatchLifecycle.State.COUNTDOWN:
		_begin_countdown_after_resume()

func _begin_countdown_after_resume() -> void:
	# life is already COUNTDOWN; run the count without resetting game state.
	var g := life.generation
	for n in ["3", "2", "1", "GO!"]:
		if not await _count_step(n, g):
			return
	_count_label.text = ""
	life.begin_play()

func restart_match() -> void:
	_pause.visible = false
	_results.visible = false
	ai.cancel_all()
	touch.cancel_all()
	_record_if_needed(-1)
	if life.restart():
		_recorded = false
		_started_ms = 0
		_begin_countdown()

func exit_game() -> void:
	_record_if_needed(-1)
	_cleanup()
	exited.emit()
	Router.go("res://scenes/home/home.tscn")

func _cleanup() -> void:
	ai.cancel_all()
	touch.cancel_all()
	life.dispose()
	Audio.stop_all()
	if sound_pack != "":
		Audio.unload_pack(sound_pack)

func _on_round_won(winner: int) -> void:
	Audio.play("common/roundWin", "UI")
	_game_round_won(winner)

func _on_match_won(winner: int) -> void:
	Audio.play("common/win" if winner == 0 or mode == "local" else "common/lose", "UI")
	_record_if_needed(winner)
	_results.show_result(winner, life.round_wins if life.rounds_to_win > 1 else life.scores, player_names, _game_stats_line(), result_title, result_score)

func _record_if_needed(winner: int) -> void:
	if _recorded:
		return
	if winner < 0 and life.scores[0] == 0 and life.scores[1] == 0:
		return  # nothing was played
	_recorded = true
	var secs := (Time.get_ticks_msec() - _started_ms) / 1000.0 if _started_ms > 0 else 0.0
	Save.record_match(game_id, mode, difficulty, winner, life.scores.duplicate(), secs)

## Games call this after their celebration to move on.
func finish_round() -> void:
	if life.advance() and life.state == MatchLifecycle.State.ROUND_COMPLETE:
		life.next_round()
		_game_reset()
		_begin_countdown_after_resume()

# ---- engine callbacks -----------------------------------------------------
## Moves an on-screen control's centre sideways when its circle would overlap the pause button in the top-left corner
## (the top player's mirrored controls land there). Keeps the vertical position; returns the point unchanged when clear.
func clear_of_pause(c: Vector2, radius: float) -> Vector2:
	if _pause_btn == null:
		return c
	var pr := Rect2(_pause_btn.position, _pause_btn.custom_minimum_size).grow(10.0 + radius)
	if pr.has_point(c):
		return Vector2(pr.end.x, c.y)
	return c

func _input(e: InputEvent) -> void:
	if life.state == MatchLifecycle.State.PLAYING:
		touch.handle(e)

func _physics_process(_d: float) -> void:
	if life.state == MatchLifecycle.State.PLAYING:
		_game_step(get_physics_process_delta_time())

func _process(delta: float) -> void:
	_game_process(delta, 0.0)

func _notification(what: int) -> void:
	match what:
		NOTIFICATION_APPLICATION_PAUSED, NOTIFICATION_APPLICATION_FOCUS_OUT, NOTIFICATION_WM_WINDOW_FOCUS_OUT:
			if life != null:
				pause_game()
		NOTIFICATION_PREDELETE:
			pass

func _exit_tree() -> void:
	if life != null and life.state != MatchLifecycle.State.DISPOSED:
		_cleanup()
