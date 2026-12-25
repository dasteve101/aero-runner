// Level 2: the ancient ruined city, at sunset.
import * as T from '../../vendor/three.min.js';
import { Builder, V, clamp, col, fbm, lerp, limb, lump, mix3, noise, seeded, smooth } from '../geo.js';
import { SUN } from '../shaders.js';
import { SEG_LEN, box, brick, birdBody, birdWing, crystals, edgeFade, flat, ground, leaf, leafBall, painter, stoneArch } from './common.js';

const sand = painter(0x94795c, 0xdcc199, [0x6d7a3a, 0xa8a854], 0.5, 0.6, 1.05);
const dark = painter(0x6b5648, 0xa48a70);
const IVY = [0x3d6a35, 0xa5bb4c];
const TEAL = 0x35e0d8;

function groundY(x, z, seed) {
  const d = Math.abs(x), w = edgeFade(z);
  const n = lerp(0.5, fbm(x * 0.12 + 3, seed * 4, z * 0.12), w);
  return -1.6 + smooth(4.4, 5.6, d) * 2 + smooth(8.2, 8.8, d) * 0.6 + (n - 0.5) * smooth(6, 14, d) * 1.6 + smooth(34, 52, d) * 12 * n;
}

export function column(b, rnd, x, y, z, h, r, { broken = false, paint = sand } = {}) {
  b.at({ p: [x, y, z] }, () => {
    for (const [i, w] of [[0, 1.45], [1, 1.25]]) b.add(box, paint, { p: [0, 0.25 + i * 0.45, 0], s: [r * 2 * w, 0.5, r * 2 * w] });
    // Grooves run up the sides.
    const g = new T.CylinderGeometry(r * 0.86, r, h, 20, 6);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 - 0.09 * (Math.round((a / 6.283) * 20) % 2 ? 1 : 0);
      const top = broken && p.getY(i) > h * 0.45 ? noise(Math.cos(a) * 1.5 + x, 2, Math.sin(a) * 1.5) * 1.6 : 0;
      p.setXYZ(i, p.getX(i) * k, p.getY(i) - top, p.getZ(i) * k);
    }
    g.computeVertexNormals();
    b.add(g, paint, { p: [0, h / 2 + 0.8, 0] });
    if (!broken) for (const [i, w] of [[0, 1.2], [1, 1.5]]) b.add(box, paint, { p: [0, h + 0.95 + i * 0.4, 0], s: [r * 2 * w, 0.42, r * 2 * w] });
  });
}

function guardian(b, x, y, z, s, face) {
  b.at({ p: [x, y, z], r: [0, face, 0], s }, () => {
    b.add(box, dark, { p: [0, 0.6, 0], s: [4.4, 1.6, 4.4] });
    b.add(new T.LatheGeometry([[1.7, 0], [1.5, 1.6], [1.15, 4], [1.45, 6], [1.3, 6.9], [0.5, 7.5], [0, 7.6]].map((a) => new T.Vector2(...a)), 14), sand, { p: [0, 1.2, 0] });
    b.add(new T.SphereGeometry(0.85, 14, 10), sand, { p: [0, 9.2, 0.1], s: [0.9, 1.15, 0.95] });
    b.add(new T.ConeGeometry(1.15, 1.9, 10, 1, true), dark, { p: [0, 9.9, -0.12] });
    for (const q of [-1, 1]) {
      b.add(new T.SphereGeometry(0.75, 10, 8), sand, { p: [q * 1.4, 7.7, 0] });
      b.add(limb([V(q * 1.6, 7.6, 0), V(q * 1.6, 5.8, 0.9), V(q * 0.3, 5.3, 1.6)], (t) => 0.48 - 0.12 * t, { seg: 7, sides: 7, flute: 0.1 }), sand);
      b.add(new T.SphereGeometry(0.13, 6, 5), TEAL, { p: [q * 0.3, 9.3, 0.88], glow: 1 });
    }
    b.add(box, dark, { p: [0, 3.4, 1.7], s: [0.5, 4.6, 0.16] });
    b.add(box, TEAL, { p: [0, 3.4, 1.72], s: [0.14, 4.1, 0.2], glow: 0.9 });
    b.add(box, dark, { p: [0, 5.75, 1.7], s: [1.6, 0.28, 0.3] });
  });
}

