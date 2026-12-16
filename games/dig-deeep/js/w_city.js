// DIG DEEEP – 도시: 바닥 지도(잔디·인도·연석·횡단보도·주차장·맨홀·물가), 건물(용도별 외장·옥상 설비·상가 차양),
// 나무 3종+덤불, 물(잔물결·하늘 반사), 가로등, 차량, 행인(구덩이 구경), 새(굴착 소리에 날아오름)
(function (DD) {
  const W = DD.World, _ = W._;
  const LAWN = _.LAWN = '#74A355';
  let groundMesh, cars = [], peds = [], birds = [], ground = [], treeUniform = { value: 0 }, waterMesh = null;
  function inPoly(x, z, pts) { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if (((a[1] > z) !== (b[1] > z)) && (x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1] + 1e-9) + a[0])) c = !c; } return c; }
  _.inPoly = inPoly;
  // 구덩이 부지(원) 근처에는 나무·가로등을 두지 않음
  const insideLot = (x, z, m) => (_.pitCircles || []).some(p => Math.hypot(x - p.x, z - p.z) < p.r + (m || 0));
  let lastMap = null, buildingMeshes = [], vehSegs = [];
  const isVeh = r => r.type !== 'water' && r.w >= 4.5 && !/footway|path|cycleway|steps|pedestrian/.test(r.type);
  // 점에서 가장 가까운 차도까지 거리(차도 폭 절반을 뺀 값)
  function roadGap(x, z) { let best = 1e9; for (const s of vehSegs) { const dx = s[2] - s[0], dz = s[3] - s[1], L2 = dx * dx + dz * dz || 1; let t = ((x - s[0]) * dx + (z - s[1]) * dz) / L2; t = Math.max(0, Math.min(1, t)); const d = Math.hypot(x - s[0] - dx * t, z - s[1] - dz * t) - s[4] / 2; if (d < best) best = d; } return best; }

  W.setMap = function (map) {
    const g0 = _.cityGroup; while (g0.children.length) { const m = g0.children.pop(); m.traverse && m.traverse(o => o.geometry && o.geometry.dispose()); }
    cars = []; peds = []; birds = []; ground = []; waterMesh = null;
    const { SIZE, HALF, TEX } = _; lastMap = map; buildingMeshes = [];
    prepBridges(map);
    vehSegs = []; map.roads.filter(r => isVeh(r) && !r.deck).forEach(r => { for (let i = 1; i < r.pts.length; i++) vehSegs.push([r.pts[i - 1][0], r.pts[i - 1][1], r.pts[i][0], r.pts[i][1], r.w]); });
    const tex = paintGround(map);
    _.groundTex = tex; _.whiteUV = [2 / TEX, 1 - 2 / TEX];
    if (!_.groundMat) _.groundMat = new THREE.MeshLambertMaterial({ map: tex }); else { _.groundMat.map = tex; _.groundMat.needsUpdate = true; }
    _.pitMat && (_.pitMat.map = tex, _.pitMat.needsUpdate = true);
    buildObstacles(map); groundMesh = null; W.rebuildGround();
    // 트럭이 드나들 도로 지점
    _.roadPts = []; map.roads.filter(r => r.type !== 'water' && r.w >= 5).forEach(r => r.pts.forEach((p, i) => { if (i) { const q = r.pts[i - 1]; for (let t = 0; t < 1; t += 0.2) _.roadPts.push([q[0] + (p[0] - q[0]) * t, q[1] + (p[1] - q[1]) * t]); } }));
    buildWater(map); buildBuildings(map); buildBridges(); buildTrees(map); buildProps(map); buildStreetFurniture(map); buildScreens(map); buildLabels(map); buildPeds(map); buildBirds();
    if (W.setSkyline && isFinite(map.lat) && isFinite(map.lon)) W.setSkyline(map.lat, map.lon);
    _.applySky(true);
  };

  // ── 다리·고가도로·육교(OSM bridge=*): 이어진 다리 구간을 한 줄로 묶어 높이 곡선을 만들고 3D 상판·거더·난간·교각으로 세운다
  // 높이: 강(물 면) 위 긴 다리 14m, 개울 3m, 길·철도를 넘으면 5.6m(육교·고가), 그 밖 1m. 양 끝은 땅에 닿게 완만히 오르내림
  function prepBridges(map) {
    _.decks = [];
    const items = map.roads.filter(r => r.bridge && r.type !== 'water' && r.pts.length >= 2).map(r => ({ r, rail: false }))
      .concat((map.rails || []).filter(r => r.bridge && r.pts.length >= 2).map(r => (r.w = r.w || 4.4, { r, rail: true })));
    if (!items.length) return;
    const key = p => Math.round(p[0] * 2) + ',' + Math.round(p[1] * 2), ends = new Map();
    items.forEach((it, i) => { [0, it.r.pts.length - 1].forEach(k => { const q = key(it.r.pts[k]); if (!ends.has(q)) ends.set(q, []); ends.get(q).push(i); }); });
    const used = new Set();
    const wet = (x, z) => map.water.some(p => inPoly(x, z, p)) || map.roads.some(r => r.type === 'water' && r.pts.some((p, i) => i && segD(x, z, r.pts[i - 1], p) < r.w / 2));
    const ground = map.roads.filter(r => !r.bridge && r.type !== 'water' && isVeh(r)).concat((map.rails || []).filter(r => !r.bridge));
    items.forEach((it0, i0) => {
      if (used.has(i0)) return; used.add(i0);
      // 앞뒤로 이어 붙이기(같은 종류·끝점 공유가 하나뿐일 때)
      const chain = [{ i: i0, rev: false }];
      const grow = atEnd => { for (;;) { const e = atEnd ? chain[chain.length - 1] : chain[0], p = items[e.i].r.pts, tip = (e.rev !== atEnd) ? p[p.length - 1] : p[0]; const nb = (ends.get(key(tip)) || []).filter(j => !used.has(j) && items[j].rail === it0.rail); if (nb.length !== 1) return; const j = nb[0], q = items[j].r.pts, startHere = key(q[0]) === key(tip); used.add(j); const rev = atEnd ? !startHere : startHere; atEnd ? chain.push({ i: j, rev }) : chain.unshift({ i: j, rev }); } };
      grow(true); grow(false);
      // 체인 좌표와 누적 거리
      let S = 0; const segs = chain.map(c => { const r = items[c.i].r, n = r.pts.length, sv = new Array(n); const ord = c.rev ? [...Array(n).keys()].reverse() : [...Array(n).keys()]; ord.forEach((k, m) => { if (m) { const a = r.pts[ord[m - 1]], b = r.pts[k]; S += Math.hypot(b[0] - a[0], b[1] - a[1]); } sv[k] = S; }); return { r, sv }; });
      const L = S; if (L < 4) return;
      const at = s => { for (const g of segs) { const r = g.r; for (let k = 1; k < r.pts.length; k++) { const a = g.sv[k - 1], b = g.sv[k], lo = Math.min(a, b), hi = Math.max(a, b); if (s >= lo - 1e-6 && s <= hi + 1e-6) { const t = hi - lo < 1e-6 ? 0 : (s - a) / (b - a); return [r.pts[k - 1][0] + (r.pts[k][0] - r.pts[k - 1][0]) * t, r.pts[k - 1][1] + (r.pts[k][1] - r.pts[k - 1][1]) * t]; } } } return null; };
      // 필요한 여유 높이
      let H = 1, wetN = 0; const w0 = items[i0].r.w;
      for (let s = 0; s <= L; s += 4) { const p = at(s); if (!p) continue; if (wet(p[0], p[1])) wetN++; if (ground.some(r => r !== items[i0].r && r.pts.some((q, k) => k && segD(p[0], p[1], r.pts[k - 1], q) < (r.w || 4) / 2 + w0 / 2 + 0.5))) H = Math.max(H, 5.6); }
      if (wetN) H = Math.max(H, L > 150 ? 14 : 3);
      // 땅 위로 길게 이어지는 고가(지하철 2호선 성수·신림 구간, 내부순환로 같은 도시고속도로): 8.5m. 지도 끝에 닿은 쪽은 계속 이어지므로 내려오지 않음
      // 끝이 다른 다리 구간과 이어지면(역 구간에서 갈라지는 고가 등) 그쪽도 내려오지 않음
      const p0 = at(0), p1 = at(L), edge = p => Math.abs(p[0]) > _.HALF - 25 || Math.abs(p[1]) > _.HALF - 25 || (ends.get(key(p)) || []).length > 1, e0 = edge(p0), e1 = edge(p1);
      const ly = Math.max(...chain.map(c => items[c.i].r.ly || 0));
      if (!wetN && ly >= 2) H = Math.max(H, 4 + 2.2 * Math.min(ly, 4));
      else if (!wetN && (L > 180 || (e0 || e1) && L > 90) && (it0.rail || /motorway|trunk|primary/.test(items[i0].r.type || ''))) H = Math.max(H, 8.5);
      const g0 = _.T(p0[0], p0[1]), g1 = _.T(p1[0], p1[1]), Lr = Math.min(L / 2.4, Math.max(8, H * 4.5));
      const sm = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
      const yAt = s => { const p = at(Math.max(0, Math.min(L, s))) || p0; const base = g0 + (g1 - g0) * s / L + H * (e0 ? 1 : sm(s / Lr)) * (e1 ? 1 : sm((L - s) / Lr)); return Math.max(base, _.T(p[0], p[1]) + 0.25); };
      const deck = { segs, L, H, yAt, rail: it0.rail };
      _.decks.push(deck);
      segs.forEach(g => { g.r.deck = deck; g.r.sv = g.sv; g.r.deckY = (k, t, Lseg) => yAt(g.sv[k - 1] + (g.sv[k] - g.sv[k - 1]) * t / Lseg); });
    });
  }
  function segD(x, z, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2)); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); }
  // 상판 노면 텍스처(차로 수·일방통행·보행·철도별로 하나씩, 길이 방향 8m 반복)
  const deckTexC = {};
  function deckTex(r, rail) {
    const veh = !rail && isVeh(r), lanes = veh ? (r.lanes || Math.max(1, Math.round((r.w - 0.6) / 3.25))) : 0, k = rail ? 'rail' : veh ? lanes + '|' + (r.oneway ? 1 : 0) : 'foot';
    if (deckTexC[k]) return deckTexC[k];
    const W = 128, Hh = 256, c = document.createElement('canvas'); c.width = W; c.height = Hh; const g = c.getContext('2d'), R = DD.rng(77);
    if (rail) { g.fillStyle = '#8E8476'; g.fillRect(0, 0, W, Hh); for (let i = 0; i < 900; i++) { g.fillStyle = R() < 0.5 ? 'rgba(60,54,48,.35)' : 'rgba(200,190,170,.3)'; g.fillRect(R() * W, R() * Hh, 2, 2); } g.fillStyle = '#6B5A48'; for (let y = 4; y < Hh; y += 19) g.fillRect(W * 0.18, y, W * 0.64, 8); g.fillStyle = '#5A5F64'; g.fillRect(W * 0.32, 0, 4, Hh); g.fillRect(W * 0.66, 0, 4, Hh); }
    else if (!veh) { g.fillStyle = '#B9B1A1'; g.fillRect(0, 0, W, Hh); g.fillStyle = 'rgba(110,100,86,.25)'; for (let v = 0; v < Hh; v += 16) g.fillRect(0, v, W, 1); for (let v = 0; v < W; v += 16) g.fillRect(v, 0, 1, Hh); }
    else {
      g.fillStyle = '#5E6266'; g.fillRect(0, 0, W, Hh); for (let i = 0; i < 1400; i++) { g.fillStyle = R() < 0.5 ? 'rgba(30,32,36,.25)' : 'rgba(160,162,160,.18)'; g.fillRect(R() * W, R() * Hh, 1.5, 1.5); }
      const lw = W / lanes; g.fillStyle = 'rgba(240,240,236,.9)'; g.fillRect(2, 0, 2, Hh); g.fillRect(W - 4, 0, 2, Hh);
      for (let i = 1; i < lanes; i++) { const x = i * lw; if (!r.oneway && i === lanes / 2) { g.fillStyle = '#E0B23C'; if (lanes >= 4) { g.fillRect(x - 3, 0, 2, Hh); g.fillRect(x + 1, 0, 2, Hh); } else g.fillRect(x - 1, 0, 2, Hh); g.fillStyle = 'rgba(240,240,236,.9)'; } else g.fillRect(x - 1, 0, 2, Hh * 3 / 8); }
      if (!r.oneway && lanes % 2) { g.fillStyle = '#E0B23C'; g.fillRect(W / 2 - 1, 0, 2, Hh); }
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace; else t.encoding = THREE.sRGBEncoding;
    return (deckTexC[k] = new THREE.MeshLambertMaterial({ map: t }));
  }
  function buildBridges() {
    if (!_.decks || !_.decks.length) return;
    const conc = [], under = [], wallC = [], metal = [], tops = new Map(), lampP = [], lampH = [];
    const quad = (arr, a, b, c, d) => arr.push(...a, ...b, ...c, ...a, ...c, ...d);
    _.decks.forEach(D => {
      D.segs.forEach(g => {
        const r = g.r, n = r.pts.length, veh = !D.rail && isVeh(r), W2 = r.w / 2 + (veh ? 0.6 : 0.3), gird = veh ? (D.H > 8 ? 2.2 : 1.3) : D.rail ? 1.6 : 0.7;
        // 4m 간격으로 다시 나눈 중심선
        const P = []; for (let k = 1; k < n; k++) { const a = r.pts[k - 1], b = r.pts[k], Ls = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.ceil(Ls / 4)); for (let j = k === 1 ? 0 : 1; j <= m; j++) { const t = j / m; P.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, g.sv[k - 1] + (g.sv[k] - g.sv[k - 1]) * t]); } }
        // 월드 밖 부분은 잘라낸다
        const Q = P.filter(p => Math.abs(p[0]) < _.HALF + 40 && Math.abs(p[1]) < _.HALF + 40); if (Q.length < 2) return;
        const side = i => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]; };
        const top = tops.get(deckTex(r, D.rail)) || (tops.set(deckTex(r, D.rail), { pos: [], uv: [] }), tops.get(deckTex(r, D.rail)));
        for (let i = 1; i < Q.length; i++) {
          const A = Q[i - 1], B = Q[i], na = side(i - 1), nb = side(i), ya = D.yAt(A[2]), yb = D.yAt(B[2]);
          const AL = [A[0] + na[0] * W2, ya, A[1] + na[1] * W2], AR = [A[0] - na[0] * W2, ya, A[1] - na[1] * W2], BL = [B[0] + nb[0] * W2, yb, B[1] + nb[1] * W2], BR = [B[0] - nb[0] * W2, yb, B[1] - nb[1] * W2];
          const dn = (p, h) => [p[0], p[1] - h, p[2]], up = (p, h) => [p[0], p[1] + h, p[2]];
          // 상판(노면): 왼쪽 → 오른쪽이 u 0→1, 길이 방향 v = s/8
          top.pos.push(...AR, ...BR, ...BL, ...AR, ...BL, ...AL); const va = A[2] / 8, vb = B[2] / 8; top.uv.push(1, va, 1, vb, 0, vb, 1, va, 0, vb, 0, va);
          quad(conc, AL, BL, dn(BL, gird), dn(AL, gird)); quad(conc, BR, AR, dn(AR, gird), dn(BR, gird));
          quad(under, dn(AR, gird), dn(AL, gird), dn(BL, gird), dn(BR, gird));
          // 난간: 차도는 콘크리트 방호벽, 보행·철도는 금속 난간
          const rh = veh ? 0.85 : 1.1, arr = veh ? wallC : metal;
          quad(arr, AL, BL, up(BL, rh), up(AL, rh)); quad(arr, BR, AR, up(AR, rh), up(BR, rh));
          const inL = p => [p[0] - na[0] * 0.25, p[1], p[2] - na[1] * 0.25];
          quad(arr, up(AL, rh), up(BL, rh), up([BL[0] - nb[0] * 0.25, BL[1], BL[2] - nb[1] * 0.25], rh), up(inL(AL), rh));
        }
        // 다리 가로등: 양쪽 난간에 약 30m 간격, 차도 쪽으로 팔을 뻗은 등(마포대교 등 한강 다리 모습)
        if (veh && r.w >= 7) Q.forEach((p, i) => { const s = p[2]; if (Math.abs(s - Math.round(s / 30) * 30) > 2 || s < 6 || s > D.L - 6) return; const nn = side(i), y = D.yAt(s); [1, -1].forEach(sd => { const x = p[0] + nn[0] * (W2 - 0.25) * sd, z = p[1] + nn[1] * (W2 - 0.25) * sd, ry = -Math.atan2(nn[1], nn[0]); lampP.push(cylAt(0.11, 9, x, y + 4.5, z, '#7C878C')); lampP.push(boxAt(2.2, 0.12, 0.12, x - nn[0] * sd * 1.0, y + 9, z - nn[1] * sd * 1.0, ry, '#7C878C')); lampH.push([x - nn[0] * sd * 2.0, y + 8.85, z - nn[1] * sd * 2.0]); }); });
        // 교각: 체인 거리 기준 일정 간격, 땅에서 충분히 떠 있는 곳만
        const step = veh ? (D.H > 8 ? 42 : 28) : 18, pw = veh ? Math.min(r.w * 0.55, 7) : 0.45, pd = veh ? 1.6 : 0.45;
        Q.forEach((p, i) => {
          const s = p[2]; if (Math.abs(s - Math.round(s / step) * step) > 2) return;
          const y = D.yAt(s) - gird, gy = _.Traw(p[0], p[1]) - 1.2; if (y - gy < 2.6) return;
          const nn = side(i), tx = nn[1], tz = -nn[0];
          const cols = veh && r.w > 14 ? [-r.w * 0.25, r.w * 0.25] : [0];
          cols.forEach(o => {
            const cx = p[0] + nn[0] * o, cz = p[1] + nn[1] * o, hw = (veh && r.w > 14 ? pw * 0.5 : pw) / 2, hd = pd / 2;
            const c4 = [[hw, hd], [-hw, hd], [-hw, -hd], [hw, -hd]].map(([a, b]) => [cx + nn[0] * a + tx * b, cz + nn[1] * a + tz * b]);
            for (let j = 0; j < 4; j++) { const a = c4[j], b = c4[(j + 1) % 4]; quad(conc, [a[0], y, a[1]], [b[0], y, b[1]], [b[0], gy, b[1]], [a[0], gy, a[1]]); }
          });
          // 기둥 위 받침보
          if (veh) { const hw = W2 * 0.9, hd = 1.1, c4 = [[hw, hd], [-hw, hd], [-hw, -hd], [hw, -hd]].map(([a, b]) => [p[0] + nn[0] * a + tx * b, p[1] + nn[1] * a + tz * b]); for (let j = 0; j < 4; j++) { const a = c4[j], b = c4[(j + 1) % 4]; quad(conc, [a[0], y, a[1]], [b[0], y, b[1]], [b[0], y - 1.1, b[1]], [a[0], y - 1.1, a[1]]); } quad(under, [c4[0][0], y - 1.1, c4[0][1]], [c4[1][0], y - 1.1, c4[1][1]], [c4[2][0], y - 1.1, c4[2][1]], [c4[3][0], y - 1.1, c4[3][1]]); }
        });
      });
    });
    const mk = (pos, mat, uv) => { if (!pos.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; m.userData.bridge = true; _.cityGroup.add(m); };
    const M = (c) => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide });
    mk(conc, M('#B3AEA4')); mk(under, M('#7D7A74')); mk(wallC, M('#D6D1C6')); mk(metal, M('#6F7E86'));
    tops.forEach((v, mat) => { mat.side = THREE.DoubleSide; mk(v.pos, mat, v.uv); });
    if (lampP.length) { const m = new THREE.Mesh(merge(lampP), new THREE.MeshLambertMaterial({ vertexColors: true })); m.castShadow = true; m.userData.bridge = true; _.cityGroup.add(m); }
    if (lampH.length) { const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.7, 0.18, 0.35), _.lampMat, lampH.length), M4 = new THREE.Matrix4(); lampH.forEach((h, i) => { M4.makeTranslation(h[0], h[1], h[2]); im.setMatrixAt(i, M4); }); im.frustumCulled = false; _.cityGroup.add(im); }
  }
  // 다리 상판 위인가(가로등·행인 등이 다리 밑 땅에 놓이지 않게)
  function onDeck(x, z) { for (const D of _.decks || []) for (const g of D.segs) { const r = g.r; for (let k = 1; k < r.pts.length; k++) if (segD(x, z, r.pts[k - 1], r.pts[k]) < r.w / 2 + 1) return true; } return false; }
  // ── 바닥 그림(2048² 캔버스, 1px ≈ 0.35m) ──────────────────────
  // 실제 지도(OSM)일 때 기본 바닥은 위성사진 식생 + 건물·도로 밀도로 정한다: 도심은 포장, 식생이 보이는 곳만 잔디
  function boxBlur(a, N, r) { const t = new Float32Array(a.length), o = new Float32Array(a.length); for (let j = 0; j < N; j++) { let s = 0; for (let i = -r; i <= r; i++) s += a[j * N + Math.max(0, Math.min(N - 1, i))]; for (let i = 0; i < N; i++) { t[j * N + i] = s / (2 * r + 1); s += a[j * N + Math.min(N - 1, i + r + 1)] - a[j * N + Math.max(0, i - r)]; } } for (let i = 0; i < N; i++) { let s = 0; for (let j = -r; j <= r; j++) s += t[Math.max(0, Math.min(N - 1, j)) * N + i]; for (let j = 0; j < N; j++) { o[j * N + i] = s / (2 * r + 1); s += t[Math.min(N - 1, j + r + 1) * N + i] - t[Math.max(0, j - r) * N + i]; } } return o; }
  function lawnMask(map) {
    const N = 180, C = 4, H = N * C / 2, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = 'round';
    const tp = p => [(p[0] + H) / C, (p[1] + H) / C];
    map.buildings.forEach(b => { if (b.mh > 2.5) return; g.beginPath(); b.pts.forEach((p, i) => { const q = tp(p); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.closePath(); g.fill(); });
    map.roads.forEach(r => { if (r.type === 'water' || !isVeh(r)) return; g.lineWidth = (r.w + 6) / C; g.beginPath(); r.pts.forEach((p, i) => { const q = tp(p); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.stroke(); });
    const d = g.getImageData(0, 0, N, N).data, den = new Float32Array(N * N); for (let i = 0; i < den.length; i++) den[i] = d[i * 4] / 255;
    const D = boxBlur(boxBlur(den, N, 6), N, 4); let m;
    if (map.sat) {
      const gk = new Float32Array(N * N); for (let i = 0; i < gk.length; i++) gk[i] = map.sat.green[i] * map.sat.known[i];
      const G = boxBlur(gk, N, 2), K = boxBlur(map.sat.known, N, 2);
      m = new Float32Array(N * N); for (let i = 0; i < m.length; i++) { const gr = G[i] / (K[i] + 0.04); m[i] = Math.max(Math.min(1, Math.max(0, (gr - 0.3) / 0.25)), Math.min(1, Math.max(0, (0.1 - D[i]) / 0.06))); }
    } else { m = new Float32Array(N * N); for (let i = 0; i < m.length; i++) m[i] = Math.min(1, Math.max(0, (0.2 - D[i]) / 0.08)); }
    const id = g.createImageData(N, N); for (let i = 0; i < m.length; i++) { id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = 255; id.data[i * 4 + 3] = Math.round(m[i] * 255); }
    g.clearRect(0, 0, N, N); g.putImageData(id, 0, 0); return c;
  }
  function paintGround(map) {
    const { SIZE, HALF, TEX } = _;
    const cv = document.createElement('canvas'); cv.width = cv.height = TEX;
    const g = cv.getContext('2d'), S = TEX / SIZE, P = (x, z) => [(x + HALF) * S, (z + HALF) * S];
    const R = DD.rng(7);
    const path = (pts, gg) => { gg = gg || g; gg.beginPath(); pts.forEach((p, i) => { const q = P(p[0], p[1]); i ? gg.lineTo(q[0], q[1]) : gg.moveTo(q[0], q[1]); }); };
    const poly = (pts, fill, gg) => { gg = gg || g; path(pts, gg); gg.closePath(); gg.fillStyle = fill; gg.fill(); };
    const line = (pts, w, style, dash) => { path(pts); g.lineWidth = w * S; g.strokeStyle = style; g.lineCap = dash ? 'butt' : 'round'; g.lineJoin = 'round'; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]); };
    const ring = (pts, w, style) => line(pts.concat([pts[0]]), w, style);
    const pattern = (n, draw) => { const c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d'), n); return g.createPattern(c, 'repeat'); };
    const blob = (gg, n, r0, r1, cols) => { for (let i = 0; i < n; i++) { const x = R() * TEX, y = R() * TEX, r = r0 + R() * (r1 - r0), c = cols[Math.floor(R() * cols.length)], gr = gg.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c); gr.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); gg.fillStyle = gr; gg.fillRect(x - r, y - r, r * 2, r * 2); } };
    // 잔디 층: 큰 얼룩(마른 곳·짙은 곳) → 중간 얼룩 → 잔결
    const lawnCv = document.createElement('canvas'); lawnCv.width = lawnCv.height = TEX; const lg = lawnCv.getContext('2d');
    lg.fillStyle = LAWN; lg.fillRect(0, 0, TEX, TEX);
    blob(lg, 110, 60, 240, ['rgba(178,176,98,.26)', 'rgba(56,112,60,.26)', 'rgba(118,166,82,.22)']);
    blob(lg, 900, 8, 46, ['rgba(64,122,56,.16)', 'rgba(196,212,138,.14)', 'rgba(150,146,92,.12)']);
    for (let i = 0; i < 30000; i++) { const x = R() * TEX, y = R() * TEX; lg.fillStyle = R() < 0.5 ? 'rgba(48,98,46,.2)' : 'rgba(212,230,166,.17)'; lg.fillRect(x, y, 1, 2 + R() * 2); }
    const lawnPat = g.createPattern(lawnCv, 'no-repeat');
    if (map.source === 'osm') {
      // 포장 바닥(큰 판석, 은은한 얼룩) 위에 잔디 판정 마스크만큼 잔디를 덮는다
      g.fillStyle = pattern(36, (c, n) => { const r2 = DD.rng(5); c.fillStyle = '#ADA697'; c.fillRect(0, 0, n, n); for (let y = 0; y < n; y += 9) for (let x = 0; x < n; x += 12) { c.fillStyle = 'rgba(' + (r2() < 0.5 ? '255,250,240' : '90,80,64') + ',' + (0.04 + r2() * 0.06) + ')'; c.fillRect(x + ((y / 9) % 2) * 6, y, 12, 9); } c.fillStyle = 'rgba(110,100,84,.16)'; for (let y = 0; y < n; y += 9) c.fillRect(0, y, n, 1); for (let y = 0; y < n; y += 9) for (let x = 0; x < n; x += 12) c.fillRect(x + ((y / 9) % 2) * 6, y, 1, 9); });
      g.fillRect(0, 0, TEX, TEX);
      blob(g, 140, 30, 140, ['rgba(120,108,88,.10)', 'rgba(250,246,236,.12)', 'rgba(140,136,120,.08)']);
      const mk = lawnMask(map), mc = document.createElement('canvas'); mc.width = mc.height = TEX; const mg = mc.getContext('2d');
      mg.imageSmoothingEnabled = true; mg.imageSmoothingQuality = 'high'; mg.drawImage(mk, 0, 0, TEX, TEX); mg.globalCompositeOperation = 'source-in'; mg.drawImage(lawnCv, 0, 0);
      g.drawImage(mc, 0, 0);
    } else g.drawImage(lawnCv, 0, 0);
    // 녹지 종류: 공원(잔디 깎은 줄무늬)·잔디·숲(짙은 녹음)·정원(꽃 점)·덤불·모래·운동장
    const greens = map.greens && map.greens.length ? map.greens : map.parks.map(p => ({ pts: p, kind: 'park' }));
    const GK = { park: 'rgba(92,160,74,.45)', grass: 'rgba(110,170,80,.2)', forest: 'rgba(52,96,48,.5)', scrub: 'rgba(96,120,60,.4)', garden: 'rgba(98,160,76,.35)', pitch: 'rgba(80,150,70,.5)' };
    // 광장과 녹지는 넓은 것부터 칠해, 광장 안 잔디밭(서울광장 등)이나 공원 안 광장이 위에 오게 한다
    const pArea = p => { let A = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) A += (p[j][0] + p[i][0]) * (p[j][1] - p[i][1]); return Math.abs(A / 2); };
    const drawGreen = gr => {
      const p = gr.pts; if (p.length < 3) return;
      if (gr.kind === 'sand') { poly(p, '#CBBD99'); ring(p, 0.6, 'rgba(150,130,90,.4)'); return; }
      poly(p, lawnPat); poly(p, GK[gr.kind] || GK.grass);
      g.save(); path(p); g.closePath(); g.clip();
      if (gr.kind === 'park' || gr.kind === 'pitch') { const a = Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]), c = P(p[0][0], p[0][1]); g.translate(c[0], c[1]); g.rotate(a); g.fillStyle = 'rgba(206,228,150,.11)'; for (let v = -400; v < 400; v += 12) g.fillRect(-600 * S, v * S, 1200 * S, 6 * S); }
      else if (gr.kind === 'forest' || gr.kind === 'scrub') { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; p.forEach(q => { a = Math.min(a, q[0]); b = Math.max(b, q[0]); c = Math.min(c, q[1]); d = Math.max(d, q[1]); }); for (let i = 0; i < (b - a) * (d - c) / 6 && i < 4000; i++) { const q = P(a + R() * (b - a), c + R() * (d - c)); g.fillStyle = R() < 0.5 ? 'rgba(40,70,36,.22)' : 'rgba(150,140,90,.16)'; g.beginPath(); g.arc(q[0], q[1], (1 + R() * 2.5) * S, 0, 7); g.fill(); } }
      else if (gr.kind === 'garden') { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; p.forEach(q => { a = Math.min(a, q[0]); b = Math.max(b, q[0]); c = Math.min(c, q[1]); d = Math.max(d, q[1]); }); const FL = ['rgba(214,96,86,.7)', 'rgba(236,206,96,.7)', 'rgba(246,240,230,.7)', 'rgba(170,110,170,.6)']; for (let i = 0; i < (b - a) * (d - c) / 3 && i < 3000; i++) { const q = P(a + R() * (b - a), c + R() * (d - c)); g.fillStyle = FL[Math.floor(R() * FL.length)]; g.fillRect(q[0], q[1], 1.5, 1.5); } }
      // 위성에서 뚜렷이 보이고 녹지가 아니며 채도가 낮은 칸(판석·보도블록)이 모인 곳은 포장 광장 — 마로니에공원처럼 '공원'이지만 바닥이 돌인 곳. 마른 잔디는 채도가 높아 제외
      const SC = map.sat; if (SC && SC.sat && /^(park|garden|grass)$/.test(gr.kind)) { const SN = SC.N, C = SC.cell, H0 = SN * C / 2; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; p.forEach(q => { a = Math.min(a, q[0]); b = Math.max(b, q[0]); c = Math.min(c, q[1]); d = Math.max(d, q[1]); });
        const pav = k => SC.known[k] > 0.75 && SC.green[k] < 0.15 && SC.sat[k] <= 0.41; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = plazaPat;
        for (let j = Math.max(1, Math.floor((c + H0) / C)); j <= Math.min(SN - 2, Math.floor((d + H0) / C)); j++) for (let i = Math.max(1, Math.floor((a + H0) / C)); i <= Math.min(SN - 2, Math.floor((b + H0) / C)); i++) { let n = 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (pav((j + dj) * SN + i + di)) n++; if (n >= 6) { const q = P(i * C - H0, j * C - H0); g.fillRect(q[0], q[1], C * S + 0.5, C * S + 0.5); } } g.restore(); }
      g.restore(); ring(p, gr.kind === 'pitch' ? 0.25 : 1.2, gr.kind === 'pitch' ? 'rgba(250,250,245,.8)' : 'rgba(70,120,60,.3)');
    };
    // 보행 광장: 큰 판석 포장 + 테두리 돌
    const plazaPat = pattern(24, (c, n) => { const r2 = DD.rng(9); c.fillStyle = '#BDB4A2'; c.fillRect(0, 0, n, n); for (let y = 0; y < n; y += 6) for (let x = 0; x < n; x += 6) { c.fillStyle = 'rgba(' + (r2() < 0.5 ? '255,252,244' : '120,106,86') + ',' + (0.05 + r2() * 0.08) + ')'; c.fillRect(x, y, 6, 6); } c.fillStyle = 'rgba(120,108,90,.2)'; for (let v = 0; v < n; v += 6) { c.fillRect(0, v, n, 1); c.fillRect(v, 0, 1, n); } });
    const drawPlaza = p => { if (p.length < 3) return; poly(p, plazaPat); ring(p, 0.5, 'rgba(150,138,118,.5)'); };
    greens.map(gr => [pArea(gr.pts), () => drawGreen(gr)]).concat((map.plazas || []).map(p => [pArea(p), () => drawPlaza(p)])).sort((x, y) => y[0] - x[0]).forEach(e => e[1]());
    // 주차장: 아스팔트 + 주차 칸(2.5m × 5m, 통로 6m)
    (map.parking || []).forEach(p => {
      poly(p, '#7A7F83');
      g.save(); path(p); g.closePath(); g.clip();
      let best = 0, a = 0; for (let i = 1; i < p.length; i++) { const L = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (L > best) { best = L; a = Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0]); } }
      const c = P(p[0][0], p[0][1]); g.translate(c[0], c[1]); g.rotate(a); g.fillStyle = 'rgba(245,244,238,.8)';
      for (let v = -200; v < 200; v += 16) [v, v + 11].forEach(r0 => { for (let u = -200; u < 200; u += 2.5) g.fillRect(u * S, r0 * S, 1, 5 * S); g.fillRect(-200 * S, (r0 + (r0 === v ? 5 : 0)) * S, 400 * S, 1); });
      g.restore(); ring(p, 0.6, '#E6E1D6');
    });
    // 물가: 모래·진흙 둔치 → 물풀 → 물(물빛은 3D 수면이 맡고 바닥은 짙게)
    const wl = map.roads.filter(r => r.type === 'water');
    // 큰 강(한강 등): 물가부터 사석(돌 쌓은 호안) 약 3m → 콘크리트 마감 턱 → 둔치 잔디. 작은 물은 모래·물풀 둔치
    const riprap = pattern(20, (c, n) => { const r2 = DD.rng(21); c.fillStyle = '#8C8A84'; c.fillRect(0, 0, n, n); for (let i = 0; i < 26; i++) { const x = r2() * n, y = r2() * n, r = 1.5 + r2() * 2.5; c.fillStyle = ['#A3A097', '#77756F', '#9A958A', '#B0ACA2'][Math.floor(r2() * 4)]; c.beginPath(); c.ellipse(x, y, r, r * 0.7, r2() * 3, 0, 7); c.fill(); } });
    map.water.forEach(p => { if (pArea(p) <= 30000) { ring(p, 10, '#A49C7E'); ring(p, 5, '#8E9474'); } }); wl.forEach(r => { line(r.pts, r.w + 10, '#A49C7E'); line(r.pts, r.w + 5, '#8E9474'); });
    map.water.forEach(p => poly(p, '#3C6F86')); wl.forEach(r => line(r.pts, r.w, '#3C6F86'));
    // 지상 철도: 자갈 도상 + 침목 + 레일 두 줄
    // 철도 부지(landuse=railway: 영등포·용산·청량리 역 구내): 자갈 바탕(위성에서 회갈색)
    const ballast = pattern(8, (c, n) => { c.fillStyle = '#9E978B'; c.fillRect(0, 0, n, n); const r2 = DD.rng(5); for (let i = 0; i < 26; i++) { c.fillStyle = r2() < 0.5 ? 'rgba(70,62,54,.25)' : 'rgba(230,225,215,.2)'; c.fillRect(r2() * n, r2() * n, 1, 1); } });
    (map.railAreas || []).forEach(p => poly(p, ballast));
    (map.rails || []).filter(r => !r.deck).forEach(r => { line(r.pts, 3.4, '#9A938A'); line(r.pts, 2.6, 'rgba(110,90,70,.55)', [0.25 * S, 0.45 * S]); [-0.72, 0.72].forEach(o => line(offsetLine(r.pts, o), 0.12, '#5E6266')); });
    // 도로: 인도(보도블록) → 연석 → 차도. 좁은 길은 보행로, 자전거길은 적갈색
    const roads = map.roads.filter(r => r.type !== 'water' && !r.deck), veh = roads.filter(isVeh), foot = roads.filter(r => !isVeh(r)), big = veh.filter(r => r.w >= 6);
    // 보행자 전용 거리(명동길·홍대 걷고싶은거리 등): 큰 화강석 판석(회색·분홍빛 섞임)
    const granite = pattern(24, (c, n) => { const r2 = DD.rng(17); for (let y = 0; y < n; y += 6) for (let x = 0; x < n; x += 12) { const o = (y / 6 % 2) * 6; c.fillStyle = ['#B9B2A8', '#C4B8AE', '#ABA59C', '#BFB9AF'][Math.floor(r2() * 4)]; c.fillRect((x + o) % n, y, 12, 6); } c.fillStyle = 'rgba(90,84,76,.35)'; for (let y = 0; y < n; y += 6) c.fillRect(0, y, n, 1); for (let y = 0; y < n; y += 6) for (let x = (y / 6 % 2) * 6; x < n; x += 12) c.fillRect(x, y, 1, 6); });
    const pave = pattern(8, (c, n) => { c.fillStyle = '#C2BAA8'; c.fillRect(0, 0, n, n); c.fillStyle = 'rgba(120,110,95,.22)'; c.fillRect(0, 0, n, 1); c.fillRect(0, 0, 1, n); c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(1, 1, 3, 3); });
    big.forEach(r => line(r.pts, r.w + (map.source === 'osm' ? 6.5 : 7.5), pave));
    // 큰길 보도 가운데를 따라 이어지는 노란 선형 점자블록(이태원·종로 보도 사진)
    big.filter(r => r.w >= 10).forEach(r => [1, -1].forEach(sd => line(offsetLine(r.pts, sd * (r.w / 2 + 1.9)), 0.3, '#CFA73E')));
    // 공원·숲 안 산책로와 path/track은 마사토(누런 흙길) — 서울숲·공원 거리 사진 기준
    const woodG = (map.greens || []).filter(g => /^(park|forest|garden|scrub)$/.test(g.kind) && g.pts.length > 2);
    const dirtPath = r => { if (/^(path|track|bridleway)$/.test(r.type)) return true; if (r.type !== 'footway' || r.fw === 'sidewalk' || r.fw === 'crossing') return false; const m = r.pts[Math.floor(r.pts.length / 2)]; return woodG.some(g => inPoly(m[0], m[1], g.pts)); };
    foot.forEach(r => { if (r.type === 'cycleway') { line(r.pts, r.w + 0.5, '#E2DCCF'); line(r.pts, r.w, '#9C5E4F'); } else if (r.type === 'steps') { line(r.pts, r.w + 0.4, '#B8AE9C'); line(r.pts, r.w, '#D9D2C3'); line(r.pts, r.w, 'rgba(120,108,90,.5)', [0.12 * S, 0.3 * S]); } else if (r.type === 'pedestrian') { line(r.pts, r.w + 0.6, '#A79F92'); line(r.pts, r.w, granite); } else if (dirtPath(r)) { line(r.pts, r.w + 0.5, '#B9A47F'); line(r.pts, r.w, '#D6C39C'); } else { line(r.pts, r.w + 0.6, '#BDB4A2'); line(r.pts, r.w, pave); } });
    veh.forEach(r => line(r.pts, r.w + 1.0, '#ECE8DE'));
    const asph = pattern(16, (c, n) => { c.fillStyle = '#5D6368'; c.fillRect(0, 0, n, n); const r2 = DD.rng(3); for (let i = 0; i < 40; i++) { c.fillStyle = r2() < 0.5 ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.07)'; c.fillRect(r2() * n, r2() * n, 1, 1); } });
    veh.forEach(r => line(r.pts, r.w, r.w >= 6 ? asph : '#6C7276'));
    // 큰 강 호안은 강변 보행로(광장·보도) 위에 칠해 물가 끝이 돌 호안으로 끝나게
    map.water.forEach(p => { if (pArea(p) > 30000) { ring(p, 7.6, '#D3CEC2'); ring(p, 6.4, riprap); ring(p, 1.4, 'rgba(70,80,74,.55)'); } });
    // 노면표시(한국 기준): 중앙선 황색 실선(4차로 이상 복선), 차선 흰 점선(3m 칠·5m 띄움), 일방통행은 흰 점선만
    const YEL = '#E2B94C', WHT = 'rgba(244,242,236,.9)';
    big.forEach(r => {
      const lanes = r.lanes || Math.max(1, Math.round((r.w - 0.6) / 3.25)), two = !r.oneway;
      if (two && r.w >= 6.5) { if (lanes >= 4 || r.w >= 13) { line(offsetLine(r.pts, 0.22), 0.15, YEL); line(offsetLine(r.pts, -0.22), 0.15, YEL); } else line(r.pts, 0.15, YEL); }
      const per = two ? Math.max(1, Math.round(lanes / 2)) : lanes, lw = (two ? r.w / 2 : r.w) / per;
      for (let k = 1; k < per; k++) { if (two) { if (!(r.bus === 'c' && k === 1)) { line(offsetLine(r.pts, k * lw), 0.13, WHT, [3 * S, 5 * S]); line(offsetLine(r.pts, -k * lw), 0.13, WHT, [3 * S, 5 * S]); } } else if (!(r.bus && per > 1 && k === (r.bus === 'c' ? (r.oneway > 0 ? 1 : per - 1) : (r.oneway > 0 ? per - 1 : 1)))) line(offsetLine(r.pts, -r.w / 2 + k * lw), 0.13, WHT, [3 * S, 5 * S]); }
      // 버스전용차로(서울 중앙차로·가로변 차로): 일반 차로와의 경계는 청색 실선, 차로 안에 '버스전용' 글씨
      if (r.bus && per > 1) {
        const BLU = '#2F6FB8', lanesAt = []; // [경계 오프셋, 차로 가운데 오프셋, 진행 방향]
        if (two) { if (r.bus === 'c') lanesAt.push([lw, lw / 2, 1], [-lw, -lw / 2, -1]); else lanesAt.push([r.w / 2 - lw, r.w / 2 - lw / 2, 1], [-r.w / 2 + lw, -r.w / 2 + lw / 2, -1]); }
        else { const left = r.bus === 'c'; const sd = (left ? -1 : 1) * r.oneway; lanesAt.push([sd * (r.w / 2 - lw), sd * (r.w / 2 - lw / 2), r.oneway]); }
        lanesAt.forEach(([bo, co, dsg]) => {
          line(offsetLine(r.pts, bo), 0.32, BLU);
          const cl = offsetLine(r.pts, co);
          for (let i = 1; i < cl.length; i++) { const a = cl[i - 1], b = cl[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 24) continue; const ux = (b[0] - a[0]) / L * dsg, uz = (b[1] - a[1]) / L * dsg;
            for (let t = 14; t < L - 10; t += 60) { const q = P(a[0] + (b[0] - a[0]) * t / L, a[1] + (b[1] - a[1]) * t / L); g.save(); g.translate(q[0], q[1]); g.rotate(Math.atan2(uz, ux) + Math.PI / 2); g.fillStyle = 'rgba(244,242,236,.85)'; g.font = 'bold ' + Math.max(4, 1.5 * S) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('버스', 0, 0.95 * S); g.fillText('전용', 0, -0.95 * S); g.restore(); } }
        });
      }
      if (r.w >= 12) { line(offsetLine(r.pts, r.w / 2 - 0.5), 0.13, WHT); line(offsetLine(r.pts, -r.w / 2 + 0.5), 0.13, WHT); }
      // 진행 방향 화살표(차로마다, 약 45m 간격). 우측통행: 진행 방향의 오른쪽 차로
      const dirs = r.oneway ? [r.oneway] : (r.w >= 9 ? [1, -1] : []);
      dirs.forEach(dsg => { for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 30) continue; const ux = (b[0] - a[0]) / L * dsg, uz = (b[1] - a[1]) / L * dsg, rx = -uz, rz = ux; for (let t = 18; t < L - 12; t += 45) for (let k = 0; k < per; k++) { const off = r.oneway ? -r.w / 2 + (k + 0.5) * lw : (k + 0.5) * lw, x = a[0] + (b[0] - a[0]) * t / L + rx * off * (r.oneway ? dsg : 1), z = a[1] + (b[1] - a[1]) * t / L + rz * off * (r.oneway ? dsg : 1); arrow(x, z, ux, uz); } } });
    });
    // 교차로 안은 차선·중앙선·화살표를 그리지 않는다(실제 도로): 차도가 3갈래 이상 만나는 점 둘레를 아스팔트로 다시 덮음(차도 모양 안에서만)
    { const jm = new Map(), jk = p => Math.round(p[0] * 2) + ',' + Math.round(p[1] * 2); veh.forEach(r => r.pts.forEach((p, i) => { const k = jk(p); let e = jm.get(k); if (!e) jm.set(k, e = { x: p[0], z: p[1], n: 0, w: 0 }); e.n += (i === 0 || i === r.pts.length - 1) ? 1 : 2; e.w = Math.max(e.w, r.w); }));
      jm.forEach(e => { if (e.n < 3 || e.w < 6) return; const q = P(e.x, e.z); g.save(); g.beginPath(); g.arc(q[0], q[1], (e.w / 2 + 1.5) * S, 0, 7); g.clip(); veh.forEach(r => { if (r.pts.some(p => Math.abs(p[0] - e.x) < 80 && Math.abs(p[1] - e.z) < 80)) line(r.pts, r.w, r.w >= 6 ? asph : '#6C7276'); }); g.restore(); }); }
    function arrow(x, z, ux, uz) { const q = P(x, z); g.save(); g.translate(q[0], q[1]); g.rotate(Math.atan2(uz, ux)); g.fillStyle = 'rgba(244,242,236,.85)'; g.fillRect(-2.6 * S, -0.1 * S, 3.2 * S, 0.2 * S); g.beginPath(); g.moveTo(1.6 * S, 0); g.lineTo(0.5 * S, -0.5 * S); g.lineTo(0.5 * S, 0.5 * S); g.closePath(); g.fill(); g.restore(); }
    // 횡단보도: 흰 막대(폭 0.45m, 간격 0.45m) + 정지선(진입 차로 쪽, 3m 앞)
    // stop: 0 없음, 2 양방향(각 진입 차로 절반), ±1 일방통행(u 방향 기준 진행 방향, 전체 폭)
    const bars = (x, z, ux, uz, w, len, stop) => {
      const q = P(x, z); g.save(); g.translate(q[0], q[1]); g.rotate(Math.atan2(uz, ux)); g.fillStyle = 'rgba(244,242,236,.92)';
      for (let n = -w / 2 + 0.5; n <= w / 2 - 0.4; n += 0.9) g.fillRect(-len / 2 * S, (n - 0.22) * S, len * S, 0.45 * S);
      const hw = w / 2 - 0.3, back = (-len / 2 - 3.05) * S, front = (len / 2 + 2.6) * S;
      // 우측통행: +u로 가는 차는 오른쪽 절반(+y)을 달리며 -u 쪽에서 멈춘다
      if (stop === 2) { g.fillRect(back, 0, 0.45 * S, hw * S); g.fillRect(front, -hw * S, 0.45 * S, hw * S); }
      else if (stop === 1) g.fillRect(back, -hw * S, 0.45 * S, 2 * hw * S);
      else if (stop === -1) g.fillRect(front, -hw * S, 0.45 * S, 2 * hw * S);
      else if (stop === 3) g.fillRect(back, 0, 0.45 * S, hw * S);
      // 횡단보도 양끝 보도에 노란 점자블록(점형) 띠
      if (w >= 6) { g.fillStyle = '#D6AE3C'; [1, -1].forEach(sd => g.fillRect(-len / 2 * S, (sd > 0 ? w / 2 + 0.35 : -w / 2 - 0.95) * S, len * S, 0.6 * S)); g.fillStyle = 'rgba(120,90,20,.35)'; [1, -1].forEach(sd => { const y0 = sd > 0 ? w / 2 + 0.35 : -w / 2 - 0.95; for (let a = -len / 2 + 0.15; a < len / 2; a += 0.3) for (let b = 0.15; b < 0.6; b += 0.3) g.fillRect(a * S, (y0 + b) * S, Math.max(1, 0.1 * S), Math.max(1, 0.1 * S)); }); }
      g.restore();
    };
    const zebra = (x, z, ux, uz, w) => bars(x, z, -ux, -uz, w, 3, 3); // u는 교차로에서 멀어지는 방향: 들어오는 차(-u 진행)의 차로 절반에만 정지선
    const near = (x, z, list, d) => list.some(p => Math.hypot(p[0] - x, p[1] - z) < d);
    const nearestVeh = (x, z, maxD) => { let best = null; veh.forEach(r => { for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2)), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (d < maxD && (!best || d < best.d)) { const L = Math.sqrt(L2); best = { d, r, ux: dx / L, uz: dz / L, cx: a[0] + dx * t, cz: a[1] + dz * t }; } } }); return best; };
    const realX = [];
    // OSM 횡단보도 길(footway=crossing): 길 방향이 건너는 방향
    (map.crossWays || []).forEach(pts => { for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 2) continue; const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, rv = nearestVeh(mx, mz, 10), sx = rv ? rv.ux : -uz, sz = rv ? rv.uz : ux; bars(mx, mz, sx, sz, L, rv && rv.r.w >= 10 ? 5 : 4, rv && rv.r.w >= 9 ? (rv.r.oneway || 2) : 0); realX.push([mx, mz]); } });
    // OSM 횡단보도 점: 가장 가까운 차도를 가로지르게
    (map.crossings || []).forEach(c => {
      if (!c.node) { zebra(c.x, c.z, c.dir ? 0 : 1, c.dir ? 1 : 0, c.w || 9); return; }
      if (near(c.x, c.z, realX, 4)) return; const rv = nearestVeh(c.x, c.z, 5); if (!rv) return;
      bars(rv.cx, rv.cz, rv.ux, rv.uz, rv.r.w + 0.6, rv.r.w >= 10 ? 5 : 4, rv.r.w >= 9 ? (rv.r.oneway || 2) : 0); realX.push([rv.cx, rv.cz]);
    });
    _.realCrossings = realX;
    if (map.source === 'osm') {
      // 데이터에 횡단보도가 없는 큰 교차로에만 추정 횡단보도
      const nodes = new Map(); veh.forEach((r, ri) => r.pts.forEach((p, i) => { const k = Math.round(p[0]) + ',' + Math.round(p[1]); if (!nodes.has(k)) nodes.set(k, []); nodes.get(k).push([ri, i]); }));
      nodes.forEach(list => {
        const rs = new Set(list.map(a => a[0])); if (rs.size < 2) return; const maxW = Math.max(...[...rs].map(i => veh[i].w)); const p0 = veh[list[0][0]].pts[list[0][1]];
        if (near(p0[0], p0[1], realX, maxW / 2 + 22)) return;
        list.forEach(([ri, i]) => { const r = veh[ri]; if (r.w < 6) return; [i - 1, i + 1].forEach(j => { const q = r.pts[j], p = r.pts[i]; if (!q) return; const L = Math.hypot(q[0] - p[0], q[1] - p[1]), off = maxW / 2 + 3; if (L < off + 5) return; const ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L; zebra(p[0] + ux * off, p[1] + uz * off, ux, uz, r.w); }); });
      });
    }
    // 맨홀: 차로 위 약 30m 간격
    big.forEach(r => { for (let i = 1; i < r.pts.length; i++) { const [x0, z0] = r.pts[i - 1], [x1, z1] = r.pts[i], L = Math.hypot(x1 - x0, z1 - z0); if (L < 8) continue; const nx = -(z1 - z0) / L, nz = (x1 - x0) / L; for (let t = 10 + R() * 10; t < L - 4; t += 26 + R() * 12) { const off = (R() < 0.5 ? -1 : 1) * r.w * 0.22, q = P(x0 + (x1 - x0) * t / L + nx * off, z0 + (z1 - z0) * t / L + nz * off); g.fillStyle = '#3F4447'; g.beginPath(); g.arc(q[0], q[1], 0.5 * S + 0.5, 0, 7); g.fill(); g.strokeStyle = 'rgba(210,210,205,.55)'; g.lineWidth = 1; g.stroke(); } } });
    // 담장 밑 그림자 줄
    (map.barriers || []).forEach(b => { if (/wall/.test(b.kind)) line(b.pts.map(p => [p[0] + 0.6, p[1] + 0.6]), 1.4, 'rgba(30,50,40,.18)'); });
    // 건물 둘레 포장 띠와 바닥 그림자(띄운 캐노피는 옅은 그림자만)
    map.buildings.forEach(b => { if (b.part || b.mh > 2.5) return; ring(b.pts, 2.6, 'rgba(206,199,186,.9)'); });
    map.buildings.forEach(b => { if (b.part && !b.mh) return; poly(b.pts.map(p => [p[0] + 1.5, p[1] + 1.5]), b.mh > 2.5 ? 'rgba(30,60,50,.1)' : 'rgba(30,60,50,.2)'); });
    g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, 8, 8); // 구덩이 벽용 흰 칸(정점 색을 그대로 쓰기 위함)
    const tex = new THREE.CanvasTexture(cv); tex.anisotropy = _.renderer.capabilities.getMaxAnisotropy();
    return tex;
  }
  // 폴리라인을 진행 방향 오른쪽(+)으로 o m 평행 이동(꼭짓점은 양쪽 법선 평균)
  function offsetLine(pts, o) {
    return pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - (b[1] - a[1]) / L * o, p[1] + (b[0] - a[0]) / L * o]; });
  }

  // 지면: 지형 높이를 따르는 격자. 부지 자리는 셰이더에서 원형으로 뚫는다(구덩이 지형이 그 자리를 채움)
  // 가까이서 보면 흐려지지 않도록 월드 좌표 잡음으로 잔결을 더하고, 비(젖음)·눈(덮임)을 섞는다
  const pitU = { value: Array.from({ length: 16 }, () => new THREE.Vector3(0, 0, -1)) }, pitN = { value: 0 };
  _.GLSL_NOISE = 'float gh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(gh(i),gh(i+vec2(1.0,0.0)),f.x),mix(gh(i+vec2(0.0,1.0)),gh(i+vec2(1.0,1.0)),f.x),f.y);}\nfloat gfbm(vec2 p){p+=vec2(gn(p*0.6+3.1),gn(p*0.6+7.7))*1.6;float a=gn(p)*0.5;p=mat2(0.8,0.6,-0.6,0.8)*p*2.03+11.3;a+=gn(p)*0.3;p=mat2(0.8,0.6,-0.6,0.8)*p*2.01+4.7;return a+gn(p)*0.2;}\n';
  _.GLSL_GROUNDFX = ' { float dn = gn(vGW*0.9)*0.6 + gn(vGW*3.7)*0.4; diffuseColor.rgb *= 0.92 + dn*0.16;\n diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(0.74,0.77,0.82), uWet*0.85);\n float sn = smoothstep(0.38, 0.72, gfbm(vGW*0.22) + uSnow - 0.5);\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.85,0.87,0.9), sn*min(1.0,uSnow*1.3)*0.85); }\n';
  function holeShader(m) {
    m.onBeforeCompile = sh => {
      sh.uniforms.uPits = pitU; sh.uniforms.uPitN = pitN; sh.uniforms.uWet = _.groundFx.uWet; sh.uniforms.uSnow = _.groundFx.uSnow;
      sh.vertexShader = 'varying vec2 vGW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGW = (modelMatrix * vec4(position, 1.0)).xz;');
      sh.fragmentShader = 'uniform vec3 uPits[16]; uniform int uPitN; uniform float uWet; uniform float uSnow; varying vec2 vGW;\n' + _.GLSL_NOISE + sh.fragmentShader
        .replace('void main() {', 'void main() {\n for (int i = 0; i < 16; i++) { if (i >= uPitN) break; if (distance(vGW, uPits[i].xy) < uPits[i].z) discard; }')
        .replace('#include <map_fragment>', '#include <map_fragment>\n' + _.GLSL_GROUNDFX);
    };
    m.customProgramCacheKey = () => 'ddground2';
  }
  W.rebuildGround = function () {
    if (!_.groundMat) return;
    const { HALF, SIZE } = _;
    if (!_.groundMat.userData.hole) { holeShader(_.groundMat); _.groundMat.userData.hole = 1; _.groundMat.needsUpdate = true; }
    const pc = (_.pitCircles || []).slice(0, 16); pitN.value = pc.length; pc.forEach((p, i) => pitU.value[i].set(p.x, p.z, p.r - 0.05));
    if (!groundMesh) { const geo = new THREE.PlaneGeometry(SIZE, SIZE, 160, 160); geo.rotateX(-Math.PI / 2); groundMesh = new THREE.Mesh(geo, _.groundMat); groundMesh.receiveShadow = true; _.cityGroup.add(groundMesh); groundMesh.userData.keep = 1; }
    const pos = groundMesh.geometry.attributes.position, uv = groundMesh.geometry.attributes.uv, ws = _.wsink || (() => 0);
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i); pos.setY(i, _.T(x, z) - ws(x, z) * 1.8); uv.setXY(i, (x + HALF) / SIZE, 1 - (z + HALF) / SIZE); }
    pos.needsUpdate = true; uv.needsUpdate = true; groundMesh.geometry.computeVertexNormals(); groundMesh.geometry.computeBoundingSphere();
    // 부지와 겹치는 건물은 숨김(공사 중인 자리)
    buildingMeshes.forEach(b => { b.m.visible = !(_.pitCircles || []).some(p => b.x1 > p.x - p.r && b.x0 < p.x + p.r && b.z1 > p.z - p.r && b.z0 < p.z + p.r); b.extra.forEach(e => e.visible = b.m.visible); });
  };
  // 캐릭터를 가리는 건물은 반투명하게
  const fadeWall = new THREE.MeshLambertMaterial({ color: '#F2F4F2', transparent: true, opacity: 0.22, depthWrite: false }), fadeRoof = new THREE.MeshLambertMaterial({ color: '#9FD3B5', transparent: true, opacity: 0.22, depthWrite: false });
  let occT = 0;
  _.updaters.push(dt => {
    if (_.player) { seeU.uSeeP.value.set(_.player.position.x, _.player.position.y + 1.2, _.player.position.z); seeU.uSeeC.value.copy(_.camera.position); }
    occT += dt; if (occT < 0.15 || !_.player) return; occT = 0;
    const c = _.camera.position, p = _.player.position, cut = _.cam.mode === 'cut';
    buildingMeshes.forEach(b => {
      let hit = false;
      if (!cut && b.m.visible !== false) for (let i = 1; i < 24 && !hit; i++) { const t = i / 24, x = c.x + (p.x - c.x) * t, z = c.z + (p.z - c.z) * t, y = c.y + (p.y + 1 - c.y) * t; if (x > b.x0 - 0.5 && x < b.x1 + 0.5 && z > b.z0 - 0.5 && z < b.z1 + 0.5 && y < b.h + 1 && y > (b.y0 || -1e9) - 1 && (!b.pts || inPoly(x, z, b.pts))) hit = true; }
      // 큰 건물(역사·백화점·DDP)은 통째로 지우지 않고 캐릭터 쪽 시선만 점묘로 뚫는다
      if (hit && b.big && !b.see) { b.see = b.mat.map(m => { const c = seeThrough(m.clone()); m.emissiveMap && _.registerWindowMat && _.registerWindowMat(c); return c; }); }
      if (hit !== !!b.faded) { b.faded = hit; b.m.material = hit ? (b.big ? b.see : [fadeRoof, fadeWall]) : b.mat; if (b.big) return; b.m.castShadow = !hit; b.extra.forEach(e => { e.userData.hideOcc = hit; if (e.visible || hit === false) e.visible = !hit && b.m.visible; }); }
    });
  });
  let genBuild = null;
  W.refreshCityNearPits = function () { if (!lastMap) return; genBuild && genBuild(); _.cityGroup.children.filter(o => o.userData.tree || o.userData.prop).forEach(o => { _.cityGroup.remove(o); o.geometry && o.geometry.dispose(); }); buildTrees(lastMap); buildStreetFurniture(lastMap); buildScreens(lastMap); };

  // ── 이름표: 이름 있는 건물·광장·공원·큰길. 가까운 것만 몇 개 보이고 멀면 흐려짐(로드맵 표기 참고) ──
  let labels = [], labelsOn = true;
  W.setLabels = on => { labelsOn = on; labels.forEach(l => { l.s.visible = false; }); };
  function buildLabels(map) {
    labels.forEach(l => { l.s.material.map.dispose(); l.s.material.dispose(); _.cityGroup.remove(l.s); }); labels = [];
    const seen = new Set();
    (map.labels || []).forEach(L => {
      if (seen.has(L.name) || Math.abs(L.x) > _.HALF - 10 || Math.abs(L.z) > _.HALF - 10) return; seen.add(L.name);
      const road = L.kind === 'road', fs = 30, cv = document.createElement('canvas'), g = cv.getContext('2d');
      g.font = '600 ' + fs + 'px Pretendard, "Noto Sans KR", sans-serif'; const tw = Math.ceil(g.measureText(L.name).width), W2 = tw + 34, H2 = fs + 18; cv.width = W2; cv.height = H2;
      g.font = '600 ' + fs + 'px Pretendard, "Noto Sans KR", sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center';
      const r = H2 / 2; g.beginPath(); g.moveTo(r, 0); g.lineTo(W2 - r, 0); g.arc(W2 - r, r, r, -Math.PI / 2, Math.PI / 2); g.lineTo(r, H2); g.arc(r, r, r, Math.PI / 2, Math.PI * 1.5); g.closePath();
      g.fillStyle = road ? 'rgba(244,241,232,.88)' : L.kind === 'building' ? 'rgba(22,58,62,.78)' : 'rgba(46,92,58,.8)'; g.fill();
      g.fillStyle = road ? '#3A4A4E' : '#F4F1E8'; g.fillText(L.name, W2 / 2, H2 / 2 + 1);
      const t = new THREE.CanvasTexture(cv); t.anisotropy = 4;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false, sizeAttenuation: false, opacity: 0 }));
      const h = road ? 0.021 : 0.024; s.scale.set(h * W2 / H2, h, 1); s.position.set(L.x, _.T(L.x, L.z) + (L.y || 1) + 1.5, L.z); s.renderOrder = 20; s.visible = false; _.cityGroup.add(s);
      labels.push({ s, x: L.x, z: L.z, kind: L.kind, a: 0 });
    });
  }
  let lblT = 0;
  _.updaters.push(dt => {
    lblT += dt; if (lblT < 0.25 || !labels.length) return; const step = lblT; lblT = 0;
    const tg = _.cam.target, cut = _.cam.mode === 'cut', far = Math.max(90, Math.min(260, _.cam.dist * 1.6));
    const near = labels.map(l => ({ l, d: Math.hypot(l.x - tg.x, l.z - tg.z) })).filter(o => o.d < far).sort((a, b) => a.d - b.d).slice(0, 9);
    const want = new Set(near.map(o => o.l));
    labels.forEach(l => { const on = labelsOn && !cut && want.has(l); l.a += ((on ? 1 : 0) - l.a) * Math.min(1, step * 5); l.s.material.opacity = l.a * 0.95; l.s.visible = l.a > 0.03; });
  });

  // 길찾기용 장애물 지도(1m 격자): 건물·물. 캔버스에 그려서 한 번에 만든다. 물가 경사용 흐린 물 지도도 같이
  function buildObstacles(map) {
    const { SIZE, HALF } = _, c = document.createElement('canvas'); c.width = c.height = SIZE; const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, SIZE, SIZE); g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 1.2; g.lineJoin = 'round';
    const poly = pts => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0] + HALF, p[1] + HALF) : g.moveTo(p[0] + HALF, p[1] + HALF)); g.closePath(); g.fill(); g.stroke(); };
    const water = () => { map.water.forEach(poly); map.roads.filter(r => r.type === 'water').forEach(r => { g.lineWidth = r.w; g.beginPath(); r.pts.forEach((p, i) => i ? g.lineTo(p[0] + HALF, p[1] + HALF) : g.moveTo(p[0] + HALF, p[1] + HALF)); g.stroke(); }); g.lineWidth = 1.2; };
    water();
    const wd = g.getImageData(0, 0, SIZE, SIZE).data;
    map.buildings.forEach(b => { if (b.mh > 2.5 || b.part && b.mh > 0.5) return; poly(b.pts); });
    g.lineWidth = 0.9; (map.barriers || []).forEach(b => { if (!/wall|fence|hedge|guard/.test(b.kind)) return; g.beginPath(); b.pts.forEach((p, i) => i ? g.lineTo(p[0] + HALF, p[1] + HALF) : g.moveTo(p[0] + HALF, p[1] + HALF)); g.stroke(); }); g.lineWidth = 1.2;
    const d = g.getImageData(0, 0, SIZE, SIZE).data, o = new Uint8Array(SIZE * SIZE); for (let i = 0; i < o.length; i++) o[i] = d[i * 4] > 100 ? 1 : 0;
    _.obs = { N: SIZE, data: o };
    // 물 지도를 흐려서 물가에서 물속으로 완만히 내려가는 경사로 씀
    let any = false; for (let i = 0; i < wd.length; i += 16) if (wd[i] > 100) { any = true; break; }
    if (!any) { _.wsink = null; return; }
    const c2 = document.createElement('canvas'); c2.width = c2.height = SIZE; const g2 = c2.getContext('2d'); g2.fillStyle = '#000'; g2.fillRect(0, 0, SIZE, SIZE);
    const id = g2.createImageData(SIZE, SIZE); for (let i = 0; i < wd.length; i += 4) { id.data[i] = id.data[i + 1] = id.data[i + 2] = wd[i] > 100 ? 255 : 0; id.data[i + 3] = 255; }
    const c3 = document.createElement('canvas'); c3.width = c3.height = SIZE; c3.getContext('2d').putImageData(id, 0, 0);
    g2.filter = 'blur(5px)'; g2.drawImage(c3, 0, 0); g2.filter = 'none';
    const bd = g2.getImageData(0, 0, SIZE, SIZE).data, ws = new Float32Array(SIZE * SIZE); for (let i = 0; i < ws.length; i++) ws[i] = Math.min(1, (bd[i * 4] / 255) * 1.6);
    _.wsink = (x, z) => { const i = Math.floor(x + HALF), j = Math.floor(z + HALF); return i < 0 || j < 0 || i >= SIZE || j >= SIZE ? 0 : ws[j * SIZE + i]; };
  }

  // ── 물: 잔물결 법선 + 하늘 반사(프레넬) + 햇빛 반짝임 + 빗방울 동심원 ─────────────
  const waterU = { uTime: treeUniform, uSky: { value: new THREE.Color('#9DC3DD') }, uHor: { value: new THREE.Color('#E2EBEC') }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uDeep: { value: new THREE.Color('#2E6378') }, uNight: { value: 0 }, uRain: { value: 0 } };
  function buildWater(map) {
    const geos = [];
    map.water.forEach(p => { if (p.length < 3) return; const sh = new THREE.Shape(p.map(q => new THREE.Vector2(q[0], -q[1]))); const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); geos.push(g.toNonIndexed()); });
    map.roads.filter(r => r.type === 'water').forEach(r => {
      const pts = r.pts, n = pts.length; if (n < 2) return; const pos = [];
      const side = i => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = r.w / 2 + 0.8; return [pts[i][0] - (b[1] - a[1]) / L * w, pts[i][1] + (b[0] - a[0]) / L * w, pts[i][0] + (b[1] - a[1]) / L * w, pts[i][1] - (b[0] - a[0]) / L * w]; };
      for (let i = 1; i < n; i++) { const A = side(i - 1), B = side(i); pos.push(A[0], 0, A[1], B[0], 0, B[1], A[2], 0, A[3], A[2], 0, A[3], B[0], 0, B[1], B[2], 0, B[3]); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geos.push(g);
    });
    if (!geos.length) return;
    // 큰 삼각형은 지형을 못 따라가 땅이 비집고 올라오므로 긴 변을 6m 이하로 쪼갬
    const out = [];
    const tri = (ax, az, bx, bz, cx, cz, dep) => {
      const ab = Math.hypot(bx - ax, bz - az), bc = Math.hypot(cx - bx, cz - bz), ca = Math.hypot(ax - cx, az - cz), m = Math.max(ab, bc, ca);
      if (m <= 6 || dep > 14 || out.length > 1.2e6) { out.push(ax, az, bx, bz, cx, cz); return; }
      if (m === ab) { const mx = (ax + bx) / 2, mz = (az + bz) / 2; tri(ax, az, mx, mz, cx, cz, dep + 1); tri(mx, mz, bx, bz, cx, cz, dep + 1); }
      else if (m === bc) { const mx = (bx + cx) / 2, mz = (bz + cz) / 2; tri(ax, az, bx, bz, mx, mz, dep + 1); tri(ax, az, mx, mz, cx, cz, dep + 1); }
      else { const mx = (cx + ax) / 2, mz = (cz + az) / 2; tri(ax, az, bx, bz, mx, mz, dep + 1); tri(mx, mz, bx, bz, cx, cz, dep + 1); }
    };
    geos.forEach(g => { const a = g.attributes.position.array; for (let i = 0; i < a.length; i += 9) tri(a[i], a[i + 2], a[i + 3], a[i + 5], a[i + 6], a[i + 8], 0); g.dispose(); });
    const arr = new Float32Array(out.length / 2 * 3); let o = 0;
    for (let i = 0; i < out.length; i += 2) { const x = out[i], z = out[i + 1]; arr[o++] = x; arr[o++] = _.Traw(x, z) - 0.45; arr[o++] = z; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(arr, 3)); geo.computeBoundingSphere();
    const mat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]), fog: true, side: THREE.DoubleSide,
      vertexShader: '#include <common>\n#include <fog_pars_vertex>\n#include <clipping_planes_pars_vertex>\nvarying vec3 vW; void main(){ vW = (modelMatrix*vec4(position,1.0)).xyz; vec4 mvPosition = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mvPosition;\n#include <clipping_planes_vertex>\n#include <fog_vertex>\n}',
      fragmentShader: '#include <common>\n#include <fog_pars_fragment>\n#include <clipping_planes_pars_fragment>\nuniform float uTime; uniform vec3 uSky; uniform vec3 uHor; uniform vec3 uSunDir; uniform vec3 uDeep; uniform float uNight; uniform float uRain; varying vec3 vW;\n' + _.GLSL_NOISE +
        'void main(){\n#include <clipping_planes_fragment>\n vec2 p = vW.xz; float t = uTime;\n vec2 gr = vec2(gn(p*0.3+vec2(t*0.22,t*0.08))-0.5, gn(p*0.3+vec2(-t*0.15,t*0.2)+7.0)-0.5)*0.35 + vec2(gn(p*1.4+vec2(t*0.6,0.0))-0.5, gn(p*1.4+vec2(0.0,-t*0.5)+3.0)-0.5)*0.18;\n vec3 N = normalize(vec3(gr.x, 1.0, gr.y)); vec3 V = normalize(cameraPosition - vW);\n float fr = pow(1.0 - max(dot(N,V),0.0), 4.0)*0.7 + 0.12; vec3 Rf = reflect(-V, N);\n vec3 sky = mix(uHor, uSky, smoothstep(0.0, 0.5, Rf.y));\n vec3 col = mix(uDeep*(1.0-uNight*0.6), sky, fr);\n col += vec3(1.0,0.95,0.85)*pow(max(dot(Rf,uSunDir),0.0),140.0)*1.2*(1.0-uNight);\n col += (gn(p*2.0+t*0.5)-0.5)*0.035;\n if (uRain > 0.0) { vec2 c = floor(p*1.3); vec2 f = fract(p*1.3)-0.5; float ph = fract(t*0.9 + gh(c)); float d = length(f - (vec2(gh(c+3.0),gh(c+5.0))-0.5)*0.4); col += smoothstep(0.05,0.0,abs(d-ph*0.45))*(1.0-ph)*0.22*uRain; }\n gl_FragColor = vec4(col, 1.0);\n#include <fog_fragment>\n}'
    });
    Object.assign(mat.uniforms, waterU); mat.clipping = true;
    waterMesh = new THREE.Mesh(geo, mat); waterMesh.renderOrder = 0; _.cityGroup.add(waterMesh);
  }

  // ── 건물: 용도·높이별 외장(아파트·업무·상가·주택), 옥상 설비, 1층 상가 차양 ─────────────
  const STY = {
    apt: { walls: [['#EEEAE1', '#7F99A8'], ['#E6E4DD', '#86A0AE'], ['#EFE9DD', '#8AA1A9']], pat: 'balcony', roofs: ['#5E9A7A', '#6AA285', '#9AA5A6'], rim: '#F3F1EA' },
    office: { walls: [['#93A6AF', '#56788C'], ['#A8B3B5', '#4F7286'], ['#7F939D', '#4A687B'], ['#C9C6BE', '#5D7A8A']], pat: 'curtain', roofs: ['#9AA2A4', '#8C9496'], rim: '#7F8B91' },
    com: { walls: [['#E4DCCD', '#7D98A6'], ['#D5CEC1', '#7A93A0'], ['#C7C1B4', '#6F8A98'], ['#B07255', '#6C8594'], ['#E9E5DA', '#7F97A3']], pat: 'grid', roofs: ['#A0A8AA', '#B9B6AD', '#6E9C80', '#C4BFB4', '#669A7C'], rim: '#ECE9E1' },
    brick: { walls: [['#9C5845', '#6A8593'], ['#A8644C', '#6F8C9A'], ['#8E4F3E', '#5F7A88'], ['#B07255', '#6A8593']], pat: 'grid', roofs: ['#9EA3A3', '#8C9192', '#A9A8A2'], rim: '#D9D4CA' },
    villa: { walls: [['#A0634B', '#6F8C9A'], ['#B27A5E', '#6A8593'], ['#D8CDB6', '#6F8C9A'], ['#E3DED3', '#6A8593'], ['#9A5A46', '#5F7A88'], ['#C9B9A0', '#6F8C9A']], pat: 'punched', roofs: ['#6E9C7E', '#A7A9A4', '#BDBAB2', '#76A386'], rim: '#E4DED2' },
    house: { walls: [['#B06A4E', '#5F7A88'], ['#ECE2CD', '#6F8C9A'], ['#CDBDA3', '#6A8593'], ['#9F5C45', '#5D7684']], pat: 'punched', roofs: ['#5D5552', '#7A4B3E', '#4F5B63', '#86574A', '#56728C', '#4E7A80', '#6B6E70'], rim: '#E4DED2' }
  };
  function styleOf(b) {
    const k = b.kind || 'yes';
    if (/apartments|residential|dormitory/.test(k) && b.h >= 18) return 'apt';
    if (/house|detached|semidetached|garage|shed|hut|cabin|bungalow|terrace/.test(k) || b.h <= 7) return 'house';
    if (k === 'office' || b.h >= 40) return 'office';
    // 넓은 필지의 중층(25m+, 1500㎡+) 비주거 건물: 마곡·강남·구로·가산 거리 사진처럼 대부분 유리 커튼월 업무 빌딩
    if (b.h >= 25 && !/retail|hospital|school|university|church|train_station|parking/.test(k)) { let a = 0; const p = b.pts; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; if (Math.abs(a / 2) >= 1500) return 'office'; }
    return 'com';
  }
  // 외벽 텍스처: 256² 한 장에 4×4칸(한 칸 = 폭 3.2m × 층고 3m). 밤 불빛은 칸마다 다르게 켜짐
  function facadeTex(pat, wall, glass, lit, seed) {
    const R = DD.rng(seed);
    const t = _.canvasTex(256, 256, g => {
      g.fillStyle = lit ? '#000' : wall; g.fillRect(0, 0, 256, 256);
      if (!lit && pat === 'punched' && /^#[9AB]/.test(wall)) { g.fillStyle = 'rgba(255,240,225,.16)'; for (let y = 0; y < 256; y += 4) g.fillRect(0, y, 256, 1); g.fillStyle = 'rgba(60,30,20,.08)'; for (let y = 0; y < 256; y += 8) for (let x = (y / 4) % 4 * 4; x < 256; x += 16) g.fillRect(x, y, 1, 4); }
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
        const X = i * 64, Y = j * 64, on = R() < (pat === 'curtain' ? 0.5 : 0.6), wc = ['#FFD58A', '#FFE2A8', '#FFC979', '#F7E9C8'][Math.floor(R() * 4)];
        const gl = (x, y, w, h) => { if (lit) { if (on) { g.fillStyle = wc; g.fillRect(X + x, Y + y, w, h); } return; } const gr = g.createLinearGradient(0, Y + y, 0, Y + y + h); gr.addColorStop(0, '#DCE6EA'); gr.addColorStop(0.3, glass); gr.addColorStop(1, glass); g.fillStyle = gr; g.fillRect(X + x, Y + y, w, h); if (R() < 0.35) { g.fillStyle = 'rgba(240,236,226,.55)'; g.fillRect(X + x, Y + y, w, h * (0.25 + R() * 0.4)); } };
        if (pat === 'balcony') { gl(4, 12, 56, 32); if (!lit) { g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(X + 2, Y + 36, 60, 10); g.fillStyle = 'rgba(0,0,0,.07)'; for (let x = 6; x < 60; x += 6) g.fillRect(X + x, Y + 36, 1, 10); g.fillStyle = wall; g.fillRect(X + 30, Y + 12, 4, 24); g.fillStyle = 'rgba(0,0,0,.1)'; g.fillRect(X, Y + 58, 64, 6); } }
        else if (pat === 'curtain') { gl(0, 0, 64, 50); if (!lit) { g.fillStyle = 'rgba(40,60,72,.55)'; g.fillRect(X, Y + 50, 64, 14); g.fillStyle = 'rgba(230,238,240,.45)'; for (let x = 0; x < 64; x += 16) g.fillRect(X + x, Y, 2, 64); } }
        else if (pat === 'grid') { gl(6, 16, 22, 30); gl(36, 16, 22, 30); if (!lit) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(X + 4, Y + 46, 56, 3); g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(X, Y + 60, 64, 4); } }
        else { gl(20, 18, 24, 24); if (!lit) { g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(X + 18, Y + 42, 28, 3); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(X + 31, Y + 18, 2, 24); } }
      }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 12.8, 1 / 12); return t;
  }
  // 1층 상가 정면: 간판 띠 + 유리 진열창 + 문 (한 장 = 폭 8m × 3.4m)
  function storeTex(lit, seed) {
    const R = DD.rng(seed), signs = ['#2F4A5C', '#6B3A33', '#2E5B4A', '#4B4A63', '#7A5A2E', '#3C3F44'];
    const t = _.canvasTex(256, 128, g => {
      g.fillStyle = lit ? '#000' : '#D8D2C6'; g.fillRect(0, 0, 256, 128);
      for (let k = 0; k < 2; k++) {
        const X = k * 128, sc = signs[Math.floor(R() * signs.length)];
        g.fillStyle = lit ? sc.replace('#', '#') : sc; if (lit) g.globalAlpha = 0.9; g.fillRect(X + 4, 6, 120, 26); g.globalAlpha = 1;
        g.fillStyle = lit ? '#FFF2D2' : 'rgba(250,246,236,.85)'; for (let i = 0; i < 3 + Math.floor(R() * 3); i++) g.fillRect(X + 16 + i * 18, 13, 12, 12);
        if (lit) { g.fillStyle = '#FFDFA0'; g.fillRect(X + 8, 40, 112, 82); continue; }
        const gr = g.createLinearGradient(0, 40, 0, 122); gr.addColorStop(0, '#C9D8DE'); gr.addColorStop(0.5, '#6F8C99'); gr.addColorStop(1, '#55707C'); g.fillStyle = gr; g.fillRect(X + 8, 40, 112, 82);
        g.fillStyle = '#E9E5DC'; [8, 46, 84, 120].forEach(x => g.fillRect(X + x, 40, 3, 82)); g.fillRect(X + 8, 38, 115, 3);
        g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(X + 12, 44, 30, 40);
      }
    });
    t.wrapS = THREE.RepeatWrapping; return t;
  }
  // 작은 상자들을 정점 색 하나의 메시로 합침(그리기 호출 수를 줄임)
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3(), tmpE = new THREE.Euler(), tmpCol = new THREE.Color();
  function merge(list, uv) {
    let n = 0; const parts = list.map(it => { const g = it.g.index ? it.g.toNonIndexed() : it.g; n += g.attributes.position.count; return [g, it]; });
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = uv ? null : new Float32Array(n * 3), uvs = uv ? new Float32Array(n * 2) : null; let o = 0;
    parts.forEach(([g, it]) => { const c = g.attributes.position.count; pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); if (col) { tmpCol.set(it.c); for (let i = 0; i < c; i++) { col[(o + i) * 3] = tmpCol.r; col[(o + i) * 3 + 1] = tmpCol.g; col[(o + i) * 3 + 2] = tmpCol.b; } } if (uvs) uvs.set(g.attributes.uv.array, o * 2); o += c; g.dispose(); it.g.dispose(); });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); if (col) geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); if (uvs) geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); geo.computeBoundingSphere();
    return geo;
  }
  function boxAt(w, h, d, x, y, z, ry, c, rx) { const g = new THREE.BoxGeometry(w, h, d); tmpM.compose(tmpP.set(x, y, z), tmpQ.setFromEuler(tmpE.set(rx || 0, ry || 0, 0, 'YXZ')), tmpS.set(1, 1, 1)); g.applyMatrix4(tmpM); return { g, c }; }
  function cylAt(r, h, x, y, z, c) { const g = new THREE.CylinderGeometry(r, r, h, 10); g.translate(x, y, z); return { g, c }; }
  // 한옥·궁궐 벽: 회벽 + 붉은 기둥(약 3m 간격) + 창살 + 처마 밑 단청 띠
  function hanokTex() {
    const t = _.canvasTex(128, 128, g => {
      g.fillStyle = '#E8DFCB'; g.fillRect(0, 0, 128, 128);
      g.fillStyle = '#B9A98C'; g.fillRect(0, 104, 128, 24);
      g.fillStyle = '#8B3A2C'; g.fillRect(0, 0, 10, 128); g.fillRect(0, 96, 128, 7);
      g.fillStyle = '#9E4A36'; g.fillRect(24, 22, 84, 66); g.fillStyle = '#EDE3CC'; for (let x = 28; x < 106; x += 8) g.fillRect(x, 26, 5, 58); g.fillStyle = 'rgba(158,74,54,.6)'; for (let y = 30; y < 84; y += 9) g.fillRect(28, y, 78, 2);
      g.fillStyle = '#3E7D6A'; g.fillRect(0, 0, 128, 12); g.fillStyle = '#C5543F'; for (let x = 4; x < 128; x += 16) g.fillRect(x, 3, 6, 6); g.fillStyle = '#E5C25C'; for (let x = 12; x < 128; x += 16) g.fillRect(x, 4, 3, 4);
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 3.2, 1 / 4.2); return t;
  }
  // 곡선 기와지붕(처마가 휘어 오르는 우진각·팔작풍): 직사각 범위 위 높이 함수 격자
  // 살림집 한옥 바깥벽(북촌 골목 사진): 화강석 기단 → 회색 전돌 꽃담(흰 줄눈) → 붉은 벽돌 回 무늬 띠 → 흰 회벽·나무 기둥·살창 → 처마 밑 도리
  function hanokHouseTex() {
    const t = _.canvasTex(128, 128, g => {
      g.fillStyle = '#B4AC9C'; g.fillRect(0, 106, 128, 22); g.strokeStyle = 'rgba(90,84,74,.55)'; g.lineWidth = 1; for (let y = 106; y < 128; y += 7) { g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(128, y + 0.5); g.stroke(); for (let x = (y / 7 % 2) * 9; x < 128; x += 18) { g.beginPath(); g.moveTo(x + 0.5, y); g.lineTo(x + 0.5, y + 7); g.stroke(); } }
      g.fillStyle = '#E9E5DC'; g.fillRect(0, 68, 128, 38); g.fillStyle = '#80878B'; for (let y = 69; y < 105; y += 6) for (let x = ((y - 69) / 6 % 2) * 4; x < 128; x += 8) g.fillRect(x + 1, y, 6.2, 4.6);
      g.fillStyle = '#9A4E3C'; g.fillRect(0, 56, 128, 12); g.strokeStyle = '#DCCFB8'; g.lineWidth = 1.4; for (let x = 0; x < 128; x += 16) { g.beginPath(); g.moveTo(x + 2, 66); g.lineTo(x + 2, 58); g.lineTo(x + 12, 58); g.lineTo(x + 12, 64); g.lineTo(x + 6, 64); g.lineTo(x + 6, 61); g.stroke(); }
      g.fillStyle = '#ECE6D8'; g.fillRect(0, 14, 128, 42); g.fillStyle = '#7A5236'; g.fillRect(0, 14, 7, 42); g.fillRect(64, 14, 5, 42); g.fillRect(0, 50, 128, 6);
      g.fillStyle = '#8A6040'; g.fillRect(84, 22, 32, 22); g.fillStyle = '#E6DCC4'; for (let x = 87; x < 114; x += 6) g.fillRect(x, 25, 4, 16);
      g.fillStyle = '#6E4A31'; g.fillRect(0, 0, 128, 14); g.fillStyle = '#5A3C28'; for (let x = 3; x < 128; x += 8) g.fillRect(x, 8, 4, 6);
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 4.2, 1 / 4.2); return t;
  }
  function giwaRoof(A, B, rh, col) {
    const nx = 18, nz = 10, geo = new THREE.PlaneGeometry(A * 2, B * 2, nx, nz); geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position, R = Math.max(0, A - B);
    for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getZ(i), m = Math.min(1, Math.max((Math.abs(u) - R) / (A - R), Math.abs(v) / B)); const cu = Math.abs(u) / A, cv = Math.abs(v) / B; p.setY(i, rh * Math.pow(1 - m, 1.55) + rh * 0.22 * Math.pow(cu * cv, 5) + rh * 0.05 * Math.pow(m, 6)); }
    geo.computeVertexNormals(); const ng = geo.toNonIndexed(); geo.dispose(); ng.computeVertexNormals();
    // 기와 골 줄무늬: 정점 색을 줄마다 살짝 다르게
    const c = new THREE.Color(col), cc = new Float32Array(ng.attributes.position.count * 3); for (let i = 0; i < ng.attributes.position.count; i++) { const k = (Math.floor((ng.attributes.position.getX(i) + A) * 2.2) % 2) ? 0.92 : 1.04; cc[i * 3] = c.r * k; cc[i * 3 + 1] = c.g * k; cc[i * 3 + 2] = c.b * k; }
    ng.setAttribute('color', new THREE.BufferAttribute(cc, 3)); return ng;
  }
  const hex = c => { if (!c) return null; c = String(c).trim().toLowerCase(); const named = { white: '#efeee8', grey: '#a3a6a6', gray: '#a3a6a6', black: '#4a4d50', red: '#a44b3c', brown: '#8a6048', beige: '#d9ccb0', yellow: '#d8bf72', green: '#7a9e7e', blue: '#6f8fa6', silver: '#b9bfc2', darkgray: '#6b6f72', lightgray: '#c9ccca', maroon: '#7c3b33', orange: '#c98453', tan: '#cdb48c', ivory: '#f0ead8', cream: '#ede3c8' }; if (named[c]) return named[c]; return /^#([0-9a-f]{3}|[0-9a-f]{6})$/.test(c) ? c : null; };
  // 원색을 그림체에 맞게 부드럽게(채도·명도 범위 제한)
  const soften = (c, sMax, lMin, lMax) => { const h = {}; tmpCol.set(c).getHSL(h); return tmpCol.setHSL(h.h, Math.min(h.s, sMax), Math.max(lMin, Math.min(lMax, h.l))).getStyle(); };
  // 채운 건물용 시야 뚫기: 카메라와 캐릭터 사이(반경 7m 원기둥) 벽을 점묘로 지워 캐릭터가 늘 보이게 한다
  const seeU = _.seeU = { uSeeP: { value: new THREE.Vector3() }, uSeeC: { value: new THREE.Vector3() }, uSeeR: { value: 7 } };
  function seeThrough(m) {
    m.onBeforeCompile = sh => {
      sh.uniforms.uSeeP = seeU.uSeeP; sh.uniforms.uSeeC = seeU.uSeeC; sh.uniforms.uSeeR = seeU.uSeeR;
      sh.vertexShader = 'varying vec3 vSeeW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvSeeW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = 'uniform vec3 uSeeP; uniform vec3 uSeeC; uniform float uSeeR; varying vec3 vSeeW;\n' + sh.fragmentShader.replace('void main() {', 'void main() {\n{ vec3 ab = uSeeP - uSeeC; float t = clamp(dot(vSeeW - uSeeC, ab) / max(dot(ab, ab), 1e-3), 0.0, 1.0); float d = length(vSeeW - uSeeC - ab * t); if (t < 0.96 && d < uSeeR) { float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (n > smoothstep(0.6, 1.0, d / uSeeR) * 0.9) discard; } }');
    };
    m.customProgramCacheKey = () => 'ddsee'; return m;
  }
  function buildBuildings(map) {
    const R = DD.rng(99), mats = {}, cache = new Map(); let glassRoof = null;
    const extraMat = new THREE.MeshLambertMaterial({ vertexColors: true }), roofV = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
    Object.keys(STY).forEach(k => { mats[k] = STY[k].walls.map((w, i) => { const m = new THREE.MeshLambertMaterial({ map: facadeTex(STY[k].pat, w[0], w[1], false, 11 + i * 7 + k.length), emissiveMap: facadeTex(STY[k].pat, w[0], w[1], true, 211 + i * 13 + k.length), emissive: new THREE.Color('#FFC873'), emissiveIntensity: 0 }); _.registerWindowMat(m); return m; }); });
    // 실제 외장 색·재질이 있으면 그 색으로 외벽을 새로 만든다(색은 16단계로 묶어 재사용)
    const wallFor = (pat, wall, glass) => { const q = c => '#' + tmpCol.set(c).getHexString().replace(/(.)./g, '$1$1'); const k = pat + q(wall) + q(glass); if (!cache.has(k)) { const seed = cache.size * 7 + 31, m = new THREE.MeshLambertMaterial({ map: facadeTex(pat, q(wall), q(glass), false, seed), emissiveMap: facadeTex(pat, q(wall), q(glass), true, seed + 101), emissive: new THREE.Color('#FFC873'), emissiveIntensity: 0 }); _.registerWindowMat(m); cache.set(k, m); } return cache.get(k); };
    const roofCache = new Map(), roofFor = c => { const k = '#' + tmpCol.set(c).getHexString(); if (!roofCache.has(k)) roofCache.set(k, new THREE.MeshLambertMaterial({ color: k })); return roofCache.get(k); };
    const roofM = {}; Object.keys(STY).forEach(k => roofM[k] = STY[k].roofs.map(c => roofFor(c)));
    const storeM = [0, 1, 2].map(i => { const t = storeTex(false, 50 + i), e = storeTex(true, 50 + i); const m = new THREE.MeshLambertMaterial({ map: t, emissiveMap: e, emissive: new THREE.Color('#FFD9A0'), emissiveIntensity: 0 }); _.registerWindowMat(m); return m; });
    // 한옥 주거지(북촌·서촌·익선동·계동): 이 범위의 작은 단층 주택은 한옥으로 본다(OSM엔 대부분 building=house로만 있음)
    const HANOK_AREAS = [[37.5772, 37.5870, 126.9800, 126.9908], [37.5758, 37.5832, 126.9658, 126.9736], [37.5720, 37.5748, 126.9878, 126.9917]];
    const toLL = isFinite(map.lat) ? DD.toLatLon(map.lat, map.lon) : null;
    const isHanok = b => { if (!toLL || b.part || b.roof || !/^(house|yes|detached|residential|semidetached_house)$/.test(b.kind || 'yes') || b.h > 9 || (b.levels || 0) > 1) return false; let A = 0, cx = 0, cz = 0; for (let i = 0, j = b.pts.length - 1; i < b.pts.length; j = i++) A += b.pts[j][0] * b.pts[i][1] - b.pts[i][0] * b.pts[j][1]; if (Math.abs(A / 2) > 520) return false; b.pts.forEach(p => { cx += p[0]; cz += p[1]; }); const [la, lo] = toLL(cx / b.pts.length, cz / b.pts.length); return HANOK_AREAS.some(a => la > a[0] && la < a[1] && lo > a[2] && lo < a[3]); };
    const hanokHouseM = new THREE.MeshLambertMaterial({ map: hanokHouseTex() });
    const zoneBox = z => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; z.pts.forEach(p => { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); }); return { pts: z.pts, a, b, c, d }; };
    const indZ = (map.zones || []).filter(z => z.kind === 'industrial').map(zoneBox);
    const inInd = b => { let x = 0, z = 0; b.pts.forEach(p => { x += p[0]; z += p[1]; }); x /= b.pts.length; z /= b.pts.length; return indZ.some(q => x > q.a && x < q.b && z > q.c && z < q.d && inPoly(x, z, q.pts)); };
    const resZ = (map.zones || []).filter(z => z.kind === 'residential' && !z.apt).map(z => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; z.pts.forEach(p => { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); }); return { pts: z.pts, a, b, c, d }; });
    const inRes = b => { let x = 0, z = 0; b.pts.forEach(p => { x += p[0]; z += p[1]; }); x /= b.pts.length; z /= b.pts.length; return resZ.some(q => x > q.a && x < q.b && z > q.c && z < q.d && inPoly(x, z, q.pts)); };
    const hanokM = new THREE.MeshLambertMaterial({ map: hanokTex() }), stoneM = new THREE.MeshLambertMaterial({ color: '#BDB6A8' }), pillarM = '#8E959A';
    const AWN = ['#9C4A3E', '#3F6F58', '#3E5678', '#B48A3A', '#6B5A4E'];
    let reliefN = 0; const RELIEF_MAX = 14000;
    map.buildings.forEach(b => {
      if (b.shell || b.gen) return; // 파트가 대신 그림 / 채운 건물은 아래에서 묶어 그림
      const hanok = !b.hist && isHanok(b), hist = b.hist || hanok; let st = hist ? 'house' : styleOf(b);
      // 주거 지역 안의 3~6층 일반 건물(building=yes 등)은 다세대·다가구(빌라): 벽돌·베이지 외벽, 작은 창(거리 사진의 주택가)
      if (st === 'com' && !b.bc && !b.part && b.h <= 20 && /^(yes|residential|apartments|house|detached)$/.test(b.kind || 'yes') && inRes(b)) st = 'villa';
      // 준공업지역(성수·문래 등) 저층 건물: 붉은 벽돌 공장·창고(콘크리트 띠, 큰 창)
      else if ((st === 'com' || st === 'house') && !b.bc && !b.part && b.h <= 18 && inInd(b)) st = 'brick';
      const S = STY[st];
      // 경사지: 가장 낮은 모서리를 기초로 박고 지붕은 가장 높은 모서리 + 건물 높이. 띄운 부분(min_height)은 그 높이부터
      let lo = 1e9, hi = -1e9; b.pts.forEach(p => { const t = _.T(p[0], p[1]); lo = Math.min(lo, t); hi = Math.max(hi, t); });
      const floating = b.mh > 0.5, base = floating ? hi + b.mh : lo - 0.4, top = hi + (hanok ? Math.min(b.h, 5.8) : b.h);
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, cx = 0, cz = 0; b.pts.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); cx += p[0]; cz += p[1]; }); cx /= b.pts.length; cz /= b.pts.length;
      const pts = b.pts.concat([b.pts[0]]);
      let area = 0; for (let i = 1; i < pts.length; i++) area += pts[i - 1][0] * pts[i][1] - pts[i][0] * pts[i - 1][1]; const sgn = area > 0 ? 1 : -1; area = Math.abs(area / 2);
      // 방향 맞춘 외접 사각형(가장 긴 변 기준)
      let bi = 1, bl = 0; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (l > bl) { bl = l; bi = i; } }
      const eL = bl || 1, ux = (pts[bi][0] - pts[bi - 1][0]) / eL, uz = (pts[bi][1] - pts[bi - 1][1]) / eL;
      let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; b.pts.forEach(p => { const a = p[0] * ux + p[1] * uz, c = -p[0] * uz + p[1] * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, c); b1 = Math.max(b1, c); });
      const obb = (a1 - a0) * (b1 - b0), rectish = area > obb * 0.82, ca = (a0 + a1) / 2, cb = (b0 + b1) / 2, ocx = ca * ux - cb * uz, ocz = ca * uz + cb * ux, rotY = -Math.atan2(uz, ux);
      // 지붕 모양·높이
      let rs = (b.rs || '').toLowerCase(); if (hist) rs = rectish ? 'giwa' : 'giwaRing'; else if (!rs && st === 'house' && b.pts.length <= 6 && rectish && obb < 600 && !b.part && R() < 0.38) rs = 'hipped'; // 서울 단독·다가구는 대부분 방수 칠한 평지붕(위성), 일부만 경사 지붕
      if (rs === 'flat' || rs === 'skillion') rs = '';
      if (/gabled|hipped|half-hipped|gambrel|saltbox|side_hipped/.test(rs) && !rectish) rs = 'pyramidal';
      const span = Math.min(a1 - a0, b1 - b0);
      let rh = rs ? (b.rh || (rs === 'giwa' ? Math.min(6, span * 0.42 + 1.2) : rs === 'dome' || rs === 'round' || rs === 'onion' ? span * 0.45 : rs === 'mansard' ? 3 : Math.min(9, span * 0.36))) : 0;
      // 행각(마당을 둘러싼 회랑)·ㄱ자 전각: 고리 폭 = (바깥 넓이 − 마당 넓이) / 바깥 둘레, 구멍 없이 한 줄로 이어진 고리는 2 × 넓이 / 둘레
      let ringD = 0; if (rs === 'giwaRing') { let per = 0, ha = 0; for (let i = 1; i < pts.length; i++) per += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); b.holes.forEach(h => { let a = 0; for (let i = 0, j = h.length - 1; i < h.length; j = i++) a += h[j][0] * h[i][1] - h[i][0] * h[j][1]; ha += Math.abs(a / 2); }); ringD = Math.max(3, Math.min(10, ha ? (area - ha) / (per || 1) * 1.1 : 2 * area / (per || 1))); rh = Math.min(3.6, ringD * 0.55 + 0.6); }
      rh = Math.min(rh, Math.max(0.5, (top - base) * (hist ? 0.6 : 0.7)));
      if (hanok) rh = Math.min(rh, 2.4);
      // 둥근 지붕: 길쭉한 직사각형이면 원통 볼트, 그 밖(곡면 외형 등)은 윗모서리만 둥글게
      const roundish = /^(round|dome|onion)$/.test(rs), barrel = roundish && rectish && (a1 - a0) > (b1 - b0) * 1.4, bevel = roundish && !barrel && !(rectish && rs !== 'round');
      if (bevel) rh = Math.min(rh, span * 0.22, 5);
      const wallTop = top - (/^giwa/.test(rs) ? rh * 0.85 : bevel ? 0 : rh);
      const shape = new THREE.Shape(b.pts.map(p => new THREE.Vector2(p[0], -p[1])));
      (b.holes || []).forEach(h => shape.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], -p[1])))));
      const geo = new THREE.ExtrudeGeometry(shape, bevel ? { depth: Math.max(0.3, wallTop - base - rh), bevelEnabled: true, bevelThickness: rh, bevelSize: Math.min(rh, span * 0.2), bevelOffset: -Math.min(rh, span * 0.2), bevelSegments: 4 } : { depth: Math.max(0.3, wallTop - base), bevelEnabled: false }); geo.rotateX(-Math.PI / 2); geo.translate(0, base + (bevel ? rh : 0), 0);
      // 비정형 곡면 건물(DDP 사진: 벽이 위로 갈수록 바깥으로 부풀다 지붕으로 말려 들어감): 높이 방향 5칸으로 나눠 바깥으로 밀어냄
      const curvy = !b.rc && !b.bc && !hist && !rs && !b.part && !(b.holes || []).length && b.pts.length >= 50 && (x1 - x0) * (z1 - z0) > 4000 && top - base > 8;
      if (curvy) {
        geo.dispose(); const g2 = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.3, wallTop - base), steps: 6, bevelEnabled: false }); g2.rotateX(-Math.PI / 2); g2.translate(0, base, 0);
        const P = g2.attributes.position, Hh = Math.max(1, wallTop - base), bulge = Math.min(4, Hh * 0.14);
        for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz) || 1, f = (y - base) / Hh, o = bulge * Math.sin(Math.PI * Math.min(1, f) * 0.8); P.setXYZ(i, x + dx / d * o, y, z + dz / d * o); }
        g2.computeVertexNormals(); geo.copy(g2); g2.dispose();
      }
      // 외벽·지붕 재질: 실제 색·재질 → 용도별 기본
      const bc = hex(b.bc), rc = hex(b.rc), glassy = /glass/.test(b.bm || '') || /glass/.test(b.rm || '');
      let wm, rm;
      if (hanok) { wm = hanokHouseM; rm = roofFor('#4F555B'); }
      else if (hist) { wm = hanokM; rm = roofFor('#5A6067'); }
      else if (b.roof) { wm = wallFor('punched', bc || '#D8D4CA', '#8FA6B2'); rm = roofFor(rc || (glassy ? '#8FA8B1' : '#B9B5AC')); }
      else if (bc || b.bm) {
        const mat = b.bm || '', wall = bc ? soften(bc, 0.38, 0.32, 0.88) : /brick/.test(mat) ? '#A0634B' : /stone|granite|sandstone|marble/.test(mat) ? '#CFC6B3' : /metal|steel/.test(mat) ? '#A9B1B5' : '#D6D2C8';
        const pat = /glass/.test(mat) ? 'curtain' : /brick|stone|granite|sandstone|marble/.test(mat) ? 'punched' : S.pat === 'balcony' ? 'balcony' : st === 'office' ? 'curtain' : 'grid';
        wm = wallFor(pat, wall, pat === 'curtain' ? soften(bc || '#5E8396', 0.3, 0.3, 0.55) : '#6F8C9A');
        rm = roofFor(rc ? soften(rc, 0.35, 0.3, 0.75) : glassy ? '#8FA8B1' : STY[st].roofs[0]);
      } else if (st === 'house' && !rs) { wm = mats[st][Math.floor(R() * mats[st].length)]; rm = roofFor(rc ? soften(rc, 0.35, 0.3, 0.82) : ['#6E9C7E', '#76A386', '#A7A9A4', '#BDBAB2', '#6A9579', '#56728C'][Math.floor(R() * 6)]); }
      else { wm = mats[st][Math.floor(R() * mats[st].length)]; rm = rc ? roofFor(soften(rc, 0.35, 0.3, 0.82)) : glassy ? roofFor('#8FA8B1') : roofM[st][Math.floor(R() * roofM[st].length)]; }
      // 큰 판(역사·백화점·마트·공장): 위성사진처럼 회색 콘크리트·방수 시트 지붕(초록 우레탄은 작은 건물에 흔함)
      if (!rc && !glassy && !rs && !hist && (x1 - x0) * (z1 - z0) > 2500) rm = roofFor(['#A0A8AA', '#B9B6AD', '#C4BFB4', '#9C9F9C'][Math.floor(R() * 4)]);
      // 비정형 곡면 건물(꼭짓점이 많고 넓은 자유 곡선: DDP 같은 알루미늄 패널 외장): 은회색 패널 벽·지붕
      if (!rc && !bc && !hist && !rs && b.pts.length >= 50 && (x1 - x0) * (z1 - z0) > 4000) { wm = roofFor('#8F979B'); rm = roofFor('#9EA6AA'); } // 창 격자 없는 매끈한 패널(DDP 사진)
      // 유리 지붕(시청 신청사 등): 지붕 면에도 유리 격자 질감
      if (glassy && !hist && !b.roof && /glass/.test(b.rm || b.bm || '')) rm = glassRoof || (glassRoof = new THREE.MeshLambertMaterial({ map: facadeTex('curtain', '#9FB3BA', '#6F8E9C', false, 5), color: '#A7B7BC' }));
      const m = new THREE.Mesh(geo, [rm, wm]); m.castShadow = true; m.receiveShadow = true; _.cityGroup.add(m);
      const rec = { m, x0, x1, z0, z1, y0: base, h: top, mat: m.material, extra: [], pts: b.pts, big: (x1 - x0) * (z1 - z0) > 3000 }; buildingMeshes.push(rec);
      const parts = [], store = [], roofs = [], rcol = rm.color.getStyle();
      // 지붕
      if (rs === 'giwa') {
        const A = (a1 - a0) / 2 + 1.3, B = (b1 - b0) / 2 + 1.3, g = giwaRoof(A, B, rh, '#5A6067'); g.rotateY(rotY); g.translate(ocx, wallTop - 0.15, ocz); roofs.push(g);
        parts.push(boxAt(Math.max(0.5, (a1 - a0) - (b1 - b0) + 0.6), 0.5, 0.6, ocx, wallTop - 0.15 + rh + 0.1, ocz, rotY, '#3F454B'));
        // 단청: 처마 밑 초록 띠 + 붉은 테(사진 속 전각 처마). 살림집 한옥은 단청 없이 나무 서까래 색
        if (!hanok) [[0, (b1 - b0) / 2 + 0.05, a1 - a0 + 0.1, 0.12], [0, -(b1 - b0) / 2 - 0.05, a1 - a0 + 0.1, 0.12], [(a1 - a0) / 2 + 0.05, 0, 0.12, b1 - b0 + 0.1], [-(a1 - a0) / 2 - 0.05, 0, 0.12, b1 - b0 + 0.1]].forEach(([da, db, w, d]) => { const x = ocx + ux * da - uz * db, z = ocz + uz * da + ux * db; parts.push(boxAt(w, 0.55, d, x, wallTop - 0.45, z, rotY, '#3F7A66')); parts.push(boxAt(w, 0.12, d, x, wallTop - 0.78, z, rotY, '#9A3A31')); });
        // 기단(돌)
        const bs = new THREE.ExtrudeGeometry(new THREE.Shape(b.pts.map(p => { const dx = p[0] - cx, dz = p[1] - cz, L = Math.hypot(dx, dz) || 1; return new THREE.Vector2(p[0] + dx / L * 0.9, -(p[1] + dz / L * 0.9)); })), { depth: 1.0 + (hi - lo), bevelEnabled: false }); bs.rotateX(-Math.PI / 2); bs.translate(0, lo - 0.4, 0);
        const bm = new THREE.Mesh(bs, stoneM); bm.receiveShadow = true; _.cityGroup.add(bm); rec.extra.push(bm);
      } else if (rs === 'giwaRing') {
        // 회랑: 바깥 변마다 고리 폭만큼 안쪽에 기와 지붕 한 칸씩(모서리는 겹쳐 이어짐)
        for (let i = 1; i < pts.length; i++) {
          const [px0, pz0] = pts[i - 1], [px1, pz1] = pts[i], L = Math.hypot(px1 - px0, pz1 - pz0); if (L < 2) continue;
          const nx = (pz1 - pz0) / L * sgn, nz = -(px1 - px0) / L * sgn, mx = (px0 + px1) / 2 - nx * ringD / 2, mz = (pz0 + pz1) / 2 - nz * ringD / 2;
          const g = giwaRoof(L / 2 + 0.5, ringD / 2 + 0.9, rh, '#5A6067'); g.rotateY(-Math.atan2(pz1 - pz0, px1 - px0)); g.translate(mx, wallTop - 0.15, mz); roofs.push(g);
        }
      } else if (rs === 'hipped' || rs === 'half-hipped' || rs === 'side_hipped') {
        const w = a1 - a0 + 0.8, d = b1 - b0 + 0.8, g = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1); g.rotateY(Math.PI / 4); g.scale(w, rh, d); g.rotateY(rotY); g.translate(ocx, wallTop + rh / 2, ocz); parts.push({ g, c: rcol });
      } else if (rs === 'gabled' || rs === 'gambrel' || rs === 'saltbox') {
        const w = a1 - a0 + 0.6, d = b1 - b0 + 0.6, sh = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, rh)]), g = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false });
        g.translate(0, 0, -w / 2); g.rotateY(Math.PI / 2); g.rotateY(rotY); g.translate(ocx, wallTop, ocz); parts.push({ g, c: rcol });
      } else if (barrel) {
        const g = new THREE.CylinderGeometry(1, 1, a1 - a0, 14, 1, false, 0, Math.PI); g.rotateZ(Math.PI / 2); g.scale(1, rh, (b1 - b0) / 2); g.rotateY(rotY); g.translate(ocx, wallTop, ocz); parts.push({ g, c: rcol });
      } else if (roundish && !bevel) {
        const g = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2); g.scale((a1 - a0) / 2, rh, (b1 - b0) / 2); g.rotateY(rotY); g.translate(ocx, wallTop, ocz); parts.push({ g, c: rcol });
      } else if (rs && !bevel) {
        // 각뿔·맨사드 등: 다각형 꼭짓점에서 무게중심 꼭대기(맨사드는 안쪽으로 줄인 평지붕)로
        const k = rs === 'mansard' ? 0.62 : 0, pos = [], ring2 = b.pts.map(p => [cx + (p[0] - cx) * k, cz + (p[1] - cz) * k]);
        for (let i = 0; i < b.pts.length; i++) { const p0 = b.pts[i], p1 = b.pts[(i + 1) % b.pts.length], q0 = ring2[i], q1 = ring2[(i + 1) % b.pts.length]; if (k) pos.push(p0[0], wallTop, p0[1], q1[0], top, q1[1], p1[0], wallTop, p1[1], p0[0], wallTop, p0[1], q0[0], top, q0[1], q1[0], top, q1[1]); else pos.push(p0[0], wallTop, p0[1], cx, top, cz, p1[0], wallTop, p1[1]); }
        if (k) for (let i = 1; i < ring2.length - 1; i++) pos.push(ring2[0][0], top, ring2[0][1], ring2[i + 1][0], top, ring2[i + 1][1], ring2[i][0], top, ring2[i][1]);
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (sgn < 0) { const a = g.attributes.position.array; for (let i = 0; i < a.length; i += 9) for (let j = 0; j < 3; j++) { const t = a[i + 3 + j]; a[i + 3 + j] = a[i + 6 + j]; a[i + 6 + j] = t; } }
        g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); parts.push({ g, c: rcol });
      }
      // 띄운 지붕(캐노피): 모서리 기둥
      if (floating && b.roof) b.pts.forEach((p, i) => { if (i % Math.max(1, Math.floor(b.pts.length / 6)) === 0) parts.push(boxAt(0.35, base - lo, 0.35, p[0] - (p[0] - cx) * 0.06, (lo + base) / 2, p[1] - (p[1] - cz) * 0.06, 0, pillarM)); });
      for (let i = 1; i < pts.length; i++) {
        const [px0, pz0] = pts[i - 1], [px1, pz1] = pts[i], L = Math.hypot(px1 - px0, pz1 - pz0); if (L < 0.5) continue;
        const ry = -Math.atan2(pz1 - pz0, px1 - px0), mx = (px0 + px1) / 2, mz = (pz0 + pz1) / 2, nx = (pz1 - pz0) / L * sgn, nz = -(px1 - px0) / L * sgn;
        if (!rs && !b.roof) parts.push(boxAt(L + 0.3, st === 'house' ? 0.45 : 0.8, 0.32, mx, top + (st === 'house' ? 0.22 : 0.4), mz, ry, b.bc ? '#EDEBE5' : S.rim));
        // 상가: 차도에 면한 1층 벽에 진열창 + 차양(땅에 붙은 건물만)
        if (!floating && !hist && !b.roof && (st === 'com' || (st === 'apt' && R() < 0.3)) && L >= 4 && roadGap(mx + nx * 2, mz + nz * 2) < 14) {
          const sy = lo + 1.7, g = new THREE.BoxGeometry(L - 0.4, 3.4, 0.12), uvA = g.attributes.uv; for (let k = 0; k < uvA.count; k++) uvA.setX(k, uvA.getX(k) * (L - 0.4) / 8);
          tmpM.compose(tmpP.set(mx + nx * 0.07, sy, mz + nz * 0.07), tmpQ.setFromEuler(tmpE.set(0, ry, 0)), tmpS.set(1, 1, 1)); g.applyMatrix4(tmpM); store.push({ g });
          if (R() < 0.75) parts.push(boxAt(L * 0.85, 0.07, 1.3, mx + nx * 0.62, lo + 3.25, mz + nz * 0.62, ry, AWN[Math.floor(R() * AWN.length)]));
          // 한국 상가 거리: 위층 벽에서 튀어나온 세로 간판(차분한 색)
          if (b.h > 8 && R() < 0.6) { const SG = ['#2F4A5C', '#6B3A33', '#2E5B4A', '#7A5A2E', '#4B4A63', '#E9E4D8'], k = Math.min(2, Math.floor(L / 7)); for (let q = 0; q < k; q++) { const t = (q + 0.5) / k - 0.5, sx = mx + (px1 - px0) * t * 0.8 + nx * 0.45, sz = mz + (pz1 - pz0) * t * 0.8 + nz * 0.45, sh = Math.min(b.h - 4.5, 3 + R() * 4); if (sh > 1.5) parts.push(boxAt(0.14, sh, 0.7, sx, lo + 4.3 + sh / 2, sz, ry, SG[Math.floor(R() * SG.length)])); } }
        }
      }
      // 외벽 입체(가까운 건물만, 상자 수 예산 안에서): 아파트 발코니 띠·유리 난간·실외기·측벽, 업무 세로 핀, 상가 층 띠·저층부 캐노피
      const flatTop = !rs && !b.roof && !hist && !floating, H = top - base, nF = Math.floor(H / 3);
      if (flatTop && st !== 'house' && !b.part && nF >= 2 && H < 130 && reliefN < RELIEF_MAX && Math.hypot(cx, cz) < 260) {
        const n0 = parts.length, acc = ['#C9B79C', '#A9B7C0', '#B8A99A', '#D2CCBF'][Math.floor(R() * 4)], wallC = '#ECE8DF';
        for (let i = 1; i < pts.length; i++) {
          const [px0, pz0] = pts[i - 1], [px1, pz1] = pts[i], L = Math.hypot(px1 - px0, pz1 - pz0); if (L < 5) continue;
          const ry = -Math.atan2(pz1 - pz0, px1 - px0), mx = (px0 + px1) / 2, mz = (pz0 + pz1) / 2, nx = (pz1 - pz0) / L * sgn, nz = -(px1 - px0) / L * sgn, ex = (px1 - px0) / L, ez = (pz1 - pz0) / L;
          const at = (t, o) => [mx + ex * t + nx * o, mz + ez * t + nz * o];
          if (st === 'apt' && L > bl * 0.55) {
            for (let f = 1; f < nF; f++) { const y = base + f * 3, [sx, sz] = at(0, 0.5), [gx, gz] = at(0, 0.97); parts.push(boxAt(L - 0.6, 0.22, 1.0, sx, y, sz, ry, '#E8E5DE')); parts.push(boxAt(L - 0.6, 0.95, 0.06, gx, y + 0.58, gz, ry, '#7D939B')); if (R() < 0.35) { const [ax, az] = at((R() - 0.5) * (L - 3), 1.25); parts.push(boxAt(0.8, 0.6, 0.38, ax, y + 0.45, az, ry, '#D9DAD5')); } }
            for (let t = -L / 2 + 0.3; t <= L / 2 - 0.3; t += Math.max(6, L / Math.max(1, Math.round(L / 9.6)))) { const [qx, qz] = at(t, 0.6); parts.push(boxAt(0.55, H - 0.4, 1.25, qx, base + H / 2 - 0.2, qz, ry, acc)); }
          } else if (st === 'apt') {
            // 아파트 측벽: 창 없는 벽 + 세로 띠(동 번호 자리)
            const [qx, qz] = at(0, 0.05); parts.push(boxAt(L - 0.1, H - 0.8, 0.08, qx, base + H / 2 - 0.4, qz, ry, wallC));
            const [vx, vz] = at(L * 0.18, 0.1); parts.push(boxAt(L * 0.16, H - 3, 0.06, vx, base + H / 2 - 0.5, vz, ry, acc));
            const [nx2, nz2] = at(-L * 0.1, 0.1); parts.push(boxAt(Math.min(3.2, L * 0.3), 1.8, 0.06, nx2, top - 3.2, nz2, ry, '#5D6E78'));
          } else if (st === 'office') {
            for (let t = -L / 2 + 1.6; t < L / 2; t += 3.2) { const [qx, qz] = at(t, 0.2); parts.push(boxAt(0.16, H - 1.2, 0.4, qx, base + H / 2 - 0.2, qz, ry, '#A9B3B7')); }
            const [qx, qz] = at(0, 0.04); parts.push(boxAt(L, 0.9, 0.06, qx, top - 0.75, qz, ry, '#4F5B62'));
          } else if (st === 'villa') {
            // 빌라: 층 띠 대신 벽걸이 실외기·방범창 느낌의 짙은 창틀 몇 개
            for (let f = 1; f < nF; f++) if (R() < 0.4) { const [ax, az] = at((R() - 0.5) * (L - 2), 0.22); parts.push(boxAt(0.8, 0.55, 0.36, ax, base + f * 3 + 0.5, az, ry, '#D9DAD5')); }
          } else {
            const front = roadGap(mx + nx * 2, mz + nz * 2) < 14;
            // 상가 간판: 차도 쪽 2~5층 창 아래마다 가로 간판(명동·홍대 거리 사진), 차분한 색
            if (front && L >= 4) for (let f = 1; f < Math.min(nF, 5); f++) if (R() < 0.6) { const SGN = ['#2F4A5C', '#7A2E2A', '#E9E4D8', '#B48A3A', '#2E5B4A', '#3E4E7A', '#C9C3B6', '#8A3F38'], w2 = Math.min(L * (0.45 + R() * 0.4), 11), [sx, sz] = at((R() - 0.5) * (L - w2), 0.14); parts.push(boxAt(w2, 0.8, 0.1, sx, base + f * 3 + 0.55, sz, ry, SGN[Math.floor(R() * SGN.length)])); }
            for (let f = 2; f < nF; f++) { const [qx, qz] = at(0, 0.12); parts.push(boxAt(L + 0.1, 0.18, 0.26, qx, base + f * 3, qz, ry, '#EEEBE4')); }
            const [cx2, cz2] = at(0, 0.45); if (front) parts.push(boxAt(L + 0.2, 0.42, 0.95, cx2, base + 4.1, cz2, ry, '#8B9599'));
            const [qx, qz] = at(0, 0.04); parts.push(boxAt(L, 0.6, 0.06, qx, top - 0.5, qz, ry, '#6B757A'));
          }
        }
        reliefN += parts.length - n0;
      }
      // 옥상 설비(평지붕만): 지붕 안쪽에서 가장자리와 가장 먼 점에 기계실(오목한 평면에서도 지붕 밖으로 안 나감)
      const fw = Math.min(x1 - x0, z1 - z0);
      if (!rs && !b.roof && !hist && !b.part && fw > 8) {
        let ix = cx, iz = cz, best = -1; for (let a = 1; a < 8; a++) for (let c = 1; c < 8; c++) { const px = x0 + (x1 - x0) * a / 8, pz = z0 + (z1 - z0) * c / 8; if (!inPoly(px, pz, b.pts)) continue; let d = 1e9; for (let i = 1; i < pts.length; i++) d = Math.min(d, segD(px, pz, pts[i - 1], pts[i])); if (d > best) { best = d; ix = px; iz = pz; } }
        const room = Math.max(2.5, Math.min(best * 1.3, fw * 0.45));
        if (st === 'apt') { parts.push(boxAt(Math.min(6, room), 3, Math.min(3.2, room), ix, top + 1.5, iz, rotY, '#E7E4DC')); parts.push(boxAt(Math.min(6, room) + 0.3, 0.25, Math.min(3.2, room) + 0.3, ix, top + 3.1, iz, rotY, '#9AA3A6')); }
        else if (st === 'office') { parts.push(boxAt(room, 3.4, room * 0.8, ix, top + 1.7, iz, rotY, '#B7BEC1')); for (let k = 0; k < 4 + Math.floor(R() * 4); k++) { const px = ix + (R() - 0.5) * (x1 - x0) * 0.5, pz = iz + (R() - 0.5) * (z1 - z0) * 0.5; if (inPoly(px, pz, b.pts)) parts.push(boxAt(1.1, 0.8, 1.1, px, top + 0.4, pz, rotY, '#D3D6D3')); } }
        else if (st === 'villa') { parts.push(boxAt(Math.min(3, room), 2.4, Math.min(2.6, room), ix, top + 1.2, iz, rotY, '#DCD6CA')); if (R() < 0.6) parts.push(cylAt(0.7, 1.3, ix + (R() - 0.5) * 3, top + 0.65, iz + (R() - 0.5) * 3, R() < 0.5 ? '#3F7FA6' : '#C9B26A')); }
        else if (st === 'com' && b.h > 5) { for (let k = 0; k < 2 + Math.floor(R() * 4); k++) { const px = ix + (R() - 0.5) * (x1 - x0) * 0.5, pz = iz + (R() - 0.5) * (z1 - z0) * 0.5; if (inPoly(px, pz, b.pts)) parts.push(boxAt(1.0, 0.75, 0.9, px, top + 0.38, pz, R() * 3, '#D6D8D4')); } if (R() < 0.55) parts.push(cylAt(0.9, 1.6, ix, top + 0.8, iz, '#6E93A6')); }
        // 고층(33m 넘음): 옥탑 + 안테나, 80m 넘으면 꼭대기 항공 장애등(붉은 색)
        if (H > 33) { const ph = Math.min(room * 0.8, 7); parts.push(boxAt(ph, 4.5, ph * 0.8, ix, top + 2.25 + (st === 'office' ? 3.4 : 3), iz, rotY, st === 'office' ? '#9EA9AE' : '#DAD6CC')); const ah = 6 + R() * 8; parts.push(cylAt(0.12, ah, ix + ph * 0.3, top + 7 + ah / 2, iz, '#7E878B')); if (H > 80) parts.push(boxAt(0.5, 0.5, 0.5, ix + ph * 0.3, top + 7.3 + ah, iz, 0, '#C2463A')); }
      }
      if (parts.length) { const em = new THREE.Mesh(merge(parts), extraMat); em.castShadow = true; em.receiveShadow = true; _.cityGroup.add(em); rec.extra.push(em); }
      roofs.forEach(g => { const rmsh = new THREE.Mesh(g, roofV); rmsh.castShadow = true; rmsh.receiveShadow = true; _.cityGroup.add(rmsh); rec.extra.push(rmsh); });
      if (store.length) { const sm = new THREE.Mesh(merge(store, true), storeM[Math.floor(R() * storeM.length)]); _.cityGroup.add(sm); rec.extra.push(sm); }
    });
    // ── 채운 건물(gen): 상자 몸체를 재질·180m 구역별로 묶어 그린다(그리기 호출 수 절약)
    genBuild = () => {
    _.cityGroup.children.filter(o => o.userData.gen).forEach(o => { _.cityGroup.remove(o); o.geometry.dispose(); });
    const gens = map.buildings.filter(b => b.gen && !(_.pitCircles || []).some(p => Math.hypot(b.gc[0] - p.x, b.gc[1] - p.z) < p.r + Math.max(b.ga, b.gb) * 0.6)); if (!gens.length) return;
    const bins = new Map(), tiles = new Map(), RG = DD.rng(4242);
    const VILLA = ['#A0634B', '#9A5A46', '#B27A5E', '#D8CDB6', '#CFC7B6', '#E3DED3', '#BDB5A6', '#C9B9A0'], SHOPW = ['#E4DCCD', '#D5CEC1', '#C7C1B4', '#E9E5DA', '#B8B2A6'];
    const ROOFG = ['#5F9174', '#6A9A7C', '#5A8A70'], SG = ['#2F4A5C', '#6B3A33', '#2E5B4A', '#7A5A2E', '#4B4A63', '#E9E4D8', '#8A3F38'];
    const seeC = new Map(), genExtra = seeThrough(new THREE.MeshLambertMaterial({ vertexColors: true })), genStore = storeM.map(m => { const c = seeThrough(m.clone()); _.registerWindowMat(c); return c; });
    const tileOf = (x, z) => Math.floor((x + 360) / 180) + ',' + Math.floor((z + 360) / 180);
    const T = k => { if (!tiles.has(k)) tiles.set(k, { parts: [], store: [] }); return tiles.get(k); };
    const quad = (arr, a, b, c, d, n, u0, u1, v0, v1) => { arr.pos.push(...a, ...b, ...c, ...a, ...c, ...d); for (let i = 0; i < 6; i++) arr.nor.push(...n); arr.uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1); };
    gens.forEach(b => {
      const RG = DD.rng((Math.floor(b.gc[0] * 7) * 9973 + Math.floor(b.gc[1] * 7)) >>> 0);
      const [cx, cz] = b.gc, [ux, uz] = b.gu, A = b.ga, B = b.gb, villa = b.kind === 'residential', apt = b.kind === 'apartments';
      let lo = 1e9, hi = -1e9; b.pts.forEach(p => { const t = _.T(p[0], p[1]); lo = Math.min(lo, t); hi = Math.max(hi, t); });
      const base = lo - 0.4, top = hi + b.h, tk = tileOf(cx, cz), tl = T(tk);
      const pil = villa && b.levels >= 4 && RG() < 0.45, wb = pil ? lo + 2.7 : base; // 필로티(1층 주차장)
      const pat = apt ? 'balcony' : villa ? 'punched' : 'grid', ind = !apt && inInd(b), wall = apt ? '#EEEAE1' : ind ? ['#9C5845', '#A8644C', '#8E4F3E', '#B07255', '#C9C3B6'][Math.floor(RG() * 5)] : villa ? VILLA[Math.floor(RG() * VILLA.length)] : SHOPW[Math.floor(RG() * SHOPW.length)];
      const wm0 = wallFor(pat, wall, apt ? '#7F99A8' : '#6F8C9A'); if (!seeC.has(wm0)) { const c = seeThrough(wm0.clone()); _.registerWindowMat(c); seeC.set(wm0, c); } const wm = seeC.get(wm0), key = wm.uuid + '|' + tk;
      if (!bins.has(key)) bins.set(key, { m: wm, pos: [], nor: [], uv: [] });
      const W = bins.get(key), P = b.pts; let u = 0;
      for (let i = 0; i < 4; i++) {
        const p0 = P[i], p1 = P[(i + 1) % 4], L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), mx = (p0[0] + p1[0]) / 2 - cx, mz = (p0[1] + p1[1]) / 2 - cz, ml = Math.hypot(mx, mz) || 1;
        // 바깥을 보도록 꼭짓점 순서 정하기
        const nx = mx / ml, nz = mz / ml, cr = (p1[0] - p0[0]) * nz - (p1[1] - p0[1]) * nx, [a, c] = cr < 0 ? [p0, p1] : [p1, p0];
        quad(W, [a[0], wb, a[1]], [c[0], wb, c[1]], [c[0], top, c[1]], [a[0], top, a[1]], [nx, 0, nz], u, u + L, wb - base, top - base); u += L;
      }
      const parts = tl.parts, rim = apt ? '#F3F1EA' : '#E4DED2', ry = -Math.atan2(uz, ux);
      // 지붕 면(옥상 방수 페인트 초록 또는 회색 콘크리트) + 난간 테두리
      const roofC = apt ? '#A3A9A8' : RG() < 0.38 ? ROOFG[Math.floor(RG() * ROOFG.length)] : ['#A7A9A4', '#BDBAB2', '#9C9F9C', '#A88E7E', '#C9C6BE'][Math.floor(RG() * 5)];
      parts.push(boxAt(A - 0.2, 0.2, B - 0.2, cx, top - 0.05, cz, ry, roofC));
      [[0, B / 2, A, 0.3], [0, -B / 2, A, 0.3], [A / 2, 0, 0.3, B], [-A / 2, 0, 0.3, B]].forEach(([sa, sb, w, d]) => parts.push(boxAt(w, 0.7, d, cx + ux * sa - uz * sb, top + 0.3, cz + uz * sa + ux * sb, ry, rim)));
      // 옥상: 계단실, 물탱크(일부), 아파트는 엘리베이터 기계실
      const sa = (RG() - 0.5) * A * 0.4, sb = (RG() - 0.5) * B * 0.3;
      if (apt) { parts.push(boxAt(6, 3.2, 4, cx + ux * sa, top + 1.6, cz + uz * sa, ry, '#E7E4DC')); }
      else { parts.push(boxAt(2.8, 2.6, 3.2, cx + ux * sa - uz * sb, top + 1.3, cz + uz * sa + ux * sb, ry, rim)); if (RG() < 0.4) parts.push(cylAt(0.8, 1.6, cx - ux * sa * 0.6 + uz * sb, top + 0.8, cz - uz * sa * 0.6 - ux * sb, '#BFB49A')); }
      // 필로티: 어두운 안쪽 + 모서리 기둥
      if (pil) { parts.push(boxAt(A - 1.4, wb - lo, B - 1.4, cx, (wb + lo) / 2, cz, ry, '#4A4D52')); [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([p, q]) => parts.push(boxAt(0.45, wb - lo + 0.4, 0.45, cx + ux * p * (A / 2 - 0.25) - uz * q * (B / 2 - 0.25), (wb + lo) / 2, cz + uz * p * (A / 2 - 0.25) + ux * q * (B / 2 - 0.25), ry, wall))); }
      // 골목 빌라: 길 쪽에 붉은 벽돌 담장(가운데 대문 자리 비움)
      // 골목 1층 근린상가(편의점·카페·세탁소: 건대·신림 거리 사진): 진열창 + 가로 간판 띠 + 차양
      const shop1 = villa && b.gf && !pil && RG() < 0.3;
      if (shop1) {
        const fx = b.gf[0], fz = b.gf[1], fcx = cx + fx * (B / 2 + 0.06), fcz = cz + fz * (B / 2 + 0.06), L = A - 0.8;
        const g = new THREE.PlaneGeometry(L, 2.9); const uvA = g.attributes.uv; for (let k = 0; k < uvA.count; k++) uvA.setX(k, uvA.getX(k) * L / 8);
        tmpM.compose(tmpP.set(fcx, lo + 1.45, fcz), tmpQ.setFromEuler(tmpE.set(0, Math.atan2(fx, fz), 0)), tmpS.set(1, 1, 1)); g.applyMatrix4(tmpM); tl.store.push({ g });
        parts.push(boxAt(L, 0.7, 0.18, fcx + fx * 0.1, lo + 3.3, fcz + fz * 0.1, ry, SG[Math.floor(RG() * SG.length)]));
        if (RG() < 0.6) parts.push(boxAt(L * 0.9, 0.07, 1.1, fcx + fx * 0.55, lo + 2.85, fcz + fz * 0.55, ry, AWN[Math.floor(RG() * AWN.length)]));
      }
      if (villa && b.gf && !pil && !shop1 && RG() < 0.7) { const fx = b.gf[0], fz = b.gf[1], wx = cx + fx * (B / 2 + 0.7), wz = cz + fz * (B / 2 + 0.7), seg = (A - 2.2) / 2; [-1, 1].forEach(k => { parts.push(boxAt(seg, 1.6, 0.22, wx + ux * k * (seg / 2 + 1.1), lo + 0.8, wz + uz * k * (seg / 2 + 1.1), ry, '#9C5A45')); parts.push(boxAt(seg + 0.06, 0.08, 0.3, wx + ux * k * (seg / 2 + 1.1), lo + 1.64, wz + uz * k * (seg / 2 + 1.1), ry, '#C9C2B4')); }); }
      // 큰길 상가: 길 쪽 1층 진열창 + 층마다 가로 간판(차분한 색)
      if (b.kind === 'commercial' && b.gf) {
        const fx = b.gf[0], fz = b.gf[1], fcx = cx + fx * (B / 2 + 0.06), fcz = cz + fz * (B / 2 + 0.06), L = A - 0.6;
        const g = new THREE.PlaneGeometry(L, 3.4); const uvA = g.attributes.uv; for (let k = 0; k < uvA.count; k++) uvA.setX(k, uvA.getX(k) * L / 8);
        tmpM.compose(tmpP.set(fcx, lo + 1.7, fcz), tmpQ.setFromEuler(tmpE.set(0, Math.atan2(fx, fz), 0)), tmpS.set(1, 1, 1)); g.applyMatrix4(tmpM); tl.store.push({ g });
        for (let f = 1; f < Math.min(b.levels, 5); f++) if (RG() < 0.8) parts.push(boxAt(L * (0.5 + RG() * 0.4), 0.85, 0.16, fcx + fx * 0.1 + ux * (RG() - 0.5) * L * 0.2, lo + f * 3.4 + 2.4, fcz + fz * 0.1 + uz * (RG() - 0.5) * L * 0.2, ry, SG[Math.floor(RG() * SG.length)]));
        if (RG() < 0.75) parts.push(boxAt(L * 0.85, 0.07, 1.3, fcx + fx * 0.6, lo + 3.25, fcz + fz * 0.6, ry, AWN[Math.floor(RG() * AWN.length)]));
      }
    });
    bins.forEach(W => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(W.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(W.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(W.uv, 2)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, W.m); m.castShadow = true; m.receiveShadow = true; m.userData.gen = true; _.cityGroup.add(m); });
    tiles.forEach(tl => {
      if (tl.parts.length) { const m = new THREE.Mesh(merge(tl.parts), genExtra); m.castShadow = true; m.receiveShadow = true; m.userData.gen = true; _.cityGroup.add(m); }
      if (tl.store.length) { const m = new THREE.Mesh(merge(tl.store, true), genStore[Math.floor(RG() * genStore.length)]); m.userData.gen = true; _.cityGroup.add(m); }
    });
    }; genBuild();
  }

  // ── 나무: 둥근 활엽수(느티나무), 은행나무(가로수), 소나무, 덤불. 계절 색, 120m 구역별로 묶어 시야 밖은 그리지 않음 ──
  function season() { const m = new Date().getMonth() + 1; return m >= 10 && m <= 11 ? 'autumn' : (m === 12 || m <= 2) ? 'winter' : m <= 4 ? 'spring' : 'summer'; }
  const TREE_COL = {
    round: { summer: ['#5DA145', '#6AAE4C', '#4E9440', '#73B455'], spring: ['#78BC52', '#86C75B', '#69AE4A'], autumn: ['#C5762F', '#A9552F', '#CF9A3A', '#7E9A3E'], winter: ['#7A8C54', '#869056', '#6D844F'] },
    ginkgo: { summer: ['#7DB04A', '#88B851'], spring: ['#98C958', '#A4CF60'], autumn: ['#E0B236', '#E8BF48', '#D5A32C'], winter: ['#A59F64', '#9A985C'] },
    pine: { all: ['#3E6B49', '#4A7A52', '#355F42'] },
    plane: { summer: ['#6FA84E', '#7DB257', '#5F9A47'], spring: ['#8CC25E', '#97C966'], autumn: ['#B98B3E', '#A7783A', '#C49A4A'], winter: ['#8E8A62', '#9A9468'] },
    cherry: { summer: ['#4F9343', '#5A9C49'], spring: ['#EBC3C8', '#F1D2D4', '#E3B4BB'], autumn: ['#C0583A', '#B0683A', '#CF7A45'], winter: ['#7D7458', '#857B5C'] },
    bush: { summer: ['#4F8C45', '#5A9A4C', '#467F3F'], spring: ['#5E9E4C', '#69A853'], autumn: ['#6E8A40', '#8A7A3A'], winter: ['#5E7E4A', '#58744A'] }
  };
  function swayMat(color) {
    const m = new THREE.MeshLambertMaterial({ color: color || '#ffffff', flatShading: true });
    m.onBeforeCompile = sh => { sh.uniforms.uTime = treeUniform; sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n float ph = instanceMatrix[3].x * 0.21 + instanceMatrix[3].z * 0.17;\n transformed.x += sin(uTime * 1.3 + ph) * 0.05 * (position.y + 1.0);\n transformed.z += cos(uTime * 1.1 + ph) * 0.035 * (position.y + 1.0);\n#endif'); };
    m.customProgramCacheKey = () => 'ddsway'; return m;
  }
  let treeMats = null;
  const obsAt = (x, z) => { const o = _.obs; if (!o) return false; const i = Math.floor(x + _.HALF), j = Math.floor(z + _.HALF); return i < 0 || j < 0 || i >= o.N || j >= o.N || o.data[j * o.N + i] === 1; };
  function buildTrees(map) {
    const { HALF } = _, R = DD.rng(1234), spots = [], sea = season();
    const blocked = (x, z, m) => Math.abs(x) > HALF - 8 || Math.abs(z) > HALF - 8 || insideLot(x, z, 3) || obsAt(x, z) || map.water.some(w => inPoly(x, z, w)) || (_.wsink && _.wsink(x, z) > 0.05) || roadGap(x, z) < (m || 0.6);
    const addX = (x, z, sp, k, cap) => { if (spots.length < cap && !blocked(x, z, 1.2) && !nearReal(x, z, 7)) spots.push([x, z, k, sp]); };
    const add = (x, z, sp, k) => { if (spots.length < 3400 && !blocked(x, z, sp === 'bush' ? 0.8 : 1.2) && !(sp !== 'bush' && nearReal(x, z, 7))) spots.push([x, z, k, sp]); };
    // 실제 나무(OSM natural=tree): 수종·높이 반영. 도로 위·건물 안만 아니면 그 자리에 심는다
    const real = (map.pois && map.pois.trees) || [], hash = new Map(), hk = (x, z) => Math.floor(x / 10) + ',' + Math.floor(z / 10);
    real.forEach(t => { if (Math.abs(t.x) > HALF - 8 || Math.abs(t.z) > HALF - 8 || insideLot(t.x, t.z, 2) || obsAt(t.x, t.z) || roadGap(t.x, t.z) < 0.3) return; const k = hk(t.x, t.z); if (!hash.has(k)) hash.set(k, []); hash.get(k).push(t); spots.push([t.x, t.z, t.h ? Math.max(0.7, Math.min(1.7, t.h / 9)) : 0.9 + R() * 0.3, t.sp]); });
    function nearReal(x, z, d) { const i = Math.floor(x / 10), j = Math.floor(z / 10); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = hash.get((i + a) + ',' + (j + b)); if (l && l.some(t => Math.hypot(t.x - x, t.z - z) < d)) return true; } return false; }
    // 가로수 줄: 길마다 한 수종(대개 은행나무)
    map.roads.filter(r => isVeh(r) && r.w >= 6 && !r.deck).forEach((r, ri) => { const sp = DD.rng(ri + 5)() < 0.7 ? 'ginkgo' : 'round'; for (let i = 1; i < r.pts.length; i++) { const [x0, z0] = r.pts[i - 1], [x1, z1] = r.pts[i], L = Math.hypot(x1 - x0, z1 - z0); if (L < 1) continue; const nx = -(z1 - z0) / L, nz = (x1 - x0) / L, off = r.w / 2 + 2.2; for (let t = 6; t < L; t += 8 + R() * 2) [1, -1].forEach(sd => { const k = r.w >= 12 ? 1.35 + R() * 0.35 : 0.9 + R() * 0.25, n0 = spots.length; add(x0 + (x1 - x0) * t / L + nx * off * sd, z0 + (z1 - z0) * t / L + nz * off * sd, sp, k); if (spots.length === n0) add(x0 + (x1 - x0) * t / L + nx * (off - 0.9) * sd, z0 + (z1 - z0) * t / L + nz * (off - 0.9) * sd, sp, k * 0.9); }); } }); // 큰길 가로수는 3층 높이까지 크게(을지로 거리 사진), 건물이 보도에 붙어 있으면 차도 쪽으로 1m 당겨 심기
    // 공원 숲: 군락으로 모아 심고, 가장자리엔 덤불
    const GD = { forest: 45, park: 110, garden: 260, scrub: 160, grass: 0, pitch: 0, sand: 0 };
    const greens = map.greens && map.greens.length ? map.greens : map.parks.map(p => ({ pts: p, kind: 'park' }));
    greens.forEach(gr => {
      const p = gr.pts; if (!GD[gr.kind] || p.length < 3) return;
      let a = 1e9, b = -1e9, c = 1e9, d = -1e9; p.forEach(q => { a = Math.min(a, q[0]); b = Math.max(b, q[0]); c = Math.min(c, q[1]); d = Math.max(d, q[1]); });
      const realIn = real.filter(t => t.x > a && t.x < b && t.z > c && t.z < d && inPoly(t.x, t.z, p)).length, ar = (b - a) * (d - c);
      if (realIn > ar / 260) return; // 실제 나무가 충분히 찍혀 있으면 더 심지 않음
      const n = Math.min(gr.kind === 'forest' ? 420 : 300, Math.max(gr.kind === 'garden' ? 3 : 6, ar / GD[gr.kind])), clusters = Math.max(1, Math.round(n / (gr.kind === 'forest' ? 30 : 14)));
      for (let k = 0; k < clusters; k++) { const ccx = a + R() * (b - a), ccz = c + R() * (d - c), pine = R() < (gr.kind === 'forest' ? 0.5 : 0.35), shrub = gr.kind === 'garden' || gr.kind === 'scrub'; for (let i = 0; i < n / clusters; i++) { const x = ccx + (R() - 0.5) * 22, z = ccz + (R() - 0.5) * 22; if (inPoly(x, z, p)) add(x, z, R() < (shrub ? 0.7 : 0.12) ? 'bush' : pine ? 'pine' : 'round', 0.85 + R() * 0.6); } }
      for (let i = 1; i < p.length; i++) { const L = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); for (let t = 1; t < L; t += 2.2) if (R() < 0.45) { const x = p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t / L, z = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t / L; add(x + (R() - 0.5), z + (R() - 0.5), 'bush', 0.7 + R() * 0.4); } }
    });
    // 위성에 수관(녹색·겨울 갈색 칸)이 찍힌 공원·숲 칸에 나무를 더 심어 실제 숲 모양을 따른다(포장 광장·길은 회색이라 제외, 밝은 칸=마른 잔디·흙 마당도 제외 — 문래근린공원 사진, OSM grass 잔디밭은 대상 아님)
    const S = map.sat; if (S && S.green) { const SN = S.N, C = S.cell, H0 = SN * C / 2, wood = greens.filter(g => /^(park|forest|garden|scrub)$/.test(g.kind) && g.pts.length > 2).map(g => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; g.pts.forEach(q => { a = Math.min(a, q[0]); b = Math.max(b, q[0]); c = Math.min(c, q[1]); d = Math.max(d, q[1]); }); return { p: g.pts, a, b, c, d }; });
      const cand = []; if (wood.length) for (let j = 0; j < SN; j++) for (let i = 0; i < SN; i++) { const k = j * SN + i, nat = (S.green[k] + (S.bare ? S.bare[k] : 0)) * S.known[k]; if (!(nat > 0.45) || (S.lum && S.lum[k] > 0.5) || R() > 0.45) continue; const x = i * C - H0 + R() * C, z = j * C - H0 + R() * C; if (wood.some(w => x > w.a && x < w.b && z > w.c && z < w.d && inPoly(x, z, w.p))) cand.push([x, z, x * x + z * z]); }
      cand.sort((u, v) => u[2] - v[2]); const cap = Math.min(spots.length + 1200, 4000); for (const c of cand) { if (spots.length >= cap) break; addX(c[0], c[1], R() < 0.3 ? 'pine' : 'round', 0.9 + R() * 0.6, cap); } }
    // 건물 앞 화단 덤불(일부 건물)
    map.buildings.forEach(bd => { if (R() > 0.3) return; const q = bd.pts.concat([bd.pts[0]]); let ar = 0; for (let i = 1; i < q.length; i++) ar += q[i - 1][0] * q[i][1] - q[i][0] * q[i - 1][1]; const s = ar > 0 ? 1 : -1, i = 1 + Math.floor(R() * (q.length - 1)), L = Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); if (L < 4) return; const nx = (q[i][1] - q[i - 1][1]) / L * s, nz = -(q[i][0] - q[i - 1][0]) / L * s; for (let t = 1; t < L - 1; t += 1.6) add(q[i - 1][0] + (q[i][0] - q[i - 1][0]) * t / L + nx * 1.6, q[i - 1][1] + (q[i][1] - q[i - 1][1]) * t / L + nz * 1.6, 'bush', 0.55 + R() * 0.25); });
    if (!spots.length) return;
    if (!treeMats) treeMats = { trunk: new THREE.MeshLambertMaterial({ color: '#7E5D45' }), crown: swayMat(), cone: swayMat() };
    const CH = 120, chunks = new Map();
    spots.forEach(s => { const k = Math.floor(s[0] / CH) + ',' + Math.floor(s[1] / CH); if (!chunks.has(k)) chunks.set(k, []); chunks.get(k).push(s); });
    const baseTrunk = new THREE.CylinderGeometry(0.16, 0.24, 2.2, 6), baseIco = new THREE.IcosahedronGeometry(1, 1), baseCone = new THREE.ConeGeometry(1, 1.6, 7);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), col = new THREE.Color();
    const pal = (sp, i) => { const t = TREE_COL[sp], a = t.all || t[sea]; return a[i % a.length]; };
    chunks.forEach((list, key) => {
      const [ci, cj] = key.split(',').map(Number), ctr = new THREE.Vector3((ci + 0.5) * CH, 0, (cj + 0.5) * CH);
      let nT = 0, nC = 0, nK = 0; list.forEach(s => { if (s[3] !== 'bush') nT++; nC += s[3] === 'round' || s[3] === 'plane' || s[3] === 'cherry' ? 4 : s[3] === 'ginkgo' ? 3 : s[3] === 'bush' ? 2 : 0; nK += s[3] === 'pine' ? 3 : 0; });
      let ty0 = 0; list.forEach(s => ty0 += _.T(s[0], s[1])); ctr.y = ty0 / list.length;
      const mk = (geo, mat, n) => { if (!n) return null; const g = geo.clone(); const im = new THREE.InstancedMesh(g, mat, n); g.boundingSphere = new THREE.Sphere(ctr.clone(), CH * 0.75 + 12); im.castShadow = true; im.receiveShadow = true; im.userData.tree = true; _.cityGroup.add(im); return im; };
      const trunk = mk(baseTrunk, treeMats.trunk, nT), crown = mk(baseIco, treeMats.crown, nC), cone = mk(baseCone, treeMats.cone, nK);
      let it = 0, ic = 0, ik = 0;
      list.forEach((s, i) => {
        const [x, z, k, sp] = s, ty = _.T(x, z);
        if (sp !== 'bush') { const th = sp === 'ginkgo' ? 1.45 : sp === 'pine' ? 1.25 : sp === 'plane' ? 1.3 : 1; M.compose(p.set(x, ty + 1.1 * k * th, z), q.identity(), sc.set(k, k * th, k)); trunk.setMatrixAt(it++, M); }
        const put = (ox, oy, oz, sx, sy, sz, c) => { M.compose(p.set(x + ox * k, ty + oy * k, z + oz * k), q.identity(), sc.set(sx * k, sy * k, sz * k)); crown.setMatrixAt(ic, M); crown.setColorAt(ic++, col.set(c)); };
        if (sp === 'plane') [[0, 4.0, 0, 2.1], [1.2, 3.5, 0.6, 1.5], [-1.1, 3.6, -0.4, 1.5], [0.1, 5.1, -0.2, 1.3]].forEach((o, j) => put(o[0], o[1], o[2], o[3], o[3] * 0.85, o[3], col.set(pal('plane', i + j)).offsetHSL(0, 0, j === 3 ? 0.05 : 0).getStyle()));
        else if (sp === 'cherry') [[0, 2.9, 0, 1.6], [0.9, 2.6, 0.5, 1.15], [-0.9, 2.7, -0.3, 1.1], [0.1, 3.6, -0.2, 1.0]].forEach((o, j) => put(o[0], o[1], o[2], o[3], o[3] * 0.8, o[3], col.set(pal('cherry', i + j)).offsetHSL(0, 0, j === 3 ? 0.04 : 0).getStyle()));
        else if (sp === 'round') [[0, 3.3, 0, 1.7], [0.9, 2.8, 0.5, 1.25], [-0.9, 2.9, -0.3, 1.2], [0.1, 4.2, -0.2, 1.1]].forEach((o, j) => put(o[0], o[1], o[2], o[3], o[3] * 0.92, o[3], col.set(pal('round', i + j)).offsetHSL(0, 0, j === 3 ? 0.05 : 0).getStyle()));
        else if (sp === 'ginkgo') [[0, 3.3, 0, 1.0], [0, 4.4, 0.05, 0.95], [0, 5.4, 0, 0.68]].forEach((o, j) => put(o[0], o[1], o[2], o[3] * 1.15, o[3] * 1.2, o[3] * 1.15, col.set(pal('ginkgo', i + j)).offsetHSL(0, 0, j * 0.03).getStyle()));
        else if (sp === 'bush') [[0, 0.45, 0, 0.75], [0.55, 0.38, 0.2, 0.55]].forEach((o, j) => put(o[0], o[1], o[2], o[3], o[3] * 0.7, o[3], pal('bush', i + j)));
        else [[2.6, 1.6], [3.6, 1.25], [4.5, 0.85]].forEach((o, j) => { M.compose(p.set(x, ty + o[0] * k, z), q.identity(), sc.set(o[1] * k, k, o[1] * k)); cone.setMatrixAt(ik, M); cone.setColorAt(ik++, col.set(pal('pine', i + j))); });
      });
      [trunk, crown, cone].forEach(m => { if (m) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } });
    });
  }

  // 가장 가까운 차도 구간: 방향·폭·중심점
  function nearRoad(x, z, maxD) { let best = null; for (const s of vehSegs) { const dx = s[2] - s[0], dz = s[3] - s[1], L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / L2)), cx = s[0] + dx * t, cz = s[1] + dz * t, d = Math.hypot(x - cx, z - cz); if (d < maxD && (!best || d < best.d)) { const L = Math.sqrt(L2); best = { d, ux: dx / L, uz: dz / L, w: s[4], cx, cz }; } } return best; }
  // 거리 시설물(실제 위치): 신호등·버스정류장·지하철 입구·벤치·따릉이·분수·휴지통·우체통·담장. 정점 색 한 덩어리로 합침
  // 큰길 교차로 쪽 높은 상업·업무 건물 벽의 대형 전광판(코엑스·강남·명동 거리 사진). 네온 대신 은은한 일러스트 광고 화면, 지도당 최대 10개
  function buildScreens(map) {
    const cands = [];
    map.buildings.forEach(b => {
      if (b.part || b.hist || b.h < 25 || b.pts.length < 4) return; const st = styleOf(b); if (!/office|com/.test(st)) return;
      let cx = 0, cz = 0; b.pts.forEach(q => { cx += q[0]; cz += q[1]; }); cx /= b.pts.length; cz /= b.pts.length;
      if (Math.abs(cx) > _.HALF - 30 || Math.abs(cz) > _.HALF - 30) return;
      const nr = nearRoad(cx, cz, 70); if (!nr || nr.w < 16) return;
      let best = null; for (let i = 0; i < b.pts.length; i++) { const p0 = b.pts[i], p1 = b.pts[(i + 1) % b.pts.length], L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); if (L < 12) continue; const mx = (p0[0] + p1[0]) / 2, mz = (p0[1] + p1[1]) / 2, r = nearRoad(mx, mz, 40); if (!r || r.w < 16) continue; if (!best || r.d < best.d) best = { d: r.d, p0, p1, L, mx, mz, rx: r.cx, rz: r.cz, w: r.w }; }
      if (best) cands.push(Object.assign(best, { h: b.h, score: best.w * 2 - best.d + b.h * 0.2 }));
    });
    if (!cands.length) return;
    cands.sort((u, v) => v.score - u.score);
    const pick = []; cands.forEach(c => { if (pick.length < 10 && !pick.some(q => Math.hypot(q.mx - c.mx, q.mz - c.mz) < 60)) pick.push(c); });
    const R = DD.rng(303), PAL = [['#F2D7B6', '#D98C6A', '#5E7E8C'], ['#CFE3E6', '#6FA0B4', '#F0E2C4'], ['#E9E1F0', '#8D7FB2', '#F2C46B'], ['#F4E7CF', '#7DA36F', '#D9735E'], ['#DCE8D2', '#4F8C7A', '#F3D27A'], ['#F1D9D9', '#C2676B', '#4F6E8C']];
    const tex = PAL.map((pl, i) => { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 144; const g = cv.getContext('2d'), gr = g.createLinearGradient(0, 0, 256, 144); gr.addColorStop(0, pl[0]); gr.addColorStop(1, '#FFFFFF'); g.fillStyle = gr; g.fillRect(0, 0, 256, 144);
      g.fillStyle = pl[1]; if (i % 3 === 0) { g.beginPath(); g.arc(80, 78, 42, 0, 7); g.fill(); g.fillStyle = pl[2]; g.fillRect(150, 40, 80, 12); g.fillRect(150, 62, 60, 8); g.fillRect(150, 78, 70, 8); } else if (i % 3 === 1) { g.fillRect(60, 22, 52, 100); g.fillStyle = pl[2]; g.fillRect(66, 30, 40, 84); g.fillStyle = pl[1]; g.fillRect(140, 50, 90, 14); g.fillRect(140, 74, 70, 8); } else { g.beginPath(); g.moveTo(0, 144); g.lineTo(70, 60); g.lineTo(120, 110); g.lineTo(170, 50); g.lineTo(256, 144); g.fill(); g.fillStyle = pl[2]; g.beginPath(); g.arc(200, 34, 16, 0, 7); g.fill(); }
      const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return new THREE.MeshBasicMaterial({ map: t, color: '#E4E4E4', polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); });
    const frameM = new THREE.MeshLambertMaterial({ color: '#2E3338' });
    pick.forEach(c => {
      const ux = (c.p1[0] - c.p0[0]) / c.L, uz = (c.p1[1] - c.p0[1]) / c.L; let nx = -uz, nz = ux; if ((c.rx - c.mx) * nx + (c.rz - c.mz) * nz < 0) { nx = -nx; nz = -nz; }
      const W = Math.min(c.L * 0.6, 18), Hh = W * 0.56, base = Math.min(_.T(c.p0[0], c.p0[1]), _.T(c.p1[0], c.p1[1])), y = base + Math.max(Hh / 2 + 6, Math.min(c.h * 0.35, 24)), ry = Math.atan2(nx, nz);
      const fr = new THREE.Mesh(new THREE.BoxGeometry(W + 0.6, Hh + 0.6, 1.2), frameM); fr.position.set(c.mx + nx * 0.6, y, c.mz + nz * 0.6); fr.rotation.y = ry; fr.castShadow = true; fr.userData.prop = true; _.cityGroup.add(fr);
      const sc = new THREE.Mesh(new THREE.PlaneGeometry(W, Hh), tex[Math.floor(R() * tex.length)]); sc.position.set(c.mx + nx * 1.5, y, c.mz + nz * 1.5); sc.rotation.y = ry; sc.userData.prop = true; _.cityGroup.add(sc);
    });
  }
  function buildStreetFurniture(map) {
    const P = map.pois || {}, parts = [], glow = [], glass = [], R = DD.rng(77);
    const ok = (x, z) => Math.abs(x) < _.HALF - 6 && Math.abs(z) < _.HALF - 6 && !insideLot(x, z, 1.5);
    const rotBox = (w, h, d, x, y, z, ry, c, list) => (list || parts).push(boxAt(w, h, d, x, y, z, ry, c));
    // 로컬 좌표(a: 앞뒤, b: 좌우) → 월드
    const at = (x, z, ux, uz) => (a, b) => [x + ux * a - uz * b, z + uz * a + ux * b];
    // 신호등: 도로 가장자리 기둥 + 도로 위로 뻗은 팔 + 가로형 4구 등(빨강·노랑·좌회전·초록)
    const sigSpots = (P.signals || []).slice(); (map.crossings || []).forEach(c => { if (c.node && c.sig) sigSpots.push([c.x, c.z]); });
    const placed = [];
    sigSpots.forEach(([x, z]) => {
      const rv = nearRoad(x, z, 14); if (!rv) return;
      [1, -1].forEach(sd => {
        const rx = -rv.uz * sd, rz = rv.ux * sd, off = rv.w / 2 + 0.9, px = rv.cx + rx * off + rv.ux * 3 * sd, pz = rv.cz + rz * off + rv.uz * 3 * sd;
        if (!ok(px, pz) || placed.some(p => Math.hypot(p[0] - px, p[1] - pz) < 10)) return; placed.push([px, pz]);
        const y = _.T(px, pz), arm = Math.min(rv.w * 0.45, 7), ry = -Math.atan2(-rz, -rx);
        parts.push(cylAt(0.13, 6.4, px, y + 3.2, pz, '#5D666C'));
        rotBox(arm, 0.16, 0.16, px - rx * arm / 2, y + 6.1, pz - rz * arm / 2, ry, '#5D666C');
        const hx = px - rx * (arm - 0.4), hz = pz - rz * (arm - 0.4); rotBox(1.9, 0.5, 0.42, hx, y + 5.75, hz, ry, '#2F3438');
        // 등 4개(진행 방향을 보게: 도로 쪽 면)
        ['#C94A3C', '#D9A23A', '#4E9C5E', '#4E9C5E'].forEach((c, k) => { const o = -0.69 + k * 0.46; glow.push(boxAt(0.32, 0.32, 0.06, hx + rx * o + rv.ux * sd * 0.22, y + 5.75, hz + rz * o + rv.uz * sd * 0.22, ry, k === 3 ? '#9FE3B0' : c === '#4E9C5E' ? '#3B5A45' : c)); });
        // 보행 신호등(작은 상자)
        rotBox(0.4, 0.7, 0.3, px + rv.ux * sd * 0.3, y + 2.6, pz + rv.uz * sd * 0.3, ry, '#2F3438'); glow.push(boxAt(0.26, 0.24, 0.05, px + rv.ux * sd * 0.47, y + 2.75, pz + rv.uz * sd * 0.47, ry, '#B8533F'));
      });
    });
    // 버스정류장 쉘터: 지붕·뒤 유리·옆 유리·의자·노선 안내 기둥. 도로를 보고 선다
    (P.busStops || []).forEach(([x, z]) => {
      const rv = nearRoad(x, z, 25); if (!rv) return; const sd = ((x - rv.cx) * -rv.uz + (z - rv.cz) * rv.ux) >= 0 ? 1 : -1, rx = -rv.uz * sd, rz = rv.ux * sd;
      const off = Math.max(rv.w / 2 + 2.2, Math.min(rv.d, rv.w / 2 + 4)), cx = rv.cx + rx * off, cz = rv.cz + rz * off; if (!ok(cx, cz) || obsAt(cx, cz)) return;
      const y = _.T(cx, cz), ry = -Math.atan2(rv.uz, rv.ux), L = at(cx, cz, rv.ux, rv.uz), bk = (a, b) => L(a, b * sd);
      [[-1.9, 0.75], [1.9, 0.75]].forEach(([a, b]) => { const q = bk(a, b); parts.push(cylAt(0.06, 2.6, q[0], y + 1.3, q[1], '#59646B')); });
      const r0 = bk(0, 0.35); rotBox(4.4, 0.12, 1.7, r0[0], y + 2.65, r0[1], ry, '#3F5A63');
      const gb = bk(0, 0.78); glass.push(boxAt(3.8, 1.9, 0.05, gb[0], y + 1.35, gb[1], ry, '#BFD3DA'));
      [-1.9, 1.9].forEach(a => { const q = bk(a, 0.35); glass.push(boxAt(0.05, 1.6, 0.8, q[0], y + 1.4, q[1], ry, '#BFD3DA')); });
      const bn = bk(0, 0.55); rotBox(2.4, 0.08, 0.4, bn[0], y + 0.48, bn[1], ry, '#9C7A55');
      const sg = bk(2.6, 0.1); parts.push(cylAt(0.05, 2.6, sg[0], y + 1.3, sg[1], '#59646B')); rotBox(0.5, 0.7, 0.06, sg[0], y + 2.3, sg[1], ry, '#2F6FA7');
    });
    // 지하철 출입구: 계단 위 유리·금속 지붕 + 노선 표지 기둥(흰 상자에 노선색 띠)
    const SUB = ['#0052A4', '#00A84D', '#EF7C1C', '#00A5DE', '#996CAC'];
    (P.subway || []).forEach(([x, z, nm], k) => {
      if (!ok(x, z) || obsAt(x, z)) return; const rv = nearRoad(x, z, 30), ux = rv ? rv.ux : 1, uz = rv ? rv.uz : 0, y = _.T(x, z), ry = -Math.atan2(uz, ux), L = at(x, z, ux, uz);
      [[-2.6, -1.4], [-2.6, 1.4], [2.6, -1.4], [2.6, 1.4]].forEach(([a, b]) => { const q = L(a, b); parts.push(cylAt(0.08, 2.7, q[0], y + 1.35, q[1], '#7D878C')); });
      rotBox(5.6, 0.14, 3.2, x, y + 2.75, z, ry, '#5B6A72'); glass.push(boxAt(5.2, 0.06, 2.8, x, y + 2.86, z, ry, '#C6D8DE'));
      [-1.45, 1.45].forEach(b => { const q = L(0, b); glass.push(boxAt(5.2, 1.0, 0.05, q[0], y + 0.9, q[1], ry, '#C6D8DE')); });
      rotBox(4.6, 0.02, 2.6, x, y + 0.03, z, ry, '#3B3F42');
      const sp = L(-3.3, 1.7), col = SUB[(nm ? nm.length : k) % SUB.length]; rotBox(0.6, 2.4, 0.6, sp[0], y + 1.2, sp[1], ry, '#F2F1EC'); rotBox(0.62, 0.35, 0.62, sp[0], y + 2.1, sp[1], ry, col);
    });
    // 가로등: 실제 위치가 충분히 있으면 그것을, 아니면 buildProps가 길 따라 세운 것을 쓴다(여기선 데이터 쪽만)
    (P.benches || []).forEach(([x, z]) => { if (!ok(x, z)) return; const rv = nearRoad(x, z, 30), ry = rv ? -Math.atan2(rv.uz, rv.ux) : R() * 3, y = _.T(x, z); rotBox(1.7, 0.08, 0.45, x, y + 0.45, z, ry, '#A27E57'); rotBox(1.7, 0.4, 0.06, x - (rv ? -rv.uz : 0) * 0.22, y + 0.7, z - (rv ? rv.ux : 0) * 0.22, ry, '#A27E57'); [-0.7, 0.7].forEach(a => { const q = rv ? [x + rv.ux * a, z + rv.uz * a] : [x + a, z]; rotBox(0.08, 0.45, 0.4, q[0], y + 0.22, q[1], ry, '#4D5458'); }); });
    // 따릉이 대여소: 거치대 + 자전거 몇 대(초록 바구니·흰 차체)
    (P.bikes || []).forEach(([x, z]) => {
      if (!ok(x, z) || obsAt(x, z)) return; const rv = nearRoad(x, z, 30), ux = rv ? rv.ux : 1, uz = rv ? rv.uz : 0, y = _.T(x, z), ry = -Math.atan2(uz, ux), L = at(x, z, ux, uz);
      rotBox(6, 0.12, 0.2, x, y + 0.5, z, ry, '#6E777C'); const kio = L(-3.6, 0); rotBox(0.5, 1.5, 0.4, kio[0], y + 0.75, kio[1], ry, '#3F8F5A');
      for (let i = 0; i < 5; i++) { const q = L(-2.4 + i * 1.2, 0.5); rotBox(0.12, 0.62, 1.55, q[0], y + 0.45, q[1], ry, '#E9ECE6'); const bq = L(-2.4 + i * 1.2, 1.2); rotBox(0.3, 0.22, 0.3, bq[0], y + 0.8, bq[1], ry, '#3F9A5C'); [0.15, 1.05].forEach(b => { const wq = L(-2.4 + i * 1.2, b - 0.1); parts.push(cylAt(0.33, 0.06, wq[0], y + 0.33, wq[1], '#3A3E41')); }); }
    });
    (P.fountains || []).forEach(([x, z, r]) => { if (!ok(x, z)) return; r = Math.max(1.6, Math.min(r || 3, 12)); const y = _.T(x, z), g = new THREE.CylinderGeometry(r, r + 0.2, 0.55, 28, 1, true); g.translate(x, y + 0.27, z); parts.push({ g, c: '#C8C0B0' }); const w = new THREE.CylinderGeometry(r - 0.15, r - 0.15, 0.05, 28); w.translate(x, y + 0.4, z); glass.push({ g: w, c: '#8FB9CB' }); parts.push(cylAt(0.3, 1.4, x, y + 0.7, z, '#C8C0B0')); glass.push({ g: (() => { const c = new THREE.ConeGeometry(0.5, 1.6, 10); c.translate(x, y + 2.0, z); return c; })(), c: '#D7EAF0' }); });
    (P.bins || []).forEach(([x, z]) => { if (ok(x, z)) parts.push(cylAt(0.28, 0.9, x, _.T(x, z) + 0.45, z, '#4E6157')); });
    (P.posts || []).forEach(([x, z, k]) => { if (!ok(x, z)) return; const y = _.T(x, z); if (k === 'post_box') { parts.push(boxAt(0.55, 1.1, 0.45, x, y + 0.55, z, 0, '#C2463A')); parts.push(cylAt(0.3, 0.1, x, y + 1.15, z, '#A63A30')); } else parts.push(boxAt(0.9, 2.2, 0.9, x, y + 1.1, z, 0, '#A8B4B8')); });
    // 담장: 돌담(궁궐은 기와 갓), 옹벽, 철제 울타리, 생울타리, 가드레일
    (map.barriers || []).forEach(b => {
      const k = b.kind, H = k === 'city_wall' ? 4.5 : /^wall$/.test(k) ? (b.hist ? 2.6 : 1.9) : k === 'retaining_wall' ? 1.2 : k === 'fence' ? 1.5 : k === 'hedge' ? 1.1 : 0.8, T = k === 'city_wall' ? 2.4 : /wall/.test(k) ? 0.45 : k === 'hedge' ? 0.9 : 0.06;
      const col = k === 'hedge' ? '#4F7F45' : k === 'fence' ? '#4C5A55' : k === 'guard_rail' ? '#C9CDCD' : k === 'retaining_wall' ? '#A8A49A' : b.hist || k === 'city_wall' ? '#A89F8E' : '#BDB6A8';
      for (let i = 1; i < b.pts.length; i++) {
        const [x0, z0] = b.pts[i - 1], [x1, z1] = b.pts[i], L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.3) continue; const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; if (!ok(mx, mz)) continue;
        const ry = -Math.atan2(z1 - z0, x1 - x0), y = Math.min(_.T(x0, z0), _.T(x1, z1));
        if (k === 'fence') { rotBox(L, 0.06, 0.06, mx, y + H, mz, ry, col); rotBox(L, 0.05, 0.05, mx, y + H * 0.45, mz, ry, col); for (let t = 0; t <= L; t += 2.2) parts.push(cylAt(0.04, H, x0 + (x1 - x0) * t / L, y + H / 2, z0 + (z1 - z0) * t / L, col)); continue; }
        if (k === 'guard_rail') { rotBox(L, 0.3, 0.06, mx, y + 0.6, mz, ry, col); continue; }
        rotBox(L + T * 0.5, H, T, mx, y + H / 2, mz, ry, col);
        if (b.hist || k === 'city_wall') rotBox(L + T * 0.5 + 0.2, 0.32, T + 0.5, mx, y + H + 0.12, mz, ry, '#4F555B'); // 기와 갓
        else if (/^wall$/.test(k)) rotBox(L + T * 0.5, 0.1, T + 0.1, mx, y + H + 0.05, mz, ry, '#D9D3C6');
      }
    });
    // 골목 전봇대(콘크리트 기둥·완철·변압기) + 처진 전선: 주택가 좁은 길 한쪽에 약 30m 간격
    const wires = [];
    map.roads.filter(r => isVeh(r) && !r.deck && r.w < 11 && /residential|service|unclassified|tertiary|living_street/.test(r.type)).forEach(r => {
      let acc = 12 + R() * 10, prev = null;
      for (let i = 1; i < r.pts.length; i++) {
        const [x0, z0] = r.pts[i - 1], [x1, z1] = r.pts[i], L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.5) continue;
        const ux = (x1 - x0) / L, uz = (z1 - z0) / L, off = r.w / 2 + 0.45;
        for (let t = acc; t < L; t += 30) {
          const x = x0 + ux * t - uz * off, z = z0 + uz * t + ux * off;
          if (!ok(x, z) || obsAt(x, z) || nearRoad(x, z, r.w / 2 - 0.5)) { prev = null; continue; }
          const y = _.T(x, z), ry = -Math.atan2(uz, ux);
          parts.push(cylAt(0.15, 10, x, y + 5, z, '#A29F98'));
          rotBox(0.14, 0.12, 1.7, x, y + 9.2, z, ry, '#6E6A63'); rotBox(0.12, 0.1, 1.2, x, y + 8.5, z, ry, '#6E6A63');
          if (R() < 0.3) parts.push(cylAt(0.33, 1.1, x - uz * 0.45, y + 7.4, z + ux * 0.45, '#8E959A'));
          const tops = [-0.75, 0, 0.75].map(o => [x - uz * o, y + 9.25, z + ux * o]).concat([[x - uz * 0.5, y + 8.55, z + ux * 0.5]]);
          if (prev && Math.hypot(prev[0][0] - x, prev[0][2] - z) < 40) tops.forEach((q, k) => { const a = prev[k]; for (let j = 0; j < 6; j++) { const s0 = j / 6, s1 = (j + 1) / 6, sg = v => -0.7 * 4 * v * (1 - v); wires.push(a[0] + (q[0] - a[0]) * s0, a[1] + (q[1] - a[1]) * s0 + sg(s0), a[2] + (q[2] - a[2]) * s0, a[0] + (q[0] - a[0]) * s1, a[1] + (q[1] - a[1]) * s1 + sg(s1), a[2] + (q[2] - a[2]) * s1); } });
          prev = tops;
        }
        acc = ((acc - L) % 30 + 30) % 30;
      }
    });
    // 지상 역 승강장(창동역 사진): 높이 1.1m 승강장 판 + 기둥 위 긴 지붕(청회색). 지상 선로 12m 안에 있는 것만(지하 역 승강장 제외)
    { const surf = (map.rails || []).filter(r => !r.deck);
      const nearRail = (x, z) => surf.some(r => r.pts.some((q, k) => k && segD(x, z, r.pts[k - 1], q) < 12));
      (map.platforms || []).forEach(pp => {
        const pts = pp.length > 3 && Math.hypot(pp[0][0] - pp[pp.length - 1][0], pp[0][1] - pp[pp.length - 1][1]) < 0.01 ? pp.slice(0, -1) : pp, closed = pts !== pp;
        let mx = 0, mz = 0; pts.forEach(p => { mx += p[0]; mz += p[1]; }); mx /= pts.length; mz /= pts.length;
        if (!nearRail(mx, mz) || Math.hypot(mx, mz) > _.HALF - 10) return;
        // 주축(PCA)으로 길쭉한 판으로 근사
        let sxx = 0, szz = 0, sxz = 0; pts.forEach(p => { const dx = p[0] - mx, dz = p[1] - mz; sxx += dx * dx; szz += dz * dz; sxz += dx * dz; });
        const an = 0.5 * Math.atan2(2 * sxz, sxx - szz), ux = Math.cos(an), uz = Math.sin(an);
        let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; pts.forEach(p => { const dx = p[0] - mx, dz = p[1] - mz, a = dx * ux + dz * uz, b = -dx * uz + dz * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); });
        const L = a1 - a0, W = closed ? Math.max(3, Math.min(14, b1 - b0)) : 6; if (L < 15 || L > 420) return;
        const cx = mx + ux * (a0 + a1) / 2 - uz * (closed ? (b0 + b1) / 2 : 0), cz = mz + uz * (a0 + a1) / 2 + ux * (closed ? (b0 + b1) / 2 : 0), ry = -Math.atan2(uz, ux), y = _.T(cx, cz);
        rotBox(L, 1.1, W, cx, y + 0.55, cz, ry, '#B9B4AA');
        [1, -1].forEach(sd => rotBox(L, 0.04, 0.5, cx - uz * sd * (W / 2 - 0.25), y + 1.12, cz + ux * sd * (W / 2 - 0.25), ry, '#D6AE3C'));
        const cl = Math.min(L * 0.75, 160); rotBox(cl, 0.18, W - 0.4, cx, y + 4.6, cz, ry, '#5E7A80');
        for (let t = -cl / 2 + 3; t <= cl / 2 - 3; t += 9) rotBox(0.22, 3.5, 0.22, cx + ux * t, y + 2.85, cz + uz * t, ry, '#7E8A8E');
      }); }
    // 지상 철도 전차선(노량진·영등포·용산 거리 사진): 약 50m마다 철 기둥 + 선로 위로 뻗은 가동 브래킷, 선로 위 5.6m 전차선. 나란한 선로는 기둥을 나눠 씀
    { const masts = [];
      (map.rails || []).filter(r => !r.deck && /rail|subway|light_rail/.test(r.kind || 'rail')).forEach(r => {
        let acc = 20 + R() * 20, prevW = null;
        for (let i = 1; i < r.pts.length; i++) {
          const [x0, z0] = r.pts[i - 1], [x1, z1] = r.pts[i], L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.5) continue;
          const ux = (x1 - x0) / L, uz = (z1 - z0) / L, ry = -Math.atan2(uz, ux);
          for (let t = 0; t <= L; t += 6) { const x = x0 + ux * t, z = z0 + uz * t, w = [x, _.T(x, z) + 5.6, z]; if (prevW) wires.push(prevW[0], prevW[1], prevW[2], w[0], w[1], w[2]); prevW = w; }
          for (let t = acc; t < L; t += 50) {
            const cx = x0 + ux * t, cz = z0 + uz * t, mx = cx - uz * 2.7, mz = cz + ux * 2.7;
            if (!ok(cx, cz) || masts.some(m => Math.hypot(m[0] - cx, m[1] - cz) < 7)) continue;
            masts.push([cx, cz]); const y = _.T(mx, mz);
            rotBox(0.3, 7.6, 0.3, mx, y + 3.8, mz, ry, '#7D8488');
            const ax = (mx + cx) / 2 + uz * 0.4, az = (mz + cz) / 2 - ux * 0.4; parts.push(boxAt(0.1, 0.1, 3.6, ax, y + 6.6, az, ry, '#8E959A'));
            parts.push(boxAt(0.08, 0.9, 0.08, cx, y + 6.1, cz, ry, '#8E959A'));
          }
          acc = ((acc - L) % 50 + 50) % 50;
        }
      }); }
    if (wires.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3)); const ln = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#34393E' })); ln.userData.prop = true; _.cityGroup.add(ln); }
    // 넓은 양방향 도로(14m 넘음)의 중앙분리 펜스: 교차점(도로 마디가 겹치는 점) 16m 안은 비움
    { const jn = new Map(), jk = p => Math.round(p[0]) + ',' + Math.round(p[1]); map.roads.filter(r => isVeh(r) && !r.deck).forEach(r => r.pts.forEach((p, i) => { const k = jk(p); jn.set(k, (jn.get(k) || 0) + ((i === 0 || i === r.pts.length - 1) ? 1 : 2)); }));
      const J = []; jn.forEach((v, k) => { if (v >= 3) J.push(k.split(',').map(Number)); });
      const nearJ = (x, z) => J.some(q => Math.abs(q[0] - x) < 16 && Math.abs(q[1] - z) < 16);
      let nPost = 0;
      map.roads.filter(r => isVeh(r) && !r.deck && !r.oneway && r.w >= 14).forEach(r => { for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 10) continue; const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, ry = -Math.atan2(uz, ux); let run = null;
        const flush = () => { if (!run || run[1] - run[0] < 6) { run = null; return; } const t0 = run[0], t1 = run[1], tm = (t0 + t1) / 2, x = a[0] + ux * tm, z = a[1] + uz * tm, y = _.T(x, z); rotBox(t1 - t0, 0.07, 0.05, x, y + 0.95, z, ry, '#E4E0D6'); rotBox(t1 - t0, 0.05, 0.04, x, y + 0.5, z, ry, '#E4E0D6'); for (let t = t0; t <= t1 && nPost < 4000; t += 2.5, nPost++) { const px = a[0] + ux * t, pz = a[1] + uz * t; rotBox(0.07, 1.0, 0.07, px, _.T(px, pz) + 0.5, pz, ry, (Math.round(t / 2.5) % 2) ? '#E4E0D6' : '#C9A84A'); } run = null; };
        for (let t = 1; t < L; t += 2) { const x = a[0] + ux * t, z = a[1] + uz * t; if (!ok(x, z) || nearJ(x, z)) flush(); else run = run ? [run[0], t] : [t, t]; } flush(); } });
      // 상·하행이 따로 그려진 큰길(강남대로 등 일방 두 줄): 두 길 사이 가운데에 분리대(낮은 화단 턱 + 펜스)
      const ows = map.roads.filter(r => isVeh(r) && !r.deck && r.oneway && r.w >= 7).map((r, id) => ({ r, id })), segs = [];
      ows.forEach(o => { for (let i = 1; i < o.r.pts.length; i++) { const a = o.r.pts[i - 1], b = o.r.pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > 1) segs.push({ id: o.id, a, b, ux: (b[0] - a[0]) / L, uz: (b[1] - a[1]) / L, w: o.r.w, bus: o.r.bus === 'c' }); } });
      const pairAt = (x, z, sg) => { let best = null; for (const q of segs) { if (q.id <= sg.id || q.ux * sg.ux + q.uz * sg.uz > -0.85) continue; const d = segD(x, z, q.a, q.b); if (d < (sg.w + q.w) / 2 + 7 && (!best || d < best.d)) { const dx = q.b[0] - q.a[0], dz = q.b[1] - q.a[1], t = Math.max(0, Math.min(1, ((x - q.a[0]) * dx + (z - q.a[1]) * dz) / (dx * dx + dz * dz))); best = { d, x: q.a[0] + dx * t, z: q.a[1] + dz * t }; } } return best; };
      segs.forEach(sg => { const L = Math.hypot(sg.b[0] - sg.a[0], sg.b[1] - sg.a[1]); let run = [];
        const flush = () => { if (run.length >= 4) { for (let k = 1; k < run.length; k++) { const p0 = run[k - 1], p1 = run[k], l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), ry = -Math.atan2(p1[1] - p0[1], p1[0] - p0[0]), mx = (p0[0] + p1[0]) / 2, mz = (p0[1] + p1[1]) / 2, y = _.T(mx, mz), gw = Math.max(0.6, Math.min(2.2, p0[2] - 0.4)); rotBox(l + 0.05, 0.25, gw, mx, y + 0.12, mz, ry, '#BEB8AC'); if (gw > 1) rotBox(l + 0.05, 0.1, gw - 0.3, mx, y + 0.27, mz, ry, sg.bus ? '#B3AEA4' : '#5E8A4E'); rotBox(l + 0.05, 0.06, 0.05, mx, y + 1.0, mz, ry, '#E4E0D6'); if (nPost < 4000 && k % 1 === 0) { nPost++; rotBox(0.07, 0.8, 0.07, p0[0], _.T(p0[0], p0[1]) + 0.6, p0[1], ry, (k % 2) ? '#E4E0D6' : '#C9A84A'); } } } run = []; };
        for (let t = 1; t < L; t += 2.5) { const x = sg.a[0] + sg.ux * t, z = sg.a[1] + sg.uz * t, pr = pairAt(x, z, sg); if (!pr || !ok(x, z) || nearJ(x, z)) { flush(); continue; } run.push([(x + pr.x) / 2, (z + pr.z) / 2, pr.d - (sg.w) / 2 - 0.2]); } flush(); }); }
    const add = (list, mat) => { if (!list.length) return; const m = new THREE.Mesh(merge(list), mat); m.castShadow = mat !== glowMat; m.receiveShadow = true; m.userData.prop = true; _.cityGroup.add(m); };
    const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    add(parts, new THREE.MeshLambertMaterial({ vertexColors: true })); add(glow, glowMat); add(glass, new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false }));
  }
  function buildProps(map) {
    const R = DD.rng(4321), lamps = [], RL = (map.pois && map.pois.lamps) || [], realLamps = RL.length >= 8;
    if (realLamps) RL.forEach(l => { if (Math.abs(l[0]) < 220 && Math.abs(l[1]) < 220 && !insideLot(l[0], l[1], 1) && !onDeck(l[0], l[1])) lamps.push(l); });
    map.roads.filter(r => r.type !== 'water' && r.w >= 7).forEach(r => {
      for (let i = 1; i < r.pts.length; i++) {
        const [x0, z0] = r.pts[i - 1], [x1, z1] = r.pts[i], L = Math.hypot(x1 - x0, z1 - z0); if (L < 1) continue;
        const nx = -(z1 - z0) / L, nz = (x1 - x0) / L, off = r.w / 2 + 0.8;
        if (!realLamps && !r.deck) for (let t = 14; t < L; t += 26) { const x = x0 + (x1 - x0) * t / L + nx * off, z = z0 + (z1 - z0) * t / L + nz * off; if (Math.abs(x) < 200 && Math.abs(z) < 200 && !insideLot(x, z, 1)) lamps.push([x, z]); }
        const dir = Math.atan2(z1 - z0, x1 - x0);
        // 우측통행: 양방향 길은 진행 방향 오른쪽 차로, 일방통행은 정해진 방향으로 모든 차로
        const lanes = r.lanes || Math.max(1, Math.round((r.w - 0.6) / 3.25)), per = r.oneway ? lanes : Math.max(1, Math.round(lanes / 2)), lw = (r.oneway ? r.w : r.w / 2) / per;
        for (let c = 0; c < Math.min(8, L / 40); c++) { const s = r.oneway ? r.oneway : (R() < 0.5 ? 1 : -1), k = Math.floor(R() * per), o = r.oneway ? -r.w / 2 + (k + 0.5) * lw : (k + 0.5) * lw; cars.push({ r, k: i, x0, z0, ux: (x1 - x0) / L, uz: (z1 - z0) / L, L, t: R() * L, sp: s * (6 + R() * 5), lane: r.oneway ? o * s : o, nx, nz, dir, v: 0 }); }
      }
    });
    const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.1, 6, 6), new THREE.MeshLambertMaterial({ color: '#4A5258' }), lamps.length || 1);
    const head = new THREE.InstancedMesh(new THREE.SphereGeometry(0.32, 12, 8), _.lampMat, lamps.length || 1);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
    lamps.forEach((l, i) => { const ly = _.T(l[0], l[1]); M.compose(p.set(l[0], ly + 3, l[1]), q, sc); pole.setMatrixAt(i, M); M.compose(p.set(l[0], ly + 6.1, l[1]), q, sc); head.setMatrixAt(i, M); });
    [pole, head].forEach(m => { m.frustumCulled = false; }); pole.castShadow = true; _.cityGroup.add(pole); _.cityGroup.add(head);
    const colors = ['#F4F4F2', '#B8483E', '#3E6FB0', '#2E3338', '#C9CED2', '#D9B04E'];
    cars.splice(60);
    const lightM = new THREE.MeshBasicMaterial({ color: '#FFF1C8' }), tailM = new THREE.MeshBasicMaterial({ color: '#E0574A' });
    cars.forEach((c, i) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.8, 1.8), new THREE.MeshLambertMaterial({ color: colors[i % colors.length] })); body.position.y = 0.6; body.castShadow = true;
      const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.7, 1.6), new THREE.MeshLambertMaterial({ color: '#2F3A44' })); cab.position.set(-0.2, 1.3, 0);
      [[2.1, 0.6], [2.1, -0.6]].forEach(([x, z]) => { const h = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.35), lightM); h.position.set(x, 0.65, z); g.add(h); const t = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.35), tailM); t.position.set(-x, 0.65, z); g.add(t); });
      g.add(body); g.add(cab); _.cityGroup.add(g); c.mesh = g; c.v = Math.abs(c.sp);
    });
  }
  // 행인: 인도를 따라 오가다 공사 중인 구덩이 근처에서는 가끔 멈춰 구경한다
  function buildPeds(map) {
    const R = DD.rng(888), paths = [];
    map.roads.filter(r => r.type !== 'water' && r.w >= 7 && !r.deck).forEach(r => { for (let i = 1; i < r.pts.length; i++) { const [x0, z0] = r.pts[i - 1], [x1, z1] = r.pts[i], L = Math.hypot(x1 - x0, z1 - z0); if (L > 20) paths.push({ x0, z0, ux: (x1 - x0) / L, uz: (z1 - z0) / L, L, nx: -(z1 - z0) / L, nz: (x1 - x0) / L, off: r.w / 2 + 3.2 }); } });
    // 보행 광장·보행자 길: 광장 안을 가로지르는 길과 보행로(실제 보행 공간)
    (map.plazas || []).forEach(p => { if (p.length < 3) return; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; p.forEach(q => { a = Math.min(a, q[0]); b = Math.max(b, q[0]); c = Math.min(c, q[1]); d = Math.max(d, q[1]); }); const n = Math.min(4, Math.floor((b - a) * (d - c) / 900)); for (let k = 0; k < n; k++) { const x0 = a + R() * (b - a), z0 = c + R() * (d - c), x1 = a + R() * (b - a), z1 = c + R() * (d - c), L = Math.hypot(x1 - x0, z1 - z0); if (L > 15 && inPoly(x0, z0, p) && inPoly(x1, z1, p) && inPoly((x0 + x1) / 2, (z0 + z1) / 2, p)) paths.push({ x0, z0, ux: (x1 - x0) / L, uz: (z1 - z0) / L, L, nx: 0, nz: 0, off: 0 }); } });
    map.roads.filter(r => /pedestrian|footway/.test(r.type) && r.fw !== 'crossing' && !r.deck).forEach(r => { for (let i = 1; i < r.pts.length; i++) { const [x0, z0] = r.pts[i - 1], [x1, z1] = r.pts[i], L = Math.hypot(x1 - x0, z1 - z0); if (L > 18 && paths.length < 260) paths.push({ x0, z0, ux: (x1 - x0) / L, uz: (z1 - z0) / L, L, nx: 0, nz: 0, off: 0 }); } });
    if (!paths.length) return;
    const cols = ['#B8604C', '#4F79AE', '#C9A146', '#5E8F6E', '#7E6A9A', '#E9E4D8', '#3F4A55'];
    // 구덩이에 가까운 길을 조금 더 자주 고름(구경꾼이 생기도록)
    const near = paths.filter(q => (_.pitCircles || []).some(pc => { const t = Math.max(0, Math.min(q.L, (pc.x - q.x0) * q.ux + (pc.z - q.z0) * q.uz)); return Math.hypot(q.x0 + q.ux * t - pc.x, q.z0 + q.uz * t - pc.z) < pc.r + 30; }));
    for (let i = 0; i < 34; i++) {
      const pool = near.length && R() < 0.3 ? near : paths, pth = pool[Math.floor(R() * pool.length)], g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.75, 10), new THREE.MeshLambertMaterial({ color: cols[i % cols.length] })); body.position.y = 1.05; g.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), new THREE.MeshLambertMaterial({ color: R() < 0.5 ? '#E9C3A6' : '#9A6A4C' })); head.position.y = 1.65; g.add(head);
      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: R() < 0.7 ? '#2E2723' : '#B98A5A' })); hair.position.y = 1.68; g.add(hair);
      const legs = [-0.1, 0.1].map(x => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.7, 0.14), new THREE.MeshLambertMaterial({ color: '#3B4250' })); l.geometry.translate(0, -0.35, 0); l.position.set(x, 0.7, 0); g.add(l); return l; });
      g.traverse(o => { if (o.isMesh) o.castShadow = true; });
      _.cityGroup.add(g);
      peds.push({ g, legs, head, p: pth, t: R() * pth.L, sp: (R() < 0.5 ? 1 : -1) * (1.1 + R() * 0.5), side: R() < 0.5 ? 1 : -1, ph: R() * 6, watch: 0, cool: R() * 10 });
    }
  }
  // 새: 하늘을 도는 무리 + 부지 근처 땅에서 모이를 쪼는 비둘기(굴착 소리에 날아올랐다 다시 내려앉음)
  function buildBirds() {
    const m = new THREE.MeshBasicMaterial({ color: '#3B4550', side: THREE.DoubleSide });
    const mk = s => { const g = new THREE.Group(); const wl = new THREE.Mesh(new THREE.PlaneGeometry(0.9 * s, 0.25 * s), m); wl.geometry.translate(-0.45 * s, 0, 0); g.add(wl); const wr = new THREE.Mesh(new THREE.PlaneGeometry(0.9 * s, 0.25 * s), m); wr.geometry.translate(0.45 * s, 0, 0); g.add(wr); return { g, wl, wr }; };
    for (let i = 0; i < 7; i++) { const b = mk(1); b.g.userData = { wl: b.wl, wr: b.wr, a: i * 0.5, r: 40 + i * 3, y: 38 + (i % 3) * 3, ph: i }; _.cityGroup.add(b.g); birds.push(b.g); }
    const bodyM = new THREE.MeshLambertMaterial({ color: '#8C929A' }), headM = new THREE.MeshLambertMaterial({ color: '#5E6670' });
    for (let i = 0; i < 6; i++) {
      const b = mk(0.5), body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), bodyM); body.scale.set(1, 0.8, 1.4); const hd = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), headM); hd.position.set(0, 0.1, 0.18); b.g.add(body); b.g.add(hd); b.wl.visible = b.wr.visible = false;
      b.g.userData = { wl: b.wl, wr: b.wr, head: hd, state: 'ground', t: Math.random() * 3, home: null, ph: i * 1.3, vx: 0, vy: 0, vz: 0 };
      _.cityGroup.add(b.g); ground.push(b.g);
    }
    placeGroundBirds();
  }
  function groundSpot() {
    const pc = (_.pitCircles || [])[0], P = _.pit; const cx = P ? P.x : pc ? pc.x : 0, cz = P ? P.z : pc ? pc.z : 0, r0 = (P ? P.rimR : 3) + 6;
    for (let k = 0; k < 20; k++) { const a = Math.random() * 6.28, r = r0 + 4 + Math.random() * 12, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; const o = _.obs; if (o) { const i = Math.floor(x + _.HALF), j = Math.floor(z + _.HALF); if (i < 0 || j < 0 || i >= o.N || j >= o.N || o.data[j * o.N + i]) continue; } if (insideLot(x, z, 0.5)) continue; return [x, z]; }
    return [cx + 14, cz + 14];
  }
  function placeGroundBirds() { ground.forEach(b => { const u = b.userData, s = groundSpot(); u.home = s; u.state = 'ground'; b.position.set(s[0], _.T(s[0], s[1]), s[1]); }); }
  W.placeGroundBirds = placeGroundBirds;
  // 굴착 소리: 가까운 비둘기가 날아오름
  W.startle = function (x, z, r) {
    ground.forEach(b => { const u = b.userData; if (u.state !== 'ground') return; if (Math.hypot(b.position.x - x, b.position.z - z) > (r || 26)) return; const a = Math.atan2(b.position.z - z, b.position.x - x) + (Math.random() - 0.5); u.state = 'fly'; u.t = 0; u.vx = Math.cos(a) * 6; u.vz = Math.sin(a) * 6; u.vy = 5 + Math.random() * 2; u.wl.visible = u.wr.visible = true; });
  };
  _.updaters.push((dt, t) => {
    treeUniform.value = t;
    if (waterMesh && _.skyNow) { const s = _.skyNow; waterU.uSky.value.copy(s.mid); waterU.uHor.value.copy(s.hor); waterU.uSunDir.value.copy(s.dir); waterU.uNight.value = s.night; waterU.uRain.value = _.wx && _.wx.kind === 'rain' ? 1 : 0; }
    cars.forEach(c => {
      c.t += c.sp * dt; if (c.t > c.L) c.t -= c.L; if (c.t < 0) c.t += c.L;
      const s = Math.sign(c.sp), x = c.x0 + c.ux * c.t + c.nx * c.lane * s, z = c.z0 + c.uz * c.t + c.nz * c.lane * s;
      c.mesh.position.set(x, c.r && c.r.deck ? c.r.deckY(c.k, c.t, c.L) + 0.05 : _.T(x, z), z); c.mesh.rotation.y = -c.dir + (c.sp < 0 ? Math.PI : 0);
    });
    const P = _.pit;
    peds.forEach(p => {
      const q = p.p;
      if (p.watch > 0) {
        // 구경 중: 구덩이 쪽을 보고 가끔 고개를 끄덕
        p.watch -= dt; p.legs[0].rotation.x = p.legs[1].rotation.x = 0; p.head.position.y = 1.65 + Math.sin(t * 2 + p.ph) * 0.015; p.head.rotation.x = 0.25 + Math.sin(t * 0.8 + p.ph) * 0.1;
        if (p.watch <= 0) { p.cool = 12 + Math.random() * 10; p.head.rotation.x = 0; }
        return;
      }
      p.t += p.sp * dt; if (p.t > q.L || p.t < 0) { p.sp *= -1; p.t = Math.max(0, Math.min(q.L, p.t)); }
      const x = q.x0 + q.ux * p.t + q.nx * q.off * p.side, z = q.z0 + q.uz * p.t + q.nz * q.off * p.side;
      p.g.position.set(x, _.T(x, z), z); p.g.rotation.y = -Math.atan2(q.uz * Math.sign(p.sp), q.ux * Math.sign(p.sp)) + Math.PI / 2;
      const sw = Math.sin(t * 7 + p.ph) * 0.5; p.legs[0].rotation.x = sw; p.legs[1].rotation.x = -sw; p.g.position.y += Math.abs(Math.sin(t * 7 + p.ph)) * 0.04;
      p.cool -= dt;
      if (P && P.D > 0.4 && p.cool <= 0) { const d = Math.hypot(x - P.x, z - P.z); if (d < P.rimR + 22) { if (Math.random() < 0.5) { p.watch = 4 + Math.random() * 5; p.g.rotation.y = Math.atan2(P.x - x, P.z - z); } else p.cool = 8; } }
    });
    birds.forEach(b => { const u = b.userData; u.a += dt * 0.12; b.position.set(Math.cos(u.a) * u.r, u.y + Math.sin(t + u.ph) * 1.5, Math.sin(u.a) * u.r); b.rotation.y = -u.a; const f = Math.sin(t * 9 + u.ph) * 0.6; u.wl.rotation.z = f; u.wr.rotation.z = -f; });
    ground.forEach(b => {
      const u = b.userData; u.t += dt;
      if (u.state === 'ground') { u.head.position.y = 0.1 - Math.max(0, Math.sin(t * 4 + u.ph * 3)) * 0.08; if (Math.random() < dt * 0.4) { b.rotation.y += (Math.random() - 0.5) * 1.5; } if (Math.random() < dt * 0.3) { const nx = b.position.x + Math.sin(b.rotation.y) * 0.3, nz = b.position.z + Math.cos(b.rotation.y) * 0.3; b.position.set(nx, _.T(nx, nz), nz); } return; }
      if (u.state === 'fly') { u.vy -= 1.2 * dt; b.position.x += u.vx * dt; b.position.y += Math.max(1.5, u.vy) * dt; b.position.z += u.vz * dt; b.rotation.y = Math.atan2(u.vx, u.vz); const f = Math.sin(t * 22 + u.ph) * 0.9; u.wl.rotation.z = f; u.wr.rotation.z = -f; if (u.t > 3.5) { u.state = 'land'; u.t = 0; u.home = groundSpot(); } return; }
      // 착지: 새 자리로 활공
      const hx = u.home[0], hz = u.home[1], hy = _.T(hx, hz), dx = hx - b.position.x, dz = hz - b.position.z, dy = hy - b.position.y, d = Math.hypot(dx, dz, dy);
      if (d < 0.3) { u.state = 'ground'; u.wl.visible = u.wr.visible = false; b.position.set(hx, hy, hz); return; }
      const v = Math.min(d, 6 * dt); b.position.x += dx / d * v; b.position.y += dy / d * v; b.position.z += dz / d * v; b.rotation.y = Math.atan2(dx, dz); const f = d > 3 ? Math.sin(t * 16 + u.ph) * 0.7 : 0.35; u.wl.rotation.z = f; u.wr.rotation.z = -f;
    });
  });
})(window.DD);
