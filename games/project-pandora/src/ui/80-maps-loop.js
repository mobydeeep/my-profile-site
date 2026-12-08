// ui/80-maps-loop.js — part of one shared scope: build.py joins ui/*.js in name order inside the IIFE opened in 00-core.js
// ---------- history replay: the world's years as a short film over today's land ----------
const ERA_DOT = ['#c8a070', '#e8c060', '#a0b0d0', '#e07050', '#60c0f0', '#80f0f8'];
const EV_MARK = { collapse: ['#ff3a3a', '☄'], myth: ['#d0b0ff', '✧'], merge: ['#9ae0ff', '∞'], wildfire: ['#ff7a3a', '♨'], 'famine-end': ['#9ae06a', '✿'], coup: ['#ff8ab0', '♛'], annex: ['#c0a0a0', '⚑'], prophecy: ['#d0b0ff', '✧'], wanderer: ['#c8ccf0', '➜'], migrate: ['#8ad0ff', '➜'], war: ['#ff5a4a', '⚔'], battle: ['#ff5a4a', '⚔'], raid: ['#ff8a4a', '⚔'], plague: ['#9ae06a', '☠'], famine: ['#e0b04a', '☠'], drought: ['#e0b04a', '☀'], flood: ['#5ab0ff', '≈'], found: ['#7ad0ff', '⌂'], era: ['#ffe58a', '★'], tech: ['#ffe58a', '✦'], discover: ['#ffe58a', '✦'], hero: ['#ffd0f0', '♛'], leader: ['#ffd0f0', '♛'], volcano: ['#ff7a3a', '▲'], fall: ['#c0a0a0', '✕'], ruin: ['#c0a0a0', '✕'], peace: ['#9ae0ff', '☮'], pact: ['#9ae0ff', '☮'], smog: ['#a0a0a0', '☁'], clan: ['#f0c0ff', '♥'] };
function replay() {
  const W = P.W, H = W.hist || [];
  const box = $('#replay'); if (!box || H.length < 2) return;
  closePanel(); box.hidden = false; hint('replay');
  const c = box.querySelector('canvas'), g = c.getContext('2d'), mw = P.MAP_W, mh = P.MAP_H, sc = Math.max(2, Math.floor(Math.min(innerWidth * .92 / mw, innerHeight * .5 / mh)));
  c.width = mw * sc; c.height = mh * sc;
  const land = document.createElement('canvas'); land.width = c.width; land.height = c.height; const lg = land.getContext('2d');
  // the land as it was: start from today's map and undo every landslide, new lake and lava field back to the first year
  const cur = Uint8Array.from(W.tile);
  for (let k = H.length - 1; k >= 0; k--) for (const [i, old] of (H[k].g || []).slice().reverse()) cur[i] = old;
  const paint = (i) => { const x = (i % mw) * sc, y = ((i / mw) | 0) * sc; lg.fillStyle = MINI_COL[cur[i]] || '#555'; lg.fillRect(x, y, sc, sc); lg.fillStyle = 'rgba(8,10,30,.45)'; lg.fillRect(x, y, sc, sc); };
  for (let i = 0; i < mw * mh; i++) paint(i);
  let at = -1;
  const landTo = (k) => {
    while (at < k) { at++; for (const [i, , nu] of H[at].g || []) { cur[i] = nu; paint(i); } }
    while (at > k) { for (const [i, old] of (H[at].g || []).slice().reverse()) { cur[i] = old; paint(i); } at--; }
  };
  const bar = box.querySelector('input[type=range]'); bar.min = 0; bar.max = H.length - 1; bar.value = 0;
  // the strip under the slider: each year coloured by its most advanced age, with a tick where something big happened
  const strip = box.querySelector('.rp-strip'), sg = strip.getContext('2d'); strip.width = H.length; strip.height = 10;
  H.forEach((h, k) => { sg.fillStyle = ERA_DOT[Math.max(0, ...h.v.map(v => v[3]))] || '#555'; sg.fillRect(k, 0, 1, 10); if ((h.e || []).some(e => e[0] === 'war' || e[0] === 'era' || e[0] === 'plague')) { sg.fillStyle = '#fff'; sg.fillRect(k, 0, 1, 3); } });
  const base = Math.max(60, Math.min(400, 40000 / H.length)); let speed = 1, pos = 0, playing = true, lastT = 0;
  const yearEl = box.querySelector('b'), noteEl = box.querySelector('p'), evEl = box.querySelector('.rp-ev');
  let shown = -1;
  const frame = (now) => {
    if (box.hidden) return;
    if (!lastT) lastT = now;
    if (playing) { pos = Math.min(H.length - 1, pos + (now - lastT) / base * speed); bar.value = Math.floor(pos); }
    lastT = now;
    const i = Math.max(0, Math.min(H.length - 1, Math.floor(pos))), h = H[i], frac = pos - i;
    landTo(i); g.drawImage(land, 0, 0);
    if ((h.g || []).length) { g.fillStyle = `rgba(255,140,60,${.6 * (1 - frac)})`; for (const [j] of h.g) g.fillRect((j % mw) * sc, ((j / mw) | 0) * sc, sc, sc); }
    const atV = new Map(h.v.map(v => [v[4], v]));
    g.strokeStyle = '#e0e4ec'; g.lineWidth = Math.max(1, sc / 2);
    for (const [a, b] of h.r) { const A = atV.get(a), B = atV.get(b); if (A && B) { g.beginPath(); g.moveTo(A[0] * sc, A[1] * sc); g.lineTo(B[0] * sc, B[1] * sc); g.stroke(); } }
    drawRelations(g, sc, h.v, h.p, h.w, h.t, null);
    for (const [x, y, n, e, , city] of h.v) { const r = Math.max(2, Math.sqrt(n) * sc * .55); g.fillStyle = ERA_DOT[e] || '#fff'; g.beginPath(); g.arc(x * sc, y * sc, r, 0, Math.PI * 2); g.fill(); if (city) { g.strokeStyle = '#ffe58a'; g.lineWidth = 2; g.stroke(); } }
    // big events of the year ripple out from where they happened
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${Math.max(12, sc * 3)}px sans-serif`;
    for (const [t, x, y] of h.e || []) {
      const [col, ch] = EV_MARK[t] || ['#ffffff', '•'], rr = (4 + frac * 10) * sc / 2;
      g.globalAlpha = 1 - frac * .8; g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.arc(x * sc, y * sc, rr, 0, Math.PI * 2); g.stroke();
      g.globalAlpha = 1; g.fillStyle = col; g.fillText(ch, x * sc, y * sc - rr - sc);
    }
    if (i !== shown) {
      shown = i;
      const yr = W.years.find(y => y.y === h.y), pop = h.v.reduce((a, v) => a + v[2], 0), top = Math.max(0, ...h.v.map(v => v[3]));
      yearEl.textContent = `세계력 ${h.y}년 · ${P.ERA_NAMES[P.ERAS[top]]} 시대 · ${pop}명 · 마을 ${h.v.length}곳`;
      noteEl.textContent = yr && yr.name ? `「${yr.name}」` : '';
      evEl.innerHTML = (h.e || []).map(([t, , , tx]) => `<li><span style="color:${(EV_MARK[t] || ['#fff'])[0]}">${(EV_MARK[t] || ['', '•'])[1]}</span> ${esc(tx)}</li>`).join('');
    }
    if (playing && pos >= H.length - 1) playing = false;
    box.querySelector('[data-rp="play"]').textContent = playing ? '❚❚ 멈춤' : (pos >= H.length - 1 ? '↺ 처음부터' : '▶ 계속');
    requestAnimationFrame(frame);
  };
  bar.oninput = () => { pos = +bar.value; playing = false; };
  box.onclick = (e) => {
    const b = e.target.closest('[data-rp]'); if (!b) return;
    const k = b.dataset.rp;
    if (k === 'close') { box.hidden = true; return; }
    if (k === 'speed') { speed = speed >= 4 ? 1 : speed * 2; b.textContent = `${speed}배`; return; }
    if (k === 'prev' || k === 'next') { playing = false; pos = Math.max(0, Math.min(H.length - 1, Math.floor(pos) + (k === 'prev' ? -1 : 1))); bar.value = pos; return; }
    if (playing) playing = false; else { if (pos >= H.length - 1) pos = 0; playing = true; }
  };
  requestAnimationFrame(frame);
}
// ---------- minimap: the whole world small, villages and railways on it; tap to go there ----------
const MINI = { c: null, base: null, day: -1, w: 0, h: 0 };
const MINI_COL = ['#1f4a8a', '#3d7fd2', '#e0cc8a', '#6fb04a', '#2f7a30', '#9a8a6a', '#7a7a80', '#4e6a3a', '#9ccf5a', '#e9c67c', '#eef3f8', '#5a2a24', '#1f5a24'];
function miniBase(sc) {
  const W = P.W, mw = P.MAP_W, mh = P.MAP_H;
  if (MINI.day !== P.day() || !MINI.base || MINI.base.width !== mw * sc) {
    MINI.day = P.day(); MINI.base = MINI.base && MINI.base.width === mw * sc ? MINI.base : document.createElement("canvas"); MINI.base.width = mw * sc; MINI.base.height = mh * sc;
    const b = MINI.base.getContext('2d'), img = b.createImageData(mw * sc, mh * sc), d = img.data;
    for (let i = 0; i < mw * mh; i++) {
      let col = MINI_COL[W.tile[i]] || '#555'; if (W.railT && W.railT[i]) col = '#d0d0d8'; else if (W.road && W.road[i]) col = '#b09a70'; else if (W.farm[i]) col = '#a07840';
      const n = parseInt(col.slice(1), 16), x = (i % mw) * sc, y = ((i / mw) | 0) * sc;
      for (let dy = 0; dy < sc; dy++) for (let dx = 0; dx < sc; dx++) { const j = ((y + dy) * mw * sc + x + dx) * 4; d[j] = n >> 16; d[j + 1] = (n >> 8) & 255; d[j + 2] = n & 255; d[j + 3] = 255; }
    }
    b.putImageData(img, 0, 0);
    for (const r of W.ruins || []) { b.strokeStyle = '#b0a8a0'; b.lineWidth = 1.5; b.beginPath(); b.moveTo(r.x * sc - 3, r.y * sc - 3); b.lineTo(r.x * sc + 3, r.y * sc + 3); b.moveTo(r.x * sc + 3, r.y * sc - 3); b.lineTo(r.x * sc - 3, r.y * sc + 3); b.stroke(); }
    for (const v of W.vils) if (v.alive) { const r = v.city ? 4 : 3; b.fillStyle = '#1a1420'; b.fillRect(v.x * sc - r, v.y * sc - r, r * 2 + 1, r * 2 + 1); b.fillStyle = v.color; b.fillRect(v.x * sc - r + 1, v.y * sc - r + 1, r * 2 - 1, r * 2 - 1); }
  }
  return MINI.base;
}
// the same small map with relations or faiths laid over it (mode 1 relations, 2 faiths)
function mapLayer(g, sc, mode) {
  const W = P.W;
  if (mode === 2) { g.font = 'bold 9px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const v of W.vils) if (v.alive && v.faith >= 0) { const m = W.myths.find(x => x.id === v.faith); g.fillStyle = FAITH_COL[v.faith % FAITH_COL.length]; g.beginPath(); g.arc(v.x * sc, v.y * sc, v.city ? 7 : 6, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 1; g.stroke(); if (m) { g.fillStyle = '#111'; g.fillText(m.name.replace(/[' ]/g, '')[0], v.x * sc, v.y * sc + .5); } } }
  else if (mode === 1) drawRelations(g, sc, W.vils.filter(v => v.alive).map(v => [v.x, v.y, 0, 0, v.id]), W.pacts.map(x => [x.a, x.b]), W.wars.filter(x => !x.over).map(x => [x.a, x.b]), W.routes.filter(x => x.n >= 3).map(x => [x.a, x.b]), W.vils.filter(v => v.alive && v.lord >= 0).map(v => [v.id, v.lord]));
}
function worldMap(mode) {
  const c = $('#world-map'); if (!c || !P.W) return;
  const sc = 2; c.width = P.MAP_W * sc; c.height = P.MAP_H * sc; const g = c.getContext('2d');
  g.drawImage(miniBase(sc), 0, 0); mapLayer(g, sc, mode);
  document.querySelectorAll('[data-wmap]').forEach(b => b.classList.toggle('on', +b.dataset.wmap === mode));
}
function miniDraw() {
  const c = $('#mini'); if (!c || c.offsetParent === null || !P.W) return;
  const W = P.W, mw = P.MAP_W, mh = P.MAP_H, sc = 2;
  if (c.width !== mw * sc) { c.width = mw * sc; c.height = mh * sc; }
  const g = c.getContext('2d');
  g.drawImage(miniBase(sc), 0, 0);
  const hw = VW / cam.z / S * sc, hh = VH / cam.z / S * sc, cx = cam.x / S * sc, cy = cam.y / S * sc;
  g.strokeStyle = '#ffe58a'; g.lineWidth = 1; g.strokeRect(Math.round(cx - hw / 2) + .5, Math.round(cy - hh / 2) + .5, Math.round(hw), Math.round(hh));
  mapLayer(g, sc, MINI.rel || 0);
  if (sel) { const p = P.byId(sel); if (p && p.alive) { g.fillStyle = '#fff'; g.fillRect(p.x * sc - 1, p.y * sc - 1, 3, 3); } }
}
const FAITH_COL = ['#ff6a8a', '#6ad0ff', '#ffd76a', '#9aff7a', '#c08aff', '#ff9a4a', '#4affd0', '#ffffff', '#ff4aff', '#a0a0ff'];
// gold dashes for trade, green for alliances, red for war, grey arrows for tribute
function drawRelations(g, sc, vils, pacts, wars, routes, lords) {
  const at = new Map(vils.map(v => [v[4], v]));
  const line = (pairs, col, w, dash) => { g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash); for (const [a, b] of pairs || []) { const A = at.get(a), B = at.get(b); if (!A || !B) continue; g.beginPath(); g.moveTo(A[0] * sc, A[1] * sc); g.lineTo(B[0] * sc, B[1] * sc); g.stroke(); } g.setLineDash([]); };
  line(routes, 'rgba(255,214,110,.8)', Math.max(1, sc / 3), [sc, sc]);
  line(lords, 'rgba(200,200,220,.7)', Math.max(1, sc / 3), [sc / 2, sc]);
  line(pacts, '#6ef08a', Math.max(1.5, sc / 2), []);
  line(wars, '#ff4a3a', Math.max(2, sc * .7), []);
  // a mark in the middle of each line too, so colour is never the only clue
  g.font = `bold ${Math.max(9, sc * 4)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const mark = (pairs, ch, col) => { for (const [a, b] of pairs || []) { const A = at.get(a), B = at.get(b); if (!A || !B) continue; const x = (A[0] + B[0]) / 2 * sc, y = (A[1] + B[1]) / 2 * sc; g.fillStyle = '#0a0c20'; g.fillText(ch, x + 1, y + 1); g.fillStyle = col; g.fillText(ch, x, y); } };
  mark(wars, '⚔', '#ff7a6a'); mark(pacts, '+', '#9affb0'); mark(lords, '↑', '#e0e0f0');
}
document.addEventListener('click', (e) => {
  if (e.target.closest('#mini-rel')) { const b = e.target.closest('#mini-rel'); MINI.rel = ((MINI.rel || 0) + 1) % 3; b.classList.toggle('on', !!MINI.rel); b.textContent = ['관계', '관계', '신앙'][MINI.rel]; b.title = ['마을 사이 관계 보기', '지금: 관계(금빛 점선 교역, 초록 동맹, 빨강 전쟁). 누르면 신앙', '지금: 신앙(같은 색은 같은 신). 누르면 끄기'][MINI.rel]; hint('mini'); return; }
  const c = e.target.closest('#mini'); if (!c) return;
  const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * P.MAP_W, y = (e.clientY - r.top) / r.height * P.MAP_H;
  centerOn(Math.floor(x), Math.floor(y)); cam.follow = false;
});
let drawMs = 6;
// ---------- main loop ----------
function frame(now) {
  const dt = Math.min(100, now - last); last = now;
  if (running && P.W) {
    acc += dt / 1000 * SPEEDS[speed];
    // keep the screen smooth: the world gets what is left of a ~30ms frame after drawing (4–12ms), so slow phones stay near 30fps
    const budget = Math.max(4, Math.min(12, 30 - drawMs)), t0 = performance.now(); let n = 0; while (acc >= 1 && n < 60 && performance.now() - t0 < budget) { P.tick(); acc -= 1; n++; }
    if (acc > 2) acc = 1;
    feed();
    if (P.day() - lastSaveDay >= 6 && now - lastSaveAt > 60000) autosave();
  }
  msgStep(dt); docStep(dt); sndStep(dt);
  if (P.W) { const d0 = performance.now(); draw(now); drawMs = drawMs * .9 + (performance.now() - d0) * .1; }
  if ((hudT += dt) > 200) { hudT = 0; if (P.W) { hud(); miniDraw(); goalToast(); } if (panel && panel !== 'chron' && panel !== 'opts' && panel !== 'tree' && !document.querySelector('#panel-body button.ai[disabled]') && document.activeElement?.id !== 'people-q' && !(panel === 'people' && peopleQ) && (panelT += 200) > 1000) { panelT = 0; renderPanel(false); } }
  requestAnimationFrame(frame);
}
function setSpeed(s) { speed = s; document.querySelectorAll('#speed-win button').forEach(b => b.classList.toggle('on', +b.dataset.s === s)); }
