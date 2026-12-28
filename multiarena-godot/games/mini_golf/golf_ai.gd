class_name GolfAI
extends RefCounted
## The computer golfer. Searches angle x power with the real physics (time-sliced across frames), scores each outcome by the geodesic distance
## to the cup, and then executes the chosen putt with the level's aiming and power error. Expert also looks one shot further.

const LEVELS: Array[String] = ["beginner", "easy", "medium", "hard", "expert"]
const NAMES: Array[String] = ["Beginner", "Easy", "Medium", "Hard", "Expert"]
const PROFILES := {
	"beginner": {"angle_sd": 0.11, "power_sd": 0.2, "angles": 1, "powers": 1, "lookahead": false, "budget_ms": 60},
	"easy": {"angle_sd": 0.07, "power_sd": 0.14, "angles": 24, "powers": 3, "lookahead": false, "budget_ms": 120},
	"medium": {"angle_sd": 0.04, "power_sd": 0.09, "angles": 48, "powers": 4, "lookahead": false, "budget_ms": 220},
	"hard": {"angle_sd": 0.02, "power_sd": 0.05, "angles": 72, "powers": 5, "lookahead": false, "budget_ms": 350},
	"expert": {"angle_sd": 0.008, "power_sd": 0.025, "angles": 96, "powers": 7, "lookahead": true, "budget_ms": 600},
}

static func level_for_difficulty(d: String) -> String:
	return "hard" if d == "hard" else ("medium" if d == "medium" else "easy")

var hole: GolfHole
var ball: GolfSim.Ball
var t0 := 0.0
var profile: Dictionary
var rng := RandomNumberGenerator.new()
var nav: GolfNav
var done := false
var angle := 0.0
var power := 0.5
var predicted := "rest"
var sims := 0

var _cands: Array[Vector2] = []     # (angle, power)
var _i := 0
var _scored: Array[Dictionary] = []
var _best := Vector2(0.0, 0.5)
var _best_score := INF
var _spent_us := 0
var _phase := 0
var _look_i := 0
var _look_list: Array[Dictionary] = []

func _init(h: GolfHole, b: GolfSim.Ball, t: float, level: String, seed_value: int) -> void:
	hole = h
	ball = b.copy()
	t0 = t
	profile = PROFILES[level]
	rng.seed = seed_value
	nav = h.nav_field()
	var ahead := nav.waypoint(ball.x, ball.y, ball.level, 60.0)
	var direct := atan2(ahead.y - ball.y, ahead.x - ball.x)
	var n_angles: int = profile["angles"]
	var n_powers: int = profile["powers"]
	if n_angles == 1:
		_cands.append(Vector2(direct, clampf(Vector2(h.hole.x - ball.x, h.hole.y - ball.y).length() / 420.0, 0.25, 1.0)))
	else:
		for k in n_angles:
			var sgn := 1.0 if k % 2 == 0 else -1.0
			var a := direct + sgn * ceili(k / 2.0) * TAU / n_angles
			for j in n_powers:
				_cands.append(Vector2(a, 0.12 + 0.88 * (j + 1) / n_powers))

static func evaluate(h: GolfHole, b: GolfSim.Ball, t: float, a: float, p: float, field: GolfNav) -> Dictionary:
	var sim := GolfSim.new(h, b, t)
	sim.emit = false
	sim.putt(a, p)
	sim.run(25.0)
	var score := 0.0
	if sim.outcome == "holed":
		score = -1000.0
	elif sim.outcome == "water" or sim.outcome == "oob":
		score = 900.0 + field.dist_at(sim.stroke_start.x, sim.stroke_start.y, sim.ball.level) * 0.2
	else:
		var d := field.dist_at(sim.ball.x, sim.ball.y, sim.ball.level)
		score = d if is_finite(d) else 2000.0
	return {"score": score, "sim": sim}

## Work for up to budget_ms of wall time; returns true when the plan is ready.
func work(budget_ms: float) -> bool:
	if done:
		return true
	var start := Time.get_ticks_usec()
	var limit_us := int(budget_ms * 1000.0)
	var total_us: int = int(profile["budget_ms"]) * 1000
	while Time.get_ticks_usec() - start < limit_us:
		if _phase == 0:
			if _i >= _cands.size() or (_spent_us > total_us and _scored.size() > 8):
				_phase = 1 if (bool(profile["lookahead"]) and _best_score > -500.0) else 3
				if _phase == 1:
					_scored.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return a["score"] < b["score"])
					for c in _scored.slice(0, 5):
						if float(c["score"]) < 900.0:
							_look_list.append(c)
				continue
			var t1 := Time.get_ticks_usec()
			var c := _cands[_i]
			var r := evaluate(hole, ball, t0, c.x, c.y, nav)
			sims += 1
			_scored.append({"a": c.x, "p": c.y, "score": r["score"]})
			if float(r["score"]) < _best_score:
				_best_score = r["score"]
				_best = c
				predicted = (r["sim"] as GolfSim).outcome
			_i += 1
			_spent_us += Time.get_ticks_usec() - t1
		elif _phase == 1:
			if _look_i >= _look_list.size():
				_phase = 3
				continue
			var c1: Dictionary = _look_list[_look_i]
			_look_i += 1
			var s1 := GolfSim.new(hole, ball, t0)
			s1.emit = false
			s1.putt(float(c1["a"]), float(c1["p"]))
			s1.run(25.0)
			sims += 1
			if s1.outcome != "rest":
				continue
			var nxt := s1.ball.copy()
			nxt.vx = 0.0
			nxt.vy = 0.0
			var nb := INF
			for k in 24:
				for pw: float in [0.3, 0.5, 0.75, 1.0]:
					nb = minf(nb, float(evaluate(hole, nxt, s1.t, k / 24.0 * TAU, pw, nav)["score"]))
					sims += 1
			if float(c1["score"]) > _best_score + 25.0 or nb <= -900.0:
				if nb <= -900.0 or float(c1["score"]) < _best_score + 200.0:
					_best = Vector2(float(c1["a"]), float(c1["p"]))
					_best_score = float(c1["score"])
		else:
			_finish()
			return true
	return false

func _gauss(sd: float) -> float:
	return (rng.randf() + rng.randf() + rng.randf() - 1.5) * 2.0 * sd * 0.58

func _finish() -> void:
	angle = _best.x + _gauss(float(profile["angle_sd"]))
	power = clampf(_best.y * (1.0 + _gauss(float(profile["power_sd"]))), 0.08, 1.0)
	done = true
