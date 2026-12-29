class_name CkPos
extends RefCounted
## Checkers position and rules for American 8x8 and International 10x10. Board is a flat array (row 0 at the top); playable squares are the
## dark ones, where (row + col) is odd. Pieces: 1 man / 2 king for side 1 (starts at the bottom, moves up), -1 / -2 for side -1.
## A move is a Dictionary {from, path: Array[int], caps: Array[int], promoted: bool}: one simple step or a whole capture sequence.

const DIRS: Array[Vector2i] = [Vector2i(-1, -1), Vector2i(1, -1), Vector2i(-1, 1), Vector2i(1, 1)]   # (dcol, drow)

static func spec(variant: String) -> Dictionary:
	if variant == "international":
		return {"size": 10, "rows": 4, "flying": true, "men_back": true, "max_capture": true, "promo_ends": false, "draw_plies": 50}
	return {"size": 8, "rows": 3, "flying": false, "men_back": false, "max_capture": false, "promo_ends": true, "draw_plies": 80}

var variant := "american"
var n := 8
var sp: Dictionary
var board := PackedInt32Array()
var turn := 1
var quiet := 0

func _init(v: String = "american") -> void:
	variant = v
	sp = spec(v)
	n = int(sp["size"])
	board.resize(n * n)
	board.fill(0)

static func initial(v: String = "american") -> CkPos:
	var p := CkPos.new(v)
	var rows: int = p.sp["rows"]
	for r in p.n:
		for c in p.n:
			if (r + c) % 2 == 1:
				if r < rows:
					p.board[r * p.n + c] = -1
				elif r >= p.n - rows:
					p.board[r * p.n + c] = 1
	return p

## Position from rows of text: 'o' man, 'O' king (side 1), 'x' man, 'X' king (side -1), '.' empty.
static func from_rows(v: String, rows: Array, side: int) -> CkPos:
	var p := CkPos.new(v)
	for r in rows.size():
		var line: String = rows[r]
		for c in line.length():
			var ch := line[c]
			var val := 0
			match ch:
				"o": val = 1
				"O": val = 2
				"x": val = -1
				"X": val = -2
			p.board[r * p.n + c] = val
	p.turn = side
	return p

func clone() -> CkPos:
	var p := CkPos.new(variant)
	p.board = board.duplicate()
	p.turn = turn
	p.quiet = quiet
	return p

func key() -> int:
	return hash(board) * 3 + (1 if turn == 1 else 2)

func promo_row(side: int) -> int:
	return 0 if side == 1 else n - 1

func _caps(b: PackedInt32Array, side: int, sq: int, king: bool, path: Array[int], took: Array[int], out: Array[Dictionary], origin: int) -> void:
	var r0 := sq / n
	var c0 := sq % n
	for d in DIRS:
		if not king and not bool(sp["men_back"]) and d.y != (-1 if side == 1 else 1):
			continue
		var r := r0 + d.y
		var c := c0 + d.x
		if king and bool(sp["flying"]):
			while r >= 0 and r < n and c >= 0 and c < n and b[r * n + c] == 0:
				r += d.y
				c += d.x
		if r < 0 or r >= n or c < 0 or c >= n:
			continue
		var victim := r * n + c
		var v := b[victim]
		if v == 0 or (v > 0) == (side == 1) or took.has(victim):
			continue
		var landings: Array[int] = []
		var lr := r + d.y
		var lc := c + d.x
		while lr >= 0 and lr < n and lc >= 0 and lc < n and b[lr * n + lc] == 0:
			landings.append(lr * n + lc)
			if not (king and bool(sp["flying"])):
				break
			lr += d.y
			lc += d.x
		for land in landings:
			path.append(land)
			took.append(victim)
			var crowned := not king and land / n == promo_row(side)
			if crowned and bool(sp["promo_ends"]):
				out.append({"from": origin, "path": path.duplicate(), "caps": took.duplicate(), "promoted": true})
			else:
				var before := out.size()
				_caps(b, side, land, king or (crowned and bool(sp["promo_ends"])), path, took, out, origin)
				if out.size() == before:
					out.append({"from": origin, "path": path.duplicate(), "caps": took.duplicate(), "promoted": crowned})
			path.pop_back()
			took.pop_back()

