class_name PPAI
extends RefCounted
## Computer opponent for the top paddle. Reads only public state and outputs a target x, exactly like a finger would; the paddle
## itself is moved by the engine under the same acceleration limit (top speed scaled down on easier levels). Ported from
## PingPongAI.ts: decisions every `interval`, applied after `reaction`, with prediction error, deliberate mistakes and aiming.

const PROFILES := {
	"easy": {"reaction": 0.32, "interval": 0.18, "accuracy": 0.55, "prediction": 0.2, "speed": 0.6, "mistake_base": 0.3, "mistake_per_hit": 0.035, "aim": 0.0, "bounces": false, "recovery": 0.0},
	"medium": {"reaction": 0.18, "interval": 0.10, "accuracy": 0.8, "prediction": 0.55, "speed": 0.85, "mistake_base": 0.14, "mistake_per_hit": 0.022, "aim": 0.45, "bounces": true, "recovery": 0.2},
	"hard": {"reaction": 0.08, "interval": 0.05, "accuracy": 0.95, "prediction": 0.9, "speed": 1.0, "mistake_base": 0.06, "mistake_per_hit": 0.012, "aim": 1.0, "bounces": true, "recovery": 0.4},
}

var player := 1
var prof: Dictionary
var rng := RandomNumberGenerator.new()
var _since := INF
var _queue: Array[Dictionary] = []
var _current := NAN
var _clock := 0.0
var _approach_key := -1
var _bad_read := 0.0

func _init(difficulty: String, seed_value: int = 7, p: int = 1) -> void:
	prof = PROFILES.get(difficulty, PROFILES["medium"])
	rng.seed = seed_value
	player = p

static func speed_scale_for(difficulty: String) -> float:
	return float((PROFILES.get(difficulty, PROFILES["medium"]) as Dictionary)["speed"])

func reset() -> void:
	_since = INF
	_queue.clear()
	_current = NAN
	_approach_key = -1
	_bad_read = 0.0

## Returns the x the AI wants its paddle at, or NAN before its first reaction.
func update(e: PPEngine, dt: float) -> float:
	_clock += dt
	_since += dt
	if _since >= float(prof["interval"]):
		_since = 0.0
		_queue.append({"tx": _decide(e), "at": _clock + float(prof["reaction"])})
	while _queue.size() > 0 and _clock >= float(_queue[0]["at"]):
		_current = float(_queue.pop_front()["tx"])
	return _current

func _decide(e: PPEngine) -> float:
	var half := PPParams.PADDLE_WIDTH * 0.5
	var left := PPParams.ARENA.position.x + half
	var right := PPParams.ARENA.position.x + PPParams.ARENA.size.x - half
	var home := (left + right) * 0.5
	if e.phase != "live":
		return home
	var toward_me := e.ball_vel.y < 0.0 if player == 1 else e.ball_vel.y > 0.0
	if not toward_me:
		return clampf(home + (e.ball.x - home) * float(prof["recovery"]), left, right)
	var r := PPParams.BALL_RADIUS
	var min_x := PPParams.ARENA.position.x + r
	var max_x := PPParams.ARENA.position.x + PPParams.ARENA.size.x - r
	var cross := PPPhysics.predict_crossing(e.ball.x, e.ball.y, e.ball_vel.x, e.ball_vel.y, PPParams.paddle_y(player), min_x, max_x)
	var predicted := e.ball.x
	if not cross.is_empty():
		var straight := clampf(e.ball.x + e.ball_vel.x * float(cross["t"]), min_x, max_x)
		var informed: float = float(cross["x"]) if bool(prof["bounces"]) else straight
		predicted = e.ball.x + (informed - e.ball.x) * float(prof["prediction"])
	var opp_x := e.pad_x[1 - player]
	var aim_sign := 1.0 if opp_x < home else -1.0
	var tx := predicted - aim_sign * half * 0.55 * float(prof["aim"])
	var key := e.point_index * 1000 + e.rally_hits
	if key != _approach_key:
		_approach_key = key
		var chance := minf(0.9, float(prof["mistake_base"]) + float(prof["mistake_per_hit"]) * e.rally_hits) * (1.15 - float(prof["accuracy"]) * 0.5)
		_bad_read = (-1.0 if rng.randf() < 0.5 else 1.0) * half * (1.25 + rng.randf() * 0.9) if rng.randf() < chance else 0.0
	tx += _bad_read + rng.randf_range(-1.0, 1.0) * (1.0 - float(prof["accuracy"])) * half * 1.4
	return clampf(tx, left, right)
