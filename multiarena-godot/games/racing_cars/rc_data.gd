class_name RacingData
extends RefCounted
## Racing Cars data: vehicle stats, tracks, surfaces and the tuning numbers of the vehicle model (ported from the React Native game).
## Units: world units (a car is ~30 long), seconds, radians. Speeds in units/s.

const G := 260.0
const SLIP_SCALE := 0.14
const MAX_SLIP := 0.75
const MIN_SLIP_SPEED := 30.0
const ROLL := 0.035
const OFFROAD_DRAG := 0.2
const AERO := 0.00035
const YAW_DAMP := 1.2
const MAX_YAW := 3.6
const THROTTLE_UP := 4.5
const THROTTLE_DOWN := 8.0
const BRAKE_RATE := 10.0
const CG_HEIGHT := 6.0
const DRIFT_SPEED_MIN := 60.0
const DRIFT_STEER_MIN := 0.25
const DRIFT_BRAKE_MIN := 0.5
const DRIFT_RATE_IN := 7.0
const DRIFT_RATE_OUT := 2.5
const DRIFT_BRAKE_SHARE := 0.4
const SLIDE_THRESHOLD := 0.35
const SLIDE_LOSS := 1.1
const NITRO_CAP := 100.0
const NITRO_DRAIN := 26.0
const NITRO_REGEN := 5.0
const NITRO_DELAY := 1.5
const NITRO_MIN_START := 20.0
const NITRO_LAP_BONUS := 25.0
const NITRO_RAMP_UP := 3.0
const NITRO_RAMP_DOWN := 5.0
const STUCK_TIME := 3.0
const RECOVER_PENALTY := 4.0
const RECOVER_SPEED := 8.0
const HIT_REST := 0.28
const HIT_MAX := 120.0
const WALL_REST := 0.22
const WALL_MAX := 140.0
const HIT_COOLDOWN := 0.4
const HIT_MIN_SPEED := 22.0
const WALL_SCRAPE := 0.4
const KMH := 0.9
const FINISH_GRACE := 7.0
const RESOLVE_DELAY := 1.4
const RUNOFF := 22.0
const KERB := 6.0
const BARRIER := 8.0
const SAMPLE_SPACING := 6.0

const SURFACES := {
	"asphalt": {"grip": 1.0, "roll": 1.0},
	"dirt": {"grip": 0.66, "roll": 2.1},
	"gravel": {"grip": 0.55, "roll": 3.4},
	"snow": {"grip": 0.45, "roll": 2.4},
	"ice": {"grip": 0.3, "roll": 1.1},
	"grass": {"grip": 0.5, "roll": 4.6},
	"sand": {"grip": 0.52, "roll": 4.2},
}
const SURFACE_ORDER: Array[String] = ["asphalt", "dirt", "gravel", "snow", "ice", "grass", "sand"]

