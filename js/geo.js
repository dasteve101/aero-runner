// Tools for making painted 3D shapes in code.
import * as T from '../vendor/three.min.js';

export const V = (x, y, z) => new T.Vector3(x, y, z);
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export function seeded(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hash = (x, y, z) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export function noise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  const f = (t) => t * t * (3 - 2 * t);
  const u = f(x - X), v = f(y - Y), w = f(z - Z);
  let r = 0;
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) {
    r += hash(X + i, Y + j, Z + k) * (i ? u : 1 - u) * (j ? v : 1 - v) * (k ? w : 1 - w);
  }
  return r;
}
export const fbm = (x, y, z) => noise(x, y, z) * 0.55 + noise(x * 2.1, y * 2.1, z * 2.1) * 0.28 + noise(x * 4.3, y * 4.3, z * 4.3) * 0.17;

const cache = new Map();
export const col = (hex) => {
  if (!cache.has(hex)) cache.set(hex, [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255]);
  return cache.get(hex);
};
export const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// Collects many shapes into one mesh, so a whole forest is drawn in a single go.
export class Builder {
  constructor() {
    this.p = []; this.n = []; this.c = []; this.a = []; this.i = [];
    this.stack = [new T.Matrix4()];
  }
  get matrix() {
    return this.stack[this.stack.length - 1];
  }
  // Everything added inside fn is moved by this position, rotation and scale.
  at({ p = [0, 0, 0], r = [0, 0, 0], s = 1 }, fn) {
    const sc = Array.isArray(s) ? V(...s) : V(s, s, s);
    const m = new T.Matrix4().compose(V(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), sc);
    this.stack.push(this.matrix.clone().multiply(m));
    fn();
    this.stack.pop();
  }
  // colour: a hex number, or a function (position, normal) => [r, g, b] or [r, g, b, glow]
  add(g, colour, { p = [0, 0, 0], r = [0, 0, 0], s = 1, glow = 0 } = {}) {
    this.at({ p, r, s }, () => {
      const m = this.matrix, nm = new T.Matrix4().copy(m).invert().transpose();
      const P = g.attributes.position, N = g.attributes.normal, base = this.p.length / 3;
      const flip = m.determinant() < 0;
      const v = V(), n = V();
      for (let k = 0; k < P.count; k++) {
        v.fromBufferAttribute(P, k).applyMatrix4(m);
        n.fromBufferAttribute(N, k).transformDirection(nm);
        const c = typeof colour === 'function' ? colour(v, n) : col(colour);
        this.vertex(v, n, c, c.length > 3 ? c[3] : glow);
      }
      const idx = g.index;
      const count = idx ? idx.count : P.count;
      for (let k = 0; k < count; k += 3) {
        const q = [0, 1, 2].map((o) => base + (idx ? idx.getX(k + o) : k + o));
        if (flip) q.reverse();
        this.i.push(q[0], q[1], q[2]);
      }
    });
    return this;
  }
  vertex(v, n, c, glow = 0) {
    this.p.push(v.x, v.y, v.z);
    this.n.push(n.x, n.y, n.z);
    this.c.push(c[0], c[1], c[2]);
    this.a.push(1, glow);
  }
  // Paints soft shadows: "blockers" are balls that stand between a point and the sun.
  shade(blockers, sun, strength = 0.85) {
    const { p, a } = this;
    for (let k = 0; k < p.length / 3; k++) {
      const x = p[k * 3], y = p[k * 3 + 1], z = p[k * 3 + 2];
      let lit = 1;
      for (const b of blockers) {
        const dx = b[0] - x, dy = b[1] - y, dz = b[2] - z;
        const t = dx * sun.x + dy * sun.y + dz * sun.z;
        if (t <= 0) continue;
        const d2 = dx * dx + dy * dy + dz * dz - t * t;
        const r = b[3];
        if (d2 >= r * r * 1.2) continue;
        lit *= 1 - strength * smooth(r * 1.09, r * 0.6, Math.sqrt(d2)) * clamp(t / (r * 0.6));
        if (lit < 0.05) break;
      }
      a[k * 2] = lit;
    }
    return this;
  }
  build() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.BufferAttribute(new Int8Array(this.n.map((v) => Math.round(clamp(v, -1, 1) * 127))), 3, true));
    g.setAttribute('color', new T.BufferAttribute(new Uint8Array(this.c.map((v) => Math.round(clamp(v) * 255))), 3, true));
    g.setAttribute('aux', new T.BufferAttribute(new Uint8Array(this.a.map((v) => Math.round(clamp(v) * 255))), 2, true));
    g.setIndex(this.i);
    return g;
  }
}

// A bendy tube that gets thinner, for trunks, roots, branches and vines.
export function limb(points, radius, { seg = 14, sides = 9, flute = 0.25 } = {}) {
  const curve = new T.CatmullRomCurve3(points);
  const fr = curve.computeFrenetFrames(seg);
  const P = [], I = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, c = curve.getPointAt(t), r = radius(t);
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const k = r * (1 + flute * Math.sin(a * 3 + t * 5) * 0.5 + flute * (noise(ca * 2 + c.x, c.y * 0.5, sa * 2 + c.z) - 0.5));
      const v = c.clone().addScaledVector(fr.normals[i], ca * k).addScaledVector(fr.binormals[i], sa * k);
      P.push(v.x, v.y, v.z);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < sides; j++) {
    const a = i * (sides + 1) + j, b = a + sides + 1;
    I.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}

// A lumpy rock.
export function lump(r, detail, seed, rough = 0.6) {
  const g = new T.IcosahedronGeometry(r, detail);
  const p = g.attributes.position;
  for (let k = 0; k < p.count; k++) {
    const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
    const q = 1 - rough / 2 + rough * noise((x / r) * 1.4 + seed, (y / r) * 1.4, (z / r) * 1.4);
    p.setXYZ(k, x * q, y * q, z * q);
  }
  g.computeVertexNormals();
  // Mostly round shading with a hint of flat sides, like a painted boulder.
  const n = g.attributes.normal, v = V();
  for (let k = 0; k < p.count; k++) {
    v.fromBufferAttribute(p, k).normalize().multiplyScalar(1.6);
    v.set(v.x + n.getX(k), v.y + n.getY(k), v.z + n.getZ(k)).normalize();
    n.setXYZ(k, v.x, v.y, v.z);
  }
  return g;
}
