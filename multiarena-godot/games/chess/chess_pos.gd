class_name ChessPos
extends RefCounted
## Chess position and rules. Squares 0..63 in FEN order (0 = a8, 7 = h8, 56 = a1, 63 = h1). Pieces are signed: + white, - black;
## 1 pawn, 2 knight, 3 bishop, 4 rook, 5 queen, 6 king. turn is 1 (white) or -1 (black). Moves are Dictionaries
## {from, to, piece, cap, promo, flag} with flag 0 none, 1 double push, 2 en passant, 3 castle king side, 4 castle queen side.

const PAWN := 1
const KNIGHT := 2
const BISHOP := 3
const ROOK := 4
const QUEEN := 5
const KING := 6
const CWK := 1
const CWQ := 2
const CBK := 4
const CBQ := 8
const F_DOUBLE := 1
const F_EP := 2
const F_CK := 3
const F_CQ := 4
const START_FEN := "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"

static var _knight_t: Array = []
static var _king_t: Array = []
static var _diag_r: Array = []
static var _orth_r: Array = []

static func _ensure() -> void:
	if not _knight_t.is_empty():
		return
	var kd: Array[Vector2i] = [Vector2i(-2, -1), Vector2i(-2, 1), Vector2i(-1, -2), Vector2i(-1, 2), Vector2i(1, -2), Vector2i(1, 2), Vector2i(2, -1), Vector2i(2, 1)]
	var gd: Array[Vector2i] = [Vector2i(-1, -1), Vector2i(-1, 0), Vector2i(-1, 1), Vector2i(0, -1), Vector2i(0, 1), Vector2i(1, -1), Vector2i(1, 0), Vector2i(1, 1)]
	var dg: Array[Vector2i] = [Vector2i(-1, -1), Vector2i(-1, 1), Vector2i(1, -1), Vector2i(1, 1)]
	var og: Array[Vector2i] = [Vector2i(-1, 0), Vector2i(1, 0), Vector2i(0, -1), Vector2i(0, 1)]
	for s in 64:
		var r := s >> 3
		var c := s & 7
		var kn: Array[int] = []
		for d in kd:
			var rr := r + d.x
			var cc := c + d.y
			if rr >= 0 and rr < 8 and cc >= 0 and cc < 8:
				kn.append(rr * 8 + cc)
		_knight_t.append(kn)
		var kg: Array[int] = []
		for d in gd:
			var rr2 := r + d.x
			var cc2 := c + d.y
			if rr2 >= 0 and rr2 < 8 and cc2 >= 0 and cc2 < 8:
				kg.append(rr2 * 8 + cc2)
		_king_t.append(kg)
		_diag_r.append(_rays(r, c, dg))
		_orth_r.append(_rays(r, c, og))

static func _rays(r: int, c: int, dirs: Array[Vector2i]) -> Array:
	var out: Array = []
	for d in dirs:
		var line: Array[int] = []
		var rr := r + d.x
		var cc := c + d.y
		while rr >= 0 and rr < 8 and cc >= 0 and cc < 8:
			line.append(rr * 8 + cc)
			rr += d.x
			cc += d.y
		out.append(line)
	return out

var board := PackedInt32Array()
var turn := 1
var castling := 0
var ep := -1
var halfmove := 0
var fullmove := 1

func _init() -> void:
	_ensure()
	board.resize(64)
	board.fill(0)

static func initial() -> ChessPos:
	return from_fen(START_FEN)

