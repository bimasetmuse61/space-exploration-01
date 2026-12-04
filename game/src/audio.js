// Astra Cartographer — a pocket synth. Every sound is an oscillator shaped
// in code, so the game ships no audio files and loads nothing over the
// network. Created lazily on the first player gesture.

let ctx = null;

function audioContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function blip(freq, dur, type, gain, when = 0) {
  const ac = audioContext();
  if (!ac) return;
  const t = ac.currentTime + when;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

export function soundScanPing() {
  blip(880, 0.35, 'sine', 0.08);
  blip(1320, 0.5, 'sine', 0.05, 0.12);
}

export function soundDiscovery() {
  [523, 659, 784, 1047].forEach((f, i) => blip(f, 0.5, 'triangle', 0.07, i * 0.09));
}

export function soundThud() {
  blip(90, 0.25, 'square', 0.09);
}

export function soundClick() {
  blip(1200, 0.08, 'sine', 0.04);
}

export function soundWarning() {
  blip(220, 0.3, 'sawtooth', 0.05);
  blip(220, 0.3, 'sawtooth', 0.05, 0.35);
}

export function unlockAudio() {
  audioContext();
}
