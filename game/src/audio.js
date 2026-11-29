// Tumbleworks sound — every sound is synthesised in code with WebAudio.
// No audio files, no network: a few oscillators and envelopes that answer
// what happens in the world. Silent until the player's first gesture,
// as browsers require, and muteable from the toolbar.

let context = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

/** Create the audio context on the first user gesture. */
export function unlockAudio() {
  if (context) {
    if (context.state === 'suspended') void context.resume();
    return;
  }
  try {
    const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContextClass) return;
    context = new AudioContextClass();
  } catch {
    context = null;
  }
}

function tone(freqFrom, freqTo, seconds, type, gainValue) {
  if (!context || muted) return;
  try {
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), now + seconds);
    gain.gain.setValueAtTime(gainValue, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(gain);
    gain.connect(context.destination);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  } catch {
    // Sound is garnish: a failure here never stops the game.
  }
}

/** Answer the world's events with the matching sound. */
export function playEvent(event) {
  if (!context || muted) return;
  if (event.type === 'break') tone(220, 55, 0.28, 'sawtooth', 0.16);
  else if (event.type === 'bounce') tone(180, 120, 0.08, 'sine', 0.1);
  else if (event.type === 'burnout') tone(520, 780, 0.18, 'sine', 0.12);
}

export function playPlace() {
  tone(660, 660, 0.07, 'sine', 0.12);
}

export function playLaunch() {
  tone(160, 640, 0.5, 'sawtooth', 0.1);
}

export function playClick() {
  tone(880, 880, 0.04, 'sine', 0.07);
}

export function playWin() {
  tone(523, 523, 0.12, 'sine', 0.12);
  window.setTimeout(() => tone(659, 659, 0.12, 'sine', 0.12), 110);
  window.setTimeout(() => tone(784, 784, 0.22, 'sine', 0.12), 220);
}
