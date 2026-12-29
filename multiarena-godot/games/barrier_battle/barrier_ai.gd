class_name BarrierAI
extends RefCounted
## easy: mostly walks, now and then dawdles or drops a random barrier. medium: looks one action ahead and only spends a barrier
## when it costs the rival more steps than it is worth. hard: looks two actions ahead (its action, the rival's best answer).

const LEVELS: Array[String] = ["easy", "medium", "hard"]

static func level_for_difficulty(d: String) -> String:
	return d if LEVELS.has(d) else "medium"

static func evaluate(b: BarrierBoard, me: int) -> float:
	var w := b.winner()
	if w == me:
		return 1000.0 - b.plies
	if w >= 0:
		return -1000.0 + b.plies
	var dm := b.dist(me)
	var dopp := b.dist(1 - me)
	# who wins a plain race to the far side, given whose turn it is
	var race := 0.0
	if b.turn == me:
		race = 25.0 if dm <= dopp else -25.0
	else:
		race = 25.0 if dm < dopp else -25.0
	return float(dopp - dm) * 10.0 + float(b.walls_left[me] - b.walls_left[1 - me]) * 3.0 + race

## Barriers worth considering for player p: those that cut the rival's current shortest route.
static func wall_candidates(b: BarrierBoard, p: int) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	if b.walls_left[p] <= 0:
		return out
	var route := b.path(1 - p)
	var seen := {}
	for i in range(route.size() - 1):
		var a := route[i]
		var z := route[i + 1]
		var cand: Array[Array] = []
		if a.x == z.x:
			var r := mini(a.y, z.y)
			cand = [[true, a.x, r], [true, a.x - 1, r]]
		else:
			var c := mini(a.x, z.x)
			cand = [[false, c, a.y], [false, c, a.y - 1]]
		for k in cand:
			var key := "%s%d_%d" % ["h" if k[0] else "v", k[1], k[2]]
			if seen.has(key):
				continue
			seen[key] = true
			if b.can_wall(p, k[0], k[1], k[2]):
				out.append({"t": "w", "h": k[0], "c": k[1], "r": k[2]})
	return out

static func actions(b: BarrierBoard, p: int) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	for m in b.moves(p):
		out.append({"t": "m", "to": m})
	out.append_array(wall_candidates(b, p))
	return out

static func _after(b: BarrierBoard, a: Dictionary) -> BarrierBoard:
	var c := b.clone()
	c.apply(a)
	return c

static func choose(b: BarrierBoard, level: String, rng: RandomNumberGenerator) -> Dictionary:
	var p := b.turn
	if level == "easy":
		return _easy(b, p, rng)
	var acts := actions(b, p)
	if acts.is_empty():
		return {}
	var best := -INF
	var pool: Array[Dictionary] = []
	for a in acts:
		var after := _after(b, a)
		var v: float
		if level == "medium":
			v = evaluate(after, p)
		else:
			v = _reply_value(after, p)
		if v > best + 0.001:
			best = v
			pool = [a]
		elif absf(v - best) <= 0.001:
			pool.append(a)
	return pool[rng.randi() % pool.size()]

## The rival's best answer to the position, as seen by me.
static func _reply_value(after: BarrierBoard, me: int) -> float:
	if after.winner() >= 0:
		return evaluate(after, me)
	var worst := INF
	for a in actions(after, 1 - me):
		var v := evaluate(_after(after, a), me)
		if v < worst:
			worst = v
	return worst if worst < INF else evaluate(after, me)

static func _easy(b: BarrierBoard, p: int, rng: RandomNumberGenerator) -> Dictionary:
	var mv := b.moves(p)
	var r := rng.randf()
	if r < 0.15 and b.walls_left[p] > 0:
		var w := wall_candidates(b, p)
		if w.size() > 0:
			return w[rng.randi() % w.size()]
	var route := b.path(p)
	if r < 0.8 and route.size() > 1 and mv.has(route[1]):
		return {"t": "m", "to": route[1]}
	return {"t": "m", "to": mv[rng.randi() % mv.size()]}
