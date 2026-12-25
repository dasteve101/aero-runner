// Materials. One painted material covers almost everything, which keeps phones fast.
import * as T from '../vendor/three.min.js';
import { fbm, noise } from './geo.js';

export const SUN = new T.Vector3(-0.52, 0.74, 0.42).normalize();

// A repeating paint-stroke texture.
function brushTexture() {
  const S = 128, d = new Uint8Array(S * S * 4);
  const wrap = (f, x, y) => {
    const u = x / S, v = y / S;
    const at = (a, b) => f(a * 7, b * 7);
    return (at(u, v) * (1 - u) + at(u - 1, v) * u) * (1 - v) + (at(u, v - 1) * (1 - u) + at(u - 1, v - 1) * u) * v;
  };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const swirl = (a, b) => fbm(a + noise(a, b, 5) * 1.6 + 20, b * 0.7 + 20, 1);
    const flat = (a, b) => fbm(a * 1.5 + 40, b * 1.5 + 40, 7);
    const k = (y * S + x) * 4;
    d[k] = 255 * Math.min(1, Math.max(0, (wrap(swirl, x, y) - 0.5) * 2.6 + 0.5));
    d[k + 1] = 255 * Math.min(1, Math.max(0, (wrap(flat, x, y) - 0.5) * 2.4 + 0.5));
    d[k + 3] = 255;
  }
  const t = new T.DataTexture(d, S, S, T.RGBAFormat);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

// Shared by every material, so changing one value changes the whole world.
export const U = {
  uTime: { value: 0 },
  uScroll: { value: 0 },
  uBend: { value: new T.Vector2(0, 0.00055) },
  uBrush: { value: brushTexture() },
  uSun: { value: SUN },
  uSunCol: { value: new T.Vector3(2.35, 1.72, 0.9) },
  uSky: { value: new T.Vector3(0.25, 0.42, 0.54) },
  uGround: { value: new T.Vector3(0.06, 0.11, 0.1) },
  uFog: { value: new T.Vector3(0.075, 0.25, 0.27) },
  uFogD: { value: 0.0112 },
  uRim: { value: new T.Vector3(0.35, 0.8, 1) },
};
// Colours that only the sky and the river use
const v3 = () => ({ value: new T.Vector3() });
const SKY = { uLow: v3(), uMid: v3(), uHigh: v3(), uCloud: v3(), uGlow: v3(), uHills: v3(), uFx: { value: new T.Vector4() } };
const FLOOR = { uDark: v3(), uLight: v3(), uFoam: v3(), uFlow: { value: 1 }, uEdge: { value: 0 }, uFade: { value: 0 } };

// Repaints everything in the colours of a world.
export function setPalette(p) {
  U.uSunCol.value.set(...p.sun); U.uSky.value.set(...p.sky); U.uGround.value.set(...p.ground);
  U.uFog.value.set(...p.fog); U.uFogD.value = p.fogD; U.uRim.value.set(...p.rim);
  SKY.uLow.value.set(...p.low); SKY.uMid.value.set(...p.mid); SKY.uHigh.value.set(...p.high);
  SKY.uCloud.value.set(...p.cloud); SKY.uGlow.value.set(...p.glow); SKY.uHills.value.set(...p.hills); SKY.uFx.value.set(...p.fx);
  const f = p.floor;
  FLOOR.uDark.value.set(...f.dark); FLOOR.uLight.value.set(...f.light); FLOOR.uFoam.value.set(...f.foam);
  FLOOR.uFlow.value = f.flow; FLOOR.uEdge.value = f.edge; FLOOR.uFade.value = f.fade ? 1 : 0;
}

const COMMON = `
uniform float uTime, uScroll, uFogD; uniform vec2 uBend; uniform sampler2D uBrush;
uniform vec3 uSun, uSunCol, uSky, uGround, uFog, uRim;`;
const BEND = `
vec4 bend(vec4 m){ float z = min(0., m.z + 12.); m.x += z*z*uBend.x; m.y -= z*z*uBend.y; return m; }`;
const TONE = `
vec3 tone(vec3 c){ c = (c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c = pow(clamp(c,0.,1.), vec3(.4545));
  float l = dot(c, vec3(.3,.59,.11)); c = mix(vec3(l), c, 1.18); c = clamp(c,0.,1.); return mix(c, c*c*(3.-2.*c), .45); }
float fogAt(float d){ d *= uFogD; return 1. - exp(-d*d); }`;

