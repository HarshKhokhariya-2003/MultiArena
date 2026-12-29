class_name BarrierBoard
extends RefCounted
## Barrier Battle rules. An n x n grid of cells; each player has a pawn and a stock of barriers.
## Player 0 starts at the bottom and races to row 0, player 1 starts at the top and races to the last row.
## A barrier is two cells long and sits on a groove. The barrier at anchor (c, r) is centred on the grid corner between
## cells (c, r), (c+1, r), (c, r+1), (c+1, r+1): horizontal ones block movement between rows r and r+1 in columns c and c+1,
## vertical ones block movement between columns c and c+1 in rows r and r+1. Barriers may never seal a pawn in completely.

var n := 9
var pos: Array[Vector2i] = []
var walls_left: Array[int] = [10, 10]
var hw: Array[bool] = []
var vw: Array[bool] = []
var turn := 0
var plies := 0

func _init(size: int = 9, walls: int = 10) -> void:
	n = size
	hw.resize(n * n)
	vw.resize(n * n)
	hw.fill(false)
	vw.fill(false)
	pos = [Vector2i(n / 2, n - 1), Vector2i(n / 2, 0)]
	walls_left = [walls, walls]

func clone() -> BarrierBoard:
	var b := BarrierBoard.new(n, 0)
	b.pos = pos.duplicate()
	b.walls_left = walls_left.duplicate()
	b.hw = hw.duplicate()
	b.vw = vw.duplicate()
	b.turn = turn
	b.plies = plies
	return b

func goal_row(p: int) -> int:
	return 0 if p == 0 else n - 1

func winner() -> int:
	for p in 2:
		if pos[p].y == goal_row(p):
			return p
	return -1

func has_h(c: int, r: int) -> bool:
	return c >= 0 and r >= 0 and c <= n - 2 and r <= n - 2 and hw[r * n + c]

func has_v(c: int, r: int) -> bool:
	return c >= 0 and r >= 0 and c <= n - 2 and r <= n - 2 and vw[r * n + c]

func inside(x: int, y: int) -> bool:
	return x >= 0 and y >= 0 and x < n and y < n

## True when a barrier stands between the cell (x, y) and its neighbour (x + dx, y + dy).
func blocked(x: int, y: int, dx: int, dy: int) -> bool:
	if dy != 0:
		var r := mini(y, y + dy)
		return has_h(x - 1, r) or has_h(x, r)
	var c := mini(x, x + dx)
	return has_v(c, y - 1) or has_v(c, y)

const DIRS: Array[Vector2i] = [Vector2i(0, -1), Vector2i(0, 1), Vector2i(-1, 0), Vector2i(1, 0)]

## Cells player p may step to: one step, or a jump over an adjacent pawn (sideways if the jump is blocked).
func moves(p: int) -> Array[Vector2i]:
	var out: Array[Vector2i] = []
	var me := pos[p]
	var op := pos[1 - p]
	for d in DIRS:
		var nb := me + d
		if not inside(nb.x, nb.y) or blocked(me.x, me.y, d.x, d.y):
			continue
		if nb != op:
			out.append(nb)
			continue
		var far := nb + d
		if inside(far.x, far.y) and not blocked(nb.x, nb.y, d.x, d.y):
			out.append(far)
		else:
			for s in [Vector2i(d.y, d.x), Vector2i(-d.y, -d.x)]:
				var t: Vector2i = nb + s
				if inside(t.x, t.y) and not blocked(nb.x, nb.y, s.x, s.y):
					out.append(t)
	return out

## Shortest walk (ignoring pawns) from the pawn of p to its goal row; -1 when walled off.
func dist(p: int) -> int:
	return dist_from(pos[p], goal_row(p))

func dist_from(start: Vector2i, goal: int) -> int:
	if start.y == goal:
		return 0
	var seen := PackedInt32Array()
	seen.resize(n * n)
	seen.fill(-1)
	seen[start.y * n + start.x] = 0
	var q: Array[Vector2i] = [start]
	var head := 0
	while head < q.size():
		var c := q[head]
		head += 1
		var dc := seen[c.y * n + c.x]
		for d in DIRS:
			var nb := c + d
			if not inside(nb.x, nb.y) or seen[nb.y * n + nb.x] >= 0 or blocked(c.x, c.y, d.x, d.y):
				continue
			seen[nb.y * n + nb.x] = dc + 1
			if nb.y == goal:
				return dc + 1
			q.append(nb)
	return -1

## The cells of one shortest walk for p, from its pawn to the goal row (inclusive).
func path(p: int) -> Array[Vector2i]:
	var start := pos[p]
	var goal := goal_row(p)
	var prev := {}
	prev[start] = start
	var q: Array[Vector2i] = [start]
	var head := 0
	var end := Vector2i(-1, -1)
	if start.y == goal:
		return [start]
	while head < q.size() and end.x < 0:
		var c := q[head]
		head += 1
		for d in DIRS:
			var nb := c + d
			if not inside(nb.x, nb.y) or prev.has(nb) or blocked(c.x, c.y, d.x, d.y):
				continue
			prev[nb] = c
			if nb.y == goal:
				end = nb
				break
			q.append(nb)
	var out: Array[Vector2i] = []
	if end.x < 0:
		return out
	var cur := end
	while cur != start:
		out.push_front(cur)
		cur = prev[cur]
	out.push_front(start)
	return out

func can_wall(p: int, horiz: bool, c: int, r: int) -> bool:
	if walls_left[p] <= 0 or c < 0 or r < 0 or c > n - 2 or r > n - 2:
		return false
	if horiz:
		if has_h(c, r) or has_h(c - 1, r) or has_h(c + 1, r) or has_v(c, r):
			return false
	else:
		if has_v(c, r) or has_v(c, r - 1) or has_v(c, r + 1) or has_h(c, r):
			return false
	put_wall(horiz, c, r, true)
	var ok := dist(0) >= 0 and dist(1) >= 0
	put_wall(horiz, c, r, false)
	return ok

func put_wall(horiz: bool, c: int, r: int, v: bool) -> void:
	if horiz:
		hw[r * n + c] = v
	else:
		vw[r * n + c] = v

## Action: {"t": "m", "to": Vector2i} or {"t": "w", "h": bool, "c": int, "r": int}. Returns false (and changes nothing) if illegal.
func apply(a: Dictionary) -> bool:
	if winner() >= 0:
		return false
	if a["t"] == "m":
		if not moves(turn).has(a["to"]):
			return false
		pos[turn] = a["to"]
	else:
		if not can_wall(turn, a["h"], a["c"], a["r"]):
			return false
		put_wall(a["h"], a["c"], a["r"], true)
		walls_left[turn] -= 1
	turn = 1 - turn
	plies += 1
	return true
