// DIG DEEEP – 도시: 바닥 지도, 건물(밤 창문 불빛), 흔들리는 나무, 가로등, 차량, 행인, 새, 부지 울타리
(function (DD) {
  const W = DD.World, _ = W._;
  const LAWN = _.LAWN = '#6CA94E';
  let groundMesh, cars = [], peds = [], birds = [], treeUniform = { value: 0 };
  function inPoly(x, z, pts) { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if (((a[1] > z) !== (b[1] > z)) && (x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1] + 1e-9) + a[0])) c = !c; } return c; }
  _.inPoly = inPoly;
  // 구덩이 부지(원) 근처에는 나무·가로등을 두지 않음
  const insideLot = (x, z, m) => (_.pitCircles || []).some(p => Math.hypot(x - p.x, z - p.z) < p.r + (m || 0));
  let lastMap = null, buildingMeshes = [];

  W.setMap = function (map) {
    const g0 = _.cityGroup; while (g0.children.length) { const m = g0.children.pop(); m.traverse && m.traverse(o => o.geometry && o.geometry.dispose()); }
    cars = []; peds = []; birds = [];
    const { SIZE, HALF, TEX } = _; lastMap = map; buildingMeshes = [];
    const cv = document.createElement('canvas'); cv.width = cv.height = TEX;
    const g = cv.getContext('2d'), S = TEX / SIZE, P = (x, z) => [(x + HALF) * S, (z + HALF) * S];
    g.fillStyle = '#86B866'; g.fillRect(0, 0, TEX, TEX);
    const R = DD.rng(7);
    for (let i = 0; i < 2400; i++) { g.fillStyle = R() < 0.5 ? 'rgba(70,130,60,.10)' : 'rgba(210,235,160,.10)'; g.beginPath(); g.arc(R() * TEX, R() * TEX, 6 + R() * 50, 0, 7); g.fill(); }
    const poly = (pts, fill) => { g.beginPath(); pts.forEach((p, i) => { const q = P(p[0], p[1]); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.closePath(); g.fillStyle = fill; g.fill(); };
    const line = (pts, w, style, dash) => { g.beginPath(); pts.forEach((p, i) => { const q = P(p[0], p[1]); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.lineWidth = w * S; g.strokeStyle = style; g.lineCap = dash ? 'butt' : 'round'; g.lineJoin = 'round'; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]); };
    map.parks.forEach(p => poly(p, '#7FBF5E'));
    map.water.forEach(p => poly(p, '#5BAAD0'));
    const roads = map.roads.filter(r => r.type !== 'water'), big = roads.filter(r => r.w >= 6);
    map.roads.filter(r => r.type === 'water').forEach(r => line(r.pts, r.w, '#5BAAD0'));
    big.forEach(r => line(r.pts, r.w + 6, '#D9D3C7')); big.forEach(r => line(r.pts, r.w + 1, '#BDB6A8')); big.forEach(r => line(r.pts, r.w, '#5E646A'));
    roads.filter(r => r.w < 6).forEach(r => line(r.pts, r.w, r.w < 3 ? '#E4DDCF' : '#6E7479'));
    big.filter(r => r.w >= 12).forEach(r => line(r.pts, 0.4, '#F2C94C', [4 * S, 3 * S]));
    big.filter(r => r.w >= 7 && r.w < 12).forEach(r => line(r.pts, 0.3, '#F4F2EC', [3 * S, 3 * S]));
    (map.crossings || []).forEach(c => { for (let k = -3; k <= 3; k++) { const ox = c.dir ? k * 1.4 : 0, oz = c.dir ? 0 : k * 1.4, w = c.dir ? 0.7 : 3.2, h = c.dir ? 3.2 : 0.7, q = P(c.x + ox - w / 2, c.z + oz - h / 2); g.fillStyle = '#F4F2EC'; g.fillRect(q[0], q[1], w * S, h * S); } });
    map.buildings.forEach(b => poly(b.pts.map(p => [p[0] + 1.5, p[1] + 1.5]), 'rgba(30,60,50,.18)'));
    g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, 8, 8); // 구덩이 벽용 흰 칸(정점 색을 그대로 쓰기 위함)
    const tex = new THREE.CanvasTexture(cv); tex.anisotropy = _.renderer.capabilities.getMaxAnisotropy();
    _.groundTex = tex; _.whiteUV = [2 / TEX, 1 - 2 / TEX];
    if (!_.groundMat) _.groundMat = new THREE.MeshLambertMaterial({ map: tex }); else { _.groundMat.map = tex; _.groundMat.needsUpdate = true; }
    _.pitMat && (_.pitMat.map = tex, _.pitMat.needsUpdate = true);
    groundMesh = null; W.rebuildGround(); buildObstacles(map);
    // 트럭이 드나들 도로 지점
    _.roadPts = []; map.roads.filter(r => r.type !== 'water' && r.w >= 5).forEach(r => r.pts.forEach((p, i) => { if (i) { const q = r.pts[i - 1]; for (let t = 0; t < 1; t += 0.2) _.roadPts.push([q[0] + (p[0] - q[0]) * t, q[1] + (p[1] - q[1]) * t]); } }));
    buildBuildings(map); buildTrees(map); buildProps(map); buildPeds(map); buildBirds();
    _.applySky(true);
  };
  // 바닥: 구덩이 부지마다 구멍을 뚫은 평면(구덩이 지형이 그 자리를 채움)
  // 지면: 지형 높이를 따르는 격자. 부지 자리는 셰이더에서 원형으로 뚫는다(구덩이 지형이 그 자리를 채움)
  const pitU = { value: Array.from({ length: 16 }, () => new THREE.Vector3(0, 0, -1)) }, pitN = { value: 0 };
  function holeShader(m) {
    m.onBeforeCompile = sh => {
      sh.uniforms.uPits = pitU; sh.uniforms.uPitN = pitN;
      sh.vertexShader = 'varying vec2 vGW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGW = (modelMatrix * vec4(position, 1.0)).xz;');
      sh.fragmentShader = 'uniform vec3 uPits[16]; uniform int uPitN; varying vec2 vGW;\n' + sh.fragmentShader.replace('void main() {', 'void main() {\n for (int i = 0; i < 16; i++) { if (i >= uPitN) break; if (distance(vGW, uPits[i].xy) < uPits[i].z) discard; }');
    };
    m.customProgramCacheKey = () => 'ddground';
  }
  W.rebuildGround = function () {
    if (!_.groundMat) return;
    const { HALF, SIZE } = _;
    if (!_.groundMat.userData.hole) { holeShader(_.groundMat); _.groundMat.userData.hole = 1; _.groundMat.needsUpdate = true; }
    const pc = (_.pitCircles || []).slice(0, 16); pitN.value = pc.length; pc.forEach((p, i) => pitU.value[i].set(p.x, p.z, p.r - 0.05));
    if (!groundMesh) { const geo = new THREE.PlaneGeometry(SIZE, SIZE, 160, 160); geo.rotateX(-Math.PI / 2); groundMesh = new THREE.Mesh(geo, _.groundMat); groundMesh.receiveShadow = true; _.cityGroup.add(groundMesh); groundMesh.userData.keep = 1; }
    const pos = groundMesh.geometry.attributes.position, uv = groundMesh.geometry.attributes.uv;
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i); pos.setY(i, _.T(x, z)); uv.setXY(i, (x + HALF) / SIZE, 1 - (z + HALF) / SIZE); }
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
      if (hit !== !!b.faded) { b.faded = hit; b.m.material = hit ? [fadeRoof, fadeWall] : b.mat; b.m.castShadow = !hit; b.extra.forEach(e => e.userData.hideOcc = hit); b.extra.forEach(e => { if (e.visible || hit === false) e.visible = !hit && b.m.visible; }); }
    });
  });
  W.refreshCityNearPits = function () { if (!lastMap) return; const keep = _.cityGroup.children.filter(o => o.userData.keep); _.cityGroup.children.filter(o => o.userData.tree || o.userData.prop).forEach(o => { _.cityGroup.remove(o); o.geometry && o.geometry.dispose(); }); buildTrees(lastMap); };

  // 길찾기용 장애물 지도(1m 격자): 건물·물. 캔버스에 그려서 한 번에 만든다
  function buildObstacles(map) {
    const { SIZE, HALF } = _, c = document.createElement('canvas'); c.width = c.height = SIZE; const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, SIZE, SIZE); g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 1.2; g.lineJoin = 'round';
    const poly = pts => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0] + HALF, p[1] + HALF) : g.moveTo(p[0] + HALF, p[1] + HALF)); g.closePath(); g.fill(); g.stroke(); };
    map.buildings.forEach(b => poly(b.pts)); map.water.forEach(poly);
    map.roads.filter(r => r.type === 'water').forEach(r => { g.lineWidth = r.w; g.beginPath(); r.pts.forEach((p, i) => i ? g.lineTo(p[0] + HALF, p[1] + HALF) : g.moveTo(p[0] + HALF, p[1] + HALF)); g.stroke(); });
    const d = g.getImageData(0, 0, SIZE, SIZE).data, o = new Uint8Array(SIZE * SIZE); for (let i = 0; i < o.length; i++) o[i] = d[i * 4] > 100 ? 1 : 0;
    _.obs = { N: SIZE, data: o };
  }
  function windowTex(wall, glass, emissive) {
    const t = _.canvasTex(64, 64, g => {
      g.fillStyle = emissive ? '#000' : wall; g.fillRect(0, 0, 64, 64);
      g.fillStyle = emissive ? '#FFD58A' : glass; g.fillRect(10, 18, 44, 26);
      if (!emissive) { g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(10, 18, 44, 6); g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(31, 18, 2, 26); g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(0, 58, 64, 6); }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 3.2, 1 / 3.0); return t;
  }
  function buildBuildings(map) {
    const em = windowTex(0, 0, true);
    const walls = [['#F4F4F0', '#8FB4C9'], ['#EEF0EE', '#86ADC4'], ['#F2EEE6', '#93B7C9']].map(c => { const m = new THREE.MeshLambertMaterial({ map: windowTex(c[0], c[1]), emissiveMap: em, emissive: new THREE.Color('#FFC873'), emissiveIntensity: 0 }); _.registerWindowMat(m); return m; });
    const roofs = ['#79C49B', '#6DB98F', '#88CBA6', '#A9B4B8'].map(c => new THREE.MeshLambertMaterial({ color: c }));
    const rim = new THREE.MeshLambertMaterial({ color: '#F7F7F3' }), box = new THREE.MeshLambertMaterial({ color: '#E9EAE6' });
    const R = DD.rng(99);
    map.buildings.forEach(b => {
      // 경사지: 가장 낮은 모서리를 기초로 박고 지붕은 가장 높은 모서리 + 건물 높이
      let lo = 1e9, hi = -1e9; b.pts.forEach(p => { const t = _.T(p[0], p[1]); lo = Math.min(lo, t); hi = Math.max(hi, t); });
      const base = lo - 0.4, top = hi + b.h;
      const shape = new THREE.Shape(b.pts.map(p => new THREE.Vector2(p[0], -p[1])));
      const geo = new THREE.ExtrudeGeometry(shape, { depth: top - base, bevelEnabled: false }); geo.rotateX(-Math.PI / 2); geo.translate(0, base, 0);
      const m = new THREE.Mesh(geo, [roofs[Math.floor(R() * roofs.length)], walls[Math.floor(R() * walls.length)]]);
      m.castShadow = true; m.receiveShadow = true; _.cityGroup.add(m);
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; b.pts.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); });
      const rec = { m, x0, x1, z0, z1, h: top, mat: m.material, extra: [] }; buildingMeshes.push(rec);
      const pts = b.pts.concat([b.pts[0]]);
      for (let i = 1; i < pts.length; i++) { const [x0, z0] = pts[i - 1], [x1, z1] = pts[i], L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.5) continue; const pr = new THREE.Mesh(new THREE.BoxGeometry(L, 0.7, 0.35), rim); pr.position.set((x0 + x1) / 2, top + 0.35, (z0 + z1) / 2); pr.rotation.y = -Math.atan2(z1 - z0, x1 - x0); _.cityGroup.add(pr); rec.extra.push(pr); }
      if (b.h > 8 && R() < 0.8) { let cx = 0, cz = 0; b.pts.forEach(p => { cx += p[0]; cz += p[1]; }); cx /= b.pts.length; cz /= b.pts.length; const t = new THREE.Mesh(new THREE.BoxGeometry(3 + R() * 3, 2.4, 3 + R() * 2), box); t.position.set(cx + (R() - 0.5) * 3, top + 1.2, cz + (R() - 0.5) * 3); t.castShadow = true; _.cityGroup.add(t); rec.extra.push(t); }
    });
  }

  function buildTrees(map) {
    const { HALF } = _, R = DD.rng(1234), spots = [];
    const ok = (x, z) => Math.abs(x) < HALF - 10 && Math.abs(z) < HALF - 10 && !insideLot(x, z, 3) && !map.buildings.some(b => inPoly(x, z, b.pts)) && !map.water.some(w => inPoly(x, z, w));
    map.roads.filter(r => r.type !== 'water' && r.w >= 6).forEach(r => { for (let i = 1; i < r.pts.length; i++) { const [x0, z0] = r.pts[i - 1], [x1, z1] = r.pts[i], L = Math.hypot(x1 - x0, z1 - z0); if (L < 1) continue; const nx = -(z1 - z0) / L, nz = (x1 - x0) / L, off = r.w / 2 + 2; for (let t = 6; t < L; t += 9 + R() * 3) [1, -1].forEach(sd => { const x = x0 + (x1 - x0) * t / L + nx * off * sd, z = z0 + (z1 - z0) * t / L + nz * off * sd; if (spots.length < 800 && ok(x, z)) spots.push([x, z, 0.75 + R() * 0.35]); }); } });
    map.parks.forEach(p => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; p.forEach(q => { a = Math.min(a, q[0]); b = Math.max(b, q[0]); c = Math.min(c, q[1]); d = Math.max(d, q[1]); }); for (let i = 0; i < 40; i++) { const x = a + R() * (b - a), z = c + R() * (d - c); if (inPoly(x, z, p) && ok(x, z)) spots.push([x, z, 0.9 + R() * 0.6]); } });
    const n = spots.length; if (!n) return;
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.24, 2.2, 6), new THREE.MeshLambertMaterial({ color: '#8A6448' }), n);
    const cm = new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true });
    cm.onBeforeCompile = sh => { sh.uniforms.uTime = treeUniform; sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n float ph = instanceMatrix[3].x * 0.21 + instanceMatrix[3].z * 0.17;\n float hgt = instanceMatrix[3].y;\n transformed.x += sin(uTime * 1.3 + ph) * 0.016 * hgt * (position.y + 1.0);\n transformed.z += cos(uTime * 1.1 + ph) * 0.011 * hgt * (position.y + 1.0);\n#endif'); };
    const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), cm, n * 4);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), col = new THREE.Color();
    const greens = ['#5DAA45', '#6CB84E', '#4E9A42', '#7AC25A', '#579F48'];
    spots.forEach((s, i) => {
      const k = s[2], ty = _.T(s[0], s[1]); M.compose(p.set(s[0], ty + 1.1 * k, s[1]), q.identity(), sc.set(k, k, k)); trunk.setMatrixAt(i, M);
      [[0, 3.3, 0, 1.7], [0.9, 2.8, 0.5, 1.25], [-0.9, 2.9, -0.3, 1.2], [0.1, 4.2, -0.2, 1.1]].forEach((o, j) => { M.compose(p.set(s[0] + o[0] * k, ty + o[1] * k, s[1] + o[2] * k), q.identity(), sc.set(o[3] * k, o[3] * k * 0.92, o[3] * k)); crown.setMatrixAt(i * 4 + j, M); crown.setColorAt(i * 4 + j, col.set(greens[(i + j) % greens.length]).offsetHSL(0, 0, j === 3 ? 0.05 : 0)); });
    });
    trunk.castShadow = crown.castShadow = true; crown.receiveShadow = true;
    trunk.userData.tree = crown.userData.tree = true; _.cityGroup.add(trunk); _.cityGroup.add(crown);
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
    pole.castShadow = true; _.cityGroup.add(pole); _.cityGroup.add(head);
    const colors = ['#F4F4F2', '#E5574A', '#3E6FB0', '#2E3338', '#C9CED2', '#F2C14E'];
    cars.splice(60);
    const lightM = new THREE.MeshBasicMaterial({ color: '#FFF1C8' }), tailM = new THREE.MeshBasicMaterial({ color: '#FF5A4A' });
    cars.forEach((c, i) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.8, 1.8), new THREE.MeshLambertMaterial({ color: colors[i % colors.length] })); body.position.y = 0.6; body.castShadow = true;
      const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.7, 1.6), new THREE.MeshLambertMaterial({ color: '#2F3A44' })); cab.position.set(-0.2, 1.3, 0);
      [[2.1, 0.6], [2.1, -0.6]].forEach(([x, z]) => { const h = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.35), lightM); h.position.set(x, 0.65, z); g.add(h); const t = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.35), tailM); t.position.set(-x, 0.65, z); g.add(t); });
      g.add(body); g.add(cab); _.cityGroup.add(g); c.mesh = g; c.v = Math.abs(c.sp);
    });
  }
  function buildFence() {
    const LOT = _.LOT, n = Math.round(LOT * 2 / 2.5) * 4;
    const post = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 1.3, 0.12), new THREE.MeshLambertMaterial({ color: '#E9ECEB' }), n);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(); let k = 0;
    const gate = (x, z, s) => s === 1 && Math.abs(x) < 3.5;
    for (let s = 0; s < 4; s++) for (let t = -LOT; t < LOT; t += 2.5) { const x = s < 2 ? t : (s === 2 ? -LOT : LOT), z = s < 2 ? (s === 0 ? -LOT : LOT) : t; if (!gate(x, z, s) && k < n) { M.compose(p.set(x, 0.65, z), q, sc); post.setMatrixAt(k++, M); } }
    post.count = k; _.cityGroup.add(post);
    const railM = new THREE.MeshLambertMaterial({ color: '#E9ECEB' });
    [0.4, 1.15].forEach(y => { [[0, -LOT, 0, LOT * 2], [-LOT, 0, 1, LOT * 2], [LOT, 0, 1, LOT * 2], [-(LOT + 3.5) / 2, LOT, 0, LOT - 3.5], [(LOT + 3.5) / 2, LOT, 0, LOT - 3.5]].forEach(([x, z, r, L]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(L, 0.06, 0.06), railM); m.position.set(x, y, z); if (r) m.rotation.y = Math.PI / 2; _.cityGroup.add(m); }); });
    const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.04, 0.8, 0.04), railM, Math.round(LOT * 2 / 0.5) * 4); k = 0;
    for (let s = 0; s < 4; s++) for (let t = -LOT; t < LOT; t += 0.5) { const x = s < 2 ? t : (s === 2 ? -LOT : LOT), z = s < 2 ? (s === 0 ? -LOT : LOT) : t; if (gate(x, z, s)) continue; M.compose(p.set(x, 0.78, z), q, sc); bars.setMatrixAt(k++, M); }
    bars.count = k; _.cityGroup.add(bars);
  }
  // 행인: 인도를 따라 오가는 작은 사람들
  function buildPeds(map) {
    const R = DD.rng(888), paths = [];
    map.roads.filter(r => r.type !== 'water' && r.w >= 7).forEach(r => { for (let i = 1; i < r.pts.length; i++) { const [x0, z0] = r.pts[i - 1], [x1, z1] = r.pts[i], L = Math.hypot(x1 - x0, z1 - z0); if (L > 20) paths.push({ x0, z0, ux: (x1 - x0) / L, uz: (z1 - z0) / L, L, nx: -(z1 - z0) / L, nz: (x1 - x0) / L, off: r.w / 2 + 3.2 }); } });
    if (!paths.length) return;
    const cols = ['#E8785F', '#5B8FD1', '#F2C14E', '#7FBF8E', '#B583C9', '#F4F1EA', '#3F4A55'];
    for (let i = 0; i < 34; i++) {
      const pth = paths[Math.floor(R() * paths.length)], g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.75, 10), new THREE.MeshLambertMaterial({ color: cols[i % cols.length] })); body.position.y = 1.05; g.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), new THREE.MeshLambertMaterial({ color: R() < 0.5 ? '#E9C3A6' : '#9A6A4C' })); head.position.y = 1.65; g.add(head);
      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: R() < 0.7 ? '#2E2723' : '#B98A5A' })); hair.position.y = 1.68; g.add(hair);
      const legs = [-0.1, 0.1].map(x => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.7, 0.14), new THREE.MeshLambertMaterial({ color: '#3B4250' })); l.geometry.translate(0, -0.35, 0); l.position.set(x, 0.7, 0); g.add(l); return l; });
      g.traverse(o => { if (o.isMesh) o.castShadow = true; });
      _.cityGroup.add(g);
      peds.push({ g, legs, p: pth, t: R() * pth.L, sp: (R() < 0.5 ? 1 : -1) * (1.1 + R() * 0.5), side: R() < 0.5 ? 1 : -1, ph: R() * 6 });
    }
  }
  function buildBirds() {
    const m = new THREE.MeshBasicMaterial({ color: '#3B4550', side: THREE.DoubleSide });
    for (let i = 0; i < 7; i++) {
      const g = new THREE.Group();
      const wl = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.25), m); wl.geometry.translate(-0.45, 0, 0); g.add(wl);
      const wr = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.25), m); wr.geometry.translate(0.45, 0, 0); g.add(wr);
      g.userData = { wl, wr, a: i * 0.5, r: 40 + i * 3, y: 38 + (i % 3) * 3, ph: i };
      _.cityGroup.add(g); birds.push(g);
    }
  }
  _.updaters.push((dt, t) => {
    treeUniform.value = t;
    cars.forEach(c => {
      // 부지 출입구 근처에서 트럭이 드나들 때는 감속
      c.t += c.sp * dt; if (c.t > c.L) c.t -= c.L; if (c.t < 0) c.t += c.L;
      const s = Math.sign(c.sp), x = c.x0 + c.ux * c.t + c.nx * c.lane * s, z = c.z0 + c.uz * c.t + c.nz * c.lane * s;
      c.mesh.position.set(x, _.T(x, z), z); c.mesh.rotation.y = -c.dir + (c.sp < 0 ? Math.PI : 0);
    });
    peds.forEach(p => {
      p.t += p.sp * dt; if (p.t > p.p.L || p.t < 0) { p.sp *= -1; p.t = Math.max(0, Math.min(p.p.L, p.t)); }
      const q = p.p, x = q.x0 + q.ux * p.t + q.nx * q.off * p.side, z = q.z0 + q.uz * p.t + q.nz * q.off * p.side;
      p.g.position.set(x, _.T(x, z), z); p.g.rotation.y = -Math.atan2(q.uz * Math.sign(p.sp), q.ux * Math.sign(p.sp)) + Math.PI / 2;
      const sw = Math.sin(t * 7 + p.ph) * 0.5; p.legs[0].rotation.x = sw; p.legs[1].rotation.x = -sw; p.g.position.y += Math.abs(Math.sin(t * 7 + p.ph)) * 0.04;
    });
    birds.forEach(b => { const u = b.userData; u.a += dt * 0.12; b.position.set(Math.cos(u.a) * u.r, u.y + Math.sin(t + u.ph) * 1.5, Math.sin(u.a) * u.r); b.rotation.y = -u.a; const f = Math.sin(t * 9 + u.ph) * 0.6; u.wl.rotation.z = f; u.wr.rotation.z = -f; });
  });
})(window.DD);
