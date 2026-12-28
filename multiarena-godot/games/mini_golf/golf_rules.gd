class_name GolfRules
extends RefCounted
## Scoring terms, match-play tally and stroke-play winner.

static func score_term(strokes: int, par: int) -> String:
	if strokes == 1:
		return "Hole in one!"
	var d := strokes - par
	if d <= -3:
		return "Albatross"
	if d == -2:
		return "Eagle"
	if d == -1:
		return "Birdie"
	if d == 0:
		return "Par"
	if d == 1:
		return "Bogey"
	if d == 2:
		return "Double bogey"
	return "+%d" % d

## Strokes recorded for a hole: strokes plus hazard penalties, capped by the pick-up limit.
static func hole_score(h: GolfHole, strokes: int, penalties: int, picked_up: bool) -> int:
	if picked_up:
		return h.max_strokes
	return mini(h.max_strokes, strokes + penalties * h.penalty)

## Match play: lower score wins each hole. Returns [p1, p2, halved]; null scores are skipped.
static func match_tally(a: Array, b: Array) -> Array[int]:
	var t: Array[int] = [0, 0, 0]
	for i in mini(a.size(), b.size()):
		if a[i] == null or b[i] == null:
			continue
		if int(a[i]) < int(b[i]):
			t[0] += 1
		elif int(b[i]) < int(a[i]):
			t[1] += 1
		else:
			t[2] += 1
	return t

static func total(s: Array) -> int:
	var n := 0
	for v in s:
		if v != null:
			n += int(v)
	return n

static func vs_par(s: Array, pars: Array) -> int:
	var n := 0
	for i in s.size():
		if s[i] != null:
			n += int(s[i]) - int(pars[i])
	return n

## Match play is decided early once the lead exceeds the holes left: 0 undecided, 1 or 2 the winner.
static func match_decided(t: Array[int], holes_left: int) -> int:
	if t[0] - t[1] > holes_left:
		return 1
	if t[1] - t[0] > holes_left:
		return 2
	return 0

## 1 or 2 wins stroke play; 0 is a tie (goes to a playoff hole).
static func stroke_winner(a: Array, b: Array) -> int:
	var x := total(a)
	var y := total(b)
	if x < y:
		return 1
	if y < x:
		return 2
	return 0

static func putt_point(angle: float, pull: float) -> Vector2:
	return Vector2(cos(angle), sin(angle)) * pull
