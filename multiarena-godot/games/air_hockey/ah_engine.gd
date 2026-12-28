class_name AHEngine
extends RefCounted
## Pure Air Hockey simulation (no nodes). Player 0 defends the bottom goal, player 1 the top. The puck moves in sub-steps no
## longer than ~6 units so a fast puck cannot pass through a striker or post. Events: hit, wall, post, goal, shotclock.

var str_pos: Array[Vector2] = [Vector2(180.0, 496.0), Vector2(180.0, 104.0)]
var str_vel: Array[Vector2] = [Vector2.ZERO, Vector2.ZERO]
var target: Array[Vector2] = [Vector2(180.0, 496.0), Vector2(180.0, 104.0)]
var speed_scale: Array[float] = [1.0, 1.0]
var touching: Array[bool] = [false, false]
var since_hit: Array[float] = [9.0, 9.0]
var puck := Vector2(180.0, 300.0)
var pvel := Vector2.ZERO
var phase := "serve"            # serve | live | scored
var phase_timer := 0.6
var serve_side := 0             # the player whose half the puck is placed in
var point_index := 0
var rest_timer := 0.0
var clock := 0.0
var events: Array[Dictionary] = []
var goals: Array[int] = [0, 0]
var shots: Array[int] = [0, 0]
var saves: Array[int] = [0, 0]
var max_speed := 0.0
var rng := RandomNumberGenerator.new()

func _init(seed_value: int = 1) -> void:
	rng.seed = seed_value
	serve_side = 0 if rng.randf() < 0.5 else 1
	reset_for_round()

func reset_for_round() -> void:
	point_index = 0
	for i in 2:
		str_pos[i] = Vector2(AHParams.CENTER_X, AHParams.home_y(i))
		str_vel[i] = Vector2.ZERO
		target[i] = str_pos[i]
		touching[i] = false
		since_hit[i] = 9.0
	_place_for_serve(0.6)

func _place_for_serve(delay: float) -> void:
	puck = Vector2(AHParams.CENTER_X, AHParams.BOTTOM_Y - 160.0 if serve_side == 0 else AHParams.TOP_Y + 160.0)
	pvel = Vector2.ZERO
	phase = "serve"
	phase_timer = delay
	rest_timer = 0.0

func set_target(player: int, p: Vector2) -> void:
	var t := clamp_striker(player, p)
	var lag := t - str_pos[player]
	if lag.length() > AHParams.MAX_TARGET_LAG:
		t = str_pos[player] + lag.normalized() * AHParams.MAX_TARGET_LAG
	target[player] = clamp_striker(player, t)

## Where a striker may be: its own half, inside the table by its radius, outside the diagonal corner guards and clear of
## the goal posts, so it can never enter the goal mouth. Idempotent.
static func clamp_striker(player: int, p: Vector2) -> Vector2:
	var r := AHParams.STRIKER_RADIUS
	var gap := 2.0
	var a := AHParams.ARENA
	var min_x := a.position.x + r
	var max_x := a.end.x - r
	var min_y := AHParams.MID_Y + r + gap if player == 0 else AHParams.TOP_Y + r
	var max_y := AHParams.BOTTOM_Y - r if player == 0 else AHParams.MID_Y - r - gap
	var px := p.x if not is_nan(p.x) else AHParams.CENTER_X
	var py := p.y if not is_nan(p.y) else AHParams.home_y(player)
	var far_y := AHParams.BOTTOM_Y if player == 0 else AHParams.TOP_Y
	for _pass in 3:
		px = clampf(px, min_x, max_x)
		py = clampf(py, min_y, max_y)
		for corner_x: float in [a.position.x, a.end.x]:
			var sx := 1.0 if corner_x == a.position.x else -1.0
			var sy := -1.0 if player == 0 else 1.0
			var dx := (px - corner_x) * sx
			var dy := (py - far_y) * sy
			var d := (dx + dy - AHParams.CORNER) / sqrt(2.0)
			if d < r:
				var t := (r - d) / sqrt(2.0)
				px += sx * t
				py += sy * t
		for post in AHParams.posts_for(player):
			var dd := Vector2(px, py) - post
			var dist := dd.length()
			var mn := r + AHParams.POST_RADIUS + 1.0
			if dist < mn:
				if dist < 1e-6:
					py += mn
					continue
				px = post.x + dd.x / dist * mn
				py = post.y + dd.y / dist * mn
	return Vector2(clampf(px, min_x, max_x), clampf(py, min_y, max_y))

