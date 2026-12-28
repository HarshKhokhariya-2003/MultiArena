class_name PoolAI
extends RefCounted
## The computer player. Five levels. It finds geometric candidates (direct, bank, combination), verifies the best ones with the real physics
## (the same PoolSim the player gets) and picks by outcome; execution error is human-like noise on angle, power and spin. Time-sliced: call work().

const LEVELS: Array[String] = ["beginner", "easy", "medium", "hard", "expert"]
const PROFILES := {
	"beginner": {"angle_sd": 0.05, "power_sd": 0.28, "spin_sd": 0.0, "sims": 0, "budget": 0, "banks": false, "combos": false, "spin": false, "safeties": false, "shape": false},
	"easy": {"angle_sd": 0.022, "power_sd": 0.16, "spin_sd": 0.0, "sims": 0, "budget": 0, "banks": false, "combos": false, "spin": false, "safeties": false, "shape": false},
	"medium": {"angle_sd": 0.0105, "power_sd": 0.09, "spin_sd": 0.03, "sims": 5, "budget": 350, "banks": true, "combos": false, "spin": false, "safeties": false, "shape": true},
	"hard": {"angle_sd": 0.0048, "power_sd": 0.05, "spin_sd": 0.03, "sims": 9, "budget": 800, "banks": true, "combos": false, "spin": true, "safeties": true, "shape": true},
	"expert": {"angle_sd": 0.0017, "power_sd": 0.022, "spin_sd": 0.02, "sims": 14, "budget": 1500, "banks": true, "combos": true, "spin": true, "safeties": true, "shape": true},
}

static func level_for_difficulty(d: String) -> String:
	return "hard" if d == "hard" else ("medium" if d == "medium" else "easy")

class Cand:
	var target := 0
	var pocket := 0
	var angle := 0.0
	var power := 0.0
	var quality := 0.0
	var kind := "direct"
	var cut := 0.0
	var ghost := Vector2.ZERO
	var via := -1

class Shot:
	var angle := 0.0
	var power := 0.5
	var spin_x := 0.0
	var spin_y := 0.0
	var called := -1
	var push_out := false
	var place := Vector2.INF
	var note := ""

const R := PoolData.R
const D := 2.0 * PoolData.R

# ---------- geometry ----------
static func _seg_dist(p: Vector2, a: Vector2, b: Vector2) -> float:
	var e := b - a
	var l2 := e.length_squared()
	var t := 0.0 if l2 == 0.0 else clampf((p - a).dot(e) / l2, 0.0, 1.0)
	return p.distance_to(a + e * t)

static func _clear(balls: Array[PoolSim.Ball], a: Vector2, b: Vector2, ignore: Array, clearance: float = D - 1.0) -> bool:
	for o in balls:
		if o.live and not ignore.has(o.id) and _seg_dist(Vector2(o.x, o.y), a, b) < clearance:
			return false
	return true

static func _travel(v: float) -> float:
	var c0 := PoolData.MU_ROLL * PoolData.G
	var k := PoolData.DRAG
	return v / k - (c0 / (k * k)) * log(1.0 + (k * v) / c0)

static func _speed_for(s: float) -> float:
	var lo := 0.0
	var hi := PoolData.MAX_SPEED
	for i in 40:
		var m := (lo + hi) / 2.0
		if _travel(m) < s:
			lo = m
		else:
			hi = m
	return hi

static func _power_for(v: float, spin_mag: float = 0.0) -> float:
	return clampf(pow(v / (PoolData.MAX_SPEED * (1.0 - 0.18 * spin_mag)), 1.0 / 1.5), 0.04, 1.0)

static func _pocket_aim(k: Dictionary) -> Vector2:
	if not bool(k["corner"]):
		return Vector2(float(k["x"]), 6.0 if float(k["y"]) < 0.0 else PoolData.TW - 6.0)
	var cx := 0.0 if float(k["x"]) < PoolData.TL / 2.0 else PoolData.TL
	var cy := 0.0 if float(k["y"]) < PoolData.TW / 2.0 else PoolData.TW
	return Vector2(cx + (40.0 if cx == 0.0 else -40.0), cy + (40.0 if cy == 0.0 else -40.0))

