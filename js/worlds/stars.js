// Level 6: the star realm. Floating islands, asteroids and a river of starlight.
import * as T from '../../vendor/three.min.js';
import { Builder, V, clamp, col, fbm, lerp, limb, lump, mix3, noise, seeded, smooth } from '../geo.js';
import { SUN } from '../shaders.js';
import { SEG_LEN, birdBody, box, crystals, flat, leaf, leafBall, painter, stoneArch } from './common.js';

const rock = painter(0x4a3d78, 0x8573b8, [0x2f8f8a, 0x6fe0b8], 0.95, 0.55, 0.9);
const moon = painter(0x5d5578, 0xa69cc4);
const metal = painter(0x2c3158, 0x565f9a);
const CYAN = 0x4de8ff, PINK = 0xff6ad8;
const TREES = [[0x6a2ab0, 0xe58cff], [0x1f6ab8, 0x7ff0ff], [0xb02a80, 0xffb0dc]];

function island(b, rnd, blockers, x, y, z, r, seed, small) {
  const top = (px, pz) => y + 0.8 * (noise(px * 0.3 + seed, 1, pz * 0.3) - 0.5) * Math.min(1, r / 5);
  const g = new T.SphereGeometry(r, small ? 14 : 26, small ? 9 : 16), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const px = p.getX(i), py = p.getY(i), pz = p.getZ(i), k = 0.82 + 0.4 * noise(px * 0.5 / Math.sqrt(r) + seed, 3, pz * 0.5 / Math.sqrt(r));
    const down = py < 0 ? py * (1.1 + 0.9 * noise(px * 0.8, seed, pz * 0.8)) : Math.min(py, r * 0.1) * 0.6;
    p.setXYZ(i, px * k, down + (py >= 0 ? top(x + px, z + pz) - y : 0), pz * k);
  }
  g.computeVertexNormals();
  b.add(g, rock, { p: [x, y, z] });
  blockers.push([x, y - r * 0.4, z, r * 0.8]);
  const spot = () => { const a = rnd() * 6.283, q = Math.sqrt(rnd()) * r * 0.62; const X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q; return [X, top(X, Z) + r * 0.05, Z]; };
  for (let i = 0; i < (small ? 1 : 4); i++) {
    const [X, Y, Z] = spot(), h = small ? 2.6 : 4 + rnd() * 5, e = V(X + (rnd() - 0.5) * 2, Y + h, Z + (rnd() - 0.5) * 2);
    b.add(limb([V(X, Y - 0.4, Z), V(X + (rnd() - 0.5), Y + h * 0.5, Z), e], (t) => h * 0.07 * (1.2 - t * 0.7), { seg: 8, sides: 7 }), painter(0x5a4a88, 0xa08cd0));
    const cols = TREES[Math.floor(rnd() * 3)];
    leafBall(b, e, h * 0.36, small ? 70 : 150, cols, rnd, { blockers });
    if (!small) leafBall(b, e.clone().add(V(h * 0.25, -h * 0.12, 0)), h * 0.24, 80, cols, rnd, { blockers });
  }
  for (let i = 0; i < (small ? 1 : 3); i++) crystals(b, rnd, spot(), small ? 0.8 : 0.9 + rnd(), i % 2 ? PINK : CYAN, 5, 0.8);
  const lo = col(0x2a8f90), hi = col(0x9cf5c8);
  for (let i = 0; i < r * (small ? 22 : 45); i++) { const [X, Y, Z] = spot(); leaf(b, V(X, Y - 0.15, Z), V(rnd() - 0.5, 1.1, rnd() * 0.5).normalize(), 0.35 + rnd() * 0.45, mix3(lo, hi, rnd()), rnd); }
  // A waterfall of light over the edge of the bigger islands
  if (!small) b.add(limb([V(x - Math.sign(x) * r * 0.75, y + 0.15, z), V(x - Math.sign(x) * r * 0.98, y - 0.6, z), V(x - Math.sign(x) * r * 1.02, y - 5, z), V(x - Math.sign(x) * r * 1.05, y - 13, z)], (t) => 0.55 * (1 - t * 0.7), { seg: 12, sides: 6 }), (v) => mix3(col(0x3aa8ff), col(0xd8ffff), noise(v.x * 3, v.y, v.z * 3)), { glow: 0.7 });
}

export function makeSection(seed) {
  const b = new Builder(), rnd = seeded(seed * 37 + 9), blockers = [], R = (a, c) => a + (c - a) * rnd();
  for (let i = 0; i < 5; i++) { const s = (i + seed) % 2 ? 1 : -1, r = R(4.5, 7); island(b, rnd, blockers, s * (r + R(7.5, 13)), R(-3, 5), 8 + i * 14, r, seed * 5 + i, false); }
  for (let i = 0; i < 7; i++) { const s = i % 2 ? 1 : -1, r = R(1.4, 2.5); island(b, rnd, blockers, s * R(9.5, 26), R(6, 20), R(4, 68), r, seed * 9 + i, true); }
  for (let i = 0; i < 26; i++) { const s = rnd() < 0.5 ? -1 : 1, r = R(0.3, 1.5); b.add(lump(r, 1, i + seed * 4, 0.7), moon, { p: [s * R(7.5, 38), R(-9, 26), R(1, 71)], r: [R(0, 6), 0, R(0, 6)] }); }
  for (let i = 0; i < 6; i++) { const s = rnd() < 0.5 ? -1 : 1; crystals(b, rnd, [s * R(7, 9), R(-2, 0), R(3, 69)], R(0.8, 1.6), i % 2 ? PINK : CYAN, 6, 0.85); }
  return b.shade(blockers, SUN, 0.7).build();
}

