class_name PoolRules
extends RefCounted
## Rules: 8-ball (BCA-style, called 8-ball) and 9-ball (WPA-style rotation, push-out, three-foul rule). Rules never look at rendering.

class State:
	var ruleset := "eight"
	var current := 0
	var on_table: Array[bool] = []
	var groups: Array = [null, null]     # "solids" / "stripes" / null
	var open := true
	var break_pending := true
	var ball_in_hand := true
	var hand_zone := "head"              # "any" or "head"
	var winner := -1
	var reason := ""
	var fouls: Array[int] = [0, 0]
	var push_out_available := false
	var push_out_choice_pending := false
	var shots := 0
	func clone() -> State:
		var s := State.new()
		s.ruleset = ruleset; s.current = current; s.on_table = on_table.duplicate(); s.groups = groups.duplicate()
		s.open = open; s.break_pending = break_pending; s.ball_in_hand = ball_in_hand; s.hand_zone = hand_zone
		s.winner = winner; s.reason = reason; s.fouls = fouls.duplicate(); s.push_out_available = push_out_available
		s.push_out_choice_pending = push_out_choice_pending; s.shots = shots
		return s

class Resolution:
	var state: State
	var foul := ""
	var continues := false
	var scored: Array[int] = []
	var respotted: Array[int] = []
	var assigned := ""
	var messages: Array[String] = []
	var warning := ""
	var break_legal := -1     # -1 not a break, 0 illegal, 1 legal

static func opponent(p: int) -> int:
	return 1 - p

static func initial(ruleset: String, starter: int = 0) -> State:
	var s := State.new()
	s.ruleset = ruleset
	s.current = starter
	for i in 16:
		s.on_table.append(true if ruleset == "eight" else i <= 9)
	s.open = ruleset == "eight"
	return s

static func resolve(state: State, rec: PoolSim.Record, called: int, push_out: bool) -> Resolution:
	return _resolve_eight(state, rec, called) if state.ruleset == "eight" else _resolve_nine(state, rec, push_out)

static func _group_of(id: int) -> String:
	if id >= 1 and id <= 7:
		return "solids"
	if id >= 9 and id <= 15:
		return "stripes"
	return ""

static func _group_cleared(s: State, g: String) -> bool:
	var from := 1 if g == "solids" else 9
	for i in range(from, from + 7):
		if s.on_table[i]:
			return false
	return true

static func _remove(arr: Array[int], v: int) -> void:
	var i := arr.find(v)
	if i >= 0:
		arr.remove_at(i)

static func _resolve_eight(before: State, rec: PoolSim.Record, called: int) -> Resolution:
	var s := before.clone()
	var me := before.current
	var them := opponent(me)
	var res := Resolution.new()
	res.state = s
	var object_pocketed: Array[int] = []
	for id in rec.pocketed_ids():
		if id != 0:
			object_pocketed.append(id)
	var is_break := before.break_pending
	var my_group = before.groups[me]
	var own_cleared: bool = (not before.open) and my_group != null and _group_cleared(before, my_group)
	var foul := ""
	# ---- foul detection ----
	if rec.cue_pocketed:
		foul = "Scratch: the cue ball was pocketed"
	elif rec.first_contact < 0:
		foul = "No ball was hit"
	elif is_break:
		pass
	elif before.open:
		if rec.first_contact == 8:
			foul = "Hit the 8-ball first on an open table"
	elif my_group != null:
		var fg := _group_of(rec.first_contact)
		if rec.first_contact == 8:
			if not own_cleared:
				foul = "Hit the 8-ball before clearing your group"
		elif fg != my_group:
			foul = "Hit your opponent's ball first"
	var any_pocket := false
	for id in object_pocketed:
		if id != 8:
			any_pocket = true
	if is_break:
		var legal := object_pocketed.size() > 0 or rec.object_balls_on_rail.size() >= 4
		res.break_legal = 1 if legal else 0
		if not legal and foul == "":
			foul = "Illegal break: fewer than four balls reached a cushion"
	elif foul == "" and not any_pocket and not object_pocketed.has(8) and not rec.rail_after_contact:
		foul = "No ball reached a cushion after contact"
	res.foul = foul
	# ---- the 8-ball ----
	if object_pocketed.has(8):
		if is_break:
			res.respotted.append(8)
			res.messages.append("8-ball on the break: re-spotted")
			_remove(object_pocketed, 8)
		else:
			for id in object_pocketed:
				s.on_table[id] = false
			var reason := ""
			var winner := them
			if foul != "":
				reason = "%s. The 8-ball dropped: you lose" % foul
			elif not own_cleared:
				reason = "The 8-ball was pocketed too early: you lose"
			else:
				var p8 := -1
				for p in rec.pocketed:
					if p.x == 8:
						p8 = p.y
				if called < 0 or called != p8:
					reason = "The 8-ball went into a different pocket than called: you lose"
				else:
					winner = me
					reason = "The 8-ball dropped in the called pocket: you win"
			s.winner = winner
			s.reason = reason
			s.break_pending = false
			s.ball_in_hand = false
			res.messages.append(reason)
			return res
	for id in object_pocketed:
		s.on_table[id] = false
	s.break_pending = false
	s.shots += 1
	if foul != "":
		res.messages.append(foul)
		s.current = them
		s.ball_in_hand = true
		s.hand_zone = "any"
		if is_break and (rec.cue_pocketed or res.break_legal == 0):
			s.hand_zone = "head"
		if is_break and rec.cue_pocketed and res.respotted.size() > 0:
			s.hand_zone = "head"
		for id in res.respotted:
			s.on_table[id] = true
		return res
	if s.open and not is_break:
		var first := -1
		for id in object_pocketed:
			if id != 8 and id != 0:
				first = id
				break
		if first >= 0:
			var g := _group_of(first)
			res.assigned = g
			s.groups[me] = g
			s.groups[them] = "stripes" if g == "solids" else "solids"
			s.open = false
			res.messages.append("You are %s" % g)
	var mg = s.groups[me]
	for id in object_pocketed:
		if id != 8 and id != 0 and (s.open or mg == null or _group_of(id) == mg):
			res.scored.append(id)
	for id in res.respotted:
		s.on_table[id] = true
	res.continues = (object_pocketed.size() > 0 or res.respotted.size() > 0) if is_break else res.scored.size() > 0
	s.ball_in_hand = false
	if not res.continues:
		s.current = them
	return res

