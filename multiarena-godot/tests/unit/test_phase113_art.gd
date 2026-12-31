extends TestCase
## Phase 11.3 art wiring: every texture a game names exists, sprite selection follows the engine state.
const CS := preload("res://games/chess/chess_scene.gd")

func _exists(path: String, msg: String) -> void:
	ok(ResourceLoader.exists(path), "%s: %s" % [msg, path])

func test_racing_art_complete() -> void:
	var kinds := {}
	for t in RacingData.TRACKS:
		var id := str(t["id"])
		for role in ["ground", "off", "asphalt", "kerb", "edge", "dash", "barrier"]:
			_exists("res://assets/sprites/racing2/tracks/%s_%s.png" % [id, role], "track tile")
		_exists("res://assets/sprites/racing2/previews/%s.png" % id, "track preview")
		kinds[str(t["decor"])] = true
	for k in kinds:
		for v in ["a", "b", "c"]:
			_exists("res://assets/sprites/racing2/props/%s_%s.png" % [k, v], "prop")
	for c in RacingData.CARS:
		for f in ["car_%s_p1", "car_%s_p2", "shadow_%s", "brake_%s"]:
			_exists("res://assets/sprites/racing2/%s.png" % (f % str(c["id"])), "car sprite")
	for n in ["smoke", "dust", "spark", "boost"]:
		_exists("res://assets/sprites/racing2/fx_%s_strip.png" % n, "fx strip")

func test_racing_duplicate_car_gets_alternate_sprite() -> void:
	Router.args = {"game": "racingCars", "mode": "local", "difficulty": "medium", "points": 1, "rounds": 1, "car": "roadster", "car2": "roadster", "arena": "rookie"}
	tree.root.size = Vector2i(1080, 2409)
	var g: Control = load("res://games/racing_cars/racing_cars_game.tscn").instantiate()
	tree.root.add_child(g)
	await wait_ms(80)
	var eng: RacingEngine = g.get("eng")
	var a: Dictionary = g.call("_car_art", eng.cars[0])
	var b: Dictionary = g.call("_car_art", eng.cars[1])
	ok((a["body"] as Texture2D).resource_path.ends_with("car_roadster_p1.png"), "player 1 uses the primary colour sprite")
	ok((b["body"] as Texture2D).resource_path.ends_with("car_roadster_p2.png"), "a duplicate car uses the alternate colour sprite")
	ok((g.get("_meshes") as Array).size() > 8, "track meshes built")
	ok(g.get("_ground_mesh") != null, "ground quad built")
	g.queue_free()
	await wait_ms(30)

func test_penalty_art_complete() -> void:
	for k in PenData.KEEPERS:
		_exists("res://assets/sprites/penalty2/keeper_%s.png" % str(k["id"]), "keeper kit")
	for b in PenData.BALLS:
		_exists("res://assets/sprites/penalty2/ball_%s.png" % str(b["id"]), "ball")
	for s in PenData.STADIUMS:
		_exists("res://assets/sprites/penalty2/backdrop_%s.png" % str(s["id"]), "stadium")

func test_penalty_keeper_frame_follows_engine_state() -> void:
	Router.args = {"game": "penaltyShootout", "mode": "ai", "difficulty": "easy", "points": 3, "rounds": 1}
	tree.root.size = Vector2i(1080, 2409)
	var g: Control = load("res://games/penalty_shootout/penalty_shootout_game.tscn").instantiate()
	tree.root.add_child(g)
	await wait_ms(80)
	var k: PenKeeper = (g.get("eng") as PenaltyEngine).keeper
	k.reset()
	eq(g.call("keeper_frame"), 0, "ready stance")
	k.mode = "windup"
	eq(g.call("keeper_frame"), 2, "crouch while the shot is wound up")
	k.mode = "dive"
	k.level = 0
	eq(g.call("keeper_frame"), 4, "low dive uses the low stretch")
	k.level = 2
	eq(g.call("keeper_frame"), 3, "high dive uses the stretch")
	k.celebrate = 1.0
	eq(g.call("keeper_frame"), 5, "celebration")
	k.caught = true
	eq(g.call("keeper_frame"), 7, "holding the ball")
	g.queue_free()
	await wait_ms(30)

func test_chess_art_complete_and_atlas_columns() -> void:
	for s in ChessData.STYLES:
		_exists("res://assets/sprites/chess2/pieces_%s.png" % str(s["id"]), "piece atlas")
	for t in ChessData.THEMES:
		_exists("res://assets/sprites/chess2/board_%s.png" % str(t["id"]), "board")
	_exists("res://assets/sprites/chess2/piece_shadow.png", "piece shadow")
	var seen := {}
	for type in range(1, 7):
		seen[CS.ATLAS_COL[type]] = true
	eq(seen.size(), 6, "each piece type maps to its own atlas column")
	eq(CS.ATLAS_COL[6], 0, "king is column 0")
	eq(CS.ATLAS_COL[1], 5, "pawn is column 5")
