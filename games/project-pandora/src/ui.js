/* ============================================================
 * PROJECT PANDORA — screen, camera and RPG windows
 * ============================================================ */
(() => {
'use strict';
const P = Pandora, S = Art.S;
const $ = (s) => document.querySelector(s);
const view = $('#view'), ctx = view.getContext('2d');
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch { } }
};
const SPEEDS = [0, 4, 20, 100, 400];
let speed = 1, acc = 0, last = performance.now(), running = false;
let terrain = null, terrainSeason = -1;
const cam = { x: 0, y: 0, z: 2, follow: false };
let sel = null;                                           // selected person id
let dpr = 1, VW = 0, VH = 0;

// ---------- canvas & camera ----------
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  VW = view.clientWidth; VH = view.clientHeight;
  view.width = Math.round(VW * dpr); view.height = Math.round(VH * dpr);
}
function clampCam() {
  const ww = P.MAP_W * S, wh = P.MAP_H * S, hw = VW / cam.z / 2, hh = VH / cam.z / 2;
  cam.x = ww < hw * 2 ? ww / 2 : Math.min(Math.max(cam.x, hw - S * 2), ww - hw + S * 2);
  cam.y = wh < hh * 2 ? wh / 2 : Math.min(Math.max(cam.y, hh - S * 3), wh - hh + S * 4);
}
const toWorld = (sx, sy) => [(sx - VW / 2) / cam.z + cam.x, (sy - VH / 2) / cam.z + cam.y];
function zoomTo(z, sx = VW / 2, sy = VH / 2) {
  z = Math.min(5, Math.max(1, Math.round(z)));
  if (z === cam.z) return;
  const [wx, wy] = toWorld(sx, sy); cam.z = z;
  cam.x = wx - (sx - VW / 2) / cam.z; cam.y = wy - (sy - VH / 2) / cam.z; clampCam();
}
function centerOn(x, y) { cam.x = x * S + S / 2; cam.y = y * S + S / 2; clampCam(); }

// ---------- terrain cache ----------
function rebuildTerrain() {
  if (!terrain) terrain = Art.canvas(P.MAP_W * S, P.MAP_H * S);
  Art.buildTerrain(terrain, P.W, P); terrainSeason = P.seasonOf(P.day());
}
function flushDirty() {
  const d = P.ephemeral.dirty; if (!d.length) return;
  if (d.includes(-1) || P.seasonOf(P.day()) !== terrainSeason) { d.length = 0; rebuildTerrain(); return; }
  const g = terrain.getContext('2d'), seen = new Set();
  for (const i of d) { if (seen.has(i)) continue; seen.add(i); Art.drawTile(g, P.W, P, i); }
  d.length = 0;
}

