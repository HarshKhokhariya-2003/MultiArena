class_name GolfHole
extends RefCounted
## One parsed hole with a wall list and a spatial grid for fast collision queries.

const CELL := 24.0

var id := ""
var course := ""
var number := 1
var hole_name := ""
var par := 3
var difficulty := 1
var width := 300.0
var height := 600.0
var start := Vector2.ZERO
var hole := Vector2.ZERO
var hole_level := 0
var footprints: Array[Dictionary] = []
var regions: Array[Dictionary] = []
var slopes: Array[Dictionary] = []
var ramps: Array[Dictionary] = []
var hazards: Array[Dictionary] = []
var movers: Array[Dictionary] = []
var decor: Array = []
var max_strokes := 8
var penalty := 1
var raw: Dictionary

# walls (static): parallel arrays
var wax := PackedFloat32Array()
var way := PackedFloat32Array()
var wbx := PackedFloat32Array()
var wby := PackedFloat32Array()
var wlevel := PackedInt32Array()
var wheight := PackedFloat32Array()
var wbounce := PackedFloat32Array()
var grid: Dictionary = {}
var gw := 0
var gh := 0
var nav: GolfNav = null

func _init(d: Dictionary) -> void:
	raw = d
	id = str(d["id"])
	course = str(d["course"])
	number = int(d["number"])
	hole_name = str(d["name"])
	par = int(d["par"])
	difficulty = int(d["difficulty"])
	width = float(d["width"])
	height = float(d["height"])
	start = _pt(d["start"])
	hole = _pt(d["hole"])
	hole_level = int(d.get("holeLevel", 0))
	max_strokes = int(d["maxStrokes"])
	penalty = int(d["penalty"])
	decor = d.get("decor", [])
	for f: Dictionary in d["footprints"]:
		footprints.append({"pts": _pts(f["pts"]), "walled": bool(f.get("walled", true)), "level": int(f.get("level", 0)), "bridge": bool(f.get("bridge", false))})
	for r: Dictionary in d.get("regions", []):
		regions.append({"shape": _shape(r["shape"]), "surface": str(r["surface"]), "level": int(r.get("level", 0))})
	for s: Dictionary in d.get("slopes", []):
		slopes.append({"shape": _shape(s["shape"]), "ax": float(s["ax"]), "ay": float(s["ay"]), "level": int(s.get("level", 0))})
	for r: Dictionary in d.get("ramps", []):
		var dir := _pt(r["dir"])
		ramps.append({"x": float(r["x"]), "y": float(r["y"]), "w": float(r["w"]), "h": float(r["h"]), "dir": dir, "rise": float(r.get("rise", 0.0)), "launch": float(r.get("launch", 0.0))})
	for hz: Dictionary in d.get("hazards", []):
		var timed: Dictionary = hz.get("timed", {})
		hazards.append({"shape": _shape(hz["shape"]), "level": int(hz.get("level", 0)), "timed": timed})
	for m: Dictionary in d.get("movers", []):
		movers.append(m)
	_build_walls(d.get("walls", []))

static func _pt(p: Dictionary) -> Vector2:
	return Vector2(float(p["x"]), float(p["y"]))

static func _pts(a: Array) -> PackedVector2Array:
	var out := PackedVector2Array()
	for p: Dictionary in a:
		out.append(_pt(p))
	return out

static func _shape(s: Dictionary) -> Dictionary:
	var t := str(s["t"])
	if t == "rect":
		return {"t": "rect", "x": float(s["x"]), "y": float(s["y"]), "w": float(s["w"]), "h": float(s["h"])}
	if t == "circle":
		return {"t": "circle", "x": float(s["x"]), "y": float(s["y"]), "r": float(s["r"])}
	return {"t": "poly", "pts": _pts(s["pts"])}

static func in_poly(pts: PackedVector2Array, x: float, y: float) -> bool:
	var c := false
	var n := pts.size()
	var j := n - 1
	for i in n:
		var a := pts[i]
		var b := pts[j]
		if (a.y > y) != (b.y > y) and x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x:
			c = not c
		j = i
	return c

static func in_shape(s: Dictionary, x: float, y: float) -> bool:
	var t: String = s["t"]
	if t == "rect":
		return x >= s["x"] and x <= s["x"] + s["w"] and y >= s["y"] and y <= s["y"] + s["h"]
	if t == "circle":
		var dx: float = x - s["x"]
		var dy: float = y - s["y"]
		return dx * dx + dy * dy <= s["r"] * s["r"]
	return in_poly(s["pts"], x, y)

