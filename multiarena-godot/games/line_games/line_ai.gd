class_name LineAI
extends RefCounted
## Computer for the "k in a row" games: wins and blocks first, otherwise an iterative-deepening negamax with alpha-beta and a transposition
## table over a window-count evaluation (every run of k squares owned by one side scores, more marks scoring more).
## Easy plays mostly random; medium searches shallowly and sometimes errs; hard searches as deep as its time budget allows.

const WIN := 100000.0
const LEVELS: Array[String] = ["easy", "medium", "hard"]

static func level_for_difficulty(d: String) -> String:
	return d if LEVELS.has(d) else "medium"

## Search limits per board and level. `ms` is wall-clock; `nodes` caps the work in tests as well.
static func profile(w: int, k: int, level: String) -> Dictionary:
	var classic := w * w <= 9
	if level == "easy":
		return {"search": false, "win": 0.6, "block": 0.45, "mistake": 0.0, "depth": 2, "ms": 100, "nodes": 4000}
	if level == "medium":
		return {"search": true, "win": 1.0, "block": 0.9, "mistake": 0.18, "depth": 4 if classic else 3, "ms": 250, "nodes": 40000}
	if classic:
		return {"search": true, "win": 1.0, "block": 1.0, "mistake": 0.0, "depth": 9, "ms": 1000, "nodes": 2000000}
	return {"search": true, "win": 1.0, "block": 1.0, "mistake": 0.0, "depth": 8 if w <= 4 else 6, "ms": 900 if w <= 4 else 700, "nodes": 400000}

## Connect Four profiles (gravity boards): wider, so the search is steered by columns.
static func profile_gravity(w: int, level: String) -> Dictionary:
	var big := w >= 9
	if level == "easy":
		return {"search": false, "win": 0.75, "block": 0.4, "mistake": 0.0, "depth": 2, "ms": 120, "nodes": 4000}
	if level == "medium":
		return {"search": true, "win": 1.0, "block": 1.0, "mistake": 0.12, "depth": 3 if big else 5, "ms": 300, "nodes": 60000}
	return {"search": true, "win": 1.0, "block": 1.0, "mistake": 0.0, "depth": 7 if big else 12, "ms": 900 if big else 1000, "nodes": 900000}

var b: LineBoard
var cw := PackedFloat32Array()
var wt: Array[float] = [0.0]
var tt := {}
var nodes := 0
var max_nodes := 0
var deadline := 0
var aborted := false

func _init(board: LineBoard) -> void:
	b = board
	cw.resize(b.w * b.h)
	var cx := (b.w - 1) / 2.0
	var cy := (b.h - 1) / 2.0
	for i in cw.size():
		cw[i] = 0.6 - 0.2 * Vector2(i % b.w - cx, i / b.w - cy).length()
	for n in range(1, b.k + 1):
		wt.append(pow(6.0, n - 1))

## Static score from the point of view of the side to move.
func evaluate() -> float:
	var me := b.turn
	var s := 0.0
	for win in b.windows:
		var a := 0
		var o := 0
		for c in win:
			var v := b.cells[c]
			if v == me:
				a += 1
			elif v != 0:
				o += 1
		if o == 0 and a > 0:
			s += wt[a]
		elif a == 0 and o > 0:
			s -= wt[o]
	for i in cw.size():
		var v2 := b.cells[i]
		if v2 == me:
			s += cw[i]
		elif v2 != 0:
			s -= cw[i]
	return s

