/* MOBYDEEEP secret game — INK (먹물 탈출).
 * Secret entry: now and then (about once a minute) a small squid darts across the screen.
 *   Catch it with a tap — it squirts its ink and the game opens.   Previews: ?squid (squid in 2 s) · ?ink (game)
 * Game: the sea is buried under ink. Rub it away with your finger and find the 10 whale tails hidden on the
 *   sea floor before time runs out — tap a tail once you can see it. The ink slowly drifts back,
 *   and the squid squirts fresh clouds now and then.
 */
(() => {
    const K = window.EggKit; if (!K) return;
    const { clamp, buzz, busy, reduce, store, C } = K;
    const BEST_KEY = 'mobydeeep.ink.best';

    document.head.insertAdjacentHTML('beforeend', `<style id="ink-style">
    .ink-squid {
        position: fixed; left: 0; top: 0; z-index: 140; width: 56px; height: 56px; margin: -28px 0 0 -28px; padding: 6px;
        border: 0; background: none; cursor: pointer; -webkit-tap-highlight-color: transparent; touch-action: manipulation; display: none;
    }
    .ink-squid svg { width: 100%; height: 100%; display: block; overflow: visible; filter: drop-shadow(0 2px 6px rgba(11,29,58,.25)); }
    .is-night .ink-squid svg { filter: drop-shadow(0 0 6px rgba(141,188,240,.8)); }
    .ink-burst { position: fixed; z-index: 310; width: 20px; height: 20px; margin: -10px 0 0 -10px; border-radius: 50%; pointer-events: none;
        background: radial-gradient(circle, #050a16 0 55%, rgba(5,10,22,.85) 70%, rgba(5,10,22,0) 72%); }
    </style>`);

    // ---------- the squid ----------
    const squid = document.createElement('button');
    squid.type = 'button'; squid.className = 'ink-squid'; squid.setAttribute('aria-label', '지나가는 오징어');
    squid.innerHTML = `<svg viewBox="0 0 44 44" aria-hidden="true"><defs><linearGradient id="inkG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8dbcf0"/><stop offset=".5" stop-color="#4f8fdc"/><stop offset="1" stop-color="#1f4f94"/></linearGradient></defs>
        <g class="ink-body"><path d="M40 22 L28 14.5 C20 11 10 13.5 8 22 C10 30.5 20 33 28 29.5 Z" fill="url(#inkG)"/>
        <path d="M40 22 L44 16 L44 28 Z" fill="#4f8fdc"/>
        <path d="M8 18.5 C3 17 1 14 -2 13 M8 20.5 C3 20 0 19 -4 19.5 M8 23.5 C3 24 0 25 -4 24.5 M8 25.5 C3 27 1 30 -2 31" stroke="#4f8fdc" stroke-width="1.8" stroke-linecap="round" fill="none"/>
        <circle cx="13.5" cy="20" r="2.4" fill="#fff"/><circle cx="13" cy="20" r="1.2" fill="#0b1d3a"/></g></svg>`;
    document.body.appendChild(squid);
    let swim = null;
    function launch() {
        if (swim || busy() || document.hidden) return schedule();
        const dir = Math.random() < .5 ? 1 : -1, W = innerWidth, H = innerHeight;
        const y0 = H * (0.25 + Math.random() * 0.5), dur = reduce ? 4200 : 2600 + Math.random() * 700, t0 = performance.now();
        squid.style.display = 'block';
        // the svg faces left (head right): flip when swimming left
        squid.querySelector('svg').style.transform = dir > 0 ? 'scaleX(-1)' : '';
        swim = { dir, y0, dur, t0, x: 0, y: 0 };
        const step = (now) => {
            if (!swim) return;
            const k = (now - t0) / dur;
            if (k >= 1) { squid.style.display = 'none'; swim = null; return schedule(); }
            // squids move in jets: quick bursts, then glide
            const jet = k + 0.05 * Math.sin(k * Math.PI * 8);
            swim.x = dir > 0 ? -40 + (W + 80) * jet : W + 40 - (W + 80) * jet;
            swim.y = y0 + Math.sin(k * Math.PI * 2) * 30;
            squid.style.transform = `translate(${swim.x}px, ${swim.y}px)`;
            requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    }
    let schedT = 0;
    function schedule(ms) { clearTimeout(schedT); schedT = setTimeout(launch, ms ?? (45000 + Math.random() * 55000)); }
    schedule(K.q('squid') ? 2000 : 25000 + Math.random() * 25000);
    squid.addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        if (!swim) return;
        const x = swim.x, y = swim.y; swim = null; squid.style.display = 'none';
        buzz([30, 30, 60]);
        const b = document.createElement('div'); b.className = 'ink-burst'; b.style.left = x + 'px'; b.style.top = y + 'px';
        document.body.appendChild(b);
        const s = Math.hypot(innerWidth, innerHeight) / 10;
        if (b.animate && !reduce) b.animate([{ transform: 'scale(1)' }, { transform: `scale(${s})` }], { duration: 900, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' }).onfinish = () => { game(); setTimeout(() => b.remove(), 600); };
        else { game(); b.remove(); }
    });

    // ---------- the game ----------
    const TOTAL = 10, TIME = 70;
    function game() {
        if (document.querySelector('dialog.egg')) return;
        const g = K.open({ label: '먹물 탈출 미니게임', bg: '#050a16', fade: 0.4 });
        g.hud('INK', '먹물 탈출', '');
        let state = 'intro', left = TIME, got = 0, tails = [], puffs = [], sparks = [], squidT = 8;
        let ink = null, ix = null, sea = null;
        const R = () => Math.max(26, Math.min(g.W, g.H) * 0.085);         // finger brush radius

        function buildSea() {
            const { W, H, dpr } = g;
            sea = document.createElement('canvas'); sea.width = W * dpr; sea.height = H * dpr;
            const s = sea.getContext('2d'); s.setTransform(dpr, 0, 0, dpr, 0, 0);
            const bg = s.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#4f8fdc'); bg.addColorStop(.6, '#2f6fc4'); bg.addColorStop(1, '#1f4f94');
            s.fillStyle = bg; s.fillRect(0, 0, W, H);
            for (let i = 0; i < 4; i++) {                                   // light shafts
                const x = W * (0.1 + i * 0.28), gr = s.createLinearGradient(0, 0, 0, H * .8); gr.addColorStop(0, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
                s.fillStyle = gr; s.beginPath(); s.moveTo(x - 20, 0); s.lineTo(x + 30, 0); s.lineTo(x + 110, H * .8); s.lineTo(x - 50, H * .8); s.fill();
            }
            // sand dunes + rocks + seaweed
            s.fillStyle = '#e9d9b6';
            s.beginPath(); s.moveTo(0, H * .8);
            for (let x = 0; x <= W; x += 10) s.lineTo(x, H * .8 + Math.sin(x * .012) * 14 + Math.sin(x * .031) * 6);
            s.lineTo(W, H); s.lineTo(0, H); s.fill();
            for (let i = 0; i < 9; i++) {
                const x = Math.random() * W, y = H * (0.35 + Math.random() * 0.5), r = 18 + Math.random() * 40;
                const rg = s.createRadialGradient(x - r * .3, y - r * .4, r * .1, x, y, r); rg.addColorStop(0, '#3a6fb8'); rg.addColorStop(1, '#163a6e');
                s.fillStyle = rg; s.beginPath(); s.ellipse(x, y, r, r * .7, 0, 0, 6.283); s.fill();
            }
            for (let i = 0; i < 22; i++) {
                const x = Math.random() * W, y = H * (0.78 + Math.random() * .2), h = 30 + Math.random() * 70;
                s.strokeStyle = Math.random() < .5 ? 'rgba(98,214,198,.8)' : 'rgba(60,160,120,.8)'; s.lineWidth = 3; s.lineCap = 'round';
                s.beginPath(); s.moveTo(x, y); s.bezierCurveTo(x + 10, y - h * .3, x - 10, y - h * .6, x + 4, y - h); s.stroke();
            }
            for (let i = 0; i < 40; i++) { s.fillStyle = 'rgba(255,255,255,.25)'; s.beginPath(); s.arc(Math.random() * W, Math.random() * H, Math.random() * 2, 0, 6.283); s.fill(); }
        }
        function buildInk() {
            const { W, H } = g, sc = 0.5;                                    // ink at half resolution, scaled up soft
            ink = document.createElement('canvas'); ink.width = Math.ceil(W * sc); ink.height = Math.ceil(H * sc);
            ix = ink.getContext('2d'); ix.setTransform(sc, 0, 0, sc, 0, 0);
            ix.fillStyle = '#050a16'; ix.fillRect(0, 0, W, H);
            for (let i = 0; i < 60; i++) {                                   // a little texture in the ink
                const x = Math.random() * W, y = Math.random() * H, r = 30 + Math.random() * 90, gr = ix.createRadialGradient(x, y, 0, x, y, r);
                gr.addColorStop(0, 'rgba(20,30,60,.5)'); gr.addColorStop(1, 'rgba(20,30,60,0)'); ix.fillStyle = gr; ix.fillRect(x - r, y - r, r * 2, r * 2);
            }
            ink.sc = sc;
        }
        function placeTails() {
            const { W, H } = g; tails = [];
            let guard = 0;
            while (tails.length < TOTAL && guard++ < 500) {
                const x = W * (0.08 + Math.random() * 0.84), y = H * (0.16 + Math.random() * 0.76);
                if (tails.some(t => Math.hypot(t.x - x, t.y - y) < Math.min(W, H) * 0.16)) continue;
                tails.push({ x, y, s: 0.8 + Math.random() * 0.5, rot: (Math.random() - .5) * .9, found: 0 });
            }
        }
        function erase(x, y, r) {
            ix.save(); ix.globalCompositeOperation = 'destination-out';
            const gr = ix.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(0,0,0,.9)'); gr.addColorStop(.6, 'rgba(0,0,0,.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
            ix.fillStyle = gr; ix.beginPath(); ix.arc(x, y, r, 0, 6.283); ix.fill(); ix.restore();
        }
        function inkAt(x, y) {
            const d = ix.getImageData(Math.floor(x * ink.sc), Math.floor(y * ink.sc), 1, 1).data; return d[3] / 255;
        }
        function puff(x, y, r) {
            puffs.push({ x, y, r, k: 0 });
            ix.save(); const gr = ix.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(5,10,22,1)'); gr.addColorStop(.7, 'rgba(5,10,22,.85)'); gr.addColorStop(1, 'rgba(5,10,22,0)');
            ix.fillStyle = gr; ix.beginPath(); ix.arc(x, y, r, 0, 6.283); ix.fill(); ix.restore();
        }
        g.onresize = () => { if (sea) { buildSea(); buildInk(); placeTails(); } };

        // ---- input: rub to wipe, tap to pick ----
        let down = null, lastP = null;
        g.dlg.addEventListener('pointerdown', (e) => {
            if (state !== 'play' || e.target.closest('button, .eg-panel')) return;
            down = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 }; lastP = { x: e.clientX, y: e.clientY };
            erase(e.clientX, e.clientY, R());
        });
        g.dlg.addEventListener('pointermove', (e) => {
            if (state !== 'play' || !lastP) return;
            const d = Math.hypot(e.clientX - lastP.x, e.clientY - lastP.y), n = Math.ceil(d / 8);
            for (let i = 1; i <= n; i++) erase(lastP.x + (e.clientX - lastP.x) * i / n, lastP.y + (e.clientY - lastP.y) * i / n, R());
            if (down) down.moved += d;
            lastP = { x: e.clientX, y: e.clientY };
        });
        const up = (e) => {
            if (down && state === 'play' && down.moved < 14 && performance.now() - down.t < 400) pick(e.clientX, e.clientY);
            down = null; lastP = null;
        };
        g.dlg.addEventListener('pointerup', up); g.dlg.addEventListener('pointercancel', () => { down = null; lastP = null; });

        function pick(x, y) {
            const hit = tails.find(t => !t.found && Math.hypot(t.x - x, t.y - y) < 30 * t.s + 10);
            if (!hit) return;
            if (inkAt(hit.x, hit.y) > 0.55) return;                         // you have to see it first
            hit.found = 1; got++; buzz(25);
            for (let i = 0; i < 14; i++) sparks.push({ x: hit.x, y: hit.y, vx: (Math.random() - .5) * 220, vy: (Math.random() - .5) * 220, k: 0 });
            if (got >= TOTAL) end(true);
        }
        function end(win) {
            state = 'end';
            const used = TIME - left, best = store.get(BEST_KEY, 0);
            const isNew = win && (!best || used < best); if (isNew) store.set(BEST_KEY, used);
            if (win) K.award('ink');
            const p = g.panel(`<p class="eg-kicker">${win ? 'INK CLEARED' : 'TIME UP'}</p>
                <p class="eg-big">${got} / ${TOTAL}</p>
                <p class="eg-small">${win ? `${used.toFixed(1)}초 만에 모두 찾았어요${isNew ? ' · 새 기록!' : best ? ` · 최고 ${best.toFixed(1)}초` : ''}` : '먹물이 다시 바다를 덮었어요'}</p>
                ${win ? '<p class="eg-hint">먹물이 걷히자 반짝이는 보석 <b>E</b>가 보여요.<br><small style="opacity:.7">게임을 닫으면 보석함으로 날아가요.</small></p>' : ''}
                <div class="eg-actions"><button type="button" class="btn btn-ghost eg-quit">수면으로</button><button type="button" class="btn btn-primary eg-again">다시</button></div>`);
            p.querySelector('.eg-quit').addEventListener('click', () => g.close());
            p.querySelector('.eg-again').addEventListener('click', start);
        }
        function start() {
            g.clearPanels(); buildSea(); buildInk(); placeTails();
            got = 0; left = TIME; squidT = 9; puffs = []; sparks = []; state = 'play';
            g.toast('RUB THE INK', '문질러 먹물을 걷고, 보이는 꼬리를 눌러요');
        }

        // ---- the whale tail mark ----
        function tail(ctx, t, glow) {
            ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(t.rot); ctx.scale(t.s, t.s);
            if (glow) { ctx.shadowColor = 'rgba(220,236,255,1)'; ctx.shadowBlur = 18; }
            const gr = ctx.createLinearGradient(-20, -16, 20, 20); gr.addColorStop(0, '#dce8ff'); gr.addColorStop(.5, '#8dbcf0'); gr.addColorStop(1, '#4f8fdc');
            ctx.fillStyle = gr;
            // a whale's flukes, like the tail mark
            ctx.beginPath(); ctx.moveTo(0, 4); ctx.bezierCurveTo(-4, -6, -16, -13, -24, -9); ctx.bezierCurveTo(-21, -4, -16, 2, -9, 5); ctx.bezierCurveTo(-5, 6, -2, 7, 0, 10); ctx.closePath(); ctx.fill();
            ctx.beginPath(); ctx.moveTo(1, 4); ctx.bezierCurveTo(5, -6, 17, -13, 25, -9); ctx.bezierCurveTo(22, -4, 17, 2, 10, 5); ctx.bezierCurveTo(6, 6, 3, 7, 1, 10); ctx.closePath(); ctx.fill();
            ctx.beginPath(); ctx.moveTo(-2.5, 8); ctx.quadraticCurveTo(0.5, 16, -1, 24); ctx.lineTo(3, 24); ctx.quadraticCurveTo(2, 16, 3.5, 8); ctx.closePath(); ctx.fill();
            ctx.restore();
        }

        g.loop((dt, tm) => {
            const { ctx, W, H } = g;
            if (!sea) { buildSea(); buildInk(); placeTails(); }
            ctx.drawImage(sea, 0, 0, W, H);
            for (const t of tails) {
                if (t.found) { t.found = Math.min(2, t.found + dt); if (t.found < 1.6) { ctx.globalAlpha = 1 - (t.found - 1) / .6; tail(ctx, { ...t, y: t.y - (t.found - 1) * 40 }, true); ctx.globalAlpha = 1; } }
                else tail(ctx, t, false);
            }
            if (state === 'play') {
                left -= dt; if (left <= 0) { left = 0; end(false); }
                // the ink drifts back
                ix.fillStyle = `rgba(5,10,22,${0.18 * dt})`; ix.fillRect(0, 0, W, H);
                squidT -= dt;
                if (squidT <= 0) { squidT = 6 + Math.random() * 5; puff(W * (.15 + Math.random() * .7), H * (.2 + Math.random() * .6), Math.min(W, H) * (.16 + Math.random() * .1)); buzz(15); }
            }
            ctx.drawImage(ink, 0, 0, W, H);
            for (const p of puffs) {                                          // a quick dark bloom where the squid squirts
                p.k += dt * 1.5; if (p.k > 1) continue;
                ctx.fillStyle = `rgba(5,10,22,${(1 - p.k) * .6})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.6 + p.k * .6), 0, 6.283); ctx.fill();
            }
            puffs = puffs.filter(p => p.k <= 1);
            for (const s of sparks) {
                s.k += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= .94; s.vy *= .94;
                ctx.fillStyle = `rgba(220,236,255,${Math.max(0, 1 - s.k * 1.4)})`; ctx.beginPath(); ctx.arc(s.x, s.y, 2.2, 0, 6.283); ctx.fill();
            }
            sparks = sparks.filter(s => s.k < 1);
            g.hud(null, null, `${got} / ${TOTAL}<br><span style="font-size:.8rem;opacity:.75">${Math.ceil(left)}s</span>`);
        });

        const p = g.panel(`<p class="eg-kicker">INK</p><p class="eg-title">먹물 탈출</p>
            <p class="eg-text">오징어가 바다를 먹물로 덮어 버렸어요.<br>손가락으로 문질러 먹물을 걷고,<br>숨은 고래 꼬리 ${TOTAL}개를 찾아 눌러 주세요.</p>
            <p class="eg-small">먹물은 천천히 다시 퍼져요 · 제한 시간 ${TIME}초</p>
            <div class="eg-actions"><button type="button" class="btn btn-primary eg-go">시작</button></div>`);
        p.querySelector('.eg-go').addEventListener('click', start);
    }

    if (K.q('ink')) setTimeout(game, 900);
    (window.MDPGames ||= {}).ink = (x, y) => game(x, y);
})();