export function painted({ brush = 0.5, scale = 0.22, rim = 0.5, extra = {}, fadeNear = false } = {}) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { ...U, uP: { value: new T.Vector3(brush, scale, rim) }, uFlash: { value: 0 }, ...extra },
    vertexShader: `${COMMON}${BEND}
      attribute vec3 color; attribute vec2 aux;
      varying vec3 vC, vN, vV, vP; varying vec2 vA; varying float vD;
      void main(){
        vec4 p = vec4(position,1.); vec3 n = normal;
        #ifdef USE_INSTANCING
        p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
        #endif
        vP = position; vC = pow(color, vec3(2.2)); vA = aux;
        vec4 w = modelMatrix * p; vN = normalize(mat3(modelMatrix) * n); vV = cameraPosition - w.xyz;
        vec4 m = viewMatrix * w; vD = length(m.xyz); gl_Position = projectionMatrix * bend(m);
      }`,
    fragmentShader: `${COMMON}${TONE}
      uniform vec3 uP; uniform float uFlash;
      varying vec3 vC, vN, vV, vP; varying vec2 vA; varying float vD;
      void main(){
        ${fadeNear ? `// Things you have already passed melt away, so they never hide the jet.
        float see = smoothstep(6., 9.8, vD);
        if (see < fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584))))) discard;` : ''}
        vec3 n = normalize(vN);
        vec2 uv = abs(n.y) > .7 ? vP.xz : vec2(vP.x + vP.z, vP.y * .7);
        float b = texture2D(uBrush, uv * uP.y).r;
        vec3 al = vC * mix(1. - uP.x, 1. + uP.x, b);
        al = mix(al, al * vec3(.72,.86,1.25), (1. - b) * uP.x);
        vec3 light = mix(uGround, uSky, n.y * .5 + .5) + uSunCol * max(dot(n, uSun), 0.) * vA.x;
        vec3 c = al * light + vC * vA.y * 2.2;
        float f = 1. - abs(dot(n, normalize(vV)));
        c += uRim * f * f * f * uP.z * (.25 + .5 * max(n.y, 0.)) * .6;
        c = mix(c, uFog, fogAt(vD));
        c = mix(c, vec3(1.4), uFlash);
        gl_FragColor = vec4(tone(c), 1.);
      }`,
  });
}

export function water() {
  return new T.ShaderMaterial({
    transparent: true, uniforms: { ...U, ...FLOOR, uJet: { value: new T.Vector3() } },
    vertexShader: `${COMMON}${BEND} varying vec3 vW; varying float vD;
      void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; vec4 m = viewMatrix * w; vD = length(m.xyz); gl_Position = projectionMatrix * bend(m); }`,
    fragmentShader: `${COMMON}${TONE} varying vec3 vW; varying float vD; uniform vec3 uJet, uDark, uLight, uFoam; uniform float uFlow, uEdge, uFade;
      void main(){
        vec2 p = vec2(vW.x, vW.z - uScroll);
        float a = texture2D(uBrush, p * vec2(.075,.028) + vec2(0., -uTime*.05*uFlow)).r;
        float n = texture2D(uBrush, p * vec2(.05,.022) + a * .16 + vec2(.3, -uTime*.09*uFlow)).r;
        vec3 c = mix(uDark, uLight, n);
        float s = smoothstep(.60,.68,n) * smoothstep(.84,.72,n);
        c += uFoam * s * .42;
        float edge = smoothstep(3.6, 5.4, abs(vW.x) + (a-.5)*1.4); c += uFoam * edge * uEdge * .8;
        vec2 q = (vW.xz - uJet.xz) / vec2(1.25, 1.7); float sh = exp(-dot(q,q) * 1.3);
        c *= 1. - .62 * sh;
        c = mix(c, uFog, fogAt(vD)); gl_FragColor = vec4(tone(c), 1. - uFade * smoothstep(3.2, 7.4, abs(vW.x) + (a-.5)*2.));
      }`,
  });
}

