/* ============================================================
 * PROJECT PANDORA — screen, camera and RPG windows
 * ============================================================ */
(() => {
'use strict';
const P = Pandora, S = Art.S;
const $ = (s) => document.querySelector(s);
const view = $('#view'), ctx = view.getContext('2d');
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// small settings live in localStorage; whole worlds live in IndexedDB, which has room for centuries of history.
// Worlds are read into memory once at start-up so the rest of the game can keep asking for them synchronously.
const isWorld = (k) => k === 'pandora.auto' || k.startsWith('pandora.slot.');
const idb = { db: null, mem: new Map() };
const idbReady = new Promise((done) => {
  let req; try { req = indexedDB.open('pandora', 1); } catch { return done(false); }
  req.onupgradeneeded = () => req.result.createObjectStore('kv');
  req.onerror = () => done(false);
  req.onsuccess = () => {
    idb.db = req.result;
    const tx = idb.db.transaction('kv', 'readwrite'), os = tx.objectStore('kv'), cur = os.openCursor();
    cur.onsuccess = () => { const c = cur.result; if (c) { idb.mem.set(c.key, c.value); c.continue(); } };
    // move worlds saved by older versions out of localStorage
    try { for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (k && isWorld(k)) { const v = localStorage.getItem(k); os.put(v, k); idb.mem.set(k, v); } } } catch { }
    tx.oncomplete = () => { try { for (const k of [...idb.mem.keys()]) localStorage.removeItem(k); } catch { } done(true); };
    tx.onerror = () => done(true);
  };
});
const store = {
  get(k) { if (isWorld(k) && idb.mem.has(k)) return idb.mem.get(k); try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) {
    if (isWorld(k) && idb.db) { idb.mem.set(k, v); try { idb.db.transaction('kv', 'readwrite').objectStore('kv').put(v, k); return true; } catch { } }
    try { localStorage.setItem(k, v); return true; } catch { return false; }
  },
  del(k) { if (idb.mem.has(k)) { idb.mem.delete(k); try { idb.db.transaction('kv', 'readwrite').objectStore('kv').delete(k); } catch { } } try { localStorage.removeItem(k); } catch { } }
};
const SPEEDS = [0, 4, 20, 100, 400];
// saves are compressed: big worlds would not fit the browser's storage otherwise
const pack = (json) => typeof LZString !== 'undefined' ? 'LZ1' + LZString.compressToUTF16(json) : json;
const unpack = (s) => s && s.startsWith('LZ1') ? LZString.decompressFromUTF16(s.slice(3)) : s;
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
  if (a.type === 'hunt') return 'spear';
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
  // smoke and glow over burning mountains
  for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
    if (W.tile[y * P.MAP_W + x] !== P.T.VOLCANO) continue;
    const hot = W.active.eruption && Math.abs(W.active.eruption.x - x) + Math.abs(W.active.eruption.y - y) < 2;
    for (let k = 0; k < (hot ? 7 : 3); k++) {
      const ph = ((t / (hot ? 18 : 40) + k * 37) % 100) / 100, sx = x * S + 8 + Math.sin(ph * 6 + k) * 3 + ph * 6, sy = y * S + 1 - ph * (hot ? 40 : 22), r = 1 + ph * (hot ? 5 : 3);
      ctx.fillStyle = hot && k % 2 ? `rgba(255,140,60,${.7 * (1 - ph)})` : `rgba(${hot ? 70 : 150},${hot ? 60 : 146},${hot ? 64 : 150},${.6 * (1 - ph)})`;
      ctx.fillRect(Math.round(sx - r), Math.round(sy - r), Math.round(r * 2), Math.round(r * 2));
    }
  }
  // objects sorted by depth
  const night = P.isNight(), objs = [];
  for (const b of W.blds) if (b.x >= tx0 - 2 && b.x <= tx1 + 2 && b.y >= ty0 && b.y <= ty1 + 6) objs.push([b.y + .1, 'b', b]);
  for (const v of W.vils) if (v.alive && v.x >= tx0 - 2 && v.x <= tx1 + 2 && v.y >= ty0 - 2 && v.y <= ty1 + 2) objs.push([v.y, 'v', v]);
  const fr = Math.min(1, acc);
  for (const a of W.animals || []) if (a.x >= tx0 - 1 && a.x <= tx1 + 1 && a.y >= ty0 - 1 && a.y <= ty1 + 1) objs.push([a.fy + (a.y - a.fy) * fr + .15, 'a', a]);
  for (const sp of W.saplings || []) { const x = sp.i % P.MAP_W, y = (sp.i / P.MAP_W) | 0; if (W.tile[sp.i] === 3 && x >= tx0 && x <= tx1 && y >= ty0 && y <= ty1) objs.push([y, 's', [x, y]]); }
  const bmap = new Map(); for (const b of W.blds) bmap.set(b.id, b);
  for (const p of P.alive()) {
    if (p.x < tx0 - 1 || p.x > tx1 + 1 || p.y < ty0 - 1 || p.y > ty1 + 1) continue;
    if (p.act && p.act.type === 'sleep' && p.act.at && p.home >= 0) { const h = bmap.get(p.home); if (h && h.x === p.x && h.y === p.y) continue; }
    objs.push([p.fy + (p.y - p.fy) * fr + .2, 'p', p]);
  }
  // trains: an engine and two cars along the line
  for (const r of W.rails || []) {
    if (!r.done) continue;
    const end = r.path.length - 1, head = Math.max(0, Math.min(end, r.t + r.dir * .16 * fr));
    for (let k = 0; k < 3; k++) {
      const tt = head - r.dir * k * 1.05; if (tt < 0 || tt > end) continue;
      const i0 = Math.floor(tt), i1 = Math.min(end, i0 + 1), f = tt - i0, a0 = r.path[i0], a1 = r.path[i1];
      const x = (a0 % P.MAP_W) * (1 - f) + (a1 % P.MAP_W) * f, y = ((a0 / P.MAP_W) | 0) * (1 - f) + ((a1 / P.MAP_W) | 0) * f;
      if (x < tx0 - 1 || x > tx1 + 1 || y < ty0 - 1 || y > ty1 + 1) continue;
      const nb = r.path[Math.min(end, i0 + 1)] === a0 ? r.path[Math.max(0, i0 - 1)] : r.path[Math.min(end, i0 + 1)];
      const horiz = Math.abs((nb % P.MAP_W) - (a0 % P.MAP_W)) >= Math.abs(((nb / P.MAP_W) | 0) - ((a0 / P.MAP_W) | 0));
      objs.push([y + .12, 't', { x, y, k, horiz, r }]);
    }
  }
  objs.sort((a, b) => a[0] - b[0]);
  const vilMap = new Map(W.vils.map(v => [v.id, v]));
  const occupied = new Set(); if (night) for (const p of P.alive()) if (p.home >= 0 && p.act && p.act.type === 'sleep') occupied.add(p.home);
  for (const [, kind, o] of objs) {
    if (kind === 'b') {
      const v = vilMap.get(o.vil);
      Art.buildingAny(ctx, o, v, P, o.x * S, o.y * S, Math.floor(t / 140), night && o.type !== 'fire' && (occupied.has(o.id) || o.type === 'shrine' || cityLit(v)));
    } else if (kind === 'a') {
      const a = o, wx = (a.fx + (a.x - a.fx) * fr) * S, wy = (a.fy + (a.y - a.fy) * fr) * S, mv = a.fx !== a.x || a.fy !== a.y;
      ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(wx + 4, wy + 14, 8, 2);
      ctx.drawImage(Art.animalSprite(a.k, a.dir, mv ? Math.floor(t / 180) % 2 : 0), Math.round(wx), Math.round(wy - 2));
    } else if (kind === 's') {
      Art.sapling(ctx, o[0] * S, o[1] * S);
    } else if (kind === 't') {
      const va = vilMap.get(o.r.a), vb = vilMap.get(o.r.b);
      const era = Math.max(P.ERAS.indexOf(Art.eraOf(va, P)), P.ERAS.indexOf(Art.eraOf(vb, P)));
      Art.trainCar(ctx, o.x * S, o.y * S, o.k, o.horiz, era, t);
    } else if (kind === 'v') {
      Art.stock(ctx, o, o.x * S, o.y * S); Art.banner(ctx, o, o.x * S, o.y * S - 4, t);
    } else {
      const p = o, wx = (p.fx + (p.x - p.fx) * fr) * S, wy = (p.fy + (p.y - p.fy) * fr) * S;
      const moving = p.fx !== p.x || p.fy !== p.y, working = p.act && p.act.at && p.act.work > 0 && p.act.type !== 'sleep' && p.act.type !== 'eat';
      const frame = moving ? 1 + (Math.floor(t / 160) % 2) : working ? (Math.floor(t / 220) % 2) : 0;
      if (p.id === sel) { ctx.fillStyle = 'rgba(255,230,90,.85)'; ctx.fillRect(wx + 3, wy + 15, 10, 1); ctx.fillRect(wx + 2, wy + 14, 1, 1); ctx.fillRect(wx + 13, wy + 14, 1, 1); }
      ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(wx + 4, wy + 14, 8, 2);
      const fv = p.act && p.act.type === 'fest' && p.act.at ? P.vilOf(p)?.fest : null;
      const dance = !!fv && fv.k !== 'funeral' && fv.k !== 'rain';
      const bounce = dance ? (Math.floor(t / 200 + p.id) % 2) * 2 : 0;
      const dfr = dance ? 1 + Math.floor(t / 260 + p.id) % 2 : frame;
      if (p.dog) { ctx.drawImage(Art.animalSprite('dog', p.dir === 1 ? 1 : 2, moving ? Math.floor(t / 150) % 2 : 0), Math.round(wx + (p.dir === 1 ? 9 : -9)), Math.round(wy + 2)); }
      const spr = Art.personSpriteAny(p, P, dfr, personTool(p), moving || dance, vilMap.get(p.vil)), top = Math.round(wy + 13 - spr.height) - bounce;
      ctx.drawImage(spr, Math.round(wx), top);
      if (p.emote && cam.z >= 1.5) Art.balloonAny(ctx, p.emote, Math.round(wx + 7), top - 14);
      else if (p.sick > 0 && Math.floor(t / 600) % 2) { ctx.fillStyle = '#7ac24a'; ctx.fillRect(Math.round(wx + 12), top - 2, 2, 2); }
    }
  }
  // night: darkness with warm light around fires and lived-in houses
  const h = P.hour(), ecl = W.eclipse && W.tick >= W.eclipse.t0 && W.tick <= W.eclipse.t1;
  const dark = Math.max(h >= 20 || h < 6 ? (h >= 21.5 || h < 4.5 ? .62 : .38) : h >= 18.5 ? .18 : h < 7 ? .2 : 0, ecl ? .58 : 0);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (dark > 0) {
    if (!draw.light) draw.light = Art.canvas(1, 1);
    const L = draw.light; if (L.width !== view.width || L.height !== view.height) { L.width = view.width; L.height = view.height; }
    const g = L.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, L.width, L.height);
    g.fillStyle = `rgba(10,14,46,${dark})`; g.fillRect(0, 0, L.width, L.height);
    g.globalCompositeOperation = 'destination-out';
    const glow = (wx, wy, r, a) => { const sx = ox + wx * k, sy = oy + wy * k, rr = r * k; const gr = g.createRadialGradient(sx, sy, 0, sx, sy, rr); gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(sx - rr, sy - rr, rr * 2, rr * 2); };
    for (const b of W.blds) {
      if (b.x < tx0 - 3 || b.x > tx1 + 3 || b.y < ty0 - 3 || b.y > ty1 + 6) continue;
      if (b.type === 'fire') glow(b.x * S + 8, b.y * S + 9, cityLit(vilMap.get(b.vil)) ? 30 : 46 + Math.sin(t / 120) * 3, .95);
      else if (occupied.has(b.id) || cityLit(vilMap.get(b.vil))) glow(b.x * S + 8, b.y * S + 6, b.type === 'house' || b.type === 'hut' ? 18 : 30, .8);
    }
    // street lamps along the roads of industrial-age towns and later
    const lamps = W.vils.filter(cityLit);
    if (lamps.length && W.road) for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
      const i = y * P.MAP_W + x; if (!W.road[i] || ((x * 7 + y * 13) % 5)) continue;
      if (lamps.some(v => Math.abs(v.x - x) + Math.abs(v.y - y) <= 14)) glow(x * S + 8, y * S + 8, 22, .75);
    }
    ctx.drawImage(L, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    for (const b of W.blds) if (b.type === 'fire') { const sx = ox + (b.x * S + 8) * k, sy = oy + (b.y * S + 9) * k, rr = 30 * k; const gr = ctx.createRadialGradient(sx, sy, 0, sx, sy, rr); gr.addColorStop(0, `rgba(255,150,60,${.25 * dark})`); gr.addColorStop(1, 'rgba(255,150,60,0)'); ctx.fillStyle = gr; ctx.fillRect(sx - rr, sy - rr, rr * 2, rr * 2); }
    ctx.globalCompositeOperation = 'source-over';
  }
  if (W.active.ash) { ctx.fillStyle = 'rgba(120,110,100,.22)'; ctx.fillRect(0, 0, view.width, view.height); }
  if ((W.smog || 0) > 15) { ctx.fillStyle = `rgba(110,104,96,${Math.min(.3, (W.smog - 15) / 250)})`; ctx.fillRect(0, 0, view.width, view.height); }
  if (W.comet && dark > .3) {
    const cx = view.width * .78, cy = view.height * .16, L = 90 * dpr;
    const gr = ctx.createLinearGradient(cx, cy, cx - L, cy - L * .45); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(160,200,255,0)');
    ctx.strokeStyle = gr; ctx.lineWidth = 3 * dpr; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx - L, cy - L * .45); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(cx - 2 * dpr, cy - 2 * dpr, 4 * dpr, 4 * dpr);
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
  if (cam.z >= 2) {
    ctx.font = `${10 * dpr}px Galmuri11, "Galmuri11", monospace`;
    for (const pl of W.places || []) { const sx = ox + (pl.x * S + 8) * k, sy = oy + (pl.y * S + 20) * k; if (sx < -80 || sy < -20 || sx > view.width + 80 || sy > view.height + 20) continue; ctx.fillStyle = 'rgba(8,12,32,.55)'; const w = ctx.measureText(pl.name).width + 6 * dpr; ctx.fillRect(sx - w / 2, sy - 12 * dpr, w, 12 * dpr); ctx.fillStyle = '#d8e4ff'; ctx.fillText(pl.name, sx, sy - 1.5 * dpr); }
    for (const r of W.ruins || []) { const sx = ox + (r.x * S + 8) * k, sy = oy + (r.y * S - 2) * k; ctx.fillStyle = 'rgba(8,12,32,.55)'; const tx = `옛 ${r.name}`; const w = ctx.measureText(tx).width + 6 * dpr; ctx.fillRect(sx - w / 2, sy - 12 * dpr, w, 12 * dpr); ctx.fillStyle = '#b8a890'; ctx.fillText(tx, sx, sy - 1.5 * dpr); }
    ctx.font = `${11 * dpr}px Galmuri11, "Galmuri11", monospace`;
  }
  for (const v of W.vils) if (v.alive) label(`${v.city ? '◆ ' : ''}${v.name}${v.city ? ' 시' : ''} · ${v.pop || P.members(v).length}`, v.x * S + 10, v.y * S - 12, v.foreign ? '#ffd0a0' : '#ffe58a');
  if (tapInfo && t < tapInfo.until) label(tapInfo.text, tapInfo.x * S + 8, tapInfo.y * S + 2, '#cfe8ff');
  if (sel) { const p = P.byId(sel); if (p && p.alive) label(p.name, (p.fx + (p.x - p.fx) * fr) * S + 8, (p.fy + (p.y - p.fy) * fr) * S - (p.emote ? 26 : 12)); }
}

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
  const wIcon = Art.iconURL(WEATHER_PIX[W.weather]), wText = `${W.weather}${(W.smog || 0) >= 40 ? ' · 매연' : ''}${W.active.drought ? ' · 가뭄' : ''}${W.active.plague ? ' · 역병' : ''}${W.active.ash ? ' · 잿빛 하늘' : ''}${W.climate && W.climate.k !== 'normal' ? (W.climate.k === 'cold' ? ' · 추위의 시대' : ' · 따뜻한 시대') : ''}`;
  const wEl = $('#d-weather'); if (wEl.dataset.k !== W.weather + wText + !!wIcon) { wEl.dataset.k = W.weather + wText + !!wIcon; wEl.innerHTML = (wIcon ? `<img class="pix ico" src="${wIcon}" alt="">` : (WEATHER_ICON[W.weather] || '') + ' ') + esc(wText); }
  const sp = P.spotlight(), spEl = $('#d-spot');
  if (spEl) { const k = sp ? sp.id + '|' + d : ''; if (spEl.dataset.k !== k) { spEl.dataset.k = k; spEl.hidden = !sp; if (sp) { spEl.dataset.spot = sp.id; const u = Art.portraitURL(sp, P); spEl.innerHTML = `${u ? `<img class="pix" src="${u}" width="24" height="24" alt="">` : ''}<span>오늘의 인물 · <b>${esc(sp.nick ? sp.nick + ' ' : '')}${esc(sp.name)}</b></span>`; } } }
  $('#d-pop').textContent = `${P.ERA_NAMES[topEra()]} 시대 · 인구 ${P.alive().length} · 마을 ${W.vils.filter(v => v.alive).length}${W.branch > 1 ? ` · 평행세계 #${W.branch}` : ''}`;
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
function feed() {
  aiAutoStep();
  const f = P.ephemeral.feed; if (!f.length) return;
  for (const e of f) { if (e.type === 'chapter' && e.era) chapter(e);
    if (e.imp >= 3 && MOMENTS.has(e.type) && aiAutoQ.length < 4) aiAutoQ.push(e.id);
    if (e.imp >= 2) msgQ.push(e); if (doc.on && e.imp >= 2 && e.who.length && e.type !== 'place') { doc.q.push(e); if (doc.q.length > 5) doc.q.shift(); } }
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
function openPanel(kind, arg) { panel = kind; panelArg = arg; renderPanel(true); $('#panel').hidden = false; document.body.classList.add('panel-open'); hint(kind); }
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
const TRAIT_WORDS = { curious: ['호기심 많음', '무덤덤함'], brave: ['용감함', '조심스러움'], social: ['사교적', '내성적'], diligent: ['부지런함', '느긋함'], kind: ['다정함', '차가움'], ambitious: ['야심만만', '욕심 없음'], jealous: ['질투가 많음', '너그러움'], faithful: ['신앙심 깊음', '믿지 않음'] };
const RARE = { genius: '천재', prophet: '예언자의 눈', mad: '광기' };
function traitText(p) {
  return Object.entries(p.traits).filter(([, v]) => v > .7 || v < .3).sort((a, b) => Math.abs(b[1] - .5) - Math.abs(a[1] - .5)).slice(0, 3).map(([k, v]) => TRAIT_WORDS[k] ? TRAIT_WORDS[k][v > .5 ? 0 : 1] : '').filter(Boolean).join(', ') || '평범함';
}
const nameOf = (p) => p.nick ? `<small class="nick">${esc(p.nick)}</small> ${esc(p.name)}` : esc(p.name);
function dreamText(p) {
  const d = p.dream; if (!d) return '';
  const D = P.DREAMS[d.k]; if (!D) return '';
  const tgt = d.k === 'revenge' && typeof d.target === 'number' ? (P.byId(d.target)?.name || P.W.vils.find(v => v.id === d.target)?.name || '') : '';
  const txt = d.k === 'revenge' ? `${tgt ? tgt + '에게 ' : ''}원수를 갚는 것${d.why ? ` (${d.why})` : ''}` : D.text;
  return `${esc(txt)} — ${d.st === 'done' ? '<span class="good">이룸</span>' : d.st === 'lost' ? '<span class="dim">접음</span>' : d.st === 'unmet' ? '<span class="bad">이루지 못함</span>' : '<span class="dim">꿈꾸는 중</span>'}`;
}
let peopleQ = '';
document.addEventListener('input', (e) => {
  if (e.target.id !== 'people-q') return;
  peopleQ = e.target.value; const pos = e.target.selectionStart; renderPanel(false);
  const el = $('#people-q'); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch { } }
});
function renderPanel(first) {
  const W = P.W, body = $('#panel-body');
  const keepScroll = !first ? body.scrollTop : 0;
  let title = '', html = '';
  if (panel === 'people') {
    title = '주민';
    let vc = 0; const openVil = panelArg && panelArg.all;
    const al = P.alive().slice().sort((a, b) => a.vil - b.vil || (P.vilOf(b)?.leader === b.id) - (P.vilOf(a)?.leader === a.id) || a.born - b.born);
    html += `<input id="people-q" type="search" placeholder="이름·별명·가문·마을·직업으로 찾기" value="${esc(peopleQ)}" autocomplete="off">`;
    const q = peopleQ.trim();
    if (q) {
      const hit = (p) => { const v = P.vilOf(p); return [p.name, p.nick, P.clanName(p) && P.clanName(p) + ' 가문', v && v.name, P.JOBS[p.job]].some(x => x && x.includes(q)); };
      const found = W.people.filter(hit).sort((a, b) => b.alive - a.alive || a.name.localeCompare(b.name)).slice(0, 80);
      html += `<p class="hint">${found.length >= 80 ? '80명 넘게' : found.length + '명'} 찾았습니다.</p>`;
      for (const p of found) { const v = P.vilOf(p); html += `<button class="row${p.alive ? '' : ' dead'}" data-person="${p.id}">${p.alive ? portrait(p, 2) : ''}<span><b>${nameOf(p)}</b><small>${p.alive ? Math.floor(P.ageOf(p)) + '세' : '고인'} · ${esc(P.clanName(p) ? P.clanName(p) + ' 가문' : '')} · ${esc(v ? v.name : '')}${p.alive ? ' · ' + (P.JOBS[p.job] || '') : ''}</small></span></button>`; }
    } else html += `<p class="hint">이름을 누르면 상태창이 열립니다.</p>`;
    let lastV = null;
    for (const p of q ? [] : al) {
      if (p.vil !== lastV) { lastV = p.vil; vc = 0; const v = P.vilOf(p); html += `<h3>${esc(v ? v.name : '떠돌이')} <small>${v ? P.members(v).length : ''}명</small></h3>`; }
      if (++vc > 40 && p.id !== sel && openVil !== p.vil) { if (vc === 41) { const v = P.vilOf(p); html += `<button class="row" data-allvil="${p.vil}"><span><small>…${v ? P.members(v).length - 40 : ''}명 더 보기</small></span></button>`; } continue; }
      const act = p.act?.type === 'fest' ? P.FEST_TEXT[P.vilOf(p)?.fest?.k] || P.ACT_TEXT.fest : p.act?.type === 'habit' && p.habit ? P.HABITS[p.habit.k].act : P.ACT_TEXT[p.act?.type] || '쉬는 중';
      html += `<button class="row" data-person="${p.id}">${portrait(p, 2)}<span><b>${nameOf(p)}</b><small>${Math.floor(P.ageOf(p))}세 · ${P.JOBS[p.job] || ''} · ${act}</small></span>${p.grief > 0 ? '<em class="tag grief">상중</em>' : ''}${p.sick ? '<em class="tag sick">병</em>' : ''}${p.id === sel ? '<em class="tag">▶</em>' : ''}</button>`;
    }
    const dead = q ? [] : W.people.filter(p => !p.alive).slice(-30).reverse();
    if (dead.length) html += `<details><summary>세상을 떠난 이들 (${W.people.filter(p => !p.alive).length})</summary>${dead.map(p => `<button class="row dead" data-person="${p.id}"><span><b>${nameOf(p)}</b><small>${P.dateStr(p.died)} · ${Math.floor(P.ageOf(p))}세 · ${esc(p.cause)}</small></span></button>`).join('')}</details>`;
  } else if (panel === 'person') {
    const p = P.byId(panelArg); if (!p) return closePanel();
    const v = W.vils.find(x => x.id === p.vil);
    title = p.alive ? '상태창' : '추억';
    const partner = p.partner >= 0 ? personLink(p.partner) : p.widowOf ? `${personLink(p.widowOf)} <span class="dim">(사별)</span>` : '없음';
    const kids = p.kids.map(personLink).join(', ') || '없음', parents = p.parents.filter((x, i, a) => a.indexOf(x) === i).map(personLink).join(', ') || '최초의 사람';
    const rels = Object.entries(p.rel).map(([id, a]) => [+id, a]).filter(([id]) => P.byId(id)).sort((a, b) => b[1] - a[1]);
    const relHtml = rels.slice(0, 4).map(([id, a]) => `<li>${personLink(id)} <span class="hearts">${'♥'.repeat(Math.max(0, Math.min(5, Math.floor(a / 20))))}${'♡'.repeat(5 - Math.max(0, Math.min(5, Math.floor(a / 20))))}</span></li>`).join('') + rels.filter(r => r[1] < -25).slice(-2).map(([id]) => `<li>${personLink(id)} <span class="bad">사이가 나쁨</span></li>`).join('');
    html += `<div class="status"><div class="frame">${portrait(p, 5)}</div><div><h3>${nameOf(p)} <small>#${String(p.id).padStart(6, '0')}</small></h3>
      <p>${Math.floor(P.ageOf(p))}세 · ${p.sex === 'm' ? '남' : '여'} · ${P.JOBS[p.job] || ''}${p.alive ? '' : ' · <span class="bad">고인</span>'}</p>
      <p>${v ? villageLink(v.id) : ''}${P.clanName(p) ? ` · <a href="#" class="clan" data-clan="${p.clan}">${esc(P.clanName(p))} 가문</a>` : ''}${p.foreign ? ' · <span class="dim">바다 건너 온 사람</span>' : ''}${p.captive ? ' · <span class="bad">포로</span>' : ''}</p><p class="dim">성격: ${traitText(p)}${p.rare ? ` · <span class="rare">${RARE[p.rare]}</span>` : ''}${p.scars ? ` · 흉터 ${p.scars}` : ''}</p></div></div>`;
    if (!p.alive && p.epitaph) html += `<div class="epitaph">${esc(p.epitaph)}</div>`;
    if (p.alive) {
      html += bar('건강', p.health, '#e05a5a') + bar('포만', p.hunger, '#e0a83a') + bar('기력', p.energy, '#4ab0e0') + bar('교류', p.social, '#8ad04a');
      const act = p.act?.type === 'fest' ? P.FEST_TEXT[v?.fest?.k] || P.ACT_TEXT.fest : p.act?.type === 'habit' && p.habit ? P.HABITS[p.habit.k].act : P.ACT_TEXT[p.act?.type] || '쉬는 중';
      html += `<dl><dt>지금</dt><dd>${act}${p.sick ? ' · <span class="bad">앓는 중</span>' : ''}${p.preg ? ' · 아이를 가짐' : ''}${p.grief > 0 ? ' · <span class="dim">상중</span>' : ''}</dd><dt>목표</dt><dd>${esc(p.goal)}</dd>${p.dream ? `<dt>꿈</dt><dd>${dreamText(p)}</dd>` : ''}${p.habit ? `<dt>습관</dt><dd>${esc(P.HABITS[p.habit.k].desc.replace(/(거닐|있|세|쉬|주)$/, m => ({ 거닐: '거닌다', 있: '있다', 세: '센다', 쉬: '쉰다', 주: '준다' })[m]))}</dd>` : ''}</dl>`;
      if (p.thoughts.length) html += `<h4>생각</h4><ul class="thoughts">${p.thoughts.map(t => `<li>“${esc(t)}”</li>`).join('')}</ul>`;
    } else {
      html += `<dl><dt>떠난 날</dt><dd>${P.dateStr(p.died)} · ${esc(p.cause)}</dd>${p.dream ? `<dt>꿈</dt><dd>${dreamText(p)}</dd>` : ''}</dl>`;
      html += `<h4>한 사람의 생애</h4><p class="story">${esc(W.ai && W.ai['life' + p.id] || p.story || P.lifeStory(p))}</p>${aiButton('life', p.id, W.ai && W.ai['life' + p.id] ? 'AI로 다시 쓰기' : 'AI로 생애 이야기 쓰기')}`;
    }
    if (p.diary && p.diary.length) html += `<h4>일기</h4><ol class="diary">${p.diary.slice(-8).reverse().map(d => `<li><time>${P.dateStr(d.d)}</time>${esc(d.t)}</li>`).join('')}</ol>`;
    html += `<h4>가족</h4><dl><dt>부모</dt><dd>${parents}</dd><dt>배우자</dt><dd>${partner}</dd><dt>자녀</dt><dd>${kids}</dd></dl><button class="btn sm" data-tree="${p.id}">가계도 보기</button>`;
    if (relHtml) html += `<h4>인연</h4><ul class="rels">${relHtml}</ul>`;
    html += `<h4>생애 연표</h4>${lifeLine(p)}`;
    if (p.alive && P.ageOf(p) >= 16 && p.life.length >= 3) html += `<h4>지금까지의 이야기</h4><p class="story">${esc(P.lifeStory(p).replace('꿈꿨지만, 이루지 못한 채 눈을 감았다', '꿈꾸지만 아직 이루지 못했다'))}</p>`;
    html += `<h4>생애 기록</h4><ol class="life">${p.life.map(l => `<li><time>${P.dateStr(l.d)}</time>${esc(l.text)}</li>`).join('')}</ol>`;
    if (p.alive) html += `<div class="acts"><button class="btn" data-follow="${p.id}">${cam.follow && sel === p.id ? '따라가기 끄기' : '따라가기'}</button><button class="btn" data-goto="${p.id}">지도에서 보기</button>${aiButton('voice', p.id, '속마음 듣기 (AI)')}</div>${W.ai && W.ai['voice' + p.id] ? `<p class="story">“${esc(W.ai['voice' + p.id])}”</p>` : ''}`;
  } else if (panel === 'tree') {
    const p = P.byId(panelArg); if (!p) return closePanel();
    title = '가계도';
    const node = (x) => x ? `<span class="tn ${x.alive ? '' : 'dead'}">${personLink(x.id)}<small>${x.alive ? Math.floor(P.ageOf(x)) + '세' : `${P.yearOf(x.born) >= 1 ? P.yearOf(x.born) : '?'}–${P.yearOf(x.died)}년`}</small></span>` : '';
    const par = [...new Set(p.parents)].map(P.byId).filter(Boolean);
    const gp = par.flatMap(q => [...new Set(q.parents)].map(P.byId).filter(Boolean));
    const sp = P.byId(p.partner >= 0 ? p.partner : p.lastPartner ?? p.widowOf);
    const kids = p.kids.map(P.byId).filter(Boolean);
    html += `<p class="hint">이름을 누르면 그 사람의 상태창으로 갑니다.</p>`;
    if (gp.length) html += `<div class="tree-row"><em>조부모</em>${gp.map(node).join('')}</div>`;
    if (par.length) html += `<div class="tree-row"><em>부모</em>${par.map(node).join('')}</div>`;
    const sibs = par.length ? W.people.filter(q => q !== p && q.parents.length && q.parents.some(x => p.parents.includes(x))) : [];
    html += `<div class="tree-row me"><em>본인</em>${node(p)}${sp ? `<span class="amp">♥</span>${node(sp)}` : ''}</div>`;
    if (sibs.length) html += `<div class="tree-row"><em>형제자매</em>${sibs.map(node).join('')}</div>`;
    if (kids.length) html += `<div class="tree-row"><em>자녀</em>${kids.map(node).join('')}</div>`;
    const gk = kids.flatMap(k => k.kids.map(P.byId).filter(Boolean));
    if (gk.length) html += `<div class="tree-row"><em>손주</em>${gk.map(node).join('')}</div>`;
    const ggk = gk.flatMap(k => k.kids.map(P.byId).filter(Boolean));
    if (ggk.length) html += `<div class="tree-row"><em>증손</em>${ggk.map(node).join('')}</div>`;
  } else if (panel === 'chron') {
    title = '연대기';
    const tab = panelArg === 'all' ? 'all' : panelArg === 'legend' ? 'legend' : 'main';
    html += `<div class="tabs"><button class="${tab === 'main' ? 'on' : ''}" data-chron="main">중요한 일</button><button class="${tab === 'all' ? 'on' : ''}" data-chron="all">모든 일</button><button class="${tab === 'legend' ? 'on' : ''}" data-chron="legend">전설과 신화</button></div>`;
    if (tab === 'legend') html += legendHtml();
    else {
      const evs = W.events.filter(e => tab === 'all' || e.imp >= 2).slice().reverse();
      let lastY = null;
      for (const e of evs.slice(0, 400)) {
        const y = P.yearOf(e.d);
        if (y !== lastY) { lastY = y; const yn = W.years.find(x => x.y === y); html += `<h3 class="year">세계력 ${y}년 <small>${yn ? esc(yn.name) : '지금'}</small></h3>${yn ? (W.ai && W.ai['year' + y] ? `<p class="story">${esc(W.ai['year' + y])}</p>` : aiButton('year', y, '이 해를 이야기로 (AI)')) : ''}`; }
        const causes = e.causes.map(id => P.eventById(id)).filter(Boolean);
        html += `<div class="ev imp${e.imp}" id="ev-${e.id}"><time>${P.SEASONS[P.seasonOf(e.d)]} ${P.sdayOf(e.d)}일</time><p>${linkify(e)}</p>${W.ai && W.ai['moment' + e.id] ? `<p class="story">${esc(W.ai['moment' + e.id])}</p>` : e.imp >= 3 ? aiButton('moment', e.id, '이 장면 이야기로 듣기') : ''}${causes.length ? `<div class="cause">${causes.map(c => `<a href="#" data-ev="${c.id}">← ${esc(shortText(c))}</a>`).join('')}</div>` : ''}</div>`;
      }
    }
  } else if (panel === 'vil') {
    const v = W.vils.find(x => x.id === panelArg); if (!v) return closePanel();
    const st = P.vilStats(v), era = Art.eraOf(v, P);
    title = v.city ? '도시' : '마을';
    html += `<div class="vil"><h3><i style="background:${v.color}"></i>${v.city ? '◆ ' : ''}${esc(v.name)}${v.city ? ' 시' : ''} <small>${P.ERA_NAMES[era]} 시대 · 세운 지 ${st.age}년</small></h3>
      ${v.alive ? '' : `<p class="bad">${v.merged ? `지금은 ${villageLink(v.merged)}의 한 동네` : '사라진 마을'}</p>`}
      ${(() => { const m = v.faith >= 0 && W.myths.find(x => x.id === v.faith); return m || v.idea ? `<p>${m ? `믿음 <a href="#" data-faith="${m.id}">'${esc(m.name)}'</a>` : ''}${m && v.idea ? ' · ' : ''}${v.idea ? `사상 <b>${P.IDEAS[v.idea].name}</b>` : ''}</p>` : ''; })()}
      <p>지도자 ${v.leader >= 0 ? personLink(v.leader) : '없음'} · 주민 ${st.pop}명 (어른 ${st.adults} · 아이 ${st.kids} · 노인 ${st.elders}) · 집 ${st.houses}채</p>
      ${bar('살림', st.mood, '#8ad04a')}
      <p>곡식 ${st.food} · 나무 ${st.wood} · 돌 ${st.stone}${v.famine ? ' · <span class="bad">기근</span>' : ''}</p>
      <h4>하는 일</h4><div class="jobs">${Object.entries(st.jobs).filter(([k]) => k !== 'child' && k !== 'elder').sort((a, b) => b[1] - a[1]).map(([k, n]) => bar(P.JOBS[k] || k, n / Math.max(1, st.adults) * 100, '#4ab0e0').replace(/<em>\d+<\/em>/, `<em>${n}명</em>`)).join('')}</div>
      ${v.districts && v.districts.length ? `<h4>동네</h4><p class="dim">옛 마을 ${v.districts.map(esc).join(', ')}이(가) 합쳐져 지금의 ${esc(v.name)}이(가) 되었다.</p>` : ''}
      ${st.rails.length ? `<h4>철도</h4><p>${st.rails.map(id => '🚂 ' + villageLink(id)).join(' · ')}</p>` : ''}
      ${st.clans.length ? `<h4>큰 가문</h4><p>${st.clans.map(c => `${esc(c.name)} 가문 ${c.n}명`).join(' · ')}</p>` : ''}
      <p class="techs"><em class="era">${P.ERA_NAMES[era]} 시대</em>${v.tech.map(k => `<em>${P.TECH[k].name}</em>`).join('')}</p>
      <div class="acts"><button class="btn" data-goto-vil="${v.id}">지도에서 보기</button></div></div>`;
    const famous = P.members(v).filter(p => p.nick || p.rare).slice(0, 8);
    if (famous.length) html += `<h4>이름난 사람들</h4><p>${famous.map(p => `${personLink(p.id)}${p.nick ? ` <span class="dim">'${esc(p.nick)}'</span>` : ''}`).join(' · ')}</p>`;
    const heroes = (W.heroes || []).filter(h => h.vil === v.id);
    {
      const sp = P.specialty(v), got = (v.got || []).map(k => P.GOODS[k]);
      const others = W.vils.filter(o => o.alive && o !== v);
      const rows = others.map(o => {
        const war = P.warOf(v, o), pact = P.pactOf(v, o), truce = P.truceOf(v, o), route = W.routes.find(r => (r.a === v.id && r.b === o.id) || (r.a === o.id && r.b === v.id));
        const lord = v.lord === o.id ? '이곳이 곡식을 바침' : o.lord === v.id ? '이곳에 곡식을 바침' : '';
        const r = Math.round(P.relation(v, o));
        const tag = war ? '<span class="bad">전쟁 중</span>' : pact ? '<span class="good">동맹</span>' : truce ? '<span class="dim">휴전</span>' : r <= -40 ? '<span class="bad">원한</span>' : r >= 30 ? '<span class="good">가까움</span>' : '';
        if (!war && !pact && !truce && !lord && !route && Math.abs(r) < 30) return null;
        const goods = route && route.g ? Object.entries(route.g).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => P.GOODS[k]).join('·') : '';
        return [war ? 0 : pact ? 1 : lord ? 2 : truce ? 3 : 4, -Math.abs(r), `<li>${villageLink(o.id)} ${tag}${lord ? ` <span class="dim">${lord}</span>` : ''}${route ? ` <span class="dim">· 교역 ${route.n}번${goods ? ` (${goods})` : ''}</span>` : ''} <span class="dim">· 마음 ${r > 0 ? '+' : ''}${r}</span></li>`];
      }).filter(Boolean).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 8);
      html += `<h4>이웃과의 관계</h4><p>상인이 지고 가는 물건: <b>${P.GOODS[sp]}</b>${got.length ? ` · 들어온 물건: ${got.join(', ')}` : ''}</p>${rows.length ? `<ul class="rels">${rows.map(r => r[2]).join('')}</ul>` : '<p class="dim">아직 이렇다 할 이웃이 없습니다.</p>'}`;
    }
    if (heroes.length) html += `<h4>이 고장의 영웅</h4><p>${heroes.map(h => `${personLink(h.id) || esc(h.name)} <span class="dim">(${P.yearOf(h.d)}년)</span>`).join(' · ')}</p>`;
    const evs = W.events.filter(e => e.v === v.id && e.imp >= 3).slice(-6).reverse();
    if (evs.length) html += `<h4>최근의 큰 일</h4><ul class="mem">${evs.map(e => `<li><a href="#" data-ev="${e.id}">${esc(e.text)}</a></li>`).join('')}</ul>`;
  } else if (panel === 'clan') {
    const c = (W.clans || []).find(x => x.id === panelArg); if (!c) return closePanel();
    title = '가문';
    const live = P.alive().filter(p => p.clan === c.id), all = W.people.filter(p => p.clan === c.id);
    const byV = {}; for (const p of live) byV[p.vil] = (byV[p.vil] || 0) + 1;
    const parent = c.of && W.clans.find(x => x.id === c.of), kids = W.clans.filter(x => x.of === c.id);
    const rel = Object.entries(W.clanRel || {}).filter(([k]) => k.split('-').map(Number).includes(c.id)).map(([k, r]) => { const o = W.clans.find(x => x.id === k.split('-').map(Number).find(n => n !== c.id)); return o ? [o, r] : null; }).filter(Boolean);
    const allies = rel.filter(([, r]) => !r.feud && r.ties >= 2), foes = rel.filter(([, r]) => r.feud);
    html += `<div class="vil"><h3>${esc(c.name)} 가문 <small>${P.yearOf(c.d)}년부터${c.out ? ` · ${P.yearOf(c.endD)}년에 끊김` : ''}</small></h3>
      <p>처음 연 사람 ${c.founder >= 0 ? personLink(c.founder) || '<span class="dim">잊힌 이름</span>' : '<span class="dim">알 수 없음</span>'}${parent ? ` · ${esc(parent.name)} 가문에서 갈라짐 <a href="#" data-clan="${parent.id}">보기</a>` : ''}</p>
      <p>살아 있는 사람 ${live.length}명 · 기록에 남은 사람 ${all.length}명 · 이름 ${c.fame} · 지도자 ${c.leaders}명</p>
      ${Object.keys(byV).length ? `<p>사는 곳: ${Object.entries(byV).sort((a, b) => b[1] - a[1]).map(([id, n]) => `${villageLink(+id)} ${n}명`).join(' · ')}</p>` : ''}
      ${kids.length ? `<p>갈래: ${kids.map(k => `<a href="#" data-clan="${k.id}">${esc(k.name)}</a>`).join(' · ')}</p>` : ''}
      ${allies.length ? `<p class="good">사돈 가문: ${allies.map(([o]) => `<a href="#" data-clan="${o.id}">${esc(o.name)}</a>`).join(' · ')}</p>` : ''}
      ${foes.length ? `<p class="bad">원수 가문: ${foes.map(([o, r]) => `<a href="#" data-clan="${o.id}">${esc(o.name)}</a> <span class="dim">(${esc(r.feud.why)})</span>`).join(' · ')}</p>` : ''}</div>`;
    const known = all.filter(p => p.nick || (W.heroes || []).some(h => h.id === p.id) || W.vils.some(v => v.leader === p.id)).slice(-10);
    if (known.length) html += `<h4>이름난 사람</h4><p>${known.map(p => `${personLink(p.id)}${p.nick ? ` <span class="dim">'${esc(p.nick)}'</span>` : ''}${(W.heroes || []).some(h => h.id === p.id) ? ' <span class="good">영웅</span>' : ''}`).join(' · ')}</p>`;
    html += `<h4>족보</h4>${clanTree(c)}`;
    if (live.length) html += `<h4>지금 살아 있는 사람</h4><p>${live.slice(0, 30).map(p => personLink(p.id)).join(' · ')}${live.length > 30 ? ` <span class="dim">외 ${live.length - 30}명</span>` : ''}</p>`;
  } else if (panel === 'faith') {
    const m = W.myths.find(x => x.id === panelArg); if (!m) return closePanel();
    title = '신앙';
    const vs = W.vils.filter(v => v.alive && v.faith === m.id), home = W.vils.find(v => v.id === m.vil);
    const bel = vs.reduce((a, v) => a + P.members(v).length, 0);
    const shrines = W.blds.filter(b => b.type === 'shrine' && vs.some(v => v.id === b.vil)).length;
    const rivals = W.myths.filter(x => x !== m && W.vils.some(v => v.alive && v.faith === x.id)).map(x => [x, W.vils.filter(v => v.alive && v.faith === x.id).length]).sort((a, b) => b[1] - a[1]).slice(0, 4);
    html += `<div class="vil"><h3>'${esc(m.name)}' <small>${P.yearOf(m.d)}년, ${home ? villageLink(home.id) : '사라진 마을'}에서 생김</small></h3>
      <p class="story">${esc(m.story)}</p><p>금기: ${esc(m.taboo.text)}</p>
      ${m.founder >= 0 && P.byId(m.founder) ? `<p>처음 믿은 사람 ${personLink(m.founder)}</p>` : ''}
      <p>믿는 마을 ${vs.length}곳 · 믿는 사람 약 ${bel}명 · 사당 ${shrines}곳</p>
      ${vs.length ? `<p>${vs.map(v => villageLink(v.id)).join(' · ')}</p>` : '<p class="dim">이제 아무도 이 신을 모시지 않습니다.</p>'}</div>`;
    if (rivals.length) html += `<h4>다른 신앙</h4><p>${rivals.map(([x, n]) => `<a href="#" data-faith="${x.id}">'${esc(x.name)}'</a> <span class="dim">${n}곳</span>`).join(' · ')}</p><p class="hint">같은 신을 믿는 마을끼리는 가까워지고, 다른 신을 믿는 마을끼리는 서로 경계합니다. 상인들이 신앙을 실어 나릅니다.</p>`;
    const evs = W.events.filter(e => ['myth', 'faith', 'schism'].includes(e.type) && e.text.includes(m.name)).slice(-8).reverse();
    if (evs.length) html += `<h4>이 신앙의 일</h4>${evs.map(e => `<p class="dim">${P.dateStr(e.d)} — ${linkify(e)}</p>`).join('')}`;
  } else if (panel === 'hand') {
    title = '손길';
    const ready = (k) => P.miracleReady(k), left = (k) => { const l = (W.miracle || {})[k]; return l == null ? 0 : Math.max(0, P.MIRACLES[k].cd - (P.day() - l)); };
    const target = sel ? P.byId(sel) : null;
    html += `<p class="dim">세계는 스스로 굴러갑니다. 가끔 위에서 작은 손길을 보탤 수 있습니다. 손길은 '기적'으로 연대기에 남고, 다시 쓰려면 며칠을 기다려야 합니다.</p>
      <p class="dim">하늘의 선물에는 대가가 따를 수 있습니다. 대가는 바로 오지 않고, 오지 않을 수도 있습니다.</p>
      <div class="hand">${Object.entries(P.MIRACLES).map(([k, m]) => `<div class="mir"><button class="btn" data-miracle="${k}" ${ready(k) ? '' : 'disabled'}>${m.name}${ready(k) ? '' : ` <small>(${left(k)}일 뒤)</small>`}</button><small class="price">대가: ${m.price}</small></div>`).join('')}</div>
      <p class="dim">꿈은 ${target && target.alive ? `지금 고른 ${esc(target.name)}에게` : '아무에게나'} 내립니다. 지금까지 내린 손길: ${W.divine || 0}번</p>`;
    const debts = (W.events || []).filter(e => e.type === 'price').slice(-4).reverse();
    if (debts.length) html += `<h4>치른 대가</h4>${debts.map(e => `<p class="dim">${P.dateStr(e.d)} — ${esc(e.text)}</p>`).join('')}`;
    const ach = W.ach || {}, done = P.ACH.filter(a => ach[a[0]] != null).length;
    html += `<h4>도전 과제 <small>${done}/${P.ACH.length}</small></h4><ul class="ach">${P.ACH.map(([k, name, desc]) => `<li class="${ach[k] != null ? 'done' : ''}"><b>${ach[k] != null ? '★' : '☆'} ${name}</b> <span class="dim">${desc}${ach[k] != null ? ` · ${ach[k]}년에 이룸` : ''}</span></li>`).join('')}</ul>`;
    const best = goalsEver(); if (best.size) html += `<p class="dim">모든 세계를 통틀어 이룬 것: ${best.size}/${P.ACH.length}</p>`;
  } else if (panel === 'world') {
    title = '세계';
    const vs = W.vils.filter(v => v.alive);
    const cl = W.climate ? { cold: '추위의 시대', warm: '따뜻한 시대', normal: '고른 날씨' }[W.climate.k] : '';
    html += `<p>${P.dateStr(P.day())} · 인구 ${P.alive().length}명 · 마을 ${vs.length}곳 · ${cl}</p><p class="dim">지금까지 ${W.people.length}명이 태어나거나 찾아왔고, ${W.people.filter(p => !p.alive).length}명이 세상을 떠났다.</p>`;
    html += `<canvas id="pop-chart" class="pix" width="320" height="80"></canvas>`;
    html += `<h4>연표</h4><canvas id="era-chart" class="pix" width="320" height="96"></canvas><p><button class="btn" id="replay-btn">▶ 역사 다시 보기</button> <span class="dim">${(W.hist || []).length}년치 기록</span></p>
      <h4>세계 지도</h4><p class="share"><button class="btn sm" data-wmap="1">관계</button><button class="btn sm" data-wmap="2">신앙</button><button class="btn sm" data-wmap="0">땅만</button></p><canvas id="world-map" class="pix" style="width:100%;max-width:480px;image-rendering:pixelated"></canvas><p class="hint">관계: 금빛 점선 교역 · 초록 동맹 · 빨강 전쟁 · 회색 조공. 신앙: 같은 색은 같은 신을 믿는 마을.</p>
      <h4>남기고 나누기</h4><p class="share"><button class="btn" id="card-btn">장면 카드 저장</button><button class="btn" id="book-btn">역사책 내려받기</button><button class="btn" id="link-btn">이 세계 링크 복사</button></p><p class="dim" id="share-msg">같은 씨앗(${W.seed})과 이야기꾼으로 시작하면 같은 땅에서 시작합니다. 그 뒤의 역사는 매번 조금씩 달라집니다.</p>`;
    const clans = (W.clans || []).map(c => [c, P.alive().filter(p => p.clan === c.id).length]).filter(([, n]) => n >= 3).sort((a, b) => (b[0].fame * 3 + b[1]) - (a[0].fame * 3 + a[1])).slice(0, 6);
    if (clans.length) html += `<h4>이름난 가문</h4><p>${clans.map(([c, n]) => `<a href="#" data-clan="${c.id}">${esc(c.name)} 가문</a> <span class="dim">${n}명${c.leaders ? ` · 지도자 ${c.leaders}명` : ''}</span>`).join(' · ')}</p>`;
    const an = (W.animals || []).reduce((a, x) => (a[x.k] = (a[x.k] || 0) + 1, a), {});
    html += `<p class="dim">들짐승: ${Object.entries(an).map(([k, n]) => `${P.ANIMAL[k].name} ${n}`).join(' · ') || '없음'}</p>`;
    for (const v of vs) {
      const leader = v.leader >= 0 ? personLink(v.leader) : '없음';
      const rel = W.vils.filter(o => o !== v && o.alive).map(o => [o, P.relation(v, o)]).filter(([, r]) => Math.abs(r) >= 10);
      const grudges = v.grudges.filter(g => W.vils.find(o => o.id === g.vs));
      const myth = v.faith >= 0 && (W.myths || []).find(m => m.id === v.faith);
      const lord = v.lord >= 0 && W.vils.find(o => o.id === v.lord);
      const eth = P.ethosWords(v);
      html += `<div class="vil"><h3><i style="background:${v.color}"></i>${villageLink(v.id)} <small>${P.dateStr(v.founded).replace('세계력 ', '')} 세움</small></h3>
        <p>주민 ${P.members(v).length} · 지도자 ${leader}${v.famine ? ' · <span class="bad">기근</span>' : ''}${v.dogs ? ' · 개를 기름' : ''}</p>
        <p>곡식 ${Math.floor(v.stock.food)} · 나무 ${Math.floor(v.stock.wood)} · 돌 ${Math.floor(v.stock.stone)}${v.spec ? ` · 특산 ${esc(v.spec)}` : ''}</p>
        ${eth.length ? `<p class="dim">기질: ${eth.join(', ')}</p>` : ''}
        ${myth ? `<p>믿음: <a href="#" data-faith="${myth.id}">'${esc(myth.name)}'</a> <span class="dim">— ${esc(myth.taboo.text)}</span></p>` : ''}
        ${v.idea ? `<p>사상: <b>${P.IDEAS[v.idea].name}</b> <span class="dim">— ${P.IDEAS[v.idea].text}</span></p>` : ''}
        ${lord ? `<p class="bad">${esc(lord.name)}에 곡식을 바치는 처지</p>` : ''}
        <p class="techs"><em class="era">${P.ERA_NAMES[Art.eraOf(v, P)]} 시대</em>${v.tech.map(k => `<em>${P.TECH[k].name}</em>`).join('') || '<span class="dim">아직 아무것도 모른다</span>'}</p>
        ${rel.length ? `<p>${rel.map(([o, r]) => `${villageLink(o.id)} <span class="${r < 0 ? 'bad' : 'good'}">${P.pactOf(v, o) ? '동맹' : r < 0 ? '적대' : '우호'} ${Math.round(r)}</span>`).join(' · ')}</p>` : ''}
        ${grudges.length ? `<ul class="mem">${grudges.slice(-3).map(g => { const o = W.vils.find(x => x.id === g.vs); const yrs = Math.floor((P.day() - g.d) / P.DPY); const wit = g.wit.filter(id => P.byId(id)?.alive).length; return `<li>${esc(o.name)}과의 ${esc(g.why)} (${yrs}년 전) — ${g.written ? '글로 기록되어 잊히지 않음' : `기억하는 이 ${wit}명`}</li>`; }).join('')}</ul>` : ''}
      </div>`;
    }
    const wars = (W.wars || []).filter(w => !w.over);
    if (wars.length) html += `<p class="bad">지금 싸우는 중: ${wars.map(w => `${esc(W.vils.find(v => v.id === w.a)?.name)} ⚔ ${esc(W.vils.find(v => v.id === w.b)?.name)}`).join(', ')}</p>`;
    const gone = W.vils.filter(v => !v.alive); if (gone.length) html += `<p class="dim">사라진 마을: ${gone.map(v => esc(v.name)).join(', ')}</p>`;
    html += timelineHtml();
  } else if (panel === 'opts') {
    title = '설정';
    const key = store.get('pandora.aikey') || '';
    html += `<h4>이야기꾼</h4><p class="dim">세계에 어떤 사건이 얼마나 자주 찾아올지 정합니다.</p><div class="choices">${Object.entries(P.TELLERS).map(([k, t]) => `<button class="choice ${W.teller === k ? 'on' : ''}" data-teller="${k}"><b>${t.name}</b><small>${t.desc}</small></button>`).join('')}</div>
      <h4>보는 방법</h4><div class="acts"><button class="btn" id="doc-toggle">${doc.on ? '다큐 모드 끄기' : '다큐 모드 켜기'}</button><button class="btn" id="snd-toggle">${snd.on ? '소리 끄기' : '소리 켜기'}</button></div>
      <p class="dim">다큐 모드: 카메라가 지금 이야기가 있는 사람을 스스로 찾아가고, 화면 위에 자막이 뜹니다.</p>
      <h4>AI 이야기꾼 (1%)</h4><p class="dim">세계는 전부 코드로 움직입니다. AI는 원할 때만, 생애 이야기·한 해의 이야기·속마음을 글로 풀어 줍니다. Anthropic API 키가 필요하며, 키는 이 기기의 브라우저에만 저장됩니다.</p>
      <div class="row2"><input id="ai-key" type="password" placeholder="sk-ant-..." value="${esc(key)}" autocomplete="off"><button class="btn" id="ai-save">저장</button></div>
      <p><button class="btn" id="ai-auto">${store.get('pandora.aiauto') === '1' ? '큰 순간 자동 이야기 끄기' : '큰 순간 자동 이야기 켜기'}</button></p>
      <p class="dim">켜면 새 시대, 도시 탄생, 철도 개통, 선거, 합병 같은 큰 순간마다 AI가 그 장면을 3~4문장으로 그려 대화창과 연대기에 남깁니다(20초에 한 번까지).</p>
      <h4>새 세계</h4><p class="dim">지금 세계는 자동 저장됩니다. 씨앗 숫자가 같으면 같은 땅에서 시작합니다.</p>
      <div class="row2"><input id="seed-in" inputmode="numeric" value="${Math.floor(Math.random() * 99999)}"><button class="btn" id="new-world">새 세계 만들기</button></div>
      <h4>조작법</h4><ul class="dim help"><li>드래그로 지도 이동, 휠·두 손가락으로 확대</li><li>사람을 누르면 상태창, 깃발을 누르면 마을 정보</li><li>스페이스: 멈춤 / 1~4: 속도 / D: 다큐 모드</li></ul>
      <p class="dim">현재 씨앗: ${W.seed}</p><p><a href="../../w/pandora/">← MOBYDEEEP 작업물로 돌아가기</a></p>`;
  }
  $('#panel-title').textContent = title; body.innerHTML = html;
  if (panel === 'world') { popChart(); eraChart(); worldMap(MINI.wmap ?? 1); }
  if (!first) body.scrollTop = keepScroll;
  if (first && panel === 'chron' && typeof panelArg === 'number') { const el = document.getElementById('ev-' + panelArg); if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('flash'); } }
}
function legendHtml() {
  const W = P.W, now = P.day();
  let h = '';
  const myths = W.myths || [];
  if (myths.length) h += `<h4>신화</h4>` + myths.slice().reverse().slice(0, 12).map(m => `<div class="ev imp3"><p><b><a href="#" data-faith="${m.id}">'${esc(m.name)}'</a></b> — ${esc(m.story)}</p><p class="dim">금기: ${esc(m.taboo.text)} · 믿는 마을 ${m.believers.map(id => esc(W.vils.find(v => v.id === id)?.name || '')).filter(Boolean).join(', ') || '없음'}</p>${W.ai && W.ai['myth' + m.id] ? `<p class="story">${esc(W.ai['myth' + m.id])}</p>` : aiButton('myth', m.id, '신화 원문 쓰기 (AI)')}</div>`).join('');
  const old = W.events.filter(e => e.imp === 3 && now - e.d > P.DPY * 15 && !['tech', 'build', 'spread', 'leader', 'place', 'fest', 'birth'].includes(e.type)).slice(-14).reverse();
  if (old.length) h += `<h4>전해 내려오는 이야기</h4>` + old.map(e => `<div class="ev"><time>${Math.floor((now - e.d) / P.DPY)}년 전</time><p>옛날, ${linkify(e)}</p></div>`).join('');
  const pl = W.places || [];
  if (pl.length) h += `<h4>이름 붙은 땅</h4><ul class="places">${pl.slice().reverse().map(x => `<li><a href="#" data-place="${x.id}">${esc(x.name)}</a>${x.ev ? ` <a href="#" data-ev="${x.ev}" class="dim">왜?</a>` : ''}</li>`).join('')}</ul>`;
  const ru = W.ruins || [];
  if (ru.length) h += `<h4>폐허</h4><ul class="places">${ru.map(r => `<li>옛 ${esc(r.name)} <span class="dim">(${P.yearOf(r.d)}년 ${esc(r.why || '')}${r.written ? ', 글이 새겨져 있음' : ''})</span></li>`).join('')}</ul>`;
  return h || '<p class="dim">아직 전설이 될 만큼 오래된 일이 없습니다. 세월이 흘러야 합니다.</p>';
}
function shortText(e) { return e.text.length > 26 ? e.text.slice(0, 25) + '…' : e.text; }
function linkify(e) {
  let t = esc(e.text);
  for (const id of e.who) { const p = P.byId(id); if (p) t = t.replace(esc(p.name), personLink(id)); }
  return t;
}
// the whole history in one strip: people per year, with each new age marked
const ERA_COL = { stone: '#a08060', ancient: '#d8b060', medieval: '#8a9ab0', industrial: '#c0604a', modern: '#4ab0e0', future: '#5ae6f0' };
function eraChart() {
  const c = document.getElementById('era-chart'); if (!c) return;
  const g = c.getContext('2d'), ys = P.W.years || [], W = 320, H = 96; g.fillStyle = '#0b1230'; g.fillRect(0, 0, W, H);
  if (ys.length < 2) { g.fillStyle = '#8890b8'; g.font = '11px Galmuri11, monospace'; g.fillText('한 해가 지나면 연표가 그려집니다', 10, 50); return; }
  const y0 = ys[0].y, y1 = ys[ys.length - 1].y, max = Math.max(10, ...ys.map(y => y.pop)), X = (y) => 4 + (y - y0) / Math.max(1, y1 - y0) * (W - 8);
  const marks = Object.entries(P.W.eraYear || {}).sort((a, b) => a[1] - b[1]);
  let prev = ['stone', y0];
  for (const m of [...marks, ['end', y1 + 1]]) { g.fillStyle = ERA_COL[prev[0]] + '33'; g.fillRect(X(prev[1]), 0, Math.max(1, X(Math.min(m[1], y1)) - X(prev[1])), H - 14); prev = m; }
  g.strokeStyle = '#ffe58a'; g.beginPath(); ys.forEach((y, i) => { const px = X(y.y), py = H - 16 - y.pop / max * (H - 26); i ? g.lineTo(px, py) : g.moveTo(px, py); }); g.stroke();
  g.font = '10px Galmuri11, monospace';
  for (const [e, y] of marks) { const x = X(y); g.fillStyle = ERA_COL[e]; g.fillRect(x, 0, 1, H - 14); g.fillText(P.ERA_NAMES[e], Math.min(W - 26, x + 2), 11); }
  g.fillStyle = '#cfd6ff'; g.fillText(`${y0}년`, 2, H - 2); g.fillText(`${y1}년`, W - 30, H - 2); g.fillText(`최대 ${max}명`, W / 2 - 24, H - 2);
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

// ---------- documentary mode ----------
const doc = { on: false, t: 0, id: 0, q: [], shown: new Set() };
const INTEREST = { fest: 3, mourn: 6, habit: 4, story: 4, listen: 2, hunt: 3, trade: 3, explore: 3, care: 4, gaze: 2, sitwater: 3, hum: 2, pray: 3, mad: 4, steal: 6, play: 1, build: 1 };
const pick1 = (a) => a[Math.floor(Math.random() * a.length)];
const HABIT_NOW = { dawn: '오늘도 새벽 강가를 거닌다.', dusk: '오늘도 해 지는 언덕에 앉아 있다.', stars: '오늘 밤도 풀밭에 누워 별을 센다.', shade: '오늘도 늘 찾는 나무 그늘에서 쉰다.', fire: '오늘도 모닥불가에서 옛이야기를 들려준다.' };
const ACT_SENT = { sleep: '곤히 잠들어 있다.', eat: '밥을 먹고 있다.', forage: '열매를 따고 있다.', fish: '물가에서 물고기를 기다린다.', deliver: '모은 것을 마을로 나른다.', chop: '도끼질 소리가 숲에 울린다.', quarry: '돌을 캐고 있다.', build: '집을 짓고 있다.', farm: '밭을 일구고 있다.', social: '누군가를 찾아 걸어간다.', idle: '잠시 쉬고 있다.', play: '정신없이 뛰어논다.', explore: '아무도 가 보지 않은 땅으로 걸어간다.', care: '아픈 이의 곁을 지킨다.', hunt: '숨을 죽이고 사냥감을 쫓는다.', trade: '짐을 지고 이웃 마을로 향한다.', steal: '아무도 없는 곳간 쪽을 기웃거린다.', gaze: '하늘을 멍하니 올려다본다.', sitwater: '물가에 가만히 앉아 있다.', wander: '괜히 마을을 서성인다.', hum: '흥얼거리며 걷는다.', story: '아이들에게 옛이야기를 들려준다.', listen: '노인의 옛이야기에 귀를 기울인다.', pray: '하늘에 무언가를 빌고 있다.', mad: '혼잣말을 하며 서성인다.' };
function docCaption(p, line) {
  const v = P.vilOf(p), age = Math.floor(P.ageOf(p));
  const who = `${p.nick ? p.nick + ' ' : ''}${p.name}, ${age < 1 ? '갓난아기' : age + '세'}${age >= 14 && age < 62 ? ' ' + (P.JOBS[p.job] || '') : ''}${v ? ' · ' + v.name : ''}`;
  let sit = line;
  if (!sit) {
    const a = p.act?.type, f = v?.fest;
    if (a === 'fest' && f) sit = { harvest: '추수 잔치. 모닥불 둘레로 발소리가 울린다.', spring: '봄맞이 잔치가 한창이다.', wedding: '혼례 날. 마을 사람들이 모여 웃고 있다.', funeral: `${f.dead.map(id => P.byId(id)?.name).filter(Boolean).join(', ')}의 장례.`, rain: '비를 비는 제사. 모두 하늘을 올려다본다.' }[f.k];
    else if (a === 'mourn') sit = `${P.byId(p.griefFor)?.name || '그'}의 무덤 앞에 서 있다.`;
    else if (a === 'habit' && p.habit) sit = HABIT_NOW[p.habit.k];
    else if (p.grief > 0) sit = `얼마 전 ${P.byId(p.griefFor)?.name || '소중한 사람'}을(를) 잃었다.`;
    else sit = age < 1 ? pick1(['엄마 품에서 잠들어 있다.', '세상에 온 지 얼마 되지 않았다.', '작은 손을 꼼지락거린다.']) : ACT_SENT[a] || '';
    const th = p.thoughts && p.thoughts[0];
    if (th && age >= 6 && Math.random() < .6) sit += ` “${th}”`;
  }
  return [who, sit];
}
function docShow(p, line) {
  sel = p.id; cam.follow = true; cam.z = Math.max(cam.z, 3);
  const [a, b] = docCaption(p, line);
  const el = $('#doc-sub'); el.classList.remove('show'); void el.offsetWidth;
  $('#doc-who').textContent = a; $('#doc-line').textContent = b; el.classList.add('show');
  doc.id = p.id; doc.t = line ? 15000 : 11000;
}
function docStep(dt) {
  if (!doc.on || !P.W || !running) return;
  doc.t -= dt;
  const cur = P.byId(doc.id);
  if (doc.q.length && (doc.t < 7000 || !cur || !cur.alive)) {
    const e = doc.q.shift(); const p = e.who.map(P.byId).find(x => x && x.alive);
    if (p && !doc.shown.has(e.id)) { doc.shown.add(e.id); docShow(p, e.text); return; }
  }
  if (doc.t > 0 && cur && cur.alive) return;
  const cand = [];
  for (const p of P.alive()) {
    let w = INTEREST[p.act?.type] || 0;
    if (p.act?.type === 'fest' && P.vilOf(p)?.fest?.k === 'funeral') w += 3;
    if (p.grief > 0) w += 2; if (P.ageOf(p) < .2) w += 4; if (p.sick) w += 1; if (p.emote) w += 1; if (p.rare) w += 1;
    if (w > 0 && p.id !== doc.id) cand.push([w * (0.5 + Math.random()), p]);
  }
  cand.sort((a, b) => b[0] - a[0]);
  if (cand.length) docShow(cand[0][1]);
}
function setDoc(on) {
  doc.on = on; $('#doc-btn').classList.toggle('on', on); document.body.classList.toggle('doc', on);
  if (!on) { $('#doc-sub').classList.remove('show'); cam.follow = false; } else { doc.t = 0; if (speed > 2) setSpeed(1); }
  if (panel === 'opts') renderPanel(false);
}

// ---------- sound (made on the fly, no files) ----------
const snd = { on: false, ac: null };
function sndInit() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
  const ac = snd.ac = new AC(), master = snd.master = ac.createGain(); master.gain.value = .5; master.connect(ac.destination);
  const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const loop = (freq, type) => { const src = ac.createBufferSource(); src.buffer = buf; src.loop = true; const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; const g = ac.createGain(); g.gain.value = 0; src.connect(f); f.connect(g); g.connect(master); src.start(); return g; };
  snd.rain = loop(1500, 'lowpass'); snd.wind = loop(320, 'lowpass'); snd.sea = loop(500, 'lowpass');
  snd.beat = 0; return true;
}
function tone(f0, f1, dur, vol, type = 'sine', delay = 0) {
  const ac = snd.ac, t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g); g.connect(snd.master); o.start(t); o.stop(t + dur + .02);
}
function sndStep(dt) {
  if (!snd.on || !snd.ac || !P.W) return;
  const W = P.W, h = P.hour(), s = P.seasonOf(P.day()), now = snd.ac.currentTime, paused = !running || speed === 0;
  const cx = Math.floor(cam.x / S), cy = Math.floor(cam.y / S);
  const funeral = W.vils.some(v => v.fest && v.fest.k === 'funeral' && W.tick >= v.fest.t0 && Math.abs(v.fest.x - cx) + Math.abs(v.fest.y - cy) < 14);
  const party = W.vils.find(v => v.fest && v.fest.k !== 'funeral' && v.fest.k !== 'rain' && W.tick >= v.fest.t0 && Math.abs(v.fest.x - cx) + Math.abs(v.fest.y - cy) < 16);
  snd.master.gain.setTargetAtTime(paused ? .15 : funeral ? .25 : .5, now, .5);
  snd.rain.gain.setTargetAtTime(W.weather === '폭풍' ? .3 : W.weather === '비' ? .14 : 0, now, .8);
  snd.wind.gain.setTargetAtTime(W.weather === '눈' || W.weather === '폭풍' ? .18 : W.active.ash ? .1 : .03, now, .8);
  let sea = 0; for (let dy = -6; dy <= 6; dy += 3) for (let dx = -8; dx <= 8; dx += 4) { const x = cx + dx, y = cy + dy; if (x >= 0 && y >= 0 && x < P.MAP_W && y < P.MAP_H && W.tile[y * P.MAP_W + x] === 0) sea++; }
  snd.sea.gain.setTargetAtTime(Math.min(.12, sea * .02) * (.7 + .3 * Math.sin(now * .7)), now, .4);
  if (paused || funeral) return;
  const k = dt / 1000, wet = W.weather === '비' || W.weather === '폭풍';
  if (h >= 5 && h < 18.5 && s !== 3 && !wet && Math.random() < k * (h < 8 ? 1.4 : .5)) { const f = 2200 + Math.random() * 1600, n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) tone(f, f * (1.2 + Math.random() * .4), .07, .05, 'sine', i * .11); }
  if ((h >= 20 || h < 4.5) && (s === 1 || s === 2) && Math.random() < k * 2.2) for (let i = 0; i < 3; i++) tone(4300, 4200, .025, .012, 'square', i * .05);
  if ((h >= 21 || h < 4) && Math.random() < k * .03 && W.animals?.some(a => a.k === 'wolf')) { tone(420, 620, .5, .05, 'sine'); tone(620, 380, 1.2, .05, 'sine', .5); }
  if (party) { snd.beat += dt; if (snd.beat > 430) { snd.beat = 0; tone(110, 55, .22, .22); if (Math.random() < .35) tone(220, 120, .1, .08, 'triangle', .21); } }
}
function setSound(on) {
  if (on && !snd.ac && !sndInit()) return;
  snd.on = on; if (snd.ac) { if (on) snd.ac.resume(); else snd.ac.suspend(); }
  $('#snd-btn').classList.toggle('on', on); store.set('pandora.sound', on ? '1' : '0');
  if (panel === 'opts') renderPanel(false);
}

