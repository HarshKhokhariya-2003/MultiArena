class_name PoolRack
extends RefCounted
## Racks: the 8-ball triangle and the 9-ball diamond. Also the foot-spot re-spot.

const ROW := PoolData.R * 1.7320508 + 0.06
const COL := PoolData.R + 0.03

static func _shuffle(arr: Array, rng: RandomNumberGenerator) -> Array:
	var a := arr.duplicate()
	for i in range(a.size() - 1, 0, -1):
		var j := rng.randi_range(0, i)
		var t = a[i]
		a[i] = a[j]
		a[j] = t
	return a

static func rack_eight(rng: RandomNumberGenerator) -> Array[PoolSim.Ball]:
	var solids := _shuffle([1, 2, 3, 4, 5, 6, 7], rng)
	var stripes := _shuffle([9, 10, 11, 12, 13, 14, 15], rng)
	var corner_solid := rng.randf() < 0.5
	var left: int = solids.pop_back() if corner_solid else stripes.pop_back()
	var right: int = stripes.pop_back() if corner_solid else solids.pop_back()
	var rest := _shuffle(solids + stripes, rng)
	var layout: Array = [[0], [0, 0], [0, 8, 0], [0, 0, 0, 0], [left, 0, 0, 0, right]]
	var k := 0
	var balls: Array[PoolSim.Ball] = [PoolSim.make_ball(0, PoolData.HEAD_X, PoolData.TW / 2.0)]
	for r in layout.size():
		var row: Array = layout[r]
		for c in row.size():
			var id: int = row[c]
			var ball_id: int = id
			if id == 0:
				ball_id = rest[k]
				k += 1
			balls.append(PoolSim.make_ball(ball_id, PoolData.FOOT_X + r * ROW, PoolData.TW / 2.0 + (c - (row.size() - 1) / 2.0) * 2.0 * COL))
	balls.sort_custom(func(a: PoolSim.Ball, b: PoolSim.Ball) -> bool: return a.id < b.id)
	return balls

static func rack_nine(rng: RandomNumberGenerator) -> Array[PoolSim.Ball]:
	var rest := _shuffle([2, 3, 4, 5, 6, 7, 8], rng)
	var layout: Array = [[1], [0, 0], [0, 9, 0], [0, 0], [0]]
	var k := 0
	var balls: Array[PoolSim.Ball] = [PoolSim.make_ball(0, PoolData.HEAD_X, PoolData.TW / 2.0)]
	for r in layout.size():
		var row: Array = layout[r]
		for c in row.size():
			var id: int = row[c]
			var ball_id: int = id
			if id == 0:
				ball_id = rest[k]
				k += 1
			balls.append(PoolSim.make_ball(ball_id, PoolData.FOOT_X + r * ROW, PoolData.TW / 2.0 + (c - (row.size() - 1) / 2.0) * 2.0 * COL))
	balls.sort_custom(func(a: PoolSim.Ball, b: PoolSim.Ball) -> bool: return a.id < b.id)
	return balls

static func make(ruleset: String, rng: RandomNumberGenerator) -> Array[PoolSim.Ball]:
	return rack_eight(rng) if ruleset == "eight" else rack_nine(rng)

## Put a ball back on the foot spot, or as close behind it as is free.
static func spot(balls: Array[PoolSim.Ball], id: int) -> void:
	var b := balls[id]
	for i in 60:
		var x := PoolData.FOOT_X + i * 2.0
		if x > PoolData.TL - PoolData.R:
			break
		if not PoolSim.overlaps(balls, x, PoolData.TW / 2.0, id, 0.5):
			b.live = true
			b.pocket = -1
			b.x = x
			b.y = PoolData.TW / 2.0
			b.stop()
			return
	for i in range(1, 120):
		var x2 := PoolData.FOOT_X - i * 2.0
		if not PoolSim.overlaps(balls, x2, PoolData.TW / 2.0, id, 0.5):
			b.live = true
			b.pocket = -1
			b.x = x2
			b.y = PoolData.TW / 2.0
			b.stop()
			return
