// Old saves keep working: build a world, strip every field that newer versions added, load it and let it run.
// node tests/compat.js
const P = require('../src/sim.js');
const NEW_WORLD = ['hist', 'clanRel', 'heroes', 'ach', 'truces', 'smog', 'smogMax', 'forest0', 'geo', 'techYear', 'divine', 'miracle', 'rails', 'railId', 'wear', 'road', 'railT', 'routes', 'pacts', 'wars', 'clans', 'years', 'animals', 'ruins', 'myths', 'climate'];
const NEW_VIL = ['good', 'goodD', 'got', 'idea', 'ideaD', 'spec', 'lord', 'city', 'base', 'faith', 'eth', 'pastLeaders'];
const NEW_PERSON = ['hearted', 'lastFind', 'slim', 'clan', 'dream', 'diary', 'nick', 'story', 'rare', 'news', 'heard', 'thoughts'];
let fails = 0;
for (const strip of [['world'], ['world', 'vil'], ['world', 'vil', 'person']]) {
  P.create(17);
  for (let i = 0; i < P.TPD * P.DPY * 12; i++) P.tick();
  const W = JSON.parse(P.serialize());
  if (strip.includes('world')) for (const k of NEW_WORLD) delete W[k];
  if (strip.includes('vil')) for (const v of W.vils) for (const k of NEW_VIL) delete v[k];
  if (strip.includes('person')) for (const p of W.people) for (const k of NEW_PERSON) delete p[k];
  try {
    P.load(W);
    for (let i = 0; i < P.TPD * P.DPY * 3; i++) P.tick();
    JSON.parse(P.serialize());
    console.log(`ok   without new ${strip.join('+')} fields: ${P.alive().length} people after 3 more years`);
  } catch (e) { fails++; console.log(`FAIL without new ${strip.join('+')} fields: ${e.stack.split('\n').slice(0, 3).join(' | ')}`); }
}
console.log(fails ? 'FAILED' : 'OK'); process.exit(fails ? 1 : 0);
