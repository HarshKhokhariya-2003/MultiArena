extends ArenaScreen
## Game details + match setup: mode, difficulty, start. Remembers the last valid configuration.

var _id := ""
var _g: Dictionary
var _mode := "ai"
var _diff := "medium"
var _diff_row: HBoxContainer
var _start: Button
var _mode_btns: Dictionary = {}
var _diff_btns: Dictionary = {}
var _points := 7
var _rounds := 1
var _pt_btns: Dictionary = {}
var _rd_btns: Dictionary = {}
const OPTION_GAMES := ["pingPong", "spinnerBattle", "airHockey", "sumoBattle", "swordDuel", "snakeBattle", "racingCars", "penaltyShootout", "basketball", "miniGolf", "pool", "dotsAndBoxes", "navalBattle", "barrierBattle", "ticTacToe", "connectFour", "fiveInARow", "checkers", "chess", "rockPaperScissors", "quickTap", "memoryMatch", "hungryHippos", "tripleMatch", "numberClash", "lineThemUp", "tugOfWar"]
var _cycle: Dictionary = {}      # key -> {"values": Array, "names": Array, "index": int, "button": Button}
var _p2_row: Control
var _col: VBoxContainer

func _ready() -> void:
	_id = str(Router.args.get("game", "pingPong"))
	_g = Games.by_id.get(_id, Games.all[0])
	_mode = str(Router.args.get("mode", Save.data["last_match"]["mode"]))
	_diff = str(Save.data["last_match"]["difficulty"])
	build_base()
	# scrollable: games with many option rows are taller than the screen
	var root_box := VBoxContainer.new()
	root_box.set_anchors_preset(Control.PRESET_FULL_RECT)
	root_box.add_theme_constant_override("separation", 18)
	content.add_child(root_box)
	var scroll := ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	root_box.add_child(scroll)
	TouchScroll.attach(scroll)
	var col := VBoxContainer.new()
	col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	col.add_theme_constant_override("separation", 16)
	col.size_flags_vertical = Control.SIZE_EXPAND_FILL
	scroll.add_child(col)
	_col = col

	var top := HBoxContainer.new()
	col.add_child(top)
	var back := IconButton.new("back")
	back.pressed.connect(func() -> void: Router.go("res://scenes/collection/collection.tscn", {"mode": _mode}))
	top.add_child(back)

	var banner := Banner.new()
	banner.game = _g
	banner.custom_minimum_size = Vector2(0, 430 if OPTION_GAMES.has(_id) else 640)
	banner.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_cap_banner.call_deferred(banner)
	col.add_child(banner)

	var info := Label.new()
	info.text = _g["short"]
	info.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	info.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	info.theme_type_variation = "Body"
	info.add_theme_font_size_override("font_size", 32)
	info.add_theme_color_override("font_color", Tok.MUTED)
	col.add_child(info)

	var mode_track := PanelContainer.new()
	mode_track.theme_type_variation = "Track"
	col.add_child(mode_track)
	var modes := HBoxContainer.new()
	modes.add_theme_constant_override("separation", 8)
	mode_track.add_child(modes)
	for m in [["ai", "ONE PLAYER", "Seg"], ["local", "TWO PLAYERS", "Seg"]]:
		var b := Button.new()
		b.text = m[1]
		b.toggle_mode = true
		b.theme_type_variation = m[2]
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b.custom_minimum_size = Vector2(0, 112)
		var key: String = m[0]
		b.pressed.connect(func() -> void: _set_mode(key))
		modes.add_child(b)
		_mode_btns[key] = b

	var diff_track := PanelContainer.new()
	diff_track.theme_type_variation = "Track"
	col.add_child(diff_track)
	_diff_row = HBoxContainer.new()
	_diff_row.add_theme_constant_override("separation", 8)
	diff_track.add_child(_diff_row)
	for d in ["easy", "medium", "hard"]:
		var b := Button.new()
		b.theme_type_variation = "Seg"
		b.toggle_mode = true
		b.text = d.capitalize()
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b.custom_minimum_size = Vector2(0, 100)
		b.add_theme_font_size_override("font_size", 40)
		var key2: String = d
		b.pressed.connect(func() -> void: _set_diff(key2))
		_diff_row.add_child(b)
		_diff_btns[d] = b

	if OPTION_GAMES.has(_id):
		var saved: Dictionary = (Save.data.get("options", {}) as Dictionary).get(_id, {})
		_rounds = int(saved.get("rounds", 3 if (_id == "spinnerBattle" or _id == "sumoBattle" or _id == "swordDuel" or _id == "snakeBattle" or _id == "racingCars") else 1))
		if _id == "pingPong" or _id == "airHockey":
			_points = int(saved.get("points", 7))
			_add_option_row("First to" if _id == "pingPong" else "Goals to win", [5, 7, 11] if _id == "pingPong" else [3, 5, 7, 10], _pt_btns, func(v: int) -> void:
				_points = v
				_refresh())
			_add_option_row("Rounds", [1, 3, 5], _rd_btns, func(v: int) -> void:
				_rounds = v
				_refresh())
			if _id == "airHockey":
				var tids: Array = []
				var tnames: Array = []
				for t in AHThemes.LIST:
					tids.append(t["id"])
					tnames.append(t["name"])
				_vrow("theme", "Table", tids, tnames, str(saved.get("theme", "classic")))
		else:
			if _id != "penaltyShootout" and _id != "basketball" and _id != "miniGolf" and _id != "pool" and _id != "dotsAndBoxes" and _id != "navalBattle" and _id != "barrierBattle" and _id != "ticTacToe" and _id != "connectFour" and _id != "fiveInARow" and _id != "checkers" and _id != "chess" and _id != "rockPaperScissors" and _id != "quickTap" and _id != "memoryMatch" and _id != "hungryHippos" and _id != "tripleMatch" and _id != "numberClash" and _id != "lineThemUp" and _id != "tugOfWar":
				_add_option_row("Rounds", [1, 3, 5, 7], _rd_btns, func(v: int) -> void:
					_rounds = v
					_refresh())
			if _id == "penaltyShootout":
				_add_cycle_row("penMode", "Mode", PenData.MODES, PenData.MODE_NAMES, str(saved.get("penMode", "classic")))
				_add_cycle_row("kicks", "Target kicks", ["3", "5", "8"], ["3 kicks", "5 kicks", "8 kicks"], str(saved.get("kicks", "5")))
				_vrow("ball", "Your ball", PenData.ids(PenData.BALLS), PenData.names(PenData.BALLS), str(saved.get("ball", "classic")))
				_p2_row = _vrow("ball2", "Player 2 ball", PenData.ids(PenData.BALLS), PenData.names(PenData.BALLS), str(saved.get("ball2", "crimson")))
				_vrow("keeper", "Goalkeeper kit", PenData.ids(PenData.KEEPERS), PenData.names(PenData.KEEPERS), str(saved.get("keeper", "classic")))
				_vrow("arena", "Stadium", PenData.ids(PenData.STADIUMS), PenData.names(PenData.STADIUMS), str(saved.get("arena", "classic")))
				_add_cycle_row("guide", "Aim guide", ["on", "off"], ["On", "Off"], str(saved.get("guide", "on")))
			elif _id == "miniGolf":
				_vrow("course", "Course", GolfData.course_ids(), GolfData.course_names(), str(saved.get("course", "garden")))
				_add_cycle_row("holes", "Holes", ["3", "6"], ["3 holes", "6 holes"], str(saved.get("holes", "3")))
				_add_cycle_row("format", "Format", ["stroke", "match"], ["Stroke play (fewest strokes)", "Match play (most holes won)"], str(saved.get("format", "stroke")))
				_vrow("ball", "Your ball", GolfData.ball_ids(), GolfData.ball_names(), str(saved.get("ball", "classic")))
				_p2_row = _vrow("ball2", "Player 2 ball", GolfData.ball_ids(), GolfData.ball_names(), str(saved.get("ball2", "cherry")))
				_vrow("putter", "Putter", ["classic", "wood", "carbon", "gold", "ruby", "jade"], ["Classic steel", "Hickory", "Carbon", "Gold", "Ruby", "Jade"], str(saved.get("putter", "classic")))
				_add_cycle_row("assist", "Aim guide", ["short", "full", "off"], ["Short", "Full", "Off"], str(saved.get("assist", "short")))
			elif _id == "pool":
				_add_cycle_row("ruleset", "Game", ["eight", "nine"], ["8-Ball", "9-Ball"], str(saved.get("ruleset", "eight")))
				_add_cycle_row("racks", "Racks (best of)", ["1", "3", "5"], ["1 rack", "3 racks", "5 racks"], str(saved.get("racks", "1")))
				_vrow("table", "Table", PoolData.ids(PoolData.THEMES), PoolData.names(PoolData.THEMES), str(saved.get("table", "classic")))
				_vrow("cue", "Cue", PoolData.ids(PoolData.CUES), PoolData.names(PoolData.CUES), str(saved.get("cue", "maple")))
				_add_cycle_row("aid", "Aim guide", ["standard", "short", "full", "off"], ["Guide", "Short", "Full", "Off"], str(saved.get("aid", "standard")))
				_add_cycle_row("timer", "Shot clock", ["0", "20", "30", "45", "60"], ["Off", "20 seconds", "30 seconds", "45 seconds", "60 seconds"], str(saved.get("timer", "0")))
			elif _id == "dotsAndBoxes":
				_add_cycle_row("boxes", "Board size", ["3", "4", "5"], ["3 x 3 boxes (quick)", "4 x 4 boxes", "5 x 5 boxes (long)"], str(saved.get("boxes", "4")))
				_add_cycle_row("games", "Games (best of)", ["1", "3", "5"], ["1 game", "3 games", "5 games"], str(saved.get("games", "1")))
				_vrow("theme", "Paper", DotsData.ids(), DotsData.names(), str(saved.get("theme", "paper")))
				_add_cycle_row("first", "Who starts", ["you", "computer", "random"], ["You", "Computer", "Random"], str(saved.get("first", "you")))
			elif _id == "barrierBattle":
				_add_cycle_row("size", "Board size", ["9", "7"], ["9 x 9", "7 x 7 (quick)"], str(saved.get("size", "9")))
				_add_cycle_row("walls", "Barriers each", ["10", "8", "6"], ["10 barriers", "8 barriers", "6 barriers"], str(saved.get("walls", "10")))
				_add_cycle_row("games", "Games (best of)", ["1", "3", "5"], ["1 game", "3 games", "5 games"], str(saved.get("games", "1")))
				_vrow("theme", "Board", BarrierData.ids(), BarrierData.names(), str(saved.get("theme", "mint")))
				_add_cycle_row("first", "Who starts", ["you", "computer", "random"], ["You", "Computer", "Random"], str(saved.get("first", "you")))
			elif _id == "ticTacToe":
				_add_cycle_row("board", "Board", TttData.ids(TttData.BOARDS), TttData.names(TttData.BOARDS), str(saved.get("board", "classic")))
				_add_cycle_row("games", "Games (best of)", ["1", "3", "5"], ["1 game", "3 games", "5 games"], str(saved.get("games", "1")))
				_vrow("theme", "Theme", TttData.ids(TttData.THEMES), TttData.names(TttData.THEMES), str(saved.get("theme", "arcadeFlat")))
				_vrow("style", "Marks", TttData.ids(TttData.STYLES), TttData.names(TttData.STYLES), str(saved.get("style", "classic")))
				_add_cycle_row("first", "Who starts", ["you", "computer", "random"], ["You", "Computer", "Random"], str(saved.get("first", "you")))
				_add_cycle_row("timer", "Turn timer", ["0", "10", "20", "30", "60"], ["Off", "10 seconds", "20 seconds", "30 seconds", "60 seconds"], str(saved.get("timer", "0")))
				_add_cycle_row("undo", "Undo", ["off", "on"], ["Off", "On"], str(saved.get("undo", "off")))
				_add_cycle_row("hints", "Hints", ["off", "on"], ["Off", "On"], str(saved.get("hints", "off")))
				_add_cycle_row("practice", "Practice mode", ["off", "on"], ["Off", "On (hints, undo, no timer)"], str(saved.get("practice", "off")))
			elif _id == "connectFour":
				var bids: Array = []
				var bnames: Array = []
				for bd in C4Data.BOARDS:
					bids.append(bd["id"])
					bnames.append(bd["name"])
				var tids: Array = []
				var tnm: Array = []
				for th in C4Data.THEMES:
					tids.append(th["id"])
					tnm.append(th["name"])
				_add_cycle_row("board", "Board", bids, bnames, str(saved.get("board", "classic")))
				_add_cycle_row("games", "Games (best of)", ["1", "3", "5"], ["1 game", "3 games", "5 games"], str(saved.get("games", "1")))
				_vrow("theme", "Theme", tids, tnm, str(saved.get("theme", "classicBlue")))
				_vrow("style", "Discs", TttData.ids(C4Data.STYLES), TttData.names(C4Data.STYLES), str(saved.get("style", "classicSolid")))
				_add_cycle_row("first", "Who starts", ["you", "computer", "random"], ["You", "Computer", "Random"], str(saved.get("first", "you")))
				_add_cycle_row("timer", "Turn timer", ["0", "10", "20", "30", "60"], ["Off", "10 seconds", "20 seconds", "30 seconds", "60 seconds"], str(saved.get("timer", "0")))
				_add_cycle_row("undo", "Undo", ["off", "on"], ["Off", "On"], str(saved.get("undo", "off")))
				_add_cycle_row("hints", "Hints", ["off", "on"], ["Off", "On"], str(saved.get("hints", "off")))
				_add_cycle_row("practice", "Practice mode", ["off", "on"], ["Off", "On (hints, undo, no timer)"], str(saved.get("practice", "off")))
			elif _id == "fiveInARow":
				var gb: Array = []
				var gbn: Array = []
				for bd in G5Data.BOARDS:
					gb.append(bd["id"])
					gbn.append(bd["name"])
				var gv: Array = []
				var gvn: Array = []
				for vr in G5Data.VARIANTS:
					gv.append(vr["id"])
					gvn.append(vr["name"])
				var gt: Array = []
				var gtn: Array = []
				for th in G5Data.THEMES:
					gt.append(th["id"])
					gtn.append(th["name"])
				_add_cycle_row("board", "Board", gb, gbn, str(saved.get("board", "standard")))
				_add_cycle_row("rules", "Rules", gv, gvn, str(saved.get("rules", "freestyle")))
				_add_cycle_row("games", "Games (best of)", ["1", "3", "5"], ["1 game", "3 games", "5 games"], str(saved.get("games", "1")))
				_vrow("theme", "Theme", gt, gtn, str(saved.get("theme", "traditionalBamboo")))
				_vrow("style", "Stones", TttData.ids(G5Data.STYLES), TttData.names(G5Data.STYLES), str(saved.get("style", "traditional")))
				_add_cycle_row("first", "Who starts", ["you", "computer", "random"], ["You", "Computer", "Random"], str(saved.get("first", "you")))
				_add_cycle_row("confirm", "Confirm each stone", ["off", "on"], ["Off", "On (tap, then tap again)"], str(saved.get("confirm", "off")))
				_add_cycle_row("timer", "Turn timer", ["0", "10", "20", "30", "60"], ["Off", "10 seconds", "20 seconds", "30 seconds", "60 seconds"], str(saved.get("timer", "0")))
				_add_cycle_row("undo", "Undo", ["off", "on"], ["Off", "On"], str(saved.get("undo", "off")))
				_add_cycle_row("hints", "Hints", ["off", "on"], ["Off", "On"], str(saved.get("hints", "off")))
				_add_cycle_row("practice", "Practice mode", ["off", "on"], ["Off", "On (hints, undo, no timer)"], str(saved.get("practice", "off")))
			elif _id == "checkers":
				var cv: Array = []
				var cvn: Array = []
				for vr in CkData.VARIANTS:
					cv.append(vr["id"])
					cvn.append(vr["name"])
				var ct: Array = []
				var ctn: Array = []
				for th in CkData.THEMES:
					ct.append(th["id"])
					ctn.append(th["name"])
				var cp: Array = []
				var cpn: Array = []
				for ps in CkData.STYLES:
					cp.append(ps["id"])
					cpn.append(ps["name"])
				_add_cycle_row("variant", "Variant", cv, cvn, str(saved.get("variant", "american")))
				_add_cycle_row("strength", "Computer strength", ["auto", "beginner", "easy", "medium", "hard", "expert"], ["From the level above", "Beginner", "Easy", "Medium", "Hard", "Expert"], str(saved.get("strength", "auto")))
				_add_cycle_row("side", "You play", ["first", "second", "random"], ["First (bottom)", "Second (top)", "Random"], str(saved.get("side", "first")))
				_vrow("theme", "Board", ct, ctn, str(saved.get("theme", "classicWood")))
				_vrow("pieces", "Pieces", cp, cpn, str(saved.get("pieces", "wooden")))
				_add_cycle_row("undo", "Undo", ["off", "on"], ["Off", "On"], str(saved.get("undo", "off")))
				_add_cycle_row("hints", "Hints", ["off", "on"], ["Off", "On"], str(saved.get("hints", "off")))
				_add_cycle_row("practice", "Practice mode", ["off", "on"], ["Off", "On (hints and undo)"], str(saved.get("practice", "off")))
			elif _id == "chess":
				var chc: Array = []
				var chcn: Array = []
				for ck in ChessData.CLOCKS:
					chc.append(ck["id"])
					chcn.append(ck["name"])
				var cht: Array = []
				var chtn: Array = []
				for th in ChessData.THEMES:
					cht.append(th["id"])
					chtn.append(th["name"])
				var chp: Array = []
				var chpn: Array = []
				for ps in ChessData.STYLES:
					chp.append(ps["id"])
					chpn.append(ps["name"])
				_add_cycle_row("strength", "Computer strength", ["auto", "beginner", "easy", "medium", "hard", "expert"], ["From the level above", "Beginner", "Easy", "Medium", "Hard", "Expert"], str(saved.get("strength", "auto")))
				_add_cycle_row("side", "You play", ["white", "black", "random"], ["White", "Black", "Random"], str(saved.get("side", "white")))
				_add_cycle_row("clock", "Clock", chc, chcn, str(saved.get("clock", "none")))
				_vrow("theme", "Board", cht, chtn, str(saved.get("theme", "walnut")))
				_vrow("pieces", "Pieces", chp, chpn, str(saved.get("pieces", "staunton")))
				_add_cycle_row("undo", "Undo", ["off", "on"], ["Off", "On"], str(saved.get("undo", "off")))
				_add_cycle_row("hints", "Hints", ["off", "on"], ["Off", "On"], str(saved.get("hints", "off")))
				_add_cycle_row("practice", "Practice mode", ["off", "on"], ["Off", "On (hints, undo, no clock)"], str(saved.get("practice", "off")))
			elif _id == "rockPaperScissors":
				_add_cycle_row("variant", "Rules", ["standard", "advanced"], ["Classic three hands", "With Lizard and Spock"], str(saved.get("variant", "standard")))
				_add_cycle_row("bestOf", "Match", ["3", "5", "7", "11", "0"], ["Best of 3", "Best of 5", "Best of 7", "Best of 11", "Endless"], str(saved.get("bestOf", "3")))
				_add_cycle_row("strength", "Computer strength", ["auto", "beginner", "easy", "medium", "hard", "expert"], ["From the level above", "Beginner", "Easy", "Medium", "Hard", "Expert"], str(saved.get("strength", "auto")))
				_p2_row = _add_cycle_row("select", "Two players", ["private", "opposing"], ["Take turns (pass the device)", "Both at once (opposite edges)"], str(saved.get("select", "private")))
				_add_cycle_row("timer", "Pick timer", ["0", "5", "10"], ["Off", "5 seconds", "10 seconds"], str(saved.get("timer", "0")))
				_vrow("hands", "Hands", RpsData.ids(RpsData.HANDS), RpsData.names(RpsData.HANDS), str(saved.get("hands", "classic")))
				_vrow("stage", "Stage", RpsData.ids(RpsData.STAGES), RpsData.names(RpsData.STAGES), str(saved.get("stage", "classic")))
				_add_cycle_row("motion", "Animation", ["full", "quick"], ["Full", "Quick"], str(saved.get("motion", "full")))
			elif _id == "quickTap":
				var qm: Array = QtConfig.MODES
				var qmn: Array = []
				for k in qm:
					qmn.append(QtConfig.MODE_NAMES[k])
				_add_cycle_row("play", "Challenge", qm, qmn, str(saved.get("play", "duel")))
				_add_cycle_row("strength", "Computer strength", ["auto", "beginner", "easy", "medium", "hard", "expert"], ["From the level above", "Beginner", "Easy", "Medium", "Hard", "Expert"], str(saved.get("strength", "auto")))
				_add_cycle_row("count", "Rounds (duel, colour, precision)", ["3", "5", "7", "9"], ["Best of 3", "Best of 5", "Best of 7", "Best of 9"], str(saved.get("count", "5")))
				_add_cycle_row("seconds", "Time (speed, targets)", ["5", "10", "15", "30", "45", "60"], ["5 s (targets: 30 s)", "10 s (targets: 30 s)", "15 s (targets: 30 s)", "30 s", "45 s (speed: 30 s)", "60 s (speed: 30 s)"], str(saved.get("seconds", "10")))
				_add_cycle_row("falseStart", "False start", ["lose", "penalty", "redo"], ["Lose the round", "+400 ms penalty", "Replay the round"], str(saved.get("falseStart", "lose")))
				_add_cycle_row("signal", "GO signal", ["visual", "audio"], ["Screen turns green", "Sound only"], str(saved.get("signal", "visual")))
				_vrow("stage", "Stage", QtConfig.stage_ids(), QtConfig.stage_names(), str(saved.get("stage", "arcade")))
				_add_cycle_row("motion", "Animation", ["full", "quick"], ["Full", "Quick"], str(saved.get("motion", "full")))
			elif _id == "memoryMatch":
				var mmn: Array = []
				for k in MmConfig.MODES:
					mmn.append(MmConfig.MODE_NAMES[k])
				_add_cycle_row("play", "Game", MmConfig.MODES, mmn, str(saved.get("play", "versus")))
				var bn: Array = []
				for k in MmConfig.BOARD_IDS:
					bn.append(MmConfig.BOARDS[k]["label"])
				_add_cycle_row("board", "Board", MmConfig.BOARD_IDS, bn, str(saved.get("board", "medium")))
				_add_cycle_row("strength", "Computer strength", ["auto", "beginner", "easy", "medium", "hard", "expert"], ["From the level above", "Beginner", "Easy", "Medium", "Hard", "Expert"], str(saved.get("strength", "auto")))
				_add_cycle_row("turnRule", "After a match (Versus)", ["again", "alternate"], ["Play again", "Turn passes"], str(saved.get("turnRule", "again")))
				_add_cycle_row("timeLimit", "Time Attack clock", ["30", "45", "60", "90", "120", "180", "300"], ["30 seconds", "45 seconds", "1 minute", "1.5 minutes", "2 minutes", "3 minutes", "5 minutes"], str(saved.get("timeLimit", "90")))
				_add_cycle_row("moveRule", "Limited Moves", ["relaxed", "normal", "tight"], ["Relaxed", "Normal", "Tight"], str(saved.get("moveRule", "normal")))
				var cl: Array = []
				var cn: Array = []
				for k in MmConfig.LADDER.size():
					cl.append(str(k + 1))
					cn.append("Level %d: %s" % [k + 1, MmConfig.LADDER[k][4]])
				_add_cycle_row("challenge", "Ladder level", cl, cn, str(saved.get("challenge", "1")))
				_vrow("collection", "Cards", MmFaces.ids(), MmFaces.names(), str(saved.get("collection", "animals")))
				_vrow("env", "Table", MmEnv.ids(), MmEnv.names(), str(saved.get("env", "wood")))
				_add_cycle_row("motion", "Animation", ["full", "quick"], ["Full", "Quick"], str(saved.get("motion", "full")))
			elif _id == "hungryHippos":
				_add_cycle_row("strength", "Computer strength", ["auto", "beginner", "easy", "medium", "hard", "expert"], ["From the level above", "Beginner", "Easy", "Medium", "Hard", "Expert"], str(saved.get("strength", "auto")))
				_add_cycle_row("seconds", "Time", ["30", "60", "90", "120"], ["30 seconds", "1 minute", "1.5 minutes", "2 minutes"], str(saved.get("seconds", "60")))
				_add_cycle_row("marbles", "Marbles", ["few", "normal", "many"], ["A few", "Normal", "Lots"], str(saved.get("marbles", "normal")))
				_add_cycle_row("speedup", "Marbles speed up", ["on", "off"], ["Yes", "No"], str(saved.get("speedup", "on")))
				_vrow("arena", "Bowl", HhConfig.arena_ids(), HhConfig.arena_names(), str(saved.get("arena", "wood")))
				_add_cycle_row("motion", "Animation", ["full", "quick"], ["Full", "Quick"], str(saved.get("motion", "full")))
			elif _id == "tripleMatch":
				_add_cycle_row("strength", "Computer strength", ["auto", "beginner", "easy", "medium", "hard", "expert"], ["From the level above", "Beginner", "Easy", "Medium", "Hard", "Expert"], str(saved.get("strength", "auto")))
				_add_cycle_row("seconds", "Time", ["60", "90", "120", "180"], ["1 minute", "1.5 minutes", "2 minutes", "3 minutes"], str(saved.get("seconds", "90")))
				_add_cycle_row("size", "Board", ["small", "normal", "large"], ["Small (4 x 4)", "Normal (5 x 5)", "Large (6 x 6)"], str(saved.get("size", "normal")))
				_add_cycle_row("kinds", "Kinds of objects", ["easy", "normal", "hard"], ["5 kinds", "6 kinds", "7 kinds"], str(saved.get("kinds", "normal")))
				_vrow("theme", "Look", TmConfig.theme_ids(), TmConfig.theme_names(), str(saved.get("theme", "mint")))
				_add_cycle_row("motion", "Animation", ["full", "quick"], ["Full", "Quick"], str(saved.get("motion", "full")))
			elif _id == "numberClash":
				_add_cycle_row("strength", "Computer strength", ["auto", "beginner", "easy", "medium", "hard", "expert"], ["From the level above", "Beginner", "Easy", "Medium", "Hard", "Expert"], str(saved.get("strength", "auto")))
				_add_cycle_row("count", "Rounds", ["5", "8", "12"], ["5 rounds", "8 rounds", "12 rounds"], str(saved.get("count", "8")))
				_add_cycle_row("maxnum", "Biggest number", ["9", "15", "25"], ["Up to 9", "Up to 15", "Up to 25"], str(saved.get("maxnum", "15")))
				_vrow("look", "Look", NcConfig.theme_ids(), NcConfig.theme_names(), str(saved.get("look", "ocean")))
			elif _id == "lineThemUp":
				_add_cycle_row("strength", "Computer strength", ["auto", "beginner", "easy", "medium", "hard", "expert"], ["From the level above", "Beginner", "Easy", "Medium", "Hard", "Expert"], str(saved.get("strength", "auto")))
				_add_cycle_row("goal", "First to", ["3", "5", "8"], ["3 lines", "5 lines", "8 lines"], str(saved.get("goal", "5")))
				_add_cycle_row("board", "Board", ["5", "6", "7"], ["5 x 5", "6 x 6", "7 x 7"], str(saved.get("board", "6")))
				_add_cycle_row("len", "Line length", ["3", "4"], ["3 in a row", "4 in a row"], str(saved.get("len", "3")))
				_add_cycle_row("colors", "Colours", ["3", "4"], ["3 colours", "4 colours"], str(saved.get("colors", "3")))
				_add_cycle_row("diag", "Diagonal lines", ["on", "off"], ["Count", "Do not count"], str(saved.get("diag", "on")))
				_vrow("look", "Look", LtuConfig.look_ids(), LtuConfig.look_names(), str(saved.get("look", "wood")))
			elif _id == "tugOfWar":
				_add_cycle_row("strength", "Computer strength", ["auto", "beginner", "easy", "medium", "hard", "expert"], ["From the level above", "Beginner", "Easy", "Medium", "Hard", "Expert"], str(saved.get("strength", "auto")))
				_add_cycle_row("bestof", "Match", ["1", "3", "5"], ["One round", "Best of 3", "Best of 5"], str(saved.get("bestof", "3")))
				_add_cycle_row("time", "Round time", ["15", "20", "30", "45"], ["15 seconds", "20 seconds", "30 seconds", "45 seconds"], str(saved.get("time", "20")))
				_add_cycle_row("stamina", "Stamina", ["on", "off"], ["On: fast tapping tires you", "Off: just tap"], str(saved.get("stamina", "on")))
				_vrow("look", "Look", TwConfig.look_ids(), TwConfig.look_names(), str(saved.get("look", "meadow")))
			elif _id == "navalBattle":
				_add_cycle_row("board", "Board size", ["10", "8"], ["10 x 10", "8 x 8 (quick)"], str(saved.get("board", "10")))
				_add_cycle_row("fleet", "Fleet", ["classic", "quick", "armada"], ["Classic (5 ships)", "Quick (3 ships)", "Armada (7 ships)"], str(saved.get("fleet", "classic")))
				_add_cycle_row("afterhit", "After a hit", ["pass", "again"], ["Turn passes", "Shoot again"], str(saved.get("afterhit", "pass")))
				_add_cycle_row("games", "Battles (best of)", ["1", "3", "5"], ["1 battle", "3 battles", "5 battles"], str(saved.get("games", "1")))
				_vrow("theme", "Waters", NavalData.ids(), NavalData.names(), str(saved.get("theme", "ocean")))
			elif _id == "basketball":
				_add_cycle_row("bbMode", "Mode", BbData.MODES, BbData.MODE_NAMES, str(saved.get("bbMode", "classic")))
				_add_cycle_row("shots", "Shots each", ["5", "10", "15", "20"], ["5 shots", "10 shots", "15 shots", "20 shots"], str(saved.get("shots", "10")))
				_add_cycle_row("seconds", "Time Attack length", ["30", "60", "90"], ["30 seconds", "60 seconds", "90 seconds"], str(saved.get("seconds", "60")))
				_add_cycle_row("spots", "Shooting spots", BbData.SET_IDS, BbData.SET_NAMES, str(saved.get("spots", "mixed")))
				_vrow("ball", "Your ball", BbData.ids(BbData.BALLS), BbData.names(BbData.BALLS), str(saved.get("ball", "classic")))
				_p2_row = _vrow("ball2", "Player 2 ball", BbData.ids(BbData.BALLS), BbData.names(BbData.BALLS), str(saved.get("ball2", "crimson")))
				_vrow("arena", "Court", BbData.ids(BbData.COURTS), BbData.names(BbData.COURTS), str(saved.get("arena", "arena")))
				_add_cycle_row("guide", "Aim guide", ["on", "off"], ["On", "Off"], str(saved.get("guide", "on")))
			elif _id == "spinnerBattle":
				var ids: Array = []
				var names: Array = []
				for c in SBData.CHARACTERS:
					ids.append(c["id"])
					names.append(c["name"])
				_vrow("spinner", "Your spinner", ids, names, str(saved.get("spinner", "balance")))
				_p2_row = _vrow("spinner2", "Player 2", ids, names, str(saved.get("spinner2", "balance")))
				var aids: Array = []
				var anames: Array = []
				for a in SBData.ARENAS:
					aids.append(a["id"])
					anames.append(a["name"])
				_vrow("arena", "Arena", aids, anames, str(saved.get("arena", "classic")))
			elif _id == "snakeBattle":
				_add_cycle_row("snakeMode", "Mode", SnakeData.MODES, SnakeData.MODE_NAMES, str(saved.get("snakeMode", "classic")))
				var kids: Array = []
				var knames: Array = []
				for c in SnakeData.SKINS:
					kids.append(c["id"])
					knames.append(c["name"])
				_vrow("skin", "Your snake", kids, knames, str(saved.get("skin", "crimson")))
				_p2_row = _vrow("skin2", "Player 2", kids, knames, str(saved.get("skin2", "ocean")))
				var nids: Array = []
				var nnames: Array = []
				for a in SnakeData.ARENAS:
					nids.append(a["id"])
					nnames.append(a["name"])
				_vrow("arena", "Arena", nids, nnames, str(saved.get("arena", "garden")))
			elif _id == "racingCars":
				_add_cycle_row("raceMode", "Race type", ["quick", "trial"], ["Race", "Time Trial (solo)"], str(saved.get("raceMode", "quick")))
				_add_cycle_row("laps", "Laps", ["1", "2", "3", "5"], ["1 lap", "2 laps", "3 laps", "5 laps"], str(saved.get("laps", "3")))
				_vrow("arena", "Track", RacingData.track_ids(), RacingData.track_names(), str(saved.get("arena", "rookie")))
				var carids: Array = []
				var carnames: Array = []
				for cm in RacingData.CARS:
					carids.append(cm["id"])
					carnames.append(cm["name"])
				_vrow("car", "Your car", carids, carnames, str(saved.get("car", "roadster")))
				_p2_row = _vrow("car2", "Player 2 car", carids, carnames, str(saved.get("car2", "turbo")))
				_add_cycle_row("auto", "Auto-accelerate", ["off", "on"], ["Off (use Gas)", "On"], str(saved.get("auto", "off")))
			elif _id == "swordDuel":
				var wids: Array = []
				var wnames: Array = []
				for c in SwordData.CHARACTERS:
					wids.append(c["id"])
					wnames.append(c["name"])
				_vrow("fighter", "Your fighter", wids, wnames, str(saved.get("fighter", "champion")))
				_p2_row = _vrow("fighter2", "Player 2", wids, wnames, str(saved.get("fighter2", "champion")))
				var xids: Array = []
				var xnames: Array = []
				for a in SwordData.ARENAS:
					xids.append(a["id"])
					xnames.append(a["name"])
				_vrow("arena", "Arena", xids, xnames, str(saved.get("arena", "courtyard")))
				_add_cycle_row("seconds", "Round time", ["0", "60", "90", "120"], ["No limit", "60 seconds", "90 seconds", "120 seconds"], str(saved.get("seconds", "0")))
			else:
				var fids: Array = []
				var fnames: Array = []
				for c in SumoData.CHARACTERS:
					fids.append(c["id"])
					fnames.append(c["name"])
				_vrow("fighter", "Your wrestler", fids, fnames, str(saved.get("fighter", "master")))
				_p2_row = _vrow("fighter2", "Player 2", fids, fnames, str(saved.get("fighter2", "master")))
				var sids: Array = []
				var snames: Array = []
				for a in SumoData.ARENAS:
					sids.append(a["id"])
					snames.append(a["name"])
				_vrow("arena", "Ring", sids, snames, str(saved.get("arena", "dojo")))

	var how_btn := Button.new()
	how_btn.theme_type_variation = "Row"
	how_btn.alignment = HORIZONTAL_ALIGNMENT_RIGHT
	how_btn.custom_minimum_size = Vector2(0, 92)
	how_btn.text = "Show  ›"
	var hbl := Label.new()
	hbl.text = "HOW TO PLAY"
	hbl.add_theme_font_override("font", Tok.FONT_BOLD)
	hbl.add_theme_font_size_override("font_size", 38)
	hbl.add_theme_color_override("font_color", Tok.IVORY)
	hbl.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	hbl.offset_left = 28
	hbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	hbl.mouse_filter = Control.MOUSE_FILTER_IGNORE
	how_btn.add_child(hbl)
	col.add_child(how_btn)
	var how := PanelContainer.new()
	how.visible = false
	col.add_child(how)
	how_btn.pressed.connect(func() -> void:
		how.visible = not how.visible
		how_btn.text = "Hide  ›" if how.visible else "Show  ›")
	var hv := VBoxContainer.new()
	hv.add_theme_constant_override("separation", 12)
	how.add_child(hv)
	var n := 1
	for line in _g.get("how", []):
		var t := Label.new()
		t.text = "%d   %s" % [n, line]
		t.theme_type_variation = "Body"
		t.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		t.add_theme_font_size_override("font_size", 30)
		hv.add_child(t)
		n += 1
	var wl := Label.new()
	wl.text = str(_g.get("win", ""))
	wl.theme_type_variation = "Caption"
	wl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	hv.add_child(wl)
	var status := Games.status(_g)
	_start = make_button("START", "ButtonGold", 160)
	if status != "ready":
		_start.disabled = true
		_start.text = "REBUILDING IN GODOT" if status == "rebuilding" else "COMING SOON"
		_start.add_theme_font_size_override("font_size", 44)
	_start.pressed.connect(_on_start)
	root_box.add_child(_start)
	_refresh()

