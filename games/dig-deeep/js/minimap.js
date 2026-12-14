// DIG DEEEP – 미니맵과 전체 지도(위성사진 / 지도 데이터)
(function (DD) {
  const M = DD.Mini = {};
  const SAT = (z, x, y) => 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/' + z + '/' + y + '/' + x;
  const tiles = new Map(); let satFail = 0, satOk = 0;
  let st = null, mini, mg, full, fg, fullOn = false, view = { cx: 0, cz: 0, mpp: 0.6 }, mode = 'sat', onChange = null;
  M.satAvailable = () => satFail < 4 || satOk > 0;

  function tile(z, x, y) {
    const k = z + '/' + x + '/' + y; let t = tiles.get(k);
    if (!t) {
      t = { img: new Image(), ok: false, bad: false }; t.img.crossOrigin = 'anonymous';
      t.img.onload = () => { t.ok = true; satOk++; onChange && onChange(); };
      t.img.onerror = () => { t.bad = true; satFail++; onChange && onChange(); };
      t.img.src = SAT(z, x, y); tiles.set(k, t);
      if (tiles.size > 400) { const first = tiles.keys().next().value; tiles.delete(first); }
    }
    return t;
  }
  // 위경도 ↔ 웹메르카토르 픽셀
  const lonToX = (lon, z) => (lon + 180) / 360 * 256 * Math.pow(2, z);
  const latToY = (lat, z) => { const s = Math.sin(lat * Math.PI / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256 * Math.pow(2, z); };

  // 공통 그리기. v: {cx, cz, mpp} (미터, 북쪽이 위)
  function draw(g, w, h, v, useSat, round) {
    const s = st; if (!s) return;
    g.save(); g.clearRect(0, 0, w, h);
    if (round) { g.beginPath(); g.arc(w / 2, h / 2, w / 2, 0, 7); g.clip(); }
    const X = x => (x - v.cx) / v.mpp + w / 2, Y = z => (z - v.cz) / v.mpp + h / 2;
    let satDrawn = false;
    if (useSat && M.satAvailable()) {
      const lat0 = s.anchor.lat, lon0 = s.anchor.lon, LL = DD.toLatLon(lat0, lon0), [clat, clon] = LL(v.cx, v.cz);
      const mppZ0 = 156543.03 * Math.cos(clat * Math.PI / 180);
      const z = Math.max(14, Math.min(19, Math.round(Math.log2(mppZ0 / v.mpp))));
      const scale = (mppZ0 / Math.pow(2, z)) / v.mpp;
      const px = lonToX(clon, z), py = latToY(clat, z);
      const tx0 = Math.floor((px - w / 2 / scale) / 256), tx1 = Math.floor((px + w / 2 / scale) / 256), ty0 = Math.floor((py - h / 2 / scale) / 256), ty1 = Math.floor((py + h / 2 / scale) / 256);
      g.fillStyle = '#5E6E58'; g.fillRect(0, 0, w, h);
      let any = false;
      for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
        const t = tile(z, tx, ty), dx = (tx * 256 - px) * scale + w / 2, dy = (ty * 256 - py) * scale + h / 2;
        if (t.ok) { g.drawImage(t.img, dx, dy, 256 * scale + 0.6, 256 * scale + 0.6); any = true; }
      }
      satDrawn = any;
      if (!any && satFail >= 4) useSat = false;
    }
    if (!satDrawn) {
      const map = s.map;
      g.fillStyle = '#8FBF6E'; g.fillRect(0, 0, w, h);
      const poly = (pts, fill, stroke) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))); g.closePath(); g.fillStyle = fill; g.fill(); if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1; g.stroke(); } };
      const line = (pts, wd, col) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))); g.lineWidth = Math.max(1, wd / v.mpp); g.strokeStyle = col; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); };
      if (map) {
        map.parks.forEach(p => poly(p, '#7DB65E')); map.water.forEach(p => poly(p, '#5BAAD0'));
        map.roads.filter(r => r.type === 'water').forEach(r => line(r.pts, r.w, '#5BAAD0'));
        map.roads.filter(r => r.type !== 'water').forEach(r => line(r.pts, r.w + 3, '#D9D3C7'));
        map.roads.filter(r => r.type !== 'water').forEach(r => line(r.pts, r.w, '#6A7076'));
        map.buildings.forEach(b => poly(b.pts, '#F2F2EE', 'rgba(0,0,0,.18)'));
      }
    }
    // 이동 가능 범위
    g.setLineDash([5, 4]); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.6; g.beginPath(); g.arc(X(s.gps[0]), Y(s.gps[1]), s.gps[2] / v.mpp, 0, 7); g.stroke(); g.setLineDash([]);
    // 부지
    s.sites.forEach(p => {
      const r = Math.max(4, p.rim / v.mpp);
      g.fillStyle = p.active ? 'rgba(242,193,78,.9)' : 'rgba(150,100,60,.9)'; g.strokeStyle = '#fff'; g.lineWidth = 1.5;
      g.beginPath(); g.arc(X(p.x), Y(p.z), r, 0, 7); g.fill(); g.stroke();
      if (!round || p.active) { g.font = '700 11px Nunito, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 3; g.fillText(p.D.toFixed(1) + 'm', X(p.x), Y(p.z) - r - 4); g.shadowBlur = 0; }
    });
    // GPS 지점
    g.fillStyle = '#4A9BE8'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(X(s.gps[0]), Y(s.gps[1]), 5, 0, 7); g.fill(); g.stroke();
    // 플레이어 + 보는 방향
    const pxs = X(s.player[0]), pys = Y(s.player[1]), yaw = s.yaw, dx = -Math.cos(yaw), dz = -Math.sin(yaw), ang = Math.atan2(dz, dx);
    const cone = g.createRadialGradient(pxs, pys, 0, pxs, pys, 34); cone.addColorStop(0, 'rgba(127,233,242,.55)'); cone.addColorStop(1, 'rgba(127,233,242,0)');
    g.fillStyle = cone; g.beginPath(); g.moveTo(pxs, pys); g.arc(pxs, pys, 34, ang - 0.5, ang + 0.5); g.closePath(); g.fill();
    g.fillStyle = '#7FE9F2'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(pxs, pys, 6, 0, 7); g.fill(); g.stroke();
    g.restore();
    return satDrawn;
  }

  M.init = function (opts) {
    mini = opts.mini; mg = mini.getContext('2d'); full = opts.full; fg = full.getContext('2d');
    M.onWalk = opts.onWalk; M.onSite = opts.onSite;
    onChange = () => { if (fullOn) drawFull(); };
    opts.miniBtn.onclick = () => M.open();
    opts.close.onclick = () => M.close();
    opts.modeBtns.forEach(b => b.onclick = () => { mode = b.dataset.mode; opts.modeBtns.forEach(x => x.setAttribute('aria-pressed', x === b)); drawFull(); });
    opts.zoomIn.onclick = () => { view.mpp = Math.max(0.15, view.mpp / 1.5); drawFull(); };
    opts.zoomOut.onclick = () => { view.mpp = Math.min(6, view.mpp * 1.5); drawFull(); };
    opts.me.onclick = () => { view.cx = st.player[0]; view.cz = st.player[1]; drawFull(); };
    M.list = opts.list; M.attr = opts.attr;
    // 전체 지도: 끌어서 이동, 휠·두 손가락으로 확대, 탭하면 그곳으로 걷기
    const pts = new Map(); let lastD = 0, down = null;
    full.addEventListener('pointerdown', e => { full.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); down = pts.size === 1 ? { x: e.clientX, y: e.clientY, moved: false } : null; });
    full.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return; const prev = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) down.moved = true;
      if (pts.size === 1) { view.cx -= (e.clientX - prev[0]) * view.mpp; view.cz -= (e.clientY - prev[1]) * view.mpp; drawFull(); }
      else if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (lastD) { view.mpp = Math.max(0.15, Math.min(6, view.mpp * lastD / d)); drawFull(); } lastD = d; }
    });
    const up = e => {
      if (down && !down.moved && pts.size === 1) {
        const r = full.getBoundingClientRect(), x = view.cx + (e.clientX - r.left - r.width / 2) * view.mpp, z = view.cz + (e.clientY - r.top - r.height / 2) * view.mpp;
        const hit = st.sites.find(p => Math.hypot(p.x - x, p.z - z) < Math.max(p.rim, 6 * view.mpp));
        if (hit) M.onSite && M.onSite(hit.key); else M.onWalk && M.onWalk(x, z);
      }
      pts.delete(e.pointerId); lastD = 0; down = null;
    };
    full.addEventListener('pointerup', up); full.addEventListener('pointercancel', up);
    full.addEventListener('wheel', e => { e.preventDefault(); view.mpp = Math.max(0.15, Math.min(6, view.mpp * (e.deltaY > 0 ? 1.15 : 0.87))); drawFull(); }, { passive: false });
    window.addEventListener('resize', () => fullOn && drawFull());
  };
  // s: { anchor, map, player:[x,z], gps:[x,z,R], sites:[{key,x,z,rim,D,active}], yaw }
  M.update = function (s) {
    st = s; if (!mini) return;
    const dpr = Math.min(2, devicePixelRatio || 1), w = mini.clientWidth, h = mini.clientHeight;
    if (mini.width !== w * dpr) { mini.width = w * dpr; mini.height = h * dpr; }
    mg.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(mg, w, h, { cx: s.player[0], cz: s.player[1], mpp: 1.1 }, true, true);
    if (fullOn) drawFull();
  };
  function drawFull() {
    if (!st) return;
    const dpr = Math.min(2, devicePixelRatio || 1), w = full.clientWidth, h = full.clientHeight;
    if (full.width !== Math.round(w * dpr) || full.height !== Math.round(h * dpr)) { full.width = w * dpr; full.height = h * dpr; }
    fg.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sat = draw(fg, w, h, view, mode === 'sat', false);
    M.attr.textContent = (sat ? '위성사진 © Esri, Maxar, Earthstar Geographics · ' : (mode === 'sat' ? '위성사진을 불러올 수 없어 지도 데이터로 표시 · ' : '')) + (st.map && st.map.source === 'osm' ? '지도 © OpenStreetMap 기여자' : '지도: 위치 기반 생성');
  }
  M.open = function () {
    if (!st) return; fullOn = true; view = { cx: st.player[0], cz: st.player[1], mpp: 0.55 };
    document.getElementById('mapFull').classList.add('open'); drawFull(); M.renderList && M.renderList();
  };
  M.close = function () { fullOn = false; document.getElementById('mapFull').classList.remove('open'); };
  M.isOpen = () => fullOn;
  M.focusSite = (x, z) => { view.cx = x; view.cz = z; drawFull(); };
})(window.DD);
