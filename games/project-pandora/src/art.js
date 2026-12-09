/* ============================================================
 * PROJECT PANDORA — pixel art, drawn in code (no image files)
 * 16x16 tiles that change with the seasons, and old-RPG style people:
 * hair styles, job outfits, 4-direction walk cycles, tools and outlines.
 * ============================================================ */
const Art = (() => {
'use strict';
const S = 16;
const OUT = '#1b1424';
const hash = (n) => { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); return (n ^ (n >>> 15)) >>> 0; };
const shade = (hex, f) => {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  if (f < 0) { r *= 1 + f; g *= 1 + f; b *= 1 + f; } else { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
  return '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
};
function canvas(w, h) {
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  return c;
}

// ---------------- terrain ----------------
const GRASS = [['#74c24c', '#5ea83e', '#92d862'], ['#5aa83c', '#4a8f32', '#79c24f'], ['#b2a44a', '#958a38', '#cdbd5e'], ['#e9eff6', '#cfd9e6', '#ffffff']];
const LEAF = [['#3f9442', '#2c6e30', '#62b552'], ['#2f7a32', '#225c26', '#4a9a40'], ['#c4622c', '#93441e', '#e8913e'], ['#2a5e36', '#1d4627', '#e9eff6']];
function px(g, x, y, c, w = 1, h = 1) { g.fillStyle = c; g.fillRect(x, y, w, h); }
function grassBase(g, ox, oy, s, h) {
  const [b, d, l] = GRASS[s];
  px(g, ox, oy, b, S, S);
  for (let k = 0; k < 7; k++) { const r = hash(h + k * 977); px(g, ox + (r % 16), oy + ((r >> 4) % 16), k < 4 ? d : l); }
  if (s === 1 || s === 0) for (let k = 0; k < 3; k++) { const r = hash(h + k * 31 + 5); const x = ox + (r % 14) + 1, y = oy + ((r >> 5) % 13) + 2; px(g, x, y, d); px(g, x, y - 1, d); }
  if (s === 0 && h % 5 === 0) { const r = hash(h + 3); px(g, ox + (r % 14) + 1, oy + ((r >> 6) % 14) + 1, (r & 1) ? '#f4d03f' : '#f28fb5'); }
}
function tree(g, ox, oy, s, h, small) {
  const [b, d, l] = LEAF[s], r = small ? 4 : 5, cx = ox + 8, cy = oy + (small ? 8 : 7);
  px(g, ox + 7, oy + 11, '#6a4a2a', 2, 4); px(g, ox + 8, oy + 11, '#4e3520', 1, 4);
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const dd = x * x + y * y; if (dd > r * r + 1) continue;
    let c = b; if (x + y > r * .6) c = d; else if (x + y < -r * .7) c = l;
    if (s === 3 && y < -r * .3 && dd < r * r) c = '#eef3f8';
    px(g, cx + x, cy + y, c);
  }
  px(g, cx - r, cy, OUT); px(g, cx + r, cy, OUT); px(g, cx, cy - r - 1 + (small ? 1 : 0), shade(d, -.3));
  if (s === 2 && h % 3 === 0) px(g, ox + (h % 12) + 2, oy + 14, '#d97a2e');
}
function drawBase(g, W, P, i) {
  const s = P.seasonOf(P.day()), x = (i % P.MAP_W), y = (i / P.MAP_W) | 0, ox = x * S, oy = y * S, h = hash(i * 7 + 13), t = W.tile[i], T = P.T;
  if (t === T.DEEP || t === T.WATER) {
    const deep = t === T.DEEP; px(g, ox, oy, deep ? '#2b5aa6' : '#3d7fd2', S, S);
    for (let k = 0; k < 3; k++) { const r = hash(h + k * 51); px(g, ox + (r % 12), oy + ((r >> 4) % 15), deep ? '#3a6cbc' : '#68a2ea', 3, 1); }
    if (s === 3 && !deep && h % 3 === 0) px(g, ox + 2, oy + 3, '#b9d6f2', 6, 3);
    if (deep) {   // soften the step from shallows to deep water with a dithered band, so lakes are not made of squares
      const sh = (dx, dy) => { const nx = x + dx, ny = y + dy; return nx >= 0 && ny >= 0 && nx < P.MAP_W && ny < P.MAP_H && W.tile[ny * P.MAP_W + nx] === T.WATER; };
      const mid = '#3470c0';
      for (let a = 0; a < S; a++) for (let b = 0; b < 4; b++) {
        if ((a + b) % 2) continue; const c = b < 2 ? mid : (a + b) % 4 ? null : mid; if (!c) continue;
        if (sh(0, -1)) px(g, ox + a, oy + b, c); if (sh(0, 1)) px(g, ox + a, oy + S - 1 - b, c);
        if (sh(-1, 0)) px(g, ox + b, oy + a, c); if (sh(1, 0)) px(g, ox + S - 1 - b, oy + a, c);
      }
    } else {
      const dp = (dx, dy) => { const nx = x + dx, ny = y + dy; return nx >= 0 && ny >= 0 && nx < P.MAP_W && ny < P.MAP_H && W.tile[ny * P.MAP_W + nx] === T.DEEP; };
      for (let a = 0; a < S; a++) for (let b = 0; b < 3; b++) { if ((a + b) % 2 || b === 2 && a % 4) continue;
        if (dp(0, -1)) px(g, ox + a, oy + b, '#3470c0'); if (dp(0, 1)) px(g, ox + a, oy + S - 1 - b, '#3470c0'); if (dp(-1, 0)) px(g, ox + b, oy + a, '#3470c0'); if (dp(1, 0)) px(g, ox + S - 1 - b, oy + a, '#3470c0'); }
    }
    // foam along the shore
    const land = (dx, dy) => { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= P.MAP_W || ny >= P.MAP_H) return false; const tt = W.tile[ny * P.MAP_W + nx]; return tt !== T.WATER && tt !== T.DEEP; };
    if (!deep) {
      if (land(0, -1)) px(g, ox, oy, '#d6ecff', S, 1); if (land(0, 1)) px(g, ox, oy + 15, '#d6ecff', S, 1);
      if (land(-1, 0)) px(g, ox, oy, '#d6ecff', 1, S); if (land(1, 0)) px(g, ox + 15, oy, '#d6ecff', 1, S);
    }
    return;
  }
  if (t === T.SWAMP) {
    const base = s === 3 ? '#9aa6a0' : s === 2 ? '#6a6a3a' : '#4e6a3a';
    px(g, ox, oy, base, S, S);
    for (let k = 0; k < 3; k++) { const r = hash(h + k * 71); px(g, ox + (r % 11), oy + ((r >> 4) % 13), s === 3 ? '#c8d8e4' : '#3a5a5a', 5, 2); px(g, ox + (r % 11) + 1, oy + ((r >> 4) % 13), s === 3 ? '#e8f0f6' : '#5a8a8a', 3, 1); }
    for (let k = 0; k < 4; k++) { const r = hash(h + k * 13 + 7); const x = ox + (r % 14) + 1, y = oy + ((r >> 5) % 10) + 4; px(g, x, y - 3, s === 2 ? '#8a7a3a' : '#5a7a32', 1, 3); if (k % 2) px(g, x, y - 4, '#6a4a2a'); }
    return;
  }
  if (t === T.DESERT) {
    px(g, ox, oy, s === 3 ? '#e2cfa0' : '#e9c67c', S, S);
    for (let k = 0; k < 3; k++) { const yy = oy + 3 + k * 5 + (h >> (k * 3)) % 2; for (let xx = 0; xx < 16; xx++) px(g, ox + xx, yy + Math.round(Math.sin((xx + h % 7) / 2.5)), '#d2a85e'); }
    for (let k = 0; k < 4; k++) { const r = hash(h + k * 29); px(g, ox + (r % 16), oy + ((r >> 4) % 16), '#f6e2ae'); }
    if (h % 11 === 0) { px(g, ox + 7, oy + 4, '#4f8a3a', 2, 10); px(g, ox + 8, oy + 4, '#6aa84a', 1, 9); px(g, ox + 4, oy + 7, '#4f8a3a', 2, 1); px(g, ox + 4, oy + 5, '#4f8a3a', 1, 3); px(g, ox + 10, oy + 8, '#4f8a3a', 2, 1); px(g, ox + 11, oy + 6, '#4f8a3a', 1, 3); px(g, ox + 6, oy + 14, '#b08a50', 4, 1); }
    else if (h % 13 === 0) { px(g, ox + 4, oy + 10, '#b8a888', 5, 3); px(g, ox + 5, oy + 9, '#d8cba8', 3, 1); }
    return;
  }
  if (t === T.SNOW) {
    px(g, ox, oy, '#eef3f8', S, S);
    for (let k = 0; k < 6; k++) { const r = hash(h + k * 37); px(g, ox + (r % 15), oy + ((r >> 4) % 16), '#d2deea', 2, 1); }
    for (let k = 0; k < 3; k++) { const r = hash(h + k * 61 + 9); px(g, ox + (r % 16), oy + ((r >> 4) % 16), '#ffffff'); }
    if (s === 1 && h % 4 === 0) { const r = hash(h + 5); px(g, ox + (r % 12) + 2, oy + ((r >> 4) % 10) + 3, '#8aa070', 2, 1); }
    if (h % 9 === 0) { px(g, ox + 9, oy + 10, '#8a8a96', 4, 3); px(g, ox + 9, oy + 9, '#f4f8fc', 4, 1); }
    return;
  }
  if (t === T.VOLCANO) {
    px(g, ox, oy, '#3a2e30', S, S);
    for (let yy = 0; yy < 14; yy++) { const w = Math.round(yy * .55) + 1; px(g, ox + 8 - w, oy + 1 + yy, '#5a4a48', w, 1); px(g, ox + 8, oy + 1 + yy, '#2a2024', w, 1); }
    px(g, ox + 6, oy + 1, '#e8542e', 4, 2); px(g, ox + 7, oy + 1, '#ffd86a', 2, 1);
    px(g, ox + 7, oy + 3, '#e8542e', 1, 4); px(g, ox + 9, oy + 3, '#c43a22', 1, 6); px(g, ox + 6, oy + 6, '#c43a22', 1, 3);
    return;
  }
  if (t === T.JUNGLE) {
    px(g, ox, oy, '#2f6a2a', S, S);
    for (let k = 0; k < 6; k++) { const r = hash(h + k * 23); px(g, ox + (r % 16), oy + ((r >> 4) % 16), '#3e8a34'); }
    px(g, ox + 7, oy + 11, '#5a3a20', 2, 5);
    const cols = ['#1f5a24', '#2f7a30', '#4aa040'];
    for (const [cx, cy, r] of [[5, 6, 4], [11, 6, 4], [8, 3, 4], [8, 8, 4]]) for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) {
      if (xx * xx + yy * yy > r * r) continue; px(g, ox + cx + xx, oy + cy + yy, xx + yy > 1 ? cols[0] : xx + yy < -3 ? cols[2] : cols[1]);
    }
    px(g, ox + 3, oy + 9, '#3a7a2a', 1, 5); px(g, ox + 13, oy + 8, '#3a7a2a', 1, 4);
    if (h % 5 === 0) px(g, ox + 10, oy + 5, '#f0a040', 2, 2);
    return;
  }
  if (t === T.SAND) { px(g, ox, oy, s === 3 ? '#e4e2d6' : '#e8d495', S, S); for (let k = 0; k < 6; k++) { const r = hash(h + k * 13); px(g, ox + (r % 16), oy + ((r >> 4) % 16), k < 3 ? '#cfb874' : '#f6e8b4'); } }
  else if (t === T.MOUNTAIN) {
    px(g, ox, oy, s === 3 ? '#c9d2de' : '#6f6f7c', S, S);
    for (let yy = 0; yy < 14; yy++) { const w = Math.round(yy * .55) + 1; px(g, ox + 8 - w, oy + 1 + yy, '#9a9aa8', w, 1); px(g, ox + 8, oy + 1 + yy, '#5a5a68', w, 1); }
    px(g, ox + 6, oy + 1, '#f2f6fa', 4, 3); px(g, ox + 7, oy + 4, '#f2f6fa', 2, 1);
    if (W.caves && W.caves.some(c => c.mx === x && c.my === y)) { px(g, ox + 5, oy + 9, '#1b1424', 6, 6); px(g, ox + 6, oy + 8, '#1b1424', 4, 1); px(g, ox + 4, oy + 14, '#5a5a68', 8, 2); }
  } else {
    grassBase(g, ox, oy, s, h);
    if (t === T.MEADOW) {
      const FL = [['#f4d03f', '#f28fb5', '#ffffff', '#b58af0'], ['#ff7a5a', '#f4d03f', '#ffffff', '#6ab0f0'], ['#e8913e', '#c4622c', '#f4d03f', '#e8913e'], ['#ffffff', '#e9eff6', '#ffffff', '#cfd9e6']][s];
      const n = s === 3 ? 3 : s === 2 ? 4 : 9;
      for (let k = 0; k < n; k++) { const r = hash(h + k * 47 + 1), x = ox + 1 + (r % 14), y = oy + 1 + ((r >> 4) % 14); px(g, x, y, FL[k % 4]); if (s < 2) { px(g, x, y + 1, '#4a8f32'); if (k % 3 === 0) { px(g, x - 1, y, FL[k % 4]); px(g, x + 1, y, FL[k % 4]); px(g, x, y - 1, FL[k % 4]); px(g, x, y, '#ffe36a'); } } }
    }
    if (t === T.FOREST) tree(g, ox, oy, s, h, W.wood[i] <= 2);
    if (t === T.HILL) {
      const rc = s === 3 ? '#b8c2cc' : '#8c8a84';
      px(g, ox + 2, oy + 8, rc, 6, 5); px(g, ox + 3, oy + 7, rc, 4, 1); px(g, ox + 3, oy + 8, shade(rc, .3), 2, 1); px(g, ox + 7, oy + 9, shade(rc, -.35), 1, 4);
      px(g, ox + 9, oy + 4, rc, 5, 4); px(g, ox + 10, oy + 3, rc, 3, 1); px(g, ox + 10, oy + 4, shade(rc, .3), 2, 1); px(g, ox + 13, oy + 5, shade(rc, -.35), 1, 3);
      if (W.ore && W.ore[i]) { px(g, ox + 4, oy + 10, '#d8743a', 2, 1); px(g, ox + 11, oy + 6, '#e8945a', 1, 1); px(g, ox + 3, oy + 11, '#b85a2a', 1, 1); }
    }
    if (W.stump[i] > 0 && t === T.GRASS) { px(g, ox + 6, oy + 9, '#7a5634', 4, 3); px(g, ox + 7, oy + 9, '#b08850', 2, 1); }
    const f = W.farm[i];
    if (f) {
      px(g, ox + 1, oy + 1, s === 3 ? '#9a8878' : '#7a5434', 14, 14);
      for (let r = 0; r < 4; r++) px(g, ox + 1, oy + 2 + r * 4, '#5e3f24', 14, 1);
      if (f.st === 'sown') { const gh = Math.min(3, Math.floor(f.g / 30) + 1); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) px(g, ox + 2 + c * 4, oy + 2 + r * 4 - gh + 1, '#5fbf3a', 1, gh); }
      if (f.st === 'ripe') for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { px(g, ox + 2 + c * 4, oy + r * 4, '#e3b746', 1, 3); px(g, ox + 2 + c * 4, oy + r * 4, '#f6d777'); }
      if (s === 3) for (let k = 0; k < 5; k++) { const r = hash(h + k); px(g, ox + 1 + (r % 14), oy + 1 + ((r >> 4) % 14), '#eef3f8'); }
    }
    if (W.bush[i]) {
      const bc = s === 3 ? '#6a5a4a' : s === 2 ? '#8a7a32' : '#3a8a3a';
      for (let yy = -3; yy <= 3; yy++) for (let xx = -4; xx <= 4; xx++) if (xx * xx / 16 + yy * yy / 9 <= 1) px(g, ox + 8 + xx, oy + 10 + yy, (xx + yy > 1) ? shade(bc, -.3) : bc);
      const spots = [[6, 9], [10, 8], [8, 11], [11, 11]];
      for (let k = 0; k < Math.min(4, W.berry[i]); k++) { px(g, ox + spots[k][0], oy + spots[k][1], '#e23b52'); }
    }
  }
}
function buildTerrain(cache, W, P) {
  const g = cache.getContext('2d');
  for (let i = 0; i < W.tile.length; i++) drawTile(g, W, P, i);
}

