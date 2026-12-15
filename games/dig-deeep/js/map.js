// DIG DEEEP – 지도 데이터: OpenStreetMap(가능할 때) 또는 위치 기반 절차 생성
// 좌표계: 미터, x = 동쪽, z = 남쪽(three.js 기준), 원점 = 플레이어 굴착 부지
(function (DD) {
  const LOT = 22; // 절차 생성 지도에서 시작 지점 주변은 비워 둠
  const hitsLot = pts => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; pts.forEach(p => { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); }); return b > -LOT && a < LOT && d > -LOT && c < LOT; };

  function toLocal(lat0, lon0) {
    const kx = 111320 * Math.cos(lat0 * Math.PI / 180), kz = 110540;
    return (lat, lon) => [(lon - lon0) * kx, -(lat - lat0) * kz];
  }

  const ROAD_W = { motorway: 24, trunk: 22, primary: 20, secondary: 15, tertiary: 11, residential: 7, unclassified: 7, living_street: 6, service: 4.5, pedestrian: 5, footway: 2.4, path: 2, cycleway: 2.4, steps: 2, track: 3, bridleway: 2 };
  const LANE_W = 3.25;
  const SKIP_HW = /^(corridor|elevator|proposed|construction|platform|bus_stop|raceway|abandoned|razed|no|services|rest_area)$/;

  // OpenStreetMap: 여러 서버를 차례로 시도하고, 받은 데이터는 지역별로 기기에 저장해 다시 쓴다
  const MIRRORS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
  const CKEY = (lat, lon) => 'dd.osm4.' + lat.toFixed(3) + ',' + lon.toFixed(3);
  // 저장할 태그(짧은 이름 ← OSM 키)
  const TAGS = { b: 'building', bp: 'building:part', h: 'height', l: 'building:levels', mh: 'min_height', ml: 'building:min_level', rs: 'roof:shape', rh: 'roof:height', rl: 'roof:levels', rc: 'roof:colour', bc: 'building:colour', bm: 'building:material', rm: 'roof:material', ar: 'building:architecture', hi: 'historic', am: 'amenity', hw: 'highway', a: 'area', ln: 'lanes', ow: 'oneway', tn: 'tunnel', ly: 'layer', br: 'bridge', sf: 'surface', fw: 'footway', sv: 'service', n: 'natural', ww: 'waterway', le: 'leisure', lu: 'landuse', ba: 'barrier', rw: 'railway', pl: 'place', nm: 'name', ge: 'genus', sp: 'species', lo: 'location', in: 'indoor', cr: 'crossing', tr: 'tourism', mm: 'man_made', lt: 'leaf_type', ty: 'type', wd: 'width', cw: 'crossing:markings', ts: 'traffic_signals', sh: 'shelter', co: 'colour', pk: 'parking', pt: 'public_transport' };
  function query(lat, lon) {
    const A = (r) => '(around:' + r + ',' + lat + ',' + lon + ')';
    return '[out:json][timeout:30];(' +
      'way["building"]' + A(380) + ';relation["building"]["type"="multipolygon"]' + A(380) + ';' +
      'way["building:part"]' + A(380) + ';relation["building:part"]["type"="multipolygon"]' + A(380) + ';' +
      'way["highway"]' + A(420) + ';relation["highway"="pedestrian"]' + A(420) + ';' +
      'way["natural"~"^(water|wood|scrub|sand|beach|tree_row|grassland|heath|wetland|bare_rock)$"]' + A(600) + ';relation["natural"~"^(water|wood)$"]' + A(600) + ';' +
      'way["waterway"]' + A(600) + ';' +
      'way["leisure"~"^(park|pitch|playground|garden|stadium|track|sports_centre)$"]' + A(400) + ';relation["leisure"~"^(park|garden|pitch)$"]' + A(400) + ';' +
      'way["landuse"~"^(grass|forest|recreation_ground|village_green|meadow|cemetery|railway|flowerbed|orchard|farmland|allotments|plant_nursery)$"]' + A(400) + ';relation["landuse"~"^(grass|forest|recreation_ground)$"]' + A(400) + ';' +
      'way["amenity"~"^(parking|fountain)$"]' + A(400) + ';relation["amenity"="parking"]' + A(400) + ';' +
      'way["place"="square"]' + A(400) + ';relation["place"="square"]' + A(400) + ';' +
      'way["barrier"~"^(wall|retaining_wall|fence|hedge|city_wall|guard_rail)$"]' + A(380) + ';' +
      'way["railway"~"^(rail|subway|light_rail|tram|narrow_gauge)$"]' + A(420) + ';' +
      'way["man_made"~"^(bridge|pier)$"]' + A(420) + ';' +
      'node["natural"="tree"]' + A(380) + ';' +
      'node["highway"~"^(crossing|traffic_signals|bus_stop|street_lamp)$"]' + A(400) + ';' +
      'node["railway"="subway_entrance"]' + A(400) + ';node["public_transport"="platform"]["bus"="yes"]' + A(400) + ';' +
      'node["amenity"~"^(bench|bicycle_rental|fountain|waste_basket|post_box|telephone)$"]' + A(380) + ';' +
      ');out geom qt;';
  }
  const flatOf = geom => { const f = []; geom.forEach(g => { f.push(+g.lat.toFixed(6), +g.lon.toFixed(6)); }); return f; };
  // 멀티폴리곤: 조각난 외곽·안쪽 길을 끝점끼리 이어 닫힌 고리로 만든다
  function rings(members, role) {
    const segs = members.filter(m => m.type === 'way' && m.geometry && (m.role || 'outer') === role).map(m => m.geometry.map(g => [g.lat, g.lon]));
    const out = [], same = (a, b) => Math.abs(a[0] - b[0]) < 1e-7 && Math.abs(a[1] - b[1]) < 1e-7;
    while (segs.length) {
      let ring = segs.shift(), guard = 0;
      while (!same(ring[0], ring[ring.length - 1]) && guard++ < 400) {
        const end = ring[ring.length - 1], i = segs.findIndex(s => same(s[0], end) || same(s[s.length - 1], end));
        if (i < 0) break; const s = segs.splice(i, 1)[0]; ring = ring.concat(same(s[0], end) ? s.slice(1) : s.reverse().slice(1));
      }
      if (ring.length >= 4) { const f = []; ring.forEach(p => f.push(+p[0].toFixed(6), +p[1].toFixed(6))); out.push(f); }
    }
    return out;
  }
  async function fetchRaw(lat, lon) {
    const q = query(lat, lon);
    let lastErr;
    for (const url of MIRRORS) {
      const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), 12000);
      try {
        const res = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ctrl.signal });
        clearTimeout(timer);
        if (!res.ok) { lastErr = new Error('osm ' + res.status); continue; }
        const js = await res.json();
        // 압축 저장: [태그, 종류(w 길·n 점·r 관계), 좌표]
        const out = [];
        for (const el of js.elements || []) {
          const t = el.tags || {}, tag = {};
          for (const k in TAGS) if (t[TAGS[k]] !== undefined) tag[k] = t[TAGS[k]];
          if (tag.in) continue;
          if (el.type === 'node') out.push([tag, 'n', [+el.lat.toFixed(6), +el.lon.toFixed(6)]]);
          else if (el.type === 'way' && el.geometry) out.push([tag, 'w', flatOf(el.geometry)]);
          else if (el.type === 'relation' && el.members) { const o = rings(el.members, 'outer'); if (o.length) out.push([tag, 'r', [o, rings(el.members, 'inner')]]); }
        }
        return out;
      } catch (e) { clearTimeout(timer); lastErr = e; }
    }
    throw lastErr || new Error('osm');
  }
  const num = v => { const f = parseFloat(String(v || '').replace(',', '.')); return isFinite(f) ? f : NaN; };
  const area2 = p => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j][0] + p[i][0]) * (p[j][1] - p[i][1]); return Math.abs(a / 2); };
  const centroid = p => { let x = 0, z = 0; p.forEach(q => { x += q[0]; z += q[1]; }); return [x / p.length, z / p.length]; };
  const inPolyM = (x, z, pts) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if (((a[1] > z) !== (b[1] > z)) && (x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1] + 1e-9) + a[0])) c = !c; } return c; };
  // 수종: 학명(속) → 게임 나무 모양
  const TREE_SP = { Platanus: 'plane', Ginkgo: 'ginkgo', Zelkova: 'round', Pinus: 'pine', Prunus: 'cherry', Metasequoia: 'pine', Chionanthus: 'round', Acer: 'round', Quercus: 'round', Sophora: 'round', Styphnolobium: 'round', Juniperus: 'pine', Taxus: 'pine', Cornus: 'round', Magnolia: 'round' };
  DD.emptyMap = (lat, lon, source) => ({ buildings: [], roads: [], water: [], parks: [], parking: [], crossings: [], plazas: [], greens: [], barriers: [], rails: [], crossWays: [], labels: [],
    pois: { trees: [], signals: [], busStops: [], subway: [], lamps: [], benches: [], bikes: [], fountains: [], bins: [], posts: [] }, source, nearWater: false, lat, lon });
  DD.fetchOSM = async function (lat, lon) {
    let raw = null, k = CKEY(lat, lon);
    try { const c = localStorage.getItem(k); if (c) { const o = JSON.parse(c); if (Date.now() - o.t < 30 * 864e5) raw = o.d; } } catch (e) { }
    if (!raw) {
      raw = await fetchRaw(lat, lon);
      const save = () => localStorage.setItem(k, JSON.stringify({ t: Date.now(), d: raw }));
      try { save(); } catch (e) { try { Object.keys(localStorage).filter(x => x.startsWith('dd.osm') || x.startsWith('dd.sat')).forEach(x => localStorage.removeItem(x)); save(); } catch (e2) { } }
    }
    return DD.parseOSM(raw, lat, lon);
  };
  DD.parseOSM = function (raw, lat, lon) {
    const L = toLocal(lat, lon), map = DD.emptyMap(lat, lon, 'osm');
    const P = flat => { const pts = []; for (let i = 0; i < flat.length; i += 2) pts.push(L(flat[i], flat[i + 1])); return pts; };
    const under = t => /^(yes|culvert|flooded)$/.test(t.tn || '') || num(t.ly) < 0 || /underground|underwater/.test(t.lo || '');
    const parts = [], outlines = [];
    for (const [t, kind, g] of raw) {
      if (kind === 'n') {
        const [x, z] = L(g[0], g[1]), pp = map.pois;
        if (t.n === 'tree') { const gen = (t.ge || t.sp || '').split(' ')[0]; pp.trees.push({ x, z, sp: TREE_SP[gen] || (t.lt === 'needleleaved' ? 'pine' : 'round'), h: num(t.h) || 0 }); }
        else if (t.hw === 'crossing' && t.cr !== 'unmarked' && t.cw !== 'no' && t.cr !== 'no') map.crossings.push({ x, z, node: true, sig: t.cr === 'traffic_signals' || t.cw === 'zebra;traffic_signals' });
        else if (t.hw === 'traffic_signals') pp.signals.push([x, z]);
        else if (t.hw === 'bus_stop' || t.pt === 'platform') { if (!pp.busStops.some(b => Math.hypot(b[0] - x, b[1] - z) < 6)) pp.busStops.push([x, z, t.nm || '']); }
        else if (t.hw === 'street_lamp') pp.lamps.push([x, z]);
        else if (t.rw === 'subway_entrance') pp.subway.push([x, z, t.nm || '']);
        else if (t.am === 'bench') pp.benches.push([x, z]);
        else if (t.am === 'bicycle_rental') pp.bikes.push([x, z]);
        else if (t.am === 'fountain') pp.fountains.push([x, z, 3]);
        else if (t.am === 'waste_basket') pp.bins.push([x, z]);
        else if (t.am === 'post_box' || t.am === 'telephone') pp.posts.push([x, z, t.am]);
        continue;
      }
      // 길(w)은 고리 하나, 관계(r)는 외곽 고리 여러 개 + 구멍
      const polys = kind === 'r' ? g[0].map(f => ({ pts: P(f).slice(0, -1), holes: g[1].map(h => P(h).slice(0, -1)).filter(h => h.length >= 3 && inPolyM(h[0][0], h[0][1], P(f))) })) : null;
      const pts = kind === 'w' ? P(g) : null, closed = pts && pts.length > 3 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 0.01;
      const areas = polys || (closed ? [{ pts: pts.slice(0, -1), holes: [] }] : []);
      if (t.b || t.bp) {
        if (under(t) || t.b === 'no' || t.bp === 'no' || !areas.length) continue;
        const lv = num(t.l), ml = num(t.ml);
        let h = num(t.h); if (!h && lv) h = lv * 3.2 + (num(t.rh) || 0);
        let mh = num(t.mh); if (!mh && ml) mh = ml * 3.2;
        const roof = t.b === 'roof' || t.bp === 'roof';
        for (const a of areas) {
          if (a.pts.length < 3) continue;
          const rec = { pts: a.pts, holes: a.holes, h: h || 0, mh: mh || 0, kind: t.b && t.b !== 'yes' ? t.b : t.bp && t.bp !== 'yes' ? t.bp : (t.am || t.tr || 'yes'), part: !!t.bp && !t.b, roof, levels: lv || 0,
            rs: t.rs, rh: num(t.rh) || (num(t.rl) ? num(t.rl) * 2.6 : 0), rc: t.rc, bc: t.bc, bm: t.bm, rm: t.rm, name: t.nm, am: t.am,
            hist: /joseon|korean|hanok|traditional|goryeo/.test((t.ar || '') + ' ' + (t.b || '')) || (!t.ar && /^(city_gate|gate|temple|shrine|pagoda)$/.test(t.hi || '')) || /^(temple|shrine|pagoda)$/.test(t.b || '') && !t.ar };
          if (rec.hist && !rec.h) rec.h = /gate/.test(rec.kind + (t.hi || '')) ? 10 : 8;
          if (rec.roof && !rec.mh) { if (!rec.h) rec.h = 4.5; rec.mh = Math.max(2.6, rec.h - 0.6); }
          (rec.part ? parts : outlines).push(rec);
        }
        continue;
      }
      if (t.hw) {
        if (SKIP_HW.test(t.hw) || under(t)) continue;
        if (areas.length && (t.a === 'yes' || kind === 'r') && /pedestrian|footway|service|track|living_street/.test(t.hw)) { areas.forEach(a => map.plazas.push(a.pts)); continue; }
        if (!pts) continue;
        let w = ROAD_W[t.hw] || 6; const lanes = num(t.ln), wd = num(t.wd);
        const veh = !/footway|path|cycleway|steps|pedestrian|bridleway|track/.test(t.hw);
        if (veh && lanes > 0) w = Math.max(w * 0.5, lanes * LANE_W + 0.6); if (wd > 0 && wd < 60) w = wd;
        if (t.sv === 'parking_aisle' || t.sv === 'driveway') w = Math.min(w, 4.5);
        const r = { pts, w, type: t.hw, lanes: lanes || 0, oneway: t.ow === 'yes' || t.ow === '1' ? 1 : t.ow === '-1' ? -1 : 0, bridge: !!t.br && t.br !== 'no', name: t.nm || '', fw: t.fw || '', sf: t.sf || '' };
        if (t.hw === 'footway' && t.fw === 'crossing' || t.hw === 'cycleway' && t.cr) { if (t.cr !== 'unmarked' && t.cw !== 'no') map.crossWays.push(pts); continue; }
        map.roads.push(r); continue;
      }
      if (t.n === 'water' || t.ww) {
        if (under(t)) continue;
        if (t.ww && !areas.length) { if (/river|stream|canal|ditch|drain/.test(t.ww)) map.roads.push({ pts, w: t.ww === 'river' ? 40 : t.ww === 'canal' ? 14 : t.ww === 'stream' ? 5 : 2.5, type: 'water' }); }
        else areas.forEach(a => map.water.push(a.pts));
        map.nearWater = true; continue;
      }
      if (t.n === 'tree_row' && pts) { for (let i = 1; i < pts.length; i++) { const [x0, z0] = pts[i - 1], [x1, z1] = pts[i], d = Math.hypot(x1 - x0, z1 - z0); for (let s = 0; s < d; s += 7) map.pois.trees.push({ x: x0 + (x1 - x0) * s / d, z: z0 + (z1 - z0) * s / d, sp: 'round', h: 0, row: true }); } continue; }
      if (t.ba && pts && !under(t)) { map.barriers.push({ pts, kind: t.ba, hist: !!t.hi }); continue; }
      if (t.rw && pts) { if (!under(t) && !/subway/.test(t.rw) || (t.rw === 'subway' && !under(t) && (num(t.ly) > 0 || t.br))) map.rails.push({ pts, kind: t.rw, bridge: !!t.br }); continue; }
      if (t.mm && areas.length) { areas.forEach(a => map.plazas.push(a.pts)); continue; }
      if (!areas.length) continue;
      if (t.am === 'parking') { if (!/underground|multi-storey/.test(t.pk || '')) areas.forEach(a => map.parking.push(a.pts)); continue; }
      if (t.am === 'fountain') { areas.forEach(a => { const c = centroid(a.pts); map.pois.fountains.push([c[0], c[1], Math.sqrt(area2(a.pts) / Math.PI)]); }); continue; }
      if (t.pl === 'square') { areas.forEach(a => { map.plazas.push(a.pts); if (t.nm) { const c = centroid(a.pts); map.labels.push({ x: c[0], z: c[1], name: t.nm, kind: 'place', y: 1 }); } }); continue; }
      const gk = t.n === 'wood' || t.lu === 'forest' || t.lu === 'orchard' ? 'forest' : t.n === 'scrub' || t.n === 'heath' ? 'scrub' : t.n === 'sand' || t.n === 'beach' || t.n === 'bare_rock' ? 'sand' : t.le === 'garden' || t.lu === 'flowerbed' || t.lu === 'plant_nursery' ? 'garden' : t.le === 'pitch' || t.le === 'track' || t.le === 'stadium' || t.le === 'sports_centre' ? 'pitch' : t.lu === 'railway' ? 'rail' : t.le === 'park' || t.le === 'playground' || t.lu === 'recreation_ground' ? 'park' : 'grass';
      if (gk === 'rail') continue;
      areas.forEach(a => {
        map.greens.push({ pts: a.pts, kind: gk });
        if (gk === 'park' || gk === 'grass' || gk === 'forest' || gk === 'garden') map.parks.push(a.pts);
        if (t.nm && area2(a.pts) > 1500) { const c = centroid(a.pts); map.labels.push({ x: c[0], z: c[1], name: t.nm, kind: 'park', y: 1 }); }
      });
    }
    // 파트가 있는 건물 외곽선은 그리지 않고(파트가 대신) 충돌·바닥 그림에만 쓴다
    outlines.forEach(o => { o.shell = parts.some(p => { const c = centroid(p.pts); return inPolyM(c[0], c[1], o.pts); }); });
    const all = outlines.concat(parts);
    // 높이가 없는 건물: 반경 90m 안 높이 있는 건물들의 중앙값(6~45m), 없으면 용도별 기본값
    const known = all.filter(b => b.h > 0).map(b => ({ c: centroid(b.pts), h: b.h }));
    all.forEach(b => {
      if (b.h > 0) return;
      const k = b.kind, c = centroid(b.pts), ar = area2(b.pts);
      if (/house|detached|garage|garages|shed|hut|cabin|kiosk|toilets|carport|service|guardhouse/.test(k)) { b.h = /garage|shed|kiosk|toilets|carport|service|guardhouse|hut/.test(k) ? 3.4 : 6.5; return; }
      const near = known.filter(q => Math.hypot(q.c[0] - c[0], q.c[1] - c[1]) < 90).map(q => q.h).sort((a, c2) => a - c2);
      let h = near.length >= 3 ? near[near.length >> 1] : k === 'apartments' ? 45 : 10;
      if (ar < 120) h = Math.min(h, 10); else if (ar < 300) h = Math.min(h, 18);
      b.h = Math.max(6, Math.min(45, h));
    });
    all.forEach(b => {
      b.h = Math.min(b.h, 330); b.mh = Math.min(b.mh, b.h - 0.3);
      if (b.part) b.shell = false;
      map.buildings.push(b);
      if (b.name && !b.part && area2(b.pts) > 350) { const c = centroid(b.pts); map.labels.push({ x: c[0], z: c[1], name: b.name, kind: 'building', y: b.h + 3 }); }
    });
    // 이름 있는 큰길: 가장 긴 구간 가운데에 이름표 하나
    const byName = new Map(); map.roads.forEach(r => { if (!r.name || r.type === 'water' || r.w < 6) return; for (let i = 1; i < r.pts.length; i++) { const L2 = Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]), cur = byName.get(r.name); if (!cur || L2 > cur.L) byName.set(r.name, { L: L2, x: (r.pts[i][0] + r.pts[i - 1][0]) / 2, z: (r.pts[i][1] + r.pts[i - 1][1]) / 2 }); } });
    byName.forEach((v, name) => { if (v.L > 25) map.labels.push({ x: v.x, z: v.z, name, kind: 'road', y: 0.5 }); });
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

  // ── 위성사진 지표 분류: Esri 위성 타일(z16, CORS 허용)에서 초록 식생 비율을 4m 격자로 뽑는다.
  // 사진을 바닥에 쓰지 않고, 잔디·포장 판정에만 쓴다(그림은 일러스트 팔레트로). 그늘(어두운 곳)은 판정에서 뺀다.
  const SAT_N = 180, SAT_CELL = 4;
  DD.fetchSatCover = async function (lat, lon) {
    const k = 'dd.sat1.' + lat.toFixed(4) + ',' + lon.toFixed(4);
    const unpack = s => { const b = atob(s), g = new Float32Array(SAT_N * SAT_N), kn = new Float32Array(SAT_N * SAT_N); for (let i = 0; i < g.length; i++) { const v = b.charCodeAt(i); g[i] = (v & 15) / 15; kn[i] = (v >> 4) / 15; } return { g, kn }; };
    let grid = null;
    try { const c = JSON.parse(localStorage.getItem(k)); if (c && Date.now() - c.t < 60 * 864e5) grid = unpack(c.d); } catch (e) { }
    if (!grid) {
      const z = 16, n = Math.pow(2, z) * 256, LL = DD.toLatLon(lat, lon);
      const px = (la, lo) => { const s = Math.sin(la * Math.PI / 180); return [(lo + 180) / 360 * n, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n]; };
      const H = SAT_N * SAT_CELL / 2, [ax, ay] = px(...LL(-H, -H)), [bx, by] = px(...LL(H, H));
      const tx0 = Math.floor(ax / 256), ty0 = Math.floor(ay / 256), tx1 = Math.floor(bx / 256), ty1 = Math.floor(by / 256);
      if ((tx1 - tx0 + 1) * (ty1 - ty0 + 1) > 16) throw new Error('sat tiles');
      const W = (tx1 - tx0 + 1) * 256, Hh = (ty1 - ty0 + 1) * 256, cv = document.createElement('canvas'); cv.width = W; cv.height = Hh; const g = cv.getContext('2d', { willReadFrequently: true });
      const jobs = []; for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) jobs.push((async () => {
        const ctrl = new AbortController(), tm = setTimeout(() => ctrl.abort(), 9000);
        const res = await fetch('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/' + z + '/' + ty + '/' + tx, { mode: 'cors', signal: ctrl.signal }); clearTimeout(tm);
        if (!res.ok) throw new Error('sat ' + res.status); g.drawImage(await createImageBitmap(await res.blob()), (tx - tx0) * 256, (ty - ty0) * 256);
      })());
      await Promise.all(jobs);
      const d = g.getImageData(0, 0, W, Hh).data, gs = new Float32Array(SAT_N * SAT_N), ks = new Float32Array(SAT_N * SAT_N), cnt = new Float32Array(SAT_N * SAT_N);
      const sx = (bx - ax) / (SAT_N * SAT_CELL), sy = (by - ay) / (SAT_N * SAT_CELL);
      for (let y = Math.floor(ay - ty0 * 256); y < Math.ceil(by - ty0 * 256); y++) for (let x = Math.floor(ax - tx0 * 256); x < Math.ceil(bx - tx0 * 256); x++) {
        const ci = Math.floor((x + tx0 * 256 - ax) / sx / SAT_CELL), cj = Math.floor((y + ty0 * 256 - ay) / sy / SAT_CELL);
        if (ci < 0 || cj < 0 || ci >= SAT_N || cj >= SAT_N || x < 0 || y < 0 || x >= W || y >= Hh) continue;
        const o = (y * W + x) * 4, r = d[o], gg = d[o + 1], b = d[o + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), dl = mx - mn + 1e-6, s = dl / (mx + 1);
        let h = mx === r ? ((gg - b) / dl) % 6 : mx === gg ? (b - r) / dl + 2 : (r - gg) / dl + 4; h = (h < 0 ? h + 6 : h) * 60;
        const i = cj * SAT_N + ci; cnt[i]++;
        if (mx < 52) continue; // 그늘
        ks[i]++; if (h > 58 && h < 140 && s > 0.14 && 2 * gg - r - b > 10) gs[i]++;
      }
      grid = { g: new Float32Array(SAT_N * SAT_N), kn: new Float32Array(SAT_N * SAT_N) };
      let pack = ''; for (let i = 0; i < gs.length; i++) { const gv = ks[i] ? gs[i] / ks[i] : 0, kv = cnt[i] ? ks[i] / cnt[i] : 0; const a = Math.round(gv * 15), bq = Math.round(kv * 15); grid.g[i] = a / 15; grid.kn[i] = bq / 15; pack += String.fromCharCode(a | bq << 4); }
      try { localStorage.setItem(k, JSON.stringify({ t: Date.now(), d: btoa(pack) })); } catch (e) { }
    }
    // 그늘 칸은 주변 판정으로 메우기 위해 (식생×확실도, 확실도)를 같이 돌려준다
    return { N: SAT_N, cell: SAT_CELL, green: grid.g, known: grid.kn };
  };

  // 위치 시드로 만드는 도시 블록 (OSM을 못 불러올 때 사용)
  DD.genMap = function (lat, lon) {
    const R = DD.rng(DD.hash('map' + lat.toFixed(3) + ',' + lon.toFixed(3)));
    const map = DD.emptyMap(lat, lon, 'gen');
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