## Geometric shot candidates for the current layout, best quality first. quality is roughly 0..1.
static func candidates(balls: Array[PoolSim.Ball], targets: Array[int], banks: bool, combos: bool) -> Array[Cand]:
	var cue := balls[0]
	var cp := Vector2(cue.x, cue.y)
	var out: Array[Cand] = []
	for id in targets:
		var b := balls[id]
		if not b.live:
			continue
		var bp := Vector2(b.x, b.y)
		for p in PoolData.POCKETS.size():
			var aim_pt := _pocket_aim(PoolData.POCKETS[p])
			var dv := aim_pt - bp
			var d := dv.length()
			var u := dv / d
			var g := bp - u * D
			if not PoolSim.in_bounds(g.x, g.y, -2.0):
				continue
			var cv := g - cp
			var cd := cv.length()
			if cd < 1.0:
				continue
			var cos_cut := cv.dot(u) / cd
			if cos_cut < 0.12:
				continue
			if not _clear(balls, cp, g, [0, id]):
				continue
			if not _clear(balls, bp, aim_pt, [0, id]):
				continue
			var c := Cand.new()
			c.target = id
			c.pocket = p
			c.cut = acos(minf(1.0, cos_cut))
			c.quality = cos_cut * 0.62 + 0.38 * maxf(0.0, 1.0 - (cd + d) / 3400.0)
			var v_obj := _speed_for(d + 220.0) * 1.4
			var v_cue_contact := v_obj / maxf(0.2, cos_cut * 0.93)
			var v0 := _speed_for(cd + _travel(v_cue_contact)) * 1.2
			c.angle = atan2(cv.y, cv.x)
			c.power = _power_for(v0)
			c.ghost = g
			out.append(c)
		if banks:
			out.append_array(_bank_candidates(balls, id))
	if combos:
		out.append_array(_combo_candidates(balls, targets))
	out.sort_custom(func(a: Cand, b: Cand) -> bool: return a.quality > b.quality)
	return out

static func _bank_candidates(balls: Array[PoolSim.Ball], id: int) -> Array[Cand]:
	var cue := balls[0]
	var cp := Vector2(cue.x, cue.y)
	var b := balls[id]
	var bp := Vector2(b.x, b.y)
	var out: Array[Cand] = []
	var rails: Array = [["y", R], ["y", PoolData.TW - R], ["x", R], ["x", PoolData.TL - R]]
	for rail in rails:
		for p in PoolData.POCKETS.size():
			var k: Dictionary = PoolData.POCKETS[p]
			var kp := Vector2(float(k["x"]), float(k["y"]))
			var at: float = rail[1]
			var m := Vector2(kp.x, 2.0 * at - kp.y) if rail[0] == "y" else Vector2(2.0 * at - kp.x, kp.y)
			var dv := m - bp
			var d := dv.length()
			if d < 200.0:
				continue
			var u := dv / d
			var t := ((at - bp.y) / u.y) if rail[0] == "y" else ((at - bp.x) / u.x)
			if not (t > 40.0 and t < d):
				continue
			var hit := bp + u * t
			if not PoolSim.in_bounds(hit.x, hit.y, 60.0):
				continue
			var g := bp - u * D
			if not PoolSim.in_bounds(g.x, g.y, -2.0):
				continue
			var cv := g - cp
			var cd := cv.length()
			var cos_cut := cv.dot(u) / cd
			if cos_cut < 0.45:
				continue
			if not _clear(balls, cp, g, [0, id]) or not _clear(balls, bp, hit, [0, id]) or not _clear(balls, hit, kp, [0, id]):
				continue
			var c := Cand.new()
			c.target = id
			c.pocket = p
			c.kind = "bank"
			c.quality = 0.16 + cos_cut * 0.22 - (d / 6000.0)
			var v0 := _speed_for(cd + 0.55 * _speed_for(0.0) + _travel(_speed_for(d + 500.0) / maxf(0.3, cos_cut)))
			c.angle = atan2(cv.y, cv.x)
			c.power = _power_for(v0)
			c.cut = acos(minf(1.0, cos_cut))
			c.ghost = g
			out.append(c)
	return out

