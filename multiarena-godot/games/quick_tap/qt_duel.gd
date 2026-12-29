class_name QtDuel
extends QtModeBase
## Reaction Duel: wait (random 1.5-5 s), GO, first valid tap wins the round. Also the base of Color Reflex.
## False starts follow the rule: lose (round to the other), penalty (+400 ms) or redo (three false starts forfeits the round).
## Reactions are staged and committed to the stats only when the round is decided by them.

var false_start := "lose"
var rng := RandomNumberGenerator.new()
var ai: QtAI
var ai_rng := RandomNumberGenerator.new()
var area := Rect2(0, 0, 1000, 800)
var delay_due := 0.0
var signal_at := 0.0
var taps: Array = [null, null]
var penalty := [0.0, 0.0]
var lock_until := [0.0, 0.0]
var fs_count := [0, 0]
var plan: Array = []
var resolve_at := -1.0
var played := 0
var last_winner := -1           # -1 replay or none
var last_reason := ""
var last_false_starter := -1
var shown: Array = [-1.0, -1.0]
var _voided := false
var _last_counted := false
var seed_value := 1

func _init(rounds: int = 5, opponent_: String = "ai", fs: String = "lose", level: String = "medium", seed_: int = 1, area_: Rect2 = Rect2(0, 0, 1000, 800)) -> void:
	kind = "duel"
	total_rounds = rounds
	opponent = opponent_
	false_start = fs
	seed_value = seed_
	area = area_
	rng.seed = seed_
	ai_rng.seed = seed_ ^ 0x9e3779b9
	ai = QtAI.new(level, seed_ ^ 0x9e3779b9) if opponent == "ai" else null

# ---- hooks for Color Reflex ----
func _on_prepare() -> void:
	pass

func _on_go_start() -> void:
	pass

func _judge_tap(_owner: int, _x: float, _y: float) -> String:
	return "correct"

func _plan_opponent() -> Array:
	if opponent == "ai" and ai != null:
		return [{"at": ai.reaction_delay(), "x": 0.0, "y": 0.0, "done": false}]
	return []

func _begin(now: float) -> void:
	round_no = 1
	_prepare(now)

func _prepare(now: float) -> void:
	taps = [null, null]
	penalty = [0.0, 0.0]
	lock_until = [0.0, 0.0]
	plan = []
	resolve_at = -1.0
	shown = [-1.0, -1.0]
	_voided = false
	delay_due = now + rng.randf_range(QtConfig.DELAY_MIN_MS, QtConfig.DELAY_MAX_MS)
	set_phase("wait", now)
	_on_prepare()
	emit({"k": "wait", "round": round_no})

func _tick_active(now: float) -> void:
	if phase == "wait":
		if now >= delay_due:
			_start_go(now)
	elif phase == "go":
		for a in plan:
			if not a["done"] and signal_at + float(a["at"]) <= now:
				a["done"] = true
				_go_tap(1, float(a["x"]), float(a["y"]), signal_at + float(a["at"]), now)
				if phase != "go":
					return
		if resolve_at >= 0.0 and now >= resolve_at:
			_resolve_round(now)
		elif resolve_at < 0.0 and now - signal_at >= QtConfig.GO_TIMEOUT_MS:
			emit({"k": "replay", "reason": "timeout"})
			_end_round(-1, "timeout", now, false)
	elif phase == "between":
		if now - phase_at >= QtConfig.BETWEEN_MS:
			_after_between(now)

func _start_go(now: float) -> void:
	signal_at = now
	set_phase("go", now)
	plan = _plan_opponent()
	_on_go_start()
	emit({"k": "go", "at": now})

func tap(owner: int, x: float, y: float, t: float, now: float) -> void:
	if is_paused():
		return
	if owner == 1 and opponent != "human":
		return
	if phase == "wait":
		_false_start(owner, now)
	elif phase == "go":
		_go_tap(owner, x, y, t, now)
	elif phase == "between":
		_late_tap(owner, x, y, t)

## "early", "anticipation" or "valid".
static func classify(t: float, signal_at_: float) -> String:
	if t < signal_at_:
		return "early"
	if t - signal_at_ < QtConfig.FLOOR_MS:
		return "anticipation"
	return "valid"

