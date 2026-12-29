class_name ChessAI
extends RefCounted
## Computer for chess: iterative-deepening alpha-beta with a transposition table, capture-only quiescence search and MVV-LVA ordering,
## on a piece-square-table evaluation with bishop pair, pawn structure, rook files, king shelter and development terms.
## Strength comes from depth and a time/node budget (GDScript is far slower than native engines, so the real depth reached is lower
## than the cap on a phone). No rating is claimed. Weaker levels pick among near-equal moves or sometimes a random legal move.

const MATE := 100000
const LEVELS: Array[String] = ["beginner", "easy", "medium", "hard", "expert"]
const NAMES := {"beginner": "Beginner", "easy": "Easy", "medium": "Medium", "hard": "Hard", "expert": "Expert"}
const PROFILES := {
	"beginner": {"depth": 1, "ms": 250, "nodes": 4000, "var": 140, "blunder": 0.22, "q": false},
	"easy": {"depth": 2, "ms": 400, "nodes": 20000, "var": 70, "blunder": 0.07, "q": true},
	"medium": {"depth": 3, "ms": 700, "nodes": 60000, "var": 22, "blunder": 0.0, "q": true},
	"hard": {"depth": 6, "ms": 1000, "nodes": 120000, "var": 0, "blunder": 0.0, "q": true},
	"expert": {"depth": 9, "ms": 2200, "nodes": 300000, "var": 0, "blunder": 0.0, "q": true},
}
const VALUE: Array[int] = [0, 100, 320, 330, 500, 900, 0]
const PST_P: Array[int] = [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0]
const PST_N: Array[int] = [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50]
const PST_B: Array[int] = [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20]
const PST_R: Array[int] = [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0]
const PST_Q: Array[int] = [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20]
const PST_K: Array[int] = [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20]
const PST_KE: Array[int] = [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50]

static func level_for(difficulty: String, choice: String) -> String:
	if LEVELS.has(choice):
		return choice
	return difficulty if LEVELS.has(difficulty) else "medium"

static func evaluate(p: ChessPos) -> int:
	var b := p.board
	var non_pawn := 0
	for i in 64:
		var t := absi(b[i])
		if t > 1 and t < 6:
			non_pawn += VALUE[t]
	var endgame := non_pawn <= 1600
	var wp := [0, 0, 0, 0, 0, 0, 0, 0]
	var bp := [0, 0, 0, 0, 0, 0, 0, 0]
	var wmax := [-1, -1, -1, -1, -1, -1, -1, -1]    # most backward white pawn per file (largest row)
	var bmin := [8, 8, 8, 8, 8, 8, 8, 8]            # most backward black pawn per file (smallest row)
	for i in 64:
		if b[i] == 1:
			wp[i & 7] += 1
			wmax[i & 7] = maxi(wmax[i & 7], i >> 3)
		elif b[i] == -1:
			bp[i & 7] += 1
			bmin[i & 7] = mini(bmin[i & 7], i >> 3)
	var score := 0
	var wb := 0
	var bb := 0
	for i in 64:
		var v := b[i]
		if v == 0:
			continue
		var t := absi(v)
		var white := v > 0
		var idx := i if white else (i ^ 56)
		var col := i & 7
		var row := i >> 3
		var s := VALUE[t]
		match t:
			1: s += PST_P[idx]
			2: s += PST_N[idx]
			3: s += PST_B[idx]
			4: s += PST_R[idx]
			5: s += PST_Q[idx]
			6: s += PST_KE[idx] if endgame else PST_K[idx]
		if t == 1:
			var mine: Array = wp if white else bp
			var theirs: Array = bp if white else wp
			if mine[col] > 1:
				s -= 12
			if (col == 0 or mine[col - 1] == 0) and (col == 7 or mine[col + 1] == 0):
				s -= 14
			var passed := true
			for c in range(maxi(0, col - 1), mini(7, col + 1) + 1):
				if theirs[c] == 0:
					continue
				# an enemy pawn on this or a neighbouring file that is ahead of us stops it being a passed pawn
				var blocked: bool = (bmin[c] < row) if white else (wmax[c] > row)
				if blocked:
					passed = false
					break
			if passed:
				var adv := (7 - row) if white else row
				s += int([0, 5, 10, 20, 35, 60, 100, 0][adv] * (1.5 if endgame else 1.0))
		elif t == 4:
			var mine2: Array = wp if white else bp
			var theirs2: Array = bp if white else wp
			if mine2[col] == 0:
				s += 18 if theirs2[col] == 0 else 9
		elif t == 3:
			if white:
				wb += 1
			else:
				bb += 1
			if not endgame and row == (7 if white else 0):
				s -= 10
		elif t == 2:
			if not endgame and row == (7 if white else 0):
				s -= 10
		elif t == 6 and not endgame:
			var fr := row + (-1 if white else 1)
			if fr >= 0 and fr < 8:
				for c2 in range(maxi(0, col - 1), mini(7, col + 1) + 1):
					if b[fr * 8 + c2] == (1 if white else -1):
						s += 12
		score += s if white else -s
	if wb >= 2:
		score += 30
	if bb >= 2:
		score -= 30
	return (score if p.turn == 1 else -score) + 8

var nodes := 0
var stopped := false
var deadline := 0
var max_nodes := 0
var tt := {}
var use_q := true

func _tick() -> void:
	if (nodes & 127) == 0 and (Time.get_ticks_msec() > deadline or nodes >= max_nodes):
		stopped = true

