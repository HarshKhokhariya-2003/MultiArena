class_name CkGame
extends RefCounted
## One game of checkers: history, undo, three-fold repetition and quiet-move draws. The only authority on legality.

var pos: CkPos
var start: CkPos
var plies: Array[Dictionary] = []      # {move, before, note}
var counts := {}
var forced := {}

func _init(p: CkPos) -> void:
	start = p
	pos = p
	counts[p.key()] = 1

func move_count() -> int:
	return plies.size()

func last_move() -> Dictionary:
	return plies.back()["move"] if plies.size() > 0 else {}

func legal() -> Array[Dictionary]:
	return [] if bool(status()["over"]) else pos.legal_moves()

## Plays the legal move with this origin and path. Returns it, or {} when illegal.
func play(from: int, path: Array) -> Dictionary:
	if bool(status()["over"]):
		return {}
	for l in pos.legal_moves():
		if l["from"] == from and l["path"] == path:
			var after := pos.apply(l)
			plies.append({"move": l, "before": pos, "note": pos.notate(l)})
			pos = after
			counts[after.key()] = int(counts.get(after.key(), 0)) + 1
			return l
	return {}

func undo() -> Dictionary:
	if plies.is_empty():
		return {}
	var p: Dictionary = plies.pop_back()
	counts[pos.key()] = int(counts.get(pos.key(), 1)) - 1
	pos = p["before"]
	forced = {}
	return p["move"]

func resign(side: int) -> void:
	if not bool(status()["over"]):
		forced = {"over": true, "winner": -side, "reason": "resignation"}

func status() -> Dictionary:
	if not forced.is_empty():
		return forced
	var r := pos.result()
	if bool(r["over"]):
		return r
	if int(counts.get(pos.key(), 1)) >= 3:
		return {"over": true, "winner": 0, "reason": "repetition"}
	if pos.quiet >= int(pos.sp["draw_plies"]):
		return {"over": true, "winner": 0, "reason": "quiet-moves"}
	return {"over": false, "winner": 0, "reason": ""}

## Positions seen so far (for the computer to avoid repeating).
func seen() -> Dictionary:
	return counts.duplicate()
