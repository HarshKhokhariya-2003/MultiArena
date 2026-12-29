class_name GomokuAI
extends RefCounted
## Computer for Five in a Row on boards up to 19 x 19. Works on the five-cell windows of the board: every window that holds stones of one
## colour only scores for that colour (more stones, far more points). Scores and counts are updated as stones go down and come off, so a search
## node costs about twenty window updates. Only squares near existing stones are considered, best-looking first.
## easy: random near the stones, takes/blocks a five only some of the time. medium: depth 3, sometimes errs. hard: iterative deepening to its time budget.

const WIN := 1000000.0
const LEVELS: Array[String] = ["easy", "medium", "hard"]
## Value of a window holding n stones of one side and none of the other.
const WT: Array[float] = [0.0, 1.0, 12.0, 150.0, 2500.0, 200000.0]
## Attack/defence weight for placing a stone into a window that already holds n.
const ATT: Array[float] = [1.0, 10.0, 100.0, 1500.0, 150000.0]

static func level_for_difficulty(d: String) -> String:
	return d if LEVELS.has(d) else "medium"

var n := 15
var exact := false
var cells := PackedInt32Array()
var windows: Array[PackedInt32Array] = []
var cell_wins: Array[PackedInt32Array] = []
var c1 := PackedInt32Array()
var c2 := PackedInt32Array()
var near := PackedInt32Array()
var score := 0.0                 # from player 1's point of view
var stones := 0
var nodes := 0
var max_nodes := 0
var deadline := 0
var aborted := false

func _init(board: LineBoard) -> void:
	n = board.w
	exact = board.exact
	cells.resize(n * n)
	cells.fill(0)
	windows = board.windows
	c1.resize(windows.size())
	c2.resize(windows.size())
	c1.fill(0)
	c2.fill(0)
	near.resize(n * n)
	near.fill(0)
	var tmp: Array = []
	for i in n * n:
		tmp.append([])
	for wi in windows.size():
		for c in windows[wi]:
			(tmp[c] as Array).append(wi)
	for i in n * n:
		cell_wins.append(PackedInt32Array(tmp[i]))
	for c in board.history:
		play(c, board.cells[c])

func _contrib(wi: int) -> float:
	var a := c1[wi]
	var b := c2[wi]
	if b == 0:
		return WT[a]
	if a == 0:
		return -WT[b]
	return 0.0

func play(cell: int, p: int) -> void:
	cells[cell] = p
	stones += 1
	for wi in cell_wins[cell]:
		score -= _contrib(wi)
		if p == 1:
			c1[wi] += 1
		else:
			c2[wi] += 1
		score += _contrib(wi)
	_near(cell, 1)

func undo(cell: int, p: int) -> void:
	cells[cell] = 0
	stones -= 1
	for wi in cell_wins[cell]:
		score -= _contrib(wi)
		if p == 1:
			c1[wi] -= 1
		else:
			c2[wi] -= 1
		score += _contrib(wi)
	_near(cell, -1)

func _near(cell: int, d: int) -> void:
	var cx := cell % n
	var cy := cell / n
	for dy in range(-2, 3):
		var y := cy + dy
		if y < 0 or y >= n:
			continue
		for dx in range(-2, 3):
			var x := cx + dx
			if x >= 0 and x < n:
				near[y * n + x] += d

## Would a stone of p at `cell` (already on the board) make a winning line?
func wins_at(cell: int, p: int) -> bool:
	var cx := cell % n
	var cy := cell / n
	for d: Vector2i in [Vector2i(1, 0), Vector2i(0, 1), Vector2i(1, 1), Vector2i(1, -1)]:
		var run := 1
		for sgn in [1, -1]:
			var x: int = cx + d.x * sgn
			var y: int = cy + d.y * sgn
			while x >= 0 and x < n and y >= 0 and y < n and cells[y * n + x] == p:
				run += 1
				x += d.x * sgn
				y += d.y * sgn
		if run >= 5 and (not exact or run == 5):
			return true
	return false

func _attack(cell: int, p: int) -> float:
	var s := 0.0
	for wi in cell_wins[cell]:
		var mine := c1[wi] if p == 1 else c2[wi]
		var theirs := c2[wi] if p == 1 else c1[wi]
		if theirs == 0 and mine < 5:
			s += ATT[mine]
	return s

## Empty squares worth looking at for p, best first.
func candidates(p: int, limit: int) -> Array[int]:
	var list: Array[Vector2] = []
	if stones == 0:
		return [(n / 2) * n + n / 2]
	for c in n * n:
		if cells[c] != 0 or near[c] == 0:
			continue
		list.append(Vector2(c, _attack(c, p) + 0.92 * _attack(c, 3 - p)))
	list.sort_custom(func(a: Vector2, b: Vector2) -> bool: return a.y > b.y)
	var out: Array[int] = []
	for i in mini(limit, list.size()):
		out.append(int(list[i].x))
	return out

