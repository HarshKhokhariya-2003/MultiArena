class_name SetupPreviews
extends RefCounted
## Preview pictures for the setup screen's picture selectors: one source of truth for "which art shows which option".
## Every preview is built from the same art the game draws with (sprites, or the game's own colour palette where a
## character/arena is only recoloured in play), so what you pick is what you get. `texture()` returns null when no art
## exists for an id; the selector then shows the name only.

const SP := "res://assets/sprites/"

## game id -> { field key -> true }. Only fields with real visual previews are listed; every other setting stays a compact text row.
const FIELDS := {
	"airHockey": ["theme"],
	"spinnerBattle": ["spinner", "spinner2", "arena"],
	"swordDuel": ["fighter", "fighter2", "arena"],
	"sumoBattle": ["fighter", "fighter2", "arena"],
	"snakeBattle": ["skin", "skin2", "arena"],
	"racingCars": ["arena", "car", "car2"],
	"penaltyShootout": ["ball", "ball2", "keeper", "arena"],
	"basketball": ["ball", "ball2", "arena"],
	"miniGolf": ["course", "ball", "ball2", "putter"],
	"pool": ["table", "cue"],
	"dotsAndBoxes": ["theme"],
	"navalBattle": ["theme"],
	"barrierBattle": ["theme"],
	"ticTacToe": ["theme", "style"],
	"connectFour": ["theme", "style"],
	"fiveInARow": ["theme", "style"],
	"checkers": ["theme", "pieces"],
	"chess": ["theme", "pieces"],
	"rockPaperScissors": ["hands", "stage"],
	"quickTap": ["stage"],
	"memoryMatch": ["collection", "env"],
	"hungryHippos": ["arena"],
	"tripleMatch": ["theme"],
	"numberClash": ["look"],
	"lineThemUp": ["look"],
	"tugOfWar": ["look"],
}

static var _cache: Dictionary = {}

static func has_field(game: String, field: String) -> bool:
	return FIELDS.has(game) and (FIELDS[game] as Array).has(field)

## Preview height in setup-card pixels for a field (tall previews such as golf holes need more room).
static func card_height(game: String, field: String) -> int:
	if game == "miniGolf" and field == "course":
		return 216
	if game == "tugOfWar":
		return 168
	if game == "airHockey":
		return 150
	return 124

static func texture(game: String, field: String, id: String) -> Texture2D:
	var key := "%s/%s/%s" % [game, field, id]
	if _cache.has(key):
		return _cache[key]
	var t := _build(game, field, id)
	_cache[key] = t
	return t

static func clear_cache() -> void:
	_cache.clear()

# ---- helpers --------------------------------------------------------------------------------
static func _tex(rel: String) -> Texture2D:
	var p := SP + rel
	return load(p) as Texture2D if ResourceLoader.exists(p) else null

static func _first(rels: Array) -> Texture2D:
	for r in rels:
		var t := _tex(str(r))
		if t != null:
			return t
	return null

static func _region(rel: String, r: Rect2) -> Texture2D:
	var t := _tex(rel)
	if t == null:
		return null
	var at := AtlasTexture.new()
	at.atlas = t
	at.region = r
	return at

static func _img(t: Texture2D) -> Image:
	if t == null:
		return null
	var i := t.get_image()
	if i == null or i.is_empty():
		return null
	if i.is_compressed():
		i.decompress()
	i.convert(Image.FORMAT_RGBA8)
	return i

static func _gradient(size: Vector2i, top: Color, bottom: Color) -> Image:
	var img := Image.create(size.x, size.y, false, Image.FORMAT_RGBA8)
	for y in size.y:
		var c := top.lerp(bottom, float(y) / maxf(1.0, size.y - 1.0))
		for x in size.x:
			img.set_pixel(x, y, c)
	return img

## Layers onto a gradient: each {"tex": Texture2D, "rect": Rect2i (destination), "region": Rect2i (source, optional)}.
static func _compose(size: Vector2i, top: Color, bottom: Color, layers: Array) -> Texture2D:
	var out := _gradient(size, top, bottom)
	for l in layers:
		var src := _img(l["tex"] as Texture2D)
		if src == null:
			continue
		if l.has("region"):
			var rg: Rect2i = l["region"]
			src = src.get_region(rg)
		var dr: Rect2i = l["rect"]
		if dr.size.x > 0 and dr.size.y > 0 and src.get_size() != dr.size:
			src.resize(dr.size.x, dr.size.y, Image.INTERPOLATE_BILINEAR)
		out.blend_rect(src, Rect2i(Vector2i.ZERO, src.get_size()), dr.position)
	return ImageTexture.create_from_image(out)