// ---------------- people ----------------
const OUTFIT = {
  gather: { top: '#8a6a42', pants: '#4a3a2a' }, chop: { top: '#b23a34', pants: '#2f3a52', plaid: true }, farm: { top: '#6a9a3e', pants: '#6a5030', hat: 'straw' },
  build: { top: '#d08a3a', pants: '#394a5e', apron: true, band: true }, explore: { top: '#3f7a5a', pants: '#5a4a32', hood: true },
  hunt: { top: '#7a5a3a', pants: '#4a3a2a', fur: true, band: true }, trade: { top: '#2e7a8a', pants: '#3a3a4a', pack: true, hat: 'cap' },
  lead: { top: '#6a42a0', pants: '#3a2a52', robe: true, crown: true }, elder: { top: '#77778a', pants: '#4a4a5a', robe: true, cane: true }, child: { top: '#e07a7a', pants: '#5a5a7a' }
};
const CHILD_TINT = ['#e07a7a', '#7ab0e0', '#e0c87a', '#9ad07a', '#c89ae0', '#7ad0c8'];
const cache = new Map();
function personSprite(p, P, frame, tool) {
  const age = P.ageOf(p), kind = age < 14 ? 'child' : age >= 62 ? 'elder' : 'adult';
  const job = kind === 'child' ? 'child' : kind === 'elder' ? 'elder' : (p.job || 'gather');
  const sick = p.sick > 0, dir = p.dir, grey = kind === 'adult' ? Math.max(0, Math.min(3, Math.floor((age - 42) / 6))) : 0, scar = Math.min(2, p.scars || 0);
  const key = [p.look.skin, p.look.hair, p.look.style, p.look.tint, p.sex, kind, job, dir, frame, tool, sick, grey, scar].join('|');
  if (cache.has(key)) return cache.get(key);
  const grid = Array.from({ length: 16 }, () => new Array(16).fill(null));
  const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < 16 && y < 16) grid[y][x] = c; };
  const rect = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, c); };
  const o = { ...(OUTFIT[job] || OUTFIT.gather) }; if (job === 'child') o.top = CHILD_TINT[p.look.tint % 6];
  const skin = sick ? shade(p.look.skin, .25) : p.look.skin, skinD = shade(skin, -.18);
  const mixHex = (a, b, f) => { const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16); const c = [16, 8, 0].map(sh => Math.round(((A >> sh) & 255) * (1 - f) + ((B >> sh) & 255) * f)); return '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''); };
  const hair = kind === 'elder' ? '#c9c9cf' : grey ? mixHex(p.look.hair, '#b8b8c0', grey * .28) : p.look.hair, hairD = shade(hair, -.3), hairL = grey ? '#e0e0e6' : shade(hair, .25);
  const top = o.top, topD = shade(top, -.25), topL = shade(top, .2), pants = o.pants;
  const skirt = (p.sex === 'f' && !['explore', 'build', 'chop'].includes(job) && kind !== 'child') || o.robe;
  const side = dir === 1 || dir === 2;
  // vertical layout: children are shorter, with a bigger head
  const Y = kind === 'child' ? { h0: 4, h1: 9, b0: 10, b1: 12, l0: 13, l1: 14, f: 15 } : { h0: 2, h1: 7, b0: 8, b1: 12, l0: 13, l1: 14, f: 15 };
  const walk = frame === 1 ? 1 : frame === 2 ? -1 : 0;
  // --- legs & feet ---
  const boot = '#3b2a1c';
  if (!side) {
    const L = [5, 6], Rr = [9, 10];
    const legTop = skirt ? Y.l1 : Y.l0;
    for (const [xs, up] of [[L, walk === -1], [Rr, walk === 1]]) {
      rect(xs[0], legTop, xs[1], Y.l1 - (up ? 1 : 0), pants); rect(xs[0], Y.f - (up ? 1 : 0), xs[1], Y.f - (up ? 1 : 0), boot);
    }
  } else {
    const legTop = skirt ? Y.l1 : Y.l0;
    if (walk === 0) { rect(7, legTop, 9, Y.l1, pants); rect(7, Y.f, 9, Y.f, boot); }
    else { rect(5, legTop, 6, Y.l1, shade(pants, -.15)); rect(5, Y.f, 6, Y.f, boot); rect(9, legTop, 10, Y.l1, pants); rect(9, Y.f, 10, Y.f, boot); }
  }
  // --- body ---
  const bx0 = side ? 5 : 4, bx1 = side ? 10 : 11;
  rect(bx0, Y.b0, bx1, Y.b1 + (skirt ? 1 : 0), top);
  for (let y = Y.b0; y <= Y.b1 + (skirt ? 1 : 0); y++) { set(bx1, y, topD); set(bx0 + (side ? 0 : 1), y, topL); }
  if (o.plaid) for (let x = bx0; x <= bx1; x++) { set(x, Y.b0 + 1, topD); if (Y.b0 + 3 <= Y.b1) set(x, Y.b0 + 3, topD); }
  if (o.apron && dir !== 3) rect(side ? 7 : 6, Y.b0 + 1, side ? 8 : 9, Y.b1, '#ecdcb8');
  if (o.robe) { for (let x = bx0; x <= bx1; x++) set(x, Y.b1 + 1, shade(top, -.35)); if (!side) { set(7, Y.b0, '#f0c040'); set(8, Y.b0, '#f0c040'); } }
  if (!skirt || o.robe) rect(bx0, Y.b1 - 1, bx1, Y.b1 - 1, o.robe ? '#f0c040' : '#4a3020');
  if (!o.robe && skirt) rect(bx0, Y.b1 - 1, bx1, Y.b1 - 1, shade(top, -.4));
  if (!side) set(7, Y.b0, skin), set(8, Y.b0, skin);                       // neck
  // --- arms ---
  if (!side) {
    const lh = walk === 1 ? -1 : 0, rh = walk === -1 ? -1 : 0;
    rect(3, Y.b0, 3, Y.b1 - 2 + lh, topD); set(3, Y.b1 - 1 + lh, skin);
    rect(12, Y.b0, 12, Y.b1 - 2 + rh, topD); set(12, Y.b1 - 1 + rh, skin);
  } else {
    const ax = walk === 1 ? 6 : walk === -1 ? 9 : 7;
    rect(ax, Y.b0 + 1, ax + 1, Y.b1 - 2, topD); set(ax, Y.b1 - 1, skin); set(ax + 1, Y.b1 - 1, skin);
  }
  // --- head ---
  const h0 = Y.h0, h1 = Y.h1;
  rect(5, h0, 10, h1, skin); rect(4, h0 + 2, 11, h1 - 1, skin);
  for (let y = h0 + 1; y <= h1; y++) set(side ? (dir === 1 ? 10 : 5) : 11, y, skinD);
  // hair
  const style = kind === 'elder' && p.sex === 'm' ? 'bald' : p.look.style;
  if (dir === 3) {
    rect(4, h0, 11, h1, hair); rect(5, h0 - 1, 10, h0 - 1, hair); for (let y = h0; y <= h1; y++) set(11, y, hairD); set(6, h0, hairL);
    if (style === 'long' || style === 'braid') rect(5, h1 + 1, 10, h1 + 3, hair);
    if (style === 'pony') rect(7, h1 + 1, 8, h1 + 3, hairD);
  } else if (side) {
    const back = dir === 1 ? [8, 11] : [4, 7], face = dir === 1 ? 6 : 9;
    rect(5, h0 - 1, 10, h0, hair); rect(back[0], h0 + 1, back[1], h0 + 3, hair); rect(4, h0, 11, h0 + 1, hair);
    if (style === 'long' || style === 'bob' || style === 'braid') rect(back[0], h0 + 1, back[1], h1 + (style === 'bob' ? 0 : 2), hair);
    if (style === 'pony') rect(dir === 1 ? 11 : 3, h0 + 2, dir === 1 ? 12 : 4, h0 + 5, hairD);
    if (style === 'spiky') { set(6, h0 - 2, hair); set(9, h0 - 2, hair); }
    if (style === 'bald') { rect(4, h0, 11, h0 + 1, skin); rect(back[0], h0 + 2, back[1], h0 + 3, hair); }
    set(face, h0 + 3, '#2a1d1d'); set(face, h0 + 2, hairD);
    set(dir === 1 ? 4 : 11, h0 + 4, skinD);                                  // nose
    if (p.sex === 'f' || kind === 'child') set(face + (dir === 1 ? 1 : -1), h0 + 4, '#f2a6a0');
  } else {
    rect(5, h0 - 1, 10, h0 - 1, hair); rect(4, h0, 11, h0, hair); set(4, h0 + 1, hair); set(11, h0 + 1, hair);
    if (style === 'short' || style === 'spiky' || style === 'messy' || style === 'pony') { rect(5, h0 + 1, 6, h0 + 1, hair); rect(9, h0 + 1, 10, h0 + 1, hair); }
    if (style === 'messy') { set(7, h0 + 1, hair); set(4, h0 + 2, hair); }
    if (style === 'spiky') { set(5, h0 - 2, hair); set(8, h0 - 2, hair); set(10, h0 - 2, hair); }
    if (style === 'bob' || style === 'long' || style === 'braid') { rect(5, h0 + 1, 10, h0 + 1, hair); rect(4, h0 + 1, 4, h1 + (style === 'bob' ? 0 : 3), hair); rect(11, h0 + 1, 11, h1 + (style === 'bob' ? 0 : style === 'braid' ? 4 : 3), hair); }
    if (style === 'braid') { set(12, h1 + 2, hairD); set(12, h1 + 3, hair); }
    if (style === 'pony') { set(11, h0 + 2, hairD); set(12, h0 + 3, hairD); }
    if (style === 'bald') { rect(5, h0 - 1, 10, h0 - 1, skin); rect(4, h0, 11, h0, skin); set(4, h0 + 1, hair); set(11, h0 + 1, hair); set(4, h0 + 2, hair); set(11, h0 + 2, hair); }
    set(6, h0 - 1, hairL); set(7, h0 - 1, hairL);
    const ey = h0 + 3; set(6, ey, '#2a1d1d'); set(9, ey, '#2a1d1d'); set(6, ey - 1, hairD === skin ? skinD : shade(skin, -.12)); set(9, ey - 1, shade(skin, -.12));
    if (p.sex === 'f' || kind === 'child') { set(5, ey + 1, '#f2a6a0'); set(10, ey + 1, '#f2a6a0'); }
    if (kind === 'elder' && p.sex === 'm') { rect(6, ey + 2, 9, h1 + 1, '#e4e4ea'); }   // beard
    if (scar) { set(10, ey - 1, '#a0504a'); set(9, ey + 1, '#a0504a'); if (scar > 1) set(5, ey + 2, '#a0504a'); }
  }
  // headwear
  if (o.hat === 'straw') { const c = '#e2c46a'; rect(3, h0, 12, h0, c); rect(5, h0 - 2, 10, h0 - 1, c); rect(5, h0 - 1, 10, h0 - 1, '#b8923a'); }
  if (o.hood) { const c = top, cd = topD; rect(4, h0 - 1, 11, h0, c); set(4, h0 + 1, c); set(11, h0 + 1, c); set(4, h0 + 2, cd); set(11, h0 + 2, cd); if (dir === 3) rect(4, h0 - 1, 11, h1 + 2, c); if (side) rect(dir === 1 ? 8 : 4, h0 + 1, dir === 1 ? 11 : 7, h1, c); }
  if (o.crown) { rect(5, h0 - 1, 10, h0 - 1, '#f0c040'); set(5, h0 - 2, '#f0c040'); set(10, h0 - 2, '#f0c040'); set(7, h0 - 2, '#f0c040'); set(8, h0 - 2, '#f0c040'); if (dir !== 3) set(7, h0 - 1, '#e23b52'); }
  if (o.band && dir !== 3) rect(4, h0 + 1, 11, h0 + 1, job === 'hunt' ? '#3a6a3a' : '#c84a3a');
  if (o.hat === 'cap') { rect(4, h0 - 1, 11, h0, '#c8863a'); set(dir === 1 ? 3 : 12, h0, '#c8863a'); }
  if (o.fur) { rect(bx0, Y.b0, bx1, Y.b0, '#d8c8a8'); set(bx0, Y.b0 + 1, '#d8c8a8'); set(bx1, Y.b0 + 1, '#d8c8a8'); }
  if (o.pack && dir !== 0) { rect(side ? (dir === 1 ? 10 : 3) : 5, Y.b0, side ? (dir === 1 ? 12 : 5) : 10, Y.b0 + 3, '#8a6034'); }
  // outline
  const filled = grid.map(r => r.map(c => !!c));
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    if (filled[y][x]) continue;
    if ((y > 0 && filled[y - 1][x]) || (y < 15 && filled[y + 1][x]) || (x > 0 && filled[y][x - 1]) || (x < 15 && filled[y][x + 1])) grid[y][x] = OUT;
  }
  // tools (drawn over the outline, with their own dark edge)
  const T = (pts) => { for (const [x, y, c] of pts) set(x, y, c); };
  const wood = '#8a5a30', metal = '#c8d0d8', hand = side ? [dir === 1 ? 5 : 10, Y.b1 - 1] : [12, Y.b1 - 1 - (walk === -1 ? 1 : 0)];
  const [hx, hy] = hand, up = frame === 1;
  if (tool === 'axe') T(up ? [[hx, hy - 1, wood], [hx + (dir === 1 ? -1 : 1), hy - 2, wood], [hx + (dir === 1 ? -2 : 2), hy - 3, wood], [hx + (dir === 1 ? -2 : 2), hy - 4, metal], [hx + (dir === 1 ? -3 : 3), hy - 4, metal], [hx + (dir === 1 ? -3 : 3), hy - 3, metal]] : [[hx, hy + 1, wood], [hx + (dir === 1 ? -1 : 1), hy + 1, wood], [hx + (dir === 1 ? -2 : 2), hy + 1, metal], [hx + (dir === 1 ? -2 : 2), hy, metal], [hx + (dir === 1 ? -2 : 2), hy + 2, metal]]);
  if (tool === 'hoe') T([[hx, hy - (up ? 2 : 0), wood], [hx, hy - (up ? 3 : 1), wood], [hx, hy - (up ? 4 : 2), wood], [hx + (dir === 1 ? -1 : 1), hy - (up ? 4 : 2), metal], [hx + (dir === 1 ? -1 : 1), hy - (up ? 3 : 1), metal]]);
  if (tool === 'hammer') T([[hx, hy - (up ? 1 : 0), wood], [hx, hy - (up ? 2 : 1), wood], [hx - 1, hy - (up ? 3 : 2), '#7a7a86'], [hx, hy - (up ? 3 : 2), '#7a7a86'], [hx + 1, hy - (up ? 3 : 2), '#7a7a86']]);
  if (tool === 'rod') { const d = dir === 1 ? -1 : 1; T([[hx, hy, wood], [hx + d, hy - 1, wood], [hx + 2 * d, hy - 2, wood], [hx + 3 * d, hy - 3, wood], [hx + 3 * d, hy - 2, '#e8e8f0'], [hx + 3 * d, hy - 1, '#e8e8f0']]); }
  if (tool === 'basket') T([[hx - 1, hy, '#b0804a'], [hx, hy, '#c8965a'], [hx + 1, hy, '#b0804a'], [hx - 1, hy + 1, '#8a6034'], [hx, hy + 1, '#b0804a'], [hx + 1, hy + 1, '#8a6034'], [hx, hy - 1, '#e23b52']]);
  if (tool === 'spear') { const d = dir === 1 ? -1 : 1; T([[hx, hy + 1, wood], [hx, hy, wood], [hx, hy - 1, wood], [hx, hy - 2, wood], [hx, hy - 3, wood], [hx, hy - 4, metal], [hx, hy - 5, metal]]); }
  if (tool === 'wood') T([[hx - 1, hy, '#8a5a30'], [hx, hy, '#a8743a'], [hx + 1, hy, '#8a5a30'], [hx - 1, hy - 1, '#a8743a'], [hx, hy - 1, '#8a5a30'], [hx + 1, hy - 1, '#a8743a']]);
  if (o.cane && kind === 'elder' && dir !== 3) { const cx = side ? (dir === 1 ? 4 : 11) : 13; for (let y = Y.b0 + 2; y <= 15; y++) set(cx, y, '#7a5030'); set(cx, Y.b0 + 1, '#5a3a20'); }
  const c = canvas(16, 16), g = c.getContext('2d');
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (grid[y][x]) { g.fillStyle = grid[y][x]; g.fillRect(x, y, 1, 1); }
  if (cache.size > 3000) cache.clear();
  cache.set(key, c);
  return c;
}

