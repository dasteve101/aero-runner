// Level 3: the desert canyon, with giant bones and blowing sand.
import * as T from '../../vendor/three.min.js';
import { Builder, V, clamp, col, fbm, lerp, limb, lump, mix3, noise, seeded, smooth } from '../geo.js';
import { SUN } from '../shaders.js';
import { SEG_LEN, birdBody, birdWing, edgeFade, ground, leaf, leafBall } from './common.js';

const BANDS = [0x8a3c22, 0xc2622f, 0xe08a45, 0xb04f2a, 0xf0b070, 0x9c452a].map(col);
const layered = (v, n) => {
  const y = v.y * 0.55 + noise(v.x * 0.15, v.y * 0.1, v.z * 0.15) * 2.2 + 40, i = Math.floor(y), f = smooth(0.75, 1, y - i);
  const c = mix3(BANDS[i % 6], BANDS[(i + 1) % 6], f), k = noise(v.x * 1.2, v.y * 2.5, v.z * 1.2);
  return mix3(c.map((q) => q * (0.78 + k * 0.4)), col(0xf2c486), smooth(0.55, 0.95, n.y) * 0.75);
};
const bone = (v) => mix3(col(0xb8a07c), col(0xfff3d6), noise(v.x * 1.4, v.y * 1.4, v.z * 1.4));
const CACTUS = (v, n) => mix3(col(0x2c6b45), col(0x86b85a), clamp(n.y * 0.5 + 0.4 + noise(v.x * 3, v.y, v.z * 3) * 0.3));

function groundY(x, z, seed) {
  const d = Math.abs(x), w = edgeFade(z);
  const n = lerp(fbm(x * 0.1 + 2, 1, 5), fbm(x * 0.1 + 2, seed * 3, z * 0.1), w);
  const wall = lerp(17, 14 + 7 * noise(z * 0.07, seed, Math.sign(x) * 9), w);
  let y = -0.9 + smooth(4, 8, d) * 1.1 + n * 1.3;
  y += smooth(wall, wall + 2.5, d) * (9 + n * 5) + smooth(wall + 6, wall + 8.5, d) * (8 + n * 7) + smooth(wall + 15, wall + 18, d) * 8 * n;
  return y;
}

function pillar(h, r, seed, sides = 13) {
  const g = new T.CylinderGeometry(r, r * 1.15, h, sides, 14), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) + h / 2, a = Math.atan2(p.getZ(i), p.getX(i));
    const k = 0.82 + 0.3 * noise(y * 1.1, seed, 3) + 0.16 * (noise(Math.cos(a) * 2 + seed, y * 0.6, Math.sin(a) * 2) - 0.5);
    p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g.translate(0, h / 2, 0);
}

function cactus(b, rnd, x, y, z, h) {
  b.add(limb([V(x, y - 0.3, z), V(x, y + h * 0.5, z), V(x, y + h, z)], (t) => 0.42 * (t > 0.93 ? 0.6 : 1), { seg: 8, sides: 10, flute: 0.35 }), CACTUS);
  for (const s of [-1, 1]) {
    const q = h * (0.35 + rnd() * 0.25);
    b.add(limb([V(x, y + q, z), V(x + s * 0.9, y + q + 0.1, z), V(x + s * 1.05, y + q + h * 0.3, z)], (t) => 0.27 * (t > 0.93 ? 0.6 : 1), { seg: 8, sides: 8, flute: 0.35 }), CACTUS);
  }
  b.add(new T.SphereGeometry(0.2, 7, 5), 0xff6a9a, { p: [x, y + h + 0.05, z], glow: 0.2 });
}

function skeleton(b, x, y, z, s, dir) {
  b.at({ p: [x, y, z], r: [0, dir, 0], s }, () => {
    b.add(limb([V(0, 0.4, 11), V(0, 3.2, 6), V(0, 4, 0), V(0, 2.4, -6), V(0, 0, -10)], (t) => 0.62 - 0.35 * t, { seg: 26, sides: 8, flute: 0.4 }), bone);
    for (let i = 0; i < 7; i++) for (const q of [-1, 1]) {
      const k = 1 - Math.abs(i - 2.5) * 0.13, zz = 6 - i * 1.8;
      b.add(limb([V(0, 3.4 * k + 0.4, zz), V(q * 2.9 * k, 3.2 * k, zz + 0.2), V(q * 2.6 * k, 0.6, zz + 0.5), V(q * 1.7 * k, -0.6, zz + 0.6)], (t) => 0.28 * (1 - 0.6 * t), { seg: 9, sides: 6, flute: 0.1 }), bone);
    }
    b.add(lump(1.7, 2, 3, 0.25), bone, { p: [0, 1.1, 13], s: [0.95, 0.85, 1.35] });
    b.add(new T.ConeGeometry(0.95, 2.6, 8), bone, { p: [0, 0.7, 15.6], r: [1.5, 0, 0] });
    for (const q of [-1, 1]) {
      b.add(new T.SphereGeometry(0.42, 8, 6), 0x2a1712, { p: [q * 0.95, 1.6, 14.1] });
      b.add(limb([V(q * 1, 2, 12.2), V(q * 2.3, 3.2, 11.4), V(q * 2.6, 4.7, 12.4)], (t) => 0.34 * (1 - 0.85 * t), { seg: 8, sides: 6 }), bone);
    }
  });
}

