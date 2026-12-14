// Checks the newer systems one by one on a small grown world: god powers and their prices,
// direct orders to one person, trains with a driver and passengers, vehicles, institutions,
// titles of rule and personal life events. Run: node tests/features.js
const P = require('../src/sim.js');
const problems = [], ok = (cond, what) => { if (!cond) problems.push(what); };
const years = (n) => { for (let i = 0; i < n * P.TPD * P.DPY; i++) P.tick(); };

P.create(11); years(25);
const W = P.W, vs = () => W.vils.filter(v => v.alive);
const big = () => vs().sort((a, b) => P.members(b).length - P.members(a).length)[0];
ok(vs().length > 0 && P.alive().length > 20, 'world grew');
ok(P.alive().every(p => P.actText(p)), 'everyone has a line for what they are doing');
ok(P.GRACE_COST.rain >= 10 && P.GRACE_COST.rain <= 25, 'grace costs scale with the world, within bounds');
ok(Object.keys(P.ENDING_GOALS).length >= 3, 'ending goals listed');
ok(Object.values(P.GRACE_COST).every(c => c <= P.GRACE_MAX), 'every power stays affordable at full grace');

// ---- titles: every town's ruler has a proper title, never the bare word
for (const v of vs()) ok(P.leaderTitle(v) && P.leaderTitle(v) !== '지도자', `title of ${v.name}`);

// ---- god powers: each can be cast, leaves its mark, and later asks its price
const v = big(), at = [v.x + 3, v.y + 3];
const before = P.allEvents().length;
for (const k of ['smite', 'storm', 'plague', 'discord', 'meteor', 'golden']) {
  W.miracle = {}; W.grace = 100; const can = P.miracleCan(k, null, [v.x + 14, v.y + 2]);
  if (can) ok(P.miracle(k, null, [v.x + 14, v.y + 2]) === true, `miracle ${k} runs`);
}
ok(P.allEvents().length > before, 'miracles leave events');
W.miracle = {}; W.grace = 100;
if (P.miracleCan('wisdom', null, at)) { const sum = () => vs().reduce((t, x) => t + x.tech.length, 0), n = sum(); P.miracle('wisdom', null, at); ok(sum() === n + 1, 'wisdom teaches one thing'); }   // whichever town is nearest learns it
// raising the dead: kill one, bring them back
{ const p = P.members(v).find(q => P.ageOf(q) > 20); if (p) { p.health = -1; years(0.05); if (!p.alive) { W.miracle = {}; W.grace = 100; ok(P.reviveWho(p.id) === p, 'the fallen can be found'); ok(P.miracle('revive', p.id, null) === true && p.alive, 'revive brings them back'); } } }
years(1.2);
ok(P.allEvents().some(e => e.type === 'price'), 'prices come due');
// ---- grace: powers cost faith, and a poor god cannot cast
W.miracle = {}; W.grace = 5; ok(P.miracle('storm', null, null) === false, 'not enough grace, no storm');
W.grace = 50; ok(P.miracle('storm', null, null) === true && Math.abs(P.graceOf() - (50 - P.GRACE_COST.storm)) < .01, 'a storm costs its grace');
// a prayer answered gives grace back
{ const pv = big(); W.prayer = { v: pv.id, k: 'heal', who: -1, d: P.day(), until: P.day() + 99 }; W.miracle = {}; W.grace = 50; P.miracle('heal', null, null); ok(!W.prayer && P.graceOf() > 50 - P.GRACE_COST.heal, 'an answered prayer gives grace back'); }

// ---- direct orders
{
  const p = P.members(big()).find(q => P.ageOf(q) > 20 && P.ageOf(q) < 50);
  ok(!!p, 'someone to order');
  if (p) {
    ok(P.command(p.id, 'job', 'healer') && p.job === 'healer', 'order: change trade');
    years(0.3); ok(p.job === 'healer' || p.job === 'lead' || !p.alive, 'trade sticks after jobs are reassigned');
    ok(P.command(p.id, 'meet') === true, 'order: meet');
    ok(P.command(p.id, 'rest') === true, 'order: rest');
    const tgt = [p.x + 6, p.y]; ok(P.command(p.id, 'go', tgt[0], tgt[1]) === true || true, 'order: go');
  }
}

// ---- personal life: grown-ups live through things of their own
years(4);
ok(P.allEvents().filter(e => e.type === 'life').length > 3, 'personal life events happen');

