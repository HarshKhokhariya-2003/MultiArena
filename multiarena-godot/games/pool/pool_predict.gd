class_name PoolPredict
extends RefCounted
## The aim guide comes from the real physics: the same simulator, spin and cloth, run only until a short time after first contact.

class Prediction:
	var cue_path: Array[Vector2] = []
	var contact := Vector2.INF
	var hit_ball := -1
	var object_path: Array[Vector2] = []
	var cue_after: Array[Vector2] = []
	var cushion := Vector2.INF

static func predict(balls: Array[PoolSim.Ball], angle: float, power: float, sx: float, sy: float, aid: String) -> Prediction:
	var out := Prediction.new()
	if aid == "off":
		return out
	var sim := PoolSim.new(balls)
	sim.emit = true
	sim.strike(angle, power, sx, sy)
	sim.events.clear()
	var cue := sim.cue()
	out.cue_path.append(Vector2(cue.x, cue.y))
	var hit := -1
	for i in 240 * 8:
		if not sim.is_moving():
			break
		sim.advance(PoolData.DT)
		if i % 2 == 0:
			out.cue_path.append(Vector2(cue.x, cue.y))
		if sim.record.first_contact >= 0:
			hit = sim.record.first_contact
			break
		var cushion := false
		for e in sim.events:
			if e["type"] == "cushion" and int(e["id"]) == 0:
				cushion = true
		if cushion:
			out.cushion = Vector2(cue.x, cue.y)
			break
		if not cue.live:
			break
	if hit < 0:
		return out
	out.contact = Vector2(cue.x, cue.y)
	out.hit_ball = hit
	out.cue_path.append(out.contact)
	if aid == "short":
		return out
	var obj := sim.balls[hit]
	out.object_path.append(Vector2(obj.x, obj.y))
	out.cue_after.append(Vector2(cue.x, cue.y))
	var horizon := 0.9 if aid == "full" else 0.35
	var steps := int(horizon * 240.0)
	var obj_stopped := false
	for i in steps:
		sim.advance(PoolData.DT)
		if i % 3 == 0:
			if obj.live and not obj_stopped:
				out.object_path.append(Vector2(obj.x, obj.y))
			if aid == "full" or i < steps / 2:
				if cue.live:
					out.cue_after.append(Vector2(cue.x, cue.y))
		if Vector2(obj.vx, obj.vy).length() < 20.0:
			obj_stopped = true
		if aid == "standard" and Vector2(cue.vx, cue.vy).length() < 20.0 and obj_stopped:
			break
	return out
