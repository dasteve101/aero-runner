// The Blackbird-style jet. Its nose points away from you, towards -z.
import * as T from '../vendor/three.min.js';
import { Builder, V, col, mix3, noise } from './geo.js';
import { flame, painted, shieldBubble } from './shaders.js';

// Every jet you can own. perks are explained at the top of Sim in sim.js.
export const JETS = [
  { id: 'blackbird', name: 'Blackbird', cost: 0, power: 'Fast, dark and mysterious.', perks: {},
    skin: 0x23262f, dark: 0x101218, trim: 0xe0a02e, rune: 0x35c8ff, glass: 0x2590c8 },
  { id: 'wood', name: 'Wooden Jet', cost: 1000, power: 'Does double barrel rolls!', perks: {},
    skin: 0x9a5f2c, dark: 0x4a2a14, trim: 0xe0a83a, rune: 0xffd27a, glass: 0x7fc8d8, fire: [[1, 0.4, 0.08], [1, 0.85, 0.5]], trail: [0.95, 0.65, 0.3], extra: 'wood' },
  { id: 'air', name: 'Air Jet', cost: 2000, power: 'Steers faster.', perks: { glide: 22 },
    skin: 0xe4edf2, dark: 0x8fa3b0, trim: 0x9fd8ea, rune: 0xa8f4ff, glass: 0x5ab8d8, fire: [[0.35, 0.6, 0.7], [0.9, 1, 1]], trail: [0.6, 0.85, 0.9], extra: 'fins' },
  { id: 'water', name: 'Water Jet', cost: 5000, power: 'The magnet lasts longer.', perks: { longer: 'magnet' },
    skin: 0x1552a8, dark: 0x0c2c66, trim: 0x4fe0d8, rune: 0x5ff5ff, glass: 0x7fe8ff, fire: [[0.02, 0.35, 0.8], [0.3, 1, 0.95]], trail: [0.1, 0.65, 0.9], extra: 'fins' },
  { id: 'ice', name: 'Ice Jet', cost: 10000, power: 'Turbo lasts longer.', perks: { longer: 'turbo' },
    skin: 0x3a8fd6, dark: 0x1f5a9c, trim: 0xffffff, rune: 0xd8fbff, glass: 0x2f7fd0, fire: [[0.2, 0.5, 1], [0.85, 1, 1]], trail: [0.7, 0.9, 1], extra: 'crystals' },
  { id: 'fire', name: 'Fire Jet', cost: 20000, power: 'Double score lasts longer.', perks: { longer: 'double' },
    skin: 0xb8261a, dark: 0x4a1210, trim: 0xffb02e, rune: 0xff8a2a, glass: 0xffc04a, fire: [[1, 0.2, 0.02], [1, 0.75, 0.2]], trail: [1, 0.4, 0.06], extra: 'spikes' },
  { id: 'lightning', name: 'Lightning Jet', cost: 40000, power: 'Coins are worth double.', perks: { coin: 2 },
    skin: 0x4a1f8a, dark: 0x22104a, trim: 0xffe23a, rune: 0xfff27a, glass: 0xffe85a, fire: [[0.5, 0.15, 1], [1, 0.95, 0.4]], trail: [1, 0.9, 0.3], extra: 'bolts' },
  { id: 'dragon', name: 'Dragon Jet', cost: 100000, power: 'Starts with a shield.', perks: { shield: true },
    skin: 0x1f6b3a, dark: 0x5a1420, trim: 0xf0c040, rune: 0xff5a2a, glass: 0xffd040, fire: [[1, 0.16, 0.02], [0.75, 1, 0.25]], trail: [1, 0.5, 0.1], extra: 'dragon' },
];

const extrude = (shape, depth, bevel) =>
  new T.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 8 });
const lathe = (pts, sides = 20) => {
  const g = new T.LatheGeometry(new T.SplineCurve(pts.map((a) => new T.Vector2(...a))).getPoints(26).map((v) => v.setX(Math.max(0, v.x))), sides);
  return g.rotateX(Math.PI / 2);
};

