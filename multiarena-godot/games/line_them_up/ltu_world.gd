class_name LtuWorld
extends RefCounted
## Line Them Up rules. Players take turns placing one piece of any colour on an empty cell. A piece that completes a new
## line (a run of the minimum length or more in one colour, along a row, column or diagonal) scores one point for the
## player who placed it, once per line. Pieces never move. First to the goal wins; a full board is decided on points.

const DIRS := [Vector2i(1, 0), Vector2i(0, 1), Vector2i(1, 1), Vector2i(1, -1)]

var size := 6
var min_len := 3
var colors := 3
var diagonals := true
var goal := 5
var cells: Array = []
var current := 0
var score := [0, 0]
var lines_made := [0, 0]
var moves := 0
var over := false
var events: Array = []
var last_cell := -1
var rng := RandomNumberGenerator.new()

func _init(seed_: int = 1, board_size: int = 6, line_len: int = 3, color_count: int = 3, diag: bool = true, goal_points: int = 5, first: int = 0) -> void:
	rng.seed = seed_
	size = board_size
	min_len = line_len
	colors = color_count
	diagonals = diag
	goal = goal_points
	current = first
	cells.resize(size * size)
	cells.fill(-1)

func at(x: int, y: int) -> int:
	if x < 0 or y < 0 or x >= size or y >= size:
		return -2
	return int(cells[y * size + x])

func is_empty(i: int) -> bool:
	return i >= 0 and i < cells.size() and int(cells[i]) == -1

func empties() -> Array:
	var out: Array = []
	for i in cells.size():
		if int(cells[i]) == -1:
			out.append(i)
	return out

func full() -> bool:
	return empties().is_empty()

func _dirs() -> Array:
	return DIRS if diagonals else DIRS.slice(0, 2)

## Lines (each an array of cell indices) that placing `colour` on `cell` would newly complete.
func lines_for(cell: int, colour: int) -> Array:
	var out: Array = []
	if not is_empty(cell):
		return out
	var x := cell % size
	var y := cell / size
	for d in _dirs():
		var left: Array = []
		var right: Array = []
		var px: int = x - d.x
		var py: int = y - d.y
		while at(px, py) == colour:
			left.append(py * size + px)
			px -= d.x
			py -= d.y
		px = x + d.x
		py = y + d.y
		while at(px, py) == colour:
			right.append(py * size + px)
			px += d.x
			py += d.y
		if left.size() + right.size() + 1 >= min_len and left.size() < min_len and right.size() < min_len:
			var run: Array = left.duplicate()
			run.reverse()
			run.append(cell)
			run.append_array(right)
			out.append(run)
	return out

func place(cell: int, colour: int) -> Array:
	if over or not is_empty(cell) or colour < 0 or colour >= colors:
		return []
	var lines := lines_for(cell, colour)
	cells[cell] = colour
	moves += 1
	last_cell = cell
	var p := current
	score[p] = int(score[p]) + lines.size()
	lines_made[p] = int(lines_made[p]) + lines.size()
	events.append({"k": "place", "p": p, "cell": cell, "colour": colour, "lines": lines})
	if int(score[p]) >= goal or full():
		over = true
		events.append({"k": "over"})
	else:
		current = 1 - current
	return lines

func drain() -> Array:
	var e := events
	events = []
	return e

## 0, 1 or -1 (draw).
func winner() -> int:
	var a: int = score[0]
	var b: int = score[1]
	return -1 if a == b else (0 if a > b else 1)

## All cells where some colour would score.
func scoring_cells() -> Dictionary:
	var out := {}
	for i in empties():
		for c in colors:
			if not lines_for(i, c).is_empty():
				out[i] = true
				break
	return out

func best_gain(cell_list: Array) -> int:
	var best := 0
	for i in cell_list:
		if not is_empty(int(i)):
			continue
		for c in colors:
			best = maxi(best, lines_for(int(i), c).size())
	return best

func _near(cell: int) -> Array:
	var out := {}
	var x := cell % size
	var y := cell / size
	for d in _dirs():
		for k in range(-(min_len - 1), min_len):
			var nx: int = x + d.x * k
			var ny: int = y + d.y * k
			if nx >= 0 and ny >= 0 and nx < size and ny < size:
				out[ny * size + nx] = true
	return out.keys()

## The computer's move: [cell, colour].
func ai_move(level: String) -> Array:
	var prof: Dictionary = LtuConfig.AI[level]
	var empty := empties()
	if empty.is_empty():
		return []
	var base_scoring := scoring_cells()
	var best: Array = []
	var best_v := -1.0e9
	var scoring_exists := not base_scoring.is_empty()
	var any_gain := false
	var cand: Array = []
	for i in empty:
		for c in colors:
			var g := lines_for(i, c).size()
			if g > 0:
				any_gain = true
			cand.append([i, c, g])
	if rng.randf() < float(prof["random"]):
		var r: Array = cand[rng.randi_range(0, cand.size() - 1)]
		return [r[0], r[1]]
	if any_gain and rng.randf() > float(prof["take"]):
		any_gain = false
		cand = cand.filter(func(m: Array) -> bool: return int(m[2]) == 0)
		if cand.is_empty():
			return [empty[0], 0]
	var guard := float(prof["guard"])
	for m in cand:
		var cell: int = m[0]
		var col: int = m[1]
		var gain: int = m[2]
		var danger := 0.0
		var exposed := 0.0
		if guard > 0.0:
			var saved_cells := cells.duplicate()
			cells[cell] = col
			var watch: Array = base_scoring.keys()
			watch.append_array(_near(cell))
			var seen := {}
			for w in watch:
				if seen.has(w):
					continue
				seen[w] = true
				if not is_empty(int(w)):
					continue
				var bg := 0
				for c2 in colors:
					bg = maxi(bg, lines_for(int(w), c2).size())
				if bg > 0:
					exposed += 1.0
					danger = maxf(danger, float(bg))
			cells = saved_cells
		var v := float(gain) * 10.0 - guard * (danger * 9.0 + exposed * 1.0)
		v += rng.randf() * 0.5
		if v > best_v:
			best_v = v
			best = [cell, col]
	return best
