// DIG DEEEP – 3D 월드 코어: 렌더러·후처리·하늘(낮/밤)·도시·카메라·루프
(function (DD) {
  const X = window.THREEX || {};
  const W = DD.World = {};
  const _ = W._ = { SIZE: 720, HALF: 360, TEX: 2048, PA: -0.35, updaters: [], timeScale: 1 };
  let renderer, scene, camera, composer, passes = {}, sun, hemi, sky, skyRing, lampMat, winMats = [], quality = 'mid';
  // 지형: _.Traw = 고도 데이터(앵커 기준 상대 높이), _.T = 부지 주변을 평평하게 다진 최종 지면 높이
  const smx = t => t * t * (3 - 2 * t);
  _.Traw = () => 0;
  W.setTerrain = t => { _.terrain = t; _.Traw = t ? t.at : () => 0; };
  _.T = function (x, z) {
    let h = _.Traw(x, z); const pc = _.pitCircles;
    if (pc) for (const p of pc) { const d = Math.hypot(x - p.x, z - p.z), r0 = p.r + 2, r1 = p.r + 14; if (d < r1) { const w = d <= r0 ? 1 : 1 - smx((d - r0) / (r1 - r0)); h += (p.y - h) * w; } }
    return h;
  };
  // 모든 전환(지상↔단면 카메라, 시트, 모달, 전체 지도)에 같은 곡선 cubic-bezier(.4,0,.2,1)을 씀
  _.ease = (function () { const x1 = 0.4, y1 = 0, x2 = 0.2, y2 = 1; const bx = t => 3 * x1 * t * (1 - t) * (1 - t) + 3 * x2 * t * t * (1 - t) + t * t * t, by = t => 3 * y1 * t * (1 - t) * (1 - t) + 3 * y2 * t * t * (1 - t) + t * t * t; return x => { if (x <= 0) return 0; if (x >= 1) return 1; let lo = 0, hi = 1; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (bx(m) < x) lo = m; else hi = m; } return by((lo + hi) / 2); }; })();
  _.FLY = 1.1;
  const cam = _.cam = { yaw: -0.8, pitch: 0.82, dist: 66, target: new THREE.Vector3(), shake: 0, mode: 'map', fly: null };

  W.init = function (canvas, opts) {
    quality = (opts && opts.quality) || 'mid';
    renderer = new THREE.WebGLRenderer({ canvas, antialias: quality !== 'high', powerPreference: 'high-performance' });
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    scene = _.scene = new THREE.Scene();
    scene.fog = new THREE.Fog('#CFE7F2', 180, 620);
    camera = _.camera = new THREE.PerspectiveCamera(38, 1, 0.3, 2400);
    _.renderer = renderer;
    hemi = new THREE.HemisphereLight('#E8F4FF', '#7DA860', 0.66); scene.add(hemi);
    sun = new THREE.DirectionalLight('#FFF0D6', 0.72);
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, near: 10, far: 340 });
    sun.shadow.bias = -0.0006;
    scene.add(sun); scene.add(sun.target);
    buildSky(); buildPrecip();
    _.cityGroup = new THREE.Group(); scene.add(_.cityGroup);
    lampMat = new THREE.MeshBasicMaterial({ color: '#FFF4D6' });
    _.lampMat = lampMat;
    buildComposer();
    W.setQuality(quality);
    bindControls(canvas);
    W.resize(); window.addEventListener('resize', W.resize);
    _.initActors && _.initActors();
    _.initPit && _.initPit();
    renderer.setAnimationLoop(loop);
  };
  W.resize = function () {
    const c = renderer.domElement, w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    if (composer) { composer.setSize(w, h); }
    if (passes.h) { passes.h.uniforms.h.value = 1.6 / w; passes.v.uniforms.v.value = 1.6 / h; }
  };
  W.pause = p => renderer.setAnimationLoop(p ? null : loop);
  W.setQuality = function (q) {
    quality = q; _.quality = q;
    const pr = Math.min(window.devicePixelRatio || 1, q === 'high' ? 2 : q === 'mid' ? 1.5 : 1);
    renderer.setPixelRatio(pr); if (composer) composer.setPixelRatio(pr);
    renderer.shadowMap.enabled = q !== 'low';
    sun.shadow.mapSize.set(q === 'high' ? 2048 : 1024, q === 'high' ? 2048 : 1024);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    scene.traverse(o => { if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.needsUpdate = true); } });
    if (passes.bloom) passes.bloom.enabled = q !== 'low';
    if (passes.h) passes.h.enabled = passes.v.enabled = q === 'high';
    if (passes.vig) passes.vig.enabled = q !== 'low';
    W.resize();
  };

  // ── 후처리: 빛 번짐 + 틸트시프트 + 비네트 ────────────────
  function buildComposer() {
    if (!X.EffectComposer) return;
    composer = new X.EffectComposer(renderer);
    composer.addPass(new X.RenderPass(scene, camera));
    passes.bloom = new X.UnrealBloomPass(new THREE.Vector2(512, 512), 0.35, 0.6, 0.9); composer.addPass(passes.bloom);
    passes.h = new X.ShaderPass(X.HorizontalTiltShiftShader); passes.h.uniforms.r.value = 0.5; composer.addPass(passes.h);
    passes.v = new X.ShaderPass(X.VerticalTiltShiftShader); passes.v.uniforms.r.value = 0.5; composer.addPass(passes.v);
    passes.vig = new X.ShaderPass(X.VignetteShader); passes.vig.uniforms.offset.value = 0.95; passes.vig.uniforms.darkness.value = 0.9; composer.addPass(passes.vig);
    _.passes = passes;
  }

  // ── 하늘·원경·낮밤 ───────────────────────────────
  _.canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return new THREE.CanvasTexture(c); };
  const SKY = {
    day: { top: '#5B8FC0', mid: '#9DC3DD', hor: '#E2EBEC', sun: '#FFF1DC', si: 0.74, hs: '#E9F1F6', hi: 0.66, fog: '#D5E3E8', night: 0 },
    gold: { top: '#55709E', mid: '#D9AE96', hor: '#F2D6B8', sun: '#FFCF9E', si: 0.62, hs: '#F6E2CC', hi: 0.55, fog: '#E8D3C2', night: 0.35 },
    night: { top: '#14233F', mid: '#283F63', hor: '#43597A', sun: '#B8C6E2', si: 0.42, hs: '#93A5C6', hi: 0.55, fog: '#34486A', night: 1 }
  };
  function buildSky() {
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(-0.55, 0.5, -0.35).normalize() }, night: { value: 0 }, time: { value: 0 } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 hor; uniform vec3 sunDir; uniform float night; varying vec3 vP; float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} void main(){ float h = clamp(vP.y,0.0,1.0); vec3 c = mix(hor, mid, smoothstep(0.0,0.16,h)); c = mix(c, top, smoothstep(0.16,0.7,h)); float s = max(dot(vP, sunDir),0.0); c += vec3(1.0,0.94,0.82)*pow(s,28.0)*0.5*(1.0-night) + vec3(1.0,0.97,0.9)*pow(s,5.0)*0.1*(1.0-night) + vec3(0.9,0.95,1.0)*pow(s,400.0)*night; vec2 st = floor(vP.xz/(vP.y+0.3)*180.0); float star = step(0.995, h21(st))*smoothstep(0.1,0.5,h)*night; c += vec3(star); if(vP.y<0.0) c = mix(hor, vec3(0.16,0.13,0.1), smoothstep(0.0,0.06,-vP.y)); gl_FragColor = vec4(c,1.0); }'
    });
    sky = new THREE.Mesh(new THREE.SphereGeometry(1900, 32, 16), m); scene.add(sky);
    // 원경: 두 겹 고리(먼 산 능선 / 가까운 스카이라인). 무늬는 한 바퀴에 맞춰 이어지도록 주기 함수로 그리고,
    // 고리는 카메라를 따라다녀 어느 방향으로 돌려도 같은 거리감을 준다.
    const TAU = Math.PI * 2;
    const ridgeTex = _.canvasTex(4096, 512, (g, w, h) => {
      const ridge = (base, amp, col, s, ks) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) { const u = x / w * TAU; let y = 0; ks.forEach(([k, a], i) => { y += a * Math.sin(u * k + s * (i + 1)); }); g.lineTo(x, base - amp * y); } g.lineTo(w, h); g.closePath(); g.fill(); };
      ridge(250, 95, '#A9BFBD', 1, [[3, 0.55], [7, 0.3], [17, 0.12], [41, 0.05]]);
      ridge(300, 80, '#87A795', 4, [[2, 0.5], [9, 0.3], [23, 0.14], [53, 0.06]]);
      ridge(350, 45, '#6B9478', 9, [[5, 0.5], [13, 0.3], [31, 0.15], [71, 0.06]]);
      const hz = g.createLinearGradient(0, 200, 0, 512); hz.addColorStop(0, 'rgba(226,235,236,0)'); hz.addColorStop(1, 'rgba(226,235,236,.55)'); g.fillStyle = hz; g.fillRect(0, 200, w, 312);
      g.globalCompositeOperation = 'destination-in'; const a = g.createLinearGradient(0, 0, 0, 512); a.addColorStop(0, '#000'); a.addColorStop(0.9, '#000'); a.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = a; g.fillRect(0, 0, w, h);
    });
    const cityTex = _.canvasTex(4096, 512, (g, w, h) => {
      const R = DD.rng(77), dens = x => { const u = x / w * TAU; return Math.max(0, Math.sin(u * 2 + 1)) ** 2 * 0.8 + Math.max(0, Math.sin(u * 5 + 2.4)) ** 3 * 0.5 + 0.12; };
      const box = (x, bw, bh, col) => { for (const ox of [0, -w, w]) { const xx = x + ox; if (xx + bw < 0 || xx > w) continue; const y = 440 - bh; g.fillStyle = col; g.fillRect(xx, y, bw, bh + 40); g.fillStyle = 'rgba(110,135,150,.28)'; for (let yy = y + 6; yy < 440; yy += 7) g.fillRect(xx + 3, yy, bw - 6, 2); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(xx, y, 3, bh); } };
      for (let i = 0; i < 900; i++) { const x = R() * w, d = dens(x); if (R() > d) continue; const tall = R() < d * 0.5; box(x, 12 + R() * 30, (tall ? 70 : 20) + R() * (tall ? 120 : 50) * d, ['#DCE3E5', '#CBD5D9', '#BCC8CD', '#E6E2DA'][Math.floor(R() * 4)]); }
      // 송신탑 하나(가상의 산 위 전망탑 실루엣)
      for (const ox of [0]) { g.fillStyle = '#D5DCDE'; g.fillRect(1180 + ox, 300, 6, 90); g.fillRect(1171 + ox, 322, 24, 10); }
      for (let x = 0; x < w; x += 6) { g.fillStyle = R() < 0.5 ? '#5C8F62' : '#6E9F6C'; g.beginPath(); g.arc(x, 446 + R() * 8, 6 + R() * 6, 0, 7); g.fill(); }
      g.globalCompositeOperation = 'destination-in'; const a = g.createLinearGradient(0, 0, 0, 512); a.addColorStop(0, '#000'); a.addColorStop(0.9, '#000'); a.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = a; g.fillRect(0, 0, w, h);
    });
    ridgeTex.wrapS = cityTex.wrapS = THREE.RepeatWrapping;
    skyTex = { ridgeTex, cityTex };
    const ringMat = t => new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.BackSide, fog: false, depthWrite: false, color: '#ffffff' });
    skyRing = new THREE.Group();
    const far = new THREE.Mesh(new THREE.CylinderGeometry(1500, 1500, 360, 96, 1, true), ringMat(ridgeTex)); far.position.y = 130; far.renderOrder = -2;
    const near = new THREE.Mesh(new THREE.CylinderGeometry(1050, 1050, 250, 96, 1, true), ringMat(cityTex)); near.position.y = 85; near.renderOrder = -1;
    skyRing.add(far); skyRing.add(near); skyRing.userData.mats = [far.material, near.material]; scene.add(skyRing);
    if (pendingSky) W.setSkyline(pendingSky[0], pendingSky[1]);
    const cloudTex = [0, 1, 2].map(v => _.canvasTex(512, 256, g => { const R = DD.rng(31 + v * 7); for (let i = 0; i < 40; i++) { const x = 80 + R() * 352, y = 140 - Math.sin((x - 80) / 352 * Math.PI) * 50 + (R() - 0.5) * 40, r = 26 + R() * 44; const gr = g.createRadialGradient(x, y - r * 0.3, r * 0.1, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.65, 'rgba(250,252,255,.9)'); gr.addColorStop(1, 'rgba(230,240,248,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }));
    const R = DD.rng(5); _.clouds = [];
    for (let i = 0; i < 22; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex[i % 3], transparent: true, depthWrite: false, fog: false })); const a = R() * Math.PI * 2, r = 700 + R() * 500, w = 160 + R() * 220; sp.position.set(Math.cos(a) * r, 200 + R() * 260, Math.sin(a) * r); sp.scale.set(w, w * 0.45, 1); sp.userData = { a, r, sp: 0.004 + R() * 0.006 }; scene.add(sp); _.clouds.push(sp); }
  }
  // 시간대: 'real' | 'day' | 'gold' | 'night'
  let timeMode = 'real', lastSky = 0;
  W.setTimeMode = m => { timeMode = m; lastSky = 0; };
  // ── 실제 원경: 지금 위치에서 본 서울의 산(실제 봉우리 좌표·높이)과 랜드마크를 실제 방위·올려본 각도대로 원경 고리에 그린다
  // 고리 텍스처의 가로 = 방위(CylinderGeometry: θ = atan2(동, 남)), 세로 = 올려본 각의 tan × 반지름(두 고리 모두 약 2140px/단위)
  let skyTex = null, pendingSky = null;
  const PEAKS = [ // 위도, 경도, 해발 m, 산자락 반경 m
    [37.6588, 126.9779, 836, 3600], [37.6987, 127.0155, 740, 3000], [37.6976, 127.0817, 638, 2400], [37.6584, 127.0994, 508, 1700],
    [37.5930, 126.9727, 342, 1100], [37.5847, 126.9580, 338, 950], [37.5742, 126.9446, 296, 900], [37.5509, 126.9882, 262, 1150],
    [37.5735, 127.0895, 348, 1500], [37.4446, 126.9638, 629, 3100], [37.4300, 127.0560, 618, 2800], [37.4712, 127.0128, 293, 1300],
    [37.4769, 127.0786, 293, 1200], [37.4800, 127.1830, 497, 3000], [37.5440, 126.7110, 395, 1800], [37.5240, 127.2210, 657, 2600],
    [37.5520, 127.2500, 683, 2600], [37.6190, 126.9380, 280, 900], [37.4930, 126.8480, 230, 1400], [37.6330, 127.0010, 250, 800]
  ];
  // 랜드마크: 위도, 경도, 바닥 해발, 높이, 폭, 모양
  const MARKS = [
    [37.5512, 126.9882, 243, 236, 14, 'needle'], [37.5126, 127.1025, 20, 555, 80, 'taper'], [37.5198, 126.9402, 12, 249, 55, 'gold'],
    [37.5262, 126.9282, 12, 333, 50, 'twin'], [37.5114, 127.0588, 15, 228, 50, 'box'], [37.5704, 126.9786, 30, 105, 40, 'box']
  ];
  W.setSkyline = function (lat0, lon0) {
    if (!skyTex) { pendingSky = [lat0, lon0]; return; }
    const TAU = Math.PI * 2, kx = 111320 * Math.cos(lat0 * Math.PI / 180), kz = 110540;
    const loc = (la, lo) => { const dx = (lo - lon0) * kx, dz = -(la - lat0) * kz; let th = Math.atan2(dx, dz); if (th < 0) th += TAU; return { th, d: Math.hypot(dx, dz) }; };
    const W0 = 4096, PX = 2140, base0 = 20; // 시점 해발(대략)
    const angD = (a, b) => { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };
    const peaks = PEAKS.map(([la, lo, h, rb]) => Object.assign(loc(la, lo), { h, rb })).filter(p => p.d > 900 && p.d < 30000).sort((a, b) => b.d - a.d);
    const ridge = (g, horizon, list, col, seed) => {
      g.fillStyle = col; g.beginPath(); g.moveTo(0, 512);
      for (let x = 0; x <= W0; x += 4) {
        const th = x / W0 * TAU; let y = 0;
        list.forEach(p => { const hw = Math.atan(p.rb / p.d), t = angD(th, p.th) / hw; if (Math.abs(t) >= 1) return; const n = 1 + 0.07 * Math.sin(th * 97 + seed) + 0.045 * Math.sin(th * 211 + p.h) + 0.014 * Math.sin(th * 523 + p.rb) + 0.005 * Math.sin(th * 1301 + seed * 3); const e = Math.atan((p.h - base0) / p.d) * Math.pow(1 - t * t, 1.4) * n; y = Math.max(y, Math.tan(e) * PX); });
        g.lineTo(x, horizon - Math.min(y, horizon - 30));
      }
      g.lineTo(W0, 512); g.closePath(); g.fill();
    };
    const fade = (g, w, h) => { g.globalCompositeOperation = 'destination-in'; const a = g.createLinearGradient(0, 0, 0, 512); a.addColorStop(0, '#000'); a.addColorStop(0.9, '#000'); a.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = a; g.fillRect(0, 0, w, h); };
    const ridgeTex = _.canvasTex(W0, 512, (g, w, h) => {
      // 아주 먼 낮은 능선(경기 외곽)을 깔고, 먼 산 → 가까운 산 순서로 짙어지게
      g.fillStyle = '#B9CAC6'; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) { const u = x / w * TAU; g.lineTo(x, 418 - 14 * (Math.sin(u * 3 + 1) * 0.5 + Math.sin(u * 11 + 2) * 0.3 + Math.sin(u * 29) * 0.2)); } g.lineTo(w, h); g.closePath(); g.fill();
      const far = peaks.filter(p => p.d > 7000), mid = peaks.filter(p => p.d <= 7000 && p.d > 3000), nr = peaks.filter(p => p.d <= 3000);
      ridge(g, 441, far, '#A7BDBA', 1); ridge(g, 441, mid, '#8EAA99', 2); ridge(g, 441, nr, '#729A7E', 3);
      const hz = g.createLinearGradient(0, 200, 0, 512); hz.addColorStop(0, 'rgba(226,235,236,0)'); hz.addColorStop(1, 'rgba(226,235,236,.5)'); g.fillStyle = hz; g.fillRect(0, 200, w, 312);
      fade(g, w, h);
    });
    const marks = MARKS.map(([la, lo, b, h, wd, k]) => Object.assign(loc(la, lo), { b, h, wd, k })).filter(m => m.d > 450 && m.d < 25000).sort((a, b) => b.d - a.d);
    const cityTex = _.canvasTex(W0, 512, (g, w, h) => {
      const R = DD.rng(DD.hash('sky' + lat0.toFixed(2) + lon0.toFixed(2)));
      // 산자락 방향엔 도시가 낮고 드물게(실제 산 아래는 주택가·숲)
      const hill = th => { let v = 0; peaks.forEach(p => { if (p.d > 6000) return; const t = angD(th, p.th) / Math.atan(p.rb / p.d); if (Math.abs(t) < 1) v = Math.max(v, 1 - t * t); }); return v; };
      const dens = x => { const u = x / w * TAU; return (Math.max(0, Math.sin(u * 2 + 1)) ** 2 * 0.8 + Math.max(0, Math.sin(u * 5 + 2.4)) ** 3 * 0.5 + 0.18) * (1 - hill(u) * 0.7); };
      const box = (x, bw, bh, col) => { for (const ox of [0, -w, w]) { const xx = x + ox; if (xx + bw < 0 || xx > w) continue; const y = 440 - bh; g.fillStyle = col; g.fillRect(xx, y, bw, bh + 40); g.fillStyle = 'rgba(110,135,150,.28)'; for (let yy = y + 6; yy < 440; yy += 7) g.fillRect(xx + 3, yy, bw - 6, 2); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(xx, y, 3, bh); } };
      // 가까운 산(6km 안)은 이 고리에도 그려 도시 실루엣 뒤에 산자락이 이어 보이게(남산 위 N서울타워 등)
      ridge(g, 430, peaks.filter(p => p.d <= 6000 && p.d > 3000), '#86A491', 5); ridge(g, 430, peaks.filter(p => p.d <= 3000), '#6E957A', 6);
      for (let i = 0; i < 900; i++) { const x = R() * w, d = dens(x); if (R() > d) continue; const tall = R() < d * 0.45; box(x, 12 + R() * 30, ((tall ? 60 : 18) + R() * (tall ? 100 : 45) * d) * (1 - hill(x / w * TAU) * 0.55), ['#DCE3E5', '#CBD5D9', '#BCC8CD', '#E6E2DA'][Math.floor(R() * 4)]); }
      for (let x = 0; x < w; x += 6) { g.fillStyle = R() < 0.5 ? '#5C8F62' : '#6E9F6C'; g.beginPath(); g.arc(x, 446 + R() * 8, 6 + R() * 6, 0, 7); g.fill(); }
      // 랜드마크(먼 것부터): 실루엣 + 한쪽 밝은 면
      marks.forEach(m => {
        const cx = m.th / TAU * w, sc = PX / m.d, yb = 430 - Math.tan(Math.atan((m.b - base0) / m.d)) * PX, ht = m.h * sc, wd = Math.max(3, m.wd * sc), top = Math.max(20, yb - ht);
        const far = Math.min(1, m.d / 12000), col = (c1, c2) => { const a = new THREE.Color(c1).lerp(new THREE.Color('#D3DDE0'), far * 0.7); return '#' + a.getHexString(); };
        for (const ox of [0, -w, w]) {
          const x = cx + ox; if (x < -200 || x > w + 200) continue;
          g.save();
          if (m.k === 'needle') { g.fillStyle = col('#E4E6E3'); g.fillRect(x - wd * 0.22, top + ht * 0.18, wd * 0.44, yb - top - ht * 0.18); g.fillStyle = col('#C9CDCB'); g.fillRect(x - wd * 0.7, top + ht * 0.3, wd * 1.4, Math.max(3, ht * 0.1)); g.fillStyle = col('#8C2F2A'); g.fillRect(x - 1, top, 2, ht * 0.2); }
          else if (m.k === 'taper') { g.fillStyle = col('#C5CFD4'); g.beginPath(); g.moveTo(x - wd / 2, yb); g.quadraticCurveTo(x - wd * 0.42, top + ht * 0.3, x - wd * 0.06, top); g.lineTo(x + wd * 0.06, top); g.quadraticCurveTo(x + wd * 0.42, top + ht * 0.3, x + wd / 2, yb); g.closePath(); g.fill(); g.fillStyle = col('#E6ECEE'); g.beginPath(); g.moveTo(x - wd * 0.05, yb); g.lineTo(x - wd * 0.02, top + 2); g.lineTo(x + wd * 0.04, top + 2); g.lineTo(x + wd * 0.08, yb); g.fill(); }
          else if (m.k === 'gold') { g.fillStyle = col('#C7AE72'); g.beginPath(); g.moveTo(x - wd / 2, yb); g.lineTo(x - wd * 0.3, top); g.lineTo(x + wd * 0.3, top); g.lineTo(x + wd / 2, yb); g.closePath(); g.fill(); g.fillStyle = col('#E3D2A0'); g.fillRect(x - wd * 0.05, top, wd * 0.1, yb - top); }
          else if (m.k === 'twin') { [-0.3, 0.3].forEach((o, i) => { const t2 = top + (i ? ht * 0.08 : 0); g.fillStyle = col('#B9C4C9'); g.fillRect(x + o * wd * 2 - wd / 2, t2, wd, yb - t2); g.fillStyle = col('#9A5047'); g.fillRect(x + o * wd * 2 - wd / 2, t2, Math.max(1.5, wd * 0.12), yb - t2); }); }
          else { g.fillStyle = col('#B7C3C8'); g.fillRect(x - wd / 2, top, wd, yb - top); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(x - wd / 2, top, Math.max(1.5, wd * 0.2), yb - top); }
          g.restore();
        }
      });
      fade(g, w, h);
    });
    ridgeTex.wrapS = cityTex.wrapS = THREE.RepeatWrapping;
    const [mf, mn] = skyRing.userData.mats; [mf.map, mn.map].forEach(t => t && t.dispose()); mf.map = ridgeTex; mn.map = cityTex; mf.needsUpdate = mn.needsUpdate = true;
  };
  function skyState() {
    let hr;
    if (timeMode === 'day') hr = 13; else if (timeMode === 'gold') hr = 18.2; else if (timeMode === 'night') hr = 22; else { const d = new Date(); hr = d.getHours() + d.getMinutes() / 60; }
    const mix = (a, b, t) => { const o = {}; for (const k in a) o[k] = typeof a[k] === 'number' ? a[k] + (b[k] - a[k]) * t : new THREE.Color(a[k]).lerp(new THREE.Color(b[k]), t); return o; };
    const sm = t => t * t * (3 - 2 * t), cl = v => Math.max(0, Math.min(1, v));
    let s;
    if (hr >= 7 && hr < 16.5) s = mix(SKY.day, SKY.day, 0);
    else if (hr >= 16.5 && hr < 18.5) s = mix(SKY.day, SKY.gold, sm(cl((hr - 16.5) / 2)));
    else if (hr >= 18.5 && hr < 20) s = mix(SKY.gold, SKY.night, sm(cl((hr - 18.5) / 1.5)));
    else if (hr >= 5 && hr < 7) s = mix(SKY.night, SKY.gold, sm(cl((hr - 5) / 1))), s = hr >= 6 ? mix(SKY.gold, SKY.day, sm(cl(hr - 6))) : s;
    else s = mix(SKY.night, SKY.night, 0);
    const az = (hr / 24) * Math.PI * 2 + 1.2, el = Math.max(0.12, Math.sin(((hr - 6) / 12) * Math.PI)) * (s.night > 0.9 ? 0.6 : 1);
    return { s, dir: new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)).normalize(), hr };
  }
  // ── 날씨: 실제 날짜·시간(3시간 단위)과 계절로 가끔 비·눈·안개. 설정에서 끌 수 있음 ──
  const WX = _.wx = { on: true, kind: 'clear', force: null, rain: null, snow: null, rel: null, srel: null };
  _.groundFx = { uWet: { value: 0 }, uSnow: { value: 0 } };
  function autoWeather() {
    const d = new Date(), m = d.getMonth() + 1, r = DD.rng(DD.hash('wx' + d.getFullYear() + '-' + m + '-' + d.getDate() + '-' + Math.floor(d.getHours() / 3)))();
    const P = (m === 12 || m <= 2) ? { snow: 0.14, fog: 0.08, rain: 0.03 } : (m >= 6 && m <= 8) ? { rain: m === 7 ? 0.32 : 0.2, fog: 0.05 } : { rain: 0.11, fog: 0.09 };
    let acc = 0; for (const k in P) { acc += P[k]; if (r < acc) return k; } return 'clear';
  }
  W.setWeatherOn = on => { WX.on = on; lastSky = 0; };
  W.setWeather = k => { WX.force = k; lastSky = 0; }; // null이면 자동
  W.weather = () => WX.kind;
  const WXFX = {
    clear: { l: 1, n: 180, f: 620, gray: 0, fc: null, wet: 0, snow: 0, cl: 1 },
    rain: { l: 0.6, n: 55, f: 340, gray: 0.6, fc: '#97A3AB', wet: 1, snow: 0, cl: 0.72 },
    snow: { l: 0.72, n: 70, f: 420, gray: 0.45, fc: '#CDD5DA', wet: 0.15, snow: 0.5, cl: 0.88 },
    fog: { l: 0.78, n: 18, f: 190, gray: 0.5, fc: '#D6DBDC', wet: 0.25, snow: 0, cl: 0.95 }
  };
  function buildPrecip() {
    const N = 1400, M = 1500, BX = 70;
    WX.rel = new Float32Array(N * 3); WX.srel = new Float32Array(M * 4);
    for (let i = 0; i < N; i++) { WX.rel[i * 3] = (Math.random() - 0.5) * BX; WX.rel[i * 3 + 1] = Math.random() * BX; WX.rel[i * 3 + 2] = (Math.random() - 0.5) * BX; }
    for (let i = 0; i < M; i++) { WX.srel[i * 4] = (Math.random() - 0.5) * BX; WX.srel[i * 4 + 1] = Math.random() * BX; WX.srel[i * 4 + 2] = (Math.random() - 0.5) * BX; WX.srel[i * 4 + 3] = Math.random() * 6.28; }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
    WX.rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: '#D3DEE6', transparent: true, opacity: 0.5, depthWrite: false }));
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(M * 3), 3));
    const dot = _.canvasTex(32, 32, g => { const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); });
    WX.snow = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#FFFFFF', size: 0.42, map: dot, transparent: true, depthWrite: false }));
    [WX.rain, WX.snow].forEach(o => { o.frustumCulled = false; o.visible = false; scene.add(o); });
    const ctr = new THREE.Vector3();
    _.updaters.push((dt, t) => {
      const show = cam.mode !== 'cut' && !cam.fly;
      WX.rain.visible = show && WX.kind === 'rain'; WX.snow.visible = show && WX.kind === 'snow';
      if (!WX.rain.visible && !WX.snow.visible) return;
      ctr.lerpVectors(cam.target, camera.position, 0.4);
      const H = BX / 2;
      if (WX.rain.visible) {
        const a = WX.rain.geometry.attributes.position.array, r = WX.rel;
        for (let i = 0; i < N; i++) { let y = r[i * 3 + 1] - 30 * dt; if (y < 0) y += BX; r[i * 3 + 1] = y; const x = ctr.x + r[i * 3], yy = ctr.y - H + y, z = ctr.z + r[i * 3 + 2], o = i * 6; a[o] = x; a[o + 1] = yy; a[o + 2] = z; a[o + 3] = x + 0.12; a[o + 4] = yy + 0.9; a[o + 5] = z + 0.06; }
        WX.rain.geometry.attributes.position.needsUpdate = true;
      }
      if (WX.snow.visible) {
        const a = WX.snow.geometry.attributes.position.array, r = WX.srel;
        for (let i = 0; i < M; i++) { let y = r[i * 4 + 1] - 1.4 * dt; if (y < 0) y += BX; r[i * 4 + 1] = y; const ph = r[i * 4 + 3]; a[i * 3] = ctr.x + r[i * 4] + Math.sin(t * 0.7 + ph) * 0.8; a[i * 3 + 1] = ctr.y - H + y; a[i * 3 + 2] = ctr.z + r[i * 4 + 2] + Math.cos(t * 0.5 + ph) * 0.8; }
        WX.snow.geometry.attributes.position.needsUpdate = true;
      }
    });
  }
  function applySky(force) {
    const now = performance.now(); if (!force && now - lastSky < 20000) return; lastSky = now;
    const { s, dir } = skyState(), c = v => (v instanceof THREE.Color ? v : new THREE.Color(v)).clone();
    const kind = WX.on ? (WX.force || autoWeather()) : 'clear'; if (kind !== WX.kind) { WX.kind = kind; W.onWeather && W.onWeather(kind); }
    const e = WXFX[kind], gr = col => { const l = col.r * 0.3 + col.g * 0.55 + col.b * 0.15; return col.lerp(new THREE.Color(l, l, l * 1.03), e.gray); };
    const u = sky.material.uniforms; u.top.value.copy(gr(c(s.top))); u.mid.value.copy(gr(c(s.mid))); u.hor.value.copy(gr(c(s.hor))); u.sunDir.value.copy(dir); u.night.value = s.night;
    sun.color.copy(gr(c(s.sun))); sun.intensity = s.si * e.l; hemi.color.copy(c(s.hs)); hemi.intensity = s.hi * (0.55 + 0.45 * e.l);
    const fc = gr(c(s.fog)); if (e.fc) fc.lerp(new THREE.Color(e.fc).multiplyScalar(1 - s.night * 0.65), 0.7); scene.fog.color.copy(fc); scene.fog.near = e.n; scene.fog.far = e.f;
    _.groundFx.uWet.value = e.wet; _.groundFx.uSnow.value = e.snow;
    _.skyNow = { top: u.top.value.clone(), mid: u.mid.value.clone(), hor: u.hor.value.clone(), dir: dir.clone(), night: s.night };
    skyRing.userData.mats.forEach(m => { m.color.setScalar(1 - s.night * 0.65); if (e.gray) m.color.lerp(fc, e.gray * (kind === 'fog' ? 1.2 : 0.8)); });
    _.clouds.forEach(cl => cl.material.color.setScalar((1 - s.night * 0.6) * e.cl));
    _.night = s.night;
    lampMat.color.set(s.night > 0.3 ? '#FFE3A0' : '#EDEDE6');
    winMats.forEach(m => { m.emissiveIntensity = s.night * 0.9; });
    if (passes.bloom) passes.bloom.strength = 0.3 + s.night * 0.5;
  }
  _.registerWindowMat = m => winMats.push(m);
  _.applySky = applySky;

  // ── 카메라 조작 ────────────────────────────────────
  function bindControls(el) {
    const pts = new Map(); let lastD = 0, down = null;
    el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); down = pts.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now(), moved: false } : null; });
    el.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId) || cam.mode !== 'map') return;
      const prev = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 9) down.moved = true;
      if (pts.size === 1) { cam.yaw -= (e.clientX - prev[0]) * 0.006; cam.pitch = Math.min(1.4, Math.max(0.15, cam.pitch + (e.clientY - prev[1]) * 0.005)); }
      else if (pts.size === 2) { const [a, b] = [...pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (lastD) zoom(lastD / d); lastD = d; }
    });
    const up = e => {
      if (down && !down.moved && pts.size === 1 && performance.now() - down.t < 400 && cam.mode === 'map' && W.onTapGround) { const r = el.getBoundingClientRect(); W.onTapGround(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); }
      pts.delete(e.pointerId); lastD = 0; down = null;
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', e => { e.preventDefault(); if (cam.mode === 'map') zoom(e.deltaY > 0 ? 1.1 : 0.9); }, { passive: false });
  }
  function zoom(f) { cam.dist = Math.min(220, Math.max(8, cam.dist * f)); }
  W.zoom = zoom;
  W.focus = function () { cam.yaw = -0.8; cam.pitch = 0.82; cam.dist = Math.max(66, (_.pit ? _.pit.rimR : 4) * 2.6 + 44); };
  _.shakeK = 1; W.setShake = k => { _.shakeK = k; };
  W.shake = a => { cam.shake = Math.max(cam.shake, a * _.shakeK); };
  W.project = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(camera); const c = renderer.domElement; return [(v.x + 1) / 2 * c.clientWidth, (1 - v.y) / 2 * c.clientHeight]; };

  // ── 루프 ─────────────────────────────────────────
  // 프레임 감시: 시작 2초 뒤부터 3초 단위로 재서 30fps가 안 되면 품질을 한 단계씩 낮춤
  const mon = { on: true, t0: 0, n: 0, skip: 2000, born: performance.now() };
  W.setAutoQuality = on => { mon.on = on; mon.t0 = 0; mon.n = 0; };
  function monitor(now) {
    if (!mon.on || now - mon.born < mon.skip || document.hidden) { mon.t0 = 0; return; }
    if (!mon.t0) { mon.t0 = now; mon.n = 0; return; }
    mon.n++; const el = now - mon.t0;
    if (el >= 3000) { const fps = mon.n * 1000 / el; _.fps = fps; mon.t0 = 0; if (fps < 30 && quality !== 'low') { const q = quality === 'high' ? 'mid' : 'low'; W.setQuality(q); W.onAutoQuality && W.onAutoQuality(q, fps); } }
  }
  let last = performance.now();
  const tmpV = new THREE.Vector3();
  function loop(now) {
    const rdt = Math.min(0.05, (now - last) / 1000); last = now;
    const dt = rdt * _.timeScale; _.t = (_.t || 0) + dt; monitor(now);
    applySky(false);
    // 카메라
    if (cam.fly) {
      const f = cam.fly; f.t += rdt; const k = Math.min(1, f.t / f.dur), e = _.ease(k);
      camera.position.lerpVectors(f.p0, f.p1, e); tmpV.lerpVectors(f.t0, f.t1, e); camera.lookAt(tmpV); camera.fov = f.f0 + (f.f1 - f.f0) * e; camera.updateProjectionMatrix();
      if (k >= 1) { cam.fly = null; f.done && f.done(); }
    } else if (cam.mode === 'cut') {
      const c = _.cutCam && _.cutCam(); if (c) { camera.position.lerp(c.p, 0.1); tmpV.copy(c.t); camera.lookAt(tmpV); }
    } else {
      if (_.player) { const pp = _.player.position, P = _.pit, near = P && Math.hypot(pp.x - P.x, pp.z - P.z) < P.rimR + 8; const tx = near ? pp.x * 0.5 + P.x * 0.5 : pp.x, tz = near ? pp.z * 0.5 + P.z * 0.5 : pp.z; cam.target.lerp(tmpV.set(tx, _.T(tx, tz) + (near ? -Math.min(P.D, 16) * 0.15 : 0), tz), 0.08); }
      const t = cam.target, dd = cam.dist * (camera.aspect < 1 ? Math.min(2.2, 1 / (camera.aspect * 1.4)) : 1);
      camera.position.set(t.x + Math.cos(cam.yaw) * Math.cos(cam.pitch) * dd, t.y + Math.sin(cam.pitch) * dd, t.z + Math.sin(cam.yaw) * Math.cos(cam.pitch) * dd);
      camera.lookAt(t);
    }
    if (cam.shake > 0.001) { camera.position.x += (Math.random() - 0.5) * cam.shake; camera.position.y += (Math.random() - 0.5) * cam.shake; cam.shake *= Math.pow(0.02, rdt); }
    skyRing.position.x = camera.position.x; skyRing.position.z = camera.position.z;
    // 그림자 카메라를 시점 따라
    const sd = sky.material.uniforms.sunDir.value; sun.target.position.copy(cam.mode === 'cut' ? new THREE.Vector3(0, 0, 0) : cam.target); sun.position.copy(sun.target.position).addScaledVector(sd, 160);
    _.clouds.forEach(c => { c.userData.a += c.userData.sp * dt * 0.02; c.position.x = Math.cos(c.userData.a) * c.userData.r; c.position.z = Math.sin(c.userData.a) * c.userData.r; });
    for (const u of _.updaters) u(dt, _.t, rdt);
    if (composer && _.quality !== 'low') composer.render(); else renderer.render(scene, camera);
    W.onFrame && W.onFrame();
  }
})(window.DD);