static func from_fen(fen: String) -> ChessPos:
	var p := ChessPos.new()
	var parts := fen.strip_edges().split(" ", false)
	var rows := parts[0].split("/")
	var map := {"p": 1, "n": 2, "b": 3, "r": 4, "q": 5, "k": 6}
	for r in 8:
		var c := 0
		for ch in rows[r]:
			if ch >= "1" and ch <= "8":
				c += int(ch)
			else:
				var t: int = map[ch.to_lower()]
				p.board[r * 8 + c] = t if ch == ch.to_upper() else -t
				c += 1
	p.turn = 1 if parts[1] == "w" else -1
	if parts.size() > 2 and parts[2] != "-":
		var cs := parts[2]
		if cs.contains("K"):
			p.castling |= CWK
		if cs.contains("Q"):
			p.castling |= CWQ
		if cs.contains("k"):
			p.castling |= CBK
		if cs.contains("q"):
			p.castling |= CBQ
	if parts.size() > 3 and parts[3] != "-":
		p.ep = (8 - int(parts[3][1])) * 8 + (parts[3].unicode_at(0) - 97)
	if parts.size() > 4:
		p.halfmove = int(parts[4])
	if parts.size() > 5:
		p.fullmove = int(parts[5])
	return p

func clone() -> ChessPos:
	var p := ChessPos.new()
	p.board = board.duplicate()
	p.turn = turn
	p.castling = castling
	p.ep = ep
	p.halfmove = halfmove
	p.fullmove = fullmove
	return p

## Identity for repetition: placement, side to move, castling rights and en-passant file.
func key() -> int:
	return hash([board, turn, castling, ep])

static func sq_name(sq: int) -> String:
	return char(97 + (sq & 7)) + str(8 - (sq >> 3))

func attacked(sq: int, by: int) -> bool:
	var r := sq >> 3
	var c := sq & 7
	var pr := r + 1 if by == 1 else r - 1
	if pr >= 0 and pr < 8:
		if c > 0 and board[pr * 8 + c - 1] == by * PAWN:
			return true
		if c < 7 and board[pr * 8 + c + 1] == by * PAWN:
			return true
	for t in _knight_t[sq]:
		if board[t] == by * KNIGHT:
			return true
	for t in _king_t[sq]:
		if board[t] == by * KING:
			return true
	for line in _diag_r[sq]:
		for t in line:
			var p := board[t]
			if p == 0:
				continue
			if p == by * BISHOP or p == by * QUEEN:
				return true
			break
	for line in _orth_r[sq]:
		for t in line:
			var p2 := board[t]
			if p2 == 0:
				continue
			if p2 == by * ROOK or p2 == by * QUEEN:
				return true
			break
	return false

func king_square(side: int) -> int:
	var k := side * KING
	for i in 64:
		if board[i] == k:
			return i
	return -1

func in_check(side: int = 0) -> bool:
	if side == 0:
		side = turn
	var k := king_square(side)
	return k >= 0 and attacked(k, -side)

func _push(out: Array[Dictionary], from: int, to: int, piece: int, cap: int, flag: int = 0) -> void:
	var tr := to >> 3
	if piece == PAWN and (tr == 0 or tr == 7):
		for pr in [QUEEN, ROOK, BISHOP, KNIGHT]:
			out.append({"from": from, "to": to, "piece": piece, "cap": cap, "promo": pr, "flag": flag})
	else:
		out.append({"from": from, "to": to, "piece": piece, "cap": cap, "promo": 0, "flag": flag})

