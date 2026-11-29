// Tumbleworks physics — a small verlet engine written for this game.
// Points carry position and previous position; sticks hold pairs of
// points at a rest length and snap when they are strained too far.
// Balls are velocity bodies that bounce, roll and knock points around.
// Nothing here knows about tools or the screen: it only moves bodies.

import {
  AIR_DRAG,
  BALL_BOUNCE,
  BREAK_BEAM,
  BREAK_ROPE,
  BREAK_WOOD,
  CEILING_Y,
  GRAVITY,
  GROUND_Y,
  POINT_RADIUS,
  ROCKET_FUEL_SECONDS,
  ROCKET_THRUST,
  STEP,
  WALL_LEFT,
  WALL_RIGHT,
} from './config.js';

export function makePoint(x, y) {
  return { x, y, px: x, py: y, pinned: false };
}

export function makeStick(a, b, kind) {
  const rest = Math.hypot(b.x - a.x, b.y - a.y);
  const breakAt = kind === 'beam' ? BREAK_BEAM : kind === 'rope' ? BREAK_ROPE : BREAK_WOOD;
  return { a, b, rest, kind, breakAt, broken: false };
}

export function makeBall(x, y, radius, kind, mass) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    radius,
    kind,
    mass: mass ?? (radius * radius) / 500,
    spin: 0,
    dead: false,
  };
}

/** A rocket is a short plank that pushes itself along its own axis. */
export function makeRocket(a, b) {
  return {
    stick: makeStick(a, b, 'beam'),
    fuel: ROCKET_FUEL_SECONDS,
    lit: false,
    // The tip the flame comes out of: the second point of the stick.
    tip: b,
  };
}

