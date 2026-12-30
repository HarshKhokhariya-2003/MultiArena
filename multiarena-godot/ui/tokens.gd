class_name Tok
extends RefCounted
## Design tokens for MultiArena (Phase 11.2 identity): midnight arcade hall, ivory/gold type, coral vs blue for players only.

const IVORY := Color("F8F3E7")
const INK := Color("17202E")
const INK_DEEP := Color("101827")
const INK_SOFT := Color("263951")
const SLATE_HI := Color("34506F")
const RED := Color("F16A55")      # Player One coral
const BLUE := Color("548EFF")     # Player Two blue
const GOLD := Color("F3C66C")
const GREEN := Color("36B98A")
const PURPLE := Color("9678E8")
const MUTED := Color("9FAEC4")

# spacing scale (viewport px at 1080 wide)
const S1 := 8
const S2 := 16
const S3 := 24
const S4 := 36
const S5 := 56
const PAD := 40
const R_BIG := 40
const R_MED := 28
const R_SMALL := 16
const T_FAST := 0.12
const T_MED := 0.22
const T_SLOW := 0.45

## Display face: titles, buttons, scores, timers. Body face: settings, instructions, small labels.
static var FONT: Font = load("res://assets/fonts/BarlowCondensed-ExtraBold.ttf")
static var FONT_BOLD: Font = load("res://assets/fonts/BarlowCondensed-Bold.ttf")
static var FONT_SEMI: Font = load("res://assets/fonts/BarlowCondensed-SemiBold.ttf")
static var BODY: Font = _manrope(700)
static var BODY_REG: Font = _manrope(500)

static func _manrope(weight: int) -> Font:
	var fv := FontVariation.new()
	fv.base_font = load("res://assets/fonts/Manrope-Variable.ttf")
	var tag := TextServerManager.get_primary_interface().name_to_tag("weight")
	fv.variation_opentype = {tag: weight}
	return fv

static func hex(s: String) -> Color:
	return Color(s)
