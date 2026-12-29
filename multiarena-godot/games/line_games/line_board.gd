class_name LineBoard
extends RefCounted
## "k in a row" boards shared by Tic Tac Toe, Five in a Row and Connect Four.
## Cells are indexed y * w + x, marks are 1 and 2 (player 1 moves first). With gravity a move is a column number and the mark drops;
## without it a move is a cell index.

var w := 3
var h := 3
var k := 3
var gravity := false
var exact := false                  # only a run of exactly k wins (Five in a Row "exact five")
var cells := PackedInt32Array()
var turn := 1                       # mark of the side to move
var history: Array[int] = []        # cells played, in order
var moves_played: Array[int] = []   # the move values (columns with gravity)
var outcome := 0                    # 0 playing, 1/2 that player won, 3 draw
var win_cells: Array[int] = []
var hash := 0

static var _win_cache := {}
static var _zob_cache := {}
var windows: Array[PackedInt32Array] = []
var zob: PackedInt64Array
var order: Array[int] = []          # moves, centre first

func _init(width: int = 3, height: int = 3, win: int = 3, grav: bool = false, exact_five: bool = false) -> void:
	exact = exact_five
	w = width
	h = height
	k = win
	gravity = grav
	cells.resize(w * h)
	cells.fill(0)
	var key := "%d_%d_%d" % [w, h, k]
	if not _win_cache.has(key):
		_win_cache[key] = _make_windows()
	windows = _win_cache[key]
	var zk := "%d_%d" % [w, h]
	if not _zob_cache.has(zk):
		var r := RandomNumberGenerator.new()
		r.seed = 12345 + w * 31 + h
		var t := PackedInt64Array()
		t.resize(w * h * 2)
		for i in t.size():
			t[i] = r.randi() << 16 ^ r.randi()
		_zob_cache[zk] = t
	zob = _zob_cache[zk]
	_make_order()

func _make_windows() -> Array[PackedInt32Array]:
	var out: Array[PackedInt32Array] = []
	for y in h:
		for x in w:
			for d: Vector2i in [Vector2i(1, 0), Vector2i(0, 1), Vector2i(1, 1), Vector2i(1, -1)]:
				var ex: int = x + d.x * (k - 1)
				var ey: int = y + d.y * (k - 1)
				if ex < 0 or ex >= w or ey < 0 or ey >= h:
					continue
				var win := PackedInt32Array()
				for i in k:
					win.append((y + d.y * i) * w + x + d.x * i)
				out.append(win)
	return out

func _make_order() -> void:
	var list: Array[int] = []
	var n := w if gravity else w * h
	for i in n:
		list.append(i)
	var cx := (w - 1) / 2.0
	var cy := (h - 1) / 2.0
	list.sort_custom(func(a: int, b: int) -> bool:
		var da := absf(a % w - cx) + (0.0 if gravity else absf(a / w - cy) * 0.97)
		var db := absf(b % w - cx) + (0.0 if gravity else absf(b / w - cy) * 0.97)
		return da < db if da != db else a < b)
	order = list

func clone() -> LineBoard:
	var b := LineBoard.new(w, h, k, gravity, exact)
	b.cells = cells.duplicate()
	b.turn = turn
	b.history = history.duplicate()
	b.moves_played = moves_played.duplicate()
	b.outcome = outcome
	b.win_cells = win_cells.duplicate()
	b.hash = hash
	return b

func landing(col: int) -> int:
	for r in range(h - 1, -1, -1):
		if cells[r * w + col] == 0:
			return r * w + col
	return -1

func is_legal(move: int) -> bool:
	if outcome != 0 or move < 0:
		return false
	if gravity:
		return move < w and cells[move] == 0
	return move < w * h and cells[move] == 0

func legal_moves() -> Array[int]:
	var out: Array[int] = []
	for m in order:
		if cells[m] == 0:
			out.append(m)
	return out

## Plays the move for the side to move. Returns the cell used, or -1 when illegal.
func play(move: int) -> int:
	if not is_legal(move):
		return -1
	var cell := landing(move) if gravity else move
	cells[cell] = turn
	hash ^= zob[cell * 2 + (turn - 1)]
	history.append(cell)
	moves_played.append(move)
	_check(cell)
	turn = 3 - turn
	return cell

func undo() -> void:
	if history.is_empty():
		return
	var cell: int = history.pop_back()
	moves_played.pop_back()
	turn = 3 - turn
	hash ^= zob[cell * 2 + (turn - 1)]
	cells[cell] = 0
	outcome = 0
	win_cells.clear()

func _check(cell: int) -> void:
	var p := cells[cell]
	var cx := cell % w
	var cy := cell / w
	var best: Array[int] = []
	for d: Vector2i in [Vector2i(1, 0), Vector2i(0, 1), Vector2i(1, 1), Vector2i(1, -1)]:
		var run: Array[int] = [cell]
		for sgn in [1, -1]:
			var x: int = cx + d.x * sgn
			var y: int = cy + d.y * sgn
			while x >= 0 and x < w and y >= 0 and y < h and cells[y * w + x] == p:
				run.append(y * w + x)
				x += d.x * sgn
				y += d.y * sgn
		if run.size() >= k and (not exact or run.size() == k):
			for c in run:
				if not best.has(c):
					best.append(c)
	if best.size() > 0:
		outcome = p
		win_cells = best
	elif history.size() >= w * h:
		outcome = 3

## A cell-neighbour win test without playing: would `player` win by playing `move`?
func wins_with(move: int, player: int) -> bool:
	if not is_legal(move):
		return false
	var saved_turn := turn
	turn = player
	var c := play(move)
	var won := outcome == player
	undo()
	turn = saved_turn
	return c >= 0 and won
