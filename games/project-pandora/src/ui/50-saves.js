// ui/50-saves.js — part of one shared scope: build.py joins ui/*.js in name order inside the IIFE opened in 00-core.js
// ---------- timelines: save points & parallel worlds ----------
function slots() { try { return JSON.parse(store.get('pandora.slots') || '[]'); } catch { return []; } }
function timelineHtml() {
  const s = slots();
  return `<h4>평행세계</h4><p class="dim">지금 순간을 저장해 두었다가, 그 순간으로 돌아가 다른 역사를 시작할 수 있습니다. 손길을 내리기 직전에는 '갈림길'이 저절로 저장되어, 그 손길이 없었다면 어땠을지 시험해 볼 수 있습니다. 같은 시점에서 갈라져도 우연이 달라져 다른 이야기가 펼쳐집니다.</p>
    <button class="btn" id="save-slot">지금 시점 저장하기</button>
    <h4>세계 파일</h4><p class="dim">세계를 파일로 내려받아 두면 브라우저 기록을 지워도, 다른 기기에서도 이어서 볼 수 있습니다.</p>
    <div class="row2"><button class="btn" id="export-world">파일로 내보내기</button><label class="btn" for="import-world">파일 불러오기</label><input type="file" id="import-world" accept=".pandora,.json,application/json" hidden></div>
    <p class="dim" id="file-msg" aria-live="polite"></p>
    ${branchTable()}
    ${(() => { const m = bakMeta(), have = [1, 2, 3].filter(i => store.get('pandora.bak.' + i)); return have.length ? `<h4>자동 백업</h4><p class="dim">게임 속 2년마다 자동 저장을 백업으로 돌려 둡니다(최근 3개). 자동 저장이 깨지면 이어하기가 백업에서 자동으로 이어 갑니다.</p><div class="acts">${have.map(i => `<button class="btn sm" data-bak="${i}">${i}번 백업 · ${(m[i] || {}).y ?? '?'}년 · ${(m[i] || {}).pop ?? '?'}명</button>`).join('')}</div>` : ''; })()}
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
document.addEventListener('change', (e) => { if (e.target && e.target.id === 'import-world' && e.target.files[0]) importWorld(e.target.files[0]); if (e.target && e.target.matches && e.target.matches('[data-cmdjob]') && e.target.value) { if (P.command(sel, 'job', e.target.value)) { toast('직업을 바꿨습니다.'); renderPanel(false); } } });
// note: a crossroads save is made automatically just before each gift from the sky, so "what if I hadn't?" can be tried
function saveSlot(note) {
  const W = P.W, s = slots();
  const entry = { label: P.dateStr(P.day()) + (note ? ` · ${note}` : ''), branch: W.branch, pop: P.alive().length, vils: W.vils.filter(v => v.alive).length, at: Date.now(), auto: !!note };
  const key = 'pandora.slot.' + entry.at;
  if (!store.set(key, pack(P.serialize()))) { alert('저장 공간이 부족합니다. 오래된 시점을 지워 주세요.'); return; }
  s.unshift({ ...entry, key });
  // keep three of your own save points and the two latest crossroads
  const own = s.filter(x => !x.auto), cross = s.filter(x => x.auto);
  for (const old of [...own.slice(3), ...cross.slice(2)]) store.del(old.key);
  const keep = new Set([...own.slice(0, 3), ...cross.slice(0, 2)]);
  store.set('pandora.slots', JSON.stringify(s.filter(x => keep.has(x)))); if (!note) renderPanel(false);
}
function branchSlot(i) {
  const s = slots()[i]; if (!s) return; const json = unpack(store.get(s.key)); if (!json) return;
  const n = (+store.get('pandora.branches') || 1) + 1; store.set('pandora.branches', String(n));
  P.branchFrom(json, n); P.W.branchFrom = s.label; afterLoad(); branchNote(); closePanel();
}

// ---------- world lifecycle ----------
function afterLoad() {
  if (P.W) P.W.started = true;
  setTimeout(lineChip, 0);
  rebuildTerrain(); msgQ.length = 0; msgCur = null; sel = null; cam.follow = false;
  const v = P.W.vils.find(x => x.alive) || P.W.vils[0]; if (v) centerOn(v.x, v.y);
  const last = P.allEvents().filter(e => worldNews(e)).slice(-1)[0]; if (last) { msgQ.push(last); }   // on opening, the latest thing the whole world heard
  hud();
}
function worldOpts() { const g = (id, d) => (document.getElementById(id) || {}).value || d; return { size: g('t-size', 'normal'), shape: g('t-shape', 'continent'), start: g('t-start', 'normal'), clim: g('t-clim', 'normal'), scen: g('t-scen', 'none'), rich: g('t-rich', 'normal'), fog: !(document.getElementById('t-fog') && !document.getElementById('t-fog').checked) }; }
// the museum: a line for every world that has been lived in, kept across worlds
function museumRecord() {
  if (!P.W || !P.W.started) return;
  const W = P.W, al = P.alive(), heroes = (W.heroes || []).map(h => h.name).slice(0, 3);
  let mus = []; try { mus = JSON.parse(store.get('pandora.museum') || '[]'); } catch { }
  mus = mus.filter(m => m.seed !== W.seed || m.y > P.yearOf(P.day()));
  mus.unshift({ seed: W.seed, y: P.yearOf(P.day()), pop: Math.max(al.length, W.maxPop || 0), vils: W.vils.filter(v => v.alive).length, era: P.ERAS[Math.max(0, ...W.vils.filter(v => v.alive).map(v => P.ERAS.indexOf(Art.eraOf(v, P))))] || 'stone', heroes, ending: W.ending ? W.ending.k : null, name: (W.vils[0] || {}).name, scen: W.scenario ? W.scenario.k + ':' + (W.scenario.done || '') : null, at: Date.now() });
  store.set('pandora.museum', JSON.stringify(mus.slice(0, 20)));
}
function newWorld(seed, teller, opts) {
  museumRecord();
  P.create(seed, teller || 'classic', opts || worldOpts()); P.W.started = true; afterLoad();
  const v = P.W.vils[0]; centerOn(v.x, v.y);
  autosave();
}
let lastSaveDay = -1;
let lastSaveAt = 0;
// the autosave rotates into three backups every couple of in-game years, so one broken write never costs a whole world
function autosave() {
  if (!P.W) return;
  const prev = store.get('pandora.auto'), meta = bakMeta();
  if (prev && P.day() - (meta.lastDay ?? -1e9) >= P.DPY * 2 && (meta.seed == null || meta.seed === P.W.seed)) {
    for (let i = 3; i > 1; i--) { const b = store.get('pandora.bak.' + (i - 1)); if (b) { store.set('pandora.bak.' + i, b); meta[i] = meta[i - 1]; } }
    store.set('pandora.bak.1', prev); meta[1] = meta.cur || null; meta.lastDay = P.day();
  }
  if (meta.seed != null && meta.seed !== P.W.seed) { for (let i = 1; i <= 3; i++) { store.del('pandora.bak.' + i); delete meta[i]; } meta.lastDay = P.day(); }
  meta.seed = P.W.seed; meta.cur = { y: P.yearOf(P.day()), pop: P.alive().length, name: P.W.vils[0] ? P.W.vils[0].name : '' };
  const packed = pack(P.serialize());
  store.set('pandora.auto', packed); store.set('pandora.bakmeta', JSON.stringify(meta)); branchNote(packed);
  lastSaveDay = P.day(); lastSaveAt = performance.now();
  museumRecord();
}
// each branch of the same world leaves a short summary, so two histories can be laid side by side
function branchNote(packed) {
  const W = P.W; if (!W) return; let all; try { all = JSON.parse(store.get('pandora.branchsum') || '{}'); } catch { all = {}; }
  const live = W.vils.filter(v => v.alive), r = Object.values(W.clanRel || {});
  all[`${W.seed}:${W.branch}`] = { seed: W.seed, branch: W.branch, from: W.branchFrom || '', y: P.yearOf(P.day()), pop: P.alive().length, vils: live.length, wars: W.wars.length, heroes: (W.heroes || []).length, era: live.reduce((a, v) => Math.max(a, P.ERAS.indexOf(Art.eraOf(v, P))), 0), ach: Object.keys(W.ach || {}).length, divine: W.divine || 0, falls: (W.cycles || []).length, at: Date.now() };
  const keys = Object.keys(all).sort((a, b) => all[b].at - all[a].at); for (const k of keys.slice(12)) delete all[k];
  store.set('pandora.branchsum', JSON.stringify(all));
  // once a world has more than one branch, keep each branch's latest state (four at most) so one can step across
  if (packed && Object.values(all).filter(b => b.seed === W.seed).length >= 2) {
    const key = `pandora.br.${W.seed}:${W.branch}`; store.set(key, packed);
    let keys; try { keys = JSON.parse(store.get('pandora.brkeys') || '[]'); } catch { keys = []; }
    keys = [key, ...keys.filter(k => k !== key)]; for (const k of keys.slice(4)) store.del(k);
    store.set('pandora.brkeys', JSON.stringify(keys.slice(0, 4)));
  }
}
function branchTable() {
  let all; try { all = JSON.parse(store.get('pandora.branchsum') || '{}'); } catch { return ''; }
  const mine = Object.values(all).filter(b => b.seed === P.W.seed).sort((a, b) => a.branch - b.branch);
  if (mine.length < 2) return '';
  const row = (k, f) => `<tr><th>${k}</th>${mine.map(b => `<td>${f(b)}</td>`).join('')}</tr>`;
  return `<h4>갈래 나란히 보기</h4><div class="cmp-wrap"><table class="rec cmp"><tr><th></th>${mine.map(b => `<th>${b.branch === 1 ? '본래 세계' : `갈래 #${b.branch}`}${b.branch === P.W.branch ? ' (지금)' : store.get(`pandora.br.${b.seed}:${b.branch}`) ? `<br><button class="btn sm" data-gobranch="${b.seed}:${b.branch}">이 갈래로 가기</button>` : ''}</th>`).join('')}</tr>
    ${row('갈라진 곳', b => b.from ? esc(b.from) : '-')}${row('지금 해', b => `${b.y}년`)}${row('인구', b => `${b.pop}명`)}${row('마을', b => `${b.vils}곳`)}${row('가장 앞선 시대', b => P.ERA_NAMES[P.ERAS[b.era]])}${row('전쟁', b => `${b.wars}번`)}${row('영웅', b => `${b.heroes}명`)}${row('내린 손길', b => `${b.divine}번`)}${row('무너진 문명', b => `${b.falls}번`)}${row('도전 과제', b => `${b.ach}/${P.ACH.length}`)}</table></div><p class="hint">같은 씨앗에서 갈라진 역사들입니다. 각 갈래는 마지막으로 저장된 때의 모습입니다.</p>`;
}
function bakMeta() { try { return JSON.parse(store.get('pandora.bakmeta') || '{}'); } catch { return {}; } }
// try the autosave, then each backup in turn; never quietly replace a world that would not open
function loadBest() {
  const keys = ['pandora.auto', 'pandora.bak.1', 'pandora.bak.2', 'pandora.bak.3'];
  for (let i = 0; i < keys.length; i++) {
    const raw = store.get(keys[i]); if (!raw) continue;
    try { P.load(unpack(raw)); if (!P.W || !P.W.people) throw 0; return i; } catch { }
  }
  return -1;
}