func _eval_for(p: int) -> float:
	return score if p == 1 else -score

func negamax(depth: int, alpha: float, beta: float, p: int, ply: int, k: int) -> float:
	nodes += 1
	if (nodes & 127) == 0 and (Time.get_ticks_msec() > deadline or nodes > max_nodes):
		aborted = true
	if aborted:
		return 0.0
	if depth == 0:
		return _eval_for(p)
	var cands := candidates(p, k)
	if cands.is_empty():
		return 0.0
	var best := -INF
	for c in cands:
		play(c, p)
		var s: float
		if wins_at(c, p):
			s = WIN - ply
		else:
			s = -negamax(depth - 1, -beta, -alpha, 3 - p, ply + 1, maxi(4, k - 1))
		undo(c, p)
		if aborted:
			return 0.0
		if s > best:
			best = s
		alpha = maxf(alpha, s)
		if alpha >= beta:
			break
	return best

## Ranked root moves [{move, score}], best first, from the deepest iteration that finished.
func rank(p: int, max_depth: int, ms: int, node_cap: int, k: int) -> Array[Dictionary]:
	max_nodes = node_cap
	deadline = Time.get_ticks_msec() + ms
	var roots := candidates(p, maxi(k, 10))
	var result: Array[Dictionary] = []
	for c in roots:
		result.append({"move": c, "score": 0.0})
	for d in range(1, max_depth + 1):
		aborted = false
		var cur: Array[Dictionary] = []
		var best := -INF
		for r in result:
			var c: int = r["move"]
			play(c, p)
			var s: float
			if wins_at(c, p):
				s = WIN
			else:
				s = -negamax(d - 1, -INF, -(best - 1.0), 3 - p, 1, k)
			undo(c, p)
			if aborted:
				break
			cur.append({"move": c, "score": s})
			best = maxf(best, s)
		if aborted:
			break
		cur.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return a["score"] > b["score"])
		result = cur
		if float(result[0]["score"]) >= WIN * 0.9:
			break
	return result

func _winning_cell(p: int, limit: int) -> int:
	for c in candidates(p, limit):
		play(c, p)
		var w := wins_at(c, p)
		undo(c, p)
		if w:
			return c
	return -1

static func profile(level: String) -> Dictionary:
	if level == "easy":
		return {"win": 0.85, "block": 0.6, "depth": 0, "k": 8, "ms": 0, "nodes": 0, "mistake": 0.0}
	if level == "medium":
		return {"win": 1.0, "block": 1.0, "depth": 3, "k": 8, "ms": 350, "nodes": 30000, "mistake": 0.1}
	return {"win": 1.0, "block": 1.0, "depth": 8, "k": 10, "ms": 1000, "nodes": 300000, "mistake": 0.0}

## The computer's move for the side to move on `board`.
static func choose(board: LineBoard, level: String, rng: RandomNumberGenerator, ms_scale: float = 1.0) -> Dictionary:
	var pr := profile(level)
	var ai := GomokuAI.new(board)
	var me := board.turn
	if ai.stones == 0:
		return {"move": (ai.n / 2) * ai.n + ai.n / 2, "kind": "open"}
	var win_cell := ai._winning_cell(me, 30)
	if win_cell >= 0 and rng.randf() < float(pr["win"]):
		return {"move": win_cell, "kind": "win"}
	var block := ai._winning_cell(3 - me, 30)
	if block >= 0 and rng.randf() < float(pr["block"]):
		return {"move": block, "kind": "block"}
	if int(pr["depth"]) == 0:
		var cands := ai.candidates(me, 14)
		if cands.is_empty():
			return {"move": -1, "kind": "none"}
		return {"move": cands[rng.randi() % cands.size()], "kind": "random"}
	var ranked := ai.rank(me, int(pr["depth"]), int(float(pr["ms"]) * ms_scale), int(pr["nodes"]), int(pr["k"]))
	if ranked.is_empty():
		var c2 := ai.candidates(me, 10)
		return {"move": c2[0] if c2.size() > 0 else -1, "kind": "random"}
	if float(pr["mistake"]) > 0.0 and ranked.size() > 1 and rng.randf() < float(pr["mistake"]):
		return {"move": ranked[rng.randi() % mini(3, ranked.size())]["move"], "kind": "search"}
	var best: float = ranked[0]["score"]
	var ties: Array[int] = []
	for r in ranked:
		if absf(float(r["score"]) - best) < 0.0001:
			ties.append(r["move"])
	return {"move": ties[rng.randi() % ties.size()], "kind": "search"}

static func hint(board: LineBoard, rng: RandomNumberGenerator) -> int:
	return int(choose(board, "hard", rng, 0.6)["move"])
