extends ArenaScreen
## Profile (name, avatar, colour), play statistics and recent match history. Everything is stored on this device.

var _name_edit: LineEdit
var _hero: AvatarView
var _save_btn: Button
var _avatar := "fox"
var _color := "coral"
var _avatar_views: Dictionary = {}
var _color_views: Dictionary = {}
var _clear_btn: Button
var _clear_armed := false

func _ready() -> void:
	build_base()
	var prof: Dictionary = Save.data["profile"]
	_avatar = str(prof.get("avatar", "fox"))
	_color = str(prof.get("color", "coral"))
	var outer := VBoxContainer.new()
	outer.set_anchors_preset(Control.PRESET_FULL_RECT)
	outer.add_theme_constant_override("separation", 24)
	content.add_child(outer)
	var top := HBoxContainer.new()
	top.add_theme_constant_override("separation", 24)
	outer.add_child(top)
	var back := IconButton.new("back")
	back.pressed.connect(func() -> void: Router.go("res://scenes/home/home.tscn"))
	top.add_child(back)
	var title := Label.new()
	title.text = "PROFILE"
	title.add_theme_font_size_override("font_size", 84)
	title.add_theme_constant_override("outline_size", 14)
	title.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	top.add_child(title)

	var scroll := ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	outer.add_child(scroll)
	TouchScroll.attach(scroll)
	var col := VBoxContainer.new()
	col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	col.add_theme_constant_override("separation", 26)
	scroll.add_child(col)

	_build_editor(col)
	_build_stats(col)
	_build_history(col)

func _label(text: String, size_: int, color: Color = Tok.IVORY, wrap: bool = false) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_size_override("font_size", size_)
	l.add_theme_color_override("font_color", color)
	if wrap:
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		l.custom_minimum_size = Vector2(300, 0)
	return l

func _panel(parent: Control) -> VBoxContainer:
	var p := PanelContainer.new()
	p.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	parent.add_child(p)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 16)
	p.add_child(v)
	return v

func _section(parent: Control, text: String) -> void:
	parent.add_child(_label(text.to_upper(), 40, Tok.GOLD))

# ---- name, avatar, colour -------------------------------------------------------------------
func _build_editor(col: Control) -> void:
	var v := _panel(col)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 28)
	v.add_child(row)
	_hero = AvatarView.new(_avatar, _color)
	_hero.custom_minimum_size = Vector2(240, 240)
	row.add_child(_hero)
	var right := VBoxContainer.new()
	right.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	right.alignment = BoxContainer.ALIGNMENT_CENTER
	right.add_theme_constant_override("separation", 12)
	row.add_child(right)
	right.add_child(_label("Your name", 34, Tok.MUTED))
	_name_edit = LineEdit.new()
	_name_edit.max_length = 12
	_name_edit.text = str((Save.data["profile"] as Dictionary).get("name", "You"))
	_name_edit.placeholder_text = "Your name"
	_name_edit.custom_minimum_size = Vector2(0, 110)
	_name_edit.add_theme_font_size_override("font_size", 52)
	_name_edit.text_changed.connect(func(_t: String) -> void: _refresh_save())
	_name_edit.text_submitted.connect(func(_t: String) -> void: _name_edit.release_focus())
	right.add_child(_name_edit)
	right.add_child(_label("Shown on scoreboards and results.", 28, Tok.MUTED, true))

	v.add_child(_label("Avatar", 34, Tok.MUTED))
	var ar := HBoxContainer.new()
	ar.add_theme_constant_override("separation", 14)
	v.add_child(ar)
	for id in AvatarView.IDS:
		var a := AvatarView.new(id, _color, true)
		a.custom_minimum_size = Vector2(120, 120)
		a.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		a.selected = id == _avatar
		var aid: String = id
		a.picked.connect(func() -> void:
			_avatar = aid
			_sync_pickers())
		ar.add_child(a)
		_avatar_views[id] = a
	v.add_child(_label("Colour", 34, Tok.MUTED))
	var cr := HBoxContainer.new()
	cr.add_theme_constant_override("separation", 14)
	v.add_child(cr)
	for id in AvatarView.COLORS.keys():
		var sw := AvatarView.new("none", id, true)
		sw.custom_minimum_size = Vector2(96, 96)
		sw.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		sw.selected = id == _color
		var cid: String = id
		sw.picked.connect(func() -> void:
			_color = cid
			_sync_pickers())
		cr.add_child(sw)
		_color_views[id] = sw
	_save_btn = make_button("SAVE PROFILE", "ButtonGreen", 120)
	_save_btn.add_theme_font_size_override("font_size", 46)
	_save_btn.pressed.connect(_save_profile)
	v.add_child(_save_btn)
	_refresh_save()

