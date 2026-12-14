// DIG DEEEP – 단면 지층 그림(3D 절단면 텍스처), 단면 화면 라벨(깊이 눈금·지층 이름표), 아이템 아이콘
(function (DD) {
  const C = {}; DD.Cut = C;
  const R0 = s => { let x = s >>> 0 || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; };
  const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; const t = f < 0 ? 0 : 255, p = Math.abs(f); r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b); return 'rgb(' + r + ',' + g + ',' + b + ')'; };
  C.shade = shade;

  // ── 절단면 그림 ──────────────────────────────────
  // o: { w, h, ppm, XW, DV, D, geo, radius(z), rb, finds, water, key }
  C.paintFace = function (b, o) {
    const { w, h, ppm, XW, D, geo } = o, R = R0(DD.hash(o.key || 'f'));
    const X = x => (x + XW) * ppm, Y = z => z * ppm;
    b.clearRect(0, 0, w, h);
    const bound = (z, px) => Y(z) + Math.sin(px * 0.021 + z * 3) * 4 + Math.sin(px * 0.067 + z) * 2;
    geo.layers.forEach((L, i) => {
      const def = DD.LAYERS[L.key]; b.fillStyle = def.color; b.beginPath();
      for (let px = 0; px <= w; px += 6) b.lineTo(px, i === 0 ? 0 : bound(L.top, px));
      for (let px = w; px >= 0; px -= 6) b.lineTo(px, Math.min(h + 10, bound(L.bot, px)));
      b.closePath(); b.fill();
      if (def.wet && L.bot > geo.gw) { b.save(); b.clip(); b.fillStyle = 'rgba(30,50,70,.1)'; b.fillRect(0, Y(geo.gw), w, h); b.restore(); }
    });
    const area = w * h, nSpeck = Math.min(9000, area / 90);
    for (let i = 0; i < nSpeck; i++) { const px = R() * w, py = R() * h, def = DD.LAYERS[DD.layerAt(geo, py / ppm).key]; b.fillStyle = R() < 0.5 ? shade(def.color, 0.18) : shade(def.color, -0.22); b.globalAlpha = 0.55; b.fillRect(px, py, 1.8, 1.8); }
    b.globalAlpha = 1;
    const pebble = (x, y, r, base) => { b.fillStyle = shade(base, -0.25); b.beginPath(); b.ellipse(x + 1, y + 1.2, r, r * 0.72, 0, 0, 7); b.fill(); b.fillStyle = shade(base, 0.08); b.beginPath(); b.ellipse(x, y, r, r * 0.72, 0, 0, 7); b.fill(); b.fillStyle = 'rgba(255,255,255,.25)'; b.beginPath(); b.ellipse(x - r * 0.3, y - r * 0.3, r * 0.35, r * 0.22, 0, 0, 7); b.fill(); };
    const nP = Math.min(1600, area / 600);
    for (let i = 0; i < nP; i++) {
      const px = R() * w, py = 3 + R() * h, key = DD.layerAt(geo, py / ppm).key;
      if (key === 'sediment') pebble(px, py, 2 + R() * 5, R() < 0.4 ? '#B8B0A2' : '#8F8676');
      else if (key === 'fill' && R() < 0.6) pebble(px, py, 2 + R() * 4, R() < 0.4 ? '#9E5A43' : '#6E665E');
      else if (key === 'topsoil' && R() < 0.4) pebble(px, py, 1.5 + R() * 3, '#7A6B5C');
      else if ((key === 'wrock' || key === 'srock' || key === 'hrock') && R() < 0.5) { const r = 8 + R() * 22, base = DD.LAYERS[key].color; b.fillStyle = shade(base, -0.3); b.beginPath(); for (let a = 0; a < 7; a++) { const ang = a / 7 * Math.PI * 2, rr = r * (0.7 + R() * 0.4); b.lineTo(px + Math.cos(ang) * rr, py + Math.sin(ang) * rr * 0.7); } b.fill(); b.strokeStyle = shade(base, 0.15); b.lineWidth = 1; b.stroke(); }
    }
    geo.layers.forEach(L => { if (L.key !== 'sediment' && L.key !== 'wsoil') return; for (let s = 0; s < 4; s++) { const z = L.top + (L.bot - L.top) * (0.2 + s * 0.2); if (Y(z) > h) return; b.strokeStyle = shade(DD.LAYERS[L.key].color, s % 2 ? 0.16 : -0.12); b.lineWidth = 3; b.beginPath(); for (let px = 0; px <= w; px += 8) b.lineTo(px, Y(z) + Math.sin(px * 0.03 + s) * 5); b.stroke(); } });
    b.strokeStyle = '#6B4A33'; b.lineWidth = 1.2;
    for (let i = 0; i < 26; i++) { let x = R() * w, y = 2; b.beginPath(); b.moveTo(x, y); for (let j = 0; j < 6; j++) { x += (R() - 0.5) * 14; y += 4 + R() * 7; b.lineTo(x, y); } b.stroke(); }
    // 잔디 단면 띠
    b.fillStyle = '#4E9B3A'; b.fillRect(0, 0, w, 5);
    // 파지 않은 쪽: 굴에서 멀수록 살짝 어둡게
    [-1, 1].forEach(sd => { const cx = X(0), gx = b.createLinearGradient(cx + sd * 6 * ppm, 0, cx + sd * XW * ppm, 0); gx.addColorStop(0, 'rgba(18,14,12,0)'); gx.addColorStop(1, 'rgba(18,14,12,.35)'); b.fillStyle = gx; b.fillRect(sd < 0 ? 0 : cx, 5, w / 2, h); });
    // 현재 깊이 아래: 미조사 어둠 + 바위 실루엣
    const yD = Y(D);
    let gr = b.createLinearGradient(0, yD - 4, 0, yD + 3 * ppm); gr.addColorStop(0, 'rgba(16,18,22,0)'); gr.addColorStop(1, 'rgba(16,18,22,.95)'); b.fillStyle = gr; b.fillRect(0, yD - 4, w, h);
    b.fillStyle = 'rgba(16,18,22,.95)'; b.fillRect(0, yD + 3 * ppm, w, h);
    for (let i = 0; i < 12; i++) { const px = R() * w, py = yD + 2 * ppm + R() * (h - yD), r = 0.8 * ppm + R() * 1.6 * ppm; b.fillStyle = 'rgba(46,52,60,.45)'; b.beginPath(); for (let a = 0; a < 8; a++) { const ang = a / 8 * Math.PI * 2, rr = r * (0.75 + R() * 0.3); b.lineTo(px + Math.cos(ang) * rr, py + Math.sin(ang) * rr * 0.65); } b.fill(); b.strokeStyle = 'rgba(110,118,128,.25)'; b.lineWidth = 1.5; b.stroke(); }
    // 지하수위
    if (D > geo.gw) { b.strokeStyle = 'rgba(140,200,230,.7)'; b.setLineDash([6, 5]); b.lineWidth = 2; b.beginPath(); b.moveTo(0, Y(geo.gw)); b.lineTo(w, Y(geo.gw)); b.stroke(); b.setLineDash([]); }
    // 박힌 발견물(벽 속)
    (o.finds || []).forEach(f => { if (f.d > D) return; const sd = f.s < 0.5 ? -1 : 1, x = X(sd * (o.radius(f.d) + 0.4 + (f.s * 7 % 1) * 1.6)), y = Y(f.d); C.itemIcon(b, f.id, x, y, Math.max(9, Math.min(18, ppm * 0.55))); });
    // 굴(구멍): 투명하게 뚫고 가장자리에 그늘
    if (D > 0.02) {
      b.save(); b.globalCompositeOperation = 'destination-out'; b.beginPath();
      for (let z = 0; z <= D; z += 0.05) b.lineTo(X(-o.radius(z)), Y(z));
      for (let z = D; z >= 0; z -= 0.05) b.lineTo(X(o.radius(z)), Y(z));
      b.closePath(); b.fill(); b.restore();
      b.strokeStyle = 'rgba(40,26,18,.55)'; b.lineWidth = 5;
      [-1, 1].forEach(sd => { b.beginPath(); for (let z = 0; z <= D; z += 0.05) b.lineTo(X(sd * o.radius(z)) + sd * 2, Y(z)); b.stroke(); });
      b.strokeStyle = 'rgba(255,225,180,.3)'; b.lineWidth = 2;
      [-1, 1].forEach(sd => { b.beginPath(); for (let z = 0; z <= D; z += 0.05) b.lineTo(X(sd * o.radius(z)) + sd * 5, Y(z)); b.stroke(); });
    }
  };

  // ── 단면 화면 라벨(3D 화면 위 2D 오버레이) ──────────────
  let cv, g, on = false;
  C.init = function (canvas) { cv = canvas; g = cv.getContext('2d'); };
  C.show = function (v) { on = v; cv.style.display = v ? 'block' : 'none'; };
  C.draw = function (st) {
    if (!on || !st) return;
    const W = cv.clientWidth, H = cv.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = W * dpr; cv.height = H * dpr; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const P = DD.World.project, D = st.D, o = DD.World._.cutOrigin ? DD.World._.cutOrigin() : [0, 0], y0 = P(o[0], 0, o[1])[1], yD = P(o[0], -D, o[1])[1], k = (yD - y0) / Math.max(D, 0.01);
    const rx = W * 0.18, step = D <= 8 ? 1 : D <= 20 ? 2 : D <= 50 ? 5 : 10;
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.fillStyle = '#FFFFFF'; g.lineWidth = 1.5; g.font = '700 13px Nunito, "Gowun Dodum", sans-serif'; g.textAlign = 'right'; g.textBaseline = 'middle';
    g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 4;
    g.beginPath(); g.moveTo(rx, y0); g.lineTo(rx, Math.max(yD, y0 + 2)); g.stroke();
    for (let z = 0; z <= D + 0.001; z += step) { const y = y0 + z * k; g.beginPath(); g.moveTo(rx - 7, y); g.lineTo(rx + 7, y); g.stroke(); if (Math.abs(y - yD) > 14) g.fillText(z + ' m', rx - 11, y); }
    if (D > 0.05) { g.beginPath(); g.moveTo(rx - 7, yD); g.lineTo(rx + 7, yD); g.stroke(); g.fillText((Math.round(D * 10) / 10) + ' m', rx - 11, yD); }
    const px = W * 0.76; let lastY = -99; g.textAlign = 'center';
    st.geo.layers.forEach(L => {
      if (L.top >= D) return;
      const t = y0 + L.top * k + 3, e = y0 + Math.min(L.bot, D) * k - 3, cur = D >= L.top && D < L.bot + 0.001, col = cur ? '#F2C14E' : 'rgba(255,255,255,.9)';
      g.strokeStyle = col; g.lineWidth = 1.5; g.beginPath(); g.moveTo(px, t); g.lineTo(px, e); g.moveTo(px - 5, t); g.lineTo(px + 5, t); g.moveTo(px - 5, e); g.lineTo(px + 5, e); g.stroke();
      if (e - t < 12) return;
      let my = (t + e) / 2; if (my - lastY < 32) my = lastY + 32; if (my > e + 12) return; lastY = my;
      const name = DD.LAYERS[L.key].name; g.font = '15px "Gowun Dodum", sans-serif'; const tw = g.measureText(name).width + 26;
      g.shadowBlur = 0; g.fillStyle = 'rgba(30,26,22,.72)'; rr(g, px + 8, my - 15, tw, 30, 15); g.fill(); g.strokeStyle = col; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = col; g.beginPath(); g.arc(px, my, 3.5, 0, 7); g.fill();
      g.fillStyle = cur ? '#F7D77E' : '#FFFFFF'; g.fillText(name, px + 8 + tw / 2, my + 1); g.shadowBlur = 4;
    });
    g.shadowBlur = 0;
  };
  function rr(b, x, y, w, h, r) { b.beginPath(); b.moveTo(x + r, y); b.arcTo(x + w, y, x + w, y + h, r); b.arcTo(x + w, y + h, x, y + h, r); b.arcTo(x, y + h, x, y, r); b.arcTo(x, y, x + w, y, r); b.closePath(); }
  C.rr = rr;

  // ── 아이템 아이콘 ────────────────────────────────
  C.itemIcon = function (b, id, x, y, s) {
    const it = DD.ITEM[id]; if (!it) return; const cat = it.cat;
    b.save(); b.translate(x, y);
    const sh = () => { b.shadowColor = 'rgba(0,0,0,.35)'; b.shadowBlur = s * 0.3; b.shadowOffsetY = s * 0.08; };
    sh();
    if (id === 'crystal' || id === 'qvein' || id === 'qgrain' || id === 'qpebble') { [[0, 0, 1], [-0.5, 0.2, 0.75], [0.5, 0.25, 0.7]].forEach(([dx, dy, k]) => { b.fillStyle = '#F4F2EE'; b.beginPath(); b.moveTo(dx * s, -s * k + dy * s); b.lineTo(dx * s + s * 0.3 * k, dy * s); b.lineTo(dx * s, dy * s + s * 0.35); b.lineTo(dx * s - s * 0.3 * k, dy * s); b.fill(); b.shadowBlur = 0; b.fillStyle = 'rgba(160,200,220,.6)'; b.beginPath(); b.moveTo(dx * s, -s * k + dy * s); b.lineTo(dx * s + s * 0.3 * k, dy * s); b.lineTo(dx * s, dy * s + s * 0.35); b.fill(); sh(); }); }
    else if (id === 'garnet' || id === 'pyrite' || id === 'fcrystal' || id === 'biotite' || id === 'mica' || id === 'feld') { const col = { garnet: '#B4233A', pyrite: '#D7B44A', fcrystal: '#F1D6C2', biotite: '#2E2A26', mica: '#CFC4A8', feld: '#E9C7B4' }[id]; b.fillStyle = col; b.beginPath(); for (let a = 0; a < 6; a++) { const ang = a / 6 * Math.PI * 2; b.lineTo(Math.cos(ang) * s * 0.7, Math.sin(ang) * s * 0.7); } b.fill(); b.shadowBlur = 0; b.fillStyle = 'rgba(255,255,255,.35)'; b.beginPath(); b.moveTo(0, -s * 0.7); b.lineTo(s * 0.6, -s * 0.35); b.lineTo(0, 0); b.fill(); }
    else if (id === 'bottle') { b.fillStyle = '#3F8F5E'; b.beginPath(); b.roundRect ? b.roundRect(-s * 0.28, -s * 0.4, s * 0.56, s * 1.1, s * 0.15) : b.rect(-s * 0.28, -s * 0.4, s * 0.56, s * 1.1); b.fill(); b.fillRect(-s * 0.12, -s * 0.85, s * 0.24, s * 0.5); b.shadowBlur = 0; b.fillStyle = 'rgba(255,255,255,.35)'; b.fillRect(-s * 0.18, -s * 0.3, s * 0.08, s * 0.8); }
    else if (id === 'sagi' || id === 'tile' || id === 'baekja' || id === 'togi') { b.fillStyle = id === 'baekja' ? '#EEF0EC' : id === 'togi' ? '#8E7A6A' : id === 'tile' ? '#5E6670' : '#D9CBB6'; b.beginPath(); b.moveTo(-s * 0.8, -s * 0.2); b.quadraticCurveTo(0, s * 1.1, s * 0.8, -s * 0.2); b.lineTo(s * 0.3, -s * 0.5); b.lineTo(-s * 0.5, -s * 0.45); b.closePath(); b.fill(); b.shadowBlur = 0; if (id === 'sagi' || id === 'baekja') { b.strokeStyle = '#5A7FB0'; b.lineWidth = s * 0.1; b.beginPath(); b.arc(0, 0, s * 0.45, 0.4, 2.6); b.stroke(); } }
    else if (cat === '수집품' || id === 'gold') { b.fillStyle = id === 'gold' ? '#F2C14E' : id === 'coinold' ? '#C9C2B0' : '#B08A4A'; b.beginPath(); b.arc(0, 0, s * 0.6, 0, 7); b.fill(); b.shadowBlur = 0; b.strokeStyle = 'rgba(255,255,255,.55)'; b.lineWidth = s * 0.08; b.beginPath(); b.arc(0, 0, s * 0.42, 0, 7); b.stroke(); }
    else if (id === 'goldq') { b.fillStyle = '#EFECE6'; b.beginPath(); b.moveTo(-s * 0.8, s * 0.3); b.lineTo(-s * 0.4, -s * 0.6); b.lineTo(s * 0.6, -s * 0.5); b.lineTo(s * 0.8, s * 0.4); b.closePath(); b.fill(); b.shadowBlur = 0; b.fillStyle = '#F2B925'; [[-0.2, -0.1], [0.3, 0.1], [0.1, -0.3]].forEach(([dx, dy]) => { b.beginPath(); b.arc(dx * s, dy * s, s * 0.14, 0, 7); b.fill(); }); }
    else if (cat === '고철') { b.rotate(0.6); b.fillStyle = id === 'wire' ? '#C9773A' : '#8A4E2E'; b.fillRect(-s, -s * 0.13, s * 2, s * 0.26); b.shadowBlur = 0; b.fillStyle = 'rgba(0,0,0,.2)'; for (let i = -3; i <= 3; i++) b.fillRect(i * s * 0.28, -s * 0.13, s * 0.06, s * 0.26); }
    else if (id === 'shell') { b.fillStyle = '#E8DCC6'; b.beginPath(); b.arc(0, s * 0.1, s * 0.65, Math.PI, 0); b.lineTo(0, s * 0.45); b.closePath(); b.fill(); b.shadowBlur = 0; b.strokeStyle = '#B9A88A'; b.lineWidth = 1; for (let i = -2; i <= 2; i++) { b.beginPath(); b.moveTo(0, s * 0.4); b.lineTo(i * s * 0.25, -s * 0.45); b.stroke(); } }
    else if (id === 'wood') { b.fillStyle = '#7A5A3E'; b.fillRect(-s * 0.9, -s * 0.3, s * 1.8, s * 0.6); b.shadowBlur = 0; b.strokeStyle = '#5A3E28'; b.lineWidth = 1.2; for (let i = 0; i < 3; i++) { b.beginPath(); b.moveTo(-s * 0.8, -s * 0.15 + i * s * 0.15); b.lineTo(s * 0.8, -s * 0.1 + i * s * 0.15); b.stroke(); } }
    else if (cat === '석재') { b.fillStyle = id === 'gblock' ? '#C9C4BC' : '#8E8A86'; b.fillRect(-s * 0.85, -s * 0.55, s * 1.7, s * 1.1); b.shadowBlur = 0; b.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 12; i++) b.fillRect(-s * 0.8 + (i * 37 % 15) / 15 * s * 1.5, -s * 0.5 + (i * 53 % 11) / 11 * s, s * 0.08, s * 0.08); }
    else { b.fillStyle = { conc: '#A6A39C', cap: '#B0543A', brick: '#A4503A', briquette: '#6E6A66', gravel: '#9A9286', wchip: '#8A7860', coin10: '#B07A4A' }[id] || '#9A9286'; b.beginPath(); for (let a = 0; a < 7; a++) { const ang = a / 7 * Math.PI * 2, rr = s * (0.55 + ((a * 37) % 10) / 40); b.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr * 0.8); } b.fill(); }
    b.restore();
  };
  const iconCache = {};
  C.icon = function (id, size, silhouette) {
    const key = id + ':' + size + ':' + (silhouette ? 1 : 0); if (iconCache[key]) return iconCache[key];
    const c = document.createElement('canvas'); c.width = c.height = size; const g2 = c.getContext('2d');
    C.itemIcon(g2, id, size / 2, size / 2, size * 0.36);
    if (silhouette) { g2.globalCompositeOperation = 'source-in'; g2.fillStyle = 'rgba(255,255,255,.18)'; g2.fillRect(0, 0, size, size); }
    iconCache[key] = c; return c;
  };
})(window.DD);
