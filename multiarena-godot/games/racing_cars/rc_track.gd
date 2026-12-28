class_name RacingTrack
extends RefCounted
## Dense, uniformly spaced description of a track shared by physics, AI, drawing and checks. Ported from TrackGeometry.ts.

class Near:
	var index := 0
	var lateral := 0.0
	var s := 0.0
	var distance := 0.0

var def: Dictionary
var n := 0
var ds := 1.0
var length := 1.0
var xs := PackedFloat32Array()
var ys := PackedFloat32Array()
var tx := PackedFloat32Array()
var ty := PackedFloat32Array()
var hw := PackedFloat32Array()
var curv := PackedFloat32Array()
var surf := PackedByteArray()
var line_off := PackedFloat32Array()
var bounds := Rect2()
var checkpoints := PackedInt32Array()

static func wrap_angle(a: float) -> float:
	return atan2(sin(a), cos(a))

func _init(d: Dictionary) -> void:
	def = d
	var poly := _build_centreline()
	length = poly["length"]
	n = maxi(8, roundi(length / RacingData.SAMPLE_SPACING))
	ds = length / float(n)
	_resample(poly)
	tx.resize(n); ty.resize(n); curv.resize(n)
	for i in n:
		var a := (i + n - 1) % n
		var b := (i + 1) % n
		var dx := xs[b] - xs[a]
		var dy := ys[b] - ys[a]
		var m := maxf(sqrt(dx * dx + dy * dy), 0.0001)
		tx[i] = dx / m
		ty[i] = dy / m
	for i in n:
		var a2 := (i + n - 1) % n
		var b2 := (i + 1) % n
		curv[i] = wrap_angle(atan2(ty[b2], tx[b2]) - atan2(ty[a2], tx[a2])) / (2.0 * ds)
	_smooth(curv, 3)
	surf.resize(n)
	for z: Array in def["zones"]:
		var k := RacingData.SURFACE_ORDER.find(str(z[2]))
		var lo := roundi(float(z[0]) * n)
		var hi := roundi(float(z[1]) * n)
		for i in range(lo, hi):
			surf[i % n] = k
	line_off.resize(n)
	_compute_racing_line()
	var mn := Vector2(INF, INF)
	var mx := Vector2(-INF, -INF)
	var pad := RacingData.RUNOFF + 20.0
	for i in n:
		var r := hw[i] + pad
		mn = Vector2(minf(mn.x, xs[i] - r), minf(mn.y, ys[i] - r))
		mx = Vector2(maxf(mx.x, xs[i] + r), maxf(mx.y, ys[i] + r))
	bounds = Rect2(mn, mx - mn)
	var cps := maxi(3, int(def["checkpoints"]))
	checkpoints.resize(cps)
	for k in cps:
		checkpoints[k] = (k * n) / cps

func _compute_racing_line() -> void:
	var w1 := roundi(60.0 / ds)
	var w2 := roundi(210.0 / ds)
	var a := curv.duplicate()
	var b := curv.duplicate()
	_smooth(a, w1)
	_smooth(b, w2)
	var k_ref := 1.0 / 95.0
	for i in n:
		var raw := hw[i] * (1.15 * (a[i] / k_ref) - 0.75 * (b[i] / k_ref))
		var lim := hw[i] * 0.58
		line_off[i] = clampf(raw, -lim, lim)
	_smooth(line_off, 4)

func surface_kind_at(index: int) -> String:
	return RacingData.SURFACE_ORDER[surf[posmod(index, n)]]

func point_at(i: int, lateral: float) -> Vector2:
	var k := posmod(i, n)
	return Vector2(xs[k] - ty[k] * lateral, ys[k] + tx[k] * lateral)

func heading_at(i: int) -> float:
	var k := posmod(i, n)
	return atan2(ty[k], tx[k])

