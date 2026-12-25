import * as T from '../vendor/three.min.js';
import { Sim, ROW_Y, speedIn, LEVELS } from './sim.js';
import { U, painted, water, sky, glowDots, portalSwirl } from './shaders.js';
import { makeJet } from './jet.js';
import { makeSection, makeObstacles, makeCoin, makeShieldRune, makePortal, PORTAL_R, SEG_LEN } from './forest.js';
import { lump } from './geo.js';
import * as audio from './audio.js';

const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = matchMedia('(pointer: coarse)').matches;

// ---------- saved on this phone ----------
const save = { coins: 0, best: 0, runs: 0, muted: false, cleared: 0 };
try { Object.assign(save, JSON.parse(localStorage.getItem('aero-runner') || '{}')); } catch { /* start fresh */ }
const store = () => { try { localStorage.setItem('aero-runner', JSON.stringify(save)); } catch { /* private mode */ } };

// ---------- drawing setup ----------
let renderer;
try {
  renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  $('loading').textContent = 'This game needs 3D graphics (WebGL), which this browser has turned off.';
  throw e;
}
let sharp = Math.min(window.devicePixelRatio || 1, 2);
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(60, 1, 0.1, 600);
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setPixelRatio(sharp);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // Always fit all three lanes, even on a narrow phone.
  camera.fov = Math.min(74, Math.max(50, (2 * Math.atan(0.35 / camera.aspect) * 180) / Math.PI));
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const frame = () => new Promise((r) => setTimeout(r, 0));
const world = {};

async function load() {
  await frame();
  world.sky = new T.Mesh(new T.SphereGeometry(400, 32, 20), sky());
  world.sky.renderOrder = -1;
  scene.add(world.sky);

  world.leafy = painted({ brush: 0.38, scale: 0.13, rim: 0.4 });
  world.sections = [];
  for (let i = 0; i < 4; i++) {
    const m = new T.Mesh(makeSection(i + 1), world.leafy);
    m.frustumCulled = false;
    scene.add(m);
    world.sections.push(m);
    await frame();
  }
  world.water = new T.Mesh(new T.PlaneGeometry(16, 250, 1, 60).rotateX(-Math.PI / 2), water());
  world.water.position.set(0, -0.35, -105);
  world.water.frustumCulled = false;
  scene.add(world.water);

  world.models = makeObstacles();
  world.solid = painted({ brush: 0.42, scale: 0.3, rim: 0.7, fadeNear: true });
  await frame();

  world.jet = makeJet();
  scene.add(world.jet.group);

  world.coins = new T.InstancedMesh(makeCoin(), painted({ brush: 0.1, rim: 0.3 }), 140);
  world.coins.frustumCulled = false;
  scene.add(world.coins);
  world.runeGeo = makeShieldRune();
  world.runeMat = painted({ brush: 0.1, rim: 1 });

  world.portal = new T.Group();
  world.portal.add(new T.Mesh(makePortal(), world.solid));
  const swirl = new T.Mesh(new T.CircleGeometry(PORTAL_R - 0.4, 40), portalSwirl());
  world.portal.add(swirl);
  world.portal.traverse((o) => { o.frustumCulled = false; });
  scene.add(world.portal);

  world.dots = glowDots(420);
  scene.add(world.dots.mesh);

  world.debrisGeo = lumpGeometry();
  world.debris = new T.InstancedMesh(world.debrisGeo, painted({ brush: 0.4, rim: 0.4 }), 40);
  world.debris.frustumCulled = false;
  world.debris.count = 0;
  scene.add(world.debris);
}
function lumpGeometry() {
  const g = lump(1, 1, 3), n = g.attributes.position.count;
  g.setAttribute('color', new T.BufferAttribute(new Uint8Array(n * 3).fill(120), 3, true));
  g.setAttribute('aux', new T.BufferAttribute(new Uint8Array(n * 2).map((_, i) => (i % 2 ? 0 : 255)), 2, true));
  return g;
}

// ---------- game state ----------
let mode = 'loading'; // loading | menu | play | dead | clear | pause
let sim = new Sim(0);
let scroll = 0; // how far the scenery has moved in total
let camMix = 0; // 0 = menu camera, 1 = flying camera
let shake = 0, flash = 0, endT = 0, slow = 1;
let bank = 0, pitch = 0, spin = 0;
const meshes = new Map(); // obstacle or rune id -> mesh
const sparks = [];
const chunks = [];
const flies = Array.from({ length: 70 }, (_, i) => ({
  x: (Math.random() - 0.5) * 26, y: 0.8 + Math.random() * 14, z: Math.random() * 110, s: 0.1 + Math.random() * 0.13,
  c: [[1, 0.85, 0.4], [0.4, 1, 0.9], [1, 0.55, 0.9]][i % 3], p: Math.random() * 9,
}));

