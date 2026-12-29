class_name CkAI
extends RefCounted
## Computer for checkers: iterative-deepening alpha-beta over whole turns (a capture sequence is one move) with a transposition table.
## Weaker levels pick among near-equal moves or sometimes a random legal move; every level only ever plays legal moves.

const MATE := 100000
const LEVELS: Array[String] = ["beginner", "easy", "medium", "hard", "expert"]
const NAMES := {"beginner": "Beginner", "easy": "Easy", "medium": "Medium", "hard": "Hard", "expert": "Expert"}
## depth {american, international}, time ms, node cap, variation, blunder chance. Uncalibrated; no rating is claimed.
const PROFILES := {
	"beginner": {"da": 1, "di": 1, "ms": 200, "nodes": 3000, "var": 160, "blunder": 0.3},
	"easy": {"da": 2, "di": 2, "ms": 350, "nodes": 12000, "var": 90, "blunder": 0.1},
	"medium": {"da": 5, "di": 3, "ms": 700, "nodes": 80000, "var": 25, "blunder": 0.0},
	"hard": {"da": 9, "di": 5, "ms": 1000, "nodes": 220000, "var": 0, "blunder": 0.0},
	"expert": {"da": 14, "di": 8, "ms": 2200, "nodes": 700000, "var": 0, "blunder": 0.0},
}

static func level_for(difficulty: String, choice: String) -> String:
	if LEVELS.has(choice):
		return choice
	return difficulty if LEVELS.has(difficulty) else "medium"

static func evaluate(p: CkPos) -> float:
	var n := p.n
	var king_val := 300.0 if p.variant == "international" else 165.0
	var score := 0.0
	var centre := (n - 1) / 2.0
	for sq in n * n:
		var v := p.board[sq]
		if v == 0:
			continue
		var side := 1 if v > 0 else -1
		var r := sq / n
		var c := sq % n
		var king := absi(v) == 2
		var s := king_val if king else 100.0
		var dist := absf(r - centre) + absf(c - centre)
		s += (n - dist) * (3.0 if king else 4.0) * 0.5
		if not king:
			var progress := (n - 1 - r) if side == 1 else r
			s += progress * 5.0
			if (side == 1 and r == n - 1) or (side == -1 and r == 0):
				s += 7.0
		if c == 0 or c == n - 1:
			s += 3.0
		for dr in [-1, 1]:
			for dc in [-1, 1]:
				var er: int = r + dr
				var ec: int = c + dc
				var br: int = r - dr
				var bc: int = c - dc
				if er < 0 or er >= n or ec < 0 or ec >= n or br < 0 or br >= n or bc < 0 or bc >= n:
					continue
				var e := p.board[er * n + ec]
				if e != 0 and ((e > 0) != (side == 1)) and p.board[br * n + bc] == 0:
					s -= 4.5
		score += s if side == 1 else -s
	score += 2.0 * (p.simple_moves(1).size() - p.simple_moves(-1).size())
	return (score if p.turn == 1 else -score) + 4.0

var nodes := 0
var stopped := false
var deadline := 0
var max_nodes := 0
var seen := {}
var tt := {}
var path: Array[int] = []

func _tick() -> void:
	if (nodes & 255) == 0 and (Time.get_ticks_msec() > deadline or nodes >= max_nodes):
		stopped = true

