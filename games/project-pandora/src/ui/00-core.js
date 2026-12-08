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
const isWorld = (k) => k === 'pandora.auto' || k.startsWith('pandora.slot.') || k.startsWith('pandora.bak.') || k.startsWith('pandora.br.');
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
// when a world cannot be written, say so (once in a while), so nobody finds out the hard way
let troubleAt = -1e9;
function saveTrouble(k) {
  saveTrouble.n = (saveTrouble.n || 0) + 1;
  if (performance.now() - troubleAt < 300000) return; troubleAt = performance.now();
  setTimeout(() => typeof toast === 'function' && toast('⚠ 세계를 저장하지 못했습니다. 저장 공간이 모자라거나 브라우저(개인 정보 보호 모드 등)가 막고 있을 수 있습니다. 설정 창의 \'세계 내보내기\'로 파일을 받아 두세요.'), 0);
}
const store = {
  get(k) { if (isWorld(k) && idb.mem.has(k)) return idb.mem.get(k); try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) {
    if (isWorld(k) && idb.db) {
      idb.mem.set(k, v);
      try { const tx = idb.db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.onerror = tx.onabort = () => saveTrouble(k); return true; } catch { }
    }
    try { localStorage.setItem(k, v); return true; } catch { if (isWorld(k)) saveTrouble(k); return false; }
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
