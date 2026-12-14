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
    buildSky();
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
    passes.bloom = new X.UnrealBloomPass(new THREE.Vector2(512, 512), 0.35, 0.6, 0.82); composer.addPass(passes.bloom);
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
    const tex = _.canvasTex(4096, 512, (g, w, h) => {
      const R = DD.rng(77);
      const ridge = (base, amp, col, seed) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 16) { const y = base - amp * (0.55 * Math.sin(x * 0.0021 + seed) + 0.3 * Math.sin(x * 0.0057 + seed * 2) + 0.15 * Math.sin(x * 0.013 + seed * 3)); g.lineTo(x, y); } g.lineTo(w, h); g.closePath(); g.fill(); };
      ridge(250, 90, '#8DB7B0', 1); ridge(300, 80, '#5F9A76', 4); ridge(345, 40, '#4E8A62', 9);
      g.fillStyle = '#E8EEF0'; g.fillRect(1180, 150, 6, 70); g.fillRect(1172, 175, 22, 10);
      for (let i = 0; i < 260; i++) { const x = R() * w, bw = 14 + R() * 34, bh = 30 + R() * 110, y = 420 - bh; g.fillStyle = R() < 0.7 ? '#F0F3F4' : '#D9E2E6'; g.fillRect(x, y, bw, bh + 30); g.fillStyle = 'rgba(120,150,170,.35)'; for (let yy = y + 6; yy < 430; yy += 8) g.fillRect(x + 3, yy, bw - 6, 2); }
      for (let x = 0; x < w; x += 7) { g.fillStyle = R() < 0.5 ? '#4F9358' : '#62A866'; g.beginPath(); g.arc(x, 430 + R() * 8, 6 + R() * 6, 0, 7); g.fill(); }
      g.globalCompositeOperation = 'destination-in'; const a = g.createLinearGradient(0, 0, 0, 512); a.addColorStop(0, '#000'); a.addColorStop(0.92, '#000'); a.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = a; g.fillRect(0, 0, w, h);
    });
    tex.wrapS = THREE.RepeatWrapping;
    skyRing = new THREE.Mesh(new THREE.CylinderGeometry(1100, 1100, 260, 64, 1, true), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.BackSide, fog: false, depthWrite: false, color: '#ffffff' }));
    skyRing.position.y = 95; scene.add(skyRing);
    const cloudTex = [0, 1, 2].map(v => _.canvasTex(512, 256, g => { const R = DD.rng(31 + v * 7); for (let i = 0; i < 40; i++) { const x = 80 + R() * 352, y = 140 - Math.sin((x - 80) / 352 * Math.PI) * 50 + (R() - 0.5) * 40, r = 26 + R() * 44; const gr = g.createRadialGradient(x, y - r * 0.3, r * 0.1, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.65, 'rgba(250,252,255,.9)'); gr.addColorStop(1, 'rgba(230,240,248,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }));
    const R = DD.rng(5); _.clouds = [];
    for (let i = 0; i < 22; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex[i % 3], transparent: true, depthWrite: false, fog: false })); const a = R() * Math.PI * 2, r = 700 + R() * 500, w = 160 + R() * 220; sp.position.set(Math.cos(a) * r, 200 + R() * 260, Math.sin(a) * r); sp.scale.set(w, w * 0.45, 1); sp.userData = { a, r, sp: 0.004 + R() * 0.006 }; scene.add(sp); _.clouds.push(sp); }
  }
  // 시간대: 'real' | 'day' | 'gold' | 'night'
  let timeMode = 'real', lastSky = 0;
  W.setTimeMode = m => { timeMode = m; lastSky = 0; };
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
  function applySky(force) {
    const now = performance.now(); if (!force && now - lastSky < 20000) return; lastSky = now;
    const { s, dir } = skyState(), c = v => v instanceof THREE.Color ? v : new THREE.Color(v);
    const u = sky.material.uniforms; u.top.value.copy(c(s.top)); u.mid.value.copy(c(s.mid)); u.hor.value.copy(c(s.hor)); u.sunDir.value.copy(dir); u.night.value = s.night;
    sun.color.copy(c(s.sun)); sun.intensity = s.si; hemi.color.copy(c(s.hs)); hemi.intensity = s.hi; scene.fog.color.copy(c(s.fog));
    skyRing.material.color.setScalar(1 - s.night * 0.65);
    _.clouds.forEach(cl => cl.material.color.setScalar(1 - s.night * 0.6));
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
  W.shake = a => { cam.shake = Math.max(cam.shake, a); };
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
      const f = cam.fly; f.t += rdt; const k = Math.min(1, f.t / f.dur), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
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
    // 그림자 카메라를 시점 따라
    const sd = sky.material.uniforms.sunDir.value; sun.target.position.copy(cam.mode === 'cut' ? new THREE.Vector3(0, 0, 0) : cam.target); sun.position.copy(sun.target.position).addScaledVector(sd, 160);
    _.clouds.forEach(c => { c.userData.a += c.userData.sp * dt * 0.02; c.position.x = Math.cos(c.userData.a) * c.userData.r; c.position.z = Math.sin(c.userData.a) * c.userData.r; });
    for (const u of _.updaters) u(dt, _.t, rdt);
    if (composer && _.quality !== 'low') composer.render(); else renderer.render(scene, camera);
    W.onFrame && W.onFrame();
  }
})(window.DD);
