// Level 5: the volcano, with rivers of lava and dark castles.
import * as T from '../../vendor/three.min.js';
import { Builder, V, clamp, col, fbm, lerp, limb, lump, mix3, noise, seeded, smooth } from '../geo.js';
import { SUN } from '../shaders.js';
import { SEG_LEN, birdBody, birdWing, box, brick, crystals, edgeFade, flat, ground, painter, stoneArch, towerWall, windowAt } from './common.js';

const basalt = painter(0x2c262b, 0x5d5158, [0x3a3036, 0x776569], 0.5, 0.5, 0.95);
const HOT = [1, 0.36, 0.06, 0.95];
// Dark rock with glowing cracks running through it
const cracked = (size, width) => (v, n) => {
  const k = Math.abs(noise(v.x * size, v.y * size, v.z * size + 7) - 0.5);
  return k < width ? HOT : basalt(v, n);
};

function groundY(x, z, seed) {
  const d = Math.abs(x), w = edgeFade(z), n = lerp(fbm(x * 0.1 + 7, 1, 2), fbm(x * 0.1 + 7, seed * 6, z * 0.1), w);
  return -1.7 + smooth(4.2, 6.2, d) * 2.2 + n * 1.8 + Math.max(0, d - 12) * 0.4 * n + smooth(18 + n * 8, 26 + n * 8, d) * 15 * n;
}

function spike(b, x, y, z, h, r, tilt, dir) {
  b.add(flat(new T.ConeGeometry(r, h, 5)), basalt, { p: [x + Math.cos(dir) * tilt * h * 0.4, y + h * 0.42, z + Math.sin(dir) * tilt * h * 0.4], r: [Math.sin(dir) * tilt, dir, -Math.cos(dir) * tilt] });
}

function castleTower(b, rnd, x, y, z, r, h) {
  b.at({ p: [x, y, z], s: [r, r, r] }, () => {
    const H = h / r;
    b.add(new T.CylinderGeometry(0.95, 1.15, H, 10), basalt, { p: [0, H / 2, 0] });
    b.add(new T.CylinderGeometry(1.25, 1, 0.8, 10), basalt, { p: [0, H, 0] });
    for (let i = 0; i < 8; i++) b.add(box, basalt, { p: [Math.cos(i * 0.785) * 1.15, H + 0.65, Math.sin(i * 0.785) * 1.15], r: [0, -i * 0.785, 0], s: [0.35, 0.6, 0.45] });
    b.add(new T.ConeGeometry(1.15, 2.6, 8), (v) => mix3(col(0x5a1420), col(0xa62a2a), noise(v.x, v.y, v.z)), { p: [0, H + 1.7, 0] });
    for (let i = 0; i < 4; i++) { const a = 0.4 + i * 0.85, q = H * (0.35 + 0.17 * i); b.add(box, 0xff8a2a, { p: [Math.cos(a) * 1.02, q, Math.sin(a) * 1.02], r: [0, Math.PI / 2 - a, 0], s: [0.24, 0.55, 0.2], glow: 1 }); }
  });
}

function castle(b, rnd, blockers, x, y, z, s) {
  for (const [dx, dz, r, h] of [[0, 0, 2.2, 17], [-4, 3, 1.5, 11], [4, 3, 1.5, 12], [-3, -4, 1.3, 13], [3.5, -4, 1.3, 9]]) {
    castleTower(b, rnd, x + dx * s, y - 1, z + dz * s, r * s, h * s);
    blockers.push([x + dx * s, y + h * s * 0.5, z + dz * s, r * s * 1.2]);
  }
  for (const [dx, dz, w, d] of [[0, 3, 8, 1], [-3.6, 0, 1, 7], [3.8, 0, 1, 7]]) b.add(box, basalt, { p: [x + dx * s, y + 2.4 * s, z + dz * s], s: [w * s, 6.4 * s, d * s] });
  b.add(box, 0xff7a22, { p: [x, y + 1.6 * s, z + 3.55 * s], s: [1.6 * s, 2.8 * s, 0.2], glow: 0.9 });
}

function deadTree(b, rnd, x, y, z, h) {
  const top = V(x + (rnd() - 0.5) * 3, y + h, z + (rnd() - 0.5) * 2), mid = V(x + (rnd() - 0.5) * 2, y + h * 0.5, z);
  const paint = painter(0x1f1a1c, 0x4a3c3a);
  b.add(limb([V(x, y - 0.6, z), mid, top], (t) => h * 0.055 * (1.2 - t), { seg: 10, sides: 7 }), paint);
  for (let i = 0; i < 6; i++) {
    const t = 0.4 + i * 0.1, s = mid.clone().lerp(top, (t - 0.4) * 1.6), a = i * 2.2 + rnd(), L = h * (0.38 - i * 0.03);
    b.add(limb([s, s.clone().add(V(Math.cos(a) * L * 0.6, L * 0.15, Math.sin(a) * L * 0.6)), s.clone().add(V(Math.cos(a) * L, L * 0.6, Math.sin(a) * L))], (q) => h * 0.022 * (1.1 - q), { seg: 6, sides: 5 }), paint);
  }
}