static func _combo_candidates(balls: Array[PoolSim.Ball], targets: Array[int]) -> Array[Cand]:
	var cue := balls[0]
	var cp := Vector2(cue.x, cue.y)
	var out: Array[Cand] = []
	for lead in targets:
		var l1 := balls[lead]
		if not l1.live:
			continue
		var lp := Vector2(l1.x, l1.y)
		for o in balls:
			if o.id == 0 or o.id == lead or not o.live:
				continue
			var op := Vector2(o.x, o.y)
			if lp.distance_to(op) > 700.0:
				continue
			for p in PoolData.POCKETS.size():
				var aim := _pocket_aim(PoolData.POCKETS[p])
				var dv := aim - op
				var d := dv.length()
				var u := dv / d
				var g_o := op - u * D
				var lv := g_o - lp
				var ld := lv.length()
				if ld < 1.0:
					continue
				var lu := lv / ld
				var g_l := lp - lu * D
				var cv := g_l - cp
				var cd := cv.length()
				var cos_cut := cv.dot(lu) / cd
				if cos_cut < 0.55 or not PoolSim.in_bounds(g_l.x, g_l.y, -2.0):
					continue
				if not _clear(balls, cp, g_l, [0, lead]) or not _clear(balls, lp, g_o, [0, lead, o.id]) or not _clear(balls, op, aim, [0, lead, o.id]):
					continue
				var c := Cand.new()
				c.target = lead
				c.pocket = p
				c.kind = "combo"
				c.via = o.id
				var v := _speed_for(d + 200.0) / 0.8 / maxf(0.5, cos_cut)
				var v0 := _speed_for(cd + ld + _travel(v))
				c.angle = atan2(cv.y, cv.x)
				c.power = _power_for(v0)
				c.quality = 0.2 + 0.1 * cos_cut
				c.cut = acos(minf(1.0, cos_cut))
				c.ghost = g_l
				out.append(c)
	return out

static func best_quality(balls: Array[PoolSim.Ball], state: PoolRules.State, as_player: int) -> float:
	var s := state.clone()
	s.current = as_player
	var c := candidates(balls, PoolRules.legal_targets(s), false, false)
	return c[0].quality if c.size() > 0 else 0.0

# ---------- cue ball placement ----------
static func choose_cue_placement(balls: Array[PoolSim.Ball], state: PoolRules.State, rng: RandomNumberGenerator, level: String) -> Vector2:
	var zone_max := PoolData.HEAD_X if state.hand_zone == "head" else PoolData.TL - R
	if state.break_pending:
		return Vector2(PoolData.HEAD_X, PoolData.TW / 2.0 + rng.randfn(0.0, 120.0))
	var targets := PoolRules.legal_targets(state)
	var best := Vector2(PoolData.HEAD_X, PoolData.TW / 2.0)
	var best_q := -1.0
	var trial := PoolSim.clone_balls(balls)
	var step := 400.0 if level == "beginner" else 140.0
	var noise := 0.5 if level == "beginner" else (0.15 if level == "easy" else 0.02)
	var x := R + 5.0
	while x <= zone_max:
		var y := R + 5.0
		while y <= PoolData.TW - R - 5.0:
			if not PoolSim.overlaps(balls, x, y, 0, 2.0):
				var too_close := false
				for k in PoolData.POCKETS:
					if Vector2(float(k["x"]) - x, float(k["y"]) - y).length() < 120.0:
						too_close = true
				if not too_close:
					trial[0].x = x
					trial[0].y = y
					trial[0].live = true
					var c := candidates(trial, targets, false, false)
					var q := (c[0].quality if c.size() > 0 else 0.0) + rng.randfn(0.0, noise)
					if q > best_q:
						best_q = q
						best = Vector2(x, y)
			y += step
		x += step
	return best

# ---------- the planner (time-sliced) ----------
var balls_work: Array[PoolSim.Ball] = []
var state: PoolRules.State
var level := "easy"
var prof: Dictionary
var rng: RandomNumberGenerator
var result: Shot = null          # set when finished
var done := false
var _jobs: Array = []            # [Cand, sx, sy, mul]
var _job_i := 0
var _best: Dictionary = {}
var _targets: Array[int] = []
var _placed := Vector2.INF
var _stage := 0
var _elapsed := 0
var _safety_added := false

func begin(balls: Array[PoolSim.Ball], st: PoolRules.State, lvl: String, r: RandomNumberGenerator) -> void:
	state = st
	level = lvl
	prof = PROFILES[lvl]
	rng = r
	balls_work = PoolSim.clone_balls(balls)
	done = false
	result = null
	_stage = 0
	_elapsed = 0
	_jobs.clear()
	_job_i = 0
	_best = {}
	_safety_added = false

