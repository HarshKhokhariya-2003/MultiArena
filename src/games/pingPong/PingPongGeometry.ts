/** Logical (authoring) coordinates. Kept dependency-free so the engine, renderer and tests can all import it. */
export const PP_W = 360;
export const PP_H = 640;
export const ARENA = { x: 16, y: 16, width: 328, height: 608 } as const;
/** Distance from an end line to the centre of that player's paddle. */
export const PADDLE_INSET = 46;
export const TRAIL_LENGTH = 10;
