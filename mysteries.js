/* MOBYDEEEP mysteries — the deeper layer of secrets.
 *  · Gems    — nine gems spell M·O·B·Y·D·E·E·E·P. Put them in order to open the last secret.
 *      M : 52Hz (hold the logo)        O : the mirror sea          B : in the dark below the footer (abyss)
 *      Y : the dream notebook at 03:33 D : the dive game, reach 1,000 m
 *      E : a glint on the QR code      E : a glint after "LIFE"    E : rewind the tape (secrets.js)
 *      P : pearl rolling, clear level 10 (pearl.js)
 *  · 03:33   — for that one minute (visitor's local time) a page of the dream notebook drifts in.  Preview: ?t=333
 *  · Abyss   — the page stops at the footer. Keep pushing and the dark below is dragged up, until it gives way:
 *              total darkness, your finger or cursor is the only light.
 *  · 52Hz    — press and hold the logo in the menu bar: the whale sings.
 *  · Mirror  — at the very top of the page, pull down (or scroll up) hard three times in a row: the world flips under the water.
 *  (Today's moon + the full-moon jump live in secrets.js with the night sea.)
 */
(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const $ = (s, r = document) => r.querySelector(s);
    const store = {
        get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
        set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } }
    };
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const busy = () => !!document.querySelector('dialog[open], .vhs, .finale, .dream.show') || !($('#deep')?.hidden ?? true) || document.body.classList.contains('mirroring');

    // ---------- whisper: one soft line at a time ----------
    const wh = document.createElement('div');
    wh.className = 'whisper';
    wh.setAttribute('aria-live', 'polite');
    document.body.appendChild(wh);
    let whisperRun = 0;
    async function whisper(lines, hold = 2600) {
        const run = ++whisperRun;
        for (const line of [].concat(lines)) {
            if (run !== whisperRun) return;
            wh.textContent = line; wh.classList.add('show');
            await sleep(hold + line.length * 40);
            if (run !== whisperRun) return;
            wh.classList.remove('show');
            await sleep(700);
        }
    }

    // =====================================================================
    // Shards
    // =====================================================================
    // nine gems, one per letter of MOBYDEEEP — some lie on the page, some are earned in games and secrets
    //   M 52Hz (hold the logo) · O mirror sea · B the abyss · Y the 03:33 dream · D the dive (reach 1,000 m)
    //   E the QR glint · E the glint after LIFE · E rewind · P pearl rolling (clear level 10)
    const GEMS = ['M', 'O', 'B', 'Y', 'D', 'E1', 'E2', 'E3', 'P'];
    const WORD = 'MOBYDEEEP';
    const SHARD_KEY = 'mobydeeep.gems', DONE_KEY = 'mobydeeep.gems.done', OLD_KEY = 'mobydeeep.shards';
    const letter = (id) => id[0];
    let found = store.get(SHARD_KEY, null);
    if (!found) {                                              // carry over glass shards found before the change
        const map = { I: 'E1', V: 'E2', E: 'B', L: 'Y' };
        found = store.get(OLD_KEY, []).map(c => map[c]).filter(Boolean);
        store.set(SHARD_KEY, found);
    }
    found = found.filter(id => GEMS.includes(id));
    document.head.insertAdjacentHTML('beforeend', `<style>
        .shard-panel { width: min(92vw, 420px); }
        .shard-slots { flex-wrap: wrap; gap: 4px; justify-content: center; }
        .shard-tray { gap: 3px; } .shard-tray i { width: 6px; height: 6px; }
    </style>`);
    const shardSVG = (id, size = 54) => { const c = letter(id); return `
        <svg viewBox="0 0 60 64" width="${size}" height="${size * 1.07}" aria-hidden="true">
            <defs><linearGradient id="sg-${id}-${size}" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stop-color="#ffffff" stop-opacity=".95"/><stop offset=".55" stop-color="#8dbcf0" stop-opacity=".78"/><stop offset="1" stop-color="#2f6fc4" stop-opacity=".65"/></linearGradient></defs>
            <path d="M14 4 H46 L58 20 L30 60 L2 20 Z" fill="url(#sg-${id}-${size})" stroke="#e6efff" stroke-width="1.2"/>
            <path d="M2 20 H58 M14 4 L22 20 L30 60 L38 20 L46 4 M22 20 L30 4 L38 20" stroke="#ffffff" stroke-opacity=".45" stroke-width=".8" fill="none"/>
            <text x="30" y="40" text-anchor="middle" font-family="Montserrat, sans-serif" font-weight="700" font-size="17" fill="#0b1d3a">${c}</text>
        </svg>`; };

    // the tray (appears after the first gem)
    const tray = document.createElement('button');
    tray.type = 'button';
    tray.className = 'shard-tray';
    tray.setAttribute('aria-label', '모은 보석 보기');
    document.body.appendChild(tray);
    const panel = document.createElement('div');
    panel.className = 'shard-panel';
    panel.hidden = true;
    panel.innerHTML = `<div class="shard-slots"></div><p class="shard-word" aria-live="polite"></p>`;
    document.body.appendChild(panel);
    function drawTray() {
        tray.hidden = !found.length || store.get(DONE_KEY, false);
        tray.innerHTML = GEMS.map(id => `<i class="${found.includes(id) ? 'on' : ''}"></i>`).join('');
    }
    drawTray();

    let picked = [];
    const blank = () => '_ '.repeat(WORD.length).trim();
    function openPanel() {
        const all = found.length === GEMS.length;
        const order = all ? shuffle([...found]) : [...found];
        picked = [];
        panel.querySelector('.shard-slots').innerHTML =
            order.map(id => `<button type="button" class="shard-pick" data-c="${letter(id)}" ${all ? '' : 'disabled'}>${shardSVG(id, 40)}</button>`).join('') +
            Array.from({ length: GEMS.length - order.length }, () => `<span class="shard-empty"></span>`).join('');
        panel.querySelector('.shard-word').textContent = all ? blank() : `${found.length} / ${GEMS.length}`;
        panel.classList.toggle('ready', all);
        panel.hidden = false;
        requestAnimationFrame(() => panel.classList.add('show'));
    }
    function closePanel() { panel.classList.remove('show'); setTimeout(() => { panel.hidden = true; }, 300); }
    function shuffle(a) {
        for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
        if (a.map(letter).join('') === WORD) [a[0], a[1]] = [a[1], a[0]];
        return a;
    }
    tray.addEventListener('click', (e) => { e.stopPropagation(); panel.hidden ? openPanel() : closePanel(); });
    document.addEventListener('click', (e) => { if (!panel.hidden && !panel.contains(e.target) && e.target !== tray) closePanel(); });
    panel.addEventListener('click', (e) => {
        const b = e.target.closest('.shard-pick'); if (!b || b.classList.contains('lit')) return;
        b.classList.add('lit'); picked.push(b.dataset.c);
        panel.querySelector('.shard-word').textContent = (picked.join(' ') + ' ' + '_ '.repeat(WORD.length - picked.length)).trim();
        if (picked.length < WORD.length) return;
        if (picked.join('') === WORD) {
            panel.classList.add('solved');
            setTimeout(() => { closePanel(); finale(); }, 900);
        } else {
            panel.animate?.([{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(0)' }], { duration: 320 });
            setTimeout(() => { picked = []; panel.querySelectorAll('.shard-pick').forEach(x => x.classList.remove('lit')); panel.querySelector('.shard-word').textContent = blank(); }, 500);
        }
    });

    function collect(id, fromEl) {
        if (found.includes(id) || !GEMS.includes(id)) return false;
        found.push(id); store.set(SHARD_KEY, found);
        const r = fromEl && fromEl.isConnected ? fromEl.getBoundingClientRect() : { left: innerWidth / 2 - 20, top: innerHeight / 2 - 20, width: 40, height: 40 };
        const fly = document.createElement('div');
        fly.className = 'shard-fly';
        fly.innerHTML = shardSVG(id, 54);
        fly.style.left = (r.left + r.width / 2) + 'px'; fly.style.top = (r.top + r.height / 2) + 'px';
        document.body.appendChild(fly);
        if (fromEl && fromEl.classList?.contains('mote')) fromEl.remove();
        tray.hidden = false; drawTray();
        const tr = tray.getBoundingClientRect();
        const dx = tr.left + tr.width / 2 - (r.left + r.width / 2), dy = tr.top + tr.height / 2 - (r.top + r.height / 2);
        const done = () => { fly.remove(); tray.classList.remove('pulse'); void tray.offsetWidth; tray.classList.add('pulse'); };
        if (reduce || !fly.animate) { done(); }
        else fly.animate([
            { transform: 'translate(-50%,-50%) scale(.2) rotate(-30deg)', opacity: 0 },
            { transform: 'translate(-50%,-50%) scale(1.15) rotate(0)', opacity: 1, offset: .25 },
            { transform: 'translate(-50%,-50%) scale(1) rotate(0)', opacity: 1, offset: .6 },
            { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.2) rotate(20deg)`, opacity: .4 }
        ], { duration: 2200, easing: 'cubic-bezier(.4,0,.2,1)' }).onfinish = done;
        const n = found.length;
        whisper(n === 1 ? '반짝이는 보석 하나를 주웠어요.' : n < GEMS.length ? `보석이 하나 더. (${n}/${GEMS.length})` : '아홉 개의 보석이 모두 모였어요.\n순서를 맞춰 보세요.');
        return true;
    }
    // other scripts (games, rewind, the dive) hand gems over through here
    window.MDPGems = {
        give(id, el) { if (store.get(DONE_KEY, false)) return false; return collect(id, el); },
        has: (id) => found.includes(id), list: () => [...found], all: GEMS, word: WORD, done: () => !!store.get(DONE_KEY, false)
    };

    // a mote: a faint glint that only sparkles now and then
    function mote(parent, c, cls) {
        if (found.includes(c) || store.get(DONE_KEY, false) || !parent) return null;
        const m = document.createElement('button');
        m.type = 'button'; m.className = 'mote ' + (cls || '');
        m.setAttribute('aria-label', '반짝이는 것');
        m.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); collect(c, m); });
        parent.appendChild(m);
        return m;
    }
    mote($('.corner.bl'), 'E2', 'mote-corner');
    mote($('.qr'), 'E1', 'mote-qr');

    // =====================================================================
    // Finale — the last secret
    // =====================================================================
    async function finale() {
        store.set(DONE_KEY, true); drawTray(); markDone();
        const f = document.createElement('div');
        f.className = 'finale';
        f.innerHTML = `<canvas aria-hidden="true"></canvas><img src="assets/tail.png" alt="" class="finale-tail"><div class="finale-lines" aria-live="polite"></div><p class="finale-hint">화면을 누르면 수면으로</p>`;
        document.body.appendChild(f);
        const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
        const cv = f.querySelector('canvas'), ctx = cv.getContext('2d');
        let W, H, raf;
        const fit = () => { const d = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); };
        fit(); addEventListener('resize', fit);
        const motes = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), r: .6 + Math.random() * 2, s: .01 + Math.random() * .03, p: Math.random() * 6.3 }));
        const loop = (ms) => {
            const t = ms / 1000; ctx.clearRect(0, 0, W, H);
            for (const m of motes) {
                m.y -= m.s / 60; if (m.y < -0.02) { m.y = 1.02; m.x = Math.random(); }
                const a = .2 + .6 * (.5 + .5 * Math.sin(t * 1.5 + m.p));
                ctx.fillStyle = `rgba(170,215,255,${a})`; ctx.beginPath(); ctx.arc(m.x * W + Math.sin(t + m.p) * 6, m.y * H, m.r, 0, 6.283); ctx.fill();
            }
            raf = requestAnimationFrame(loop);
        };
        raf = requestAnimationFrame(loop);
        requestAnimationFrame(() => f.classList.add('show'));
        const box = f.querySelector('.finale-lines');
        const lines = ['같은 바다,', '조금 더 깊이.', '여기까지 내려온 사람은\n많지 않아요.', '아홉 개의 보석이 가리킨 이름은', 'MOBYDEEEP', '끝까지, 더 깊이 들어가는 사람.', '— GO DEEEP.'];
        await sleep(reduce ? 300 : 2400);
        for (const l of lines) {
            const p = document.createElement('p'); p.textContent = l;
            if (l === 'MOBYDEEEP') p.className = 'word';
            box.appendChild(p);
            await sleep(reduce ? 200 : 1700);
        }
        f.classList.add('end');
        const close = () => {
            f.classList.remove('show'); f.classList.add('out');
            setTimeout(() => { cancelAnimationFrame(raf); removeEventListener('resize', fit); f.remove(); document.body.style.overflow = prev; }, 1400);
        };
        f.addEventListener('click', close, { once: true });
    }
    function markDone() {
        if (!store.get(DONE_KEY, false)) return;
        const em = $('.foot-brand em');
        if (em && !em.querySelector('.live-mark')) em.insertAdjacentHTML('beforeend', '<span class="live-mark" title="MOBYDEEEP">✦</span>');
    }
    markDone();

    // =====================================================================
    // 03:33 — a page from the dream notebook
    // =====================================================================
    const forceDream = /[?&]t=0?333\b/.test(location.search);
    let dreamShown = false;
    const dream = document.createElement('div');
    dream.className = 'dream';
    dream.hidden = true;
    document.body.appendChild(dream);
    function showDream() {
        if (dreamShown || busy()) return;
        dreamShown = true;
        dream.innerHTML = `<div class="dream-page" role="dialog" aria-label="꿈의 기록">
            <p class="dream-time">06:43</p>
            <p class="dream-text">복도.<br>젖은 종이.<br>찾던 것.</p>
            <p class="dream-foot">03:33</p>
        </div>`;
        const page = dream.querySelector('.dream-page');
        if (!found.includes('Y') && !store.get(DONE_KEY, false)) {
            const slot = document.createElement('span'); slot.className = 'dream-shard'; page.appendChild(slot);
            const m = mote(slot, 'Y', 'mote-dream');
            if (m) m.innerHTML = shardSVG('Y', 34);
        }
        dream.hidden = false;
        requestAnimationFrame(() => dream.classList.add('show'));
        dream.onclick = (e) => {
            if (e.target.closest('.mote')) return;
            dream.classList.remove('show'); setTimeout(() => { dream.hidden = true; }, 1200);
        };
    }
    const checkDream = () => { const d = new Date(); if (forceDream || (d.getHours() === 3 && d.getMinutes() === 33)) showDream(); };
    setTimeout(checkDream, forceDream ? 1800 : 2500);
    setInterval(checkDream, 10000);

    // =====================================================================
    // Abyss — below the footer, only your light
    // =====================================================================
    (function abyss() {
        const footer = $('.footer'); if (!footer) return;
        const a = document.createElement('div');
        a.className = 'abyss';
        a.setAttribute('aria-hidden', 'true');
        a.innerHTML = `<div class="abyss-fall"></div>
            <div class="abyss-floor">
                <div class="abyss-content">
                    <p class="abyss-depth">10,994 m</p>
                    <p class="abyss-name">CHALLENGER DEEP</p>
                    <p class="abyss-line">빛이 닿지 않는 곳에도<br>반짝이는 것은 있어요.</p>
                    <span class="abyss-fish f1"></span><span class="abyss-fish f2"></span>
                </div>
                <div class="abyss-dark"></div>
            </div>`;
        a.hidden = true;                                       // sealed until you push past the footer
        footer.after(a);
        const floor = a.querySelector('.abyss-floor');
        const content = a.querySelector('.abyss-content');
        const shardSpot = document.createElement('span'); shardSpot.className = 'abyss-shard'; content.appendChild(shardSpot);
        const m = mote(shardSpot, 'B', 'mote-abyss');
        if (m) m.innerHTML = shardSVG('B', 40);

        let lx = 0.5, ly = 0.5, active = 0, raf = 0, visible = false;
        const set = (x, y) => { floor.style.setProperty('--lx', x + 'px'); floor.style.setProperty('--ly', y + 'px'); };
        const fromEvent = (cx, cy) => {
            const r = floor.getBoundingClientRect();
            if (cy < r.top || cy > r.bottom) return;
            active = performance.now(); set(cx - r.left, cy - r.top);
        };
        addEventListener('pointermove', (e) => { if (visible && e.pointerType === 'mouse') fromEvent(e.clientX, e.clientY); }, { passive: true });
        addEventListener('touchstart', (e) => { if (visible) fromEvent(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
        addEventListener('touchmove', (e) => { if (visible) fromEvent(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
        // an angler's lure drifts slowly when nobody holds the light
        const loop = (ms) => {
            if (performance.now() - active > 2500) {
                const t = ms / 1000, w = floor.clientWidth, h = floor.clientHeight;
                lx = 0.5 + 0.36 * Math.sin(t * 0.23) * Math.cos(t * 0.11); ly = 0.5 + 0.3 * Math.sin(t * 0.17 + 1);
                set(lx * w, ly * h);
            }
            raf = requestAnimationFrame(loop);
        };
        new IntersectionObserver(([e]) => {
            visible = e.isIntersecting; cancelAnimationFrame(raf);
            if (visible) raf = requestAnimationFrame(loop);
        }).observe(floor);
        // ---- the catch at the footer: push further and the deep is dragged up, then it gives way ----
        const peek = document.createElement('div');
        peek.className = 'abyss-peek'; peek.setAttribute('aria-hidden', 'true');
        document.body.appendChild(peek);
        const movers = [...document.querySelectorAll('body > section, body > footer')];
        const MAX = 160, THRESH = 260;
        let pull = 0, shown = 0, open = false, sinking = false, startY = null, relaxT = 0;
        const atBottom = () => innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
        const ease = (k) => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        function render() {
            shown = MAX * (1 - Math.exp(-pull / MAX));                     // heavier the further you drag
            movers.forEach(el => { el.style.transition = 'none'; el.style.transform = shown ? `translateY(${-shown}px)` : ''; });
            peek.style.transition = 'none'; peek.style.height = shown + 'px'; peek.style.opacity = Math.min(1, shown / 30);
        }
        function springBack() {
            pull = 0; shown = 0;
            movers.forEach(el => { el.style.transition = 'transform .7s cubic-bezier(.2,.8,.2,1)'; el.style.transform = ''; });
            peek.style.transition = 'height .7s cubic-bezier(.2,.8,.2,1), opacity .7s'; peek.style.height = '0px'; peek.style.opacity = '0';
        }
        function drag(total) {
            if (open || sinking || busy()) return;
            pull = Math.max(0, total); render();
            if (pull > THRESH) giveWay();
        }
        function giveWay() {
            open = true; sinking = true;
            const s0 = shown;
            a.hidden = false;
            // swap the visual drag for real scroll so nothing jumps
            movers.forEach(el => { el.style.transition = 'none'; el.style.transform = ''; });
            peek.style.transition = 'none'; peek.style.height = '0px'; peek.style.opacity = '0';
            pull = 0; shown = 0;
            window.scrollTo({ top: scrollY + s0, behavior: 'instant' });
            if (reduce) { window.scrollTo({ top: floor.getBoundingClientRect().top + scrollY, behavior: 'instant' }); sinking = false; return; }
            const from = scrollY, to = floor.getBoundingClientRect().top + scrollY, t0 = performance.now(), dur = 2600;
            const step = (now) => {
                const k = Math.min(1, (now - t0) / dur);
                window.scrollTo({ top: from + (to - from) * ease(k), behavior: 'instant' });
                if (k < 1) requestAnimationFrame(step); else sinking = false;
            };
            requestAnimationFrame(step);
        }
        addEventListener('wheel', (e) => {
            if (open || e.deltaY <= 0 || !atBottom()) return;
            drag(pull + Math.min(60, e.deltaY) * 0.62);
            clearTimeout(relaxT); relaxT = setTimeout(() => { if (!open) springBack(); }, 300);
        }, { passive: true });
        addEventListener('touchstart', (e) => { startY = !open && atBottom() ? e.touches[0].clientY : null; }, { passive: true });
        addEventListener('touchmove', (e) => {
            if (open) return;
            const y = e.touches[0].clientY;
            if (startY == null) { if (atBottom()) startY = y; return; }
            drag((startY - y) * 0.9);
        }, { passive: true });
        addEventListener('touchend', () => { if (startY != null && !open) springBack(); startY = null; }, { passive: true });
        // climbing back up seals it again, so the next visit has to push through once more
        addEventListener('scroll', () => {
            if (open && !sinking && a.getBoundingClientRect().top > innerHeight + 40) { a.hidden = true; open = false; }
        }, { passive: true });

        // in the deep there is no menu: it fades away and comes back on the way up
        new IntersectionObserver(([e]) => document.body.classList.toggle('in-abyss', e.isIntersecting), { threshold: 0.35 }).observe(floor);
    })();

    // =====================================================================
    // 52Hz — hold the logo
    // =====================================================================
    (function song() {
        const logo = $('.nav .logo'); if (!logo) return;
        let timer = 0, held = false, singing = false;
        const ring = document.createElement('span'); ring.className = 'hold-ring'; logo.querySelector('.logo-tail')?.after(ring);
        const start = () => {
            if (singing) return;
            held = false; logo.classList.add('holding');
            timer = setTimeout(() => { held = true; logo.classList.remove('holding'); sing(); }, 1300);
        };
        const cancel = () => { clearTimeout(timer); logo.classList.remove('holding'); };
        logo.addEventListener('pointerdown', start);
        ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => logo.addEventListener(t, cancel));
        logo.addEventListener('click', (e) => { if (held) { e.preventDefault(); e.stopImmediatePropagation(); held = false; } }, true);
        logo.addEventListener('contextmenu', (e) => e.preventDefault());

        async function sing() {
            if (busy()) return;
            singing = true;
            try { playCall(); } catch { }
            waves(logo);
            await whisper(['52Hz', '다른 고래들이 듣지 못하는 주파수로\n노래하는 고래가 있대요.', '아무도 대답하지 않아도,\n그 고래는 오늘도 노래한대요.'], 2300);
            singing = false;
            window.MDPGems?.give('M', logo);
        }
        function playCall() {
            const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
            const ac = new AC(), now = ac.currentTime + 0.05;
            const out = ac.createGain(); out.gain.value = 0.9; out.connect(ac.destination);
            // a long, soft reverb made from decaying noise
            const conv = ac.createConvolver(), len = ac.sampleRate * 3.5, ir = ac.createBuffer(2, len, ac.sampleRate);
            for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
            conv.buffer = ir;
            const wet = ac.createGain(); wet.gain.value = 0.7; conv.connect(wet); wet.connect(out);
            const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(out); lp.connect(conv);
            const call = (t0, f) => {
                const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), g2 = ac.createGain();
                o.type = 'sine'; o2.type = 'triangle';
                const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 5.5; lg.gain.value = 5; lfo.connect(lg); lg.connect(o.frequency);
                o.frequency.setValueAtTime(f[0], t0);
                f.slice(1).forEach(([hz, at]) => o.frequency.exponentialRampToValueAtTime(hz, t0 + at));
                o2.frequency.setValueAtTime(f[0] / 2, t0);
                f.slice(1).forEach(([hz, at]) => o2.frequency.exponentialRampToValueAtTime(hz / 2, t0 + at));
                const end = t0 + f[f.length - 1][1];
                g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.32, t0 + 0.6); g.gain.setValueAtTime(0.32, end - 0.8); g.gain.exponentialRampToValueAtTime(0.0001, end);
                g2.gain.value = 0.35;
                o.connect(g); o2.connect(g2); g2.connect(g); g.connect(lp);
                [o, o2, lfo].forEach(n => { n.start(t0); n.stop(end + 0.1); });
            };
            call(now, [210, [330, 1.3], [190, 2.6], [260, 3.6], [140, 4.6]]);
            call(now + 5.4, [180, [260, 1.0], [150, 2.2]]);
            // the 52 Hz hum underneath, felt more than heard
            const hum = ac.createOscillator(), hg = ac.createGain(); hum.frequency.value = 52;
            hg.gain.setValueAtTime(0.0001, now); hg.gain.exponentialRampToValueAtTime(0.25, now + 1.5); hg.gain.exponentialRampToValueAtTime(0.0001, now + 8);
            hum.connect(hg); hg.connect(out); hum.start(now); hum.stop(now + 8.2);
            setTimeout(() => ac.close?.(), 10000);
        }
        function waves(el) {
            const r = el.querySelector('.logo-tail').getBoundingClientRect();
            const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
            for (let i = 0; i < 7; i++) {
                const w = document.createElement('span'); w.className = 'sound-wave';
                w.style.left = cx + 'px'; w.style.top = cy + 'px';
                document.body.appendChild(w);
                const an = w.animate?.([
                    { transform: 'translate(-50%,-50%) scale(.1)', opacity: 0 },
                    { transform: 'translate(-50%,-50%) scale(.6)', opacity: .8, offset: .1 },
                    { transform: 'translate(-50%,-50%) scale(9)', opacity: 0 }
                ], { duration: 4200, delay: i * 900, easing: 'cubic-bezier(.2,.6,.3,1)', fill: 'both' });
                if (an) an.onfinish = () => w.remove(); else setTimeout(() => w.remove(), 100);
            }
        }
    })();

    // =====================================================================
    // Mirror sea — pull past the top of the page
    // =====================================================================
    (function mirror() {
        const hero = $('#hero'), inner = $('.hero-inner', hero);
        if (!hero || !inner) return;
        document.body.insertAdjacentHTML('beforeend', `<svg class="fx-defs" aria-hidden="true" width="0" height="0"><filter id="mdp-ripple" x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence type="fractalNoise" baseFrequency="0.004 0.03" numOctaves="2" seed="4" result="n">
                <animate attributeName="baseFrequency" dur="7s" values="0.004 0.03;0.006 0.045;0.004 0.03" repeatCount="indefinite"/></feTurbulence>
            <feDisplacementMap in="SourceGraphic" in2="n" scale="16" xChannelSelector="R" yChannelSelector="G"/></filter></svg>`);
        let pull = 0, startY = null, relax = 0, mirrored = false;
        const THRESH = 220;
        // it takes three pulls in a row (each within 4 s of the last) — one stray pull-to-refresh is not enough
        const NEED = 3;
        let charges = 0, chargeT = 0, coolUntil = 0;
        function charge() {
            if (performance.now() < coolUntil) return;
            coolUntil = performance.now() + 700;
            release();
            charges++; clearTimeout(chargeT);
            if (charges >= NEED) { charges = 0; flip(); return; }
            chargeT = setTimeout(() => { charges = 0; }, 4000);
            // a small shiver under the surface, a little stronger each time
            if (!reduce && inner.animate) {
                const a = 4 + charges * 4;
                inner.animate([{ transform: 'translateY(0)', filter: 'none' }, { transform: `translateY(${a}px)`, filter: 'url(#mdp-ripple)' }, { transform: `translateY(${-a / 2}px)` }, { transform: 'translateY(0)', filter: 'none' }],
                    { duration: 700, easing: 'cubic-bezier(.2,.8,.2,1)' });
            }
        }
        const show = () => {
            const k = Math.min(1, pull / THRESH);
            inner.style.transition = 'none';
            inner.style.transform = `translateY(${pull * 0.32}px)`;
            inner.style.filter = k > 0.05 ? `blur(${k * 2}px)` : '';
            hero.style.setProperty('--pull', k.toFixed(3));
        };
        const release = () => {
            inner.style.transition = 'transform .7s cubic-bezier(.2,.8,.2,1), filter .7s';
            inner.style.transform = ''; inner.style.filter = '';
            hero.style.setProperty('--pull', '0');
            pull = 0;
        };
        const atTop = () => window.scrollY <= 0 && !mirrored && !busy() && performance.now() >= coolUntil;
        hero.addEventListener('touchstart', (e) => { startY = atTop() ? e.touches[0].clientY : null; }, { passive: true });
        hero.addEventListener('touchmove', (e) => {
            if (startY == null || !atTop()) return;
            const d = e.touches[0].clientY - startY;
            pull = Math.max(0, d); show();
            if (pull > THRESH) { startY = null; charge(); }
        }, { passive: true });
        hero.addEventListener('touchend', () => { if (startY != null) { startY = null; release(); } }, { passive: true });
        addEventListener('wheel', (e) => {
            if (!atTop() || e.deltaY >= 0) return;
            pull += Math.min(60, -e.deltaY) * 0.35; show();
            clearTimeout(relax); relax = setTimeout(release, 260);
            if (pull > THRESH) { clearTimeout(relax); charge(); }
        }, { passive: true });

        async function flip() {
            if (mirrored) return; mirrored = true;
            release();
            document.body.classList.add('mirroring');
            const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
            hero.classList.add('mirror');
            const sub = $('.hero-sub', hero), oldSub = sub?.textContent;
            await sleep(reduce ? 0 : 900);
            if (sub) sub.textContent = '반대편의 나도, 같은 바다를 봅니다.';
            const done = whisper(['수면 아래, 반대편의 세계.', '거기서도 누군가\n이 바다를 보고 있어요.'], 2400);
            setTimeout(() => window.MDPGems?.give('O'), 5200);
            let back;
            const leave = new Promise(r => { back = r; });
            const tapBack = () => back();
            setTimeout(() => hero.addEventListener('click', tapBack, { once: true }), 600);
            await Promise.race([done.then(() => sleep(400)), leave]);
            hero.removeEventListener('click', tapBack);
            hero.classList.remove('mirror'); hero.classList.add('unmirror');
            await sleep(reduce ? 0 : 900);
            if (sub) sub.textContent = oldSub;
            await sleep(reduce ? 0 : 700);
            hero.classList.remove('unmirror');
            document.body.classList.remove('mirroring'); document.body.style.overflow = prev;
            mirrored = false;
        }
    })();
})();