## Fit a source of aspect `a` into a box, centred.
static func _fit(box: Rect2i, src_size: Vector2) -> Rect2i:
	var s := minf(float(box.size.x) / src_size.x, float(box.size.y) / src_size.y)
	var sz := Vector2i(int(src_size.x * s), int(src_size.y * s))
	return Rect2i(box.position + (box.size - sz) / 2, sz)

## Two sprites side by side on a dark card (marks, discs, stones, pieces).
static func _pair(a: Texture2D, b: Texture2D, region_a: Variant = null, region_b: Variant = null) -> Texture2D:
	if a == null or b == null:
		return a if a != null else b
	var size := Vector2i(192, 112)
	var sa := a.get_size() if region_a == null else (region_a as Rect2).size
	var sb := b.get_size() if region_b == null else (region_b as Rect2).size
	var la := {"tex": a, "rect": _fit(Rect2i(8, 6, 88, 100), sa)}
	var lb := {"tex": b, "rect": _fit(Rect2i(96, 6, 88, 100), sb)}
	if region_a != null:
		la["region"] = Rect2i(region_a as Rect2)
	if region_b != null:
		lb["region"] = Rect2i(region_b as Rect2)
	return _compose(size, Color("2A3550"), Color("172036"), [la, lb])

static func _trio(rels: Array) -> Texture2D:
	var layers: Array = []
	for i in rels.size():
		var t := _tex(str(rels[i]))
		if t != null:
			layers.append({"tex": t, "rect": _fit(Rect2i(4 + i * 62, 8, 60, 96), t.get_size())})
	if layers.is_empty():
		return null
	return _compose(Vector2i(192, 112), Color("2A3550"), Color("172036"), layers)

static func _palette_card(top: Color, bottom: Color, accent: Color, layers: Array = []) -> Texture2D:
	var out := _gradient(Vector2i(192, 112), top, bottom)
	# a floor disc in the accent colour keeps palette-only previews recognisable as an arena/ring
	for y in 112:
		for x in 192:
			var d := Vector2(x - 96, y - 62).length()
			if d < 40.0:
				out.set_pixel(x, y, accent.lerp(out.get_pixel(x, y), 0.15 if d < 36.0 else 0.6))
	var tex := ImageTexture.create_from_image(out)
	if layers.is_empty():
		return tex
	var base := _img(tex)
	for l in layers:
		var src := _img(l["tex"] as Texture2D)
		if src == null:
			continue
		if l.has("region"):
			src = src.get_region(Rect2i(l["region"] as Rect2i))
		var dr: Rect2i = l["rect"]
		src.resize(dr.size.x, dr.size.y, Image.INTERPOLATE_BILINEAR)
		base.blend_rect(src, Rect2i(Vector2i.ZERO, src.get_size()), dr.position)
	return ImageTexture.create_from_image(base)

static func _col(h: Variant) -> Color:
	return Color(str(h))

