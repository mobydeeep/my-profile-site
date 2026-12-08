// Headless health check for Project Pandora: node games/project-pandora/tests/check.js [years=100] [seed=7]
// Runs the world with no screen and fails (exit 1) on an error, an early extinction, a stall, or a save that grows too large.
const path = require('path');
const P = require(path.join(__dirname, '..', 'src', 'sim.js'));
const years = +process.argv[2] || 100, seed = +process.argv[3] || 7;
const t0 = Date.now(); let worst = 0, problems = [];
P.create(seed);
for (let y = 1; y <= years; y++) {
  const ts = Date.now();
  for (let i = 0; i < P.TPD * P.DPY; i++) P.tick();
  const ms = (Date.now() - ts) / (P.TPD * P.DPY); worst = Math.max(worst, ms);
  const alive = P.alive().length, vils = P.W.vils.filter(v => v.alive);
  const era = P.ERAS[Math.max(0, ...vils.map(v => P.ERAS.indexOf(P.eraOf(v))))];
  if (y % 10 === 0 || y === years) {
    const raw = P.serialize().length;
    console.log(`y${String(y).padStart(3)}  people ${String(alive).padStart(4)}  villages ${String(vils.length).padStart(2)}  era ${era.padEnd(10)} ${ms.toFixed(2)}ms/tick  save ${(raw / 1e6).toFixed(2)}MB`);
    if (raw > 12e6) problems.push(`year ${y}: save is ${(raw / 1e6).toFixed(1)}MB`);
    // round-trip the save
    const W2 = JSON.parse(P.serialize()); P.load(W2);
  }
  if (P.W.extinct && y < 30) { problems.push(`world died out in year ${y}`); break; }
}
if (worst > 8) problems.push(`slowest year averaged ${worst.toFixed(1)}ms per tick`);
console.log(`done in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
if (problems.length) { console.error('PROBLEMS:\n- ' + problems.join('\n- ')); process.exit(1); }
console.log('OK');
