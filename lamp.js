/* MOBYDEEEP secret game — LAMP (심해 탐사등).
 * Secret entry: down in the abyss below the footer (keep pushing past the bottom of the page), sweep your light
 *   around — somewhere a pair of eyes blinks back. Tap them.   Preview: ?lamp
 * Game: pitch dark. Your finger is the lamp. Find the eight creatures of the deep and tap each one while it is
 *   in your light to add it to the field book. Some glow on their own; some hide from the light.
 */
(() => {
    const K = window.EggKit; if (!K) return;
    const { clamp, buzz, busy, reduce, store } = K;
    const BOOK_KEY = 'mobydeeep.lamp.book';

    document.head.insertAdjacentHTML('beforeend', `<style id="lamp-style">
    .lamp-eyes { position: absolute; left: 17%; top: 74%; z-index: 0; width: 54px; height: 34px; margin: -17px 0 0 -27px; padding: 0; border: 0; background: none; cursor: pointer; -webkit-tap-highlight-color: transparent; }
    .lamp-eyes i { position: absolute; top: 12px; width: 9px; height: 9px; border-radius: 50%; background: radial-gradient(circle at 40% 40%, #fff 0 25%, #ffe9a8 45%, #e0a83a 100%);
        box-shadow: 0 0 10px 2px rgba(255,220,140,.8); animation: lampBlink 5s infinite; }
    .lamp-eyes i:first-child { left: 10px; } .lamp-eyes i:last-child { right: 10px; }
    @keyframes lampBlink { 0%, 44%, 50%, 92%, 100% { transform: scaleY(1); } 47%, 95% { transform: scaleY(.1); } }
    .lamp-book { position: absolute; left: 0; right: 0; bottom: max(14px, env(safe-area-inset-bottom)); display: flex; justify-content: center; gap: 6px; z-index: 2; padding: 0 10px; flex-wrap: wrap; }
    .lamp-book button { width: 38px; height: 38px; border-radius: 12px; border: 1px solid rgba(220,236,255,.3); background: rgba(255,255,255,.05); color: rgba(220,236,255,.55); font-size: .8rem; font-family: var(--wide); cursor: pointer; padding: 0; }
    .lamp-book button.got { border-color: rgba(141,188,240,.9); background: rgba(141,188,240,.22); color: #fff; font-size: 1.05rem; }
    .lamp-card { position: absolute; left: 50%; top: 18%; transform: translateX(-50%); width: min(84vw, 320px); padding: 16px 18px; border-radius: 18px; z-index: 3; pointer-events: none;
        background: rgba(6,18,42,.86); border: 1px solid rgba(141,188,240,.45); color: #eef4ff; text-align: center; opacity: 0; transition: opacity .5s, transform .5s var(--ease); }
    .lamp-card.show { opacity: 1; transform: translateX(-50%) translateY(6px); }
    .lamp-card b { display: block; font-size: 1.1rem; } .lamp-card small { display: block; margin-top: 2px; font-family: var(--wide); font-size: .6rem; letter-spacing: .3em; opacity: .7; }
    .lamp-card p { margin: 8px 0 0; font-size: .84rem; line-height: 1.55; color: #c8d8f0; word-break: keep-all; }
    </style>`);

    // ---------- the eyes in the abyss ----------
    (function eyes() {
        const floor = document.querySelector('.abyss-floor');
        if (!floor) return setTimeout(eyes, 500);                           // mysteries.js builds the abyss
        const b = document.createElement('button'); b.type = 'button'; b.className = 'lamp-eyes'; b.setAttribute('aria-label', '어둠 속의 눈');
        b.innerHTML = '<i></i><i></i>';
        floor.insertBefore(b, floor.querySelector('.abyss-dark'));
        b.addEventListener('click', (e) => { e.stopPropagation(); if (busy()) return; buzz([20, 60, 20]); const r = b.getBoundingClientRect(); game(r.left + r.width / 2, r.top + r.height / 2); });
    })();

    // ---------- the creatures ----------
    // each: where it lives (a path over time), how big, whether it glows, how it behaves in the light, and how to draw it
    const CREW = [
        { id: 'angler', ko: '초롱아귀', en: 'ANGLERFISH', icon: '🏮', fact: '머리 위 낚싯대 끝의 불빛으로 먹이를 꾀어요. 어둠 속에선 불빛만 보여요.', r: 34, glow: true,
          at: (t, W, H) => [W * (.7 + .18 * Math.sin(t * .13)), H * (.62 + .08 * Math.sin(t * .21))] },
        { id: 'squid', ko: '대왕오징어', en: 'GIANT SQUID', icon: '🦑', fact: '눈이 축구공만 해요. 아주 가끔, 바닥 가까이를 천천히 지나가요.', r: 60,
          at: (t, W, H) => { const k = ((t * .035) % 1); return [W * (-.4 + k * 1.8), H * .84]; } },
        { id: 'siph', ko: '관해파리', en: 'SIPHONOPHORE', icon: '🪼', fact: '수많은 작은 개체가 사슬처럼 이어진 하나의 군체예요. 몸을 따라 빛이 흘러요.', r: 40, glow: true,
          at: (t, W, H) => [W * (.3 + .2 * Math.sin(t * .09)), H * (.28 + .05 * Math.sin(t * .3))] },
        { id: 'shrimp', ko: '심해새우', en: 'DEEP-SEA SHRIMP', icon: '🦐', fact: '빛을 받으면 바로 달아나요. 빠르게 비추고 바로 눌러야 해요.', r: 18, shy: true,
          at: null },
        { id: 'lily', ko: '바다나리', en: 'SEA LILY', icon: '🌸', fact: '줄기로 바닥에 서서 깃털 같은 팔로 떠다니는 먹이를 걸러 먹어요.', r: 30,
          at: (t, W, H) => [W * .52, H * .8] },
        { id: 'dumbo', ko: '덤보문어', en: 'DUMBO OCTOPUS', icon: '🐙', fact: '귀처럼 생긴 지느러미를 펄럭이며 헤엄쳐요. 가장 깊은 곳에 사는 문어예요.', r: 30,
          at: (t, W, H) => [W * (.5 + .32 * Math.sin(t * .17)), H * (.46 + .1 * Math.sin(t * .31))] },
        { id: 'lantern', ko: '샛비늘치', en: 'LANTERNFISH', icon: '✨', fact: '몸의 발광점으로 서로를 알아봐요. 밤마다 수면 가까이 올라왔다 내려가요.', r: 46, glow: true,
          at: (t, W, H) => [W * (.5 + .4 * Math.sin(t * .11 + 2)), H * (.18 + .06 * Math.sin(t * .4))] },
        { id: 'gulper', ko: '풍선장어', en: 'GULPER EEL', icon: '〰️', fact: '몸보다 큰 입을 풍선처럼 벌려요. 꼬리 끝이 분홍빛으로 깜빡여요.', r: 42, glow: true,
          at: (t, W, H) => { const k = ((t * .05 + .5) % 1); return [W * (1.3 - k * 1.6), H * (.38 + .12 * Math.sin(k * 6.283))]; } }
    ];

    function game(ox, oy) {
        if (document.querySelector('dialog.egg')) return;
        const g = K.open({ label: '심해 탐사등 미니게임', bg: '#010309', ox, oy });
        g.hud('LAMP', '심해 탐사등', '');
        const book = new Set(K.q('lamp') ? [] : store.get(BOOK_KEY, []));
        let state = 'intro', light = null, lightA = 0, lx = 0, ly = 0, shrimp = { x: .3, y: .62, vx: 0, vy: 0, lit: 0, flee: 0 }, cardT = 0;
        const snow = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), r: .4 + Math.random() * 1.2, s: .004 + Math.random() * .01 }));
        const bar = g.el(`<div class="lamp-book">${CREW.map((c, i) => `<button type="button" data-i="${i}" aria-label="${book.has(c.id) ? c.ko : '아직 못 찾은 생물'}">${i + 1}</button>`).join('')}</div>`);
        const card = g.el('<div class="lamp-card" aria-live="polite"></div>');
        const syncBar = () => [...bar.children].forEach((b, i) => { const got = book.has(CREW[i].id); b.classList.toggle('got', got); b.textContent = got ? CREW[i].icon : i + 1; });
        syncBar();
        const HINTS = ['아래쪽 어둠 속, 작은 등불 하나', '바닥 가까이를 아주 가끔 지나가는 큰 그림자', '위쪽에서 흐르는 빛의 사슬', '빛을 싫어하는 작은 것 — 비추자마자 눌러요', '바닥에 피어 있는 꽃 같은 것', '귀를 펄럭이는 둥근 머리', '수면 쪽에서 반짝이는 점들', '가로질러 지나가는 긴 꼬리의 분홍 불빛'];
        function showCard(c, hint) {
            card.innerHTML = hint ? `<b>${c.icon && book.has(c.id) ? c.icon + ' ' + c.ko : '???'}</b><p>${hint}</p>` : `<b>${c.icon} ${c.ko}</b><small>${c.en}</small><p>${c.fact}</p>`;
            card.classList.add('show'); clearTimeout(cardT); cardT = setTimeout(() => card.classList.remove('show'), hint ? 2600 : 4200);
        }
        bar.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.i; showCard(CREW[i], book.has(CREW[i].id) ? null : HINTS[i]); });

        const pos = (c, t) => c.id === 'shrimp' ? [shrimp.x * g.W, shrimp.y * g.H] : c.at(t, g.W, g.H);
        const R = () => Math.max(70, Math.min(g.W, g.H) * .2);
        let tNow = 0, down = null;
        g.dlg.addEventListener('pointerdown', (e) => {
            if (e.target.closest('button, .eg-panel, .lamp-book')) return;
            light = [e.clientX, e.clientY]; down = { x: e.clientX, y: e.clientY, t: performance.now() };
        });
        g.dlg.addEventListener('pointermove', (e) => { if (light || e.pointerType === 'mouse') light = [e.clientX, e.clientY]; });
        g.dlg.addEventListener('pointerup', (e) => {
            if (down && state === 'play' && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 16 && performance.now() - down.t < 450) tap(e.clientX, e.clientY);
            down = null; if (e.pointerType !== 'mouse') light = null;
        });
        g.dlg.addEventListener('pointercancel', () => { light = null; down = null; });
        function tap(x, y) {
            const lit = (cx, cy) => Math.hypot(cx - lx, cy - ly) < R() * .9 && lightA > .5;
            for (const c of CREW) {
                const [cx, cy] = pos(c, tNow);
                if (Math.hypot(cx - x, cy - y) > c.r + 16) continue;
                if (!lit(cx, cy)) continue;
                if (!book.has(c.id)) {
                    book.add(c.id); store.set(BOOK_KEY, [...book]); syncBar(); buzz([20, 40, 20]); showCard(c);
                    if (book.size === CREW.length) setTimeout(finish, 2500);
                } else showCard(c);
                return;
            }
        }
        function finish() {
            if (g.closed) return;
            state = 'end'; K.award('lamp');
            const p = g.panel(`<p class="eg-kicker">FIELD BOOK COMPLETE</p><p class="eg-title">심해 도감 완성</p>
                <p class="eg-text">빛이 닿지 않는 곳에 사는<br>여덟 생물을 모두 만났어요.</p>
                <p class="eg-hint">초롱아귀의 불빛 아래, 보석 <b>B</b>가 반짝여요.<br><small style="opacity:.7">게임을 닫으면 보석함으로 날아가요.</small></p>
                <div class="eg-actions"><button type="button" class="btn btn-ghost eg-quit">수면으로</button><button type="button" class="btn btn-primary eg-stay">더 둘러보기</button></div>`);
            p.querySelector('.eg-quit').addEventListener('click', () => g.close());
            p.querySelector('.eg-stay').addEventListener('click', () => { g.clearPanels(); state = 'play'; });
        }

        // ---------- drawing ----------
        function body(ctx, c, x, y, t, lit) {
            ctx.save(); ctx.translate(x, y);
            const L = (a = 1) => `rgba(170,190,215,${a})`;
            if (c.id === 'angler') {
                const dir = Math.cos(t * .13) > 0 ? -1 : 1; ctx.scale(dir, 1);
                if (lit) {
                    ctx.fillStyle = '#3b3346'; ctx.beginPath(); ctx.ellipse(0, 0, 34, 24, 0, 0, 6.283); ctx.fill();
                    ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(-50, -14); ctx.lineTo(-50, 14); ctx.fill();
                    ctx.fillStyle = '#efe6d8'; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(14 + i * 3.4, 6); ctx.lineTo(15.5 + i * 3.4, 13); ctx.lineTo(17 + i * 3.4, 6); ctx.fill(); }
                    ctx.fillStyle = '#d8d0c0'; ctx.beginPath(); ctx.arc(14, -8, 3.5, 0, 6.283); ctx.fill();
                    ctx.strokeStyle = '#5a5066'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(10, -22); ctx.quadraticCurveTo(26, -48, 44, -36); ctx.stroke();
                }
            } else if (c.id === 'squid' && lit) {
                ctx.fillStyle = '#9a4a4f';
                ctx.beginPath(); ctx.moveTo(70, 0); ctx.quadraticCurveTo(40, -26, -10, -14); ctx.lineTo(-10, 14); ctx.quadraticCurveTo(40, 26, 70, 0); ctx.fill();
                ctx.strokeStyle = '#9a4a4f'; ctx.lineWidth = 4; ctx.lineCap = 'round';
                for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.moveTo(-10, -10 + i * 3); ctx.quadraticCurveTo(-50, -14 + i * 4 + Math.sin(t * 2 + i) * 8, -90, -20 + i * 6 + Math.sin(t * 1.5 + i) * 10); ctx.stroke(); }
                ctx.fillStyle = '#f4f0e8'; ctx.beginPath(); ctx.arc(8, -3, 7, 0, 6.283); ctx.fill(); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(6, -3, 4, 0, 6.283); ctx.fill();
            } else if (c.id === 'siph') {
                for (let i = 0; i < 12; i++) {
                    const bx = -60 + i * 11, by = Math.sin(t * 1.5 + i * .6) * 10;
                    if (lit) { ctx.fillStyle = 'rgba(200,225,255,.35)'; ctx.beginPath(); ctx.ellipse(bx, by, 6, 8, 0, 0, 6.283); ctx.fill(); }
                }
            } else if (c.id === 'shrimp' && lit) {
                ctx.rotate(Math.atan2(shrimp.vy, shrimp.vx || -1) + Math.PI);
                ctx.fillStyle = '#d6453c';
                for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.ellipse(-i * 6, Math.sin(i * .6) * 2, 6 - i * .6, 4.5 - i * .5, 0, 0, 6.283); ctx.fill(); }
                ctx.strokeStyle = '#e46a5c'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(4, -2); ctx.quadraticCurveTo(20, -14, 34, -8); ctx.moveTo(4, 0); ctx.quadraticCurveTo(22, -4, 36, 4); ctx.stroke();
            } else if (c.id === 'lily' && lit) {
                ctx.strokeStyle = '#c9a77a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 40); ctx.quadraticCurveTo(4, 10, 0, -10); ctx.stroke();
                for (let i = 0; i < 10; i++) {
                    const a = -Math.PI / 2 + (i - 4.5) * .3 + Math.sin(t + i) * .08;
                    ctx.strokeStyle = i % 2 ? '#f0c8a0' : '#e7b48a'; ctx.lineWidth = 2;
                    ctx.beginPath(); ctx.moveTo(0, -10); ctx.quadraticCurveTo(Math.cos(a) * 18, -10 + Math.sin(a) * 18, Math.cos(a + .4) * 30, -10 + Math.sin(a + .4) * 30); ctx.stroke();
                }
            } else if (c.id === 'dumbo' && lit) {
                const flap = Math.sin(t * 3) * .4;
                ctx.fillStyle = '#e8a6b4'; ctx.beginPath(); ctx.ellipse(0, -4, 20, 18, 0, 0, 6.283); ctx.fill();
                ctx.save(); ctx.translate(-16, -10); ctx.rotate(-.6 + flap); ctx.beginPath(); ctx.ellipse(-6, 0, 10, 6, 0, 0, 6.283); ctx.fill(); ctx.restore();
                ctx.save(); ctx.translate(16, -10); ctx.rotate(.6 - flap); ctx.beginPath(); ctx.ellipse(6, 0, 10, 6, 0, 0, 6.283); ctx.fill(); ctx.restore();
                ctx.beginPath(); ctx.moveTo(-18, 6); for (let i = 0; i <= 8; i++) ctx.lineTo(-18 + i * 4.5, 14 + (i % 2) * 8 + Math.sin(t * 3 + i) * 2); ctx.lineTo(18, 6); ctx.fill();
                ctx.fillStyle = '#3a2030'; ctx.beginPath(); ctx.arc(-7, -4, 2.6, 0, 6.283); ctx.arc(7, -4, 2.6, 0, 6.283); ctx.fill();
            } else if (c.id === 'lantern' && lit) {
                for (let i = 0; i < 6; i++) { const fx = Math.cos(i * 1.9 + t) * 30, fy = Math.sin(i * 2.3 + t * 1.2) * 18; ctx.fillStyle = '#9fb4c8'; ctx.beginPath(); ctx.ellipse(fx, fy, 9, 3.5, 0, 0, 6.283); ctx.fill(); ctx.beginPath(); ctx.moveTo(fx - 8, fy); ctx.lineTo(fx - 13, fy - 3); ctx.lineTo(fx - 13, fy + 3); ctx.fill(); }
            } else if (c.id === 'gulper' && lit) {
                ctx.fillStyle = '#2b2530';
                ctx.beginPath(); ctx.moveTo(-28, -16); ctx.quadraticCurveTo(-6, -20, 4, -2); ctx.quadraticCurveTo(-6, 22, -28, 16); ctx.quadraticCurveTo(-36, 0, -28, -16); ctx.fill();
                ctx.strokeStyle = '#2b2530'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(2, 0); for (let i = 1; i <= 20; i++) ctx.lineTo(i * 6, Math.sin(t * 3 - i * .5) * 5); ctx.stroke();
            }
            ctx.restore();
        }
        function glow(ctx, c, x, y, t) {                                    // light that shows even in the dark
            ctx.save(); ctx.translate(x, y); ctx.globalCompositeOperation = 'lighter';
            const dot = (dx, dy, r, col, a = 1) => { const gr = ctx.createRadialGradient(dx, dy, 0, dx, dy, r * 4); gr.addColorStop(0, col.replace('A', a)); gr.addColorStop(1, col.replace('A', 0)); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(dx, dy, r * 4, 0, 6.283); ctx.fill(); };
            if (c.id === 'angler') { const dir = Math.cos(t * .13) > 0 ? -1 : 1; dot(44 * dir, -36 + Math.sin(t * 2) * 3, 4, 'rgba(255,235,170,A)', .95); }
            if (c.id === 'siph') for (let i = 0; i < 12; i++) dot(-60 + i * 11, Math.sin(t * 1.5 + i * .6) * 10, 2, 'rgba(120,200,255,A)', .5 + .5 * Math.sin(t * 4 - i * .7));
            if (c.id === 'lantern') for (let i = 0; i < 6; i++) dot(Math.cos(i * 1.9 + t) * 30 + 2, Math.sin(i * 2.3 + t * 1.2) * 18, 1.6, 'rgba(140,230,255,A)', .8);
            if (c.id === 'gulper') dot(120, Math.sin(t * 3 - 10) * 5, 3, 'rgba(255,120,190,A)', .5 + .5 * Math.sin(t * 5));
            ctx.restore();
        }

        g.loop((dt, t) => {
            tNow = t;
            const { ctx, W, H } = g;
            ctx.fillStyle = '#010309'; ctx.fillRect(0, 0, W, H);
            // the lamp follows the finger, fades when you let go
            if (light) { lx += (light[0] - lx) * Math.min(1, dt * 14); ly += (light[1] - ly) * Math.min(1, dt * 14); lightA = Math.min(1, lightA + dt * 4); }
            else lightA = Math.max(0, lightA - dt * 2.5);
            // the shrimp darts away from light
            const [sx, sy] = [shrimp.x * W, shrimp.y * H], inLight = lightA > .3 && Math.hypot(sx - lx, sy - ly) < R();
            shrimp.lit = inLight ? shrimp.lit + dt : 0;
            if (shrimp.lit > .55 && !shrimp.flee) { const a = Math.atan2(sy - ly, sx - lx); shrimp.vx = Math.cos(a) * .6; shrimp.vy = Math.sin(a) * .6; shrimp.flee = .6; }
            if (shrimp.flee > 0) { shrimp.flee -= dt; shrimp.x += shrimp.vx * dt; shrimp.y += shrimp.vy * dt; }
            else { shrimp.x += Math.sin(t * .7) * .01 * dt; shrimp.y += Math.cos(t * .5) * .008 * dt; }
            if (shrimp.x < .08 || shrimp.x > .92 || shrimp.y < .14 || shrimp.y > .88) { shrimp.x = .15 + Math.random() * .7; shrimp.y = .2 + Math.random() * .6; shrimp.flee = 0; }
            // the scene, lit only inside the lamp
            if (lightA > 0) {
                ctx.save(); ctx.beginPath(); ctx.arc(lx, ly, R(), 0, 6.283); ctx.clip();
                const bg = ctx.createRadialGradient(lx, ly, 0, lx, ly, R()); bg.addColorStop(0, `rgba(60,90,130,${.55 * lightA})`); bg.addColorStop(1, 'rgba(60,90,130,0)');
                ctx.fillStyle = bg; ctx.fillRect(lx - R(), ly - R(), R() * 2, R() * 2);
                ctx.fillStyle = `rgba(60,55,50,${.8 * lightA})`; ctx.beginPath(); ctx.moveTo(0, H * .9); for (let x = 0; x <= W; x += 20) ctx.lineTo(x, H * .9 + Math.sin(x * .02) * 8); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
                ctx.globalAlpha = lightA;
                for (const c of CREW) { const [x, y] = pos(c, t); if (Math.hypot(x - lx, y - ly) < R() + 120) body(ctx, c, x, y, t, true); }
                ctx.restore();
                // soft edge of the beam
                const edge = ctx.createRadialGradient(lx, ly, R() * .6, lx, ly, R()); edge.addColorStop(0, 'rgba(1,3,9,0)'); edge.addColorStop(1, 'rgba(1,3,9,1)');
                ctx.fillStyle = edge; ctx.beginPath(); ctx.arc(lx, ly, R() + 1, 0, 6.283); ctx.fill();
            }
            for (const c of CREW) if (c.glow) { const [x, y] = pos(c, t); glow(ctx, c, x, y, t); }
            for (const s of snow) { s.y -= s.s * dt; if (s.y < 0) { s.y = 1; s.x = Math.random(); } const d = Math.hypot(s.x * W - lx, s.y * H - ly), a = lightA * Math.max(0, 1 - d / R()) * .7; if (a > .02) { ctx.fillStyle = `rgba(220,236,255,${a})`; ctx.beginPath(); ctx.arc(s.x * W, s.y * H, s.r, 0, 6.283); ctx.fill(); } }
            g.hud(null, null, `${book.size} / ${CREW.length}`);
        });

        const p = g.panel(`<p class="eg-kicker">LAMP</p><p class="eg-title">심해 탐사등</p>
            <p class="eg-text">빛이 하나도 없는 깊은 바다예요.<br>손가락이 탐사등이에요. 비추면서 둘러보다가<br>빛 안에 있는 생물을 눌러 도감에 넣어 주세요.</p>
            <p class="eg-small">스스로 빛나는 생물도, 빛을 피하는 생물도 있어요 · 아래 번호를 누르면 힌트</p>
            <div class="eg-actions"><button type="button" class="btn btn-primary eg-go">탐사 시작</button></div>`);
        p.querySelector('.eg-go').addEventListener('click', () => { g.clearPanels(); state = 'play'; if (book.size === CREW.length) setTimeout(finish, 600); });
    }

    if (K.q('lamp')) setTimeout(() => game(), 900);
    (window.MDPGames ||= {}).lamp = (x, y) => game(x, y);
})();