function obelisk(b, h, y, r, up = 1) {
  b.at({ p: [0, y, 0], s: [1, up, 1] }, () => {
    b.add(flat(new T.CylinderGeometry(r * 0.72, r, h - 1.4, 4)), metal, { p: [0, (h - 1.4) / 2, 0], r: [0, 0.785, 0] });
    b.add(flat(new T.ConeGeometry(r * 0.72, 1.4, 4)), CYAN, { p: [0, h - 0.7, 0], r: [0, 0.785, 0], glow: 0.7 });
    for (let i = 0; i < h / 1.6 - 1; i++) {
      const w = r * (0.71 - 0.2 * ((i * 1.6 + 1) / h));
      b.add(box, i % 2 ? PINK : CYAN, { p: [0, 0.9 + i * 1.6, 0], s: [w * (i % 3 ? 0.5 : 0.9), 0.14, r * 1.46 - i * 0.045], glow: 1 });
      b.add(box, i % 2 ? PINK : CYAN, { p: [0, 1.4 + i * 1.6, 0], s: [0.14, 0.62, r * 1.46 - i * 0.045], glow: 1 });
    }
  });
}

export function makeObstacles() {
  const make = (fn, seed = 1) => { const b = new Builder(); fn(b, seeded(seed)); return b.build(); };
  const hanging = (bottom) => make((b) => { obelisk(b, 16 - bottom, 16, 1.25, -1); });
  return {
    tower: make((b) => { obelisk(b, 14.6, -1, 1.4); for (const [y, r] of [[4, 1.45], [9, 1.25]]) b.add(new T.TorusGeometry(r, 0.09, 6, 26), 0xffd36a, { p: [0, y, 0], r: [1.75, 0.2, 0], glow: 0.6 }); }),
    ruin: make((b, rnd) => { obelisk(b, 7, -1, 1.35); crystals(b, rnd, [0, -0.9, 0.5], 1.1, PINK, 6, 0.8); }),
    log: make((b) => {
      // A beam of energy between floating rings
      b.add(new T.CylinderGeometry(0.3, 0.3, 26, 10).rotateZ(Math.PI / 2), 0xffc8f4, { glow: 1 });
      for (let i = 0; i < 2; i++) b.add(new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({ length: 40 }, (_, k) => V(-13 + k * 0.667, Math.sin(k * 0.8 + i * 3.14) * 0.55, Math.cos(k * 0.8 + i * 3.14) * 0.55))), 120, 0.1, 5), i ? CYAN : PINK, { glow: 1 });
      for (let i = -4; i <= 4; i++) b.add(new T.TorusGeometry(0.72, 0.13, 7, 18), metal, { p: [i * 3, 0, 0], r: [0, 1.571, 0] });
      for (const s of [-1, 1]) b.add(lump(1.7, 2, s + 4, 0.5), moon, { p: [s * 13.4, 0, 0] });
    }),
    vines1: hanging(7), vines2: hanging(4.2),
    rock: make((b) => { b.add(lump(1.05, 3, 8, 0.7), moon); for (const [x, y, z, r] of [[0.3, 0.3, 0.78, 0.26], [-0.4, -0.2, 0.75, 0.2], [0.1, -0.5, 0.7, 0.14]]) b.add(new T.TorusGeometry(r, 0.07, 6, 14), CYAN, { p: [x, y, z], r: [-y * 0.6, x * 0.6, 0], glow: 0.7 }); }),
    arch: stoneArch({ paint: metal, gem: CYAN, decorate: (b, rnd) => { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.add(box, i % 2 ? PINK : CYAN, { p: [s * 3.15, 1 + i * 1.5, 0.98], s: [1.2, 0.14, 0.1], glow: 1 }); crystals(b, rnd, [0, 10.2, 0], 1, PINK, 5, 0.85); } }),
    // A small flying saucer
    raven: make((b) => {
      b.add(new T.SphereGeometry(1, 24, 10), metal, { s: [1, 0.26, 1] });
      b.add(new T.SphereGeometry(0.5, 16, 10), 0x8dffcf, { p: [0, 0.2, 0], s: [1, 0.85, 1], glow: 0.6 });
      b.add(new T.TorusGeometry(0.98, 0.09, 6, 26), 0xb0b8f0, { r: [1.571, 0, 0] });
      for (let i = 0; i < 10; i++) b.add(new T.SphereGeometry(0.1, 7, 5), i % 2 ? PINK : 0xfff08a, { p: [Math.cos(i * 0.628) * 0.8, -0.14, Math.sin(i * 0.628) * 0.8], glow: 1 });
      b.add(new T.CylinderGeometry(0.32, 0.18, 0.18, 12), CYAN, { p: [0, -0.28, 0], glow: 1 });
    }),
    ravenWing: null,
  };
}

export const palette = {
  sun: [1.9, 1.55, 2.2], sky: [0.34, 0.3, 0.75], ground: [0.26, 0.12, 0.42], fog: [0.045, 0.028, 0.14], fogD: 0.0095, rim: [0.7, 0.55, 1],
  low: [0.2, 0.05, 0.36], mid: [0.045, 0.03, 0.18], high: [0.008, 0.008, 0.05], cloud: [0.3, 0.07, 0.46], glow: [0.6, 0.4, 0.95], hills: [0.1, 0.05, 0.22],
  fx: [1, 0.25, 1, 0],
  floor: { dark: [0.02, 0.01, 0.1], light: [0.12, 0.07, 0.5], foam: [0.5, 0.85, 1.7], edge: 0, flow: 1.4, fade: true },
  motes: { colours: [[0.6, 0.9, 1], [1, 0.6, 1], [1, 0.95, 0.7]], move: [0, 0, 0], size: 0.9, blink: 1 },
};
