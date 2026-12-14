// DIG DEEEP – 구덩이 지형(부드러운 변형), 흙더미, 사다리, 투시, 단면 모드, 연출 총괄
(function (DD) {
  const W = DD.World, _ = W._;
  const NR = 120, NS = 112;
  let terrain, ladder, xray, cutLadder, lantern, winch, reticle, pin, ch, exc = null, truck = null, face = null;
  let tgt = null, disp = { D: 0, tot: 0 }, lastBuild = 0, needBuild = false, toolId = null, cutOn = false, xrayOn = false;
  const dusts = [], chunks = [], sparks = [], pops = [];
  const clipPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
  _.pit = null;

  _.initPit = function () {
    const sc = _.scene;
    _.moteTex = _.canvasTex(64, 64, g => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,250,225,1)'); gr.addColorStop(0.3, 'rgba(255,240,200,.6)'); gr.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
    _.dustTex = _.canvasTex(64, 64, g => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
    const pos = new Float32Array((NR + 1) * NS * 3), col = new Float32Array((NR + 1) * NS * 3), idx = [];
    for (let i = 0; i < NR; i++) for (let j = 0; j < NS; j++) { const a = i * NS + j, b = i * NS + (j + 1) % NS, c = (i + 1) * NS + j, d = (i + 1) * NS + (j + 1) % NS; idx.push(a, b, c, b, d, c); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(idx);
    terrain = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); terrain.receiveShadow = true; terrain.castShadow = true; sc.add(terrain);
    ladder = new THREE.Group(); sc.add(ladder);
    xray = new THREE.Group(); xray.visible = false; sc.add(xray);
    ch = _.Character(); sc.add(ch.root); _.player = ch.root;
    reticle = _.buildReticle(); sc.add(reticle);
    pin = _.buildPin(); sc.add(pin);
    winch = _.buildWinch(); winch.visible = false; sc.add(winch);
    lantern = _.buildLantern(); lantern.visible = false; sc.add(lantern);
    cutLadder = new THREE.Group(); cutLadder.visible = false; sc.add(cutLadder);
  };

  // ── 깊이·반경 계산 ─────────────────────────────────
  function profile(D) {
    const n = Math.max(2, Math.min(180, Math.ceil(D / 0.08))), prof = [];
    for (let i = 0; i <= n; i++) { const z = D * i / n; prof.push({ z, r: tgt.radius(z, D) }); }
    return prof;
  }
  function makeDepthAt(prof, D, rb) {
    const rim = prof[0].r;
    return r => {
      if (r <= rb) return D; if (r >= rim) return 0;
      let lo = 0, hi = prof.length - 1; // r 내림차순
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (prof[m].r > r) lo = m; else hi = m; }
      const A = prof[lo], B = prof[hi], t = (A.r - r) / Math.max(1e-6, A.r - B.r); return A.z + (B.z - A.z) * t;
    };
  }
  const PA = _.PA, MOUND_A = [PA + 1.15, PA + 2.0, PA + 2.75, PA + 3.6, PA + 4.6, PA + 5.5];
  function moundsFor(tot, rim) {
    if (tot < 0.05) return [];
    const n = Math.min(MOUND_A.length, Math.max(1, Math.ceil(tot / 25))), v = tot / n, h = Math.min(4.2, Math.max(0.3, Math.cbrt(v) * 0.75)), w = Math.sqrt(v / (Math.PI * h));
    return MOUND_A.slice(0, n).map((a, i) => { const d = Math.min(rim + w * 1.6 + 1.2, _.HOLE - w * 1.9); return { x: Math.cos(a) * d, z: Math.sin(a) * d, h: h * (1 - i * 0.04), w }; });
  }
  const tmpC = new THREE.Color(), tmpC2 = new THREE.Color();
  const noise2 = (a, r) => Math.sin(a * 5 + r * 0.7) * 0.5 + Math.sin(a * 11 - r * 1.3) * 0.3 + Math.sin(a * 23 + r * 2.1) * 0.2;
  function rebuild() {
    const D = disp.D, rb = tgt.rb, prof = profile(D), rim = prof[0].r, depthAt = makeDepthAt(prof, D, rb);
    const mounds = moundsFor(disp.tot, rim);
    const P = _.pit = { D, rb, rimR: rim, mounds, geo: tgt.geo, depthAt };
    const g = terrain.geometry, pos = g.attributes.position.array, col = g.attributes.color.array;
    const spoil = new THREE.Color(tgt.spoilColor || '#9C7B57'), rimC = new THREE.Color('#8E6E50'), gw = tgt.geo.gw, water = tgt.water || 0;
    const moundH = (x, z) => { let y = 0; for (const m of mounds) { const d2 = ((x - m.x) ** 2 + (z - m.z) ** 2) / (m.w * m.w); if (d2 < 4) y = Math.max(y, m.h * Math.exp(-d2 * 1.4) * (1 - d2 / 4)); } return y; };
    for (let i = 0; i <= NR; i++) {
      const r = _.HOLE * Math.pow(i / NR, 1.3);
      for (let j = 0; j < NS; j++) {
        const a = j / NS * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
        let y = 0, c; const dz = depthAt(r);
        if (dz > 0.02) {
          y = -dz; const L = DD.layerAt(tgt.geo, dz + 0.02), def = DD.LAYERS[L.key];
          tmpC.set(dz > gw && def.wet ? def.wet : def.color).offsetHSL(0, 0.04, noise2(a * 2, dz * 4) * 0.04 - Math.min(0.2, dz * 0.012));
          if ((dz % 1.5) / 1.5 < 0.06) tmpC.offsetHSL(0, 0, 0.05);
          c = tmpC; if (water && dz > D - water) { tmpC.set('#5D7C86'); y = -(D - water); }
        } else {
          const mh = moundH(x, z);
          if (mh > 0.03) { y = mh * (1 + 0.06 * noise2(a * 3, r)); c = tmpC2.copy(spoil).offsetHSL(0, 0, noise2(a * 5, r * 2) * 0.05 + mh * 0.012); }
          else if (D > 0.05 && r < rim + 0.9) c = tmpC2.copy(rimC).offsetHSL(0, 0, noise2(a * 4, r) * 0.04);
          else c = tmpC.set(_.LAWN).offsetHSL(0, 0, noise2(a * 2, r * 0.3) * 0.025);
        }
        const k = (i * NS + j) * 3; pos[k] = x; pos[k + 1] = y; pos[k + 2] = z; col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b;
      }
    }
    g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere();
    P.heightAt = (r, a) => { const dz = depthAt(r); if (dz > 0.02) return -dz; return moundH(Math.cos(a) * r, Math.sin(a) * r); };
    buildLadder(P); buildXray(P); placeActors(P);
    if (cutOn) refreshFace();
  }
  W.setPit = function (p) {
    const first = !tgt; tgt = p;
    if (first) { disp.D = p.D; disp.tot = p.spoilTot; rebuild(); }
    needBuild = true;
  };
  W.snapPit = () => { if (!tgt) return; disp.D = tgt.D; disp.tot = tgt.spoilTot; rebuild(); };

  function buildLadder(P) {
    while (ladder.children.length) { const m = ladder.children.pop(); m.geometry.dispose(); }
    if (P.D < 0.6) return;
    const a = PA + 0.55, wood = new THREE.MeshLambertMaterial({ color: '#A8743F' });
    const top = new THREE.Vector3(Math.cos(a) * (P.rimR + 0.3), 0.5, Math.sin(a) * (P.rimR + 0.3));
    const bot = new THREE.Vector3(Math.cos(a) * (P.rb + 0.2), -P.D, Math.sin(a) * (P.rb + 0.2));
    const dir = bot.clone().sub(top), L = dir.length(); dir.normalize();
    const side = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.28);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    [-1, 1].forEach(s => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, L, 0.08), wood); m.position.copy(top).add(bot).multiplyScalar(0.5).add(side.clone().multiplyScalar(s)); m.quaternion.copy(q); m.castShadow = true; ladder.add(m); });
    for (let t = 0.3; t < L; t += 0.35) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 0.06), wood); m.position.copy(top).add(dir.clone().multiplyScalar(t)); m.rotation.set(0, -a, 0); ladder.add(m); }
    // 단면용 수직 사다리
    while (cutLadder.children.length) { const m = cutLadder.children.pop(); m.geometry.dispose(); }
    [-0.28, 0.28].forEach(x => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, P.D + 1.4, 0.08), wood); m.position.set(0.45 + x, -P.D / 2 + 0.7, 0.2); cutLadder.add(m); });
    for (let y = -P.D + 0.3; y < 1.2; y += 0.38) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.06), wood); m.position.set(0.45, y, 0.2); cutLadder.add(m); }
  }
  function buildXray(P) {
    while (xray.children.length) { const m = xray.children.pop(); m.geometry.dispose(); m.material.dispose(); }
    if (!xrayOn) return;
    const Rx = Math.max(10, P.rimR + 5), gw = P.geo.gw;
    const mk = (top, bot, color, op) => {
      if (bot - top < 0.01) return;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(Rx, Rx, bot - top, 72, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false }));
      m.position.y = -(top + bot) / 2; m.renderOrder = 2; xray.add(m);
      const e = new THREE.Mesh(new THREE.RingGeometry(Rx - 0.06, Rx + 0.06, 96), new THREE.MeshBasicMaterial({ color: '#FFF4D8', transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false })); e.rotation.x = -Math.PI / 2; e.position.y = -bot; xray.add(e);
    };
    P.geo.layers.forEach(L => { const top = L.top, bot = Math.min(L.bot, P.D); if (top >= P.D) return; const def = DD.LAYERS[L.key]; if (def.wet && bot > gw && top < gw) { mk(top, gw, def.color, 0.66); mk(gw, bot, def.wet, 0.66); } else mk(top, bot, top >= gw && def.wet ? def.wet : def.color, 0.66); });
    mk(P.D, P.D + 2.5, '#2A2622', 0.82); mk(P.D + 2.5, P.D + 7, '#141311', 0.72);
  }
  W.setXray = function (on) {
    xrayOn = on; xray.visible = on; if (_.pit) buildXray(_.pit);
    const c = _.cam; if (on) c.pitch = Math.min(c.pitch, 0.4); else c.pitch = Math.max(c.pitch, 0.8);
    [_.groundMat, terrain.material].forEach(m => { if (!m) return; m.transparent = on; m.opacity = on ? 0.3 : 1; m.depthWrite = !on; m.needsUpdate = true; });
  };

  // ── 배치 ─────────────────────────────────────────
  function placeActors(P) {
    const a = PA < 0 ? PA + Math.PI * 2 : PA;
    if (!cutOn) {
      const r = P.rimR + 2.2, x = Math.cos(PA) * r, z = Math.sin(PA) * r;
      ch.root.position.set(x, Math.max(0, P.heightAt(r, a)), z); ch.root.rotation.y = Math.atan2(-x, -z); ch.root.userData.baseY = ch.root.position.y;
      reticle.position.set(x, ch.root.position.y + 0.05, z);
    } else {
      ch.root.position.set(-0.25, -P.D + (tgt.water ? 0.05 : 0), 0.45); ch.root.rotation.y = -Math.PI / 2 + 0.35; ch.root.userData.baseY = ch.root.position.y;
      lantern.position.set(0.75, -P.D, 0.5);
    }
    // 윈치: 구덩이가 작을 때(손으로 파는 동안)만
    const showW = P.rimR < 6 && P.D > 0.3 && (toolId === 'shovel' || toolId === 'pick');
    winch.visible = showW;
    if (showW) {
      const u = winch.userData, H = 2.4 + P.rimR * 0.5, fr = P.rimR + 0.4;
      u.H = H; u.legs.forEach((l, i) => { const ang = PA + 0.9 + i * Math.PI * 2 / 3, fx = Math.cos(ang) * fr, fz = Math.sin(ang) * fr, top = new THREE.Vector3(0, H, 0), foot = new THREE.Vector3(fx, 0.05, fz), d = top.clone().sub(foot), L = d.length(); l.scale.set(1, L, 1); l.position.copy(top).add(foot).multiplyScalar(0.5); l.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); });
      u.drum.position.set(0, H - 0.5, 0);
    }
    if (exc) {
      const big = toolId === 'breaker', ea = PA - 1.25, er = P.rimR + (big ? 4.2 : 2.8), ex = Math.cos(ea) * er, ez = Math.sin(ea) * er;
      exc.root.position.set(ex, 0, ez); exc.root.rotation.y = Math.atan2(-ex, -ez);
      const m = P.mounds[0]; if (m) { const yaw = Math.atan2(m.x - ex, m.z - ez) - exc.root.rotation.y; exc.mound = Math.atan2(Math.sin(yaw), Math.cos(yaw)); }
    }
  }
  W.setTool = function (id) {
    if (toolId === id) return; toolId = id;
    if (exc) { _.scene.remove(exc.root); exc = null; }
    if (id === 'mini' || id === 'breaker') {
      exc = _.Excavator(id === 'breaker', id === 'breaker'); _.scene.add(exc.root);
      exc.onDump = tip => { const p = new THREE.Vector3(); tip.getWorldPosition(p); dust(p, 6, '#C9B08A', 1.4); for (let i = 0; i < 6; i++) chunk(p.clone().add(new THREE.Vector3((Math.random() - 0.5), 0, (Math.random() - 0.5))), p.clone().setY(0.4).add(new THREE.Vector3((Math.random() - 0.5) * 2, 0, (Math.random() - 0.5) * 2)), '#9C7B57', 0.5); };
      exc.onHit = tip => { const p = new THREE.Vector3(); tip.getWorldPosition(p); p.y -= 0.9 * exc.s; spark(p); W.shake(0.03); DD.Audio && DD.Audio.hit(); };
    }
    if (_.pit) placeActors(_.pit);
  };
  W.setAuto = on => { W.autoOn = on; };

  // ── 굴착 연출 ─────────────────────────────────────
  // kind: 'hand' | 'machine'. onImpact: 흙이 실제로 파이는 순간 호출
  W.dig = function (layerColor, rockish, onImpact) {
    const P = _.pit; if (!P) { onImpact && onImpact(); return; }
    const hand = toolId === 'shovel' || toolId === 'pick';
    const impact = () => {
      onImpact && onImpact();
      const p = cutOn ? new THREE.Vector3(-0.9, -P.D + 0.1, 0.45) : new THREE.Vector3(0, -P.D + 0.1, 0);
      dust(p, hand ? 4 : 8, layerColor, hand ? 0.6 : 1.2);
      W.shake(hand ? 0.05 : 0.12);
      DD.Audio && DD.Audio.dig(rockish, hand);
      const dst = cutOn ? new THREE.Vector3(1.2, -P.D + 0.3, 0.45) : winch.visible ? new THREE.Vector3(0, -P.D + 0.3, 0) : moundPoint(P);
      for (let i = 0; i < (hand ? 3 : 6); i++) chunk(p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.6, 0, (Math.random() - 0.5) * 0.6)), dst.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.2, 0, (Math.random() - 0.5) * 1.2)), layerColor, cutOn ? 0.8 : 1.5 + P.D * 0.25);
      if (winch.visible) winch.userData.lift = 1;
    };
    if (hand || cutOn) ch.dig(impact); else { impact(); exc && (exc.busy = true, exc.manualT = 1.2); }
  };
  function moundPoint(P) { const m = P.mounds.length ? P.mounds[Math.floor(Math.random() * P.mounds.length)] : { x: Math.cos(PA + 2) * (P.rimR + 2), z: Math.sin(PA + 2) * (P.rimR + 2), h: 0.3 }; return new THREE.Vector3(m.x, m.h * 0.9, m.z); }
  function sprite(tex, color, blend) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, color, blending: blend || THREE.NormalBlending })); _.scene.add(s); return s; }
  function dust(p, n, color, size) {
    for (let i = 0; i < n; i++) { let s = dusts.find(d => !d.visible); if (!s) { s = sprite(_.dustTex, '#fff'); dusts.push(s); } s.material.color.set(color).offsetHSL(0, 0, 0.05); s.visible = true; s.position.copy(p).add(new THREE.Vector3((Math.random() - 0.5) * 0.6, Math.random() * 0.3, (Math.random() - 0.5) * 0.6)); s.userData = { t: 0, dur: 0.9 + Math.random() * 0.5, v: new THREE.Vector3((Math.random() - 0.5) * 1.2, 0.8 + Math.random(), (Math.random() - 0.5) * 1.2), sz: size }; }
  }
  function chunk(from, to, color, peak) {
    let m = chunks.find(c => !c.visible); if (!m) { m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.09, 0), new THREE.MeshLambertMaterial({ color })); m.castShadow = true; _.scene.add(m); chunks.push(m); }
    m.material.color.set(color); m.visible = true; m.position.copy(from); m.userData = { t: 0, dur: 0.6 + Math.random() * 0.4, from, to, peak: peak || 1.5 };
  }
  function spark(p) { for (let i = 0; i < 4; i++) { let s = sparks.find(x => !x.visible); if (!s) { s = sprite(_.moteTex, '#FFD27A', THREE.AdditiveBlending); sparks.push(s); } s.visible = true; s.position.copy(p); s.userData = { t: 0, v: new THREE.Vector3((Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4) }; } }
  W.sparkle = function (n) { const P = _.pit; if (!P) return; for (let i = 0; i < (n || 8); i++) { let s = sparks.find(x => !x.visible); if (!s) { s = sprite(_.moteTex, '#FFE9A8', THREE.AdditiveBlending); sparks.push(s); } s.visible = true; const a = Math.random() * 6.28, r = Math.random() * P.rb * 1.5; s.position.set(Math.cos(a) * r + (cutOn ? -0.5 : 0), -P.D + 0.3 + Math.random() * 0.8, Math.sin(a) * r * (cutOn ? 0.2 : 1) + (cutOn ? 0.5 : 0)); s.userData = { t: Math.random() * 0.3, v: new THREE.Vector3(0, 1.2, 0) }; } };
  // 발견 연출: 아이템 그림이 빛나며 떠오름
  W.found = function (iconCanvas, color, big, done) {
    const P = _.pit; if (!P) { done && done(); return; }
    const tex = new THREE.CanvasTexture(iconCanvas);
    const glow = sprite(_.moteTex, color, THREE.AdditiveBlending), it = sprite(tex, '#fff');
    const base = cutOn ? new THREE.Vector3(-0.6, -P.D + 0.4, 0.6) : new THREE.Vector3(0, -P.D + 0.4, 0);
    pops.push({ it, glow, base, t: 0, dur: big ? 1.6 : 1.1, big, done });
    if (big) { _.timeScale = 0.35; setTimeout(() => { _.timeScale = 1; }, 650); }
    W.sparkle(big ? 18 : 8);
    if (big && !cutOn) ch.cheer();
  };
  W.cheer = () => ch.cheer();

  // ── 덤프트럭 반출 ─────────────────────────────────
  W.haul = function (onLoaded, onDone) {
    if (truck) return false;
    const P = _.pit, tr = _.Truck(); _.scene.add(tr.root);
    const stopZ = Math.min(_.LOT - 5, Math.max(10, (P ? P.rimR : 4) + 9));
    truck = { tr, t: 0, stopZ, onLoaded, onDone, loaded: false };
    DD.Audio && DD.Audio.truck();
    return true;
  };
  function updateTruck(dt) {
    if (!truck) return;
    const T = truck, r = T.tr.root, startZ = _.LOT + 30; T.t += dt;
    if (T.t < 3) { const e = sm(T.t / 3); r.position.set(0, 0, startZ + (T.stopZ - startZ) * e); r.rotation.y = Math.PI; }
    else if (T.t < 6) {
      const k = (T.t - 3) / 3; T.tr.load.scale.y = Math.max(0.01, Math.min(1, k * 1.3)) * 8; T.tr.load.position.y = 0.6 + T.tr.load.scale.y * 0.05;
      if (Math.random() < dt * 12 && _.pit && _.pit.mounds.length) { const m = _.pit.mounds[Math.floor(Math.random() * _.pit.mounds.length)]; chunk(new THREE.Vector3(m.x, m.h * 0.6, m.z), new THREE.Vector3(0, 2, T.stopZ + 2), '#9C7B57', 2.5); }
      if (!T.loaded && k > 0.35) { T.loaded = true; T.onLoaded && T.onLoaded(); }
    } else if (T.t < 9.5) { const e = sm((T.t - 6) / 3.5); r.position.z = T.stopZ + (startZ + 20 - T.stopZ) * e; }
    else { _.scene.remove(r); const done = T.onDone; truck = null; done && done(); }
  }
  function sm(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }

  // ── 단면 모드(3D 절단) ─────────────────────────────
  function refreshFace() {
    const P = _.pit; if (!P || !DD.Cut) return;
    const DV = Math.max(P.D + 9, 14), XW = 26;
    const ppm = Math.min(24, 2048 / DV), cw = Math.round(XW * 2 * ppm), chh = Math.round(DV * ppm);
    const cv = document.createElement('canvas'); cv.width = cw; cv.height = chh;
    DD.Cut.paintFace(cv.getContext('2d'), { w: cw, h: chh, ppm, XW, DV, D: P.D, geo: P.geo, radius: z => tgt.radius(Math.min(z, P.D), P.D), rb: P.rb, finds: tgt.finds || [], water: tgt.water || 0, key: tgt.key });
    const tex = new THREE.CanvasTexture(cv);
    if (!face) { face = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide })); _.scene.add(face); }
    else { face.material.map.dispose(); face.material.map = tex; face.material.needsUpdate = true; }
    face.scale.set(XW * 2, DV, 1); face.position.set(0, -DV / 2, 0); face.visible = cutOn;
    _.faceInfo = { DV, XW };
  }
  _.cutCam = function () {
    const P = _.pit; if (!P) return null;
    const camera = _.camera, fov = 32 * Math.PI / 180;
    const span = Math.max(P.D + 6.5, 9) / 2 / 0.74, top = 4.2, cy = top - span;
    const dist = span / Math.tan(fov / 2);
    return { p: new THREE.Vector3(0, cy, dist), t: new THREE.Vector3(0, cy, 0) };
  };
  function setClip(on) {
    _.renderer.localClippingEnabled = true;
    const apply = m => { (Array.isArray(m) ? m : [m]).forEach(mm => { mm.clippingPlanes = on ? [clipPlane] : null; mm.needsUpdate = true; }); };
    apply(terrain.material); if (_.groundMat) apply(_.groundMat);
    _.cityGroup.traverse(o => { if (o.material) apply(o.material); });
  }
  W.setCut = function (on, done) {
    if (cutOn === on) { done && done(); return; }
    const camera = _.camera, cam = _.cam, P = _.pit;
    const from = { p: camera.position.clone(), t: cam.mode === 'cut' ? new THREE.Vector3(0, -(P ? P.D : 0) / 2, 0) : cam.target.clone() };
    if (on) {
      cutOn = true; refreshFace(); setClip(true); face.visible = true; lantern.visible = true; cutLadder.visible = true; ladder.visible = false; reticle.visible = pin.visible = false;
      ch.set('climb'); if (P) placeActors(P); setTimeout(() => ch.set('idle'), 900);
      camera.fov = 32; camera.updateProjectionMatrix();
      const c = _.cutCam();
      cam.fly = { t: 0, dur: 1.3, p0: from.p, p1: c.p, t0: from.t, t1: c.t, f0: 38, f1: 32, done: () => { cam.mode = 'cut'; done && done(); } };
    } else {
      cutOn = false; setClip(false); if (face) face.visible = false; lantern.visible = false; cutLadder.visible = false; ladder.visible = true; reticle.visible = pin.visible = true;
      if (P) placeActors(P);
      cam.mode = 'fly';
      const t = cam.target, dd = cam.dist * (camera.aspect < 1 ? Math.min(2.2, 1 / (camera.aspect * 1.4)) : 1);
      const p1 = new THREE.Vector3(t.x + Math.cos(cam.yaw) * Math.cos(cam.pitch) * dd, t.y + Math.sin(cam.pitch) * dd, t.z + Math.sin(cam.yaw) * Math.cos(cam.pitch) * dd);
      cam.fly = { t: 0, dur: 1.2, p0: from.p, p1, t0: from.t, t1: t.clone(), f0: 32, f1: 38, done: () => { cam.mode = 'map'; done && done(); } };
    }
  };
  W.isCut = () => cutOn;

  // ── 매 프레임 ────────────────────────────────────
  const tmp = new THREE.Vector3();
  _.updaters.push((dt, t) => {
    if (tgt) {
      const k = 1 - Math.exp(-dt * 7);
      if (Math.abs(disp.D - tgt.D) > 0.002 || Math.abs(disp.tot - tgt.spoilTot) > 0.01) { disp.D += (tgt.D - disp.D) * k; disp.tot += (tgt.spoilTot - disp.tot) * k; needBuild = true; }
      const now = performance.now();
      if (needBuild && now - lastBuild > 60) { needBuild = false; lastBuild = now; rebuild(); }
    }
    // 캐릭터 상태
    const busyAuto = W.autoOn, hand = toolId === 'shovel' || toolId === 'pick';
    if (busyAuto && (hand || cutOn) && ch.state !== 'climb') { if (Math.random() < dt * 1.1) W.dig(_.pit ? DD.LAYERS[DD.layerAt(_.pit.geo, _.pit.D + 0.01).key].color : '#8C7759', false, null); }
    if (ch.state !== 'climb') ch.set(busyAuto && !hand && !cutOn ? 'watch' : 'idle');
    ch.update(dt, t);
    if (ch.root.userData.baseY !== undefined) ch.root.position.y = ch.root.userData.baseY + (ch.root.userData.bob || 0);
    pin.position.set(ch.root.position.x, ch.root.position.y + 4.6 + Math.sin(t * 2) * 0.15 + (ch.root.userData.bob || 0) * 2, ch.root.position.z); pin.rotation.y = t * 0.8;
    reticle.rotation.y = t * 0.25;
    if (exc) { if (exc.manualT) { exc.manualT -= dt; if (exc.manualT <= 0) exc.manualT = 0; } exc.busy = !!(W.autoOn || exc.manualT > 0); exc.update(dt, t); }
    if (winch.visible && _.pit) {
      const u = winch.userData, P = _.pit; if (u.lift) { u.u = Math.min(1, (u.u || 0) + dt * 1.6); if (u.u >= 1) u.lift = 0; } else u.u = Math.max(0, (u.u || 0) - dt * 1.2);
      const by = -P.D + 0.3 + (u.H - 0.9 + P.D - 0.3) * sm(u.u);
      u.bucket.position.set(0, by, 0); u.rope.scale.set(1, Math.max(0.1, u.H - 0.5 - by), 1); u.rope.position.set(0, (u.H - 0.5 + by) / 2, 0); u.drum.rotation.x = u.u * 12;
    }
    updateTruck(dt);
    if (lantern.visible) lantern.userData.light.intensity = 1.5 + Math.sin(t * 7) * 0.06 + Math.sin(t * 13) * 0.04;
    dusts.forEach(s => { if (!s.visible) return; const u = s.userData; u.t += dt; const k = u.t / u.dur; s.position.addScaledVector(u.v, dt); u.v.multiplyScalar(0.94); const sz = u.sz * (0.5 + k); s.scale.set(sz, sz, 1); s.material.opacity = 0.42 * (1 - k); if (k >= 1) s.visible = false; });
    chunks.forEach(m => { if (!m.visible) return; const u = m.userData; u.t += dt; const k = Math.min(1, u.t / u.dur); m.position.lerpVectors(u.from, u.to, k); m.position.y += Math.sin(k * Math.PI) * u.peak; m.rotation.x += dt * 6; m.rotation.z += dt * 4; if (k >= 1) m.visible = false; });
    sparks.forEach(s => { if (!s.visible) return; const u = s.userData; u.t += dt; s.position.addScaledVector(u.v, dt); u.v.y -= dt * 3; const k = u.t / 1.2; s.material.opacity = Math.max(0, 1 - k); const sc = 0.25 + k * 0.35; s.scale.set(sc, sc, 1); if (k >= 1) s.visible = false; });
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i]; p.t += dt; const k = Math.min(1, p.t / p.dur), e = 1 - Math.pow(1 - k, 3);
      const y = e * (p.big ? 2.6 : 1.8), sc = (p.big ? 1.3 : 0.9) * (0.3 + e * 0.7);
      p.it.position.copy(p.base).setY(p.base.y + y); p.it.scale.set(sc, sc, 1); p.glow.position.copy(p.it.position); p.glow.scale.set(sc * 2.6, sc * 2.6, 1);
      p.it.material.opacity = k > 0.85 ? (1 - k) / 0.15 : 1; p.glow.material.opacity = p.it.material.opacity * 0.9;
      if (k >= 1) { _.scene.remove(p.it); _.scene.remove(p.glow); p.it.material.map.dispose(); pops.splice(i, 1); p.done && p.done(); }
    }
  });
})(window.DD);