export function sky() {
  return new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, uniforms: { ...U, ...SKY },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `${COMMON}${TONE} varying vec3 d; uniform vec3 uLow, uMid, uHigh, uCloud, uGlow, uHills; uniform vec4 uFx;
      float h1(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
      void main(){
        vec3 n = normalize(d); float h = n.y; float a = atan(n.x, -n.z) + uBend.x * 160.;
        vec3 c = mix(uLow, uMid, smoothstep(-.02,.26,h));
        c = mix(c, uHigh, smoothstep(.2,.8,h));
        if (uFx.x > 0.) { vec2 g = vec2(a*38., h*46.), id = floor(g); float r = h1(id); vec2 o = fract(g) - .5 - (vec2(h1(id+3.), h1(id+7.)) - .5)*.7;
          c += vec3(.8,.88,1.) * step(.72, r) * smoothstep(.11*r, 0., length(o)) * smoothstep(.02,.3,h) * uFx.x * (.6+.4*sin(uTime*2.+r*90.)) * 1.3; }
        if (uFx.y > 0.) { float w = texture2D(uBrush, vec2(a*.3 + uTime*.006, .4)).g; float y = h - .3 - w*.32; float band = smoothstep(0.,.03,y) * exp(-y*5.5);
          float ray = .55 + .45*texture2D(uBrush, vec2(a*2.6 + uTime*.02, .7)).r; c += mix(vec3(.08,.95,.5), vec3(.5,.18,.95), smoothstep(0.,.35,y)) * band * ray * uFx.y * .95; }
        if (uFx.z > 0.) { vec3 pd = normalize(vec3(.26,.40,-1.)); vec3 q = n - pd*dot(n,pd); vec2 k = vec2(q.x, q.y) / .17; float r = length(k); float up = step(0., dot(n,pd));
          vec2 e = vec2(k.x*.94 + k.y*.34, (k.y*.94 - k.x*.34)*3.6); float er = length(e); float ring = up * smoothstep(1.35,1.42,er) * smoothstep(2.15,2.05,er) * (.55 + .45*sin(er*26.));
          if (r < 1. && up > 0.) { float lit = clamp(dot(normalize(vec3(k, sqrt(1.-r*r))), normalize(vec3(-.6,.5,.45))), 0., 1.); float st = texture2D(uBrush, vec2(k.x*.12, k.y*.55)).r; c = mix(vec3(.75,.28,.5), vec3(1.1,.72,.55), st) * (.05 + lit) ; }
          if (e.y < 0. || r > 1.) c = mix(c, vec3(.85,.7,1.05), ring*.75); }
        float cl = texture2D(uBrush, vec2(a*.35 + uTime*.003, h*1.1)).r;
        c = mix(c, uCloud, smoothstep(.5,.95,cl) * smoothstep(0.,.14,h) * .7);
        float s = max(dot(n, normalize(vec3(-.3,.3,-1.))), 0.);
        c += uGlow * (pow(s,12.)*.5 + pow(s,140.)*1.2);
        for (int i = 2; i >= 0; i--) {
          float f = float(i);
          float r = texture2D(uBrush, vec2(a*(.22+f*.07) + f*.37, .13 + f*.31)).g;
          float top = -.05 + f*.055 + r*.17;
          c = mix(c, mix(uFog*1.05, uHills, f*.38), smoothstep(top+.004, top-.004, h) * uFx.w);
        }
        c = mix(c, uFog, smoothstep(.02,-.1,h) * mix(.75, 1., uFx.w));
        gl_FragColor = vec4(tone(c), 1.);
      }`,
  });
}

