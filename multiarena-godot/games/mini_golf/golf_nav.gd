class_name GolfNav
extends RefCounted
## Geodesic distance field from the cup (the computer player's route finder and the course validator's reachability test).

const CELL := 6.0
var w := 0
var h := 0
var dist := PackedFloat32Array()
var hole: GolfHole

static func walkable(hole: GolfHole, x: float, y: float, level: int) -> bool:
	var on_foot := hole.in_ramp(x, y)
	if not on_foot:
		for f in hole.footprints:
			if int(f["level"]) == level and GolfHole.in_poly(f["pts"], x, y):
				on_foot = true
				break
	if not on_foot:
		return false
	for wi in hole.walls_near(x, y):
		if hole.wlevel[wi] != level:
			continue
		if _seg_dist(x, y, hole.wax[wi], hole.way[wi], hole.wbx[wi], hole.wby[wi]) < GolfData.BALL_R * 0.95:
			return false
	for hz in hole.hazards:
		if int(hz["level"]) != level or not (hz["timed"] as Dictionary).is_empty():
			continue
		if GolfHole.in_shape(hz["shape"], x, y):
			var bridged := false
			for f in hole.footprints:
				if bool(f["bridge"]) and int(f["level"]) == level and GolfHole.in_poly(f["pts"], x, y):
					bridged = true
					break
			if not bridged:
				return false
	for m in hole.movers:
		if m["t"] == "bumper" and Vector2(x - float(m["x"]), y - float(m["y"])).length() < float(m["r"]) + GolfData.BALL_R:
			return false
		if m["t"] == "windmill" and Vector2(x - float(m["x"]), y - float(m["y"])).length() < 12.0 + GolfData.BALL_R:
			return false
	return true

static func _seg_dist(px: float, py: float, ax: float, ay: float, bx: float, by: float) -> float:
	var ex := bx - ax
	var ey := by - ay
	var l2 := ex * ex + ey * ey
	var t := 0.0 if l2 == 0.0 else clampf(((px - ax) * ex + (py - ay) * ey) / l2, 0.0, 1.0)
	return Vector2(px - (ax + ex * t), py - (ay + ey * t)).length()

# binary heap of (dist, node)
var _hd := PackedFloat32Array()
var _hn := PackedInt32Array()
func _push(d: float, n: int) -> void:
	_hd.append(d)
	_hn.append(n)
	var i := _hd.size() - 1
	while i > 0:
		var p := (i - 1) >> 1
		if _hd[p] <= _hd[i]:
			break
		var td := _hd[p]; _hd[p] = _hd[i]; _hd[i] = td
		var tn := _hn[p]; _hn[p] = _hn[i]; _hn[i] = tn
		i = p

func _pop() -> Vector2i:
	var top := Vector2i(0, _hn[0])
	top.x = int(_hd[0])
	var last_d: float = _hd[_hd.size() - 1]
	var last_n: int = _hn[_hn.size() - 1]
	_hd.resize(_hd.size() - 1)
	_hn.resize(_hn.size() - 1)
	if _hd.size() > 0:
		_hd[0] = last_d
		_hn[0] = last_n
		var i := 0
		while true:
			var l := 2 * i + 1
			var r := l + 1
			var m := i
			if l < _hd.size() and _hd[l] < _hd[m]:
				m = l
			if r < _hd.size() and _hd[r] < _hd[m]:
				m = r
			if m == i:
				break
			var td := _hd[m]; _hd[m] = _hd[i]; _hd[i] = td
			var tn := _hn[m]; _hn[m] = _hn[i]; _hn[i] = tn
			i = m
	return top