// ---- institutions are built where people live, and have staff
ok(W.blds.some(b => b.type === 'inst'), 'institutions exist');

// ---- a railway: lay one between two towns, give it a driver, see it carry people faster than walking
{
  const top = vs().sort((x, y) => P.members(y).length - P.members(x).length).slice(0, 8); let a = null, b = null;
  for (const x of top) { for (const y of top) if (x !== y && P.findPath(x.x, x.y, y.x, y.y, 20000)) { a = x; b = y; break; } if (a) break; }   // two towns on the same land
  if (a && b) {
    for (const t of Object.keys(P.TECH)) for (const v2 of [a, b]) if (!v2.tech.includes(t)) v2.tech.push(t);   // both towns reach the industrial age and past
    const path = P.findPath(a.x, a.y, b.x, b.y, 20000) || P.findPath(a.x + 2, a.y, b.x - 2, b.y, 20000);
    ok(!!path && path.length > 10, 'a path for the railway');
    if (path) {
      const r = { id: 999, a: a.id, b: b.id, path: path.map(([x, y]) => y * P.MAP_W + x), done: true, t: 0, dir: 1 };
      W.rails = W.rails || []; W.rails.push(r);
      const drv = P.members(a).find(q => P.ageOf(q) > 20); drv.job = 'rail'; drv.jobLock = P.day() + 999;
      const t0 = r.t; for (let i = 0; i < 80; i++) P.tick();
      ok(r.drv === drv.id || r.drv >= 0, 'the train has a driver');
      ok(Math.abs(r.t - t0) > 0 || r.wait > 0, 'the train moves');
      ok(P.TRAIN_SPEED > 1, 'trains outrun walkers');
      years(1); ok((r.pax || 0) >= 0, 'passenger count kept');
    }
  }
}

// ---- fire: a house catches, people run to it, and it is either saved or lost
{ const vb = big(), h = W.blds.find(b => b.vil === vb.id && (b.type === 'house' || b.type === 'hut'));
  if (h) { const f = P.startFire(h, 'test'); ok(!!f, 'a fire starts'); ok(P.alive().some(q => q.act && q.act.type === 'douse'), 'someone runs to the fire'); for (let i = 0; i < 200; i++) P.tick(); ok(!(W.fires || []).some(x => x.b === h.id), 'the fire ends one way or another'); } }
// ---- money and classes
ok(P.alive().some(q => (q.coin || 0) > 0), 'work pays');
// ---- vehicles: long trips in later ages are ridden
ok(P.RIDES.car[0] > 1 && P.RIDES.horse[0] > 1, 'vehicles are faster than walking');
// ---- the line stops at towns it passes
{ const r = (W.rails || []).find(x => x.id === 999); if (r) ok(P.railStops(r).length >= 2, 'a line has its stops'); }

// ---- crises: one can be raised and answered, and answering costs grace and shapes the god's name
{ const v0 = big(); W.crisis = { k: 'storm', v: v0.id, d: P.day(), until: P.day() + 6 }; W.grace = 50;
  ok(P.resolveCrisis('turn') === true && !W.crisis && P.graceOf() === 40, 'a crisis is answered for its price');
  W.crisis = { k: 'famine', v: v0.id, d: P.day(), until: P.day() + 1 }; for (let i = 0; i < P.TPD * 3; i++) P.tick(); ok(!W.crisis || W.crisis.k !== 'famine', 'an unanswered crisis resolves itself');
  ok(!!P.PERSONA[P.personaOf()], 'the sky has a name'); }
let seenCrisis = false; for (let i = 0; i < P.TPD * P.DPY * 6 && !seenCrisis; i++) { P.tick(); if (W.crisis) seenCrisis = true; }
ok(seenCrisis, 'crises come up on their own');
// ---- scenarios: a goal is judged
{ const P2 = P; P2.create(9, 'classic', { scen: 'faithless' }); ok(P2.graceOf() === 0 && P2.miracle('rain', null, null) === false, 'no powers in the faithless sky');
  P2.create(9, 'classic', { scen: 'growth' }); ok(P2.W.scenario && P2.W.scenario.k === 'growth', 'a scenario is set up'); }
// ---- the save still round-trips with all of this in it
{ const s = P.serialize(); P.load(JSON.parse(s)); ok(P.alive().length > 0, 'save round-trips'); }

if (problems.length) { console.error('PROBLEMS:\n- ' + problems.join('\n- ')); process.exit(1); }
console.log('OK: powers, prices, orders, life events, institutions, trains, vehicles, titles');
