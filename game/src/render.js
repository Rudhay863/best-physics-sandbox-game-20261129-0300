// Tumbleworks renderer — everything the player sees, drawn on one canvas.
// Warm workshop light: an amber sky, soft hills, timber parts with grain,
// dust where things break and flame where rockets burn. No images, no
// fonts from the network: every pixel is drawn here.

import { GROUND_Y, TARGET_Y, VIEW } from './config.js';

const SKY_TOP = '#ffe3ae';
const SKY_BOTTOM = '#fff6e0';
const HILL_FAR = '#e8c98f';
const HILL_NEAR = '#d9b878';
const GRASS = '#7da65c';
const DIRT = '#a9805a';
const DIRT_DARK = '#966f47';
const WOOD = '#b07a3e';
const WOOD_DARK = '#8a5f2c';
const WOOD_LIGHT = '#cf9a58';
const BEAM = '#9c6b34';
const BALL_COLOURS = ['#d9534f', '#4f8fd9', '#e8a13c', '#5aa469'];
const WHEEL = '#3d3a36';
const WHEEL_HUB = '#c9c2b4';
const ROCKET_BODY = '#d9534f';
const ROCKET_TIP = '#f2ead8';
const WRECK = '#4a4a52';
const JOINT = '#5d4322';
const TARGET = '#c96a1e';