func _dirty() -> bool:
	var p: Dictionary = Save.data["profile"]
	return _name_edit.text.strip_edges() != str(p.get("name", "You")) or _avatar != str(p.get("avatar")) or _color != str(p.get("color"))

func _refresh_save() -> void:
	if _save_btn == null:
		return
	_save_btn.disabled = not _dirty()
	_save_btn.text = "SAVE PROFILE" if _dirty() else "PROFILE SAVED"

func _sync_pickers() -> void:
	_hero.avatar = _avatar
	_hero.color_id = _color
	_hero.queue_redraw()
	for id in _avatar_views:
		var a: AvatarView = _avatar_views[id]
		a.color_id = _color
		a.selected = id == _avatar
		a.queue_redraw()
	for id in _color_views:
		var sw: AvatarView = _color_views[id]
		sw.selected = id == _color
		sw.queue_redraw()
	_refresh_save()

func _save_profile() -> void:
	Save.set_profile(_name_edit.text, _avatar, _color)
	_name_edit.text = str((Save.data["profile"] as Dictionary)["name"])
	_name_edit.release_focus()
	_refresh_save()

# ---- statistics -----------------------------------------------------------------------------
func _fmt_time(sec: float) -> String:
	var s := int(sec)
	if s >= 3600:
		return "%dh %dm" % [s / 3600, (s % 3600) / 60]
	if s >= 60:
		return "%dm %ds" % [s / 60, s % 60]
	return "%ds" % s

func _ago(at: float) -> String:
	var d := int(Time.get_unix_time_from_system() - at)
	if d < 60:
		return "just now"
	if d < 3600:
		return "%d min ago" % (d / 60)
	if d < 86400:
		return "%d h ago" % (d / 3600)
	return "%d d ago" % (d / 86400)

func _stat_card(parent: Control, value: String, label: String) -> void:
	var p := PanelContainer.new()
	p.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	parent.add_child(p)
	var v := VBoxContainer.new()
	v.alignment = BoxContainer.ALIGNMENT_CENTER
	p.add_child(v)
	var a := _label(value, 64, Tok.GOLD)
	a.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(a)
	var b := _label(label, 26, Tok.MUTED)
	b.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(b)