func _finish(shot: Shot, called: int, push_out: bool, note: String) -> void:
	var s := Shot.new()
	s.angle = shot.angle + rng.randfn(0.0, prof["angle_sd"]) * 1.7
	s.power = clampf(shot.power * (1.0 + rng.randfn(0.0, prof["power_sd"])), 0.03, 1.0)
	var has_spin := shot.spin_x != 0.0 or shot.spin_y != 0.0
	s.spin_x = clampf(shot.spin_x + (rng.randfn(0.0, prof["spin_sd"]) if has_spin else 0.0), -0.9, 0.9)
	s.spin_y = clampf(shot.spin_y + (rng.randfn(0.0, prof["spin_sd"]) if has_spin else 0.0), -0.9, 0.9)
	s.called = called
	s.push_out = push_out
	s.place = _placed
	s.note = note
	result = s
	done = true

func _called_for(c: Cand) -> int:
	if not PoolRules.needs_call(state):
		return -1
	return c.pocket if c != null else 0

func _nearest_target() -> PoolSim.Ball:
	var cue := balls_work[0]
	var best: PoolSim.Ball = null
	var bd := INF
	for i in _targets:
		var b := balls_work[i]
		if not b.live:
			continue
		var d := Vector2(b.x - cue.x, b.y - cue.y).length()
		if d < bd:
			bd = d
			best = b
	return best

func _score(angle: float, power: float, sx: float, sy: float, called: int, push_out: bool) -> float:
	var sim := PoolSim.new(balls_work)
	sim.emit = false
	sim.strike(angle, power, sx, sy)
	sim.run(16.0)
	var res := PoolRules.resolve(state, sim.record, called, push_out)
	var me := state.current
	if res.state.winner == me:
		return 10000.0
	if res.state.winner >= 0:
		return -10000.0
	var sc := 0.0
	if res.foul != "":
		sc -= 520.0 if sim.record.cue_pocketed else 380.0
	sc += res.scored.size() * 220.0
	var shape: bool = prof["shape"]
	var nxt := res.state
	if res.continues and shape:
		sc += 140.0 * best_quality(sim.balls, nxt, nxt.current)
	if not res.continues and res.foul == "" and shape:
		sc -= 90.0 * best_quality(sim.balls, nxt, nxt.current)
	if res.foul != "":
		sc -= 40.0 * best_quality(sim.balls, nxt, nxt.current)
	return sc

func _consider(angle: float, power: float, sx: float, sy: float, called: int, bonus: float, note: String) -> void:
	var sc := _score(angle, power, sx, sy, called, false) + bonus
	if _best.is_empty() or sc > float(_best["sc"]):
		_best = {"angle": angle, "power": power, "sx": sx, "sy": sy, "called": called, "sc": sc, "note": note}

