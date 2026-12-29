class_name NavalBoard
extends RefCounted
## One player's waters: the fleet (hidden from the rival) and the shots the rival has fired at it.
## Cells are indexed y * size + x. A ship is {len, name, x, y, horiz, hits}.

const FLEETS := {
	"classic": [["Carrier", 5], ["Battleship", 4], ["Cruiser", 3], ["Submarine", 3], ["Destroyer", 2]],
	"quick": [["Cruiser", 3], ["Submarine", 3], ["Destroyer", 2]],
	"armada": [["Carrier", 5], ["Battleship", 4], ["Battleship", 4], ["Cruiser", 3], ["Submarine", 3], ["Destroyer", 2], ["Destroyer", 2]],
}
const UNKNOWN := 0
const MISS := 1
const HIT := 2
const SUNK := 3

var size := 10
var ships: Array[Dictionary] = []
var shots: Array[int] = []          # per cell: UNKNOWN / MISS / HIT / SUNK (what the attacker knows)

func _init(s: int = 10, fleet: String = "classic") -> void:
	size = s
	shots.resize(size * size)
	shots.fill(UNKNOWN)
	for def in FLEETS.get(fleet, FLEETS["classic"]):
		ships.append({"name": def[0], "len": def[1], "x": 0, "y": 0, "horiz": true, "hits": 0, "placed": false})

func cell(x: int, y: int) -> int:
	return y * size + x

func ship_cells(s: Dictionary) -> Array[int]:
	var out: Array[int] = []
	for i in int(s["len"]):
		out.append(cell(int(s["x"]) + (i if s["horiz"] else 0), int(s["y"]) + (0 if s["horiz"] else i)))
	return out

func in_bounds(s: Dictionary) -> bool:
	var x := int(s["x"])
	var y := int(s["y"])
	var l := int(s["len"])
	if x < 0 or y < 0:
		return false
	return (x + l <= size and y < size) if s["horiz"] else (y + l <= size and x < size)

## True when the ship (index i, at its current pose) fits and overlaps no other placed ship.
func fits(i: int) -> bool:
	var s := ships[i]
	if not in_bounds(s):
		return false
	var mine := ship_cells(s)
	for j in ships.size():
		if j == i or not bool(ships[j]["placed"]):
			continue
		for c in ship_cells(ships[j]):
			if mine.has(c):
				return false
	return true

func ship_at(c: int) -> int:
	for j in ships.size():
		if bool(ships[j]["placed"]) and ship_cells(ships[j]).has(c):
			return j
	return -1

func place(i: int, x: int, y: int, horiz: bool) -> bool:
	var s := ships[i]
	var old := [s["x"], s["y"], s["horiz"], s["placed"]]
	s["x"] = x
	s["y"] = y
	s["horiz"] = horiz
	s["placed"] = true
	if fits(i):
		return true
	s["x"] = old[0]
	s["y"] = old[1]
	s["horiz"] = old[2]
	s["placed"] = old[3]
	return false

func randomize(rng: RandomNumberGenerator) -> void:
	for attempt in 50:
		for s in ships:
			s["placed"] = false
			s["hits"] = 0
		var ok_all := true
		for i in ships.size():
			var done := false
			for t in 200:
				if place(i, rng.randi_range(0, size - 1), rng.randi_range(0, size - 1), rng.randf() < 0.5):
					done = true
					break
			if not done:
				ok_all = false
				break
		if ok_all:
			return

func all_placed() -> bool:
	for s in ships:
		if not bool(s["placed"]):
			return false
	return true

func is_sunk(i: int) -> bool:
	return int(ships[i]["hits"]) >= int(ships[i]["len"])

func all_sunk() -> bool:
	for i in ships.size():
		if not is_sunk(i):
			return false
	return true

func ships_left() -> int:
	var n := 0
	for i in ships.size():
		if not is_sunk(i):
			n += 1
	return n

## The rival fires at cell c. Returns {result: "miss"/"hit"/"sunk", ship: index or -1, cells: ship cells when sunk}. A cell can only be shot once.
func fire(c: int) -> Dictionary:
	if shots[c] != UNKNOWN:
		return {"result": "again", "ship": -1, "cells": []}
	var j := ship_at(c)
	if j < 0:
		shots[c] = MISS
		return {"result": "miss", "ship": -1, "cells": []}
	ships[j]["hits"] += 1
	shots[c] = HIT
	if is_sunk(j):
		var cells := ship_cells(ships[j])
		for k in cells:
			shots[k] = SUNK
		return {"result": "sunk", "ship": j, "cells": cells}
	return {"result": "hit", "ship": j, "cells": []}

func free_cells() -> Array[int]:
	var out: Array[int] = []
	for c in shots.size():
		if shots[c] == UNKNOWN:
			out.append(c)
	return out

func shots_fired() -> int:
	var n := 0
	for v in shots:
		if v != UNKNOWN:
			n += 1
	return n