static func striker_velocity(pos: Vector2, vel: Vector2, tgt: Vector2, dt: float, max_speed: float, accel: float) -> Vector2:
	if not (dt > 0.0):
		return Vector2.ZERO
	var d := (tgt - pos) * 22.0
	if d.length() > max_speed:
		d = d.normalized() * max_speed
	var a := d - vel
	var limit := accel * dt
	if a.length() > limit:
		a = a.normalized() * limit
	var v := vel + a
	if v.length() > max_speed:
		v = v.normalized() * max_speed
	return v if not (is_nan(v.x) or is_nan(v.y)) else Vector2.ZERO

## Puck velocity after a striker hit (kinematic striker: strikerMass sets how much of its speed it hands over).
## Returns {} when the puck is already moving away.
static func striker_puck_response(puck_v: Vector2, striker_v: Vector2, n: Vector2) -> Dictionary:
	var rel := (puck_v - striker_v).dot(n)
	if not (rel < -1e-6):
		return {}
	var share := AHParams.STRIKER_MASS / (AHParams.STRIKER_MASS + AHParams.PUCK_MASS)
	var dv := minf(-rel * (1.0 + AHParams.STRIKER_RESTITUTION) * share, AHParams.MAX_HIT_IMPULSE)
	var v := puck_v + n * dv
	if v.length() > AHParams.MAX_PUCK_SPEED:
		v = v.normalized() * AHParams.MAX_PUCK_SPEED
	return {"v": v, "closing": -rel}

## "p1" scored (0) when the puck centre crossed the top line inside the mouth; 1 for the bottom line; -1 otherwise.
static func detect_goal(prev: Vector2, cur: Vector2) -> int:
	var half := AHParams.GOAL_WIDTH * 0.5
	var dy := cur.y - prev.y
	if prev.y >= AHParams.TOP_Y and cur.y < AHParams.TOP_Y:
		var x := cur.x if dy == 0.0 else prev.x + (cur.x - prev.x) * (AHParams.TOP_Y - prev.y) / dy
		if absf(x - AHParams.CENTER_X) <= half:
			return 0
	if prev.y <= AHParams.BOTTOM_Y and cur.y > AHParams.BOTTOM_Y:
		var x2 := cur.x if dy == 0.0 else prev.x + (cur.x - prev.x) * (AHParams.BOTTOM_Y - prev.y) / dy
		if absf(x2 - AHParams.CENTER_X) <= half:
			return 1
	return -1

func _event(e: Dictionary) -> void:
	events.append(e)

func step(dt: float) -> void:
	clock += dt
	since_hit[0] += dt
	since_hit[1] += dt
	for i in 2:
		var t := clamp_striker(i, target[i])
		var v := striker_velocity(str_pos[i], str_vel[i], t, dt, AHParams.MAX_STRIKER_SPEED * speed_scale[i], AHParams.STRIKER_ACCEL)
		var nxt := clamp_striker(i, str_pos[i] + v * dt)
		str_vel[i] = (nxt - str_pos[i]) / dt
		str_pos[i] = nxt
	if phase == "live":
		_step_puck(dt)
	else:
		phase_timer -= dt
		if phase_timer <= 0.0:
			if phase == "scored":
				_place_for_serve(AHParams.RESTART_DELAY)
			else:
				_place_for_serve(0.0)
				phase = "live"

func _step_puck(dt: float) -> void:
	var pre_speed := pvel.length()
	var travel := (pvel.length() + maxf(str_vel[0].length(), str_vel[1].length())) * dt
	var n := clampi(int(ceil(travel / 6.0)), 1, 14)
	var h := dt / n
	for _i in n:
		var prev := puck
		pvel *= exp(-AHParams.PUCK_DAMPING * h)
		var sp := pvel.length()
		if sp > 0.0:
			pvel *= maxf(0.0, sp - AHParams.PUCK_FRICTION * h) / sp
		puck += pvel * h
		_collide_walls(pre_speed)
		_collide_posts()
		_collide_corners()
		for i in 2:
			_collide_striker(i, pre_speed)
		_confine()
		var scorer := detect_goal(prev, puck)
		if scorer >= 0:
			_award(scorer)
			return
	for i in 2:
		_unstick(i)
	var sp2 := pvel.length()
	if is_nan(sp2):
		pvel = Vector2.ZERO
		sp2 = 0.0
	if sp2 > AHParams.MAX_PUCK_SPEED:
		pvel = pvel * (AHParams.MAX_PUCK_SPEED / sp2)
		sp2 = AHParams.MAX_PUCK_SPEED
	if sp2 < 3.0:
		pvel = Vector2.ZERO
		sp2 = 0.0
	max_speed = maxf(max_speed, sp2)
	# Shot clock: a puck left at rest too long is passed to the other half, so nobody can stall the match.
	rest_timer = rest_timer + dt if sp2 < 25.0 else 0.0
	if rest_timer >= AHParams.REST_LIMIT:
		rest_timer = 0.0
		puck.y = AHParams.TOP_Y + 160.0 if puck.y > AHParams.MID_Y else AHParams.BOTTOM_Y - 160.0
		puck.x = AHParams.CENTER_X + (puck.x - AHParams.CENTER_X) * 0.5
		pvel = Vector2.ZERO
		_event({"type": "shotclock", "pos": puck})

