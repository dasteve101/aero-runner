// The Blackbird-style jet. Its nose points away from you, towards -z.
import * as T from '../vendor/three.min.js';
import { Builder, V } from './geo.js';
import { flame, painted, shieldBubble } from './shaders.js';

const BLACKBIRD = { skin: 0x23262f, dark: 0x101218, trim: 0xe0a02e, rune: 0x35c8ff, glass: 0x2590c8 };

const extrude = (shape, depth, bevel) =>
  new T.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 8 });
const lathe = (pts, sides = 20) => {
  const g = new T.LatheGeometry(new T.SplineCurve(pts.map((a) => new T.Vector2(...a))).getPoints(26).map((v) => v.setX(Math.max(0, v.x))), sides);
  return g.rotateX(Math.PI / 2);
};

export function makeJet(look = BLACKBIRD) {
  const b = new Builder();
  const line = (pts, r, c, glow = 0) =>
    b.add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'catmullrom', 0.05), 12, r, 6), c, { glow });

  // Flat body and wings in one piece
  const half = [[0, -5.9], [0.3, -5], [0.62, -3.6], [0.82, -2], [0.95, -0.7], [3.35, 2.05], [3.4, 2.6], [2.2, 3.05], [0.6, 3.1], [0, 3.4]];
  const s = new T.Shape();
  half.forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
  [...half].reverse().slice(1, -1).forEach((p) => s.lineTo(-p[0], p[1]));
  b.add(extrude(s, 0.06, 0.08).rotateX(Math.PI / 2), look.skin, { p: [0, 0.03, 0] });
  b.add(lathe([[0, -6.5], [0.14, -5.9], [0.34, -4.8], [0.5, -3.3], [0.56, -1.4], [0.54, 0.6], [0.42, 2.2], [0.2, 3.4], [0, 4]]), look.skin, { p: [0, 0.12, 0], s: [1, 0.9, 1] });
  b.add(new T.CapsuleGeometry(0.09, 4.2, 4, 8), look.dark, { p: [0, 0.56, -0.2], r: [Math.PI / 2, 0, 0] });
  b.add(new T.SphereGeometry(0.3, 16, 10), look.glass, { p: [0, 0.48, -3.7], s: [0.95, 0.85, 3], glow: 0.45 });

  for (const q of [-1, 1]) {
    line([[q * 0.97, 0.06, -0.75], [q * 2.2, 0.06, 0.68], [q * 3.42, 0.06, 2.03]], 0.06, look.rune, 0.75);
    line([[q * 0.33, 0.06, -5], [q * 0.68, 0.06, -3.6], [q * 0.89, 0.06, -2], [q, 0.06, -0.75]], 0.045, look.rune, 0.6);
    line([[q * 3.47, 0.05, 2.05], [q * 3.5, 0.05, 2.6]], 0.09, look.trim, 0.12);
    line([[q * 3.4, 0.05, 2.7], [q * 2.25, 0.05, 3.13]], 0.06, look.trim, 0.12);
    line([[q * 2.45, 0.13, 1.7], [q * 2.68, 0.13, 2.1], [q * 2.95, 0.13, 2]], 0.045, look.rune, 0.75);
    b.at({ p: [q * 1.75, 0.12, 0] }, () => {
      b.add(lathe([[0.36, -0.7], [0.45, -0.2], [0.52, 0.8], [0.52, 2], [0.46, 2.9], [0.4, 3.45]]), look.skin);
      b.add(lathe([[0, -1.5], [0.12, -1.05], [0.26, -0.55], [0.24, 0], [0, 0.3]], 12), look.dark);
      for (const [z, r] of [[-0.62, 0.39], [1.2, 0.535], [2.75, 0.485]]) b.add(new T.TorusGeometry(r, 0.045, 6, 22), look.trim, { p: [0, 0, z], glow: 0.12 });
      b.add(new T.TorusGeometry(0.4, 0.07, 6, 22), look.dark, { p: [0, 0, 3.45] });
      b.add(new T.CircleGeometry(0.38, 18), 0x9beeff, { p: [0, 0, 3.4], glow: 1 });
      const f = new T.Shape();
      f.moveTo(1.2, 0); f.lineTo(2.3, 1.45); f.lineTo(3, 1.5); f.lineTo(3.2, 0);
      b.at({ p: [0, 0.42, 0], r: [0, 0, q * 0.26] }, () => {
        b.add(extrude(f, 0.05, 0.035).rotateY(-Math.PI / 2), look.skin, { p: [0.03, 0, 0] });
        line([[0, 0.02, 1.16], [0, 1.47, 2.27]], 0.05, look.rune, 0.75);
        line([[0, 1.52, 2.32], [0, 1.55, 3]], 0.06, look.trim, 0.12);
      });
    });
  }

  const group = new T.Group();
  const body = new T.Mesh(b.build(), painted({ brush: 0.28, scale: 0.3, rim: 0.75 }));
  body.scale.setScalar(0.37);
  body.position.z = 0.35;
  group.add(body);

  const fire = flame();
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
