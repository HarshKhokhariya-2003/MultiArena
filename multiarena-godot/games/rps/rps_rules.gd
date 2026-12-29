class_name RpsRules
extends RefCounted
## Pure rules for Rock Paper Scissors, including the Lizard Spock extension. No UI and no randomness here.

const STANDARD := ["rock", "paper", "scissors"]
const ADVANCED := ["rock", "paper", "scissors", "lizard", "spock"]
const LABEL := {"rock": "Rock", "paper": "Paper", "scissors": "Scissors", "lizard": "Lizard", "spock": "Spock"}
const BEST_OF := [3, 5, 7, 11, 0]

## Winner, loser, verb and whether the pair belongs to the standard three-hand game.
const BEATS: Array[Dictionary] = [
	{"w": "scissors", "l": "paper", "verb": "cuts", "std": true},
	{"w": "paper", "l": "rock", "verb": "covers", "std": true},
	{"w": "rock", "l": "scissors", "verb": "crushes", "std": true},
	{"w": "rock", "l": "lizard", "verb": "crushes", "std": false},
	{"w": "lizard", "l": "spock", "verb": "poisons", "std": false},
	{"w": "spock", "l": "scissors", "verb": "smashes", "std": false},
	{"w": "scissors", "l": "lizard", "verb": "decapitates", "std": false},
	{"w": "lizard", "l": "paper", "verb": "eats", "std": false},
	{"w": "paper", "l": "spock", "verb": "disproves", "std": false},
	{"w": "spock", "l": "rock", "verb": "vaporizes", "std": false},
]

static func choices(variant: String) -> Array:
	return ADVANCED if variant == "advanced" else STANDARD

static func beats(a: String, b: String) -> bool:
	for p in BEATS:
		if p["w"] == a and p["l"] == b:
			return true
	return false

## Outcome from the first player's point of view: 1 win, -1 lose, 0 draw.
static func outcome(a: String, b: String) -> int:
	if a == b:
		return 0
	return 1 if beats(a, b) else -1

## "Paper covers Rock" for the pair, or "" for a draw.
static func verb_text(a: String, b: String) -> String:
	for p in BEATS:
		if (p["w"] == a and p["l"] == b) or (p["w"] == b and p["l"] == a):
			return "%s %s %s" % [LABEL[p["w"]], p["verb"], LABEL[p["l"]]]
	return ""

static func wins_needed(best_of: int) -> int:
	return (best_of + 1) / 2 if best_of > 0 else 1 << 30

## history: Array of {"p1": choice, "p2": choice} (completed rounds only).
static func tally(history: Array) -> Dictionary:
	var t := {"p1": 0, "p2": 0, "draws": 0, "streak": 0, "longest": 0, "decisive": 0}
	for r in history:
		var o := outcome(str(r["p1"]), str(r["p2"]))
		if o == 0:
			t["draws"] += 1
			continue
		t["decisive"] += 1
		if o > 0:
			t["p1"] += 1
			t["streak"] += 1
			t["longest"] = maxi(int(t["longest"]), int(t["streak"]))
		else:
			t["p2"] += 1
			t["streak"] = 0
	return t

## 0 for player one, 1 for player two, -1 while undecided.
static func match_winner(p1: int, p2: int, best_of: int) -> int:
	var need := wins_needed(best_of)
	if p1 >= need:
		return 0
	if p2 >= need:
		return 1
	return -1
