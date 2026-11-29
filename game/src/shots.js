// Screenshot scenes behind ?shot=motion|collapse|build.
// Each one plays the real rules forward from a fresh world for a fixed
// number of steps, so the frame is what a short game really looks like
// and the same seed always gives the same frame. No autopilot is needed:
// the scenes are built, then physics runs them.

import { STEP } from './config.js';
import { buildBridge, buildDemo, dropWreckingBall, launchRockets, stepWorld } from './world.js';

function runSteps(world, count) {
  for (let i = 0; i < count; i += 1) stepWorld(world, STEP);
}

/**
 * Set `world` to the named scene and return the note to show in the HUD.
 * Unknown names fall back to the motion scene.
 */
export function stageShot(name, world) {
  if (name === 'collapse') {
    // The tower stands, two wrecking balls fall on its top, the top gives way.
    buildDemo(world);
    runSteps(world, 45);
    dropWreckingBall(world, 878);
    dropWreckingBall(world, 928);
    runSteps(world, 165);
    return 'Tower vs wrecking balls — mid-collapse';
  }
  if (name === 'build') {
    // A bridge the player built, and the rocket cart launching over it.
    buildBridge(world);
    runSteps(world, 30);
    launchRockets(world);
    runSteps(world, 95);
    return 'Bridge built, rocket cart launching';
  }
  // motion: the demo scene two seconds in — cart rolling, balls bouncing,
  // rocket lit, tower still standing.
  buildDemo(world);
  runSteps(world, 30);
  launchRockets(world);
  runSteps(world, 90);
  return 'Tower, cart and rocket in motion';
}