// ---------- drawing ----------
function personTool(p) {
  const a = p.act; if (!a) return '';
  if (a.at && a.work > 0) return { chop: 'axe', farm: 'hoe', build: 'hammer', fish: 'rod', forage: 'basket', quarry: 'hammer' }[a.type] || '';
  if (p.inv.food >= 1) return 'basket'; if (p.inv.wood >= 1) return 'wood';
  return '';
}
function draw(t) {
  const W = P.W; if (!W) return;
  flushDirty();
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#2b5aa6'; ctx.fillRect(0, 0, view.width, view.height);
  if (sel && cam.follow) { const p = P.byId(sel); if (p && p.alive) { const fr = Math.min(1, acc); cam.x += ((p.fx + (p.x - p.fx) * fr) * S + 8 - cam.x) * .15; cam.y += ((p.fy + (p.y - p.fy) * fr) * S + 8 - cam.y) * .15; clampCam(); } }
  const k = cam.z * dpr, ox = Math.round(view.width / 2 - cam.x * k), oy = Math.round(view.height / 2 - cam.y * k);
  ctx.setTransform(k, 0, 0, k, ox, oy);
  ctx.drawImage(terrain, 0, 0);
  // visible window in tiles
  const [x0, y0] = toWorld(0, 0), [x1, y1] = toWorld(VW, VH);
  const tx0 = Math.max(0, Math.floor(x0 / S) - 1), ty0 = Math.max(0, Math.floor(y0 / S) - 1), tx1 = Math.min(P.MAP_W - 1, Math.ceil(x1 / S) + 1), ty1 = Math.min(P.MAP_H - 1, Math.ceil(y1 / S) + 2);
  // water sparkle
  const ft = Math.floor(t / 400);
  for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
    const i = y * P.MAP_W + x; if (W.tile[i] > 1) continue;
    const h = Art.hash(i * 3 + ft); if (h % 7) continue;
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(x * S + (h >> 3) % 13, y * S + (h >> 7) % 14, 2, 1);
  }
  // objects sorted by depth
  const night = P.isNight(), objs = [];
  for (const b of W.blds) if (b.x >= tx0 - 2 && b.x <= tx1 + 2 && b.y >= ty0 && b.y <= ty1 + 6) objs.push([b.y + .1, 'b', b]);
  for (const v of W.vils) if (v.alive && v.x >= tx0 - 2 && v.x <= tx1 + 2 && v.y >= ty0 - 2 && v.y <= ty1 + 2) objs.push([v.y, 'v', v]);
  const fr = Math.min(1, acc);
  for (const p of W.people) {
    if (!p.alive) continue;
    if (p.act && p.act.type === 'sleep' && p.act.at && p.home >= 0) { const h = W.blds.find(b => b.id === p.home); if (h && h.x === p.x && h.y === p.y) continue; }
    if (p.x < tx0 - 1 || p.x > tx1 + 1 || p.y < ty0 - 1 || p.y > ty1 + 1) continue;
    objs.push([p.fy + (p.y - p.fy) * fr + .2, 'p', p]);
  }
  objs.sort((a, b) => a[0] - b[0]);
  const vilMap = new Map(W.vils.map(v => [v.id, v]));
  const occupied = new Set(); for (const p of W.people) if (p.alive && p.home >= 0 && p.act && p.act.type === 'sleep') occupied.add(p.home);
  for (const [, kind, o] of objs) {
    if (kind === 'b') {
      const v = vilMap.get(o.vil);
      Art.buildingAny(ctx, o, v, P, o.x * S, o.y * S, Math.floor(t / 140), night && occupied.has(o.id));
    } else if (kind === 'v') {
      Art.stock(ctx, o, o.x * S, o.y * S); Art.banner(ctx, o, o.x * S, o.y * S - 4, t);
    } else {
      const p = o, wx = (p.fx + (p.x - p.fx) * fr) * S, wy = (p.fy + (p.y - p.fy) * fr) * S;
      const moving = p.fx !== p.x || p.fy !== p.y, working = p.act && p.act.at && p.act.work > 0 && p.act.type !== 'sleep' && p.act.type !== 'eat';
      const frame = moving ? 1 + (Math.floor(t / 160) % 2) : working ? (Math.floor(t / 220) % 2) : 0;
      if (p.id === sel) { ctx.fillStyle = 'rgba(255,230,90,.85)'; ctx.fillRect(wx + 3, wy + 15, 10, 1); ctx.fillRect(wx + 2, wy + 14, 1, 1); ctx.fillRect(wx + 13, wy + 14, 1, 1); }
      ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(wx + 4, wy + 14, 8, 2);
      const spr = Art.personSpriteAny(p, P, frame, personTool(p), moving, vilMap.get(p.vil)), top = Math.round(wy + 13 - spr.height);
      ctx.drawImage(spr, Math.round(wx), top);
      if (p.emote) Art.balloonAny(ctx, p.emote, Math.round(wx + 7), top - 14);
      else if (p.sick > 0 && Math.floor(t / 600) % 2) { ctx.fillStyle = '#7ac24a'; ctx.fillRect(Math.round(wx + 12), top - 2, 2, 2); }
    }
  }
  // night: darkness with warm light around fires and lived-in houses
  const h = P.hour(), dark = h >= 20 || h < 6 ? (h >= 21.5 || h < 4.5 ? .62 : .38) : h >= 18.5 ? .18 : h < 7 ? .2 : 0;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (dark > 0) {
    if (!draw.light) draw.light = Art.canvas(1, 1);
    const L = draw.light; if (L.width !== view.width || L.height !== view.height) { L.width = view.width; L.height = view.height; }
    const g = L.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, L.width, L.height);
    g.fillStyle = `rgba(10,14,46,${dark})`; g.fillRect(0, 0, L.width, L.height);
    g.globalCompositeOperation = 'destination-out';
    const glow = (wx, wy, r, a) => { const sx = ox + wx * k, sy = oy + wy * k, rr = r * k; const gr = g.createRadialGradient(sx, sy, 0, sx, sy, rr); gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(sx - rr, sy - rr, rr * 2, rr * 2); };
    for (const b of W.blds) {
      if (b.type === 'fire') glow(b.x * S + 8, b.y * S + 9, 46 + Math.sin(t / 120) * 3, .95);
      else if (occupied.has(b.id)) glow(b.x * S + 8, b.y * S + 10, 16, .8);
    }
    ctx.drawImage(L, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    for (const b of W.blds) if (b.type === 'fire') { const sx = ox + (b.x * S + 8) * k, sy = oy + (b.y * S + 9) * k, rr = 30 * k; const gr = ctx.createRadialGradient(sx, sy, 0, sx, sy, rr); gr.addColorStop(0, `rgba(255,150,60,${.25 * dark})`); gr.addColorStop(1, 'rgba(255,150,60,0)'); ctx.fillStyle = gr; ctx.fillRect(sx - rr, sy - rr, rr * 2, rr * 2); }
    ctx.globalCompositeOperation = 'source-over';
  }
  // weather
  const wthr = W.weather;
  if (wthr === '비' || wthr === '폭풍' || wthr === '눈') {
    const n = wthr === '눈' ? 70 : wthr === '폭풍' ? 160 : 90;
    for (let i = 0; i < n; i++) {
      const hh = Art.hash(i * 7919), sp = wthr === '눈' ? .03 : .5;
      const x = ((hh % 1000) / 1000 * VW + (wthr === '눈' ? Math.sin(t / 900 + i) * 12 : -t * .12)) % VW, y = (((hh >> 10) % 1000) / 1000 * VH + t * sp) % VH;
      const X = ((x % VW) + VW) % VW * dpr, Y = y * dpr;
      if (wthr === '눈') { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(X, Y, 2 * dpr, 2 * dpr); }
      else { ctx.fillStyle = 'rgba(190,215,255,.55)'; ctx.fillRect(X, Y, 1 * dpr, 6 * dpr); }
    }
    if (wthr === '폭풍' && Math.floor(t / 90) % 53 === 0) { ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(0, 0, view.width, view.height); }
  }
  // labels
  ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
  ctx.font = `${11 * dpr}px Galmuri11, "Galmuri11", monospace`;
  const label = (text, wx, wy, color = '#fff') => {
    const sx = ox + wx * k, sy = oy + wy * k; const w = ctx.measureText(text).width + 8 * dpr;
    ctx.fillStyle = 'rgba(8,12,32,.78)'; ctx.fillRect(sx - w / 2, sy - 15 * dpr, w, 15 * dpr);
    ctx.fillStyle = color; ctx.fillText(text, sx, sy - 2 * dpr);
  };
  for (const v of W.vils) if (v.alive) label(`${v.name} · ${v.pop || P.members(v).length}`, v.x * S + 10, v.y * S - 12, '#ffe58a');
  if (sel) { const p = P.byId(sel); if (p && p.alive) label(p.name, (p.fx + (p.x - p.fx) * fr) * S + 8, (p.fy + (p.y - p.fy) * fr) * S - (p.emote ? 26 : 12)); }
}

