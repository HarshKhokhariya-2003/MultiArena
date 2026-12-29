class_name QtTarget
extends QtModeBase
## Target Rush: targets appear and vanish; tap them before they are gone, skip the red X decoys. Both players get the same
## schedule on private fields. Combos raise the multiplier, missing the board costs points.

const POINTS := {"static": 10, "moving": 15, "shrinking": 12, "bonus": 30, "distractor": -15}
const MISS_PENALTY := 3
const HIT_SCALE := 1.2
const HIT_PAD := 5.0
const EXPIRE_GRACE_MS := 60.0
const SHRINK_END := 0.45
const DEFAULT_PARAMS := {"gap_start": 900.0, "gap_end": 420.0, "life_start": 2300.0, "life_end": 1400.0, "moving_rate": 0.22, "shrink_rate": 0.16,
	"bonus_rate": 0.08, "distractor_rate": 0.14, "max_concurrent": 3, "speed": 1.0, "moving_after": 0.12}

var duration_s := 30
var start_at := 0.0
var end_at := 0.0
var rect := Rect2(0, 0, 1000, 800)
var schedule: Array = []
var fields: Array = []
var ai: QtAI
var _pending: Array = []

func _init(duration: int = 30, opponent_: String = "ai", level: String = "medium", seed_: int = 1, rect_: Rect2 = Rect2(0, 0, 1000, 800)) -> void:
	kind = "target"
	duration_s = duration
	opponent = opponent_
	total_rounds = 1
	rect = rect_
	schedule = generate_schedule(seed_, rect, duration * 1000.0)
	fields = [new_field(), new_field()]
	ai = QtAI.new(level, seed_ ^ 0x5bd1e995) if opponent == "ai" else null

static func new_field() -> Dictionary:
	return {"score": 0, "combo": 0, "best": 0, "next_idx": 0, "live": [], "consumed": {}}

func duration_ms() -> float:
	return duration_s * 1000.0

func remaining_ms(now: float) -> float:
	if phase == "playing":
		return maxf(0.0, end_at - now)
	return 0.0 if phase == "over" else duration_ms()

func elapsed(now: float) -> float:
	return maxf(0.0, now - start_at)

static func combo_multiplier(combo: int) -> int:
	return mini(4, 1 + combo / 5)

static func hit_radius_of(radius: float) -> float:
	return radius * HIT_SCALE + HIT_PAD

static func target_radius_for(r: Rect2) -> float:
	return maxf(24.0, minf(42.0, minf(r.size.x, r.size.y) * 0.1))

static func _reflect(v: float, lo: float, hi: float) -> float:
	var span := hi - lo
	if span <= 0.0:
		return lo
	var d := fposmod(v - lo, 2.0 * span)
	return lo + (d if d <= span else 2.0 * span - d)

## Position of a target since_ms after it appeared. Moving targets bounce off the play rectangle edges.
static func target_pos(s: Dictionary, since_ms: float, r: Rect2) -> Vector2:
	if float(s["vx"]) == 0.0 and float(s["vy"]) == 0.0:
		return Vector2(s["x"], s["y"])
	var sec := maxf(0.0, since_ms) / 1000.0
	var pad: float = s["radius"]
	return Vector2(_reflect(float(s["x"]) + float(s["vx"]) * sec, r.position.x + pad, r.end.x - pad),
		_reflect(float(s["y"]) + float(s["vy"]) * sec, r.position.y + pad, r.end.y - pad))

static func radius_at(s: Dictionary, since_ms: float) -> float:
	if s["kind"] != "shrinking":
		return float(s["radius"])
	var p := clampf(since_ms / float(s["life"]), 0.0, 1.0)
	return float(s["radius"]) * (1.0 - (1.0 - SHRINK_END) * p)