func _go_tap(owner: int, x: float, y: float, t: float, now: float) -> void:
	if taps[owner] != null:
		return
	if t < float(lock_until[owner]):
		return
	if classify(t, signal_at) != "valid":
		_false_start(owner, now)
		return
	var verdict := _judge_tap(owner, x, y)
	if verdict == "none":
		return
	if verdict == "wrong":
		lock_until[owner] = t + QtConfig.LOCK_MS
		stats[owner]["wrong"] += 1
		emit({"k": "wrong", "who": owner})
		return
	var ms := t - signal_at
	var adj: float = ms + float(penalty[owner])
	taps[owner] = {"t": t, "ms": ms, "adj": adj}
	emit({"k": "reaction", "who": owner, "ms": ms, "adj": adj, "late": false})
	var best := 1e18
	for tp in taps:
		if tp != null:
			best = minf(best, float(tp["adj"]))
	resolve_at = signal_at + best + QtConfig.SETTLE_MS

func _late_tap(owner: int, x: float, y: float, t: float) -> void:
	if not _last_counted or taps[owner] != null or float(shown[owner]) >= 0.0:
		return
	if classify(t, signal_at) != "valid" or t - signal_at > QtConfig.GO_TIMEOUT_MS:
		return
	if _judge_tap(owner, x, y) != "correct":
		return
	var ms := t - signal_at
	shown[owner] = ms
	(stats[owner]["reactions"] as Array).append(ms)
	emit({"k": "reaction", "who": owner, "ms": ms, "adj": ms + float(penalty[owner]), "late": true})

func _false_start(owner: int, now: float) -> void:
	stats[owner]["false_starts"] += 1
	emit({"k": "falseStart", "who": owner, "rule": false_start})
	if false_start == "penalty":
		penalty[owner] += QtConfig.PENALTY_MS
		return
	if false_start == "redo":
		fs_count[owner] += 1
		if fs_count[owner] < QtConfig.MAX_REDO:
			emit({"k": "replay", "reason": "redo"})
			_prepare(now)
			return
	last_false_starter = owner
	_end_round(owner ^ 1, "falseStart", now, false)

func _resolve_round(now: float) -> void:
	var a = taps[0]
	var b = taps[1]
	var winner := -1
	var reason := "faster"
	if a != null and b != null:
		if absf(float(a["adj"]) - float(b["adj"])) <= QtConfig.TIE_MS:
			reason = "tie"
		else:
			winner = 0 if float(a["adj"]) < float(b["adj"]) else 1
	else:
		winner = 0 if a != null else 1
	_end_round(winner, reason, now, true)

func _end_round(winner: int, reason: String, now: float, counted: bool) -> void:
	_last_counted = counted
	last_winner = winner
	last_reason = reason
	if counted:
		for o in 2:
			var tp = taps[o]
			if tp != null:
				(stats[o]["reactions"] as Array).append(tp["ms"])
				shown[o] = tp["ms"]
		if opponent != "human" and taps[1] == null and not plan.is_empty():
			shown[1] = float(plan[plan.size() - 1]["at"])
		if float(shown[1]) >= 0.0 and taps[1] == null:
			emit({"k": "reaction", "who": 1, "ms": shown[1], "adj": shown[1], "late": true})
	emit({"k": "roundEnd", "round": round_no, "winner": winner, "reason": reason})
	if reason == "tie":
		emit({"k": "replay", "reason": "tie"})
	elif winner >= 0:
		rounds_won[winner] += 1
		played += 1
		scores = [rounds_won[0], rounds_won[1]]
	set_phase("between", now)

func _decided() -> bool:
	var need := (total_rounds + 1) / 2
	return rounds_won[0] >= need or rounds_won[1] >= need or played >= total_rounds

func _after_between(now: float) -> void:
	if _decided():
		finish(now, "rounds")
		return
	var next := played + 1
	if next != round_no:
		fs_count = [0, 0]
	round_no = next
	_prepare(now)

func _on_pause(_now: float) -> void:
	if phase == "wait" or phase == "go":
		_voided = true
		emit({"k": "void"})

func _on_resume(now: float, _ms: float) -> void:
	if _voided:
		emit({"k": "replay", "reason": "void"})
		_prepare(now)

func result() -> Dictionary:
	return {"winner": decide(rounds_won[0], rounds_won[1]), "scores": [scores[0], scores[1]], "rounds_won": [rounds_won[0], rounds_won[1]], "round_count": played}
