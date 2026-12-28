class_name AHParams
extends RefCounted
## Air Hockey table and tuning. Values match the React Native build (DEFAULT_AIR_HOCKEY_PHYSICS / AirHockeyGeometry).

const W := 360.0
const H := 600.0
const ARENA := Rect2(14.0, 14.0, 332.0, 572.0)
const CENTER_X := 180.0
const MID_Y := 300.0
const TOP_Y := 14.0
const BOTTOM_Y := 586.0
const CORNER := 26.0

const PUCK_RADIUS := 13.0
const PUCK_MASS := 0.4
const STRIKER_RADIUS := 27.0
const STRIKER_MASS := 3.0
const PUCK_FRICTION := 9.0
const PUCK_DAMPING := 0.3
const STRIKER_RESTITUTION := 0.92
const WALL_RESTITUTION := 0.9
const POST_RESTITUTION := 0.85
const MAX_PUCK_SPEED := 1150.0
const MAX_STRIKER_SPEED := 1500.0
const STRIKER_ACCEL := 15000.0
const MAX_HIT_IMPULSE := 1250.0
const GOAL_WIDTH := 116.0
const POST_RADIUS := 7.0
const RESTART_DELAY := 1.3
const GOAL_DELAY := 1.2
const REST_LIMIT := 6.0
const HIT_COOLDOWN := 0.05
const STAT_GAP := 0.4
const SHOT_MIN_SPEED := 180.0
const MAX_TARGET_LAG := 90.0

static func home_y(player: int) -> float:
	return BOTTOM_Y - 90.0 if player == 0 else TOP_Y + 90.0

## The two posts of the goal the player defends (player 0 defends the bottom).
static func posts_for(player: int) -> Array[Vector2]:
	var y := BOTTOM_Y if player == 0 else TOP_Y
	return [Vector2(CENTER_X - GOAL_WIDTH * 0.5, y), Vector2(CENTER_X + GOAL_WIDTH * 0.5, y)]

static func corner_segments() -> Array:
	var r := ARENA.end.x
	var b := BOTTOM_Y
	return [
		[Vector2(ARENA.position.x, TOP_Y + CORNER), Vector2(ARENA.position.x + CORNER, TOP_Y)],
		[Vector2(r - CORNER, TOP_Y), Vector2(r, TOP_Y + CORNER)],
		[Vector2(ARENA.position.x, b - CORNER), Vector2(ARENA.position.x + CORNER, b)],
		[Vector2(r - CORNER, b), Vector2(r, b - CORNER)],
	]
