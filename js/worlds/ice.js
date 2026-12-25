// Level 4: the frozen mountains, under the northern lights.
import * as T from '../../vendor/three.min.js';
import { Builder, V, clamp, col, fbm, lerp, limb, lump, mix3, noise, seeded, smooth } from '../geo.js';
import { SUN } from '../shaders.js';
import { SEG_LEN, birdBody, birdWing, box, crystals, edgeFade, flat, ground, painter, stoneArch } from './common.js';

const SNOW = [0xb8d4ee, 0xffffff];
const rock = painter(0x47566e, 0x7c8ba6, SNOW, 1, 0.25, 0.6);
const bark = painter(0x40342e, 0x6d5a4c, SNOW, 0.9, 0.4, 0.9);
const ice = (v, n) => mix3(mix3(col(0x2f8fd0), col(0xa8ecff), noise(v.x * 1.1, v.y * 0.6, v.z * 1.1)), [1, 1, 1], clamp(n.y * 0.6));

function groundY(x, z, seed) {
  const d = Math.abs(x), w = edgeFade(z), n = lerp(fbm(x * 0.08 + 5, 2, 1), fbm(x * 0.08 + 5, seed * 4, z * 0.08), w);
  return -1.5 + smooth(4.2, 7, d) * 2 + n * 1.4 + Math.max(0, d - 14) * 0.55 * (0.3 + n) + smooth(22, 38, d) * 26 * n * n * 1.6;
}

function pine(b, rnd, blockers, x, y, z, h) {
  b.add(new T.CylinderGeometry(h * 0.03, h * 0.05, h * 0.4, 6), bark, { p: [x, y + h * 0.1, z] });
  const tiers = 5;
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers, r = h * 0.27 * (1 - t * 0.8), hh = h * 0.34;
    const g = new T.ConeGeometry(r, hh, 11, 2, true), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) if (p.getY(k) < -hh * 0.4) { const q = k % 2 ? 1.12 : 0.82; p.setXYZ(k, p.getX(k) * q, p.getY(k) - (k % 2 ? r * 0.2 : 0), p.getZ(k) * q); }
    g.computeVertexNormals();
    b.add(g, (v, n) => mix3(mix3(col(0x14474a), col(0x2f7d70), noise(v.x * 2, v.y * 2, v.z * 2)), mix3(col(SNOW[0]), col(SNOW[1]), rnd() * 0.5 + 0.5), smooth(0.35, 0.6, (v.y - y) % (h * 0.16) / (h * 0.16) * 0.5 + noise(v.x * 1.5, v.y * 1.5, v.z * 1.5) * 0.5)), { p: [x, y + h * (0.3 + t * 0.62), z], r: [0, rnd() * 6, 0] });
    blockers.push([x, y + h * (0.3 + t * 0.62), z, r * 0.8]);
  }
}

function spike(b, x, y, z, h, r, tilt = 0, dir = 0, glow = 0.12) {
  b.at({ p: [x, y, z], r: [Math.sin(dir) * tilt, 0, -Math.cos(dir) * tilt] }, () => {
    b.add(flat(new T.CylinderGeometry(r * 0.72, r, h * 0.62, 6)), ice, { p: [0, h * 0.31, 0], glow });
    b.add(flat(new T.ConeGeometry(r * 0.72, h * 0.38, 6)), ice, { p: [0, h * 0.81, 0], glow });
  });
}

export function makeSection(seed) {
  const b = new Builder(), rnd = seeded(seed * 61 + 4), blockers = [], R = (a, c) => a + (c - a) * rnd(), G = (x, z) => groundY(x, z, seed);
  ground(b, G, (v, n) => {
    const k = fbm(v.x * 0.15, 3, v.z * 0.15);
    const snow = mix3(col(0xa9c6e6), col(0xffffff), clamp(k * 1.5 - 0.1));
    return mix3(mix3(snow, rock(v, V(0, -1, 0)), smooth(0.82, 0.62, n.y + (k - 0.5) * 0.3)), col(0x6fb4dc), smooth(0.6, -0.5, v.y) * 0.7);
  }, { across: 84, along: 40 });
  for (let i = 0; i < 13; i++) { const s = i % 2 ? 1 : -1, x = s * R(10, 19), z = 3 + i * 5.4; pine(b, rnd, blockers, x, G(x, z) - 0.4, z, R(9, 17)); }
  for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1, x = s * R(20, 36), z = R(2, 70); pine(b, rnd, blockers, x, G(x, z) - 0.4, z, R(8, 14)); }
  for (let i = 0; i < 6; i++) {
    const s = rnd() < 0.5 ? -1 : 1, x = s * R(8.5, 15), z = R(5, 67), h = R(4, 10);
    spike(b, x, G(x, z) - 0.5, z, h, h * 0.13);
    for (let k = 0; k < 4; k++) spike(b, x + Math.cos(k * 1.6) * 0.8, G(x, z) - 0.5, z + Math.sin(k * 1.6) * 0.8, h * R(0.35, 0.65), h * 0.08, 0.35, k * 1.6);
    blockers.push([x, 3, z, h * 0.18]);
  }
  for (let i = 0; i < 6; i++) { const s = rnd() < 0.5 ? -1 : 1, x = s * R(7, 13), z = R(3, 69); crystals(b, rnd, [x, G(x, z) - 0.1, z], R(0.6, 1.3), i % 2 ? 0x58c8ff : 0xa88cff, 5, 0.6); }
  for (let i = 0; i < 22; i++) { const s = rnd() < 0.5 ? -1 : 1, x = s * R(5, 12), z = R(2, 70), r = R(0.4, 1.4); b.add(lump(r, 2, i + seed * 5), rock, { p: [x, G(x, z) + 0.05, z], s: [1.2, 0.8, 1] }); }
  // Slabs of broken ice along the river
  for (let i = 0; i < 26; i++) { const s = rnd() < 0.5 ? -1 : 1; b.add(flat(new T.CylinderGeometry(R(0.6, 1.5), R(0.6, 1.5), 0.35, 5)), ice, { p: [s * R(4, 6.4), -0.2, R(1, 71)], r: [R(-0.25, 0.25), R(0, 6), R(-0.25, 0.25)] }); }
  return b.shade(blockers, SUN, 0.7).build();
}

