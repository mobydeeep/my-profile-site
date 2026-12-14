// ui/20-hud.js — part of one shared scope: build.py joins ui/*.js in name order inside the IIFE opened in 00-core.js
// ---------- HUD ----------
const WEATHER_ICON = { '맑음': '☀', '흐림': '☁', '비': '☂', '폭풍': '⚡', '눈': '❄' };
const WEATHER_PIX = { '맑음': 'sun', '흐림': 'cloudy', '비': 'rain', '폭풍': 'storm', '눈': 'snow' };
const cityLit = (v) => !!v && v.alive && P.ERAS.indexOf(Art.eraOf(v, P)) >= 3;
function topEra() { let best = 0; for (const v of P.W.vils) if (v.alive) best = Math.max(best, P.ERAS.indexOf(Art.eraOf(v, P))); return P.ERAS[best]; }
let hudT = 0;
function hud() {
  const W = P.W, d = P.day(), h = P.hour();
  $('#d-date').textContent = P.dateStr(d);
  $('#d-time').textContent = `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
  const wIcon = Art.iconURL(WEATHER_PIX[W.weather]), wText = `${W.weather}${(W.smog || 0) >= 40 ? ' · 매연' : ''}${W.active.drought ? ' · 가뭄' : ''}${W.active.plague ? ' · 역병' : ''}${W.active.ash ? ' · 잿빛 하늘' : ''}${W.climate && W.climate.k !== 'normal' ? (W.climate.k === 'cold' ? ' · 추운 기후' : ' · 따뜻한 기후') : ''}`;
  const wEl = $('#d-weather'); if (wEl.dataset.k !== W.weather + wText + !!wIcon) { wEl.dataset.k = W.weather + wText + !!wIcon; wEl.innerHTML = (wIcon ? `<img class="pix ico" src="${wIcon}" alt="">` : (WEATHER_ICON[W.weather] || '') + ' ') + esc(wText); }
  const sp = P.spotlight(), spEl = $('#d-spot');
  if (spEl) { const k = sp ? sp.id + '|' + d : ''; if (spEl.dataset.k !== k) { spEl.dataset.k = k; spEl.hidden = !sp; if (sp) { spEl.dataset.spot = sp.id; const u = Art.portraitURL(sp, P); spEl.innerHTML = `${u ? `<img class="pix" src="${u}" width="24" height="24" alt="">` : ''}<span>오늘의 인물 · <b>${esc(sp.nick ? sp.nick + ' ' : '')}${esc(sp.name)}</b></span>`; } } }
  { const n = P.alive().length, m = W.vils.filter(v => v.alive).length, br = W.branch > 1 ? ` · 평행세계 #${W.branch}` : '';
    $('#d-pop').textContent = innerWidth < 720 ? `${P.ERA_NAMES[topEra()]} · ${n}명 · 마을 ${m}${W.branch > 1 ? ` · #${W.branch}` : ''}` : `${P.ERA_NAMES[topEra()]} 시대 · 인구 ${n} · 마을 ${m}${br}`; }   // phones: one short line
}

