// A look-ahead bot flies the level many times to check that it can always be beaten.
// Usage: node tests/bot.js [runs] [first seed] [level] (levels 7 and up are endless mode; leave out to fly 1 to 12)
import { Sim } from '../js/sim.js';

const RUNS = Number(process.argv[2] || 4);
const FIRST = Number(process.argv[3] || 1);
const DT = 1 / 120;
const MOVES = [null, 'left', 'right', 'up', 'down'];

function seeded(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Searches every route, one move per quarter second (slower than a real thumb).
// Returns the moves of a route that survives the longest.
function bestRoute(sim) {
  const start = sim.clone();
  start.shield = false;
  let front = [{ sim: start, route: [] }];
  let best = [];
  for (let depth = 0; depth < 12; depth++) {
    const seen = new Map();
    for (const node of front) {
      for (const m of MOVES) {
        const c = node.sim.clone();
        if (m) {
          c.input(m);
          if (c.col === node.sim.col && c.row === node.sim.row) continue;
        }
        for (let i = 0; i < 30 && c.state === 'play'; i++) c.step(DT);
        if (c.state === 'dead') continue;
        const route = [...node.route, m];
        if (c.state === 'clear') return route;
        const key = [c.col, c.row, c.x.toFixed(1), c.y.toFixed(1)].join();
        if (!seen.has(key)) seen.set(key, { sim: c, route });
      }
    }
    if (!seen.size) break;
    front = [...seen.values()];
    best = front[0].route;
  }
  return best;
}

let failed = 0;
const ONLY = Number(process.argv[4] || 0);
for (let level = ONLY ? ONLY - 1 : 0; level < (ONLY || 12); level++) {
  let time = 0, coins = 0, placed = 0, hits = 0;
  for (let seed = FIRST; seed < FIRST + RUNS; seed++) {
    const sim = new Sim(level, seeded(seed));
    let tick = 0;
    let route = [];
    while (sim.state === 'play') {
      // Follow the route for two seconds, then plan again with what has come into view.
      if (tick % 240 === 0) route = bestRoute(sim);
      if (tick % 30 === 0) {
        const m = route[(tick % 240) / 30];
        if (m) sim.input(m);
      }
      tick++;
      sim.step(DT);
      hits += sim.events.filter((e) => e.type === 'shieldBreak').length;
      sim.events.length = 0;
    }
    if (sim.state === 'dead') {
      failed++;
      console.log(`level ${level + 1} seed ${seed}: crashed at ${sim.dist.toFixed(0)} in cell ${sim.col},${sim.row}`);
    }
    time += sim.time; coins += sim.coins; placed += sim.coinsPlaced;
  }
  console.log(`level ${level + 1}: ${RUNS} runs, average ${(time / RUNS).toFixed(1)}s, coins ${(coins / RUNS).toFixed(0)} of ${(placed / RUNS).toFixed(0)}, shield hits ${hits}`);
}
console.log(failed ? `${failed} runs crashed` : 'every run reached the portal');
process.exit(failed ? 1 : 0);