func _add_option_row(title: String, values: Array, store: Dictionary, on_pick: Callable) -> void:
	var outer := HBoxContainer.new()
	outer.add_theme_constant_override("separation", 16)
	var lab := Label.new()
	lab.text = title
	lab.theme_type_variation = "Body"
	lab.custom_minimum_size = Vector2(240, 0)
	lab.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	lab.add_theme_font_size_override("font_size", 30)
	lab.add_theme_color_override("font_color", Tok.MUTED)
	outer.add_child(lab)
	var tr := PanelContainer.new()
	tr.theme_type_variation = "Track"
	tr.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	outer.add_child(tr)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 8)
	tr.add_child(row)
	for v in values:
		var b := Button.new()
		b.theme_type_variation = "Seg"
		b.toggle_mode = true
		b.text = str(v)
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b.custom_minimum_size = Vector2(0, 84)
		b.add_theme_font_size_override("font_size", 38)
		var val: int = v
		b.pressed.connect(func() -> void: on_pick.call(val))
		row.add_child(b)
		store[v] = b
	_col.add_child(outer)

func _add_cycle_row(key: String, title: String, values: Array, names: Array, current: String) -> Control:
	var b := Button.new()
	b.theme_type_variation = "Row"
	b.alignment = HORIZONTAL_ALIGNMENT_RIGHT
	b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b.custom_minimum_size = Vector2(0, 92)
	var tl := Label.new()
	tl.text = title
	tl.theme_type_variation = "Body"
	tl.add_theme_font_size_override("font_size", 30)
	tl.add_theme_color_override("font_color", Tok.MUTED)
	tl.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	tl.offset_left = 28
	tl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	tl.mouse_filter = Control.MOUSE_FILTER_IGNORE
	b.add_child(tl)
	var idx := maxi(0, values.find(current))
	_cycle[key] = {"values": values, "names": names, "index": idx, "button": b, "title": title}
	b.pressed.connect(func() -> void:
		var c: Dictionary = _cycle[key]
		c["index"] = (int(c["index"]) + 1) % (c["values"] as Array).size()
		_refresh())
	_col.add_child(b)
	return b

