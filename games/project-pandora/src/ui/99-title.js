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
  if (mode !== 'continue' && store.get('pandora.tut') !== '1') setTimeout(() => guideStart(), 1500); else startHints();
}
// first start: three short words through the same hint toasts the windows use, never repeated
const START_HINTS = [
  ['start1', '이 세계는 혼자 살아갑니다. 지도를 끌어 둘러보고, 휠이나 두 손가락으로 확대해 보세요.'],
  ['start2', '사람이나 마을 이름표를 누르면 창이 열립니다. 오른쪽 위 ▶▶ 로 시간을 빠르게 하면 시대가 바뀝니다.'],
  ['start3', '가끔은 \'손길\'로 세계에 끼어들 수 있어요. 다만 하늘의 선물에는 대가가 따릅니다.'],
];
function startHints() { START_HINTS.forEach(([k, t], i) => setTimeout(() => { HINTS[k] = t; hint(k); }, 2500 + i * 9000)); }
$('#t-new').addEventListener('click', () => { const m = $('#t-more'); if (m && !m.open) { m.open = true; $('#t-new').textContent = '▶ 이 설정으로 만들기'; return; } start('new'); });
// quick start: a good first world, and the walk-through for someone who has never played
$('#t-quick').addEventListener('click', () => { for (const [id, v] of [['t-size', 'normal'], ['t-shape', 'continent'], ['t-start', 'normal'], ['t-clim', 'normal'], ['t-rich', 'normal']]) { const el = document.getElementById(id); if (el) el.value = v; } const f = $('#t-fog'); if (f) f.checked = true; start('new'); });
if (store.get('pandora.big') === '1') document.body.classList.add('big');
if (store.get('pandora.cb') === '1') document.body.classList.add('cb');
idbReady.then(() => { const ld = $('#t-load'); if (ld) ld.hidden = true;
  { let mus = []; try { mus = JSON.parse(store.get('pandora.museum') || '[]'); } catch { }
    if (mus.length) { const EN = { stone: '석기', ancient: '고대', medieval: '중세', industrial: '산업', modern: '현대', future: '미래' }, best = (f) => mus.slice().sort((a, b) => f(b) - f(a))[0];
      const bp = best(m => m.pop), by = best(m => m.y);
      $('#t-museum').hidden = false;
      $('#t-museum-list').innerHTML = `<p class="dim">가장 많았던 사람: <b>${bp.pop}명</b> (${esc(bp.name || '')} 세계) · 가장 오래 산 세계: <b>${by.y}년</b></p><ul class="mus">${mus.slice(0, 8).map(m => `<li>${esc(m.name || '이름 없는 세계')} <span class="dim">· ${m.y}년 · ${m.pop}명 · ${EN[m.era] || ''} 시대${m.ending ? ' · 결말: ' + ({ unity: '통일', stars: '별로', peace: '큰 평화', 'scen-win': '도전 성공', 'scen-lose': '도전 실패' }[m.ending] || m.ending) : ''}${m.heroes && m.heroes.length ? ' · 영웅 ' + esc(m.heroes.join(', ')) : ''}</span></li>`).join('')}</ul>`; } } if (store.get('pandora.auto')) { $('#t-continue').hidden = false; $('#t-continue').addEventListener('click', () => start('continue')); } });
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
$('#t-more') && $('#t-more').addEventListener('toggle', () => { if (!$('#t-more').open) $('#t-new').textContent = '세계를 직접 정해서 만들기'; });   // folding the settings away puts the button back
})();