// ---------- message window (typewriter) ----------
const msgQ = [];
let msgCur = null, msgPos = 0, msgHold = 0, msgTimer = 0;
// a new age: one full-screen title card, the way old RPGs opened a new chapter
const CH_NO = { ancient: '제2장', medieval: '제3장', industrial: '제4장', modern: '제5장', future: '제6장' };
function chapter(e) {
  const el = $('#chapter'); if (!el) return;
  el.querySelector('small').textContent = CH_NO[e.era] || '';
  el.querySelector('b').textContent = `${P.ERA_NAMES[e.era]} 시대`;
  el.querySelector('p').textContent = e.text.replace(/^[^.]*\.\s*/, '');
  el.hidden = false; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(chapter.t); chapter.t = setTimeout(() => { el.hidden = true; el.classList.remove('show'); }, 4200);
}
const MOMENTS = new Set(['chapter', 'city', 'rail', 'vote', 'knight', 'merge', 'strike', 'miracle', 'clan', 'war', 'end']);
const aiAutoQ = []; let aiAutoBusy = false, aiAutoLast = 0;
function aiAutoStep() {
  if (aiAutoBusy || !aiAutoQ.length || store.get('pandora.aiauto') !== '1' || !store.get('pandora.aikey') || performance.now() - aiAutoLast < 20000) return;
  const id = aiAutoQ.shift(); if (P.W.ai && P.W.ai['moment' + id]) return;
  aiAutoBusy = true; aiAutoLast = performance.now();
  aiRun('moment', id, null).finally(() => { aiAutoBusy = false; const e = P.eventById(id), t = P.W.ai && P.W.ai['moment' + id]; if (e && t) msgQ.unshift({ ...e, text: '✦ ' + t, imp: 2 }); });
}
function lineChip() {
  const b = $('#line-btn'), L = P.W && P.W.line; if (!b) return;
  if (!L) { b.hidden = true; return; }
  if (L.over) { b.hidden = false; b.textContent = '☍ 지난 이야기'; return; }
  const p = P.byId(L.id); b.hidden = !p; if (p) b.textContent = `☍ ${L.gen}대째 · ${p.name}`;
}
// what the whole world hears about, and what only reaches you when you are looking at those people
const WORLD_NEWS = new Set(['war', 'gov', 'prayer', 'crisis', 'echo', 'persona', 'revolt', 'realm', 'battle', 'peace', 'pact', 'era', 'chapter', 'collapse', 'omen', 'plague', 'famine', 'drought', 'flood', 'quake', 'volcano', 'meteor', 'fleet', 'blackfever', 'eclipse', 'comet',
  'found', 'city', 'rail', 'myth', 'idea', 'tech', 'coup', 'annex', 'exile', 'raid', 'hero', 'miracle', 'price', 'ach', 'extinct', 'migrate', 'fall', 'smog', 'green', 'forest', 'prophecy', 'harsh', 'climate', 'museum']);
