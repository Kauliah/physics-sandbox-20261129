// Tumbleworks — synthesized sound: every effect is an oscillator or noise
// buffer built at run time. No audio files, no network, nothing to load.

let ctx = null;
let lastThud = 0;

export function ensureAudio() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo) {
  const ac = ensureAudio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  g.gain.setValueAtTime(gain, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  osc.connect(g).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur);
}

function noiseBurst(dur, gain, lowpass) {
  const ac = ensureAudio();
  if (!ac) return;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const g = ac.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(ac.destination);
  src.start();
}

export function playThud(speed) {
  const now = performance.now();
  if (now - lastThud < 70) return;
  lastThud = now;
  const v = Math.min(speed / 900, 1);
  tone(90 + v * 60, 0.12, 'sine', 0.08 + v * 0.25, 45);
  noiseBurst(0.06, 0.05 + v * 0.12, 900);
}

export function playClick() { tone(660, 0.06, 'triangle', 0.08, 520); }
export function playPop() { tone(320, 0.09, 'sine', 0.14, 640); }
export function playBoom() {
  noiseBurst(0.5, 0.5, 500);
  tone(70, 0.45, 'sine', 0.4, 28);
}
export function playWin() {
  tone(523, 0.16, 'triangle', 0.16);
  setTimeout(() => tone(659, 0.16, 'triangle', 0.16), 140);
  setTimeout(() => tone(784, 0.3, 'triangle', 0.18), 280);
}
export function playSnap() { tone(880, 0.05, 'square', 0.05, 700); }