// Soft glowing dots: fireflies, sparks, halos. Drawn together in one go.
export function glowDots(max) {
  const g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const pos = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(T.DynamicDrawUsage);
  const c = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(T.DynamicDrawUsage);
  g.setAttribute('iPos', pos);
  g.setAttribute('iCol', c);
  const mesh = new T.Mesh(g, new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { ...U },
    vertexShader: `${COMMON}${BEND} attribute vec4 iPos, iCol; varying vec2 q; varying vec4 vC;
      void main(){ q = position.xy; vC = iCol; vec4 m = viewMatrix * vec4(iPos.xyz,1.); float d = length(m.xyz) * uFogD; vC.a *= exp(-d*d);
        m = bend(m); m.xy += position.xy * iPos.w; gl_Position = projectionMatrix * m; }`,
    fragmentShader: `varying vec2 q; varying vec4 vC;
      void main(){ float r = length(q); if (r > 1.) discard; float a = pow(1.-r, 2.2); float core = smoothstep(.32,.0,r);
        gl_FragColor = vec4((vC.rgb * a + vec3(core*.8)) * vC.a, 1.); }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  let n = 0;
  return {
    mesh,
    begin() { n = 0; },
    add(x, y, z, size, [r, gg, b], alpha = 1) {
      if (n >= max) return;
      pos.setXYZW(n, x, y, z, size);
      c.setXYZW(n, r, gg, b, alpha);
      n++;
    },
    end() {
      g.instanceCount = n;
      pos.needsUpdate = c.needsUpdate = true;
    },
  };
}

const effect = (fragment, extra = {}, bend = true) => new T.ShaderMaterial({
  transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { ...U, ...extra },
  vertexShader: `${COMMON}${BEND} varying vec2 vUv; varying vec3 vN, vV; varying float vD;
    void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.); vN = normalize(mat3(modelMatrix) * normal); vV = cameraPosition - w.xyz;
      vec4 m = viewMatrix * w; vD = length(m.xyz); gl_Position = projectionMatrix * ${bend ? 'bend(m)' : 'm'}; }`,
  fragmentShader: `${COMMON}${TONE} varying vec2 vUv; varying vec3 vN, vV; varying float vD; ${Object.keys(extra).map((k) => `uniform ${extra[k].value.isVector3 ? 'vec3' : 'float'} ${k};`).join('')} void main(){ ${fragment} }`,
});

export const flame = (outer = [0.04, 0.32, 1], inner = [0.45, 0.95, 1]) => effect(`
  float t = 1. - vUv.y; float n = texture2D(uBrush, vec2(vUv.x*2., t*.7 - uTime*2.6)).r;
  float f = abs(dot(normalize(vN), normalize(vV)));
  float a = pow(1.-t, 1.5) * (.35 + .9*n) * smoothstep(0.,.7,f) * uPower;
  vec3 c = mix(uOuter, uInner, pow(1.-t,2.)); gl_FragColor = vec4(c*a + vec3(.8)*pow(1.-t,7.)*f, 1.);`, { uPower: { value: 1 }, uOuter: { value: new T.Vector3(...outer) }, uInner: { value: new T.Vector3(...inner) } });

export const shieldBubble = () => effect(`
  float f = 1. - abs(dot(normalize(vN), normalize(vV)));
  float n = texture2D(uBrush, vUv*vec2(3.,1.5) + vec2(uTime*.12, -uTime*.2)).r;
  gl_FragColor = vec4(vec3(.16,.62,1.) * (pow(f,2.2)*1.1 + smoothstep(.62,.8,n)*.16) * uPower, 1.);`, { uPower: { value: 0 } });

export function portalSwirl() {
  const m = effect(`
    vec2 p = vUv*2.-1.; float r = length(p); float a = atan(p.y,p.x) + 4.5*(1.-r)*(1.-r) - uTime*.8;
    vec2 q = vec2(cos(a), sin(a));
    float n = texture2D(uBrush, q*.32*(.4+r) + vec2(uTime*.03, r*.4)).r;
    float k = texture2D(uBrush, q*.5*(.3+r) + vec2(.4, r*.7 - uTime*.1)).g;
    vec3 c = mix(vec3(.07,.01,.25), vec3(.42,.07,.85), smoothstep(.35,.75,n));
    c = mix(c, vec3(.1,.62,1.), smoothstep(.55,.85,k)*.85);
    c += vec3(1.,.8,1.)*pow(1.-r,2.4)*1.6 + vec3(.25,.6,1.)*pow(r,9.)*1.2;
    gl_FragColor = vec4(tone(mix(c, uFog, fogAt(vD)*.45)), 1.);`);
  m.blending = T.NormalBlending;
  m.transparent = false;
  m.depthWrite = true;
  return m;
}
