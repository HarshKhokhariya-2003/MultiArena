/** Logical (authoring) coordinates, dependency-free so every module and test can import them. */
export const AH_W = 360;
export const AH_H = 600;
export const ARENA = { x: 14, y: 14, width: 332, height: 572 } as const;
export const CENTER_X = ARENA.x + ARENA.width / 2;
export const MID_Y = ARENA.y + ARENA.height / 2;
export const TOP_Y = ARENA.y;
export const BOTTOM_Y = ARENA.y + ARENA.height;
/** Size of the diagonal corner guards that keep a puck from ever wedging into a right-angle corner. */
export const CORNER = 26;
export const TRAIL_LENGTH = 9;
