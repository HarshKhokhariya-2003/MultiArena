extends TestCase

func test_zero_when_nothing_reported() -> void:
	var v := SafeArea.compute(Rect2(0, 0, 1280, 2856), [], Vector2(1280, 2856), Vector2(1280, 2856), Vector2(1080, 2409))
	eq(v, Vector4.ZERO, "no insets")

func test_scales_physical_to_viewport() -> void:
	# punch-hole phone: safe area starts 120 px down, nav bar eats 90 px at the bottom (physical px, scale 0.84375)
	var v := SafeArea.compute(Rect2(0, 120, 1280, 2646), [], Vector2(1280, 2856), Vector2(1280, 2856), Vector2(1080, 2409))
	near(v.y, 120.0 * 0.8435, 0.1, "top scaled")
	near(v.w, 90.0 * 0.8435, 0.1, "bottom scaled")

func test_cutout_pushes_top_inset() -> void:
	var cut := Rect2(560, 0, 160, 150)    # centred punch-hole, 150 px tall
	var v := SafeArea.compute(Rect2(0, 0, 1280, 2856), [cut], Vector2(1280, 2856), Vector2(1280, 2856), Vector2(1280, 2856))
	near(v.y, 150.0, 0.01, "top covers cutout")

func test_landscape_side_cutout() -> void:
	var cut := Rect2(0, 500, 110, 160)
	var v := SafeArea.compute(Rect2(0, 0, 2856, 1280), [cut], Vector2(2856, 1280), Vector2(2856, 1280), Vector2(2856, 1280))
	near(v.x, 110.0, 0.01, "left covers cutout")

func test_floor_keeps_minimum_margin() -> void:
	var v := SafeArea.floor_insets(Vector4.ZERO, Vector2(1080, 2400))
	ok(v.y >= SafeArea.MIN_TOP_PORTRAIT and v.x >= SafeArea.MIN_EDGE, "floored")

func test_rect_matches_viewport_on_desktop() -> void:
	var r := SafeArea.rect(Vector2(1080, 2400))
	ok(r.size.x <= 1080.0 and r.size.y <= 2400.0, "inside viewport")