func in_ramp(x: float, y: float) -> bool:
	for r in ramps:
		if x >= r["x"] and x <= r["x"] + r["w"] and y >= r["y"] and y <= r["y"] + r["h"]:
			return true
	return false

func _add_wall(ax: float, ay: float, bx: float, by: float, level: int, h: float, bounce: float) -> void:
	wax.append(ax)
	way.append(ay)
	wbx.append(bx)
	wby.append(by)
	wlevel.append(level)
	wheight.append(h)
	wbounce.append(bounce)

func _build_walls(extra: Array) -> void:
	for w: Dictionary in extra:
		_add_wall(float(w["a"]["x"]), float(w["a"]["y"]), float(w["b"]["x"]), float(w["b"]["y"]), int(w.get("level", 0)), float(w.get("height", GolfData.WALL_HEIGHT)), float(w.get("bounce", -1.0)))
	for f in footprints:
		if not f["walled"]:
			continue
		var level: int = f["level"]
		var pts: PackedVector2Array = f["pts"]
		for i in pts.size():
			var a := pts[i]
			var b := pts[(i + 1) % pts.size()]
			var len := a.distance_to(b)
			if len < 1e-6:
				continue
			var nx := -(b.y - a.y) / len
			var ny := (b.x - a.x) / len
			var n := maxi(1, ceili(len / 4.0))
			var run_start := -1
			for k in n + 1:
				var covered := true
				if k < n:
					var mx := a.x + (b.x - a.x) * (k + 0.5) / n
					var my := a.y + (b.y - a.y) * (k + 0.5) / n
					var o1 := in_poly(pts, mx + nx * 1.5, my + ny * 1.5)
					var sx := -nx if o1 else nx
					var sy := -ny if o1 else ny
					var px := mx + sx * 1.5
					var py := my + sy * 1.5
					covered = false
					for g in footprints:
						if g != f and int(g["level"]) == level and in_poly(g["pts"], px, py):
							covered = true
							break
					if not covered:
						for r in ramps:
							if px >= r["x"] and px <= r["x"] + r["w"] and py >= r["y"] and py <= r["y"] + r["h"]:
								covered = true
								break
				if covered:
					if run_start >= 0:
						_add_wall(a.x + (b.x - a.x) * run_start / n, a.y + (b.y - a.y) * run_start / n, a.x + (b.x - a.x) * k / n, a.y + (b.y - a.y) * k / n, level, GolfData.WALL_HEIGHT, -1.0)
						run_start = -1
				elif run_start < 0:
					run_start = k
	for m in movers:
		if m["t"] == "block":
			var x: float = m["x"]
			var y: float = m["y"]
			var w: float = m["w"]
			var h: float = m["h"]
			var c := [Vector2(x, y), Vector2(x + w, y), Vector2(x + w, y + h), Vector2(x, y + h)]
			for i in 4:
				var p: Vector2 = c[i]
				var q: Vector2 = c[(i + 1) % 4]
				_add_wall(p.x, p.y, q.x, q.y, 0, 30.0, -1.0)
	gw = ceili(width / CELL) + 1
	gh = ceili(height / CELL) + 1
	for i in wax.size():
		var x0 := minf(wax[i], wbx[i]) - GolfData.BALL_R - 8.0
		var x1 := maxf(wax[i], wbx[i]) + GolfData.BALL_R + 8.0
		var y0 := minf(way[i], wby[i]) - GolfData.BALL_R - 8.0
		var y1 := maxf(way[i], wby[i]) + GolfData.BALL_R + 8.0
		for cy in range(maxi(0, floori(y0 / CELL)), mini(gh - 1, floori(y1 / CELL)) + 1):
			for cx in range(maxi(0, floori(x0 / CELL)), mini(gw - 1, floori(x1 / CELL)) + 1):
				var key := cy * gw + cx
				if not grid.has(key):
					grid[key] = PackedInt32Array()
				var arr: PackedInt32Array = grid[key]
				arr.append(i)
				grid[key] = arr

static var _EMPTY := PackedInt32Array()
func walls_near(x: float, y: float) -> PackedInt32Array:
	var cx := floori(x / CELL)
	var cy := floori(y / CELL)
	if cx < 0 or cy < 0 or cx >= gw or cy >= gh:
		return _EMPTY
	return grid.get(cy * gw + cx, _EMPTY)

func nav_field() -> GolfNav:
	if nav == null:
		nav = GolfNav.new(self)
	return nav