function house(b, rnd, blockers, x, z, seed) {
  const s = Math.sign(x), y0 = groundY(x, z, seed) - 0.6, wide = 5 + Math.floor(rnd() * 3);
  const tall = 5 + rnd() * 5;
  for (let i = 0; i < wide; i++) {
    const top = tall * (0.45 + 0.75 * noise(i * 0.7 + x, z, seed));
    for (let j = 0; j < top; j++) {
      const hole = j % 3 === 1 && i % 2 === 1;
      if (hole) {
        if (rnd() < 0.4) b.add(box, 0xffb45a, { p: [x + s * 0.5, y0 + j * 1.5 + 0.7, z + (i - wide / 2) * 2], s: [0.3, 1.3, 1.5], glow: 0.7 });
        continue;
      }
      brick(b, rnd, x, y0 + j * 1.5 + 0.7, z + (i - wide / 2) * 2, 1.6, 1.5, 2, 0, 0, sand);
    }
  }
  for (let i = 0; i < 4; i++) for (let j = 0; j < tall * 0.6; j++) brick(b, rnd, x + s * (i + 1) * 2, y0 + j * 1.5 + 0.7, z - wide + 0.2, 2, 1.5, 1.6, 0, 0, dark);
  blockers.push([x + s * 2, y0 + tall * 0.6, z, tall * 0.7]);
}

export function makeSection(seed) {
  const b = new Builder(), rnd = seeded(seed * 91 + 2), blockers = [], R = (a, c) => a + (c - a) * rnd();
  const G = (x, z) => groundY(x, z, seed);
  ground(b, G, (v, n) => {
    const tile = noise(Math.floor(v.x / 1.6) * 3.1, 1, Math.floor(v.z / 2) * 2.7), k = fbm(v.x * 0.2, 2, v.z * 0.2);
    let c = mix3(col(0x9c8160), col(0xd6b98c), tile * 0.6 + k * 0.4);
    c = mix3(c, col(0x79803c), smooth(0.5, 0.72, k) * smooth(6, 12, Math.abs(v.x)) * 0.85);
    return mix3(mix3(c, col(0x5f5148), smooth(0.8, 0.5, n.y)), col(0x3c5550), smooth(0.4, -0.6, v.y) * 0.8);
  });
  // Rows of columns along the canal, some still holding up their stone beams
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const z = 6 + i * 12, x = s * 10.5, broken = noise(i * 3.3, seed, s * 5) < 0.42, h = broken ? R(3, 8) : 12.5;
    column(b, rnd, x, G(x, z), z, h, 0.85, { broken });
    blockers.push([x, 3, z, 1], [x, 6, z, broken ? 0.4 : 1], [x, 10, z, broken ? 0.2 : 1]);
    if (!broken && i < 5) b.add(box, sand, { p: [x, G(x, z) + 15, z + 4], r: [R(-0.03, 0.03), 0, 0], s: [2.1, 1.5, 10] });
    if (rnd() < 0.7) for (let k = 0; k < 3; k++) leafBall(b, V(x + R(-0.8, 0.8), G(x, z) + R(1, h * 0.7), z + 0.6), R(0.5, 0.9), 26, IVY, rnd);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) house(b, rnd, blockers, s * R(18, 21), 12 + i * 24 + R(-2, 2), seed);
  const gs = seed % 2 ? 1 : -1;
  guardian(b, gs * 15.5, G(gs * 15.5, 38), 38, 1.45, -gs * 0.9);
  blockers.push([gs * 15.5, 8, 38, 2.6], [gs * 15.5, 12, 38, 1.8]);
  // Great domes in the distance
  for (const s of [-1, 1]) {
    const x = s * R(37, 44), z = R(15, 57), r = R(6, 8.5), y = G(x, z);
    b.add(new T.CylinderGeometry(r, r * 1.05, 11, 18), sand, { p: [x, y + 4, z] });
    b.add(new T.SphereGeometry(r * 1.04, 18, 9, 0, 6.283, 0, 1.571), (v) => mix3(col(0x2f8f8a), col(0x7fd0b8), noise(v.x * 0.5, v.y * 0.5, v.z * 0.5)), { p: [x, y + 9.5, z] });
    b.add(new T.ConeGeometry(0.5, 3.4, 8), 0xe8b04a, { p: [x, y + 11 + r, z], glow: 0.2 });
  }
  for (let i = 0; i < 9; i++) { const s = rnd() < 0.5 ? -1 : 1, x = s * R(7, 15), z = R(3, 69); crystals(b, rnd, [x, G(x, z) - 0.1, z], R(0.7, 1.7), i % 3 ? TEAL : 0xb07cff, 5); }
  for (let i = 0; i < 40; i++) { const s = rnd() < 0.5 ? -1 : 1, x = s * R(5.6, 17), z = R(2, 70), q = R(0.4, 1.2); brick(b, rnd, x, G(x, z) + q * 0.25, z, q * 1.3, q, q, R(0, 3), R(-0.5, 0.5), sand); }
  const lo = col(0x5d6e2c), hi = col(0xc8b458);
  for (let i = 0; i < 700; i++) { const s = rnd() < 0.5 ? -1 : 1, x = s * R(8.8, 24), z = rnd() * SEG_LEN; leaf(b, V(x, G(x, z) - 0.1, z), V(R(-0.35, 0.35), 0.9, R(0, 0.5)).normalize(), R(0.4, 0.85), mix3(lo, hi, rnd()), rnd); }
  return b.shade(blockers, SUN, 0.75).build();
}

