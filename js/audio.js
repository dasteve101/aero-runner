// All sounds are made in code, so there is nothing to download.
let ctx, master, music, muted = false, timer = 0, nextNote = 0, step = 0;

export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.8;
    master.connect(ctx.destination);
    music = ctx.createGain();
    music.gain.value = 0.32;
    music.connect(master);
  }
  if (ctx.state === 'suspended') ctx.resume();
}
export function setMuted(m) {
  muted = m;
  if (master) master.gain.setTargetAtTime(m ? 0 : 0.8, ctx.currentTime, 0.03);
}
export const pauseSound = () => ctx && ctx.suspend();

function tone(freq, { at = 0, len = 0.2, type = 'triangle', vol = 0.2, to, out = master, attack = 0.006 } = {}) {
  if (!ctx) return;
  const t = Math.max(ctx.currentTime, at || ctx.currentTime);
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + len + 0.02);
}
let noiseBuffer;
function whoosh({ len = 0.25, from = 600, to = 1800, vol = 0.2, q = 1 } = {}) {
  if (!ctx) return;
  if (!noiseBuffer) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuffer;
  s.loop = true;
  f.type = 'bandpass';
  f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(f).connect(g).connect(master);
  s.start(t);
  s.stop(t + len);
}

let streak = 0, lastCoin = 0;
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const now = () => (ctx ? ctx.currentTime : 0);
const later = (s) => now() + s;

export const sfx = {
  swish: () => whoosh({ len: 0.2, from: 500, to: 1500, vol: 0.13 }),
  coin() {
    streak = now() - lastCoin < 0.6 ? Math.min(streak + 1, SCALE.length - 1) : 0;
    lastCoin = now();
    const f = 660 * 2 ** (SCALE[streak] / 12);
    tone(f, { len: 0.13, vol: 0.13 });
    tone(f * 2, { len: 0.2, vol: 0.05, type: 'sine' });
  },
  shield: () => [523, 784, 1047, 1568].forEach((f, i) => tone(f, { at: later(i * 0.06), len: 0.4, vol: 0.14, type: 'sine' })),
  shieldBreak() {
    whoosh({ len: 0.5, from: 3000, to: 400, vol: 0.4 });
    tone(1200, { len: 0.4, to: 200, vol: 0.16, type: 'sine' });
  },
  crash() {
    whoosh({ len: 1, from: 900, to: 60, vol: 0.8, q: 0.5 });
    tone(150, { len: 0.7, to: 35, vol: 0.5, type: 'sawtooth' });
  },
  clear() {
    whoosh({ len: 1.4, from: 200, to: 4000, vol: 0.25 });
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, { at: later(0.1 + i * 0.11), len: 0.7, vol: 0.15 }));
  },
  rune: () => [392, 587, 880].forEach((f, i) => tone(f, { at: later(i * 0.07), len: 0.35, vol: 0.15 })),
  smash() {
    whoosh({ len: 0.35, from: 1400, to: 200, vol: 0.45, q: 0.6 });
    tone(110, { len: 0.25, to: 50, vol: 0.35 });
  },
  roll() {
    whoosh({ len: 0.55, from: 300, to: 2600, vol: 0.28, q: 1.4 });
    tone(330, { len: 0.45, to: 880, vol: 0.07, type: 'sine' });
  },
  unlock: () => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, { at: later(i * 0.08), len: 0.6, vol: 0.14 })),
  click: () => tone(700, { len: 0.08, vol: 0.12 }),
};

// A small looping adventure tune, with different chords and speed for every world.
const TUNES = [
  { beat: 0.146, chords: [[50, 57, 62, 65, 69], [46, 53, 58, 62, 65], [53, 60, 65, 69, 72], [48, 55, 60, 64, 67]] },
  { beat: 0.152, chords: [[52, 59, 64, 67, 71], [48, 55, 60, 64, 67], [45, 52, 57, 60, 64], [47, 54, 59, 63, 66]] },
  { beat: 0.138, chords: [[50, 57, 62, 66, 69], [51, 58, 63, 67, 70], [50, 57, 62, 66, 69], [48, 55, 60, 63, 67]] },
  { beat: 0.148, chords: [[54, 61, 66, 69, 73], [50, 57, 62, 66, 69], [45, 52, 57, 61, 64], [52, 59, 64, 68, 71]] },
  { beat: 0.126, chords: [[48, 55, 60, 63, 67], [44, 51, 56, 60, 63], [41, 48, 53, 56, 60], [43, 50, 55, 59, 62]] },
  { beat: 0.134, chords: [[53, 60, 65, 69, 76], [55, 62, 67, 71, 74], [52, 59, 64, 67, 74], [57, 64, 69, 72, 76]] },
];
const ARP = [1, 2, 3, 4, 3, 2, 4, 3];
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
export function startMusic(world = 0, hurry = 1) {
  stopMusic();
  if (!ctx) return;
  const { beat, chords } = TUNES[world];
  nextNote = ctx.currentTime + 0.1;
  step = 0;
  timer = setInterval(() => {
    while (nextNote < ctx.currentTime + 0.25) {
      const chord = chords[Math.floor(step / 16) % 4], i = step % 16, at = nextNote, out = music;
      if (i % 4 === 0 || i === 14) tone(hz(chord[0] - 12), { at, len: 0.35, vol: 0.38, out });
      tone(hz(chord[ARP[i % 8]] + 12), { at, len: 0.24, vol: i % 4 ? 0.09 : 0.15, out });
      if (i === 0) for (const n of chord.slice(1)) tone(hz(n), { at, len: beat * 15.5, vol: 0.055, type: 'sawtooth', attack: 0.5, out });
      if (i % 8 === 4) tone(180, { at, len: 0.12, to: 70, vol: 0.4, type: 'sine', out });
      nextNote += beat / hurry;
      step++;
    }
  }, 60);
}
export function stopMusic() {
  clearInterval(timer);
}