const PERSONAL = new Set(['affair', 'knight', 'teacher', 'mad', 'wolf', 'bear', 'migrate', 'heart', 'marry', 'birth', 'death', 'dream', 'absence', 'tree', 'rite', 'fest', 'wanderer', 'clan', 'herd', 'place', 'build', 'diary', 'grief', 'duel', 'nick', 'life', 'line', 'trade', 'ruin', 'faith', 'schism', 'spread', 'bounty', 'leader', 'discover']);
function worldNews(e) {
  if (e.type === 'death' || e.type === 'leader') { const p = P.byId((e.who || [])[0]); const big = p && ((P.W.heroes || []).some(h => h.id === p.id) || P.W.vils.some(v => v.alive && v.city && v.leader === p.id)); return e.imp >= 3 && !!big; }
  if (e.type === 'ruin') return e.imp >= 3 && /도시|박물관/.test(e.text);   // only the great ruins of a fallen age
  if (PERSONAL.has(e.type)) return false;
  // some kinds only matter to the world at their largest: real alliances, statues of heroes, the hardest winters
  const need = { pact: 3, hero: 3, harsh: 9, found: 3, prophecy: 3, fall: 3 }[e.type] || 2;
  return WORLD_NEWS.has(e.type) ? e.imp >= need : e.imp >= 3;
}
function nearYou(e) {
  const who = e.who || [], L = P.W.line, s = sel && P.byId(sel);
  if (L && !L.over && who.includes(L.id)) return true;
  if (s) { const fam = new Set([s.id, s.partner, ...s.kids, ...s.parents]); if (who.some(id => fam.has(id))) return true; }
  if (panel === 'vil' && e.v === panelArg && e.imp >= 2) return true;
  return false;
}
const GROUP_NEWS = { marry: (n) => `이날 ${n}쌍이 혼인했다.`, birth: (n) => `이날 아기 ${n}명이 태어났다.`, death: (n) => `이날 ${n}명이 세상을 떠났다.`, heart: (n) => `이날 ${n}쌍이 서로에게 마음을 열었다.`, fest: (n) => `이날 ${n}곳에서 잔치가 열렸다.`, build: (n) => `이날 ${n}곳에 새 건물이 섰다.`, migrate: (n) => `이날 ${n}가족이 새 터전을 찾아 떠났다.` };
function feed() {
  aiAutoStep();
  const f = P.ephemeral.feed; if (!f.length) return;
  for (const e of f) { if (e.type === 'chapter' && e.era) chapter(e);
    if (e.imp >= 3 && MOMENTS.has(e.type) && aiAutoQ.length < 4) aiAutoQ.push(e.id);
    const L = P.W.line, mine = L && !L.over && (e.who || []).includes(L.id);
    if (e.type === 'line' && L) { if (!L.over) { sel = L.id; cam.follow = true; } lineChip(); }
    if (store.get('pandora.autopause') === '1' && speed > 0 && (['mile', 'saga', 'revolt', 'realm', 'prayer'].includes(e.type) || (e.imp >= 3 && ['war', 'fall', 'collapse', 'coup'].includes(e.type)))) { setSpeed(0); toast('큰 일이 생겨 잠시 멈췄습니다. ▶ 를 누르면 다시 흐릅니다.'); }
    const near = e.type !== 'place' && nearYou(e);
    const nz = store.get('pandora.noise') || 'normal';
    const show = nz === 'quiet' ? (worldNews(e) && e.imp >= 3) || (near && e.imp >= 2) : nz === 'all' ? e.imp >= 2 || near || worldNews(e) : worldNews(e) || near;
    if (show) {
      // small news of one kind on one day travels together: "this day, three weddings"
      const last = msgQ[msgQ.length - 1], G = GROUP_NEWS[e.type];
      if (G && last && last.type === e.type && last.d === e.d && !near) { last.n = (last.n || 1) + 1; last.text = G(last.n); }
      else msgQ.push(near && e.imp < 2 ? { ...e, imp: 2 } : e);
    } if (doc.on && e.imp >= 2 && e.who.length && e.type !== 'place') { doc.q.push(e); if (doc.q.length > 5) doc.q.shift(); } }
  f.length = 0;
  while (msgQ.length > 6) { const i = msgQ.findIndex(e => e.imp < 3); msgQ.splice(i >= 0 ? i : 0, 1); }
}
function msgStep(dt) {
  if (!msgCur) {
    if (!msgQ.length) return;
    msgCur = msgQ.shift(); msgPos = 0; msgHold = 0;
    $('#msg-date').textContent = P.dateStr(msgCur.d);
    msgFace(msgCur);
    $('#msg-win').dataset.ev = msgCur.id; $('#msg-win').classList.toggle('big', msgCur.imp >= 3);
  }
  const txt = msgCur.text;
  if (msgPos < txt.length) {
    msgTimer += dt; const step = 28;
    while (msgTimer > step && msgPos < txt.length) { msgTimer -= step; msgPos++; }
    $('#msg-text').textContent = txt.slice(0, msgPos);
    $('#msg-win').classList.remove('done');
  } else {
    $('#msg-win').classList.add('done');
    msgHold += dt;
    const hold = msgQ.length ? 1600 : 4000;
    if (msgHold > hold) msgCur = null;
  }
}

const EVENT_MOOD = { death: 'sad', famine: 'sad', plague: 'sick', raid: 'angry', tech: 'happy', era: 'happy', heart: 'happy', leader: 'happy', discover: 'happy', found: 'happy', birth: 'happy', build: 'happy', wed: 'happy', marry: 'happy' };
function msgFace(e) {
  const c = $('#msg-face'); if (!c) return;
  const p = e.who && e.who.length ? P.byId(e.who[0]) : null;
  const pc = p ? Art.portraitCanvasOf(p, P, EVENT_MOOD[e.type] || 'normal') : null;
  if (!pc) { c.hidden = true; $('#msg-win').classList.remove('face'); return; }
  const g = c.getContext('2d'); g.clearRect(0, 0, 32, 32); g.drawImage(pc, 0, 0);
  c.hidden = false; $('#msg-win').classList.add('face');
}