## Closest centre-line position to p, searching near `hint` and falling back to a full scan when far.
func nearest(p: Vector2, hint: int, out: Near, window: int = 26) -> Near:
	var best := -1
	var bd := INF
	for k in range(window * 2 + 1):
		var i := posmod(hint - window + k, n)
		var dx := p.x - xs[i]
		var dy := p.y - ys[i]
		var d := dx * dx + dy * dy
		if d < bd:
			bd = d
			best = i
	var lim := hw[maxi(best, 0)] + RacingData.RUNOFF + 40.0
	if best < 0 or bd > lim * lim:
		bd = INF
		for i in n:
			var dx2 := p.x - xs[i]
			var dy2 := p.y - ys[i]
			var d2 := dx2 * dx2 + dy2 * dy2
			if d2 < bd:
				bd = d2
				best = i
	var i0 := best
	var j := (i0 + 1) % n
	var h := (i0 + n - 1) % n
	var bi := i0
	var bt := 0.0
	var bdist := sqrt(bd)
	for pair: Array in [[i0, j], [h, i0]]:
		var a: int = pair[0]
		var b: int = pair[1]
		var sx := xs[b] - xs[a]
		var sy := ys[b] - ys[a]
		var l2 := maxf(sx * sx + sy * sy, 0.000001)
		var t := clampf(((p.x - xs[a]) * sx + (p.y - ys[a]) * sy) / l2, 0.0, 1.0)
		var d3 := Vector2(p.x - (xs[a] + sx * t), p.y - (ys[a] + sy * t)).length()
		if d3 < bdist - 0.000000001:
			bdist = d3
			bi = a
			bt = t
	var k2 := (bi + 1) % n
	var cx := xs[bi] + (xs[k2] - xs[bi]) * bt
	var cy := ys[bi] + (ys[k2] - ys[bi]) * bt
	var ttx := tx[bi] + (tx[k2] - tx[bi]) * bt
	var tty := ty[bi] + (ty[k2] - ty[bi]) * bt
	var m := maxf(sqrt(ttx * ttx + tty * tty), 0.000001)
	out.lateral = (p.x - cx) * (-tty / m) + (p.y - cy) * (ttx / m)
	out.index = k2 if bt >= 0.5 else bi
	out.s = (bi + bt) * ds
	out.distance = bdist
	return out

static func _smooth(arr: PackedFloat32Array, radius: int) -> void:
	var cnt := arr.size()
	var r := maxi(1, radius)
	var copy := arr.duplicate()
	for i in cnt:
		var sum := 0.0
		for k in range(-r, r + 1):
			sum += copy[posmod(i + k, cnt)]
		arr[i] = sum / float(2 * r + 1)

