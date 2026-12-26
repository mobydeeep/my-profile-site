/* 리와인드 · 비디오테이프로 보는 화면
   끝까지 보면 테이프가 1장으로 되감긴다. 다섯 번 볼 수 있고, 볼 때마다 주한의 초점이 달라진다. */
(() => {
  const S = window.RELIVE, ART = window.RELIVE_ART, KEY = 'mobydeeep.relive', N = S.pages.length;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; if (t === 'button') n.type = 'button'; return n; };
  /* 장마다 잡음의 세기: 의심이 커지면 늘고, 지금을 사는 35·36장에서는 사라진다 */
  const NOISE = [.08, .1, .12, .1, .16, .22, .28, .16, .55, .3, .55, .72, .34, .55, .32, .4, .5, .62, .55, .48, .42, .6, .52, .2, .95, .8, .5, .75, .62, .38, .5, .55, .34, .28, 0, 0, .14, .08, .45, .6];
  /* 기시감: 이 장을 볼 때 겹쳐 보이는 앞의 장면 */
  const PAST = { 9: 3, 12: 11, 14: 9, 17: 2, 18: 11, 22: 7, 25: 1, 28: 9, 29: 2, 32: 13, 40: 22 };

  const LAST = 5, NTH = ['', '첫', '두', '세', '네', '다섯'].map(x => x && x + ' 번째 재생');
  const LOOK = ['', '', '이번에는 곁에 있는 사람들이 보인다.', '이번에는 구석에 있던 것들이 보인다.', '이번에는 낯익은 느낌을 따라가 본다.', '이번에는 지금을 본다.'];
  /* 재생마다 줄어드는 잡음. 다섯 번째에는 맑다 */
  const HUSH = [1, 1, .6, .75, 1, 0];
  /* 장면마다 또렷하게 볼 자리(240×150): 나, 곁의 사람, 구석 */
  const FOCUS = [[181,85,70,125,72,50],[62,95,166,115,190,70],[100,62,190,95,120,62],[119,110,119,52,60,80],[52,90,82,92,20,100],[54,140,190,20,112,56],[60,60,182,85,130,110],[60,95,60,95,115,125],[133,95,172,80,133,98],[49,84,170,88,49,84],[118,122,196,80,120,50],[118,122,170,75,118,122],[115,45,196,60,115,60],[120,40,120,120,60,130],[124,108,214,86,140,105],[54,105,83,114,200,75],[74,88,196,95,104,94],[120,134,120,134,120,40],[52,85,188,85,120,30],[120,118,120,118,82,118],[100,98,100,98,100,98],[150,112,124,95,212,88],[120,75,125,95,60,60],[150,85,190,110,120,55],[120,62,120,120,160,30],[60,100,30,92,194,46],[125,55,125,55,185,35],[110,85,110,85,122,126],[48,90,98,90,183,44],[120,85,120,95,120,30],[140,108,140,108,40,50],[115,45,115,95,115,60],[120,60,120,60,70,30],[56,80,186,80,177,42],[56,85,120,85,204,38],[142,100,200,75,26,100],[70,55,120,108,164,52],[115,50,115,90,115,60],[86,72,86,72,110,122],[84,75,84,75,200,80]];

  const st = { n: 0, sub: 0, pass: 1, seen: 0, clean: false, fresh: true };
  const load = () => {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || 'null'), old = localStorage.getItem(KEY + '.page');
      const n = v ? v.n : old === null ? 0 : Number(old);
      st.n = Number.isInteger(n) && n >= 0 && n < N ? n : 0; st.seen = Math.min(LAST, Number(v?.seen) || 0); st.pass = Math.max(1, Math.min(Number(v?.pass) || 1, st.seen + 1, LAST)); st.clean = !!v?.clean;
      st.fresh = !(v ? v.on : st.n > 0);
    } catch { st.fresh = true; }
    st.sub = 0;
  };
  const save = (on = true) => { try { localStorage.setItem(KEY, JSON.stringify({ n: st.n, pass: st.pass, seen: st.seen, clean: st.clean, on })); } catch {} };

  const dlg = el('dialog'); dlg.id = 'rl'; dlg.setAttribute('aria-label', '리와인드');
  dlg.innerHTML = `<div class="bar"><button type="button" data-a="clean"></button><button type="button" data-a="close">닫기</button></div>
    <div class="room"><div class="tv"><div class="crt"><div class="track"></div><div class="noise"></div><canvas class="fx" aria-hidden="true"></canvas><div class="osd fxo" aria-hidden="true"></div></div></div>
      <div class="shelf" hidden><div class="tape" aria-hidden="true"><div class="lab">RE:LIVE<small class="cnt"></small></div><div class="win"><i></i><i></i></div></div><p></p><button type="button" class="put" data-a="put">비디오에 넣기</button></div></div>
    <div class="vcr"><button type="button" data-a="prev">◀◀ 이전</button><button type="button" class="led" data-a="toc"></button><button type="button" data-a="next"></button></div>
    <div class="toc" hidden></div>`;
  document.body.append(dlg);
  const $ = q => dlg.querySelector(q), room = $('.room'), crt = $('.crt'), fx = $('.fx'), fxo = $('.fxo'), shelf = $('.shelf'), toc = $('.toc');
  const bPrev = $('[data-a=prev]'), bNext = $('[data-a=next]'), led = $('.led'), bClean = $('[data-a=clean]'), F = fx.getContext('2d');
  { const c = document.createElement('canvas'); c.width = c.height = 180; const x = c.getContext('2d'), d = x.createImageData(180, 180); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); dlg.style.setProperty('--grain', `url(${c.toDataURL()})`); }

  let CW, CH, LH, FS, wide, cache = new Map(), gen = 0;
  const measure = () => {
    const w = room.clientWidth, h = room.clientHeight; wide = w >= 780 && w > h * 1.25;
    const W = Math.floor(Math.min(w - 12, wide ? 1120 : 620)), H = Math.floor(Math.min(h - 10, wide ? 700 : 880)), bz = wide ? 20 : 11;
    CW = W - bz * 2; CH = H - bz * 2; FS = CW < 300 ? 16 : wide && CH > 450 ? 18 : 17; LH = CW < 300 ? 28 : wide && CH < 380 ? 29 : 31;
    const s = dlg.style; s.setProperty('--w', W + 'px'); s.setProperty('--h', H + 'px'); s.setProperty('--bz', bz + 'px'); s.setProperty('--lh', LH + 'px'); s.setProperty('--fs', FS + 'px');
    fx.width = Math.ceil(CW / 3); fx.height = Math.ceil(CH / 3); cache = new Map(); gen++;
  };
  const copy = (n, cls) => { const f = ART.frame(n), c = el('canvas', cls); c.width = f.width; c.height = f.height; c.getContext('2d').drawImage(f, 0, 0); c.setAttribute('aria-hidden', 'true'); return c; };

  /* ── 한 장을 화면 크기에 맞춰 나누기 ── */
  const screen = (n, first) => {
    const s = el('div', 'scr'), pic = el('div', 'pic'), px = wide ? 30 : Math.round(CW * .065), P = pic.style; let b;
    if (wide) { const pw = Math.round(CW * .47), ph = Math.min(CH - 40, Math.round(pw / 1.5)); Object.assign(P, { left: '22px', top: Math.round((CH - ph) / 2) + 'px', width: pw + 'px', height: ph + 'px' }); b = { x: pw + 22 + px, y: 26, w: CW - pw - 22 - px * 2, h: CH - 50 }; }
    else { const ph = Math.round(first ? Math.min(CH * (st.pass > 1 ? .25 : .36), CW * .66) : CH * .17); Object.assign(P, { left: 0, top: 0, width: '100%', height: ph + 'px' }); b = { x: px, y: ph + 14, w: CW - px * 2, h: CH - ph - 30 }; }
    pic.append(copy(n));
    if (st.pass <= 3) { /* 지금 보는 곳만 또렷하다 */
      const sharp = copy(n, 'sharp'), [x, y] = FOCUS[n].slice((st.pass - 1) * 2), iw = parseFloat(P.width) > 100 ? parseFloat(P.width) : CW, ih = parseFloat(P.height), k = Math.max(iw / 240, ih / 150);
      const m = `radial-gradient(circle at ${(x * k + (iw - 240 * k) / 2).toFixed(0)}px ${(y * k + (ih - 150 * k) / 2).toFixed(0)}px,#000 ${(26 * k).toFixed(0)}px,transparent ${(58 * k).toFixed(0)}px)`;
      sharp.style.maskImage = sharp.style.webkitMaskImage = m; pic.firstChild.classList.add('soft'); pic.append(sharp);
    }
    if (PAST[n + 1] && (st.pass === 1 || st.pass === 4)) pic.append(copy(PAST[n + 1] - 1, 'past')); s.append(pic);
    const o1 = el('div', 'osd', st.pass > 1 ? '재생 ▶ ' + NTH[st.pass].slice(0, -3) : '재생 ▶'), o2 = el('div', 'osd', S.pages[n][2]);
    Object.assign(o1.style, { left: '16px', top: '13px' }); if (wide) Object.assign(o2.style, { left: '16px', bottom: '16px' }); else Object.assign(o2.style, { right: '16px', top: '13px' });
    pic.append(o1, o2);
    const t = el('div', 'txt'); b.h = Math.floor(b.h / LH) * LH; Object.assign(t.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px' }); s.append(t);
    return { s, t, b };
  };
  const layout = n => {
    const id = st.pass + ':' + n; if (cache.has(id)) return cache.get(id);
    const [kick, title, , paras] = S.pages[n], out = [], lab = el('div', 'crt'); lab.style.cssText = `position:absolute;visibility:hidden;width:${CW}px;height:${CH}px`; room.append(lab);
    let c; const fresh = () => { c = screen(n, !out.length); lab.replaceChildren(c.s); out.push(c.s); };
    const fits = () => { const e = c.t.lastElementChild; return !e || e.offsetTop + e.offsetHeight <= c.b.h + 3; };
    const write = (t, cls) => {
      let ws = t.split(' ');
      while (ws.length) {
        const p = el('p', cls, ws.join(' ')); c.t.append(p); if (fits()) return;
        let lo = 0, hi = ws.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; p.textContent = ws.slice(0, m).join(' '); fits() ? lo = m : hi = m - 1; }
        if (!lo) { if (c.t.children.length === 1) return; p.remove(); fresh(); continue; }
        p.textContent = ws.slice(0, lo).join(' '); ws = ws.slice(lo); fresh();
      }
    };
    fresh(); c.t.append(el('p', 'k', kick), el('h2', '', title));
    if (!n && st.pass > 1) c.t.append(el('div', 'gap'), el('p', 'look', LOOK[st.pass]));
    paras.forEach(t => {
      const q = t.match(/^([1-5]+)\|/), only = q && q[1].length === 1; if (q && !q[1].includes(st.pass)) return;
      if (c.t.children.length) c.t.append(el('div', 'gap'));
      write(q ? t.slice(q[0].length) : t, t[0] === '「' ? 'cap' : st.pass === 1 ? '' : !only ? (st.pass < 5 ? 'known' : '') : st.pass === 4 ? 'again' : 'fresh');
    });
    if (n === N - 1) { const b = el('button', 'btn', st.pass < LAST ? '◀◀ 되감아 다시 보기' : '▲ 테이프 꺼내기'); b.dataset.a = st.pass < LAST ? 'rewind' : 'eject'; c.t.append(b); if (!fits()) { b.remove(); fresh(); c.t.append(b); } }
    lab.remove(); cache.set(id, out); return out;
  };

  const step = d => { let { n, sub } = st; sub += d; if (sub < 0) { if (!n) return null; n--; sub = layout(n).length - 1; } else if (sub >= layout(n).length) { if (n === N - 1) return null; n++; sub = 0; } return { n, sub }; };
  const put = (...s) => { crt.querySelectorAll(':scope>.scr').forEach(x => x.remove()); s.forEach(x => crt.prepend(x)); };
  const reset = s => { s.style.transform = s.style.visibility = ''; s.inert = false; s.classList.remove('jolt'); };
  let last = -1;
  const show = () => {
    const s = layout(st.n)[st.sub]; reset(s); put(s); dlg.style.setProperty('--n', NOISE[st.n] * HUSH[st.pass]); F.clearRect(0, 0, fx.width, fx.height); fxo.textContent = '';
    if (PAST[st.n + 1] && last !== st.n && (st.pass === 1 || st.pass === 4)) { void s.offsetWidth; s.classList.add('jolt'); } last = st.n;
    const c = layout(st.n).length; led.textContent = `${String(st.n + 1).padStart(2, '0')}/${N}장${c > 1 ? ` ${st.sub + 1}-${c}` : ''} ▲`; led.setAttribute('aria-label', `${S.pages[st.n][0]}, ${S.pages[st.n][1]}. 장면 목록 열기`);
    bPrev.disabled = !step(-1); bNext.textContent = step(1) ? '다음 ▶▶' : st.pass < LAST ? '◀◀ 되감기' : '▲ 꺼내기'; bClean.textContent = st.clean ? '화면 잡음 켜기' : '화면 잡음 끄기';
    save();
  };

  /* ── 빨리감기와 되감기 ── */
  const tear = (w, dir) => { /* w: 0~1 화면이 찢어지는 정도 */
    const a = fx.width, b = fx.height; F.clearRect(0, 0, a, b); if (w <= .01) return;
    F.fillStyle = `rgba(8,10,14,${w * .35})`; F.fillRect(0, 0, a, b);
    const off = (performance.now() * .45 * (dir > 0 ? -1 : 1)) % b;
    for (let i = 0; i < 4; i++) { const y = ((i * b / 4 + off) % b + b) % b, h = 5 + 15 * w; for (let k = 0; k < 90 * w; k++) { F.fillStyle = `rgba(235,242,250,${Math.random() * .85})`; F.fillRect(Math.random() * a, y + Math.random() * h, 3 + Math.random() * 26, 1); } F.fillStyle = `rgba(0,0,0,${.45 * w})`; F.fillRect(0, y + h, a, 3); }
    for (let k = 0; k < 110 * w; k++) { F.fillStyle = `rgba(255,255,255,${Math.random() * .5})`; F.fillRect(Math.random() * a, Math.random() * b, 1 + Math.random() * 6, 1); }
  };
  let flip = null, busy = false;
  const start = dir => { const to = step(dir); if (!to || flip || busy) return null; const A = layout(st.n)[st.sub], B = layout(to.n)[to.sub]; reset(A); reset(B); A.inert = B.inert = true; put(B, A); flip = { dir, to, A, B, big: to.n !== st.n, p: 0 }; fxo.textContent = dir > 0 ? '빨리감기 ▶▶' : '◀◀ 되감기'; draw(0); return flip; };
  const draw = p => {
    const f = flip, w = Math.sin(Math.PI * p) * (f.big ? 1 : .55), s = p < .5 ? f.A : f.B; f.p = p; f.A.style.visibility = p < .5 ? '' : 'hidden'; f.B.style.visibility = p < .5 ? 'hidden' : '';
    s.style.transform = `translate(${((Math.random() - .5) * 26 * w).toFixed(1)}px,${(-f.dir * (p < .5 ? p : p - 1) * 46 * w).toFixed(1)}px) skewX(${((Math.random() - .5) * 9 * w).toFixed(2)}deg)`; fxo.style.opacity = Math.min(1, w * 2); tear(w, f.dir);
  };
  const land = ok => { const f = flip; flip = null; reset(f.A); reset(f.B); if (ok) Object.assign(st, f.to); show(); };
  const settle = ok => { const f = flip, a = f.p, z = ok ? 1 : 0, ms = Math.max(120, (f.big ? 620 : 380) * Math.abs(z - a)), t0 = performance.now(), my = gen;
    const tick = t => { if (flip !== f) return; if (my !== gen) return land(ok); const k = Math.min(1, Math.max(0, (t - t0) / ms)); draw(a + (z - a) * k); k < 1 ? requestAnimationFrame(tick) : land(ok); }; requestAnimationFrame(tick); };
  const turn = d => { if (flip || busy) return; const to = step(d); if (!to) { if (d > 0) st.pass < LAST ? rewind() : eject(); return; } if (calm.matches) { Object.assign(st, to); show(); return; } start(d); settle(true); };

  /* 끝까지 본 테이프가 1장까지 되감긴다 */
  const rewind = () => {
    if (busy || flip) return; st.seen = Math.max(st.seen, st.pass);
    const done = () => { busy = false; st.pass++; st.n = st.sub = 0; last = -1; show(); bNext.focus({ preventScroll: true }); };
    if (calm.matches) return done();
    busy = true; const s = el('div', 'scr'), pic = el('div', 'pic'), c = el('canvas'), x = c.getContext('2d'); pic.style.inset = '0'; c.width = 240; c.height = 150; pic.append(c); s.append(pic); put(s);
    fxo.style.opacity = 1; fxo.textContent = '◀◀ 되감기'; bPrev.disabled = true; const t0 = performance.now(), my = gen, ms = 4200; let at = -1;
    const tick = t => {
      if (!dlg.open || my !== gen) { busy = false; if (dlg.open) done(); return; }
      const k = Math.min(1, Math.max(0, (t - t0) / ms)), i = Math.max(0, Math.round((N - 1) * (1 - k * k * (3 - 2 * k))));
      if (i !== at) { at = i; x.drawImage(ART.frame(i), 0, 0); led.textContent = `${String(i + 1).padStart(2, '0')}/${N}장`; }
      s.style.transform = `translateX(${(Math.random() - .5) * 14}px) skewX(${(Math.random() - .5) * 4}deg)`; tear(.35 + .5 * Math.sin(Math.PI * k), -1); k < 1 ? requestAnimationFrame(tick) : done();
    }; requestAnimationFrame(tick);
  };
  /* 테이프 */
  const tape = msg => { put(); dlg.classList.add('off'); shelf.classList.remove('go'); shelf.hidden = false; shelf.querySelector('p').textContent = msg; shelf.querySelector('.cnt').textContent = st.seen ? `재생 ${st.seen}회` : ''; bClean.textContent = ''; bClean.hidden = true; shelf.querySelector('.put').focus({ preventScroll: true }); };
  const eject = () => { if (busy) return; st.seen = LAST; st.pass = 1; st.n = st.sub = 0; save(false); tape('다섯 번을 보았습니다. 일어난 일은 하나도 바뀌지 않았습니다.'); };
  const play = () => { if (busy) return; const go = () => { busy = false; shelf.hidden = true; dlg.classList.remove('off'); bClean.hidden = false; last = -1; show(); if (!calm.matches) { crt.classList.add('on'); crt.addEventListener('animationend', e => { if (e.target === crt) crt.classList.remove('on'); }); } bNext.focus({ preventScroll: true }); }; if (calm.matches) return go(); busy = true; shelf.classList.add('go'); setTimeout(() => dlg.open ? go() : busy = false, 950); };

  /* ── 장면 목록 ── */
  const openToc = () => {
    if (flip || busy) return; const box = el('div'), hd = el('header'), x = el('button', '', '닫기'); x.dataset.a = 'untoc'; hd.append(el('h2', '', '장면 목록'), x); box.append(hd);
    if (st.seen) { const w = el('div', 'which'); Array.from({ length: Math.min(LAST, st.seen + 1) }, (_, i) => i + 1).forEach(i => { const b = el('button', '', NTH[i].slice(0, -3)); b.dataset.a = 'pass'; b.dataset.p = i; b.setAttribute('aria-pressed', st.pass === i); w.append(b); }); box.append(w); }
    const ol = el('ol'); S.pages.forEach(([, t], i) => { const li = el('li'), b = el('button'); b.dataset.a = 'go'; b.dataset.n = i; b.append(el('span', '', i + 1), t); if (i === st.n) b.setAttribute('aria-current', 'page'); li.append(b); ol.append(li); });
    box.append(ol); toc.replaceChildren(box); toc.hidden = false; const cur = box.querySelector('[aria-current]'); cur.focus(); cur.scrollIntoView({ block: 'center' });
  };
  const shut = () => { toc.hidden = true; led.focus(); };

  let moved = false, drag = null;
  dlg.addEventListener('click', e => {
    if (moved) { moved = false; e.preventDefault(); return; }
    if (e.target === toc) return shut(); const b = e.target.closest('[data-a]');
    if (!b) { if (!e.target.closest('.crt') || flip || busy) return; const r = crt.getBoundingClientRect(), x = (e.clientX - r.left) / r.width; if (x > .72) turn(1); else if (x < .28) turn(-1); return; }
    if (b.dataset.a === 'close') return dlg.close(); if (flip || busy) return;
    ({ prev: () => turn(-1), next: () => turn(1), put: play, rewind, eject, toc: openToc, untoc: shut,
      clean: () => { st.clean = !st.clean; dlg.classList.toggle('clean', st.clean); show(); },
      pass: () => { st.pass = +b.dataset.p; st.sub = 0; show(); openToc(); toc.querySelector('[aria-pressed=true]')?.focus(); },
      go: () => { st.n = +b.dataset.n; st.sub = 0; toc.hidden = true; show(); bNext.focus(); } })[b.dataset.a]?.();
  });
  dlg.addEventListener('keydown', e => {
    if (!toc.hidden) { if (e.key === 'Escape') { e.preventDefault(); shut(); } return; } if (!shelf.hidden) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); turn(1); } if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); turn(-1); }
  });
  crt.addEventListener('pointerdown', e => { moved = false; if (flip || busy || !e.isPrimary || e.button) return; drag = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId }; });
  dlg.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.on) { if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy)) return; moved = true; drag.on = true; const d = dx < 0 ? 1 : -1; if (calm.matches || !step(d)) { drag = null; if (step(d)) turn(d); return; } if (!start(d)) { drag = null; return; } try { crt.setPointerCapture(e.pointerId); } catch {} }
    if (!flip) { drag = null; return; } drag.k = Math.min(1, Math.max(0, (flip.dir > 0 ? -dx : dx) / (CW * .8))); draw(drag.k);
  });
  const drop = e => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; if (!d.on || !flip) return; settle(e.type === 'pointerup' && ((d.k || 0) > .3 || Math.abs(e.clientX - d.x) / Math.max(1, e.timeStamp - d.t) > .45)); setTimeout(() => { moved = false; }, 60); };
  dlg.addEventListener('pointerup', drop); dlg.addEventListener('pointercancel', drop);

  let opener, over = '', rz;
  dlg.addEventListener('close', () => { if (flip) { reset(flip.A); reset(flip.B); flip = null; } busy = false; toc.hidden = true; document.body.style.overflow = over; opener?.focus({ preventScroll: true }); });
  addEventListener('resize', () => { if (!dlg.open) return; clearTimeout(rz); rz = setTimeout(() => { if (!dlg.open || drag) return; if (flip) land(false); if (!shelf.hidden) return measure(); const k = st.sub / layout(st.n).length; measure(); if (busy) return; st.sub = Math.floor(k * layout(st.n).length); show(); }, 150); });
  S.open = async b => {
    if (dlg.open) return; opener = b; load(); dlg.classList.toggle('clean', st.clean); last = -1;
    try { await Promise.race([Promise.all(['Osd', 'Dodum', 'Pen'].flatMap(f => [document.fonts.load(`20px "RL ${f}"`, '가'), document.fonts.load(`20px "RL ${f}"`, 'a.')])), new Promise(r => setTimeout(r, 5000))]); } catch {}
    over = document.body.style.overflow; document.body.style.overflow = 'hidden'; dlg.showModal(); measure();
    if (st.fresh) tape('이름표에 손글씨가 적힌 오래된 비디오테이프입니다.'); else { shelf.hidden = true; dlg.classList.remove('off'); bClean.hidden = false; show(); bNext.focus({ preventScroll: true }); }
  };
})();