## Run for at most budget_ms milliseconds of this frame. Sets done and result when the plan is ready.
func work(budget_ms: int) -> void:
	if done:
		return
	var t0 := Time.get_ticks_msec()
	if _stage == 0:
		var st := state
		_placed = Vector2.INF
		var cue := balls_work[0]
		if st.ball_in_hand or not cue.live:
			_placed = choose_cue_placement(balls_work, st, rng, level)
			cue.x = _placed.x
			cue.y = _placed.y
			cue.live = true
			cue.stop()
		_targets = PoolRules.legal_targets(st)
		var cp := Vector2(cue.x, cue.y)
		if st.break_pending:
			var apex: PoolSim.Ball = balls_work[1]
			var target := apex
			for b in balls_work:
				if b.id != 0 and b.x < target.x:
					target = b
			var shot := Shot.new()
			shot.angle = atan2(target.y - cp.y, target.x - cp.x)
			shot.power = 0.7 if level == "beginner" else (0.8 if level == "easy" else 0.95)
			shot.spin_y = 0.05 if level == "expert" else 0.0
			_finish(shot, -1, false, "break")
			return
		var cands := candidates(balls_work, _targets, prof["banks"], prof["combos"])
		if int(prof["sims"]) == 0:
			var direct: Array[Cand] = []
			for c in cands:
				if c.kind == "direct":
					direct.append(c)
			var pick: Cand = null
			if direct.size() > 0:
				if level == "beginner":
					pick = direct[rng.randi_range(0, direct.size() - 1)]
				else:
					pick = direct[0]
			var s := Shot.new()
			if pick != null:
				s.angle = pick.angle
				s.power = minf(1.0, maxf(0.2, pick.power * 1.15)) if level == "beginner" else pick.power
				_finish(s, _called_for(pick), false, "direct shot")
			else:
				var near := _nearest_target()
				s.angle = atan2(near.y - cp.y, near.x - cp.x) if near != null else 0.0
				s.power = 0.35 if level == "beginner" else 0.3
				_finish(s, _called_for(null), false, "hit a ball")
			return
		# push-out for 9-ball
		if st.push_out_available and bool(prof["safeties"]):
			var good := 0
			for c in cands:
				if c.quality > 0.42:
					good += 1
			if good == 0 and _targets.size() > 0:
				var nb := balls_work[_targets[0]]
				var s2 := Shot.new()
				s2.angle = atan2(nb.y - cp.y, nb.x - cp.x) + 0.18
				s2.power = 0.22
				_finish(s2, -1, true, "push-out")
				return
		var spin_sets: Array = [[0.0, 0.0], [0.0, 0.55], [0.0, -0.55], [0.4, 0.0], [-0.4, 0.0]] if bool(prof["spin"]) else [[0.0, 0.0]]
		var top := mini(int(prof["sims"]), cands.size())
		for i in top:
			var sets: Array = spin_sets if i < 3 else [[0.0, 0.0]]
			for ss in sets:
				for mul: float in [1.0, 0.88, 1.14, 1.3]:
					_jobs.append([cands[i], ss[0], ss[1], mul, i])
		_stage = 1
	if _stage == 1:
		var total_budget: int = prof["budget"]
		while _job_i < _jobs.size():
			if Time.get_ticks_msec() - t0 >= budget_ms:
				_elapsed += Time.get_ticks_msec() - t0
				return
			var j: Array = _jobs[_job_i]
			var first_of_cand: bool = _job_i == 0 or _jobs[_job_i - 1][0] != j[0]
			if _elapsed > total_budget and not _best.is_empty() and first_of_cand and _job_i > 0:
				break
			var c: Cand = j[0]
			var sx: float = j[1]
			var sy: float = j[2]
			var mul: float = j[3]
			_consider(c.angle, minf(1.0, c.power * mul), sx, sy, _called_for(c), c.quality * 20.0, "%s%s" % [c.kind, " with spin" if sx != 0.0 or sy != 0.0 else ""])
			_job_i += 1
		_stage = 2
		_job_i = 0
		_jobs.clear()
		if (_best.is_empty() or float(_best["sc"]) < 120.0) and bool(prof["safeties"]):
			var cue2 := balls_work[0]
			var n := 0
			for id in _targets:
				if n >= 6:
					break
				var b := balls_work[id]
				if not b.live:
					continue
				n += 1
				var base := atan2(b.y - cue2.y, b.x - cue2.x)
				if not _clear(balls_work, Vector2(cue2.x, cue2.y), Vector2(b.x, b.y), [0, id], D - 1.0):
					continue
				for off: float in [0.0, 0.05, -0.05, 0.12, -0.12]:
					for pw: float in [0.2, 0.32, 0.5]:
						_jobs.append([base + off, pw])
	if _stage == 2:
		var cap := int(prof["budget"]) * 1.6
		while _job_i < _jobs.size():
			if Time.get_ticks_msec() - t0 >= budget_ms:
				_elapsed += Time.get_ticks_msec() - t0
				return
			if _elapsed > cap and not _best.is_empty():
				break
			var j2: Array = _jobs[_job_i]
			_consider(j2[0], j2[1], 0.0, 0.0, _called_for(null), -25.0, "safety")
			_job_i += 1
		var cue3 := balls_work[0]
		var shot2 := Shot.new()
		if not _best.is_empty():
			shot2.angle = _best["angle"]
			shot2.power = _best["power"]
			shot2.spin_x = _best["sx"]
			shot2.spin_y = _best["sy"]
			_finish(shot2, _best["called"], false, _best["note"])
		else:
			var near2 := _nearest_target()
			shot2.angle = atan2(near2.y - cue3.y, near2.x - cue3.x) if near2 != null else 0.0
			shot2.power = 0.3
			_finish(shot2, _called_for(null), false, "fallback")
	_elapsed += Time.get_ticks_msec() - t0

## 9-ball: after a push-out the opponent plays on (true) or hands the shot back (false).
static func push_out_choice(balls: Array[PoolSim.Ball], st: PoolRules.State, lvl: String) -> bool:
	var q := best_quality(balls, st, st.current)
	var threshold := 0.0 if lvl == "beginner" else (0.2 if lvl == "easy" else 0.38)
	return q >= threshold
