extends SceneTree
## Dev helper: contact sheet of every Memory Match face (godot --path . --script tools/shot_mm_faces.gd -- <outdir>).
class Sheet extends Control:
	var coll := "animals"
	func _draw() -> void:
		draw_rect(Rect2(Vector2.ZERO, size), Color("F5EFE0"))
		for i in MmFaces.face_count(coll):
			var cx := 100.0 + (i % 6) * 190.0
			var cy := 100.0 + (i / 6) * 190.0
			draw_set_transform_matrix(Transform2D(0.0, Vector2(1.6, 1.6), 0.0, Vector2(cx, cy)))
			MmFaces.draw(self, coll, i)
			draw_set_transform_matrix(Transform2D.IDENTITY)
			draw_string(ThemeDB.fallback_font, Vector2(cx - 80, cy + 92), MmFaces.face_name(coll, i), HORIZONTAL_ALIGNMENT_CENTER, 160, 18, Color.BLACK)

func _initialize() -> void:
	_run.call_deferred()

func _run() -> void:
	await process_frame
	var out := OS.get_cmdline_user_args()[0]
	root.size = Vector2i(1160, 620)
	for coll in MmFaces.ids():
		var s := Sheet.new()
		s.coll = coll
		s.size = Vector2(1160, 620)
		root.add_child(s)
		await create_timer(0.3).timeout
		root.get_texture().get_image().save_png("%s/faces_%s.png" % [out, coll])
		s.queue_free()
	quit()
