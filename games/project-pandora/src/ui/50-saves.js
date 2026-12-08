// ui/50-saves.js — part of one shared scope: build.py joins ui/*.js in name order inside the IIFE opened in 00-core.js
// ---------- timelines: save points & parallel worlds ----------
function slots() { try { return JSON.parse(store.get('pandora.slots') || '[]'); } catch { return []; } }
function timelineHtml() {
  const s = slots();
  return `<h4>평행세계</h4><p class="dim">지금 순간을 저장해 두었다가, 그 순간으로 돌아가 다른 역사를 시작할 수 있습니다. 같은 시점에서 갈라져도 우연이 달라져 다른 이야기가 펼쳐집니다.</p>
    <button class="btn" id="save-slot">지금 시점 저장하기</button>
    <h4>세계 파일</h4><p class="dim">세계를 파일로 내려받아 두면 브라우저 기록을 지워도, 다른 기기에서도 이어서 볼 수 있습니다.</p>
    <div class="row2"><button class="btn" id="export-world">파일로 내보내기</button><label class="btn" for="import-world">파일 불러오기</label><input type="file" id="import-world" accept=".pandora,.json,application/json" hidden></div>
    <p class="dim" id="file-msg" aria-live="polite"></p>
    ${s.length ? `<ul class="slots">${s.map((x, i) => `<li><b>${esc(x.label)}</b><small>평행세계 #${x.branch} · 인구 ${x.pop} · 마을 ${x.vils}</small><span><button class="btn sm" data-branch="${i}">여기서 분기</button><button class="btn sm ghost" data-delslot="${i}">삭제</button></span></li>`).join('')}</ul>` : '<p class="dim">저장된 시점이 없습니다.</p>'}`;
}
// a world as a file: compressed, with a small header so it can be recognised later
function exportWorld() {
  const W = P.W, v = W.vils.filter(x => x.alive), name = (v[0] ? v[0].name : '판도라') + '_' + P.dateStr(P.day()).replace(/\s+/g, '_');
  const body = JSON.stringify({ pandora: 2, saved: new Date().toISOString(), data: 'LZ1' + LZString.compressToBase64(P.serialize()) });
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type: 'application/json' })); a.download = name + '.pandora';
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  const m = $('#file-msg'); if (m) m.textContent = `${a.download} 파일로 내보냈습니다.`;
}
function importWorld(file) {
  const m = $('#file-msg'), rd = new FileReader();
  rd.onload = () => {
    try {
      let txt = String(rd.result), json;
      try { const o = JSON.parse(txt); json = o.pandora ? LZString.decompressFromBase64(o.data.slice(3)) : txt; } catch { json = txt; }
      const W = JSON.parse(json); if (!W.people || !W.tile) throw new Error('판도라 세계 파일이 아닙니다');
      P.load(W); afterLoad(); autosave(); closePanel();
    } catch (err) { if (m) m.textContent = '불러오지 못했습니다: ' + (err.message || err); }
  };
  rd.readAsText(file);
}
document.addEventListener('change', (e) => { if (e.target && e.target.id === 'import-world' && e.target.files[0]) importWorld(e.target.files[0]); });
function saveSlot() {
  const W = P.W, s = slots();
  const entry = { label: P.dateStr(P.day()), branch: W.branch, pop: P.alive().length, vils: W.vils.filter(v => v.alive).length, at: Date.now() };
  const key = 'pandora.slot.' + entry.at;
  if (!store.set(key, pack(P.serialize()))) { alert('저장 공간이 부족합니다. 오래된 시점을 지워 주세요.'); return; }
  s.unshift({ ...entry, key }); while (s.length > 3) { const old = s.pop(); store.del(old.key); }
  store.set('pandora.slots', JSON.stringify(s)); renderPanel(false);
}
function branchSlot(i) {
  const s = slots()[i]; if (!s) return; const json = unpack(store.get(s.key)); if (!json) return;
  const n = (+store.get('pandora.branches') || 1) + 1; store.set('pandora.branches', String(n));
  P.branchFrom(json, n); afterLoad(); closePanel();
}

// ---------- world lifecycle ----------
function afterLoad() {
  rebuildTerrain(); msgQ.length = 0; msgCur = null; sel = null; cam.follow = false;
  const v = P.W.vils.find(x => x.alive) || P.W.vils[0]; if (v) centerOn(v.x, v.y);
  const last = P.W.events.slice(-1)[0]; if (last) { msgQ.push(last); }
  hud();
}
function newWorld(seed, teller) {
  P.create(seed, teller || 'classic'); afterLoad();
  const v = P.W.vils[0]; centerOn(v.x, v.y);
  autosave();
}
let lastSaveDay = -1;
let lastSaveAt = 0;
function autosave() { if (P.W) { store.set('pandora.auto', pack(P.serialize())); lastSaveDay = P.day(); lastSaveAt = performance.now(); } }
