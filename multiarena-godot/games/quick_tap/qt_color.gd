class_name QtColor
extends QtDuel
## Color Reflex: the duel's round machine, but at GO a board appears and only the item matching both colour and shape counts.

const COLOR_COUNT := 6
const SHAPE_COUNT := 6
const COLOR_NAMES := ["Red", "Blue", "Green", "Yellow", "Purple", "Orange"]
const SHAPE_NAMES := ["Circle", "Square", "Triangle", "Diamond", "Star", "Hexagon"]

var board: Dictionary = {}

func _init(rounds: int = 5, opponent_: String = "ai", fs: String = "lose", level: String = "medium", seed_: int = 1, area_: Rect2 = Rect2(0, 0, 1000, 800)) -> void:
	super._init(rounds, opponent_, fs, level, seed_, area_)
	kind = "color"

static func item_count_for(round_no_: int) -> int:
	return mini(9, 4 + (maxi(1, round_no_) - 1) / 2)

## One round's board in a player's local coordinates. Same seed and round give the same board for both players.
static func build_board(seed_: int, round_no_: int, play: Rect2) -> Dictionary:
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_ * 7919 + round_no_ * 104729 + 17
	var n := item_count_for(round_no_)
	var target := {"color": rng.randi_range(0, COLOR_COUNT - 1), "shape": rng.randi_range(0, SHAPE_COUNT - 1)}
	var used := {int(target["color"]) * 10 + int(target["shape"]): true}
	var picks: Array = [target]
	var guard := 0
	while picks.size() < n and guard < 400:
		guard += 1
		var roll := picks.size() % 3
		var c: Dictionary
		if roll == 1:
			c = {"color": target["color"], "shape": (int(target["shape"]) + 1 + rng.randi_range(0, SHAPE_COUNT - 2)) % SHAPE_COUNT}
		elif roll == 2:
			c = {"color": (int(target["color"]) + 1 + rng.randi_range(0, COLOR_COUNT - 2)) % COLOR_COUNT, "shape": target["shape"]}
		else:
			c = {"color": rng.randi_range(0, COLOR_COUNT - 1), "shape": rng.randi_range(0, SHAPE_COUNT - 1)}
		var key := int(c["color"]) * 10 + int(c["shape"])
		if used.has(key):
			continue
		used[key] = true
		picks.append(c)
	var order: Array = []
	for i in picks.size():
		order.append({"p": picks[i], "i": i})
	for i in range(order.size() - 1, 0, -1):
		var j := rng.randi_range(0, i)
		var tmp = order[i]
		order[i] = order[j]
		order[j] = tmp
	var prompt_h := minf(play.size.y * 0.2, 84.0)
	var grid_top := play.position.y + prompt_h
	var grid_h := play.size.y - prompt_h
	var cols := 2 if n <= 4 else 3
	var rows := ceili(float(n) / cols)
	var cw := play.size.x / cols
	var ch := grid_h / rows
	var size := minf(cw, ch) * 0.76
	var items: Array = []
	var target_index := 0
	for k in order.size():
		var col := k % cols
		var row := k / cols
		var in_row := n - row * cols if row == rows - 1 else cols
		var off := (cols - in_row) * cw * 0.5
		var p: Dictionary = order[k]["p"]
		items.append({"color": p["color"], "shape": p["shape"], "x": play.position.x + off + cw * (col + 0.5), "y": grid_top + ch * (row + 0.5), "size": size})
		if int(order[k]["i"]) == 0:
			target_index = k
	return {"target": target, "target_index": target_index, "items": items, "prompt_y": play.position.y + prompt_h * 0.5}

func _on_prepare() -> void:
	board = build_board(seed_value, round_no, area)

func _hit_item(x: float, y: float) -> int:
	var best := -1
	var best_d := 1e18
	var items: Array = board.get("items", [])
	for i in items.size():
		var it: Dictionary = items[i]
		var d := Vector2(x - float(it["x"]), y - float(it["y"])).length()
		if d <= float(it["size"]) * 0.62 and d < best_d:
			best = i
			best_d = d
	return best

func _judge_tap(_owner: int, x: float, y: float) -> String:
	var i := _hit_item(x, y)
	if i < 0:
		return "none"
	return "correct" if i == int(board["target_index"]) else "wrong"

func _plan_opponent() -> Array:
	if board.is_empty() or opponent != "ai" or ai == null:
		return []
	var items: Array = board["items"]
	var ti: int = board["target_index"]
	var pt := func(i: int) -> Vector2: return Vector2(float(items[i]["x"]), float(items[i]["y"]))
	var pl := ai.color_plan(items.size())
	var wrongs: Array = []
	for i in items.size():
		if i != ti:
			wrongs.append(i)
	if bool(pl["wrong_first"]) and not wrongs.is_empty():
		var w: int = wrongs[mini(wrongs.size() - 1, int(float(pl["wrong_pick"]) * wrongs.size()))]
		var pw: Vector2 = pt.call(w)
		var pg: Vector2 = pt.call(ti)
		return [{"at": pl["delay"], "x": pw.x, "y": pw.y, "done": false},
			{"at": float(pl["delay"]) + QtConfig.LOCK_MS + float(pl["recover"]), "x": pg.x, "y": pg.y, "done": false}]
	var p: Vector2 = pt.call(ti)
	return [{"at": pl["delay"], "x": p.x, "y": p.y, "done": false}]
