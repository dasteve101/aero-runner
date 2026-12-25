// Game rules only: no graphics, sound or page code, so tests can run it in Node.
// The jet flies in a 3 x 3 grid of cells. "dist" is how far it has flown in this level.

export const LANE_X = 3;
export const ROW_Y = [2.4, 5.2, 8];
export const cellX = (c) => (c - 1) * LANE_X;
export const VIEW = 170;

const HALF = { x: 0.6, y: 0.34, z: 0.9 }; // forgiving hit box, smaller than the jet looks

export const LEVELS = [
  { name: 'Enchanted Forest', length: 2030, speed: [24, 30.5], gap: [44, 33], shieldsAt: [0.36, 0.7] },
];

export function speedIn(level, dist) {
  const t = Math.min(1, Math.max(0, dist / level.length));
  return level.speed[0] + (level.speed[1] - level.speed[0]) * t;
}

// Speeds up gently, then slows into place without overshooting. Higher GLIDE = snappier.
const GLIDE = 16;
function glide(pos, vel, target, dt) {
  const off = pos - target, k = (vel + GLIDE * off) * dt, fade = Math.exp(-GLIDE * dt);
  return [target + (off + k) * fade, (vel - GLIDE * k) * fade];
}

// ---------- obstacles ----------
// Every piece has a model name, a position and hit boxes [x0, x1, y0, y1, z0, z1] around its gate.
const PIECES = {
  tower: (c) => ({ model: 'tower', x: cellX(c), y: 0, box: [cellX(c) - 1.15, cellX(c) + 1.15, 0, 14, -1.1, 1.1] }),
  ruin: (c) => ({ model: 'ruin', x: cellX(c), y: 0, box: [cellX(c) - 1.15, cellX(c) + 1.15, 0, 6.1, -1.1, 1.1] }),
  log: (r) => ({ model: 'log', x: 0, y: ROW_Y[r], box: [-20, 20, ROW_Y[r] - 0.75, ROW_Y[r] + 0.75, -0.75, 0.75] }),
  vines1: (c) => ({ model: 'vines1', x: cellX(c), y: 0, box: [cellX(c) - 1.1, cellX(c) + 1.1, 7, 14, -0.9, 0.9] }),
  vines2: (c) => ({ model: 'vines2', x: cellX(c), y: 0, box: [cellX(c) - 1.1, cellX(c) + 1.1, 4.2, 14, -0.9, 0.9] }),
  rock: (c, r) => ({ model: 'rock', x: cellX(c), y: ROW_Y[r], box: [cellX(c) - 0.95, cellX(c) + 0.95, ROW_Y[r] - 0.9, ROW_Y[r] + 0.9, -0.9, 0.9] }),
  raven: (c, r) => ({ model: 'raven', x: cellX(c), y: ROW_Y[r], approach: 0.4, box: [cellX(c) - 0.95, cellX(c) + 0.95, ROW_Y[r] - 0.55, ROW_Y[r] + 0.55, -0.6, 0.6] }),
  arch: () => ({
    model: 'arch', x: 0, y: 0,
    boxes: [[-4.4, -1.9, 0, 14, -0.9, 0.9], [1.9, 4.4, 0, 14, -0.9, 0.9], [-4.4, 4.4, 6.9, 12, -0.9, 0.9]],
  }),
};

function piece(kind, a, b) {
  const p = PIECES[kind](a, b);
  p.boxes = p.boxes || [p.box];
  delete p.box;
  return p;
}

const blocksCell = (pieces, c, r) =>
  pieces.some((p) => p.boxes.some((b) =>
    cellX(c) + HALF.x > b[0] && cellX(c) - HALF.x < b[1] && ROW_Y[r] + HALF.y > b[2] && ROW_Y[r] - HALF.y < b[3]));

export class Sim {
  constructor(levelIndex = 0, rng = Math.random) {
    this.levelIndex = levelIndex;
    this.level = LEVELS[levelIndex];
    this.rng = rng;
    this.dist = 0;
    this.time = 0;
    this.coins = 0;
    this.score = 0;
    this.state = 'play'; // play | dead | clear
    this.col = 1;
    this.row = 1;
    this.x = 0;
    this.y = ROW_Y[1];
    this.vx = 0;
    this.vy = 0;
    this.shield = false;
    this.safeT = 0; // short time after a shield breaks when nothing can hurt you
    this.gates = [];
    this.items = [];
    this.events = [];
    this.nextId = 1;
    this.gateNo = 0;
    this.path = { c: 1, r: 1, d: 20 }; // the safe route the level is built around
    this.shieldsLeft = [...this.level.shieldsAt];
    this.coinsPlaced = 0;
    this.build();
  }