func _init(hl: GolfHole) -> void:
	hole = hl
	w = ceili(hl.width / CELL)
	h = ceili(hl.height / CELL)
	var total := w * h * 2
	dist.resize(total)
	dist.fill(INF)
	var ok := PackedByteArray()
	ok.resize(total)
	for l in 2:
		for cy in h:
			for cx in w:
				ok[l * w * h + cy * w + cx] = 1 if walkable(hl, (cx + 0.5) * CELL, (cy + 0.5) * CELL, l) else 0
	var hlv := hl.hole_level
	var sx := clampi(floori(hl.hole.x / CELL), 0, w - 1)
	var sy := clampi(floori(hl.hole.y / CELL), 0, h - 1)
	var s0 := hlv * w * h + sy * w + sx
	dist[s0] = 0.0
	ok[s0] = 1
	# directional links (ramps and launches) are stored reversed: links[to] = [[from, cost], ...]
	var links: Dictionary = {}
	for r in hl.ramps:
		var dir: Vector2 = r["dir"]
		for cy in range(floori(r["y"] / CELL), floori((r["y"] + r["h"]) / CELL) + 1):
			for cx in range(floori(r["x"] / CELL), floori((r["x"] + r["w"]) / CELL) + 1):
				if cx < 0 or cy < 0 or cx >= w or cy >= h:
					continue
				var px := (cx + 0.5) * CELL
				var py := (cy + 0.5) * CELL
				if px < r["x"] or px > r["x"] + r["w"] or py < r["y"] or py > r["y"] + r["h"]:
					continue
				var ln: float = absf(r["w"] * dir.x) + absf(r["h"] * dir.y)
				var prog: float = ((px - (r["x"] + r["w"] / 2.0)) * dir.x + (py - (r["y"] + r["h"] / 2.0)) * dir.y) / ln + 0.5
				var n0 := cy * w + cx
				var n1 := w * h + cy * w + cx
				if float(r["rise"]) > 0.0:
					if ok[n1] == 0:
						ok[n1] = 1
					if prog > 0.5:
						_add_link(links, n0, n1, 1.0)
					_add_link(links, n1, n0, 1.0)
				if float(r["launch"]) > 0.0 and prog > 0.5:
					var d := 50.0
					while d <= 230.0:
						var lx := px + dir.x * d
						var ly := py + dir.y * d
						var lcx := floori(lx / CELL)
						var lcy := floori(ly / CELL)
						if lcx >= 0 and lcy >= 0 and lcx < w and lcy < h:
							for lv in [1, 0]:
								var tn: int = lv * w * h + lcy * w + lcx
								if ok[tn] != 0:
									_add_link(links, n0, tn, d * 1.1 + 12.0)
									break
						d += 12.0
	_push(0.0, s0)
	var dirs := [Vector3i(1, 0, 10), Vector3i(-1, 0, 10), Vector3i(0, 1, 10), Vector3i(0, -1, 10), Vector3i(1, 1, 14), Vector3i(1, -1, 14), Vector3i(-1, 1, 14), Vector3i(-1, -1, 14)]
	while _hd.size() > 0:
		var top_d: float = _hd[0]
		var n: int = _hn[0]
		_pop()
		if top_d > dist[n] + 1e-3:
			continue
		var l := n / (w * h)
		var rem := n % (w * h)
		var cy := rem / w
		var cx := rem % w
		for dd: Vector3i in dirs:
			var nx := cx + dd.x
			var ny := cy + dd.y
			if nx < 0 or ny < 0 or nx >= w or ny >= h:
				continue
			var m := l * w * h + ny * w + nx
			if ok[m] == 0:
				continue
			if dd.x != 0 and dd.y != 0 and (ok[l * w * h + cy * w + cx + dd.x] == 0 or ok[l * w * h + (cy + dd.y) * w + cx] == 0):
				continue
			var nd := top_d + dd.z * 0.1 * CELL
			if nd < dist[m]:
				dist[m] = nd
				_push(nd, m)
		for lk: Array in links.get(n, []):
			var from: int = lk[0]
			var nd2 := top_d + float(lk[1])
			if nd2 < dist[from]:
				dist[from] = nd2
				_push(nd2, from)

static func _add_link(links: Dictionary, from: int, to: int, cost: float) -> void:
	if not links.has(to):
		links[to] = []
	(links[to] as Array).append([from, cost])

## Geodesic distance to the cup from a point (INF when the spot is cut off).
func dist_at(x: float, y: float, level: int) -> float:
	var cx := floori(x / CELL)
	var cy := floori(y / CELL)
	var best := INF
	for dy in range(-2, 3):
		for dx in range(-2, 3):
			var nx := cx + dx
			var ny := cy + dy
			if nx < 0 or ny < 0 or nx >= w or ny >= h:
				continue
			var d := dist[level * w * h + ny * w + nx]
			if d < INF:
				best = minf(best, d + Vector2(dx * CELL, dy * CELL).length() * 0.9)
	return best

## The point `ahead` units further along the shortest route to the cup.
func waypoint(x: float, y: float, level: int, ahead: float) -> Vector2:
	var cx := clampi(floori(x / CELL), 0, w - 1)
	var cy := clampi(floori(y / CELL), 0, h - 1)
	var travelled := 0.0
	for _i in 80:
		if travelled >= ahead:
			break
		var best := dist[level * w * h + cy * w + cx]
		var bx := cx
		var by := cy
		for dy in range(-1, 2):
			for dx in range(-1, 2):
				var nx := cx + dx
				var ny := cy + dy
				if nx < 0 or ny < 0 or nx >= w or ny >= h:
					continue
				var d := dist[level * w * h + ny * w + nx]
				if d < best:
					best = d
					bx = nx
					by = ny
		if bx == cx and by == cy:
			break
		travelled += Vector2(bx - cx, by - cy).length() * CELL
		cx = bx
		cy = by
	return Vector2((cx + 0.5) * CELL, (cy + 0.5) * CELL)