## Deterministic target sequence for one round. Every target (including a moving one's whole path) lies inside rect.
static func generate_schedule(seed_: int, r: Rect2, duration_ms_: float, params: Dictionary = DEFAULT_PARAMS) -> Array:
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_ * 2654435761 + 12345
	var r0 := target_radius_for(r)
	var out: Array = []
	var at := 500.0
	var id := 1
	var last_spawn := duration_ms_ - 700.0
	while at < last_spawn:
		var p := at / duration_ms_
		var life: float = lerpf(float(params["life_start"]), float(params["life_end"]), p) * rng.randf_range(0.9, 1.1)
		var live: Array = []
		for o in out:
			if float(o["at"]) + float(o["life"]) > at:
				live.append(o)
		if live.size() >= int(params["max_concurrent"]):
			var soonest := 1e18
			for o in live:
				soonest = minf(soonest, float(o["at"]) + float(o["life"]))
			at = soonest + 20.0
			continue
		var kind := "static"
		var roll := rng.randf()
		var d_rate: float = params["distractor_rate"]
		var b_rate: float = params["bonus_rate"]
		if roll < d_rate and out.size() > 2:
			kind = "distractor"
		elif roll < d_rate + b_rate and out.size() > 3:
			kind = "bonus"
		elif roll < d_rate + b_rate + float(params["moving_rate"]) and p >= float(params["moving_after"]):
			kind = "moving"
		elif roll < d_rate + b_rate + float(params["moving_rate"]) + float(params["shrink_rate"]):
			kind = "shrinking"
		var radius := r0 * 0.82 if kind == "bonus" else r0
		var life_ms := minf(life, 1200.0) if kind == "bonus" else (minf(life, 1500.0) if kind == "distractor" else life)
		var min_x := r.position.x + radius + 2.0
		var max_x := r.end.x - radius - 2.0
		var min_y := r.position.y + radius + 2.0
		var max_y := r.end.y - radius - 2.0
		var x := 0.0
		var y := 0.0
		for tries in 8:
			x = rng.randf_range(min_x, maxf(min_x, max_x))
			y = rng.randf_range(min_y, maxf(min_y, max_y))
			var clear := true
			for o in live:
				if Vector2(float(o["x"]) - x, float(o["y"]) - y).length() <= (float(o["radius"]) + radius) * 1.7:
					clear = false
			if clear:
				break
		var vx := 0.0
		var vy := 0.0
		if kind == "moving":
			var sp := r.size.x * rng.randf_range(0.18, 0.32) * float(params["speed"])
			var a := rng.randf_range(0.0, TAU)
			vx = cos(a) * sp
			vy = sin(a) * sp
		out.append({"id": id, "at": roundf(at), "life": roundf(life_ms), "kind": kind, "x": x, "y": y, "vx": vx, "vy": vy, "radius": radius})
		id += 1
		at += lerpf(float(params["gap_start"]), float(params["gap_end"]), p) * rng.randf_range(0.8, 1.2)
	return out

func _begin(now: float) -> void:
	start_at = now
	end_at = now + duration_ms()
	round_no = 1
	set_phase("playing", now)

func _advance(f: Dictionary, el: float) -> void:
	var owner := 0 if f == fields[0] else 1
	while int(f["next_idx"]) < schedule.size() and float(schedule[f["next_idx"]]["at"]) <= el:
		var sp: Dictionary = schedule[f["next_idx"]]
		f["next_idx"] += 1
		(f["live"] as Array).append(sp)
		emit({"k": "spawn", "who": owner, "id": sp["id"], "kind": sp["kind"]})
		if owner == 1 and ai != null:
			var act := ai.target_plan(sp, rect)
			if not act.is_empty():
				_pending.append({"at": float(sp["at"]) + float(act["delay"]), "x": act["x"], "y": act["y"]})
	if not (f["live"] as Array).is_empty():
		var keep: Array = []
		for sp in f["live"]:
			if el > float(sp["at"]) + float(sp["life"]) + EXPIRE_GRACE_MS:
				if not (f["consumed"] as Dictionary).has(sp["id"]):
					emit({"k": "expire", "who": owner, "id": sp["id"]})
					if sp["kind"] != "distractor":
						f["combo"] = 0
			else:
				keep.append(sp)
		f["live"] = keep

