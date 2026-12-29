class_name DotsBoard
extends RefCounted
## Dots and Boxes rules. A board of n x n boxes has (n+1) x (n+1) dots and 2 n (n+1) edges, kept in one bit mask.
## Horizontal edge (r, c): between dots (r, c) and (r, c+1), index r*n + c. Vertical edge (r, c): between dots (r, c) and (r+1, c), index n(n+1) + r(n+1) + c.
## Completing a box claims it and gives the same player another move.

var n := 4
var edges := 0
var owner: Array[int] = []
var scores: Array[int] = [0, 0]
var current := 0
var last_edge := -1

func _init(size: int = 4) -> void:
	n = size
	owner.resize(n * n)
	owner.fill(-1)

func edge_total() -> int:
	return 2 * n * (n + 1)

func h_idx(r: int, c: int) -> int:
	return r * n + c

func v_idx(r: int, c: int) -> int:
	return n * (n + 1) + r * (n + 1) + c

func is_h(e: int) -> bool:
	return e < n * (n + 1)

## Dots (row, col) joined by an edge.
func edge_dots(e: int) -> Array[Vector2i]:
	if is_h(e):
		var r := e / n
		var c := e % n
		return [Vector2i(c, r), Vector2i(c + 1, r)]
	var k := e - n * (n + 1)
	var r2 := k / (n + 1)
	var c2 := k % (n + 1)
	return [Vector2i(c2, r2), Vector2i(c2, r2 + 1)]

func box_edges(b: int) -> Array[int]:
	var r := b / n
	var c := b % n
	return [h_idx(r, c), h_idx(r + 1, c), v_idx(r, c), v_idx(r, c + 1)]

func edge_boxes(e: int) -> Array[int]:
	var out: Array[int] = []
	if is_h(e):
		var r := e / n
		var c := e % n
		if r > 0:
			out.append((r - 1) * n + c)
		if r < n:
			out.append(r * n + c)
	else:
		var k := e - n * (n + 1)
		var r2 := k / (n + 1)
		var c2 := k % (n + 1)
		if c2 > 0:
			out.append(r2 * n + c2 - 1)
		if c2 < n:
			out.append(r2 * n + c2)
	return out

func has(e: int) -> bool:
	return (edges >> e) & 1 == 1

func sides(b: int) -> int:
	var k := 0
	for e in box_edges(b):
		if has(e):
			k += 1
	return k

func is_full() -> bool:
	return edges == (1 << edge_total()) - 1

func free_edges() -> Array[int]:
	var out: Array[int] = []
	for e in edge_total():
		if not has(e):
			out.append(e)
	return out

func boxes_left() -> int:
	return n * n - scores[0] - scores[1]

## Boxes this edge would complete (without playing it).
func would_claim(e: int) -> Array[int]:
	var out: Array[int] = []
	for b in edge_boxes(e):
		if owner[b] < 0 and sides(b) == 3:
			out.append(b)
	return out

## Plays an edge for the current player. Returns the boxes claimed; the turn passes only when none were.
func play(e: int) -> Array[int]:
	var claimed := would_claim(e)
	edges |= 1 << e
	last_edge = e
	for b in claimed:
		owner[b] = current
		scores[current] += 1
	if claimed.is_empty():
		current = 1 - current
	return claimed

func clone() -> DotsBoard:
	var b := DotsBoard.new(n)
	b.edges = edges
	b.owner = owner.duplicate()
	b.scores = scores.duplicate()
	b.current = current
	b.last_edge = last_edge
	return b

## 0 or 1 for the winner, -1 for a draw (only meaningful when the board is full).
func winner() -> int:
	if scores[0] == scores[1]:
		return -1
	return 0 if scores[0] > scores[1] else 1