  get speed() {
    return speedIn(this.level, this.dist);
  }
  get progress() {
    return Math.min(1, this.dist / this.level.length);
  }

  emit(type, data = {}) {
    this.events.push({ type, ...data });
  }

  input(action) {
    if (this.state !== 'play') return;
    let { col, row } = this;
    if (action === 'left') col--;
    if (action === 'right') col++;
    if (action === 'up') row++;
    if (action === 'down') row--;
    if (col < 0 || col > 2 || row < 0 || row > 2) return;
    if (col === this.col && row === this.row) return;
    this.col = col;
    this.row = row;
    this.emit('swish', { action });
  }

  step(dt) {
    if (this.state !== 'play') return;
    this.time += dt;
    this.safeT = Math.max(0, this.safeT - dt);
    const move = this.speed * dt;
    this.dist += move;
    this.score += move;

    [this.x, this.vx] = glide(this.x, this.vx, cellX(this.col), dt);
    [this.y, this.vy] = glide(this.y, this.vy, ROW_Y[this.row], dt);

    this.collide();
    if (this.state !== 'play') return;
    this.collect();

    if (this.dist >= this.level.length) {
      this.state = 'clear';
      this.score += 1000;
      this.emit('clear');
      return;
    }
    this.gates = this.gates.filter((g) => g.d > this.dist - 14);
    this.items = this.items.filter((i) => !i.taken && i.d > this.dist - 14);
    this.build();
  }

  // Ravens fly towards you, and arrive at their gate at the same moment you do.
  pieceDist(gate, p) {
    return gate.d + (p.approach ? (gate.d - this.dist) * p.approach : 0);
  }

  collide() {
    if (this.safeT > 0) return;
    for (const g of this.gates) {
      if (Math.abs(g.d - this.dist) > 4) continue;
      for (const p of g.pieces) {
        if (p.broken) continue;
        const z = this.pieceDist(g, p) - this.dist;
        for (const b of p.boxes) {
          if (z + b[4] > HALF.z || z + b[5] < -HALF.z) continue;
          if (this.x + HALF.x < b[0] || this.x - HALF.x > b[1]) continue;
          if (this.y + HALF.y < b[2] || this.y - HALF.y > b[3]) continue;
          if (this.shield) {
            this.shield = false;
            this.safeT = 1.3;
            p.broken = true;
            this.emit('shieldBreak', { id: p.id });
          } else {
            this.state = 'dead';
            this.emit('crash');
          }
          return;
        }
      }
    }
  }

  collect() {
    for (const it of this.items) {
      if (Math.abs(it.d - this.dist) > 1.3) continue;
      if (Math.abs(it.x - this.x) > 1.35 || Math.abs(it.y - this.y) > 1.25) continue;
      it.taken = true;
      if (it.kind === 'coin') {
        this.coins++;
        this.score += 10;
        this.emit('coin', { x: it.x, y: it.y });
      } else {
        this.shield = true;
        this.emit('shield');
      }
    }
  }

  // ---------- level building ----------
  int(n) {
    return Math.floor(this.rng() * n);
  }
  pick(list) {
    return list[this.int(list.length)];
  }

  build() {
    const { level } = this;
    while (!this.done && this.path.d < this.dist + VIEW) {
      const t = this.path.d / level.length;
      const gap = this.gateNo < 4 ? 50 : level.gap[0] + (level.gap[1] - level.gap[0]) * t;
      const d = this.path.d + gap;
      if (d > level.length - 75) {
        this.finale(this.path.d + 14);
        this.done = true;
        break;
      }
      const next = this.nextGate(t);
      for (const p of next.pieces) p.id = this.nextId++;
      this.gates.push({ d, no: this.gateNo, safe: next.safe, pieces: next.pieces });
      this.fillGap(this.path, { ...next.safe, d }, t);
      this.path = { ...next.safe, d };
      this.gateNo++;
    }
  }

