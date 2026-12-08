// Performance baseline for Project Pandora's simulation.
//   node games/project-pandora/tests/perf.js            compare with tests/perf-baseline.json
//   node games/project-pandora/tests/perf.js --update   write a new baseline
// Runs the same world (seed 7) for 60 years and measures milliseconds per tick for each decade,
// together with the population, so a slowdown shows up as "same people, more time".
// Machines differ, so it compares against a quick calibration loop rather than raw times.
const fs = require('fs'), path = require('path');
const P = require('../src/sim.js');
const FILE = path.join(__dirname, 'perf-baseline.json');
const YEARS = 60, SEED = 7;

// a fixed amount of plain work, to tell a slow machine from slow code
function calibrate() {
  const t = performance.now(); let x = 0;
  for (let i = 0; i < 3e7; i++) x = (x + i * 2654435761) % 1000003;
  return { ms: performance.now() - t, x };
}

const cal = calibrate().ms;
P.create(SEED);
const rows = [];
for (let y = 1; y <= YEARS; y++) {
  const t = performance.now();
  for (let i = 0; i < P.TPD * P.DPY; i++) P.tick();
  const ms = (performance.now() - t) / (P.TPD * P.DPY);
  if (y % 10 === 0) rows.push({ y, pop: P.alive().length, ms: +ms.toFixed(3), rel: +(ms / cal * 1000).toFixed(3) });
}
console.log(`calibration ${cal.toFixed(0)}ms`);
for (const r of rows) console.log(`year ${String(r.y).padStart(3)}  people ${String(r.pop).padStart(4)}  ${r.ms.toFixed(2)}ms/tick  (relative ${r.rel})`);

if (process.argv.includes('--update') || !fs.existsSync(FILE)) {
  fs.writeFileSync(FILE, JSON.stringify({ seed: SEED, years: YEARS, rows, note: 'relative = ms per tick / calibration ms * 1000' }, null, 1) + '\n');
  console.log(`baseline written to ${path.relative(process.cwd(), FILE)}`);
  process.exit(0);
}
const base = JSON.parse(fs.readFileSync(FILE, 'utf8'));
let worst = 0;
for (const r of rows) {
  const b = base.rows.find(x => x.y === r.y); if (!b) continue;
  // compare per person, since a change to the rules can also change how many people there are
  const ratio = (r.rel / Math.max(1, r.pop)) / (b.rel / Math.max(1, b.pop));
  worst = Math.max(worst, ratio);
  console.log(`year ${r.y}: ${ratio >= 1 ? '+' : ''}${((ratio - 1) * 100).toFixed(0)}% time per person vs baseline (people ${b.pop} → ${r.pop})`);
}
if (worst > 1.4) {   // the same code measured twice can differ by ~25% console.log(`SLOWER: up to ${((worst - 1) * 100).toFixed(0)}% more time per person than the baseline`); process.exit(1); }
console.log('OK');