function spark(x, y, z, n, colour, speed = 6, size = 0.3, life = 0.6) {
  for (let i = 0; i < n && sparks.length < 260; i++) {
    const a = Math.random() * 6.283, u = Math.random() * 2 - 1, q = Math.sqrt(1 - u * u), s = speed * (0.4 + Math.random() * 0.8);
    sparks.push({ x, y, z, vx: Math.cos(a) * q * s, vy: u * s, vz: Math.sin(a) * q * s, size: size * (0.6 + Math.random() * 0.8), colour, life, t: 0 });
  }
}
function shatter(x, y, z, n) {
  for (let i = 0; i < n && chunks.length < 40; i++) {
    chunks.push({
      p: new T.Vector3(x + (Math.random() - 0.5) * 1.6, y + (Math.random() - 0.5) * 1.6, z), v: new T.Vector3((Math.random() - 0.5) * 16, Math.random() * 12 - 2, (Math.random() - 0.3) * 14),
      r: Math.random() * 6, w: (Math.random() - 0.5) * 12, s: 0.12 + Math.random() * 0.3, t: 0,
    });
  }
}

function clearLevel() {
  for (const m of meshes.values()) scene.remove(m);
  meshes.clear();
}

function startRun() {
  audio.unlock();
  audio.startMusic();
  clearLevel();
  sim = new Sim(0);
  save.runs++;
  store();
  endT = 0;
  slow = 1;
  world.jet.body.visible = true;
  show('play');
}

function show(next) {
  mode = next;
  document.body.dataset.mode = next;
  for (const id of ['menu', 'dead', 'clear', 'pause']) $(id).hidden = id !== next;
  $('hud').hidden = next !== 'play';
  $('hint').hidden = true;
  if (next === 'menu') $('menuCoins').textContent = save.coins;
  const button = $(next) && $(next).querySelector('.go');
  if (button && !touch && next !== 'menu') button.focus({ preventScroll: true });
}

function finish(kind) {
  const percent = Math.round(sim.progress * 100);
  const record = percent > save.best;
  save.best = Math.max(save.best, percent);
  save.coins += sim.coins;
  if (kind === 'clear') save.cleared = Math.max(save.cleared, 1);
  store();
  if (kind === 'dead') {
    $('deadHow').textContent = `You flew ${percent}% of the Enchanted Forest.${record && save.runs > 1 ? ' That’s your best yet!' : ''}`;
    $('deadBest').textContent = `${save.best}%`;
  }
  $(`${kind}Coins`).textContent = `+${sim.coins}`;
  $(`${kind}Total`).textContent = save.coins;
  if (kind === 'clear') $('clearScore').textContent = Math.round(sim.score);
  show(kind);
}

function pause() {
  if (mode !== 'play' || sim.state !== 'play') return;
  show('pause');
  audio.pauseSound();
}
function resume() {
  audio.unlock();
  last = performance.now();
  show('play');
}

