class_name SumoData
extends RefCounted
## Sumo Battle constants, wrestlers and rings. Ported from SumoBattleConfig / Characters / Arenas (.ts).

const RING_RADIUS := 140.0
const CENTRE := Vector2(165.0, 280.0)
const START_OFFSET := 70.0
const RESOLVE_DELAY := 0.9
const CHARGE_TIME := 0.38
const CHARGE_COOLDOWN := 1.3
const CHARGE_COST := 30.0
const CHARGE_RECOVERY := 0.4
const RECOVERY_SPEED := 0.45
const GUARD_SPEED := 0.4
const GUARD_DRAIN := 16.0
const WINDED_TIME := 0.8
const REGEN_DELAY := 0.6
const STAGGER_TIME := 0.35
const STAGGER_SPEED := 0.3
const MIN_HIT_SPEED := 45.0
const MIN_GUARD_SPEED := 70.0
const RESTITUTION := 0.15
const CHARGE_RESTITUTION := 0.5
const MAX_DELTA := 260.0
const MAX_CHARGE_DELTA := 430.0
const GUARD_RESIST_BONUS := 1.9
const MIN_GUARD_STAMINA := 8.0
const MAX_KNOCK_SPEED := 520.0
const CLINCH_LIMIT := 2.5
const CLINCH_BREAK_SPEED := 160.0
const STEP_DISTANCE := 34.0

const CHARACTERS := [
	{"id": "rookie", "name": "Rookie", "info": "Quick on their feet with plenty of stamina.", "speed": 7, "attack": 6, "defense": 6, "stamina": 8, "skin": "F2C089", "belt": "E85D4A"},
	{"id": "titan", "name": "Titan", "info": "A mountain. Very hard to move, slow to turn.", "speed": 3, "attack": 9, "defense": 9, "stamina": 6, "skin": "D9A06B", "belt": "6B3FA0"},
	{"id": "flash", "name": "Flash", "info": "Lightning quick and light, but cannot take a shove.", "speed": 9, "attack": 5, "defense": 4, "stamina": 8, "skin": "F5CFA0", "belt": "FFC21A"},
	{"id": "guardian", "name": "Guardian", "info": "Stands firm with a strong guard and lots of stamina.", "speed": 5, "attack": 6, "defense": 9, "stamina": 8, "skin": "C98F5E", "belt": "2F9E6B"},
	{"id": "crusher", "name": "Crusher", "info": "Hits like a truck, burns stamina, easy to push back.", "speed": 5, "attack": 9, "defense": 6, "stamina": 5, "skin": "E3A877", "belt": "C62828"},
	{"id": "master", "name": "Master", "info": "Well rounded in everything. A reliable champion.", "speed": 7, "attack": 7, "defense": 7, "stamina": 7, "skin": "EDB985", "belt": "1F4FA8"},
]

const ARENAS := [
	{"id": "dojo", "name": "Dojo", "grip": 1.0, "bg_top": "4A2E1A", "bg_bottom": "2A180D", "floor": "C79A5E", "ring": "E2BC86", "rope": "F4E3C4", "accent": "E85D4A", "deco": "7A4A26"},
	{"id": "temple", "name": "Temple", "grip": 1.0, "bg_top": "33445C", "bg_bottom": "1B2433", "floor": "7D8794", "ring": "A7B0BC", "rope": "E8EDF3", "accent": "7FD6C2", "deco": "566277"},
	{"id": "ice", "name": "Ice Ring", "grip": 0.45, "bg_top": "0F3350", "bg_bottom": "08192B", "floor": "8FC7E0", "ring": "CDEBF7", "rope": "FFFFFF", "accent": "5CC8FF", "deco": "4E8AA8"},
	{"id": "championship", "name": "Champion", "grip": 1.0, "bg_top": "1B1030", "bg_bottom": "0B0618", "floor": "2A1B4A", "ring": "E8D7A2", "rope": "FFD84A", "accent": "FFD84A", "deco": "6A4BB0"},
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

## specFromStats(): size, mass, speed and power all follow the four stats; grip scales acceleration and braking.
static func spec_for(id: String, grip: float = 1.0) -> Dictionary:
	var c := character(id)
	var max_speed := 70.0 + float(c["speed"]) * 14.0
	return {
		"id": id,
		"radius": 20.0 + (float(c["attack"]) + float(c["defense"])) * 0.18,
		"mass": 1.0 + float(c["defense"]) * 0.12 + float(c["attack"]) * 0.05,
		"max_speed": max_speed,
		"accel": (700.0 + float(c["speed"]) * 50.0) * grip,
		"decel": 1100.0 * grip,
		"push": 0.8 + float(c["attack"]) * 0.06,
		"charge_power": 1.6 + float(c["attack"]) * 0.12,
		"resist": 0.85 + float(c["defense"]) * 0.075,
		"max_stamina": 70.0 + float(c["stamina"]) * 5.0,
		"regen": 12.0 + float(c["stamina"]) * 2.0,
		"charge_speed": max_speed * 2.4,
	}
