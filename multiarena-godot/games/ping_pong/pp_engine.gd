class_name PPEngine
extends RefCounted
## Pure Ping Pong simulation (no nodes). Player 0 is the bottom paddle, player 1 the top. Each step appends events
## ({type: "hit"|"wall"|"point"|"serve", ...}) that the game scene turns into score, sound, haptics and particles.
## The ball moves in sub-steps no longer than half its radius, so fast balls cannot tunnel through a paddle.

var pad_x: Array[float] = [180.0, 180.0]
var pad_vx: Array[float] = [0.0, 0.0]
var target_x: Array[float] = [180.0, 180.0]
var speed_scale: Array[float] = [1.0, 1.0]
var touching: Array[bool] = [false, false]
var ball := Vector2(180.0, 320.0)
var ball_vel := Vector2.ZERO
var phase := "serve"            # serve | live | scored
var phase_timer := 0.0
var serve_toward := 0
var speed := PPParams.SERVE_SPEED
var rally_hits := 0
var spin := 0.0
var ball_angle := 0.0
var since_hit: Array[float] = [9.0, 9.0]
var point_index := 0
var events: Array[Dictionary] = []
var clock := 0.0
# match statistics
var rallies := 0
var longest_rally := 0
var returns: Array[int] = [0, 0]
var top_speed := 0.0
var rng := RandomNumberGenerator.new()

func _init(seed_value: int = 1) -> void:
	rng.seed = seed_value
	serve_toward = 0 if rng.randf() < 0.5 else 1
	reset_for_round()

func reset_for_round() -> void:
	point_index = 0
	for i in 2:
		pad_x[i] = PPParams.ARENA.position.x + PPParams.ARENA.size.x * 0.5
		pad_vx[i] = 0.0
		target_x[i] = pad_x[i]
		touching[i] = false
	_reset_for_serve(PPParams.SERVE_DELAY + 0.2)

func _reset_for_serve(delay: float) -> void:
	ball = PPParams.ARENA.position + PPParams.ARENA.size * 0.5
	ball_vel = Vector2.ZERO
	phase = "serve"
	phase_timer = delay
	speed = PPParams.SERVE_SPEED
	rally_hits = 0
	spin = 0.0
	since_hit = [9.0, 9.0]

func set_target(player: int, x: float) -> void:
	var cur := pad_x[player]
	var t := clampf(x, PPParams.min_paddle_x(), PPParams.max_paddle_x())
	t = clampf(t, cur - PPParams.MAX_TARGET_LAG, cur + PPParams.MAX_TARGET_LAG)
	target_x[player] = clampf(t, PPParams.min_paddle_x(), PPParams.max_paddle_x())

func _launch_serve() -> void:
	var dir_y := 1.0 if serve_toward == 0 else -1.0
	var angle := rng.randf_range(-0.38, 0.38)
	speed = PPParams.SERVE_SPEED
	ball_vel = PPPhysics.constrain_direction(sin(angle) * speed, dir_y * cos(angle) * speed, speed, dir_y)
	phase = "live"
	phase_timer = 0.0
	events.append({"type": "serve"})

func step(dt: float) -> void:
	clock += dt
	since_hit[0] += dt
	since_hit[1] += dt
	for i in 2:
		pad_vx[i] = PPPhysics.paddle_velocity(pad_x[i], pad_vx[i], target_x[i], dt, PPParams.PADDLE_MAX_SPEED * speed_scale[i], PPParams.PADDLE_ACCEL, PPParams.min_paddle_x(), PPParams.max_paddle_x())
		pad_x[i] += pad_vx[i] * dt
	if phase == "live":
		ball_vel = PPPhysics.apply_spin(ball_vel, spin, dt)
		spin *= exp(-PPParams.SPIN_DECAY * dt)
		var travel := ball_vel.length() * dt
		var n := maxi(1, int(ceil(travel / (PPParams.BALL_RADIUS * 0.5))))
		var h := dt / n
		for _i in n:
			_move_ball(h)
			if phase != "live":
				break
		if phase == "live":
			# The rally speed is a game variable: hold the ball to it, and keep its direction useful.
			var cur := ball_vel.length()
			if is_nan(cur) or cur < 1.0:
				ball_vel = Vector2(0.0, (1.0 if serve_toward == 0 else -1.0) * speed)
			else:
				var fb := signf(ball_vel.y) if ball_vel.y != 0.0 else (1.0 if serve_toward == 0 else -1.0)
				ball_vel = PPPhysics.constrain_direction(ball_vel.x, ball_vel.y, speed, fb)
			top_speed = maxf(top_speed, speed)
			ball_angle += (ball_vel.x * 0.04 + spin * 6.0) * dt
	else:
		phase_timer -= dt
		if phase_timer <= 0.0:
			if phase == "scored":
				_reset_for_serve(PPParams.SERVE_DELAY)
			else:
				_launch_serve()