  nextGate(t) {
    const { c, r } = this.path;
    // The first gates teach one move each.
    if (this.gateNo === 0) return { safe: { c: 0, r: 1 }, pieces: [piece('tower', 1)] };
    if (this.gateNo === 1) return { safe: { c: 0, r: 2 }, pieces: [piece('log', 1), piece('log', 0)] };
    if (this.gateNo === 2) return { safe: { c: 0, r: 0 }, pieces: [0, 1, 2].map((q) => piece('vines2', q)) };

    const cells = [];
    for (let cc = 0; cc < 3; cc++) {
      for (let rr = 0; rr < 3; rr++) {
        const steps = Math.abs(cc - c) + Math.abs(rr - r);
        if (steps >= 1 && steps <= (t < 0.3 ? 1 : 2)) cells.push({ c: cc, r: rr });
      }
    }
    let fallback = null;
    for (let i = 0; i < 40; i++) {
      const safe = this.pick(cells);
      const pieces = this.randomPieces(safe, t);
      if (!pieces.length || blocksCell(pieces, safe.c, safe.r)) continue;
      // The best gates block the place you are in now, so you have to move.
      if (blocksCell(pieces, c, r)) return { safe, pieces };
      fallback = fallback || { safe, pieces };
    }
    return fallback || { safe: { c, r }, pieces: [] };
  }

  randomPieces(safe, t) {
    const cols = [0, 1, 2].filter((c) => c !== safe.c);
    const rows = [0, 1, 2].filter((r) => r !== safe.r);
    const others = [];
    for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) if (c !== safe.c || r !== safe.r) others.push([c, r]);
    others.sort(() => this.rng() - 0.5);
    const hard = this.rng() < 0.25 + t * 0.6;

    switch (this.pick(['towers', 'towers', 'logs', 'logs', 'vines', 'rocks', 'arch', 'ruins', 'mix', t > 0.25 ? 'ravens' : 'rocks'])) {
      case 'towers':
        return hard ? cols.map((c) => piece('tower', c)) : [piece('tower', this.pick(cols))];
      case 'logs':
        return hard ? rows.map((r) => piece('log', r)) : [piece('log', this.pick(rows))];
      case 'vines':
        return [0, 1, 2].filter(() => hard || this.rng() < 0.7).map((c) => piece(safe.r === 1 ? 'vines1' : 'vines2', c));
      case 'rocks':
        return others.slice(0, hard ? 5 : 3).map(([c, r]) => piece('rock', c, r));
      case 'ravens':
        return others.slice(0, hard ? 4 : 2).map(([c, r]) => piece('raven', c, r));
      case 'arch':
        return [piece('arch')];
      case 'ruins':
        return [0, 1, 2].filter(() => hard || this.rng() < 0.7).map((c) => piece('ruin', c));
      default: {
        const c = this.pick(cols);
        const rest = others.filter((o) => o[0] !== c).slice(0, hard ? 3 : 1);
        return [piece('tower', c), ...rest.map(([cc, r]) => piece('rock', cc, r))];
      }
    }
  }

  addItem(kind, x, y, d) {
    this.items.push({ id: this.nextId++, kind, x, y, d, taken: false });
    if (kind === 'coin') this.coinsPlaced++;
  }

  // Coins follow the safe route, so they also show you where to go.
  fillGap(a, b, t) {
    const from = a.d + 6;
    const to = b.d + 1;
    const turn = from + (to - from) * 0.25;
    const turnLen = 11;
    const at = (d) => {
      const k = Math.min(1, Math.max(0, (d - turn) / turnLen));
      const s = k * k * (3 - 2 * k);
      return [cellX(a.c) + (cellX(b.c) - cellX(a.c)) * s, ROW_Y[a.r] + (ROW_Y[b.r] - ROW_Y[a.r]) * s];
    };
    if (this.shieldsLeft.length && t >= this.shieldsLeft[0]) {
      this.shieldsLeft.shift();
      const d = turn + turnLen;
      this.addItem('shield', ...at(d), d);
      return;
    }
    if (this.gateNo > 2 && this.rng() > 0.72) return;
    for (let d = from + 3; d < to; d += 3.4) this.addItem('coin', ...at(d), d);
  }

  // A spiral of coins leading into the portal.
  finale(d) {
    for (let i = 0; i < 18; i++) {
      const a = i * 0.55;
      this.addItem('coin', Math.sin(a) * 2.6, ROW_Y[1] + Math.cos(a) * 2.4, d + i * 3);
    }
  }

  // Cheap copy of the nearby level for the test bot to look ahead with.
  clone() {
    const c = Object.assign(Object.create(Sim.prototype), this);
    c.gates = this.gates.filter((g) => g.d < this.dist + 115).map((g) => ({ d: g.d, pieces: g.pieces.map((p) => ({ ...p })) }));
    c.items = [];
    c.events = [];
    c.done = true;
    return c;
  }
}