## Visual selector: a wrapped grid of preview cards (image + name) for one choice. Uses the same `_cycle` store as the text rows,
## so saving and starting work unchanged. `tex_fn(value) -> Texture2D` supplies the preview (null = text only).
## Picture selector for setting `key` of the current game: previews come from SetupPreviews (the same art the game draws).
func _vrow(key: String, title: String, values: Array, names: Array, current: String) -> Control:
	var g := _id
	return _add_pick_row(key, title, values, names, current, func(id: Variant) -> Texture2D: return SetupPreviews.texture(g, key, str(id)), SetupPreviews.card_height(g, key))

## Check badge on the selected card.
class PickBadge extends Control:
	func _draw() -> void:
		var c := size * 0.5
		draw_circle(c, minf(size.x, size.y) * 0.5, Tok.INK_DEEP)
		draw_circle(c, minf(size.x, size.y) * 0.5 - 3.0, Tok.GOLD)
		draw_polyline(PackedVector2Array([c + Vector2(-8, 0), c + Vector2(-2, 7), c + Vector2(9, -7)]), Tok.INK_DEEP, 4.0, true)

## Visual selector: a title with the chosen name beside it and one horizontally scrolling row of preview cards. It shares the `_cycle`
## store with the text rows, so saving and starting work unchanged. `tex_fn(value) -> Texture2D` supplies the preview (null = name only).
func _add_pick_row(key: String, title: String, values: Array, names: Array, current: String, tex_fn: Callable, ph: int = 112) -> Control:
	var box := VBoxContainer.new()
	box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	box.add_theme_constant_override("separation", 8)
	var head := HBoxContainer.new()
	box.add_child(head)
	var tl := Label.new()
	tl.text = title
	tl.theme_type_variation = "Body"
	tl.add_theme_font_size_override("font_size", 30)
	tl.add_theme_color_override("font_color", Tok.MUTED)
	tl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	head.add_child(tl)
	var chosen := Label.new()
	chosen.add_theme_font_override("font", Tok.FONT_BOLD)
	chosen.add_theme_font_size_override("font_size", 32)
	chosen.add_theme_color_override("font_color", Tok.GOLD)
	chosen.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	head.add_child(chosen)
	var sc := ScrollContainer.new()
	sc.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_AUTO
	sc.custom_minimum_size = Vector2(0, ph + 100)
	box.add_child(sc)
	TouchScroll.attach(sc)
	var flow := HBoxContainer.new()
	flow.add_theme_constant_override("separation", 12)
	sc.add_child(flow)
	var idx := maxi(0, values.find(current))
	var cards: Array[Button] = []
	_cycle[key] = {"values": values, "names": names, "index": idx, "button": null, "title": title, "cards": cards, "chosen": chosen}
	# Card width follows the first preview's shape (tall golf holes are narrow, boards are wide).
	var first: Texture2D = tex_fn.call(values[0]) if not values.is_empty() else null
	var aspect := 1.5
	if first != null and first.get_height() > 0:
		aspect = float(first.get_width()) / float(first.get_height())
	var cw := clampi(int(ph * aspect) + 28, 150, 250)
	for i in values.size():
		var b := Button.new()
		b.theme_type_variation = "Seg"
		b.toggle_mode = true
		b.custom_minimum_size = Vector2(cw, ph + 86)
		var pic := TextureRect.new()
		pic.texture = tex_fn.call(values[i])
		pic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		pic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		pic.mouse_filter = Control.MOUSE_FILTER_IGNORE
		pic.set_anchors_preset(Control.PRESET_FULL_RECT)
		pic.offset_left = 10
		pic.offset_right = -10
		pic.offset_top = 10
		pic.offset_bottom = -74
		b.add_child(pic)
		var nm := Label.new()
		nm.text = str(names[i])
		nm.add_theme_font_override("font", Tok.FONT_BOLD)
		nm.add_theme_font_size_override("font_size", 24)
		nm.add_theme_color_override("font_color", Tok.IVORY)
		nm.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		nm.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		nm.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		nm.max_lines_visible = 2
		nm.mouse_filter = Control.MOUSE_FILTER_IGNORE
		nm.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
		nm.offset_top = -70
		nm.offset_bottom = -4
		nm.offset_left = 6
		nm.offset_right = -6
		b.add_child(nm)
		var badge := PickBadge.new()
		badge.name = "Badge"
		badge.custom_minimum_size = Vector2(36, 36)
		badge.size = Vector2(36, 36)
		badge.mouse_filter = Control.MOUSE_FILTER_IGNORE
		badge.set_anchors_preset(Control.PRESET_TOP_RIGHT)
		badge.offset_left = -44
		badge.offset_right = -8
		badge.offset_top = 8
		badge.offset_bottom = 44
		b.add_child(badge)
		var ii := i
		b.pressed.connect(func() -> void:
			(_cycle[key] as Dictionary)["index"] = ii
			_refresh())
		flow.add_child(b)
		cards.append(b)
	_col.add_child(box)
	_reveal_selected.call_deferred(sc, cards, idx)
	return box