func _build_stats(col: Control) -> void:
	var stats: Dictionary = Save.data["stats"]
	var played := 0
	var seconds := 0.0
	for id in stats:
		played += int(stats[id]["played"])
		seconds += float(stats[id]["seconds"])
	var vs_w := 0
	var vs_l := 0
	var vs_d := 0
	var two := [0, 0, 0]
	for m in Save.data["history"]:
		var w := int(m["winner"])
		if str(m["mode"]) == "ai":
			if w == 0: vs_w += 1
			elif w == 1: vs_l += 1
			else: vs_d += 1
		else:
			if w == 0: two[0] += 1
			elif w == 1: two[1] += 1
			else: two[2] += 1
	var v := _panel(col)
	_section(v, "Statistics")
	var cards := HBoxContainer.new()
	cards.add_theme_constant_override("separation", 18)
	v.add_child(cards)
	_stat_card(cards, str(played), "Matches")
	_stat_card(cards, str(stats.size()), "Games tried")
	_stat_card(cards, _fmt_time(seconds), "Play time")
	if played == 0:
		v.add_child(_label("Play a match and your results show up here.", 36, Tok.MUTED, true))
		return
	v.add_child(_label("Against the computer: %d won · %d lost · %d drawn" % [vs_w, vs_l, vs_d], 34, Tok.IVORY, true))
	v.add_child(_label("Two players: P1 %d · P2 %d · drawn %d" % [two[0], two[1], two[2]], 34, Tok.IVORY, true))
	v.add_child(_label("Counts use your last %d matches." % Save.HISTORY_CAP, 26, Tok.MUTED))
	var ids: Array = stats.keys()
	ids.sort_custom(func(a: String, b: String) -> bool: return int(stats[a]["played"]) > int(stats[b]["played"]))
	var gv := _panel(col)
	_section(gv, "By game")
	for id in ids:
		if not Games.by_id.has(id):
			continue
		var g: Dictionary = stats[id]
		var r := HBoxContainer.new()
		gv.add_child(r)
		var n := _label(str(Games.by_id[id]["title"]), 36)
		n.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		r.add_child(n)
		r.add_child(_label("%d played · P1 won %d" % [int(g["played"]), int(g["p1_wins"])], 30, Tok.MUTED))

# ---- history --------------------------------------------------------------------------------
func _result_text(m: Dictionary) -> String:
	var w := int(m["winner"])
	if w < 0:
		return "Draw"
	if str(m["mode"]) == "ai":
		return "Won" if w == 0 else "Lost"
	return "Player %d won" % (w + 1)

func _build_history(col: Control) -> void:
	var hist: Array = Save.data["history"]
	var v := _panel(col)
	_section(v, "Recent matches")
	if hist.is_empty():
		v.add_child(_label("No matches yet.", 36, Tok.MUTED))
		return
	for i in mini(hist.size(), 15):
		var m: Dictionary = hist[i]
		var title := str(Games.by_id[m["game"]]["title"]) if Games.by_id.has(m["game"]) else str(m["game"])
		var row := PanelContainer.new()
		v.add_child(row)
		var rv := VBoxContainer.new()
		row.add_child(rv)
		var head := HBoxContainer.new()
		rv.add_child(head)
		var t := _label(title, 38)
		t.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		head.add_child(t)
		var w := int(m["winner"])
		var good := (str(m["mode"]) == "ai" and w == 0)
		head.add_child(_label(_result_text(m), 38, Color("6BE08B") if good else (Tok.IVORY if w < 0 else (Tok.RED if str(m["mode"]) == "ai" else Tok.GOLD))))
		var sc: Array = m["score"]
		var score := "%d : %d" % [int(sc[0]), int(sc[1])] if sc.size() >= 2 else ""
		var mode_text := "1 player · %s" % str(m["difficulty"]) if str(m["mode"]) == "ai" else "2 players"
		rv.add_child(_label("%s · %s · %s · %s" % [mode_text, score, _fmt_time(float(m["seconds"])), _ago(float(m["at"]))], 28, Tok.MUTED, true))
	_clear_btn = make_button("CLEAR STATISTICS AND HISTORY", "ButtonGhost", 110)
	_clear_btn.add_theme_font_size_override("font_size", 34)
	_clear_btn.pressed.connect(_clear_pressed)
	col.add_child(_clear_btn)

func _clear_pressed() -> void:
	if not _clear_armed:
		_clear_armed = true
		_clear_btn.text = "TAP AGAIN TO ERASE"
		_clear_btn.theme_type_variation = "ButtonRed"
		await get_tree().create_timer(3.0).timeout
		if is_instance_valid(_clear_btn) and _clear_armed:
			_clear_armed = false
			_clear_btn.text = "CLEAR STATISTICS AND HISTORY"
			_clear_btn.theme_type_variation = "ButtonGhost"
		return
	_clear_armed = false
	Save.clear_history()
	Router.go("res://scenes/profile/profile.tscn")
