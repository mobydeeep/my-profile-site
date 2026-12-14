/* MOBYDEEEP secret game — HOURGLASS (모래시계 바다).
 * Secret entry: turn the world upside down — flip the phone over (top down) and back up again,
 *   or twist two fingers half a turn on the hero.   Preview: ?hourglass
 * Game: water always falls toward the ground — and the ground is wherever your phone says it is.
 *   Tilt or flip the phone (or use the ⟲ ⟳ buttons) to pour the water into the fish's tank.
 */
(() => {
    const K = window.EggKit; if (!K) return;
    const { clamp, buzz, busy, reduce, motion } = K;

    // ---------- entry 1: flip the phone upside down, then back ----------
    let flipAt = 0, downSince = 0;
    setInterval(() => {
        if (!motion.live || busy() || document.querySelector('dialog.egg')) return;
        const now = performance.now();
        if (motion.gy < -0.75) { downSince = downSince || now; if (now - downSince > 450) flipAt = now; }   // held upside down a moment
        else downSince = 0;
        if (motion.gy < -0.75) return;
        else if (flipAt && motion.gy > 0.6 && now - flipAt < 2500) { flipAt = 0; buzz([30, 40, 30]); game(innerWidth / 2, innerHeight / 2); }
        else if (flipAt && now - flipAt > 2500) flipAt = 0;
    }, 120);
    // ---------- entry 2: twist two fingers half a turn on the hero ----------
    const hero = document.getElementById('hero');
    if (hero) {
        let a0 = null, turned = 0, last = 0;
        const ang = (e) => Math.atan2(e.touches[1].clientY - e.touches[0].clientY, e.touches[1].clientX - e.touches[0].clientX);
        hero.addEventListener('touchstart', (e) => { if (e.touches.length === 2) { a0 = last = ang(e); turned = 0; } }, { passive: true });
        hero.addEventListener('touchmove', (e) => {
            if (e.touches.length !== 2 || a0 == null) return;
            const a = ang(e); let d = a - last; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
            turned += d; last = a;
            if (Math.abs(turned) > Math.PI * 0.85 && !busy()) { a0 = null; buzz([30, 40, 30]); game(innerWidth / 2, innerHeight / 2); }
        }, { passive: true });
        hero.addEventListener('touchend', () => { a0 = null; }, { passive: true });
    }

    // ---------- levels: 18 × 30 tiles, each tile = 3 × 3 water cells ----------
    // # wall · W water · T the tank (count water here) · . empty
    const LEVELS = [
        { en: 'FIRST DROP', ko: '첫 물길', need: .7, map: [
            '##################', '#................#', '#..WWWWWWWWWWWW..#', '#..WWWWWWWWWWWW..#', '#..WWWWWWWWWWWW..#', '#................#',
            '#................#', '####..........####', '#####........#####', '######......######', '#######....#######', '#................#',
            '#................#', '#................#', '#................#', '#................#', '#................#', '#................#',
            '#................#', '#................#', '#................#', '#................#', '#................#', '#..#..........#..#',
            '#..#TTTTTTTTTT#..#', '#..#TTTTTTTTTT#..#', '#..#TTTTTTTTTT#..#', '#..#TTTTTTTTTT#..#', '#..#TTTTTTTTTT#..#', '##################'] },
        { en: 'SIDEWAYS', ko: '옆으로', need: .7, map: [
            '##################', '#................#', '#......#.........#', '#WWWWWW#.........#', '#WWWWWW#.........#', '#WWWWWW#.........#',
            '#WWWWWW#.........#', '########.........#', '#................#', '#................#', '#................#', '#................#',
            '#................#', '#................#', '#................#', '#................#', '#................#', '#................#',
            '#................#', '#................#', '#................#', '#................#', '#................#', '#.........#......#',
            '#.........#TTTTTT#', '#.........#TTTTTT#', '#.........#TTTTTT#', '#.........#TTTTTT#', '#.........#TTTTTT#', '##################'] },
        { en: 'UPSIDE DOWN', ko: '거꾸로', need: .5, map: [
            '##################', '#..#TTTTTTTT#....#', '#..#TTTTTTTT#....#', '#..#TTTTTTTT#....#', '#..#TTTTTTTT#....#', '#..#TTTTTTTT#....#',
            '#..#........#....#', '#................#', '#................#', '#................#', '#................#', '#................#',
            '#................#', '#................#', '#................#', '#....######......#', '#................#', '#................#',
            '#................#', '#................#', '#................#', '#................#', '#................#', '#................#',
            '#.....WWWWWW.....#', '#.....WWWWWW.....#', '#.....WWWWWW.....#', '#.....WWWWWW.....#', '#................#', '##################'] },
        { en: 'THE LONG WAY', ko: '돌아가는 길', need: .7, map: [
            '##################', '#TTTTTT#.WWWWWWW.#', '#TTTTTT#.WWWWWWW.#', '#TTTTTT#.WWWWWWW.#', '#......#.........#', '#......#.........#',
            '#......#.........#', '#......#.........#', '#......#.........#', '#......#.........#', '#......#.........#', '#......#.........#',
            '#......#.........#', '#......#.........#', '#......#.........#', '#......#.........#', '#......#.........#', '#......#.........#',
            '#......#.........#', '#......#.........#', '#......#.........#', '#......#.........#', '#......#.........#', '#......#.........#',
            '#......#.........#', '#................#', '#................#', '#................#', '#................#', '##################'] }
    ];
    const TW = 18, TH = 30, SUB = 3, CW = TW * SUB, CH = TH * SUB;
    const DIRS = [[0, 1], [-1, 0], [0, -1], [1, 0]];                        // down, left, up, right  (gravity index)
    const ARROWS = ['↓', '←', '↑', '→'];

    function game(ox, oy) {
        if (document.querySelector('dialog.egg')) return;
        const g = K.open({ label: '모래시계 바다 미니게임', bg: '#0b1d3a', ox, oy });
        g.hud('HOURGLASS', '모래시계 바다', '');
        let lvl = 0, state = 'intro', grid = null, wall = null, tank = null, water0 = 0, grav = 0, manual = false, held = 0, wallLayer = null, flipping = 0;
        const tools = g.el(`<div class="eg-tools" hidden><button type="button" class="hg-l" aria-label="중력 왼쪽으로 돌리기">⟲</button><button type="button" class="hg-r" aria-label="중력 오른쪽으로 돌리기">⟳</button></div>`);
        tools.querySelector('.hg-l').addEventListener('click', () => { manual = true; setGrav((grav + 3) % 4); });
        tools.querySelector('.hg-r').addEventListener('click', () => { manual = true; setGrav((grav + 1) % 4); });
        const water = document.createElement('canvas'); water.width = CW; water.height = CH;
        const wx = water.getContext('2d'), img = wx.createImageData(CW, CH);
        let cell = 6, offX = 0, offY = 0;
        function layout() { cell = Math.floor(Math.min((g.W - 16) / CW, (g.H - 150) / CH)); offX = Math.round((g.W - cell * CW) / 2); offY = Math.round(80 + (g.H - 150 - cell * CH) / 2); bakeWalls(); }
        g.onresize = () => { if (grid) layout(); };

        function setGrav(d) { if (d === grav) return; grav = d; flipping = .6; buzz(10); }
        function load(i) {
            lvl = i; const L = LEVELS[i].map;
            grid = new Uint8Array(CW * CH); wall = new Uint8Array(CW * CH); tank = new Uint8Array(CW * CH); water0 = 0;
            for (let ty = 0; ty < TH; ty++) for (let tx = 0; tx < TW; tx++) {
                const ch = L[ty][tx];
                for (let sy = 0; sy < SUB; sy++) for (let sx = 0; sx < SUB; sx++) {
                    const k = (ty * SUB + sy) * CW + tx * SUB + sx;
                    if (ch === '#') wall[k] = 1;
                    if (ch === 'W') { grid[k] = 1; water0++; }
                    if (ch === 'T') tank[k] = 1;
                }
            }
            grav = 0; manual = false; held = 0; state = 'play'; layout();
            tools.hidden = false;
            g.toast(LEVELS[i].en, LEVELS[i].ko);
        }
        function bakeWalls() {
            const { W, H, dpr } = g;
            wallLayer = document.createElement('canvas'); wallLayer.width = W * dpr; wallLayer.height = H * dpr;
            const c = wallLayer.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
            const L = LEVELS[lvl].map, s = cell * SUB;
            c.fillStyle = '#163a6e';
            for (let ty = 0; ty < TH; ty++) for (let tx = 0; tx < TW; tx++) if (L[ty][tx] === '#') { c.beginPath(); c.roundRect ? c.roundRect(offX + tx * s - .5, offY + ty * s - .5, s + 1, s + 1, s * .25) : c.rect(offX + tx * s, offY + ty * s, s, s); c.fill(); }
            // the glass tank
            let minX = 1e9, minY = 1e9, maxX = -1, maxY = -1;
            for (let ty = 0; ty < TH; ty++) for (let tx = 0; tx < TW; tx++) if (L[ty][tx] === 'T') { minX = Math.min(minX, tx); minY = Math.min(minY, ty); maxX = Math.max(maxX, tx); maxY = Math.max(maxY, ty); }
            c.strokeStyle = 'rgba(220,236,255,.55)'; c.lineWidth = 2; c.setLineDash([5, 5]);
            c.strokeRect(offX + minX * s + 2, offY + minY * s + 2, (maxX - minX + 1) * s - 4, (maxY - minY + 1) * s - 4); c.setLineDash([]);
            wallLayer.tank = [offX + minX * s, offY + minY * s, (maxX - minX + 1) * s, (maxY - minY + 1) * s];
        }

        // ---------- falling water ----------
        const moved = new Uint8Array(CW * CH);
        function sim() {
            moved.fill(0);
            const [dx, dy] = DIRS[grav], px = -dy, py = dx;                    // perpendicular
            // sweep from the "bottom" up so each cell falls into space freed this tick
            const xs = dx > 0 ? -1 : 1, ys = dy > 0 ? -1 : 1;
            const x0 = xs > 0 ? 0 : CW - 1, y0 = ys > 0 ? 0 : CH - 1;
            const free = (x, y) => x >= 0 && y >= 0 && x < CW && y < CH && !wall[y * CW + x] && !grid[y * CW + x];
            for (let j = 0, y = y0; j < CH; j++, y += ys) for (let i = 0, x = x0; i < CW; i++, x += xs) {
                const k = y * CW + x; if (!grid[k] || moved[k]) continue;
                let nx = x + dx, ny = y + dy;
                if (!free(nx, ny)) {
                    const s = Math.random() < .5 ? 1 : -1;
                    if (free(x + dx + px * s, y + dy + py * s)) { nx = x + dx + px * s; ny = y + dy + py * s; }
                    else if (free(x + dx - px * s, y + dy - py * s)) { nx = x + dx - px * s; ny = y + dy - py * s; }
                    else if (free(x + px * s, y + py * s)) { nx = x + px * s; ny = y + py * s; }
                    else if (free(x - px * s, y - py * s)) { nx = x - px * s; ny = y - py * s; }
                    else continue;
                }
                grid[k] = 0; const n = ny * CW + nx; grid[n] = 1; moved[n] = 1;
            }
        }
        function inTank() { let n = 0; for (let k = 0; k < grid.length; k++) if (grid[k] && tank[k]) n++; return n; }
        function drawWater() {
            const d = img.data;
            for (let k = 0; k < grid.length; k++) {
                const o = k * 4;
                if (grid[k]) { d[o] = 120; d[o + 1] = 185; d[o + 2] = 245; d[o + 3] = 230; } else d[o + 3] = 0;
            }
            wx.putImageData(img, 0, 0);
        }

        function next() {
            state = 'between'; buzz([30, 50, 30]); tools.hidden = true;
            g.toast('FULL TANK', '물고기가 신나게 헤엄쳐요');
            setTimeout(() => { if (g.closed) return; if (lvl + 1 < LEVELS.length) load(lvl + 1); else finish(); }, 2000);
        }
        function finish() {
            state = 'end'; K.award('hourglass');
            const p = g.panel(`<p class="eg-kicker">ALL TANKS FULL</p><p class="eg-title">바다를 뒤집었어요</p>
                <p class="eg-text">위아래가 바뀌어도 물은 늘 길을 찾아요.<br>네 수조가 모두 찼어요.</p>
                <p class="eg-hint">마지막 물방울과 함께 조개 하나가 떨어졌어요.</p>
                <div class="eg-actions"><button type="button" class="btn btn-ghost eg-quit">수면으로</button><button type="button" class="btn btn-primary eg-again">처음부터</button></div>`);
            p.querySelector('.eg-quit').addEventListener('click', () => g.close());
            p.querySelector('.eg-again').addEventListener('click', () => { g.clearPanels(); load(0); });
        }

        let acc = 0;
        g.loop((dt, t) => {
            const { ctx, W, H } = g;
            const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#1f4f94'); bg.addColorStop(1, '#0b1d3a');
            ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
            if (!grid) return;
            // gravity from the phone unless the buttons took over
            if (motion.live && !manual && state === 'play') {
                const { gx, gy } = motion, ax = Math.abs(gx), ay = Math.abs(gy);
                if (Math.max(ax, ay) > .45) setGrav(ay >= ax ? (gy > 0 ? 0 : 2) : (gx > 0 ? 3 : 1));
            }
            if (state === 'play' || state === 'between') {
                acc += dt; let n = 0;
                while (acc > 1 / 90 && n++ < 3) { sim(); acc -= 1 / 90; }
                if (n >= 3) acc = 0;
            }
            const got = inTank(), need = Math.ceil(water0 * LEVELS[lvl].need), k = clamp(got / need, 0, 1);
            if (state === 'play') { held = got >= need ? held + dt : 0; if (held > 1) next(); }
            ctx.drawImage(wallLayer, 0, 0, W, H);
            drawWater();
            ctx.save(); ctx.imageSmoothingEnabled = true; ctx.globalAlpha = .55; ctx.drawImage(water, offX - cell * .3, offY - cell * .3, CW * cell + cell * .6, CH * cell + cell * .6);
            ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false; ctx.drawImage(water, offX, offY, CW * cell, CH * cell); ctx.restore();
            // the fish in the tank: flops when dry, swims when it's full
            const [tx, ty, tw, th] = wallLayer.tank, fx = tx + tw / 2 + Math.sin(t * (k > .9 ? 2 : .6)) * tw * .3 * k, fy = ty + th * (k > .2 ? .55 : .85) + Math.sin(t * 8) * (k < .2 ? 3 : 1);
            ctx.save(); ctx.translate(fx, fy); ctx.rotate(k < .2 ? Math.sin(t * 9) * .5 : 0); ctx.scale(Math.cos(t * (k > .9 ? 2 : .6)) > 0 ? 1 : -1, 1);
            ctx.fillStyle = '#ffafdc'; ctx.beginPath(); ctx.ellipse(0, 0, 9, 5, 0, 0, 6.283); ctx.fill(); ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(-14, -5); ctx.lineTo(-14, 5); ctx.fill();
            ctx.fillStyle = '#0b1d3a'; ctx.beginPath(); ctx.arc(4, -1.5, 1.4, 0, 6.283); ctx.fill(); ctx.restore();
            // gravity arrow
            flipping = Math.max(0, flipping - dt);
            ctx.fillStyle = `rgba(220,236,255,${.55 + flipping})`; ctx.font = `600 ${22 + flipping * 20}px Montserrat, sans-serif`; ctx.textAlign = 'center';
            ctx.fillText(ARROWS[grav], W / 2, offY - 14);
            g.hud(null, null, `${lvl + 1} / ${LEVELS.length}<br><span style="font-size:.8rem;opacity:.8">💧 ${Math.round(k * 100)}%</span>`);
        });

        const p = g.panel(`<p class="eg-kicker">HOURGLASS</p><p class="eg-title">모래시계 바다</p>
            <p class="eg-text">물은 언제나 바닥으로 흘러요.<br>그런데 바닥은 폰이 향한 쪽이에요.<br>폰을 기울이고 뒤집어서 물을 수조에 채워 주세요.</p>
            <p class="eg-small">화면 자동 회전은 꺼 두는 게 좋아요 · ⟲ ⟳ 버튼으로 돌려도 돼요</p>
            <div class="eg-actions"><button type="button" class="btn btn-primary eg-go">시작</button></div>`);
        p.querySelector('.eg-go').addEventListener('click', async () => { await motion.ask(); g.clearPanels(); load(0); });
    }

    if (K.q('hourglass')) setTimeout(() => game(), 900);
})();