function hanging(bottom) {
  const b = new Builder(), rnd = seeded(9 + bottom), h = 12.8 - bottom;
  b.add(limb([V(-9, 16, 0), V(-3, 13.4, 0), V(3, 13.4, 0), V(9, 16, 0)], () => 0.9, { seg: 14, sides: 9, flute: 0.4 }), rock);
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4, q = i ? 0.3 + (i / 13) * 0.6 : 0, L = h * (i ? 0.4 + rnd() * 0.5 : 1);
    b.add(flat(new T.ConeGeometry(i ? 0.3 : 0.55, L, 6)), ice, { p: [Math.cos(a) * q, 12.9 - L / 2, Math.sin(a) * q], r: [Math.PI, 0, 0], glow: 0.2 });
  }
  return b.build();
}

export function makeObstacles() {
  const make = (fn, seed = 1) => { const b = new Builder(); fn(b, seeded(seed)); return b.build(); };
  return {
    tower: make((b) => { spike(b, 0, -1, 0, 14.6, 1.1, 0, 0, 0.2); for (let k = 0; k < 6; k++) spike(b, Math.cos(k * 1.05) * 0.55, -1, Math.sin(k * 1.05) * 0.55, 4.5 + (k % 3) * 2.2, 0.55, 0.07, k * 1.05, 0.2); }),
    ruin: make((b) => { for (let k = 0; k < 6; k++) spike(b, k ? Math.cos(k * 1.26) * 0.5 : 0, -1, k ? Math.sin(k * 1.26) * 0.5 : 0, k ? 4 + (k % 3) * 0.9 : 7, k ? 0.42 : 0.75, k ? 0.1 : 0, k * 1.26, 0.25); }),
    log: make((b, rnd) => {
      b.add(limb([V(-20, 1.4, 0), V(-8, 0.1, 0), V(0, 0, 0), V(8, 0.1, 0), V(20, 1.4, 0)], () => 0.78, { seg: 32, sides: 11, flute: 0.3 }), bark);
      for (let i = 0; i < 34; i++) { const x = -11 + i * 0.67, L = 0.35 + rnd() * 0.6; b.add(flat(new T.ConeGeometry(0.12, L, 5)), ice, { p: [x, -0.65 - L / 2, 0.2 + rnd() * 0.3], r: [Math.PI, 0, 0], glow: 0.3 }); }
      for (let i = 0; i < 13; i++) b.add(new T.SphereGeometry(0.62, 8, 6), 0xf4faff, { p: [-10 + i * 1.7, 0.55, 0], s: [1.5, 0.45, 0.9] });
    }),
    vines1: hanging(7), vines2: hanging(4.2),
    rock: make((b) => { for (let i = 0; i < 6; i++) { const a = i * 1.05; b.add(flat(new T.OctahedronGeometry(0.75)), ice, { p: [Math.cos(a) * 0.4, Math.sin(a) * 0.4, (i % 2) * 0.3], r: [i, a, i * 2], s: [0.6, 1.25, 0.6], glow: 0.3 }); } b.add(new T.OctahedronGeometry(0.5), 0xd8ffff, { p: [0, 0, 0.45], glow: 0.9 }); }),
    arch: stoneArch({ paint: ice, gem: 0xb8a0ff, decorate: (b, rnd) => { for (let i = 0; i < 9; i++) { const x = -1.6 + i * 0.4, L = 0.4 + rnd() * 0.5; b.add(flat(new T.ConeGeometry(0.13, L, 5)), ice, { p: [x, 7.75 - Math.abs(x) * 0.35 - L / 2, 0.3], r: [Math.PI, 0, 0], glow: 0.3 }); } for (const [x, y] of [[-3.3, 8], [0, 10.3], [3.3, 8]]) b.add(new T.SphereGeometry(1, 10, 7), 0xf4faff, { p: [x, y, 0], s: [1.1, 0.4, 0.9] }); } }),
    raven: birdBody({ body: 0xdfeaf6, head: 0xffffff, beak: 0xf0a040, eye: 0x38b8ff, tail: 0xa8c4e0 }), ravenWing: birdWing([0xffffff, 0x8fc0ee]),
  };
}

export const palette = {
  sun: [1.35, 1.1, 1.2], sky: [0.15, 0.27, 0.56], ground: [0.07, 0.11, 0.24], fog: [0.075, 0.16, 0.32], fogD: 0.0108, rim: [0.5, 0.85, 1],
  low: [0.26, 0.19, 0.36], mid: [0.03, 0.08, 0.24], high: [0.006, 0.014, 0.07], cloud: [0.17, 0.13, 0.3], glow: [0.5, 0.32, 0.4], hills: [0.13, 0.2, 0.36],
  fx: [0.7, 1, 0, 1],
  floor: { dark: [0.012, 0.07, 0.17], light: [0.07, 0.27, 0.42], foam: [0.4, 0.55, 0.68], edge: 0.8, flow: 0, fade: false },
  motes: { colours: [[0.9, 0.95, 1], [0.8, 0.9, 1], [1, 1, 1]], move: [1.6, -3.2, 0], size: 1, blink: 0 },
};