export function makeSection(seed) {
  const b = new Builder(), rnd = seeded(seed * 53 + 8), blockers = [], R = (a, c) => a + (c - a) * rnd(), G = (x, z) => groundY(x, z, seed);
  ground(b, G, (v, n) => mix3(mix3(col(0xd58a4c), col(0xf6c987), fbm(v.x * 0.25, 1, v.z * 0.25)), layered(v, n), Math.max(smooth(0.86, 0.6, n.y), smooth(4, 7, v.y))), { across: 92, along: 44 });
  for (let i = 0; i < 9; i++) {
    const s = i % 2 ? 1 : -1, x = s * R(10, 15), z = 4 + i * 7.6, h = R(5, 15), r = R(0.9, 1.9);
    b.add(pillar(h, r, i + seed * 7), layered, { p: [x, G(x, z) - 0.6, z] });
    if (rnd() < 0.6) b.add(lump(r * 1.35, 2, i, 0.4), layered, { p: [x, G(x, z) + h - 0.2, z], s: [1.15, 0.5, 1.1] });
    for (let k = 0; k < 4; k++) blockers.push([x, G(x, z) + (h * k) / 4, z, r * 1.1]);
  }
  const side = seed % 2 ? 1 : -1;
  skeleton(b, side * 11.5, G(side * 11.5, 36) + 0.2, 36, 1.25, side * -0.12);
  blockers.push([side * 11.5, 4, 36, 2], [side * 11.5, 4, 42, 1.6]);
  // A natural bridge high above the river of sand
  const bz = 20 + seed * 9;
  b.add(limb([V(-24, 13, bz), V(-13, 18.5, bz + 1), V(0, 20.5, bz), V(13, 18.5, bz - 1), V(24, 13, bz)], (t) => 2.6 - Math.sin(t * Math.PI) * 1.1, { seg: 26, sides: 10, flute: 0.5 }), layered);
  for (let i = -2; i <= 2; i++) blockers.push([i * 6, 19, bz, 2]);
  for (let i = 0; i < 9; i++) { const s = rnd() < 0.5 ? -1 : 1, x = s * R(7, 13.5), z = R(3, 69); cactus(b, rnd, x, G(x, z), z, R(1.8, 4.2)); }
  for (let i = 0; i < 26; i++) { const s = rnd() < 0.5 ? -1 : 1, x = s * R(5, 15), z = R(2, 70), r = R(0.3, 1.2); b.add(lump(r, 1, i + seed * 5), layered, { p: [x, G(x, z) + 0.1, z], s: [1.2, 0.8, 1] }); }
  for (let i = 0; i < 12; i++) { const s = rnd() < 0.5 ? -1 : 1, x = s * R(7, 14), z = R(2, 70); leafBall(b, V(x, G(x, z) + 0.2, z), R(0.4, 0.9), 34, [0x8a6a2a, 0xe8c05a], rnd); }
  const lo = col(0x9c7a30), hi = col(0xf0d080);
  for (let i = 0; i < 500; i++) { const s = rnd() < 0.5 ? -1 : 1, x = s * R(6.5, 15), z = rnd() * SEG_LEN; leaf(b, V(x, G(x, z) - 0.1, z), V(R(-0.4, 0.4), 0.9, R(0, 0.5)).normalize(), R(0.35, 0.75), mix3(lo, hi, rnd()), rnd); }
  return b.shade(blockers, SUN, 0.8).build();
}

function hanging(bottom) {
  const b = new Builder(), h = 12.8 - bottom;
  b.add(limb([V(-9, 16.5, 0), V(-3, 13.6, 0), V(3, 13.6, 0), V(9, 16.5, 0)], () => 1.15, { seg: 14, sides: 9, flute: 0.5 }), layered);
  for (const [x, z, r, L] of [[0, 0, 1.15, h], [-0.7, 0.3, 0.6, h * 0.7], [0.7, 0.2, 0.62, h * 0.78], [0.1, 0.7, 0.5, h * 0.6]]) {
    const g = new T.ConeGeometry(r, L, 9, 8), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 0.85 + 0.35 * noise(p.getY(i) * 1.6, x * 9, 2); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    g.computeVertexNormals();
    b.add(g, layered, { p: [x, 12.9 - L / 2, z], r: [Math.PI, 0, 0] });
  }
  return b.build();
}

