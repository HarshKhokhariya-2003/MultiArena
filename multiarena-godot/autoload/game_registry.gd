extends Node
## Game catalogue. Definitions come from resources/game_definitions/games.json (exported from the React Native registry).
## `godot_ready` flips to true per game as it is rebuilt and verified in Godot.

var all: Array[Dictionary] = []
var by_id: Dictionary = {}

func _ready() -> void:
	var f := FileAccess.open("res://resources/game_definitions/games.json", FileAccess.READ)
	if f == null:
		push_error("Games: games.json missing")
		return
	var parsed: Variant = JSON.parse_string(f.get_as_text())
	if typeof(parsed) != TYPE_ARRAY:
		push_error("Games: games.json invalid")
		return
	for g in parsed:
		var d: Dictionary = g
		all.append(d)
		by_id[d["id"]] = d

func ready_games() -> Array[Dictionary]:
	return all.filter(func(g: Dictionary) -> bool: return g["godot_ready"])

## "ready" (playable in Godot), "rebuilding" (playable in the React Native app, not yet ported), "soon" (never built).
func status(g: Dictionary) -> String:
	if g["godot_ready"]: return "ready"
	return "rebuilding" if g["playable"] else "soon"

func categories() -> Array[String]:
	var out: Array[String] = []
	for g in all:
		if not out.has(g["category"]): out.append(g["category"])
	return out
