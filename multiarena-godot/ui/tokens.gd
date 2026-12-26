class_name Tok
extends RefCounted
## Design tokens for the MultiArena arcade identity.

const IVORY := Color("F6F1E7")
const INK := Color("202632")
const INK_DEEP := Color("141923")
const INK_SOFT := Color("2D3544")
const RED := Color("F0524D")
const BLUE := Color("397FE8")
const GOLD := Color("F5C34D")
const GREEN := Color("39B87F")
const PURPLE := Color("7959CF")
const MUTED := Color("9AA3B5")

const R_BIG := 36
const R_MED := 24
const R_SMALL := 14
const PAD := 36
const T_FAST := 0.12
const T_MED := 0.22
const T_SLOW := 0.45

static var FONT: Font = load("res://assets/fonts/LilitaOne-Regular.ttf")

static func hex(s: String) -> Color:
	return Color(s)