export function makeObstacles() {
  const make = (fn, seed = 1) => { const b = new Builder(); fn(b, seeded(seed)); return b.build(); };
  return {
    tower: make((b) => { b.add(pillar(13.4, 1.05, 4), layered, { p: [0, -1, 0] }); b.add(lump(1.5, 2, 6, 0.4), layered, { p: [0, 12.6, 0], s: [1.1, 0.6, 1.1] }); }),
    ruin: make((b, rnd) => { cactus(b, rnd, 0, -0.6, 0, 6.3); b.add(limb([V(0, -0.6, 0), V(0, 3, 0), V(0, 6, 0)], (t) => 0.75 * (t > 0.95 ? 0.6 : 1), { seg: 12, sides: 14, flute: 0.4 }), CACTUS); for (let i = 0; i < 40; i++) { const a = i * 2.4; b.add(new T.ConeGeometry(0.035, 0.3, 4), 0xfff0c8, { p: [Math.cos(a) * 0.78, 0.3 + i * 0.135, Math.sin(a) * 0.78], r: [Math.sin(a) * 1.5, 0, -Math.cos(a) * 1.5] }); } }),
    log: make((b) => {
      b.add(limb([V(-20, 1.6, 0), V(-8, 0.1, 0), V(0, 0, 0), V(8, 0.1, 0), V(20, 1.6, 0)], (t) => 0.6, { seg: 40, sides: 9, flute: 0.3 }), bone);
      for (let i = -11; i <= 11; i++) { b.add(lump(0.74, 1, i + 20, 0.3), bone, { p: [i * 1.35, 0.02 + Math.pow(Math.abs(i) / 12, 3), 0], s: [0.55, 1, 1] }); b.add(new T.ConeGeometry(0.2, 0.8, 5), bone, { p: [i * 1.35, 0.85 + Math.pow(Math.abs(i) / 12, 3), -0.1] }); }
    }),
    vines1: hanging(7), vines2: hanging(4.2),
    rock: make((b) => { b.add(lump(1.08, 3, 9, 0.6), layered, { s: [1, 0.9, 1] }); b.add(new T.TorusGeometry(0.62, 0.07, 5, 18), 0xffc04a, { p: [0, 0, 0.78], glow: 0.9 }); b.add(new T.OctahedronGeometry(0.26), 0xffe08a, { p: [0, 0, 0.92], glow: 1 }); }),
    arch: make((b) => {
      b.add(limb([V(-3.3, -1, 0), V(-3.25, 3, 0), V(-3, 7, 0), V(0, 8.6, 0), V(3, 7, 0), V(3.25, 3, 0), V(3.3, -1, 0)], () => 1.2, { seg: 38, sides: 11, flute: 0.35 }), layered);
      for (const [x, y, r] of [[-3, 8.6, 1.2], [0, 9.6, 1.3], [2.8, 8.8, 1.1]]) b.add(lump(r, 2, x + 9, 0.5), layered, { p: [x, y, 0] });
    }),
    raven: birdBody({ body: 0x8a3a24, head: 0xd8a070, beak: 0xf2d060, eye: 0xffe040, tail: 0x5a2418 }), ravenWing: birdWing([0x7a3020, 0xf0a050]),
  };
}

export const palette = {
  sun: [2.15, 1.35, 0.66], sky: [0.24, 0.3, 0.42], ground: [0.14, 0.06, 0.04], fog: [0.3, 0.125, 0.055], fogD: 0.0108, rim: [0.55, 0.42, 0.3],
  low: [0.55, 0.27, 0.11], mid: [0.06, 0.21, 0.31], high: [0.012, 0.07, 0.2], cloud: [0.6, 0.36, 0.2], glow: [0.8, 0.5, 0.22], hills: [0.27, 0.1, 0.055],
  fx: [0, 0, 0, 1],
  floor: { dark: [0.26, 0.1, 0.04], light: [0.46, 0.22, 0.09], foam: [0.3, 0.2, 0.1], edge: 0, flow: 0.15, fade: false },
  motes: { colours: [[0.8, 0.5, 0.25], [0.9, 0.6, 0.3], [1, 0.8, 0.45]], move: [7, 0.3, 0], size: 0.8, blink: 0.2 },
};
