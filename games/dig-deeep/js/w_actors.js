// DIG DEEEP – 캐릭터 관절 리그와 동작, 굴착기·브레이커·덤프트럭·윈치·표시
(function (DD) {
  const W = DD.World, _ = W._;
  const std = (c, e) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.82, metalness: 0, emissive: e || '#000000' });
  const lam = c => new THREE.MeshLambertMaterial({ color: c });
  const sm = t => t * t * (3 - 2 * t);

  // ── 캐릭터 ───────────────────────────────────────
  // 오리지널 캐릭터: 흰 단발머리 탐사대원(크림색 옷, 허리 가방, 갈색 부츠)
  function buildChar() {
    const K = 2.0, root = new THREE.Group(), J = {};
    const cloth = std('#F1E7D3'), cloth2 = std('#E6D8BE'), skin = std('#8A5A3E'), hair = std('#F6F4EF'), boot = std('#7B4E31'), belt = std('#8E5F38'), eye = std('#2A2420');
    const sph = new THREE.SphereGeometry(1, 20, 16);
    const mesh = (geo, m, parent, x, y, z, sx, sy, sz) => { const o = new THREE.Mesh(geo, m); o.position.set(x * K, y * K, z * K); o.scale.set((sx || 1) * K, (sy || 1) * K, (sz || 1) * K); o.castShadow = true; parent.add(o); return o; };
    const grp = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x * K, y * K, z * K); parent.add(g); return g; };
    const limb = (r0, r1, len) => { const g = new THREE.CylinderGeometry(r1, r0, len, 10); g.translate(0, -len / 2, 0); return g; };
    J.hips = grp(root, 0, 0.42, 0);
    mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.12, 14), cloth2, J.hips, 0, 0, 0);
    ['L', 'R'].forEach((s, i) => {
      const x = i ? 0.075 : -0.075;
      const hip = J['hip' + s] = grp(J.hips, x, -0.03, 0);
      mesh(limb(0.06, 0.055, 0.19), cloth2, hip, 0, 0, 0);
      const knee = J['knee' + s] = grp(hip, 0, -0.19, 0);
      mesh(limb(0.045, 0.04, 0.12), skin, knee, 0, 0, 0);
      mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.09, 12), boot, knee, 0, -0.13, 0.005);
      mesh(sph, boot, knee, 0, -0.18, 0.035, 0.065, 0.035, 0.095);
    });
    J.spine = grp(J.hips, 0, 0.04, 0);
    mesh(new THREE.CylinderGeometry(0.13, 0.155, 0.3, 14), cloth, J.spine, 0, 0.15, 0);
    mesh(new THREE.CylinderGeometry(0.157, 0.157, 0.045, 14), belt, J.spine, 0, 0.03, 0);
    mesh(new THREE.BoxGeometry(0.09, 0.08, 0.05), belt, J.spine, 0.11, 0.0, 0.11);
    mesh(new THREE.TorusGeometry(0.085, 0.025, 8, 16), cloth2, J.spine, 0, 0.3, 0).rotation.x = Math.PI / 2;
    J.neck = grp(J.spine, 0, 0.32, 0);
    const head = grp(J.neck, 0, 0.13, 0);
    mesh(sph, skin, head, 0, 0, 0, 0.14, 0.15, 0.14);
    mesh(sph, hair, head, 0, 0.04, -0.012, 0.16, 0.15, 0.16);
    mesh(sph, hair, head, 0, -0.05, -0.04, 0.155, 0.11, 0.14);
    mesh(sph, hair, head, 0.0, 0.07, 0.06, 0.13, 0.07, 0.1);
    mesh(new THREE.ConeGeometry(0.045, 0.15, 8), hair, head, -0.1, 0.1, -0.02).rotation.z = 0.9;
    mesh(sph, eye, head, -0.048, -0.01, 0.128, 0.017, 0.023, 0.01); mesh(sph, eye, head, 0.048, -0.01, 0.128, 0.017, 0.023, 0.01);
    ['L', 'R'].forEach((s, i) => {
      const sh = J['sh' + s] = grp(J.spine, i ? 0.165 : -0.165, 0.27, 0);
      mesh(sph, cloth, sh, 0, 0, 0, 0.055, 0.055, 0.055);
      mesh(limb(0.045, 0.04, 0.15), cloth, sh, 0, 0, 0);
      const el = J['el' + s] = grp(sh, 0, -0.15, 0);
      mesh(limb(0.038, 0.034, 0.13), cloth, el, 0, 0, 0);
      mesh(sph, skin, el, 0, -0.15, 0, 0.042, 0.042, 0.042);
      J['hand' + s] = grp(el, 0, -0.15, 0);
    });
    // 삽(오른손)
    const tool = J.tool = new THREE.Group(); J.handR.add(tool);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 8), std('#9C7048')); handle.position.y = -0.45; tool.add(handle);
    const blade = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI), std('#B5BEC4')); blade.scale.set(0.2, 0.28, 0.07); blade.position.y = -1.22; blade.rotation.y = Math.PI / 2; tool.add(blade);
    tool.rotation.x = 1.2; tool.traverse(o => { if (o.isMesh) o.castShadow = true; });
    // 물병(왼손, 쉴 때만 보임)
    const bottle = J.bottle = new THREE.Group(); J.handL.add(bottle); bottle.visible = false;
    const bb = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.13, 10), std('#7FB7C9')); bb.scale.setScalar(K); bb.position.y = -0.02 * K; bottle.add(bb);
    const bc = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 8), std('#F1F1EE')); bc.scale.setScalar(K); bc.position.y = 0.065 * K; bottle.add(bc);
    root.rotation.order = 'YXZ';
    root.userData.J = J; root.userData.K = K;
    return root;
  }
  // 포즈: 관절 각도(라디안)
  const Z = { hipY: 0, spX: 0, spY: 0, spZ: 0, nkX: 0, nkY: 0, hLX: 0, kL: 0, hRX: 0, kR: 0, sLX: 0, sLZ: 0.12, eL: -0.15, sRX: 0, sRZ: -0.12, eR: -0.15, tool: 1.2, bob: 0 };
  const P = o => Object.assign({}, Z, o);
  const DIG = [ // 삽질 3단: 겨누기 → 찌르기 → 퍼올리기 → 던지기
    [0.0, P({ spX: 0.25, sLX: -0.9, sRX: -0.7, eL: -0.5, eR: -0.6, tool: 0.9, kL: 0.2, kR: 0.2, hLX: -0.15, hRX: -0.05 })],
    [0.3, P({ spX: 0.05, sLX: -1.5, sRX: -1.3, eL: -0.7, eR: -0.8, tool: 0.5, nkX: -0.1 })],
    [0.45, P({ spX: 0.6, hipY: -0.08, sLX: -0.5, sRX: -0.3, eL: -0.3, eR: -0.2, tool: 1.1, kL: 0.55, kR: 0.4, hLX: -0.45, hRX: -0.2, nkX: 0.2 })],
    [0.72, P({ spX: 0.35, sLX: -1.1, sRX: -1.0, eL: -0.8, eR: -0.9, tool: 0.7, kL: 0.3, kR: 0.25, hLX: -0.25 })],
    [0.88, P({ spX: 0.15, spY: 0.7, sLX: -1.3, sRX: -1.5, eL: -0.6, eR: -0.4, tool: 0.4, nkY: 0.4 })],
    [1.0, P({ spX: 0.25, sLX: -0.9, sRX: -0.7, eL: -0.5, eR: -0.6, tool: 0.9, kL: 0.2, kR: 0.2, hLX: -0.15, hRX: -0.05 })]
  ];
  function keyPose(keys, p) {
    for (let i = 1; i < keys.length; i++) if (p <= keys[i][0]) { const a = keys[i - 1], b = keys[i], t = sm((p - a[0]) / (b[0] - a[0])), o = {}; for (const k in Z) o[k] = a[1][k] + (b[1][k] - a[1][k]) * t; return o; }
    return keys[keys.length - 1][1];
  }
  function Character() {
    const root = buildChar(), J = root.userData.J, K = root.userData.K;
    const cur = P({}); let state = 'idle', st = 0, digQ = 0, digP = -1, impactCb = null, impacted = false, oneShot = null, idleT = 0, idleAct = null, idleN = 0;
    // 오래 가만히 있으면: 앉기 → 하늘 보기 → 물 마시기 → 기지개 (차례로, 사이사이 쉼)
    const IDLE = [
      { name: 'sit', dur: 7, pose: t => P({ hipY: -0.3, hLX: -1.45, hRX: -1.35, kL: 1.15, kR: 0.9, spX: -0.18, sLX: 0.55, sRX: 0.5, sLZ: 0.25, sRZ: -0.25, eL: -0.2, eR: -0.2, nkX: -0.15 + Math.sin(t * 0.5) * 0.06, nkY: Math.sin(t * 0.3) * 0.4, tool: 1.5 }) },
      { name: 'sky', dur: 5, pose: t => P({ spX: -0.14, nkX: -0.6 + Math.sin(t * 0.8) * 0.05, nkY: Math.sin(t * 0.4) * 0.25, sLX: 0.15, sRX: 0.05, sLZ: 0.35, sRZ: -0.2, eL: -0.9, tool: 1.3 }) },
      { name: 'drink', dur: 4.2, pose: t => { const k = Math.min(1, t / 0.8) * Math.min(1, (4.2 - t) / 0.6), sip = t > 1 && t < 3.2 ? 1 : 0; return P({ sLX: -1.2 * k - 0.8 * sip * k, sLZ: 0.35 * k, eL: -1.9 * k, nkX: -0.45 * sip * k, spX: -0.05 * sip, tool: 1.3 }); } },
      { name: 'stretch', dur: 3.6, pose: t => { const k = Math.sin(Math.min(1, t / 3.6) * Math.PI); return P({ sLX: -2.95 * k, sRX: -2.95 * k, sLZ: 0.12 + 0.15 * k, sRZ: -0.12 - 0.15 * k, eL: -0.1, eR: -0.1, spX: -0.16 * k, nkX: -0.3 * k, bob: 0.05 * k, tool: 1.6 }); } }
    ];
    const api = {
      root,
      set(s) { if (state !== s) { state = s; st = 0; idleT = 0; if (idleAct) { idleAct = null; J.bottle.visible = false; } } },
      get idleAct() { return idleAct && idleAct.def.name; },
      wake() { idleT = 0; if (idleAct) { idleAct = null; J.bottle.visible = false; } },
      get state() { return state; },
      dig(cb) { api.wake(); if (digP < 0) { digP = 0; impacted = false; impactCb = cb; } else { digQ = Math.min(2, digQ + 1); api._next = cb; } },
      cheer() { oneShot = { name: 'cheer', t: 0, dur: 1.4 }; },
      update(dt, t) {
        st += dt; let tgt;
        if (oneShot) { oneShot.t += dt; if (oneShot.t > oneShot.dur) oneShot = null; }
        if (oneShot && oneShot.name === 'cheer') { const j = Math.abs(Math.sin(oneShot.t * 8)); tgt = P({ sLX: -2.9, sRX: -2.9, sLZ: 0.45, sRZ: -0.45, eL: -0.2, eR: -0.2, bob: j * 0.12, kL: 0.3 * (1 - j), kR: 0.3 * (1 - j), nkX: -0.2, tool: 1.6 }); }
        else if (digP >= 0) {
          digP += dt / 0.95;
          if (!impacted && digP >= 0.45) { impacted = true; impactCb && impactCb(); }
          if (digP >= 1) { if (digQ > 0) { digQ--; digP = 0; impacted = false; impactCb = api._next; } else digP = -1; }
          tgt = keyPose(DIG, Math.min(1, Math.max(0, digP)));
        } else if (state === 'walk') { const w = Math.sin(t * 8); tgt = P({ hLX: w * 0.55, hRX: -w * 0.55, kL: Math.max(0, -w) * 0.7, kR: Math.max(0, w) * 0.7, sLX: -w * 0.45, sRX: w * 0.45, bob: Math.abs(Math.cos(t * 8)) * 0.04, spX: 0.06 }); }
        else if (state === 'climb') { const w = Math.sin(t * 5); tgt = P({ sLX: -2.5 + w * 0.4, sRX: -2.5 - w * 0.4, eL: -0.5, eR: -0.5, hLX: -0.8 + w * 0.5, hRX: -0.8 - w * 0.5, kL: 1 - w * 0.4, kR: 1 + w * 0.4, spX: 0.1, tool: 2.6 }); }
        else if (state === 'rest') { tgt = P({ spX: 0.5, hipY: -0.04, kL: 0.35, kR: 0.35, hLX: -0.3, hRX: -0.3, sLX: -0.6, sRX: -0.6, eL: -0.3, eR: -0.3, nkX: -0.3, tool: 1.5 }); }
        else if (state === 'watch') { tgt = P({ sLX: -0.2, sRX: 0.1, nkX: 0.15 + Math.sin(t * 0.7) * 0.05, nkY: Math.sin(t * 0.4) * 0.5, spX: 0.04 + Math.sin(t * 1.6) * 0.015, tool: 1.3 }); }
        else {
          idleT += dt;
          if (!idleAct && idleT > 12) { idleAct = { def: IDLE[idleN++ % IDLE.length], t: 0 }; J.bottle.visible = idleAct.def.name === 'drink'; }
          if (idleAct) { idleAct.t += dt; tgt = idleAct.def.pose(idleAct.t); if (idleAct.t > idleAct.def.dur) { idleAct = null; J.bottle.visible = false; idleT = 12 - 6 - Math.random() * 5; } }
          else tgt = P({ spX: 0.02 + Math.sin(t * 1.6) * 0.02, nkY: Math.sin(t * 0.33) * Math.max(0, Math.sin(t * 0.11)) * 0.6, sLX: Math.sin(t * 1.6) * 0.04, sRX: -0.1, tool: 1.25 });
        }
        const k = 1 - Math.exp(-dt * (digP >= 0 ? 22 : idleAct ? 4 : 10));
        for (const key in cur) cur[key] += (tgt[key] - cur[key]) * k;
        J.hips.position.y = (0.42 + cur.hipY) * K; J.spine.rotation.set(cur.spX, cur.spY, cur.spZ); J.neck.rotation.set(cur.nkX, cur.nkY, 0);
        J.hipL.rotation.x = cur.hLX; J.kneeL.rotation.x = cur.kL; J.hipR.rotation.x = cur.hRX; J.kneeR.rotation.x = cur.kR;
        J.shL.rotation.set(cur.sLX, 0, cur.sLZ); J.elL.rotation.x = cur.eL; J.shR.rotation.set(cur.sRX, 0, cur.sRZ); J.elR.rotation.x = cur.eR;
        J.tool.rotation.x = cur.tool; root.userData.bob = cur.bob;
      }
    };
    return api;
  }
  _.Character = Character;

  // ── 굴착기(버킷 사이클) / 브레이커 ─────────────────────
  function Excavator(big, breaker) {
    const s = big ? 1.9 : 1.15, g = new THREE.Group();
    const yel = lam('#F2B925'), dark = lam('#3A4148'), glass = lam('#BFE3F0'), steel = lam('#7D8790');
    const part = (geo, m, x, y, z, parent) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
    part(new THREE.BoxGeometry(0.5 * s, 0.45 * s, 2 * s), dark, -0.6 * s, 0.23 * s, 0, g); part(new THREE.BoxGeometry(0.5 * s, 0.45 * s, 2 * s), dark, 0.6 * s, 0.23 * s, 0, g);
    const body = new THREE.Group(); body.position.y = 0.5 * s; g.add(body);
    part(new THREE.BoxGeometry(1.7 * s, 0.65 * s, 1.9 * s), yel, 0, 0.32 * s, -0.2 * s, body);
    part(new THREE.BoxGeometry(0.95 * s, 0.95 * s, 0.95 * s), glass, -0.33 * s, 1.1 * s, 0.2 * s, body);
    part(new THREE.BoxGeometry(1.0 * s, 0.08 * s, 1.0 * s), yel, -0.33 * s, 1.6 * s, 0.2 * s, body);
    part(new THREE.CylinderGeometry(0.06 * s, 0.06 * s, 0.5 * s, 8), dark, 0.55 * s, 0.85 * s, -0.8 * s, body);
    const boom = new THREE.Group(); boom.position.set(0.42 * s, 0.6 * s, 0.7 * s); body.add(boom);
    part(new THREE.BoxGeometry(0.24 * s, 0.32 * s, 2.4 * s), yel, 0, 0, 1.2 * s, boom);
    const arm = new THREE.Group(); arm.position.set(0, 0, 2.4 * s); boom.add(arm);
    part(new THREE.BoxGeometry(0.2 * s, 0.25 * s, 1.7 * s), yel, 0, 0, 0.85 * s, arm);
    const tip = new THREE.Group(); tip.position.set(0, 0, 1.75 * s); arm.add(tip);
    if (breaker) { part(new THREE.CylinderGeometry(0.18 * s, 0.18 * s, 0.7 * s, 10), dark, 0, -0.3 * s, 0, tip); part(new THREE.ConeGeometry(0.08 * s, 0.4 * s, 8), steel, 0, -0.85 * s, 0, tip).rotation.x = Math.PI; }
    else { const b = part(new THREE.BoxGeometry(0.55 * s, 0.45 * s, 0.45 * s), dark, 0, -0.15 * s, 0.1 * s, tip); part(new THREE.BoxGeometry(0.55 * s, 0.05 * s, 0.3 * s), steel, 0, -0.38 * s, 0.25 * s, tip); }
    let cyc = 0, dumped = false, lastP = 0;
    const V = { dy: 0, dd: 0, du: 0, sp: 1 }; // 한 번 퍼 담을 때마다 조금씩 다른 각도·깊이·속도
    const reroll = () => { V.dy = (Math.random() - 0.5) * 0.55; V.dd = Math.random() * 0.3; V.du = (Math.random() - 0.5) * 0.5; V.sp = 0.85 + Math.random() * 0.3; };
    const api = {
      root: g, body, boom, arm, tip, s, breaker, busy: false, mound: 1.6, onDump: null, onHit: null,
      update(dt, t) {
        const busy = api.busy;
        if (breaker) {
          const k = 1 - Math.exp(-dt * 4); const tb = busy ? 0.55 : 0.15, ta = busy ? 1.2 : 0.9;
          boom.rotation.x += (tb - boom.rotation.x) * k; arm.rotation.x += (ta - arm.rotation.x) * k;
          tip.rotation.x = busy ? 0.3 + Math.sin(t * 60) * 0.03 : 0.3; body.rotation.y += (0 - body.rotation.y) * k;
          if (busy && Math.random() < dt * 10) api.onHit && api.onHit(tip);
          return;
        }
        if (busy) cyc += dt * V.sp / (big ? 5 : 4); else cyc = 0;
        const p = cyc % 1; if (p < lastP) reroll(); lastP = p;
        let yaw = 0, bm = 0.1, am = 0.9, bk = 0.2;
        const dig = V.dy, dump = api.mound + V.du;
        if (busy) {
          if (p < 0.15) { const e = sm(p / 0.15); yaw = dump + (dig - dump) * e; bm = 0.1; am = 0.9; }
          else if (p < 0.35) { const e = sm((p - 0.15) / 0.2); yaw = dig; bm = 0.1 + (0.5 + V.dd) * e; am = 0.9 + 0.6 * e; bk = 0.2 + 1.2 * e; }
          else if (p < 0.5) { const e = sm((p - 0.35) / 0.15); yaw = dig; bm = 0.6 + V.dd - (0.6 + V.dd) * e; am = 1.5 - 0.7 * e; bk = 1.4; }
          else if (p < 0.7) { const e = sm((p - 0.5) / 0.2); yaw = dig + (dump - dig) * e; bm = -0.05 * Math.sin(e * Math.PI); am = 0.8; bk = 1.4; }
          else if (p < 0.85) { const e = sm((p - 0.7) / 0.15); yaw = dump; bm = 0.05; am = 0.8 + 0.1 * e; bk = 1.4 - 1.6 * e; if (!dumped && e > 0.5) { dumped = true; api.onDump && api.onDump(tip); } }
          else { yaw = dump; bm = 0.05; am = 0.85; bk = -0.2 + Math.sin(t * 30) * 0.08; dumped = false; }
        } else { yaw = Math.sin(t * 0.13) * 0.15; bm = 0.1 + Math.sin(t * 0.21) * 0.04; }
        g.position.y = (g.userData.baseY || 0) + (busy ? Math.abs(Math.sin(t * 18)) * 0.012 * s : 0);
        const k = 1 - Math.exp(-dt * 10);
        body.rotation.y += (yaw - body.rotation.y) * k; boom.rotation.x += (bm - boom.rotation.x) * k; arm.rotation.x += (am - arm.rotation.x) * k; tip.rotation.x += (bk - tip.rotation.x) * k;
      }
    };
    return api;
  }
  _.Excavator = Excavator;

  // ── 덤프트럭 ────────────────────────────────────
  function Truck() {
    const g = new THREE.Group(), white = lam('#F4F4F2'), dark = lam('#2F3A44'), bedM = lam('#E2A93B'), wheel = lam('#1F2326');
    const add = (geo, m, x, y, z, p) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; (p || g).add(o); return o; };
    add(new THREE.BoxGeometry(2.4, 1.6, 2.2), white, 0, 1.5, 2.6); add(new THREE.BoxGeometry(2.3, 0.7, 0.1), dark, 0, 1.9, 3.72);
    add(new THREE.BoxGeometry(2.4, 0.3, 6.2), dark, 0, 0.75, 0);
    const bed = new THREE.Group(); bed.position.set(0, 0.9, -2.2); g.add(bed);
    add(new THREE.BoxGeometry(2.4, 1.2, 4.6), bedM, 0, 0.6, 2.1, bed);
    const load = add(new THREE.BoxGeometry(2.1, 0.1, 4.2), lam('#9C7B57'), 0, 1.2, 2.1, bed); load.scale.y = 0.01;
    [-1.1, 1.1].forEach(x => [2.4, -0.4, -1.9].forEach(z => { const w = add(new THREE.CylinderGeometry(0.5, 0.5, 0.35, 14), wheel, x, 0.5, z); w.rotation.z = Math.PI / 2; }));
    return { root: g, bed, load };
  }
  _.Truck = Truck;

  // ── 표시: GPS 조준원, 위치 핀, 랜턴, 윈치 ───────────────
  _.buildReticle = function () {
    const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: '#7FE9F2', transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 2.78, 64), m); ring.rotation.x = -Math.PI / 2; g.add(ring);
    for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.9), m), a = i * Math.PI / 2; t.position.set(Math.cos(a) * 2.7, 0, Math.sin(a) * 2.7); t.rotation.set(-Math.PI / 2, 0, -a + Math.PI / 2); g.add(t); }
    const disc = new THREE.Mesh(new THREE.CircleGeometry(2.6, 64), new THREE.MeshBasicMaterial({ color: '#7FE9F2', transparent: true, opacity: 0.12, depthWrite: false })); disc.rotation.x = -Math.PI / 2; g.add(disc);
    return g;
  };
  _.buildPin = function () {
    const g = new THREE.Group(), w = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 14), w); s.position.y = 0.42; g.add(s);
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.5, 20), w); c.rotation.x = Math.PI; c.position.y = 0.1; g.add(c);
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), new THREE.MeshBasicMaterial({ color: '#2E6F7A' })); d.position.set(0, 0.42, 0.22); g.add(d);
    return g;
  };
  _.buildLantern = function () {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 8), lam('#E2B33A')); pole.position.y = 0.55; g.add(pole);
    [1.1, 1.5].forEach(y => { const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.07, 12), lam('#3A3530')); cap.position.y = y; g.add(cap); });
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.33, 12), new THREE.MeshBasicMaterial({ color: '#FFE7A3' })); glow.position.y = 1.3; g.add(glow);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: _.moteTex, color: '#FFC870', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); halo.position.y = 1.3; halo.scale.set(1.6, 1.6, 1); g.add(halo);
    const light = new THREE.PointLight('#FFC870', 1.6, 9, 1.6); light.position.y = 1.35; g.add(light);
    g.userData.light = light; return g;
  };
  _.buildWinch = function () {
    const g = new THREE.Group(), wood = lam('#B57D47'), dark = lam('#7A522F');
    const legs = []; for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1, 8), wood); l.castShadow = true; g.add(l); legs.push(l); }
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.9, 14), dark); drum.rotation.z = Math.PI / 2; drum.castShadow = true; g.add(drum);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 6), lam('#E4D2A8')); g.add(rope);
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.4, 12), lam('#5D6670')); bucket.castShadow = true; g.add(bucket);
    g.userData = { legs, drum, rope, bucket, u: 0 };
    return g;
  };
})(window.DD);
