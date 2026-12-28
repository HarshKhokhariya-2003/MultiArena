class_name SwordData
extends RefCounted
## Sword Duel constants, fighters and arenas. Ported from SwordDuelConfig / Characters / Arenas / Geometry (.ts).
## Logical units match the React Native version: the duelling floor is a 284 x 280 rectangle.

const FLOOR := Rect2(38.0, 138.0, 284.0, 280.0)
const START_P1 := Vector2(180.0, 378.0)
const START_P2 := Vector2(180.0, 178.0)
const MAX_HEALTH := 100.0
const MAX_STAMINA := 100.0
const RADIUS := 16.0
const HEAVY_HOLD := 0.22
const HIT_STUN := 0.3
const HEAVY_HIT_STUN := 0.45
const GUARD_BREAK_TIME := 0.9
const PERFECT_WINDOW := 0.16
const PERFECT_STUN := 0.45
const BLOCK_ARC := 85.0 * PI / 180.0
const BLOCK_COST := 0.8
const BLOCK_KNOCK := 0.35
const CHIP := 0.5
const DODGE_DASH := 0.18
const DODGE_RECOVER := 0.1
const DODGE_SPEED := 380.0
const DODGE_COST := 22.0
const DODGE_COOLDOWN := 1.0
const REGEN_DELAY := 0.55
const BLOCK_SPEED := 0.45
const WINDUP_SPEED := 0.3
const RECOVERY_SPEED := 0.35
const CLASH_KNOCK := 150.0
const CLASH_STUN := 0.4
const RESOLVE_DELAY := 1.0
const LEVEL_HEALTH := 1.0
const KNOCK_DECAY := 9.0
const INPUT_BUFFER := 0.15
const OVERTIME := 20.0

const LIGHT := {"windup": 0.1, "active": 0.08, "recovery": 0.22, "damage": 8.0, "stamina": 8.0, "knockback": 90.0, "range": 46.0, "half": 55.0 * PI / 180.0, "lunge": 40.0}
const HEAVY := {"windup": 0.4, "active": 0.1, "recovery": 0.45, "damage": 22.0, "stamina": 24.0, "knockback": 240.0, "range": 58.0, "half": 70.0 * PI / 180.0, "lunge": 70.0}

const CHARACTERS: Array[Dictionary] = [
	{"id": "knight", "name": "Knight", "speed": 6, "attack": 7, "defense": 8, "stamina": 7, "primary": "#9FB4C9", "secondary": "#D94C4C", "desc": "Armoured and dependable."},
	{"id": "samurai", "name": "Samurai", "speed": 8, "attack": 8, "defense": 5, "stamina": 6, "primary": "#C94A4A", "secondary": "#F2E3C6", "desc": "Fast and sharp, guards poorly."},
	{"id": "guardian", "name": "Guardian", "speed": 4, "attack": 6, "defense": 9, "stamina": 8, "primary": "#5FA67A", "secondary": "#E8D9A0", "desc": "A wall with a shield."},
	{"id": "shadow", "name": "Shadow", "speed": 9, "attack": 6, "defense": 4, "stamina": 8, "primary": "#5A4E8F", "secondary": "#B7A5FF", "desc": "Quick and tireless, but fragile."},
	{"id": "warrior", "name": "Warrior", "speed": 5, "attack": 9, "defense": 6, "stamina": 6, "primary": "#D98A2B", "secondary": "#7A3B12", "desc": "Hits like a hammer."},
	{"id": "champion", "name": "Champion", "speed": 7, "attack": 7, "defense": 7, "stamina": 7, "primary": "#E8C33C", "secondary": "#2D5BD0", "desc": "Strong in every way."},
]
const DEFAULT_FIGHTER := "champion"

const ARENAS: Array[Dictionary] = [
	{"id": "courtyard", "name": "Courtyard", "bg_top": "#3A4254", "bg_bottom": "#1D222D", "floor": "#8C8A82", "floor_alt": "#7B7970", "trim": "#D8D2BE", "accent": "#C0392B", "deco": "#555C6E"},
	{"id": "bamboo", "name": "Bamboo Temple", "bg_top": "#2F5B3E", "bg_bottom": "#16301F", "floor": "#B8935A", "floor_alt": "#A67F49", "trim": "#5A3C1E", "accent": "#E8F0D0", "deco": "#3F7A52"},
	{"id": "desert", "name": "Desert Fortress", "bg_top": "#E0924A", "bg_bottom": "#8F4E26", "floor": "#D8B77A", "floor_alt": "#C9A566", "trim": "#7A4E26", "accent": "#FFE2A0", "deco": "#B8703A"},
	{"id": "moonlight", "name": "Moonlight", "bg_top": "#101A38", "bg_bottom": "#060A1A", "floor": "#5E6B8F", "floor_alt": "#52607F", "trim": "#C9D4F5", "accent": "#9FC3FF", "deco": "#27365F"},
]

static func character(id: String) -> Dictionary:
	for c in CHARACTERS:
		if c["id"] == id:
			return c
	return CHARACTERS[5]

static func arena(id: String) -> Dictionary:
	for a in ARENAS:
		if a["id"] == id:
			return a
	return ARENAS[0]

## Port of specFromStats.
static func spec_for(id: String) -> Dictionary:
	var c := character(id)
	var sp := float(c["speed"])
	return {
		"id": c["id"],
		"max_speed": 70.0 + sp * 10.0,
		"accel": 900.0,
		"turn_rate": 5.0 + sp * 0.6,
		"attack_mul": 0.75 + float(c["attack"]) * 0.055,
		"taken_mul": 1.45 - float(c["defense"]) * 0.07,
		"regen": 12.0 + float(c["stamina"]) * 2.2,
		"time_scale": 1.2 - sp * 0.04,
	}
