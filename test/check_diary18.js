/* 18분 이후 검사: 모든 선택 조합이 40막까지 이어지고 빈 문장이 없는지 본다.  node test/check_diary18.js */
global.window = {};
require('../diary18.js');
const D = window.DIARY18, crypto = require('crypto');
let paths = 0; const whole = new Set(), ends = {}, perAct = Array.from({ length: 40 }, () => new Set()), lens = [];
const fail = (m, s) => { console.error('FAIL', m, JSON.stringify(s)); process.exit(1); };
const walk = (n, s, h) => {
  for (; n < D.total; n++) {
    const p = D.page(n, s);
    if (!p) fail('page ' + (n + 1), s);
    if (!p.body || !p.heading || /undefined|null|NaN|\[object|=>|\$\{/.test(p.body + p.heading + p.kicker)) fail('text ' + (n + 1), s);
    if (p.choice && !p.picked) {
      for (const o of p.choice.options) walk(n, D.pick(n, o.value, s), h);
      return;
    }
    const t = p.heading + p.body + (p.picked ? p.picked.line + p.picked.after : '');
    if (/undefined/.test(t)) fail('after ' + (n + 1), s);
    perAct[n].add(t); h += crypto.createHash('md5').update(t).digest('base64').slice(0, 8);
  }
  if (D.reach(s) !== 39) fail('reach', s);
  paths++; whole.add(crypto.createHash('md5').update(h).digest('base64'));
  const e = D.ending(s); if (!e) fail('ending', s);
  ends[e.no + ' ' + e.name + ' / ' + e.hand] = (ends[e.no + ' ' + e.name + ' / ' + e.hand] || 0) + 1;
};
walk(0, {}, '');
console.log({ 경로: paths, 서로다른일기: whole.size, 결말: Object.keys(ends).length, 서로다른장: perAct.reduce((a, x) => a + x.size, 0) });
console.log(perAct.map((x, i) => (i + 1) + ':' + x.size).join(' '));
console.log(ends);