func _collide_walls(_pre: float) -> void:
	var r := AHParams.PUCK_RADIUS
	var a := AHParams.ARENA
	if puck.x - r < a.position.x:
		puck.x = a.position.x + r
		if pvel.x < 0.0:
			_event({"type": "wall", "pos": puck, "strength": clampf(absf(pvel.x) / AHParams.MAX_PUCK_SPEED, 0.0, 1.0)})
			pvel.x = -pvel.x * AHParams.WALL_RESTITUTION
	elif puck.x + r > a.end.x:
		puck.x = a.end.x - r
		if pvel.x > 0.0:
			_event({"type": "wall", "pos": puck, "strength": clampf(absf(pvel.x) / AHParams.MAX_PUCK_SPEED, 0.0, 1.0)})
			pvel.x = -pvel.x * AHParams.WALL_RESTITUTION
	var half := AHParams.GOAL_WIDTH * 0.5
	if absf(puck.x - AHParams.CENTER_X) > half:   # solid end walls beside the goal mouth
		if puck.y - r < AHParams.TOP_Y and pvel.y < 0.0 and puck.y > AHParams.TOP_Y - 1.0:
			puck.y = AHParams.TOP_Y + r
			_event({"type": "wall", "pos": puck, "strength": clampf(absf(pvel.y) / AHParams.MAX_PUCK_SPEED, 0.0, 1.0)})
			pvel.y = -pvel.y * AHParams.WALL_RESTITUTION
		elif puck.y + r > AHParams.BOTTOM_Y and pvel.y > 0.0 and puck.y < AHParams.BOTTOM_Y + 1.0:
			puck.y = AHParams.BOTTOM_Y - r
			_event({"type": "wall", "pos": puck, "strength": clampf(absf(pvel.y) / AHParams.MAX_PUCK_SPEED, 0.0, 1.0)})
			pvel.y = -pvel.y * AHParams.WALL_RESTITUTION

func _collide_posts() -> void:
	var rr := AHParams.PUCK_RADIUS + AHParams.POST_RADIUS
	for pl in 2:
		for post in AHParams.posts_for(pl):
			var d := puck - post
			var dist := d.length()
			if dist < rr and dist > 1e-6:
				var nrm := d / dist
				puck = post + nrm * rr
				var vn := pvel.dot(nrm)
				if vn < 0.0:
					_event({"type": "post", "pos": puck, "strength": clampf(-vn / AHParams.MAX_PUCK_SPEED, 0.0, 1.0)})
					pvel -= nrm * vn * (1.0 + AHParams.POST_RESTITUTION)

func _collide_corners() -> void:
	var r := AHParams.PUCK_RADIUS
	for seg in AHParams.corner_segments():
		var a: Vector2 = seg[0]
		var b: Vector2 = seg[1]
		var ab := b - a
		var t := clampf((puck - a).dot(ab) / ab.length_squared(), 0.0, 1.0)
		var closest := a + ab * t
		var d := puck - closest
		var dist := d.length()
		if dist < r and dist > 1e-6:
			var nrm := d / dist
			puck = closest + nrm * r
			var vn := pvel.dot(nrm)
			if vn < 0.0:
				pvel -= nrm * vn * (1.0 + AHParams.WALL_RESTITUTION)