func _order(moves: Array[Dictionary], best: Vector3i) -> Array[Dictionary]:
	var sc: Array[Vector2] = []
	for i in moves.size():
		var m: Dictionary = moves[i]
		var s := 0
		if m["from"] == best.x and m["to"] == best.y and m["promo"] == best.z and best.x >= 0:
			s = 10000000
		else:
			if m["cap"] != 0:
				s = 100000 + VALUE[m["cap"]] * 10 - VALUE[m["piece"]]
			if m["promo"] != 0:
				s += 90000 + VALUE[m["promo"]]
		sc.append(Vector2(i, s))
	sc.sort_custom(func(a: Vector2, b: Vector2) -> bool: return a.y > b.y)
	var out: Array[Dictionary] = []
	for e in sc:
		out.append(moves[int(e.x)])
	return out

func quiesce(p: ChessPos, alpha: int, beta: int, qd: int) -> int:
	nodes += 1
	_tick()
	if stopped:
		return 0
	var stand := evaluate(p)
	if qd <= 0:
		return stand
	if stand >= beta:
		return stand
	alpha = maxi(alpha, stand)
	var caps: Array[Dictionary] = []
	for m in p.pseudo_moves():
		if m["cap"] != 0 or m["promo"] == 5:
			caps.append(m)
	for m in _order(caps, Vector3i(-1, 0, 0)):
		var nx := p.apply(m)
		var k := nx.king_square(p.turn)
		if k < 0 or nx.attacked(k, -p.turn):
			continue
		var sc := -quiesce(nx, -beta, -alpha, qd - 1)
		if stopped:
			return 0
		if sc >= beta:
			return sc
		alpha = maxi(alpha, sc)
	return alpha

func negamax(p: ChessPos, depth: int, alpha: int, beta: int, ply: int) -> int:
	nodes += 1
	_tick()
	if stopped:
		return 0
	if p.halfmove >= 100 or p.insufficient():
		return 0
	var chk := p.in_check()
	if chk:
		depth += 1
	if depth <= 0:
		return quiesce(p, alpha, beta, 6) if use_q else evaluate(p)
	var key := p.key()
	var e: Dictionary = tt.get(key, {})
	var best_mv := Vector3i(-1, 0, 0)
	if not e.is_empty():
		best_mv = e["mv"]
		if int(e["depth"]) >= depth and ply > 0:
			var f: int = e["flag"]
			var s: int = e["score"]
			if f == 0 or (f == 1 and s >= beta) or (f == 2 and s <= alpha):
				return s
	var moves := p.legal_moves()
	if moves.is_empty():
		return (-MATE + ply) if chk else 0
	var orig := alpha
	var best := -MATE - 1
	var bm := Vector3i(-1, 0, 0)
	for m in _order(moves, best_mv):
		var sc := -negamax(p.apply(m), depth - 1, -beta, -alpha, ply + 1)
		if stopped:
			return 0
		if sc > best:
			best = sc
			bm = Vector3i(m["from"], m["to"], m["promo"])
		alpha = maxi(alpha, sc)
		if alpha >= beta:
			break
	if tt.size() > 80000:
		tt.clear()
	tt[key] = {"depth": depth, "score": best, "flag": 2 if best <= orig else (1 if best >= beta else 0), "mv": bm}
	return best

## Higher score first; equal scores keep their search order (the first one found is the exact best, later ties are only bounds).
static func _by_score(a: Dictionary, b: Dictionary) -> bool:
	if a["score"] != b["score"]:
		return a["score"] > b["score"]
	return int(a["i"]) < int(b["i"])

## Returns {move, score, depth, evaluated}; move is {} when there is no legal move.
static func choose(p: ChessPos, level: String, rng: RandomNumberGenerator, ms_scale: float = 1.0) -> Dictionary:
	var pr: Dictionary = PROFILES[level]
	var root := p.legal_moves()
	if root.is_empty():
		return {"move": {}, "score": 0, "depth": 0, "evaluated": false}
	if root.size() == 1:
		return {"move": root[0], "score": 0, "depth": 0, "evaluated": false}
	if float(pr["blunder"]) > 0.0 and rng.randf() < float(pr["blunder"]):
		return {"move": root[rng.randi() % root.size()], "score": 0, "depth": 0, "evaluated": false}
	var ai := ChessAI.new()
	ai.use_q = bool(pr["q"])
	var t0 := Time.get_ticks_msec()
	ai.deadline = t0 + int(float(pr["ms"]) * ms_scale)
	ai.max_nodes = int(pr["nodes"])
	var variation: int = pr["var"]
	var ordered := ai._order(root, Vector3i(-1, 0, 0))
	var best: Array[Dictionary] = []
	var reached := 0
	for depth in range(1, int(pr["depth"]) + 1):
		var scored: Array[Dictionary] = []
		var alpha := -MATE - 1
		for m in ordered:
			var lo := alpha - variation - 1 if variation > 0 else alpha
			var sc := -ai.negamax(p.apply(m), depth - 1, -MATE - 1, -lo, 1)
			if ai.stopped:
				break
			scored.append({"move": m, "score": sc, "i": scored.size()})
			alpha = maxi(alpha, sc)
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
		if absi(int(best[0]["score"])) > MATE - 1000:
			break
		if Time.get_ticks_msec() - t0 > int(float(pr["ms"]) * ms_scale * 0.6):
			break
	if best.is_empty():
		return {"move": ordered[0], "score": 0, "depth": 0, "evaluated": false}
	var pick: Dictionary = best[0]
	if variation > 0:
		var pool: Array[Dictionary] = []
		for s in best:
			if int(s["score"]) >= int(best[0]["score"]) - variation:
				pool.append(s)
		pick = pool[rng.randi() % pool.size()]
	return {"move": pick["move"], "score": pick["score"], "depth": reached, "evaluated": true}
