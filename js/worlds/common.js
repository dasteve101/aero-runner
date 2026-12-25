// Shapes and paint shared by every world.
import * as T from '../../vendor/three.min.js';
import { Builder, V, clamp, col, fbm, lerp, limb, lump, mix3, noise, seeded, smooth } from '../geo.js';

export const SEG_LEN = 72;


// Paint that mixes two colours, with moss, snow or sand settling on the upward-facing parts.
export const painter = (lo, hi, top, amount = 0.85, from = 0.3, to = 0.85, size = 1.1) => {
  const a = col(lo), b = col(hi), t = top && top.map(col);
  return (v, n) => {
    const k = noise(v.x * size, v.y * size, v.z * size);
    const c = mix3(a, b, k);
    return t ? mix3(c, mix3(t[0], t[1], k), smooth(from, to, n.y + (k - 0.5) * 0.7) * amount) : c;
  };
};
export const stone = painter(0x77776f, 0xb9b4a2, [0x3d6b22, 0x86a83a], 0.7, 0.45, 0.95);

// Turns smooth shapes into crisp, flat-sided ones, for ice and crystals.
export function flat(g) {
  const f = g.index ? g.toNonIndexed() : g;
  f.computeVertexNormals();
  return f;
}

// The ground between z = 0 and SEG_LEN. height(x, z, w): w fades to 0 at both ends, where sections must match.
export const edgeFade = (z) => smooth(0, 14, z) * smooth(SEG_LEN, SEG_LEN - 14, z);
export function ground(b, height, colour, { wide = 58, across = 74, along = 36 } = {}) {
  const g = new T.PlaneGeometry(wide * 2, SEG_LEN, across, along).rotateX(-Math.PI / 2).translate(0, 0, SEG_LEN / 2);
  const p = g.attributes.position, N = g.attributes.normal;
  for (let k = 0; k < p.count; k++) {
    // More detail close to the middle, less far away.
    const u = p.getX(k) / wide, x = Math.sign(u) * Math.pow(Math.abs(u), 1.5) * wide, z = p.getZ(k), e = 0.4;
    p.setXYZ(k, x, height(x, z), z);
    const n = V(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize();
    N.setXYZ(k, n.x, n.y, n.z);
  }
  b.add(g, colour);
}

// A bunch of crystals growing out of one spot.
export function crystals(b, rnd, [x, y, z], size, hex, count = 5, glow = 0.55, up = 1) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * 6.283 + rnd(), tilt = i ? 0.3 + rnd() * 0.45 : 0.05, s = size * (i ? 0.45 + rnd() * 0.35 : 1);
    b.at({ p: [x + Math.cos(a) * size * (i ? 0.28 : 0), y, z + Math.sin(a) * size * (i ? 0.28 : 0)], r: [Math.sin(a) * tilt * up, 0, -Math.cos(a) * tilt * up], s: [1, up, 1] }, () => {
      const c = col(hex);
      b.add(flat(new T.CylinderGeometry(s * 0.2, s * 0.26, s * 1.3, 6)), (v, n) => mix3(c, [1, 1, 1], clamp(n.y * 0.35 + noise(v.x * 4, v.y, v.z * 4) * 0.25)), { p: [0, s * 0.5, 0], glow });
      b.add(flat(new T.ConeGeometry(s * 0.2, s * 0.55, 6)), () => mix3(c, [1, 1, 1], 0.35), { p: [0, s * 1.42, 0], glow });
    });
  }
}