## Short pages let the banner grow to use the spare height, but not so far that the cover art is cropped hard.
func _cap_banner(b: Control) -> void:
	if not is_inside_tree():
		return
	await get_tree().process_frame
	if not is_inside_tree():
		return
	await get_tree().process_frame
	if not is_inside_tree():
		return
	if is_instance_valid(b) and b.size.y > 560.0:
		b.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
		b.custom_minimum_size.y = 560.0

## Bring the saved selection into view (the row can be wider than the screen).
func _reveal_selected(sc: ScrollContainer, cards: Array[Button], idx: int) -> void:
	if not is_inside_tree():
		return
	await get_tree().process_frame
	if not is_inside_tree():
		return
	await get_tree().process_frame
	if not is_inside_tree():
		return
	if not is_instance_valid(sc) or idx < 0 or idx >= cards.size():
		return
	var c := cards[idx]
	if c.position.x + c.size.x > sc.size.x:
		sc.scroll_horizontal = int(c.position.x + c.size.x - sc.size.x + 24.0)

func _set_mode(m: String) -> void:
	_mode = m
	_refresh()

func _set_diff(d: String) -> void:
	_diff = d
	_refresh()

func _refresh() -> void:
	for k in _mode_btns:
		var b: Button = _mode_btns[k]
		b.button_pressed = k == _mode
	_diff_row.get_parent().visible = _mode == "ai"
	for k in _diff_btns:
		(_diff_btns[k] as Button).button_pressed = k == _diff
	for k in _cycle:
		var c: Dictionary = _cycle[k]
		if c.has("cards"):
			for ci in (c["cards"] as Array).size():
				var cb := (c["cards"] as Array)[ci] as Button
				cb.set_pressed_no_signal(ci == int(c["index"]))
				var bd := cb.get_node_or_null("Badge")
				if bd != null:
					(bd as Control).visible = ci == int(c["index"])
			(c["chosen"] as Label).text = str((c["names"] as Array)[int(c["index"])])
		else:
			(c["button"] as Button).text = "%s  ›" % (c["names"] as Array)[int(c["index"])]
	if _p2_row != null:
		_p2_row.visible = _mode == "local"
	for k in _pt_btns:
		(_pt_btns[k] as Button).button_pressed = k == _points
	for k in _rd_btns:
		(_rd_btns[k] as Button).button_pressed = k == _rounds

