// ui/70-history.js — part of one shared scope: build.py joins ui/*.js in name order inside the IIFE opened in 00-core.js
// ---------- clan genealogy: the house as a tree, roots at the top ----------
function clanTree(c) {
  const W = P.W, M = W.people.filter(p => p.clan === c.id); if (!M.length) return '<p class="dim">남은 기록이 없습니다.</p>';
  const inM = new Map(M.map(p => [p.id, p])), heroes = new Set((W.heroes || []).map(h => h.id)), leaders = new Set(W.vils.map(v => v.leader));
  const up = (p) => p.parents.map(id => inM.get(id)).find(Boolean);
  // keep the line that matters when a house is big: the living, the remembered, and everyone above them
  let keep = new Set(M.map(p => p.id));
  if (M.length > 70) {
    keep = new Set();
    const mark = (p) => { while (p && !keep.has(p.id)) { keep.add(p.id); p = up(p); } };
    for (const p of M) if (p.nick || heroes.has(p.id) || leaders.has(p.id) || p.id === c.founder) mark(p);
    for (const p of M.filter(p => p.alive).slice(-40)) mark(p);
  }
  const N = M.filter(p => keep.has(p.id)), kids = new Map(N.map(p => [p.id, []])), roots = [];
  for (const p of N) { const u = up(p); if (u && kids.has(u.id)) kids.get(u.id).push(p); else roots.push(p); }
  const pos = new Map(); let leaf = 0, depthMax = 0;
  const place = (p, d) => { depthMax = Math.max(depthMax, d); const ks = kids.get(p.id).sort((a, b) => a.born - b.born); if (!ks.length) { pos.set(p.id, [leaf++, d]); return; } ks.forEach(k => place(k, d + 1)); const xs = ks.map(k => pos.get(k.id)[0]); pos.set(p.id, [(Math.min(...xs) + Math.max(...xs)) / 2, d]); };
  roots.sort((a, b) => a.born - b.born).forEach(r => place(r, 0));
  const CW = 58, RH = 52, w = Math.max(1, leaf) * CW + 10, h = (depthMax + 1) * RH + 10;
  let svg = '';
  for (const p of N) { const u = up(p); if (!u || !pos.has(u.id)) continue; const [x1, y1] = pos.get(u.id), [x2, y2] = pos.get(p.id); const X1 = x1 * CW + CW / 2 + 5, X2 = x2 * CW + CW / 2 + 5, Y1 = y1 * RH + 18, Y2 = y2 * RH + 10; svg += `<path d="M${X1} ${Y1}V${(Y1 + Y2) / 2}H${X2}V${Y2}" fill="none" stroke="#5a6290" stroke-width="1.5"/>`; }
  for (const p of N) {
    const [x, d] = pos.get(p.id), X = x * CW + CW / 2 + 5, Y = d * RH + 14, hero = heroes.has(p.id), lead = leaders.has(p.id);
    const col = hero ? '#ffd76a' : p.alive ? '#9ae0ff' : '#7a80a8';
    svg += `<g data-person="${p.id}" style="cursor:pointer"><title>${esc(p.name)}${p.nick ? ` '${esc(p.nick)}'` : ''} · ${p.alive ? Math.floor(P.ageOf(p)) + '세' : `${P.yearOf(p.died)}년에 떠남`}</title><circle cx="${X}" cy="${Y}" r="${p.id === c.founder ? 7 : 5}" fill="${col}" stroke="${lead ? '#fff' : 'none'}" stroke-width="2"/><text x="${X}" y="${Y + 17}" text-anchor="middle" font-size="12" fill="${p.alive ? '#e8ecff' : '#9aa0c8'}">${esc(p.name)}</text>${hero ? `<text x="${X}" y="${Y - 9}" text-anchor="middle" font-size="11" fill="#ffd76a">♛</text>` : ''}</g>`;
  }
  return `<div class="clan-tree"><svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(c.name)} 가문 족보">${svg}</svg></div><p class="hint">파란 점은 살아 있는 사람, 금빛은 영웅, 흰 테는 지금의 지도자입니다.${M.length > N.length ? ` 사람이 많아 살아 있는 줄기와 이름난 사람의 줄기만 그렸습니다(${N.length}/${M.length}명).` : ''}</p>`;
}
// ---------- a life on one line: birth to now (or the end), with its turning points ----------
const LIFE_MARK = [[/태어/, '#9ae0ff', '●'], [/(혼인|함께하기로|짝)/, '#ff8ab0', '♥'], [/(아이|낳)/, '#ffd0a0', '◆'], [P.LEADER_RE, '#ffd76a', '♛'], [/(별명|이름났)/, '#ffd76a', '★'], [/(발견|발명|찾아냄)/, '#e8f070', '✦'], [/(싸워|물리침|쓰러뜨림|전쟁|습격|결투|흉터)/, '#ff6a5a', '⚔'], [/(떠나|정착|옮겨)/, '#8ad0ff', '➜'], [/(앓|병)/, '#a0d070', '+']];
function lifeLine(p) {
  const end = p.alive ? P.day() : p.died, start = p.born, span = Math.max(1, end - start), W0 = 300, H0 = 46;
  let svg = `<line x1="8" y1="24" x2="${W0 - 8}" y2="24" stroke="#5a6290" stroke-width="3" stroke-linecap="round"/>`;
  const yrs = Math.floor(span / P.DPY);
  for (let a = 10; a < yrs - 8; a += 10) { const x = 8 + (a * P.DPY / span) * (W0 - 16); svg += `<line x1="${x}" y1="20" x2="${x}" y2="28" stroke="#3a4170"/><text x="${x}" y="42" font-size="9" text-anchor="middle" fill="#7a80a8">${a}</text>`; }
  for (const l of p.life) {
    const m = LIFE_MARK.find(([re]) => re.test(l.text)) || [null, '#c8ccf0', '·'], x = 8 + Math.max(0, Math.min(1, (l.d - start) / span)) * (W0 - 16);
    svg += `<text x="${x}" y="19" font-size="13" text-anchor="middle" fill="${m[1]}"><title>${P.dateStr(l.d)} · ${esc(l.text)}</title>${m[2]}</text>`;
  }
  svg += `<text x="${W0 - 8}" y="42" font-size="9" text-anchor="end" fill="#9aa0c8">${p.alive ? '지금' : '떠남'} ${yrs}세</text>`;
  return `<svg class="lifeline" width="100%" viewBox="0 0 ${W0} ${H0}" role="img" aria-label="생애 연표">${svg}</svg>`;
}