export function makeJet(look = JETS[0]) {
  const b = new Builder();
  const line = (pts, r, c, glow = 0) =>
    b.add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'catmullrom', 0.05), 12, r, 6), c, { glow });

  const dragon = look.extra === 'dragon';
  // The dragon jet is covered in scales.
  // The wooden jet is made of planks, each with its own shade and grain.
  const planks = (v) => {
    const plank = Math.floor(v.x * 3.4 + 50), edge = Math.abs(((v.x * 3.4 + 50) % 1) - 0.5);
    const grain = noise(v.x * 9, v.y * 6, v.z * 0.9) * 0.55 + noise(plank * 5.3, Math.floor(v.z * 0.45 + plank * 0.37), 2) * 0.45;
    return mix3(col(0x5e3216), col(0xd0924c), Math.min(1, grain * 1.15)).map((c) => c * (edge > 0.42 ? 0.55 : 1));
  };
  const skin = look.extra === 'wood' ? planks : !dragon ? look.skin : (v) => {
    const row = Math.floor(v.z * 2.6), k = Math.abs(((v.x * 2.6 + (row % 2) * 0.5) % 1 + 1) % 1 - 0.5);
    return mix3(col(0x0f4a2a), col(0x5fc45a), Math.min(1, k * 1.3 + noise(v.x * 2, v.y, v.z * 2) * 0.4));
  };

  // Flat body and wings in one piece
  const half = dragon
    ? [[0, -5.9], [0.3, -5], [0.7, -3.6], [0.8, -2], [1, -0.9], [3.1, 0.3], [4.1, 2.4], [3.3, 1.9], [2.7, 3.1], [1.9, 2.3], [1.2, 3.5], [0.5, 2.9], [0, 4.2]]
    : [[0, -5.9], [0.3, -5], [0.62, -3.6], [0.82, -2], [0.95, -0.7], [3.35, 2.05], [3.4, 2.6], [2.2, 3.05], [0.6, 3.1], [0, 3.4]];
  const s = new T.Shape();
  half.forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
  [...half].reverse().slice(1, -1).forEach((p) => s.lineTo(-p[0], p[1]));
  b.add(extrude(s, 0.06, 0.08).rotateX(Math.PI / 2), skin, { p: [0, 0.03, 0] });
  b.add(lathe([[0, -6.5], [0.14, -5.9], [0.34, -4.8], [0.5, -3.3], [0.56, -1.4], [0.54, 0.6], [0.42, 2.2], [0.2, 3.4], [0, 4]]), skin, { p: [0, 0.12, 0], s: [1, 0.9, 1] });
  b.add(new T.CapsuleGeometry(0.09, 4.2, 4, 8), look.dark, { p: [0, 0.56, -0.2], r: [Math.PI / 2, 0, 0] });
  b.add(new T.SphereGeometry(0.3, 16, 10), look.glass, { p: [0, 0.48, -3.7], s: [0.95, 0.85, 3], glow: 0.45 });

  for (const q of [-1, 1]) {
    line([[q * 0.97, 0.06, -0.75], [q * 2.2, 0.06, 0.68], [q * 3.42, 0.06, 2.03]], 0.06, look.rune, 0.75);
    line([[q * 0.33, 0.06, -5], [q * 0.68, 0.06, -3.6], [q * 0.89, 0.06, -2], [q, 0.06, -0.75]], 0.045, look.rune, 0.6);
    line([[q * 3.47, 0.05, 2.05], [q * 3.5, 0.05, 2.6]], 0.09, look.trim, 0.12);
    line([[q * 3.4, 0.05, 2.7], [q * 2.25, 0.05, 3.13]], 0.06, look.trim, 0.12);
    line([[q * 2.45, 0.13, 1.7], [q * 2.68, 0.13, 2.1], [q * 2.95, 0.13, 2]], 0.045, look.rune, 0.75);
    b.at({ p: [q * 1.75, 0.12, 0] }, () => {
      b.add(lathe([[0.36, -0.7], [0.45, -0.2], [0.52, 0.8], [0.52, 2], [0.46, 2.9], [0.4, 3.45]]), skin);
      b.add(lathe([[0, -1.5], [0.12, -1.05], [0.26, -0.55], [0.24, 0], [0, 0.3]], 12), look.dark);
      for (const [z, r] of [[-0.62, 0.39], [1.2, 0.535], [2.75, 0.485]]) b.add(new T.TorusGeometry(r, 0.045, 6, 22), look.trim, { p: [0, 0, z], glow: 0.12 });
      b.add(new T.TorusGeometry(0.4, 0.07, 6, 22), look.dark, { p: [0, 0, 3.45] });
      b.add(new T.CircleGeometry(0.38, 18), 0x9beeff, { p: [0, 0, 3.4], glow: 1 });
      const f = new T.Shape();
      f.moveTo(1.2, 0); f.lineTo(2.3, 1.45); f.lineTo(3, 1.5); f.lineTo(3.2, 0);
      b.at({ p: [0, 0.42, 0], r: [0, 0, q * 0.26] }, () => {
        b.add(extrude(f, 0.05, 0.035).rotateY(-Math.PI / 2), skin, { p: [0.03, 0, 0] });
        line([[0, 0.02, 1.16], [0, 1.47, 2.27]], 0.05, look.rune, 0.75);
        line([[0, 1.52, 2.32], [0, 1.55, 3]], 0.06, look.trim, 0.12);
      });
    });
  }

  addExtras(b, look);

  const group = new T.Group();
  const body = new T.Mesh(b.build(), painted({ brush: 0.28, scale: 0.3, rim: 0.75 }));
  body.scale.setScalar(0.37);
  body.position.z = 0.35;
  group.add(body);

  const fire = look.fire ? flame(...look.fire) : flame();
  for (const q of [-1, 1]) {
    for (const [r, len] of [[0.4, 5.4], [0.22, 3.4]]) {
      const g = new T.ConeGeometry(r, len, 16, 6, true).rotateX(Math.PI / 2);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
      const m = new T.Mesh(g, fire);
      m.position.set(q * 1.75, 0.12, 3.45 + len / 2);
      m.renderOrder = 4;
      body.add(m);
    }
  }
  const bubble = new T.Mesh(new T.SphereGeometry(1.6, 28, 18), shieldBubble());
  bubble.scale.set(1, 0.72, 1.25);
  bubble.renderOrder = 6;
  bubble.visible = false;
  group.add(bubble);
  return { group, body, fire, bubble };
}