func pseudo_moves() -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	for from in 64:
		var v := board[from]
		if v == 0 or (v > 0) != (turn > 0):
			continue
		var type := absi(v)
		var r := from >> 3
		var c := from & 7
		if type == PAWN:
			var dir := -1 if turn == 1 else 1
			var start_row := 6 if turn == 1 else 1
			var one := from + dir * 8
			if one >= 0 and one < 64 and board[one] == 0:
				_push(out, from, one, type, 0)
				var two := from + dir * 16
				if r == start_row and board[two] == 0:
					_push(out, from, two, type, 0, F_DOUBLE)
			for dc in [-1, 1]:
				var cc: int = c + dc
				var rr: int = r + dir
				if cc < 0 or cc > 7 or rr < 0 or rr > 7:
					continue
				var to: int = rr * 8 + cc
				var t := board[to]
				if t != 0 and (t > 0) != (turn > 0):
					_push(out, from, to, type, absi(t))
				elif to == ep:
					_push(out, from, to, type, PAWN, F_EP)
		elif type == KNIGHT or type == KING:
			var tbl: Array = _knight_t[from] if type == KNIGHT else _king_t[from]
			for to2 in tbl:
				var t2 := board[to2]
				if t2 == 0:
					_push(out, from, to2, type, 0)
				elif (t2 > 0) != (turn > 0):
					_push(out, from, to2, type, absi(t2))
			if type == KING:
				_castles(from, out)
		else:
			var lines: Array = _diag_r[from] if type == BISHOP else (_orth_r[from] if type == ROOK else _diag_r[from] + _orth_r[from])
			for line in lines:
				for to3 in line:
					var t3 := board[to3]
					if t3 == 0:
						_push(out, from, to3, type, 0)
						continue
					if (t3 > 0) != (turn > 0):
						_push(out, from, to3, type, absi(t3))
					break
	return out

func _castles(from: int, out: Array[Dictionary]) -> void:
	var white := turn == 1
	var home := 60 if white else 4
	if from != home:
		return
	var ks := CWK if white else CBK
	var qs := CWQ if white else CBQ
	if (castling & (ks | qs)) == 0 or attacked(home, -turn):
		return
	var rook := turn * ROOK
	if (castling & ks) != 0 and board[home + 3] == rook and board[home + 1] == 0 and board[home + 2] == 0 and not attacked(home + 1, -turn) and not attacked(home + 2, -turn):
		out.append({"from": from, "to": home + 2, "piece": KING, "cap": 0, "promo": 0, "flag": F_CK})
	if (castling & qs) != 0 and board[home - 4] == rook and board[home - 1] == 0 and board[home - 2] == 0 and board[home - 3] == 0 and not attacked(home - 1, -turn) and not attacked(home - 2, -turn):
		out.append({"from": from, "to": home - 2, "piece": KING, "cap": 0, "promo": 0, "flag": F_CQ})

func apply(m: Dictionary) -> ChessPos:
	var p := clone()
	var b := p.board
	b[m["from"]] = 0
	b[m["to"]] = turn * (m["promo"] if m["promo"] != 0 else m["piece"])
	var to: int = m["to"]
	match m["flag"]:
		F_EP:
			b[to + (8 if turn == 1 else -8)] = 0
		F_CK:
			b[to + 1] = 0
			b[to - 1] = turn * ROOK
		F_CQ:
			b[to - 2] = 0
			b[to + 1] = turn * ROOK
	var cs := castling
	if m["piece"] == KING:
		cs &= ~(CWK | CWQ) if turn == 1 else ~(CBK | CBQ)
	for sq in [m["from"], to]:
		if sq == 63:
			cs &= ~CWK
		elif sq == 56:
			cs &= ~CWQ
		elif sq == 7:
			cs &= ~CBK
		elif sq == 0:
			cs &= ~CBQ
	p.castling = cs
	p.ep = (int(m["from"]) + to) >> 1 if m["flag"] == F_DOUBLE else -1
	p.halfmove = 0 if (m["piece"] == PAWN or m["cap"] != 0) else halfmove + 1
	p.fullmove = fullmove + 1 if turn == -1 else fullmove
	p.turn = -turn
	return p

func legal_moves() -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	for m in pseudo_moves():
		var nx := apply(m)
		var k := nx.king_square(turn)
		if k >= 0 and not nx.attacked(k, -turn):
			out.append(m)
	return out

func perft(depth: int) -> int:
	var moves := legal_moves()
	if depth <= 1:
		return moves.size()
	var n := 0
	for m in moves:
		n += apply(m).perft(depth - 1)
	return n

static func same(a: Dictionary, b: Dictionary) -> bool:
	return a["from"] == b["from"] and a["to"] == b["to"] and a["promo"] == b["promo"]

