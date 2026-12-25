// Level 1: the enchanted forest. Builds the scenery and all the obstacles.
import * as T from '../../vendor/three.min.js';
import { Builder, V, clamp, fbm, lerp, limb, lump, mix3, noise, seeded, smooth, col } from '../geo.js';
import { SUN } from '../shaders.js';
import { SEG_LEN, stone, leaf, leafBall, brick, towerWall, windowAt, stoneArch, birdBody, birdWing } from './common.js';

const BARK = [col(0x4a2f1d), col(0x8a5a34)];
const MOSS = [col(0x3d6b22), col(0x86a83a)];
const GREENS = [[0x1f6a30, 0xa6d043], [0x1d6b4c, 0x6fcf78], [0x2f6e28, 0xd2d74a]];
const PINK = [0x86306f, 0xffa3cb];
const GOLD = [0xa0521a, 0xffc84f];

const bark = (v, n) => {
  const k = noise(v.x * 1.3, v.y * 0.5, v.z * 1.3);
  return mix3(mix3(BARK[0], BARK[1], k), mix3(MOSS[0], MOSS[1], k), smooth(0.25, 0.8, n.y + (k - 0.5) * 0.8) * 0.85);
};
// ---------- scenery ----------
// The ground matches at both ends of every section, so sections join without a gap.
function groundY(x, z, seed) {
  const w = smooth(0, 14, z) * smooth(SEG_LEN, SEG_LEN - 14, z);
  const n = lerp(fbm(x * 0.09 + 9, 0, 3), fbm(x * 0.09 + 9, seed * 5, z * 0.09), w);
  const d = Math.abs(x);
  let y = -1.6 + smooth(4.2, 7.5, d) * 2.2 + n * 1.3;
  y += Math.max(0, d - 13) * 0.45 * (0.4 + n) + smooth(20 + n * 8, 30 + n * 8, d) * 13 * n;
  return y;
}

function tree(b, rnd, blockers, seed, x, z, h, r, cols, far) {
  const y = groundY(x, z, seed) - 0.8;
  const lean = -Math.sign(x) * (far ? 0.05 : 0.2);
  const base = V(x, y, z), top = V(x + lean * h, y + h, z + (rnd() - 0.5) * 3);
  const mid = V(x + lean * h * 0.1 + (rnd() - 0.5) * 2, y + h * 0.5, z + (rnd() - 0.5) * 3);
  b.add(limb([base, base.clone().lerp(mid, 0.45).add(V(-lean * h * 0.15, 0, 0)), mid, top],
    (t) => r * (1 - 0.68 * t) + r * 1.1 * Math.pow(1 - t, 7), { seg: far ? 8 : 16, sides: far ? 7 : 11 }), bark);
  for (let i = 0; i < 5; i++) blockers.push([lerp(base.x, mid.x, i / 5), y + (h * i) / 9, lerp(base.z, mid.z, i / 5), r * 1.1]);
  if (!far) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * 6.28 + rnd() * 0.6, L = r * (2.6 + rnd() * 1.4);
      const e = V(x + Math.cos(a) * L, 0, z + Math.sin(a) * L);
      e.y = groundY(e.x, clamp(e.z, 0, SEG_LEN), seed) - 0.5;
      b.add(limb([base.clone().add(V(Math.cos(a) * r * 0.5, r * 2.2, Math.sin(a) * r * 0.5)), base.clone().lerp(e, 0.55).setY(Math.max(y, e.y) + r), e],
        (t) => r * 0.42 * (1 - 0.75 * t), { seg: 7, sides: 6 }), bark);
    }
  }
  const ends = [top];
  const arms = far ? 2 : 4;
  for (let i = 0; i < arms; i++) {
    const t = 0.55 + rnd() * 0.33, s = mid.clone().lerp(top, (t - 0.5) * 2);
    const a = (i * 6.28) / arms + rnd() * 0.8, L = h * (0.24 + rnd() * 0.12);
    const e = s.clone().add(V(Math.cos(a) * L, L * (0.2 + rnd() * 0.3), Math.sin(a) * L));
    // Keep the flying space clear.
    if (Math.abs(e.x) < 6 && e.y < 16) e.x = Math.sign(x) * 8;
    b.add(limb([s, s.clone().lerp(e, 0.5).add(V(0, -L * 0.09, 0)), e], (q) => r * 0.34 * (1 - 0.7 * q), { seg: 6, sides: 6 }), bark);
    ends.push(e);
  }
  for (const e of ends) {
    const br = h * (0.15 + rnd() * 0.05);
    leafBall(b, e.clone().add(V(0, br * 0.3, 0)), br, far ? 56 : 190, cols, rnd, { blockers });
    if (!far) leafBall(b, e.clone().add(V((rnd() - 0.5) * 2 * br, (rnd() - 0.2) * 0.6 * br, (rnd() - 0.5) * 2 * br)), br * 0.7, 110, cols, rnd, { blockers });
  }
}

