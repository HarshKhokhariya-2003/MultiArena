class_name SafeArea
extends RefCounted
## Device safe-area insets in VIEWPORT units (left, top, right, bottom). Zero on desktop.
## Covers: notches / punch-holes / Dynamic Island (display cutouts), rounded corners and gesture/3-button navigation
## (both folded into DisplayServer.get_display_safe_area()). Backgrounds may ignore it; HUD, buttons and text must not.

## Smallest margins we keep on a handheld even if the OS reports none (rounded corners, thumbs, bezels).
const MIN_EDGE := 20.0
const MIN_TOP_PORTRAIT := 36.0

## Pure conversion (unit-tested): `safe` and `cutouts` are in physical screen pixels, `window` is the window size in
## physical pixels, `vp` is the viewport size in logical units.
static func compute(safe: Rect2, cutouts: Array, screen: Vector2, window: Vector2, vp: Vector2) -> Vector4:
	if window.x <= 0.0 or window.y <= 0.0 or screen.x <= 0.0 or screen.y <= 0.0:
		return Vector4.ZERO
	var k := Vector2(vp.x / window.x, vp.y / window.y)
	var l := maxf(safe.position.x, 0.0)
	var t := maxf(safe.position.y, 0.0)
	var r := maxf(screen.x - safe.end.x, 0.0)
	var b := maxf(screen.y - safe.end.y, 0.0)
	for c in cutouts:                      # a cutout touching an edge pushes that edge's inset past it
		var rc: Rect2 = c
		if rc.size.x <= 0.0 or rc.size.y <= 0.0:
			continue
		if rc.position.y <= 1.0 and rc.end.y < screen.y * 0.5:
			t = maxf(t, rc.end.y)
		elif rc.end.y >= screen.y - 1.0 and rc.position.y > screen.y * 0.5:
			b = maxf(b, screen.y - rc.position.y)
		if rc.position.x <= 1.0 and rc.end.x < screen.x * 0.5:
			l = maxf(l, rc.end.x)
		elif rc.end.x >= screen.x - 1.0 and rc.position.x > screen.x * 0.5:
			r = maxf(r, screen.x - rc.position.x)
	return Vector4(l * k.x, t * k.y, r * k.x, b * k.y)

## Current insets for the main window, with the handheld minimum margins applied.
static func insets(vp: Vector2) -> Vector4:
	if not OS.has_feature("mobile"):
		return Vector4.ZERO
	var v := compute(Rect2(DisplayServer.get_display_safe_area()), DisplayServer.get_display_cutouts(),
			Vector2(DisplayServer.screen_get_size()), Vector2(DisplayServer.window_get_size()), vp)
	return floor_insets(v, vp)

static func floor_insets(v: Vector4, vp: Vector2) -> Vector4:
	var top_min := MIN_TOP_PORTRAIT if vp.y >= vp.x else MIN_EDGE
	return Vector4(maxf(v.x, MIN_EDGE), maxf(v.y, top_min), maxf(v.z, MIN_EDGE), maxf(v.w, MIN_EDGE))

## Inner usable rectangle for HUD.
static func rect(vp: Vector2) -> Rect2:
	var i := insets(vp)
	return Rect2(i.x, i.y, vp.x - i.x - i.z, vp.y - i.y - i.w)
