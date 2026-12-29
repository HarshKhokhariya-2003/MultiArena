class_name DotsAI
extends RefCounted
## The computer. easy: grabs boxes mostly, plays loosely. medium: always takes boxes, never gives a third side while a safe line exists,
## and when it must open something, opens the smallest. hard: also keeps control with the double-dealing trick when a long endgame remains,
## and solves the position exactly once few lines are left.

const LEVELS: Array[String] = ["easy", "medium", "hard"]
const SOLVE_LIMIT := 13
const NODE_CAP := 600000

static func level_for_difficulty(d: String) -> String:
	return d if LEVELS.has(d) else "medium"

static func _capturing(b: DotsBoard) -> Array[int]:
	var out: Array[int] = []
	for e in b.free_edges():
		if b.would_claim(e).size() > 0:
			out.append(e)
	return out

static func _is_safe(b: DotsBoard, e: int) -> bool:
	for box in b.edge_boxes(e):
		if b.owner[box] < 0 and b.sides(box) == 2:
			return false
	return true

## Boxes the opponent could grab greedily after this line is drawn.
static func sacrifice_cost(b: DotsBoard, e: int) -> int:
	var c := b.clone()
	c.play(e)
	var who := c.current
	var got := 0
	var guard := 0
	while guard < 80:
		guard += 1
		var caps := _capturing(c)
		if caps.is_empty() or c.current != who:
			break
		got += c.play(caps[0]).size()
	return got

## The "double-deal" edge: instead of taking the last two boxes of a chain, draw the far end so the opponent takes both with one line and must move first.
static func double_deal_edge(b: DotsBoard) -> int:
	var caps := _capturing(b)
	if caps.size() != 1:
		return -1
	var e1 := caps[0]
	var claimable := b.would_claim(e1)
	if claimable.size() != 1:
		return -1
	var box_b := claimable[0]
	# the neighbour reached through e1
	var neighbour := -1
	for nb in b.edge_boxes(e1):
		if nb != box_b:
			neighbour = nb
	if neighbour < 0 or b.owner[neighbour] >= 0 or b.sides(neighbour) != 2:
		return -1
	var e2 := -1
	for e in b.box_edges(neighbour):
		if e != e1 and not b.has(e):
			e2 = e
	if e2 < 0:
		return -1
	# the chain must end at the neighbour: beyond e2 there is no box that would join the chain
	for beyond in b.edge_boxes(e2):
		if beyond != neighbour and b.owner[beyond] < 0 and b.sides(beyond) >= 2:
			return -1
	return e2

static func choose(b: DotsBoard, level: String, rng: RandomNumberGenerator) -> int:
	var free := b.free_edges()
	if free.is_empty():
		return -1
	var caps := _capturing(b)
	var safe: Array[int] = []
	for e in free:
		if _is_safe(b, e):
			safe.append(e)
	if level == "easy":
		if caps.size() > 0 and rng.randf() < 0.8:
			return caps[rng.randi() % caps.size()]
		if safe.size() > 0 and rng.randf() < 0.45:
			return safe[rng.randi() % safe.size()]
		return free[rng.randi() % free.size()]
	if level == "hard" and free.size() <= SOLVE_LIMIT:
		var s := _solve_move(b, rng)
		if s >= 0:
			return s
	if caps.size() > 0:
		if level == "hard":
			var outside := b.boxes_left() - 2
			if outside >= 4:
				var dd := double_deal_edge(b)
				if dd >= 0:
					return dd
		# prefer lines that claim two boxes
		var best := caps[0]
		for e in caps:
			if b.would_claim(e).size() > b.would_claim(best).size():
				best = e
		return best
	if safe.size() > 0:
		return safe[rng.randi() % safe.size()]
	var best_cost := 999
	var pool: Array[int] = []
	for e in free:
		var c := sacrifice_cost(b, e)
		if c < best_cost:
			best_cost = c
			pool = [e]
		elif c == best_cost:
			pool.append(e)
	return pool[rng.randi() % pool.size()]

# ---------------- exact endgame solver ----------------
static var _memo: Dictionary = {}
static var _nodes := 0
static var _box_mask: Array[int] = []
static var _edge_boxes: Array = []

static func _prep(b: DotsBoard) -> void:
	_box_mask.clear()
	_edge_boxes.clear()
	for box in b.n * b.n:
		var m := 0
		for e in b.box_edges(box):
			m |= 1 << e
		_box_mask.append(m)
	for e in b.edge_total():
		_edge_boxes.append(b.edge_boxes(e))

## Score difference (mover minus other) over the boxes still open, with perfect play.
static func _value(mask: int, claimed: int, total_mask: int) -> int:
	if mask == total_mask:
		return 0
	var key := mask
	if _memo.has(key):
		return _memo[key]
	_nodes += 1
	if _nodes > NODE_CAP:
		return 0
	var best := -999
	var m := ~mask & total_mask
	while m != 0:
		var low := m & -m
		var e := 0
		var t := low
		while t > 1:
			t >>= 1
			e += 1
		m ^= low
		var nm := mask | low
		var k := 0
		for box in _edge_boxes[e]:
			var bm: int = _box_mask[box]
			if (nm & bm) == bm:
				k += 1
		var v := k + _value(nm, claimed, total_mask) if k > 0 else -_value(nm, claimed, total_mask)
		if v > best:
			best = v
	_memo[key] = best
	return best

static func _solve_move(b: DotsBoard, rng: RandomNumberGenerator) -> int:
	_prep(b)
	_memo.clear()
	_nodes = 0
	var total := (1 << b.edge_total()) - 1
	var best := -999
	var pool: Array[int] = []
	for e in b.free_edges():
		var nm := b.edges | (1 << e)
		var k := 0
		for box in _edge_boxes[e]:
			var bm: int = _box_mask[box]
			if (nm & bm) == bm:
				k += 1
		var v := k + _value(nm, 0, total) if k > 0 else -_value(nm, 0, total)
		if _nodes > NODE_CAP:
			return -1
		if v > best:
			best = v
			pool = [e]
		elif v == best:
			pool.append(e)
	if pool.is_empty():
		return -1
	return pool[rng.randi() % pool.size()]

## Exposed for tests: exact value of the position for the player to move.
static func solve_value(b: DotsBoard) -> int:
	_prep(b)
	_memo.clear()
	_nodes = 0
	return _value(b.edges, 0, (1 << b.edge_total()) - 1)