// The parts that make each jet special.
function addExtras(b, look) {
  const cone = (r, h, p, r3, c, glow = 0, sides = 6) => b.add(new T.ConeGeometry(r, h, sides), c, { p, r: r3, glow });
  for (const q of [-1, 1]) {
    if (look.extra === 'fins') {
      for (let i = 0; i < 3; i++) b.add(new T.TorusGeometry(0.75 - i * 0.14, 0.05, 5, 18, 2.2), look.rune, { p: [q * (1.75 + i * 0.1), 0.15, 0.4 + i * 1], r: [0, 0, 0.5], glow: 0.7 });
      cone(0.16, 1.6, [q * 3.45, 0.05, 1.4], [-Math.PI / 2, 0, 0], look.trim, 0.3);
      b.add(new T.CapsuleGeometry(0.07, 1.5, 4, 8), look.trim, { p: [q * 0.75, 0.05, -3.9], r: [Math.PI / 2, 0, q * 0.9], glow: 0.2 });
    }
    if (look.extra === 'crystals') {
      for (let i = 0; i < 5; i++) b.add(new T.OctahedronGeometry(0.34 - i * 0.03), i % 2 ? 0xffffff : 0x7fdcff, { p: [q * (1.2 + i * 0.52), 0.18, -0.35 + i * 0.6], r: [-0.9, 0, q * -0.4], s: [0.5, 2, 0.5], glow: 0.4 });
      b.add(new T.OctahedronGeometry(0.5), 0xbff2ff, { p: [q * 3.5, 0.05, 2.1], r: [0.2, 0, q * -1.3], s: [0.5, 2, 0.6], glow: 0.4 });
    }
    if (look.extra === 'spikes') {
      for (let i = 0; i < 4; i++) cone(0.17, 1.15 - i * 0.12, [q * (1.35 + i * 0.6), 0.1, 3.3 - i * 0.12], [Math.PI / 2, 0, q * 0.12], i % 2 ? look.trim : look.rune, 0.6);
      for (let i = 0; i < 3; i++) cone(0.12, 0.8, [q * 0.3, 0.55, -1.6 + i * 1.2], [0.9, 0, q * -0.5], look.trim, 0.4);
    }
    if (look.extra === 'bolts') {
      const pts = [[0.9, 0.16, 2.6], [1.5, 0.18, 1.4], [1.25, 0.18, 1.3], [2.4, 0.18, 0.95], [2.15, 0.18, 1.35], [3.3, 0.16, 2.2]];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = V(q * pts[i][0], pts[i][1], pts[i][2]), c = V(q * pts[i + 1][0], pts[i + 1][1], pts[i + 1][2]);
        b.add(new T.TubeGeometry(new T.CatmullRomCurve3([a, c]), 1, 0.075, 5), look.trim, { glow: 1 });
      }
      cone(0.1, 1.5, [q * 3.45, 0.05, 1.2], [-Math.PI / 2, 0, 0], look.trim, 0.8);
      b.add(new T.SphereGeometry(0.17, 8, 6), 0xffffff, { p: [q * 3.45, 0.05, 0.45], glow: 1 });
    }
    if (look.extra === 'dragon') {
      cone(0.17, 1.7, [q * 0.42, 0.75, -3.1], [1.05, 0, q * -0.25], 0xf4e2b0, 0.05);
      cone(0.1, 0.8, [q * 0.5, 0.4, -3.9], [1.2, 0, q * -0.5], 0xf4e2b0, 0.05);
      b.add(new T.SphereGeometry(0.13, 8, 6), 0xffe03a, { p: [q * 0.36, 0.42, -4.8], glow: 1 });
      cone(0.13, 0.9, [q * 4.05, 0.06, 1.9], [-Math.PI / 2, 0, q * -0.4], 0xf4e2b0, 0.05);
      for (const [x0, z0, x1, z1] of [[1, -0.8, 3.2, 1.9], [1, -0.8, 2.6, 3], [1, -0.8, 1.2, 3.4]]) b.add(new T.TubeGeometry(new T.CatmullRomCurve3([V(q * x0, 0.13, z0), V(q * (x0 + x1) * 0.5, 0.24, (z0 + z1) * 0.5), V(q * x1, 0.1, z1)]), 8, 0.08, 6), look.dark);
    }
  }
  if (look.extra === 'wood') {
    // Brass bands around the body, and rivets along the wings
    for (const [z, r] of [[-4.2, 0.42], [-2.6, 0.55], [-0.8, 0.59], [1, 0.55]]) b.add(new T.TorusGeometry(r, 0.05, 6, 24), look.trim, { p: [0, 0.12, z], s: [1, 0.92, 1], glow: 0.1 });
    for (const q of [-1, 1]) for (let i = 0; i < 6; i++) b.add(new T.SphereGeometry(0.075, 7, 5), look.trim, { p: [q * (1.05 + i * 0.42), 0.14, -0.2 + i * 0.5], glow: 0.15 });
  }
  if (look.extra === 'dragon') for (let i = 0; i < 7; i++) cone(0.2 - i * 0.012, 0.75 - i * 0.05, [0, 0.82 - i * 0.035, -2.2 + i * 0.85], [0.5, 0, 0], look.trim, 0.15, 4);
}