func _collide_striker(i: int, pre_speed: float) -> void:
	var rr := AHParams.STRIKER_RADIUS + AHParams.PUCK_RADIUS
	var d := puck - str_pos[i]
	var dist := d.length()
	if dist >= rr:
		return
	var nrm := d / dist if dist > 1e-6 else Vector2(0.0, -1.0 if i == 0 else 1.0)
	if since_hit[i] >= AHParams.HIT_COOLDOWN:
		var pre := pvel
		var resp := striker_puck_response(pvel, str_vel[i], nrm)
		if not resp.is_empty():
			var since := since_hit[i]
			since_hit[i] = 0.0
			pvel = resp["v"]
			var out := pvel.length()
			if since >= AHParams.STAT_GAP:
				var toward_own := pre.y > 0.0 if i == 0 else pre.y < 0.0
				var toward_opp := pvel.y < 0.0 if i == 0 else pvel.y > 0.0
				if toward_own and pre.length() >= AHParams.SHOT_MIN_SPEED:
					saves[i] += 1
				if toward_opp and out >= AHParams.SHOT_MIN_SPEED:
					shots[i] += 1
			_event({"type": "hit", "player": i, "pos": str_pos[i] + nrm * AHParams.STRIKER_RADIUS, "closing": float(resp["closing"]), "strength": clampf(float(resp["closing"]) / AHParams.MAX_PUCK_SPEED, 0.3, 1.0)})
	puck = str_pos[i] + nrm * rr

func _confine() -> void:
	var r := AHParams.PUCK_RADIUS
	var a := AHParams.ARENA
	puck.x = clampf(puck.x, a.position.x + r, a.end.x - r)
	if absf(puck.x - AHParams.CENTER_X) >= AHParams.GOAL_WIDTH * 0.5 - r * 0.5:
		var min_y := AHParams.TOP_Y + r
		var max_y := AHParams.BOTTOM_Y - r
		if puck.y < min_y and puck.y > AHParams.TOP_Y - 2.0:
			puck.y = min_y
			pvel.y = maxf(pvel.y, 0.0)
		elif puck.y > max_y and puck.y < AHParams.BOTTOM_Y + 2.0:
			puck.y = max_y
			pvel.y = minf(pvel.y, 0.0)

## A puck squeezed between a striker and a wall is slid out along the wall and sent away from the striker.
func _unstick(i: int) -> void:
	var rr := AHParams.STRIKER_RADIUS + AHParams.PUCK_RADIUS
	var d := puck - str_pos[i]
	if d.length() >= rr - 0.5:
		return
	var dir := d.normalized() if d.length() > 1e-6 else Vector2(0.0, 1.0 if puck.y < AHParams.MID_Y else -1.0)
	var rp := AHParams.PUCK_RADIUS
	var a := AHParams.ARENA
	var want := str_pos[i] + dir * (rr + 0.5)
	var p := Vector2(clampf(want.x, a.position.x + rp, a.end.x - rp), clampf(want.y, AHParams.TOP_Y + rp, AHParams.BOTTOM_Y - rp))
	if p.distance_to(str_pos[i]) < rr:
		if p.x != want.x and p.y == want.y:
			var dy := signf(want.y - str_pos[i].y)
			if dy == 0.0:
				dy = 1.0 if str_pos[i].y < AHParams.MID_Y else -1.0
			p.y = clampf(str_pos[i].y + dy * (sqrt(maxf(0.0, rr * rr - pow(p.x - str_pos[i].x, 2.0))) + 0.5), AHParams.TOP_Y + rp, AHParams.BOTTOM_Y - rp)
		elif p.y != want.y and p.x == want.x:
			var dx := signf(want.x - str_pos[i].x)
			if dx == 0.0:
				dx = 1.0 if str_pos[i].x < AHParams.CENTER_X else -1.0
			p.x = clampf(str_pos[i].x + dx * (sqrt(maxf(0.0, rr * rr - pow(p.y - str_pos[i].y, 2.0))) + 0.5), a.position.x + rp, a.end.x - rp)
	puck = p
	var e := (p - str_pos[i]).normalized()
	pvel = e * minf(AHParams.MAX_PUCK_SPEED, maxf(260.0, pvel.length()))

func _award(scorer: int) -> void:
	if phase != "live":
		return
	phase = "scored"
	phase_timer = AHParams.GOAL_DELAY
	goals[scorer] += 1
	serve_side = 1 - scorer
	pvel = Vector2.ZERO
	_event({"type": "goal", "scorer": scorer, "pos": puck, "index": point_index})
	point_index += 1

func take_events() -> Array[Dictionary]:
	var e := events
	events = []
	return e
