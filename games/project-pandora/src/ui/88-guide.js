// ui/88-guide.js — part of one shared scope: build.py joins ui/*.js in name order inside the IIFE opened in 00-core.js
// ---------- the walk-through: five small steps a first-time player takes with their own hands ----------
// each step: what to say, which element to make pulse, and when it counts as done
const GUIDE = [
  { t: '이 사람들이 당신의 세계에 처음 나타난 사람들이에요. <b>사람 하나를 눌러</b> 보세요.', el: null, done: () => panel === 'person', focus: true },
  { t: '이름, 나이, 지금 하는 일과 속마음이 보이죠. 사람마다 성격도 기억도 달라요. 이제 메뉴의 <b>손길</b>을 눌러 보세요.', el: '#hud-hand, [data-p="hand"]', done: () => panel === 'hand' },
  { t: '신의 손길이에요. 손길에는 <b>믿음 ✦</b>이 들어요. 아까 고른 사람에게 <b>축복을 내린다</b>를 써 보세요.', el: '[data-miracle="bless"]', done: () => Object.keys(P.W.miracle || {}).length > 0, skipAfter: 120 },
  { t: '잘하셨어요! 이번엔 마을이 <b>기도</b>를 올렸어요. 손길 창 맨 위의 기도를 읽고, 알맞은 손길(<b>단비</b>)로 들어줘 보세요.', el: '.prayer, [data-miracle="rain"]', done: () => (P.W.answered || 0) > 0, start: () => { if (!P.W.prayer) P.forcePrayer(P.W.vils.find(v => v.alive), 'food'); renderPanel(false); }, skipAfter: 120 },
  { t: '기도가 이루어졌어요. 믿음이 돌아오고, 사람들은 당신을 더 믿게 됩니다.<br>오른쪽 위 <b>▶▶</b>로 시간을 빠르게 하면 시대가 바뀌어요. 이제 이 세계는 당신 것입니다.', el: '#speed-win', done: () => speed >= 2, skipAfter: 40 },
];
let gi = -1, gT = 0, gTimer = null;
function guideStart() { gi = -1; guideNext(); }
function guideNext() {
  gi++; document.querySelectorAll('.pulse').forEach(e => e.classList.remove('pulse'));
  if (gi >= GUIDE.length) return guideEnd(true);
  const g = GUIDE[gi]; gT = performance.now(); if (g.start) g.start();
  if (g.focus) { const v = P.W.vils.find(x => x.alive); if (v) { centerOn(v.x, v.y); cam.z = Math.max(cam.z, innerWidth < 720 ? 3 : 4); clampCam(); } }
  let box = document.getElementById('guide'); if (!box) { box = document.createElement('div'); box.id = 'guide'; box.setAttribute('role', 'dialog'); document.body.appendChild(box); }
  box.innerHTML = `<div class="gs">처음 해 보기 ${gi + 1} / ${GUIDE.length}</div><div>${g.t}</div><div class="gb"><button class="btn" id="g-skip">안내 그만 보기</button>${gi === GUIDE.length - 1 ? '<button class="btn" id="g-ok">시작!</button>' : ''}</div>`;
  clearInterval(gTimer); gTimer = setInterval(guideTick, 400);
}
function guideTick() {
  const g = GUIDE[gi]; if (!g) return;
  if (g.el) document.querySelectorAll(g.el).forEach(e => e.classList.add('pulse'));
  if (g.done()) return guideNext();
  if (g.skipAfter && performance.now() - gT > g.skipAfter * 1000) guideNext();   // never stuck on a step
}
function guideEnd(finished) {
  clearInterval(gTimer); gTimer = null; document.querySelectorAll('.pulse').forEach(e => e.classList.remove('pulse'));
  const box = document.getElementById('guide'); if (box) box.remove();
  store.set('pandora.tut', '1'); if (finished) toast('준비 끝! 무슨 일이 생기면 아래쪽에 소식이 뜹니다.');
}
document.addEventListener('click', (e) => { if (e.target.id === 'g-skip') guideEnd(false); if (e.target.id === 'g-ok') guideNext(); });
// ---------- a crisis card: the world asks, the god answers (or the season answers for them) ----------
let crisisShown = null;
function crisisSync() {
  const c = running && P.W && P.W.crisis; let box = document.getElementById('crisis');
  if (!c) { if (box) box.remove(); crisisShown = null; return; }
  const key = c.k + c.d;
  if (crisisShown !== key) {
    crisisShown = key; if (store.get('pandora.autopause') === '1' && speed > 0) setSpeed(0);
    if (!box) { box = document.createElement('div'); box.id = 'crisis'; box.setAttribute('role', 'alertdialog'); document.body.appendChild(box); }
    const C = P.CRISES[c.k];
    box.innerHTML = `<div class="cs">⚖ 하늘의 선택</div><b>${esc(C.title(c))}</b><p>${esc(C.text(c))}</p><div class="co">${C.opts.map(([k, label, cost]) => `<button class="btn" data-crisis="${k}" ${cost && P.graceOf() < cost ? 'disabled' : ''}>${esc(label)}${cost ? ` <small class="cost">✦${cost}</small>` : ''}</button>`).join('')}<button class="btn ghost" data-crisis-look>그곳 보기</button></div><small class="dim" id="crisis-left"></small>`;
    if (snd.on && snd.ac) try { tone(660, 520, .5, .25, 'triangle', 0, snd.fx); tone(880, 700, .6, .2, 'triangle', .18, snd.fx); } catch { }
  }
  const left = c.until - P.day(), el = document.getElementById('crisis-left'); if (el) el.textContent = `답하지 않으면 ${Math.max(1, left)}일 뒤 세계가 스스로 정합니다`;
}
setInterval(crisisSync, 500);
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-crisis],[data-crisis-look]'); if (!b) return;
  const c = P.W.crisis; if (!c) return;
  if (b.hasAttribute('data-crisis-look')) { const v = P.W.vils.find(x => x.id === (c.v ?? c.a)), p = c.p != null && P.byId(c.p); if (p) { sel = p.id; centerOn(p.x, p.y); } else if (v) centerOn(v.x, v.y); cam.z = Math.max(cam.z, 3); clampCam(); return; }
  if (P.resolveCrisis(b.dataset.crisis)) { const v = P.W.vils.find(x => x.id === (c.v ?? c.a)); if (v) fx('ring', v.x, v.y); feed(); if (panel) renderPanel(false); crisisSync(); if (speed === 0) setSpeed(1); }
  else toast('믿음이 모자랍니다.');
});
// ---------- today's story: out of all that happened, one thing worth stopping for ----------
const STORY_BONUS = { crisis: 4, saga: 5, succession: 5, rival: 4, feud: 4, echo: 5, hero: 4, revolt: 4, realm: 4, persona: 3, ending: 9, mile: 2, prayer: 2, vote: 1, fire: 1 };
let storyDay = -1, storyLast = -99, storySeen = 0;
function storyTick() {
  if (!running || !P.W || document.getElementById('guide') || document.getElementById('ending') || store.get('pandora.noise') === 'quiet') return;
  const d = P.day(); if (d === storyDay) return; storyDay = d;
  const all = P.allEvents(); if (!storySeen) { storySeen = all.length ? all[all.length - 1].id : 1; return; }   // only what happens from now on
  const evs = all.filter(e => e.id > storySeen); if (!evs.length) return; storySeen = evs[evs.length - 1].id;
  if (d - storyLast < 2) return;
  let best = null, bs = 0;
  for (const e of evs) {
    if (e.type === 'place' || e.type === 'chapter') continue;
    const who = (e.who || []).map(P.byId).filter(Boolean);
    const sc = e.imp * 3 + (STORY_BONUS[e.type] || 0) + who.filter(p => p.nick || p.rival != null).length * 2 + (who.some(p => p.id === sel) ? 4 : 0);
    if (sc > bs) { bs = sc; best = e; }
  }
  if (!best || bs < 12) return;
  storyLast = d;
  let box = document.getElementById('story'); if (!box) { box = document.createElement('div'); box.id = 'story'; document.body.appendChild(box); }
  box.innerHTML = `<div class="ss">📖 오늘의 이야기 · ${P.dateStr(best.d)}</div><div>${esc(best.text)}</div><div class="sb"><button class="btn" data-story-go="${best.id}">보러 가기</button><button class="btn ghost" data-story-x>닫기</button></div>`;
  box.classList.remove('out'); clearTimeout(box._t); box._t = setTimeout(() => box.classList.add('out'), 11000);
}
setInterval(storyTick, 700);
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-story-x]')) { const b = document.getElementById('story'); if (b) b.classList.add('out'); }
  const g = e.target.closest('[data-story-go]'); if (!g) return;
  const ev = P.allEvents().find(x => x.id === +g.dataset.storyGo); if (!ev) return;
  const p = (ev.who || []).map(P.byId).find(q => q && q.alive);
  if (p) { sel = p.id; openPanel('person', p.id); centerOn(p.x, p.y); } else if (ev.x != null) centerOn(ev.x, ev.y); else if (ev.v != null) { const v = P.W.vils.find(x => x.id === ev.v); if (v) centerOn(v.x, v.y); }
  cam.z = Math.max(cam.z, 3); clampCam(); document.getElementById('story')?.classList.add('out');
});
// ---------- an ending: the world arrived somewhere; say so, then let it go on ----------
function endingTick() {
  const E = running && P.W && P.W.ending; if (!E || E.shown) return;
  E.shown = true; if (speed > 0) setSpeed(0);
  const W = P.W, heroes = (W.heroes || []).length, wars = (W.wars || []).length, years = P.yearOf(P.day());
  const pool = P.allEvents().filter(e => e.imp >= 3 && ['saga', 'realm', 'revolt', 'succession', 'war', 'hero', 'era', 'city', 'genesis', 'echo', 'persona', 'found'].includes(e.type));
  const big = pool.length <= 7 ? pool : Array.from({ length: 7 }, (_, i) => pool[Math.round(i * (pool.length - 1) / 6)]);   // spread across the whole history
  const T = { unity: '하나가 된 세계', stars: '별로 떠난 세계', peace: '큰 평화의 세계', 'scen-win': '도전 성공!', 'scen-lose': '도전 실패' }[E.k] || '한 세계의 끝';
  museumRecord();
  const box = document.createElement('div'); box.id = 'ending'; box.setAttribute('role', 'dialog');
  box.innerHTML = `<div class="ecard"><div class="es">— 결말 —</div><h2>${T}</h2><p>${esc(E.text)}</p>
    <div class="board"><div><small>흐른 세월</small><b>${years}년</b></div><div><small>사람</small><b>${E.pop}명</b></div><div><small>마을</small><b>${E.vils}곳</b></div><div><small>영웅</small><b>${heroes}명</b></div><div><small>전쟁</small><b>${wars}번</b></div><div><small>하늘의 이름</small><b>${P.PERSONA[P.personaOf()]}</b></div></div>
    <h4>이 세계가 걸어온 길</h4><ul>${big.map(e => `<li><span class="dim">${P.yearOf(e.d)}년</span> ${esc(e.text)}</li>`).join('')}</ul>
    ${(() => { const got = W.endings || [E.k], left = Object.entries(P.ENDING_GOALS).filter(([k]) => !got.includes(k));   // what is still out there to see
      return E.k.startsWith('scen') ? '' : left.length ? `<h4>아직 남은 결말 <small class="dim">본 결말 ${got.filter(k => P.ENDING_GOALS[k]).length}/${Object.keys(P.ENDING_GOALS).length}</small></h4><ul>${left.map(([, [n, how]]) => `<li><b>${n}</b> <span class="dim">— ${how}</span></li>`).join('')}</ul><p class="dim">계속 지켜보면 이 세계에서 다음 결말을 볼 수도 있어요.</p>` : '<h4>모든 결말을 보았어요</h4><p class="dim">이 세계는 갈 수 있는 끝을 모두 지나왔어요.</p>'; })()}
    <div class="sb"><button class="btn" id="end-go">계속 지켜보기</button><button class="btn" id="end-card">이 세계를 카드로</button><button class="btn" id="end-new">새 세계 만들기</button></div></div>`;
  document.body.appendChild(box);
}
setInterval(endingTick, 1000);
document.addEventListener('click', (e) => {
  if (e.target.id === 'end-go') { document.getElementById('ending')?.remove(); setSpeed(1); }
  if (e.target.id === 'end-card') { document.getElementById('ending')?.remove(); openPanel('world'); setTimeout(() => document.getElementById('card-btn')?.click(), 150); }
  if (e.target.id === 'end-new') { autosave(); store.del('pandora.auto'); location.hash = ''; location.reload(); }
});
// ---------- a new age: the screen stops for a breath when the world first reaches it ----------
const ERA_SHOW = {
  ancient: ['고대', '글자와 바퀴의 시대가 열렸다.', '#e8c070'], medieval: ['중세', '성벽과 종소리의 시대가 왔다.', '#c0a0ff'],
  industrial: ['산업 시대', '쇠와 증기의 시대가 왔다. 굴뚝이 하늘을 그을린다.', '#ff9a6a'], modern: ['현대', '전기와 바퀴의 시대. 밤에도 도시가 잠들지 않는다.', '#6ab0ff'],
  future: ['미래', '별을 향한 시대가 시작되었다.', '#7af0ff'],
};
let eraTop = -1;
function eraTick() {
  if (!running || !P.W) return;
  const top = Math.max(0, ...P.W.vils.filter(v => v.alive).map(v => P.ERAS.indexOf(Art.eraOf(v, P))));
  if (eraTop < 0) { eraTop = top; return; }
  if (top <= eraTop) return; eraTop = top;
  const k = P.ERAS[top], E = ERA_SHOW[k]; if (!E) return;
  const el = document.createElement('div'); el.id = 'era-show'; el.innerHTML = `<div><small>새로운 시대</small><b style="color:${E[2]}">${E[0]}</b><p>${E[1]}</p></div>`;
  document.body.appendChild(el); setTimeout(() => el.classList.add('out'), 3400); setTimeout(() => el.remove(), 4400);
  if (snd.on && snd.ac) try { [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 1.6, .18, 'triangle', i * .12, snd.fx)); } catch { }
}
setInterval(eraTick, 1000);
// ---------- sounds of what is on screen: war drums near a battle, pops over a feast, a crackle near a fire ----------
setInterval(() => {
  if (!running || !snd.on || !snd.ac || !P.W || speed === 0) return;
  const cx = cam.x / S, cy = cam.y / S, R0 = 40 / Math.max(1, cam.z), near = (x, y) => Math.abs(x - cx) < R0 && Math.abs(y - cy) < R0;
  try {
    const W = P.W;
    if (W.vils.some(v => v.alive && near(v.x, v.y) && (W.wars || []).some(w => !w.over && (w.a === v.id || w.b === v.id)))) { tone(78, 60, .22, .35, 'sine', 0, snd.fx); tone(78, 60, .22, .28, 'sine', .28, snd.fx); }
    if (W.vils.some(v => v.alive && v.fest && near(v.x, v.y)) && Math.random() < .5) tone(900 + Math.random() * 500, 200, .12, .08, 'square', 0, snd.fx);
    if ((W.fires || []).some(f => { const b = W.blds.find(x => x.id === f.b); return b && near(b.x, b.y); })) for (let i = 0; i < 3; i++) tone(200 + Math.random() * 400, 80, .05, .05, 'sawtooth', i * .07, snd.fx);
  } catch { }
}, 1300);
// ---------- the first time something new turns up, one line on what it is ----------
const FEAT = [
  ['inst', (e) => e.type === 'build' && /문을 열었다/.test(e.text), '마을에 시설이 생겼어요. 건물을 누르면 누가 일하는지, 마을 창 아래 \'시설\'에서 목록을 볼 수 있어요.'],
  ['vote', (e) => e.type === 'vote', '선거가 열렸어요. 마을 창 \'다스림\'에서 후보와 공약, 다음 선거까지 남은 해를 볼 수 있어요.'],
  ['rail', (e) => e.type === 'rail' || /기찻길|철도/.test(e.text), '기찻길이 놓였어요. 철도원이 있어야 기차가 달리고, 지나는 마을마다 서서 사람과 곡식을 실어 나릅니다.'],
  ['boat', (e) => /뱃길/.test(e.text), '뱃길이 열렸어요. 뱃사공이 있으면 배가 항구 사이를 오가며 곡식과 소식을 나릅니다.'],
  ['fire', (e) => e.type === 'fire', '불이 났어요! 소방서가 있으면 소방관이, 없으면 이웃이 달려가 끕니다. 못 끄면 집이 무너져요.'],
  ['crisis', (e) => e.type === 'crisis', '하늘의 선택이에요. 카드에서 고르세요. 한 철 안에 답하지 않으면 세계가 스스로 정합니다.'],
  ['realm', (e) => e.type === 'realm', '나라가 생겼어요. 마을 창 \'다스림\'에서 어느 나라에 속했는지 볼 수 있어요.'],
  ['saga', (e) => e.type === 'saga', '큰 이야기가 시작됐어요. 몇 해에 걸쳐 이어지는 이야기예요. 손길 창 \'걸음과 업적\'에서 무엇이 진행 중인지 볼 수 있어요.'],
  ['rival', (e) => e.type === 'rival', '숙적이 생겼어요. 지도에서 ⚔ 표시가 붙은 사람들이 서로의 숙적이에요.'],
  ['prayer', (e) => e.type === 'prayer', '기도가 올라왔어요. 지도에 빛기둥이 선 마을이에요. 손길 창 맨 위에서 어떤 손길로 들어줄 수 있는지 보세요.'],
];
let featSeen = null, featLast = 0;
setInterval(() => {
  if (!running || !P.W || document.getElementById('guide')) return;
  if (!featSeen) { try { featSeen = JSON.parse(store.get('pandora.feat') || '{}'); } catch { featSeen = {}; } const all = P.allEvents(); featLast = all.length ? all[all.length - 1].id : 0; return; }
  const evs = P.allEvents().filter(e => e.id > featLast); if (!evs.length) return; featLast = evs[evs.length - 1].id;
  for (const e of evs) for (const [k, f, text] of FEAT) if (!featSeen[k] && f(e)) { featSeen[k] = 1; store.set('pandora.feat', JSON.stringify(featSeen)); toast('💡 ' + text); return; }
}, 900);
// ---------- phones: hold a finger on the map for a quick word about what is there ----------
{ let hold = null;
  view.addEventListener('touchstart', (e) => { if (e.touches.length !== 1) { hold = null; return; } const t0 = e.touches[0]; hold = { x: t0.clientX, y: t0.clientY, at: performance.now(), timer: setTimeout(() => {
    if (!hold) return; const r = view.getBoundingClientRect(), [wx, wy] = toWorld(hold.x - r.left, hold.y - r.top), tx = Math.floor(wx / S), ty = Math.floor(wy / S);
    let text = '';
    const p = P.alive().find(q => Math.abs(q.x - tx) <= 1 && Math.abs(q.y - ty) <= 1);
    if (p) text = `${p.name} · ${P.actText(p) || P.jobName(p) || ''}`;
    else { const bi = P.W.bld[ty * P.MAP_W + tx], b = bi >= 0 && P.W.blds.find(x => x.id === bi); if (b) text = b.type === 'inst' ? P.instName(b, P.W.vils.find(v => v.id === b.vil)) : ({ house: '집', farm: '밭', granary: '곳간', shrine: '사당', temple: '신전' }[b.type] || b.type); }
    if (!text) text = '빈 땅';
    tapInfo = { text, x: tx, y: ty, until: performance.now() + 2500 }; if (navigator.vibrate) try { navigator.vibrate(15); } catch { }
  }, 520) }; }, { passive: true });
  const cancel = (e) => { if (!hold) return; const t0 = e.touches && e.touches[0]; if (!t0 || Math.hypot(t0.clientX - hold.x, t0.clientY - hold.y) > 10) { clearTimeout(hold.timer); hold = null; } };
  view.addEventListener('touchmove', cancel, { passive: true }); view.addEventListener('touchend', () => { if (hold) { clearTimeout(hold.timer); hold = null; } }, { passive: true });
}
// ---------- one thing at a time: the walk-through outranks a choice, a choice outranks a story ----------
setInterval(() => {
  const order = ['guide', 'crisis', 'story'].map(id => document.getElementById(id)).filter(e => e && !e.classList.contains('out'));
  order.forEach((e, i) => e.classList.toggle('qwait', i > 0));
  const st = document.getElementById('story'); if (st && st.classList.contains('out')) st.classList.remove('qwait');
  document.body.classList.toggle('aiming', !!aim);
  document.body.classList.toggle('carding', order.length > 0);   // a card on screen speaks for the news bar underneath it
  // a panel open on a phone pushes the cards up above it
  const pn = document.getElementById('panel'), mob = innerWidth < 720;
  for (const e of order) e.style.setProperty('bottom', mob && pn && !pn.hidden ? `calc(${pn.classList.contains('tall') ? 89 : 57}vh + 6px)` : '', 'important');
}, 250);
