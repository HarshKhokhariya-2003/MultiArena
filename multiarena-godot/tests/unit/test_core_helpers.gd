extends TestCase

func test_fixed_stepper() -> void:
	var s := FixedStepper.new(0.01, 5)
	eq(s.advance(0.034), 3, "34 ms is three 10 ms steps")
	near(s.alpha(), 0.4, 0.001, "remainder becomes alpha")
	eq(s.advance(0.006), 1, "remainder carries over")
	eq(s.advance(1.0), 5, "a huge frame is capped")
	eq(s.advance(0.0), 0, "capped time is dropped, not queued")

func test_fixed_stepper_deterministic_total() -> void:
	var s := FixedStepper.new(1.0 / 120.0, 8)
	var steps := 0
	for i in 60:
		steps += s.advance(1.0 / 60.0)
	eq(steps, 120, "one second of 60 fps frames gives 120 steps")

func test_stick_input() -> void:
	var j := StickInput.new(100.0, 0.2)
	j.begin(Vector2(500, 500))
	j.move(Vector2(510, 500))
	eq(j.value, Vector2.ZERO, "inside the dead zone is zero")
	j.move(Vector2(700, 500))
	near(j.value.length(), 1.0, 0.001, "beyond the radius is clamped to 1")
	j.move(Vector2(600, 500))
	ok(j.value.x > 0.0 and j.value.x <= 1.0, "partial deflection")
	j.end()
	eq(j.value, Vector2.ZERO, "released")
	j.move(Vector2(900, 900))
	eq(j.value, Vector2.ZERO, "inactive stick ignores moves")

func test_ai_scheduler_runs_and_cancels() -> void:
	var a := AiScheduler.new(tree)
	var hits: Array[String] = []
	a.after(0.05, func() -> void: hits.append("run"))
	a.after(0.05, func() -> void: hits.append("cancelled"))
	a.cancel_all()
	a.after(0.05, func() -> void: hits.append("after-cancel"))
	await wait(0.2)
	eq(hits, ["after-cancel"] as Array[String], "callbacks scheduled before cancel_all never run")
