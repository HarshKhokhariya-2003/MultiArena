class_name ChessGame
extends RefCounted
## One game of chess: history, undo, SAN list, and every draw/end rule. Checkmate and stalemate outrank the automatic draws.

var start: ChessPos
var pos: ChessPos
var plies: Array[Dictionary] = []     # {move, before, san}
var counts := {}
var forced := {}

func _init(p: ChessPos = null) -> void:
	start = p if p != null else ChessPos.initial()
	pos = start
	counts[pos.key()] = 1

func move_count() -> int:
	return plies.size()

func last_move() -> Dictionary:
	return plies.back()["move"] if plies.size() > 0 else {}

func legal() -> Array[Dictionary]:
	return [] if bool(status()["over"]) else pos.legal_moves()

## Plays from -> to (with a promotion piece when needed). Returns the move, or {} when it is not legal.
func play(from: int, to: int, promo: int = 0) -> Dictionary:
	if bool(status()["over"]):
		return {}
	var legal_list := pos.legal_moves()
	for m in legal_list:
		if m["from"] == from and m["to"] == to and m["promo"] == promo:
			var note := pos.san(m, legal_list)
			var after := pos.apply(m)
			plies.append({"move": m, "before": pos, "san": note})
			pos = after
			counts[after.key()] = int(counts.get(after.key(), 0)) + 1
			return m
	return {}

func undo() -> Dictionary:
	if plies.is_empty():
		return {}
	var p: Dictionary = plies.pop_back()
	counts[pos.key()] = int(counts.get(pos.key(), 1)) - 1
	pos = p["before"]
	forced = {}
	return p["move"]

func repetitions() -> int:
	return int(counts.get(pos.key(), 1))

## A draw the side to move may claim: "threefold", "fifty" or "".
func claimable() -> String:
	if bool(status()["over"]):
		return ""
	if repetitions() >= 3:
		return "threefold"
	if pos.halfmove >= 100:
		return "fifty"
	return ""

func claim_draw() -> bool:
	var c := claimable()
	if c == "":
		return false
	forced = {"over": true, "winner": 0, "reason": c, "check": false}
	return true

func resign(side: int) -> void:
	if not bool(status()["over"]):
		forced = {"over": true, "winner": -side, "reason": "resignation", "check": false}

func agree_draw() -> void:
	if not bool(status()["over"]):
		forced = {"over": true, "winner": 0, "reason": "agreement", "check": false}

## The side to move ran out of time.
func timeout(side: int) -> void:
	if bool(status()["over"]):
		return
	if pos.can_mate(-side):
		forced = {"over": true, "winner": -side, "reason": "timeout", "check": false}
	else:
		forced = {"over": true, "winner": 0, "reason": "timeout-insufficient", "check": false}

## {over, winner (1 white, -1 black, 0 draw), reason, check}
func status() -> Dictionary:
	if not forced.is_empty():
		return forced
	var chk := pos.in_check()
	if pos.legal_moves().is_empty():
		if chk:
			return {"over": true, "winner": -pos.turn, "reason": "checkmate", "check": true}
		return {"over": true, "winner": 0, "reason": "stalemate", "check": false}
	if pos.insufficient():
		return {"over": true, "winner": 0, "reason": "insufficient-material", "check": chk}
	if repetitions() >= 5:
		return {"over": true, "winner": 0, "reason": "fivefold", "check": chk}
	if pos.halfmove >= 150:
		return {"over": true, "winner": 0, "reason": "seventyfive", "check": chk}
	return {"over": false, "winner": 0, "reason": "", "check": chk}

func seen() -> Dictionary:
	return counts.duplicate()
