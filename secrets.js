/* MOBYDEEEP secrets (night sea + rewind).
 * 1) Midnight sea: between 00:00 and 04:00 (visitor's local time) the hero becomes a night sea —
 *    stars, a moon path on the water and glowing plankton. Preview any time with ?night (or force day with ?day).
 *    The moon is tonight's real moon phase; on a full-moon night a whale leaps once across it.
 *    Preview a phase with ?moon=0.5 (0 new · 0.25 first quarter · 0.5 full · 0.75 last quarter).
 * 2) Rewind: turn the clock on the RE:LIVE poster backwards one full turn (or type r-e-w-i-n-d).
 *    The page rewinds like an old tape to the top and replays the first scene — déjà vu.
 */
(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const root = document.documentElement;

    // =====================================================================
    // 1) Midnight sea
    // =====================================================================
    // tonight's moon: 0 = new, 0.5 = full (synodic month from a known new moon, 2000-01-06 18:14 UTC)
    function moonPhase() {
        const q = location.search.match(/[?&]moon=([\d.]+)/);
        if (q) return Math.min(0.999, Math.max(0, +q[1]));
        const SYN = 29.530588853, ref = Date.UTC(2000, 0, 6, 18, 14);
        const age = (((Date.now() - ref) / 864e5) % SYN + SYN) % SYN;
        return age / SYN;
    }
    const PHASES = [[0.03, 'NEW MOON'], [0.22, 'WAXING CRESCENT'], [0.28, 'FIRST QUARTER'], [0.47, 'WAXING GIBBOUS'], [0.53, 'FULL MOON'], [0.72, 'WANING GIBBOUS'], [0.78, 'LAST QUARTER'], [0.97, 'WANING CRESCENT'], [1, 'NEW MOON']];
    const phaseName = (p) => PHASES.find(([lim]) => p <= lim)[1];

    function nightSea() {
        if (!root.classList.contains('is-night')) return;
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#06122a');
        const hero = document.getElementById('hero');
        const sea = hero.querySelector('.hero-sea');
        const sub = hero.querySelector('.hero-sub');
        if (sub && !hero.querySelector('.night-note')) {
            const note = document.createElement('p');
            note.className = 'night-note reveal visible';
            note.textContent = 'MIDNIGHT SEA · ' + phaseName(moonPhase());
            sub.after(note);
        }

        const cv = document.createElement('canvas');
        cv.className = 'night-canvas';
        cv.setAttribute('aria-hidden', 'true');
        sea.after(cv);
        const ctx = cv.getContext('2d');
        let W = 0, H = 0, seaTop = 0, dpr = 1, stars = [], glints = [], plankton = [], shoot = null, nextShoot = 3;
        const phase = moonPhase(), illum = (1 - Math.cos(2 * Math.PI * phase)) / 2;
        const fullMoon = illum > 0.985;
        let jump = null, jumped = false, splash = [];
        // whale silhouette (the tail mark, filled dark) for the full-moon leap
        const tailImg = new Image(); tailImg.src = 'assets/tail.png';
        const sil = document.createElement('canvas');
        tailImg.onload = () => {
            sil.width = tailImg.naturalWidth; sil.height = tailImg.naturalHeight;
            const s = sil.getContext('2d'); s.drawImage(tailImg, 0, 0);
            s.globalCompositeOperation = 'source-in'; s.fillStyle = '#030a1a'; s.fillRect(0, 0, sil.width, sil.height);
        };
        const rnd = (a, b) => a + Math.random() * (b - a);

        function layout() {
            dpr = Math.min(devicePixelRatio || 1, 2);
            W = hero.clientWidth; H = hero.clientHeight;
            seaTop = sea.offsetTop + 60;
            cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            const n = Math.round(Math.min(160, W * seaTop / 6500));
            stars = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * seaTop * 0.95, r: rnd(0.4, 1.5), p: Math.random() * 6.28, s: rnd(0.6, 2.2) }));
            glints = Array.from({ length: 46 }, () => ({ d: Math.random(), o: rnd(-1, 1), p: Math.random() * 6.28, s: rnd(1.5, 4) }));
            plankton = Array.from({ length: Math.round(W / 22) }, () => ({ x: Math.random() * W, y: rnd(seaTop + 20, H), r: rnd(0.8, 2.2), p: Math.random() * 6.28, vx: rnd(-6, 6), vy: rnd(-10, -3) }));
        }
        const moon = () => W < 720
            ? { x: W * 0.84, y: 100, r: 18 }
            : { x: W * 0.72, y: Math.max(115, seaTop * 0.16), r: Math.max(22, Math.min(38, W * 0.028)) };

        // full moon: once per visit a whale leaps through the moonlight
        function drawJump(t, m) {
            if (!jumped && t > 6) { jumped = true; jump = { t0: t }; }
            if (jump) {
                const k = (t - jump.t0) / 2.6;
                if (k >= 1) { jump = null; }
                else {
                    const x0 = m.x - Math.min(150, W * 0.2), x1 = m.x + Math.min(150, W * 0.2), base = seaTop + 26;
                    const x = x0 + (x1 - x0) * k, y = base - Math.sin(Math.PI * k) * (base - m.y + m.r * 0.6);
                    const ang = Math.atan2(-Math.PI * Math.cos(Math.PI * k) * (base - m.y + m.r * 0.6), x1 - x0);
                    const L = Math.max(46, Math.min(80, W * 0.06));
                    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
                    ctx.fillStyle = '#030a1a';
                    ctx.beginPath();                                        // body: a long soft teardrop
                    ctx.moveTo(L * 0.55, 0);
                    ctx.quadraticCurveTo(L * 0.45, -L * 0.2, 0, -L * 0.17);
                    ctx.quadraticCurveTo(-L * 0.4, -L * 0.12, -L * 0.62, -L * 0.02);
                    ctx.lineTo(-L * 0.62, L * 0.03);
                    ctx.quadraticCurveTo(-L * 0.35, L * 0.14, 0, L * 0.15);
                    ctx.quadraticCurveTo(L * 0.45, L * 0.16, L * 0.55, 0);
                    ctx.fill();
                    if (sil.width) {                                        // the MOBYDEEEP tail as its fluke
                        ctx.translate(-L * 0.62, 0); ctx.rotate(-Math.PI / 2);
                        const fw = L * 0.62, fh = fw * sil.height / sil.width;
                        ctx.drawImage(sil, -fw / 2, -fh * 0.92, fw, fh);
                    }
                    ctx.restore();
                    if (k > 0.04 && k < 0.08 || k > 0.9 && k < 0.94) for (let i = 0; i < 4; i++) splash.push({ x: k < 0.5 ? x0 : x1, y: base, vx: (Math.random() - 0.5) * 70, vy: -40 - Math.random() * 70, t: 0 });
                }
            }
            for (const s of splash) { s.t += 1 / 60; s.x += s.vx / 60; s.vy += 160 / 60; s.y += s.vy / 60; }
            splash = splash.filter(s => s.t < 1.1);
            ctx.fillStyle = 'rgba(230,240,255,.8)';
            for (const s of splash) { ctx.globalAlpha = 1 - s.t / 1.1; ctx.beginPath(); ctx.arc(s.x, s.y, 1.6, 0, 6.283); ctx.fill(); }
            ctx.globalAlpha = 1;
        }

        function draw(t) {
            ctx.clearRect(0, 0, W, H);
            const m = moon();
            // stars
            for (const s of stars) {
                const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.s + s.p));
                ctx.fillStyle = `rgba(230,239,255,${a * 0.9})`;
                ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fill();
            }
            // shooting star
            if (!shoot && t > nextShoot) { shoot = { x: rnd(W * 0.1, W * 0.7), y: rnd(20, seaTop * 0.4), t: 0 }; nextShoot = t + rnd(6, 12); }
            if (shoot) {
                shoot.t += 1 / 60;
                const k = shoot.t / 0.9, x = shoot.x + k * 260, y = shoot.y + k * 110;
                const g = ctx.createLinearGradient(x - 90, y - 38, x, y);
                g.addColorStop(0, 'rgba(230,239,255,0)'); g.addColorStop(1, `rgba(230,239,255,${0.9 * (1 - k)})`);
                ctx.strokeStyle = g; ctx.lineWidth = 1.4;
                ctx.beginPath(); ctx.moveTo(x - 90, y - 38); ctx.lineTo(x, y); ctx.stroke();
                if (k >= 1) shoot = null;
            }
            // moon + halo, in tonight's phase
            const halo = ctx.createRadialGradient(m.x, m.y, m.r * 0.8, m.x, m.y, m.r * 5);
            halo.addColorStop(0, `rgba(220,232,255,${0.06 + 0.28 * illum})`); halo.addColorStop(1, 'rgba(141,188,240,0)');
            ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(m.x, m.y, m.r * 5, 0, 6.283); ctx.fill();
            ctx.fillStyle = 'rgba(200,215,240,.07)';                         // earthshine on the dark side
            ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, 6.283); ctx.fill();
            if (illum > 0.02) {
                const face = ctx.createRadialGradient(m.x - m.r * 0.3, m.y - m.r * 0.3, m.r * 0.1, m.x, m.y, m.r);
                face.addColorStop(0, '#fffdf3'); face.addColorStop(0.6, '#eef2fd'); face.addColorStop(1, '#c9d6f2');
                ctx.fillStyle = face;
                const waxing = phase < 0.5, k = Math.cos(2 * Math.PI * phase);
                ctx.beginPath();
                ctx.arc(m.x, m.y, m.r, -Math.PI / 2, Math.PI / 2, !waxing);
                ctx.ellipse(m.x, m.y, m.r * Math.abs(k), m.r, 0, Math.PI / 2, -Math.PI / 2, waxing ? k > 0 : k < 0);
                ctx.fill();
            }
            if (fullMoon) drawJump(t, m);
            // moon path on the water: flickering glints, wider towards the viewer
            for (const gl of glints) {
                const y = seaTop + gl.d * (H - seaTop);
                const spread = 14 + gl.d * gl.d * W * 0.16;
                const x = m.x + gl.o * spread;
                const a = Math.max(0, Math.sin(t * gl.s + gl.p)) * (0.25 + 0.55 * (1 - Math.abs(gl.o))) * (0.5 + 0.5 * gl.d) * (0.15 + 0.85 * illum);
                ctx.fillStyle = `rgba(255,250,232,${a})`;
                ctx.beginPath(); ctx.ellipse(x, y, 6 + gl.d * 26, 1 + gl.d * 1.6, 0, 0, 6.283); ctx.fill();
            }
            // glowing plankton drifting in the sea
            for (const p of plankton) {
                p.x += p.vx / 60; p.y += p.vy / 60;
                if (p.y < seaTop || p.x < -10 || p.x > W + 10) { p.y = H + 5; p.x = Math.random() * W; }
                const a = 0.25 + 0.6 * (0.5 + 0.5 * Math.sin(t * 2 + p.p));
                const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 5);
                g.addColorStop(0, `rgba(170,225,255,${a})`); g.addColorStop(1, 'rgba(141,188,240,0)');
                ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 5, 0, 6.283); ctx.fill();
            }
        }

        layout();
        window.addEventListener('resize', layout);
        if (reduce) { draw(1); return; }
        let raf = 0, visible = true;
        const loop = (ms) => { draw(ms / 1000); raf = requestAnimationFrame(loop); };
        new IntersectionObserver(([e]) => {
            visible = e.isIntersecting;
            cancelAnimationFrame(raf);
            if (visible) raf = requestAnimationFrame(loop);
        }).observe(hero);
    }

    // =====================================================================
    // 2) Rewind déjà vu
    // =====================================================================
    const LINES = [
        '이 장면, 본 적 있지 않나요?',
        '또 뵙네요.',
        '기억을 믿을 수 없다면,\n우리는 무엇으로 자신을 정의할 수 있을까요?',
        '지금 할 수 있는 일은,\n이 삶을 사는 것뿐.'
    ];
    const COUNT_KEY = 'mobydeeep.rewind.count';
    const getCount = () => { try { return +localStorage.getItem(COUNT_KEY) || 0; } catch { return 0; } };
    const setCount = (n) => { try { localStorage.setItem(COUNT_KEY, String(n)); } catch { } };
    let busy = false;

    const pad = (n) => String(Math.max(0, Math.floor(n))).padStart(2, '0');
    const tc = (sec) => `${pad(sec / 3600)}:${pad((sec % 3600) / 60)}:${pad(sec % 60)}`;

    function replayHero() {
        const hero = document.getElementById('hero');
        const els = [...hero.querySelectorAll('.reveal')];
        els.forEach(el => { el.style.transition = 'none'; el.classList.remove('visible'); });
        void hero.offsetWidth;
        els.forEach((el, i) => {
            el.style.transition = '';
            setTimeout(() => el.classList.add('visible'), 250 + i * 110);
        });
        hero.querySelectorAll('.count').forEach(el => {
            const to = +el.dataset.to; el.textContent = '0';
            const start = performance.now() + 900;
            const step = (t) => {
                const p = Math.min(Math.max((t - start) / 1400, 0), 1);
                el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3)));
                if (p < 1) requestAnimationFrame(step);
            };
            requestAnimationFrame(step);
        });
    }

    function rewind() {
        if (busy || document.querySelector('dialog[open]') || !document.getElementById('deep')?.hidden) return;
        busy = true;
        const n = getCount(); setCount(n + 1);
        const line = LINES[n < LINES.length ? n : 2 + (n % 2)];   // after the 4th time, keep alternating the last two

        const vhs = document.createElement('div');
        vhs.className = 'vhs';
        vhs.setAttribute('aria-live', 'polite');
        vhs.innerHTML = `<div class="vhs-lines"></div><div class="vhs-band"></div>
            <p class="vhs-osd"><b>◀◀ REWIND</b><span class="vhs-tc"></span></p>
            <div class="vhs-msg" hidden><span>RE:LIVE</span><p></p></div>`;
        document.body.appendChild(vhs);
        const osd = vhs.querySelector('.vhs-osd b'), tcEl = vhs.querySelector('.vhs-tc');
        const startY = window.scrollY;
        const total = Math.max(8, Math.round(startY / 22));                 // "tape seconds" shown on the counter
        const dur = reduce ? 0 : Math.min(2600, Math.max(1400, startY / 3));
        const t0 = performance.now();
        requestAnimationFrame(() => vhs.classList.add('on'));

        const finish = () => {
            window.scrollTo({ top: 0, behavior: 'instant' });
            osd.textContent = '▶ PLAY'; tcEl.textContent = tc(0);
            vhs.classList.add('play');
            replayHero();
            const msg = vhs.querySelector('.vhs-msg');
            msg.querySelector('p').textContent = line;
            setTimeout(() => { msg.hidden = false; }, reduce ? 0 : 700);
            setTimeout(() => vhs.classList.add('fade'), reduce ? 3500 : 4600);
            setTimeout(() => { vhs.remove(); busy = false; setTimeout(() => window.MDPGems?.give('E3'), 1200); }, reduce ? 3800 : 5600);
        };
        if (!dur) { finish(); return; }
        const step = (now) => {
            const k = Math.min(1, (now - t0) / dur);
            const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
            const jitter = k < 0.95 ? (Math.random() - 0.5) * 14 : 0;
            window.scrollTo({ top: Math.max(0, startY * (1 - e) + jitter), behavior: 'instant' });
            tcEl.textContent = tc(total * (1 - e));
            if (k < 1) requestAnimationFrame(step); else finish();
        };
        requestAnimationFrame(step);
    }

    // turning the clock on the RE:LIVE poster
    function clockGesture() {
        const card = document.querySelector('[data-story="rewind"]');
        const svg = card?.querySelector('.poster svg');
        const hand = svg?.querySelector('.clock-hand');
        if (!card || !svg || !hand) return;
        const hit = document.createElement('div');
        hit.className = 'clock-hit';
        hit.setAttribute('aria-hidden', 'true');
        card.querySelector('.poster').appendChild(hit);

        const place = () => {
            const m = svg.getScreenCTM(), pr = card.querySelector('.poster').getBoundingClientRect();
            if (!m) return;
            const c = new DOMPoint(138, 100).matrixTransform(m), e = new DOMPoint(138 + 79, 100).matrixTransform(m);
            const r = Math.hypot(e.x - c.x, e.y - c.y);
            Object.assign(hit.style, { left: (c.x - pr.left - r) + 'px', top: (c.y - pr.top - r) + 'px', width: r * 2 + 'px', height: r * 2 + 'px' });
        };
        place(); window.addEventListener('resize', place); window.addEventListener('load', place);
        new IntersectionObserver(([e]) => { if (e.isIntersecting) place(); }).observe(card);

        let drag = null, angle = 0, dragged = false, spring = 0;
        const setHand = (deg) => hand.setAttribute('transform', `rotate(${deg} 138 100)`);
        const center = () => { const r = hit.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };

        hit.addEventListener('pointerdown', (e) => {
            cancelAnimationFrame(spring);
            const c = center();
            drag = { id: e.pointerId, a: Math.atan2(e.clientY - c.y, e.clientX - c.x), c };
            dragged = false;
            hit.setPointerCapture?.(e.pointerId);
            card.classList.add('turning');
        });
        hit.addEventListener('pointermove', (e) => {
            if (!drag || drag.id !== e.pointerId) return;
            const a = Math.atan2(e.clientY - drag.c.y, e.clientX - drag.c.x);
            let d = a - drag.a; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
            drag.a = a; angle += d * 180 / Math.PI;
            if (Math.abs(angle) > 12) dragged = true;
            setHand(angle);
            if (angle <= -330) { drag = null; card.classList.remove('turning'); springBack(true); rewind(); }
        });
        const end = (e) => {
            if (!drag || drag.id !== e.pointerId) return;
            drag = null; card.classList.remove('turning'); springBack(false);
        };
        hit.addEventListener('pointerup', end);
        hit.addEventListener('pointercancel', end);
        // a real turn should not also open the reader
        hit.addEventListener('click', (e) => { if (dragged) { e.stopPropagation(); e.preventDefault(); dragged = false; } });

        function springBack(fast) {
            const from = angle, t0 = performance.now(), d = fast ? 900 : 600;
            const go = (now) => {
                const k = Math.min(1, (now - t0) / d), e = 1 - Math.pow(1 - k, 3);
                angle = from * (1 - e); setHand(angle);
                if (k < 1) spring = requestAnimationFrame(go); else angle = 0;
            };
            spring = requestAnimationFrame(go);
        }
    }

    // typing r-e-w-i-n-d also works
    let buf = '';
    window.addEventListener('keydown', (e) => {
        if (e.target.closest && e.target.closest('input, textarea, select')) return;
        buf = (buf + (e.key || '').toLowerCase()).slice(-6);
        if (buf === 'rewind') { buf = ''; rewind(); }
    });

    nightSea();
    clockGesture();
})();
