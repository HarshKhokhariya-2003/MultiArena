class_name NavalAI
extends RefCounted
## The computer's gunnery. easy: random shots, finishes a ship only by luck of a lucky neighbour. medium: checkerboard hunting, then follows hits along the line.
## hard: counts every way the remaining ships can still lie on the board and fires at the likeliest cell.

const LEVELS: Array[String] = ["easy", "medium", "hard"]

static func level_for_difficulty(d: String) -> String:
	return d if LEVELS.has(d) else "medium"

static func _neighbours(b: NavalBoard, c: int) -> Array[int]:
	var x := c % b.size
	var y := c / b.size
	var out: Array[int] = []
	if x > 0:
		out.append(c - 1)
	if x < b.size - 1:
		out.append(c + 1)
	if y > 0:
		out.append(c - b.size)
	if y < b.size - 1:
		out.append(c + b.size)
	return out

## Cells that are HIT (not yet sunk).
static func _open_hits(b: NavalBoard) -> Array[int]:
	var out: Array[int] = []
	for c in b.shots.size():
		if b.shots[c] == NavalBoard.HIT:
			out.append(c)
	return out

static func choose(b: NavalBoard, level: String, rng: RandomNumberGenerator) -> int:
	var free := b.free_cells()
	if free.is_empty():
		return -1
	if level == "easy":
		return free[rng.randi() % free.size()]
	if level == "medium":
		var hits := _open_hits(b)
		if hits.size() > 0:
			var t := _target_medium(b, hits, rng)
			if t >= 0:
				return t
		var parity: Array[int] = []
		for c in free:
			if (c % b.size + c / b.size) % 2 == 0:
				parity.append(c)
		if parity.size() > 0:
			return parity[rng.randi() % parity.size()]
		return free[rng.randi() % free.size()]
	return _density_shot(b, rng)

static func _target_medium(b: NavalBoard, hits: Array[int], rng: RandomNumberGenerator) -> int:
	# two hits in a line: extend the line at either end
	for h in hits:
		for n in _neighbours(b, h):
			if b.shots[n] == NavalBoard.HIT:
				var d := n - h
				for end in [h - d, n + d]:
					if _valid_step(b, h, end, d) and b.shots[end] == NavalBoard.UNKNOWN:
						return end
	var pool: Array[int] = []
	for h in hits:
		for n in _neighbours(b, h):
			if b.shots[n] == NavalBoard.UNKNOWN:
				pool.append(n)
	if pool.is_empty():
		return -1
	return pool[rng.randi() % pool.size()]

static func _valid_step(b: NavalBoard, from: int, to: int, d: int) -> bool:
	if to < 0 or to >= b.size * b.size:
		return false
	if absi(d) == 1:
		return to / b.size == from / b.size
	return true

## Probability density: for every unsunk ship, every position that does not contradict what is known adds weight to its cells.
## Positions covering an open hit weigh much more, so the computer hunts down a damaged ship.
static func density(b: NavalBoard) -> Array[float]:
	var w: Array[float] = []
	w.resize(b.size * b.size)
	w.fill(0.0)
	var hit_cells := _open_hits(b)
	for i in b.ships.size():
		if b.is_sunk(i):
			continue
		var l := int(b.ships[i]["len"])
		for horiz in [true, false]:
			for y in b.size:
				for x in b.size:
					if horiz and x + l > b.size:
						continue
					if not horiz and y + l > b.size:
						continue
					var cells: Array[int] = []
					var ok := true
					var covers := 0
					for k in l:
						var c := b.cell(x + (k if horiz else 0), y + (0 if horiz else k))
						var s := b.shots[c]
						if s == NavalBoard.MISS or s == NavalBoard.SUNK:
							ok = false
							break
						if s == NavalBoard.HIT:
							covers += 1
						cells.append(c)
					if not ok:
						continue
					var weight := 1.0 + float(covers) * 40.0
					for c in cells:
						if b.shots[c] == NavalBoard.UNKNOWN:
							w[c] += weight
	return w

static func _density_shot(b: NavalBoard, rng: RandomNumberGenerator) -> int:
	var w := density(b)
	var best := -1.0
	var pool: Array[int] = []
	for c in b.free_cells():
		var v := w[c]
		# a light checkerboard preference breaks ties while hunting
		if _open_hits(b).is_empty() and (c % b.size + c / b.size) % 2 == 0:
			v *= 1.05
		if v > best + 0.0001:
			best = v
			pool = [c]
		elif absf(v - best) <= 0.0001:
			pool.append(c)
	if pool.is_empty():
		var f := b.free_cells()
		return f[rng.randi() % f.size()]
	return pool[rng.randi() % pool.size()]