// ---------- the 1%: AI writes only when asked ----------
function aiButton(kind, id, label) { return `<button class="btn sm ai" data-ai="${kind}:${id}">✦ ${label}</button>`; }
function aiFacts(kind, id) {
  const W = P.W;
  if (kind === 'life' || kind === 'voice') {
    const p = P.byId(id); if (!p) return null;
    const v = W.vils.find(x => x.id === p.vil);
    return [`이름: ${p.name}${p.nick ? ` (별명: ${p.nick})` : ''}`, `성별: ${p.sex === 'm' ? '남' : '여'}, 나이: ${Math.floor(P.ageOf(p))}세, 마을: ${v ? v.name : '없음'}, 직업: ${P.JOBS[p.job] || ''}`,
      `성격: ${traitText(p)}`, p.dream ? `꿈: ${P.DREAMS[p.dream.k]?.text} (${{ on: '꿈꾸는 중', done: '이룸', lost: '접음', unmet: '이루지 못함' }[p.dream.st]})` : '',
      `생애 기록:\n${p.life.map(l => `- 세계력 ${P.yearOf(l.d)}년: ${l.text}`).join('\n')}`,
      p.diary?.length ? `최근 일기:\n${p.diary.slice(-5).map(d => `- ${d.t}`).join('\n')}` : '', p.thoughts?.length ? `요즘 생각: ${p.thoughts.join(' / ')}` : '',
      p.mem?.length ? `기억: ${p.mem.filter(m => m.imp >= 2).slice(-6).map(m => m.text).join(' / ')}` : '', !p.alive ? `세상을 떠남: ${P.yearOf(p.died)}년, 원인: ${p.cause}` : `지금 하는 일: ${P.ACT_TEXT[p.act?.type] || '쉬는 중'}`].filter(Boolean).join('\n');
  }
  if (kind === 'moment') {
    const e = P.eventById(id); if (!e) return null;
    const v = W.vils.find(x => x.id === e.v), causes = (e.causes || []).map(P.eventById).filter(Boolean);
    const near = W.events.filter(x => x.v === e.v && x.imp >= 2 && x.d <= e.d && x.d >= e.d - P.DPY && x.id !== e.id).slice(-5);
    const who = (e.who || []).map(P.byId).filter(Boolean).map(p => `${p.name}(${Math.floor(P.ageOf(p))}세, ${P.JOBS[p.job] || ''}, 성격: ${traitText(p)})`);
    return [`사건: ${e.text}`, `때: ${P.dateStr(e.d)}`, v ? `곳: ${v.name} (${P.ERA_NAMES[Art.eraOf(v, P)]} 시대, 주민 ${P.members(v).length}명)` : '', who.length ? `사람: ${who.join(', ')}` : '',
      causes.length ? `계기: ${causes.map(c => c.text).join(' / ')}` : '', near.length ? `그 무렵의 일:\n${near.map(x => '- ' + x.text).join('\n')}` : ''].filter(Boolean).join('\n');
  }
  if (kind === 'year') return W.events.filter(e => P.yearOf(e.d) === id && e.imp >= 2).map(e => `- ${P.SEASONS[P.seasonOf(e.d)]}: ${e.text}`).join('\n') + `\n(이 해의 이름: ${W.years.find(y => y.y === id)?.name || ''})`;
  if (kind === 'myth') { const m = (W.myths || []).find(x => x.id === id); if (!m) return null; const v = W.vils.find(x => x.id === m.vil); const ev = m.ev && P.eventById(m.ev); return `신의 이름: ${m.name}\n생겨난 마을: ${v ? v.name : ''}\n계기: ${ev ? ev.text : ''}\n믿음: ${m.story}\n금기: ${m.taboo.text}`; }
  return null;
}
const AI_ASK = {
  life: '아래 사실만 바탕으로, 이 사람의 생애를 옛 연대기 문체의 한국어로 5~7문장 써 주세요. 사실에 없는 사건이나 인물은 지어내지 마세요. 제목이나 머리말 없이 본문만 쓰세요.',
  voice: '아래 사실을 바탕으로, 이 사람이 지금 속으로 하는 생각을 1인칭 반말 독백으로 2~3문장 써 주세요. 사실에 없는 사건은 지어내지 마세요. 따옴표 없이 본문만 쓰세요.',
  moment: '아래는 가상 세계에서 일어난 큰 사건 하나입니다. 그 순간의 장면을 곁에서 본 사람의 눈으로, 한국어 3~4문장으로 생생하게 그려 주세요. 사실에 없는 사건이나 인물은 지어내지 마세요. 제목 없이 본문만 쓰세요.',
  year: '아래는 가상 세계의 한 해 동안 일어난 일입니다. 이 해를 역사서의 한 장처럼 한국어 4~6문장으로 서술해 주세요. 목록에 없는 사건은 지어내지 마세요. 제목 없이 본문만 쓰세요.',
  myth: '아래는 가상 세계의 한 마을에서 생겨난 믿음입니다. 그 마을 노인이 아이들에게 들려주는 신화 원문을 옛이야기체 한국어로 6~8문장 써 주세요. 제목 없이 본문만 쓰세요.'
};
async function aiRun(kind, id, btn) {
  const key = store.get('pandora.aikey');
  if (!key) { openPanel('opts'); setTimeout(() => { const el = $('#ai-key'); if (el) { el.focus(); el.scrollIntoView({ block: 'center' }); } }, 50); return; }
  const facts = aiFacts(kind, id); if (!facts) return;
  if (btn) { btn.disabled = true; btn.textContent = '✦ 쓰는 중…'; }
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model: 'claude-haiku-5-5', max_tokens: 700, messages: [{ role: 'user', content: `${AI_ASK[kind]}\n\n${facts}` }] })
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j?.error?.message || r.status);
    const text = (j.content || []).map(c => c.text || '').join('').trim();
    if (text) { P.W.ai = P.W.ai || {}; P.W.ai[kind + id] = text; autosave(); }
    renderPanel(false);
  } catch (err) { if (btn) { btn.disabled = false; btn.textContent = '✦ 실패: ' + String(err.message || err).slice(0, 40); } }
}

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

