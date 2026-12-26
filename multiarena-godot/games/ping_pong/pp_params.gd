class_name PPParams
extends RefCounted
## Fixed Ping Pong tuning. Values match the React Native build (DEFAULT_PING_PONG_PHYSICS). Graphics quality never touches these.

const W := 360.0
const H := 640.0
const ARENA := Rect2(16.0, 16.0, 328.0, 608.0)
const PADDLE_INSET := 46.0

const BALL_RADIUS := 9.0
const SERVE_SPEED := 300.0
const MIN_SPEED := 240.0
const MAX_SPEED := 760.0
const PADDLE_WIDTH := 78.0
const PADDLE_HEIGHT := 14.0
const PADDLE_MAX_SPEED := 950.0
const PADDLE_ACCEL := 9000.0
const SPIN_STRENGTH := 0.0016
const MAX_SPIN := 1.1
const SPIN_DECAY := 1.1
const MAX_BOUNCE_ANGLE := 1.0122909661567112  # 58 degrees
const MIN_VERTICAL_FRACTION := 0.42
const RALLY_GAIN := 1.045
const PADDLE_INFLUENCE := 0.3
const SERVE_DELAY := 0.9
const POINT_DELAY := 1.1
const PADDLE_COOLDOWN := 0.12
## How far the target may run ahead of the paddle (logical units).
const MAX_TARGET_LAG := 70.0
const TRAIL := 10

static func paddle_y(player: int) -> float:
	return ARENA.position.y + ARENA.size.y - PADDLE_INSET if player == 0 else ARENA.position.y + PADDLE_INSET

static func min_paddle_x() -> float:
	return ARENA.position.x + PADDLE_WIDTH * 0.5

static func max_paddle_x() -> float:
	return ARENA.position.x + ARENA.size.x - PADDLE_WIDTH * 0.5