// ---------------- buildings ----------------
function building(g, b, x, y, t, color, lit, age = 0) {
  const P = (dx, dy, c, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x + dx, y + dy, w, h); };
  if (b.type === 'grave') {
    P(5, 6, '#8a8a96', 6, 8); P(6, 5, '#8a8a96', 4, 1); P(6, 6, '#b0b0bc', 2, 6); P(10, 7, '#5a5a68', 1, 7);
    P(7, 8, '#5a5a68', 2, 1); P(7, 10, '#5a5a68', 2, 1); P(4, 14, OUT, 8, 1); P(3, 13, '#5a7a3a', 2, 1); P(11, 13, '#5a7a3a', 2, 1);
    if (b.flower) { P(4, 12, '#f28fb5'); P(12, 12, '#f4d03f'); }
    return;
  }
  if (b.type === 'shrine') {
    P(3, 9, '#7a5a3a', 10, 6); P(4, 10, '#5a3a20', 2, 5); P(10, 10, '#5a3a20', 2, 5);
    for (let r = 0; r < 5; r++) P(2 + (4 - r), 4 + r, color, 12 - 2 * (4 - r), 1); P(1, 8, shade(color, -.4), 14, 1); P(0, 3, shade(color, -.2), 3, 1); P(13, 3, shade(color, -.2), 3, 1);
    P(7, 11, lit ? '#ffd86a' : '#f0c040', 2, 2); P(2, 15, OUT, 12, 1);
    return;
  }
  if (b.type === 'ruin') {
    P(2, 9, '#7a6a5a', 3, 6); P(11, 7, '#7a6a5a', 3, 8); P(5, 13, '#8a7a6a', 6, 2); P(3, 8, '#9a8a7a', 1, 1); P(12, 6, '#9a8a7a', 1, 1);
    P(6, 12, '#5a7a3a', 2, 1); P(9, 11, '#5a7a3a', 1, 2); P(2, 15, OUT, 12, 1);
    return;
  }
  if (b.type === 'hut') {
    for (let r = 0; r < 10; r++) { const w = 2 + r; P(8 - w / 2, 2 + r, r % 3 === 2 ? '#a8843e' : '#cba45a', w, 1); }
    P(3, 12, '#9a7a3a', 10, 3); P(7, 11, '#3a2a1a', 3, 4); P(2, 15, OUT, 12, 1);
    if (lit) P(8, 12, '#ffcf5a', 1, 2);
  } else if (b.type === 'house') {
    P(2, 8, '#c89a64', 12, 7); P(2, 8, '#8a6034', 1, 7); P(13, 8, '#8a6034', 1, 7); P(2, 11, '#8a6034', 12, 1);
    for (let r = 0; r < 7; r++) P(1 + (6 - r), 1 + r, color, 14 - 2 * (6 - r), 1);
    P(1, 7, shade(color, -.35), 14, 1); P(7, 1, shade(color, .3), 2, 1);
    P(6, 11, '#5a3a20', 3, 4); P(10, 9, lit ? '#ffd86a' : '#3a3a4a', 2, 2); P(3, 9, lit ? '#ffd86a' : '#3a3a4a', 2, 2);
    P(1, 15, OUT, 14, 1);
    if (age > 25) { P(2, 13, '#6a7a3a', 2, 2); P(12, 12, '#6a7a3a', 1, 3); P(4, 4, shade(color, -.25), 2, 1); P(9, 3, shade(color, -.25), 1, 1); }
    if (age > 45) { P(3, 10, '#7a5a3a', 1, 1); P(11, 13, '#5a6a2a', 2, 2); }
  } else if (b.type === 'granary') {
    P(1, 7, '#9a9aa4', 14, 8); for (let k = 0; k < 4; k++) P(1 + k * 4, 10 + (k % 2), '#7a7a86', 3, 1);
    for (let r = 0; r < 7; r++) P(7 - r, r, color, 2 + 2 * r, 1); P(0, 7, shade(color, -.4), 16, 1);
    P(6, 11, '#5a3a20', 4, 4); P(11, 12, '#e3b746', 3, 3); P(12, 11, '#f6d777', 1, 1); P(0, 15, OUT, 16, 1);
  } else if (b.type === 'fire') {
    for (const [dx, dy] of [[4, 12], [6, 13], [9, 13], [11, 12], [5, 11], [10, 11]]) P(dx, dy, '#8a8a92', 2, 2);
    P(6, 12, '#5a3a20', 4, 1);
    const f = t % 3;
    P(6, 8 - f, '#e8542e', 4, 4 + f); P(7, 7 - f, '#f6a12e', 2, 5 + f); P(7, 9, '#ffe36a', 2, 3);
  }
}
function banner(g, v, x, y, t) {
  const sway = Math.round(Math.sin(t / 300 + v.id) * 1);
  g.fillStyle = '#5a3a20'; g.fillRect(x + 7, y - 6, 1, 20);
  g.fillStyle = v.color; g.fillRect(x + 8, y - 6 + sway * 0, 7, 5); g.fillStyle = shade(v.color, -.3); g.fillRect(x + 8, y - 2, 7, 1);
  g.fillStyle = '#f0c040'; g.fillRect(x + 7, y - 7, 1, 1);
}
function stock(g, v, x, y) {
  const crates = Math.min(3, Math.ceil(v.stock.wood / 15)), sacks = Math.min(4, Math.ceil(v.stock.food / 12));
  for (let k = 0; k < crates; k++) { g.fillStyle = '#9a6a3a'; g.fillRect(x + 1 + k * 4, y + 11, 4, 4); g.fillStyle = '#6a4424'; g.fillRect(x + 1 + k * 4, y + 13, 4, 1); }
  for (let k = 0; k < sacks; k++) { g.fillStyle = '#d8c08a'; g.fillRect(x + 2 + k * 3, y + 7 + (k % 2), 3, 4); g.fillStyle = '#b09860'; g.fillRect(x + 2 + k * 3, y + 7 + (k % 2), 3, 1); }
}

