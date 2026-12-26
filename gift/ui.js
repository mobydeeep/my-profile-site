/* 뜯지 않은 선물 · 읽는 화면
   그림책을 뒤에서 앞으로 넘긴다. 책장은 왼쪽에서 오른쪽으로 넘어가고, 세 사람의 나이는 점점 줄어든다. */
(() => {
  const S = window.GIFT, ART = window.GIFT_ART, P = S.pages, N = P.length, KEY = 'mobydeeep.gift.v1';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; if (t === 'button') n.type = 'button'; return n; };
  const COL = ['#d8402f', '#eeb02a', '#2f70b8'], WHO = ['나', '선우', '민재'];
  const SPOT = ['gifts', 'gifts', 'gifts', 'scope', 'gam', 'truck', 'scope', 'scope', 'pencils', 'truck', 'truck', 'soup', 'soup', 'slipper', 'pencils', 'gifts', 'gam', null, null, null];

  const st = { n: 0, sub: 0, max: 0, easy: false, cover: true };
  const load = () => { try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); st.n = o.n >= 0 && o.n < N ? o.n | 0 : 0; st.max = Math.max(st.n, o.max | 0); st.easy = !!o.easy; } catch {} st.sub = 0; st.cover = true; };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ n: st.n, max: st.max, easy: st.easy })); } catch {} };

  const dlg = el('dialog'); dlg.id = 'gf'; dlg.setAttribute('aria-label', '뜯지 않은 선물');
  dlg.innerHTML = `<i class="gap" aria-hidden="true"></i><i class="led" aria-hidden="true"></i><i class="flood" aria-hidden="true"></i>
    <div class="bar"><button type="button" data-a="easy"></button><button type="button" data-a="close">닫기</button></div>
    <div class="stage"><div class="book"><i class="board"></i><i class="edge l"></i><i class="edge r"></i><div class="spread"></div></div></div>
    <div class="bar bottom"><button type="button" data-a="prev">이전</button><button type="button" class="mid" data-a="toc"></button><button type="button" data-a="next">다음</button></div><div class="toc" hidden></div>`;
  document.body.append(dlg);
  const $ = q => dlg.querySelector(q), stage = $('.stage'), book = $('.book'), spread = $('.spread'), toc = $('.toc');
  const bPrev = $('[data-a=prev]'), bNext = $('[data-a=next]'), bMid = $('[data-a=toc]'), bEasy = $('[data-a=easy]');
  dlg.style.setProperty('--grain', `url(${ART.paper()})`);

  let W, H, LH, wide, cache = new Map(), gen = 0;
  const measure = () => {
    const w = stage.clientWidth, h = stage.clientHeight; wide = w >= 760 && w > h * 1.15;
    H = Math.floor(Math.min(h - (wide ? 34 : 18), wide ? 900 : 920)); W = Math.floor(wide ? Math.min((w - 76) / 2, H * .92, 800) : Math.min(w - 26, 600));
    LH = wide ? (H < 420 ? 26 : H < 620 ? 28 : H < 800 ? 31 : 36) : W < 330 ? 28 : 30;
    for (const [k, v] of [['w', W], ['h', H], ['lh', LH]]) dlg.style.setProperty('--' + k, v + 'px');
    dlg.classList.toggle('wide', wide); cache = new Map(); gen++;
  };

  /* ── 나이와 초 ── */
  const lit = (n, last) => n === 17 ? [] : [n < 18, n < 13 || (n === 13 && !last), n < 10 || (n === 10 && !last)];
  const candles = (n, frac, last) => {
    const a = P[n].a, box = el('div', 'ages'); if (!a) return box;
    const f = lit(n, last), up = a === 'up', plus = Math.round(1 + frac * 27);
    [0, 1, 2].forEach(i => {
      const c = el('span', 'age'), who = n === 0 && i ? ['', '큰아이', '작은아이'][i] : up && !i ? '윤지' : WHO[i], num = n === 0 && i ? '' : up ? [12, 9, 6][i] + plus : a[i];
      c.innerHTML = up ? '' : ART.candle(COL[i]); c.classList.toggle('on', !!f[i] && !up); c.append(el('b', '', who), num === '' ? '' : el('em', '', num)); c.style.setProperty('--c', COL[i]); box.append(c);
    }); return box;
  };

  /* ── 한 막을 종이에 나누기 ── */
  const sheet = (n, cls) => { const p = el('div', `pg ${cls || ''}${n === 18 ? ' news' : n > 18 ? ' after' : ''}`); p.append(el('i', 'shade')); return p; };
  const head = n => { const h = el('header'); h.append(el('small', '', `${n + 1}막`), el('h2', '', P[n].t)); if (P[n].w) h.append(el('p', '', P[n].w)); return h; };
  const flow = (n, lh) => {
    const X = P[n], pages = [], lab = el('div', 'lab'); stage.append(lab); let txt, room;
    const fresh = first => {
      const p = sheet(n, 'text'); lab.replaceChildren(p); txt = el('div', 'txt'); txt.style.setProperty('--lh', lh + 'px');
      if (first && !wide) { const a = el('div', 'art'); a.append(ART.img(n)); const h = head(n), g = candles(n, 0, false); p.classList.add('one'); p.append(h, a, g, txt); }
      else { if (!wide && X.a) p.classList.add('has'); p.append(txt); }
      pages.push(p); room = txt.clientHeight;
    };
    const fits = () => { const e = txt.lastElementChild; return !e || e.offsetTop + e.offsetHeight <= room + 2; };
    fresh(true);
    let kind = '';
    X.p.forEach(raw => {
      const fr = raw[0] === '~', k = n >= 18 ? 'after' : fr ? 'fr' : 'st', t = fr ? raw.slice(1) : raw;
      if (txt.children.length && kind && kind !== k) txt.append(el('div', 'turn'));
      kind = k; let ws = t.split(' '), cont = false;
      while (ws.length) {
        const p = el('p', k + (cont ? ' cont' : '')); txt.append(p); p.textContent = ws.join(' '); if (fits()) return;
        let lo = 0, hi = ws.length - 1; while (lo < hi) { const q = (lo + hi + 1) >> 1; p.textContent = ws.slice(0, q).join(' '); fits() ? lo = q : hi = q - 1; }
        if (lo < 3) { p.remove(); const t2 = txt.lastElementChild; if (t2?.classList.contains('turn')) t2.remove(); if (!txt.children.length) { txt.append(p); p.textContent = ws.join(' '); return; } fresh(); continue; }
        p.textContent = ws.slice(0, lo).join(' '); ws = ws.slice(lo); cont = true; fresh();
      }
    });
    const e = txt.lastElementChild, free = room - (e ? e.offsetTop + e.offsetHeight : 0); lab.remove(); return { pages, free };
  };
  const layout = n => {
    if (cache.has(n)) return cache.get(n);
    /* 몇 줄 때문에 한 장이 더 생기면 글줄을 조금 좁혀 한 장을 아낀다 */
    const size = f => wide ? Math.ceil((f.pages.length + 1) / 2) : f.pages.length; let best = flow(n, LH);
    if (size(best) > 1) for (const k of [.95, .9, .87]) { const f = flow(n, Math.round(LH * k)); if (size(f) < size(best)) { best = f; break; } }
    const { pages, free } = best;
    if (!wide && pages.length > 1 && SPOT[n] && free > H * .3) { const b = el('div', 'spot low'); b.style.height = Math.min(free - 30, H * .34) + 'px'; b.append(ART.img('s-' + SPOT[n])); pages.at(-1).append(b); }
    if (n === N - 1) pages.push(ending());
    /* 넓은 화면은 두 쪽씩, 좁은 화면은 한 쪽씩 */
    let views;
    if (wide) {
      const a = sheet(n, 'left'); const box = el('div', 'art'); box.append(ART.img(n)); a.append(head(n), box);
      const all = [a, ...pages];
      if (all.length % 2) { const s = sheet(n, 'blank'); if (SPOT[n]) { const b = el('div', 'spot'); b.append(ART.img('s-' + SPOT[n])); s.append(b); } n === N - 1 ? all.splice(all.length - 1, 0, s) : all.push(s); }
      views = []; for (let i = 0; i < all.length; i += 2) { all[i].classList.add('L'); all[i + 1].classList.add('R'); views.push([all[i], all[i + 1]]); }
      a.append(candles(n, 0, false));
    } else views = pages.map(p => [p]);
    if (P[n].a) views.forEach((v, i) => { const old = v[0].querySelector('.ages'); const g = candles(n, views.length > 1 ? i / (views.length - 1) : 1, views.length > 1 && i === views.length - 1); if (old) old.replaceWith(g); else { g.classList.add('mini'); v[0].append(g); v[0].classList.add('has'); } });
    cache.set(n, views); return views;
  };
  const ending = () => {
    const p = sheet(N - 1, 'end'), box = el('div', 'boxes'); box.append(ART.img('s-gifts'));
    [['윤지', 13], ['선우', 45], ['민재', 72]].forEach(([w, x], i) => { const b = el('button', 'tag', w); b.dataset.a = 'box'; b.style.left = x + '%'; b.style.setProperty('--c', COL[i]); b.setAttribute('aria-label', `${w}의 선물 상자`); box.append(b); });
    const say = el('p', 'say', '끝'); say.setAttribute('aria-live', 'polite'); const again = el('button', 'again', '처음부터 다시'); again.dataset.a = 'first'; p.append(box, say, again); return p;
  };

  /* ── 보여 주기 ── */
  const step = d => { let { n, sub } = st; sub += d; if (sub < 0) { if (!n) return null; n--; sub = layout(n).length - 1; } else if (sub >= layout(n).length) { if (n === N - 1) return null; n++; sub = 0; } return { n, sub }; };
  const mood = n => {
    dlg.style.setProperty('--gap', n >= 18 ? 0 : Math.max(.06, 1 - n * .056)); dlg.style.setProperty('--beat', (3.4 - n * .125).toFixed(2) + 's');
    dlg.classList.toggle('quiet', n >= 17); dlg.classList.toggle('open', n >= 18); const q = n / (N - 1); dlg.style.setProperty('--el', (3 + 9 * (1 - q)).toFixed(1) + 'px'); dlg.style.setProperty('--er', (3 + 9 * q).toFixed(1) + 'px');
  };
  const reset = p => { p.style.cssText = ''; p.inert = false; };
  const show = () => {
    if (st.cover) return cover();
    const v = layout(st.n)[st.sub]; v.forEach(reset); spread.replaceChildren(...v); book.className = 'book'; mood(st.n); st.max = Math.max(st.max, st.n);
    const c = layout(st.n).length; bMid.textContent = `${st.n + 1} / ${N}막${c > 1 ? `, ${st.sub + 1}/${c}쪽` : ''}  ▾`; bMid.setAttribute('aria-label', `${st.n + 1}막, ${P[st.n].t}. 차례 열기`);
    bPrev.disabled = false; bMid.disabled = false; bNext.textContent = step(1) ? '다음' : '덮기'; bEasy.textContent = st.easy ? '원래 글씨로 보기' : '읽기 쉬운 글씨로 보기';
    [1, 2, -1].forEach(d => { if (P[st.n + d]) ART.load(st.n + d); }); save();
  };
  const cover = () => {
    mood(st.n); book.className = 'book shut'; const c = el('div', 'cover'), a = el('div', 'cart'); a.append(ART.img('cover'));
    const h = el('div', 'ctitle'); h.append(el('h2', '', '뜯지 않은 선물'), el('p', '', '글 · 그림  윤지'));
    const bow = el('div', 'rib'); bow.innerHTML = '<i class="v"></i><i class="h"></i><svg viewBox="0 0 160 110" aria-hidden="true"><path d="M80 58C52 20 12 8 10 34c-2 26 44 30 70 24zM80 58c28-38 68-50 70-24 2 26-44 30-70 24z" fill="#eeb04a" stroke="#7a4a12" stroke-width="2.500"/><path d="M76 60 50 104l16-6 12-34zM84 60l26 44-16-6-12-34z" fill="#dc9a30" stroke="#7a4a12" stroke-width="2.500"/><rect x="69" y="46" width="22" height="22" rx="6" fill="#f5c26a" stroke="#7a4a12" stroke-width="2.500"/></svg>';
    const go = el('button', 'go', st.n ? `이어서 펼치기 (${st.n + 1}막)` : '리본 풀기'); go.dataset.a = 'untie'; c.append(a, h, bow, go);
    if (st.n) { const f = el('button', 'go sub', '처음부터 펼치기'); f.dataset.a = 'untie0'; c.append(f); }
    spread.replaceChildren(c); bMid.textContent = '뒤에서 앞으로 넘기는 그림책'; bMid.disabled = true; bPrev.disabled = true; bNext.textContent = '펼치기'; bEasy.textContent = st.easy ? '원래 글씨로 보기' : '읽기 쉬운 글씨로 보기'; ART.load(st.n); ART.load(0);
  };
  let busy = false;
  const untie = fresh => {
    if (busy) return; if (fresh) st.n = 0; st.sub = 0; const c = spread.querySelector('.cover'); if (!c || calm.matches) { st.cover = false; show(); bNext.focus({ preventScroll: true }); return; }
    busy = true; c.classList.add('untie');
    setTimeout(() => { const v = layout(st.n)[0]; v.forEach(reset); book.className = 'book opening'; spread.replaceChildren(...v, c); c.classList.add('swing'); }, 720);
    setTimeout(() => { busy = false; st.cover = false; show(); bNext.focus({ preventScroll: true }); }, 1750);
  };

  /* ── 거꾸로 넘기기: 왼쪽 장이 오른쪽으로 넘어간다 ── */
  let flip = null;
  const start = dir => {
    const to = step(dir); if (!to || flip) return null;
    const a = dir > 0 ? st : to, b = dir > 0 ? to : st, A = layout(a.n)[a.sub], B = layout(b.n)[b.sub]; [...A, ...B].forEach(p => { reset(p); p.inert = true; });
    if (wide) { const leaf = el('div', 'leaf'), f = el('div', 'face'), k = el('div', 'face back'); f.append(A[0]); k.append(B[1]); leaf.append(f, k); spread.replaceChildren(B[0], A[1], leaf); flip = { dir, to, leaf }; }
    else { spread.replaceChildren(A[0], B[0]); flip = { dir, to, A: A[0], B: B[0] }; }
    draw(dir > 0 ? 0 : 1); return flip;
  };
  const draw = p => {
    const f = flip; f.p = p; const w = Math.sin(Math.PI * p);
    if (f.leaf) { f.leaf.style.transform = `rotateY(${(180 * p).toFixed(2)}deg) skewY(${(-1.6 * w).toFixed(2)}deg)`; f.leaf.style.setProperty('--s', (w * .5).toFixed(3)); spread.style.setProperty('--cast', (w * .4).toFixed(3)); }
    else { f.B.style.transform = `rotateY(${(-104 * (1 - p)).toFixed(2)}deg)`; f.B.style.zIndex = 2; f.B.style.setProperty('--s', ((1 - p) * .6).toFixed(3)); f.A.style.setProperty('--s', (p * .35).toFixed(3)); }
  };
  const land = ok => { const f = flip; flip = null; spread.style.removeProperty('--cast'); if (ok) Object.assign(st, f.to); show(); };
  const settle = ok => new Promise(res => {
    const f = flip, a = f.p, z = (f.dir > 0) === ok ? 1 : 0, slow = f.dir > 0 && f.to.n === 18 && st.n === 17, ms = Math.max(150, (slow ? 2200 : wide ? 900 : 640) * Math.abs(z - a)), t0 = performance.now(), my = gen; if (ok) mood(f.to.n);
    const tick = t => { if (flip !== f) return res(); if (my !== gen) { land(ok); return res(); } const k = Math.min(1, Math.max(0, (t - t0) / ms)), e = k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2; draw(a + (z - a) * e); k < 1 ? requestAnimationFrame(tick) : (land(ok), res()); }; requestAnimationFrame(tick);
  });
  const turn = d => {
    if (flip || busy) return; if (st.cover) { if (d > 0) untie(); return; }
    const to = step(d); if (!to) { if (d > 0) dlg.close(); else { st.cover = true; show(); } return; }
    if (calm.matches) { Object.assign(st, to); show(); return; } start(d); settle(true);
  };

  /* ── 차례: 아직 안 넘긴 장은 제목을 가려 둔다 ── */
  const openToc = () => {
    if (flip || st.cover) return; const box = el('div'), hd = el('header'), x = el('button', '', '닫기'); x.dataset.a = 'untoc'; hd.append(el('h2', '', '차례'), x); box.append(hd); let part = '', ol;
    P.forEach((p, i) => {
      const seen = i <= st.max; if (p.part !== part) { part = p.part; const h = el('h3', '', seen ? part : '…'); box.append(h); ol = el('ol'); box.append(ol); }
      const li = el('li'), b = el('button', seen ? '' : 'yet'); b.dataset.a = 'go'; b.dataset.n = i; b.append(el('small', '', i + 1), el('span', '', seen ? p.t : '아직 뜯지 않은 장')); if (i === st.n) b.setAttribute('aria-current', 'page'); li.append(b); ol.append(li);
    });
    toc.replaceChildren(box); toc.hidden = false; const cur = box.querySelector('[aria-current]'); cur.focus(); cur.scrollIntoView({ block: 'center' });
  };
  const shut = () => { toc.hidden = true; bMid.focus(); };

  let moved = false, drag = null, said = 0;
  dlg.addEventListener('click', e => {
    if (moved) { moved = false; e.preventDefault(); return; } if (e.target === toc) return shut();
    const b = e.target.closest('[data-a]'); if (!b) { if (st.cover && e.target.closest('.cover')) return untie(); if (e.target.closest('.spread') && !flip && !getSelection()?.toString()) turn(1); return; }
    if (flip || busy) return;
    ({ close: () => dlg.close(), prev: () => turn(-1), next: () => turn(1), toc: openToc, untoc: shut, untie: () => untie(), untie0: () => untie(true),
      go: () => { st.n = +b.dataset.n; st.sub = 0; toc.hidden = true; show(); bNext.focus(); }, first: () => { st.n = st.sub = 0; st.cover = true; show(); bNext.focus(); },
      box: () => { const s = b.closest('.end').querySelector('.say'); s.textContent = ['아직.', '다 모이면.', '아이들이 뜯어야지.'][said++ % 3]; b.classList.remove('nudge'); void b.offsetWidth; b.classList.add('nudge'); },
      easy: () => { st.easy = !st.easy; dlg.classList.toggle('easy', st.easy); const k = st.sub / layout(st.n).length; cache = new Map(); st.sub = Math.floor(k * layout(st.n).length); save(); show(); } })[b.dataset.a]?.();
  });
  dlg.addEventListener('keydown', e => {
    if (!toc.hidden) { if (e.key === 'Escape') { e.preventDefault(); shut(); } return; }
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); turn(1); } if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); turn(-1); }
  });
  /* 손가락으로는 종이를 따라 오른쪽으로 민다. 버릇대로 왼쪽으로 밀어도 다음 장이다 */
  stage.addEventListener('pointerdown', e => { moved = false; if (flip || busy || st.cover || !e.isPrimary || e.button) return; drag = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId }; });
  dlg.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.on) { if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy)) return; moved = true; drag.on = true; drag.left = dx < 0; if (calm.matches) { drag = null; turn(1); return; } if (!start(1)) { drag = null; return; } try { stage.setPointerCapture(e.pointerId); } catch {} }
    if (!flip) { drag = null; return; } drag.k = Math.min(1, Math.max(0, (drag.left ? -dx : dx) / (wide ? W * 1.7 : W * .95))); draw(drag.k);
  });
  const drop = e => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; if (!d.on || !flip) return; const v = Math.abs(e.clientX - d.x) / Math.max(1, e.timeStamp - d.t); settle(e.type === 'pointerup' && ((d.k || 0) > .26 || v > .45)); setTimeout(() => { moved = false; }, 60); };
  dlg.addEventListener('pointerup', drop); dlg.addEventListener('pointercancel', drop);

  let opener, over = '', rz;
  dlg.addEventListener('close', () => { flip = null; busy = false; toc.hidden = true; document.body.style.overflow = over; opener?.focus({ preventScroll: true }); });
  addEventListener('resize', () => { if (!dlg.open) return; clearTimeout(rz); rz = setTimeout(() => { if (!dlg.open || drag || busy) return; if (flip) land(false); if (st.cover) { measure(); show(); return; } const k = st.sub / layout(st.n).length; measure(); st.sub = Math.floor(k * layout(st.n).length); show(); }, 150); });
  S.open = async b => {
    if (dlg.open) return; opener = b; load(); dlg.classList.toggle('easy', st.easy);
    try { await Promise.race([Promise.all(['Story', 'Title', 'Batang'].flatMap(f => [document.fonts.load(`20px "GF ${f}"`, '가'), document.fonts.load(`20px "GF ${f}"`, 'a.')])), new Promise(r => setTimeout(r, 5000))]); } catch {}
    over = document.body.style.overflow; document.body.style.overflow = 'hidden'; dlg.showModal(); measure(); show(); bNext.focus({ preventScroll: true });
  };
})();