func _pick(f: Dictionary, x: float, y: float, el: float) -> Dictionary:
	var best: Dictionary = {}
	var best_score := 1e18
	for sp in f["live"]:
		if (f["consumed"] as Dictionary).has(sp["id"]):
			continue
		var since := el - float(sp["at"])
		if since < 0.0 or since > float(sp["life"]):
			continue
		var pos := target_pos(sp, since, rect)
		var d := Vector2(x, y).distance_to(pos)
		var reach := hit_radius_of(radius_at(sp, since))
		if d <= reach and d - reach < best_score:
			best = sp
			best_score = d - reach
	return best

func _on_tap(owner: int, x: float, y: float, t_el: float) -> void:
	var f: Dictionary = fields[owner]
	var st: Dictionary = stats[owner]
	_advance(f, t_el)
	var sp := _pick(f, x, y, t_el)
	if sp.is_empty():
		st["misses"] += 1
		f["combo"] = 0
		var before: int = f["score"]
		f["score"] = maxi(0, int(f["score"]) - MISS_PENALTY)
		scores[owner] = f["score"]
		emit({"k": "miss", "who": owner, "x": x, "y": y, "points": int(f["score"]) - before})
		return
	(f["consumed"] as Dictionary)[sp["id"]] = true
	var pos := target_pos(sp, t_el - float(sp["at"]), rect)
	if sp["kind"] == "distractor":
		st["distractor_taps"] += 1
		f["combo"] = 0
		var before2: int = f["score"]
		f["score"] = maxi(0, int(f["score"]) + int(POINTS["distractor"]))
		scores[owner] = f["score"]
		emit({"k": "distractor", "who": owner, "id": sp["id"], "points": int(f["score"]) - before2, "x": pos.x, "y": pos.y})
		return
	var mult := combo_multiplier(int(f["combo"]))
	var pts: int = int(POINTS[sp["kind"]]) * mult
	f["combo"] += 1
	f["best"] = maxi(int(f["best"]), int(f["combo"]))
	st["hits"] += 1
	st["highest_combo"] = f["best"]
	f["score"] += pts
	scores[owner] = f["score"]
	emit({"k": "hit", "who": owner, "id": sp["id"], "kind": sp["kind"], "points": pts, "combo": f["combo"], "mult": mult, "x": pos.x, "y": pos.y})

func tap(owner: int, x: float, y: float, t: float, _now: float) -> void:
	if is_paused() or phase != "playing":
		return
	if owner == 1 and opponent != "human":
		return
	if t < start_at or t >= end_at:
		return
	_on_tap(owner, x, y, t - start_at)

func _tick_active(now: float) -> void:
	if phase != "playing":
		return
	var el := minf(now, end_at) - start_at
	_advance(fields[0], el)
	_advance(fields[1], el)
	if not _pending.is_empty():
		_pending.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return float(a["at"]) < float(b["at"]))
		while not _pending.is_empty() and float(_pending[0]["at"]) <= el:
			var a: Dictionary = _pending.pop_front()
			_on_tap(1, float(a["x"]), float(a["y"]), float(a["at"]))
	if now >= end_at:
		finish(now, "time")

func _on_resume(_now: float, paused_ms: float) -> void:
	if phase == "playing":
		start_at += paused_ms
		end_at += paused_ms

func accuracy(owner: int) -> float:
	var s: Dictionary = stats[owner]
	var d: int = int(s["hits"]) + int(s["misses"]) + int(s["distractor_taps"])
	return 0.0 if d == 0 else float(s["hits"]) / d

func result() -> Dictionary:
	var w := decide(scores[0], scores[1])
	return {"winner": w, "scores": [scores[0], scores[1]], "rounds_won": [1 if w == "p1" else 0, 1 if w == "p2" else 0], "round_count": 1}