func negamax(p: CkPos, depth: int, alpha: float, beta: float, ply: int, qd: int) -> float:
	nodes += 1
	_tick()
	if stopped:
		return 0.0
	var moves := p.legal_moves()
	if moves.is_empty():
		return -MATE + ply
	var key := p.key()
	if ply > 0 and (int(seen.get(key, 0)) >= 1 or path.has(key)):
		return 0.0
	var forced := (moves[0]["caps"] as Array).size() > 0
	if depth <= 0:
		if not forced or qd <= 0:
			return evaluate(p)
		depth = 1
		qd -= 1
	var entry: Dictionary = tt.get(key, {})
	if not entry.is_empty() and int(entry["depth"]) >= depth and ply > 0:
		var f: int = entry["flag"]
		var s: float = entry["score"]
		if f == 0 or (f == 1 and s >= beta) or (f == 2 and s <= alpha):
			return s
	var best_idx_prev: int = int(entry["best"]) if not entry.is_empty() else -1
	var order: Array[Vector2] = []
	for i in moves.size():
		var m: Dictionary = moves[i]
		order.append(Vector2(i, (1000000.0 if i == best_idx_prev else 0.0) + (m["caps"] as Array).size() * 100.0 + (50.0 if m["promoted"] else 0.0)))
	order.sort_custom(func(a: Vector2, b: Vector2) -> bool: return a.y > b.y)
	var orig_alpha := alpha
	var best := -float(MATE)
	var best_idx := 0
	path.append(key)
	for o in order:
		var idx := int(o.x)
		var sc := -negamax(p.apply(moves[idx]), depth - 1, -beta, -alpha, ply + 1, qd)
		if stopped:
			path.pop_back()
			return 0.0
		if sc > best:
			best = sc
			best_idx = idx
		alpha = maxf(alpha, sc)
		if alpha >= beta:
			break
	path.pop_back()
	if tt.size() > 60000:
		tt.clear()
	tt[key] = {"depth": depth, "score": best, "flag": 2 if best <= orig_alpha else (1 if best >= beta else 0), "best": best_idx}
	return best

## Higher score first; equal scores keep their search order (the first one found is the exact best, later ties are only bounds).
static func _by_score(a: Dictionary, b: Dictionary) -> bool:
	if a["score"] != b["score"]:
		return a["score"] > b["score"]
	return int(a["i"]) < int(b["i"])

## Returns {move, score, depth, evaluated}; move is {} when there is none.
static func choose(p: CkPos, level: String, rng: RandomNumberGenerator, seen_counts: Dictionary = {}, ms_scale: float = 1.0) -> Dictionary:
	var pr: Dictionary = PROFILES[level]
	var root := p.legal_moves()
	if root.is_empty():
		return {"move": {}, "score": 0.0, "depth": 0, "evaluated": false}
	if root.size() == 1:
		return {"move": root[0], "score": 0.0, "depth": 0, "evaluated": false}
	if float(pr["blunder"]) > 0.0 and rng.randf() < float(pr["blunder"]):
		return {"move": root[rng.randi() % root.size()], "score": 0.0, "depth": 0, "evaluated": false}
	var ai := CkAI.new()
	ai.seen = seen_counts
	var t0 := Time.get_ticks_msec()
	ai.deadline = t0 + int(float(pr["ms"]) * ms_scale)
	ai.max_nodes = int(pr["nodes"])
	var variation: float = pr["var"]
	var max_depth: int = pr["di"] if p.variant == "international" else pr["da"]
	var ordered: Array[Dictionary] = root.duplicate()
	ordered.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return (a["caps"] as Array).size() > (b["caps"] as Array).size())
	var best: Array[Dictionary] = []
	var reached := 0
	for depth in range(1, max_depth + 1):
		var scored: Array[Dictionary] = []
		var alpha := -float(MATE)
		for m in ordered:
			var lo := alpha - variation - 1.0 if variation > 0.0 else alpha
			var sc := -ai.negamax(p.apply(m), depth - 1, -float(MATE), -lo, 1, 4)
			if ai.stopped:
				break
			scored.append({"move": m, "score": sc, "i": scored.size()})
			alpha = maxf(alpha, sc)
		if ai.stopped or scored.size() < ordered.size():
			if best.is_empty() and scored.size() > 0:
				scored.sort_custom(_by_score)
				best = scored
				reached = depth
			break
		scored.sort_custom(_by_score)
		best = scored
		reached = depth
		ordered = []
		for s in best:
			ordered.append(s["move"])
		if absf(float(best[0]["score"])) > MATE - 1000:
			break
		if Time.get_ticks_msec() - t0 > int(float(pr["ms"]) * ms_scale * 0.6):
			break
	if best.is_empty():
		return {"move": root[0], "score": 0.0, "depth": 0, "evaluated": false}
	var pick: Dictionary = best[0]
	if variation > 0.0:
		var pool: Array[Dictionary] = []
		for s in best:
			if float(s["score"]) >= float(best[0]["score"]) - variation:
				pool.append(s)
		pick = pool[rng.randi() % pool.size()]
	return {"move": pick["move"], "score": pick["score"], "depth": reached, "evaluated": true}
