// ui/30-panels.js — part of one shared scope: build.py joins ui/*.js in name order inside the IIFE opened in 00-core.js
// ---------- panels ----------
let panel = null, panelArg = null, panelT = 0;
function openPanel(kind, arg) { panel = kind; panelArg = arg; renderPanel(true); $('#panel').hidden = false; document.body.classList.add('panel-open'); hint(kind); }
function closePanel() { panel = null; $('#panel').hidden = true; document.body.classList.remove('panel-open'); }
const personLink = (id) => { const p = P.byId(id); return p ? `<a href="#" data-person="${p.id}" class="${p.alive ? '' : 'dead'}">${esc(p.name)}</a>` : ''; };
const villageLink = (id) => { const v = P.W.vils.find(x => x.id === id); return v ? `<a href="#" data-vil="${v.id}" class="${v.alive ? '' : 'dead'}">${esc(v.name)}</a>` : ''; };
function bar(label, v, color) { return `<div class="bar"><span>${label}</span><i><b style="width:${Math.max(0, Math.min(100, v))}%;background:${color}"></b></i><em>${Math.round(v)}</em></div>`; }
function portrait(p, scale = 5) {
  const u = Art.portraitURL(p, P);
  if (u) { const px = scale >= 5 ? 96 : 32; return `<img class="pix" src="${u}" width="${px}" height="${px}" alt="">`; }
  const c = document.createElement('canvas'); c.width = 16; c.height = 16;
  const dir = p.dir; p.dir = 0; c.getContext('2d').drawImage(Art.personSprite(p, P, 0, ''), 0, 0); p.dir = dir;
  return `<img class="pix" src="${c.toDataURL()}" width="${16 * scale}" height="${16 * scale}" alt="">`;
}
const TRAIT_WORDS = { curious: ['호기심 많음', '무덤덤함'], brave: ['용감함', '조심스러움'], social: ['사교적', '내성적'], diligent: ['부지런함', '느긋함'], kind: ['다정함', '차가움'], ambitious: ['야심만만', '욕심 없음'], jealous: ['질투가 많음', '너그러움'], faithful: ['신앙심 깊음', '믿지 않음'] };
const RARE = { genius: '천재', prophet: '예언자의 눈', mad: '광기' };
function traitText(p) {
  return Object.entries(p.traits).filter(([, v]) => v > .7 || v < .3).sort((a, b) => Math.abs(b[1] - .5) - Math.abs(a[1] - .5)).slice(0, 3).map(([k, v]) => TRAIT_WORDS[k] ? TRAIT_WORDS[k][v > .5 ? 0 : 1] : '').filter(Boolean).join(', ') || '평범함';
}
const nameOf = (p) => p.nick ? `<small class="nick">${esc(p.nick)}</small> ${esc(p.name)}` : esc(p.name);
function dreamText(p) {
  const d = p.dream; if (!d) return '';
  const D = P.DREAMS[d.k]; if (!D) return '';
  const tgt = d.k === 'revenge' && typeof d.target === 'number' ? (P.byId(d.target)?.name || P.W.vils.find(v => v.id === d.target)?.name || '') : '';
  const txt = d.k === 'revenge' ? `${tgt ? tgt + '에게 ' : ''}원수를 갚는 것${d.why ? ` (${d.why})` : ''}` : D.text;
  const tag = d.st === 'done' ? '<span class="good">✔ 이룬 꿈</span>' : d.st === 'lost' ? '<span class="dim">접어 둔 꿈</span>' : d.st === 'unmet' ? '<span class="bad">끝내 이루지 못한 꿈</span>' : '';
  return tag ? `${tag} · ${esc(txt)}` : esc(txt);   // a dream still alive needs no label
}
let peopleQ = '';
document.addEventListener('input', (e) => {
  if (e.target.dataset && e.target.dataset.vol) { setVol(e.target.dataset.vol, +e.target.value); return; }
  if (e.target.id !== 'people-q') return;
  peopleQ = e.target.value; const pos = e.target.selectionStart; renderPanel(false);
  const el = $('#people-q'); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch { } }
});
// how two places feel about each other, in words rather than a number pinned at the end of its scale
function relWord(r) {
  return r <= -70 ? '<span class="bad">철천지원수</span>' : r <= -40 ? '<span class="bad">원한이 깊음</span>' : r <= -15 ? '서먹함' : r < 15 ? '그저 그럼' : r < 40 ? '<span class="good">가까움</span>' : r < 70 ? '<span class="good">아주 가까움</span>' : '<span class="good">형제 같은 사이</span>';
}
// quick filters for the people window
const heroKin = (p) => (P.W.heroes || []).some(h => { const hp = P.byId(h.id); return hp && (p.parents.includes(h.id) || p.parents.some(id => (P.byId(id) || { parents: [] }).parents.includes(h.id))); });
const PFILTERS = {
  sick: ['아픈 사람', (p) => p.sick > 0], lead: ['지도자', (p) => P.W.vils.some(v => v.leader === p.id)], heroes: ['영웅의 자손', heroKin],
  kids: ['아이', (p) => P.ageOf(p) < 14], old: ['노인', (p) => P.ageOf(p) >= 60], single: ['혼자인 어른', (p) => P.ageOf(p) >= 18 && P.ageOf(p) < 60 && p.partner < 0],
  dream: ['꿈꾸는 사람', (p) => p.dream && p.dream.st === 'on'], nick: ['별명 있는 사람', (p) => !!p.nick],
};
let peopleF = null;
function recordsHtml() {
  const W = P.W, S = W.stats || { causes: {} }, live = P.alive();
  if (!S.warVil && W.wars.length) { const c = {}; for (const w of W.wars) for (const id of [w.a, w.b]) c[id] = (c[id] || 0) + 1; const t = Object.entries(c).sort((a, b) => b[1] - a[1])[0], v = W.vils.find(x => x.id === +t[0]); S.warVil = { name: v ? v.name : '?', n: t[1] }; }
  if (!S.bigVil) { const v = W.vils.filter(x => x.alive).sort((a, b) => P.members(b).length - P.members(a).length)[0]; if (v) S.bigVil = { name: v.name, n: P.members(v).length, y: P.yearOf(P.day()) }; }
  const row = (k, v) => `<tr><th>${k}</th><td>${v}</td></tr>`;
  const oldestLive = live.slice().sort((a, b) => a.born - b.born)[0];
  const clans = (W.clans || []).map(c => [c, live.filter(p => p.clan === c.id).length]).sort((a, b) => b[1] - a[1])[0];
  const oldV = W.vils.filter(v => v.alive).sort((a, b) => a.id - b.id)[0];
  let h = `<table class="rec">`;
  h += row('가장 많았던 인구', S.peak ? `${S.peak.n}명 (${S.peak.y}년)` : '-');
  h += row('가장 큰 마을', S.bigVil ? `${esc(S.bigVil.name)} ${S.bigVil.n}명 (${S.bigVil.y}년)` : '-');
  h += row('가장 오래 산 사람', S.oldest ? `${S.oldest.id >= 0 && P.byId(S.oldest.id) ? personLink(S.oldest.id) : esc(S.oldest.name)} ${S.oldest.age}세 (${S.oldest.y}년, ${esc(S.oldest.vil)})` : '-');
  h += row('지금 가장 나이 많은 사람', oldestLive ? `${personLink(oldestLive.id)} ${Math.floor(P.ageOf(oldestLive))}세` : '-');
  h += row('아이를 가장 많이 둔 사람', S.mostKids ? `${P.byId(S.mostKids.id) ? personLink(S.mostKids.id) : esc(S.mostKids.name)} ${S.mostKids.n}명` : '-');
  h += row('가장 큰 가문 (살아 있는)', clans && clans[1] ? `<a href="#" data-clan="${clans[0].id}">${esc(clans[0].name)}</a> ${clans[1]}명` : '-');
  h += row('가장 오래된 마을', oldV ? `${villageLink(oldV.id)} (${P.yearOf(oldV.founded || 0)}년부터)` : '-');
  h += row('전쟁이 가장 잦았던 마을', S.warVil ? `${esc(S.warVil.name)} ${S.warVil.n}번` : '-');
  h += row('영웅 · 동상', `${(W.heroes || []).length}명 · ${W.blds.filter(b => b.type === 'statue').length}개`);
  h += row('문명', (W.cycles || []).length ? `제${W.cycles.length + 1}문명 (무너짐 ${W.cycles.length}번)` : '제1문명');
  h += `</table>`;
  const causes = Object.entries(S.causes || {}).sort((a, b) => b[1] - a[1]).slice(0, 8), tot = causes.reduce((a, c) => a + c[1], 0) || 1;
  if (causes.length) h += `<h4>떠난 까닭</h4><div class="bars">${causes.map(([k, n]) => `<div><span>${esc(k)}</span><b style="width:${Math.max(2, n / causes[0][1] * 100)}%"></b><small>${n}명 · ${Math.round(n / tot * 100)}%</small></div>`).join('')}</div>`;
  h += `<p class="hint">떠난 까닭은 기록에 남아 있는 사람만 셉니다(오래전 이름 없이 떠난 이들은 빠져 있을 수 있습니다).</p>`;
  return h;
}
// a few words from the person themselves: what they are doing, wanting, fearing, and whom they love or can't stand
let talkMem = null;
function voiceOf(p) {
  const W = P.W, v = P.vilOf(p), age = P.ageOf(p), r = (a) => a[Math.floor(Math.random() * a.length)];
  const name = (id) => { const q = P.byId(id); return q ? q.name : null; };
  if (!p.alive) return `(${esc(p.name)}의 목소리는 이제 들리지 않습니다. 남은 것은 생애 기록뿐입니다.)`;
  if (age < 4) return r(['"…맘마!"', '"응애."', '"(손가락을 꼭 쥔다)"']);
  const lines = [];
  const act = p.act ? ({ farm: '밭일', chop: '나무하기', build: '집 짓기', hunt: '사냥', gather: '열매 따기', trade: '장사', explore: '탐험', work: '일', play: '놀이', sleep: '잠', eat: '밥' }[p.act.type] || null) : null;
  if (p.sick > 0) lines.push(r(['"몸이 좀 안 좋아. 열이 나는 것 같아."', '"기침이 멎질 않네…"']));
  else if (p.hunger < 30) lines.push(r(['"배가 고파서 아무 생각도 안 나."', '"오늘은 뭘 좀 먹을 수 있을까."']));
  else if (act) lines.push(`"지금은 ${act} 중이야${age < 14 ? '!' : '.'}"`);
  if (p.grief > 0 && p.griefFor && name(p.griefFor)) lines.push(`"${name(p.griefFor)}… 아직도 보고 싶어."`);
  if (p.dream && p.dream.st === 'on') lines.push(`"언젠가 꼭 ${esc(p.dream.text || p.dream.what || '꿈을 이룰')} 거야."`);
  const rel = Object.entries(p.rel || {}).map(([id, a]) => [+id, a]).filter(([id]) => P.byId(id) && P.byId(id).alive);
  const fav = rel.filter(([id]) => id !== p.partner).sort((a, b) => b[1] - a[1])[0], foe = rel.sort((a, b) => a[1] - b[1])[0];
  if (p.partner >= 0 && name(p.partner)) lines.push(r([`"${name(p.partner)} 없이는 하루도 못 살아."`, `"${name(p.partner)}${'랑'} 오래오래 같이 살고 싶어."`]));
  else if (fav && fav[1] > 40) lines.push(`"${name(fav[0])}, 정말 좋은 사람이야."`);
  if (foe && foe[1] < -30) lines.push(`"${name(foe[0])}… 그 이름은 꺼내지도 마."`);
  const leader = v && v.leader >= 0 && P.byId(v.leader);
  if (leader && leader.id !== p.id && Math.random() < .6) lines.push((p.rel[leader.id] || 0) > 10 ? `"${leader.name} 덕에 마을이 잘 돌아가지."` : (p.rel[leader.id] || 0) < -10 ? `"${leader.name} 같은 사람이 지도자라니, 참."` : `"${leader.name}? 그럭저럭 하는 것 같아."`);
  if (v && v.idea && age >= 16 && Math.random() < .5) lines.push(`"${P.IDEAS[v.idea].text}. 난 그렇게 믿어."`);
  if (v && v.faith >= 0 && p.traits.faithful > .7) { const m = W.myths.find(x => x.id === v.faith); if (m) lines.push(`"'${esc(m.name)}'께서 지켜보고 계셔."`); }
  if (!lines.length) lines.push(r(['"별일 없어. 오늘도 그냥 그렇지."', '"날씨 좋다, 그치?"', '"뭐 필요한 거 있어?"']));
  return lines.slice(0, 3).join(' ');
}
// windows that grew long fold their later sections; the first few stay open, and the viewer's choices are remembered
// the god's powers, in four kinds
const HAND_GROUPS = [['은혜', ['rain', 'heal', 'bless', 'calm', 'wanderer', 'golden', 'wisdom', 'revive']], ['계시', ['dream', 'prophecy']], ['벌', ['smite', 'plague', 'storm', 'discord']], ['땅', ['land', 'bridge', 'meteor']]];
const FOLD = { hand: ['추천', '세계의 걸음'], person: ['생애', '속마음', '인연', '신의 손'], vil: ['이웃과의 관계', '주민', '마을에 내리는 뜻', '다스림'], clan: ['족보', '이름난 사람'], faith: [] };
const folded = {};
// long windows are split into a few tabs; a section goes to the tab whose words its heading starts with, else the first
const TABS = {
  person: [['이야기', ['삶', '속마음', '생애', '한 사람의 생애']], ['사람들', ['가족', '인연', '가까운 사람들']], ['신의 손', ['신의 손']]],
  opts: [['기본', ['보는 방법', '흐름', '읽기 편하게']], ['세계', ['이야기꾼', '새 세계']], ['더 보기', ['AI 이야기꾼', '소리 크기']], ['도움말', ['조작법']]],
  vil: [['사람과 시설', ['살림과 사람 수', '주민', '시설', '오가는 길', '이 고장의 영웅']], ['다스림과 이웃', ['다스림', '이웃과의 관계', '최근의 큰 일', '최근의 해들', '전해 내려오는 이야기', '이 신앙']], ['신의 뜻', ['마을에 내리는 뜻']]],
};
const ptab = {};
function tabSections(html, kind) {
  const parts = html.split('<h4>'); if (parts.length < 3) return html;
  const T = TABS[kind], cur = Math.min(T.length - 1, ptab[kind] || 0), groups = T.map(() => []);
  for (const part of parts.slice(1)) { const head = part.slice(0, part.indexOf('</h4>')).replace(/<[^>]+>/g, '').trim(); let gi = T.findIndex(([, ks]) => ks.some(k => head.startsWith(k))); if (gi < 0) gi = 0; groups[gi].push('<h4>' + part); }
  const bar = `<div class="tabs ptabs">${T.map(([name], i) => groups[i].length ? `<button class="${i === cur ? 'on' : ''}" data-ptab="${kind}:${i}">${name}</button>` : '').join('')}</div>`;
  return parts[0] + bar + (groups[cur].length ? groups[cur].join('') : groups.find(g => g.length).join(''));
}
function foldSections(html, kind) {
  const parts = html.split('<h4>'); if (parts.length < 3) return html;
  let out = parts[0], anyOpen = false, firstAt = -1;
  for (const part of parts.slice(1)) {
    const end = part.indexOf('</h4>'); if (end < 0) { out += '<h4>' + part; continue; }
    const head = part.slice(0, end), body = part.slice(end + 5), key = kind + ':' + head.replace(/<[^>]+>/g, '').replace(/[0-9/·\s]+$/, '').trim();
    if (body.replace(/<[^>]+>/g, '').trim().length < 70 && !/<(ul|canvas|div class="(jobs|choices|cmds)")/.test(body)) { out += `<h4>${head}</h4>${body}`; continue; }   // a line or two: nothing to gain by folding it
    const open = folded[key] ?? (FOLD[kind].some(t => head.includes(t)) || (kind === 'hand' && innerHeight >= 760 && innerWidth >= 720 && head.includes('모든 손길')));   // room to spare: show every power
    if (open) anyOpen = true; else if (firstAt < 0 && folded[key] === undefined) firstAt = out.length;
    out += `<details class="fold" data-fold="${esc(key)}"${open ? ' open' : ''}><summary>${head}</summary>${body}</details>`;
  }
  if (!anyOpen && firstAt >= 0) out = out.slice(0, firstAt) + out.slice(firstAt).replace('<details class="fold"', '<details open class="fold"');   // never a wall of closed lids: open the first
  return out;
}
document.addEventListener('toggle', (e) => { const d = e.target; if (d.classList && d.classList.contains('fold')) folded[d.dataset.fold] = d.open; }, true);
// the person window's action row: follow, talk, carry the line
const ACTS = (p) => { const W = P.W; return `<div class="acts"><button class="btn" data-follow="${p.id}">${cam.follow && sel === p.id ? '따라가기 끄기' : '따라가기'}</button><button class="btn" data-talk="${p.id}">말 걸기</button><button class="btn" data-line="${W.line && !W.line.over && W.line.id === p.id ? 'off' : p.id}">${W.line && !W.line.over && W.line.id === p.id ? '대 잇기 그만' : '대를 이어 보기'}</button></div>${W.ai && W.ai['voice' + p.id] ? `<p class="story">“${esc(W.ai['voice' + p.id])}”</p>` : ''}${talkMem && talkMem.id === p.id && performance.now() - talkMem.at < 15000 ? `<p class="story talk">${talkMem.html}</p>` : ''}`; };
function renderPanel(first) {
  const W = P.W, body = $('#panel-body');
  const keepScroll = !first ? body.scrollTop : 0;
  let title = '', html = '';
  if (panel === 'people') {
    title = '주민';
    let vc = 0; const openVil = panelArg && panelArg.all;
    const al = P.alive().slice().sort((a, b) => a.vil - b.vil || (P.vilOf(b)?.leader === b.id) - (P.vilOf(a)?.leader === a.id) || a.born - b.born);
    html += `<input id="people-q" type="search" placeholder="이름·별명·가문·마을·직업으로 찾기" value="${esc(peopleQ)}" autocomplete="off">`;
    html += `<div class="filters">${Object.entries(PFILTERS).map(([k, f]) => `<button class="${peopleF === k ? 'on' : ''}" data-pf="${k}">${f[0]}</button>`).join('')}</div>`;
    const q = peopleQ.trim(), flt = PFILTERS[peopleF];
    if (q || flt) {
      const hit = (p) => { const v = P.vilOf(p); return (!flt || (p.alive && flt[1](p))) && (!q || [p.name, p.nick, P.clanName(p) && P.clanName(p) + ' 가문', v && v.name, P.jobName(p)].some(x => x && x.includes(q))); };
      const found = W.people.filter(hit).sort((a, b) => b.alive - a.alive || a.name.localeCompare(b.name)).slice(0, 80);
      html += `<p class="hint">${found.length >= 80 ? '80명 넘게' : found.length + '명'} 찾았습니다.</p>`;
      for (const p of found) { const v = P.vilOf(p); html += `<button class="row${p.alive ? '' : ' dead'}" data-person="${p.id}">${p.alive ? portrait(p, 2) : ''}<span><b>${nameOf(p)}</b><small>${p.alive ? Math.floor(P.ageOf(p)) + '세' : '고인'} · ${esc(P.clanName(p) ? P.clanName(p) + ' 가문' : '')} · ${esc(v ? v.name : '')}${p.alive ? ' · ' + (P.jobName(p) || '') : ''}</small></span></button>`; }
    } else html += `<p class="hint">이름을 누르면 상태창이 열립니다.</p>`;
    let lastV = null;
    for (const p of q || flt ? [] : al) {
      if (p.vil !== lastV) { lastV = p.vil; vc = 0; const v = P.vilOf(p); html += `<h3>${esc(v ? v.name : '떠돌이')} <small>${v ? P.members(v).length : ''}명</small></h3>`; }
      if (++vc > 40 && p.id !== sel && openVil !== p.vil) { if (vc === 41) { const v = P.vilOf(p); html += `<button class="row" data-allvil="${p.vil}"><span><small>…${v ? P.members(v).length - 40 : ''}명 더 보기</small></span></button>`; } continue; }
      const act = P.actText(p) ? P.actText(p) : p.act?.type === 'fest' ? P.FEST_TEXT[P.vilOf(p)?.fest?.k] || P.ACT_TEXT.fest : p.act?.type === 'habit' && p.habit ? P.HABITS[p.habit.k].act : P.ACT_TEXT[p.act?.type] || '쉬는 중';
      html += `<button class="row" data-person="${p.id}">${portrait(p, 2)}<span><b>${nameOf(p)}</b><small>${Math.floor(P.ageOf(p))}세 · ${P.jobName(p) || ''} · ${act}</small></span>${p.grief > 0 ? '<em class="tag grief">상중</em>' : ''}${p.sick ? '<em class="tag sick">병</em>' : ''}${p.id === sel ? '<em class="tag">▶</em>' : ''}</button>`;
    }
    const dead = q ? [] : W.people.filter(p => !p.alive).slice(-30).reverse();
    if (dead.length) html += `<details><summary>세상을 떠난 이들 (${W.people.filter(p => !p.alive).length})</summary>${dead.map(p => `<button class="row dead" data-person="${p.id}"><span><b>${nameOf(p)}</b><small>${P.dateStr(p.died)} · ${Math.floor(P.ageOf(p))}세 · ${esc(p.cause)}</small></span></button>`).join('')}</details>`;
  } else if (panel === 'person') {
    const p = P.byId(panelArg); if (!p) return closePanel();
    const v = W.vils.find(x => x.id === p.vil);
    title = p.alive ? '상태창' : '추억';
    const partner = p.partner >= 0 ? personLink(p.partner) : p.widowOf ? `${personLink(p.widowOf)} <span class="dim">(사별)</span>` : '없음';
    const kids = p.kids.map(personLink).join(', ') || '없음', parents = p.parents.filter((x, i, a) => a.indexOf(x) === i).map(personLink).join(', ') || '최초의 사람';
    const rels = Object.entries(p.rel).map(([id, a]) => [+id, a]).filter(([id]) => P.byId(id)).sort((a, b) => b[1] - a[1]);
    const relHtml = rels.slice(0, 4).map(([id, a]) => `<li>${personLink(id)} <span class="hearts">${'♥'.repeat(Math.max(0, Math.min(5, Math.floor(a / 20))))}${'♡'.repeat(5 - Math.max(0, Math.min(5, Math.floor(a / 20))))}</span></li>`).join('') + rels.filter(r => r[1] < -25).slice(-2).map(([id]) => `<li>${personLink(id)} <span class="bad">사이가 나쁨</span></li>`).join('');
    html += `<div class="status"><div class="frame">${portrait(p, 5)}</div><div><h3>${nameOf(p)} <small>#${String(p.id).padStart(6, '0')}</small></h3>
      <p>${Math.floor(P.ageOf(p))}세 · ${p.sex === 'm' ? '남' : '여'} · ${P.jobName(p) || ''}${p.alive ? '' : ' · <span class="bad">고인</span>'}</p>
      <p>${v ? villageLink(v.id) : ''}${P.clanName(p) ? ` · <a href="#" class="clan" data-clan="${p.clan}">${esc(P.clanName(p))} 가문</a>` : ''}${p.foreign ? ' · <span class="dim">바다 건너 온 사람</span>' : ''}${p.captive ? ' · <span class="bad">포로</span>' : ''}</p><p class="dim">성격: ${traitText(p)}${p.rare ? ` · <span class="rare">${RARE[p.rare]}</span>` : ''}${p.scars ? ` · 흉터 ${p.scars}` : ''}</p></div></div>`;
    if (!p.alive && p.epitaph) html += `<div class="epitaph">${esc(p.epitaph)}</div>`;
    let nearHtml = "";
    if (p.alive) {
      { const sc = (p.health + p.hunger + p.energy + p.social) / 4 - (p.sick ? 15 : 0) - (p.grief > 0 ? 15 : 0), m = sc >= 65 ? ['😊', '좋음'] : sc >= 45 ? ['🙂', '괜찮음'] : sc >= 25 ? ['😟', '지침'] : ['😣', '힘듦'];
        html += `<details class="mood"><summary>기분 <b>${m[0]} ${m[1]}</b> <span class="dim">· 몸 상태 보기</span></summary>${bar('건강', p.health, '#e05a5a') + bar('포만', p.hunger, '#e0a83a') + bar('기력', p.energy, '#4ab0e0') + bar('교류', p.social, '#8ad04a')}</details>`; }
      const act = P.actText(p) ? esc(P.actText(p)) : p.act?.type === 'fest' ? P.FEST_TEXT[v?.fest?.k] || P.ACT_TEXT.fest : p.act?.type === 'habit' && p.habit ? P.HABITS[p.habit.k].act : P.ACT_TEXT[p.act?.type] || '쉬는 중';
      html += `<dl><dt>지금</dt><dd>${act}${p.sick ? ' · <span class="bad">앓는 중</span>' : ''}${p.preg ? ' · 아이를 가짐' : ''}${p.grief > 0 ? ' · <span class="dim">상중</span>' : ''}</dd></dl>`;
      html += ACTS(p);
      html += `<h4>삶</h4><dl>${(() => { const wb = P.workOf(p), cls = P.classOf(p), out = [];
        if (wb) out.push(`<dt>일터</dt><dd>${esc(P.instName(wb, v))}${P.ownerOf(wb) === p ? ' <b>(주인)</b>' : P.ownerOf(wb) ? ` · 주인 ${personLink(P.ownerOf(wb).id)}` : ''}</dd>`);
        if (cls || p.noble) out.push(`<dt>살림</dt><dd>${p.noble ? '<b>귀족</b> · ' : ''}${cls ? P.CLASS_NAME[cls] : ''} <span class="dim">(${Math.round(p.coin || 0)}${P.coinName(v)})</span></dd>`);
        if (p.schooled && !p.grad && P.ageOf(p) < 19) out.push(`<dt>학교</dt><dd>${Math.max(1, Math.floor(P.ageOf(p)) - 6)}학년${p.teacher != null && P.byId(p.teacher) ? ` · 선생님 ${personLink(p.teacher)}` : ''}</dd>`);
        if (p.hobby && P.HOBBIES[p.hobby]) out.push(`<dt>취미</dt><dd>${P.HOBBIES[p.hobby].name}${v && (v.clubs || []).includes(p.hobby) ? ' · 동호회' : ''}</dd>`);
        { const al = P.alive(), near = (f) => al.filter(q => q !== p && f(q)).sort((a, b) => P.aff(p, b) - P.aff(p, a)).slice(0, 3);
          const co = p.work != null ? near(q => q.work === p.work) : [], cm = p.schooled ? near(q => q.schooled && Math.abs(q.schooled - p.schooled) < P.DPY && q.vil === p.vil) : [], cl = p.hobby ? near(q => q.hobby === p.hobby && q.vil === p.vil) : [];
          const parts = [co.length ? `동료 ${co.map(q => personLink(q.id)).join(', ')}` : '', cm.length ? `동창 ${cm.map(q => personLink(q.id)).join(', ')}` : '', cl.length ? `${P.HOBBIES[p.hobby].name} 친구 ${cl.map(q => personLink(q.id)).join(', ')}` : ''].filter(Boolean);
          if (parts.length) nearHtml = `<h4>가까운 사람들</h4><p>${parts.join('<br>')}</p>`; }
        if (p.jail > P.day()) out.push(`<dt>처지</dt><dd class="bad">감옥에 갇힘 (${Math.ceil((p.jail - P.day()) / P.DPY * 4)}철 남음)</dd>`);
        return out.join(''); })()}<dt>목표</dt><dd>${esc(p.goal)}</dd>${p.dream ? `<dt>꿈</dt><dd>${dreamText(p)}</dd>` : ''}${p.habit ? `<dt>습관</dt><dd>${esc(P.HABITS[p.habit.k].desc.replace(/(거닐|있|세|쉬|주)$/, m => ({ 거닐: '거닌다', 있: '있다', 세: '센다', 쉬: '쉰다', 주: '준다' })[m]))}</dd>` : ''}</dl>`;
      if (nearHtml) html += nearHtml;
      html += `<h4>신의 손 <small>이 사람을 움직입니다</small></h4><div class="cmds">
        <button class="btn" data-cmd="go">🎯 보낼 곳 고르기 (G)</button><button class="btn" data-cmd="work">일하러 보내기</button><button class="btn" data-cmd="rest">쉬게 하기</button>
        <button class="btn" data-cmd="meet">가장 아끼는 이를 만나게 하기</button><button class="btn" data-miracle="bless" ${((W.miracle || {}).bless != null && P.day() - W.miracle.bless < P.MIRACLES.bless.cd) || P.graceOf() < P.GRACE_COST.bless ? 'disabled' : ''}>축복하기 ✦${P.GRACE_COST.bless}</button><button class="btn" data-miracle="smite" data-on="1" ${((W.miracle || {}).smite != null && P.day() - W.miracle.smite < P.MIRACLES.smite.cd) || P.graceOf() < P.GRACE_COST.smite ? 'disabled' : ''}>벼락 내리기 ✦${P.GRACE_COST.smite}</button>${P.ageOf(p) >= 16 ? '<button class="btn" data-cmd="found">🎯 새 마을 세울 곳 고르기</button>' : ''}
        ${P.ageOf(p) >= 14 ? `<label class="dim">직업 바꾸기 <select data-cmdjob>${['', ...P.orderJobs(p)].map(j => `<option value="${j}">${j ? esc(P.jobName({ job: j, vil: p.vil })) : '고르기'}</option>`).join('')}</select></label>` : ''}</div>`;
    } else {
      { // one life on a card: the years, the trade, what they did, who they left
        const born = P.yearOf(p.born != null ? p.born : p.died - Math.floor(P.ageOf(p) * P.DPY)), keys = (p.life || []).filter(l => /됨|세움|발견|급제|뽑힘|이룸|차렸|완성|구함|다녀옴|건넘|이끌|영웅|기사|별명|주인|마침/.test(l.text)).slice(-5);
        const desc = (q, n = 0) => q.kids.map(P.byId).filter(Boolean).reduce((s, c) => s + 1 + (n < 2 ? desc(c, n + 1) : 0), 0);
        html += `<div class="lifecard"><b>${esc(p.name)}${p.nick ? ` <span class="dim">'${esc(p.nick)}'</span>` : ''}</b><br><span class="dim">${born}년 ~ ${P.yearOf(p.died)}년 · ${Math.floor(P.ageOf(p))}세 · ${esc(P.jobName(p) || '')} · ${esc(p.cause || '')}</span>
          ${keys.length ? `<ul>${keys.map(l => `<li>${esc(l.text)}</li>`).join('')}</ul>` : ''}<span class="dim">남긴 자손 ${desc(p)}명${p.hobby && P.HOBBIES[p.hobby] ? ` · 즐긴 것: ${P.HOBBIES[p.hobby].name}` : ''}</span></div>`; }
      if (P.reviveWho(p.id) === p) html += `<p><button class="btn" data-miracle="revive">이 사람을 되살린다</button></p>`;
      html += `<dl><dt>떠난 날</dt><dd>${P.dateStr(p.died)} · ${esc(p.cause)}</dd>${p.dream ? `<dt>꿈</dt><dd>${dreamText(p)}</dd>` : ''}</dl>`;
      html += `<h4>한 사람의 생애</h4><p class="story">${esc(W.ai && W.ai['life' + p.id] || p.story || P.lifeStory(p))}</p>${aiButton('life', p.id, W.ai && W.ai['life' + p.id] ? 'AI로 다시 쓰기' : 'AI로 생애 이야기 쓰기')}`;
    }
    { const th = p.alive ? p.thoughts : [], di = (p.diary || []).slice(-8).reverse();   // thoughts and diary are one inner voice
      const li = d => `<li><time>${P.dateStr(d.d)}</time>${esc(d.t)}</li>`;
      if (th.length || di.length) html += `<h4>속마음</h4>${th.length ? `<ul class="thoughts">${th.map(t => `<li>“${esc(t)}”</li>`).join('')}</ul>` : ''}${di.length ? `<ol class="diary">${di.slice(0, 3).map(li).join('')}</ol>${di.length > 3 ? `<details class="more"><summary class="dim">일기 ${di.length - 3}개 더</summary><ol class="diary">${di.slice(3).map(li).join('')}</ol></details>` : ''}` : ''}`; }
    html += `<h4>가족</h4><dl><dt>부모</dt><dd>${parents}</dd><dt>배우자</dt><dd>${partner}</dd><dt>자녀</dt><dd>${kids}</dd></dl><button class="btn sm" data-tree="${p.id}">가계도 보기</button>`;
    if (relHtml) html += `<h4>인연</h4><ul class="rels">${relHtml}</ul>`;
    { const recs = p.life.slice().reverse(), li = l => `<li><time>${P.dateStr(l.d)}</time>${esc(l.text)}</li>`;   // one 'life' section: the line, the story so far, the record
      html += `<h4>생애</h4>${lifeLine(p)}${p.alive && P.ageOf(p) >= 16 && p.life.length >= 3 ? `<p class="story">${esc(P.lifeStory(p).replace('꿈꿨지만, 이루지 못한 채 눈을 감았다', '꿈꾸지만 아직 이루지 못했다'))}</p>` : ''}<ol class="life">${recs.slice(0, 5).map(li).join('')}</ol>${recs.length > 5 ? `<details class="more"><summary class="dim">기록 ${recs.length - 5}개 더</summary><ol class="life">${recs.slice(5).map(li).join('')}</ol></details>` : ''}`; }
  } else if (panel === 'tree') {
    const p = P.byId(panelArg); if (!p) return closePanel();
    title = '가계도';
    const node = (x) => x ? `<span class="tn ${x.alive ? '' : 'dead'}">${personLink(x.id)}<small>${x.alive ? Math.floor(P.ageOf(x)) + '세' : `${P.yearOf(x.born) >= 1 ? P.yearOf(x.born) : '?'}–${P.yearOf(x.died)}년`}</small></span>` : '';
    const par = [...new Set(p.parents)].map(P.byId).filter(Boolean);
    const gp = par.flatMap(q => [...new Set(q.parents)].map(P.byId).filter(Boolean));
    const sp = P.byId(p.partner >= 0 ? p.partner : p.lastPartner ?? p.widowOf);
    const kids = p.kids.map(P.byId).filter(Boolean);
    html += `<p class="hint">이름을 누르면 그 사람의 상태창으로 갑니다.</p>`;
    if (gp.length) html += `<div class="tree-row"><em>조부모</em>${gp.map(node).join('')}</div>`;
    if (par.length) html += `<div class="tree-row"><em>부모</em>${par.map(node).join('')}</div>`;
    const sibs = par.length ? W.people.filter(q => q !== p && q.parents.length && q.parents.some(x => p.parents.includes(x))) : [];
    html += `<div class="tree-row me"><em>본인</em>${node(p)}${sp ? `<span class="amp">♥</span>${node(sp)}` : ''}</div>`;
    if (sibs.length) html += `<div class="tree-row"><em>형제자매</em>${sibs.map(node).join('')}</div>`;
    if (kids.length) html += `<div class="tree-row"><em>자녀</em>${kids.map(node).join('')}</div>`;
    const gk = kids.flatMap(k => k.kids.map(P.byId).filter(Boolean));
    if (gk.length) html += `<div class="tree-row"><em>손주</em>${gk.map(node).join('')}</div>`;
    const ggk = gk.flatMap(k => k.kids.map(P.byId).filter(Boolean));
    if (ggk.length) html += `<div class="tree-row"><em>증손</em>${ggk.map(node).join('')}</div>`;
  } else if (panel === 'chron') {
    title = '연대기';
    html += `<div class="tabs ptabs"><button class="${panel === 'chron' ? 'on' : ''}" data-p="chron">연대기</button><button class="${panel === 'world' ? 'on' : ''}" data-p="world">세계</button></div>`;   // the story window: chronicle and world under one roof
    const tab = panelArg === 'all' ? 'all' : panelArg === 'legend' ? 'legend' : 'main';
    html += `<div class="tabs"><button class="${tab === 'main' ? 'on' : ''}" data-chron="main">세계의 큰일</button><button class="${tab === 'all' ? 'on' : ''}" data-chron="all">모든 일</button><button class="${tab === 'legend' ? 'on' : ''}" data-chron="legend">전설과 신화</button></div>`;
    if (tab === 'legend') html += legendHtml();
    else {
      // the important list reaches back into the archive, so a long history keeps its old chapters here too
      const evs = (tab === 'main' ? P.allEvents() : W.events).filter(e => tab === 'all' || worldNews(e)).slice().reverse();
      let lastY = null;
      for (const e of evs.slice(0, tab === 'main' ? 700 : 400)) {
        const y = P.yearOf(e.d);
        if (y !== lastY) { lastY = y; const yn = W.years.find(x => x.y === y); html += `<h3 class="year">세계력 ${y}년 <small>${yn ? esc(yn.name) : '지금'}</small></h3>${yn ? (W.ai && W.ai['year' + y] ? `<p class="story">${esc(W.ai['year' + y])}</p>` : aiButton('year', y, '이 해를 이야기로 (AI)')) : ''}`; }
        const causes = (e.causes || []).map(id => P.eventById(id)).filter(Boolean);
        html += `<div class="ev imp${e.imp}" id="ev-${e.id}"><time>${P.SEASONS[P.seasonOf(e.d)]} ${P.sdayOf(e.d)}일</time><p>${linkify(e)}</p>${W.ai && W.ai['moment' + e.id] ? `<p class="story">${esc(W.ai['moment' + e.id])}</p>` : e.imp >= 3 ? aiButton('moment', e.id, '이 장면 이야기로 듣기') : ''}${causes.length ? `<div class="cause">${causes.map(c => `<a href="#" data-ev="${c.id}">← ${esc(shortText(c))}</a>`).join('')}</div>` : ''}</div>`;
      }
    }
  } else if (panel === 'bld') {
    // inside a building: who lives or works here, and what goes on
    const b = W.blds.find(x => x.id === panelArg); if (!b) return closePanel();
    const v = W.vils.find(x => x.id === b.vil), here = P.alive().filter(p => p.home === b.id), staff = P.alive().filter(p => p.work === b.id), inside = P.alive().filter(p => p.act && p.act.data && p.act.data.b === b.id);
    const BN = { house: '집', hut: '움막', shrine: '사당', temple: '신전', granary: '곳간', fire: '모닥불', well: '우물', factory: '공장', station: '역', tower2: '빌딩', statue: '동상', grave: '무덤', wall: '성벽', museum: '박물관' };
    title = b.type === 'inst' ? P.instName(b, v) : (here[0] ? `${here[0].name}네 ${BN[b.type] || '집'}` : BN[b.type] || b.type);
    html += `<p class="dim">${v ? villageLink(v.id) : ''}${b.empty >= 3 ? ' · <span class="bad">오래 비어 있음</span>' : ''}${(W.fires || []).some(f => f.b === b.id) ? ' · <span class="bad">불타는 중!</span>' : ''}</p>`;
    if (b.type === 'grave' && b.text) html += `<p class="story">“${esc(b.text)}”</p>`;
    if (b.type === 'inst') { const own = P.ownerOf(b); if (own) html += `<p>주인 ${personLink(own.id)}</p>`; if (staff.length) html += `<h4>일하는 사람 <small>${staff.length}</small></h4><ul class="rels">${staff.map(p => `<li>${personLink(p.id)} <span class="dim">${esc(P.jobName(p))}${p.act && p.act.type === 'work' ? ' · ' + esc(P.actText(p)) : ''}</span></li>`).join('')}</ul>`; }
    if (here.length) html += `<h4>사는 사람 <small>${here.length}</small></h4><ul class="rels">${here.map(p => `<li>${personLink(p.id)} <span class="dim">${Math.floor(P.ageOf(p))}세 · ${esc(P.actText(p) || P.jobName(p) || '')}</span></li>`).join('')}</ul>`;
    if (inside.length) html += `<h4>지금 여기 <small>${inside.length}</small></h4><p>${inside.slice(0, 12).map(p => personLink(p.id)).join(', ')}</p>`;
    if (!here.length && !staff.length && !inside.length && b.type !== 'grave') html += '<p class="dim">지금은 조용합니다.</p>';
  } else if (panel === 'vil') {
    const v = W.vils.find(x => x.id === panelArg); if (!v) return closePanel();
    const st = P.vilStats(v), era = Art.eraOf(v, P);
    title = v.city ? '도시' : '마을';
    html += `<div class="vil"><h3><i style="background:${v.color}"></i>${v.city ? '◆ ' : ''}${esc(v.name)}${v.city ? ' 시' : ''} <small>${P.ERA_NAMES[era]} 시대 · 세운 지 ${st.age}년</small></h3>
      ${v.alive ? '' : `<p class="bad">${v.merged ? `지금은 ${villageLink(v.merged)}의 한 동네` : '사라진 마을'}</p>`}
      ${(() => { const m = v.faith >= 0 && W.myths.find(x => x.id === v.faith); return m || v.idea ? `<p>${m ? `믿음 <a href="#" data-faith="${m.id}">'${esc(m.name)}'</a>` : ''}${m && v.idea ? ' · ' : ''}${v.idea ? `사상 <b>${P.IDEAS[v.idea].name}</b>` : ''}</p>` : ''; })()}
      ${(() => { // the town at a glance: who, how many, how they feel, what is happening now
        const un = v.unrest || 0, face = v.famine ? ['😣', '굶주림'] : un >= 60 ? ['😠', '들끓음'] : un >= 40 ? ['😟', '불만'] : st.mood >= 60 ? ['😊', '평온'] : ['🙂', '그럭저럭'];
        const war = (W.wars || []).some(w => !w.over && (w.a === v.id || w.b === v.id)), now = (W.fires || []).some(f => { const b = W.blds.find(x => x.id === f.b); return b && b.vil === v.id; }) ? '🔥 불이 났어요' : war ? '⚔ 전쟁 중' : W.crisis && (W.crisis.v === v.id || W.crisis.a === v.id) ? '⚖ 하늘의 선택을 기다려요' : W.prayer && W.prayer.v === v.id ? '🙏 기도하는 중' : v.fest ? '🎉 잔치 중' : v.campaign ? '🗳 선거철' : '';
        return `<div class="glance"><div><small>주민</small><b>${st.pop}명</b></div><div><small>${esc(P.leaderTitle(v))}</small><b>${v.leader >= 0 ? personLink(v.leader) : '없음'}</b></div><div><small>민심</small><b>${face[0]} ${face[1]}</b></div>${now ? `<div class="now2"><small>지금</small><b>${now}</b></div>` : ''}</div>
          <h4>살림과 사람 수</h4><p>${P.GOV_NAME[v.gov || 'chief']} · 어른 ${st.adults} · 아이 ${st.kids} · 노인 ${st.elders} · 집 ${st.houses}채</p>${bar('살림', st.mood, '#8ad04a')}<p>곡식 ${st.food} · 나무 ${st.wood} · 돌 ${st.stone}${v.famine ? ' · <span class="bad">기근</span>' : ''}</p>`; })()}
      ${(() => { const byName = {}; for (const [k, n] of Object.entries(st.jobs)) if (k !== 'child' && k !== 'elder') { const nm = P.JOBS[k] || k; byName[nm] = (byName[nm] || 0) + n; }   // same name, one row
        const rows = Object.entries(byName).sort((a, b) => b[1] - a[1]), top = rows.slice(0, 6), rest = rows.slice(6);
        return `<h4>하는 일</h4><div class="jobs">${top.map(([nm, n]) => bar(nm, n / Math.max(1, st.adults) * 100, '#4ab0e0').replace(/<em>\d+<\/em>/, `<em>${n}명</em>`)).join('')}</div>${rest.length ? `<p class="dim">그 밖에 ${rest.map(([nm, n]) => `${nm} ${n}`).join(' · ')}</p>` : ''}`; })()}
      ${v.districts && v.districts.length ? `<h4>동네</h4><p class="dim">옛 마을 ${v.districts.map(esc).join(', ')}이(가) 합쳐져 지금의 ${esc(v.name)}이(가) 되었다.</p>` : ''}
      ${st.rails.length ? `<h4>철도</h4><p>${st.rails.map(id => '🚂 ' + villageLink(id)).join(' · ')}</p>` : ''}
      ${st.clans.length ? `<h4>큰 가문</h4><p>${st.clans.map(c => `${esc(c.name)} 가문 ${c.n}명`).join(' · ')}</p>` : ''}
      <p class="techs"><em class="era">${P.ERA_NAMES[era]} 시대</em>${v.tech.map(k => `<em>${P.TECH[k].name}</em>`).join('')}</p>
      <div class="acts"><button class="btn" data-goto-vil="${v.id}">지도에서 보기</button></div></div>`;
    const famous = P.members(v).filter(p => p.nick || p.rare).slice(0, 8);
    if (famous.length) html += `<h4>이름난 사람들</h4><p>${famous.map(p => `${personLink(p.id)}${p.nick ? ` <span class="dim">'${esc(p.nick)}'</span>` : ''}`).join(' · ')}</p>`;
    const heroes = (W.heroes || []).filter(h => h.vil === v.id);
    {
      const sp = P.specialty(v), got = (v.got || []).map(k => P.GOODS[k]);
      const others = W.vils.filter(o => o.alive && o !== v);
      const rows = others.map(o => {
        const war = P.warOf(v, o), pact = P.pactOf(v, o), truce = P.truceOf(v, o), route = W.routes.find(r => (r.a === v.id && r.b === o.id) || (r.a === o.id && r.b === v.id));
        const lord = v.lord === o.id ? '이곳이 곡식을 바침' : o.lord === v.id ? '이곳에 곡식을 바침' : '';
        const r = Math.round(P.relation(v, o));
        const tag = war ? '<span class="bad">전쟁 중</span>' : pact ? '<span class="good">동맹</span>' : truce ? '<span class="dim">휴전</span>' : '';
        if (!war && !pact && !truce && !lord && !route && Math.abs(r) < 30) return null;
        const goods = route && route.g ? Object.entries(route.g).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => P.GOODS[k]).join('·') : '';
        return [war ? 0 : pact ? 1 : lord ? 2 : truce ? 3 : 4, -Math.abs(r), `<li>${villageLink(o.id)} ${tag}${lord ? ` <span class="dim">${lord}</span>` : ''}${route ? ` <span class="dim">· 교역 ${route.n}번${goods ? ` (${goods})` : ''}</span>` : ''} <span class="dim" title="마음 ${r > 0 ? '+' : ''}${r}">· ${relWord(r)}</span></li>`];
      }).filter(Boolean).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 8);
      html += `<h4>이웃과의 관계</h4>${P.wearyOf(v) ? '<p class="dim">오랜 싸움에 지쳐, 한동안 누구와도 칼을 들 마음이 없습니다.</p>' : ''}<p>상인이 지고 가는 물건: <b>${P.GOODS[sp]}</b>${got.length ? ` · 들어온 물건: ${got.join(', ')}` : ''}</p>${rows.length ? `<ul class="rels">${rows.map(r => r[2]).join('')}</ul>` : '<p class="dim">아직 이렇다 할 이웃이 없습니다.</p>'}`;
      { const gr = (v.grudges || []).filter(g => W.vils.find(o => o.id === g.vs)).slice(-3);   // old wounds, moved here from the world list
        if (gr.length) html += `<p class="dim">잊지 않은 일: ${gr.map(g => { const o = W.vils.find(x => x.id === g.vs); return `${esc(o.name)}과의 ${esc(g.why)} (${Math.floor((P.day() - g.d) / P.DPY)}년 전${g.written ? ', 글로 남음' : ''})`; }).join(' · ')}</p>`; }
    }
    if (v.alive && (P.ERAS.indexOf(era) >= 1 || P.members(v).length >= 15 || v.gov !== 'chief' && v.gov)) { const pol = P.policyOf(v), top = P.realmTop(v), vass = W.vils.filter(o => o.alive && o !== v && P.realmTop(o) === top).length, un = v.unrest || 0;
      html += `<h4>다스림</h4><p>${P.GOV_NAME[v.gov || 'chief']} · ${P.TAX_NAME[pol.tax]} · 방침: ${P.FOCUS_NAME[pol.focus] || pol.focus}</p>
        <p>민심 <span class="${un >= 60 ? 'bad' : un >= 40 ? 'warn' : 'good'}">${un >= 60 ? '들끓음' : un >= 40 ? '불만' : un >= 20 ? '그럭저럭' : '평온'}</span> ${v.taxed ? ` · <span class="dim">지난해 세금 ${v.taxed}${P.coinName(v)}</span>` : ''}</p>
        ${vass ? `<p>소속: <b>${esc(P.realmName(top))}</b>${top !== v ? ` <span class="dim">· 중심 ${villageLink(top.id)}</span>` : ` <span class="dim">· 거느린 마을 ${vass}곳</span>`}</p>` : ''}
        ${v.campaign ? `<p>🗳 선거철 — ${v.campaign.c.map(x => `${personLink(x.id)} <span class="dim">“${esc(P.PLEDGE[x.pledge])}”</span>`).join(' · ')}</p>` : v.gov === 'elect' && v.elected != null ? `<p class="dim">다음 선거까지 약 ${Math.max(0, Math.ceil((v.elected + P.DPY * 4 - P.day()) / P.DPY))}년</p>` : ''}`; }
    { const lines = [];
      for (const r of W.rails || []) { if (!r.done) continue; const st = P.railStops(r); if (!st.some(x => x.v === v.id)) continue; const names = st.map(x => (W.vils.find(o => o.id === x.v) || {}).name).filter(Boolean);
        lines.push(`🚂 ${esc(names.join(' – '))} <span class="dim">· ${r.idle ? '기관사가 없어 멈춤' : `기관사 ${r.drv >= 0 && P.byId(r.drv) ? personLink(r.drv) : '?'}`} · 지금 ${r.now || 0}명 탑승 · 지금까지 ${r.pax || 0}명 · 화물 ${Math.round(r.cargo || 0)}</span>`); }
      for (const bt of W.boats || []) { if (bt.a !== v.id && bt.b !== v.id) continue; const o = W.vils.find(x => x.id === (bt.a === v.id ? bt.b : bt.a)); if (o) lines.push(`⛵ ${esc(o.name)}까지 뱃길 <span class="dim">· ${bt.idle ? '뱃사공이 없어 묶여 있음' : `${bt.trips}번 오감`} · 화물 ${Math.round(bt.cargo || 0)}</span>`); }
      const cars = P.members(v).filter(p => p.vehicle).reduce((a, p) => (a[p.vehicle] = (a[p.vehicle] || 0) + 1, a), {});
      const VN = { horse: '말', bike: '자전거', car: '자동차', hover: '호버카' }, vs = Object.entries(cars).map(([k, n]) => `${VN[k] || k} ${n}`);
      if (vs.length) lines.push(`<span class="dim">탈것: ${vs.join(' · ')}</span>`);
      if (lines.length) html += `<h4>오가는 길</h4>${lines.map(l => `<p>${l}</p>`).join('')}`; }
    if (v.alive) { const war = (W.wars || []).some(w => !w.over && (w.a === v.id || w.b === v.id));
      html += `<h4>마을에 내리는 뜻</h4><div class="cmds"><button class="btn" data-vcmd="fest">잔치를 열게 하기</button><button class="btn" data-vcmd="go">🎯 모두 한곳으로 모으기</button><button class="btn" data-vcmd="work">모두 일하러</button><button class="btn" data-vcmd="rest">쉬는 날 주기</button>${war ? '<button class="btn" data-vcmd="peace">싸움 멈추기</button>' : ''}</div>`; }
    { const ins = W.blds.filter(b => b.vil === v.id && b.type === 'inst');
      if (ins.length) html += `<h4>시설 <small>${ins.length}곳</small></h4><ul class="rels">${ins.map(b => { const k = P.INST[b.kind], staff = k && k.job ? P.members(v).filter(p => p.job === k.job) : []; const own = P.ownerOf(b); return `<li><a href="#" data-bld="${b.id}"><b>${esc(P.instName(b, v))}</b></a>${own ? ` <span class="dim">· 주인 ${personLink(own.id)}</span>` : ''}${staff.length ? ` <span class="dim">· ${staff.slice(0, 4).map(p => personLink(p.id)).join(', ')}</span>` : k && k.job ? ' <span class="dim">· 일할 사람을 찾는 중</span>' : ''}</li>`; }).join('')}</ul>`; }
    const relics = (W.relics || []).filter(r => r.vil === v.id);
    if (relics.length) html += `<h4>${v.museum ? '박물관' : '옛 물건'} <small>${relics.length}점</small></h4><p>${relics.map(r => `'${esc(r.name)}' <span class="dim">(옛 ${esc(r.fromName)}, ${r.y}년)</span>`).join(' · ')}</p>`;
    if (heroes.length) html += `<h4>이 고장의 영웅</h4><p>${heroes.map(h => `${personLink(h.id) || esc(h.name)} <span class="dim">(${P.yearOf(h.d)}년)</span>`).join(' · ')}</p>`;
    const evs = P.allEvents().filter(e => e.v === v.id && e.imp >= 3).slice(-6).reverse();
    if (evs.length) html += `<h4>최근의 큰 일</h4><ul class="mem">${evs.map(e => `<li><a href="#" data-ev="${e.id}">${esc(e.text)}</a></li>`).join('')}</ul>`;
  } else if (panel === 'lines') {
    title = '대를 이은 이야기';
    const all = [...(W.lines || []), ...(W.line && !W.line.over ? [W.line] : [])].reverse();
    if (!all.length) html += '<p class="dim">아직 대를 이어 본 이야기가 없습니다. 사람 창의 \'대를 이어 보기\'로 시작할 수 있습니다.</p>';
    for (const L of all) {
      const root = P.byId(L.root), yrs = Math.floor(((L.end ?? P.day()) - L.start) / P.DPY);
      html += `<h4>${root ? esc(root.name) : '어느 사람'}에서 시작된 이야기 <small>${L.gen}대 · ${yrs}년${L.over ? '' : ' · 이어지는 중'}</small></h4><ol class="line-story">`;
      L.ids.forEach((id, i) => {
        const p = P.byId(id); if (!p) { html += `<li><span class="dim">(기록에서 지워진 사람)</span></li>`; return; }
        const big = p.life.filter(l => /혼인|함께하기로|아이|지도자|됨$|별명|발견|영웅|되고 싶어|축복|옮겨 감|단짝/.test(l.text)).slice(0, 3).map(l => esc(l.text)).join(' · ');
        html += `<li><a href="#" data-person="${p.id}" class="ph-row">${portrait(p, 2)}</a><div><b>${personLink(p.id)}</b> <small class="dim">${(L.how || [])[i] || (i ? '' : '처음')} · ${P.yearOf(p.born)}년${p.alive ? '~' : `–${P.yearOf(p.died)}년`}</small><p class="dim">${big || '조용히 살았다.'}</p></div></li>`;
      });
      html += `</ol>`;
    }
  } else if (panel === 'album') {
    title = '초상 앨범';
    const card = (id, cap) => { const p = P.byId(id); if (!p) return ''; return `<a href="#" class="ph" data-person="${p.id}">${portrait(p, 2)}<b>${esc(p.name)}</b><small>${cap}</small></a>`; };
    const L = W.line, sec = (h, items) => items.length ? `<h4>${h}</h4><div class="album">${items.join('')}</div>` : '';
    html += sec('대를 이어 본 사람들', L ? L.ids.map((id, i) => card(id, `${i + 1}번째${P.byId(id) && !P.byId(id).alive ? ' · 떠남' : ''}`)) : []);
    if ((W.lines || []).length || L) html += `<p><button class="btn sm" data-open="lines">대를 이은 이야기 모아 보기</button></p>`;
    // heroes of the last hundred years get a face; older ones have passed into legend
    const now = P.yearOf(P.day()), recent = (W.heroes || []).filter(h => now - P.yearOf(h.d) <= 100), legend = (W.heroes || []).filter(h => now - P.yearOf(h.d) > 100);
    html += sec('영웅 (지난 100년)', recent.slice(-20).map(h => card(h.id, `${P.yearOf(h.d)}년에 떠남`)));
    if (legend.length) html += `<p class="dim">전설 속 영웅 ${legend.length}명: ${legend.slice(-15).map(h => esc(h.name)).join(', ')}${legend.length > 15 ? ' …' : ''}</p>`;
    html += sec('지금의 지도자', W.vils.filter(v => v.alive && v.leader >= 0).slice(0, 24).map(v => card(v.leader, esc(v.name + ' ' + P.leaderTitle(v)))));
    html += sec('가문을 연 사람', (W.clans || []).filter(c => c.founder >= 0 && (c.fame >= 2 || c.leaders >= 2)).sort((a, b) => b.fame - a.fame).slice(0, 18).map(c => card(c.founder, `${esc(c.name)} 가문`)));
    html += sec('별명으로 불린 사람', P.alive().filter(p => p.nick).slice(0, 18).map(p => card(p.id, `'${esc(p.nick)}'`)));
    if (html.indexOf('class="album"') < 0) html += '<p class="dim">아직 앨범에 담을 만한 사람이 없습니다.</p>';
    html += '<p class="hint">얼굴을 누르면 그 사람의 창이 열립니다. 이미 오래전에 떠나 기록에서 지워진 사람은 보이지 않습니다.</p>';
  } else if (panel === 'clan') {
    const c = (W.clans || []).find(x => x.id === panelArg); if (!c) return closePanel();
    title = '가문';
    const live = P.alive().filter(p => p.clan === c.id), all = W.people.filter(p => p.clan === c.id);
    const byV = {}; for (const p of live) byV[p.vil] = (byV[p.vil] || 0) + 1;
    const parent = c.of && W.clans.find(x => x.id === c.of), kids = W.clans.filter(x => x.of === c.id);
    const rel = Object.entries(W.clanRel || {}).filter(([k]) => k.split('-').map(Number).includes(c.id)).map(([k, r]) => { const o = W.clans.find(x => x.id === k.split('-').map(Number).find(n => n !== c.id)); return o ? [o, r] : null; }).filter(Boolean);
    const allies = rel.filter(([, r]) => !r.feud && r.ties >= 2), foes = rel.filter(([, r]) => r.feud);
    html += `<div class="vil"><h3>${esc(c.name)} 가문 <small>${P.yearOf(c.d)}년부터${c.out ? ` · ${P.yearOf(c.endD)}년에 끊김` : ''}</small></h3>
      <p>처음 연 사람 ${c.founder >= 0 ? personLink(c.founder) || '<span class="dim">잊힌 이름</span>' : '<span class="dim">알 수 없음</span>'}${parent ? ` · ${esc(parent.name)} 가문에서 갈라짐 <a href="#" data-clan="${parent.id}">보기</a>` : ''}</p>
      <p>살아 있는 사람 ${live.length}명 · 기록에 남은 사람 ${all.length}명 · 이름 ${c.fame} · 지도자 ${c.leaders}명</p>
      ${Object.keys(byV).length ? `<p>사는 곳: ${Object.entries(byV).sort((a, b) => b[1] - a[1]).map(([id, n]) => `${villageLink(+id)} ${n}명`).join(' · ')}</p>` : ''}
      ${kids.length ? `<p>갈래: ${kids.map(k => `<a href="#" data-clan="${k.id}">${esc(k.name)}</a>`).join(' · ')}</p>` : ''}
      ${allies.length ? `<p class="good">사돈 가문: ${allies.map(([o]) => `<a href="#" data-clan="${o.id}">${esc(o.name)}</a>`).join(' · ')}</p>` : ''}
      ${foes.length ? `<p class="bad">원수 가문: ${foes.map(([o, r]) => `<a href="#" data-clan="${o.id}">${esc(o.name)}</a> <span class="dim">(${esc(r.feud.why)})</span>`).join(' · ')}</p>` : ''}</div>`;
    const known = all.filter(p => p.nick || (W.heroes || []).some(h => h.id === p.id) || W.vils.some(v => v.leader === p.id)).slice(-10);
    if (known.length) html += `<h4>이름난 사람</h4><p>${known.map(p => `${personLink(p.id)}${p.nick ? ` <span class="dim">'${esc(p.nick)}'</span>` : ''}${(W.heroes || []).some(h => h.id === p.id) ? ' <span class="good">영웅</span>' : ''}`).join(' · ')}</p>`;
    html += `<h4>족보</h4>${clanTree(c)}`;
    if (live.length) html += `<h4>지금 살아 있는 사람</h4><p>${live.slice(0, 30).map(p => personLink(p.id)).join(' · ')}${live.length > 30 ? ` <span class="dim">외 ${live.length - 30}명</span>` : ''}</p>`;
  } else if (panel === 'faith') {
    const m = W.myths.find(x => x.id === panelArg); if (!m) return closePanel();
    title = '신앙';
    const vs = W.vils.filter(v => v.alive && v.faith === m.id), home = W.vils.find(v => v.id === m.vil);
    const bel = vs.reduce((a, v) => a + P.members(v).length, 0);
    const shrines = W.blds.filter(b => b.type === 'shrine' && vs.some(v => v.id === b.vil)).length;
    const rivals = W.myths.filter(x => x !== m && W.vils.some(v => v.alive && v.faith === x.id)).map(x => [x, W.vils.filter(v => v.alive && v.faith === x.id).length]).sort((a, b) => b[1] - a[1]).slice(0, 4);
    html += `<div class="vil"><h3>'${esc(m.name)}' <small>${P.yearOf(m.d)}년, ${home ? villageLink(home.id) : '사라진 마을'}에서 생김</small></h3>
      <p class="story">${esc(m.story)}</p><p>금기: ${esc(m.taboo.text)}</p>
      ${m.founder >= 0 && P.byId(m.founder) ? `<p>처음 믿은 사람 ${personLink(m.founder)}</p>` : ''}
      <p>믿는 마을 ${vs.length}곳 · 믿는 사람 약 ${bel}명 · 사당 ${shrines}곳</p>
      ${vs.length ? `<p>${vs.map(v => villageLink(v.id)).join(' · ')}</p>` : '<p class="dim">이제 아무도 이 신을 모시지 않습니다.</p>'}</div>`;
    if (rivals.length) html += `<h4>다른 신앙</h4><p>${rivals.map(([x, n]) => `<a href="#" data-faith="${x.id}">'${esc(x.name)}'</a> <span class="dim">${n}곳</span>`).join(' · ')}</p><p class="hint">같은 신을 믿는 마을끼리는 가까워지고, 다른 신을 믿는 마을끼리는 서로 경계합니다. 상인들이 신앙을 실어 나릅니다.</p>`;
    const evs = P.allEvents().filter(e => ['myth', 'faith', 'schism'].includes(e.type) && e.text.includes(m.name)).slice(-8).reverse();
    if (evs.length) html += `<h4>이 신앙의 일</h4>${evs.map(e => `<p class="dim">${P.dateStr(e.d)} — ${linkify(e)}</p>`).join('')}`;
  } else if (panel === 'hand') {
    title = '손길';
    const ready = (k) => P.miracleReady(k), left = (k) => { const l = (W.miracle || {})[k]; return l == null ? 0 : Math.max(0, P.MIRACLES[k].cd - (P.day() - l)); };
    // one power as a button: its name and a star cost; why it can't be used, if it can't; what it does and costs behind ⓘ
    const mirBtn = (k, hot) => { const m = P.MIRACLES[k], can = m.at || k === 'bridge' ? null : P.miracleCan(k, sel, null), need = m.target && !can, cost = P.GRACE_COST[k] || 0, poor = P.graceOf() < cost;
      return `<div class="mir${hot ? ' hot' : ''}"><button class="btn" data-miracle="${k}" ${ready(k) && !need && !poor ? '' : 'disabled'}>${hot ? '🙏 ' : ''}${m.name}${m.at ? ' 🎯' : ''} <small class="cost">✦${cost}</small>${!ready(k) ? ` <small>(${left(k)}일 뒤)</small>` : poor ? ' <small>(믿음 부족)</small>' : need ? ' <small>(사람을 먼저)</small>' : ''}</button><button class="ibtn" data-mi="${k}" aria-label="설명">ⓘ</button><div class="mi-more">${m.tip ? `<small class="dim">${m.tip}</small>` : ''}<small class="price">대가: ${m.price}</small></div></div>`; };
    const target = sel ? P.byId(sel) : null;
    const htab = panelArg === 'goals' ? 'goals' : 'hand';
    html += `<div class="tabs"><button class="${htab === 'hand' ? 'on' : ''}" data-htab="hand">손길</button><button class="${htab === 'goals' ? 'on' : ''}" data-htab="goals">걸음과 업적 <small>${P.ACH.filter(a => (W.ach || {})[a[0]] != null).length}/${P.ACH.length}</small></button></div>`;
    if (htab === 'hand') {
    { const g = Math.floor(P.graceOf()), pr = W.prayer, pv = pr && W.vils.find(x => x.id === pr.v);
      if (W.scenario && W.scenario.k === 'faithless') html += `<div class="prayer"><b>믿음 없는 하늘</b> — 이번 도전에서는 손길을 쓸 수 없습니다. 그저 지켜보세요.</div>`;
      if (P.personaOf() !== 'none') html += `<p>사람들은 당신을 <b>${P.PERSONA[P.personaOf()]}</b>이라 부릅니다.</p>`;   // only once the sky has earned a name
      html += `<div class="grace"><b>믿음 ✦ ${g}</b> / ${P.GRACE_MAX}<div class="bar"><span style="width:${g}%"></span></div></div>`;
      if (pr && pv) html += `<div class="prayer"><b>🙏 ${esc(pv.name)}의 기도</b> — "${esc(P.PRAYERS[pr.k][0])}" <small class="dim">${(() => { const f = Math.max(0, Math.min(1, (pr.until - P.day()) / (pr.until - pr.d || 1))); return `<span class="tbar"><span style="width:${Math.round(f * 100)}%"></span></span>`; })()} 시간이 지나면 믿음이 흔들립니다 · 들어줄 손길: ${P.PRAYERS[pr.k][1].map(k => k === 'vpeace' ? '마을 창의 \'싸움 멈추기\'' : P.MIRACLES[k] ? P.MIRACLES[k].name : '').filter(Boolean).join(', ')}</small> <button class="btn" data-vil="${pv.id}">그 마을 보기</button></div>`; }
    html += `<p class="dim">손길엔 믿음 ✦이 들고, 대가가 따를 수도 있어요. ⓘ로 자세히 볼 수 있어요.${P.alive().length > 150 ? ' 사람이 많아질수록 손길값도 올라요.' : ''}</p>
      ${(() => { // a few powers up front: the ones that answer the prayer first, then the gentle everyday ones; everything else folds away
        const pr = W.prayer && P.PRAYERS[W.prayer.k] ? P.PRAYERS[W.prayer.k][1].filter(k => P.MIRACLES[k]) : [];
        const rec = [...new Set([...pr, 'rain', 'heal', 'bless', 'calm', 'dream'])].filter(k => P.MIRACLES[k] && !P.MIRACLES[k].hidden).slice(0, 4);
        return `<h4>추천 손길</h4><div class="hand">${rec.map(k => mirBtn(k, pr.includes(k))).join('')}</div>`; })()}
      <h4>모든 손길</h4>${HAND_GROUPS.map(([gname, keys]) => `<p class="hgroup">${gname}</p><div class="hand">${keys.filter(k => P.MIRACLES[k] && !P.MIRACLES[k].hidden).map(k => mirBtn(k)).join('')}</div>`).join('')}
      <p class="dim">꿈은 ${target && target.alive ? `지금 고른 ${esc(target.name)}에게` : '아무에게나'} 내립니다. 지금까지 내린 손길: ${W.divine || 0}번</p>`;
    const owed = (W.later || []).filter(l => l.k === 'price' && P.MIRACLES[l.m]);
    if (owed.length) html += `<h4>아직 치르지 않은 대가 <small>${owed.length}</small></h4>${owed.slice(0, 6).map(l => `<p class="dim">${esc(P.MIRACLES[l.m].name)} — ${l.d - P.day() <= 3 ? '곧' : `${Math.max(1, Math.round((l.d - P.day()) / P.DPY * 4))}철 안에`}찾아올 수 있음</p>`).join('')}`;
    const debts = (W.events || []).filter(e => e.type === 'price').slice(-4).reverse();
    if (debts.length) html += `<h4>치른 대가</h4>${debts.map(e => `<p class="dim">${P.dateStr(e.d)} — ${esc(e.text)}</p>`).join('')}`;
    } else {
    if (W.scenario) { const S0 = P.SCENARIOS[W.scenario.k]; html += `<div class="prayer"><b>🎯 도전: ${esc(S0.name)}</b> — ${esc(S0.goal)} <small class="dim">${W.scenario.done ? (W.scenario.done === 'win' ? '성공!' : '실패') : `${P.yearOf(P.day())}년째 진행 중`}</small></div>`; }
    { const ms = P.milesView(), sg = W.saga;
      html += `<h4>세계의 걸음 <small>${ms.filter(m => m.done != null).length}/${ms.length}</small></h4><p class="dim">세계가 넘을 큰 고비들. 넘을 때마다 믿음 ✦20.</p><ul class="miles">${ms.map(m => `<li>${m.done != null ? '✔' : '○'} <b>${m.name}</b>${m.done != null ? ` <span class="dim">${m.done >= 0 ? P.yearOf(m.done) + '년' : '이미 이룸'}</span>` : `<span class="bar"><span style="width:${Math.round(m.p * 100)}%"></span></span><span class="dim">${Math.round(m.p * 100)}%</span>`}</li>`).join('')}</ul>`;
      if (sg) html += `<p>📜 지금 펼쳐지는 큰 이야기: <b>${esc(P.SAGAS[sg.k].name)}</b></p>`; }
    const ach = W.ach || {}, done = P.ACH.filter(a => ach[a[0]] != null).length;
    html += `<h4>업적 <small>${done}/${P.ACH.length}</small></h4><ul class="ach">${P.ACH.map(([k, name, desc]) => `<li class="${ach[k] != null ? 'done' : ''}"><b>${ach[k] != null ? '★' : '☆'} ${name}</b> <span class="dim">${desc}${ach[k] != null ? ` · ${ach[k]}년에 이룸` : ''}</span></li>`).join('')}</ul>`;
    const best = goalsEver(); if (best.size) html += `<p class="dim">모든 세계를 통틀어 이룬 것: ${best.size}/${P.ACH.length}</p>`;
    }
  } else if (panel === 'world') {
    title = '세계';
    html += `<div class="tabs ptabs"><button class="${panel === 'chron' ? 'on' : ''}" data-p="chron">연대기</button><button class="${panel === 'world' ? 'on' : ''}" data-p="world">세계</button></div>`;   // the story window: chronicle and world under one roof
    const wtab = panelArg === 'hist' ? 'hist' : panelArg === 'rec' ? 'rec' : 'world';
    const vs = W.vils.filter(v => v.alive);
    const cl = W.climate ? { cold: '추운 기후', warm: '따뜻한 기후', normal: '고른 기후' }[W.climate.k] : '';
    html += `<p>${P.dateStr(P.day())} · 인구 ${P.alive().length}명 · 마을 ${vs.length}곳 · ${cl}</p><p class="dim">지금까지 ${W.people.length}명이 태어나거나 찾아왔고, ${W.people.filter(p => !p.alive).length}명이 세상을 떠났다.</p>`;
    { const eras = {}; for (const v of vs) { const e = Art.eraOf(v, P); eras[e] = (eras[e] || 0) + 1; }
      const EN = { stone: '석기', ancient: '고대', medieval: '중세', industrial: '산업', modern: '현대', future: '미래' }, tops = vs.filter(v => v.lord < 0 && vs.some(o => o !== v && P.realmTop(o) === v));
      const cells = [['시대', Object.entries(eras).map(([k, n]) => `${EN[k] || k} ${n}`).join(' · ')], ['전쟁', `${(W.wars || []).filter(w => !w.over).length}곳`], ['나라', tops.length ? tops.map(v => esc(P.realmName(v))).join(', ') : '아직 없음'], ['선거하는 마을', `${vs.filter(v => v.gov === 'elect').length}곳`], ['믿음', `✦ ${Math.floor(P.graceOf())}`], ['기도', W.prayer ? esc((W.vils.find(v => v.id === W.prayer.v) || {}).name || '') + '에서' : '없음'], ['큰 이야기', W.saga ? esc(P.SAGAS[W.saga.k].name) : '없음'], ['하늘의 이름', P.PERSONA[P.personaOf()]], ...(W.scenario ? [['도전', `${P.SCENARIOS[W.scenario.k].name}${W.scenario.done ? (W.scenario.done === 'win' ? ' · 성공' : ' · 실패') : ''}`]] : []), ['불안한 마을', `${vs.filter(v => (v.unrest || 0) >= 45).length}곳`]];
      html += `<div class="board">${cells.filter(([, v]) => !/^(0곳|없음|아직 없음|말 없는 하늘)$/.test(String(v))).map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('')}</div>`; }   // only what has something to say
    html += `<div class="tabs"><button class="${wtab === 'world' ? 'on' : ''}" data-wtab="world">지금의 세계</button><button class="${wtab === 'hist' ? 'on' : ''}" data-wtab="hist">남기고 나누기</button><button class="${wtab === 'rec' ? 'on' : ''}" data-wtab="rec">기록실</button></div>`;
    if (wtab === 'rec') html += recordsHtml();
    else if (wtab === 'hist') {
      html += `<p><button class="btn" id="replay-btn">▶ 역사 다시 보기</button> <span class="dim">${(W.hist || []).length}년치 기록</span></p>
      <p><button class="btn" data-album="1">초상 앨범 보기</button></p>
      <h4>남기고 나누기</h4><p class="share"><button class="btn" id="card-btn">장면 카드 저장</button><button class="btn" id="gif-btn">움직이는 그림(4초)</button><button class="btn" id="book-btn">역사책 내려받기</button><button class="btn" id="link-btn">이 세계 링크 복사</button></p><p class="dim" id="share-msg">같은 씨앗(${W.seed})과 이야기꾼으로 시작하면 같은 땅에서 시작합니다. 그 뒤의 역사는 매번 조금씩 달라집니다.</p>`;
      const named = W.years.filter(y => y.name).slice(-12).reverse();
      html += timelineHtml();
      if (named.length) html += `<h4>최근의 해들</h4><p>${named.map(y => `${y.y}년 「${esc(y.name)}」`).join(' · ')}</p>`;
    } else {
    { const cnt = {}; for (const v of W.vils) if (v.alive) { const e = Art.eraOf(v, P); cnt[e] = (cnt[e] || 0) + 1; }
      html += `${(W.cycles || []).length ? `<p>지금은 <b>제${W.cycles.length + 1}문명</b>입니다. ${W.cycles.map(c => `${c.y}년 「${esc(c.name)}」로 무너짐(당시 ${c.peak}명)`).join(' · ')}</p>` : ''}<p class="hint">시대는 마을마다 다릅니다. 화면 위쪽과 연표의 시대는 가장 앞선 마을을 따르고, 건물·옷차림·소리는 각 마을의 시대를 따릅니다.</p>`; }
    html += `<canvas id="pop-chart" class="pix" width="320" height="80"></canvas>`;
    html += `<h4>세계 지도</h4><p class="share"><button class="btn sm" data-wmap="1">관계</button><button class="btn sm" data-wmap="2">신앙</button><button class="btn sm" data-wmap="0">땅만</button></p><canvas id="world-map" class="pix" style="width:100%;max-width:480px;image-rendering:pixelated"></canvas><p class="hint">관계: 금빛 점선 교역 · 초록 동맹 · 빨강 전쟁 · 회색 조공. 신앙: 같은 색은 같은 신을 믿는 마을.</p>`;
    const clans = (W.clans || []).map(c => [c, P.alive().filter(p => p.clan === c.id).length]).filter(([, n]) => n >= 3).sort((a, b) => (b[0].fame * 3 + b[1]) - (a[0].fame * 3 + a[1])).slice(0, 6);
    if (clans.length) html += `<h4>이름난 가문</h4><p>${clans.map(([c, n]) => `<a href="#" data-clan="${c.id}">${esc(c.name)} 가문</a> <span class="dim">${n}명${c.leaders ? ` · 지도자 ${c.leaders}명` : ''}</span>`).join(' · ')}</p>`;
    const an = (W.animals || []).reduce((a, x) => (a[x.k] = (a[x.k] || 0) + 1, a), {});
    html += `<p class="dim">들짐승: ${Object.entries(an).map(([k, n]) => `${P.ANIMAL[k].name} ${n}`).join(' · ') || '없음'}</p>`;
    { const big = vs.slice().sort((a, b) => P.members(b).length - P.members(a).length);   // one line per village; the village window holds the rest
      html += `<h4>마을들 <small class="dim">${vs.length}곳 · 누르면 자세히</small></h4><ul class="vlist">${big.map(v => {
        const flags = [v.famine ? '<span class="bad">기근</span>' : '', (W.wars || []).some(w => !w.over && (w.a === v.id || w.b === v.id)) ? '<span class="bad">⚔ 전쟁</span>' : '', v.lord >= 0 ? '<span class="dim">조공</span>' : ''].filter(Boolean).join(' ');
        return `<li><i style="background:${v.color}"></i>${villageLink(v.id)} <span class="dim">${P.members(v).length}명 · ${P.ERA_NAMES[Art.eraOf(v, P)]}${v.leader >= 0 ? ` · ${P.leaderTitle(v)} ${esc(P.byId(v.leader)?.name || '')}` : ''}</span> ${flags}</li>`; }).join('')}</ul>`; }
    const wars = (W.wars || []).filter(w => !w.over);
    if (wars.length) html += `<p class="bad">지금 싸우는 중: ${wars.map(w => `${esc(W.vils.find(v => v.id === w.a)?.name)} ⚔ ${esc(W.vils.find(v => v.id === w.b)?.name)}`).join(', ')}</p>`;
    const gone = W.vils.filter(v => !v.alive); if (gone.length) html += `<p class="dim">사라진 마을: ${gone.map(v => esc(v.name)).join(', ')}</p>`;
    }
  } else if (panel === 'opts') {
    title = '설정';
    const key = store.get('pandora.aikey') || '';
    html += `<h4>이야기꾼</h4><p class="dim">세계에 어떤 사건이 얼마나 자주 찾아올지 정합니다.</p><div class="choices">${Object.entries(P.TELLERS).map(([k, t]) => `<button class="choice ${W.teller === k ? 'on' : ''}" data-teller="${k}"><b>${t.name}</b><small>${t.desc}</small></button>`).join('')}</div>
      <h4>보는 방법</h4><div class="acts"><button class="btn" id="doc-toggle">${doc.on ? '다큐 모드 끄기' : '다큐 모드 켜기'}</button><button class="btn" id="snd-toggle">${snd.on ? '소리 끄기' : '소리 켜기'}</button></div>
      <p class="dim">다큐 모드: 카메라가 지금 이야기가 있는 사람을 스스로 찾아가고, 화면 위에 자막이 뜹니다.</p>
      <h4>AI 이야기꾼 (1%)</h4><p class="dim">세계는 전부 코드로 움직입니다. AI는 원할 때만, 생애 이야기·한 해의 이야기·속마음을 글로 풀어 줍니다. Anthropic API 키가 필요하며, 키는 이 기기의 브라우저에만 저장됩니다.</p>
      <div class="row2"><input id="ai-key" type="password" placeholder="sk-ant-..." value="${esc(key)}" autocomplete="off"><button class="btn" id="ai-save">저장</button></div>
      <p><button class="btn" id="ai-auto">${store.get('pandora.aiauto') === '1' ? '큰 순간 자동 이야기 끄기' : '큰 순간 자동 이야기 켜기'}</button></p>
      <p class="dim">켜면 새 시대, 도시 탄생, 철도 개통, 선거, 합병 같은 큰 순간마다 AI가 그 장면을 3~4문장으로 그려 대화창과 연대기에 남깁니다(20초에 한 번까지).</p>
      <h4>새 세계</h4><p class="dim">지금 세계는 자동 저장됩니다. 씨앗 숫자가 같으면 같은 땅에서 시작합니다.</p>
      <div class="row2"><input id="seed-in" inputmode="numeric" value="${Math.floor(Math.random() * 99999)}"><button class="btn" id="new-world">새 세계 만들기</button></div>
      <h4>소리 크기</h4><div class="vols">${[['amb', '주변 소리 (비·바람·바다·도시)'], ['fx', '작은 소리 (발소리·망치·종)'], ['mel', '아침 가락과 미래의 화음']].map(([k, n]) => `<label>${n}<input type="range" min="0" max="1" step="0.05" value="${vols()[k]}" data-vol="${k}"></label>`).join('')}</div>
      <h4>흐름</h4><p><button class="btn" data-tool="mini-tog">${document.body.classList.contains('mini-on') ? '✔ ' : ''}작은 지도</button></p><p><button class="btn" id="autopause-toggle">${store.get('pandora.autopause') === '1' ? '✔ ' : ''}큰 일이 생기면 멈추기</button> <span class="dim">갈림길·큰 이야기·봉기·기도·전쟁</span></p><p>알림: ${[['quiet', '조용히'], ['normal', '보통'], ['all', '다 보기']].map(([k, n]) => `<button class="btn${(store.get('pandora.noise') || 'normal') === k ? ' on' : ''}" data-noise="${k}">${n}</button>`).join(' ')} <span class="dim">조용히: 큰일과 고른 사람 소식만, 오늘의 이야기 카드 없음</span></p><h4>읽기 편하게</h4><p><button class="btn" id="big-toggle">${document.body.classList.contains('big') ? '글자 보통으로' : '글자 크게'}</button> <button class="btn" id="cb-toggle">${document.body.classList.contains('cb') ? '✔ ' : ''}색 구별 돕기</button></p><h4>조작법</h4><ul class="dim help"><li>드래그로 지도 이동, 휠·두 손가락으로 확대</li><li>키보드: P 주민 · C 연대기 · W 세계 · H 손길 · O 설정 · M 세계 지도 · F 따라가기 · L 대 잇는 사람 · , . 이전/다음 사람 · 화살표 지도 이동</li><li>사람을 누르면 상태창, 깃발을 누르면 마을 정보</li><li>스페이스: 멈춤 / 1~4: 속도 / D: 다큐 모드 / G: 고른 사람을 보낼 곳 고르기 / Esc: 고르기 취소</li>
        <li>건물을 누르면 그 안에 사는 사람·일하는 사람이 보입니다</li>
        <li>🎯 표시가 있는 손길과 명령은 누른 뒤 지도에서 곳을 고릅니다</li>
        <li>손길에는 믿음(✦)이 듭니다. 믿는 사람·사원이 많을수록, 기도를 들어줄수록 차오릅니다</li>
        <li>사람 창의 '신의 손'에서 한 사람을, 마을 창의 '마을에 내리는 뜻'에서 마을 전체를 움직일 수 있습니다</li>
        <li>마을 창 '다스림'에서 세금·방침·민심·선거·소속 나라를, '오가는 길'에서 기차·뱃길·탈것을 봅니다</li>
        <li>손길 창 '걸음과 업적' 탭에 세계의 걸음과 지금 펼쳐지는 큰 이야기가 있습니다</li><li>⚖ 하늘의 선택 카드가 뜨면 고르세요. 한 철이 지나면 세계가 스스로 정합니다</li></ul>
      <p class="dim">현재 씨앗: ${W.seed}</p><p><a href="../../w/pandora/">← MOBYDEEEP 작업물로 돌아가기</a></p>`;
  }
  if (TABS[panel]) html = tabSections(html, panel);
  if (FOLD[panel]) html = foldSections(html, panel);
  { const heads = [...html.matchAll(/data-fold="([^"]+)"/g)].map(m => m[1]);   // a row of shortcuts at the top of long windows
    if (heads.length >= 9) html = `<nav class="jump">${heads.map(k => `<button class="chip" data-jump="${esc(k)}">${esc(k.split(':').slice(1).join(':'))}</button>`).join('')}</nav>` + html; }
  $('#panel-title').textContent = title; body.innerHTML = html; document.querySelectorAll('.pmenu [data-p]').forEach(b => b.classList.toggle('on', b.dataset.p === panel || (panel === 'world' && b.dataset.p === 'chron')));
  if (panel === 'world' && panelArg !== 'hist' && panelArg !== 'rec') { popChart(); worldMap(MINI.wmap ?? 1); }
  if (!first) body.scrollTop = keepScroll;
  if (first && panel === 'chron' && typeof panelArg === 'number') { const el = document.getElementById('ev-' + panelArg); if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('flash'); } }
}
function legendHtml() {
  const W = P.W, now = P.day();
  let h = '';
  const myths = W.myths || [];
  if (myths.length) h += `<h4>신화</h4>` + myths.slice().reverse().slice(0, 12).map(m => `<div class="ev imp3"><p><b><a href="#" data-faith="${m.id}">'${esc(m.name)}'</a></b> — ${esc(m.story)}</p><p class="dim">금기: ${esc(m.taboo.text)} · 믿는 마을 ${m.believers.map(id => esc(W.vils.find(v => v.id === id)?.name || '')).filter(Boolean).join(', ') || '없음'}</p>${W.ai && W.ai['myth' + m.id] ? `<p class="story">${esc(W.ai['myth' + m.id])}</p>` : aiButton('myth', m.id, '신화 원문 쓰기 (AI)')}</div>`).join('');
  const old = W.events.filter(e => e.imp === 3 && now - e.d > P.DPY * 15 && !['tech', 'build', 'spread', 'leader', 'place', 'fest', 'birth'].includes(e.type)).slice(-14).reverse();
  if (old.length) h += `<h4>전해 내려오는 이야기</h4>` + old.map(e => `<div class="ev"><time>${Math.floor((now - e.d) / P.DPY)}년 전</time><p>옛날, ${linkify(e)}</p></div>`).join('');
  const pl = W.places || [];
  if (pl.length) h += `<h4>이름 붙은 땅</h4><ul class="places">${pl.slice().reverse().map(x => `<li><a href="#" data-place="${x.id}">${esc(x.name)}</a>${x.ev ? ` <a href="#" data-ev="${x.ev}" class="dim">왜?</a>` : ''}</li>`).join('')}</ul>`;
  const ru = W.ruins || [];
  if (ru.length) h += `<h4>폐허</h4><ul class="places">${ru.map(r => `<li>옛 ${esc(r.name)} <span class="dim">(${P.yearOf(r.d)}년 ${esc(r.why || '')}${r.written ? ', 글이 새겨져 있음' : ''})</span></li>`).join('')}</ul>`;
  return h || '<p class="dim">아직 전설이 될 만큼 오래된 일이 없습니다. 세월이 흘러야 합니다.</p>';
}
function shortText(e) { return e.text.length > 26 ? e.text.slice(0, 25) + '…' : e.text; }
function linkify(e) {
  let t = esc(e.text);
  for (const id of e.who) { const p = P.byId(id); if (p) t = t.replace(esc(p.name), personLink(id)); }
  return t;
}
// the whole history in one strip: people per year, with each new age marked
const ERA_COL = { stone: '#a08060', ancient: '#d8b060', medieval: '#8a9ab0', industrial: '#c0604a', modern: '#4ab0e0', future: '#5ae6f0' };
function popChart() {
  const c = document.getElementById('pop-chart'); if (!c) return;
  const g = c.getContext('2d'), data = P.W.pop; g.fillStyle = '#0b1230'; g.fillRect(0, 0, 320, 80);
  if (data.length < 2) return;
  const max = Math.max(10, ...data.map(d => d[1]));
  g.strokeStyle = '#2a3a6a'; for (let y = 0; y < 80; y += 20) { g.fillStyle = '#16204a'; g.fillRect(0, y, 320, 1); }
  g.fillStyle = '#8ad04a';
  data.forEach((d, i) => { const x = Math.floor(i / (data.length - 1) * 316) + 2, y = 76 - Math.round(d[1] / max * 70); g.fillRect(x, y, 2, 2); });
  g.fillStyle = '#ffe58a'; g.font = '10px Galmuri11, monospace'; g.fillText(`최대 ${max}명`, 6, 12);
}