function drawSky(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, SKY_TOP);
  sky.addColorStop(0.62, SKY_BOTTOM);
  sky.addColorStop(1, '#ffeecf');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // A low sun, drawn, never an image.
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(1080, 130, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 215, 106, 0.25)';
  ctx.beginPath();
  ctx.arc(1080, 130, 70, 0, Math.PI * 2);
  ctx.fill();

  // Slow clouds, drifting with the world's own clock so a still frame is
  // always the same picture.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  const clouds = [
    [180, 150, 1],
    [520, 110, 0.7],
    [860, 190, 0.85],
    [1150, 90, 0.6],
  ];
  for (const [baseX, y, scale] of clouds) {
    const x = ((baseX + time * 9) % 1500) - 110;
    ctx.beginPath();
    ctx.ellipse(x, y, 52 * scale, 18 * scale, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 34 * scale, y + 6 * scale, 38 * scale, 14 * scale, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 36 * scale, y + 7 * scale, 34 * scale, 13 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // A hot-air balloon crossing the sky, and three birds.
  const balloonX = ((260 + time * 14) % 1500) - 110;
  const balloonY = 190 + Math.sin(time * 0.5) * 8;
  ctx.fillStyle = '#d9534f';
  ctx.beginPath();
  ctx.ellipse(balloonX, balloonY, 26, 32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8a13c';
  ctx.beginPath();
  ctx.ellipse(balloonX, balloonY, 12, 32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5d4322';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(balloonX - 14, balloonY + 24);
  ctx.lineTo(balloonX - 8, balloonY + 44);
  ctx.moveTo(balloonX + 14, balloonY + 24);
  ctx.lineTo(balloonX + 8, balloonY + 44);
  ctx.stroke();
  ctx.fillStyle = '#8a5f2c';
  ctx.fillRect(balloonX - 8, balloonY + 44, 16, 10);

  ctx.strokeStyle = '#5d4322';
  ctx.lineWidth = 2;
  const birds = [
    [700, 150],
    [760, 130],
    [730, 180],
  ];
  for (const [bx, by] of birds) {
    const flap = Math.sin(time * 6 + bx) * 4;
    const x = ((bx + time * 22) % 1500) - 110;
    ctx.beginPath();
    ctx.moveTo(x - 10, by + flap);
    ctx.quadraticCurveTo(x - 3, by - 4, x, by);
    ctx.quadraticCurveTo(x + 3, by - 4, x + 10, by + flap);
    ctx.stroke();
  }

  // Two ridges of distant hills.
  ctx.fillStyle = HILL_FAR;
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.bezierCurveTo(220, 560, 420, 640, 640, 600);
  ctx.bezierCurveTo(860, 560, 1060, 650, 1280, 600);
  ctx.lineTo(1280, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = HILL_NEAR;
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.bezierCurveTo(180, 660, 380, 690, 600, 668);
  ctx.bezierCurveTo(820, 646, 1040, 690, 1280, 662);
  ctx.lineTo(1280, GROUND_Y);
  ctx.closePath();
  ctx.fill();
}

function drawTargetLine(ctx, crossed) {
  ctx.save();
  ctx.strokeStyle = crossed ? '#5aa469' : TARGET;
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(40, TARGET_Y);
  ctx.lineTo(VIEW.width - 40, TARGET_Y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = crossed ? '#5aa469' : TARGET;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(crossed ? 'Line reached' : 'Build above this line', 48, TARGET_Y - 10);
  // A small flag at the line's right end.
  ctx.fillRect(VIEW.width - 52, TARGET_Y - 26, 3, 26);
  ctx.beginPath();
  ctx.moveTo(VIEW.width - 49, TARGET_Y - 26);
  ctx.lineTo(VIEW.width - 28, TARGET_Y - 19);
  ctx.lineTo(VIEW.width - 49, TARGET_Y - 12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawGround(ctx) {
  ctx.fillStyle = DIRT;
  ctx.fillRect(0, GROUND_Y, VIEW.width, VIEW.height - GROUND_Y);
  ctx.fillStyle = DIRT_DARK;
  for (let x = 0; x < VIEW.width; x += 64) {
    ctx.fillRect(x + 18, GROUND_Y + 22, 26, 4);
    ctx.fillRect(x + 40, GROUND_Y + 40, 18, 4);
  }
  ctx.fillStyle = GRASS;
  ctx.fillRect(0, GROUND_Y, VIEW.width, 10);
  ctx.fillStyle = '#8fb96e';
  for (let x = 8; x < VIEW.width; x += 26) {
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y + 2);
    ctx.lineTo(x + 3, GROUND_Y - 7);
    ctx.lineTo(x + 6, GROUND_Y + 2);
    ctx.closePath();
    ctx.fill();
  }
}

function drawStick(ctx, stick) {
  const { a, b } = stick;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const half = stick.kind === 'beam' ? 7 : 5;
  ctx.save();
  ctx.strokeStyle = stick.kind === 'beam' ? BEAM : WOOD;
  ctx.lineWidth = half * 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  // A grain line down the middle and lighter top edge, for weight.
  ctx.strokeStyle = WOOD_LIGHT;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(a.x + nx * (half - 2), a.y + ny * (half - 2));
  ctx.lineTo(b.x + nx * (half - 2), b.y + ny * (half - 2));
  ctx.stroke();
  ctx.strokeStyle = WOOD_DARK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(a.x - nx * (half - 2), a.y - ny * (half - 2));
  ctx.lineTo(b.x - nx * (half - 2), b.y - ny * (half - 2));
  ctx.stroke();
  // Bolted joints at both ends.
  for (const p of [a, b]) {
    ctx.fillStyle = JOINT;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d9c9a8';
    ctx.beginPath();
    ctx.arc(p.x - 1, p.y - 1, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBall(ctx, ball, index) {
  ctx.save();
  // Soft shadow on the ground.
  const heightAbove = Math.max(0, GROUND_Y - (ball.y + ball.radius));
  const shadowAlpha = Math.max(0.05, 0.22 - heightAbove / 1400);
  ctx.fillStyle = `rgba(60, 40, 20, ${shadowAlpha.toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(ball.x, GROUND_Y + 4, ball.radius * 0.9, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (ball.kind === 'wreck') {
    ctx.fillStyle = WRECK;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6a6a74';
    ctx.beginPath();
    ctx.arc(ball.x - 8, ball.y - 9, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2e2e34';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('9t', ball.x, ball.y + 5);
  } else if (ball.kind === 'wheel') {
    ctx.fillStyle = WHEEL;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a8578';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i += 1) {
      const angle = ball.spin + (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.moveTo(ball.x, ball.y);
      ctx.lineTo(ball.x + Math.cos(angle) * (ball.radius - 4), ball.y + Math.sin(angle) * (ball.radius - 4));
      ctx.stroke();
    }
    ctx.fillStyle = WHEEL_HUB;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const colour = BALL_COLOURS[index % BALL_COLOURS.length];
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.arc(ball.x - 5, ball.y - 6, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRocket(ctx, rocket) {
  const { a, b } = rocket.stick;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  ctx.save();
  // Body: a red tube from tail to tip.
  ctx.fillStyle = ROCKET_BODY;
  ctx.beginPath();
  ctx.moveTo(a.x + nx * 8, a.y + ny * 8);
  ctx.lineTo(b.x + nx * 5, b.y + ny * 5);
  ctx.lineTo(b.x + ux * 10, b.y + uy * 10);
  ctx.lineTo(b.x - nx * 5, b.y - ny * 5);
  ctx.lineTo(a.x - nx * 8, a.y - ny * 8);
  ctx.closePath();
  ctx.fill();
  // Pale nose cone.
  ctx.fillStyle = ROCKET_TIP;
  ctx.beginPath();
  ctx.moveTo(b.x + nx * 5, b.y + ny * 5);
  ctx.lineTo(b.x + ux * 10, b.y + uy * 10);
  ctx.lineTo(b.x - nx * 5, b.y - ny * 5);
  ctx.closePath();
  ctx.fill();
  // Fins at the tail.
  ctx.fillStyle = '#8a2f2a';
  ctx.beginPath();
  ctx.moveTo(a.x + nx * 8, a.y + ny * 8);
  ctx.lineTo(a.x - ux * 12 + nx * 16, a.y - uy * 12 + ny * 16);
  ctx.lineTo(a.x - ux * 4 + nx * 8, a.y - uy * 4 + ny * 8);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(a.x - nx * 8, a.y - ny * 8);
  ctx.lineTo(a.x - ux * 12 - nx * 16, a.y - uy * 12 - ny * 16);
  ctx.lineTo(a.x - ux * 4 - nx * 8, a.y - uy * 4 - ny * 8);
  ctx.closePath();
  ctx.fill();
  // A live flame while it burns.
  if (rocket.lit && rocket.fuel > 0) {
    const flicker = 14 + Math.sin(Date.now() / 40) * 5;
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.moveTo(a.x + nx * 7, a.y + ny * 7);
    ctx.lineTo(a.x - ux * flicker, a.y - uy * flicker);
    ctx.lineTo(a.x - nx * 7, a.y - ny * 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffc93c';
    ctx.beginPath();
    ctx.moveTo(a.x + nx * 4, a.y + ny * 4);
    ctx.lineTo(a.x - ux * (flicker * 0.55), a.y - uy * (flicker * 0.55));
    ctx.lineTo(a.x - nx * 4, a.y - ny * 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** The drag preview: a ghost plank and its length, while the mouse is down. */
export function drawPreview(ctx, preview) {
  if (!preview) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(93, 67, 34, 0.85)';
  ctx.lineWidth = 5;
  ctx.setLineDash([8, 6]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(preview.x1, preview.y1);
  ctx.lineTo(preview.x2, preview.y2);
  ctx.stroke();
  ctx.setLineDash([]);
  const len = Math.round(Math.hypot(preview.x2 - preview.x1, preview.y2 - preview.y1));
  const ok = len >= preview.min && len <= preview.max;
  ctx.fillStyle = ok ? '#5d4322' : '#b3261e';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${len}px`, (preview.x1 + preview.x2) / 2, (preview.y1 + preview.y2) / 2 - 12);
  // Snap rings on any joint the drag would join.
  for (const joint of preview.snaps) {
    ctx.strokeStyle = '#c96a1e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(joint.x, joint.y, 12, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Draw one frame of the world onto `ctx`. */
export function renderWorld(ctx, world, preview) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawSky(ctx, world.time);
  drawTargetLine(ctx, world.lineCrossed);
  drawGround(ctx);
  for (const stick of world.sticks) drawStick(ctx, stick);
  for (const rocket of world.rockets) {
    if (!rocket.stick.broken) drawRocket(ctx, rocket);
  }
  world.balls.forEach((ball, index) => drawBall(ctx, ball, index));
  drawParticles(ctx, world.particles);
  drawPreview(ctx, preview);
}