// ---------- main loop ----------
// ---------- sharing: a picture card, a book of the world's history, a link to the same land ----------
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
const worldLink = () => `${location.href.split('#')[0]}#seed=${P.W.seed}&tel=${P.W.teller || 'classic'}`;
function copyLink() {
  const url = worldLink(), m = $('#share-msg');
  const ok = () => { if (m) m.textContent = '링크를 복사했습니다. 이 링크로 열면 같은 씨앗이 채워진 채로 시작합니다.'; };
  if (navigator.clipboard) navigator.clipboard.writeText(url).then(ok, () => { if (m) m.textContent = url; }); else if (m) m.textContent = url;
}
function sceneCard() {
  const W = P.W, cw = 1200, ch = 675, c = document.createElement('canvas'); c.width = cw; c.height = ch; const g = c.getContext('2d');
  const k = Math.max(cw / view.width, ch / view.height), w = view.width * k, h = view.height * k;
  g.imageSmoothingEnabled = false; g.drawImage(view, (cw - w) / 2, (ch - h) / 2, w, h);
  const grad = g.createLinearGradient(0, ch - 230, 0, ch); grad.addColorStop(0, 'rgba(6,8,28,0)'); grad.addColorStop(.35, 'rgba(6,8,28,.85)'); grad.addColorStop(1, 'rgba(6,8,28,.95)');
  g.fillStyle = grad; g.fillRect(0, ch - 230, cw, 230);
  const vs = W.vils.filter(v => v.alive), top = vs.reduce((a, v) => Math.max(a, P.ERAS.indexOf(Art.eraOf(v, P))), 0), yn = W.years.slice(-1)[0];
  const ev = W.events.filter(e => e.imp >= 3).slice(-1)[0];
  g.fillStyle = '#ffe58a'; g.font = 'bold 22px sans-serif'; g.fillText('PROJECT PANDORA', 36, ch - 150);
  g.fillStyle = '#ffffff'; g.font = 'bold 34px sans-serif'; g.fillText(`세계력 ${P.yearOf(P.day())}년 · ${P.ERA_NAMES[P.ERAS[top]]} 시대`, 36, ch - 108);
  g.fillStyle = '#cfd6ff'; g.font = '20px sans-serif'; g.fillText(`인구 ${P.alive().length}명 · 마을 ${vs.length}곳${yn && yn.name ? ` · 지난해는 「${yn.name}」` : ''}`, 36, ch - 74);
  if (ev) { g.fillStyle = '#aab2e0'; g.font = '17px sans-serif'; const t = ev.text.length > 64 ? ev.text.slice(0, 62) + '…' : ev.text; g.fillText(t, 36, ch - 44); }
  g.fillStyle = '#7a82b0'; g.font = '14px sans-serif'; g.textAlign = 'right'; g.fillText(`씨앗 ${W.seed}`, cw - 30, ch - 20);
  c.toBlob(b => b && download(b, `판도라 장면 ${P.yearOf(P.day())}년.png`), 'image/png');
}
function historyBook() {
  const W = P.W, E = (t) => esc(t), yr = P.yearOf(P.day());
  // chapters follow the most advanced age the world had reached; each year gives its name and its biggest happenings
  const H = W.hist || [], chapters = [];
  const firstY = H.length ? H[0].y : yr, old = W.events.filter(e => e.imp >= 3 && P.yearOf(e.d) < firstY);
  for (const h of H) {
    const top = h.v.reduce((a, v) => Math.max(a, v[3]), 0), yn = W.years.find(y => y.y === h.y);
    let c = chapters[chapters.length - 1];
    if (!c || c.era !== top) { c = { era: top, title: `${P.ERA_NAMES[P.ERAS[top]]} 시대`, from: h.y, to: h.y, years: [] }; chapters.push(c); }
    c.to = h.y; c.years.push({ y: h.y, name: yn && yn.name, pop: h.v.reduce((a, v) => a + v[2], 0), vils: h.v.length, evs: (h.e || []).map(e => e[3]) });
  }
  if (old.length || !chapters.length) chapters.unshift({ title: '기록이 남기 전', from: old.length ? P.yearOf(old[0].d) : 1, to: firstY - 1, years: [...new Set(old.map(e => P.yearOf(e.d)))].map(y => ({ y, name: (W.years.find(x => x.y === y) || {}).name, evs: old.filter(e => P.yearOf(e.d) === y).map(e => e.text) })) });
  let h = `<!DOCTYPE html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>판도라 역사책 — 씨앗 ${W.seed}</title>
<style>body{font:17px/1.8 Georgia,'Nanum Myeongjo',serif;max-width:720px;margin:40px auto;padding:0 20px;color:#2a2418;background:#f6f0e2}h1{font-size:34px;margin-bottom:0}h2{margin-top:2.2em;border-bottom:1px solid #c8b890;padding-bottom:4px}h3{margin:1.4em 0 .2em}.meta{color:#7a6a50}.y{color:#8a6a30;font-weight:bold;margin-right:.5em}p{margin:.4em 0}ul{padding-left:1.2em}</style>
<h1>판도라 역사책</h1><p class="meta">씨앗 ${W.seed} · 세계력 1년부터 ${yr}년까지 · 지금 ${P.alive().length}명이 ${W.vils.filter(v => v.alive).length}곳에 살고 있다</p>`;
  h += `<h2>차례</h2><ul>${chapters.map((c, i) => `<li>${i + 1}장. ${E(c.title)} (${c.from}–${c.to}년)</li>`).join('')}<li>영웅 열전</li><li>가문들</li><li>신앙과 사상</li></ul>`;
  chapters.forEach((c, i) => {
    const first = c.years[0], last = c.years[c.years.length - 1];
    h += `<h2>${i + 1}장. ${E(c.title)} <small class="meta">${c.from}–${c.to}년</small></h2>`;
    if (first && first.pop != null) h += `<p class="meta">${first.pop}명, 마을 ${first.vils}곳에서 시작해 ${last.pop}명, 마을 ${last.vils}곳이 되었다.</p>`;
    for (const y of c.years) { if (!y.evs.length && !y.name) continue; h += `<h3>${y.y}년${y.name ? ` 「${E(y.name)}」` : ''}</h3>${y.evs.map(t => `<p>${E(t)}</p>`).join('')}`; }
  });
  h += `<h2>영웅 열전</h2>`;
  for (const hr of W.heroes || []) { const p = P.byId(hr.id), v = W.vils.find(x => x.id === hr.vil); h += `<h3>${E(hr.name)} <small class="meta">${v ? E(v.name) : ''} · ${P.yearOf(hr.d)}년에 떠남</small></h3><p>${E(p ? (p.story || P.lifeStory(p)) : '이야기는 전해지지 않는다.')}</p>`; }
  if (!(W.heroes || []).length) h += `<p>아직 영웅으로 기억되는 이는 없다.</p>`;
  h += `<h2>가문들</h2>`;
  for (const c of (W.clans || []).filter(c => c.fame >= 2 || c.leaders >= 2).sort((a, b) => b.fame - a.fame).slice(0, 12)) { const f = P.byId(c.founder); h += `<h3>${E(c.name)} 가문</h3><p>${P.yearOf(c.d)}년${f ? `, ${E(f.name)}에게서` : ''} 시작되었다. 이름 ${c.fame}, 지도자 ${c.leaders}명.${c.out ? ` ${P.yearOf(c.endD)}년에 대가 끊겼다.` : ` 지금 ${P.alive().filter(p => p.clan === c.id).length}명이 그 이름을 잇는다.`}</p>`; }
  h += `<h2>신앙과 사상</h2>`;
  for (const m of W.myths.filter(m => W.vils.some(v => v.alive && v.faith === m.id) || m.believers.length >= 2).slice(-12)) h += `<h3>'${E(m.name)}'</h3><p>${E(m.story)} 금기: ${E(m.taboo.text)}. 지금 ${W.vils.filter(v => v.alive && v.faith === m.id).length}곳이 섬긴다.</p>`;
  const ideas = {}; for (const v of W.vils) if (v.alive && v.idea) ideas[v.idea] = (ideas[v.idea] || 0) + 1;
  if (Object.keys(ideas).length) h += `<p>사상: ${Object.entries(ideas).map(([k, n]) => `${P.IDEAS[k].name} ${n}곳`).join(', ')}.</p>`;
  const ach = W.ach || {}; const got = P.ACH.filter(a => ach[a[0]] != null);
  if (got.length) h += `<h2>이 세계가 이룬 것</h2><ul>${got.map(a => `<li>${ach[a[0]]}년 — ${E(a[1])}: ${E(a[2])}</li>`).join('')}</ul>`;
  h += `<p class="meta" style="margin-top:3em">PROJECT PANDORA에서 ${new Date().toLocaleDateString('ko-KR')}에 엮음.</p></html>`;
  download(new Blob([h], { type: 'text/html' }), `판도라 역사책 씨앗${W.seed} ${yr}년.html`);
}
// ---------- goals ever reached, across every world this browser has watched ----------
function goalsEver() { try { return new Set(JSON.parse(store.get('pandora.goals') || '[]')); } catch { return new Set(); } }
function goalToast() {
  const ks = P.takeAch ? P.takeAch() : []; if (!ks.length) return;
  const ever = goalsEver(); for (const k of ks) ever.add(k); store.set('pandora.goals', JSON.stringify([...ever]));
  for (const k of ks) { const a = P.ACH.find(x => x[0] === k); if (a) toast(`★ 도전 과제 달성 — ${a[1]}`); }
}
function toast(text) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = text; document.body.appendChild(t);
  setTimeout(() => t.classList.add('out'), 3800); setTimeout(() => t.remove(), 4600);
}
// ---------- a short word the first time someone opens each new thing ----------
const HINTS = {
  clan: '가문 창: 족보 나무의 점을 누르면 그 사람에게 갑니다. 같은 가문끼리 혼인이 두 번이면 사돈, 피를 흘리면 원수가 됩니다.',
  faith: '신앙 창: 같은 신을 믿는 마을끼리는 가까워지고, 상인이 신앙을 다른 마을로 실어 나릅니다.',
  hand: '손길: 기적에는 대가가 따를 수 있습니다. 아래에서 도전 과제도 확인해 보세요.',
  replay: '역사 다시 보기: 아래 막대를 끌면 그해로 건너뛰고, ◀ ▶로 한 해씩 넘깁니다.',
  mini: '작은 지도 단추를 누를 때마다 관계 → 신앙 → 끄기 순서로 바뀝니다.',
  vil: '마을 창: 아래쪽 \'이웃과의 관계\'에서 동맹·교역·전쟁을 볼 수 있습니다.',
  person: '상태창: 생애 연표의 표시에 손을 올리면 그날 무슨 일이 있었는지 나옵니다.',
};
function hint(k) {
  let seen; try { seen = JSON.parse(store.get('pandora.hints') || '{}'); } catch { seen = {}; }
  if (seen[k] || !HINTS[k] || store.get('pandora.tips') !== 'done') return;
  seen[k] = 1; store.set('pandora.hints', JSON.stringify(seen)); toast(HINTS[k]);
}
// ---------- clan genealogy: the house as a tree, roots at the top ----------
function clanTree(c) {
  const W = P.W, M = W.people.filter(p => p.clan === c.id); if (!M.length) return '<p class="dim">남은 기록이 없습니다.</p>';
  const inM = new Map(M.map(p => [p.id, p])), heroes = new Set((W.heroes || []).map(h => h.id)), leaders = new Set(W.vils.map(v => v.leader));
  const up = (p) => p.parents.map(id => inM.get(id)).find(Boolean);
  // keep the line that matters when a house is big: the living, the remembered, and everyone above them
  let keep = new Set(M.map(p => p.id));
  if (M.length > 70) {
    keep = new Set();
    const mark = (p) => { while (p && !keep.has(p.id)) { keep.add(p.id); p = up(p); } };
    for (const p of M) if (p.nick || heroes.has(p.id) || leaders.has(p.id) || p.id === c.founder) mark(p);
    for (const p of M.filter(p => p.alive).slice(-40)) mark(p);
  }
  const N = M.filter(p => keep.has(p.id)), kids = new Map(N.map(p => [p.id, []])), roots = [];
  for (const p of N) { const u = up(p); if (u && kids.has(u.id)) kids.get(u.id).push(p); else roots.push(p); }
  const pos = new Map(); let leaf = 0, depthMax = 0;
  const place = (p, d) => { depthMax = Math.max(depthMax, d); const ks = kids.get(p.id).sort((a, b) => a.born - b.born); if (!ks.length) { pos.set(p.id, [leaf++, d]); return; } ks.forEach(k => place(k, d + 1)); const xs = ks.map(k => pos.get(k.id)[0]); pos.set(p.id, [(Math.min(...xs) + Math.max(...xs)) / 2, d]); };
  roots.sort((a, b) => a.born - b.born).forEach(r => place(r, 0));
  const CW = 58, RH = 52, w = Math.max(1, leaf) * CW + 10, h = (depthMax + 1) * RH + 10;
  let svg = '';
  for (const p of N) { const u = up(p); if (!u || !pos.has(u.id)) continue; const [x1, y1] = pos.get(u.id), [x2, y2] = pos.get(p.id); const X1 = x1 * CW + CW / 2 + 5, X2 = x2 * CW + CW / 2 + 5, Y1 = y1 * RH + 18, Y2 = y2 * RH + 10; svg += `<path d="M${X1} ${Y1}V${(Y1 + Y2) / 2}H${X2}V${Y2}" fill="none" stroke="#5a6290" stroke-width="1.5"/>`; }
  for (const p of N) {
    const [x, d] = pos.get(p.id), X = x * CW + CW / 2 + 5, Y = d * RH + 14, hero = heroes.has(p.id), lead = leaders.has(p.id);
    const col = hero ? '#ffd76a' : p.alive ? '#9ae0ff' : '#7a80a8';
    svg += `<g data-person="${p.id}" style="cursor:pointer"><title>${esc(p.name)}${p.nick ? ` '${esc(p.nick)}'` : ''} · ${p.alive ? Math.floor(P.ageOf(p)) + '세' : `${P.yearOf(p.died)}년에 떠남`}</title><circle cx="${X}" cy="${Y}" r="${p.id === c.founder ? 7 : 5}" fill="${col}" stroke="${lead ? '#fff' : 'none'}" stroke-width="2"/><text x="${X}" y="${Y + 17}" text-anchor="middle" font-size="12" fill="${p.alive ? '#e8ecff' : '#9aa0c8'}">${esc(p.name)}</text>${hero ? `<text x="${X}" y="${Y - 9}" text-anchor="middle" font-size="11" fill="#ffd76a">♛</text>` : ''}</g>`;
  }
  return `<div class="clan-tree"><svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(c.name)} 가문 족보">${svg}</svg></div><p class="hint">파란 점은 살아 있는 사람, 금빛은 영웅, 흰 테는 지금의 지도자입니다.${M.length > N.length ? ` 사람이 많아 살아 있는 줄기와 이름난 사람의 줄기만 그렸습니다(${N.length}/${M.length}명).` : ''}</p>`;
}
// ---------- a life on one line: birth to now (or the end), with its turning points ----------
const LIFE_MARK = [[/태어/, '#9ae0ff', '●'], [/(혼인|함께하기로|짝)/, '#ff8ab0', '♥'], [/(아이|낳)/, '#ffd0a0', '◆'], [/지도자/, '#ffd76a', '♛'], [/(별명|이름났)/, '#ffd76a', '★'], [/(발견|발명|찾아냄)/, '#e8f070', '✦'], [/(싸워|물리침|쓰러뜨림|전쟁|습격|결투|흉터)/, '#ff6a5a', '⚔'], [/(떠나|정착|옮겨)/, '#8ad0ff', '➜'], [/(앓|병)/, '#a0d070', '+']];
function lifeLine(p) {
  const end = p.alive ? P.day() : p.died, start = p.born, span = Math.max(1, end - start), W0 = 300, H0 = 46;
  let svg = `<line x1="8" y1="24" x2="${W0 - 8}" y2="24" stroke="#5a6290" stroke-width="3" stroke-linecap="round"/>`;
  const yrs = Math.floor(span / P.DPY);
  for (let a = 10; a < yrs - 8; a += 10) { const x = 8 + (a * P.DPY / span) * (W0 - 16); svg += `<line x1="${x}" y1="20" x2="${x}" y2="28" stroke="#3a4170"/><text x="${x}" y="42" font-size="9" text-anchor="middle" fill="#7a80a8">${a}</text>`; }
  for (const l of p.life) {
    const m = LIFE_MARK.find(([re]) => re.test(l.text)) || [null, '#c8ccf0', '·'], x = 8 + Math.max(0, Math.min(1, (l.d - start) / span)) * (W0 - 16);
    svg += `<text x="${x}" y="19" font-size="13" text-anchor="middle" fill="${m[1]}"><title>${P.dateStr(l.d)} · ${esc(l.text)}</title>${m[2]}</text>`;
  }
  svg += `<text x="${W0 - 8}" y="42" font-size="9" text-anchor="end" fill="#9aa0c8">${p.alive ? '지금' : '떠남'} ${yrs}세</text>`;
  return `<svg class="lifeline" width="100%" viewBox="0 0 ${W0} ${H0}" role="img" aria-label="생애 연표">${svg}</svg>`;
}
// ---------- history replay: the world's years as a short film over today's land ----------
const ERA_DOT = ['#c8a070', '#e8c060', '#a0b0d0', '#e07050', '#60c0f0', '#80f0f8'];
const EV_MARK = { myth: ['#d0b0ff', '✧'], merge: ['#9ae0ff', '∞'], wildfire: ['#ff7a3a', '♨'], 'famine-end': ['#9ae06a', '✿'], coup: ['#ff8ab0', '♛'], annex: ['#c0a0a0', '⚑'], prophecy: ['#d0b0ff', '✧'], wanderer: ['#c8ccf0', '➜'], migrate: ['#8ad0ff', '➜'], war: ['#ff5a4a', '⚔'], battle: ['#ff5a4a', '⚔'], raid: ['#ff8a4a', '⚔'], plague: ['#9ae06a', '☠'], famine: ['#e0b04a', '☠'], drought: ['#e0b04a', '☀'], flood: ['#5ab0ff', '≈'], found: ['#7ad0ff', '⌂'], era: ['#ffe58a', '★'], tech: ['#ffe58a', '✦'], discover: ['#ffe58a', '✦'], hero: ['#ffd0f0', '♛'], leader: ['#ffd0f0', '♛'], volcano: ['#ff7a3a', '▲'], fall: ['#c0a0a0', '✕'], ruin: ['#c0a0a0', '✕'], peace: ['#9ae0ff', '☮'], pact: ['#9ae0ff', '☮'], smog: ['#a0a0a0', '☁'], clan: ['#f0c0ff', '♥'] };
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
    for (const v of W.vils) if (v.alive) { const r = v.city ? 4 : 3; b.fillStyle = '#1a1420'; b.fillRect(v.x * sc - r, v.y * sc - r, r * 2 + 1, r * 2 + 1); b.fillStyle = v.color; b.fillRect(v.x * sc - r + 1, v.y * sc - r + 1, r * 2 - 1, r * 2 - 1); }
  }
  return MINI.base;
}
// the same small map with relations or faiths laid over it (mode 1 relations, 2 faiths)
function mapLayer(g, sc, mode) {
  const W = P.W;
  if (mode === 2) { for (const v of W.vils) if (v.alive && v.faith >= 0) { g.fillStyle = FAITH_COL[v.faith % FAITH_COL.length]; g.beginPath(); g.arc(v.x * sc, v.y * sc, v.city ? 7 : 5, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 1; g.stroke(); } }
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
}
document.addEventListener('click', (e) => {
  if (e.target.closest('#mini-rel')) { const b = e.target.closest('#mini-rel'); MINI.rel = ((MINI.rel || 0) + 1) % 3; b.classList.toggle('on', !!MINI.rel); b.textContent = ['관계', '관계', '신앙'][MINI.rel]; b.title = ['마을 사이 관계 보기', '지금: 관계(금빛 점선 교역, 초록 동맹, 빨강 전쟁). 누르면 신앙', '지금: 신앙(같은 색은 같은 신). 누르면 끄기'][MINI.rel]; hint('mini'); return; }
  const c = e.target.closest('#mini'); if (!c) return;
  const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * P.MAP_W, y = (e.clientY - r.top) / r.height * P.MAP_H;
  centerOn(Math.floor(x), Math.floor(y)); cam.follow = false;
});
let drawMs = 6;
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
  if (best) { sel = best.id; openPanel('person', best.id); return; }
  for (const v of P.W.vils) if (v.alive && Math.abs(v.x * S + 10 - wx) < 14 && Math.abs(v.y * S - wy) < 18) { openPanel('world'); return; }
  sel = null; cam.follow = false;
  const tx = Math.floor(wx / S), ty = Math.floor(wy / S);
  if (tx >= 0 && ty >= 0 && tx < P.MAP_W && ty < P.MAP_H) { const i = ty * P.MAP_W + tx; tapInfo = { text: P.W.farm[i] ? '밭' : P.TERRAIN_NAMES[P.W.tile[i]], x: tx, y: ty, until: performance.now() + 1600 }; }
}
let tapInfo = null;
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-faith],[data-clan],#ai-auto,[data-goto-vil],[data-miracle],[data-spot],[data-allvil],[data-person],[data-vil],[data-ev],[data-follow],[data-goto],[data-chron],[data-teller],[data-branch],[data-delslot],[data-tree],[data-place],[data-ai],#save-slot,#export-world,#replay-btn,[data-wmap],#card-btn,#book-btn,#link-btn,#new-world,#panel-close,#msg-win,#doc-btn,#snd-btn,#doc-toggle,#snd-toggle,#ai-save,[data-p],[data-s]');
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
  else if (a.dataset.miracle) { if (P.miracle(a.dataset.miracle, sel)) { feed(); renderPanel(false); } }
  else if (a.dataset.clan) { openPanel('clan', +a.dataset.clan); }
  else if (a.dataset.faith) { openPanel('faith', +a.dataset.faith); }
  else if (a.dataset.spot) { const p = P.byId(+a.dataset.spot); if (p) { sel = p.id; openPanel('person', p.id); } }
  else if (a.dataset.ev) { openPanel('chron', +a.dataset.ev); }
  else if (a.dataset.follow) { const id = +a.dataset.follow; cam.follow = !(cam.follow && sel === id); sel = id; if (cam.follow) { cam.z = Math.max(cam.z, 3); } renderPanel(false); if (innerWidth < 720 && cam.follow) closePanel(); }
  else if (a.dataset.goto) { if (doc.on) setDoc(false); const p = P.byId(+a.dataset.goto); if (p) { sel = p.id; centerOn(p.x, p.y); cam.z = Math.max(cam.z, 3); clampCam(); if (innerWidth < 720) closePanel(); } }
  else if (a.dataset.chron) { panelArg = a.dataset.chron; renderPanel(true); }
  else if (a.dataset.teller) { P.W.teller = a.dataset.teller; renderPanel(false); }
  else if (a.dataset.branch !== undefined) branchSlot(+a.dataset.branch);
  else if (a.dataset.delslot !== undefined) { const s = slots(); const [x] = s.splice(+a.dataset.delslot, 1); if (x) store.del(x.key); store.set('pandora.slots', JSON.stringify(s)); renderPanel(false); }
  else if (a.id === 'save-slot') saveSlot();
  else if (a.id === 'export-world') exportWorld();
  else if (a.id === 'replay-btn') replay();
  else if (a.dataset.wmap !== undefined) { MINI.wmap = +a.dataset.wmap; worldMap(MINI.wmap); }
  else if (a.id === 'card-btn') sceneCard();
  else if (a.id === 'book-btn') historyBook();
  else if (a.id === 'link-btn') copyLink();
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
  if (e.key === 'd' || e.key === 'D') setDoc(!doc.on);
});
addEventListener('resize', () => { resize(); clampCam(); });
// only a world that was actually started is saved; the quiet world behind the title screen must never overwrite the player's save
document.addEventListener('visibilitychange', () => { if (document.hidden && running) autosave(); });

