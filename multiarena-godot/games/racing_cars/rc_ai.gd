class_name RacingAI
extends RefCounted
## Computer driver. Follows the racing line with pure pursuit and a speed plan from curvature (corner speed from the car's own
## grip, then a backward pass for braking distance). It uses the same inputs a person has and obeys the same physics; there is
## no rubber-banding. Difficulty only changes the pace it will carry, braking margin, reaction time, overtaking and nitro use.

var player := 1
var style: Dictionary
var rng := RandomNumberGenerator.new()
var plan := PackedFloat32Array()
var last_state := "Racing"
var _timer := 0.0
var _nitro_on := false
var _stuck_t := 0.0
var _reverse_t := 0.0
var _queue: Array[Dictionary] = []
var _t := 0.0

func _init(p: int, difficulty: String, seed_v: int) -> void:
	player = p
	style = RacingData.AI_STYLES.get(difficulty, RacingData.AI_STYLES["medium"])
	rng.seed = seed_v

func reset() -> void:
	_timer = 0.0
	_nitro_on = false
	_stuck_t = 0.0
	_reverse_t = 0.0
	_queue.clear()

func _ensure_plan(e: RacingEngine) -> void:
	if plan.size() > 0:
		return
	var me := e.cars[player]
	var pace: float = style["pace"]
	var limit: float = float(me.spec["grip"]) * RacingData.G * 0.8 * pace * pace
	var brake: float = float(me.spec["brake"]) * 0.72 / float(style["margin"])
	plan = e.track.plan_speeds(limit, brake, float(me.spec["vmax"]) * pace)

## Called every simulation step; decides on its own interval and applies each decision after a reaction delay.
func update(e: RacingEngine, dt: float) -> void:
	_t += dt
	_timer -= dt
	if _timer <= 0.0:
		_timer = float(style["interval"])
		_queue.append({"at": _t + float(style["reaction"]), "cmd": _decide(e)})
	while _queue.size() > 0 and float(_queue[0]["at"]) <= _t:
		var cmd: Dictionary = _queue.pop_front()["cmd"]
		e.set_ai_axis(player, float(cmd["steer"]), float(cmd["throttle"]))
		e.set_button(player, "brake", bool(cmd["brake"]))
		e.set_button(player, "nitro", bool(cmd["nitro"]))

func _decide(e: RacingEngine) -> Dictionary:
	_ensure_plan(e)
	var me := e.cars[player]
	var foe := e.cars[1 - player]
	var tr := e.track
	var v := maxf(0.0, me.forward)
	if me.finished or not e.resolution.is_empty():
		return {"steer": 0.0, "throttle": 0.0, "brake": false, "nitro": false}
	var dt: float = style["interval"]
	if me.speed < 6.0 and me.wants_move:
		_stuck_t += dt
	else:
		_stuck_t = maxf(0.0, _stuck_t - dt * 2.0)
	if _reverse_t > 0.0:
		_reverse_t -= dt
		last_state = "Recovering"
		var toward := RacingTrack.wrap_angle(tr.heading_at(me.near.index) - me.heading)
		return {"steer": -signf(toward if toward != 0.0 else 1.0), "throttle": 0.0, "brake": true, "nitro": false}
	if _stuck_t > float(style["recover"]):
		_stuck_t = 0.0
		_reverse_t = 1.1
	var idx := me.near.index
	var ld := clampf((26.0 + v * 0.3) * float(style["look"]), 30.0, 130.0)
	var k := maxi(3, roundi(ld / tr.ds))
	var extra := 0.0
	var state := "Racing"
	if foe.active and bool(style["overtakes"]):
		var ahead := fposmod(foe.near.s - me.near.s, tr.length)
		if ahead < 120.0 and ahead > 5.0 and me.speed > foe.speed * 0.92:
			var side := signf(me.near.lateral - foe.near.lateral)
			if side == 0.0:
				side = 1.0
			extra = clampf(foe.near.lateral + side * (float(me.spec["width"]) + 16.0) - tr.line_off[idx], -tr.hw[idx] * 0.7, tr.hw[idx] * 0.7)
			state = "Overtaking"
	if foe.active:
		var dist_f := Vector2(foe.x - me.x, foe.y - me.y).length()
		if dist_f < 46.0:
			var side2 := signf(me.near.lateral - foe.near.lateral)
			if side2 == 0.0:
				side2 = 1.0
			extra += side2 * 14.0
			state = "Avoiding"
	var lim := tr.hw[idx] * 0.72
	var j := (idx + k) % tr.n
	var lat := clampf(tr.line_off[j] + extra, -lim, lim)
	var tx := tr.xs[j] - tr.ty[j] * lat
	var ty := tr.ys[j] + tr.tx[j] * lat
	var off := absf(me.near.lateral) > tr.hw[idx]
	if off:
		tx = tr.xs[j]
		ty = tr.ys[j]
		state = "OffRoad"
	var alpha := RacingTrack.wrap_angle(atan2(ty - me.y, tx - me.x) - me.heading)
	var dist := maxf(10.0, Vector2(tx - me.x, ty - me.y).length())
	var L: float = float(me.spec["a"]) + float(me.spec["b"])
	var delta := atan2(2.0 * L * sin(alpha), dist)
	var steer := clampf(delta / maxf(0.04, RacingEngine.steer_limit(me.spec, v)), -1.0, 1.0)
	steer = clampf(steer + rng.randfn(0.0, float(style["wobble"])), -1.0, 1.0)
	var m := maxi(2, ceili(v * 0.3 / tr.ds))
	var target := plan[idx]
	for q in range(1, m + 1):
		target = minf(target, plan[(idx + q) % tr.n])
	if off:
		target = minf(target, 95.0)
	var over := v - target
	var throttle := clampf((target - v) / 16.0 + 0.3, 0.25, 1.0)
	var brake := false
	if over > 3.0:
		throttle = 0.0
	if over > 9.0 and (absf(steer) < 0.22 or over > 28.0):
		brake = true
	if over > 3.0 and state == "Racing":
		state = "Cornering"
	if v < 24.0:
		throttle = maxf(throttle, 0.8)
	var straight := true
	var look_n := roundi(240.0 / tr.ds)
	var q2 := 0
	while q2 < look_n:
		if absf(tr.curv[(idx + q2) % tr.n]) > 1.0 / 650.0:
			straight = false
			break
		q2 += 3
	if _nitro_on:
		_nitro_on = straight and me.nitro > 5.0 and not brake
	else:
		_nitro_on = straight and me.nitro > 45.0 and not brake and v > 60.0 and rng.randf() < float(style["nitro"]) * 0.3
	last_state = state
	return {"steer": steer, "throttle": throttle, "brake": brake, "nitro": _nitro_on}
