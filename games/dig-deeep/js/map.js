// DIG DEEEP – 지도 데이터: OpenStreetMap(가능할 때) 또는 위치 기반 절차 생성
// 좌표계: 미터, x = 동쪽, z = 남쪽(three.js 기준), 원점 = 플레이어 굴착 부지
(function (DD) {
  const LOT = 22; // 절차 생성 지도에서 시작 지점 주변은 비워 둠
  const hitsLot = pts => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; pts.forEach(p => { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); }); return b > -LOT && a < LOT && d > -LOT && c < LOT; };

  function toLocal(lat0, lon0) {
    const kx = 111320 * Math.cos(lat0 * Math.PI / 180), kz = 110540;
    return (lat, lon) => [(lon - lon0) * kx, -(lat - lat0) * kz];
  }

  const ROAD_W = { motorway: 24, trunk: 22, primary: 20, secondary: 15, tertiary: 11, residential: 7, unclassified: 7, living_street: 6, service: 4.5, pedestrian: 5, footway: 2.4, path: 2, cycleway: 2.4, steps: 2 };

  // OpenStreetMap: 여러 서버를 차례로 시도하고, 받은 데이터는 지역별로 기기에 저장해 다시 쓴다
  const MIRRORS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
  const CKEY = (lat, lon) => 'dd.osm3.' + lat.toFixed(3) + ',' + lon.toFixed(3);
  async function fetchRaw(lat, lon) {
    const q = '[out:json][timeout:25];(' +
      'way["building"](around:380,' + lat + ',' + lon + ');' +
      'way["highway"](around:420,' + lat + ',' + lon + ');' +
      'way["natural"="water"](around:600,' + lat + ',' + lon + ');' +
      'way["waterway"](around:600,' + lat + ',' + lon + ');' +
      'way["leisure"~"park|pitch|playground"](around:380,' + lat + ',' + lon + ');' +
      'way["landuse"~"grass|forest|recreation_ground"](around:380,' + lat + ',' + lon + ');' +
      'way["amenity"="parking"](around:380,' + lat + ',' + lon + ');' +
      ');out geom;';
    let lastErr;
    for (const url of MIRRORS) {
      const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), 11000);
      try {
        const res = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ctrl.signal });
        clearTimeout(timer);
        if (!res.ok) { lastErr = new Error('osm ' + res.status); continue; }
        const js = await res.json();
        // 압축 저장: [종류, 태그, [lat,lon...]]
        const out = [];
        for (const el of js.elements || []) {
          if (!el.geometry) continue; const t = el.tags || {};
          const flat = []; el.geometry.forEach(g => { flat.push(+g.lat.toFixed(6), +g.lon.toFixed(6)); });
          const tag = { b: t.building, h: t.height, l: t['building:levels'], hw: t.highway, n: t.natural, ww: t.waterway, le: t.leisure, lu: t.landuse, am: t.amenity };
          Object.keys(tag).forEach(k => tag[k] === undefined && delete tag[k]);
          out.push([tag, flat]);
        }
        return out;
      } catch (e) { clearTimeout(timer); lastErr = e; }
    }
    throw lastErr || new Error('osm');
  }
  DD.fetchOSM = async function (lat, lon) {
    let raw = null, k = CKEY(lat, lon);
    try { const c = localStorage.getItem(k); if (c) { const o = JSON.parse(c); if (Date.now() - o.t < 30 * 864e5) raw = o.d; } } catch (e) { }
    if (!raw) {
      raw = await fetchRaw(lat, lon);
      try { localStorage.setItem(k, JSON.stringify({ t: Date.now(), d: raw })); } catch (e) { try { Object.keys(localStorage).filter(x => x.startsWith('dd.osm')).forEach(x => localStorage.removeItem(x)); localStorage.setItem(k, JSON.stringify({ t: Date.now(), d: raw })); } catch (e2) { } }
    }
    const L = toLocal(lat, lon);
    const map = { buildings: [], roads: [], water: [], parks: [], parking: [], crossings: [], source: 'osm', nearWater: false, lat, lon };
    for (const [t, flat] of raw) {
      const pts = []; for (let i = 0; i < flat.length; i += 2) pts.push(L(flat[i], flat[i + 1]));
      if (t.b) {
        if (pts.length < 4) continue;
        let h = parseFloat(t.h); if (!h && t.l) h = parseFloat(t.l) * 3.1;
        if (!h) h = t.b === 'apartments' ? 45 : t.b === 'house' ? 6 : t.b === 'garage' || t.b === 'shed' ? 3.5 : 10;
        map.buildings.push({ pts: pts.slice(0, -1), h: Math.min(h, 250), kind: t.b });
      } else if (t.hw) map.roads.push({ pts, w: ROAD_W[t.hw] || 6, type: t.hw });
      else if (t.n === 'water' || t.ww) { if (t.ww && t.ww !== 'riverbank') map.roads.push({ pts, w: t.ww === 'river' ? 40 : 6, type: 'water' }); else map.water.push(pts); map.nearWater = true; }
      else if (t.am === 'parking') map.parking.push(pts);
      else if (t.le || t.lu) map.parks.push(pts);
    }
    if (map.buildings.length + map.roads.length < 3) throw new Error('osm empty');
    return map;
  };
  DD.toLocal = toLocal;

  // ── 지형 고도: AWS Terrarium 고도 타일(공개 데이터, CORS 허용) → 10m 격자. 실패하면 위치 기반 완만한 생성 지형.
  // 높이 = (R×256 + G + B/256) − 32768 (m). 격자는 기기에 30일 저장.
  const DEM_N = 73, DEM_STEP = 10, DEM_HALF = 360;
  async function demTile(z, x, y) {
    const res = await fetch('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/' + z + '/' + x + '/' + y + '.png', { mode: 'cors' });
    if (!res.ok) throw new Error('dem ' + res.status);
    const bmp = await createImageBitmap(await res.blob()), c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'); g.drawImage(bmp, 0, 0); return g.getImageData(0, 0, 256, 256).data;
  }
  async function demGrid(lat, lon) {
    const z = 15, n = Math.pow(2, z), LL = DD.toLatLon(lat, lon), tiles = new Map(), grid = new Float32Array(DEM_N * DEM_N), pts = [];
    for (let j = 0; j < DEM_N; j++) for (let i = 0; i < DEM_N; i++) {
      const [la, lo] = LL(-DEM_HALF + i * DEM_STEP, -DEM_HALF + j * DEM_STEP), s = Math.sin(la * Math.PI / 180);
      const px = (lo + 180) / 360 * n * 256, py = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n * 256;
      const k = Math.floor(px / 256) + '/' + Math.floor(py / 256); if (!tiles.has(k)) tiles.set(k, null); pts.push([k, Math.floor(px % 256), Math.floor(py % 256)]);
    }
    if (tiles.size > 6) throw new Error('dem tiles');
    await Promise.all([...tiles.keys()].map(async k => { const [x, y] = k.split('/'); tiles.set(k, await demTile(z, x, y)); }));
    pts.forEach(([k, x, y], i) => { const d = tiles.get(k), o = (y * 256 + x) * 4; grid[i] = d[o] * 256 + d[o + 1] + d[o + 2] / 256 - 32768; });
    return grid;
  }
  function genGrid(lat, lon) {
    const R = DD.rng(DD.hash('dem' + lat.toFixed(2) + ',' + lon.toFixed(2))), w = [0, 1, 2, 3].map(() => [R() * 6.28, 0.004 + R() * 0.01, 0.004 + R() * 0.01, 1 + R() * 3]);
    const grid = new Float32Array(DEM_N * DEM_N);
    for (let j = 0; j < DEM_N; j++) for (let i = 0; i < DEM_N; i++) { const x = -DEM_HALF + i * DEM_STEP, z = -DEM_HALF + j * DEM_STEP; let h = 30; w.forEach(([p, a, b, amp]) => { h += Math.sin(x * a + p) * Math.cos(z * b - p) * amp; }); grid[j * DEM_N + i] = h; }
    return grid;
  }
  DD.fetchTerrain = async function (lat, lon) {
    const k = 'dd.dem1.' + lat.toFixed(4) + ',' + lon.toFixed(4); let grid = null, source = 'dem';
    try { const c = JSON.parse(localStorage.getItem(k)); if (c && Date.now() - c.t < 30 * 864e5) grid = Float32Array.from(c.d); } catch (e) { }
    if (!grid) {
      try { grid = await demGrid(lat, lon); try { localStorage.setItem(k, JSON.stringify({ t: Date.now(), d: Array.from(grid, v => Math.round(v * 10) / 10) })); } catch (e) { } }
      catch (e) { grid = genGrid(lat, lon); source = 'gen'; }
    }
    // 데이터 잡음(한 칸짜리 튐)을 줄이려고 3×3 평균
    const sm = new Float32Array(grid.length);
    for (let j = 0; j < DEM_N; j++) for (let i = 0; i < DEM_N; i++) { let s = 0, c = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const ii = i + a, jj = j + b; if (ii >= 0 && jj >= 0 && ii < DEM_N && jj < DEM_N) { s += grid[jj * DEM_N + ii]; c++; } } sm[j * DEM_N + i] = s / c; }
    const mid = (DEM_N - 1) / 2, h0 = sm[mid * DEM_N + mid];
    const at = (x, z) => {
      const fx = Math.max(0, Math.min(DEM_N - 1.001, (x + DEM_HALF) / DEM_STEP)), fz = Math.max(0, Math.min(DEM_N - 1.001, (z + DEM_HALF) / DEM_STEP));
      const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, o = j * DEM_N + i;
      return (sm[o] * (1 - u) + sm[o + 1] * u) * (1 - v) + (sm[o + DEM_N] * (1 - u) + sm[o + DEM_N + 1] * u) * v - h0;
    };
    return { at, h0, source };
  };
  DD.toLatLon = (lat0, lon0) => { const kx = 111320 * Math.cos(lat0 * Math.PI / 180), kz = 110540; return (x, z) => [lat0 - z / kz, lon0 + x / kx]; };

  // 위치 시드로 만드는 도시 블록 (OSM을 못 불러올 때 사용)
  DD.genMap = function (lat, lon) {
    const R = DD.rng(DD.hash('map' + lat.toFixed(3) + ',' + lon.toFixed(3)));
    const map = { buildings: [], roads: [], water: [], parks: [], parking: [], crossings: [], source: 'gen', nearWater: false, lat, lon };
    const lx = 112 + R() * 40, lz = 112 + R() * 40;
    const ox = -lx / 2 + (R() - 0.5) * 8, oz = -lz / 2 + (R() - 0.5) * 8;
    const xs = [], zs = [];
    for (let k = -3; k <= 3; k++) { xs.push(ox + k * lx); zs.push(oz + k * lz); }
    const wOf = k => (Math.abs(k) % 3 === 0 ? 20 : 9);
    xs.forEach((x, i) => map.roads.push({ pts: [[x, -260], [x, 260]], w: wOf(i - 3), type: wOf(i - 3) > 12 ? 'primary' : 'residential' }));
    zs.forEach((z, i) => map.roads.push({ pts: [[-260, z], [260, z]], w: wOf(i - 2), type: wOf(i - 2) > 12 ? 'primary' : 'residential' }));
    xs.forEach((x, i) => zs.forEach((z, j) => { const wx = wOf(i - 3), wz = wOf(j - 2); [-1, 1].forEach(sd => { map.crossings.push({ x, z: z + sd * (wz / 2 + 3), dir: true, w: wx }); map.crossings.push({ x: x + sd * (wx / 2 + 3), z, dir: false, w: wz }); }); }));
    if (R() < 0.35) {
      const wz = 150 + R() * 60; map.water.push([[-300, wz], [300, wz], [300, wz + 90], [-300, wz + 90]]); map.nearWater = true;
    }
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
      const x0 = xs[i] + wOf(i - 3) / 2 + 3, x1 = xs[i + 1] - wOf(i - 2) / 2 - 3;
      const z0 = zs[j] + wOf(j - 2) / 2 + 3, z1 = zs[j + 1] - wOf(j - 1) / 2 - 3;
      if (x1 - x0 < 12 || z1 - z0 < 12) continue;
      if (map.water.some(w => z1 > w[0][1])) continue;
      const kind = R();
      if (kind < 0.3) { // 아파트 단지
        const n = 2 + Math.floor(R() * 3);
        for (let b = 0; b < n; b++) {
          const bx = x0 + 6 + (x1 - x0 - 12) * (b + 0.5) / n, bz = z0 + (z1 - z0) * (0.3 + R() * 0.4);
          const w = Math.min(42, (x1 - x0 - 12) / n - 8), d = 13;
          add(bx - w / 2, bz - d / 2, bx + w / 2, bz + d / 2, 3.0 * (12 + Math.floor(R() * 14)), 'apartments');
        }
      } else if (kind < 0.42) {
        map.parks.push([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
      } else if (kind < 0.5 && !hitsLot([[x0, z0], [x1, z1]])) { // 노상 주차장 + 작은 관리동
        map.parking.push([[x0, z0], [x1, z0], [x1, z1 - 8], [x0, z1 - 8]]);
        add(x0, z1 - 6, Math.min(x1, x0 + 10), z1, 3.4, 'retail');
      } else if (kind < 0.58) { // 업무용 빌딩
        const w = Math.min(36, x1 - x0 - 10), d = Math.min(30, z1 - z0 - 10), bx = (x0 + x1) / 2, bz = (z0 + z1) / 2;
        add(bx - w / 2, bz - d / 2, bx + w / 2, bz + d / 2, 3.6 * (10 + Math.floor(R() * 16)), 'office');
      } else { // 저층 상가·주택
        let cx = x0;
        while (cx < x1 - 8) {
          const w = 9 + R() * 14; let cz = z0;
          while (cz < z1 - 8) {
            const d = 9 + R() * 12;
            if (R() < 0.85) add(cx, cz, Math.min(cx + w, x1), Math.min(cz + d, z1), 3.2 * (1 + Math.floor(R() * 5)), R() < 0.5 ? 'commercial' : R() < 0.6 ? 'house' : 'retail');
            cz += d + 2 + R() * 3;
          }
          cx += w + 2 + R() * 3;
        }
      }
    }
    function add(a, b, c, d, h, kind) {
      const cx = (a + c) / 2, cz = (b + d) / 2;
      if (hitsLot([[a, b], [c, d]])) return;
      map.buildings.push({ pts: [[a, b], [c, b], [c, d], [a, d]], h, kind });
    }
    return map;
  };
})(window.DD);
