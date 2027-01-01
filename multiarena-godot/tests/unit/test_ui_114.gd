extends TestCase
## Phase 11.4: shared surfaces (ChamferBox, Glyph, Hud), results overlay states and transitions, pause overlay lifecycle,
## splash progress, Home category navigation, and HUD adoption in the games.

func _overlay() -> ResultsOverlay:
	tree.root.size = Vector2i(1080, 2409)
	var o := ResultsOverlay.new()
	tree.root.add_child(o)
	await wait_ms(40)
	return o

func test_chamfer_outline_is_an_eight_point_cut_rectangle() -> void:
	var pts := ChamferBox.outline(Rect2(0, 0, 200, 100), 30.0, 10.0)
	eq(pts.size(), 8, "eight corners")
	for p in pts:
		ok(p.x >= 0.0 and p.x <= 200.0 and p.y >= 0.0 and p.y <= 100.0, "point inside the rect")

func test_every_theme_button_variation_uses_a_chamfer_box() -> void:
	var t := ArenaTheme.get_theme()
	for v in ["ButtonGold", "ButtonRed", "ButtonBlue", "ButtonGreen", "ButtonPurple", "ButtonGhost"]:
		for st in ["normal", "pressed", "disabled"]:
			ok(t.get_stylebox(st, v) is ChamferBox, "%s %s is a ChamferBox" % [v, st])
	ok((t.get_stylebox("pressed", "ButtonGold") as ChamferBox).pressed, "pressed style sinks")
	ok((t.get_stylebox("disabled", "ButtonGold") as ChamferBox).disabled, "disabled style is dimmed")

func test_glyph_kinds_draw_without_error() -> void:
	var host := Control.new()
	host.custom_minimum_size = Vector2(400, 400)
	tree.root.add_child(host)
	var kinds := ["person", "people", "bolt", "grid", "trophy", "timer", "restart", "play", "home", "resume", "crown", "flag", "robot", "heart", "skull", "check", "unknown"]
	host.draw.connect(func() -> void:
		for k in kinds:
			Glyph.draw(host, k, Vector2(100, 100), 30.0, Tok.GOLD))
	host.queue_redraw()
	await wait_ms(60)
	ok(true, "all glyph kinds drew")
	host.queue_free()
	await wait_ms(20)

func test_results_titles_for_two_player_and_ai() -> void:
	var o := await _overlay()
	o.show_result(1, [0, 1], ["Player 1", "Player 2"], "stats")
	eq(o._title, "PLAYER 2 WINS", "two-player title names the winner")
	o.show_result(0, [1, 0], ["You", "Computer"], "")
	eq(o._title, "VICTORY", "win against the computer")
	o.show_result(1, [0, 1], ["You", "Computer"], "")
	eq(o._title, "DEFEAT", "loss against the computer")
	o.show_result(-1, [1, 1], ["You", "Computer"], "")
	eq(o._title, "DRAW", "draw")
	o.show_result(0, [3, 1], ["A", "B"], "", "FINISHED 1ST", "1:02.3")
	eq(o._title, "FINISHED 1ST", "title override wins")
	eq(o._override, "1:02.3", "score override kept")
	o.queue_free()
	await wait_ms(20)

func test_results_card_animates_in_and_ends_fully_revealed() -> void:
	Save.set_setting("reduce_motion", false)
	var o := await _overlay()
	o.show_result(0, [7, 3], ["A", "B"], "x")
	ok(o.visible, "overlay visible")
	ok(o._reveal < 1.0 and o._intro < 1.0, "starts at the beginning of the animation")
	await wait_ms(1100)
	ok(is_equal_approx(o._reveal, 1.0) and is_equal_approx(o._intro, 1.0), "animation completed")
	ok(o._card.position.y + o._card.size.y <= o.get_viewport_rect().size.y, "card fully on screen once settled")
	o.queue_free()
	await wait_ms(20)

func test_results_reduced_motion_is_instant_and_again_restarts_cleanly() -> void:
	Save.set_setting("reduce_motion", true)
	var o := await _overlay()
	var fired := [0]
	o.again_pressed.connect(func() -> void: fired[0] += 1)
	o.show_result(1, [2, 5], ["A", "B"], "")
	ok(is_equal_approx(o._reveal, 1.0) and is_equal_approx(o._intro, 1.0), "reduced motion shows the finished card")
	ok(o._confetti.is_empty(), "no confetti with reduced motion")
	o._again.pressed.emit()
	eq(fired[0], 1, "Play Again emits once")
	o.show_result(0, [1, 0], ["A", "B"], "")            # re-showing while visible must not stack tweens or crash
	ok(o.visible, "still visible after a second show")
	Save.set_setting("reduce_motion", false)
	o.queue_free()
	await wait_ms(20)