// ---------------- emote balloons ----------------
const ICON = {
  '♥': ['.r.r.', 'rrrrr', 'rrrrr', '.rrr.', '..r..'], '!': ['..r..', '..r..', '..r..', '.....', '..r..'],
  '…': ['.....', '.....', '.....', '.....', 'k.k.k'], 'z': ['bbbb.', '..b..', '.b...', 'bbbb.', '.....'], '💢': ['r.r.r', '.rrr.', 'rr.rr', '.rrr.', 'r.r.r'],
  'tear': ['..b..', '.bbb.', 'bbbbb', 'bbbbb', '.bbb.'], '♪': ['..kkk', '..k.k', '..k..', 'kkk..', 'kk...'], '?': ['.kkk.', 'k...k', '...k.', '..k..', '..k..'], '★': ['..r..', 'rrrrr', '.rrr.', '.r.r.', 'r...r'], '$': ['.kkk.', 'k.k..', '.kkk.', '..k.k', '.kkk.']
};
function balloon(g, e, x, y) {
  const icon = ICON[e]; if (!icon) return;
  g.fillStyle = OUT; g.fillRect(x - 1, y - 1, 9, 9); g.fillStyle = '#fff'; g.fillRect(x, y, 7, 7); g.fillRect(x + 2, y + 7, 2, 1);
  const col = { r: '#e23b52', k: '#2a2a3a', b: '#3a7ad8' };
  icon.forEach((row, yy) => [...row].forEach((c, xx) => { if (c !== '.') { g.fillStyle = col[c]; g.fillRect(x + 1 + xx, y + 1 + yy, 1, 1); } }));
}