func negamax(depth: int, alpha: float, beta: float, ply: int) -> float:
	nodes += 1
	if (nodes & 255) == 0 and (Time.get_ticks_msec() > deadline or nodes > max_nodes):
		aborted = true
	if aborted:
		return 0.0
	if b.outcome == 3:
		return 0.0
	if b.outcome != 0:
		return -(WIN - ply)
	if depth == 0:
		return evaluate()
	var a0 := alpha
	var key := b.hash
	var best_move := -1
	var e: Variant = tt.get(key)
	if e != null:
		best_move = e[3]
		if e[0] >= depth:
			if e[2] == 0:
				return e[1]
			elif e[2] == 1:
				alpha = maxf(alpha, e[1])
			else:
				beta = minf(beta, e[1])
			if alpha >= beta:
				return e[1]
	var moves := b.legal_moves()
	if best_move >= 0:
		moves.erase(best_move)
		moves.push_front(best_move)
	var best := -INF
	var bm := -1
	for m in moves:
		b.play(m)
		var s := -negamax(depth - 1, -beta, -alpha, ply + 1)
		b.undo()
		if aborted:
			return 0.0
		if s > best:
			best = s
			bm = m
		alpha = maxf(alpha, s)
		if alpha >= beta:
			break
	if tt.size() < 120000:
		tt[key] = [depth, best, (2 if best <= a0 else (1 if best >= beta else 0)), bm]
	return best

## Moves ranked best first as [{move, score}], from the deepest search that finished inside the budget.
func rank(max_depth: int, ms: int, node_cap: int) -> Array[Dictionary]:
	max_nodes = node_cap
	deadline = Time.get_ticks_msec() + ms
	var moves := b.legal_moves()
	var result: Array[Dictionary] = []
	for m in moves:
		result.append({"move": m, "score": 0.0})
	for d in range(1, max_depth + 1):
		aborted = false
		var cur: Array[Dictionary] = []
		var best := -INF
		var ordered: Array[int] = []
		for r in result:
			ordered.append(r["move"])
		for m in ordered:
			b.play(m)
			var s := -negamax(d - 1, -INF, -(best - 1.0), 1)
			b.undo()
			if aborted:
				break
			cur.append({"move": m, "score": s})
			best = maxf(best, s)
		if aborted:
			break
		cur.sort_custom(func(x: Dictionary, y: Dictionary) -> bool: return x["score"] > y["score"])
		result = cur
		if absf(float(result[0]["score"])) > WIN * 0.5:
			break
	return result

## The computer's choice: {move, kind} with kind win / block / search / random.
static func choose(board: LineBoard, level: String, rng: RandomNumberGenerator, ms_scale: float = 1.0) -> Dictionary:
	var moves := board.legal_moves()
	if moves.is_empty():
		return {"move": -1, "kind": "none"}
	var pr := profile_gravity(board.w, level) if board.gravity else profile(board.w, board.k, level)
	var me := board.turn
	var wins: Array[int] = []
	var blocks: Array[int] = []
	for m in moves:
		if board.wins_with(m, me):
			wins.append(m)
		elif board.wins_with(m, 3 - me):
			blocks.append(m)
	if wins.size() > 0 and rng.randf() < float(pr["win"]):
		return {"move": wins[rng.randi() % wins.size()], "kind": "win"}
	if blocks.size() > 0 and rng.randf() < float(pr["block"]):
		return {"move": blocks[0], "kind": "block"}
	if not pr["search"]:
		return {"move": moves[rng.randi() % moves.size()], "kind": "random"}
	var ai := LineAI.new(board.clone())
	var ranked := ai.rank(int(pr["depth"]), int(float(pr["ms"]) * ms_scale), int(pr["nodes"]))
	if ranked.is_empty():
		return {"move": moves[rng.randi() % moves.size()], "kind": "random"}
	if float(pr["mistake"]) > 0.0 and ranked.size() > 1 and rng.randf() < float(pr["mistake"]):
		var top := mini(3, ranked.size())
		return {"move": ranked[rng.randi() % top]["move"], "kind": "search"}
	var best_score: float = ranked[0]["score"]
	var ties: Array[int] = []
	for r in ranked:
		if absf(float(r["score"]) - best_score) < 0.0001:
			ties.append(r["move"])
	return {"move": ties[rng.randi() % ties.size()], "kind": "search"}

## Best move for a hint: the hardest search, short budget.
static func hint(board: LineBoard, rng: RandomNumberGenerator) -> int:
	var c := choose(board, "hard", rng, 0.6)
	return int(c["move"])
