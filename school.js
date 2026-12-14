/* MOBYDEEEP secret game — SCHOOL (물고기 떼 지휘).
 * Secret entry: shake a work card — swipe quickly left-right-left-right across it (or wiggle the mouse over it).
 *   Little fish spill out of the card and the game opens.   Preview: ?school  (?school=12 → start at sea 12)
 * Game: the school follows your finger. Lead it past the sharks and rocks into the glowing anemone.
 *   20 seas: more rocks, more and faster sharks, hunters that chase, and a bigger share of the school to save.
 *   Every sea is checked by a robot player (test/check_school.js) and gets harder than the one before.
 */
(() => {
    const K = window.EggKit; if (!K) return;
    const { clamp, buzz, busy, reduce, store } = K;
    const REACH_KEY = 'mobydeeep.school.reached';

    // ---------- the shake detector, on every work card (cards are drawn later by works.js) ----------
    let track = null;
    function feed(card, x, t) {
        if (!track || track.card !== card || t - track.last > 350) track = { card, x0: x, dir: 0, flips: 0, t0: t, last: t, ext: x };
        const T = track; T.last = t;
        const dx = x - T.ext, dir = Math.sign(dx);
        if (Math.abs(dx) > 22) {
            if (T.dir && dir !== T.dir) { T.flips++; }
            T.dir = dir; T.ext = x;
        } else if (dir === T.dir && dir) T.ext = x;
        if (T.flips >= 4 && t - T.t0 < 1600) { track = null; spill(card); }
        if (t - T.t0 > 1600) { T.t0 = t; T.flips = 0; }
    }
    addEventListener('touchmove', (e) => { const c = e.target.closest?.('.card'); if (c) feed(c, e.touches[0].clientX, performance.now()); }, { passive: true });
    addEventListener('mousemove', (e) => { const c = e.target.closest?.('.card'); if (c) feed(c, e.clientX, performance.now()); }, { passive: true });
    function spill(card) {
        if (busy()) return;
        buzz([15, 30, 15, 30, 15]);
        const r = card.getBoundingClientRect();
        game(r.left + r.width / 2, r.top + r.height / 2);
    }

    // <sim> ------------------------------------------------------------------------------------------
    // Everything that decides the game lives here, with no drawing, so the same code can be played by a robot in tests.
    function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
    // sea n (1..20): positions are fractions of the screen, sizes are fractions of its short side
    function makeSea(n, seed) {
        const R = rng(seed * 31 + n * 977);
        const corners = [[[.18, .86], [.8, .14]], [[.82, .86], [.2, .14]], [[.5, .9], [.5, .1]], [[.15, .5], [.85, .5]]];
        const [start, home] = corners[n < 4 ? 0 : Math.floor(R() * corners.length)];
        const rocks = [], nRocks = n === 1 ? 0 : Math.min(2 + Math.floor(n / 2.5), 9);
        for (let tries = 0; tries < 400 && rocks.length < nRocks; tries++) {
            const x = .1 + R() * .8, y = .2 + R() * .65, r = .07 + R() * (.05 + n * .002);
            if (Math.hypot(x - start[0], y - start[1]) < r + .16 || Math.hypot(x - home[0], y - home[1]) < r + .16) continue;
            if (rocks.some(([a, b, c]) => Math.hypot(a - x, b - y) < (c + r) * 1.05 + .07)) continue;     // leave a gap fish can pass
            rocks.push([x, y, r]);
        }
        const sharks = [], nSharks = n < 3 ? 0 : Math.min(1 + Math.floor((n - 3) / 4), 5), nChase = n < 8 ? 0 : Math.min(1 + Math.floor((n - 8) / 5), 3);
        for (let i = 0; i < nSharks; i++) {
            const y = .25 + (i + .5) / nSharks * .55 + (R() - .5) * .06, dir = R() < .5;
            sharks.push({ path: dir ? [[.08, y], [.92, y]] : [[.92, y], [.08, y]], sp: +(.11 + n * .006 + R() * .03).toFixed(3), chase: i < nChase });
        }
        const fish = Math.round(34 + n * 1.4);
        return { n, start, home, rocks, sharks, fish, need: Math.ceil(fish * Math.min(.82, .55 + n * .013)) };
    }
    function makeSim(S, W, H, rand = Math.random) {
        const u = Math.min(W, H), P = ([x, y]) => [x * W, y * H];
        const [sx, sy] = P(S.start), [hx, hy] = P(S.home), homeR = u * .09;
        const R = S.rocks.map(([x, y, r]) => [x * W, y * H, r * u]);
        const sim = {
            u, R, hx, hy, homeR, saved: 0, eaten: 0, done: '',
            fish: Array.from({ length: S.fish }, (_, k) => ({ x: sx + (rand() - .5) * 60, y: sy + (rand() - .5) * 60, vx: (rand() - .5) * 40, vy: -20 - rand() * 20, hue: k % 4, home: 0, dead: 0 })),
            sharks: S.sharks.map(s => ({ ...s, k: rand(), x: 0, y: 0, vx: 0, vy: 0, dir: 1 })),
            live() { return this.fish.filter(f => !f.home && !f.dead); },
            step(dt, t, target, on = {}) {
                for (const s of this.sharks) {
                    s.k += s.sp * dt * s.dir; if (s.k > 1) { s.k = 1; s.dir = -1; } if (s.k < 0) { s.k = 0; s.dir = 1; }
                    const [a, b] = s.path, bx = (a[0] + (b[0] - a[0]) * s.k) * W, by = (a[1] + (b[1] - a[1]) * s.k) * H + Math.sin(t * 1.3 + s.sp * 9) * u * .03;
                    let tx = bx, ty = by;
                    if (s.chase) {
                        let best = null, bd = u * .3;
                        for (const f of this.fish) { if (f.home || f.dead) continue; const d = Math.hypot(f.x - s.x, f.y - s.y); if (d < bd) { bd = d; best = f; } }
                        if (best) { tx = bx * .45 + best.x * .55; ty = by * .45 + best.y * .55; }
                    }
                    if (!s.x && !s.y) { s.x = bx; s.y = by; }
                    s.vx += ((tx - s.x) * 2.2 - s.vx) * Math.min(1, dt * 3); s.vy += ((ty - s.y) * 2.2 - s.vy) * Math.min(1, dt * 3);
                    s.x += s.vx * dt; s.y += s.vy * dt;
                }
                const live = this.live();
                let cx = 0, cy = 0; live.forEach(f => { cx += f.x; cy += f.y; }); if (live.length) { cx /= live.length; cy /= live.length; }
                for (const f of live) {
                    let ax = 0, ay = 0, n = 0, avx = 0, avy = 0, sepx = 0, sepy = 0, mx = 0, my = 0;
                    for (const o of live) {
                        if (o === f) continue;
                        const dx = o.x - f.x, dy = o.y - f.y; if (dx > 46 || dx < -46 || dy > 46 || dy < -46) continue;
                        const d = Math.hypot(dx, dy);
                        if (d < 46) { n++; avx += o.vx; avy += o.vy; mx += o.x; my += o.y; if (d < 14) { sepx -= dx / (d + .1) * (14 - d); sepy -= dy / (d + .1) * (14 - d); } }
                    }
                    if (n) { ax += (avx / n - f.vx) * .9 + (mx / n - f.x) * .8; ay += (avy / n - f.vy) * .9 + (my / n - f.y) * .8; }
                    ax += sepx * 9; ay += sepy * 9;
                    const [gx, gy] = target || [cx + Math.sin(t * .7) * 30, cy + Math.cos(t * .6) * 30];
                    const dx = gx - f.x, dy = gy - f.y, d = Math.hypot(dx, dy) || 1, pull = target ? 220 : 40;
                    ax += dx / d * pull; ay += dy / d * pull;
                    for (const s of this.sharks) {
                        const ex = f.x - s.x, ey = f.y - s.y, ed = Math.hypot(ex, ey);
                        if (ed < u * .2) { ax += ex / ed * 900 * (1 - ed / (u * .2)); ay += ey / ed * 900 * (1 - ed / (u * .2)); }
                        if (ed < u * .045 && !f.dead) { f.dead = 1; this.eaten++; on.eat?.(f); }
                    }
                    if (f.dead) continue;
                    for (const [rx, ry, rr] of R) {
                        const ex = f.x - rx, ey = f.y - ry, ed = Math.hypot(ex, ey);
                        if (ed < rr + 18) { ax += ex / ed * 1400 * (1 - (ed - rr) / 18); ay += ey / ed * 1400 * (1 - (ed - rr) / 18); }
                        if (ed < rr) { f.x = rx + ex / ed * rr; f.y = ry + ey / ed * rr; }
                    }
                    if (f.x < 12) ax += 600; if (f.x > W - 12) ax -= 600; if (f.y < 70) ay += 600; if (f.y > H - 12) ay -= 600;
                    f.vx += ax * dt; f.vy += ay * dt;
                    const sp = Math.hypot(f.vx, f.vy), max = 170 + (target ? 40 : 0), min = 40;
                    if (sp > max) { f.vx *= max / sp; f.vy *= max / sp; } else if (sp < min) { f.vx *= min / (sp || 1); f.vy *= min / (sp || 1); }
                    f.x += f.vx * dt; f.y += f.vy * dt;
                    if (Math.hypot(f.x - hx, f.y - hy) < homeR) { f.home = 1; this.saved++; on.home?.(f); }
                }
                const left = this.fish.length - this.saved - this.eaten;
                if (this.saved >= S.need && (left === 0 || this.saved >= S.need + 4 || left < 3)) this.done = 'win';
                else if (this.saved + left < S.need) this.done = 'lose';
            }
        };
        return sim;
    }
    // the seas the game uses: seeds picked by test/check_school.js (a robot clears each one, and each is harder than the last)
    const SEEDS = [1, 1, 1, 9, 1, 3, 1, 1, 11, 1, 2, 1, 1, 8, 2, 4, 5, 6, 2, 35];
    const SEAS = SEEDS.map((seed, i) => makeSea(i + 1, seed));
    // </sim> -----------------------------------------------------------------------------------------

    const NAMES = [['OPEN WATER', '탁 트인 바다'], ['SAND FLATS', '모래 벌판'], ['REEF', '산호초'], ['SHARK PASS', '상어 길목'], ['KELP FOREST', '해초 숲'],
        ['BLUE HOLE', '블루홀'], ['DROP-OFF', '절벽 끝'], ['HUNTING GROUND', '사냥터'], ['SHIPWRECK', '난파선'], ['NARROWS', '좁은 물길'],
        ['STORM SURGE', '폭풍 너울'], ['TWIN REEFS', '쌍둥이 산호초'], ['RIPTIDE', '이안류'], ['GAUNTLET', '시험의 길'], ['SEAMOUNT', '해산'],
        ['NIGHT REEF', '밤의 산호초'], ['WOLF PACK', '사냥꾼 무리'], ['TRENCH EDGE', '해구 가장자리'], ['LAST MIGRATION', '마지막 회유'], ['HOMECOMING', '귀향']];

    function game(ox, oy) {
        if (document.querySelector('dialog.egg')) return;
        const g = K.open({ label: '물고기 떼 지휘 미니게임', bg: '#1f4f94', ox, oy });
        g.hud('SCHOOL', '물고기 떼', '');
        let lvl = 0, state = 'intro', sim = null, target = null, bub = [];
        const S = () => SEAS[lvl];
        const U = () => Math.min(g.W, g.H);

        function load(i) {
            lvl = i; target = null;
            if (i > store.get(REACH_KEY, 0)) store.set(REACH_KEY, i);
            sim = makeSim(S(), g.W, g.H);
            state = 'play';
            g.toast(NAMES[i][0], `${NAMES[i][1]} · ${S().need}마리 이상 데려가기`);
        }
        g.onresize = () => { if (sim && state === 'play') load(lvl); };

        g.dlg.addEventListener('pointerdown', (e) => { if (!e.target.closest('button, .eg-panel')) target = [e.clientX, e.clientY]; });
        g.dlg.addEventListener('pointermove', (e) => { if (target || e.pointerType === 'mouse') target = [e.clientX, e.clientY]; });
        g.dlg.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') target = null; });
        g.dlg.addEventListener('pointercancel', () => { target = null; });

        function win() {
            state = 'between'; buzz([30, 50, 30]);
            g.toast('HOME', `${sim.saved}마리가 집에 도착했어요`);
            setTimeout(() => { if (g.closed) return; if (lvl + 1 < SEAS.length) load(lvl + 1); else finish(); }, 1800);
        }
        function lose() {
            state = 'end';
            const p = g.panel(`<p class="eg-kicker">TOO FEW</p><p class="eg-big">${sim.saved} / ${S().need}</p>
                <p class="eg-small">${lvl + 1}단계 ${NAMES[lvl][1]}에서 물고기가 너무 많이 흩어졌어요</p>
                <div class="eg-actions"><button type="button" class="btn btn-ghost eg-quit">수면으로</button><button type="button" class="btn btn-primary eg-again">이 바다 다시</button></div>`);
            p.querySelector('.eg-quit').addEventListener('click', () => g.close());
            p.querySelector('.eg-again').addEventListener('click', () => { g.clearPanels(); load(lvl); });
        }
        function finish() {
            state = 'end'; K.award('school');
            const p = g.panel(`<p class="eg-kicker">ALL HOME</p><p class="eg-title">스무 바다를 모두 건넜어요</p>
                <p class="eg-text">당신을 따라온 물고기 떼가<br>말미잘 품에서 쉬고 있어요.</p>
                <p class="eg-hint">말미잘 사이로 보석 <b>E</b>가 굴러 나왔어요.<br><small style="opacity:.7">게임을 닫으면 보석함으로 날아가요.</small></p>
                <div class="eg-actions"><button type="button" class="btn btn-ghost eg-quit">수면으로</button><button type="button" class="btn btn-primary eg-again">처음부터</button></div>`);
            p.querySelector('.eg-quit').addEventListener('click', () => g.close());
            p.querySelector('.eg-again').addEventListener('click', () => { g.clearPanels(); load(0); });
        }

        const HUES = ['#dce8ff', '#8dbcf0', '#62d6c6', '#ffffff'];
        function drawFish(ctx, f) {
            const a = Math.atan2(f.vy, f.vx);
            ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(a);
            ctx.fillStyle = HUES[f.hue];
            ctx.beginPath(); ctx.ellipse(0, 0, 7, 3, 0, 0, 6.283); ctx.fill();
            ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(-11, -4); ctx.lineTo(-11, 4); ctx.closePath(); ctx.fill();
            ctx.restore();
        }
        function drawShark(ctx, s, t) {
            const a = Math.atan2(s.vy, s.vx || .001), u = U() * .0011;
            ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(a); ctx.scale(u * 60, u * 60);
            const gr = ctx.createLinearGradient(0, -1, 0, 1); gr.addColorStop(0, s.chase ? '#5a3d4e' : '#3d5578'); gr.addColorStop(1, s.chase ? '#b08a9c' : '#8ea2bf');
            ctx.fillStyle = gr;
            const w = Math.sin(t * 6) * .12;
            ctx.beginPath(); ctx.moveTo(1.3, 0); ctx.quadraticCurveTo(.9, -.42, -.2, -.36); ctx.quadraticCurveTo(-.8, -.25, -1.15, -.06 + w);
            ctx.lineTo(-1.6, -.55 + w); ctx.lineTo(-1.4, 0 + w); ctx.lineTo(-1.6, .4 + w); ctx.lineTo(-1.15, .06 + w);
            ctx.quadraticCurveTo(-.6, .3, .2, .3); ctx.quadraticCurveTo(.95, .3, 1.3, 0); ctx.fill();
            ctx.beginPath(); ctx.moveTo(.1, -.34); ctx.lineTo(-.25, -.8); ctx.lineTo(-.45, -.3); ctx.fill();
            ctx.fillStyle = s.chase ? '#ff6f8f' : '#0b1d3a'; ctx.beginPath(); ctx.arc(.85, -.1, .05, 0, 6.283); ctx.fill();
            ctx.restore();
        }
        function drawHome(ctx, t) {
            const hx = sim.hx, hy = sim.hy, r = sim.homeR;
            const gl = ctx.createRadialGradient(hx, hy, 0, hx, hy, r * 1.8); gl.addColorStop(0, 'rgba(255,200,230,.55)'); gl.addColorStop(1, 'rgba(255,200,230,0)');
            ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(hx, hy, r * 1.8, 0, 6.283); ctx.fill();
            ctx.lineCap = 'round';
            for (let i = 0; i < 16; i++) {
                const a = (i / 16) * 6.283, len = r * (0.7 + 0.25 * Math.sin(t * 2 + i));
                const ex = hx + Math.cos(a + Math.sin(t + i) * .2) * len, ey = hy + Math.sin(a + Math.sin(t + i) * .2) * len;
                ctx.strokeStyle = i % 2 ? 'rgba(255,175,220,.9)' : 'rgba(255,215,235,.9)'; ctx.lineWidth = 4;
                ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo((hx + ex) / 2 + Math.sin(t * 2 + i) * 6, (hy + ey) / 2, ex, ey); ctx.stroke();
            }
            ctx.fillStyle = '#ff8fc8'; ctx.beginPath(); ctx.arc(hx, hy, r * .22, 0, 6.283); ctx.fill();
        }
        function drawRock(ctx, [x, y, r]) {
            const gr = ctx.createRadialGradient(x - r * .3, y - r * .4, r * .1, x, y, r * 1.05); gr.addColorStop(0, '#3a6fb8'); gr.addColorStop(1, '#0f2a55');
            ctx.fillStyle = gr; ctx.beginPath();
            for (let i = 0; i <= 20; i++) { const a = i / 20 * 6.283, rr = r * (1 + .08 * Math.sin(a * 3 + x) + .05 * Math.sin(a * 7 + y)); i ? ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
            ctx.fill();
            ctx.strokeStyle = 'rgba(98,214,198,.7)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
            for (let i = 0; i < 3; i++) { const bx = x - r * .4 + i * r * .4, by = y - r * .85; ctx.beginPath(); ctx.moveTo(bx, by + 6); ctx.quadraticCurveTo(bx + 4, by - 8, bx - 2, by - 18); ctx.stroke(); }
        }

        const deepCol = (k) => { const a = [79, 143, 220], b = [11, 29, 58]; return a.map((v, i) => Math.round(v + (b[i] - v) * k)); };
        g.loop((dt, t) => {
            const { ctx, W, H } = g;
            const k = lvl / (SEAS.length - 1), [r1, g1, b1] = deepCol(k * .6), [r2, g2, b2] = deepCol(.5 + k * .5);
            const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, `rgb(${r1},${g1},${b1})`); bg.addColorStop(1, `rgb(${r2},${g2},${b2})`);
            ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            for (let i = 0; i < 5; i++) { const x = W * (.5 + .45 * Math.sin(t * .13 + i * 1.7)), y = H * (.5 + .4 * Math.cos(t * .1 + i * 2.1)), r = U() * .3; const gr = ctx.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(220,236,255,.07)'); gr.addColorStop(1, 'rgba(220,236,255,0)'); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill(); }
            ctx.restore();
            if (!sim) return;
            if (state === 'play') {
                sim.step(dt, t, target, { eat: () => buzz(12), home: (f) => { buzz(6); for (let i = 0; i < 2; i++) bub.push({ x: f.x, y: f.y, r: 2 + Math.random() * 3, k: 0 }); } });
                if (sim.done === 'win') win(); else if (sim.done === 'lose') lose();
            }
            sim.R.forEach(r => drawRock(ctx, r));
            drawHome(ctx, t);
            sim.fish.forEach(f => { if (!f.home && !f.dead) drawFish(ctx, f); });
            sim.sharks.forEach(s => drawShark(ctx, s, t));
            bub = bub.filter(b => (b.k += dt) < 1.2);
            bub.forEach(b => { ctx.strokeStyle = `rgba(255,255,255,${1 - b.k / 1.2})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(b.x, b.y - b.k * 40, b.r, 0, 6.283); ctx.stroke(); });
            if (target && state === 'play') { ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(target[0], target[1], 18 + Math.sin(t * 6) * 3, 0, 6.283); ctx.stroke(); }
            g.hud(null, null, `${lvl + 1} / ${SEAS.length}<br><span style="font-size:.8rem;opacity:.8">🐟 ${sim.saved} / ${S().need}</span>`);
        });

        const q = location.search.match(/[?&]school=(\d+)/), reached = store.get(REACH_KEY, 0);
        const p = g.panel(`<p class="eg-kicker">SCHOOL</p><p class="eg-title">물고기 떼 지휘</p>
            <p class="eg-text">물고기 떼가 손가락을 따라와요.<br>상어와 바위를 피해서<br>빛나는 말미잘까지 데려가 주세요.</p>
            <p class="eg-small">손을 떼면 떼가 그 자리에서 맴돌아요 · 붉은 눈의 상어는 쫓아와요 · 바다 ${SEAS.length}곳</p>
            <div class="eg-actions">${reached > 0 ? `<button type="button" class="btn btn-ghost eg-cont">이어하기 · ${reached + 1}단계</button>` : ''}<button type="button" class="btn btn-primary eg-go">처음부터</button></div>`);
        p.querySelector('.eg-go').addEventListener('click', () => { g.clearPanels(); load(q ? clamp(+q[1] - 1, 0, SEAS.length - 1) : 0); });
        p.querySelector('.eg-cont')?.addEventListener('click', () => { g.clearPanels(); load(reached); });
    }

    if (K.q('school')) setTimeout(() => game(), 900);
    (window.MDPGames ||= {}).school = (x, y) => game(x, y);
})();
