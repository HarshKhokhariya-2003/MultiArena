class_name SBData
extends RefCounted
## Spinner Battle balance, spinners and arenas. Numbers are ported from the React Native build (SpinnerBattleConfig/Characters/Arenas).

const W := 330.0
const H := 560.0
const CENTRE := Vector2(165.0, 280.0)
const START_OFFSET := 82.0
const ARENA_RADIUS := 148.0

const RESTITUTION := 0.72
const MAX_CONTACT_DELTA := 520.0
const HIT_COOLDOWN := 0.2
const MIN_HIT_SPEED := 45.0
const BOOST_WINDOW := 0.35
const BOOST_ATTACK_BONUS := 1.35
const BOOST_MAX_SPEED_FACTOR := 1.9
const LOW_ENERGY := 22.0
const RESOLVE_DELAY := 0.9
const SLUGGISH_ENERGY := 35.0

const CHARACTERS := [
	{"id": "striker", "name": "Striker", "speed": 8, "attack": 9, "defense": 4, "stamina": 5, "primary": "FF5A4D", "secondary": "FFB02E", "blades": 3,
		"blurb": "Fast, sharp attacker. Fragile when caught."},
	{"id": "guardian", "name": "Guardian", "speed": 4, "attack": 5, "defense": 9, "stamina": 8, "primary": "2FBF71", "secondary": "B9F3D1", "blades": 8,
		"blurb": "Heavy shield. Hard to move, spins long."},
	{"id": "cyclone", "name": "Cyclone", "speed": 9, "attack": 6, "defense": 4, "stamina": 7, "primary": "35C7F0", "secondary": "FFFFFF", "blades": 5,
		"blurb": "Quickest top. Picks its moment."},
	{"id": "titan", "name": "Titan", "speed": 3, "attack": 9, "defense": 9, "stamina": 4, "primary": "8E5BE8", "secondary": "C9CED8", "blades": 4,
		"blurb": "Biggest hitter, toughest shell, runs out of spin."},
	{"id": "phantom", "name": "Phantom", "speed": 9, "attack": 5, "defense": 5, "stamina": 8, "primary": "4B3A8F", "secondary": "FF4FD8", "blades": 6,
		"blurb": "Slippery and long-lasting. Waits you out."},
	{"id": "balance", "name": "Balance", "speed": 7, "attack": 7, "defense": 7, "stamina": 7, "primary": "F4C13A", "secondary": "3A6BE0", "blades": 4,
		"blurb": "No weakness, no standout."},
]

## Surface physics and looks. Same size and rules in every arena, so none favours a player.
const ARENAS := [
	{"id": "classic", "name": "Classic", "friction": 1.0, "traction": 1.0, "brake": 1.0, "bg_top": "1B2433", "bg_bottom": "0E131C", "floor": "8A96A6", "floor_inner": "A9B4C2", "rim": "5C6675", "edge": "E8EDF3", "accent": "FFC93C", "hazard": "0B0F16"},
	{"id": "neon", "name": "Neon", "friction": 0.85, "traction": 0.95, "brake": 0.9, "bg_top": "06061A", "bg_bottom": "12082E", "floor": "12163A", "floor_inner": "1A2058", "rim": "3D4BFF", "edge": "27F0FF", "accent": "FF3DA8", "hazard": "04040E"},
	{"id": "ice", "name": "Ice", "friction": 0.3, "traction": 0.55, "brake": 0.2, "bg_top": "10324A", "bg_bottom": "0A1A2B", "floor": "BFE6F5", "floor_inner": "DDF4FC", "rim": "7FB9D4", "edge": "FFFFFF", "accent": "5CC8FF", "hazard": "07131F"},
	{"id": "lava", "name": "Lava", "friction": 1.15, "traction": 1.0, "brake": 1.1, "bg_top": "2A0A06", "bg_bottom": "120403", "floor": "4A3B38", "floor_inner": "5E4C47", "rim": "2B1F1D", "edge": "FF7A2E", "accent": "FFB02E", "hazard": "FF3B14"},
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

static func stat_scale(stat: float, lo: float, hi: float) -> float:
	return lo + (hi - lo) * (clampf(stat, 1.0, 10.0) - 1.0) / 9.0

## Physics numbers for a spinner, derived from its 1..10 stats (specFromStats).
static func spec_for(id: String) -> Dictionary:
	var c := character(id)
	var sp := float(c["speed"])
	var at := float(c["attack"])
	var df := float(c["defense"])
	var st := float(c["stamina"])
	return {
		"id": id, "radius": 15.0 + df * 0.45, "mass": 0.8 + df * 0.14 + at * 0.04,
		"max_speed": 150.0 + sp * 22.0, "accel": 520.0 + sp * 55.0,
		"attack": 0.75 + at * 0.065, "resist": 0.85 + df * 0.07,
		"max_energy": 100.0, "base_drain": 3.4 - st * 0.2, "hit_drain": 0.02 - st * 0.001,
		"boost_speed": 230.0 + sp * 14.0, "boost_cooldown": stat_scale(sp, 3.0, 2.2), "boost_cost": 9.0,
	}
