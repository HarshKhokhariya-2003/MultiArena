extends TestCase

func _playing(points: int = 3, rounds: int = 1, by_two: bool = false) -> MatchLifecycle:
	var l := MatchLifecycle.new(points, rounds, by_two)
	l.mark_ready(); l.start_countdown(); l.begin_play()
	return l

func test_legal_flow() -> void:
	var l := MatchLifecycle.new()
	eq(l.state, MatchLifecycle.State.LOADING, "starts LOADING")
	ok(not l.start_countdown(), "cannot countdown before READY")
	ok(l.mark_ready() and l.start_countdown() and l.begin_play(), "ready->countdown->playing")
	ok(not l.begin_play(), "cannot begin_play twice")
	ok(not l.transition(MatchLifecycle.State.MATCH_COMPLETE), "playing cannot jump to match complete")

func test_scoring_requires_playing_and_dedupes() -> void:
	var l := MatchLifecycle.new(3)
	ok(not l.award_point(0, "a"), "no points before play")
	l.mark_ready(); l.start_countdown(); l.begin_play()
	ok(l.award_point(0, "a"), "first event counts")
	ok(not l.award_point(0, "a"), "same event id is ignored")
	ok(not l.award_point(2, "x"), "invalid player ignored")
	eq(l.scores[0], 1, "score is 1")

func test_round_and_match_flow() -> void:
	var l := _playing(2, 2)
	var won: Array[int] = []
	l.round_won.connect(func(w: int) -> void: won.append(w))
	var m: Array[int] = []
	l.match_won.connect(func(w: int) -> void: m.append(w))
	l.award_point(0, "1"); l.award_point(0, "2")
	eq(l.state, MatchLifecycle.State.RESOLVING, "round resolved")
	ok(not l.award_point(1, "3"), "no scoring while resolving")
	l.advance()
	eq(l.state, MatchLifecycle.State.ROUND_COMPLETE, "round complete (best of 3 not over)")
	ok(l.next_round(), "next round")
	eq(l.scores, [0, 0] as Array[int], "scores reset for new round")
	eq(l.round_no, 2, "round counter")
	l.begin_play()
	l.award_point(0, "4"); l.award_point(0, "5")
	l.advance()
	eq(l.state, MatchLifecycle.State.MATCH_COMPLETE, "match complete after 2 round wins")
	eq(l.winner(), 0, "winner is player 1")
	eq(won.size(), 2, "two round_won signals")
	eq(m.size(), 1, "one match_won signal")

func test_win_by_two() -> void:
	var l := _playing(3, 1, true)
	l.award_point(0, "a"); l.award_point(1, "b"); l.award_point(0, "c"); l.award_point(1, "d"); l.award_point(0, "e")
	eq(l.state, MatchLifecycle.State.PLAYING, "3-2 is not enough with win by two")
	l.award_point(0, "f")
	eq(l.state, MatchLifecycle.State.RESOLVING, "4-2 wins")

func test_pause_resume_and_restart_generation() -> void:
	var l := _playing()
	ok(l.pause(), "pause from playing")
	ok(not l.award_point(0, "p"), "no scoring while paused")
	ok(l.resume(), "resume")
	eq(l.state, MatchLifecycle.State.COUNTDOWN, "resume re-runs a countdown")
	l.begin_play()
	var g := l.generation
	l.award_point(0, "z")
	ok(l.restart(), "restart")
	ok(l.generation == g + 1, "generation bumped so stale callbacks die")
	eq(l.scores, [0, 0] as Array[int], "scores cleared")
	ok(l.award_point(0, "z") == false, "not playing right after restart")
	l.start_countdown(); l.begin_play()
	ok(l.award_point(0, "z"), "event ids are fresh after restart")

func test_dispose_is_final() -> void:
	var l := _playing()
	l.dispose()
	eq(l.state, MatchLifecycle.State.DISPOSED, "disposed")
	ok(not l.restart() and not l.pause() and not l.award_point(0, "q"), "nothing works after dispose")

func test_finish_match_for_rule_based_games() -> void:
	var l := _playing()
	var seen: Array[int] = []
	l.match_won.connect(func(w: int) -> void: seen.append(w))
	ok(l.finish_match(1), "a shoot-out can end the match directly")
	eq(l.state, MatchLifecycle.State.MATCH_COMPLETE, "match complete")
	eq(l.winner(), 1, "winner recorded")
	eq(seen, [1] as Array[int], "match_won fired once")
	ok(not l.finish_match(0), "cannot finish twice")
	var d := _playing()
	ok(d.finish_match(-1) and d.state == MatchLifecycle.State.MATCH_COMPLETE, "a draw ends the match too")