// ---------- HUD ----------
const WEATHER_ICON = { '맑음': '☀', '흐림': '☁', '비': '☂', '폭풍': '⚡', '눈': '❄' };
const WEATHER_PIX = { '맑음': 'sun', '흐림': 'cloudy', '비': 'rain', '폭풍': 'storm', '눈': 'snow' };
function topEra() { let best = 0; for (const v of P.W.vils) if (v.alive) best = Math.max(best, P.ERAS.indexOf(Art.eraOf(v, P))); return P.ERAS[best]; }
let hudT = 0;
function hud() {
  const W = P.W, d = P.day(), h = P.hour();
  $('#d-date').textContent = P.dateStr(d);
  $('#d-time').textContent = `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
  const wIcon = Art.iconURL(WEATHER_PIX[W.weather]), wText = `${W.weather}${W.active.drought ? ' · 가뭄' : ''}${W.active.plague ? ' · 역병' : ''}`;
  const wEl = $('#d-weather'); if (wEl.dataset.k !== W.weather + wText + !!wIcon) { wEl.dataset.k = W.weather + wText + !!wIcon; wEl.innerHTML = (wIcon ? `<img class="pix ico" src="${wIcon}" alt="">` : (WEATHER_ICON[W.weather] || '') + ' ') + esc(wText); }
  $('#d-pop').textContent = `${P.ERA_NAMES[topEra()]} 시대 · 인구 ${P.alive().length} · 마을 ${W.vils.filter(v => v.alive).length}${W.branch > 1 ? ` · 평행세계 #${W.branch}` : ''}`;
}

// ---------- message window (typewriter) ----------
const msgQ = [];
let msgCur = null, msgPos = 0, msgHold = 0, msgTimer = 0;
function feed() {
  const f = P.ephemeral.feed; if (!f.length) return;
  for (const e of f) if (e.imp >= 2) msgQ.push(e);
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

// ---------- panels ----------
let panel = null, panelArg = null, panelT = 0;
function openPanel(kind, arg) { panel = kind; panelArg = arg; renderPanel(true); $('#panel').hidden = false; document.body.classList.add('panel-open'); }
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
const TRAIT_WORDS = { curious: ['호기심 많음', '무덤덤함'], brave: ['용감함', '조심스러움'], social: ['사교적', '내성적'], diligent: ['부지런함', '느긋함'], kind: ['다정함', '차가움'] };
function traitText(p) {
  return Object.entries(p.traits).map(([k, v]) => [k, v]).filter(([, v]) => v > .68 || v < .32).sort((a, b) => Math.abs(b[1] - .5) - Math.abs(a[1] - .5)).slice(0, 3).map(([k, v]) => TRAIT_WORDS[k][v > .5 ? 0 : 1]).join(', ') || '평범함';
}
function renderPanel(first) {
  const W = P.W, body = $('#panel-body');
  const keepScroll = !first ? body.scrollTop : 0;
  let title = '', html = '';
  if (panel === 'people') {
    title = '주민';
    const al = P.alive().sort((a, b) => a.vil - b.vil || (P.vilOf(b)?.leader === b.id) - (P.vilOf(a)?.leader === a.id) || a.born - b.born);
    html += `<p class="hint">이름을 누르면 상태창이 열립니다.</p>`;
    let lastV = null;
    for (const p of al) {
      if (p.vil !== lastV) { lastV = p.vil; const v = P.vilOf(p); html += `<h3>${esc(v ? v.name : '떠돌이')} <small>${P.members(v).length}명</small></h3>`; }
      html += `<button class="row" data-person="${p.id}">${portrait(p, 2)}<span><b>${esc(p.name)}</b><small>${Math.floor(P.ageOf(p))}세 · ${P.JOBS[p.job] || ''} · ${P.ACT_TEXT[p.act?.type] || '쉬는 중'}</small></span>${p.sick ? '<em class="tag sick">병</em>' : ''}${p.id === sel ? '<em class="tag">▶</em>' : ''}</button>`;
    }
    const dead = W.people.filter(p => !p.alive).slice(-30).reverse();
    if (dead.length) html += `<details><summary>세상을 떠난 이들 (${W.people.filter(p => !p.alive).length})</summary>${dead.map(p => `<button class="row dead" data-person="${p.id}"><span><b>${esc(p.name)}</b><small>${P.dateStr(p.died)} · ${Math.floor(P.ageOf(p))}세 · ${esc(p.cause)}</small></span></button>`).join('')}</details>`;
  } else if (panel === 'person') {
    const p = P.byId(panelArg); if (!p) return closePanel();
    const v = W.vils.find(x => x.id === p.vil);
    title = '상태창';
    const partner = p.partner >= 0 ? personLink(p.partner) : '없음';
    const kids = p.kids.map(personLink).join(', ') || '없음', parents = p.parents.filter((x, i, a) => a.indexOf(x) === i).map(personLink).join(', ') || '최초의 사람';
    const rels = Object.entries(p.rel).map(([id, a]) => [+id, a]).filter(([id]) => P.byId(id)).sort((a, b) => b[1] - a[1]);
    const relHtml = rels.slice(0, 4).map(([id, a]) => `<li>${personLink(id)} <span class="hearts">${'♥'.repeat(Math.max(0, Math.min(5, Math.floor(a / 20))))}${'♡'.repeat(5 - Math.max(0, Math.min(5, Math.floor(a / 20))))}</span></li>`).join('') + (rels.length && rels[rels.length - 1][1] < -25 ? `<li>${personLink(rels[rels.length - 1][0])} <span class="bad">사이가 나쁨</span></li>` : '');
    html += `<div class="status"><div class="frame">${portrait(p, 5)}</div><div><h3>${esc(p.name)} <small>#${String(p.id).padStart(6, '0')}</small></h3>
      <p>${Math.floor(P.ageOf(p))}세 · ${p.sex === 'm' ? '남' : '여'} · ${P.JOBS[p.job] || ''}${p.alive ? '' : ' · <span class="bad">고인</span>'}</p>
      <p>${v ? villageLink(v.id) : ''}</p><p class="dim">성격: ${traitText(p)}</p></div></div>`;
    if (p.alive) {
      html += bar('건강', p.health, '#e05a5a') + bar('포만', p.hunger, '#e0a83a') + bar('기력', p.energy, '#4ab0e0') + bar('교류', p.social, '#8ad04a');
      html += `<dl><dt>지금</dt><dd>${P.ACT_TEXT[p.act?.type] || '쉬는 중'}${p.sick ? ' · <span class="bad">앓는 중</span>' : ''}${p.preg ? ' · 아이를 가짐' : ''}</dd><dt>목표</dt><dd>${esc(p.goal)}</dd></dl>`;
      if (p.thoughts.length) html += `<h4>생각</h4><ul class="thoughts">${p.thoughts.map(t => `<li>“${esc(t)}”</li>`).join('')}</ul>`;
    } else html += `<dl><dt>떠난 날</dt><dd>${P.dateStr(p.died)} · ${esc(p.cause)}</dd></dl>`;
    html += `<h4>가족</h4><dl><dt>부모</dt><dd>${parents}</dd><dt>배우자</dt><dd>${partner}</dd><dt>자녀</dt><dd>${kids}</dd></dl>`;
    if (relHtml) html += `<h4>인연</h4><ul class="rels">${relHtml}</ul>`;
    html += `<h4>생애 기록</h4><ol class="life">${p.life.map(l => `<li><time>${P.dateStr(l.d)}</time>${esc(l.text)}</li>`).join('')}</ol>`;
    if (p.alive) html += `<div class="acts"><button class="btn" data-follow="${p.id}">${cam.follow && sel === p.id ? '따라가기 끄기' : '따라가기'}</button><button class="btn" data-goto="${p.id}">지도에서 보기</button></div>`;
  } else if (panel === 'chron') {
    title = '연대기';
    const all = panelArg === 'all';
    html += `<div class="tabs"><button class="${all ? '' : 'on'}" data-chron="main">중요한 일</button><button class="${all ? 'on' : ''}" data-chron="all">모든 일</button></div>`;
    const evs = W.events.filter(e => all || e.imp >= 2).slice().reverse();
    let lastY = null;
    for (const e of evs.slice(0, 400)) {
      const y = P.yearOf(e.d);
      if (y !== lastY) { lastY = y; const yn = W.years.find(x => x.y === y); html += `<h3 class="year">세계력 ${y}년 <small>${yn ? esc(yn.name) : '지금'}</small></h3>`; }
      const causes = e.causes.map(id => P.eventById(id)).filter(Boolean);
      html += `<div class="ev imp${e.imp}" id="ev-${e.id}"><time>${P.SEASONS[P.seasonOf(e.d)]} ${P.sdayOf(e.d)}일</time><p>${linkify(e)}</p>${causes.length ? `<div class="cause">${causes.map(c => `<a href="#" data-ev="${c.id}">← ${esc(shortText(c))}</a>`).join('')}</div>` : ''}</div>`;
    }
  } else if (panel === 'world') {
    title = '세계';
    const vs = W.vils.filter(v => v.alive);
    html += `<p>${P.dateStr(P.day())} · 인구 ${P.alive().length}명 · 마을 ${vs.length}곳 · 지금까지 ${W.people.length}명이 태어나거나 찾아왔다</p>`;
    html += `<canvas id="pop-chart" class="pix" width="320" height="80"></canvas>`;
    for (const v of W.vils.filter(v => v.alive)) {
      const leader = v.leader >= 0 ? personLink(v.leader) : '없음';
      const rel = W.vils.filter(o => o !== v && o.alive).map(o => [o, P.relation(v, o)]).filter(([, r]) => Math.abs(r) >= 10);
      const grudges = v.grudges.filter(g => W.vils.find(o => o.id === g.vs));
      html += `<div class="vil"><h3><i style="background:${v.color}"></i>${villageLink(v.id)} <small>${P.dateStr(v.founded).replace('세계력 ', '')} 세움</small></h3>
        <p>주민 ${P.members(v).length} · 지도자 ${leader}${v.famine ? ' · <span class="bad">기근</span>' : ''}</p>
        <p>곡식 ${Math.floor(v.stock.food)} · 나무 ${Math.floor(v.stock.wood)} · 돌 ${Math.floor(v.stock.stone)}</p>
        <p class="techs"><em class="era">${P.ERA_NAMES[Art.eraOf(v, P)]} 시대</em>${v.tech.map(k => `<em>${P.TECH[k].name}</em>`).join('') || '<span class="dim">아직 아무것도 모른다</span>'}</p>
        ${rel.length ? `<p>${rel.map(([o, r]) => `${villageLink(o.id)} <span class="${r < 0 ? 'bad' : 'good'}">${r < 0 ? '적대' : '우호'} ${Math.round(r)}</span>`).join(' · ')}</p>` : ''}
        ${grudges.length ? `<ul class="mem">${grudges.slice(-3).map(g => { const o = W.vils.find(x => x.id === g.vs); const yrs = Math.floor((P.day() - g.d) / P.DPY); const wit = g.wit.filter(id => P.byId(id)?.alive).length; return `<li>${esc(o.name)}과의 ${esc(g.why)} (${yrs}년 전) — ${g.written ? '글로 기록되어 잊히지 않음' : `기억하는 이 ${wit}명`}</li>`; }).join('')}</ul>` : ''}
      </div>`;
    }
    const gone = W.vils.filter(v => !v.alive); if (gone.length) html += `<p class="dim">사라진 마을: ${gone.map(v => esc(v.name)).join(', ')}</p>`;
    html += timelineHtml();
  } else if (panel === 'opts') {
    title = '설정';
    html += `<h4>이야기꾼</h4><p class="dim">세계에 어떤 사건이 얼마나 자주 찾아올지 정합니다.</p><div class="choices">${Object.entries(P.TELLERS).map(([k, t]) => `<button class="choice ${W.teller === k ? 'on' : ''}" data-teller="${k}"><b>${t.name}</b><small>${t.desc}</small></button>`).join('')}</div>
      <h4>새 세계</h4><p class="dim">지금 세계는 자동 저장됩니다. 씨앗 숫자가 같으면 같은 땅에서 시작합니다.</p>
      <div class="row2"><input id="seed-in" inputmode="numeric" value="${Math.floor(Math.random() * 99999)}"><button class="btn" id="new-world">새 세계 만들기</button></div>
      <h4>조작법</h4><ul class="dim help"><li>드래그로 지도 이동, 휠·두 손가락으로 확대</li><li>사람을 누르면 상태창, 깃발을 누르면 마을 정보</li><li>스페이스: 멈춤 / 1~4: 속도</li></ul>
      <p class="dim">현재 씨앗: ${W.seed}</p><p><a href="../../w/pandora/">← MOBYDEEEP 작업물로 돌아가기</a></p>`;
  }
  $('#panel-title').textContent = title; body.innerHTML = html;
  if (panel === 'world') popChart();
  if (!first) body.scrollTop = keepScroll;
  if (first && panel === 'chron' && typeof panelArg === 'number') { const el = document.getElementById('ev-' + panelArg); if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('flash'); } }
}
function shortText(e) { return e.text.length > 26 ? e.text.slice(0, 25) + '…' : e.text; }
function linkify(e) {
  let t = esc(e.text);
  for (const id of e.who) { const p = P.byId(id); if (p) t = t.replace(esc(p.name), personLink(id)); }
  return t;
}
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

// ---------- timelines: save points & parallel worlds ----------
function slots() { try { return JSON.parse(store.get('pandora.slots') || '[]'); } catch { return []; } }
function timelineHtml() {
  const s = slots();
  return `<h4>평행세계</h4><p class="dim">지금 순간을 저장해 두었다가, 그 순간으로 돌아가 다른 역사를 시작할 수 있습니다. 같은 시점에서 갈라져도 우연이 달라져 다른 이야기가 펼쳐집니다.</p>
    <button class="btn" id="save-slot">지금 시점 저장하기</button>
    ${s.length ? `<ul class="slots">${s.map((x, i) => `<li><b>${esc(x.label)}</b><small>평행세계 #${x.branch} · 인구 ${x.pop} · 마을 ${x.vils}</small><span><button class="btn sm" data-branch="${i}">여기서 분기</button><button class="btn sm ghost" data-delslot="${i}">삭제</button></span></li>`).join('')}</ul>` : '<p class="dim">저장된 시점이 없습니다.</p>'}`;
}
function saveSlot() {
  const W = P.W, s = slots();
  const entry = { label: P.dateStr(P.day()), branch: W.branch, pop: P.alive().length, vils: W.vils.filter(v => v.alive).length, at: Date.now() };
  const key = 'pandora.slot.' + entry.at;
  if (!store.set(key, P.serialize())) { alert('저장 공간이 부족합니다. 오래된 시점을 지워 주세요.'); return; }
  s.unshift({ ...entry, key }); while (s.length > 3) { const old = s.pop(); store.del(old.key); }
  store.set('pandora.slots', JSON.stringify(s)); renderPanel(false);
}
function branchSlot(i) {
  const s = slots()[i]; if (!s) return; const json = store.get(s.key); if (!json) return;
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
function autosave() { if (P.W) { store.set('pandora.auto', P.serialize()); lastSaveDay = P.day(); } }

// ---------- main loop ----------
function frame(now) {
  const dt = Math.min(100, now - last); last = now;
  if (running && P.W) {
    acc += dt / 1000 * SPEEDS[speed];
    let n = 0; while (acc >= 1 && n < 60) { P.tick(); acc -= 1; n++; }
    if (acc > 2) acc = 1;
    feed();
    if (P.day() - lastSaveDay >= 6) autosave();
  }
  msgStep(dt);
  if (P.W) draw(now);
  if ((hudT += dt) > 200) { hudT = 0; if (P.W) hud(); if (panel && panel !== 'chron' && panel !== 'opts' && (panelT += 200) > 1000) { panelT = 0; renderPanel(false); } }
  requestAnimationFrame(frame);
}
function setSpeed(s) { speed = s; document.querySelectorAll('#speed-win button').forEach(b => b.classList.toggle('on', +b.dataset.s === s)); }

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
  if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 6) { drag.moved = true; cam.follow = false; } if (drag.moved) { cam.x = drag.cx - dx / cam.z; cam.y = drag.cy - dy / cam.z; clampCam(); } }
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
  if (best) { sel = best.id; openPanel('person', best.id); return; }
  for (const v of P.W.vils) if (v.alive && Math.abs(v.x * S + 10 - wx) < 14 && Math.abs(v.y * S - wy) < 18) { openPanel('world'); return; }
  sel = null; cam.follow = false;
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-person],[data-vil],[data-ev],[data-follow],[data-goto],[data-chron],[data-teller],[data-branch],[data-delslot],#save-slot,#new-world,#panel-close,#msg-win,[data-p],[data-s]');
  if (!a) return;
  if (a.matches('a')) e.preventDefault();
  if (a.dataset.person) { const p = P.byId(+a.dataset.person); sel = p && p.alive ? p.id : sel; openPanel('person', +a.dataset.person); }
  else if (a.dataset.vil) { const v = P.W.vils.find(x => x.id === +a.dataset.vil); if (v) { centerOn(v.x, v.y); cam.follow = false; if (innerWidth < 720) closePanel(); } }
  else if (a.dataset.ev) { openPanel('chron', +a.dataset.ev); }
  else if (a.dataset.follow) { const id = +a.dataset.follow; cam.follow = !(cam.follow && sel === id); sel = id; if (cam.follow) { cam.z = Math.max(cam.z, 3); } renderPanel(false); if (innerWidth < 720 && cam.follow) closePanel(); }
  else if (a.dataset.goto) { const p = P.byId(+a.dataset.goto); if (p) { sel = p.id; centerOn(p.x, p.y); cam.z = Math.max(cam.z, 3); clampCam(); if (innerWidth < 720) closePanel(); } }
  else if (a.dataset.chron) { panelArg = a.dataset.chron; renderPanel(true); }
  else if (a.dataset.teller) { P.W.teller = a.dataset.teller; renderPanel(false); }
  else if (a.dataset.branch !== undefined) branchSlot(+a.dataset.branch);
  else if (a.dataset.delslot !== undefined) { const s = slots(); const [x] = s.splice(+a.dataset.delslot, 1); if (x) store.del(x.key); store.set('pandora.slots', JSON.stringify(s)); renderPanel(false); }
  else if (a.id === 'save-slot') saveSlot();
  else if (a.id === 'new-world') { const seed = parseInt($('#seed-in').value, 10) || Math.floor(Math.random() * 99999); newWorld(seed, P.W.teller); closePanel(); }
  else if (a.id === 'panel-close') closePanel();
  else if (a.id === 'msg-win') { const id = +a.dataset.ev; openPanel('chron', id || 'main'); }
  else if (a.dataset.p) { if (panel === a.dataset.p) closePanel(); else openPanel(a.dataset.p, a.dataset.p === 'chron' ? 'main' : null); }
  else if (a.dataset.s !== undefined) setSpeed(+a.dataset.s);
});
document.addEventListener('keydown', (e) => {
  if (e.target.matches('input')) return;
  if (e.key === ' ') { e.preventDefault(); setSpeed(speed ? 0 : 1); }
  if (e.key >= '1' && e.key <= '4') setSpeed(+e.key);
  if (e.key === 'Escape') closePanel();
});
addEventListener('resize', () => { resize(); clampCam(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) autosave(); });