## id, name, description, speed, accel, handling, braking, primary, secondary, mass, driftGrip, length, width, nose, cabin, spoiler, stripe, variant2
const CARS: Array[Dictionary] = [
	{"id": "rookie", "name": "Street Rookie", "s": 5, "a": 6, "h": 8, "b": 7, "c1": "4DA3FF", "c2": "FFFFFF", "mass": 1.0, "drift": 0.6, "len": 30.0, "wid": 16.0, "nose": 0.8, "spoiler": false, "stripe": false, "alt": "FF5A5A"},
	{"id": "roadster", "name": "Roadster", "s": 7, "a": 8, "h": 7, "b": 6, "c1": "FF7A3D", "c2": "FFE9C7", "mass": 0.95, "drift": 0.6, "len": 31.0, "wid": 16.0, "nose": 0.7, "spoiler": false, "stripe": true, "alt": "4DA3FF"},
	{"id": "rally", "name": "Rally Pro", "s": 6, "a": 7, "h": 9, "b": 8, "c1": "2DBE4E", "c2": "F5F5F5", "mass": 1.05, "drift": 0.55, "len": 30.0, "wid": 17.0, "nose": 0.85, "spoiler": true, "stripe": false, "alt": "FFC93C"},
	{"id": "turbo", "name": "Turbo GT", "s": 8, "a": 8, "h": 6, "b": 7, "c1": "E63946", "c2": "FFD6D9", "mass": 1.0, "drift": 0.6, "len": 32.0, "wid": 16.0, "nose": 0.62, "spoiler": true, "stripe": true, "alt": "F5F5F5"},
	{"id": "muscle", "name": "Muscle X", "s": 8, "a": 6, "h": 4, "b": 6, "c1": "7B2FF7", "c2": "F5D142", "mass": 1.35, "drift": 0.72, "len": 34.0, "wid": 18.0, "nose": 0.9, "spoiler": false, "stripe": true, "alt": "E63946"},
	{"id": "drift", "name": "Drift King", "s": 7, "a": 7, "h": 8, "b": 6, "c1": "FF3DA1", "c2": "1B1B2F", "mass": 0.92, "drift": 0.42, "len": 31.0, "wid": 16.0, "nose": 0.66, "spoiler": true, "stripe": false, "alt": "3DD6FF"},
	{"id": "falcon", "name": "Falcon R", "s": 9, "a": 8, "h": 7, "b": 6, "c1": "F5F5F5", "c2": "2D7FD3", "mass": 0.9, "drift": 0.6, "len": 33.0, "wid": 15.0, "nose": 0.4, "spoiler": true, "stripe": false, "alt": "E63946"},
	{"id": "vortex", "name": "Vortex", "s": 9, "a": 9, "h": 6, "b": 7, "c1": "00D4B4", "c2": "0B3D3A", "mass": 0.95, "drift": 0.58, "len": 34.0, "wid": 15.0, "nose": 0.36, "spoiler": true, "stripe": true, "alt": "FF3DA1"},
	{"id": "thunder", "name": "Thunder", "s": 8, "a": 7, "h": 8, "b": 8, "c1": "FFC93C", "c2": "1B1B2F", "mass": 1.15, "drift": 0.62, "len": 33.0, "wid": 17.0, "nose": 0.74, "spoiler": true, "stripe": true, "alt": "4DA3FF"},
	{"id": "apex", "name": "Apex One", "s": 9, "a": 8, "h": 8, "b": 7, "c1": "1A1A2E", "c2": "E63946", "mass": 1.0, "drift": 0.58, "len": 35.0, "wid": 16.0, "nose": 0.32, "spoiler": true, "stripe": false, "alt": "F5F5F5"},
]
const DEFAULT_CAR_P1 := "roadster"
const DEFAULT_CAR_P2 := "turbo"

const TRACKS: Array[Dictionary] = [
	{"id": "rookie", "name": "Rookie Circuit", "hw": 74.0, "checkpoints": 8,
		"v": [[90, 760, 140], [640, 760, 170], [700, 420, 200], [470, 140, 170], [150, 190, 170], [60, 470, 170]], "zones": [],
		"ground": "4FA24A", "ground2": "47953F", "asphalt": "43464F", "line": "F2F2F2", "kerb_a": "E63946", "kerb_b": "FFFFFF", "off": "6DBB5C", "off_kind": "grass", "bar_a": "E8E8E8", "bar_b": "C23B3B", "dirt": "A67C52", "decor": "tree"},
	{"id": "city", "name": "City Sprint", "hw": 58.0, "checkpoints": 10,
		"v": [[80, 880, 70], [560, 880, 70], [560, 690, 70], [800, 690, 70], [800, 280, 70], [520, 280, 70], [520, 480, 70], [300, 480, 70], [300, 100, 70], [80, 100, 70]], "zones": [],
		"ground": "6C7078", "ground2": "62666E", "asphalt": "3A3D45", "line": "FFD84A", "kerb_a": "FFFFFF", "kerb_b": "7A7F8A", "off": "8A8F98", "off_kind": "gravel", "bar_a": "F2F2F2", "bar_b": "FF8A3D", "dirt": "8B6E4E", "decor": "building"},
	{"id": "desert", "name": "Desert Rally", "hw": 64.0, "checkpoints": 10,
		"v": [[140, 840, 130], [640, 880, 170], [820, 560, 230], [540, 420, 200], [800, 150, 160], [330, 100, 230], [70, 400, 240], [330, 620, 190]],
		"zones": [[0.2, 0.34, "dirt"], [0.62, 0.78, "dirt"]],
		"ground": "D9A862", "ground2": "CF9C54", "asphalt": "4A4642", "line": "F5E6C8", "kerb_a": "C0532B", "kerb_b": "F5E6C8", "off": "E2BB78", "off_kind": "sand", "bar_a": "B8683A", "bar_b": "8C4A27", "dirt": "B07C45", "decor": "cactus"},
	{"id": "forest", "name": "Forest Run", "hw": 52.0, "checkpoints": 12,
		"v": [[130, 880, 150, 52], [600, 890, 170, 52], [800, 650, 190, 46], [620, 430, 130, 42], [830, 250, 130, 46], [560, 70, 160, 54], [270, 150, 140, 62], [130, 400, 170, 56], [360, 620, 130, 46]], "zones": [],
		"ground": "2F6B3A", "ground2": "295E33", "asphalt": "4A4B50", "line": "E8E4D0", "kerb_a": "7A5A3A", "kerb_b": "B49468", "off": "3F7F48", "off_kind": "grass", "bar_a": "7A5A3A", "bar_b": "4E3A24", "dirt": "8A6A44", "decor": "pine"},
	{"id": "snow", "name": "Snow Drift", "hw": 56.0, "checkpoints": 12,
		"v": [[100, 850, 110], [560, 850, 130], [800, 700, 120], [800, 400, 110], [560, 250, 100], [650, 80, 100], [250, 80, 120], [130, 280, 110], [330, 430, 100], [140, 610, 110]],
		"zones": [[0.14, 0.26, "snow"], [0.44, 0.54, "ice"], [0.66, 0.8, "snow"]],
		"ground": "E8F1F8", "ground2": "D9E6F0", "asphalt": "5A6270", "line": "FFFFFF", "kerb_a": "2D7FD3", "kerb_b": "FFFFFF", "off": "F4F9FC", "off_kind": "snow", "bar_a": "2D7FD3", "bar_b": "FFFFFF", "dirt": "B9C7D3", "decor": "snowpine"},
	{"id": "grand", "name": "Grand Championship", "hw": 56.0, "checkpoints": 14,
		"v": [[100, 900, 120], [740, 900, 110], [840, 760, 70], [700, 640, 60], [840, 520, 80], [820, 300, 110], [600, 220, 90], [640, 70, 90], [330, 70, 100], [220, 240, 80], [400, 340, 70], [300, 480, 90], [100, 560, 130]], "zones": [],
		"ground": "3C5A3F", "ground2": "365239", "asphalt": "35373D", "line": "FFFFFF", "kerb_a": "E63946", "kerb_b": "FFFFFF", "off": "5C8A5F", "off_kind": "grass", "bar_a": "FFFFFF", "bar_b": "1D3F8C", "dirt": "8F7A58", "decor": "stand"},
]
const DEFAULT_TRACK := "rookie"