// ---------- title screen ----------
function start(mode) {
  const teller = document.querySelector('#title [data-tel].on')?.dataset.tel || 'classic';
  if (mode === 'continue') { try { P.load(unpack(store.get('pandora.auto'))); afterLoad(); } catch { newWorld(Math.floor(Math.random() * 99999), teller); } }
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
idbReady.then(() => { if (store.get('pandora.auto')) { $('#t-continue').hidden = false; $('#t-continue').addEventListener('click', () => start('continue')); } });
document.querySelectorAll('#title [data-tel]').forEach(b => b.addEventListener('click', () => { document.querySelectorAll('#title [data-tel]').forEach(x => x.classList.toggle('on', x === b)); }));
$('#t-seed').value = Math.floor(Math.random() * 99999);
{ const m = location.hash.match(/seed=(\d+)/), t = location.hash.match(/tel=(\w+)/);
  if (m) $('#t-seed').value = m[1];
  if (t) document.querySelectorAll('#title [data-tel]').forEach(b => b.classList.toggle('on', b.dataset.tel === t[1])); }

resize();
// a quiet world turns behind the title screen
P.create(Math.floor(Math.random() * 99999), 'classic'); rebuildTerrain(); cam.z = innerWidth < 720 ? 2 : 3;
{ const v = P.W.vils[0]; centerOn(v.x, v.y); }
running = false;
const idle = () => { if (!running && P.W) { for (let i = 0; i < 2; i++) P.tick(); P.ephemeral.feed.length = 0; } if (!running) setTimeout(idle, 60); };
idle();
requestAnimationFrame(frame);
})();