// One pointed leaf. "out" is the direction the light sees, so clumps look soft and round.
export function leaf(b, p, out, size, colour, rnd) {
  const side = V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(out).normalize();
  const up = side.clone().cross(out).multiplyScalar(rnd() < 0.5 ? 1 : -1).addScaledVector(out, 0.45 + rnd() * 0.5).normalize();
  const base = b.p.length / 3;
  const pts = [[0, 0], [0.42, 0.5], [0, 1.25], [-0.42, 0.5]];
  const m = b.matrix;
  pts.forEach(([x, y], i) => {
    const v = p.clone().addScaledVector(side, x * size).addScaledVector(up, y * size).applyMatrix4(m);
    b.vertex(v, out, i === 2 ? mix3(colour, [1, 1, 0.7], 0.12) : colour);
  });
  b.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

export function leafBall(b, c, r, count, cols, rnd, { flat = 0.65, blockers } = {}) {
  const [lo, hi] = [col(cols[0]), col(cols[1])];
  b.add(new T.IcosahedronGeometry(r * 0.86, r > 2 ? 2 : 1), mix3Fn(lo, 0.6), { p: c.toArray(), s: [1, flat, 1] });
  for (let i = 0; i < count; i++) {
    const u = rnd() * 1.7 - 0.7, a = rnd() * 6.283, q = Math.sqrt(Math.max(0, 1 - u * u));
    const d = V(q * Math.cos(a), u, q * Math.sin(a));
    const k = r * (0.82 + 0.28 * noise(d.x * 3 + c.x, d.y * 3, d.z * 3 + c.z));
    leaf(b, V(c.x + d.x * k, c.y + d.y * k * flat, c.z + d.z * k), d, (0.55 + rnd() * 0.5) * Math.min(1.5, 0.45 + r * 0.24),
      mix3(lo, hi, clamp(u * 0.5 + 0.42 + (rnd() - 0.5) * 0.4)), rnd);
  }
  if (blockers) blockers.push([c.x, c.y, c.z, r * 0.95]);
}
export const mix3Fn = (c, k) => () => [c[0] * k, c[1] * k, c[2] * k];

export const box = new T.BoxGeometry(1, 1, 1);
export function brick(b, rnd, x, y, z, sx, sy, sz, ry = 0, rz = 0, paint = stone) {
  const t = 0.78 + rnd() * 0.34, j = () => (rnd() - 0.5) * 0.07;
  b.add(box, (v, n) => paint(v, n).map((c) => c * t), { p: [x, y, z], r: [j(), ry + j(), rz + j()], s: [sx * 0.95, sy * 0.94, sz * 0.95] });
}

export function towerWall(b, rnd, r, h, broken, paint = stone, inside = 0x35322c) {
  const n = 11, rowH = 0.92;
  b.add(new T.CylinderGeometry(r * 0.9, r * 1.02, h - (broken ? 0.8 : 0), 12), inside, { p: [0, h / 2 - 1, 0] });
  for (let row = 0; row * rowH < h; row++) {
    const y = row * rowH - 0.8, k = r * (1 + 0.22 * Math.pow(Math.max(0, 1 - y / 3), 2));
    for (let i = 0; i < n; i++) {
      const a = ((i + (row % 2) * 0.5) / n) * 6.283;
      if (broken && y > h - 2.8 + Math.sin(a + 1) * 0.9) continue;
      brick(b, rnd, Math.cos(a) * k, y, Math.sin(a) * k, 0.5, rowH, (6.283 * k) / n, -a, 0, paint);
    }
  }
}
export function windowAt(b, a, y, r, light = 0xffb347) {
  const x = Math.cos(a) * r, z = Math.sin(a) * r, ry = Math.PI / 2 - a;
  b.add(box, 0x5f4c38, { p: [x, y, z], r: [0, ry, 0], s: [0.72, 1.3, 0.3] });
  b.add(box, light, { p: [x * 1.07, y, z * 1.07], r: [0, ry, 0], s: [0.42, 0.95, 0.3], glow: 1 });
}

export function stoneArch({ paint = stone, gem = 0x7ff0ff, decorate } = {}) {
  const b = new Builder(), rnd = seeded(30);
  for (const s of [-1, 1]) {
    for (let y = -0.8; y < 6.6; y += 1.02) {
      const odd = Math.round(y / 1.02) % 2;
      for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) brick(b, rnd, s * (3.15 + (i - 0.5) * 1.2 + odd * 0.08), y, (k - 0.5) * 0.95, 1.18, 1, 0.95, 0, 0, paint);
    }
  }
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * Math.PI;
    for (let q = 0; q < 2; q++) for (let k = 0; k < 2; k++) {
      brick(b, rnd, Math.cos(a) * (2.6 + q * 1.15), 6.4 + Math.sin(a) * (1.4 + q * 1.35), (k - 0.5) * 0.95, 1.15, 0.95, 0.95, 0, a, paint);
    }
  }
  b.add(new T.OctahedronGeometry(0.42), gem, { p: [0, 9.6, 0.4], s: [1, 1.5, 0.7], glow: 1 });
  if (decorate) decorate(b, rnd);
  return b.build();
}