// ---------------- animals ----------------
const AN_EXTRA = { sheep: { body: '#f2efe6', dark: '#3a3440', belly: '#d8d2c4' } };
const AN = {
  deer: { body: '#a8743a', dark: '#7a4e24', belly: '#e8d4b0' }, rabbit: { body: '#e8e4dc', dark: '#b8b0a4', belly: '#ffffff' },
  wolf: { body: '#7a7a86', dark: '#4a4a56', belly: '#b8b8c4' }, bear: { body: '#5a3a24', dark: '#3a2414', belly: '#7a5a3a' }, dog: { body: '#c8964a', dark: '#8a6430', belly: '#f0dcb0' }
};
function animalSprite(k, dir, frame) {
  const key = 'a|' + k + dir + frame; if (cache.has(key)) return cache.get(key);
  const c = canvas(16, 16), g = c.getContext('2d'), C = AN[k] || AN_EXTRA[k];
  const P = (x, y, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const flip = dir === 1;
  g.save(); if (flip) { g.translate(16, 0); g.scale(-1, 1); }
  const leg = frame ? 1 : 0;
  if (k === 'sheep') {
    const S2 = AN_EXTRA.sheep;
    P(3, 7, S2.body, 9, 6); P(4, 6, S2.body, 3, 1); P(8, 6, S2.body, 3, 1); P(2, 8, S2.body, 1, 4); P(3, 12, S2.belly, 9, 1);
    P(11, 7, S2.dark, 3, 3); P(13, 8, '#f2efe6'); P(11, 6, S2.dark, 1, 1);
    P(4, 13, S2.dark, 1, 2 - leg); P(6, 13, S2.dark, 1, 1 + leg); P(9, 13, S2.dark, 1, 2 - leg); P(11, 13, S2.dark, 1, 1 + leg);
  } else if (k === 'rabbit') {
    P(5, 10, C.body, 6, 4); P(9, 8, C.body, 3, 3); P(10, 5, C.body, 1, 3); P(11, 5, C.dark, 1, 3); P(11, 9, '#1b1424'); P(4, 11, '#fff', 1, 2); P(6, 14, C.dark, 2, 1); P(9, 14 - leg, C.dark, 2, 1);
  } else if (k === 'deer' || k === 'wolf' || k === 'dog') {
    const small = k === 'dog';
    const y0 = small ? 8 : 6;
    P(3, y0 + 2, C.body, 9, 4); P(3, y0 + 5, C.belly, 9, 1);
    P(11, y0, C.body, 3, 4); P(14, y0 + 2, C.dark, 1, 1); P(12, y0 + 1, '#1b1424');
    if (k === 'deer') { P(11, y0 - 3, C.dark, 1, 3); P(13, y0 - 3, C.dark, 1, 3); P(10, y0 - 3, C.dark); P(14, y0 - 3, C.dark); P(4, y0 + 2, '#f0e0c0'); P(6, y0 + 3, '#f0e0c0'); }
    else { P(11, y0 - 1, C.dark, 1, 1); P(13, y0 - 1, C.dark, 1, 1); P(1, y0 + 1, C.body, 2, 2); P(0, y0, C.dark); }
    const ly = y0 + 6;
    P(4, ly, C.dark, 1, 3 - leg); P(6, ly, C.dark, 1, 2 + leg); P(9, ly, C.dark, 1, 3 - leg); P(11, ly, C.dark, 1, 2 + leg);
  } else if (k === 'bear') {
    P(2, 5, C.body, 11, 7); P(3, 4, C.body, 9, 1); P(11, 3, C.body, 4, 5); P(11, 2, C.dark, 1, 1); P(14, 2, C.dark, 1, 1); P(14, 5, '#1b1424'); P(13, 4, '#1b1424');
    P(3, 12, C.dark, 2, 3 - leg); P(6, 12, C.dark, 2, 2 + leg); P(9, 12, C.dark, 2, 3 - leg); P(12, 8, C.belly, 2, 2);
  }
  g.restore();
  // outline
  const d = g.getImageData(0, 0, 16, 16).data, o = canvas(16, 16), og = o.getContext('2d');
  og.fillStyle = OUT;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { if (d[(y * 16 + x) * 4 + 3]) continue; const n = (xx, yy) => xx >= 0 && yy >= 0 && xx < 16 && yy < 16 && d[(yy * 16 + xx) * 4 + 3]; if (n(x - 1, y) || n(x + 1, y) || n(x, y - 1) || n(x, y + 1)) og.fillRect(x, y, 1, 1); }
  og.drawImage(c, 0, 0);
  cache.set(key, o); return o;
}
function sapling(g, x, y) { g.fillStyle = '#6a4a2a'; g.fillRect(x + 7, y + 9, 1, 5); g.fillStyle = '#5fbf3a'; g.fillRect(x + 5, y + 7, 2, 2); g.fillRect(x + 8, y + 6, 2, 2); g.fillRect(x + 7, y + 5, 1, 2); }

// roads where feet wore the ground, rails where a line was laid; style follows the nearest village's era
const ROAD = [
  { base: '#b79464', edge: '#9a7a4e', dot: '#cfb080' },   // stone
  { base: '#c2a274', edge: '#a08058', dot: '#dcc296' },   // ancient
  { base: '#a8a29a', edge: '#7e7870', dot: '#c6c0b6', cob: '#8a847c' }, // medieval
  { base: '#8a8690', edge: '#5e5a66', dot: '#a8a4b0', cob: '#6a6670' }, // industrial
  { base: '#5a5c64', edge: '#c8cad0', dot: '#6a6c74', line: '#e8d070' }, // modern
  { base: '#3a4258', edge: '#262c3e', dot: '#4a5470', line: '#5ae6f0' }, // future
];
function eraAt(W, P, x, y) {
  let best = null, bd = 1e9;
  for (const v of W.vils) { if (!v.alive) continue; const d = Math.abs(v.x - x) + Math.abs(v.y - y); if (d < bd) { bd = d; best = v; } }
  return best ? Math.max(0, P.ERAS.indexOf(eraOf(best, P))) : 0;
}
function drawTile(g, W, P, i) {
  drawBase(g, W, P, i);
  if (!W.road || (!W.road[i] && !W.railT[i]) || W.farm[i]) return;
  const x = i % P.MAP_W, y = (i / P.MAP_W) | 0, ox = x * S, oy = y * S, s = P.seasonOf(P.day());
  const at = (dx, dy, arr) => { const nx = x + dx, ny = y + dy; return nx >= 0 && ny >= 0 && nx < P.MAP_W && ny < P.MAP_H && arr[ny * P.MAP_W + nx]; };
  const cross = W.railT[i] && (at(-1, 0, W.road) || at(1, 0, W.road) || at(0, -1, W.road) || at(0, 1, W.road));
  if (W.railT[i] && !cross) {
    const bed = (rx, ry, rw, rh) => { px(g, ox + rx, oy + ry, '#7a746c', rw, rh); };
    bed(3, 3, 10, 10); if (at(-1, 0, W.railT)) bed(0, 3, 4, 10); if (at(1, 0, W.railT)) bed(12, 3, 4, 10); if (at(0, -1, W.railT)) bed(3, 0, 10, 4); if (at(0, 1, W.railT)) bed(3, 12, 10, 4);
    const h = hash(i * 17 + 3); for (let k = 0; k < 8; k++) { const r = hash(h + k * 13); px(g, ox + 3 + (r % 10), oy + 3 + ((r >> 4) % 10), k % 2 ? '#9a948a' : '#5e5850'); }
  }
  if (W.road[i] || cross) {
    const st = ROAD[eraAt(W, P, x, y)], conn = (dx, dy) => at(dx, dy, W.road) || (at(dx, dy, W.railT) && !W.railT[i]);
    const seg = (rx, ry, rw, rh) => { px(g, ox + rx, oy + ry, st.edge, rw, rh); px(g, ox + rx + 1, oy + ry + 1, st.base, rw - 2, rh - 2); };
    seg(3, 3, 10, 10);
    if (conn(-1, 0)) { px(g, ox, oy + 3, st.edge, 4, 10); px(g, ox, oy + 4, st.base, 5, 8); }
    if (conn(1, 0)) { px(g, ox + 12, oy + 3, st.edge, 4, 10); px(g, ox + 11, oy + 4, st.base, 5, 8); }
    if (conn(0, -1)) { px(g, ox + 3, oy, st.edge, 10, 4); px(g, ox + 4, oy, st.base, 8, 5); }
    if (conn(0, 1)) { px(g, ox + 3, oy + 12, st.edge, 10, 4); px(g, ox + 4, oy + 11, st.base, 8, 5); }
    const h = hash(i * 31 + 5);
    if (st.cob) for (let k = 0; k < 6; k++) { const r = hash(h + k * 17); px(g, ox + 4 + (r % 8), oy + 4 + ((r >> 4) % 8), st.cob, 2, 1); }
    else for (let k = 0; k < 3; k++) { const r = hash(h + k * 23); px(g, ox + 4 + (r % 8), oy + 4 + ((r >> 4) % 8), st.dot); }
    if (st.line && !W.railT[i]) { const hz = conn(-1, 0) || conn(1, 0), vt = conn(0, -1) || conn(0, 1); if (hz) for (let xx = 0; xx < 16; xx += 4) px(g, ox + xx, oy + 8, st.line, 2, 1); if (vt) for (let yy = 0; yy < 16; yy += 4) px(g, ox + 8, oy + yy, st.line, 1, 2); }
    if (s === 3 && eraAt(W, P, x, y) < 4) for (let k = 0; k < 4; k++) { const r = hash(h + k * 41); px(g, ox + 4 + (r % 8), oy + 4 + ((r >> 4) % 8), '#eef3f8'); }
  }
  if (cross) { // level crossing: warning stripes beside the track
    for (let k = 0; k < 4; k++) { px(g, ox + 1 + k * 4, oy + 1, k % 2 ? '#f4f4f4' : '#d8323a', 3, 1); px(g, ox + 1 + k * 4, oy + 14, k % 2 ? '#f4f4f4' : '#d8323a', 3, 1); }
  }
  if (W.railT[i]) {
    const modern = eraAt(W, P, x, y) >= 4, sl = modern ? '#a8a8b0' : '#6a4a30', rl = modern ? '#e0e4ec' : '#c0c4cc', rd = '#7a7e88';
    const L = at(-1, 0, W.railT), R = at(1, 0, W.railT), U = at(0, -1, W.railT), D = at(0, 1, W.railT);
    const hz = L || R || (!U && !D);
    if (hz) { const x0 = L ? 0 : 4, x1 = R ? 16 : 12; for (let xx = x0 + 1; xx < x1; xx += 3) px(g, ox + xx, oy + 4, sl, 2, 8); px(g, ox + x0, oy + 5, rl, x1 - x0, 1); px(g, ox + x0, oy + 10, rl, x1 - x0, 1); px(g, ox + x0, oy + 6, rd, x1 - x0, 1); px(g, ox + x0, oy + 11, rd, x1 - x0, 1); }
    if (U || D) { const y0 = U ? 0 : 4, y1 = D ? 16 : 12; for (let yy = y0 + 1; yy < y1; yy += 3) px(g, ox + 4, oy + yy, sl, 8, 2); px(g, ox + 5, oy + y0, rl, 1, y1 - y0); px(g, ox + 10, oy + y0, rl, 1, y1 - y0); px(g, ox + 6, oy + y0, rd, 1, y1 - y0); px(g, ox + 11, oy + y0, rd, 1, y1 - y0); }
  }
}
// top-down train cars: k=0 engine, 1..2 cars; era decides steam, electric or maglev
function trainCar(g, x, y, k, horiz, era, t) {
  if (k === 0 && era <= 3) { for (let j = 0; j < 3; j++) { const q = ((t / 700 + j / 3) % 1); g.fillStyle = `rgba(200,200,210,${.55 * (1 - q)})`; g.fillRect(Math.round(x + 8 + Math.sin(q * 5 + j) * 2 - q * 6), Math.round(y - 2 - q * 14), 3 + Math.round(q * 3), 3 + Math.round(q * 3)); } }
  const body = era >= 5 ? '#f4f8ff' : era >= 4 ? (k ? '#e8eef4' : '#d8e2ee') : (k ? '#8a5a34' : '#2a2a32');
  const trim = era >= 5 ? '#5ae6f0' : era >= 4 ? '#3a6ad0' : (k ? '#5e3a20' : '#b83a2e');
  const w = horiz ? 14 : 10, h = horiz ? 10 : 14, ox = Math.round(x + 8 - w / 2), oy = Math.round(y + 8 - h / 2);
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(ox + 1, oy + h - 1, w, 2);
  g.fillStyle = '#1a1420'; g.fillRect(ox - 1, oy - 1, w + 2, h + 2);
  g.fillStyle = body; g.fillRect(ox, oy, w, h);
  g.fillStyle = trim; if (horiz) g.fillRect(ox, oy + 4, w, 2); else g.fillRect(ox + 4, oy, 2, h);
  if (k === 0) {
    g.fillStyle = era >= 4 ? '#9ad0ff' : '#d8c27a'; if (horiz) g.fillRect(ox + 1, oy + 1, 3, 2); else g.fillRect(ox + 1, oy + 1, 2, 3);
    if (era < 4) { g.fillStyle = '#4a4a54'; g.fillRect(ox + (horiz ? 9 : 3), oy + (horiz ? 3 : 9), 3, 3);
      for (let j = 0; j < 3; j++) { const ph = ((t / 30 + j * 33) % 100) / 100; g.fillStyle = `rgba(230,230,236,${.7 * (1 - ph)})`; const r = 1 + ph * 3; g.fillRect(Math.round(ox + (horiz ? 10 : 4) - r + ph * 4), Math.round(oy + (horiz ? 4 : 10) - r - ph * 14), Math.round(r * 2), Math.round(r * 2)); } }
  } else if (era < 4) { g.fillStyle = '#c8965a'; if (horiz) { g.fillRect(ox + 2, oy + 1, 4, 3); g.fillRect(ox + 8, oy + 6, 4, 3); } else { g.fillRect(ox + 1, oy + 2, 3, 4); g.fillRect(ox + 6, oy + 8, 3, 4); } }
  else { g.fillStyle = '#9ad0ff'; if (horiz) for (let j = 2; j < w - 2; j += 3) g.fillRect(ox + j, oy + 1, 2, 2); else for (let j = 2; j < h - 2; j += 3) g.fillRect(ox + 1, oy + j, 2, 2); }
}

// ================================================================
// ERA ART — 시대별 주민(PandoraPeople)과 건물·말풍선(PandoraArt) 시트.
// 시트가 아직 안 읽혔으면 위의 옛 그림으로 그린다.
// ================================================================
const PACK = typeof PandoraArt !== 'undefined' && typeof PandoraPeople !== 'undefined';
let packReady = false;
const packLoad = PACK ? PandoraArt.load().then(() => { packReady = true; }) : Promise.resolve();
const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const HAIR_MAP = { short: 'short', spiky: 'spiky', messy: 'messy', long: 'long', braid: 'long', bob: 'short', pony: 'bun' };
const JOB_MAP = { shepherd: 'farmer', healer: 'scholar', teacher: 'scholar', smith: 'crafter', farm: 'farmer', build: 'crafter', chop: 'worker', explore: 'explorer', hunt: 'explorer', trade: 'worker', lead: 'leader', factory: 'worker', rail: 'worker', office: 'merchant', engineer: 'scholar' };
const eraCache = new Map();
function eraOf(v, P) {
  if (!v) return 'stone';
  const c = eraCache.get(v.id);
  if (c && c[0] === v.tech.length) return c[1];
  const e = P.eraOf ? P.eraOf(v) : 'stone'; eraCache.set(v.id, [v.tech.length, e]); return e;
}
const gCache = new Map();
function genomeOf(p, P, era) {
  const age = P.ageOf(p), kind = age < 14 ? 'child' : age >= 62 ? 'elder' : 'adult';
  const job = p.job === 'lead' ? 'leader' : kind === 'adult' ? (JOB_MAP[p.job] || null) : null;
  const key = `${era}|${kind}|${job}|${p.sick > 0 ? 1 : 0}`;
  const c = gCache.get(p.id); if (c && c.key === key) return c.g;
  let g = PandoraPeople.genome({ era, sex: p.sex, age: kind, job, seed: p.id, name: p.name, id: p.id });
  let skin = rgb(p.look.skin); if (p.sick > 0) skin = skin.map((v, i) => Math.round(v * .78 + [150, 200, 150][i] * .22));
  g = PandoraPeople.withLook(g, { skin, hair: rgb(p.look.hair), hairStyle: HAIR_MAP[p.look.style] || 'short' });
  if (gCache.size > 6000) gCache.clear();
  gCache.set(p.id, { key, g }); return g;
}
// sheet columns: 0 stepA, 1 idle, 2 stepB · rows: down, left, right, up (= p.dir 0..3)
// frames are cached per genome object (one per person and look), keyed by a short pose string
let tallCache = new WeakMap(), tallN = 0;
const TOOL_N = { axe: 1, hoe: 2, hammer: 3, rod: 4, basket: 5, wood: 6, spear: 7 };
function personSpriteTall(p, P, frame, tool, moving, era) {
  const g = genomeOf(p, P, era), dir = p.dir | 0;
  const col = moving ? (frame === 1 ? 0 : frame === 2 ? 2 : 1) : 1;
  const kid = g.age === 'child', elder = g.age === 'elder';
  let gm = tallCache.get(g); if (!gm) { gm = new Map(); tallCache.set(g, gm); }
  const key = dir * 1000 + col * 100 + frame * 10 + (TOOL_N[tool] || 0);
  if (gm.has(key)) return gm.get(key);
  const c = canvas(16, 24), x = c.getContext('2d');
  x.drawImage(PandoraPeople.spriteCanvas(g), col * 16, dir * 24, 16, 24, 0, 0, 16, 24);
  const set = (px_, py, cl) => { if (px_ >= 0 && py >= 0 && px_ < 16 && py < 24) { x.fillStyle = cl; x.fillRect(px_, py, 1, 1); } };
  const T = (pts) => { for (const [a, b, cl] of pts) set(a, b, cl); };
  const side = dir === 1 || dir === 2;
  const hx = side ? (dir === 1 ? 4 : 11) : 13, hy = kid ? 18 : 16, up = frame === 1;
  const wood = '#8a5a30', metal = '#c8d0d8', s = dir === 1 ? -1 : 1;
  if (tool === 'axe') T(up ? [[hx, hy - 1, wood], [hx + s, hy - 2, wood], [hx + 2 * s, hy - 3, wood], [hx + 2 * s, hy - 4, metal], [hx + 3 * s, hy - 4, metal], [hx + 3 * s, hy - 3, metal]] : [[hx, hy + 1, wood], [hx + s, hy + 1, wood], [hx + 2 * s, hy + 1, metal], [hx + 2 * s, hy, metal], [hx + 2 * s, hy + 2, metal]]);
  if (tool === 'hoe') T([[hx, hy - (up ? 2 : 0), wood], [hx, hy - (up ? 3 : 1), wood], [hx, hy - (up ? 4 : 2), wood], [hx + s, hy - (up ? 4 : 2), metal], [hx + s, hy - (up ? 3 : 1), metal]]);
  if (tool === 'hammer') T([[hx, hy - (up ? 1 : 0), wood], [hx, hy - (up ? 2 : 1), wood], [hx - 1, hy - (up ? 3 : 2), '#7a7a86'], [hx, hy - (up ? 3 : 2), '#7a7a86'], [hx + 1, hy - (up ? 3 : 2), '#7a7a86']]);
  if (tool === 'rod') T([[hx, hy, wood], [hx + s, hy - 1, wood], [hx + 2 * s, hy - 2, wood], [hx + 3 * s, hy - 3, wood], [hx + 3 * s, hy - 2, '#e8e8f0'], [hx + 3 * s, hy - 1, '#e8e8f0']]);
  if (tool === 'basket') T([[hx - 1, hy, '#b0804a'], [hx, hy, '#c8965a'], [hx + 1, hy, '#b0804a'], [hx - 1, hy + 1, '#8a6034'], [hx, hy + 1, '#b0804a'], [hx + 1, hy + 1, '#8a6034'], [hx, hy - 1, '#e23b52']]);
  if (tool === 'spear') T([[hx, hy + 1, wood], [hx, hy, wood], [hx, hy - 1, wood], [hx, hy - 2, wood], [hx, hy - 3, wood], [hx, hy - 4, metal], [hx, hy - 5, metal]]);
  if (tool === 'wood') T([[hx - 1, hy, '#8a5a30'], [hx, hy, '#a8743a'], [hx + 1, hy, '#8a5a30'], [hx - 1, hy - 1, '#a8743a'], [hx, hy - 1, '#8a5a30'], [hx + 1, hy - 1, '#a8743a']]);
  if (elder && dir !== 3) { const cx = side ? (dir === 1 ? 2 : 13) : 14; for (let yy = 14; yy <= 23; yy++) set(cx, yy, '#7a5030'); set(cx, 13, '#5a3a20'); }
  if (++tallN > 20000) { tallCache = new WeakMap(); tallN = 0; }
  gm.set(key, c); return c;
}
// the old keep the clothes of their youth: the era their village was in when they were about twenty-five
function eraFor(p, P, v) {
  const e = eraOf(v, P);
  if (!v || !v.eraHist || P.ageOf(p) < 55) return e;
  const youth = P.yearOf(P.day()) - Math.floor(P.ageOf(p)) + 25; let r = 'stone';
  for (const [yr, era] of v.eraHist) if (yr <= youth) r = era;
  return P.ERAS.indexOf(r) < P.ERAS.indexOf(e) ? r : e;
}
function personSpriteAny(p, P, frame, tool, moving, v) {
  if (PACK && packReady) return personSpriteTall(p, P, frame, tool, moving, eraFor(p, P, v));
  return personSprite(p, P, frame, tool);
}
// portraits: 32x32, mood follows how the person is doing
function moodOf(p, v) {
  if (p.sick > 0) return 'sick';
  if (p.emote === '💢') return 'angry';
  if (p.health < 35 || p.hunger < 18 || (v && v.famine)) return 'sad';
  if (p.energy < 22) return 'tired';
  if (p.emote === '♥' || p.emote === '!' || p.social > 82) return 'happy';
  return 'normal';
}
const urlCache = new Map();
function portraitURL(p, P, mood) {
  if (!(PACK && packReady)) return null;
  const v = P.vilOf(p), era = eraFor(p, P, v), g = genomeOf(p, P, era), m = mood || moodOf(p, v);
  const key = `${p.id}|${era}|${g.age}|${g.styles.join(',')}|${m}|${g.skin}`;
  if (urlCache.has(key)) return urlCache.get(key);
  const u = PandoraPeople.portraitCanvas(g, m).toDataURL();
  if (urlCache.size > 2000) urlCache.clear();
  urlCache.set(key, u); return u;
}
function portraitCanvasOf(p, P, mood) {
  if (!(PACK && packReady)) return null;
  const v = P.vilOf(p), g = genomeOf(p, P, eraFor(p, P, v));
  return PandoraPeople.portraitCanvas(g, mood || moodOf(p, v));
}
// buildings: 32px homes take the village colour on their roof; landmarks are drawn as they are
const ROOFED = new Map();
function roofed(name, color) {
  const key = name + color; if (ROOFED.has(key)) return ROOFED.get(key);
  const [sx, sy, w, h] = PandoraArt.frame('town', name), c = canvas(w, h), g = c.getContext('2d');
  g.drawImage(PandoraArt.images.town, sx, sy, w, h, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h), K = PandoraArt.ATLAS.roofKey, to = [color, shade(color, -.3), shade(color, .25)].map(rgb);
  for (let i = 0; i < d.data.length; i += 4) for (let k = 0; k < 3; k++) if (d.data[i] === K[k][0] && d.data[i + 1] === K[k][1] && d.data[i + 2] === K[k][2]) { d.data[i] = to[k][0]; d.data[i + 1] = to[k][1]; d.data[i + 2] = to[k][2]; }
  g.putImageData(d, 0, 0); ROOFED.set(key, c); return c;
}
const LANDMARK_ART = { statue: ['ancient', 'statue'], temple: ['ancient', 'temple'], tower: ['medieval', 'tower'], station: ['industrial', 'station'], tower2: ['modern', 'apartment'], spire: ['future', 'tower'] };
const FIRE_ART = { industrial: ['industrial', 'gaslamp_on'], modern: ['modern', 'streetlight'], future: ['future', 'holo_cyan'] };
// night windows: the glass colours of a picture turned to warm lamplight, cached per picture
const LIT = new WeakMap();
function litOf(c) {
  let l = LIT.get(c); if (l) return l;
  l = canvas(c.width, c.height); const g = l.getContext('2d'); g.drawImage(c, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) { const r = a[i], gg = a[i + 1], b = a[i + 2]; if (a[i + 3] && b > 150 && b > r + 35 && gg > 140 && gg < b + 20) { a[i] = 255; a[i + 1] = 214 + ((r & 3) * 6); a[i + 2] = 120; } }
  g.putImageData(d, 0, 0); LIT.set(c, l); return l;
}
const FRAMES = new Map();
function frameCanvas(sheet, name) {
  const k = sheet + '/' + name; let c = FRAMES.get(k); if (c) return c;
  const [sx, sy, w, h] = PandoraArt.frame(sheet, name); c = canvas(w, h); c.getContext('2d').drawImage(PandoraArt.images[sheet], sx, sy, w, h, 0, 0, w, h);
  FRAMES.set(k, c); return c;
}
// winter: the top edge of every roof catches snow (worked out once per sprite, then cached)
const snowCache = new WeakMap(); let snowOn = false;
function setSnow(on) { snowOn = on; }
function snowOf(c) {
  let s = snowCache.get(c); if (s) return s;
  s = canvas(c.width, c.height); const g = s.getContext('2d'); g.drawImage(c, 0, 0);
  try {
    const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
    for (let x = 0; x < c.width; x++) {
      let y = 0; while (y < c.height && a[(y * c.width + x) * 4 + 3] < 40) y++;
      for (let k = 0; k < 2 && y + k < c.height; k++) { const o = ((y + k) * c.width + x) * 4; if (a[o + 3] < 40) break; a[o] = 246 - k * 14; a[o + 1] = 248 - k * 12; a[o + 2] = 255; }
    }
    g.putImageData(d, 0, 0);
  } catch { }
  snowCache.set(c, s); return s;
}

// ---------- town institutions: an era's building with a painted sign, so a school never looks like a police post ----------
const SIGN_ICON = {   // 8x8 pixel marks, '#' = sign colour, '.' = empty
  cross: ['...##...', '...##...', '########', '########', '...##...', '...##...', '...##...', '........'],
  book: ['.######.', '#..##..#', '#..##..#', '#..##..#', '#..##..#', '#..##..#', '.######.', '........'],
  book2: ['##.##.##', '##.##.##', '##.##.##', '##.##.##', '##.##.##', '########', '........', '........'],
  shield: ['########', '#.####.#', '#.####.#', '#..##..#', '.#....#.', '..#..#..', '...##...', '........'],
  flame: ['...#....', '..##....', '..###.#.', '.#####..', '.######.', '##.##.##', '.######.', '..####..'],
  coin: ['..####..', '.#....#.', '#..##..#', '#.#..#.#', '#..##..#', '.#....#.', '..####..', '........'],
  cart: ['#.......', '.######.', '.#.#.#.#', '.######.', '.#####..', '........', '..#..#..', '........'],
  hammer: ['.#####..', '.#####..', '...#....', '...#....', '...#....', '...#....', '...#....', '........'],
  wheel: ['..####..', '.#.##.#.', '#..##..#', '########', '#..##..#', '.#.##.#.', '..####..', '........'],
  bed: ['........', '#.......', '#.....##', '########', '########', '#......#', '........', '........'],
  flag: ['#.......', '######..', '#######.', '######..', '#.......', '#.......', '#.......', '#.......'],
  paper: ['######..', '#....##.', '#.###.#.', '#......#', '#.####.#', '#......#', '########', '........'],
  mug: ['........', '#####...', '#####.#.', '#####..#', '#####.#.', '#####...', '.###....', '........'],
  mask: ['.######.', '########', '#..##..#', '########', '########', '#.####.#', '.#....#.', '..####..'],
  leaf: ['....###.', '..#####.', '.######.', '.#####..', '.####...', '#.......', '........', '........'],
  flask: ['..###...', '...#....', '...#....', '..###...', '.#####..', '#######.', '#######.', '........'],
  star: ['...#....', '...#....', '#######.', '.#####..', '..###...', '.##.##..', '#.....#.', '........'],
  anchor: ['...##...', '..#..#..', '...##...', '...##...', '#..##..#', '##.##.##', '.######.', '..####..'],
  horse: ['......##', '.....###', '######..', '######..', '#.#..#..', '#.#..#..', '........', '........'],
  car: ['........', '..####..', '.#....#.', '########', '########', '.##..##.', '........', '........'],
  swords: ['#......#', '.#....#.', '..#..#..', '...##...', '...##...', '..#..#..', '.#....#.', '##....##'],
  bow: ['.##.....', '#..#....', '#...#...', '#....#.#', '#...#..#', '#..#...#', '.##.....', '........'],
};
const SIGN_COL = { anchor: '#2a5a9a', horse: '#8a5a2a', car: '#3a6ad8', swords: '#606878', cross: '#e03a3a', book: '#5a7ad8', book2: '#8a5a3a', shield: '#3a5ad8', flame: '#e8602a', coin: '#e8b030', cart: '#3aa86a', hammer: '#707070', wheel: '#8a6a3a', bed: '#a05ad0', flag: '#d83a5a', paper: '#404040', mug: '#a0603a', mask: '#c040a0', leaf: '#3aa040', flask: '#30b0c0', star: '#e8c030', bow: '#7a5a2a' };
// which picture each institution stands on, by age
function instBase(kind, era, id, color) {
  const e = ERA_I[era] ?? 2, pickF = (...xs) => xs[id % xs.length];
  const T = (n) => roofed(n, color), F = (s, n) => frameCanvas(s, n);
  switch (kind) {
    case 'totem': return F('stone', 'totem');
    case 'lodge': return F('stone', 'tent');
    case 'market': return e <= 2 ? F('medieval', pickF('stall_red', 'stall_blue')) : F('medieval', 'shop');
    case 'mart': return e >= 5 ? F('future', 'dome_pink') : F('modern', 'store');
    case 'school': return e <= 2 ? (e <= 1 ? F('ancient', 'house') : F('medieval', 'house_green')) : e === 3 ? F('industrial', 'rowhouse') : e === 4 ? F('medieval', 'house_blue') : F('future', 'dome');
    case 'clinic': return e <= 1 ? F('ancient', 'house') : e <= 3 ? F('medieval', 'clinic') : e === 4 ? F('modern', 'apartment') : F('future', 'dome');
    case 'smithy': return e <= 1 ? F('ancient', 'house') : F('medieval', 'workshop');
    case 'mill': return F('medieval', 'workshop');
    case 'inn': return e <= 3 ? F('medieval', 'tavern') : e === 4 ? F('modern', 'apartment') : F('future', 'dome_pink');
    case 'pub': return e <= 3 ? F('medieval', 'tavern') : e === 4 ? F('modern', 'store') : F('future', 'dome_pink');
    case 'hall': return e <= 1 ? F('ancient', 'temple') : e === 2 ? F('medieval', 'house_red') : e === 3 ? F('ancient', 'temple') : e === 4 ? F('modern', 'apartment') : F('future', 'tower');
    case 'guard': return e <= 2 ? F('medieval', 'house_brown') : e === 3 ? F('industrial', 'rowhouse') : e === 4 ? F('modern', 'store') : F('future', 'dome');
    case 'fire': return e <= 3 ? F('medieval', 'house_red') : e === 4 ? F('modern', 'store') : F('future', 'dome_pink');
    case 'bank': return e <= 3 ? F('ancient', 'temple') : e === 4 ? F('modern', 'apartment') : F('future', 'tower');
    case 'press': return e <= 3 ? F('industrial', 'rowhouse') : F('modern', 'store');
    case 'library': return e <= 2 ? T('house_medieval') : e <= 4 ? F('ancient', 'temple') : F('future', 'dome');
    case 'theater': return e <= 4 ? F('ancient', 'temple') : F('future', 'dome_pink');
    case 'lab': return e >= 5 ? F('future', 'tower') : F('modern', 'apartment');
    case 'port': return e <= 2 ? F('medieval', 'stall_blue') : e === 3 ? F('industrial', 'station') : F('modern', 'store');
    case 'stable': return F('medieval', 'workshop');
    case 'garage': return garageCanvas();
    case 'barracks': return e <= 2 ? F('medieval', 'tower') : e === 3 ? F('industrial', 'rowhouse') : e === 4 ? F('modern', 'store') : F('future', 'dome');
    case 'park': return parkCanvas();
  }
  return T('house_medieval');
}
const ERA_I = { stone: 0, ancient: 1, medieval: 2, industrial: 3, modern: 4, future: 5 };
let garC = null;
function garageCanvas() {   // a car park: painted bays and a couple of cars
  if (garC) return garC;
  garC = canvas(48, 32); const g = garC.getContext('2d');
  g.fillStyle = '#4a4a52'; g.fillRect(0, 4, 48, 28); g.fillStyle = '#e8e8e8'; for (let x = 2; x < 48; x += 12) g.fillRect(x, 6, 1, 10);
  for (const [n, x] of [['car_red', 3], ['car_white', 26]]) { const f = PandoraArt.frame('modern', n); if (f) g.drawImage(PandoraArt.images.modern, f[0], f[1], f[2], f[3], x, 6, f[2] * .6, f[3] * .6); }
  return garC;
}
let parkC = null;
function parkCanvas() {
  if (parkC) return parkC;
  parkC = canvas(48, 40); const g = parkC.getContext('2d');
  g.fillStyle = '#5aa04a'; g.beginPath(); g.ellipse(24, 30, 23, 9, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#c8b890'; g.fillRect(6, 29, 36, 3);
  for (const [x, c] of [[8, '#e86a8a'], [38, '#e8d04a'], [16, '#d070e0'], [32, '#ffffff']]) { g.fillStyle = c; g.fillRect(x, 34, 2, 2); }
  const tr = PandoraArt.frame('common', 'tree_summer'); g.drawImage(PandoraArt.images.common, tr[0], tr[1], tr[2], tr[3], 0, 0, 26, 26); g.drawImage(PandoraArt.images.common, tr[0], tr[1], tr[2], tr[3], 24, 2, 24, 24);
  const bn = PandoraArt.frame('medieval', 'bench'); g.drawImage(PandoraArt.images.medieval, bn[0], bn[1], bn[2], bn[3], 14, 22, bn[2], bn[3]);
  return parkC;
}
const INST_C = new Map();
function instSprite(kind, era, id, color, icon) {
  const key = kind + era + (id % 2) + color; let c = INST_C.get(key); if (c) return c;
  const base = instBase(kind, era, id, color);
  c = canvas(base.width + 4, base.height); const g = c.getContext('2d'); g.drawImage(base, 2, 0);
  if (icon && SIGN_ICON[icon] && kind !== 'park') {
    // the painted sign: a dark plate with the mark, hung on the upper right of the front
    // big buildings carry a bigger sign, so a town can be read from further out
    const z = base.width >= 48 ? 2 : 1, sz = 10 * z, px = c.width - sz - 3, py = Math.max(2, Math.round(c.height * .3));
    g.fillStyle = '#20182a'; g.fillRect(px - 1, py - 1, sz + 2, sz + 2); g.fillStyle = '#f4ecd8'; g.fillRect(px, py, sz, sz);
    g.fillStyle = SIGN_COL[icon] || '#333'; SIGN_ICON[icon].forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '#') g.fillRect(px + z + x * z, py + z + y * z, z, z); }));
    // and a pennant in the trade's colour on the roof
    g.fillStyle = '#3a2a1a'; g.fillRect(5, 0, 1, 8); g.fillStyle = SIGN_COL[icon] || '#c33'; g.fillRect(6, 0, 5, 2); g.fillRect(6, 2, 4, 1); g.fillRect(6, 3, 3, 1);
  }
  INST_C.set(key, c); return c;
}
// houses vary from family to family instead of a whole town of one house
function houseVariant(era, id, color) {
  const h = (id * 2654435761) >>> 0;
  if (era === 'medieval' && h % 3 === 0) return frameCanvas('medieval', ['house_red', 'house_blue', 'house_green', 'house_brown'][h % 4]);
  if (era === 'industrial' && h % 3 === 0) return frameCanvas('industrial', 'rowhouse');
  if (era === 'future' && h % 3 === 0) return frameCanvas('future', h % 2 ? 'dome' : 'dome_pink');
  if (era === 'ancient' && h % 4 === 0) return frameCanvas('ancient', 'house');
  return roofed('house_' + (era === 'stone' ? 'medieval' : era), h % 5 === 0 ? shade(color, .25) : h % 5 === 1 ? shade(color, -.2) : color);
}

