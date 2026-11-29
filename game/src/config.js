// Tumbleworks — shared constants for the physics sandbox.
// One place for every number the world, the renderer and the input
// layer agree on, so a tweak here moves the whole game together.

export const VIEW = { width: 1280, height: 800 };
export const GROUND_Y = 742;
export const WALL_LEFT = 10;
export const WALL_RIGHT = VIEW.width - 10;
export const CEILING_Y = 64;

// A dashed line across the sky: build anything that reaches above it
// and the height challenge is won.
export const TARGET_Y = 218;

export const STEP = 1 / 60;
export const GRAVITY = 1500;
export const AIR_DRAG = 0.985;
export const BALL_BOUNCE = 0.42;
export const POINT_RADIUS = 4;

// Plank and beam limits keep one drag from spanning the whole field.
export const PLANK_MIN = 42;
export const PLANK_MAX = 320;
export const BEAM_MIN = 60;
export const BEAM_MAX = 380;

// How far a stick may stretch past its rest length before it snaps.
export const BREAK_WOOD = 0.3;
export const BREAK_BEAM = 0.45;
export const BREAK_ROPE = 0.55;

// A drag endpoint this close to an existing joint snaps onto it, so
// planks, wheels and rockets join into real vehicles and towers.
export const SNAP_RADIUS = 26;

// The wrecking ball: heavy iron, dropped from the top of the sky.
export const WRECK_RADIUS = 30;
export const WRECK_MASS = 9;

// Rocket thrust, in px/s^2 along the rocket's own axis, and fuel.
// Must beat gravity (1500) by a wide margin or the tip never lifts.
export const ROCKET_THRUST = 9000;
export const ROCKET_FUEL_SECONDS = 2.6;

export const TOOLS = [
  'plank',
  'beam',
  'wheel',
  'ball',
  'rocket',
  'wreck',
  'erase',
];