export function birdBody({ body = 0x4a2d6e, head = 0x5b3a86, beak = 0xe8a53a, eye = 0xff5a3c, tail = 0x38215a } = {}) {
  const b = new Builder();
  b.add(new T.SphereGeometry(0.42, 14, 10), body, { s: [0.85, 0.8, 1.7] });
  b.add(new T.SphereGeometry(0.32, 12, 10), head, { p: [0, 0.22, 0.72] });
  b.add(new T.ConeGeometry(0.14, 0.55, 8), beak, { p: [0, 0.16, 1.16], r: [Math.PI / 2, 0, 0] });
  for (const s of [-1, 1]) b.add(new T.SphereGeometry(0.1, 8, 6), eye, { p: [s * 0.18, 0.3, 0.95], glow: 1 });
  for (const s of [-1, 0, 1]) b.add(new T.ConeGeometry(0.17, 0.9, 5), tail, { p: [s * 0.16, 0, -0.95], r: [-Math.PI / 2, 0, s * 0.3], s: [1, 1, 0.3] });
  return b.build();
}
export function birdWing([inner, outer] = [0x5b3a86, 0xb07cf0]) {
  const b = new Builder();
  const s = new T.Shape();
  s.moveTo(0, 0.45); s.lineTo(0.75, 0.6); s.lineTo(1.5, 0.15); s.lineTo(1.25, -0.2); s.lineTo(1.05, -0.05); s.lineTo(0.85, -0.45); s.lineTo(0.65, -0.2); s.lineTo(0.4, -0.55); s.lineTo(0, -0.4);
  b.add(new T.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }).rotateX(-Math.PI / 2), (v) => mix3(col(inner), col(outer), clamp(v.x / 1.5)));
  return b.build();
}

// ---------- things to collect, and the portal ----------
export function makeCoin() {
  const b = new Builder();
  b.add(new T.CylinderGeometry(0.44, 0.44, 0.1, 18).rotateX(Math.PI / 2), 0xf59a0c, { glow: 0.14 });
  b.add(new T.TorusGeometry(0.43, 0.075, 6, 20), 0xffbe38, { glow: 0.14 });
  for (const s of [-1, 1]) b.add(new T.OctahedronGeometry(0.2), 0xffe9a0, { p: [0, 0, s * 0.05], s: [1, 1.2, 0.35], glow: 0.35 });
  return b.build();
}
// Runes: each has its own shape inside two golden rings.
export const RUNE_GLOW = { shield: [0.15, 0.55, 1], magnet: [1, 0.15, 0.2], turbo: [1, 0.5, 0.08], double: [0.3, 1, 0.35] };
export function makeRune(kind) {
  const b = new Builder();
  if (kind === 'shield') {
    b.add(new T.OctahedronGeometry(0.5), 0x46b4ff, { s: [1, 1.4, 1], glow: 0.45 });
    b.add(new T.OctahedronGeometry(0.26), 0xe8fbff, { s: [1, 1.4, 1], glow: 0.9 });
  }
  if (kind === 'magnet') {
    b.add(new T.TorusGeometry(0.4, 0.15, 8, 16, Math.PI), 0xe8283a, { p: [0, -0.05, 0], r: [0, 0, Math.PI], glow: 0.35 });
    for (const s of [-1, 1]) {
      b.add(new T.CylinderGeometry(0.15, 0.15, 0.32, 10), 0xe8283a, { p: [s * 0.4, 0.1, 0], glow: 0.35 });
      b.add(new T.CylinderGeometry(0.155, 0.155, 0.22, 10), 0xffffff, { p: [s * 0.4, 0.37, 0], glow: 0.5 });
    }
  }
  if (kind === 'turbo') for (const y of [-0.32, 0.18]) b.add(new T.ConeGeometry(0.5, 0.62, 4), 0xff9a1f, { p: [0, y, 0], s: [1, 1, 0.45], glow: 0.6 });
  if (kind === 'double') {
    const s = new T.Shape();
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283 + Math.PI / 2, r = i % 2 ? 0.27 : 0.62; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    b.add(new T.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.06, bevelSegments: 2 }).translate(0, 0, -0.07), 0x58e060, { glow: 0.45 });
  }
  for (const r of [[1.2, 0.3, 0], [1.9, -0.4, 0]]) b.add(new T.TorusGeometry(0.95, 0.05, 6, 32), 0xffd36a, { r, glow: 0.7 });
  return b.build();
}
export const PORTAL_R = 6.6;
export function makePortal() {
  const b = new Builder(), rnd = seeded(44), R = PORTAL_R;
  const pale = (v, n) => mix3(stone(v, n), [0.55, 0.45, 0.78], 0.45);
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * 6.283, t = 0.8 + rnd() * 0.3;
    b.add(box, (v, n) => pale(v, n).map((c) => c * t), { p: [Math.cos(a) * R, Math.sin(a) * R, 0], r: [0, 0, a], s: [1.5, 1.15, 1.7] });
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283 + 0.39;
    b.add(box, pale, { p: [Math.cos(a) * (R + 0.5), Math.sin(a) * (R + 0.5), 0.2], r: [0, 0, a], s: [2.3, 1.6, 2.2] });
    b.add(new T.OctahedronGeometry(0.5), 0x8ff8ff, { p: [Math.cos(a) * (R + 0.5), Math.sin(a) * (R + 0.5), 1.4], s: [1, 1.3, 0.7], glow: 1 });
  }
  return b.build();
}