export function makeSection(seed) {
  const rnd = seeded(seed * 77 + 5), b = new Builder(), blockers = [];
  const R = (a, c) => a + (c - a) * rnd();

  // Ground
  const g = new T.PlaneGeometry(116, SEG_LEN, 74, 36).rotateX(-Math.PI / 2).translate(0, 0, SEG_LEN / 2);
  const p = g.attributes.position, N = g.attributes.normal;
  for (let k = 0; k < p.count; k++) {
    // More detail close to the river, less far away.
    const u = p.getX(k) / 58, x = Math.sign(u) * Math.pow(Math.abs(u), 1.5) * 58, z = p.getZ(k), e = 0.4;
    p.setXYZ(k, x, groundY(x, z, seed), z);
    const n = V(groundY(x - e, z, seed) - groundY(x + e, z, seed), 2 * e, groundY(x, z - e, seed) - groundY(x, z + e, seed)).normalize();
    N.setXYZ(k, n.x, n.y, n.z);
  }
  b.add(g, (v, n) => {
    const k = fbm(v.x * 0.2, 1, v.z * 0.2);
    let c = mix3(col(0x3f7a30), col(0x93b040), clamp(k * 1.2 - 0.1));
    c = mix3(c, col(0x5d6a68), smooth(0.86, 0.66, n.y));
    return mix3(c, col(0x8d7a4e), smooth(1, -0.3, v.y) * 0.85);
  });

  // Trees: big ones by the river, smaller ones behind
  const near = [[-1, 8], [1, 20], [-1, 34], [1, 47], [-1, 61]];
  near.forEach(([side, z], i) => {
    const special = (i + seed) % 5 === 0 ? PINK : (i + seed) % 7 === 3 ? GOLD : GREENS[(i + seed) % 3];
    tree(b, rnd, blockers, seed, side * R(11, 14), z + R(-3, 3), R(21, 27), R(1.3, 1.8), special, false);
  });
  for (let i = 0; i < 12; i++) tree(b, rnd, blockers, seed, (i % 2 ? 1 : -1) * R(21, 40), R(4, SEG_LEN - 4), R(19, 28), R(0.9, 1.5), GREENS[i % 3], true);

  // Bushes, flowers, rocks and long grass
  for (let i = 0; i < 16; i++) {
    const s = rnd() < 0.5 ? -1 : 1, x = s * R(7.4, 17), z = R(2, SEG_LEN - 2);
    leafBall(b, V(x, groundY(x, z, seed) + 0.25, z), R(0.6, 1.4), 46, rnd() < 0.3 ? PINK : GREENS[i % 3], rnd);
  }
  for (let i = 0; i < 18; i++) {
    const s = rnd() < 0.5 ? -1 : 1, x = s * R(4.7, 8.5), z = R(2, SEG_LEN - 2), r = R(0.35, 1.1);
    b.add(lump(r, 1, i + seed * 9), stone, { p: [x, groundY(x, z, seed) + 0.1, z], s: [1.2, 0.8, 1] });
  }
  const lo = col(0x35802f), hi = col(0xc0d750);
  for (let i = 0; i < 1600; i++) {
    const s = rnd() < 0.5 ? -1 : 1, x = s * (6.3 + Math.pow(rnd(), 1.4) * 17), z = rnd() * SEG_LEN;
    leaf(b, V(x, groundY(x, z, seed) - 0.1, z), V(R(-0.35, 0.35), 0.9, R(0, 0.5)).normalize(), R(0.45, 0.95), mix3(lo, hi, rnd()), rnd);
  }
  return b.shade(blockers, SUN).build();
}

// ---------- obstacles ----------
function tower() {
  const b = new Builder(), rnd = seeded(3), h = 11.2, r = 1.02;
  towerWall(b, rnd, r, h, false);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; brick(b, rnd, Math.cos(a) * 1.3, h - 0.6, Math.sin(a) * 1.3, 0.5, 1, 0.72, -a); }
  for (const [a, y] of [[1.35, 8.6], [1.9, 5.6], [1.2, 2.9]]) windowAt(b, a, y, 1.12);
  const rows = 7;
  for (let k = 0; k < rows; k++) {
    const q = 1 - k / rows;
    b.add(new T.CylinderGeometry(1.55 * (q - 0.1), 1.62 * q + 0.06, 0.62, 14, 1, true), (v) => mix3(col(0x2c4d8c), col(0x5b8ad0), noise(v.x * 3, v.y * 2, v.z * 3)), { p: [0, h + 0.3 + k * 0.5, 0] });
  }
  b.add(new T.OctahedronGeometry(0.34), 0x8ff4ff, { p: [0, h + 4.2, 0], s: [1, 1.7, 1], glow: 1 });
  return b.build();
}

function ruin() {
  const b = new Builder(), rnd = seeded(8);
  towerWall(b, rnd, 1.02, 7, true);
  windowAt(b, 1.6, 2.9, 1.14);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7;
    leafBall(b, V(Math.cos(a) * 0.8, 4.8 + (i % 2) * 0.4, Math.sin(a) * 0.8), 0.55, 34, GREENS[i % 3], rnd);
  }
  return b.build();
}