export function makeSection(seed) {
  const b = new Builder(), rnd = seeded(seed * 41 + 6), blockers = [], R = (a, c) => a + (c - a) * rnd(), G = (x, z) => groundY(x, z, seed);
  const veins = cracked(0.34, 0.017);
  ground(b, G, (v, n) => {
    const hot = smooth(1, -0.7, v.y), c = veins(v, n);
    return c.length > 3 ? c : [...mix3(c, [1, 0.3, 0.05], hot * 0.8), hot * 0.6];
  }, { across: 110, along: 52 });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const x = s * R(9, 14), z = 10 + i * 24 + R(-4, 4), h = R(7, 13);
    for (let k = 0; k < 6; k++) spike(b, x + Math.cos(k * 1.05) * 1.1, G(x, z) - 0.6, z + Math.sin(k * 1.05) * 1.1, h * (k ? R(0.35, 0.7) : 1), h * (k ? 0.09 : 0.14), k ? 0.3 : 0.04, k * 1.05);
    blockers.push([x, 4, z, 1.6]);
  }
  for (let i = 0; i < 7; i++) { const s = i % 2 ? 1 : -1, x = s * R(8.5, 17), z = R(4, 68), h = R(6, 11); deadTree(b, rnd, x, G(x, z), z, h); blockers.push([x, h * 0.6, z, 0.9]); }
  const side = seed % 2 ? 1 : -1;
  castle(b, rnd, blockers, side * 24, G(side * 24, 38) - 1, 38, 1.15);
  castle(b, rnd, blockers, -side * 33, G(-side * 33, 14) - 1, 14, 0.9);
  // Fire mountains pouring lava
  const fx = -side * 34, fz = 50, H = 24;
  const cone = new T.ConeGeometry(17, H, 26, 14, true), p = cone.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) + H / 2, k = 0.9 + 0.25 * noise(p.getX(i) * 0.3, y * 0.2, p.getZ(i) * 0.3); p.setXYZ(i, p.getX(i) * k, Math.min(p.getY(i), H * 0.3), p.getZ(i) * k); }
  cone.computeVertexNormals();
  b.add(cone, (v, n) => { const a = Math.atan2(v.z - fz, v.x - fx), s = Math.sin(a * 5 + Math.sin(v.y * 0.4) * 0.7); return s > 0.8 || v.y > G(fx, fz) + H * 0.76 ? HOT : basalt(v, n); }, { p: [fx, G(fx, fz) + H / 2 - 4, fz] });
  for (let i = 0; i < 26; i++) { const s = rnd() < 0.5 ? -1 : 1, x = s * R(4.8, 13), z = R(2, 70), r = R(0.35, 1.3); b.add(lump(r, 2, i + seed * 5), cracked(1.4, 0.03), { p: [x, G(x, z) + 0.1, z], s: [1.2, 0.8, 1] }); }
  for (let i = 0; i < 7; i++) { const s = rnd() < 0.5 ? -1 : 1, x = s * R(7, 13), z = R(3, 69); crystals(b, rnd, [x, G(x, z) - 0.1, z], R(0.6, 1.2), i % 2 ? 0xff5a2a : 0xffa83a, 4, 0.7); }
  return b.shade(blockers, SUN, 0.8).build();
}

function hanging(bottom) {
  const b = new Builder(), rnd = seeded(3 + bottom), h = 12.8 - bottom, paint = cracked(1.1, 0.035);
  b.add(limb([V(-9, 16, 0), V(-3, 13.5, 0), V(3, 13.5, 0), V(9, 16, 0)], () => 1, { seg: 14, sides: 9, flute: 0.5 }), basalt);
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4, q = i ? 0.62 : 0, L = h * (i ? 0.45 + rnd() * 0.4 : 0.96);
    b.add(new T.ConeGeometry(i ? 0.45 : 0.85, L, 7, 9), paint, { p: [Math.cos(a) * q, 13 - L / 2, Math.sin(a) * q], r: [Math.PI, 0, 0] });
  }
  b.add(new T.SphereGeometry(0.2, 8, 6), 0xffb040, { p: [0, bottom + 0.25, 0], s: [1, 1.7, 1], glow: 1 });
  return b.build();
}

