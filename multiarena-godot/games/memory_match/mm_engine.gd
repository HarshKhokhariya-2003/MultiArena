class_name MmEngine
extends RefCounted
## Memory Match rules as a state machine. The scene flips cards with select(), then calls resolve() once the flip has
## been shown. While a pair is pending every selection is refused. The clock only moves through tick().

enum { DOWN, UP, MATCHED }

var cfg: Dictionary
var identity: Array[int] = []
var state: Array[int] = []
var owner: Array[int] = []
var phase := "playing"            # preview, playing, over
var current := 0
var scores := [0, 0]
var attempts_by := [0, 0]
var streak := [0, 0]
var longest := [0, 0]
var attempts := 0
var clock_ms := 0.0
var preview_left_ms := 0.0
var end_reason := ""              # complete, timeout, moves
var _first := -1
var _pending := Vector2i(-1, -1)

static func order(n: int, seed_: int) -> Array[int]:
	var rng := RandomNumberGenerator.new()
	rng.seed = seed_
	var a: Array[int] = []
	for i in n:
		a.append(i)
	for i in range(n - 1, 0, -1):
		var j := rng.randi_range(0, i)
		var t := a[i]
		a[i] = a[j]
		a[j] = t
	return a

static func layout(card_count: int, seed_: int) -> Array[int]:
	var ids: Array[int] = []
	for p in card_count / 2:
		ids.append(p)
		ids.append(p)
	var out: Array[int] = []
	for i in order(card_count, seed_):
		out.append(ids[i])
	return out

static func valid_config(c: Dictionary) -> bool:
	var n := int(c["rows"]) * int(c["cols"])
	return n >= 2 and n % 2 == 0 and n <= 64 and (int(c["players"]) == 1 or int(c["players"]) == 2) \
		and (int(c["move_limit"]) == -1 or int(c["move_limit"]) >= n / 2)

func _init(config: Dictionary, forced_layout: Array = []) -> void:
	assert(valid_config(config), "invalid Memory Match configuration")
	cfg = config.duplicate()
	var n := int(cfg["rows"]) * int(cfg["cols"])
	if forced_layout.is_empty():
		identity = layout(n, int(cfg["seed"]))
	else:
		for v in forced_layout:
			identity.append(int(v))
	for i in n:
		state.append(DOWN)
		owner.append(-1)
	preview_left_ms = float(cfg["preview_ms"])
	if int(cfg["preview_ms"]) > 0:
		phase = "preview"
		for i in n:
			state[i] = UP

func card_count() -> int:
	return identity.size()

func pairs() -> int:
	return identity.size() / 2

func matched_pairs() -> int:
	return int(scores[0]) + int(scores[1])

func remaining_pairs() -> int:
	return pairs() - matched_pairs()

func resolving() -> bool:
	return _pending.x >= 0

func first_index() -> int:
	return _first

func pending_pair() -> Vector2i:
	return _pending

func is_over() -> bool:
	return phase == "over"

func moves_left() -> int:
	return -1 if int(cfg["move_limit"]) < 0 else maxi(0, int(cfg["move_limit"]) - attempts)

func time_left_ms() -> float:
	return -1.0 if int(cfg["time_limit_ms"]) < 0 else maxf(0.0, float(cfg["time_limit_ms"]) - clock_ms)

func face_down_indices() -> Array[int]:
	var r: Array[int] = []
	for i in state.size():
		if state[i] == DOWN:
			r.append(i)
	return r

## "" when the card may be flipped, otherwise the refusal reason.
func refusal(i: int) -> String:
	if phase != "playing":
		return "notPlaying"
	if resolving():
		return "resolving"
	if i < 0 or i >= identity.size():
		return "badIndex"
	if state[i] == MATCHED:
		return "matched"
	if state[i] == UP:
		return "alreadyUp"
	return ""

func can_select(i: int) -> bool:
	return refusal(i) == ""

## Flips a card. Returns {ok, reason, stage ("first"/"second"), index, identity, match}.
func select(i: int) -> Dictionary:
	var why := refusal(i)
	if why != "":
		return {"ok": false, "reason": why}
	state[i] = UP
	if _first < 0:
		_first = i
		return {"ok": true, "stage": "first", "index": i, "identity": identity[i], "match": false}
	var a := _first
	_first = -1
	_pending = Vector2i(a, i)
	attempts += 1
	attempts_by[current] = int(attempts_by[current]) + 1
	return {"ok": true, "stage": "second", "index": i, "identity": identity[i], "match": identity[a] == identity[i], "first": a}

## Applies the pending pair. Returns {} when nothing is pending.
func resolve() -> Dictionary:
	if not resolving():
		return {}
	var a := _pending.x
	var b := _pending.y
	_pending = Vector2i(-1, -1)
	var seat := current
	var match_ := identity[a] == identity[b]
	if match_:
		state[a] = MATCHED
		state[b] = MATCHED
		owner[a] = seat
		owner[b] = seat
		scores[seat] = int(scores[seat]) + 1
		streak[seat] = int(streak[seat]) + 1
		if int(streak[seat]) > int(longest[seat]):
			longest[seat] = streak[seat]
	else:
		state[a] = DOWN
		state[b] = DOWN
		streak[seat] = 0
	var next := seat
	if int(cfg["players"]) == 2 and (not match_ or str(cfg["turn_rule"]) == "alternate"):
		next = 1 - seat
	current = next
	var ended := ""
	if remaining_pairs() == 0:
		ended = "complete"
	elif int(cfg["move_limit"]) >= 0 and attempts >= int(cfg["move_limit"]):
		ended = "moves"
	if ended != "":
		_finish(ended)
	return {"match": match_, "a": a, "b": b, "seat": seat, "next": next, "streak": streak[seat], "ended": ended}

## Advances the clock (or the preview). Returns {preview_ended, ended, auto}.
func tick(ms: float) -> Dictionary:
	var out := {"preview_ended": false, "ended": "", "auto": {}}
	if ms <= 0.0 or phase == "over":
		return out
	if phase == "preview":
		preview_left_ms -= ms
		if preview_left_ms <= 0.0:
			end_preview()
			out["preview_ended"] = true
		return out
	clock_ms += ms
	if int(cfg["time_limit_ms"]) >= 0 and clock_ms >= float(cfg["time_limit_ms"]):
		clock_ms = float(cfg["time_limit_ms"])
		if resolving():
			out["auto"] = resolve()
		if phase != "over":
			_finish("timeout")
		out["ended"] = end_reason
	return out

func end_preview() -> void:
	if phase != "preview":
		return
	for i in state.size():
		if state[i] == UP:
			state[i] = DOWN
	preview_left_ms = 0.0
	phase = "playing"

func _finish(reason: String) -> void:
	phase = "over"
	end_reason = reason

## winner: 0, 1, -1 (draw) or -2 (solo failure).
func winner() -> int:
	if phase != "over":
		return -3
	if int(cfg["players"]) == 1:
		return 0 if end_reason == "complete" else -2
	if int(scores[0]) == int(scores[1]):
		return -1
	return 0 if int(scores[0]) > int(scores[1]) else 1

func accuracy(seat: int) -> float:
	return 0.0 if int(attempts_by[seat]) == 0 else float(scores[seat]) / float(attempts_by[seat])
