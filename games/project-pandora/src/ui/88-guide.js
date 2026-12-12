// ui/88-guide.js — part of one shared scope: build.py joins ui/*.js in name order inside the IIFE opened in 00-core.js
// ---------- the walk-through: five small steps a first-time player takes with their own hands ----------
// each step: what to say, which element to make pulse, and when it counts as done
const GUIDE = [
  { t: '이 사람들이 당신의 세계에 처음 나타난 사람들이에요. <b>사람 하나를 눌러</b> 보세요.', el: null, done: () => panel === 'person', focus: true },
  { t: '이름, 나이, 지금 하는 일과 속마음이 보이죠. 사람마다 성격도 기억도 달라요. 이제 위의 <b>손길</b>을 눌러 보세요.', el: '#hud-hand, [data-p="hand"]', done: () => panel === 'hand' },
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
    box.innerHTML = `<div class="cs">⚠ 갈림길</div><b>${esc(C.title(c))}</b><p>${esc(C.text(c))}</p><div class="co">${C.opts.map(([k, label, cost]) => `<button class="btn" data-crisis="${k}" ${cost && P.graceOf() < cost ? 'disabled' : ''}>${esc(label)}${cost ? ` <small class="cost">✦${cost}</small>` : ''}</button>`).join('')}<button class="btn ghost" data-crisis-look>그곳 보기</button></div><small class="dim" id="crisis-left"></small>`;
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