func _build_centreline() -> Dictionary:
	var v: Array = def["v"]
	var m := v.size()
	var pts: Array[Vector3] = []   # x, y, half width
	var clamp_t: Array[float] = []
	var base_hw: float = def["hw"]
	for i in m:
		var p: Array = v[(i + m - 1) % m]
		var c: Array = v[i]
		var q: Array = v[(i + 1) % m]
		var a := Vector2(float(p[0]) - float(c[0]), float(p[1]) - float(c[1]))
		var b := Vector2(float(q[0]) - float(c[0]), float(q[1]) - float(c[1]))
		var la := a.length()
		var lb := b.length()
		var phi := acos(clampf(a.dot(b) / (la * lb), -1.0, 1.0))
		var t := float(c[2]) / tan(phi / 2.0) if phi > 0.01 and phi < PI - 0.01 else 0.0
		clamp_t.append(minf(t, minf(0.49 * la, 0.49 * lb)))
	for i in m:
		var p: Array = v[(i + m - 1) % m]
		var c: Array = v[i]
		var q: Array = v[(i + 1) % m]
		var hwv: float = float(c[3]) if c.size() > 3 else base_hw
		var ua := Vector2(float(p[0]) - float(c[0]), float(p[1]) - float(c[1]))
		var ub := Vector2(float(q[0]) - float(c[0]), float(q[1]) - float(c[1]))
		ua = ua.normalized()
		ub = ub.normalized()
		var t := clamp_t[i]
		var phi := acos(clampf(ua.dot(ub), -1.0, 1.0))
		var r := t * tan(phi / 2.0) if t > 0.0 else 0.0
		var cc := Vector2(float(c[0]), float(c[1]))
		var p1 := cc + ua * t
		var p2 := cc + ub * t
		if r < 1.0:
			pts.append(Vector3(cc.x, cc.y, hwv))
			continue
		var bis := ua + ub
		var bl := maxf(bis.length(), 0.0001)
		var dist := r / sin(phi / 2.0)
		var ctr := cc + bis / bl * dist
		var a0 := atan2(p1.y - ctr.y, p1.x - ctr.x)
		var sweep := wrap_angle(atan2(p2.y - ctr.y, p2.x - ctr.x) - a0)
		var steps := maxi(2, ceili(absf(sweep) * r / 4.0))
		for k in range(steps + 1):
			var ang := a0 + sweep * float(k) / float(steps)
			pts.append(Vector3(ctr.x + cos(ang) * r, ctr.y + sin(ang) * r, hwv))
	var cum: Array[float] = [0.0]
	for i in range(1, pts.size() + 1):
		var pa := pts[i - 1]
		var pb := pts[i % pts.size()]
		cum.append(cum[i - 1] + Vector2(pb.x - pa.x, pb.y - pa.y).length())
	var total: float = cum[pts.size()]
	var first := 1
	for i in range(1, pts.size()):
		if Vector2(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y).length() > 12.0:
			first = i
			break
	var pa2 := pts[first - 1]
	var pb2 := pts[first]
	var start_s: float = cum[first - 1] + Vector2(pb2.x - pa2.x, pb2.y - pa2.y).length() / 2.0
	return {"pts": pts, "cum": cum, "length": total, "start_s": start_s}

func _resample(poly: Dictionary) -> void:
	var pts: Array[Vector3] = poly["pts"]
	var cum: Array[float] = poly["cum"]
	var m := pts.size()
	xs.resize(n); ys.resize(n); hw.resize(n)
	var seg := 0
	for i in n:
		var d := fmod(float(poly["start_s"]) + float(i) * length / float(n), length)
		if d < cum[seg]:
			seg = 0
		while cum[seg + 1] < d and seg < m - 1:
			seg += 1
		var span := maxf(cum[seg + 1] - cum[seg], 0.000001)
		var t := clampf((d - cum[seg]) / span, 0.0, 1.0)
		var a := pts[seg]
		var b := pts[(seg + 1) % m]
		xs[i] = a.x + (b.x - a.x) * t
		ys[i] = a.y + (b.y - a.y) * t
		hw[i] = a.z + (b.z - a.z) * t
	_smooth(hw, 6)

## Speed plan along the racing line from curvature, with a backward pass for braking distance (RacingLine.ts).
func plan_speeds(lateral_limit: float, brake: float, top_speed: float) -> PackedFloat32Array:
	var v := PackedFloat32Array()
	v.resize(n)
	var kappa := PackedFloat32Array()
	kappa.resize(n)
	for i in n:
		var k := curv[i]
		var off := line_off[i]
		kappa[i] = absf(k) / maxf(0.35, 1.0 - off * k)
	for i in n:
		var kk := 0.0
		for w in range(-2, 5):
			kk = maxf(kk, kappa[posmod(i + w, n)])
		var grip: float = RacingData.SURFACES[RacingData.SURFACE_ORDER[surf[i]]]["grip"]
		var sp := top_speed if kk < 0.0001 else minf(top_speed, sqrt(lateral_limit * grip / kk))
		if grip < 1.0:
			sp = minf(sp, top_speed * (0.45 + 0.55 * grip))
		v[i] = sp
	for _pass in 3:
		for i in range(n - 1, -1, -1):
			var j := (i + 1) % n
			v[i] = minf(v[i], sqrt(v[j] * v[j] + 2.0 * brake * ds))
	return v