func test_results_card_does_not_cover_the_board_area() -> void:
	var o := await _overlay()
	o.show_result(0, [1, 0], ["A", "B"], "")
	await wait_ms(900)
	var vp := o.get_viewport_rect().size
	ok(o._card.position.y >= vp.y * 0.38, "card starts in the lower part so the board stays visible above")
	o.queue_free()
	await wait_ms(20)

func test_pause_overlay_builds_shows_and_hides_cleanly() -> void:
	tree.root.size = Vector2i(1080, 2409)
	var p := PauseOverlay.new()
	tree.root.add_child(p)
	await wait_ms(30)
	p.visible = true
	await wait_ms(300)
	ok(p._panel.scale.is_equal_approx(Vector2.ONE) or bool(Save.setting("reduce_motion")), "panel settled to full size")
	p.visible = false
	p.visible = true
	p.visible = false
	await wait_ms(300)
	ok(not p.visible, "hidden")
	p.queue_free()
	await wait_ms(20)

func test_hud_plate_and_parts_draw_in_a_rotated_frame() -> void:
	var host := Control.new()
	tree.root.add_child(host)
	host.draw.connect(func() -> void:
		host.draw_set_transform(Vector2(500, 300), PI, Vector2.ONE)
		Hud.plate(host, Rect2(Vector2(-300, -70), Vector2(600, 140)), Tok.BLUE, true, 0.5)
		Hud.plate(host, Rect2(Vector2(-300, 100), Vector2(600, 140)), Tok.RED, false, 0.0, true)
		Hud.pips(host, Vector2.ZERO, 3, 2)
		Hud.ai_tag(host, Vector2(10, 10))
		Hud.match_point(host, Rect2(0, 0, 400, 120))
		Hud.strip(host, Rect2(0, 0, 300, 60)))
	host.queue_redraw()
	await wait_ms(60)
	ok(true, "Hud parts drew under a rotated transform")
	eq(Hud.player_color(0), Tok.RED, "P1 colour")
	eq(Hud.player_color(1), Tok.BLUE, "P2 colour")
	host.queue_free()
	await wait_ms(20)

func test_board_and_combat_games_adopt_the_shared_plate() -> void:
	var adopters := {
		"games/tic_tac_toe/ttt_game.gd": "Hud.plate", "games/checkers/checkers_game.gd": "Hud.plate", "games/chess/chess_scene.gd": "Hud.plate",
		"games/naval_battle/naval_game.gd": "Hud.plate", "games/dots_boxes/dots_game.gd": "Hud.plate", "games/pool/pool_game.gd": "Hud.plate",
		"games/mini_golf/mini_golf_game.gd": "Hud.plate", "games/barrier_battle/barrier_game.gd": "Hud.plate", "games/sumo_battle/sumo_battle_game.gd": "Hud.plate",
		"games/sword_duel/sword_duel_game.gd": "Hud.plate", "games/snake_battle/snake_battle_game.gd": "Hud.plate", "games/spinner_battle/spinner_battle_game.gd": "Hud.plate"}
	for f in adopters:
		var src := FileAccess.get_file_as_string("res://" + f)
		ok(src.contains(adopters[f]), "%s uses %s" % [f, adopters[f]])

func test_home_category_strip_covers_every_category_and_navigates() -> void:
	tree.root.size = Vector2i(1080, 2409)
	var h: Control = load("res://scenes/home/home.tscn").instantiate()
	tree.root.add_child(h)
	await wait_ms(120)
	var strip: Control = h._category_strip()
	eq(strip.get_child_count(), 6, "six category tiles")
	var total := 0
	for t in strip.get_children():
		ok(t._n > 0, "category %s has games" % t.cat)
		total += int(t._n)
	eq(total, Games.all.size(), "category counts add up to every game")
	strip.free()
	h.queue_free()
	await wait_ms(30)

func test_splash_progress_is_measured_and_never_ahead_of_the_loader() -> void:
	tree.root.size = Vector2i(1080, 2409)
	Save.set_setting("reduce_motion", true)
	var s: Control = load("res://scenes/splash/splash.tscn").instantiate()
	tree.root.add_child(s)
	await wait_ms(60)
	ok(s._paths.size() > 1, "home scene and thumbnails are tracked")
	var m: float = s._measure()
	ok(m >= 0.0 and m <= 1.0, "measured progress within 0..1")
	for i in 40:
		await wait_ms(50)
		ok(s._shown <= s._real + 0.0001 or s.is_queued_for_deletion(), "bar never runs ahead of measured progress")
		if s._left:
			break
	Save.set_setting("reduce_motion", false)
	if is_instance_valid(s):
		s.queue_free()
	await wait_ms(30)
