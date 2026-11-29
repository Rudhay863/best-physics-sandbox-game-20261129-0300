// Tumbleworks world — what exists in the sandbox and how it got there.
// The world owns points, sticks, balls and rockets, the demo scenes the
// game opens with, the height challenge and the dust that follows a
// collapse. It never draws anything and never listens to the mouse.

import {
  BEAM_MAX,
  BEAM_MIN,
  GROUND_Y,
  PLANK_MAX,
  PLANK_MIN,
  SNAP_RADIUS,
  TARGET_Y,
  VIEW,
  WRECK_MASS,
  WRECK_RADIUS,
} from './config.js';
import { makeBall, makePoint, makeRocket, makeStick, stepPhysics } from './physics.js';
import { makeRandom, pick, range } from './random.js';

export function createWorld(seed = 1) {
  return {
    seed,
    points: [],
    sticks: [],
    balls: [],
    rockets: [],
    particles: [],
    gravityFlipped: false,
    running: true,
    time: 0,
    placedCount: 0,
    breaks: 0,
    launches: 0,
    bestHeightCm: 0,
    lineCrossed: false,
    lineBonus: 0,
    message: '',
    messageUntil: 0,
  };
}

/** Find a joint near (x, y), or null when nothing is close enough. */
export function nearestPoint(world, x, y, radius = SNAP_RADIUS) {
  let best = null;
  let bestDist = radius;
  for (const point of world.points) {
    const dist = Math.hypot(point.x - x, point.y - y);
    if (dist < bestDist) {
      best = point;
      bestDist = dist;
    }
  }
  return best;
}

function getOrMakePoint(world, x, y) {
  return nearestPoint(world, x, y) ?? makePointAndTrack(world, x, y);
}

function makePointAndTrack(world, x, y) {
  const point = makePoint(x, y);
  world.points.push(point);
  return point;
}

/** Drop a loose point from the world when nothing still holds it. */
export function prunePoints(world) {
  const used = new Set();
  for (const stick of world.sticks) {
    used.add(stick.a);
    used.add(stick.b);
  }
  for (const rocket of world.rockets) {
    used.add(rocket.stick.a);
    used.add(rocket.stick.b);
  }
  world.points = world.points.filter((point) => point.pinned || used.has(point));
}

/**
 * Lay a plank or beam between two drag endpoints. Endpoints snap onto
 * nearby joints, so parts join into towers, bridges and vehicles.
 * Returns the stick, or null when the drag was too short or too long.
 */
export function placeSpan(world, x1, y1, x2, y2, kind) {
  const min = kind === 'beam' ? BEAM_MIN : PLANK_MIN;
  const max = kind === 'beam' ? BEAM_MAX : PLANK_MAX;
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < min || len > max) return null;
  const a = getOrMakePoint(world, x1, y1);
  const b = getOrMakePoint(world, x2, y2);
  if (a === b) return null;
  for (const stick of world.sticks) {
    if ((stick.a === a && stick.b === b) || (stick.a === b && stick.b === a)) return null;
  }
  const stick = makeStick(a, b, kind);
  world.sticks.push(stick);
  world.placedCount += 1;
  return stick;
}

/** Drop a ball or a wheel at (x, y). Wheels roll; balls bounce. */
export function placeBall(world, x, y, kind) {
  const radius = kind === 'wheel' ? 22 : 16;
  const ball = makeBall(x, y, radius, kind);
  world.balls.push(ball);
  world.placedCount += 1;
  return ball;
}

/** Bolt a rocket onto the nearest joint, pointing up and away. A second
 * strut to another nearby joint holds it upright: a rocket hung from one
 * point alone is a pendulum and flops onto its side. */
export function placeRocket(world, x, y) {
  const base = nearestPoint(world, x, y, 60) ?? makePointAndTrack(world, x, y);
  const tip = makePointAndTrack(world, base.x + 14, base.y - 46);
  const rocket = makeRocket(base, tip);
  world.rockets.push(rocket);
  let second = null;
  let secondDist = 220;
  for (const point of world.points) {
    if (point === base || point === tip) continue;
    const dist = Math.hypot(point.x - tip.x, point.y - tip.y);
    if (dist < secondDist) {
      second = point;
      secondDist = dist;
    }
  }
  if (second) {
    const strut = makeStick(tip, second, 'beam');
    world.sticks.push(strut);
    rocket.strut = strut;
  }
  world.placedCount += 1;
  return rocket;
}

/** Drop the heavy iron wrecking ball above `x`. */
export function dropWreckingBall(world, x) {
  const ball = makeBall(x, 110, WRECK_RADIUS, 'wreck', WRECK_MASS);
  ball.vy = 60;
  world.balls.push(ball);
  return ball;
}

