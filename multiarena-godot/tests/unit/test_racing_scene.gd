extends TestCase
## Whole-scene test: boots the real Racing Cars scene and drives it with synthetic touches.

func _boot(mode: String, difficulty: String, extra: Dictionary = {}) -> Control:
	var tree := Engine.get_main_loop() as SceneTree
	tree.root.size = Vector2i(1080, 2409)
	var router: Node = tree.root.get_node("Router")
	var args := {"game": "racingCars", "mode": mode, "difficulty": difficulty, "points": 1, "rounds": 1, "arena": "forest", "laps": "1", "car": "turbo", "car2": "rally"}
	args.merge(extra, true)
	router.args = args
	var g: Control = (load("res://games/racing_cars/racing_cars_game.tscn") as PackedScene).instantiate()
	tree.root.add_child(g)
	return g

func test_gas_and_steer_buttons_drive_the_car() -> void:
	var g := _boot("ai", "easy")
	await wait_ms(300)
	eq(g.life.state, MatchLifecycle.State.COUNTDOWN, "countdown first")
	await wait_ms(4200)
	var gas: Vector2 = g._btn_c[0][2]
	var right: Vector2 = g._btn_c[0][1]
	Input.parse_input_event(touch_down(0, gas))
	await wait_ms(1200)
	ok(g.eng.cars[0].speed > 40.0, "holding Gas builds speed (%.0f)" % g.eng.cars[0].speed)
	var h0: float = g.eng.cars[0].heading
	Input.parse_input_event(touch_down(1, right))
	await wait_ms(300)
	ok(g.eng.cars[0].heading > h0 + 0.02, "the right button turns the car right")
	ok(g.eng.cars[0].right_held and g.eng.cars[0].gas_held, "both buttons held at once (two fingers)")
	ok(g.eng.cars[1].speed > 5.0, "the computer car is driving")
	var nit: Vector2 = g._btn_c[0][4]
	Input.parse_input_event(touch_down(2, nit))
	await wait_ms(400)
	ok(g.eng.cars[0].nitro_held, "Nitro button registers")
	Input.parse_input_event(touch_up(2, nit))
	Input.parse_input_event(touch_up(0, gas))
	Input.parse_input_event(touch_up(1, right))
	await wait_ms(100)
	ok(not g.eng.cars[0].gas_held and not g.eng.cars[0].right_held, "releasing lets go")
	g.queue_free()
	await wait_ms(100)

func test_two_player_layout_and_independent_input() -> void:
	var g := _boot("local", "medium")
	await wait_ms(4500)
	var gas0: Vector2 = g._btn_c[0][2]
	var gas1: Vector2 = g._btn_c[1][2]
	ok(gas1.y < 500.0 and gas0.y > 1700.0, "player 2's controls are at the top, player 1's at the bottom")
	Input.parse_input_event(touch_down(0, gas0))
	Input.parse_input_event(touch_down(1, gas1))
	await wait_ms(800)
	ok(g.eng.cars[0].gas_held and g.eng.cars[1].gas_held, "both players accelerate at once")
	ok(g.eng.cars[0].speed > 10.0 and g.eng.cars[1].speed > 10.0, "both cars move")
	Input.parse_input_event(touch_up(0, gas0))
	Input.parse_input_event(touch_up(1, gas1))
	g.queue_free()
	await wait_ms(100)

func test_time_trial_and_auto_accelerate() -> void:
	var g := _boot("ai", "easy", {"raceMode": "trial", "auto": "on"})
	await wait_ms(4500)
	ok(not g.eng.cars[1].active, "no rival in a time trial")
	await wait_ms(1500)
	ok(g.eng.cars[0].speed > 20.0, "auto-accelerate moves the car with no pedal (%.0f)" % g.eng.cars[0].speed)
	g.queue_free()
	await wait_ms(100)
