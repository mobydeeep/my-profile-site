// DIG DEEEP – 지도 데이터: OpenStreetMap(가능할 때) 또는 위치 기반 절차 생성
// 좌표계: 미터, x = 동쪽, z = 남쪽(three.js 기준), 원점 = 플레이어 굴착 부지
(function (DD) {
  const LOT = 40; // 부지(울타리 36m + 여유) 안의 건물은 그리지 않음(공터로 가정)
  const hitsLot = pts => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; pts.forEach(p => { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); }); return b > -LOT && a < LOT && d > -LOT && c < LOT; };

  function toLocal(lat0, lon0) {
    const kx = 111320 * Math.cos(lat0 * Math.PI / 180), kz = 110540;
    return (lat, lon) => [(lon - lon0) * kx, -(lat - lat0) * kz];
  }

  const ROAD_W = { motorway: 24, trunk: 22, primary: 20, secondary: 15, tertiary: 11, residential: 7, unclassified: 7, living_street: 6, service: 4.5, pedestrian: 5, footway: 2.4, path: 2, cycleway: 2.4, steps: 2 };

  DD.fetchOSM = async function (lat, lon) {
    const q = '[out:json][timeout:20];(' +
      'way["building"](around:230,' + lat + ',' + lon + ');' +
      'way["highway"](around:260,' + lat + ',' + lon + ');' +
      'way["natural"="water"](around:450,' + lat + ',' + lon + ');' +
      'way["waterway"](around:450,' + lat + ',' + lon + ');' +
      'way["leisure"~"park|pitch"](around:230,' + lat + ',' + lon + ');' +
      ');out geom;';
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12000);
    const res = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ctrl.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error('osm ' + res.status);
    const js = await res.json();
    const L = toLocal(lat, lon);
    const map = { buildings: [], roads: [], water: [], parks: [], crossings: [], source: 'osm', nearWater: false };
    for (const el of js.elements || []) {
      if (!el.geometry) continue;
      const pts = el.geometry.map(g => L(g.lat, g.lon));
      const t = el.tags || {};
      if (t.building) {
        if (pts.length < 4) continue;
        if (hitsLot(pts)) continue;
        let h = parseFloat(t.height);
        if (!h && t['building:levels']) h = parseFloat(t['building:levels']) * 3.1;
        if (!h) h = t.building === 'apartments' ? 45 : t.building === 'house' ? 6 : 10;
        map.buildings.push({ pts: pts.slice(0, -1), h: Math.min(h, 200), kind: t.building });
      } else if (t.highway) {
        map.roads.push({ pts, w: ROAD_W[t.highway] || 6, type: t.highway });
      } else if (t.natural === 'water' || t.waterway) {
        if (t.waterway && t.waterway !== 'riverbank') map.roads.push({ pts, w: t.waterway === 'river' ? 40 : 6, type: 'water' });
        else map.water.push(pts);
        map.nearWater = true;
      } else if (t.leisure) {
        map.parks.push(pts);
      }
    }
    if (map.buildings.length + map.roads.length < 3) throw new Error('osm empty');
    return map;
  };

  // 위치 시드로 만드는 도시 블록 (OSM을 못 불러올 때 사용)
  DD.genMap = function (lat, lon) {
    const R = DD.rng(DD.hash('map' + lat.toFixed(3) + ',' + lon.toFixed(3)));
    const map = { buildings: [], roads: [], water: [], parks: [], crossings: [], source: 'gen', nearWater: false };
    const lx = 112 + R() * 40, lz = 112 + R() * 40;
    const ox = -lx / 2 + (R() - 0.5) * 8, oz = -lz / 2 + (R() - 0.5) * 8;
    const xs = [], zs = [];
    for (let k = -3; k <= 3; k++) { xs.push(ox + k * lx); zs.push(oz + k * lz); }
    const wOf = k => (Math.abs(k) % 3 === 0 ? 20 : 9);
    xs.forEach((x, i) => map.roads.push({ pts: [[x, -260], [x, 260]], w: wOf(i - 3), type: wOf(i - 3) > 12 ? 'primary' : 'residential' }));
    zs.forEach((z, i) => map.roads.push({ pts: [[-260, z], [260, z]], w: wOf(i - 2), type: wOf(i - 2) > 12 ? 'primary' : 'residential' }));
    xs.forEach((x, i) => zs.forEach((z, j) => { const wx = wOf(i - 3), wz = wOf(j - 2); [-1, 1].forEach(sd => { map.crossings.push({ x, z: z + sd * (wz / 2 + 2.2), dir: true }); map.crossings.push({ x: x + sd * (wx / 2 + 2.2), z, dir: false }); }); }));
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
      } else { // 저층 상가·주택
        let cx = x0;
        while (cx < x1 - 8) {
          const w = 9 + R() * 14; let cz = z0;
          while (cz < z1 - 8) {
            const d = 9 + R() * 12;
            if (R() < 0.85) add(cx, cz, Math.min(cx + w, x1), Math.min(cz + d, z1), 3.2 * (1 + Math.floor(R() * 5)), R() < 0.5 ? 'commercial' : 'house');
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