/** Light every rocket that still has fuel. */
export function launchRockets(world) {
  let lit = 0;
  for (const rocket of world.rockets) {
    if (rocket.fuel > 0 && !rocket.stick.broken) {
      rocket.lit = true;
      lit += 1;
    }
  }
  if (lit > 0) world.launches += 1;
  return lit;
}

/** Erase the nearest part to (x, y): a ball, a rocket or a stick. */
export function eraseNear(world, x, y) {
  for (let i = 0; i < world.balls.length; i += 1) {
    const ball = world.balls[i];
    if (Math.hypot(ball.x - x, ball.y - y) < ball.radius + 14) {
      world.balls.splice(i, 1);
      prunePoints(world);
      return 'ball';
    }
  }
  for (let i = 0; i < world.rockets.length; i += 1) {
    const rocket = world.rockets[i];
    const mx = (rocket.stick.a.x + rocket.stick.b.x) / 2;
    const my = (rocket.stick.a.y + rocket.stick.b.y) / 2;
    if (Math.hypot(mx - x, my - y) < 34) {
      world.rockets.splice(i, 1);
      prunePoints(world);
      return 'rocket';
    }
  }
  let best = null;
  let bestDist = 26;
  for (const stick of world.sticks) {
    const mx = (stick.a.x + stick.b.x) / 2;
    const my = (stick.a.y + stick.b.y) / 2;
    const dist = Math.hypot(mx - x, my - y);
    if (dist < bestDist) {
      best = stick;
      bestDist = dist;
    }
  }
  if (best) {
    world.sticks = world.sticks.filter((stick) => stick !== best);
    prunePoints(world);
    return 'stick';
  }
  return null;
}

/** Empty the sandbox, back to a clean sky and bare ground. */
export function clearWorld(world) {
  world.points = [];
  world.sticks = [];
  world.balls = [];
  world.rockets = [];
  world.particles = [];
  world.placedCount = 0;
  world.breaks = 0;
  world.launches = 0;
  world.bestHeightCm = 0;
  world.lineCrossed = false;
  world.lineBonus = 0;
}

export function say(world, text, seconds = 2.5) {
  world.message = text;
  world.messageUntil = world.time + seconds;
}

/** A puff of dust or a spark at (x, y), drifting with the wind. */
export function puff(world, x, y, count, colour) {
  const random = makeRandom((world.seed * 7919 + Math.floor(x * 7 + y * 13)) >>> 0);
  for (let i = 0; i < count; i += 1) {
    world.particles.push({
      x,
      y,
      vx: range(random, -90, 90),
      vy: range(random, -120, -10),
      life: range(random, 0.4, 0.9),
      max: 0.9,
      size: range(random, 2, 5),
      colour,
    });
  }
}

