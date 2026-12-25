/* 18분 이후 검사: 어떤 선택을 해도 40막까지 이어지고 빈 문장이 없는지 본다.  node test/check_diary18.js
   막마다 그 막의 글을 실제로 바꾸는 선택만 골라 모든 조합을 펼친다. */
global.window = {};
require('../diary18/story.js');
const D = window.DIARY18;
const VALUES = {};
D.acts.forEach(a => { if (a.c) VALUES[a.c.k] = a.c.o.map(o => o.v); });
const LAST = { robot: ['go', 'send'], crew: ['stay', 'back'], stay: ['moon', 'earth'] };
VALUES.book = ['next', 'mom'];
class Need extends Error { constructor(k) { super(k); this.k = k; } }
const bad = /undefined|null|NaN|\[object|=>|\$\{|  /;
const art = new Set(); let texts = 0; const per = [];
for (let n = 0; n < 40; n++) {
  const seen = new Set();
  const go = s => {
    let p;
    try { p = D.page(n, new Proxy(s, { get: (o, k) => { if (typeof k === 'string' && (k in VALUES || k === 'last') && !(k in o)) throw new Need(k); return o[k]; } })); }
    catch (e) { if (!(e instanceof Need)) throw e; for (const v of e.k === 'last' ? LAST[s.vote] : VALUES[e.k]) go({ ...s, [e.k]: v }); return; }
    const t = [p.kicker, p.heading, p.place, p.weather, p.body, p.picked?.line, p.picked?.after].join('|');
    if ([p.heading, p.place, p.weather, p.body, p.day, p.art].some(x => !x) || bad.test(t.replace(/\|\|$/, ''))) { console.error('FAIL', n + 1, s, t.match(bad)); process.exit(1); }
    art.add(p.art); seen.add(t);
  };
  go({}); texts += seen.size; per.push(seen.size);
}
let combos = 1; for (const k in VALUES) combos *= VALUES[k].length; combos *= 2;
/* 갈림길마다 끝까지 가 보기 */
for (let r = 0; r < 3000; r++) {
  let s = {}, picks = 0;
  for (let n = 0; n < 40; n++) { const c = D.page(n, s).choice; if (c) { if (D.reach(s) !== n) throw Error('reach'); s = D.pick(n, c.options[Math.floor(Math.random() * c.options.length)].value, s); picks++; } }
  if (D.reach(s) !== 39 || !D.ending(s) || D.recap(s).length !== picks) throw Error('path');
  if (!r) console.log('선택 횟수', picks);
}
console.log({ 조합: combos, 서로다른장: texts, 그림: [...art].sort().join(' ') });
console.log(per.map((x, i) => (i + 1) + ':' + x).join(' '));
