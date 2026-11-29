// Tumbleworks — the game loop, the toolbar and the HUD.
// The canvas is the game; the toolbar above it is plain DOM so the tools
// stay crisp and clickable at any window size. The world runs on a fixed
// 60 Hz step with an accumulator, so the simulation is the same on every
// machine. A ?shot= URL stages one deterministic scene instead, for the
// screenshots the entry is judged by.

import { STEP, VIEW } from './config.js';
import { bindInput } from './input.js';
import { renderWorld } from './render.js';
import { stageShot } from './shots.js';
import {
  buildDemo,
  clearWorld,
  createWorld,
  dropWreckingBall,
  eraseNear,
  launchRockets,
  partCount,
  placeBall,
  placeRocket,
  placeSpan,
  say,
  scoreOf,
  stepWorld,
} from './world.js';
import { isMuted, playClick, playEvent, playLaunch, playPlace, playWin, setMuted, unlockAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
// The canvas keeps the game's logical size; CSS scales it to the window.
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const statusEl = document.getElementById('status');
const partsEl = document.getElementById('hud-parts');
const scoreEl = document.getElementById('hud-score');
const heightEl = document.getElementById('hud-height');
const noteEl = document.getElementById('hud-note');
const toolButtons = [...document.querySelectorAll('[data-tool]')];
const playButton = document.getElementById('btn-play');
const wreckButton = document.getElementById('btn-wreck');
const launchButton = document.getElementById('btn-launch');
const gravityButton = document.getElementById('btn-gravity');
const clearButton = document.getElementById('btn-clear');
const muteButton = document.getElementById('btn-mute');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? 1) || 1;

const world = createWorld(seed);
let tool = 'plank';
let preview = null;
let wasCrossed = false;

buildDemo(world);

function setTool(next) {
  tool = next;
  for (const button of toolButtons) {
    const active = button.dataset.tool === next;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', active ? 'true' : 'false');
  }
  playClick();
}

function toggleRunning() {
  world.running = !world.running;
  playButton.textContent = world.running ? 'Pause' : 'Play';
  playButton.setAttribute('aria-pressed', world.running ? 'false' : 'true');
  say(world, world.running ? 'Running' : 'Paused — place parts freely', 2);
}

function flipGravity() {
  world.gravityFlipped = !world.gravityFlipped;
  gravityButton.textContent = world.gravityFlipped ? 'Gravity: up' : 'Gravity: down';
  say(world, world.gravityFlipped ? 'Gravity flipped — hold on tight' : 'Gravity back to normal', 2);
  playClick();
}

function clearAll() {
  clearWorld(world);
  wasCrossed = false;
  say(world, 'Cleared — a clean sky to build in', 2.5);
  playClick();
}

function wreckIt() {
  const x = 300 + Math.random() * 680;
  dropWreckingBall(world, x);
  say(world, 'Wrecking ball incoming', 2);
  playLaunch();
}

function launchAll() {
  const lit = launchRockets(world);
  if (lit > 0) {
    say(world, `${lit} rocket${lit === 1 ? '' : 's'} away`, 2);
    playLaunch();
  } else {
    say(world, 'No rockets to light — place one first', 2.5);
  }
}

function toggleMute() {
  setMuted(!isMuted());
  muteButton.textContent = isMuted() ? 'Sound: off' : 'Sound: on';
}

function applyTool(used, x1, y1, x2, y2) {
  let placed = false;
  if (used === 'plank' || used === 'beam') {
    placed = placeSpan(world, x1, y1, x2 ?? x1, y2 ?? y1, used) !== null;
    if (!placed) say(world, used === 'beam' ? 'Beams run 60 to 380 px' : 'Planks run 42 to 320 px', 2);
  } else if (used === 'wheel' || used === 'ball') {
    placeBall(world, x1, y1, used);
    placed = true;
  } else if (used === 'rocket') {
    placeRocket(world, x1, y1);
    placed = true;
  } else if (used === 'wreck') {
    dropWreckingBall(world, x1);
    placed = true;
  } else if (used === 'erase') {
    placed = eraseNear(world, x1, y1) !== null;
  }
  if (placed) playPlace();
}

// What the input layer calls back into: the world, the current tool, and
// the actions a gesture should trigger.
const hooks = {
  world,
  tool: () => tool,
  setTool,
  setPreview: (next) => {
    preview = next;
  },
  unlockAudio,
  toggleRunning,
  flipGravity,
  clearAll,
  wreckIt,
  launchAll,
  toggleMute,
  applyTool,
};

function wireToolbar() {
  for (const button of toolButtons) {
    button.addEventListener('click', () => {
      unlockAudio();
      setTool(button.dataset.tool);
    });
  }
  playButton.addEventListener('click', () => {
    unlockAudio();
    toggleRunning();
  });
  wreckButton.addEventListener('click', () => {
    unlockAudio();
    wreckIt();
  });
  launchButton.addEventListener('click', () => {
    unlockAudio();
    launchAll();
  });
  gravityButton.addEventListener('click', () => {
    unlockAudio();
    flipGravity();
  });
  clearButton.addEventListener('click', () => {
    unlockAudio();
    clearAll();
  });
  muteButton.addEventListener('click', () => {
    unlockAudio();
    toggleMute();
  });
  setTool('plank');
}

function updateHud() {
  partsEl.textContent = `${partCount(world)} parts`;
  scoreEl.textContent = `Score ${scoreOf(world)}`;
  heightEl.textContent = `Best height ${world.bestHeightCm} cm`;
  const note = world.time < world.messageUntil ? world.message : '';
  noteEl.textContent = note;
  statusEl.textContent = note || `Tumbleworks: ${partCount(world)} parts, score ${scoreOf(world)}`;
  if (world.lineCrossed && !wasCrossed) {
    wasCrossed = true;
    playWin();
  }
}

let last = performance.now();
let accumulator = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (world.running) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      const events = stepWorld(world, STEP);
      for (const event of events) playEvent(event);
      accumulator -= STEP;
    }
  }
  renderWorld(ctx, world, preview);
  updateHud();
}

if (shotName) {
  // Staged scenes are stills: run the physics, draw once, stop.
  const note = stageShot(shotName, world);
  say(world, note, 3600);
  renderWorld(ctx, world, null);
  updateHud();
} else {
  say(world, 'Drag to build — the tower is waiting', 4);
  bindInput(canvas, hooks);
  wireToolbar();
  updateHud();
  requestAnimationFrame(frame);
}