// ---------- controls ----------
function act(a) {
  if (mode === 'play') sim.input(a);
}
const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down' };
addEventListener('keydown', (e) => {
  if (KEYS[e.code]) {
    e.preventDefault();
    if (!e.repeat) act(KEYS[e.code]);
  } else if (e.code === 'Escape' || e.code === 'KeyP') {
    if (mode === 'pause') resume(); else pause();
  }
});
let from = null;
addEventListener('pointerdown', (e) => { from = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
addEventListener('pointermove', (e) => {
  if (!from || e.pointerId !== from.id) return;
  const dx = e.clientX - from.x, dy = e.clientY - from.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return;
  act(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down'));
  // Keep going without lifting your thumb to swipe again.
  from.x = e.clientX;
  from.y = e.clientY;
});
const lift = () => { from = null; };
addEventListener('pointerup', lift);
addEventListener('pointercancel', lift);
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

for (const b of document.querySelectorAll('[data-do]')) {
  b.addEventListener('click', () => {
    audio.unlock();
    audio.sfx.click();
    const what = b.dataset.do;
    if (what === 'fly') startRun();
    if (what === 'pause') pause();
    if (what === 'resume') resume();
    if (what === 'menu') {
      if (mode === 'pause') { save.coins += sim.coins; store(); }
      audio.stopMusic();
      clearLevel();
      sim = new Sim(0);
      world.jet.body.visible = true;
      show('menu');
    }
    if (what === 'mute') { save.muted = !save.muted; store(); showMute(); }
  });
}
function showMute() {
  audio.setMuted(save.muted);
  for (const b of document.querySelectorAll('[data-do="mute"]')) {
    b.setAttribute('aria-pressed', save.muted);
    b.setAttribute('aria-label', save.muted ? 'Turn sound on' : 'Turn sound off');
  }
}
showMute();
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

// ---------- things that happen in the game ----------
function handle(e) {
  const j = world.jet.group.position;
  if (audio.sfx[e.type]) audio.sfx[e.type]();
  if (e.type === 'coin') {
    spark(e.x, e.y, -0.5, 6, [1, 0.72, 0.2], 5, 0.24, 0.4);
    $('coins').textContent = sim.coins;
  } else if (e.type === 'shield') {
    spark(j.x, j.y, 0, 26, [0.25, 0.7, 1], 8, 0.35);
    say('Shield on!');
  } else if (e.type === 'shieldBreak') {
    const m = meshes.get(e.id);
    if (m) { scene.remove(m); meshes.delete(e.id); }
    shatter(j.x, j.y, -1.5, 22);
    spark(j.x, j.y, 0, 40, [0.3, 0.75, 1], 14, 0.45);
    shake = 0.5;
    flash = 0.35;
    say('Shield saved you!');
  } else if (e.type === 'crash') {
    audio.stopMusic();
    world.jet.body.visible = false;
    shatter(j.x, j.y, 0, 20);
    spark(j.x, j.y, 0, 60, [1, 0.5, 0.12], 13, 0.8, 0.9);
    spark(j.x, j.y, 0, 30, [1, 0.85, 0.5], 7, 1.1, 0.6);
    shake = 1;
    flash = 0.5;
    slow = 0;
    if (navigator.vibrate) navigator.vibrate(120);
  } else if (e.type === 'clear') {
    audio.stopMusic();
    flash = 1.6;
  }
}
let sayTimer = 0;
function say(text) {
  const el = $('say');
  el.textContent = text;
  el.classList.remove('on');
  void el.offsetWidth;
  el.classList.add('on');
  clearTimeout(sayTimer);
  sayTimer = setTimeout(() => el.classList.remove('on'), 1500);
}

const HINTS = touch
  ? [['Swipe left or right', 'side'], ['Swipe up', 'up'], ['Swipe down twice', 'down']]
  : [['Press ← or →', 'side'], ['Press ↑', 'up'], ['Press ↓ twice', 'down']];
let hintNow = -1;
function updateHint() {
  let want = -1;
  const g = sim.gates.find((q) => q.d > sim.dist);
  if (save.cleared < 1 && g && g.no < 3 && g.d - sim.dist < 46) {
    const blocked = [sim.col === 1, sim.row < 2, sim.row > 0][g.no];
    if (blocked) want = g.no;
  }
  if (want === hintNow) return;
  hintNow = want;
  $('hint').hidden = want < 0;
  if (want >= 0) {
    $('hintText').textContent = HINTS[want][0];
    $('hint').dataset.way = HINTS[want][1];
  }
}

// ---------- every frame ----------
const o3 = new T.Object3D();
let last = performance.now(), time = 0, slowFrames = 0, frames = 0, spent = 0;

function placeObstacles() {
  const seen = new Set();
  for (const g of sim.gates) {
    for (const p of g.pieces) {
      if (p.broken) continue;
      const z = -(sim.pieceDist(g, p) - sim.dist);
      let m = meshes.get(p.id);
      if (!m) {
        m = new T.Mesh(world.models[p.model], world.solid);
        m.frustumCulled = false;
        if (p.model === 'tower' || p.model === 'ruin') m.rotation.y = (p.id % 5) * 0.12 - 0.24;
        if (p.model === 'log' && p.id % 2) m.rotation.y = Math.PI;
        if (p.model === 'raven') {
          m.wings = [1, -1].map((s) => {
            const w = new T.Mesh(world.models.ravenWing, world.solid);
            w.scale.set(s, 1, 1);
            w.position.set(s * 0.2, 0.12, 0);
            w.frustumCulled = false;
            m.add(w);
            return w;
          });
        }
        meshes.set(p.id, m);
        scene.add(m);
      }
      seen.add(p.id);
      let y = p.y;
      if (p.model === 'rock') { y += Math.sin(time * 1.8 + p.id) * 0.14; m.rotation.y = Math.sin(time * 0.6 + p.id) * 0.4; }
      if (p.model === 'raven') m.wings.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * Math.sin(time * 11 + p.id) * 0.65; });
      m.position.set(p.x, y, z);
    }
  }
  for (const it of sim.items) {
    if (it.kind !== 'shield') continue;
    let m = meshes.get(it.id);
    if (!m) {
      m = new T.Mesh(world.runeGeo, world.runeMat);
      m.frustumCulled = false;
      meshes.set(it.id, m);
      scene.add(m);
    }
    seen.add(it.id);
    m.position.set(it.x, it.y + Math.sin(time * 3) * 0.12, sim.dist - it.d);
    m.rotation.y = time * 1.6;
  }
  for (const [id, m] of meshes) if (!seen.has(id)) { scene.remove(m); meshes.delete(id); }
}

function update(dt) {
  time += dt;
  const flying = mode === 'play' && sim.state === 'play';
  if (flying) {
    const steps = Math.max(1, Math.ceil(dt * 120));
    const before = sim.dist;
    for (let i = 0; i < steps; i++) sim.step(dt / steps);
    scroll += sim.dist - before;
    for (const e of sim.events.splice(0)) handle(e);
    $('bar').style.transform = `scaleX(${sim.progress})`;
    $('marker').style.left = `${sim.progress * 100}%`;
    updateHint();
  } else if (mode === 'menu') {
    scroll += 17 * dt;
  }
  if (mode === 'play' && sim.state !== 'play') {
    endT += dt;
    if (sim.state === 'clear') scroll += speedIn(LEVELS[0], sim.dist) * dt;
    if (endT > (sim.state === 'dead' ? 1.1 : 1.3)) finish(sim.state === 'dead' ? 'dead' : 'clear');
  }

  // Scenery
  U.uTime.value = time;
  U.uScroll.value = scroll;
  U.uBend.value.x = Math.sin(scroll * 0.0045) * 0.00075;
  const first = Math.floor((scroll - 20) / SEG_LEN);
  for (let k = first; k < first + 4; k++) {
    const m = world.sections[((k % 4) + 4) % 4];
    const ahead = k * SEG_LEN - scroll;
    m.position.z = -ahead - SEG_LEN;
    m.visible = ahead < 185;
  }

  // Jet
  const j = world.jet, pos = j.group.position;
  const menu = mode === 'menu' || mode === 'loading';
  const tx = menu ? 0 : sim.x, ty = menu ? 4.6 + Math.sin(time * 1.3) * 0.18 : sim.y + Math.sin(time * 2.4) * 0.05;
  pos.set(tx, ty, 0);
  const ease = 1 - Math.exp(-10 * dt);
  bank += ((menu ? Math.sin(time * 0.7) * 0.28 : -sim.vx * 0.045) - bank) * ease;
  pitch += ((menu ? 0.05 : sim.vy * 0.028) - pitch) * ease;
  j.group.rotation.set(pitch + 0.04, -(menu ? 0 : sim.vx) * 0.008, Math.max(-0.95, Math.min(0.95, bank)));
  j.fire.uniforms.uPower.value = 0.85 + Math.sin(time * 31) * 0.08;
  world.water.material.uniforms.uJet.value.copy(pos);
  const shieldOn = !menu && sim.shield && sim.state === 'play';
  const pow = j.bubble.material.uniforms.uPower;
  pow.value += ((shieldOn ? 1 : 0) - pow.value) * (1 - Math.exp(-8 * dt));
  j.bubble.visible = pow.value > 0.02;
  if (sim.state !== 'dead') j.body.visible = !(sim.safeT > 0 && Math.sin(time * 40) > 0.4);

  // Things to dodge and collect
  if (!menu) placeObstacles();
  spin += dt * 3.2;
  const dots = world.dots;
  dots.begin();
  let n = 0;
  if (!menu) {
    for (const it of sim.items) {
      const z = sim.dist - it.d;
      if (it.kind === 'coin') {
        if (n >= 140 || it.taken) continue;
        o3.position.set(it.x, it.y, z);
        o3.rotation.set(0, spin + it.d * 0.12, 0);
        o3.scale.setScalar(1);
        o3.updateMatrix();
        world.coins.setMatrixAt(n++, o3.matrix);
        if (z > -70) dots.add(it.x, it.y, z - 0.2, 0.95, [1, 0.55, 0.1], 0.22);
      } else dots.add(it.x, it.y, z - 0.3, 2.3, [0.15, 0.55, 1], 0.5);
    }
  }
  world.coins.count = n;
  world.coins.instanceMatrix.needsUpdate = true;

  const away = LEVELS[0].length - sim.dist + 1.5;
  world.portal.visible = !menu && away < 190 && away > -8 && mode !== 'dead';
  world.portal.position.set(0, ROW_Y[1], -away);
  world.portal.children[0].rotation.z = time * 0.12;
  if (world.portal.visible) dots.add(0, ROW_Y[1], -away - 2, 12, [0.4, 0.12, 0.9], 0.55);

  // Fireflies and sparks
  for (const f of flies) {
    const z = -((((f.z - scroll) % 110) + 110) % 110) + 8;
    dots.add(f.x + Math.sin(time * 0.8 + f.p) * 0.6, f.y + Math.sin(time * 1.1 + f.p * 2) * 0.4, z, f.s * 1.6, f.c, 0.55 + 0.45 * Math.sin(time * 2.6 + f.p));
  }
  for (const s of [-1, 1]) {
    if (!j.body.visible) continue;
    o3.position.set(s * 0.65, 0.05, 1.68).applyEuler(j.group.rotation).add(pos);
    dots.add(o3.position.x, o3.position.y, o3.position.z, 0.62, [0.1, 0.5, 1], 0.75);
  }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.t += dt;
    if (s.t > s.life) { sparks.splice(i, 1); continue; }
    s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.vy -= 6 * dt;
    dots.add(s.x, s.y, s.z, s.size * (1 - (s.t / s.life) * 0.5), s.colour, 1 - s.t / s.life);
  }
  dots.end();

  for (let i = chunks.length - 1; i >= 0; i--) {
    const c = chunks[i];
    c.t += dt;
    if (c.t > 1.4) { chunks.splice(i, 1); continue; }
    c.v.y -= 22 * dt;
    c.p.addScaledVector(c.v, dt);
    c.r += c.w * dt;
  }
  chunks.forEach((c, i) => {
    o3.position.copy(c.p);
    o3.rotation.set(c.r, c.r * 0.7, 0);
    o3.scale.setScalar(c.s * Math.min(1, (1.4 - c.t) * 2.5));
    o3.updateMatrix();
    world.debris.setMatrixAt(i, o3.matrix);
  });
  world.debris.count = chunks.length;
  world.debris.instanceMatrix.needsUpdate = true;

  // Camera
  camMix += ((menu ? 0 : 1) - camMix) * (1 - Math.exp(-3.4 * dt));
  const k = camMix;
  shake = Math.max(0, shake - dt * 1.8);
  const sh = calm ? 0 : shake * shake * 0.5;
  const mx = Math.sin(time * 0.25) * 1.6 + 1.2;
  camera.position.set(
    (1 - k) * mx + k * pos.x * 0.72 + Math.sin(time * 61) * sh,
    (1 - k) * (pos.y + 2.1) + k * (pos.y * 0.72 + 4.7) + Math.sin(time * 53) * sh,
    (1 - k) * 7 + k * 10,
  );
  camera.lookAt((1 - k) * 0 + k * pos.x * 0.62, (1 - k) * (pos.y + 0.4) + k * (pos.y * 0.66 + 1.7), (1 - k) * -4 + k * -13);
  camera.rotation.z += calm ? 0 : -bank * 0.06 * k;
  world.sky.position.copy(camera.position);

  flash = Math.max(0, flash - dt * (flash > 1 ? 0.6 : 1.4));
  $('flash').style.opacity = Math.min(1, flash);
}

function tick(t) {
  requestAnimationFrame(tick);
  const real = (t - last) / 1000;
  last = t;
  if (mode === 'pause') return;
  // If this phone is struggling, draw a little less sharply. (Before drawing, as resizing blanks the screen.)
  frames++;
  spent += real;
  if (frames === 50) {
    slowFrames = spent / frames > 0.021 ? slowFrames + 1 : 0;
    if (slowFrames >= 2 && sharp > 0.9) { sharp = Math.max(0.9, sharp * 0.8); slowFrames = 0; resize(); }
    frames = spent = 0;
  }

  update(Math.min(0.05, Math.max(0.001, real)));
  renderer.render(scene, camera);
}

load().then(() => {
  document.fonts.ready.then(() => {
    $('loading').hidden = true;
    show('menu');
    last = performance.now();
    requestAnimationFrame(tick);
  });
});

// Lets the automatic tests look inside the game (only with ?test in the address).
if (new URLSearchParams(location.search).has('test')) {
  window.aero = { get sim() { return sim; }, get mode() { return mode; }, act, renderer, save, jump(d) { sim.dist = d; } };
}