function distance(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/**
 * Push a ball out of the capsule around a stick, and shove the stick's
 * ends a little in return, so a heavy ball can sag or break what it lands
 * on. A ball dead-centre on the stick is pushed up. A heavy ball arriving
 * fast smashes the stick outright — that is how the wrecking ball works.
 */
function collideBallStick(ball, stick, events) {
  if (stick.broken) return;
  const { a, b } = stick;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy || 0.0001;
  let t = ((ball.x - a.x) * dx + (ball.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const cx = a.x + dx * t;
  const cy = a.y + dy * t;
  let nx = ball.x - cx;
  let ny = ball.y - cy;
  let dist = Math.hypot(nx, ny);
  const min = ball.radius + 3;
  if (dist >= min) return;
  if (dist === 0) {
    nx = 0;
    ny = -1;
    dist = 1;
  }
  nx /= dist;
  ny /= dist;
  const overlap = min - dist;
  ball.x += nx * overlap * 0.8;
  ball.y += ny * overlap * 0.8;
  const pushA = overlap * 0.2 * (1 - t);
  const pushB = overlap * 0.2 * t;
  if (!a.pinned) {
    a.x -= nx * pushA;
    a.y -= ny * pushA;
  }
  if (!b.pinned) {
    b.x -= nx * pushB;
    b.y -= ny * pushB;
  }
  const into = ball.vx * nx + ball.vy * ny;
  if (into < 0) {
    ball.vx -= nx * into * 0.5;
    ball.vy -= ny * into * 0.5;
    if (ball.mass >= 4 && -into > 450) {
      stick.broken = true;
      events.push({ type: 'break', x: cx, y: cy });
    }
  }
}

/**
 * Advance the world one fixed step. `events` collects what happened so
 * the renderer and the sound layer can answer it: breaks, bounces and
 * rocket flames, each with a position.
 */
export function stepPhysics(world, events) {
  const gravity = world.gravityFlipped ? -GRAVITY : GRAVITY;

  // Rockets burn first: thrust along the stick, away from its tail.
  for (const rocket of world.rockets) {
    if (!rocket.lit || rocket.fuel <= 0) continue;
    rocket.fuel -= STEP;
    const { a, b } = rocket.stick;
    const len = Math.max(1, distance(a, b));
    const ux = (b.x - a.x) / len;
    const uy = (b.y - a.y) / len;
    const push = ROCKET_THRUST * STEP * STEP;
    for (const point of [a, b]) {
      if (point.pinned) continue;
      point.x += ux * push * 0.5;
      point.y += uy * push * 0.5;
    }
    events.push({ type: 'flame', x: b.x, y: b.y, ux: -ux, uy: -uy });
    if (rocket.fuel <= 0) events.push({ type: 'burnout', x: b.x, y: b.y });
  }

  // Verlet integration for every free point.
  for (const point of world.points) {
    if (point.pinned) continue;
    const vx = (point.x - point.px) * AIR_DRAG;
    const vy = (point.y - point.py) * AIR_DRAG;
    point.px = point.x;
    point.py = point.y;
    point.x += vx;
    point.y += vy + gravity * STEP * STEP;
  }

  // Balls move on velocity, then the constraints pull everything true.
  for (const ball of world.balls) {
    ball.vy += gravity * STEP;
    ball.vx *= 0.999;
    ball.vy *= 0.999;
    ball.x += ball.vx * STEP;
    ball.y += ball.vy * STEP;
    ball.spin += (ball.vx / Math.max(8, ball.radius)) * STEP;
  }

  // Five relaxation passes keep towers and trusses stiff instead of saggy.
  for (let pass = 0; pass < 5; pass += 1) {
    for (const stick of world.sticks) {
      if (stick.broken) continue;
      const { a, b } = stick;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 0.0001;
      const diff = (len - stick.rest) / len;
      const aFree = a.pinned ? 0 : 1;
      const bFree = b.pinned ? 0 : 1;
      const sum = aFree + bFree;
      if (sum === 0) continue;
      const ox = dx * diff * 0.5;
      const oy = dy * diff * 0.5;
      if (aFree) {
        a.x += ox * (2 * aFree) / sum;
        a.y += oy * (2 * aFree) / sum;
      }
      if (bFree) {
        b.x -= ox * (2 * bFree) / sum;
        b.y -= oy * (2 * bFree) / sum;
      }
    }
    for (const rocket of world.rockets) {
      const stick = rocket.stick;
      if (stick.broken) continue;
      const { a, b } = stick;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 0.0001;
      const diff = (len - stick.rest) / len;
      const ox = dx * diff * 0.5;
      const oy = dy * diff * 0.5;
      if (!a.pinned) {
        a.x += ox;
        a.y += oy;
      }
      if (!b.pinned) {
        b.x -= ox;
        b.y -= oy;
      }
    }
  }

  // Sticks strained past their limit snap, with dust and a sound.
  for (const stick of world.sticks) {
    if (stick.broken) continue;
    const strain = Math.abs(distance(stick.a, stick.b) - stick.rest) / stick.rest;
    if (strain > stick.breakAt) {
      stick.broken = true;
      events.push({
        type: 'break',
        x: (stick.a.x + stick.b.x) / 2,
        y: (stick.a.y + stick.b.y) / 2,
      });
    }
  }
  for (const rocket of world.rockets) {
    const stick = rocket.stick;
    if (stick.broken) continue;
    const strain = Math.abs(distance(stick.a, stick.b) - stick.rest) / stick.rest;
    if (strain > stick.breakAt) {
      stick.broken = true;
      rocket.lit = false;
      events.push({
        type: 'break',
        x: (stick.a.x + stick.b.x) / 2,
        y: (stick.a.y + stick.b.y) / 2,
      });
    }
  }
  world.sticks = world.sticks.filter((stick) => !stick.broken);

  // Points collide with the ground, the walls and the ceiling. A point
  // resting on the ground grips it: without friction every foot slides
  // and every tower and bridge slowly spreads itself flat.
  for (const point of world.points) {
    if (point.y > GROUND_Y - POINT_RADIUS) {
      point.y = GROUND_Y - POINT_RADIUS;
      point.px = point.x - (point.x - point.px) * 0.5;
      point.py = point.y + (point.y - point.py) * 0.4;
    }
    if (point.y < CEILING_Y + POINT_RADIUS) {
      point.y = CEILING_Y + POINT_RADIUS;
    }
    if (point.x < WALL_LEFT + POINT_RADIUS) point.x = WALL_LEFT + POINT_RADIUS;
    if (point.x > WALL_RIGHT - POINT_RADIUS) point.x = WALL_RIGHT - POINT_RADIUS;
  }

  // Balls and wrecking balls collide with sticks as capsules, so a ball
  // can rest on a bridge deck and a wrecking ball smashes through a tower
  // instead of slipping between its joints. Wheels are exempt: they roll
  // on the ground and are shoved by joints, not by planks.
  for (const ball of world.balls) {
    if (ball.kind === 'wheel') continue;
    for (const stick of world.sticks) {
      collideBallStick(ball, stick, events);
    }
    for (const rocket of world.rockets) {
      collideBallStick(ball, rocket.stick, events);
    }
  }
  for (const rocket of world.rockets) {
    if (rocket.stick.broken) rocket.lit = false;
  }

  // Balls collide with the ground, the walls and the ceiling.
  for (const ball of world.balls) {
    if (ball.y + ball.radius > GROUND_Y) {
      ball.y = GROUND_Y - ball.radius;
      if (Math.abs(ball.vy) > 60) {
        events.push({ type: 'bounce', x: ball.x, y: GROUND_Y, hard: Math.abs(ball.vy) > 420 });
      }
      ball.vy = -ball.vy * BALL_BOUNCE;
      ball.vx *= 0.86;
      if (Math.abs(ball.vy) < 24) ball.vy = 0;
    }
    if (ball.y - ball.radius < CEILING_Y) {
      ball.y = CEILING_Y + ball.radius;
      ball.vy = Math.abs(ball.vy) * BALL_BOUNCE;
    }
    if (ball.x - ball.radius < WALL_LEFT) {
      ball.x = WALL_LEFT + ball.radius;
      ball.vx = Math.abs(ball.vx) * BALL_BOUNCE;
    }
    if (ball.x + ball.radius > WALL_RIGHT) {
      ball.x = WALL_RIGHT - ball.radius;
      ball.vx = -Math.abs(ball.vx) * BALL_BOUNCE;
    }
  }

  // Balls knock each other apart.
  for (let i = 0; i < world.balls.length; i += 1) {
    for (let j = i + 1; j < world.balls.length; j += 1) {
      const a = world.balls[i];
      const b = world.balls[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const min = a.radius + b.radius;
      const dist = Math.hypot(dx, dy);
      if (dist >= min || dist === 0) continue;
      const push = (min - dist) / 2;
      const ux = dx / dist;
      const uy = dy / dist;
      const total = a.mass + b.mass;
      a.x -= ux * push * (2 * b.mass) / total;
      a.y -= uy * push * (2 * b.mass) / total;
      b.x += ux * push * (2 * a.mass) / total;
      b.y += uy * push * (2 * a.mass) / total;
      const along = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
      if (along < 0) {
        const impulse = -along * 0.7;
        a.vx -= ux * impulse * (b.mass / total);
        a.vy -= uy * impulse * (b.mass / total);
        b.vx += ux * impulse * (a.mass / total);
        b.vy += uy * impulse * (a.mass / total);
      }
    }
  }

  // Balls shove points out of the way, so a rolling ball can topple a tower.
  for (const ball of world.balls) {
    for (const point of world.points) {
      if (point.pinned) continue;
      const dx = point.x - ball.x;
      const dy = point.y - ball.y;
      const min = ball.radius + POINT_RADIUS;
      const dist = Math.hypot(dx, dy);
      if (dist >= min || dist === 0) continue;
      const push = (min - dist) / dist;
      point.x += dx * push * 0.8;
      point.y += dy * push * 0.8;
    }
  }

  // A ball that rolls off the bottom edge is gone for good.
  world.balls = world.balls.filter((ball) => ball.y < 1200);
}
