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
    vehSegs = []; map.roads.filter(isVeh).forEach(r => { for (let i = 1; i < r.pts.length; i++) vehSegs.push([r.pts[i - 1][0], r.pts[i - 1][1], r.pts[i][0], r.pts[i][1], r.w]); });
    const tex = paintGround(map);
    _.groundTex = tex; _.whiteUV = [2 / TEX, 1 - 2 / TEX];
    if (!_.groundMat) _.groundMat = new THREE.MeshLambertMaterial({ map: tex }); else { _.groundMat.map = tex; _.groundMat.needsUpdate = true; }
    _.pitMat && (_.pitMat.map = tex, _.pitMat.needsUpdate = true);
    buildObstacles(map); groundMesh = null; W.rebuildGround();
    // 트럭이 드나들 도로 지점
    _.roadPts = []; map.roads.filter(r => r.type !== 'water' && r.w >= 5).forEach(r => r.pts.forEach((p, i) => { if (i) { const q = r.pts[i - 1]; for (let t = 0; t < 1; t += 0.2) _.roadPts.push([q[0] + (p[0] - q[0]) * t, q[1] + (p[1] - q[1]) * t]); } }));
    buildWater(map); buildBuildings(map); buildTrees(map); buildProps(map); buildPeds(map); buildBirds();
    _.applySky(true);
  };

  // ── 바닥 그림(2048² 캔버스, 1px ≈ 0.35m) ──────────────────────
  function paintGround(map) {
    const { SIZE, HALF, TEX } = _;
    const cv = document.createElement('canvas'); cv.width = cv.height = TEX;
    const g = cv.getContext('2d'), S = TEX / SIZE, P = (x, z) => [(x + HALF) * S, (z + HALF) * S];
    const R = DD.rng(7);
    const path = pts => { g.beginPath(); pts.forEach((p, i) => { const q = P(p[0], p[1]); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); };
    const poly = (pts, fill) => { path(pts); g.closePath(); g.fillStyle = fill; g.fill(); };
    const line = (pts, w, style, dash) => { path(pts); g.lineWidth = w * S; g.strokeStyle = style; g.lineCap = dash ? 'butt' : 'round'; g.lineJoin = 'round'; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]); };
    const ring = (pts, w, style) => line(pts.concat([pts[0]]), w, style);
    const pattern = (n, draw) => { const c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d'), n); return g.createPattern(c, 'repeat'); };
    // 잔디: 큰 얼룩(마른 곳·짙은 곳) → 중간 얼룩 → 잔결
    g.fillStyle = LAWN; g.fillRect(0, 0, TEX, TEX);
    const blob = (n, r0, r1, cols) => { for (let i = 0; i < n; i++) { const x = R() * TEX, y = R() * TEX, r = r0 + R() * (r1 - r0), c = cols[Math.floor(R() * cols.length)], gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c); gr.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); } };
    blob(110, 60, 240, ['rgba(178,176,98,.26)', 'rgba(56,112,60,.26)', 'rgba(118,166,82,.22)']);
    blob(900, 8, 46, ['rgba(64,122,56,.16)', 'rgba(196,212,138,.14)', 'rgba(150,146,92,.12)']);
    for (let i = 0; i < 30000; i++) { const x = R() * TEX, y = R() * TEX; g.fillStyle = R() < 0.5 ? 'rgba(48,98,46,.2)' : 'rgba(212,230,166,.17)'; g.fillRect(x, y, 1, 2 + R() * 2); }
    // 공원: 조금 짙은 잔디 + 잔디 깎은 줄무늬
    map.parks.forEach(p => {
      poly(p, 'rgba(92,160,74,.55)');
      g.save(); path(p); g.closePath(); g.clip();
      const a = Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]), c = P(p[0][0], p[0][1]); g.translate(c[0], c[1]); g.rotate(a);
      g.fillStyle = 'rgba(206,228,150,.11)'; for (let v = -400; v < 400; v += 12) g.fillRect(-600, v * S, 1200, 6 * S);
      g.restore(); ring(p, 1.2, 'rgba(70,120,60,.35)');
    });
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
    map.water.forEach(p => { ring(p, 10, '#A49C7E'); ring(p, 5, '#8E9474'); }); wl.forEach(r => { line(r.pts, r.w + 10, '#A49C7E'); line(r.pts, r.w + 5, '#8E9474'); });
    map.water.forEach(p => poly(p, '#3C6F86')); wl.forEach(r => line(r.pts, r.w, '#3C6F86'));
    // 도로: 인도(보도블록) → 연석 → 차도. 좁은 길은 보행로
    const roads = map.roads.filter(r => r.type !== 'water'), veh = roads.filter(isVeh), foot = roads.filter(r => !isVeh(r)), big = veh.filter(r => r.w >= 6);
    const pave = pattern(8, (c, n) => { c.fillStyle = '#CFC8B9'; c.fillRect(0, 0, n, n); c.fillStyle = 'rgba(120,110,95,.22)'; c.fillRect(0, 0, n, 1); c.fillRect(0, 0, 1, n); c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(1, 1, 3, 3); });
    big.forEach(r => line(r.pts, r.w + 7.5, pave));
    foot.forEach(r => line(r.pts, r.w + 0.6, '#BDB4A2')); foot.forEach(r => line(r.pts, r.w, pave));
    veh.forEach(r => line(r.pts, r.w + 1.0, '#ECE8DE'));
    const asph = pattern(16, (c, n) => { c.fillStyle = '#5D6368'; c.fillRect(0, 0, n, n); const r2 = DD.rng(3); for (let i = 0; i < 40; i++) { c.fillStyle = r2() < 0.5 ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.07)'; c.fillRect(r2() * n, r2() * n, 1, 1); } });
    veh.forEach(r => line(r.pts, r.w, r.w >= 6 ? asph : '#6C7276'));
    big.filter(r => r.w >= 12).forEach(r => line(r.pts, 0.4, '#E9C25A', [4 * S, 3 * S]));
    big.filter(r => r.w >= 7 && r.w < 12).forEach(r => line(r.pts, 0.3, '#F2F0EA', [3 * S, 3 * S]));
    // 횡단보도(막대 3m × 0.6m) + 정지선
    const zebra = (x, z, ux, uz, w) => {
      const q = P(x, z); g.save(); g.translate(q[0], q[1]); g.rotate(Math.atan2(uz, ux)); g.fillStyle = 'rgba(244,242,236,.92)';
      for (let n = -w / 2 + 0.7; n <= w / 2 - 0.6; n += 1.2) g.fillRect(-1.5 * S, (n - 0.3) * S, 3 * S, 0.6 * S);
      g.fillRect(2.6 * S, 0, 0.45 * S, (w / 2 - 0.4) * S); g.restore();
    };
    (map.crossings || []).forEach(c => zebra(c.x, c.z, c.dir ? 0 : 1, c.dir ? 1 : 0, c.w || 9));
    if (map.source === 'osm') {
      const nodes = new Map(); veh.forEach((r, ri) => r.pts.forEach((p, i) => { const k = Math.round(p[0]) + ',' + Math.round(p[1]); if (!nodes.has(k)) nodes.set(k, []); nodes.get(k).push([ri, i]); }));
      nodes.forEach(list => {
        const rs = new Set(list.map(a => a[0])); if (rs.size < 2) return; const maxW = Math.max(...[...rs].map(i => veh[i].w));
        list.forEach(([ri, i]) => { const r = veh[ri]; if (r.w < 6) return; [i - 1, i + 1].forEach(j => { const q = r.pts[j], p = r.pts[i]; if (!q) return; const L = Math.hypot(q[0] - p[0], q[1] - p[1]), off = maxW / 2 + 3; if (L < off + 5) return; const ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L; zebra(p[0] + ux * off, p[1] + uz * off, ux, uz, r.w); }); });
      });
    }
    // 맨홀: 차로 위 약 30m 간격
    big.forEach(r => { for (let i = 1; i < r.pts.length; i++) { const [x0, z0] = r.pts[i - 1], [x1, z1] = r.pts[i], L = Math.hypot(x1 - x0, z1 - z0); if (L < 8) continue; const nx = -(z1 - z0) / L, nz = (x1 - x0) / L; for (let t = 10 + R() * 10; t < L - 4; t += 26 + R() * 12) { const off = (R() < 0.5 ? -1 : 1) * r.w * 0.22, q = P(x0 + (x1 - x0) * t / L + nx * off, z0 + (z1 - z0) * t / L + nz * off); g.fillStyle = '#3F4447'; g.beginPath(); g.arc(q[0], q[1], 0.5 * S + 0.5, 0, 7); g.fill(); g.strokeStyle = 'rgba(210,210,205,.55)'; g.lineWidth = 1; g.stroke(); } } });
    // 건물 둘레 포장 띠와 바닥 그림자
    map.buildings.forEach(b => ring(b.pts, 2.6, 'rgba(206,199,186,.9)'));
    map.buildings.forEach(b => poly(b.pts.map(p => [p[0] + 1.5, p[1] + 1.5]), 'rgba(30,60,50,.2)'));
    g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, 8, 8); // 구덩이 벽용 흰 칸(정점 색을 그대로 쓰기 위함)
    const tex = new THREE.CanvasTexture(cv); tex.anisotropy = _.renderer.capabilities.getMaxAnisotropy();
    return tex;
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
    occT += dt; if (occT < 0.15 || !_.player) return; occT = 0;
    const c = _.camera.position, p = _.player.position, cut = _.cam.mode === 'cut';
    buildingMeshes.forEach(b => {
      let hit = false;
      if (!cut && b.m.visible !== false) for (let i = 1; i < 24 && !hit; i++) { const t = i / 24, x = c.x + (p.x - c.x) * t, z = c.z + (p.z - c.z) * t, y = c.y + (p.y + 1 - c.y) * t; if (x > b.x0 - 0.5 && x < b.x1 + 0.5 && z > b.z0 - 0.5 && z < b.z1 + 0.5 && y < b.h + 1) hit = true; }
      if (hit !== !!b.faded) { b.faded = hit; b.m.material = hit ? [fadeRoof, fadeWall] : b.mat; b.m.castShadow = !hit; b.extra.forEach(e => { e.userData.hideOcc = hit; if (e.visible || hit === false) e.visible = !hit && b.m.visible; }); }
    });
  });
  W.refreshCityNearPits = function () { if (!lastMap) return; _.cityGroup.children.filter(o => o.userData.tree || o.userData.prop).forEach(o => { _.cityGroup.remove(o); o.geometry && o.geometry.dispose(); }); buildTrees(lastMap); };

  // 길찾기용 장애물 지도(1m 격자): 건물·물. 캔버스에 그려서 한 번에 만든다. 물가 경사용 흐린 물 지도도 같이
  function buildObstacles(map) {
    const { SIZE, HALF } = _, c = document.createElement('canvas'); c.width = c.height = SIZE; const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, SIZE, SIZE); g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 1.2; g.lineJoin = 'round';
    const poly = pts => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0] + HALF, p[1] + HALF) : g.moveTo(p[0] + HALF, p[1] + HALF)); g.closePath(); g.fill(); g.stroke(); };
    const water = () => { map.water.forEach(poly); map.roads.filter(r => r.type === 'water').forEach(r => { g.lineWidth = r.w; g.beginPath(); r.pts.forEach((p, i) => i ? g.lineTo(p[0] + HALF, p[1] + HALF) : g.moveTo(p[0] + HALF, p[1] + HALF)); g.stroke(); }); g.lineWidth = 1.2; };
    water();
    const wd = g.getImageData(0, 0, SIZE, SIZE).data;
    map.buildings.forEach(b => poly(b.pts));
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
    apt: { walls: [['#EEEAE1', '#7F99A8'], ['#E6E4DD', '#86A0AE'], ['#EFE9DD', '#8AA1A9']], pat: 'balcony', roofs: ['#6FAE8C', '#7AB595', '#9AA5A6'], rim: '#F3F1EA' },
    office: { walls: [['#93A6AF', '#56788C'], ['#A8B3B5', '#4F7286'], ['#7F939D', '#4A687B'], ['#C9C6BE', '#5D7A8A']], pat: 'curtain', roofs: ['#9AA2A4', '#8C9496'], rim: '#7F8B91' },
    com: { walls: [['#E4DCCD', '#7D98A6'], ['#D5CEC1', '#7A93A0'], ['#C7C1B4', '#6F8A98'], ['#B07255', '#6C8594'], ['#E9E5DA', '#7F97A3']], pat: 'grid', roofs: ['#8DB69A', '#A0A8AA', '#7BB394'], rim: '#ECE9E1' },
    house: { walls: [['#B06A4E', '#5F7A88'], ['#ECE2CD', '#6F8C9A'], ['#CDBDA3', '#6A8593'], ['#9F5C45', '#5D7684']], pat: 'punched', roofs: ['#5D5552', '#7A4B3E', '#4F5B63', '#86574A'], rim: '#E4DED2' }
  };
  function styleOf(b) {
    const k = b.kind || 'yes';
    if (/apartments|residential|dormitory/.test(k) && b.h >= 18) return 'apt';
    if (/house|detached|semidetached|garage|shed|hut|cabin|bungalow|terrace/.test(k) || b.h <= 7) return 'house';
    if (k === 'office' || b.h >= 40) return 'office';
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
  function buildBuildings(map) {
    const R = DD.rng(99), mats = {};
    const extraMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    Object.keys(STY).forEach(k => { mats[k] = STY[k].walls.map((w, i) => { const m = new THREE.MeshLambertMaterial({ map: facadeTex(STY[k].pat, w[0], w[1], false, 11 + i * 7 + k.length), emissiveMap: facadeTex(STY[k].pat, w[0], w[1], true, 211 + i * 13 + k.length), emissive: new THREE.Color('#FFC873'), emissiveIntensity: 0 }); _.registerWindowMat(m); return m; }); });
    const roofM = {}; Object.keys(STY).forEach(k => roofM[k] = STY[k].roofs.map(c => new THREE.MeshLambertMaterial({ color: c })));
    const storeM = [0, 1, 2].map(i => { const t = storeTex(false, 50 + i), e = storeTex(true, 50 + i); const m = new THREE.MeshLambertMaterial({ map: t, emissiveMap: e, emissive: new THREE.Color('#FFD9A0'), emissiveIntensity: 0 }); _.registerWindowMat(m); return m; });
    const AWN = ['#9C4A3E', '#3F6F58', '#3E5678', '#B48A3A', '#6B5A4E'];
    map.buildings.forEach(b => {
      const st = styleOf(b), S = STY[st];
      // 경사지: 가장 낮은 모서리를 기초로 박고 지붕은 가장 높은 모서리 + 건물 높이
      let lo = 1e9, hi = -1e9; b.pts.forEach(p => { const t = _.T(p[0], p[1]); lo = Math.min(lo, t); hi = Math.max(hi, t); });
      const base = lo - 0.4, top = hi + b.h;
      const shape = new THREE.Shape(b.pts.map(p => new THREE.Vector2(p[0], -p[1])));
      const geo = new THREE.ExtrudeGeometry(shape, { depth: top - base, bevelEnabled: false }); geo.rotateX(-Math.PI / 2); geo.translate(0, base, 0);
      const wm = mats[st][Math.floor(R() * mats[st].length)], rm = roofM[st][Math.floor(R() * roofM[st].length)];
      const m = new THREE.Mesh(geo, [rm, wm]); m.castShadow = true; m.receiveShadow = true; _.cityGroup.add(m);
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, cx = 0, cz = 0; b.pts.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); cx += p[0]; cz += p[1]; }); cx /= b.pts.length; cz /= b.pts.length;
      const rec = { m, x0, x1, z0, z1, h: top, mat: m.material, extra: [] }; buildingMeshes.push(rec);
      const parts = [], store = [], pts = b.pts.concat([b.pts[0]]);
      // 다각형 방향(바깥쪽 법선 구하기용)
      let area = 0; for (let i = 1; i < pts.length; i++) area += pts[i - 1][0] * pts[i][1] - pts[i][0] * pts[i - 1][1]; const sgn = area > 0 ? 1 : -1;
      // 직사각형에 가까운 주택은 모임지붕
      const e0 = [pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]], eL = Math.hypot(e0[0], e0[1]) || 1, ux = e0[0] / eL, uz = e0[1] / eL;
      let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; b.pts.forEach(p => { const a = p[0] * ux + p[1] * uz, c = -p[0] * uz + p[1] * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, c); b1 = Math.max(b1, c); });
      const obb = (a1 - a0) * (b1 - b0), hip = st === 'house' && b.pts.length <= 6 && Math.abs(area / 2) > obb * 0.85 && obb < 600;
      if (hip) {
        const w = a1 - a0 + 0.8, d = b1 - b0 + 0.8, rh = Math.min(w, d) * 0.38, ca = (a0 + a1) / 2, cb = (b0 + b1) / 2, g = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1); g.rotateY(Math.PI / 4); g.scale(w, rh, d); g.rotateY(-Math.atan2(uz, ux)); g.translate(ca * ux - cb * uz, top + rh / 2, ca * uz + cb * ux);
        parts.push({ g, c: rm.color.getStyle() });
      }
      for (let i = 1; i < pts.length; i++) {
        const [px0, pz0] = pts[i - 1], [px1, pz1] = pts[i], L = Math.hypot(px1 - px0, pz1 - pz0); if (L < 0.5) continue;
        const ry = -Math.atan2(pz1 - pz0, px1 - px0), mx = (px0 + px1) / 2, mz = (pz0 + pz1) / 2, nx = (pz1 - pz0) / L * sgn, nz = -(px1 - px0) / L * sgn;
        if (!hip) parts.push(boxAt(L + 0.3, st === 'house' ? 0.45 : 0.8, 0.32, mx, top + (st === 'house' ? 0.22 : 0.4), mz, ry, S.rim));
        // 상가: 차도에 면한 벽에 1층 진열창 + 차양
        if ((st === 'com' || (st === 'apt' && R() < 0.3)) && L >= 4 && roadGap(mx + nx * 2, mz + nz * 2) < 14) {
          const sy = lo + 1.7, g = new THREE.BoxGeometry(L - 0.4, 3.4, 0.12), uvA = g.attributes.uv; for (let k = 0; k < uvA.count; k++) uvA.setX(k, uvA.getX(k) * (L - 0.4) / 8);
          tmpM.compose(tmpP.set(mx + nx * 0.07, sy, mz + nz * 0.07), tmpQ.setFromEuler(tmpE.set(0, ry, 0)), tmpS.set(1, 1, 1)); g.applyMatrix4(tmpM); store.push({ g });
          if (R() < 0.75) parts.push(boxAt(L * 0.85, 0.07, 1.3, mx + nx * 0.62, lo + 3.25, mz + nz * 0.62, ry, AWN[Math.floor(R() * AWN.length)]));
        }
      }
      // 옥상 설비
      const fw = Math.min(x1 - x0, z1 - z0);
      if (st === 'apt') { parts.push(boxAt(Math.min(6, fw * 0.4), 3, 3.2, cx, top + 1.5, cz, 0, '#E7E4DC')); parts.push(boxAt(2.6, 1.8, 2, cx + 3.5, top + 0.9, cz, 0, '#8FA6B3')); }
      else if (st === 'office') { const pw = Math.max(3, fw * 0.45); parts.push(boxAt(pw, 3.4, pw * 0.8, cx, top + 1.7, cz, 0, '#B7BEC1')); for (let k = 0; k < 4 + Math.floor(R() * 4); k++) parts.push(boxAt(1.1, 0.8, 1.1, cx + (R() - 0.5) * (x1 - x0) * 0.7, top + 0.4, cz + (R() - 0.5) * (z1 - z0) * 0.7, 0, '#D3D6D3')); if (R() < 0.6) parts.push(boxAt(0.18, 7, 0.18, cx + pw * 0.3, top + 3.4 + 3.5, cz, 0, '#8D969A')); }
      else if (st === 'com' && b.h > 5) { for (let k = 0; k < 2 + Math.floor(R() * 4); k++) parts.push(boxAt(1.0, 0.75, 0.9, cx + (R() - 0.5) * (x1 - x0) * 0.6, top + 0.38, cz + (R() - 0.5) * (z1 - z0) * 0.6, R() * 3, '#D6D8D4')); if (R() < 0.55) parts.push(cylAt(0.9, 1.6, cx + (R() - 0.5) * 3, top + 0.8, cz + (R() - 0.5) * 3, '#6E93A6')); }
      if (parts.length) { const em = new THREE.Mesh(merge(parts), extraMat); em.castShadow = true; em.receiveShadow = true; _.cityGroup.add(em); rec.extra.push(em); }
      if (store.length) { const sm = new THREE.Mesh(merge(store, true), storeM[Math.floor(R() * storeM.length)]); _.cityGroup.add(sm); rec.extra.push(sm); }
    });
  }

  // ── 나무: 둥근 활엽수(느티나무), 은행나무(가로수), 소나무, 덤불. 계절 색, 120m 구역별로 묶어 시야 밖은 그리지 않음 ──
  function season() { const m = new Date().getMonth() + 1; return m >= 10 && m <= 11 ? 'autumn' : (m === 12 || m <= 2) ? 'winter' : m <= 4 ? 'spring' : 'summer'; }
  const TREE_COL = {
    round: { summer: ['#5DA145', '#6AAE4C', '#4E9440', '#73B455'], spring: ['#78BC52', '#86C75B', '#69AE4A'], autumn: ['#C5762F', '#A9552F', '#CF9A3A', '#7E9A3E'], winter: ['#7A8C54', '#869056', '#6D844F'] },
    ginkgo: { summer: ['#7DB04A', '#88B851'], spring: ['#98C958', '#A4CF60'], autumn: ['#E0B236', '#E8BF48', '#D5A32C'], winter: ['#A59F64', '#9A985C'] },
    pine: { all: ['#3E6B49', '#4A7A52', '#355F42'] },
    bush: { summer: ['#4F8C45', '#5A9A4C', '#467F3F'], spring: ['#5E9E4C', '#69A853'], autumn: ['#6E8A40', '#8A7A3A'], winter: ['#5E7E4A', '#58744A'] }
  };
  function swayMat(color) {
    const m = new THREE.MeshLambertMaterial({ color: color || '#ffffff', flatShading: true });
    m.onBeforeCompile = sh => { sh.uniforms.uTime = treeUniform; sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n float ph = instanceMatrix[3].x * 0.21 + instanceMatrix[3].z * 0.17;\n transformed.x += sin(uTime * 1.3 + ph) * 0.05 * (position.y + 1.0);\n transformed.z += cos(uTime * 1.1 + ph) * 0.035 * (position.y + 1.0);\n#endif'); };
    m.customProgramCacheKey = () => 'ddsway'; return m;
  }
  let treeMats = null;
  function buildTrees(map) {
    const { HALF } = _, R = DD.rng(1234), spots = [], sea = season();
    const blocked = (x, z, m) => Math.abs(x) > HALF - 8 || Math.abs(z) > HALF - 8 || insideLot(x, z, 3) || map.buildings.some(b => inPoly(x, z, b.pts)) || map.water.some(w => inPoly(x, z, w)) || (_.wsink && _.wsink(x, z) > 0.05) || roadGap(x, z) < (m || 0.6);
    const add = (x, z, sp, k) => { if (spots.length < 2600 && !blocked(x, z, sp === 'bush' ? 0.8 : 1.2)) spots.push([x, z, k, sp]); };
    // 가로수 줄: 길마다 한 수종(대개 은행나무)
    map.roads.filter(r => isVeh(r) && r.w >= 6).forEach((r, ri) => { const sp = DD.rng(ri + 5)() < 0.7 ? 'ginkgo' : 'round'; for (let i = 1; i < r.pts.length; i++) { const [x0, z0] = r.pts[i - 1], [x1, z1] = r.pts[i], L = Math.hypot(x1 - x0, z1 - z0); if (L < 1) continue; const nx = -(z1 - z0) / L, nz = (x1 - x0) / L, off = r.w / 2 + 2.2; for (let t = 6; t < L; t += 8 + R() * 2) [1, -1].forEach(sd => add(x0 + (x1 - x0) * t / L + nx * off * sd, z0 + (z1 - z0) * t / L + nz * off * sd, sp, 0.8 + R() * 0.25)); } });
    // 공원 숲: 군락으로 모아 심고, 가장자리엔 덤불
    map.parks.forEach(p => {
      let a = 1e9, b = -1e9, c = 1e9, d = -1e9; p.forEach(q => { a = Math.min(a, q[0]); b = Math.max(b, q[0]); c = Math.min(c, q[1]); d = Math.max(d, q[1]); });
      const n = Math.min(160, Math.max(6, (b - a) * (d - c) / 70)), clusters = Math.max(1, Math.round(n / 14));
      for (let k = 0; k < clusters; k++) { const ccx = a + R() * (b - a), ccz = c + R() * (d - c), pine = R() < 0.4; for (let i = 0; i < n / clusters; i++) { const x = ccx + (R() - 0.5) * 22, z = ccz + (R() - 0.5) * 22; if (inPoly(x, z, p)) add(x, z, R() < 0.12 ? 'bush' : pine ? 'pine' : 'round', 0.85 + R() * 0.6); } }
      for (let i = 1; i < p.length; i++) { const L = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); for (let t = 1; t < L; t += 2.2) if (R() < 0.45) { const x = p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t / L, z = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t / L; add(x + (R() - 0.5), z + (R() - 0.5), 'bush', 0.7 + R() * 0.4); } }
    });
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
      let nT = 0, nC = 0, nK = 0; list.forEach(s => { if (s[3] !== 'bush') nT++; nC += s[3] === 'round' ? 4 : s[3] === 'ginkgo' ? 3 : s[3] === 'bush' ? 2 : 0; nK += s[3] === 'pine' ? 3 : 0; });
      let ty0 = 0; list.forEach(s => ty0 += _.T(s[0], s[1])); ctr.y = ty0 / list.length;
      const mk = (geo, mat, n) => { if (!n) return null; const g = geo.clone(); const im = new THREE.InstancedMesh(g, mat, n); g.boundingSphere = new THREE.Sphere(ctr.clone(), CH * 0.75 + 12); im.castShadow = true; im.receiveShadow = true; im.userData.tree = true; _.cityGroup.add(im); return im; };
      const trunk = mk(baseTrunk, treeMats.trunk, nT), crown = mk(baseIco, treeMats.crown, nC), cone = mk(baseCone, treeMats.cone, nK);
      let it = 0, ic = 0, ik = 0;
      list.forEach((s, i) => {
        const [x, z, k, sp] = s, ty = _.T(x, z);
        if (sp !== 'bush') { const th = sp === 'ginkgo' ? 1.45 : sp === 'pine' ? 1.25 : 1; M.compose(p.set(x, ty + 1.1 * k * th, z), q.identity(), sc.set(k, k * th, k)); trunk.setMatrixAt(it++, M); }
        const put = (ox, oy, oz, sx, sy, sz, c) => { M.compose(p.set(x + ox * k, ty + oy * k, z + oz * k), q.identity(), sc.set(sx * k, sy * k, sz * k)); crown.setMatrixAt(ic, M); crown.setColorAt(ic++, col.set(c)); };
        if (sp === 'round') [[0, 3.3, 0, 1.7], [0.9, 2.8, 0.5, 1.25], [-0.9, 2.9, -0.3, 1.2], [0.1, 4.2, -0.2, 1.1]].forEach((o, j) => put(o[0], o[1], o[2], o[3], o[3] * 0.92, o[3], col.set(pal('round', i + j)).offsetHSL(0, 0, j === 3 ? 0.05 : 0).getStyle()));
        else if (sp === 'ginkgo') [[0, 3.3, 0, 1.0], [0, 4.4, 0.05, 0.95], [0, 5.4, 0, 0.68]].forEach((o, j) => put(o[0], o[1], o[2], o[3] * 0.85, o[3] * 1.15, o[3] * 0.85, col.set(pal('ginkgo', i + j)).offsetHSL(0, 0, j * 0.03).getStyle()));
        else if (sp === 'bush') [[0, 0.45, 0, 0.75], [0.55, 0.38, 0.2, 0.55]].forEach((o, j) => put(o[0], o[1], o[2], o[3], o[3] * 0.7, o[3], pal('bush', i + j)));
        else [[2.6, 1.6], [3.6, 1.25], [4.5, 0.85]].forEach((o, j) => { M.compose(p.set(x, ty + o[0] * k, z), q.identity(), sc.set(o[1] * k, k, o[1] * k)); cone.setMatrixAt(ik, M); cone.setColorAt(ik++, col.set(pal('pine', i + j))); });
      });
      [trunk, crown, cone].forEach(m => { if (m) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } });
    });
  }

  function buildProps(map) {
    const R = DD.rng(4321), lamps = [];
    map.roads.filter(r => r.type !== 'water' && r.w >= 7).forEach(r => {
      for (let i = 1; i < r.pts.length; i++) {
        const [x0, z0] = r.pts[i - 1], [x1, z1] = r.pts[i], L = Math.hypot(x1 - x0, z1 - z0); if (L < 1) continue;
        const nx = -(z1 - z0) / L, nz = (x1 - x0) / L, off = r.w / 2 + 0.8;
        for (let t = 14; t < L; t += 26) { const x = x0 + (x1 - x0) * t / L + nx * off, z = z0 + (z1 - z0) * t / L + nz * off; if (Math.abs(x) < 200 && Math.abs(z) < 200 && !insideLot(x, z, 1)) lamps.push([x, z]); }
        const dir = Math.atan2(z1 - z0, x1 - x0);
        for (let c = 0; c < Math.min(8, L / 40); c++) cars.push({ x0, z0, ux: (x1 - x0) / L, uz: (z1 - z0) / L, L, t: R() * L, sp: (R() < 0.5 ? 1 : -1) * (6 + R() * 5), lane: r.w * 0.22, nx, nz, dir, v: 0 });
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
    map.roads.filter(r => r.type !== 'water' && r.w >= 7).forEach(r => { for (let i = 1; i < r.pts.length; i++) { const [x0, z0] = r.pts[i - 1], [x1, z1] = r.pts[i], L = Math.hypot(x1 - x0, z1 - z0); if (L > 20) paths.push({ x0, z0, ux: (x1 - x0) / L, uz: (z1 - z0) / L, L, nx: -(z1 - z0) / L, nz: (x1 - x0) / L, off: r.w / 2 + 3.2 }); } });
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
      c.mesh.position.set(x, _.T(x, z), z); c.mesh.rotation.y = -c.dir + (c.sp < 0 ? Math.PI : 0);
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
