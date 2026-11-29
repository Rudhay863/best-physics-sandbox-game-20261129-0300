// Tumbleworks input — mouse and keyboard for the sandbox.
// Drag to lay planks and beams, click to drop balls, wheels and rockets,
// drag a joint to pull the world around. The toolbar owns the buttons;
// this file owns the canvas pointer and the shortcuts.

import { BEAM_MAX, BEAM_MIN, PLANK_MAX, PLANK_MIN, VIEW } from './config.js';
import { nearestPoint } from './world.js';

/**
 * Convert a pointer event on the canvas to world coordinates. The canvas
 * keeps a fixed logical size and scales to fit its element, so the scale
 * is the ratio of the two.
 */
export function toWorld(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = VIEW.width / rect.width;
  const scaleY = VIEW.height / rect.height;
  return {
    x: (event.clientX - rect.left) * scaleX,
    y: (event.clientY - rect.top) * scaleY,
  };
}

const SHORTCUTS = {
  1: 'plank',
  2: 'beam',
  3: 'wheel',
  4: 'ball',
  5: 'rocket',
  6: 'wreck',
  7: 'erase',
};

/**
 * Wire the canvas pointer and the keyboard. `hooks` is what the game
 * loop supplies: the world, the current tool, and the actions a gesture
 * should trigger. Returns the live drag state, for the drag preview.
 */
export function bindInput(canvas, hooks) {
  const drag = { active: false, start: null, current: null, grabbed: null };

  function previewFor(tool, start, current) {
    if (!start || !current) return null;
    const min = tool === 'beam' ? BEAM_MIN : PLANK_MIN;
    const max = tool === 'beam' ? BEAM_MAX : PLANK_MAX;
    const snaps = [];
    for (const point of [start, current]) {
      const joint = nearestPoint(hooks.world, point.x, point.y);
      if (joint) snaps.push(joint);
    }
    return { x1: start.x, y1: start.y, x2: current.x, y2: current.y, min, max, snaps };
  }

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    hooks.unlockAudio();
    canvas.setPointerCapture(event.pointerId);
    const pos = toWorld(canvas, event);
    const tool = hooks.tool();
    // Grabbing a joint beats placing: pull the world around by hand.
    if (hooks.world.running) {
      const joint = nearestPoint(hooks.world, pos.x, pos.y, 18);
      if (joint && tool !== 'erase') {
        drag.grabbed = joint;
        drag.active = true;
        return;
      }
    }
    if (tool === 'plank' || tool === 'beam') {
      drag.active = true;
      drag.start = pos;
      drag.current = pos;
    } else {
      hooks.applyTool(tool, pos.x, pos.y);
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!drag.active) return;
    const pos = toWorld(canvas, event);
    if (drag.grabbed) {
      drag.grabbed.x = pos.x;
      drag.grabbed.y = pos.y;
      drag.grabbed.px = pos.x;
      drag.grabbed.py = pos.y;
      return;
    }
    drag.current = pos;
    hooks.setPreview(previewFor(hooks.tool(), drag.start, drag.current));
  });

  function endDrag(event) {
    if (!drag.active) return;
    drag.active = false;
    hooks.setPreview(null);
    if (drag.grabbed) {
      drag.grabbed = null;
      return;
    }
    if (drag.start && drag.current) {
      const tool = hooks.tool();
      if (tool === 'plank' || tool === 'beam') {
        hooks.applyTool(tool, drag.start.x, drag.start.y, drag.current.x, drag.current.y);
      }
    }
    drag.start = null;
    drag.current = null;
  }

  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (SHORTCUTS[event.key]) {
      hooks.setTool(SHORTCUTS[event.key]);
      return;
    }
    if (key === ' ') {
      event.preventDefault();
      hooks.toggleRunning();
    } else if (key === 'g') {
      hooks.flipGravity();
    } else if (key === 'c') {
      hooks.clearAll();
    } else if (key === 'w') {
      hooks.wreckIt();
    } else if (key === 'l') {
      hooks.launchAll();
    } else if (key === 'm') {
      hooks.toggleMute();
    }
  });

  return drag;
}
