/* 지금의 바깥 · 읽는 화면
   혜담(h)은 한지 족자에 세로로, 이현(y)은 유리 화면에 가로로 쓴다.
   21장부터 서로의 글씨·그림·종이가 스며들고, 23·24장에서 바탕이 뒤바뀐 뒤 같은 종이로 모인다. */
(() => {
  const S = window.OUTSIDE, ART = window.OUTSIDE_ART, KEY = 'mobydeeep.screenplay.outsideNow.novel.page', N = S.pages.length;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; if (t === 'button') n.type = 'button'; return n; };

  /* ── 누구의 장이고 얼마나 섞였는가 ── */
  const own = n => n < 32 ? (n % 2 ? 'y' : 'h') : 'yyyhyhyh'[n - 32];
  const MIX = { 19: .1, 20: .15, 21: .32, 22: .5, 23: 1, 24: 1, 25: .55, 26: .55, 27: .58, 28: .58, 29: .62, 30: .62, 31: .66, 32: .66, 33: .7, 34: .75, 35: .88, 36: .88, 37: .82, 38: .82, 39: .95, 40: 1 };
  const mix = n => MIX[n + 1] || 0;
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const lerp = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const pal = n => {
    const o = own(n), m = mix(n), k = n + 1;
    if (k === 23) return { bg: '#15233a', fg: '#ebe4d2', sub: '#b4bccb', ink: '#e9dfc6', beam: '#6fc3ff', seal: '#ec8167', mixh: '#f3dfae', mixy: '#8fd0ff', env: '#0b1424', envfg: '#dfe6ee' };
    if (k === 24) return { bg: '#eee3cb', fg: '#22303d', sub: '#5d5a4b', ink: '#2a241c', beam: '#1c6fb4', seal: '#a8321f', mixh: '#8f2c1c', mixy: '#155d9b', env: '#cdbf9f', envfg: '#2a241c' };
    if (k === 22) return { bg: '#111d30', fg: '#d9e6f0', sub: '#a0b4c6', ink: '#d8c9a4', beam: '#58b9ff', seal: '#ec8167', mixh: '#ecd9a8', mixy: '#8fd0ff', env: '#0a111d', envfg: '#d3dfe9' };
    if (o === 'y' && k < 24) return { bg: '#0a121f', fg: '#d3e2ee', sub: '#8fa5b8', ink: '#c8b98f', beam: '#4db5ff', seal: '#ec8167', mixh: '#ecd9a8', mixy: '#8fd0ff', env: '#04080f', envfg: '#c3d3e0' };
    const t = k < 24 ? (k === 21 ? .3 : 0) : Math.min(1, m), shared = '#e8e8df';
    return { bg: lerp(o === 'h' ? '#ecdfc4' : '#d6e4ee', shared, t), fg: lerp(o === 'h' ? '#2b241b' : '#16283a', '#1f2a33', t), sub: lerp(o === 'h' ? '#6a5a43' : '#4a6072', '#515d63', t),
      ink: '#2a251e', beam: '#1f74b8', seal: '#a8321f', mixh: '#8f2c1c', mixy: '#155d9b', env: lerp(o === 'h' ? '#c9b994' : '#a9bfce', '#c3c9c5', t), envfg: '#20282d' };
  };
  /* 둘이 나눠 갖는 말. 가까워질수록 늘어난다 */
  const WORDS = [[.3, '기다(?:림|리(?:는|고|던|다가)?)'], [.55, '침묵|울림|여운|떨림'], [.6, '지금'], [.65, '종소리|종(?=을 |은 |이 울|의 )'], [.85, '[목물]?소리|이름|차(?=[를가에])|식기 전에']];
  const words = m => { const w = WORDS.filter(x => m >= x[0]).map(x => x[1]); return w.length ? new RegExp(`(${w.join('|')})`) : null; };

  const state = { n: 0, sub: 0, flat: false, easy: false };
  const load = () => { try { const v = Number(localStorage.getItem(KEY)); state.n = Number.isInteger(v) && v >= 0 && v < N ? v : 0; const o = JSON.parse(localStorage.getItem(KEY + '.view') || '{}'); state.easy = !!o.easy; } catch {} state.sub = 0; };
  const save = () => { try { localStorage.setItem(KEY, String(state.n)); localStorage.setItem(KEY + '.view', JSON.stringify({ easy: state.easy })); } catch {} };

  const dlg = el('dialog'); dlg.id = 'os'; dlg.setAttribute('aria-label', '지금의 바깥');
  dlg.innerHTML = `<div class="bar"><button type="button" data-a="easy"></button><button type="button" data-a="close">닫기</button></div>
    <div class="stage"><div class="frame"></div></div>
    <div class="bar bottom"><button type="button" data-a="prev">이전</button><button type="button" class="mid" data-a="toc"></button><button type="button" data-a="next">다음</button></div><div class="toc" hidden></div>`;
  document.body.append(dlg);
  const $ = q => dlg.querySelector(q), stage = $('.stage'), frame = $('.frame'), toc = $('.toc');
  const bPrev = $('[data-a=prev]'), bNext = $('[data-a=next]'), bMid = $('[data-a=toc]'), bEasy = $('[data-a=easy]');
  dlg.style.setProperty('--fibre', `url(${ART.fibre()})`);

  let W, H, LH, wide, cache = new Map(), gen = 0;
  const measure = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    wide = w >= 820 && h >= 420;
    W = Math.floor(wide ? Math.min(w - 90, 1080) : Math.min(w - 24, 620)); H = Math.floor(Math.min(h - (wide ? 24 : 12), wide ? 720 : 900));
    LH = W < 330 ? 30 : wide ? 36 : 33;
    dlg.style.setProperty('--w', W + 'px'); dlg.style.setProperty('--h', H + 'px'); cache = new Map(); gen++;
  };

  /* ── 한 장을 화면 크기에 맞춰 나누기 ── */
  const vertical = n => own(n) === 'h' && n < 22 && !state.easy && H >= 340;
  const cjk = t => t.replace(/“/g, '「').replace(/”/g, '」').replace(/‘/g, '『').replace(/’/g, '』').replace(/\.(?=\s|」|』|$)/g, '。').replace(/,/g, '、').replace(/\?/g, '？').replace(/!/g, '！');
  const paneBase = (n, first) => {
    const o = own(n), m = mix(n), p = pal(n), v = vertical(n), pane = el('div', `pane ${o}${o === 'h' && m < .4 ? ' scroll' : ''}`), st = pane.style;
    for (const k in p) st.setProperty('--' + k, p[k]);
    st.setProperty('--m', m); st.setProperty('--lh', LH + 'px');
    st.setProperty('--hf', o === 'h' ? 1 - m * .25 : m * .75); st.setProperty('--gf', o === 'y' ? .075 - m * .035 : m * .04);
    const inH = H - (o === 'h' && m < .4 ? 32 : 0), hh = Math.round(inH * (wide ? .17 : .115)); st.setProperty('--hh', hh + 'px');
    const hor = el('div', 'hor'); hor.append(ART.horizon(n, o, m, p, W, hh)); pane.append(hor);
    /* 그림과 글의 자리 */
    const px = wide ? 54 : Math.round(W * .075), top = wide ? 44 : 26, bot = Math.round(hh * (o === 'h' && m < .4 ? .62 : .96)), side = m >= .5 && first ? LH * 1.9 : 0;
    let box = { x: px, y: top, w: W - px * 2, h: inH - top - bot };
    if (first) {
      const art = el('div', 'art'); let a;
      if (wide || W > H * 1.3) { const aw = Math.round(W * .45); a = { x: px - 26, y: top - 8, w: aw, h: Math.round(Math.min(inH - top - bot + 10, aw * .98)) }; box.x = a.x + aw + 34; box.w = W - box.x - px; }
      else { const ah = Math.round(Math.min(inH * .32, W * .66)); a = { x: 8, y: top - 14, w: W - 16, h: ah }; box.y += ah + 6; box.h -= ah + 6; }
      Object.assign(art.style, { left: a.x + 'px', top: a.y + 'px', width: a.w + 'px', height: a.h + 'px' }); art.append(ART.scene(n)); pane.append(art);
      if (side) { const h2 = el('h2', 'side ttl f-' + (n + 1 === 23 ? 'y' : n + 1 === 24 ? 'h' : o), S.pages[n][1]); Object.assign(h2.style, { right: px * .7 + 'px', top: box.y + 'px', lineHeight: LH * 1.5 + 'px' }); pane.append(h2); box.w -= side - px * .2; }
    }
    if (v) { const c = Math.max(2, Math.floor(box.w / LH)); box.x += box.w - c * LH; box.w = c * LH; } else box.h = Math.floor(box.h / LH) * LH;
    const txt = el('div', `txt f-${o}${v ? ' vert' : ''}`); Object.assign(txt.style, { left: box.x + 'px', top: box.y + 'px', width: box.w + 'px', height: box.h + 'px' }); pane.append(txt);
    pane.append(el('span', 'no f-' + o, String(n + 1)));
    return { pane, txt, box, v, first, side: !!side };
  };
  const layout = n => {
    if (cache.has(n)) return cache.get(n);
    const [kick, title, body] = S.pages[n], paras = body.split('\n\n'), o = own(n), m = mix(n), k = n + 1, re = k === 21 ? /(종의 마지막 떨림이 발바닥에서 끊겼다)/ : words(m), v = vertical(n), panes = [];
    const lab = el('div', 'frame'); lab.style.cssText = 'position:absolute;visibility:hidden'; stage.append(lab);
    let c;
    const fresh = () => { c = paneBase(n, !panes.length); lab.replaceChildren(c.pane); panes.push(c.pane); };
    const fits = () => { const e = c.txt.lastElementChild; return !e || (v ? e.offsetLeft >= -3 : e.offsetTop + e.offsetHeight <= c.box.h + 3); };
    const put = e => { c.txt.append(e); if (!fits() && c.txt.children.length > 1) { e.remove(); fresh(); c.txt.append(e); } };
    const fill = (p, s) => { /* 스며든 말만 상대의 글씨로 */
      p.replaceChildren(); if (!re || p.classList.length) { p.append(s); return; }
      s.split(re).forEach((x, i) => { if (!x) return; if (i % 2) p.append(el('span', 'o', x)); else p.append(x); });
    };
    const write = (t, cls = '') => {
      let ws = (v ? cjk(t) : t).split(' ');
      while (ws.length) {
        const p = el('p', cls); c.txt.append(p); fill(p, ws.join(' ')); if (fits()) return;
        let lo = 0, hi = ws.length - 1;
        while (lo < hi) { const q = (lo + hi + 1) >> 1; fill(p, ws.slice(0, q).join(' ')); fits() ? lo = q : hi = q - 1; }
        if (!lo) { if (c.txt.children.length === 1) return; p.remove(); fresh(); continue; }
        fill(p, ws.slice(0, lo).join(' ')); ws = ws.slice(lo); fresh();
      }
    };
    fresh();
    c.txt.append(el('p', 'kick', kick));
    if (!c.side) c.txt.append(el('h2', 'ttl', title));
    c.txt.append(el('p', 'kick', paras[0]));
    paras.slice(1).forEach(t => {
      if (c.txt.children.length) c.txt.append(el('div', 'gap'));
      if (t === '‘이번에는 제대로 하자.’') return write(t, 'thought by-' + (k === 23 ? 'y' : k === 24 ? 'h' : o)); /* 같은 생각. 21·22장은 자기 글씨, 23·24장은 상대의 글씨로 */
      if (k === 22 && t.startsWith('종의 마지막')) return write(t, 'same');
      if (k === 25 && t === '세 번째 종이 울렸다.') return write(t, 'toll');
      if (t === '— 끝 —') { const f = el('div', 'fin'); f.append(el('p', 'kick', '끝')); const b = el('button', '', '처음부터 다시'); b.dataset.a = 'first'; f.append(b); return put(f); }
      write(t);
    });
    lab.remove(); cache.set(n, panes); return panes;
  };
  const pane = (n, sub) => layout(n)[sub];

  const step = d => {
    let { n, sub } = state; sub += d;
    if (sub < 0) { if (!n) return null; n--; sub = layout(n).length - 1; } else if (sub >= layout(n).length) { if (n === N - 1) return null; n++; sub = 0; }
    return { n, sub };
  };
  const paint = n => { const p = pal(n); dlg.style.setProperty('--env', p.env); dlg.style.setProperty('--envfg', p.envfg); const m = mix(n); dlg.style.setProperty('--eh', own(n) === 'h' && n < 22 ? .8 * (1 - m) : 0); dlg.style.setProperty('--ey', own(n) === 'y' && n < 23 ? .9 * (1 - m) : 0); };
  const clean = p => { p.style.transform = p.style.opacity = p.style.clipPath = p.style.zIndex = ''; p.style.maskImage = p.style.webkitMaskImage = ''; p.inert = false; };
  const show = () => {
    stage.querySelectorAll('.ring').forEach(x => x.remove()); dlg.scrollTop = 0;
    const p = pane(state.n, state.sub); clean(p); frame.replaceChildren(p); paint(state.n);
    const c = layout(state.n).length;
    bMid.textContent = `${state.n + 1} / ${N}장${c > 1 ? `, ${state.sub + 1}/${c}쪽` : ''}  ▾`; bMid.setAttribute('aria-label', `${S.pages[state.n][0]}, ${S.pages[state.n][1]}. 차례 열기`);
    bPrev.disabled = !step(-1); bNext.textContent = step(1) ? '다음' : '덮기'; bEasy.textContent = state.easy ? '원래 글씨로 보기' : '읽기 쉬운 글씨로 보기';
    if (state.n === 24 && !calm.matches && p.querySelector('.toll')) [0, .5, 1].forEach(d => { const r = el('i', 'ring'); r.style.animationDelay = d + .2 + 's'; r.setAttribute('aria-hidden', 'true'); r.style.setProperty('--seal', '#a8321f'); r.addEventListener('animationend', () => r.remove()); stage.append(r); });
    [1, 2, -1].forEach(d => { if (state.n + d >= 0 && state.n + d < N) ART.load(state.n + d); });
    save();
  };

  /* ── 넘기기: 족자 말기 / 장면 밀기 / 먹과 잉크 번지기 ── */
  let flip = null;
  const start = dir => {
    const to = step(dir); if (!to || flip) return null;
    const from = { n: state.n, sub: state.sub }, a = dir > 0 ? from : to, b = dir > 0 ? to : from, A = pane(a.n, a.sub), B = pane(b.n, b.sub);
    const kind = Math.max(mix(a.n), mix(b.n)) >= .3 ? 'ink' : own(a.n) === 'h' ? 'roll' : 'deep', extra = [];
    A.inert = B.inert = true; clean(A); clean(B); A.inert = B.inert = true;
    if (kind === 'roll') { const r = el('div', 'roll'); extra.push(r); frame.replaceChildren(B, A, r); }
    else if (kind === 'deep') { const g = [0, 1, 2, 3].map(() => el('div', 'ghost')); g.forEach(x => x.style.setProperty('--beam', pal(a.n).beam)); extra.push(...g); frame.replaceChildren(...g, A, B); }
    else { frame.replaceChildren(A, B); }
    const r = Math.random; /* 잉크가 떨어진 자리들 */
    const drops = [[.5, .42, 0, 1], [.2 + r() * .15, .2 + r() * .15, .1, .8], [.7 + r() * .15, .22 + r() * .2, .16, .8], [.24, .74 + r() * .1, .2, .85], [.78, .78, .13, .9], [.5, .95, .28, .8]];
    flip = { dir, to, A, B, kind, extra, drops, long: kind === 'ink' && a.n !== b.n && a.n >= 20 && a.n <= 24 };
    draw(dir > 0 ? 0 : 1); return flip;
  };
  const draw = p => {
    const f = flip, { A, B, kind, extra } = f; f.p = p;
    if (kind === 'roll') {
      const d = 14 + 34 * Math.sqrt(p), y = (H + 10) * (1 - p) - d * p;
      A.style.clipPath = `inset(-20px -20px ${Math.max(0, H - y - d / 2)}px -20px)`; Object.assign(extra[0].style, { height: d + 'px', top: y + 'px', opacity: p < .02 || p > .985 ? 0 : 1 });
    } else if (kind === 'deep') {
      A.style.transform = `translate3d(${-p * 34}%,0,${-p * 620}px) rotateY(${p * 42}deg)`; A.style.opacity = Math.max(0, 1 - p * 1.25);
      const q = 1 - p; B.style.transform = `translate3d(${q * 46}%,0,${q * 160}px) rotateY(${-q * 46}deg)`; B.style.opacity = Math.min(1, p * 1.7);
      const w = Math.sin(Math.PI * p); extra.forEach((g, i) => { const t = p - .16 * (i + 1) + .3; g.style.transform = `translate3d(${-t * 40 + 8}%,0,${-t * 620 - 40 * i}px) rotateY(${t * 42}deg)`; g.style.opacity = w * (.75 - i * .15); });
    } else {
      const R = Math.hypot(W, H) * .95, m = f.drops.map(([x, y, late, s]) => { const t = Math.max(0, (p - late) / (1 - late)), q = R * s * t ** 1.35; return `radial-gradient(circle at ${x * 100}% ${y * 100}%,#000 ${(q * .72).toFixed(1)}px,#0009 ${(q * .84).toFixed(1)}px,transparent ${(q + .1).toFixed(1)}px)`; }).join(',');
      B.style.maskImage = B.style.webkitMaskImage = p >= 1 ? 'none' : m;
    }
  };
  const land = ok => { const f = flip; flip = null; clean(f.A); clean(f.B); if (ok) Object.assign(state, f.to); show(); };
  const settle = ok => new Promise(res => {
    const f = flip, a = f.p, z = (f.dir > 0) === ok ? 1 : 0, ms = Math.max(140, (f.long ? 1900 : f.kind === 'ink' ? 1050 : 760) * Math.abs(z - a)), t0 = performance.now(), my = gen;
    paint(ok ? f.to.n : state.n);
    const tick = t => {
      if (flip !== f) return res(); if (my !== gen) { land(ok); return res(); }
      const k = Math.min(1, Math.max(0, (t - t0) / ms)), e = f.kind === 'ink' ? k : k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
      draw(a + (z - a) * e); k < 1 ? requestAnimationFrame(tick) : (land(ok), res());
    }; requestAnimationFrame(tick);
  });
  const turn = d => {
    if (flip) return; const to = step(d);
    if (!to) { if (d > 0) dlg.close(); return; }
    if (calm.matches) { Object.assign(state, to); show(); return; }
    start(d); settle(true);
  };

  /* ── 차례 ── */
  const PART = { 기: '기', 승: '승', 전: '전', 결: '결' };
  const openToc = () => {
    if (flip) return; const box = el('div'), hd = el('header'), x = el('button', '', '닫기'); x.dataset.a = 'untoc'; hd.append(el('h2', '', '차례'), x); box.append(hd);
    let part = '', ol;
    S.pages.forEach(([k, t], i) => {
      const q = k.split(' · ')[1]; if (q !== part) { part = q; box.append(el('h3', '', PART[q] || q)); ol = el('ol'); box.append(ol); }
      const li = el('li'), b = el('button'); b.dataset.a = 'go'; b.dataset.n = i; b.append(el('small', '', i + 1), el('span', own(i), t)); if (i === state.n) b.setAttribute('aria-current', 'page'); li.append(b); ol.append(li);
    });
    toc.replaceChildren(box); toc.hidden = false; const cur = box.querySelector('[aria-current]'); cur.focus(); cur.scrollIntoView({ block: 'center' });
  };
  const shut = () => { toc.hidden = true; bMid.focus(); };

  let moved = false, drag = null;
  dlg.addEventListener('click', e => {
    if (moved) { moved = false; e.preventDefault(); return; }
    if (e.target === toc) return shut();
    const b = e.target.closest('[data-a]');
    if (!b) { if (!e.target.closest('.frame') || flip) return; const r = frame.getBoundingClientRect(), x = (e.clientX - r.left) / r.width; if (x > .72) turn(1); else if (x < .28) turn(-1); return; }
    if (flip) return;
    ({ close: () => dlg.close(), prev: () => turn(-1), next: () => turn(1), toc: openToc, untoc: shut,
      go: () => { state.n = +b.dataset.n; state.sub = 0; toc.hidden = true; show(); bNext.focus(); }, first: () => { state.n = state.sub = 0; show(); bNext.focus(); },
      easy: () => { state.easy = !state.easy; dlg.classList.toggle('easy', state.easy); cache = new Map(); state.sub = 0; show(); } })[b.dataset.a]?.();
  });
  dlg.addEventListener('keydown', e => {
    if (!toc.hidden) { if (e.key === 'Escape') { e.preventDefault(); shut(); } return; }
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); turn(1); } if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); turn(-1); }
  });
  stage.addEventListener('pointerdown', e => { moved = false; if (flip || !e.isPrimary || e.button) return; drag = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId }; });
  dlg.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.on) {
      /* 족자는 위로 밀어 말아 올릴 수도 있다 */
      const up = own(state.n) === 'h' && mix(state.n) < .3 && Math.abs(dy) > Math.abs(dx);
      if (Math.max(Math.abs(dx), up ? Math.abs(dy) : 0) < 10 || (!up && Math.abs(dx) < Math.abs(dy))) return;
      moved = true; drag.on = true; drag.up = up; const d = (up ? dy : dx) < 0 ? 1 : -1;
      if (calm.matches) { drag = null; turn(d); return; } if (!start(d)) { drag = null; return; } try { stage.setPointerCapture(e.pointerId); } catch {}
    }
    if (!flip) { drag = null; return; }
    const v = drag.up ? dy / H : dx / W; drag.k = Math.min(1, Math.max(0, flip.dir > 0 ? -v : v) * 1.05); draw(flip.dir > 0 ? drag.k : 1 - drag.k);
  });
  const drop = e => {
    if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; if (!d.on || !flip) return;
    const v = Math.abs(d.up ? e.clientY - d.y : e.clientX - d.x) / Math.max(1, e.timeStamp - d.t); settle(e.type === 'pointerup' && ((d.k || 0) > .28 || v > .45)); setTimeout(() => { moved = false; }, 60);
  };
  dlg.addEventListener('pointerup', drop); dlg.addEventListener('pointercancel', drop);

  let opener, over = '', rz;
  dlg.addEventListener('close', () => { if (flip) { clean(flip.A); clean(flip.B); flip = null; } stage.querySelectorAll('.ring').forEach(r => r.remove()); toc.hidden = true; document.body.style.overflow = over; opener?.focus({ preventScroll: true }); });
  addEventListener('resize', () => { if (!dlg.open) return; clearTimeout(rz); rz = setTimeout(() => { if (!dlg.open || drag) return; if (flip) land(false); const k = state.sub / layout(state.n).length; measure(); state.sub = Math.floor(k * layout(state.n).length); show(); }, 150); });
  S.open = async b => {
    if (dlg.open) return; opener = b; load(); dlg.classList.toggle('easy', state.easy);
    try { await Promise.race([Promise.all(['Song', 'Brush', 'Orbit'].flatMap(f => [document.fonts.load(`20px "OS ${f}"`, '가'), document.fonts.load(`20px "OS ${f}"`, 'a.')])), new Promise(r => setTimeout(r, 5000))]); } catch {}
    over = document.body.style.overflow; document.body.style.overflow = 'hidden'; dlg.showModal(); measure(); show(); bNext.focus({ preventScroll: true });
  };
})();