function stepParticles(world, dt) {
  for (const p of world.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 260 * dt;
    p.vx *= 0.98;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
}

/** One fixed step of the whole sandbox, plus its bookkeeping. */
export function stepWorld(world, dt) {
  const events = [];
  stepPhysics(world, events);
  world.time += dt;
  for (const event of events) {
    if (event.type === 'break') {
      world.breaks += 1;
      puff(world, event.x, event.y, 14, '#c9a06a');
    } else if (event.type === 'bounce' && event.hard) {
      puff(world, event.x, event.y, 5, '#d8c9a8');
    } else if (event.type === 'flame') {
      world.particles.push({
        x: event.x,
        y: event.y,
        vx: event.ux * 140 + (Math.random() - 0.5) * 60,
        vy: event.uy * 140 + (Math.random() - 0.5) * 60,
        life: 0.35,
        max: 0.35,
        size: 4,
        colour: pick(makeRandom((world.time * 1000) | 0), ['#ff9d2e', '#ffc93c', '#ff6b35']),
      });
    }
  }
  stepParticles(world, dt);
  prunePoints(world);

  // The height challenge: how high does the tallest joint reach? The
  // wrecking ball does not count — it is a tool, not a construction.
  let top = GROUND_Y;
  for (const point of world.points) top = Math.min(top, point.y);
  for (const ball of world.balls) {
    if (ball.kind === 'wreck') continue;
    top = Math.min(top, ball.y - ball.radius);
  }
  const heightCm = Math.max(0, Math.round((GROUND_Y - top) / 4));
  if (heightCm > world.bestHeightCm) world.bestHeightCm = heightCm;
  if (!world.lineCrossed && top < TARGET_Y) {
    world.lineCrossed = true;
    world.lineBonus = 250;
    say(world, 'Above the line — 250 bonus!', 3);
  }
  return events;
}

/** The score the HUD shows: height climbed plus the line bonus. */
export function scoreOf(world) {
  return world.bestHeightCm + world.lineBonus;
}

/** How many parts the player (or the demo) has put in the world. */
export function partCount(world) {
  return world.sticks.length + world.balls.length + world.rockets.length;
}

// ---------------------------------------------------------------------------
// Demo scenes. These are what a fresh page shows before the player touches
// anything: a tower to knock down, a cart to drive, a rocket to light.
// ---------------------------------------------------------------------------

function plank(world, x1, y1, x2, y2) {
  return placeSpan(world, x1, y1, x2, y2, 'plank');
}

function beam(world, x1, y1, x2, y2) {
  return placeSpan(world, x1, y1, x2, y2, 'beam');
}

/** A braced tower on the right, a wheeled cart with a rocket on the left. */
export function buildDemo(world) {
  clearWorld(world);
  const tx = 900;
  const base = GROUND_Y;
  // Tower: three storeys of planks with cross braces.
  beam(world, tx - 70, base, tx + 70, base);
  plank(world, tx - 70, base, tx - 70, base - 110);
  plank(world, tx + 70, base, tx + 70, base - 110);
  plank(world, tx - 70, base - 110, tx + 70, base - 110);
  plank(world, tx - 70, base, tx + 70, base - 110);
  plank(world, tx + 70, base, tx - 70, base - 110);
  plank(world, tx - 55, base - 110, tx - 55, base - 210);
  plank(world, tx + 55, base - 110, tx + 55, base - 210);
  plank(world, tx - 55, base - 210, tx + 55, base - 210);
  plank(world, tx - 55, base - 110, tx + 55, base - 210);
  plank(world, tx + 55, base - 110, tx - 55, base - 210);
  plank(world, tx - 38, base - 210, tx - 38, base - 300);
  plank(world, tx + 38, base - 210, tx + 38, base - 300);
  plank(world, tx - 38, base - 300, tx + 38, base - 300);
  plank(world, tx - 38, base - 210, tx + 38, base - 300);
  // A fourth storey, as wide as the third, reaching toward the line.
  plank(world, tx - 38, base - 300, tx - 38, base - 380);
  plank(world, tx + 38, base - 300, tx + 38, base - 380);
  plank(world, tx - 38, base - 380, tx + 38, base - 380);
  plank(world, tx - 38, base - 300, tx + 38, base - 380);
  // A flag on top, made of two short planks.
  plank(world, tx, base - 380, tx, base - 430);
  plank(world, tx, base - 430, tx + 34, base - 418);
  // The cart: a plank body on two wheels, a rocket on its back.
  const cartY = base - 22;
  plank(world, 300, cartY, 430, cartY);
  placeBall(world, 322, base - 22, 'wheel');
  placeBall(world, 408, base - 22, 'wheel');
  placeRocket(world, 380, cartY);
  // Loose balls waiting to be knocked about.
  placeBall(world, 620, base - 16, 'ball');
  placeBall(world, 660, base - 16, 'ball');
  placeBall(world, 640, base - 48, 'ball');
  return world;
}

/** A bridge across three A-frame supports, with a trussed deck, and a
 * rocket cart parked on the ground at its left end, ready to launch over it. */
export function buildBridge(world) {
  clearWorld(world);
  const base = GROUND_Y;
  // Three A-frame supports: splayed legs that cannot lean as a pair.
  for (const cx of [440, 640, 840]) {
    plank(world, cx - 42, base, cx, base - 180);
    plank(world, cx + 42, base, cx, base - 180);
    plank(world, cx - 42, base - 90, cx + 42, base - 90);
  }
  // The deck, jointed beam by beam, with a trussed chord beneath it.
  beam(world, 440, base - 180, 640, base - 176);
  beam(world, 640, base - 176, 840, base - 180);
  beam(world, 440, base - 120, 640, base - 120);
  beam(world, 640, base - 120, 840, base - 120);
  plank(world, 440, base - 180, 440, base - 120);
  plank(world, 640, base - 176, 640, base - 120);
  plank(world, 840, base - 180, 840, base - 120);
  plank(world, 440, base - 180, 640, base - 120);
  plank(world, 640, base - 176, 840, base - 120);
  plank(world, 640, base - 176, 440, base - 120);
  plank(world, 840, base - 180, 640, base - 120);
  // The rocket cart, parked on the ground at the bridge's left end,
  // ready to launch over it.
  const cartY = base - 22;
  plank(world, 180, cartY, 310, cartY);
  placeBall(world, 202, cartY, 'wheel');
  placeBall(world, 288, cartY, 'wheel');
  placeRocket(world, 280, cartY);
  // A ball resting on the deck to show it holds.
  placeBall(world, 640, base - 192, 'ball');
  return world;
}