function log() {
  const b = new Builder(), rnd = seeded(12);
  b.add(limb([V(-20, 1.5, -1), V(-9, 0.2, 0.2), V(0, 0, 0), V(9, 0.15, -0.2), V(20, 1.2, 0.6)], (t) => 0.98 - 0.25 * t, { seg: 30, sides: 11, flute: 0.3 }), bark);
  for (const [x, a, L] of [[-6.4, 0.6, 1.7], [6.8, -0.5, 1.5]]) {
    b.add(limb([V(x, 0.3, 0), V(x + a * 0.5, 0.9, 0.2), V(x + a, L, 0.3)], (t) => 0.3 * (1 - 0.6 * t), { seg: 5, sides: 6 }), bark);
    leafBall(b, V(x + a, L + 0.1, 0.3), 0.8, 50, GREENS[1], rnd);
  }
  for (let i = 0; i < 9; i++) {
    const x = -8 + i * 2 + rnd();
    leafBall(b, V(x, 0.72, (rnd() - 0.3) * 0.6), 0.42, 22, i % 4 === 1 ? PINK : GREENS[i % 3], rnd);
    const L = 0.5 + rnd() * 0.45;
    b.add(limb([V(x + 0.7, -0.5, 0.4), V(x + 0.75, -0.6 - L * 0.5, 0.45), V(x + 0.7, -0.6 - L, 0.4)], () => 0.04, { seg: 4, sides: 4 }), 0x4d8a34);
  }
  return b.build();
}

function vines(bottom) {
  const b = new Builder(), rnd = seeded(20 + bottom);
  b.add(limb([V(-9, 15.5, 0), V(-2, 12.8, 0), V(3, 12.6, 0), V(9, 15.5, 0)], (t) => 0.55 - 0.1 * t, { seg: 14, sides: 8 }), bark);
  const h = 12.4 - bottom;
  for (let i = 0; i < 5; i++) {
    const t = i / 4, r = 1.35 - t * 0.55;
    leafBall(b, V((rnd() - 0.5) * 0.3, 12.2 - t * (h - 0.75), 0), r, 120, i % 2 ? PINK : [0x6a2a80, 0xe08cff], rnd, { flat: Math.max(0.8, h / 6) });
  }
  for (let i = 0; i < 9; i++) {
    const a = rnd() * 6.28, y = bottom + 0.4 + rnd() * h * 0.8;
    b.add(new T.SphereGeometry(0.13, 8, 6), 0xffe07a, { p: [Math.cos(a) * 1.05, y, 0.4 + Math.abs(Math.sin(a)) * 0.7], glow: 1 });
  }
  return b.build();
}

function rock() {
  const b = new Builder();
  b.add(lump(1.08, 3, 4, 0.5), stone, { s: [1, 0.92, 1] });
  for (const [x, y, z, s, rx, rz] of [[0.1, 0.75, 0.35, 0.55, 0.3, -0.1], [-0.55, 0.45, 0.6, 0.38, 0.7, 0.6], [0.6, 0.3, 0.65, 0.4, 0.8, -0.8], [0, -0.75, 0.4, 0.4, 2.6, 0.1]]) {
    b.add(new T.OctahedronGeometry(s), 0xb65cff, { p: [x, y, z], r: [rx, 0.4, rz], s: [0.55, 1.35, 0.55], glow: 0.8 });
  }
  return b.build();
}

export const makeObstacles = () => ({
  tower: tower(), ruin: ruin(), log: log(), vines1: vines(7), vines2: vines(4.2), rock: rock(), 
  arch: stoneArch({ decorate: (b, rnd) => { for (const [x, y] of [[-3.6, 8.2], [2.4, 9], [3.9, 6.8], [-1.6, 9.3]]) leafBall(b, V(x, y, 0.3), 0.75, 44, GREENS[1], rnd); } }),
  raven: birdBody(), ravenWing: birdWing(),
});

export const palette = {
  sun: [2.35, 1.72, 0.9], sky: [0.25, 0.42, 0.54], ground: [0.06, 0.11, 0.1], fog: [0.075, 0.25, 0.27], fogD: 0.0112, rim: [0.35, 0.8, 1],
  low: [0.42, 0.5, 0.3], mid: [0.07, 0.27, 0.36], high: [0.015, 0.06, 0.18], cloud: [0.85, 0.58, 0.34], glow: [1, 0.7, 0.32], hills: [0.24, 0.42, 0.36],
  fx: [0, 0, 0, 1],
  floor: { dark: [0.004, 0.045, 0.09], light: [0.012, 0.21, 0.27], foam: [0.25, 0.62, 0.58], edge: 0.4, flow: 1, fade: false },
  motes: { colours: [[1, 0.85, 0.4], [0.4, 1, 0.9], [1, 0.55, 0.9]], move: [0, 0, 0], size: 1, blink: 1 },
};