func _move_ball(h: float) -> void:
	var prev := ball
	ball += ball_vel * h
	var r := PPParams.BALL_RADIUS
	var a := PPParams.ARENA
	if ball.x - r < a.position.x:
		ball.x = a.position.x + r
		ball_vel.x = absf(ball_vel.x)
		spin *= -0.5
		events.append({"type": "wall", "pos": ball, "strength": clampf(speed / PPParams.MAX_SPEED, 0.0, 1.0)})
	elif ball.x + r > a.position.x + a.size.x:
		ball.x = a.position.x + a.size.x - r
		ball_vel.x = -absf(ball_vel.x)
		spin *= -0.5
		events.append({"type": "wall", "pos": ball, "strength": clampf(speed / PPParams.MAX_SPEED, 0.0, 1.0)})
	for p in 2:
		_try_paddle(p, prev)
	if ball.y < a.position.y:
		_score(0)
	elif ball.y > a.position.y + a.size.y:
		_score(1)

## Swept test against the face of paddle p that the ball is approaching.
func _try_paddle(p: int, prev: Vector2) -> void:
	if since_hit[p] < PPParams.PADDLE_COOLDOWN:
		return
	var dir := -1.0 if p == 0 else 1.0               # direction the ball leaves the paddle
	if ball_vel.y * dir > 0.0:
		return                                        # moving away from this paddle
	var py := PPParams.paddle_y(p)
	var face := py + dir * PPParams.PADDLE_HEIGHT * 0.5
	var r := PPParams.BALL_RADIUS
	# ball edge facing the paddle
	var edge_prev := prev.y - dir * r
	var edge_now := ball.y - dir * r
	var crossed := (edge_prev - face) * dir >= 0.0 and (edge_now - face) * dir <= 0.0
	if not crossed:
		return
	var t := 0.0 if edge_prev == edge_now else (face - edge_prev) / (edge_now - edge_prev)
	var x_at := lerpf(prev.x, ball.x, clampf(t, 0.0, 1.0))
	var reach := PPParams.PADDLE_WIDTH * 0.5 + r * 0.6
	if absf(x_at - pad_x[p]) > reach:
		return
	since_hit[p] = 0.0
	rally_hits += 1
	speed = PPPhysics.rally_speed(rally_hits)
	var out := PPPhysics.deflect_ball(ball.x, pad_x[p], PPParams.PADDLE_WIDTH * 0.5, pad_vx[p], speed, dir)
	ball_vel = out["v"]
	spin = out["spin"]
	ball.y = face + dir * (r + 0.5)
	returns[p] += 1
	events.append({"type": "hit", "player": p, "pos": Vector2(ball.x, face), "strength": clampf(speed / PPParams.MAX_SPEED, 0.3, 1.0)})

func _score(scorer: int) -> void:
	if phase != "live":
		return
	phase = "scored"
	phase_timer = PPParams.POINT_DELAY
	ball_vel = Vector2.ZERO
	rallies += 1
	longest_rally = maxi(longest_rally, rally_hits)
	serve_toward = 1 - scorer
	events.append({"type": "point", "scorer": scorer, "pos": ball, "index": point_index})
	point_index += 1

func take_events() -> Array[Dictionary]:
	var e := events
	events = []
	return e

func stats_line() -> String:
	return "Longest rally %d  ·  Top speed %d" % [longest_rally, int(top_speed)]
