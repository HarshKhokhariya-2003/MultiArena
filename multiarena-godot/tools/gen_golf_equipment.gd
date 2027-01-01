extends SceneTree
## Dev tool: draws each Mini Golf ball and putter with the same shapes/colours the game uses (see mini_golf_game.gd _paint_ball /
## _paint_putter) onto transparent 128x128 PNGs for the setup screen. Run windowed: godot --path . --script tools/gen_golf_equipment.gd
const OUT := "res://assets/sprites/golf2/previews/"

class Painter extends Control:
	var kind := "ball"
	var d: Dictionary = {}
	var tex: Texture2D
	func _draw() -> void:
		var ctr := Vector2(64, 64)
		if kind == "ball":
			var r := 44.0
			var col := Color(str(d["color"]))
			var acc := Color(str(d["accent"]))
			draw_circle(ctr + Vector2(3, 7), r * 0.95, Color(0, 0, 0, 0.22))
			var dsz := 64.0 * (r * 2.0 / 48.0)
			draw_texture_rect_region(tex, Rect2(ctr - Vector2(dsz, dsz) * 0.5, Vector2(dsz, dsz)), Rect2(0, 0, 64, 64), col)
			match str(d["pattern"]):
				"stripe":
					draw_line(ctr + Vector2(-r * 0.8, 0), ctr + Vector2(r * 0.8, 0), acc, r * 0.5)
				"dots":
					for q in [Vector2(-0.4, -0.3), Vector2(0.4, -0.1), Vector2(0.0, 0.45)]:
						draw_circle(ctr + q * r, r * 0.17, acc)
				"ring":
					draw_arc(ctr, r * 0.6, 0.0, TAU, 28, acc, r * 0.22)
				"half":
					draw_arc(ctr, r * 0.5, 0.0, PI, 20, acc, r)
				"star":
					draw_circle(ctr, r * 0.32, acc)
			draw_circle(ctr + Vector2(-r * 0.3, -r * 0.35), r * 0.2, Color(1, 1, 1, 0.5))
		else:
			# same geometry as _paint_putter, scaled up, head at lower right and the shaft rising to the upper left
			var back := Vector2(-0.62, -0.78).normalized()
			var head := Vector2(92, 104)
			var perp := Vector2(-back.y, back.x)
			var k := 1.5
			var shaft_end := head + back * 52.0 * k * 1.2 + perp * 6.0 * k
			draw_line(head, shaft_end, Color(str(d["shaft"])), 2.2 * k * 1.6)
			draw_line(head + back * 38.0 * k * 1.2 + perp * 4.4 * k, shaft_end, Color(str(d["grip"])), 3.4 * k * 1.6)
			var hs := PackedVector2Array([head + perp * 9.0 * k - back * k, head - perp * 9.0 * k - back * k, head - perp * 9.0 * k + back * 4.0 * k, head + perp * 9.0 * k + back * 4.0 * k])
			draw_colored_polygon(hs, Color(str(d["head"])))
			draw_line(head + perp * 8.0 * k, head - perp * 8.0 * k, Color(str(d["trim"])), 1.2 * k * 1.4)

func _initialize() -> void:
	_run()

func _run() -> void:
	await process_frame
	var roll: Texture2D = load("res://assets/sprites/golf2/ball/ball_roll_24.png")
	var putters: Array = load("res://games/mini_golf/mini_golf_game.gd").PUTTERS
	var jobs: Array = []
	for b in GolfData.BALLS:
		jobs.append(["ball", "ball_%s" % b["id"], b])
	for p in putters:
		jobs.append(["putter", "putter_%s" % p["id"], p])
	for j in jobs:
		var vp := SubViewport.new()
		vp.size = Vector2i(128, 128)
		vp.transparent_bg = true
		vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS
		root.add_child(vp)
		var pr := Painter.new()
		pr.kind = j[0]
		pr.d = j[2]
		pr.tex = roll
		pr.size = Vector2(128, 128)
		vp.add_child(pr)
		for _i in 4:
			await process_frame
		vp.get_texture().get_image().save_png(OUT + str(j[1]) + ".png")
		vp.queue_free()
		await process_frame
	print("saved ", jobs.size())
	quit()
