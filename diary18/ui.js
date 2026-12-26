/* 18분 이후 · 종이 일기장 화면
   글(story.js)을 실제 공책 크기에 맞춰 줄 단위로 나눠 쓰고, 종이를 휘어 넘긴다. */
(() => {
  const S = window.DIARY18, ART = window.DIARY18_ART, KEY = 'mobydeeep.diary18';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const el = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; if (tag === 'button') n.type = 'button'; return n; };
  const two = n => String(n).padStart(2, '0');

  /* 공책 순서: 엄마 표지, 1~20막, 미루 표지, 21~40막 */
  const ORDER = ['c0', ...Array.from({ length: 20 }, (_, i) => i), 'c1', ...Array.from({ length: 20 }, (_, i) => i + 20)];
  const state = { sec: 0, sub: 0, picks: {}, ends: [], plain: false };
  const load = () => {
    try {
      const v = JSON.parse(localStorage.getItem(KEY)) || {};
      state.picks = {};
      for (const k in S.keys) if (typeof v.picks?.[k] === 'string') state.picks[k] = v.picks[k];
      const reach = S.reach(state.picks);
      for (const k in state.picks) if (S.keys[k] > reach) delete state.picks[k];
      state.ends = Array.isArray(v.ends) ? v.ends.filter(e => typeof e === 'string') : [];
      state.plain = !!v.plain;
      const i = Number.isInteger(v.i) ? Math.min(v.i, reach) : 0;
      state.sec = v.v === 2 && v.sec === 0 || v.v !== 2 || i < 0 ? 0 : ORDER.indexOf(i);
      state.sub = 0;
    } catch { /* 저장 공간을 못 쓰면 처음부터 */ }
  };
  const actNow = () => { const o = ORDER[state.sec]; return o === 'c0' ? 0 : o === 'c1' ? 20 : o; };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ v: 2, sec: state.sec, i: actNow(), picks: state.picks, ends: state.ends, plain: state.plain })); } catch {} };

  /* ── 틀 ── */
  const dlg = el('dialog'); dlg.id = 'd18'; dlg.setAttribute('aria-label', '18분 이후, 일기장');
  dlg.innerHTML = `<div class="bar top"><button type="button" data-a="font"></button><button type="button" data-a="close">닫기</button></div>
    <div class="desk"><div class="book"><div class="slot l"></div><div class="slot r"></div><div class="cast"></div></div></div>
    <div class="bar bottom"><button type="button" data-a="prev">이전</button><button type="button" class="mid" data-a="toc" aria-haspopup="true"></button><button type="button" data-a="next">다음</button></div>
    <div class="toc" hidden></div>`;
  document.body.append(dlg);
  const $ = q => dlg.querySelector(q);
  const desk = $('.desk'), book = $('.book'), L = $('.slot.l'), R = $('.slot.r'), cast = $('.cast'), toc = $('.toc');
  const bPrev = $('[data-a=prev]'), bNext = $('[data-a=next]'), bMid = $('[data-a=toc]'), bFont = $('[data-a=font]');

  { /* 종이 결 */
    const c = document.createElement('canvas'); c.width = c.height = 140;
    const x = c.getContext('2d'), d = x.createImageData(140, 140);
    for (let i = 0; i < d.data.length; i += 4) { const v = 205 + Math.random() * 50; d.data[i] = v; d.data[i + 1] = v - 4; d.data[i + 2] = v - 14; d.data[i + 3] = 46; }
    x.putImageData(d, 0, 0); dlg.style.setProperty('--noise', `url(${c.toDataURL()})`);
  }

  let spread = false, cache = new Map(), gen = 0;
  const measure = () => {
    const w = desk.clientWidth, h = desk.clientHeight;
    spread = w >= 900 && h >= 480;
    let ph, pw;
    if (spread) { ph = Math.min(h - 24, 800); pw = Math.min(ph * .74, (w - 70) / 2, 580); }
    else { ph = Math.min(h - 10, 860); pw = Math.min(w - 20, 560); }
    const Lh = pw < 330 ? 31 : pw < 420 ? 33 : 35;
    pw = Math.floor(pw);
    const rows = Math.max(6, Math.floor((ph - Lh * 1.25 - 30) / Lh));
    const st = dlg.style;
    st.setProperty('--pw', pw + 'px'); st.setProperty('--ph', Math.floor(ph) + 'px'); st.setProperty('--n', spread ? 2 : 1);
    st.setProperty('--rows', rows); st.setProperty('--LH', Lh + 'px');
    st.setProperty('--pl', Math.round(pw * (pw < 420 ? .115 : .13)) + 'px'); st.setProperty('--pr', Math.round(pw * .07) + 'px');
    measure.pw = pw; measure.L = Lh; measure.rows = rows;
    cache = new Map(); gen++;
  };

  /* ── 한 막을 종이에 나눠 쓰기 ── */
  const shell = (writer, no) => {
    const pg = el('div', 'pg ' + writer), box = el('div', 'in');
    pg.style.setProperty('--L', measure.L + 'px'); pg.append(box);
    if (no) pg.append(el('span', 'no', no));
    return { pg, box };
  };
  const layout = n => {
    const id = n + '|' + state.plain + '|' + JSON.stringify(state.picks);
    if (cache.has(id)) return cache.get(id);
    const e = S.page(n, state.picks), H = measure.rows * measure.L, pages = [];
    const lab = el('div', 'slot r'); lab.style.cssText = 'visibility:hidden;pointer-events:none'; book.append(lab);
    let cur;
    const fresh = () => { cur = shell(e.writer, (n + 1) + '막'); lab.replaceChildren(cur.pg); pages.push(cur.pg); };
    const fits = () => { const k = cur.box.lastElementChild; return !k || k.offsetTop + k.offsetHeight <= H + 6; };
    const put = node => { cur.box.append(node); if (!fits() && cur.box.children.length > 1) { node.remove(); fresh(); cur.box.append(node); } };
    /* 글은 띄어쓰기에서 잘라 다음 장으로 넘긴다 */
    const write = (txt, cls = '', bold = 0) => {
      let words = txt.split(' '), first = true, used = 0;
      while (words.length) {
        const p = el('p', cls + (first ? '' : ' cont')); cur.box.append(p);
        const set = k => {
          const s = words.slice(0, k).join(' ') + (k < words.length ? ' ' : '');
          const b = Math.max(0, Math.min(s.length, bold - used));
          p.replaceChildren(); if (b) p.append(el('b', '', s.slice(0, b))); p.append(s.slice(b));
          return s.length;
        };
        let len = set(words.length);
        if (fits()) return;
        let lo = 0, hi = words.length - 1;
        while (lo < hi) { const m = (lo + hi + 1) >> 1; set(m); fits() ? lo = m : hi = m - 1; }
        if (lo === 0) { if (cur.box.children.length === 1) return; p.remove(); fresh(); continue; }
        len = set(lo); used += len; words = words.slice(lo); first = false; fresh();
      }
    };
    fresh();
    const [y, m, d] = e.date.slice(0, 10).split('.').map(Number), date = el('div', 'date');
    date.append(el('span', '', `${y}년 ${m}월 ${d}일 ${e.day}요일${e.date.length > 10 ? e.date.slice(10) : ''}`), el('span', '', '날씨: ' + e.weather));
    const ttl = el('h2', 'ttl'); ttl.append(el('span', '', e.heading));
    cur.box.append(date, el('span', 'where', e.place), ttl);

    let hand = '', drawn = false;
    e.body.split('\n\n').forEach((t, i) => {
      const mark = t.match(/^― (.+) ―$/);
      if (mark) { hand = mark[1] === '엄마의 글씨' ? 'hand-yuan' : 'hand-other'; const gap = el('div'); gap.style.height = measure.L + 'px'; put(gap); return; }
      write(t, hand);
      const last = cur.box.lastElementChild; /* 좁은 화면에서는 첫 쪽에 자리가 남으면 그림을 먼저 붙인다 */
      if (e.art && !drawn && (i === 1 || !spread && i === 0 && last && H - last.offsetTop - last.offsetHeight >= measure.L * 5)) {
        drawn = true;
        const a = el('div', 'art' + (n % 2 ? ' b' : '')); const im = ART.img(e.art, n > 19); if (ART.photo(e.art)) { const f = el('i'); f.append(im); a.append(f); } else a.append(im); put(a);
      }
    });
    const end = n === S.total - 1 ? S.ending(state.picks) : null;
    if (e.causes.length && !end) write(`(${e.causes.map(i => (i + 1) + '막').join(', ')}에 쓴 일 때문에 이렇게 됐다)`, 'flat why');
    let inkPage = -1;
    if (e.picked) {
      const at = pages.length - 1, lead = e.choice.ask + ' 나는 ';
      write(lead + e.picked.line + ' ' + e.picked.after, 'ink', (lead + e.picked.line).length);
      inkPage = pages.findIndex((p, i) => i >= at && p.querySelector('.ink'));
      const tools = el('div', 'tools'), later = S.laterPicks(n, state.picks), rub = el('button', 'rub', '지우고 다시 쓰기');
      rub.dataset.a = 'rub'; tools.append(rub); if (later) tools.append(el('span', '', `뒤에 고른 문장 ${later}개도 지워진다`));
      put(tools);
    } else if (e.choice) {
      const box = el('div', 'opts'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', '일기에 쓸 문장 고르기');
      box.append(el('p', 'ask', e.choice.ask + ' 나는'));
      e.choice.options.forEach(o => { const b = el('button', 'opt', o.label); b.dataset.a = 'pick'; b.dataset.v = o.value; box.append(b); });
      put(box);
      if (box.offsetHeight > H) { /* 낮은 화면: 선택지를 하나씩 나눠 놓는다 */
        const kids = [...box.children]; box.remove();
        kids.forEach(k => { const one = el('div', 'opts'); one.append(k); put(one); });
      }
    }
    if (end) {
      if (!state.ends.includes(end.id)) state.ends.push(end.id);
      fresh();
      const f = el('div', 'fin');
      f.append(el('p', '', `결말 ${end.no} / ${S.endings}`), el('p', 'big', end.name), el('p', '', end.hand), el('p', 'why', `지금까지 읽은 결말 ${state.ends.length}가지`));
      const b = el('button', 'again', '새 일기 쓰기'); b.dataset.a = 'new'; f.append(b);
      put(f); write('내가 고른 문장들', 'flat');
      S.recap(state.picks).forEach(t => write(t.replace(/^0/, '').replace(/ {2}/, ' '), 'flat why'));
    }
    lab.remove();
    const out = { pages, inkPage, open: !!e.choice && !e.picked, entry: e };
    cache.set(id, out); return out;
  };

  const cover = k => {
    const pg = el('div', 'pg cover ' + (k ? 'miru' : 'yuan')), lb = el('div', 'label');
    pg.append(lb);
    lb.append(el('h2', 't', k ? '두 번째 공책' : '18분 이후'), el('p', '', k ? '2070년 2월부터' : '2061년 3월부터'), el('p', '', k ? '한미루' : '한유안'));
    if (k) { const s = el('div', 'stick'); s.append(ART.img('sprout', true)); pg.append(s); } else pg.append(el('div', 'band'));
    const b = el('button', 'open', k ? '이어서 읽기' : '일기장 펴기'); b.dataset.a = 'next'; pg.append(b);
    return pg;
  };
  const board = () => { const { pg, box } = shell('yuan board'); [ '', '', '여기까지 내가 썼다.', '다음 공책은 미루 거.' ].forEach(t => { const p = el('p', '', t || '\u00a0'); box.append(p); }); return pg; };
  const blank = w => shell(w).pg;

  /* 지금 펼쳐진 두 쪽(또는 한 쪽) */
  const secPages = sec => { const o = ORDER[sec]; return o === 'c0' || o === 'c1' ? 1 : Math.ceil(layout(o).pages.length / (spread ? 2 : 1)); };
  const view = (sec, sub) => {
    const o = ORDER[sec];
    if (o === 'c0') return { l: null, r: cover(0) };
    if (o === 'c1') return { l: spread ? board() : null, r: cover(1) };
    const lay = layout(o), w = lay.entry.writer;
    if (!spread) return { l: null, r: lay.pages[sub] };
    return { l: lay.pages[sub * 2], r: lay.pages[sub * 2 + 1] || blank(w) };
  };
  const copy = n => n ? n.cloneNode(true) : null;

  const lastSec = () => { const r = S.reach(state.picks); return ORDER.indexOf(r); };
  const step = dir => {
    let { sec, sub } = state; sub += dir;
    if (sub < 0) { if (sec === 0) return null; sec--; sub = secPages(sec) - 1; }
    else if (sub >= secPages(sec)) { if (sec >= ORDER.length - 1) return null; if (sec >= lastSec()) return 'choose'; sec++; sub = 0; }
    return { sec, sub };
  };

  const show = () => {
    const v = view(state.sec, state.sub), o = ORDER[state.sec];
    L.replaceChildren(...(v.l ? [v.l] : [])); R.replaceChildren(...(v.r ? [v.r] : []));
    const done = state.sec / ORDER.length;
    dlg.style.setProperty('--tl', spread ? (2 + done * 9).toFixed(1) : 0); dlg.style.setProperty('--tr', (2 + (1 - done) * (spread ? 9 : 5)).toFixed(1));
    if (typeof o === 'number') { const e = layout(o).entry; bMid.textContent = `${o + 1} / 40막, ${secPages(state.sec) > 1 ? `${state.sub + 1}/${secPages(state.sec)}쪽` : '1쪽'}  ▾`; bMid.setAttribute('aria-label', `${e.kicker}, ${e.heading}. 차례 열기`); }
    else { bMid.textContent = '차례  ▾'; bMid.setAttribute('aria-label', '차례 열기'); }
    bPrev.disabled = !step(-1);
    const nx = step(1); bNext.disabled = false; bNext.textContent = nx === null ? '덮기' : nx === 'choose' ? '고르기' : '다음';
    bFont.textContent = state.plain ? '손글씨로 보기' : '또박또박 보기';
    { const k = ORDER[state.sec + 1]; if (typeof k === 'number' && k <= S.reach(state.picks)) { const e = S.page(k, state.picks); if (e.art) ART.load(e.art, k > 19); } }
    save();
  };

  /* ── 종이 넘기기 ── */
  let flip = null;
  const STRIPS = () => spread ? 9 : 7;
  const startFlip = dir => {
    if (flip) return flip.to ? flip : null;
    const to = step(dir);
    if (!to || to === 'choose') return null;
    const from = view(state.sec, state.sub), dest = view(to.sec, to.sub);
    /* 앞으로: 오른쪽 장이 넘어가며 뒷면에 다음 왼쪽이 보인다. 뒤로는 그 반대. */
    const a = dir > 0 ? from : dest, b = dir > 0 ? dest : from;
    const front = copy(a.r), w = front.classList.contains('cover') ? 'yuan board' : front.classList.contains('miru') ? 'miru' : 'yuan';
    let back = spread ? copy(b.l) : null; if (!back) back = blank(w);
    const n = STRIPS(), pw = measure.pw, sw = pw / n, leaf = el('div', 'leaf'), st = [];
    leaf.setAttribute('aria-hidden', 'true'); leaf.inert = true;
    let host = leaf;
    for (let i = 0; i < n; i++) {
      const s = el('div', 'st'); s.style.cssText = `width:${sw}px;left:${i ? sw : 0}px`;
      const mk = (cls, node, x) => { const f = el('div', 'face ' + cls), h = el('div'); h.style.left = (x + .7) + 'px'; h.append(node); const sh = el('em'); f.append(h, sh); s.append(f); return sh; };
      st.push({ s, f: mk('front', i ? front.cloneNode(true) : front, -i * sw), b: mk('back', i ? back.cloneNode(true) : back, -(n - 1 - i) * sw) });
      host.append(s); host = s;
    }
    L.replaceChildren(...(a.l ? [copy(a.l)] : [])); R.replaceChildren(...(b.r ? [copy(b.r)] : []));
    book.append(leaf);
    flip = { dir, to, leaf, st, n, p: dir > 0 ? 0 : 1 };
    draw(flip.p); return flip;
  };
  const draw = p => { /* p: 0 오른쪽에 놓임, 1 왼쪽으로 다 넘어감 */
    flip.p = p;
    const { st, n } = flip, wave = Math.sin(Math.PI * p), total = -180 * p, bend = 62 * wave;
    let sum = 0;
    st.forEach(({ s, f, b }, i) => {
      const r = i === 0 ? total + bend * .55 : -bend / (n - 1) * 1.1 * (i < n * .6 ? .75 : 1.35);
      s.style.transform = `rotateY(${r.toFixed(2)}deg)`; sum += r;
      const t = Math.abs(Math.sin(sum * Math.PI / 180));
      f.style.opacity = (t * .2).toFixed(3); b.style.opacity = (t * .3).toFixed(3);
    });
    const right = p < .5;
    cast.style.left = `calc(var(--pw)*${spread ? (right ? 1 : 0) : 0})`;
    cast.style.background = right || !spread ? 'linear-gradient(90deg,#1a0e06a0,transparent 75%)' : 'linear-gradient(270deg,#1a0e06a0,transparent 75%)';
    cast.style.opacity = !right && spread && !L.firstChild ? 0 : (wave * .55).toFixed(3);
  };
  const land = ok => { const f = flip; flip = null; f.leaf.remove(); cast.style.opacity = 0; if (ok) { state.sec = f.to.sec; state.sub = f.to.sub; } show(); };
  const settle = ok => new Promise(res => {
    const f = flip, a = f.p, z = (f.dir > 0) === ok ? 1 : 0, ms = Math.max(160, 720 * Math.abs(z - a)), t0 = performance.now(), my = gen;
    f.busy = true;
    const tick = t => {
      if (flip !== f) return res();
      if (my !== gen) { land(ok); return res(); }
      const k = Math.min(1, Math.max(0, (t - t0) / ms)), e = k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
      draw(a + (z - a) * e); k < 1 ? requestAnimationFrame(tick) : (land(ok), res());
    };
    requestAnimationFrame(tick);
  });
  const turn = async dir => {
    if (flip) return;
    const to = step(dir);
    if (to === null) { if (dir > 0) dlg.close(); return; }
    if (to === 'choose') return toChoice();
    if (calm.matches) { Object.assign(state, to); show(); return; }
    startFlip(dir); await settle(true);
  };
  const toChoice = () => {
    const f = dlg.querySelector('.slot .opt'), o = f?.closest('.opts'); if (!o) return;
    o.classList.remove('nudge'); void o.offsetWidth; o.classList.add('nudge'); f.focus({ preventScroll: true });
  };
  const goAct = (n, sub = 0) => { if (flip) return; state.sec = ORDER.indexOf(n); state.sub = sub; show(); };

  /* 고른 문장이 잉크로 써지는 모습 */
  const inkIn = () => {
    if (calm.matches) return;
    let i = 0; const all = [];
    dlg.querySelectorAll('.slot .ink').forEach(p => {
      const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
      nodes.forEach(t => { const fr = document.createDocumentFragment(); t.data.split(/( )/).forEach(x => { if (x === ' ' || !x) return fr.append(x); const s = el('span', '', x); all.push(s); fr.append(s); }); t.replaceWith(fr); });
    });
    const gap = Math.min(75, 3200 / Math.max(1, all.length));
    all.forEach(s => s.animate([{ clipPath: 'inset(-20% 100% -20% 0)' }, { clipPath: 'inset(-20% -10% -20% 0)' }], { duration: 170, delay: gap * i++, fill: 'backwards', easing: 'linear' }));
  };

  /* ── 차례 ── */
  const openToc = () => {
    if (flip) return;
    const reach = S.reach(state.picks), box = el('div'), head = el('header'), ol = el('ol'), x = el('button', '', '닫기');
    x.dataset.a = 'untoc'; head.append(el('h2', '', '차례'), x);
    for (let n = 0; n <= reach; n++) {
      const e = S.page(n, state.picks), li = el('li'), b = el('button'); b.dataset.a = 'go'; b.dataset.n = n;
      b.append(el('span', '', `${two(n + 1)}막 ${e.date.slice(0, 7)}`), e.heading); if (n === ORDER[state.sec]) b.setAttribute('aria-current', 'page');
      li.append(b); ol.append(li);
    }
    const nw = el('button', 'new', '새 일기 쓰기'); nw.dataset.a = 'new';
    box.append(head, ol, nw, el('small', '', `읽은 결말 ${state.ends.length} / ${S.endings}. 새로 써도 이 기록은 남습니다.`));
    toc.replaceChildren(box); toc.hidden = false;
    (box.querySelector('[aria-current]') || x).focus(); box.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' });
  };
  const shutToc = () => { toc.hidden = true; bMid.focus(); };

  /* ── 조작 ── */
  let moved = false;
  dlg.addEventListener('click', ev => {
    if (moved) { moved = false; ev.preventDefault(); return; }
    if (ev.target === toc) return shutToc();
    const b = ev.target.closest('[data-a]');
    if (!b) {
      if (!ev.target.closest('.book') || flip || getSelection()?.toString()) return;
      const r = book.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width;
      if (x > .72) turn(1); else if (x < .28) turn(-1);
      return;
    }
    if (flip) return;
    const n = ORDER[state.sec];
    ({
      close: () => dlg.close(), prev: () => turn(-1), next: () => turn(1), toc: openToc, untoc: shutToc,
      font: () => { state.plain = !state.plain; dlg.classList.toggle('plain', state.plain); state.sub = 0; show(); },
      go: () => { toc.hidden = true; goAct(+b.dataset.n); bNext.focus(); },
      new: () => { toc.hidden = true; state.picks = {}; state.sec = 0; state.sub = 0; show(); bNext.focus(); },
      pick: () => {
        state.picks = S.pick(n, b.dataset.v, state.picks);
        state.sub = Math.floor(Math.max(0, layout(n).inkPage) / (spread ? 2 : 1)); show(); inkIn(); bNext.focus({ preventScroll: true });
      },
      rub: () => { state.picks = S.pick(n, null, state.picks); state.sub = secPages(state.sec) - 1; show(); dlg.querySelector('.slot .opt')?.focus({ preventScroll: true }); }
    })[b.dataset.a]?.();
  });
  dlg.addEventListener('keydown', ev => {
    if (!toc.hidden) { if (ev.key === 'Escape') { ev.preventDefault(); shutToc(); } return; }
    if (ev.key === 'ArrowRight' || ev.key === 'PageDown') { ev.preventDefault(); turn(1); }
    if (ev.key === 'ArrowLeft' || ev.key === 'PageUp') { ev.preventDefault(); turn(-1); }
  });
  /* 손가락을 따라 넘어가는 종이 */
  let drag = null;
  book.addEventListener('pointerdown', ev => { moved = false; if (flip || !ev.isPrimary || ev.button) return; drag = { x: ev.clientX, y: ev.clientY, t: ev.timeStamp, id: ev.pointerId }; });
  dlg.addEventListener('pointermove', ev => {
    if (!drag || ev.pointerId !== drag.id) return;
    const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
    if (!drag.on) {
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
      moved = true; drag.on = true; const dir = dx < 0 ? 1 : -1;
      if (step(dir) === 'choose') { toChoice(); drag = null; return; }
      if (calm.matches) { drag = null; turn(dir); return; }
      if (!step(dir) || !startFlip(dir)) { drag = null; return; }
      try { book.setPointerCapture(ev.pointerId); } catch {}
    }
    if (!flip) { drag = null; return; }
    const k = Math.min(1, Math.max(0, (flip.dir > 0 ? -dx : dx) / (measure.pw * (spread ? 1.7 : 1.05))));
    drag.k = k; draw(flip.dir > 0 ? k : 1 - k);
  });
  const drop = ev => {
    if (!drag || ev.pointerId !== drag.id) return;
    const d = drag; drag = null; if (!d.on || !flip) return;
    const v = Math.abs(ev.clientX - d.x) / Math.max(1, ev.timeStamp - d.t);
    settle(ev.type === 'pointerup' && ((d.k || 0) > .3 || v > .45)); setTimeout(() => { moved = false; }, 60);
  };
  dlg.addEventListener('pointerup', drop); dlg.addEventListener('pointercancel', drop);

  let opener = null, over = '', rz = 0;
  dlg.addEventListener('close', () => { if (flip) { flip.leaf.remove(); flip = null; } toc.hidden = true; document.body.style.overflow = over; opener?.focus({ preventScroll: true }); });
  addEventListener('resize', () => { if (!dlg.open) return; clearTimeout(rz); rz = setTimeout(() => { if (drag || !dlg.open) return; if (flip) land(false); const was = state.sub / secPages(state.sec); measure(); state.sub = Math.min(secPages(state.sec) - 1, Math.floor(was * secPages(state.sec))); show(); }, 150); });

  S.open = async btn => {
    if (dlg.open) return;
    opener = btn; load(); dlg.classList.toggle('plain', state.plain);
    try { await Promise.race([Promise.all(['Pen', 'Gaegu', 'Melody'].map(f => document.fonts.load(`20px "D18 ${f}"`, '가'))), new Promise(r => setTimeout(r, 5000))]); } catch {}
    over = document.body.style.overflow; document.body.style.overflow = 'hidden';
    dlg.showModal(); measure(); show(); bNext.focus({ preventScroll: true });
  };
})();
