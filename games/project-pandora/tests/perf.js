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
// CPU time, not wall-clock time: other programs on the machine then disturb the numbers much less
const cpu = () => { const u = process.cpuUsage(); return (u.user + u.system) / 1000; };
function calibrate() {
  let best = 1e9;
  for (let r = 0; r < 3; r++) { const t = cpu(); let x = 0; for (let i = 0; i < 3e7; i++) x = (x + i * 2654435761) % 1000003; best = Math.min(best, cpu() - t + (x & 0)); }
  return { ms: best };
}

const cal = calibrate().ms;
P.create(SEED);
const rows = [];
for (let y = 1; y <= YEARS; y++) {
  const t = cpu();
  for (let i = 0; i < P.TPD * P.DPY; i++) P.tick();
  const ms = (cpu() - t) / (P.TPD * P.DPY);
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
// one number for the whole run: total time per person-tick against the baseline (single decades are too noisy)
let now = 0, then = 0;
for (const r of rows) {
  const b = base.rows.find(x => x.y === r.y); if (!b) continue;
  now += r.rel / Math.max(1, r.pop); then += b.rel / Math.max(1, b.pop);
  console.log(`year ${r.y}: people ${b.pop} → ${r.pop}, ${r.rel.toFixed(3)} vs ${b.rel.toFixed(3)}`);
}
const ratio = now / then;
console.log(`overall: ${ratio >= 1 ? '+' : ''}${((ratio - 1) * 100).toFixed(0)}% time per person vs baseline`);
if (ratio > 1.3) { console.log('SLOWER than the baseline by more than 30% (run it again on a quiet machine before trusting this)'); process.exit(1); }
console.log('OK');
