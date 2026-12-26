class_name PPPhysics
extends RefCounted
## Ping Pong physics maths, ported 1:1 from the React Native version (src/games/pingPong/PingPongPhysics.ts) so behaviour matches.
## Logical units: the table is 360 x 640 (see PPParams).

static func rally_speed(hits: int) -> float:
	return clampf(PPParams.SERVE_SPEED * pow(PPParams.RALLY_GAIN, maxi(0, hits)), PPParams.MIN_SPEED, PPParams.MAX_SPEED)

## Keeps the ball useful: angle from vertical never exceeds MAX_BOUNCE_ANGLE and the vertical share never drops below
## MIN_VERTICAL_FRACTION, so rallies cannot degenerate into endless sideways bouncing.
static func constrain_direction(vx: float, vy: float, speed: float, fallback_sign_y: float) -> Vector2:
	if not (speed > 0.0) or is_nan(vx + vy) or is_inf(vx + vy):
		return Vector2(0.0, fallback_sign_y * maxf(speed, PPParams.MIN_SPEED))
	var sign_y := (fallback_sign_y if fallback_sign_y != 0.0 else 1.0) if vy == 0.0 else signf(vy)
	var sign_x := signf(vx)
	var min_frac := maxf(PPParams.MIN_VERTICAL_FRACTION, cos(PPParams.MAX_BOUNCE_ANGLE))
	var mag := Vector2(vx, vy).length()
	var frac := minf(1.0, absf(vy) / mag) if mag > 0.0 else 0.0
	var f := maxf(frac, min_frac)
	return Vector2(sign_x * speed * sqrt(maxf(0.0, 1.0 - f * f)), sign_y * speed * f)

## Outgoing velocity and spin for a paddle return. out_dir_y is -1 for the bottom paddle, +1 for the top paddle.
static func deflect_ball(ball_x: float, paddle_x: float, half_width: float, paddle_vx: float, speed: float, out_dir_y: float) -> Dictionary:
	var offset := clampf((ball_x - paddle_x) / (half_width + PPParams.BALL_RADIUS * 0.5), -1.0, 1.0)
	var angle := offset * PPParams.MAX_BOUNCE_ANGLE
	var vx := sin(angle) * speed
	var vy := out_dir_y * cos(angle) * speed
	vx += paddle_vx * PPParams.PADDLE_INFLUENCE
	var m := Vector2(vx, vy).length()
	if m > 0.0:
		vx = vx / m * speed
		vy = vy / m * speed
	var c := constrain_direction(vx, vy, speed, out_dir_y)
	return {"v": c, "spin": clampf(paddle_vx * PPParams.SPIN_STRENGTH, -PPParams.MAX_SPIN, PPParams.MAX_SPIN)}

static func apply_spin(v: Vector2, spin: float, dt: float) -> Vector2:
	var a := spin * dt
	if a == 0.0:
		return v
	return Vector2(v.x * cos(a) - v.y * sin(a), v.x * sin(a) + v.y * cos(a))

## Next paddle velocity: ease toward target_x at no more than max_speed, change by at most accel*dt, never leave [min_x, max_x].
static func paddle_velocity(x: float, vx: float, target_x: float, dt: float, max_speed: float, accel: float, min_x: float, max_x: float) -> float:
	if not (dt > 0.0):
		return 0.0
	var room_r := maxf(0.0, (max_x - x) - absf(vx) * dt)
	var room_l := maxf(0.0, (x - min_x) - absf(vx) * dt)
	var stop_right := sqrt(2.0 * accel * 0.85 * room_r)
	var stop_left := sqrt(2.0 * accel * 0.85 * room_l)
	var desired := clampf((target_x - x) * 22.0, -minf(max_speed, stop_left), minf(max_speed, stop_right))
	var dv := clampf(desired - vx, -accel * dt, accel * dt)
	var nxt := clampf(vx + dv, -max_speed, max_speed)
	var nx := x + nxt * dt
	if nx < min_x or nx > max_x:
		nxt = (clampf(nx, min_x, max_x) - x) / dt
	return nxt if not (is_nan(nxt) or is_inf(nxt)) else 0.0

## Where an object moving (vx, vy) from (px, py) will be when it reaches y = target_y, unfolding wall bounces between min_x and max_x.
## Returns {} when it is not heading there, else {x, t, bounces}.
static func predict_crossing(px: float, py: float, vx: float, vy: float, target_y: float, min_x: float, max_x: float) -> Dictionary:
	var dy := target_y - py
	if absf(vy) < 1e-6:
		return {"x": px, "t": 0.0, "bounces": 0} if dy == 0.0 else {}
	if signf(dy) != signf(vy) and dy != 0.0:
		return {}
	var ratio := dy / vy
	var raw := px + vx * ratio
	var width := max_x - min_x
	if width <= 0.0:
		return {"x": min_x, "t": ratio, "bounces": 0}
	var u := fposmod(raw - min_x, 2.0 * width)
	var x := min_x + u if u <= width else min_x + 2.0 * width - u
	return {"x": x, "t": ratio, "bounces": int(floor(absf(raw - min_x) / width))}