// ---------- vehicles: drawn from little pixel maps (horse, bicycle, carriage) or taken from the age's sheet (cars, hovercars) ----------
const RIDE_PX = {
  bus: { pal: { y: '#3aa86a', d: '#22704a', w: '#cfe8ff', k: '#2a2a32', l: '#ffe58a' }, rows: [
    '.dddddddddddddddddddddddd.', 'dyyyyyyyyyyyyyyyyyyyyyyyyd', 'dywwyywwyywwyywwyywwyywwyd', 'dywwyywwyywwyywwyywwyywwyd', 'dyyyyyyyyyyyyyyyyyyyyyyyyl', 'dyyyyyyyyyyyyyyyyyyyyyyyyl', 'dddddddddddddddddddddddddd', '...kkk..............kkk...', '...kkk..............kkk...'] },
  hover: { pal: { b: '#7a5ad8', d: '#4a3a98', w: '#cfe8ff', c: '#60f0ff' }, rows: [
    '.....dddddd.....', '....dwwwwwwd....', '..ddbbbbbbbbdd..', '.dbbbbbbbbbbbbd.', 'dbbbbbbbbbbbbbbd', '.dddddddddddddd.', '..c.c.c..c.c.c..', '................'] },
  horse: { pal: { b: '#7a4a2a', d: '#4a2a16', m: '#2a1a10', w: '#e8dcc8' }, rows: [
    '............mm..', '...........mbbm.', '..........mbbbbd', '.........mbbbb..', 'm.bbbbbbbbbbb...', 'mbbbbbbbbbbbb...', '.bbbbbbbbbbbb...', '.bbbbbbbbbbbd...', '..b.b....b.b....', '..d.d....d.d....', '..d..d..d..d....', '................'] },
  horse2: { pal: { b: '#7a4a2a', d: '#4a2a16', m: '#2a1a10' }, rows: [
    '............mm..', '...........mbbm.', '..........mbbbbd', '.........mbbbb..', 'm.bbbbbbbbbbb...', 'mbbbbbbbbbbbb...', '.bbbbbbbbbbbb...', '.bbbbbbbbbbbd...', '...bb.....bb....', '...dd.....dd....', '..d..d...d..d...', '................'] },
  bike: { pal: { k: '#2a2a32', s: '#c83a3a', g: '#909090' }, rows: [
    '.........kk.....', '....s.....s.....', '.....sssssss....', '..kkk.s...s.kkk.', '.k...ks..s.k...k', '.k..k.sss..k...k', '.k...k.....k...k', '..kkk.......kkk.'] },
  cart: { pal: { w: '#8a5a2a', d: '#5a3416', y: '#e8c070', k: '#2a2a32' }, rows: [
    '..dddddddd......', '.dwwwwwwwwd.....', '.dwyywwyywd.....', '.dwyywwyywd.....', '.dwwwwwwwwd.....', '.dddddddddddddd.', '..kk.....kk.....', '.k..k...k..k....', '..kk.....kk.....'] },
};
const RIDE_C = new Map();
function pxSprite(key, flip) {
  const k = key + (flip ? 'f' : ''); let c = RIDE_C.get(k); if (c) return c;
  const d = RIDE_PX[key], w = d.rows[0].length, h = d.rows.length; c = canvas(w, h); const g = c.getContext('2d');
  d.rows.forEach((row, y) => [...row].forEach((ch, x) => { if (d.pal[ch]) { g.fillStyle = d.pal[ch]; g.fillRect(flip ? w - 1 - x : x, y, 1, 1); } }));
  RIDE_C.set(k, c); return c;
}
// a boat: a sail on the old waters, a funnel and smoke later, a sleek hull last
function boat(g, x, y, left, era, t) {
  const bob = Math.round(Math.sin(t / 400 + x) * 1), c = canvas(20, 18), q = c.getContext('2d');
  q.fillStyle = era >= 4 ? '#e8e8f0' : '#7a4a2a'; q.fillRect(2, 11, 16, 4); q.fillRect(4, 15, 12, 1);
  if (era <= 2) { q.fillStyle = '#5a3416'; q.fillRect(9, 1, 1, 10); q.fillStyle = '#f4ecd8'; q.beginPath(); q.moveTo(10, 2); q.lineTo(17, 10); q.lineTo(10, 10); q.fill(); }
  else { q.fillStyle = era >= 5 ? '#60f0ff' : '#c83a3a'; q.fillRect(6, 7, 8, 4); q.fillStyle = '#2a2a32'; q.fillRect(11, 3, 2, 4); }
  q.fillStyle = 'rgba(255,255,255,.6)'; q.fillRect(0, 15, 3, 1); q.fillRect(17, 15, 3, 1);
  g.save(); if (left) { g.translate(x + 8, 0); g.scale(-1, 1); g.translate(-(x + 8), 0); }
  g.drawImage(c, x - 2, y - 4 + bob); if (era >= 3 && era <= 4) { g.fillStyle = 'rgba(120,120,130,.5)'; g.fillRect(x + 9 + Math.sin(t / 200) * 1, y - 9 + bob, 3, 3); }
  g.restore();
}
// draw a rider: returns how far up the person sprite should sit (or null when the vehicle hides them, like a car)
function drawRide(g, kind, x, y, dir, frame, id) {
  const left = dir === 1;
  if (kind === 'bus') { g.drawImage(pxSprite('bus', left), x - 5, y + 2); return null; }
  if (kind === 'hover') { g.drawImage(pxSprite('hover', left), x, y + 2 + (frame % 2)); return null; }
  if (kind === 'car') {
    const f = PandoraArt.frame('modern', ['car_blue', 'car_red', 'car_white'][id % 3]);
    const img = PandoraArt.images.modern; if (!f || !img) return 0;
    g.save(); if (left) { g.translate(x + 8, 0); g.scale(-1, 1); g.translate(-(x + 8), 0); }
    g.drawImage(img, f[0], f[1], f[2], f[3], x - 3, y + 2, Math.round(f[2] * .7), Math.round(f[3] * .7)); g.restore(); return null;
  }
  if (kind === 'horse') { g.drawImage(pxSprite(frame % 2 ? 'horse2' : 'horse', left), x, y + 4); return 6; }
  if (kind === 'bike') { g.drawImage(pxSprite('bike', left), x, y + 8); return 3; }
  if (kind === 'cart') { const hx = left ? x - 10 : x + 10; g.drawImage(pxSprite(frame % 2 ? 'horse2' : 'horse', left), hx, y + 4); g.drawImage(pxSprite('cart', left), x - 2, y + 6); return 5; }
  return 0;
}
function buildingAny(g, b, v, P, x, y, t, lit) {
  if (!(PACK && packReady)) return building(g, b, x, y - (b.type === 'fire' ? 0 : 2), t, v ? v.color : '#888', lit);
  const era = eraOf(v, P), color = v ? v.color : '#888888', cx = x + 8, by = y + 16;
  g.imageSmoothingEnabled = false;
  const put = (c, dy = 1) => { let cc = lit ? litOf(c) : c; if (snowOn && b.type !== 'fire') cc = snowOf(cc); g.drawImage(cc, Math.round(cx - cc.width / 2), Math.round(by - cc.height + dy)); };
  if (b.type === 'hut') return put(roofed('hut', color));
  if (b.type === 'house') { if (b.empty >= 3) { g.save(); g.globalAlpha = .7; g.filter = 'grayscale(.6)'; put(houseVariant(era, b.id, color)); g.restore(); return; } return put(houseVariant(era, b.id, color)); }   // an empty house greys
  if (b.type === 'inst') { const k = b.kind; const icon = { totem: null, lodge: 'bow', market: 'cart', mart: 'cart', school: 'book', clinic: 'cross', smithy: 'hammer', mill: 'wheel', inn: 'bed', pub: 'mug', hall: 'flag', guard: 'shield', fire: 'flame', bank: 'coin', press: 'paper', library: 'book2', theater: 'mask', park: null, lab: 'flask', barracks: 'swords', stable: 'horse', garage: 'car', port: 'anchor' }[k]; return put(instSprite(k, era, b.id, color, icon), 2); }
  if (b.type === 'granary') return put(roofed('store_' + era, color));
  if (b.type === 'fire') {
    const f = FIRE_ART[era]; if (f) return PandoraArt.drawBottom(g, f[0], f[1], cx, by + 1);
    return PandoraArt.drawBottom(g, 'stone', 'campfire_' + (t % 2), cx, by);
  }
  if (b.type === 'factory') return put(frameCanvas('industrial', 'factory_' + (Math.floor(t / 3) % 2)), 2);
  const l = LANDMARK_ART[b.type]; if (l) return put(frameCanvas(l[0], l[1]), 2);
  return building(g, b, x, y - 2, t, color, lit);
}
const BALLOON = { '♥': 'heart', '!': 'exclaim', '…': 'dots', 'z': 'sleep', '💢': 'anger', '?': 'question', '♪': 'note' };   // 'tear' falls back to the drawn balloon
function balloonAny(g, e, x, y) {
  if (PACK && packReady && BALLOON[e]) return PandoraArt.draw(g, 'ui', 'balloon_' + BALLOON[e], x, y);
  return balloon(g, e, x + 3, y + 3);
}
const iconCache = new Map();
function iconURL(name) {
  if (!(PACK && packReady)) return '';
  if (iconCache.has(name)) return iconCache.get(name);
  const c = canvas(16, 16); PandoraArt.draw(c.getContext('2d'), 'ui', 'icon_' + name, 0, 0);
  const u = c.convertToBlob ? (() => { const d = document.createElement('canvas'); d.width = d.height = 16; d.getContext('2d').drawImage(c, 0, 0); return d.toDataURL(); })() : c.toDataURL();
  iconCache.set(name, u); return u;
}

return { S, hash, shade, canvas, drawTile, buildTerrain, personSprite, building, banner, stock, balloon, animalSprite, setSnow, sapling, drawRide, boat,
  PACK, ready: () => packReady, trainCar, eraFor, packLoad, eraOf, personSpriteAny, buildingAny, balloonAny, portraitURL, portraitCanvasOf, moodOf, iconURL };
})();
if (typeof module !== 'undefined') module.exports = Art;