// ---------- title screen ----------
function start(mode) {
  const teller = document.querySelector('#title [data-tel].on')?.dataset.tel || 'classic';
  if (mode === 'continue') { try { P.load(store.get('pandora.auto')); afterLoad(); } catch { newWorld(Math.floor(Math.random() * 99999), teller); } }
  else newWorld(parseInt($('#t-seed').value, 10) || Math.floor(Math.random() * 99999), teller);
  $('#title').classList.add('gone'); setTimeout(() => $('#title').remove(), 900);
  running = true; setSpeed(1);
}
$('#t-new').addEventListener('click', () => start('new'));
if (store.get('pandora.auto')) { $('#t-continue').hidden = false; $('#t-continue').addEventListener('click', () => start('continue')); }
document.querySelectorAll('#title [data-tel]').forEach(b => b.addEventListener('click', () => { document.querySelectorAll('#title [data-tel]').forEach(x => x.classList.toggle('on', x === b)); }));
$('#t-seed').value = Math.floor(Math.random() * 99999);

resize();
// a quiet world turns behind the title screen
P.create(Math.floor(Math.random() * 99999), 'classic'); rebuildTerrain(); cam.z = innerWidth < 720 ? 2 : 3;
{ const v = P.W.vils[0]; centerOn(v.x, v.y); }
running = false;
const idle = () => { if (!running && P.W) { for (let i = 0; i < 2; i++) P.tick(); P.ephemeral.feed.length = 0; } if (!running) setTimeout(idle, 60); };
idle();
requestAnimationFrame(frame);
})();
