// ui/90-input.js — part of one shared scope: build.py joins ui/*.js in name order inside the IIFE opened in 00-core.js
// ---------- input ----------
const pointers = new Map(); let drag = null, pinch = null;
view.addEventListener('pointerdown', (e) => {
  view.setPointerCapture(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]);
  if (pointers.size === 1) drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false };
  if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: cam.z }; drag = null; }
});
view.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId)) return; pointers.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinch && pointers.size === 2) { const [a, b] = [...pointers.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); const z = Math.round(pinch.z * d / pinch.d); if (z !== cam.z) zoomTo(z, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); return; }
  if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 6) { drag.moved = true; cam.follow = false; if (doc.on) setDoc(false); } if (drag.moved) { cam.x = drag.cx - dx / cam.z; cam.y = drag.cy - dy / cam.z; clampCam(); } }
});
const up = (e) => {
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinch = null;
  if (drag && !drag.moved && pointers.size === 0) tap(e.clientX, e.clientY);
  if (pointers.size === 0) drag = null;
};
view.addEventListener('pointerup', up); view.addEventListener('pointercancel', (e) => { pointers.delete(e.pointerId); drag = null; pinch = null; });
view.addEventListener('wheel', (e) => { e.preventDefault(); zoomTo(cam.z + (e.deltaY < 0 ? 1 : -1), e.clientX, e.clientY); }, { passive: false });
function tap(sx, sy) {
  const r = view.getBoundingClientRect(); const [wx, wy] = toWorld(sx - r.left, sy - r.top);
  let best = null, bd = 14 * 14;
  for (const p of P.alive()) { const dx = p.x * S + 8 - wx, dy = p.y * S + (Art.ready() ? 1 : 5) - wy, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = p; } }
  if (aim && aimTap(wx, wy, best)) return;
  if (best) { sel = best.id; openPanel('person', best.id); return; }
  for (const v of P.W.vils) if (v.alive && Math.abs(v.x * S + 10 - wx) < 14 && Math.abs(v.y * S - wy) < 18) { openPanel('vil', v.id); return; }   // one rule: tap a thing, get its card
  const tx = Math.floor(wx / S), ty = Math.floor(wy / S);
  // a building: its base tile is at or just below where the roof was tapped
  for (const dy of [0, 1, 2]) { if (tx < 0 || ty + dy < 0 || tx >= P.MAP_W || ty + dy >= P.MAP_H) break; const bi = P.W.bld[(ty + dy) * P.MAP_W + tx]; if (bi >= 0) { const b = P.W.blds.find(x => x.id === bi) || P.W.blds[bi]; if (b && b.type !== 'farm' && b.type !== 'road') { openPanel('bld', b.id); return; } } }
  sel = null; cam.follow = false;
  // empty ground: nothing pops up (hold a finger, or hover with a mouse, to name the land)
}
let tapInfo = null;
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-gobranch],[data-open],#mini-tog,[data-talk],[data-album],[data-htab],[data-pf],#big-toggle,#autopause-toggle,#cb-toggle,[data-feedmode],[data-noise],[data-jump],[data-bld],[data-line],#line-btn,[data-bak],[data-wtab],[data-faith],[data-clan],#ai-auto,[data-goto-vil],[data-miracle],[data-cmd],[data-vcmd],[data-ptab],[data-mi],#panel-grow,[data-tool],[data-spot],[data-allvil],[data-person],[data-vil],[data-ev],[data-follow],[data-goto],[data-chron],[data-teller],[data-branch],[data-delslot],[data-tree],[data-place],[data-ai],#save-slot,#export-world,#replay-btn,[data-wmap],#card-btn,#gif-btn,#book-btn,#link-btn,#new-world,#panel-close,#msg-win,#doc-btn,#snd-btn,#doc-toggle,#snd-toggle,#ai-save,[data-p],[data-s]');
  if (!a) return;
  if (a.matches('a')) e.preventDefault();
  if (a.dataset.tree) { openPanel('tree', +a.dataset.tree); return; }
  if (a.dataset.place) { const pl = (P.W.places || []).find(x => x.id === +a.dataset.place); if (pl) { if (doc.on) setDoc(false); centerOn(pl.x, pl.y); cam.follow = false; cam.z = Math.max(cam.z, 3); clampCam(); if (innerWidth < 720) closePanel(); } return; }
  if (a.dataset.ai) { const [k, id] = a.dataset.ai.split(':'); aiRun(k, +id, a); return; }
  if (a.id === 'doc-btn' || a.id === 'doc-toggle') { setDoc(!doc.on); return; }
  if (a.id === 'snd-btn' || a.id === 'snd-toggle') { setSound(!snd.on); return; }
  if (a.id === 'ai-auto') { store.set('pandora.aiauto', store.get('pandora.aiauto') === '1' ? '0' : '1'); renderPanel(false); return; }
  if (a.id === 'ai-save') { const v = $('#ai-key').value.trim(); if (v) store.set('pandora.aikey', v); else store.del('pandora.aikey'); a.textContent = '저장됨'; return; }
  if (a.dataset.allvil) { panelArg = { all: +a.dataset.allvil }; renderPanel(false); return; }
  if (a.dataset.person) { const p = P.byId(+a.dataset.person); sel = p && p.alive ? p.id : sel; openPanel('person', +a.dataset.person); }
  else if (a.dataset.vil) { const v = P.W.vils.find(x => x.id === +a.dataset.vil); if (v) { if (v.alive || !v.merged) { centerOn(v.x, v.y); cam.follow = false; } openPanel('vil', v.id); } }
  else if (a.dataset.gotoVil) { const v = P.W.vils.find(x => x.id === +a.dataset.gotoVil); if (v) { centerOn(v.x, v.y); cam.follow = false; if (innerWidth < 720) closePanel(); } }
  else if (a.id === 'panel-grow') $('#panel').classList.toggle('tall');
  else if (a.dataset.tool) { document.getElementById(a.dataset.tool)?.click(); renderPanel(false); }
  else if (a.dataset.mi) { a.closest('.mir')?.classList.toggle('open'); }
  else if (a.dataset.ptab) { const [k, i] = a.dataset.ptab.split(':'); ptab[k] = +i; renderPanel(false); $('#panel-body').scrollTop = 0; }
  else if (a.dataset.vcmd) { const vid = panelArg; if (a.dataset.vcmd === 'go') startAim('vcmd', 'go', vid); else { const ok = P.villageCommand(vid, a.dataset.vcmd); toast(ok ? ({ fest: '잔치 준비가 시작됩니다.', work: '모두 일터로 나섭니다.', rest: '오늘은 쉬는 날입니다.', peace: '싸움이 멈췄습니다.' })[a.dataset.vcmd] : '지금은 따르지 않습니다. (같은 뜻은 사흘에 한 번)'); if (ok) { feed(); renderPanel(false); } } }
  else if (a.dataset.cmd === 'go' || a.dataset.cmd === 'found') { if (sel) startAim('cmd', a.dataset.cmd, sel); }
  else if (a.dataset.cmd) { const at = [Math.floor(cam.x / S), Math.floor(cam.y / S)]; const ok = P.command(sel, a.dataset.cmd, at[0], at[1]); toast(ok ? ({ go: '그 사람이 길을 나섭니다.', work: '일하러 갑니다.', rest: '쉬러 갑니다.', meet: '아끼는 이를 찾아갑니다.', found: '새 마을이 세워졌습니다!' })[a.dataset.cmd] : ({ go: '그곳에는 갈 수 없습니다.', found: '그곳에는 마을을 세울 수 없습니다. 다른 마을과 조금 떨어진 풀밭을 화면 가운데에 두세요.' })[a.dataset.cmd] || '지금은 따르지 않습니다.'); if (ok) { feed(); renderPanel(false); } }
  else if (a.dataset.miracle && P.MIRACLES[a.dataset.miracle].at && !(a.dataset.miracle === 'smite' && sel && P.byId(sel)?.alive && a.dataset.on)) { startAim('miracle', a.dataset.miracle, sel); }
  else if (a.dataset.miracle) { const at = [Math.floor(cam.x / S), Math.floor(cam.y / S)]; if (P.miracleCan(a.dataset.miracle, sel, at)) saveSlot(`갈림길: ${P.MIRACLES[a.dataset.miracle].name} 직전`); if (P.miracle(a.dataset.miracle, sel, at)) { { const tp = sel && P.byId(sel); fx(a.dataset.miracle, tp ? tp.x : at[0], tp ? tp.y : at[1]); } feed(); renderPanel(false); if (['bridge', 'fill', 'grove', 'land'].includes(a.dataset.miracle)) { rebuildTerrain(); MINI.day = -1; } } else if (a.dataset.miracle === 'bridge') toast('물에 막혀 오가지 못하는 이웃 마을이 없습니다. 다리를 놓을 곳이 없어요.'); }
  else if (a.dataset.clan) { openPanel('clan', +a.dataset.clan); }
  else if (a.dataset.faith) { openPanel('faith', +a.dataset.faith); }
  else if (a.dataset.spot) { const p = P.byId(+a.dataset.spot); if (p) { sel = p.id; openPanel('person', p.id); } }
  else if (a.dataset.ev) { openPanel('chron', +a.dataset.ev); }
  else if (a.dataset.line) { if (a.dataset.line === 'off') { P.setLine(-1); toast('대를 이어 보기를 그만두었습니다.'); } else { P.setLine(+a.dataset.line); sel = +a.dataset.line; cam.follow = true; cam.z = Math.max(cam.z, 3); toast('이 사람을 따라갑니다. 세상을 떠나면 자식에게, 없으면 손주·짝·형제·같은 가문에게 이야기가 이어집니다.'); } renderPanel(false); lineChip(); }
  else if (a.id === 'line-btn') { const L = P.W.line; if (L && L.over) openPanel('lines'); else if (L && !L.over) { sel = L.id; cam.follow = true; cam.z = Math.max(cam.z, 3); openPanel('person', L.id); } }
  else if (a.dataset.pf) { peopleF = peopleF === a.dataset.pf ? null : a.dataset.pf; renderPanel(true); }
  else if (a.dataset.jump) { const d = [...document.querySelectorAll('#panel details.fold')].find(x => x.dataset.fold === a.dataset.jump); if (d) { d.open = true; d.scrollIntoView({ block: 'start', behavior: 'smooth' }); } }
  else if (a.dataset.bld) { const b = P.W.blds.find(x => x.id === +a.dataset.bld); if (b) { centerOn(b.x, b.y); cam.follow = false; cam.z = Math.max(cam.z, 3); clampCam(); openPanel('bld', b.id); } }
  else if (a.dataset.noise) { store.set('pandora.noise', a.dataset.noise); renderPanel(false); }
  else if (a.dataset.feedmode) { store.set('pandora.feedmode', a.dataset.feedmode); renderPanel(false); }
  else if (a.id === 'cb-toggle') { const on = !document.body.classList.contains('cb'); document.body.classList.toggle('cb', on); store.set('pandora.cb', on ? '1' : '0'); renderPanel(false); }
  else if (a.id === 'autopause-toggle') { store.set('pandora.autopause', store.get('pandora.autopause') === '1' ? '0' : '1'); renderPanel(false); }
  else if (a.id === 'big-toggle') { const on = !document.body.classList.contains('big'); document.body.classList.toggle('big', on); store.set('pandora.big', on ? '1' : '0'); renderPanel(false); }
  else if (a.dataset.follow) { const fp = P.byId(+a.dataset.follow); if (fp && !(cam.follow && sel === fp.id)) { centerOn(fp.x, fp.y); cam.z = Math.max(cam.z, 3); clampCam(); } const id = +a.dataset.follow; cam.follow = !(cam.follow && sel === id); sel = id; if (cam.follow) { cam.z = Math.max(cam.z, 3); } renderPanel(false); if (innerWidth < 720 && cam.follow) closePanel(); }
  else if (a.dataset.goto) { if (doc.on) setDoc(false); const p = P.byId(+a.dataset.goto); if (p) { sel = p.id; centerOn(p.x, p.y); cam.z = Math.max(cam.z, 3); clampCam(); if (innerWidth < 720) closePanel(); } }
  else if (a.dataset.chron) { panelArg = a.dataset.chron; renderPanel(true); }
  else if (a.dataset.wtab) { panelArg = a.dataset.wtab; renderPanel(true); }
  else if (a.dataset.talk) { const p = P.byId(+a.dataset.talk); if (p) { const b = document.getElementById('talk-out') || (() => { const d = document.createElement('p'); d.id = 'talk-out'; d.className = 'story talk'; a.closest('.acts').after(d); return d; })(); talkMem = { id: p.id, html: `<b>${esc(p.name)}</b> ${voiceOf(p)}`, at: performance.now() }; b.innerHTML = talkMem.html;
      // where the storyteller AI is available, it answers in the person's own words as well
      if (p.alive && aiReady()) aiRun('voice', p.id, null); if (p.alive) { p.say = { t: voiceOf(p).replace(/<[^>]+>/g, '').split('" ')[0].replace(/"/g, '').slice(0, 22), n: 90, d: 0 }; } } }
  else if (a.dataset.album) { openPanel('album'); }
  else if (a.dataset.open) { openPanel(a.dataset.open); }
  else if (a.dataset.gobranch) { const raw = store.get('pandora.br.' + a.dataset.gobranch); if (!raw) return; autosave(); try { P.load(unpack(raw)); afterLoad(); closePanel(); toast(`${P.W.branch === 1 ? '본래 세계' : '갈래 #' + P.W.branch}로 건너왔습니다. ${P.yearOf(P.day())}년입니다.`); } catch { toast('그 갈래를 열지 못했습니다.'); } }
  else if (a.id === 'mini-tog') { const on = !document.body.classList.contains('mini-on'); document.body.classList.toggle('mini-on', on); a.classList.toggle('on', on); MINI.day = -1; }
  else if (a.dataset.htab) { panelArg = a.dataset.htab; renderPanel(true); }
  else if (a.dataset.teller) { P.W.teller = a.dataset.teller; renderPanel(false); }
  else if (a.dataset.branch !== undefined) branchSlot(+a.dataset.branch);
  else if (a.dataset.delslot !== undefined) { const s = slots(); const [x] = s.splice(+a.dataset.delslot, 1); if (x) store.del(x.key); store.set('pandora.slots', JSON.stringify(s)); renderPanel(false); }
  else if (a.id === 'save-slot') saveSlot();
  else if (a.id === 'export-world') exportWorld();
  else if (a.dataset.bak) { const raw = store.get('pandora.bak.' + a.dataset.bak); try { P.load(unpack(raw)); afterLoad(); toast(`${a.dataset.bak}번 백업(${P.yearOf(P.day())}년)으로 돌아갔습니다.`); closePanel(); } catch { toast('이 백업은 열 수 없습니다.'); } }
  else if (a.id === 'replay-btn') replay();
  else if (a.dataset.wmap !== undefined) { MINI.wmap = +a.dataset.wmap; worldMap(MINI.wmap); }
  else if (a.id === 'card-btn') sceneCard();
  else if (a.id === 'gif-btn') recordGif();
  else if (a.id === 'book-btn') historyBook();
  else if (a.id === 'link-btn') copyLink();
  else if (a.id === 'new-world') { const seed = parseInt($('#seed-in').value, 10) || Math.floor(Math.random() * 99999); newWorld(seed, P.W.teller); closePanel(); }
  else if (a.id === 'panel-close') closePanel();
  else if (a.id === 'msg-win') { const id = +a.dataset.ev; openPanel('chron', id || 'main'); }
  else if (a.dataset.p) { if (panel === a.dataset.p) closePanel(); else openPanel(a.dataset.p, a.dataset.p === 'chron' ? 'main' : null); }
  else if (a.dataset.s !== undefined) setSpeed(+a.dataset.s);
});
document.addEventListener('keydown', (e) => {
  if (e.target.matches('input, select, textarea')) return;
  if (e.key === ' ') { e.preventDefault(); setSpeed(speed ? 0 : 1); }
  if (e.key >= '1' && e.key <= '4') setSpeed(+e.key);
  if (e.key === 'Escape') { if (aim) { endAim(); return; } closePanel(); }
  if ((e.key === 'g' || e.key === 'G') && sel && P.byId(sel)?.alive) startAim('cmd', 'go', sel);
  if (e.key === 'd' || e.key === 'D') setDoc(!doc.on);
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  // windows by their first sound: 주민 p, 연대기 c, 세계 w, 손길 h, 설정 o; m map layers; f follow; l family line; , . previous/next person
  const win = { p: 'people', c: 'chron', w: 'world', h: 'hand', o: 'opts' }[e.key.toLowerCase()];
  if (win) { if (panel === win) closePanel(); else openPanel(win, win === 'chron' ? 'main' : null); }
  if (e.key === 'm' || e.key === 'M') { openPanel('world', 'world'); setTimeout(() => document.getElementById('world-map')?.scrollIntoView({ block: 'center' }), 50); }
  if ((e.key === 'f' || e.key === 'F') && sel) { cam.follow = !cam.follow; if (cam.follow) cam.z = Math.max(cam.z, 3); }
  if ((e.key === 'l' || e.key === 'L') && P.W.line && !P.W.line.over) document.getElementById('line-btn')?.click();
  if ((e.key === ',' || e.key === '.') && P.W) {
    const cur = sel && P.byId(sel), pool = cur ? P.members(P.vilOf(cur) || {}) : P.alive();
    if (pool.length) { const i = Math.max(0, pool.findIndex(p => p.id === sel)), n = pool[(i + (e.key === '.' ? 1 : pool.length - 1)) % pool.length]; sel = n.id; cam.follow = true; openPanel('person', n.id); }
  }
  if (e.key.startsWith('Arrow') && !panel) { const d = 48 / cam.z; if (e.key === 'ArrowLeft') cam.x -= d * S / 16 * 16; if (e.key === 'ArrowRight') cam.x += d * S / 16 * 16; if (e.key === 'ArrowUp') cam.y -= d * S / 16 * 16; if (e.key === 'ArrowDown') cam.y += d * S / 16 * 16; cam.follow = false; clampCam(); }
});
addEventListener('resize', () => { resize(); clampCam(); });
// only a world that was actually started is saved; the quiet world behind the title screen must never overwrite the player's save
document.addEventListener('visibilitychange', () => { if (document.hidden && running) autosave(); });