static func _resolve_nine(before: State, rec: PoolSim.Record, push_out_req: bool) -> Resolution:
	var s := before.clone()
	var me := before.current
	var them := opponent(me)
	var res := Resolution.new()
	res.state = s
	var object_pocketed: Array[int] = []
	for id in rec.pocketed_ids():
		if id != 0:
			object_pocketed.append(id)
	var is_break := before.break_pending
	var lowest := 0
	for i in range(1, 10):
		if before.on_table[i]:
			lowest = i
			break
	var foul := ""
	var push_out := push_out_req and before.push_out_available and not is_break
	if rec.cue_pocketed:
		foul = "Scratch: the cue ball was pocketed"
	elif rec.first_contact < 0:
		foul = "No ball was hit"
	elif not push_out and rec.first_contact != lowest:
		foul = "Hit the %d first: the %d must be hit first" % [rec.first_contact, lowest]
	if is_break:
		var legal := object_pocketed.size() > 0 or rec.object_balls_on_rail.size() >= 4
		res.break_legal = 1 if legal else 0
		if not legal and foul == "":
			foul = "Illegal break: fewer than four balls reached a cushion"
	elif foul == "" and not push_out and object_pocketed.size() == 0 and not rec.rail_after_contact:
		foul = "No ball reached a cushion after contact"
	res.foul = foul
	s.break_pending = false
	s.shots += 1
	s.push_out_available = false
	s.push_out_choice_pending = false
	if push_out:
		for id in object_pocketed:
			s.on_table[id] = true
			res.respotted.append(id)
		res.messages.append("Push-out")
		if rec.cue_pocketed:
			s.fouls[me] += 1
			s.current = them
			s.ball_in_hand = true
			s.hand_zone = "any"
			res.messages.append(foul)
			return res
		s.current = them
		s.ball_in_hand = false
		s.push_out_choice_pending = true
		s.fouls[me] = 0
		res.foul = ""
		return res
	for id in object_pocketed:
		s.on_table[id] = false
	if foul != "":
		s.fouls[me] += 1
		res.messages.append(foul)
		if object_pocketed.has(9):
			s.on_table[9] = true
			res.respotted.append(9)
			res.messages.append("9-ball re-spotted")
		if s.fouls[me] >= 3:
			s.winner = them
			s.reason = "Three consecutive fouls: you lose the game"
			s.ball_in_hand = false
			res.messages.append(s.reason)
			return res
		if s.fouls[me] == 2:
			res.warning = "Warning: one more foul and you lose the game"
		s.current = them
		s.ball_in_hand = true
		s.hand_zone = "any"
		return res
	s.fouls[me] = 0
	if object_pocketed.has(9):
		s.winner = me
		s.reason = "The 9-ball dropped legally: you win"
		s.ball_in_hand = false
		res.scored = object_pocketed.duplicate()
		res.messages.append(s.reason)
		return res
	res.continues = object_pocketed.size() > 0
	res.scored = object_pocketed.duplicate()
	s.ball_in_hand = false
	if not res.continues:
		s.current = them
		if is_break:
			s.push_out_available = true
	return res

## After a push-out the opponent plays on (true) or hands the shot back (false).
static func choose_push_out(state: State, play: bool) -> State:
	var s := state.clone()
	s.push_out_choice_pending = false
	if not play:
		s.current = opponent(s.current)
	return s

## Ids the current player is allowed to hit first.
static func legal_targets(state: State) -> Array[int]:
	var out: Array[int] = []
	if state.ruleset == "nine":
		for i in range(1, 10):
			if state.on_table[i]:
				out.append(i)
				return out
		return out
	var g = state.groups[state.current]
	var all: Array[int] = []
	for i in range(1, 16):
		if i != 8 and state.on_table[i]:
			all.append(i)
	if state.open or g == null:
		return all
	var own: Array[int] = []
	var from := 1 if g == "solids" else 9
	for i in range(from, from + 7):
		if state.on_table[i]:
			own.append(i)
	if own.size() > 0:
		return own
	if state.on_table[8]:
		out.append(8)
	return out

## Balls of the shooter's group (8-ball) or still on the table (9-ball), for the HUD.
static func remaining_for(state: State, player: int) -> Array[int]:
	var out: Array[int] = []
	if state.ruleset == "nine":
		for i in range(1, 10):
			if state.on_table[i]:
				out.append(i)
		return out
	var g = state.groups[player]
	if g == null:
		return out
	var from := 1 if g == "solids" else 9
	for i in range(from, from + 7):
		if state.on_table[i]:
			out.append(i)
	return out

## A called pocket is needed only for the 8-ball once the shooter's group is cleared.
static func needs_call(state: State) -> bool:
	if state.ruleset != "eight" or state.open:
		return false
	var g = state.groups[state.current]
	if g == null:
		return false
	var from := 1 if g == "solids" else 9
	for i in range(from, from + 7):
		if state.on_table[i]:
			return false
	return state.on_table[8]

static func sync_table(state: State, balls: Array[PoolSim.Ball]) -> void:
	for b in balls:
		state.on_table[b.id] = b.live
