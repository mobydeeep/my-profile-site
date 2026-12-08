// ui/99-title.js — part of one shared scope: build.py joins ui/*.js in name order inside the IIFE opened in 00-core.js
// ---------- title screen ----------
function start(mode) {
  const teller = document.querySelector('#title [data-tel].on')?.dataset.tel || 'classic';
  if (mode === 'continue') {
    const got = loadBest();
    if (got < 0) { running = false; $('#title').hidden = false; const m = $('#t-msg'); if (m) { m.hidden = false; m.textContent = '자동 저장과 백업 세 개를 모두 열지 못했습니다. 저장은 지우지 않고 그대로 두었습니다. 내보낸 .pandora 파일이 있다면 설정 창에서 불러오세요.'; } return; }
    afterLoad(); if (got > 0) setTimeout(() => toast(`자동 저장이 깨져 있어 ${got}번째 백업(${(bakMeta()[got] || {}).y ?? '?'}년)에서 이어 갑니다.`), 800);
  }
  else newWorld(parseInt($('#t-seed').value, 10) || Math.floor(Math.random() * 99999), teller);
  $('#title').classList.add('gone'); setTimeout(() => $('#title').remove(), 900);
  running = true; setSpeed(1);
  if (store.get('pandora.sound') === '1') setSound(true);
  if (store.get('pandora.tips') !== 'done') setTimeout(() => tip(0), 2500);
}
// a short first-visit guide, one window at a time, never shown again once finished or closed
const TIPS = [
  '이 세계는 혼자 살아갑니다. 지도를 끌어서 둘러보고, 휠이나 두 손가락으로 확대해 보세요.',
  '걸어 다니는 사람을 누르면 상태창이 열립니다. 이름, 가문, 꿈, 일기까지 볼 수 있어요.',
  '마을 깃발 옆 이름표를 누르면 마을 창이 열립니다. 위쪽의 \'오늘의 인물\'도 눌러 보세요.',
  '연대기에는 이 세계의 큰 일이 쌓입니다. 가뭄, 발견, 혼인, 전쟁… 원인을 따라 거슬러 갈 수도 있어요.',
  '오른쪽 위 ▶▶ 로 시간을 빠르게 하면 시대가 바뀝니다. 원시에서 시작해 철도와 도시, 미래까지 갑니다.',
  '가끔은 \'손길\'로 비를 내리거나 꿈을 꾸게 할 수 있어요. 손길은 기적으로 연대기에 남습니다.'
];
function tip(i) {
  const el = $('#tip'); if (!el) return;
  if (i >= TIPS.length) { el.hidden = true; store.set('pandora.tips', 'done'); return; }
  el.querySelector('p').textContent = TIPS[i]; el.querySelector('small').textContent = `${i + 1} / ${TIPS.length}`;
  el.dataset.i = i; el.hidden = false;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('#tip button'); if (!b) return;
  if (b.dataset.tip === 'next') tip(+$('#tip').dataset.i + 1); else { $('#tip').hidden = true; store.set('pandora.tips', 'done'); }
});
$('#t-new').addEventListener('click', () => start('new'));
if (store.get('pandora.big') === '1') document.body.classList.add('big');
idbReady.then(() => { const ld = $('#t-load'); if (ld) ld.hidden = true; if (store.get('pandora.auto')) { $('#t-continue').hidden = false; $('#t-continue').addEventListener('click', () => start('continue')); } });
document.querySelectorAll('#title [data-tel]').forEach(b => b.addEventListener('click', () => { document.querySelectorAll('#title [data-tel]').forEach(x => x.classList.toggle('on', x === b)); }));
$('#t-seed').value = Math.floor(Math.random() * 99999);
{ const m = location.hash.match(/seed=(\d+)/), t = location.hash.match(/tel=(\w+)/);
  if (m) $('#t-seed').value = m[1];
  if (t) document.querySelectorAll('#title [data-tel]').forEach(b => b.classList.toggle('on', b.dataset.tel === t[1]));
  for (const k of ['size', 'shape', 'start']) { const m2 = location.hash.match(new RegExp(k + '=(\\w+)')), el = document.getElementById('t-' + k); if (m2 && el) el.value = m2[1]; } }

resize();
// a quiet world turns behind the title screen
P.create(Math.floor(Math.random() * 99999), 'classic'); rebuildTerrain(); cam.z = innerWidth < 720 ? 2 : 3;
{ const v = P.W.vils[0]; centerOn(v.x, v.y); }
running = false;
const idle = () => { if (!running && P.W) { for (let i = 0; i < 2; i++) P.tick(); P.ephemeral.feed.length = 0; } if (!running) setTimeout(idle, 60); };
idle();
requestAnimationFrame(frame);
})();