func capture_moves(side: int = 0) -> Array[Dictionary]:
	if side == 0:
		side = turn
	var out: Array[Dictionary] = []
	var b := board.duplicate()
	for sq in n * n:
		var v := b[sq]
		if v == 0 or (v > 0) != (side == 1):
			continue
		b[sq] = 0
		_caps(b, side, sq, absi(v) == 2, [], [], out, sq)
		b[sq] = v
	if bool(sp["max_capture"]) and out.size() > 1:
		var mx := 0
		for m in out:
			mx = maxi(mx, (m["caps"] as Array).size())
		var f: Array[Dictionary] = []
		for m in out:
			if (m["caps"] as Array).size() == mx:
				f.append(m)
		return f
	return out

func simple_moves(side: int = 0) -> Array[Dictionary]:
	if side == 0:
		side = turn
	var out: Array[Dictionary] = []
	for sq in n * n:
		var v := board[sq]
		if v == 0 or (v > 0) != (side == 1):
			continue
		var king := absi(v) == 2
		var r0 := sq / n
		var c0 := sq % n
		for d in DIRS:
			if not king and d.y != (-1 if side == 1 else 1):
				continue
			var r := r0 + d.y
			var c := c0 + d.x
			while r >= 0 and r < n and c >= 0 and c < n and board[r * n + c] == 0:
				out.append({"from": sq, "path": [r * n + c] as Array[int], "caps": [] as Array[int], "promoted": not king and r == promo_row(side)})
				if not (king and bool(sp["flying"])):
					break
				r += d.y
				c += d.x
	return out

## Legal moves for the side to move; captures are mandatory.
func legal_moves() -> Array[Dictionary]:
	var caps := capture_moves()
	return caps if caps.size() > 0 else simple_moves()

func apply(m: Dictionary) -> CkPos:
	var p := clone()
	var piece := p.board[m["from"]]
	p.board[m["from"]] = 0
	for cp in m["caps"]:
		p.board[cp] = 0
	var path: Array = m["path"]
	var to: int = path.back()
	p.board[to] = signi(piece) * 2 if m["promoted"] else piece
	p.turn = -turn
	p.quiet = 0 if ((m["caps"] as Array).size() > 0 or absi(piece) == 1) else quiet + 1
	return p

static func same(a: Dictionary, b: Dictionary) -> bool:
	return a["from"] == b["from"] and a["path"] == b["path"]

func count(side: int) -> Dictionary:
	var men := 0
	var kings := 0
	for v in board:
		if v != 0 and (v > 0) == (side == 1):
			if absi(v) == 2:
				kings += 1
			else:
				men += 1
	return {"men": men, "kings": kings}

## Square number used in move notation (1-based over dark squares from the top left).
func square_number(sq: int) -> int:
	var r := sq / n
	var c := sq % n
	return r * (n / 2) + ((c - (1 if r % 2 == 0 else 0)) >> 1) + 1

func notate(m: Dictionary) -> String:
	var parts: Array[String] = [str(square_number(m["from"]))]
	for s in m["path"]:
		parts.append(str(square_number(s)))
	return ("x" if (m["caps"] as Array).size() > 0 else "-").join(parts)

## {over, winner (1/-1/0), reason}
func result() -> Dictionary:
	var mine := count(turn)
	if int(mine["men"]) + int(mine["kings"]) == 0:
		return {"over": true, "winner": -turn, "reason": "no-pieces"}
	if legal_moves().is_empty():
		return {"over": true, "winner": -turn, "reason": "no-moves"}
	return {"over": false, "winner": 0, "reason": ""}