# ---- per game ------------------------------------------------------------------------------
static func _build(game: String, field: String, id: String) -> Texture2D:
	match game:
		"airHockey":
			return _tex("airhockey/table_%s.png" % id)
		"spinnerBattle":
			if field == "arena":
				var a: Dictionary = SBData.arena(id)
				var arena_tex := _tex("spinner/arena.png")
				var layers: Array = []
				if arena_tex != null:
					layers.append({"tex": arena_tex, "rect": Rect2i(46, 12, 100, 100)})
				return _palette_card(_col(a["bg_top"]), _col(a["bg_bottom"]), _col(a.get("floor", "#2A3550")), layers)
			return _tex("spinner/top_%s_%s.png" % [id, "p2" if field == "spinner2" else "p1"])
		"swordDuel":
			if field == "arena":
				return _tex("sword2/arena_%s.png" % id)
			var c: Dictionary = SwordData.character(id)
			var tex := _tex("sword2/%s_idle_front.png" % ("p2" if field == "fighter2" else "p1"))
			var layers2: Array = []
			if tex != null:
				layers2.append({"tex": tex, "region": Rect2i(0, 0, 64, 74), "rect": Rect2i(48, 4, 96, 104)})
			return _compose(Vector2i(192, 112), _col(c["primary"]).lightened(0.1), _col(c["secondary"]).darkened(0.5), layers2)
		"sumoBattle":
			if field == "arena":
				var a2: Dictionary = SumoData.arena(id)
				var doh := _tex("sumo2/dohyo.png")
				var layers3: Array = []
				if doh != null:
					layers3.append({"tex": doh, "rect": _fit(Rect2i(36, 6, 120, 104), doh.get_size())})
				return _palette_card(_col(a2["bg_top"]), _col(a2["bg_bottom"]), _col(a2["floor"]), layers3)
			var c2: Dictionary = SumoData.character(id)
			var st := _tex("sumo2/%s_idle_front.png" % ("p2" if field == "fighter2" else "p1"))
			var layers4: Array = []
			if st != null:
				layers4.append({"tex": st, "region": Rect2i(0, 0, 112, 79), "rect": Rect2i(40, 12, 112, 79)})
			return _compose(Vector2i(192, 112), _col(c2["belt"]).lightened(0.05), _col(c2["belt"]).darkened(0.6), layers4)
		"snakeBattle":
			if field == "arena":
				return _tex("snake2/snake2_arena_%s.png" % id)
			return _region("snake2/snake2_head_%s.png" % id, Rect2(0, 0, 160, 176))
		"racingCars":
			if field == "arena":
				return _tex("racing2/previews/%s.png" % id)
			return _tex("racing2/car_%s_%s.png" % [id, "p2" if field == "car2" else "p1"])
		"penaltyShootout":
			match field:
				"ball", "ball2":
					return _region("penalty2/ball_%s.png" % id, Rect2(0, 0, 48, 48))
				"keeper":
					return _region("penalty2/keeper_%s.png" % id, Rect2(0, 0, 128, 148))
				_:
					return _tex("penalty2/backdrop_%s.png" % id)
		"basketball":
			if field == "arena":
				return _tex("basket2/board_%s.png" % id)
			return _region("basket2/ball_%s.png" % id, Rect2(0, 0, 96, 96))
		"miniGolf":
			match field:
				"course":
					return _tex("golf2/previews/%s.png" % id)
				"putter":
					return _tex("golf2/previews/putter_%s.png" % id)
				_:
					return _tex("golf2/previews/ball_%s.png" % id)
		"pool":
			if field == "table":
				var t: Dictionary = PoolData.theme(id)
				var felt: Array = t["felt"]
				var frame: Array = t["frame"]
				var out := _gradient(Vector2i(192, 112), _col(frame[0]), _col(frame[1]))
				out.fill_rect(Rect2i(10, 10, 172, 92), _col((t["rail"] as Array)[0]))
				for y in range(22, 90):
					var cc := _col(felt[0]).lerp(_col(felt[1]), float(y - 22) / 68.0)
					out.fill_rect(Rect2i(22, y, 148, 1), cc)
				for p in [Vector2i(22, 22), Vector2i(96, 20), Vector2i(170, 22), Vector2i(22, 90), Vector2i(96, 92), Vector2i(170, 90)]:
					out.fill_rect(Rect2i(p.x - 5, p.y - 5, 10, 10), Color(0, 0, 0, 0.85))
				return ImageTexture.create_from_image(out)
			var cu: Dictionary = PoolData.cue(id)
			var cimg := _gradient(Vector2i(192, 112), Color("26324A"), Color("151C2E"))
			var shaft: Array = cu["shaft"]
			var butt: Array = cu["butt"]
			for x in range(14, 178):
				var f := float(x - 14) / 163.0
				var y := int(lerpf(92.0, 22.0, f))
				var w := int(lerpf(7.0, 3.0, f))
				var cc2 := _col(butt[0]).lerp(_col(butt[1]), f * 2.0) if f < 0.35 else _col(shaft[0]).lerp(_col(shaft[1]), (f - 0.35) / 0.65)
				cimg.fill_rect(Rect2i(x, y - w / 2, 2, w), cc2)
			return ImageTexture.create_from_image(cimg)
		"dotsAndBoxes":
			return _tex("strategy2/dots_boxes/bg/bg_%s_512.png" % id)
		"navalBattle":
			return _tex("strategy2/naval_battle/water/fleet_%s_112.png" % id)
		"barrierBattle":
			return _tex("strategy2/barrier_battle/board/cell_%s_a_112.png" % id)
		"ticTacToe":
			if field == "theme":
				return _tex("boards2/ttt/base_%s.png" % id)
			return _pair(_first(["boards2/ttt/pieces/%s_x.png" % id, "boards2/ttt/pieces/%s_arcadeFlat_x.png" % id]), _first(["boards2/ttt/pieces/%s_o.png" % id, "boards2/ttt/pieces/%s_arcadeFlat_o.png" % id]))
		"connectFour":
			if field == "theme":
				return _tex("boards2/c4/plate_%s_classic.png" % id)
			return _pair(_tex("boards2/c4/pieces/%s_classicBlue_p1.png" % id), _tex("boards2/c4/pieces/%s_classicBlue_p2.png" % id))
		"fiveInARow":
			if field == "theme":
				return _tex("boards2/g5/surface_%s.png" % id)
			return _pair(_first(["boards2/g5/pieces/%s_traditionalBamboo_p1.png" % id, "boards2/g5/pieces/%s_p1.png" % id]), _first(["boards2/g5/pieces/%s_traditionalBamboo_p2.png" % id, "boards2/g5/pieces/%s_p2.png" % id]))
		"checkers":
			if field == "theme":
				return _tex("boards2/ck/board_%s_american.png" % id)
			return _pair(_tex("boards2/ck/pieces/%s_p1_man.png" % id), _tex("boards2/ck/pieces/%s_p2_man.png" % id))
		"chess":
			if field == "theme":
				return _tex("chess2/board_%s.png" % id)
			return _pair(_tex("chess2/pieces_%s.png" % id), _tex("chess2/pieces_%s.png" % id), Rect2(0, 0, 128, 160), Rect2(0, 160, 128, 160))
		"rockPaperScissors":
			if field == "hands":
				return _trio(["casual2/rps/hands_%s/rock_p1.png" % id, "casual2/rps/hands_%s/paper_p1.png" % id, "casual2/rps/hands_%s/scissors_p1.png" % id])
			return _tex("casual2/rps/panel_%s.png" % id)
		"quickTap":
			return _tex("casual2/quick_tap/panel_%s.png" % id)
		"memoryMatch":
			if field == "collection":
				var back_t := _tex("casual2/memory_match/card_back_%s.png" % id)
				var faces := _tex("casual2/memory_match/faces_%s.png" % id)
				var layers5: Array = []
				if back_t != null:
					layers5.append({"tex": back_t, "rect": _fit(Rect2i(10, 6, 80, 100), back_t.get_size())})
				if faces != null:
					layers5.append({"tex": faces, "region": Rect2i(0, 0, 192, 192), "rect": Rect2i(104, 20, 76, 76)})
				if layers5.is_empty():
					return null
				return _compose(Vector2i(192, 112), Color("2A3550"), Color("172036"), layers5)
			return _tex("casual2/memory_match/panel_%s.png" % id)
		"hungryHippos":
			return _tex("arcade2/hungry_hippos/bowl_%s.png" % id)
		"tripleMatch":
			return _tex("arcade2/triple_match/plate_%s.png" % id)
		"numberClash":
			return _tex("arcade2/number_clash/tile_%s_normal.png" % id)
		"lineThemUp":
			return _tex("arcade2/line_them_up/cell_%s.png" % id)
		"tugOfWar":
			var g := _tex("arcade2/tug_of_war/ground_%s.png" % id)
			var rope := _tex("arcade2/tug_of_war/rope_%s.png" % id)
			var red := _tex("arcade2/tug_of_war/red_pull_1.png")
			var blue := _tex("arcade2/tug_of_war/blue_pull_1.png")
			if g == null:
				return null
			var layers6: Array = [{"tex": g, "rect": Rect2i(0, 0, 192, 168), "region": Rect2i(0, 300, 540, 472)}]
			if rope != null:
				layers6.append({"tex": rope, "rect": Rect2i(88, 0, 16, 168), "region": Rect2i(0, 0, 64, 128)})
			if blue != null:
				layers6.append({"tex": blue, "rect": Rect2i(36, 2, 120, 120)})
			if red != null:
				layers6.append({"tex": red, "rect": Rect2i(36, 56, 120, 120)})
			return _compose(Vector2i(192, 168), Color("2A3550"), Color("172036"), layers6)
	return null
