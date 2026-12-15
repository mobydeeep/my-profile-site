// DIG DEEEP – 여러 굴착 부지(구덩이·흙더미·울타리), 캐릭터 이동, 투시·단면, 연출
(function (DD) {
  const W = DD.World, _ = W._;
  const PA = _.PA, MOUND_A = [PA + 1.15, PA + 2.0, PA + 2.75, PA + 3.6, PA + 4.6, PA + 5.5];
  const pits = new Map(); let active = null;
  let ch, reticle, pin, winch, lantern, cutLadder, xray, exc = null, truck = null, face = null, tapMark;
  let toolId = null, cutOn = false, xrayOn = false;
  const dusts = [], chunks = [], sparks = [], pops = [];
  const clipPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
  const mv = { x: 0, z: 0, tx: null, tz: null, cb: null, face: null, gx: 0, gz: 0, R: 60, path: null };
  let siteG; const oy = () => active ? active.y : 0;
  _.pit = null;

  _.initPit = function () {
    const sc = _.scene;
    _.moteTex = _.canvasTex(64, 64, g => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,250,225,1)'); gr.addColorStop(0.3, 'rgba(255,240,200,.6)'); gr.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
    _.dustTex = _.canvasTex(64, 64, g => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
    _.pitMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, map: _.groundTex || null });
    // 부지 바닥: 흙·자갈·젖은 얼룩·타이어 자국을 셰이더로 그리고, 가장자리는 잡음으로 잔디와 섞음
    _.pitMat.onBeforeCompile = sh => {
      sh.uniforms.uWet = _.groundFx.uWet; sh.uniforms.uSnow = _.groundFx.uSnow;
      sh.vertexShader = 'attribute vec3 aLot; varying vec3 vLot; varying vec2 vLP; varying vec2 vGW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLot = aLot; vLP = position.xz; vGW = (modelMatrix * vec4(position, 1.0)).xz;');
      sh.fragmentShader = 'uniform float uWet; uniform float uSnow; varying vec3 vLot; varying vec2 vLP; varying vec2 vGW;\n' + _.GLSL_NOISE + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
 float lotW = 0.0;
 if (vLot.x > 0.001) {
  vec2 p = vLP; float n1 = gn(p*0.35), n2 = gn(p*1.7), n3 = gn(p*6.0);
  vec3 dirt = mix(vec3(0.53,0.44,0.33), vec3(0.63,0.55,0.42), n1);
  dirt = mix(dirt, vec3(0.45,0.38,0.29), smoothstep(0.6,0.9,n2)*0.4);
  vec2 gcell = floor(p*4.0), gf = fract(p*4.0) - 0.5 - (vec2(gh(gcell+1.7), gh(gcell+4.3)) - 0.5)*0.5;
  float gv = smoothstep(0.26, 0.16, length(gf * vec2(1.0, 1.3))) * step(0.55, gh(gcell)) * smoothstep(0.25,0.75,n1+0.15);
  dirt = mix(dirt, mix(vec3(0.72,0.70,0.65), vec3(0.52,0.50,0.47), gh(gcell+3.1)) * (0.9 + 0.2*(0.5 - gf.y)), gv*0.65);
  vec2 d = vec2(cos(vLot.y), sin(vLot.y)); float t = dot(p,d), s = dot(p, vec2(-d.y,d.x));
  float rut = smoothstep(0.26,0.1,abs(abs(s)-0.95)) * smoothstep(vLot.z+1.0, vLot.z+2.0, t);
  float rr = length(p), ad = abs(mod(atan(p.y,p.x) - vLot.y + 3.14159, 6.28318) - 3.14159);
  float ring = smoothstep(0.26,0.1,abs(abs(rr-(vLot.z+3.2))-0.95)) * smoothstep(2.0,1.3,ad);
  float tread = 0.82 + 0.18*step(0.5, fract((t+rr)*3.0));
  dirt = mix(dirt, vec3(0.40,0.33,0.26)*tread, max(rut, ring)*0.55*(0.6+0.4*n3));
  lotW = smoothstep(0.25, 0.75, vLot.x + (n2-0.5)*0.7 + (n3-0.5)*0.25);
  vec3 tuft = mix(diffuseColor.rgb, vec3(0.42,0.58,0.30), 0.5);
  diffuseColor.rgb = mix(mix(diffuseColor.rgb, tuft, smoothstep(0.2,0.5,lotW)*(1.0-lotW)*step(0.6,n3)), dirt, lotW);
 }
 { float dn = gn(vGW*0.9)*0.6 + gn(vGW*3.7)*0.4; diffuseColor.rgb *= 0.93 + dn*0.14;
   diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(0.72,0.75,0.8), uWet*0.85);
   float sn = smoothstep(0.38, 0.72, gfbm(vGW*0.22) + uSnow - 0.5);
   diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.85,0.87,0.9), sn*min(1.0,uSnow*1.3)*(vLot.x > 0.001 ? 0.6 : 0.0)); }`);
    };
    _.pitMat.customProgramCacheKey = () => 'ddpit2';
    siteG = new THREE.Group(); sc.add(siteG); _.siteG = siteG; // 활성 부지 높이(지형)를 따르는 묶음
    xray = new THREE.Group(); xray.visible = false; siteG.add(xray);
    ch = _.Character(); sc.add(ch.root); _.player = ch.root;
    reticle = _.buildReticle(); sc.add(reticle);
    pin = _.buildPin(); sc.add(pin);
    winch = _.buildWinch(); winch.visible = false; siteG.add(winch);
    lantern = _.buildLantern(); lantern.visible = false; siteG.add(lantern);
    cutLadder = new THREE.Group(); cutLadder.visible = false; siteG.add(cutLadder);
    tapMark = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.7, 32), new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0, depthWrite: false })); tapMark.rotation.x = -Math.PI / 2; sc.add(tapMark);
    // 걷기 범위 경계: 가운데가 밝고 양옆이 부드럽게 사라지는 빛 띠(가산 혼합), 천천히 숨쉬듯 밝아졌다 어두워짐
    const ringTex = _.canvasTex(8, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.42, 'rgba(255,255,255,.55)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(0.58, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    const walkRing = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#FFE3A6', map: ringTex, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })); walkRing.renderOrder = 3; sc.add(walkRing); _.walkRing = walkRing;
    let ringPulse = 0; W.pulseWalkRing = () => { ringPulse = 1; };
    _.updaters.push((dt, t) => { ringPulse = Math.max(0, ringPulse - dt * 0.8); walkRing.material.opacity = (0.32 + Math.sin(t * 1.6) * 0.08 + ringPulse * 0.6) * (1 - (_.night || 0) * 0.3); walkRing.material.color.set(ringPulse > 0.05 ? '#FFD27A' : '#FFE3A6'); });
  };

  // ── 부지(구덩이) 하나 ─────────────────────────────
  function Pit(key, x, z) {
    const p = { key, x, z, y: _.Traw(x, z), tgt: null, disp: { D: 0, tot: 0 }, mesh: null, NR: 0, NS: 0, Rd: 0, mounds: [], rimR: 1, D: 0, rb: 0.8, needBuild: true, lastBuild: 0, fence: new THREE.Group(), ladder: new THREE.Group(), standA: PA };
    _.scene.add(p.fence); _.scene.add(p.ladder);
    return p;
  }
  const noise2 = (a, r) => Math.sin(a * 5 + r * 0.7) * 0.5 + Math.sin(a * 11 - r * 1.3) * 0.3 + Math.sin(a * 23 + r * 2.1) * 0.2;
  const tmpC = new THREE.Color(), tmpC2 = new THREE.Color(), WHITE = new THREE.Color(1, 1, 1);
  function buildPit(p) {
    const t = p.tgt, D = p.disp.D, rb = t.rb, n = Math.max(2, Math.min(180, Math.ceil(D / 0.08))), prof = [];
    for (let i = 0; i <= n; i++) { const z = D * i / n; prof.push({ z, r: t.radius(z, D) }); }
    const rim = prof[0].r;
    const depthAt = r => { if (r <= rb) return D; if (r >= rim) return 0; let lo = 0, hi = prof.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (prof[m].r > r) lo = m; else hi = m; } const A = prof[lo], B = prof[hi], k = (A.r - r) / Math.max(1e-6, A.r - B.r); return A.z + (B.z - A.z) * k; };
    const tot = p.disp.tot; let mounds = [];
    // 흙더미: 안식각(약 33°)의 원뿔. 부피 v = πR²h/3 에서 밑지름 R을 구함
    if (tot > 0.05) { const nm = Math.min(MOUND_A.length, Math.max(1, Math.ceil(tot / 25))), v = tot / nm, h = Math.min(4.6, Math.max(0.25, Math.cbrt(v) * 0.62)), w = Math.sqrt(3 * v / (Math.PI * h)); mounds = MOUND_A.slice(0, nm).map((a, i) => { const d = rim + w * 0.95 + 1.2; return { x: Math.cos(a) * d, z: Math.sin(a) * d, h: h * (1 - i * 0.04), w }; }); }
    const outer = Math.max(rim + 3, ...mounds.map(m => Math.hypot(m.x, m.z) + m.w)) + 2.5;
    const Rd = Math.ceil(Math.max(7, Math.min(60, outer)) / 2) * 2;
    const moundH = (x, z) => { let y = 0; for (const m of mounds) { const t = Math.hypot(x - m.x, z - m.z) / m.w; if (t < 1.05) y = Math.max(y, m.h * Math.max(0, 1 - Math.sqrt(t * t + 0.006)) * (1 + 0.05 * Math.sin(Math.atan2(z - m.z, x - m.x) * 7))); } return y; };
    const isActive = p === active, NR = isActive ? 110 : p.far ? 20 : 48, NS = isActive ? 104 : p.far ? 28 : 56;
    if (!p.mesh || p.NR !== NR || p.Rd !== Rd) {
      if (p.mesh) { _.scene.remove(p.mesh); p.mesh.geometry.dispose(); }
      const pos = new Float32Array((NR + 1) * NS * 3), col = new Float32Array((NR + 1) * NS * 3), uv = new Float32Array((NR + 1) * NS * 2), lot = new Float32Array((NR + 1) * NS * 3), idx = [];
      for (let i = 0; i < NR; i++) for (let j = 0; j < NS; j++) { const a = i * NS + j, b = i * NS + (j + 1) % NS, c = (i + 1) * NS + j, d = (i + 1) * NS + (j + 1) % NS; idx.push(a, b, c, b, d, c); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('aLot', new THREE.BufferAttribute(lot, 3)); geo.setIndex(idx);
      p.mesh = new THREE.Mesh(geo, _.pitMat); p.mesh.receiveShadow = true; p.mesh.castShadow = true; p.mesh.position.set(p.x, p.y, p.z); _.scene.add(p.mesh);
      p.NR = NR; p.NS = NS;
      if (p.Rd !== Rd) { p.Rd = Rd; circlesChanged(); }
    }
    const g = p.mesh.geometry, pos = g.attributes.position.array, col = g.attributes.color.array, uvs = g.attributes.uv.array, lot = g.attributes.aLot.array;
    if (p.trackA === undefined && _.roadPts && _.roadPts.length) { let bd = 1e9; p.trackA = 1.2; _.roadPts.forEach(q => { const d = Math.hypot(q[0] - p.x, q[1] - p.z); if (d > 8 && d < bd) { bd = d; p.trackA = Math.atan2(q[1] - p.z, q[0] - p.x); } }); }
    const spoil = new THREE.Color(t.spoilColor || '#9C7B57'), rimC = new THREE.Color('#8E6E50'), gw = t.geo.gw, water = t.water || 0, wu = _.whiteUV || [0, 1], HALF = _.HALF, SIZE = _.SIZE;
    for (let i = 0; i <= NR; i++) {
      const r = Rd * Math.pow(i / NR, 1.3);
      for (let j = 0; j < NS; j++) {
        const a = j / NS * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
        let y = 0, c = null, lw = 0; const dz = depthAt(r);
        if (dz > 0.02) {
          y = -dz; const L = DD.layerAt(t.geo, dz + 0.02), def = DD.LAYERS[L.key];
          c = tmpC.set(dz > gw && def.wet ? def.wet : def.color).offsetHSL(0, 0.04, noise2(a * 2, dz * 4) * 0.04 - Math.min(0.2, dz * 0.012));
          if ((dz % 1.5) / 1.5 < 0.06) tmpC.offsetHSL(0, 0, 0.05);
          if (water && dz > D - water) { tmpC.set('#5D7C86'); y = -(D - water); }
        } else {
          const mh = moundH(x, z);
          if (mh > 0.03) { y = mh * (1 + 0.06 * noise2(a * 3, r)); c = tmpC2.copy(spoil).offsetHSL(0, 0, noise2(a * 5, r * 2) * 0.05 + mh * 0.012); lw = Math.max(0, 1 - mh / 0.45); }
          else if (D > 0.05 && r < rim + 1.2) c = tmpC2.copy(rimC).offsetHSL(0, 0, noise2(a * 4, r) * 0.04);
          else if (r < Rd - 0.2) lw = r < Rd - 2.4 ? 1 : (Rd - 0.2 - r) / 2.2;
        }
        const k = (i * NS + j), k3 = k * 3, k2 = k * 2;
        pos[k3] = x; pos[k3 + 1] = y; pos[k3 + 2] = z;
        lot[k3] = lw; lot[k3 + 1] = p.trackA || 1.2; lot[k3 + 2] = rim;
        if (!c && r < Rd - 3.6) c = WHITE;
        if (c) { col[k3] = c.r; col[k3 + 1] = c.g; col[k3 + 2] = c.b; uvs[k2] = wu[0]; uvs[k2 + 1] = wu[1]; }
        else { col[k3] = col[k3 + 1] = col[k3 + 2] = 1; uvs[k2] = (p.x + x + HALF) / SIZE; uvs[k2 + 1] = 1 - (p.z + z + HALF) / SIZE; }
      }
    }
    g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; g.attributes.uv.needsUpdate = true; g.attributes.aLot.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere();
    Object.assign(p, { D, rb, rimR: rim, mounds, depthAt, geo: t.geo, heightAt: (lx, lz) => { const r = Math.hypot(lx, lz), dz = depthAt(r); return dz > 0.02 ? -dz : moundH(lx, lz); } });
    buildFence(p); buildLadder(p); p.fence.position.y = p.y; p.ladder.position.y = p.y;
    if (p === active) { _.pit = activeView(); buildXray(); placeActive(); if (cutOn) { const n = performance.now(); if (n - (p.faceT || 0) > 200) { p.faceT = n; refreshFace(); } else p.needBuild = true; } }
  }
  function activeView() { const p = active; return p ? { D: p.D, rb: p.rb, rimR: p.rimR, mounds: p.mounds, geo: p.geo, x: p.x, z: p.z, heightAt: p.heightAt } : null; }
  let circlesT = null;
  function circlesChanged() { _.pitCircles = [...pits.values()].map(p => ({ x: p.x, z: p.z, r: p.Rd, y: p.y })); clearTimeout(circlesT); circlesT = setTimeout(() => { W.rebuildGround && W.rebuildGround(); W.refreshCityNearPits && W.refreshCityNearPits(); }, 120); }
  function buildFence(p) {
    while (p.fence.children.length) { const m = p.fence.children.pop(); m.geometry && m.geometry.dispose(); }
    const R = p.Rd - 0.9, n = Math.max(12, Math.round(R * Math.PI * 2 / 1.6));
    const post = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 1.0, 0.1), new THREE.MeshLambertMaterial({ color: '#EDEDE8' }), n);
    const panel = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 0.28, 0.05), new THREE.MeshLambertMaterial({ color: '#ffffff' }), n);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, a2 = (i + 0.5) / n * Math.PI * 2;
      M.compose(v.set(p.x + Math.cos(a) * R, 0.5, p.z + Math.sin(a) * R), q.identity(), s); post.setMatrixAt(i, M);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a2 + Math.PI / 2); M.compose(v.set(p.x + Math.cos(a2) * R, 0.72, p.z + Math.sin(a2) * R), q, s); panel.setMatrixAt(i, M); panel.setColorAt(i, c.set(i % 2 ? '#F2F2EE' : '#E9743A'));
    }
    // 인스턴스 메시는 기본 경계구가 원점에 있어 시야 판정이 틀리므로 부지 둘레로 맞춤
    [post, panel].forEach(m => { m.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(p.x, 0.6, p.z), R + 1.5); });
    post.castShadow = true; p.fence.add(post); p.fence.add(panel);
  }
  function buildLadder(p) {
    while (p.ladder.children.length) { const m = p.ladder.children.pop(); m.geometry.dispose(); }
    if (p.D < 0.6) return;
    const a = PA + 0.55, wood = new THREE.MeshLambertMaterial({ color: '#A8743F' });
    const top = new THREE.Vector3(p.x + Math.cos(a) * (p.rimR + 0.3), 0.5, p.z + Math.sin(a) * (p.rimR + 0.3));
    const bot = new THREE.Vector3(p.x + Math.cos(a) * (p.rb + 0.2), -p.D, p.z + Math.sin(a) * (p.rb + 0.2));
    const dir = bot.clone().sub(top), L = dir.length(); dir.normalize();
    const side = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.28), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    [-1, 1].forEach(s => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, L, 0.08), wood); m.position.copy(top).add(bot).multiplyScalar(0.5).add(side.clone().multiplyScalar(s)); m.quaternion.copy(q); m.castShadow = true; p.ladder.add(m); });
    for (let t = 0.3; t < L; t += 0.35) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.06), wood); m.position.copy(top).add(dir.clone().multiplyScalar(t)); m.rotation.set(0, -a, 0); p.ladder.add(m); }
  }

  // ── 부지 목록 ────────────────────────────────────
  W.setSites = function (list) {
    const keys = new Set(list.map(s => s.key));
    for (const [k, p] of pits) if (!keys.has(k)) { _.scene.remove(p.mesh); _.scene.remove(p.fence); _.scene.remove(p.ladder); p.mesh && p.mesh.geometry.dispose(); pits.delete(k); if (active === p) active = null; }
    list.forEach(s => { let p = pits.get(s.key); if (!p) { p = Pit(s.key, s.x, s.z); pits.set(s.key, p); } p.x = s.x; p.z = s.z; p.y = _.Traw(p.x, p.z); p.tgt = s.state; p.disp.D = s.state.D; p.disp.tot = s.state.spoilTot; if (p.mesh) p.mesh.position.set(p.x, p.y, p.z); buildPit(p); });
    siteG.position.y = oy();
    circlesChanged();
  };
  W.updateSite = function (key, state) { const p = pits.get(key); if (!p) return; p.tgt = state; p.needBuild = true; };
  W.snapPit = function () { if (!active) return; active.disp.D = active.tgt.D; active.disp.tot = active.tgt.spoilTot; buildPit(active); };
  W.setActive = function (key) {
    const p = key ? pits.get(key) : null; if (p === active) return;
    pitReset(); if (ps.mode === 'go') { ps.mode = 'out'; flushPitQ(); }
    const prev = active; active = p; siteG.position.y = oy(); if (prev) buildPit(prev); if (p) buildPit(p);
    _.pit = activeView(); if (!p) winch.visible = false; buildXray(); if (exc) exc.root.visible = !!p; W.placeGroundBirds && W.placeGroundBirds();
  };
  W.activeKey = () => active ? active.key : null;
  W.siteNear = function (x, z, extra) { let best = null; for (const p of pits.values()) { const d = Math.hypot(x - p.x, z - p.z); if (d < p.rimR + (extra === undefined ? 4 : extra) && (!best || d < best.d)) best = { key: p.key, d }; } return best; };
  W.pitCircles = () => [...pits.values()].map(p => ({ key: p.key, x: p.x, z: p.z, r: p.Rd, rim: p.rimR, D: p.D }));
  function groundHeight(x, z) { for (const p of pits.values()) { const lx = x - p.x, lz = z - p.z; if (lx * lx + lz * lz < p.Rd * p.Rd && p.heightAt) return p.y + Math.max(-0.2, p.heightAt(lx, lz)); } return _.T(x, z); }
  _.groundY = groundHeight;

  // ── 길찾기: 1m 격자 A*(8방향, 모서리 끼어가기 금지) + 시야 직선화. 건물·물·구덩이를 돌아감 ──
  W.blockedAt = (x, z) => blockedAt(x, z);
  function blockedAt(x, z) {
    const o = _.obs; if (o) { const i = Math.floor(x + _.HALF), j = Math.floor(z + _.HALF); if (i < 0 || j < 0 || i >= o.N || j >= o.N || o.data[j * o.N + i]) return true; }
    for (const p of pits.values()) if (Math.hypot(x - p.x, z - p.z) < p.rimR + 0.9) return true;
    return false;
  }
  function clearLine(x0, z0, x1, z1) { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(L / 0.4); for (let k = 1; k <= n; k++) { const t = k / n; if (blockedAt(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t)) return false; } return true; }
  function findPath(x0, z0, x1, z1) {
    if (clearLine(x0, z0, x1, z1)) return [[x1, z1]];
    const H = _.HALF, pad = 30, ci = v => Math.floor(v + H);
    const i0 = Math.max(0, Math.min(ci(x0), ci(x1)) - pad), i1 = Math.min(_.SIZE - 1, Math.max(ci(x0), ci(x1)) + pad), j0 = Math.max(0, Math.min(ci(z0), ci(z1)) - pad), j1 = Math.min(_.SIZE - 1, Math.max(ci(z0), ci(z1)) + pad);
    const W_ = i1 - i0 + 1, Hh = j1 - j0 + 1, n = W_ * Hh, g = new Float32Array(n).fill(1e9), from = new Int32Array(n).fill(-1), closed = new Uint8Array(n), blk = new Uint8Array(n);
    for (let j = 0; j < Hh; j++) for (let i = 0; i < W_; i++) blk[j * W_ + i] = blockedAt(i0 + i - H + 0.5, j0 + j - H + 0.5) ? 1 : 0;
    const s = (ci(z0) - j0) * W_ + (ci(x0) - i0), e = (ci(z1) - j0) * W_ + (ci(x1) - i0); if (blk[e]) return null;
    // 막힌 곳(갓 만든 부지 한가운데 등)에 서 있으면 그 막힌 덩어리를 풀어 걸어 나올 수 있게
    if (blk[s]) { const st = [s]; blk[s] = 0; let c = 0; while (st.length && c++ < 6000) { const k = st.pop(), ki = k % W_, kj = (k / W_) | 0; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ni = ki + di, nj = kj + dj; if (ni < 0 || nj < 0 || ni >= W_ || nj >= Hh) continue; const nk = nj * W_ + ni; if (blk[nk]) { blk[nk] = 0; st.push(nk); } } } }
    const heap = [], hx = k => { const dx = Math.abs(k % W_ - e % W_), dz = Math.abs(((k / W_) | 0) - ((e / W_) | 0)); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
    const push = (k, f) => { heap.push([f, k]); let c = heap.length - 1; while (c > 0) { const pa = (c - 1) >> 1; if (heap[pa][0] <= heap[c][0]) break; [heap[pa], heap[c]] = [heap[c], heap[pa]]; c = pa; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let c = 0; for (; ;) { const l = 2 * c + 1, r = l + 1; let m = c; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return top; };
    g[s] = 0; push(s, hx(s)); let found = false, it = 0;
    while (heap.length && it++ < 60000) {
      const [, k] = pop(); if (closed[k]) continue; closed[k] = 1; if (k === e) { found = true; break; }
      const ki = k % W_, kj = (k / W_) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const ni = ki + di, nj = kj + dj; if (ni < 0 || nj < 0 || ni >= W_ || nj >= Hh) continue;
        const nk = nj * W_ + ni; if (blk[nk] || closed[nk]) continue; if (di && dj && (blk[kj * W_ + ni] || blk[nj * W_ + ki])) continue;
        const ng = g[k] + (di && dj ? 1.414 : 1); if (ng < g[nk]) { g[nk] = ng; from[nk] = k; push(nk, ng + hx(nk)); }
      }
    }
    if (!found) return null;
    const cells = []; for (let k = e; k !== -1 && k !== s; k = from[k]) cells.push([i0 + k % W_ - H + 0.5, j0 + ((k / W_) | 0) - H + 0.5]); cells.reverse(); cells[cells.length - 1] = [x1, z1];
    const out = []; let cx = x0, cz = z0, idx = 0;
    while (idx < cells.length) { let far = idx; for (let k = cells.length - 1; k > idx; k--) if (clearLine(cx, cz, cells[k][0], cells[k][1])) { far = k; break; } out.push(cells[far]); cx = cells[far][0]; cz = cells[far][1]; idx = far + 1; }
    return out;
  }
  W.findPath = findPath;

  // ── 이동(GPS 지점 기준 반경 안) ───────────────────────
  W.setGps = function (gx, gz, R) { mv.gx = gx; mv.gz = gz; if (R) { mv.R = R; } buildWalkRing(); };
  // 이동 반경 링: 지형을 따라 깔리는 띠
  function buildWalkRing() {
    const n = 200, pos = new Float32Array((n + 1) * 2 * 3), uv = new Float32Array((n + 1) * 2 * 2), idx = [];
    for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; [mv.R - 1.6, mv.R + 1.6].forEach((r, k) => { const x = mv.gx + Math.cos(a) * r, z = mv.gz + Math.sin(a) * r, o = (i * 2 + k) * 3; pos[o] = x; pos[o + 1] = _.T(x, z) + 0.16; pos[o + 2] = z; uv[(i * 2 + k) * 2] = i / n * 40; uv[(i * 2 + k) * 2 + 1] = k; }); if (i < n) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    _.walkRing.geometry.dispose(); _.walkRing.geometry = g;
  }
  W.refreshWalkRing = buildWalkRing;
  W.setPlayer = function (x, z) { mv.x = x; mv.z = z; mv.tx = null; placeChar(); _.cam.target.set(x * 1, 0, z * 1); };
  W.playerXZ = () => [mv.x, mv.z];
  W.gpsXZ = () => [mv.gx, mv.gz, mv.R];
  W.walkTo = function (x, z, cb) {
    if (ps.mode === 'in') { startUp(() => W.walkTo(x, z, cb)); return [x, z]; }
    if (ps.mode === 'down' || ps.mode === 'up') { const prev = ps.after; ps.after = () => { prev && prev(); W.walkTo(x, z, cb); }; if (ps.mode === 'down') { ps.mode = 'up'; ps.t = ps.dur - ps.t; } return [x, z]; }
    if (ps.mode === 'go') { ps.mode = 'out'; flushPitQ(); }
    const dx = x - mv.gx, dz = z - mv.gz, d = Math.hypot(dx, dz);
    if (d > mv.R) { x = mv.gx + dx / d * (mv.R - 0.5); z = mv.gz + dz / d * (mv.R - 0.5); }
    if (cutOn) return null;
    if (_.isBlocked && _.isBlocked(x, z)) return null;
    for (const p of pits.values()) { const lx = x - p.x, lz = z - p.z, r = Math.hypot(lx, lz); if (r < p.rimR + 1.2) { const k = (p.rimR + 1.4) / Math.max(0.01, r); x = p.x + lx * k; z = p.z + lz * k; } }
    const path = findPath(mv.x, mv.z, x, z); if (!path) return null;
    mv.tx = x; mv.tz = z; mv.cb = cb || null; mv.face = null; mv.path = path; mv.v = mv.v || 0;
    tapMark.position.set(x, groundHeight(x, z) + 0.08, z); tapMark.material.opacity = 0.9; tapMark.scale.setScalar(1);
    return [x, z];
  };
  W.goDig = function (cb) {
    if (!active) { cb && cb(); return; }
    const p = active; let a = Math.atan2(mv.z - p.z, mv.x - p.x); if (!isFinite(a)) a = PA;
    p.standA = a; const r = p.rimR + 1.5, sx = p.x + Math.cos(a) * r, sz = p.z + Math.sin(a) * r;
    if (Math.hypot(sx - mv.x, sz - mv.z) < 0.9) { faceTo(p.x, p.z); cb && cb(); return; }
    mv.tx = sx; mv.tz = sz; mv.path = findPath(mv.x, mv.z, sx, sz) || [[sx, sz]]; mv.cb = () => { faceTo(p.x, p.z); cb && cb(); };
  };
  W.isWalking = () => mv.tx !== null;
  function faceTo(x, z) { mv.face = Math.atan2(x - mv.x, z - mv.z); }
  function placeChar() { if (cutOn || (ps.mode !== 'out' && ps.mode !== 'go')) return; const y = groundHeight(mv.x, mv.z); ch.root.position.set(mv.x, y, mv.z); ch.root.userData.baseY = y; reticle.position.set(mv.x, y + 0.05, mv.z); }
  // 화면 탭 → 지면 좌표: 평면 교차를 지형 높이로 몇 번 고쳐 맞춤
  _.raycastGround = function (nx, ny) {
    const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(nx, ny), _.camera); const hit = new THREE.Vector3(); let y = ch.root.position.y;
    for (let k = 0; k < 4; k++) { if (!rc.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), hit)) return null; y = _.T(hit.x, hit.z); }
    return hit;
  };

  function placeActive() {
    const P = active; if (!P) { winch.visible = false; return; }
    if (cutOn) { ch.root.position.set(P.x - 0.25, P.y - P.D + ((P.tgt && P.tgt.water) ? 0.05 : 0), P.z + 0.45); ch.root.rotation.y = -Math.PI / 2 + 0.35; ch.root.userData.baseY = ch.root.position.y; lantern.position.set(P.x + 0.75, -P.D, P.z + 0.5); }
    const showW = P.D > 0.3 && (cutOn || (P.rimR < 6 && (toolId === 'shovel' || toolId === 'pick')));
    winch.visible = showW;
    if (showW) {
      const u = winch.userData, H = 2.4 + P.rimR * 0.5, fr = P.rimR + 0.4; u.H = H; winch.position.set(P.x, 0, P.z);
      u.legs.forEach((l, i) => { const ang = PA + 0.9 + i * Math.PI * 2 / 3, top = new THREE.Vector3(0, H, 0), foot = new THREE.Vector3(Math.cos(ang) * fr, 0.05, Math.sin(ang) * fr), d = top.clone().sub(foot); l.scale.set(1, d.length(), 1); l.position.copy(top).add(foot).multiplyScalar(0.5); l.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); });
      u.drum.position.set(0, H - 0.5, 0);
    }
    if (exc) {
      const big = toolId === 'breaker', ea = P.standA - 1.3, er = P.rimR + (big ? 4.2 : 2.8), ex = P.x + Math.cos(ea) * er, ez = P.z + Math.sin(ea) * er;
      exc.root.position.set(ex, 0, ez); exc.root.rotation.y = Math.atan2(P.x - ex, P.z - ez); exc.root.visible = true;
      const m = P.mounds[0]; if (m) { const yaw = Math.atan2(P.x + m.x - ex, P.z + m.z - ez) - exc.root.rotation.y; exc.mound = Math.atan2(Math.sin(yaw), Math.cos(yaw)); }
    }
    while (cutLadder.children.length) { const m = cutLadder.children.pop(); m.geometry.dispose(); }
    const wood = new THREE.MeshLambertMaterial({ color: '#A8743F' });
    [-0.28, 0.28].forEach(x => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, P.D + 1.4, 0.08), wood); m.position.set(P.x + 0.45 + x, -P.D / 2 + 0.7, P.z + 0.2); cutLadder.add(m); });
    for (let y = -P.D + 0.3; y < 1.2; y += 0.38) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.06), wood); m.position.set(P.x + 0.45, y, P.z + 0.2); cutLadder.add(m); }
  }
  W.setTool = function (id) {
    if (toolId === id) return; toolId = id;
    if (exc) { siteG.remove(exc.root); exc = null; }
    if (id === 'mini' || id === 'breaker') {
      exc = _.Excavator(id === 'breaker', id === 'breaker'); siteG.add(exc.root); exc.root.visible = !!active;
      exc.onDump = tip => { const p = new THREE.Vector3(); tip.getWorldPosition(p); dust(p, 6, '#C9B08A', 1.2); for (let i = 0; i < 6; i++) chunk(p.clone().add(new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5)), p.clone().setY(oy() + 0.4).add(new THREE.Vector3((Math.random() - 0.5) * 2, 0, (Math.random() - 0.5) * 2)), '#9C7B57', 0.5); };
      exc.onHit = tip => { const p = new THREE.Vector3(); tip.getWorldPosition(p); p.y -= 0.9 * exc.s; spark(p); W.shake(0.03); DD.Audio && DD.Audio.hit(); };
    }
    if (active) placeActive();
  };
  W.setAuto = on => { W.autoOn = on; };

  // ── 투시 ─────────────────────────────────────────
  function buildXray() {
    while (xray.children.length) { const m = xray.children.pop(); m.geometry.dispose(); m.material.dispose(); }
    const P = active; if (!xrayOn || !P) return;
    xray.position.set(P.x, 0, P.z);
    const Rx = Math.max(10, P.rimR + 5), gw = P.geo.gw;
    const mk = (top, bot, color, op) => { if (bot - top < 0.01) return; const m = new THREE.Mesh(new THREE.CylinderGeometry(Rx, Rx, bot - top, 72, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false })); m.position.y = -(top + bot) / 2; m.renderOrder = 2; xray.add(m); const e = new THREE.Mesh(new THREE.RingGeometry(Rx - 0.06, Rx + 0.06, 96), new THREE.MeshBasicMaterial({ color: '#FFF4D8', transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false })); e.rotation.x = -Math.PI / 2; e.position.y = -bot; xray.add(e); };
    P.geo.layers.forEach(L => { const top = L.top, bot = Math.min(L.bot, P.D); if (top >= P.D) return; const def = DD.LAYERS[L.key]; if (def.wet && bot > gw && top < gw) { mk(top, gw, def.color, 0.66); mk(gw, bot, def.wet, 0.66); } else mk(top, bot, top >= gw && def.wet ? def.wet : def.color, 0.66); });
    mk(P.D, P.D + 2.5, '#2A2622', 0.82); mk(P.D + 2.5, P.D + 7, '#141311', 0.72);
  }
  W.setXray = function (on) {
    xrayOn = on; xray.visible = on; buildXray();
    const c = _.cam; if (on) c.pitch = Math.min(c.pitch, 0.4); else c.pitch = Math.max(c.pitch, 0.8);
    [_.groundMat, _.pitMat].forEach(m => { if (!m) return; m.transparent = on; m.opacity = on ? 0.3 : 1; m.depthWrite = !on; m.needsUpdate = true; });
  };

  // ── 깊은 구덩이: 손 굴착이면 사다리로 내려가 바닥에서 파고, 한동안 안 파면 다시 올라옴 ──
  const ps = { mode: 'out', t: 0, dur: 1, q: [], idle: 0, after: null, L: null };
  function ladderPts(P) {
    const a = PA + 0.55, c = Math.cos(a), sn = Math.sin(a), V = (r, y) => new THREE.Vector3(P.x + c * r, y, P.z + sn * r);
    return { a, stand: V(P.rimR + 1.1, P.y), top: V(P.rimR + 0.15, P.y + 0.25), bot: V(P.rb + 0.55, P.y - P.D + 0.15), inP: V(Math.max(0.15, P.rb * 0.3), P.y - P.D) };
  }
  const deepHand = () => !!active && !cutOn && (toolId === 'shovel' || toolId === 'pick') && active.D > 2.2;
  W.digSelfWalk = deepHand;
  W.inPit = () => ps.mode !== 'out';
  W.isClimbing = () => ps.mode === 'down' || ps.mode === 'up';
  _.idleAct = () => ch.idleAct; _.chState = () => ch.state + '/' + ps.mode;
  function flushPitQ() { const q = ps.q; ps.q = []; q.forEach(f => f()); }
  function pitReset() { if (ps.mode === 'out') return; flushPitQ(); const L = ps.L; ps.mode = 'out'; ps.after = null; if (L) { mv.x = L.stand.x; mv.z = L.stand.z; } ch.set('idle'); placeChar(); }
  function startDown() { const P = active; if (!P) { ps.mode = 'out'; flushPitQ(); return; } ps.L = ladderPts(P); ps.mode = 'down'; ps.t = 0; ps.dur = Math.min(7, 1.2 + P.D * 0.42); ch.set('climb'); }
  function startUp(after) { if (ps.mode !== 'in') { after && after(); return; } ps.L = ladderPts(active); ps.mode = 'up'; ps.t = 0; ps.dur = Math.min(7, 1.2 + active.D * 0.42); ps.after = after || null; ch.set('climb'); }
  W.climbOut = startUp;
  // 사다리 경로 위치(k: 0 = 땅 위 설 자리, 1 = 구덩이 바닥)
  function ladderPos(L, k, out) {
    if (k < 0.1) return out.lerpVectors(L.stand, L.top, sm(k / 0.1));
    if (k < 0.9) return out.lerpVectors(L.top, L.bot, (k - 0.1) / 0.8);
    return out.lerpVectors(L.bot, L.inP, sm((k - 0.9) / 0.1));
  }
  const tmpLV = new THREE.Vector3();
  function updatePit(dt) {
    if (ps.mode === 'out' || ps.mode === 'go') return;
    if (!active || cutOn) { pitReset(); return; }
    const L = ps.L;
    if (ps.mode === 'down' || ps.mode === 'up') {
      ps.t += dt; const k0 = Math.min(1, ps.t / ps.dur), k = ps.mode === 'down' ? k0 : 1 - k0;
      ladderPos(L, k, tmpLV); ch.root.position.copy(tmpLV); ch.root.userData.baseY = tmpLV.y; mv.x = tmpLV.x; mv.z = tmpLV.z;
      const onLadder = k > 0.08 && k < 0.92; ch.set(onLadder ? 'climb' : 'walk');
      ch.root.rotation.y = onLadder ? Math.atan2(Math.cos(L.a), Math.sin(L.a)) : Math.atan2(-Math.cos(L.a), -Math.sin(L.a)) + (ps.mode === 'up' && k < 0.1 ? Math.PI : 0);
      reticle.position.set(tmpLV.x, tmpLV.y + 0.05, tmpLV.z);
      if (k0 >= 1) {
        if (ps.mode === 'down') { ps.mode = 'in'; ps.idle = 0; ch.set('idle'); mv.face = Math.atan2(active.x - tmpLV.x, active.z - tmpLV.z) + 0.6; const f = ps.q.shift(); f && f(); }
        else { ps.mode = 'out'; ch.set('idle'); mv.x = L.stand.x; mv.z = L.stand.z; placeChar(); const a = ps.after; ps.after = null; a && a(); }
      }
      return;
    }
    // 바닥에 있음
    ch.root.position.set(L.inP.x, L.inP.y, L.inP.z); ch.root.userData.baseY = L.inP.y; mv.x = L.inP.x; mv.z = L.inP.z;
    reticle.position.set(L.inP.x, L.inP.y + 0.05, L.inP.z);
    if (mv.face !== null) ch.root.rotation.y += Math.atan2(Math.sin(mv.face - ch.root.rotation.y), Math.cos(mv.face - ch.root.rotation.y)) * Math.min(1, dt * 8);
    if (ps.q.length) { ps.idle = 0; const f = ps.q.shift(); f(); }
    ps.idle += dt; if (ps.idle > 8 && !W.autoOn) startUp();
  }

  // ── 굴착 연출 ─────────────────────────────────────
  W.dig = function (layerColor, rockish, onImpact) {
    const P = active; if (!P) { onImpact && onImpact(); return; }
    const hand = toolId === 'shovel' || toolId === 'pick';
    W.startle && W.startle(P.x, P.z, hand ? 22 : 40);
    if (deepHand()) {
      const go = () => { ps.idle = 0; ch.dig(() => impactAt(P, layerColor, rockish, hand, onImpact, ch.root.position.clone().add(new THREE.Vector3(Math.sin(ch.root.rotation.y) * 0.55, 0.1, Math.cos(ch.root.rotation.y) * 0.55)))); };
      if (ps.mode === 'in') { go(); return; }
      ps.q.push(go); if (ps.q.length > 3) { const f = ps.q.shift(); f(); }
      if (ps.mode === 'out') { ps.mode = 'go'; const L = ladderPts(P); ps.L = L; if (Math.hypot(L.stand.x - mv.x, L.stand.z - mv.z) < 0.6) startDown(); else { mv.tx = L.stand.x; mv.tz = L.stand.z; mv.path = findPath(mv.x, mv.z, L.stand.x, L.stand.z) || [[L.stand.x, L.stand.z]]; mv.cb = () => { if (ps.mode === 'go') startDown(); }; } }
      return;
    }
    const impact = () => impactAt(P, layerColor, rockish, hand, onImpact, null);
    if (hand || cutOn) ch.dig(impact); else { impact(); if (exc) exc.manualT = 1.2; }
  };
  function impactAt(P, layerColor, rockish, hand, onImpact, at) {
    onImpact && onImpact();
    {
      const p = at || (cutOn ? new THREE.Vector3(P.x - 0.9, P.y - P.D + 0.1, P.z + 0.45) : new THREE.Vector3(P.x, P.y - P.D + 0.1, P.z));
      dust(p, hand ? 4 : 8, layerColor, hand ? 0.6 : 1.2); W.shake(hand ? 0.05 : 0.12); DD.Audio && DD.Audio.dig(rockish, hand);
      const dst = cutOn ? new THREE.Vector3(P.x + 1.2, P.y - P.D + 0.3, P.z + 0.45) : winch.visible ? new THREE.Vector3(P.x, P.y - P.D + 0.3, P.z) : moundPoint(P);
      const toMound = !cutOn && !winch.visible;
      for (let i = 0; i < (hand ? 3 : 6); i++) chunk(p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.6, 0, (Math.random() - 0.5) * 0.6)), dst.clone().add(new THREE.Vector3((Math.random() - 0.5) * (toMound ? 1.2 : 0.3), 0, (Math.random() - 0.5) * (toMound ? 1.2 : 0.3))), layerColor, cutOn ? 0.8 : winch.visible ? 0.4 : 1.5 + P.D * 0.25, toMound);
      if (winch.visible) { winch.userData.lift = 1; winch.userData.col = layerColor; }
    }
  }
  function moundPoint(P) { const m = P.mounds.length ? P.mounds[Math.floor(Math.random() * P.mounds.length)] : { x: Math.cos(PA + 2) * (P.rimR + 2), z: Math.sin(PA + 2) * (P.rimR + 2), h: 0.3 }; return new THREE.Vector3(P.x + m.x, P.y + m.h * 0.9, P.z + m.z); }
  function sprite(tex, color, blend) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, color, blending: blend || THREE.NormalBlending })); _.scene.add(s); return s; }
  function dust(p, n, color, size) { for (let i = 0; i < n; i++) { let s = dusts.find(d => !d.visible); if (!s) { s = sprite(_.dustTex, '#fff'); dusts.push(s); } s.material.color.set(color).offsetHSL(0, 0, 0.05); s.visible = true; s.position.copy(p).add(new THREE.Vector3((Math.random() - 0.5) * 0.6, Math.random() * 0.3, (Math.random() - 0.5) * 0.6)); s.userData = { t: 0, dur: 0.9 + Math.random() * 0.5, v: new THREE.Vector3((Math.random() - 0.5) * 1.2, 0.8 + Math.random(), (Math.random() - 0.5) * 1.2), sz: size }; } }
  function chunk(from, to, color, peak, puff) { let m = chunks.find(c => !c.visible); if (!m) { m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.09, 0), new THREE.MeshLambertMaterial({ color })); m.castShadow = true; _.scene.add(m); chunks.push(m); } m.material.color.set(color); m.visible = true; m.position.copy(from); m.userData = { t: 0, dur: 0.6 + Math.random() * 0.4, from, to, peak: peak || 1.5, puff: puff ? color : null }; }
  function spark(p) { for (let i = 0; i < 4; i++) { let s = sparks.find(x => !x.visible); if (!s) { s = sprite(_.moteTex, '#FFD27A', THREE.AdditiveBlending); sparks.push(s); } s.visible = true; s.position.copy(p); s.userData = { t: 0, v: new THREE.Vector3((Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4) }; } }
  W.sparkle = function (n) { const P = active; if (!P) return; for (let i = 0; i < (n || 8); i++) { let s = sparks.find(x => !x.visible); if (!s) { s = sprite(_.moteTex, '#FFE9A8', THREE.AdditiveBlending); sparks.push(s); } s.visible = true; const a = Math.random() * 6.28, r = Math.random() * P.rb * 1.5; s.position.set(P.x + Math.cos(a) * r - (cutOn ? 0.5 : 0), P.y - P.D + 0.3 + Math.random() * 0.8, P.z + Math.sin(a) * r * (cutOn ? 0.2 : 1) + (cutOn ? 0.5 : 0)); s.userData = { t: Math.random() * 0.3, v: new THREE.Vector3(0, 1.2, 0) }; } };
  W.found = function (iconCanvas, color, big, done) {
    const P = active; if (!P) { done && done(); return; }
    const tex = new THREE.CanvasTexture(iconCanvas), glow = sprite(_.moteTex, color, THREE.AdditiveBlending), it = sprite(tex, '#fff');
    const base = cutOn ? new THREE.Vector3(P.x - 0.6, P.y - P.D + 0.4, P.z + 0.6) : new THREE.Vector3(P.x, P.y - P.D + 0.4, P.z);
    pops.push({ it, glow, base, t: 0, dur: big ? 1.6 : 1.1, big, done });
    if (big) { _.timeScale = 0.35; setTimeout(() => { _.timeScale = 1; }, 650); }
    W.sparkle(big ? 18 : 8); if (big && !cutOn) ch.cheer();
  };
  W.cheer = () => ch.cheer();

  // ── 덤프트럭: 가장 가까운 도로에서 들어옴 ─────────────────
  W.haul = function (onLoaded, onDone) {
    if (truck || !active) return false;
    const P = active; let rp = null, bd = 1e9;
    (_.roadPts || []).forEach(q => { const d = Math.hypot(q[0] - P.x, q[1] - P.z); if (d > P.Rd && d < bd) { bd = d; rp = q; } });
    if (!rp) rp = [P.x, P.z + P.Rd + 25];
    const dx = rp[0] - P.x, dz = rp[1] - P.z, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
    const stop = new THREE.Vector3(P.x + ux * (P.Rd - 2), 0, P.z + uz * (P.Rd - 2)), start = new THREE.Vector3(rp[0] + ux * 15, 0, rp[1] + uz * 15);
    const tr = _.Truck(); tr.root.rotation.y = Math.atan2(-ux, -uz); _.scene.add(tr.root);
    truck = { tr, t: 0, stop, start, onLoaded, onDone, loaded: false, P };
    DD.Audio && DD.Audio.truck(); return true;
  };
  function updateTruck(dt) {
    if (!truck) return; const T = truck, r = T.tr.root; T.t += dt;
    if (T.t < 3) r.position.lerpVectors(T.start, T.stop, sm(T.t / 3));
    else if (T.t >= 6 && T.t < 9.5) r.position.lerpVectors(T.stop, T.start, sm((T.t - 6) / 3.5));
    T.bounce = Math.max(0, (T.bounce || 0) - dt * 0.25); T.sink = T.t < 3 ? 0 : Math.min(0.16, (T.sink || 0) + (T.t < 6 ? dt * 0.06 : 0));
    r.position.y = _.T(r.position.x, r.position.z) - T.sink - T.bounce;
    if (T.t < 3) { }
    else if (T.t < 6) {
      const k = (T.t - 3) / 3; T.tr.load.scale.y = Math.max(0.01, Math.min(1, k * 1.3)) * 8; T.tr.load.position.y = 0.6 + T.tr.load.scale.y * 0.05;
      if (Math.random() < dt * 12 && T.P.mounds.length) { const m = T.P.mounds[Math.floor(Math.random() * T.P.mounds.length)]; chunk(new THREE.Vector3(T.P.x + m.x, T.P.y + m.h * 0.6, T.P.z + m.z), T.stop.clone().setY(r.position.y + 2), '#9C7B57', 2.5); T.bounce = Math.min(0.06, T.bounce + 0.03); }
      if (!T.loaded && k > 0.35) { T.loaded = true; T.onLoaded && T.onLoaded(); }
    } else if (T.t < 9.5) { }
    else { _.scene.remove(r); const done = T.onDone; truck = null; done && done(); }
  }
  function sm(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }

  // ── 단면 모드 ────────────────────────────────────
  function refreshFace() {
    const P = active; if (!P || !DD.Cut) return;
    const DV = Math.max(20, Math.ceil((P.D + 9) / 10) * 10), XW = 26, ppm = Math.min(24, 2048 / DV), cw = Math.round(XW * 2 * ppm), chh = Math.round(DV * ppm);
    const cv = document.createElement('canvas'); cv.width = cw; cv.height = chh;
    DD.Cut.paintFace(cv.getContext('2d'), { w: cw, h: chh, ppm, XW, DV, D: P.D, geo: P.geo, radius: z => P.tgt.radius(Math.min(z, P.D), P.D), rb: P.rb, finds: P.tgt.finds || [], water: P.tgt.water || 0, key: P.key });
    const tex = new THREE.CanvasTexture(cv);
    if (!face) { face = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide })); siteG.add(face); }
    else { face.material.map.dispose(); face.material.map = tex; face.material.needsUpdate = true; }
    face.scale.set(XW * 2, DV, 1); face.position.set(P.x, -DV / 2, P.z); face.visible = cutOn;
  }
  _.cutCam = function () {
    const P = active; if (!P) return null;
    const fov = 32 * Math.PI / 180, span = Math.max(P.D + 6.5, 9) / 2 / 0.74, cy = 4.2 - span, dist = span / Math.tan(fov / 2);
    return { p: new THREE.Vector3(P.x, P.y + cy, P.z + dist), t: new THREE.Vector3(P.x, P.y + cy, P.z) };
  };
  function setClip(on) {
    _.renderer.localClippingEnabled = true; if (active) clipPlane.constant = active.z;
    const apply = m => (Array.isArray(m) ? m : [m]).forEach(mm => { mm.clippingPlanes = on ? [clipPlane] : null; mm.needsUpdate = true; });
    apply(_.pitMat); if (_.groundMat) apply(_.groundMat);
    _.cityGroup.traverse(o => { if (o.material) apply(o.material); });
    pits.forEach(p => { p.fence.traverse(o => o.material && apply(o.material)); p.ladder.traverse(o => o.material && apply(o.material)); });
  }
  W.setCut = function (on, done) {
    if (cutOn === on) { done && done(); return true; }
    if (on && !active) return false;
    const camera = _.camera, cam = _.cam, P = active;
    const from = { p: camera.position.clone(), t: cam.mode === 'cut' && P ? new THREE.Vector3(P.x, P.y - P.D / 2, P.z) : cam.target.clone() };
    if (on) {
      pitReset(); if (ps.mode === 'go') { ps.mode = 'out'; flushPitQ(); mv.tx = null; }
      cutOn = true; refreshFace(); setClip(true); face.visible = true; lantern.visible = true; cutLadder.visible = true; reticle.visible = pin.visible = false; _.walkRing.visible = false;
      ch.set('climb'); placeActive(); setTimeout(() => ch.set('idle'), 900);
      const c = _.cutCam(); cam.fly = { t: 0, dur: _.FLY, p0: from.p, p1: c.p, t0: from.t, t1: c.t, f0: 38, f1: 32, done: () => { cam.mode = 'cut'; done && done(); } };
    } else {
      cutOn = false; setClip(false); if (face) face.visible = false; lantern.visible = false; cutLadder.visible = false; reticle.visible = pin.visible = true; _.walkRing.visible = true;
      placeChar(); cam.mode = 'fly';
      const t = cam.target, dd = cam.dist * (camera.aspect < 1 ? Math.min(2.2, 1 / (camera.aspect * 1.4)) : 1);
      const p1 = new THREE.Vector3(t.x + Math.cos(cam.yaw) * Math.cos(cam.pitch) * dd, t.y + Math.sin(cam.pitch) * dd, t.z + Math.sin(cam.yaw) * Math.cos(cam.pitch) * dd);
      cam.fly = { t: 0, dur: _.FLY, p0: from.p, p1, t0: from.t, t1: t.clone(), f0: 32, f1: 38, done: () => { cam.mode = 'map'; done && done(); } };
    }
    return true;
  };
  W.isCut = () => cutOn;
  _.cutOrigin = () => active ? [active.x, active.z, active.y] : [0, 0, 0];

  // ── 매 프레임 ────────────────────────────────────
  // 먼 부지(카메라 중심에서 150m 밖)는 낮은 해상도 + 울타리·사다리 숨김
  let lodT = 0;
  function updateLod(dt) {
    lodT += dt; if (lodT < 1) return; lodT = 0; const c = _.cam.target;
    for (const p of pits.values()) { if (p === active) { if (p.far) { p.far = false; p.needBuild = true; } p.fence.visible = p.ladder.visible = true; continue; } const far = Math.hypot(p.x - c.x, p.z - c.z) > 150; if (far !== !!p.far) { p.far = far; p.needBuild = true; } p.fence.visible = p.ladder.visible = !far; }
  }
  _.updaters.push((dt, t) => {
    const now = performance.now(); updateLod(dt);
    for (const p of pits.values()) {
      if (!p.tgt) continue;
      // 흙더미는 흙이 날아가 떨어진 뒤에 천천히 자라도록 깊이보다 느리게 따라감
      if (p === active) { const k = 1 - Math.exp(-dt * 7), kt = 1 - Math.exp(-dt * 1.8); if (Math.abs(p.disp.D - p.tgt.D) > 0.002 || Math.abs(p.disp.tot - p.tgt.spoilTot) > 0.01) { p.disp.D += (p.tgt.D - p.disp.D) * k; p.disp.tot += (p.tgt.spoilTot - p.disp.tot) * kt; p.needBuild = true; } }
      else if (p.needBuild) { p.disp.D = p.tgt.D; p.disp.tot = p.tgt.spoilTot; }
      if (p.needBuild && now - p.lastBuild > (p === active ? 60 : 500)) { p.needBuild = false; p.lastBuild = now; buildPit(p); }
    }
    let walking = false;
    if (mv.tx !== null && !cutOn) {
      if (!mv.path || !mv.path.length) mv.path = [[mv.tx, mv.tz]];
      const wp = mv.path[0], dx = wp[0] - mv.x, dz = wp[1] - mv.z, d = Math.hypot(dx, dz);
      let rem = d; for (let k = 1; k < mv.path.length; k++) rem += Math.hypot(mv.path[k][0] - mv.path[k - 1][0], mv.path[k][1] - mv.path[k - 1][1]);
      mv.v = Math.min(4.2, (mv.v || 0) + dt * 9, Math.sqrt(2 * 7 * rem) + 0.6); // 가속·감속
      const step = Math.min(d, dt * mv.v);
      if (d < 0.05) { mv.path.shift(); if (!mv.path.length) { mv.tx = null; mv.v = 0; const cb = mv.cb; mv.cb = null; cb && cb(); } }
      else {
        mv.x += dx / d * step; mv.z += dz / d * step; walking = true; const yaw = Math.atan2(dx, dz); ch.root.rotation.y += Math.atan2(Math.sin(yaw - ch.root.rotation.y), Math.cos(yaw - ch.root.rotation.y)) * Math.min(1, dt * 12);
        // 경사·가속에 따라 몸 기울이기, 발 디딜 때마다 먼지
        const sy = Math.sin(yaw), cy = Math.cos(yaw), slope = (groundHeight(mv.x + sy * 0.8, mv.z + cy * 0.8) - groundHeight(mv.x - sy * 0.8, mv.z - cy * 0.8)) / 1.6;
        mv.lean = Math.atan(slope) * 0.55 + Math.max(-0.06, Math.min(0.08, ((mv.v || 0) - (mv.pv || 0)) / dt * 0.012)); mv.pv = mv.v;
        const ph = Math.floor(t * 8 / Math.PI); if (ph !== mv.ph) { mv.ph = ph; if (mv.v > 1.2 && dusts.filter(q => q.visible).length < 40) { const side = ph % 2 ? 0.12 : -0.12; dust(new THREE.Vector3(mv.x + cy * side, groundHeight(mv.x, mv.z) + 0.05, mv.z - sy * side), 1, _.wx && _.wx.kind === 'snow' ? '#E8ECEF' : '#CDBF9F', 0.45); } }
      }
      placeChar();
    } else if (mv.face !== null && !cutOn && ps.mode === 'out') { ch.root.rotation.y += Math.atan2(Math.sin(mv.face - ch.root.rotation.y), Math.cos(mv.face - ch.root.rotation.y)) * Math.min(1, dt * 10); }
    if (tapMark.material.opacity > 0) { tapMark.material.opacity = Math.max(0, tapMark.material.opacity - dt * 0.9); tapMark.scale.multiplyScalar(1 + dt * 0.6); }
    const busyAuto = W.autoOn, hand = toolId === 'shovel' || toolId === 'pick';
    if (busyAuto && active && (hand || cutOn) && ch.state !== 'climb' && !walking) { if (Math.random() < dt * 1.1) W.dig(DD.LAYERS[DD.layerAt(active.geo, active.D + 0.01).key].color, false, null); }
    if (!walking) mv.lean = 0; ch.root.rotation.x += ((cutOn ? 0 : mv.lean || 0) - ch.root.rotation.x) * Math.min(1, dt * 6);
    updatePit(dt);
    if (ch.state !== 'climb' && ps.mode !== 'down' && ps.mode !== 'up') ch.set(walking ? 'walk' : busyAuto && !hand && !cutOn ? 'watch' : 'idle');
    ch.update(dt, t);
    if (ch.root.userData.baseY !== undefined) ch.root.position.y = ch.root.userData.baseY + (ch.root.userData.bob || 0);
    pin.position.set(ch.root.position.x, ch.root.position.y + 4.6 + Math.sin(t * 2) * 0.15 + (ch.root.userData.bob || 0) * 2, ch.root.position.z); pin.rotation.y = t * 0.8;
    reticle.rotation.y = t * 0.25;
    if (exc) { if (exc.manualT) exc.manualT = Math.max(0, exc.manualT - dt); exc.busy = !!(W.autoOn || exc.manualT > 0); exc.update(dt, t); }
    if (winch.visible && active) {
      const u = winch.userData, P = active; if (u.lift) { u.u = Math.min(1, (u.u || 0) + dt * 1.6); if (u.u >= 1) { u.lift = 0; u.tip = 1; if (!cutOn) { const from = new THREE.Vector3(P.x, P.y + u.H - 0.9, P.z); for (let i = 0; i < 3; i++) chunk(from.clone(), moundPoint(P).add(new THREE.Vector3((Math.random() - 0.5) * 1.2, 0, (Math.random() - 0.5) * 1.2)), u.col || '#9C7B57', 1.2, true); } } } else u.u = Math.max(0, (u.u || 0) - dt * 1.2);
      u.tip = Math.max(0, (u.tip || 0) - dt * 2.2);
      const by = -P.D + 0.3 + (u.H - 0.9 + P.D - 0.3) * sm(u.u);
      u.bucket.position.set(0, by, 0); u.bucket.rotation.z = Math.sin(u.tip * Math.PI) * 0.9; u.rope.scale.set(1, Math.max(0.1, u.H - 0.5 - by), 1); u.rope.position.set(0, (u.H - 0.5 + by) / 2, 0); u.drum.rotation.x = u.u * 12;
    }
    updateTruck(dt);
    if (lantern.visible) lantern.userData.light.intensity = 1.5 + Math.sin(t * 7) * 0.06 + Math.sin(t * 13) * 0.04;
    dusts.forEach(s => { if (!s.visible) return; const u = s.userData; u.t += dt; const k = u.t / u.dur; s.position.addScaledVector(u.v, dt); u.v.multiplyScalar(0.94); const sz = u.sz * (0.5 + k); s.scale.set(sz, sz, 1); s.material.opacity = 0.42 * (1 - k); if (k >= 1) s.visible = false; });
    chunks.forEach(m => { if (!m.visible) return; const u = m.userData; u.t += dt; const k = Math.min(1, u.t / u.dur); m.position.lerpVectors(u.from, u.to, k); m.position.y += Math.sin(k * Math.PI) * u.peak; m.rotation.x += dt * 6; m.rotation.z += dt * 4; if (k >= 1) { m.visible = false; if (u.puff && Math.random() < 0.5) dust(u.to, 1, u.puff, 0.5); } });
    sparks.forEach(s => { if (!s.visible) return; const u = s.userData; u.t += dt; s.position.addScaledVector(u.v, dt); u.v.y -= dt * 3; const k = u.t / 1.2; s.material.opacity = Math.max(0, 1 - k); const sc = 0.25 + k * 0.35; s.scale.set(sc, sc, 1); if (k >= 1) s.visible = false; });
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i]; p.t += dt; const k = Math.min(1, p.t / p.dur), e = 1 - Math.pow(1 - k, 3), y = e * (p.big ? 2.6 : 1.8), sc = (p.big ? 1.3 : 0.9) * (0.3 + e * 0.7);
      p.it.position.copy(p.base).setY(p.base.y + y); p.it.scale.set(sc, sc, 1); p.glow.position.copy(p.it.position); p.glow.scale.set(sc * 2.6, sc * 2.6, 1);
      p.it.material.opacity = k > 0.85 ? (1 - k) / 0.15 : 1; p.glow.material.opacity = p.it.material.opacity * 0.9;
      if (k >= 1) { _.scene.remove(p.it); _.scene.remove(p.glow); p.it.material.map.dispose(); pops.splice(i, 1); p.done && p.done(); }
    }
  });
})(window.DD);