func find_legal(from: int, to: int, promo: int = 0) -> Dictionary:
	for m in legal_moves():
		if m["from"] == from and m["to"] == to and m["promo"] == promo:
			return m
	return {}

## Standard algebraic notation for a legal move in this position.
func san(m: Dictionary, legal: Array[Dictionary] = []) -> String:
	if legal.is_empty():
		legal = legal_moves()
	var s := ""
	if m["flag"] == F_CK:
		s = "O-O"
	elif m["flag"] == F_CQ:
		s = "O-O-O"
	else:
		var letters := ["", "", "N", "B", "R", "Q", "K"]
		var to_name := sq_name(m["to"])
		if m["piece"] == PAWN:
			if m["cap"] != 0:
				s = char(97 + (int(m["from"]) & 7)) + "x"
			s += to_name
			if m["promo"] != 0:
				s += "=" + letters[m["promo"]]
		else:
			s = letters[m["piece"]]
			var same_file := false
			var same_rank := false
			var other := false
			for o in legal:
				if o["piece"] == m["piece"] and o["to"] == m["to"] and o["from"] != m["from"]:
					other = true
					if (int(o["from"]) & 7) == (int(m["from"]) & 7):
						same_file = true
					if (int(o["from"]) >> 3) == (int(m["from"]) >> 3):
						same_rank = true
			if other:
				if not same_file:
					s += char(97 + (int(m["from"]) & 7))
				elif not same_rank:
					s += str(8 - (int(m["from"]) >> 3))
				else:
					s += sq_name(m["from"])
			if m["cap"] != 0:
				s += "x"
			s += to_name
	var nx := apply(m)
	if nx.in_check():
		s += "#" if nx.legal_moves().is_empty() else "+"
	return s

func _sq_color(sq: int) -> int:
	return ((sq >> 3) + (sq & 7)) & 1

## Dead position by material: K v K, K+minor v K, or only same-coloured bishops.
func insufficient() -> bool:
	var minors: Array[Vector2i] = []
	for i in 64:
		var t := absi(board[i])
		if t == 0 or t == KING:
			continue
		if t == PAWN or t == ROOK or t == QUEEN:
			return false
		minors.append(Vector2i(t, i))
	if minors.size() <= 1:
		return true
	var all_b := true
	for m in minors:
		if m.x != BISHOP:
			all_b = false
	if all_b:
		var first := _sq_color(minors[0].y)
		for m in minors:
			if _sq_color(m.y) != first:
				return false
		return true
	return false

## Can this side still mate? (Used when its opponent runs out of time.)
func can_mate(side: int) -> bool:
	var minors := 0
	var theirs := 0
	for i in 64:
		var v := board[i]
		var t := absi(v)
		if t == 0 or t == KING:
			continue
		if (v > 0) == (side > 0):
			if t == PAWN or t == ROOK or t == QUEEN:
				return true
			minors += 1
		else:
			theirs += 1
	if minors >= 2:
		return true
	return minors == 1 and theirs > 0

## Material by side (pawns = 1, minors = 3, rook = 5, queen = 9) and what each side has lost.
func material() -> Dictionary:
	var vals := [0, 1, 3, 3, 5, 9, 0]
	var start := [0, 8, 2, 2, 2, 1, 1]
	var have := {1: [0, 0, 0, 0, 0, 0, 0], -1: [0, 0, 0, 0, 0, 0, 0]}
	var score := 0
	for i in 64:
		var v := board[i]
		if v == 0:
			continue
		have[1 if v > 0 else -1][absi(v)] += 1
		score += vals[absi(v)] * (1 if v > 0 else -1)
	var lost := {1: [], -1: []}
	for side in [1, -1]:
		for t in [5, 4, 3, 2, 1]:
			var gone: int = maxi(0, int(start[t]) - int(have[side][t]))
			for k in gone:
				lost[side].append(t)
	return {"diff": score, "lost": lost}