## The value currently chosen on every option row, by setting key (what Start passes to the game and saves).
func selected_values() -> Dictionary:
	var r := {}
	for k in _cycle:
		var c: Dictionary = _cycle[k]
		r[k] = (c["values"] as Array)[int(c["index"])]
	return r

func _on_start() -> void:
	Save.set_last_match(_mode, _diff)
	Save.add_recent(_id)
	if OPTION_GAMES.has(_id):
		var o: Dictionary = Save.data.get("options", {})
		var entry := {"points": _points, "rounds": _rounds}
		for k in _cycle:
			var c: Dictionary = _cycle[k]
			entry[k] = (c["values"] as Array)[int(c["index"])]
		o[_id] = entry
		Save.data["options"] = o
		Save.save_data()
	var scene := str(_g.get("scene", ""))
	if scene == "":
		push_warning("No Godot game scene for %s yet" % _id)
		return
	var args := {"game": _id, "mode": _mode, "difficulty": _diff, "points": _points, "rounds": (_rounds + 1) / 2}
	for k in _cycle:
		var c: Dictionary = _cycle[k]
		args[k] = (c["values"] as Array)[int(c["index"])]
	Router.go(scene, args)

class Banner extends Control:
	var game: Dictionary
	func _ready() -> void:
		var c := ThumbCard.new().setup(game["id"], 40.0)
		c.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		add_child(c)
		var ov := _Over.new()
		ov.game = game
		ov.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		ov.mouse_filter = Control.MOUSE_FILTER_IGNORE
		add_child(ov)
	class _Over extends Control:
		var game: Dictionary
		func _draw() -> void:
			draw_polygon(PackedVector2Array([Vector2(0, size.y * 0.5), Vector2(size.x, size.y * 0.5), Vector2(size.x, size.y), Vector2(0, size.y)]),
					PackedColorArray([Color(0, 0, 0, 0), Color(0, 0, 0, 0), Color(0.04, 0.07, 0.12, 0.88), Color(0.04, 0.07, 0.12, 0.88)]))
			var f := 104
			while Tok.FONT.get_string_size(game["title"], HORIZONTAL_ALIGNMENT_LEFT, -1, f).x > size.x - 80 and f > 48:
				f -= 4
			draw_string(Tok.FONT, Vector2(40, size.y - 62), str(game["title"]).to_upper(), HORIZONTAL_ALIGNMENT_LEFT, size.x - 80, f, Tok.IVORY)
			draw_string(Tok.BODY, Vector2(42, size.y - 22), str(game["category"]).to_upper(), HORIZONTAL_ALIGNMENT_LEFT, size.x - 80, 26, Tok.GOLD)