export function makeObstacles() {
  const make = (fn, seed = 1) => { const b = new Builder(); fn(b, seeded(seed)); return b.build(); };
  return {
    tower: make((b, rnd) => {
      towerWall(b, rnd, 1.02, 11.2, false, basalt, 0xc23a0c);
      for (const [a, y] of [[1.35, 8.6], [1.9, 5.6], [1.2, 2.9]]) windowAt(b, a, y, 1.12, 0xff7a1c);
      for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; b.add(new T.ConeGeometry(0.22, 1.5, 5), basalt, { p: [Math.cos(a) * 1.25, 11.3, Math.sin(a) * 1.25], r: [Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4] }); }
      b.add(new T.ConeGeometry(1.2, 3.2, 8), (v) => mix3(col(0x5a1420), col(0xb83030), noise(v.x * 2, v.y, v.z * 2)), { p: [0, 12.8, 0] });
      b.add(new T.OctahedronGeometry(0.3), 0xffb040, { p: [0, 14.8, 0], s: [1, 1.6, 1], glow: 1 });
    }, 3),
    ruin: make((b) => { const paint = cracked(0.9, 0.04); for (let k = 0; k < 6; k++) { const h = k ? 4 + (k % 3) * 0.8 : 7; b.add(new T.ConeGeometry(k ? 0.5 : 0.95, h, 6, 8), paint, { p: [k ? Math.cos(k * 1.26) * 0.6 : 0, h / 2 - 1, k ? Math.sin(k * 1.26) * 0.6 : 0], r: [k ? Math.sin(k * 1.26) * 0.12 : 0, k, k ? -Math.cos(k * 1.26) * 0.12 : 0] }); } }),
    log: make((b) => {
      // A giant iron chain, red hot in places
      for (let i = -9; i <= 9; i++) b.add(new T.TorusGeometry(0.62, 0.2, 7, 16), (v, n) => { const k = noise(v.x * 0.5, 3, 1); return k > 0.62 ? [1, 0.42, 0.1, 0.8] : painter(0x4a4246, 0x8d8084)(v, n); }, { p: [i * 1.3, Math.pow(Math.abs(i) / 9, 3), 0], r: [i % 2 ? 1.35 : 0.2, 0, 0], s: [1.45, 1, 1] });
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) b.add(new T.TorusGeometry(0.62, 0.2, 7, 14), basalt, { p: [s * (13 + i * 1.3), 1 + i * 0.5, 0], r: [i % 2 ? 1.35 : 0.2, 0, s * 0.35], s: [1.45, 1, 1] });
    }),
    vines1: hanging(7), vines2: hanging(4.2),
    rock: make((b) => { b.add(lump(1.05, 3, 5, 0.5), cracked(1.7, 0.05)); }),
    arch: stoneArch({ paint: basalt, gem: 0xff8a2a, decorate: (b) => { for (let i = 0; i < 7; i++) { const a = 0.35 + (i / 6) * 2.44; b.add(new T.ConeGeometry(0.3, 1.5, 5), basalt, { p: [Math.cos(a) * 4.3, 6.4 + Math.sin(a) * 3.8, 0], r: [0, 0, a - 1.571] }); } for (const s of [-1, 1]) b.add(box, 0xff7a22, { p: [s * 3.2, 3.6, 0.95], r: [0, 0, 0.785], s: [0.55, 0.55, 0.1], glow: 1 }); } }),
    raven: birdBody({ body: 0x6a1a1c, head: 0x8f2a22, beak: 0x2c2024, eye: 0xffe04a, tail: 0x3c1014 }), ravenWing: birdWing([0x8f2a22, 0xff8a3a]),
  };
}

export const palette = {
  sun: [2.3, 0.95, 0.45], sky: [0.3, 0.2, 0.28], ground: [0.5, 0.11, 0.03], fog: [0.13, 0.028, 0.026], fogD: 0.0105, rim: [1, 0.45, 0.2],
  low: [0.5, 0.09, 0.03], mid: [0.09, 0.02, 0.035], high: [0.014, 0.007, 0.022], cloud: [0.26, 0.05, 0.03], glow: [0.75, 0.22, 0.05], hills: [0.05, 0.016, 0.024],
  fx: [0.1, 0, 0, 1],
  floor: { dark: [0.035, 0.006, 0.006], light: [0.5, 0.045, 0.006], foam: [2.2, 0.55, 0.06], edge: 0, flow: 0.5, fade: false },
  motes: { colours: [[1, 0.42, 0.08], [1, 0.62, 0.15], [1, 0.25, 0.05]], move: [0.5, 2.6, 0], size: 1, blink: 0.7 },
};
