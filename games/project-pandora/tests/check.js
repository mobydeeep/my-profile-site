// Headless health check for Project Pandora: node games/project-pandora/tests/check.js [years=100] [seed=7]
// Runs the world with no screen and fails (exit 1) on an error, an early extinction, a stall, or a save that grows too large.
const path = require('path');
const P = require(path.join(__dirname, '..', 'src', 'sim.js'));
const years = +process.argv[2] || 100, seed = +process.argv[3] || 7;
const t0 = Date.now(); let worst = 0, problems = [], warnings = [];
P.create(seed);
// count every event once, by its id (the event list is trimmed from the front as it grows)
const seen = {}; let lastId = 0;
const countEvents = () => { for (const e of P.W.events) if (e.id > lastId) { seen[e.type] = (seen[e.type] || 0) + 1; } lastId = P.W.eid; };
// things that must always hold, whatever the dice did
function invariants(y) {
  const W = P.W, vids = new Set(W.vils.map(v => v.id));
  const lost = P.alive().filter(p => !vids.has(p.vil)).length; if (lost) problems.push(`year ${y}: ${lost} people belong to no village`);
  for (const v of W.vils) {
    if (!v.alive) continue;
    const t = W.tile[v.y * P.MAP_W + v.x]; if (t <= P.T.WATER) problems.push(`year ${y}: ${v.name} stands in water`);
    for (const k in v.base) if (!Number.isFinite(v.base[k])) { problems.push(`year ${y}: ${v.name} has a broken relation`); break; }
    for (const k of ['food', 'wood', 'stone']) if (!Number.isFinite(v.stock[k]) || v.stock[k] < -1) problems.push(`year ${y}: ${v.name} has broken ${k} ${v.stock[k]}`);
  }
  if ((W.hist || []).length && W.hist[W.hist.length - 1].y !== P.yearOf(P.day()) - 1 && W.hist[W.hist.length - 1].y !== P.yearOf(P.day())) problems.push(`year ${y}: history snapshots fell behind`);
  const statues = W.blds.filter(b => b.type === 'statue').length; if (statues > (W.heroes || []).length) problems.push(`year ${y}: more statues than heroes`);
  for (const m of W.myths) if (m.believers.some(id => !vids.has(id))) { problems.push(`year ${y}: a faith lists a village that never existed`); break; }
}
for (let y = 1; y <= years; y++) {
  const ts = Date.now();
  for (let i = 0; i < P.TPD * P.DPY; i++) { try { P.tick(); } catch (e) { problems.push(`year ${y}: ${e.stack.split('\n').slice(0, 2).join(' ')}`); break; } }
  countEvents();
  if (problems.length) break;
  const ms = (Date.now() - ts) / (P.TPD * P.DPY); worst = Math.max(worst, ms);
  const alive = P.alive().length, vils = P.W.vils.filter(v => v.alive);
  const era = P.ERAS[Math.max(0, ...vils.map(v => P.ERAS.indexOf(P.eraOf(v))))];
  if (y % 10 === 0 || y === years) {
    const raw = P.serialize().length;
    console.log(`y${String(y).padStart(3)}  people ${String(alive).padStart(4)}  villages ${String(vils.length).padStart(2)}  era ${era.padEnd(10)} ${ms.toFixed(2)}ms/tick  save ${(raw / 1e6).toFixed(2)}MB`);
    if (raw > 12e6) problems.push(`year ${y}: save is ${(raw / 1e6).toFixed(1)}MB`);
    // round-trip the save
    const W2 = JSON.parse(P.serialize()); P.load(W2);
    invariants(y);
  }
  if (P.W.extinct && y < 30) { problems.push(`world died out in year ${y}`); break; }
}
// how often the newer systems fire, per century; outside these ranges something is probably off balance
const per = (k) => (seen[k] || 0) * 100 / years, W = P.W;
const ranges = [['tech', 'discoveries', 3, 200], ['marry', 'marriages', 10, 2000], ['myth', 'new faiths', .5, 80], ['hero', 'hero days and statues', 0, 60], ['price', 'miracle prices', 0, 0], ['quake', 'quakes', 0, 30], ['idea', 'ideas', 0, 60]];
if (years >= 40) {
  const lines = [];
  for (const [k, name, lo, hi] of ranges) { const v = per(k); lines.push(`${name} ${v.toFixed(0)}`); if (v < lo || (hi && v > hi)) warnings.push(`${name}: ${v.toFixed(1)} per century (expected ${lo}–${hi})`); }
  const heroes = (W.heroes || []).length * 100 / years; lines.push(`heroes ${heroes.toFixed(0)}`); if (heroes > 25) warnings.push(`heroes: ${heroes.toFixed(1)} per century (expected under 25)`);
  const r = Object.values(W.clanRel || {}); lines.push(`allied houses ${r.filter(x => !x.feud && x.ties >= 2).length} · feuding ${r.filter(x => x.feud).length}`);
  console.log('per century: ' + lines.join(' · '));
}
if (worst > 8) problems.push(`slowest year averaged ${worst.toFixed(1)}ms per tick`);
if (warnings.length) console.log('WARNINGS:\n- ' + warnings.join('\n- '));
console.log(`done in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
if (problems.length) { console.error('PROBLEMS:\n- ' + problems.join('\n- ')); process.exit(1); }
console.log('OK');
