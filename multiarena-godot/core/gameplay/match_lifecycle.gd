class_name MatchLifecycle
extends RefCounted
## Shared match state machine. Games call award_point / advance / next_round; the lifecycle guarantees
## legal transitions, one score per event id, and a generation counter that invalidates stale callbacks.

enum State { LOADING, READY, COUNTDOWN, PLAYING, RESOLVING, ROUND_COMPLETE, MATCH_COMPLETE, PAUSED, DISPOSED }

signal state_changed(from: int, to: int)
signal score_changed(player: int, score: int)
signal round_won(winner: int)
signal match_won(winner: int)

const ALLOWED := {
	State.LOADING: [State.READY, State.DISPOSED],
	State.READY: [State.COUNTDOWN, State.DISPOSED],
	State.COUNTDOWN: [State.PLAYING, State.PAUSED, State.DISPOSED],
	State.PLAYING: [State.RESOLVING, State.PAUSED, State.DISPOSED],
	State.RESOLVING: [State.ROUND_COMPLETE, State.MATCH_COMPLETE, State.PAUSED, State.DISPOSED],
	State.ROUND_COMPLETE: [State.COUNTDOWN, State.DISPOSED],
	State.MATCH_COMPLETE: [State.READY, State.DISPOSED],
	State.PAUSED: [State.COUNTDOWN, State.PLAYING, State.RESOLVING, State.DISPOSED],
	State.DISPOSED: [],
}

var state: int = State.LOADING
var scores: Array[int] = [0, 0]
var round_wins: Array[int] = [0, 0]
var round_no := 1
var points_to_win := 7
var rounds_to_win := 1
var win_by_two := false
## Bumped on restart/dispose. Delayed callbacks capture it and must ignore themselves when it changed.
var generation := 0
var _seen: Dictionary = {}
var _paused_from: int = State.PLAYING
var _round_winner := -1

func _init(points: int = 7, rounds: int = 1, by_two: bool = false) -> void:
	points_to_win = points
	rounds_to_win = rounds
	win_by_two = by_two

func transition(to: int) -> bool:
	if not (ALLOWED[state] as Array).has(to):
		return false
	var from := state
	state = to
	state_changed.emit(from, to)
	return true

func is_playing() -> bool:
	return state == State.PLAYING

func mark_ready() -> bool:
	return transition(State.READY)

func start_countdown() -> bool:
	return transition(State.COUNTDOWN)

func begin_play() -> bool:
	return state == State.COUNTDOWN and transition(State.PLAYING)

func pause() -> bool:
	if state in [State.COUNTDOWN, State.PLAYING, State.RESOLVING]:
		_paused_from = state
		return transition(State.PAUSED)
	return false

## Resuming from a pause in play or countdown re-runs a short countdown, so nobody is surprised by a live ball.
func resume() -> bool:
	if state != State.PAUSED:
		return false
	return transition(State.RESOLVING if _paused_from == State.RESOLVING else State.COUNTDOWN)

## Awards one point. Returns false (and changes nothing) when not playing or when this event id was already counted.
func award_point(player: int, event_id: String) -> bool:
	if state != State.PLAYING or player < 0 or player > 1:
		return false
	if _seen.has(event_id):
		return false
	_seen[event_id] = true
	scores[player] += 1
	score_changed.emit(player, scores[player])
	var other := 1 - player
	var lead := scores[player] - scores[other]
	if scores[player] >= points_to_win and (not win_by_two or lead >= 2):
		_round_winner = player
		round_wins[player] += 1
		transition(State.RESOLVING)
		round_won.emit(player)
	return true

## For games that decide the match by their own rules (a shoot-out): ends the whole match now. player -1 = draw.
func finish_match(player: int) -> bool:
	if state != State.PLAYING or player < -1 or player > 1:
		return false
	_round_winner = player
	if player >= 0:
		round_wins[player] += 1
	transition(State.RESOLVING)
	transition(State.MATCH_COMPLETE)
	match_won.emit(player)
	return true

## Called by the game once its celebration is done. Moves to ROUND_COMPLETE or MATCH_COMPLETE.
func advance() -> bool:
	if state != State.RESOLVING:
		return false
	var w := _round_winner
	if round_wins[w] >= rounds_to_win:
		transition(State.MATCH_COMPLETE)
		match_won.emit(w)
	else:
		transition(State.ROUND_COMPLETE)
	return true

func next_round() -> bool:
	if state != State.ROUND_COMPLETE:
		return false
	scores = [0, 0]
	round_no += 1
	_seen.clear()
	return transition(State.COUNTDOWN)

func winner() -> int:
	return _round_winner if state == State.MATCH_COMPLETE else -1

## Fresh match with the same settings (Play Again). Invalidates pending callbacks.
func restart() -> bool:
	if state == State.DISPOSED:
		return false
	generation += 1
	scores = [0, 0]
	round_wins = [0, 0]
	round_no = 1
	_round_winner = -1
	_seen.clear()
	var from := state
	state = State.READY
	state_changed.emit(from, State.READY)
	return true

func dispose() -> void:
	generation += 1
	if state != State.DISPOSED:
		transition(State.DISPOSED)