## AI styles: pace, reaction, interval, wobble, nitro skill, overtakes, brake margin, lookahead, recover-after.
const AI_STYLES := {
	"easy": {"pace": 0.7, "reaction": 0.2, "interval": 0.09, "wobble": 0.07, "nitro": 0.1, "overtakes": false, "margin": 1.35, "look": 0.85, "recover": 2.2},
	"medium": {"pace": 0.86, "reaction": 0.11, "interval": 0.06, "wobble": 0.03, "nitro": 0.5, "overtakes": true, "margin": 1.15, "look": 1.0, "recover": 1.6},
	"hard": {"pace": 0.97, "reaction": 0.06, "interval": 0.034, "wobble": 0.008, "nitro": 0.9, "overtakes": true, "margin": 1.0, "look": 1.1, "recover": 1.0},
}

static func track_ids() -> Array:
	var out: Array = []
	for t in TRACKS:
		out.append(t["id"])
	return out

static func track_names() -> Array:
	var out: Array = []
	for t in TRACKS:
		out.append(t["name"])
	return out

static func car(id: String) -> Dictionary:
	for c in CARS:
		if c["id"] == id:
			return c
	return CARS[0]

static func track(id: String) -> Dictionary:
	for t in TRACKS:
		if t["id"] == id:
			return t
	return TRACKS[0]

## All numbers the vehicle model needs, from the 1..10 stats.
static func spec(c: Dictionary) -> Dictionary:
	var wheelbase: float = float(c["len"]) * 0.68
	var h := float(c["h"])
	return {
		"id": c["id"], "mass": c["mass"], "length": c["len"], "width": c["wid"],
		"a": wheelbase * 0.5, "b": wheelbase * 0.5, "k2": pow(float(c["len"]) * 0.3, 2.0),
		"vmax": 84.0 + float(c["s"]) * 10.0,
		"accel0": 58.0 + float(c["a"]) * 9.0,
		"brake": 105.0 + float(c["b"]) * 22.0,
		"reverse_max": 40.0,
		"steer_max": 0.4 + h * 0.02,
		"steer_ref": 105.0 + h * 6.0,
		"steer_rate": 2.2 + h * 0.15,
		"steer_return": 3.8 + h * 0.25,
		"grip": 0.85 + h * 0.045,
		"drift_grip": c["drift"],
		"nitro_power": 0.7, "nitro_speed": 0.26,
	}