function hanging(bottom) {
  const b = new Builder(), rnd = seeded(5 + bottom), h = 12.6 - bottom;
  b.add(box, sand, { p: [0, 13.6, 0], s: [11, 1.5, 1.6] });
  b.add(box, dark, { p: [0, 12.7, 0], s: [2.8, 0.5, 1.9] });
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, r = i ? 0.62 : 0, L = h * (i ? 0.45 + rnd() * 0.4 : 1);
    b.add(flat(new T.ConeGeometry(i ? 0.42 : 0.72, L, 6)), (v, n) => mix3(col(0x1fa8b8), col(0xb6fff4), clamp(noise(v.x * 3, v.y, v.z * 3) * 0.8 + n.z * 0.2)), { p: [Math.cos(a) * r, 12.6 - L / 2, Math.sin(a) * r], r: [Math.PI, 0, 0], glow: 0.4 });
  }
  return b.build();
}

export function makeObstacles() {
  const make = (fn, seed = 1) => { const b = new Builder(); fn(b, seeded(seed)); return b.build(); };
  return {
    tower: make((b, rnd) => { column(b, rnd, 0, -1, 0, 12, 0.92); b.add(new T.TorusGeometry(0.92, 0.12, 6, 20), 0xe8b04a, { p: [0, 3.2, 0], r: [1.57, 0, 0], glow: 0.15 }); b.add(new T.TorusGeometry(0.88, 0.12, 6, 20), 0xe8b04a, { p: [0, 9.4, 0], r: [1.57, 0, 0], glow: 0.15 }); crystals(b, rnd, [0, 12.7, 0], 1.3, TEAL, 5, 0.7); }),
    ruin: make((b, rnd) => { column(b, rnd, 0, -1, 0, 6, 0.95, { broken: true }); for (let i = 0; i < 4; i++) leafBall(b, V(Math.cos(i * 1.7) * 0.8, 2 + i * 0.8, 0.5), 0.5, 26, IVY, rnd); crystals(b, rnd, [0.1, 4.6, 0.1], 0.8, TEAL, 4, 0.7); }, 3),
    log: make((b, rnd) => {
      for (let i = -7; i <= 7; i++) brick(b, rnd, i * 2.7, 0, 0, 2.7, 1.15, 1.3, 0, 0, sand);
      for (let i = -14; i <= 14; i++) b.add(box, 0xe0a848, { p: [i * 1.35, 0.05, 0.68], r: [0, 0, 0.785], s: [0.42, 0.42, 0.12], glow: 0.12 });
      for (let i = -6; i <= 6; i++) leafBall(b, V(i * 2.1 + rnd(), 0.6, 0.2), 0.4, 18, IVY, rnd);
    }),
    vines1: hanging(7), vines2: hanging(4.2),
    rock: make((b, rnd) => { b.add(flat(lump(0.95, 1, 2, 0.4)), dark); for (const [x, y, z] of [[0, 0.5, 0.3], [-0.5, 0.1, 0.6], [0.5, 0, 0.6]]) crystals(b, rnd, [x, y, z], 0.55, TEAL, 3, 0.8); crystals(b, rnd, [0, -0.5, 0.2], 0.55, TEAL, 3, 0.8, -1); }),
    arch: stoneArch({ paint: sand, gem: TEAL, decorate: (b, rnd) => { for (const s of [-1, 1]) crystals(b, rnd, [s * 3.4, 8.4, 0], 0.9, TEAL, 4, 0.7); leafBall(b, V(-2, 9, 0.4), 0.7, 36, IVY, rnd); } }),
    raven: birdBody({ body: 0x7d6e62, head: 0x9a8877, beak: 0x55483e, eye: 0x4dfff0, tail: 0x5d5148 }), ravenWing: birdWing([0x74675b, 0xc4ad90]),
  };
}

export const palette = {
  sun: [2.3, 1.2, 0.55], sky: [0.22, 0.2, 0.38], ground: [0.09, 0.06, 0.07], fog: [0.2, 0.085, 0.095], fogD: 0.0102, rim: [0.6, 0.4, 0.35],
  low: [0.75, 0.27, 0.09], mid: [0.2, 0.08, 0.16], high: [0.03, 0.025, 0.12], cloud: [0.7, 0.24, 0.16], glow: [1, 0.5, 0.18], hills: [0.2, 0.08, 0.12],
  fx: [0.25, 0, 0, 1],
  floor: { dark: [0.012, 0.04, 0.07], light: [0.04, 0.2, 0.21], foam: [0.5, 0.3, 0.2], edge: 0.2, flow: 0.6, fade: false },
  motes: { colours: [[1, 0.7, 0.3], [0.3, 1, 0.92], [1, 0.8, 0.5]], move: [0, 0.35, 0], size: 0.9, blink: 1 },
};
