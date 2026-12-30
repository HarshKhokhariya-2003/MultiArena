extends SceneTree
## Dev helper: renders a strip showing balls rolling (orientation integrated like the physics does) to prove numbers/stripes rotate.
## godot --path . --script tools/ball_roll_strip.gd -- <out.png>
func _initialize() -> void:
	_boot.call_deferred()

func _boot() -> void:
	await process_frame
	root.size = Vector2i(1600, 480)
	root.content_scale_size = Vector2i(1600, 480)
	var bg := ColorRect.new()
	bg.color = Color("1F7A55")
	bg.size = Vector2(1600, 480)
	root.add_child(bg)
	var shader: Shader = load("res://games/pool/ball_sphere.gdshader")
	var ids := [8, 3, 11]
	for row in ids.size():
		var rot := Basis(Vector3.UP, 0.4) * Basis(Vector3.RIGHT, 0.3)
		var rolling_dir := Vector3(0, 1, 0)      # rolling to screen-right: spin axis is x-up... world y = screen right, so axis = z x y
		var axis := Vector3(0, 0, 1).cross(rolling_dir).normalized()
		for i in 8:
			var n := ColorRect.new()
			var m := ShaderMaterial.new()
			m.shader = shader
			m.set_shader_parameter("skin", load("res://assets/sprites/pool/equirect/ball%02d.png" % ids[row]))
			m.set_shader_parameter("rot", rot)
			n.material = m
			n.size = Vector2(150, 150)
			n.position = Vector2(30 + i * 190, 20 + row * 155)
			root.add_child(n)
			rot = (Basis(axis, 0.55) * rot).orthonormalized()    # distance rolled per step = 0.55 rad * radius
	await create_timer(0.6).timeout
	root.get_texture().get_image().save_png(OS.get_cmdline_user_args()[0])
	quit()
