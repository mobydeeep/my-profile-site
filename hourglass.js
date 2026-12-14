/* MOBYDEEEP secret game — HOURGLASS (모래시계 바다).
 * Secret entry: turn the world upside down — flip the phone over (top down) and back up again,
 *   or twist two fingers half a turn on the hero.   Preview: ?hourglass  (?hourglass=12 → start at level 12)
 * Game: water always falls toward the ground — and the ground is wherever your phone says it is.
 *   Tilt or flip the phone (or use the ⟲ ⟳ buttons) to pour the water into the fish's tank. 20 levels.
 *   The water is a real little fluid (a few hundred particles), so it sloshes and spills.
 *   Every level was solved by test/gen_hourglass.js with this same fluid, and needs at least as many turns as the one before.
 */
(() => {
    const K = window.EggKit; if (!K) return;
    const { clamp, buzz, busy, reduce, motion, store } = K;
    const REACH_KEY = 'mobydeeep.hourglass.reached';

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

    // <sim> fluid core (copied into hourglass.js). Units: 1 = one tile. Particle-based fluid with double density relaxation.
    function makeWorld(map, seed = 1) {
        const TH = map.length, TW = map[0].length;
        const wall = new Uint8Array(TW * TH), tank = new Uint8Array(TW * TH);
        const xs = [], ys = [];
        let s = seed >>> 0 || 1; const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
        for (let ty = 0; ty < TH; ty++) for (let tx = 0; tx < TW; tx++) {
            const ch = map[ty][tx], k = ty * TW + tx;
            if (ch === '#') wall[k] = 1;
            if (ch === 'T') tank[k] = 1;
            if (ch === 'W') for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { xs.push(tx + .25 + a * .5 + (rnd() - .5) * .04); ys.push(ty + .25 + b * .5 + (rnd() - .5) * .04); }
        }
        const n = xs.length;
        const w = {
            TW, TH, wall, tank, n,
            x: Float32Array.from(xs), y: Float32Array.from(ys), px: new Float32Array(n), py: new Float32Array(n),
            vx: new Float32Array(n), vy: new Float32Array(n), rho: new Float32Array(n),
            head: new Int32Array(TW * TH), next: new Int32Array(n)
        };
        return w;
    }
    const FL = { H: 0.9, R0: 1.0, K: 900, KN: 2200, G: 38, VMAX: 22, PR: 0.16, VISC: 0.06 };
    function isWall(w, tx, ty) { return tx < 0 || ty < 0 || tx >= w.TW || ty >= w.TH || w.wall[ty * w.TW + tx]; }
    function stepWorld(w, gx, gy, dt) {
        const { n, x, y, px, py, vx, vy, head, next, TW, TH } = w, H = FL.H, H2 = H * H;
        for (let i = 0; i < n; i++) {
            vx[i] += gx * FL.G * dt; vy[i] += gy * FL.G * dt;
            px[i] = x[i]; py[i] = y[i];
            x[i] += vx[i] * dt; y[i] += vy[i] * dt;
        }
        // buckets per tile
        head.fill(-1);
        for (let i = 0; i < n; i++) { const tx = Math.min(TW - 1, Math.max(0, x[i] | 0)), ty = Math.min(TH - 1, Math.max(0, y[i] | 0)), k = ty * TW + tx; next[i] = head[k]; head[k] = i; }
        const dt2 = dt * dt;
        for (let i = 0; i < n; i++) {
            const xi = x[i], yi = y[i], tx = xi | 0, ty = yi | 0;
            let rho = 0, rhoN = 0;
            for (let b = ty - 1; b <= ty + 1; b++) { if (b < 0 || b >= TH) continue; for (let a = tx - 1; a <= tx + 1; a++) { if (a < 0 || a >= TW) continue;
                for (let j = head[b * TW + a]; j >= 0; j = next[j]) { if (j === i) continue; const dx = x[j] - xi, dy = y[j] - yi, d2 = dx * dx + dy * dy; if (d2 >= H2) continue; const q = 1 - Math.sqrt(d2) / H; rho += q * q; rhoN += q * q * q; } } }
            w.rho[i] = rho;
            const P = FL.K * (rho - FL.R0), PN = FL.KN * rhoN;
            let ox = 0, oy = 0;
            for (let b = ty - 1; b <= ty + 1; b++) { if (b < 0 || b >= TH) continue; for (let a = tx - 1; a <= tx + 1; a++) { if (a < 0 || a >= TW) continue;
                for (let j = head[b * TW + a]; j >= 0; j = next[j]) { if (j === i) continue; const dx = x[j] - xi, dy = y[j] - yi, d2 = dx * dx + dy * dy; if (d2 >= H2 || d2 < 1e-9) continue;
                    const d = Math.sqrt(d2), q = 1 - d / H, D = dt2 * (P * q + PN * q * q) * 0.5, ux = dx / d, uy = dy / d;
                    x[j] += ux * D; y[j] += uy * D; ox -= ux * D; oy -= uy * D;
                    // a little viscosity: neighbours drift together, which is what makes it slosh as one body
                    const rvx = vx[j] - vx[i], rvy = vy[j] - vy[i], inward = rvx * ux + rvy * uy;
                    if (inward < 0) { const I = FL.VISC * q * inward * 0.5; vx[i] += ux * I; vy[i] += uy * I; vx[j] -= ux * I; vy[j] -= uy * I; }
                } } }
            x[i] += ox; y[i] += oy;
        }
        // walls: push particles out of solid tiles, then rebuild velocity from the move
        const r = FL.PR;
        for (let i = 0; i < n; i++) {
            for (let it = 0; it < 2; it++) {
                const tx = Math.floor(x[i]), ty = Math.floor(y[i]);
                for (let b = ty - 1; b <= ty + 1; b++) for (let a = tx - 1; a <= tx + 1; a++) {
                    if (!isWall(w, a, b)) continue;
                    const cx = Math.max(a, Math.min(a + 1, x[i])), cy = Math.max(b, Math.min(b + 1, y[i]));
                    let dx = x[i] - cx, dy = y[i] - cy; const d = Math.hypot(dx, dy);
                    if (d >= r) continue;
                    if (d < 1e-6) {                                            // centre inside the block: leave by the nearest open face
                        const opts = [[a - r, y[i], !isWall(w, a - 1, b), x[i] - a], [a + 1 + r, y[i], !isWall(w, a + 1, b), a + 1 - x[i]], [x[i], b - r, !isWall(w, a, b - 1), y[i] - b], [x[i], b + 1 + r, !isWall(w, a, b + 1), b + 1 - y[i]]].filter(o => o[2]).sort((p, q) => p[3] - q[3]);
                        if (opts.length) { x[i] = opts[0][0]; y[i] = opts[0][1]; }
                        continue;
                    }
                    x[i] = cx + dx / d * r; y[i] = cy + dy / d * r;
                }
            }
            let nvx = (x[i] - px[i]) / dt, nvy = (y[i] - py[i]) / dt;
            const sp = Math.hypot(nvx, nvy); if (sp > FL.VMAX) { nvx *= FL.VMAX / sp; nvy *= FL.VMAX / sp; }
            vx[i] = nvx * 0.999; vy[i] = nvy * 0.999;
        }
    }
    function inTank(w) { let c = 0; for (let i = 0; i < w.n; i++) { const tx = w.x[i] | 0, ty = w.y[i] | 0; if (tx >= 0 && ty >= 0 && tx < w.TW && ty < w.TH && w.tank[ty * w.TW + tx]) c++; } return c; }
    // </sim>

    // ---------- levels: 18 × 30 tiles. # wall · W water · T the tank · . empty ----------
    const LEVELS = [
        { en: 'FIRST DROP', ko: '첫 물길', need: 0.7, map: [
            '##################', '#................#', '#..WWWWWWWWWWWW..#', '#..WWWWWWWWWWWW..#', '#..WWWWWWWWWWWW..#', '#................#',
            '#................#', '####..........####', '#####........#####', '######......######', '#######....#######', '#................#',
            '#................#', '#................#', '#................#', '#................#', '#................#', '#................#',
            '#................#', '#................#', '#................#', '#................#', '#................#', '#..#..........#..#',
            '#..#TTTTTTTTTT#..#', '#..#TTTTTTTTTT#..#', '#..#TTTTTTTTTT#..#', '#..#TTTTTTTTTT#..#', '#..#TTTTTTTTTT#..#', '##################'] },
        { en: 'UPSIDE DOWN', ko: '거꾸로', need: 0.5, map: [
            '##################', '#..#TTTTTTTT#....#', '#..#TTTTTTTT#....#', '#..#TTTTTTTT#....#', '#..#TTTTTTTT#....#', '#..#TTTTTTTT#....#',
            '#..#........#....#', '#................#', '#....##....##....#', '#...##......##...#', '#..##........##..#', '#................#',
            '#................#', '#................#', '#................#', '#................#', '#................#', '#................#',
            '#................#', '#................#', '#................#', '#................#', '#................#', '#................#',
            '#.....WWWWWW.....#', '#.....WWWWWW.....#', '#.....WWWWWW.....#', '#.....WWWWWW.....#', '#................#', '##################'] },
        { en: 'PUDDLES', ko: '물웅덩이', need: 0.46, map: [
            '##################', '#................#', '#................#', '#................#', '#................#', '#................#',
            '#....#######.....#', '#....#.....#.....#', '#....#.....#.....#', '#....#.....#.....#', '#....#.....#.....#', '#....#.....#.....#',
            '#...#............#', '#...########.....#', '#...#TTTTTT#.....#', '#...#TTTTTT#.....#', '#...#TTTTTT#.....#', '#...#TTTTTT#.....#',
            '#...#......#.....#', '#...#............#', '#.........#....#.#', '#.........#WWWW#.#', '#.........#WWWW#.#', '#.........#WWWW#.#',
            '#.........#WWWW#.#', '#.........######.#', '#................#', '#................#', '#................#', '##################'] },
        { en: 'TWO CUPS', ko: '두 개의 컵', need: 0.47, map: [
            '##################', '#................#', '#................#', '#................#', '#......#.......#.#', '#......#TTTTTTT#.#',
            '#......#TTTTTTT#.#', '#......#TTTTTTT#.#', '#......#TTTTTTT#.#', '#......#########.#', '#................#', '#................#',
            '#.#..#...........#', '#.#..............#', '#.#..#...........#', '#.#..#...........#', '#.####...........#', '#................#',
            '#................#', '#................#', '#................#', '#.#.....#........#', '#.#WWWWW.........#', '#.#WWWWW#........#',
            '#.#WWWWW#........#', '#.#WWWWW#........#', '#.#######........#', '#................#', '#................#', '##################'] },
        { en: 'STEP FALLS', ko: '계단 폭포', need: 0.52, map: [
            '##################', '#................#', '#................#', '#.....#..........#', '#.....#..........#', '#.....#..........#',
            '#.....#.......#..#', '#.....#TTTTTTT#..#', '#.....#TTTTTTT#..#', '#.....#TTTTTTT#..#', '#.....#TTTTTTT#..#', '#.....#########..#',
            '#................#', '#................#', '#................#', '#................#', '#................#', '#........#....#..#',
            '#........#.......#', '#........#....#..#', '#........######..#', '#................#', '#................#', '#....#......#....#',
            '#....#WWWWWW#....#', '#....#WWWWWW####.#', '#....#WWWWWW#....#', '#....########....#', '#..........#.....#', '##################'] },
        { en: 'LITTLE DAM', ko: '작은 댐', need: 0.54, map: [
            '##################', '#................#', '#......#########.#', '#......#TTTTTTT#.#', '########TTTTTTT#.#', '#......#TTTTTTT#.#',
            '#......#TTTTTTT#.#', '#......#.......#.#', '#................#', '#.#........#.....#', '#.#WWWWWWWW#.....#', '#.#WWWWWWWW#.....#',
            '#.#WWWWWWWW#.....#', '#.#WWWWWWWW#.....#', '#.##########.....#', '#....#...........#', '#....#...........#', '#....#...........#',
            '#....#...........#', '#................#', '#................#', '#................#', '##......########.#', '##......#........#',
            '##......#......#.#', '##......#......#.#', '##......#......#.#', '##...............#', '##...............#', '##################'] },
        { en: 'TILTED ROOM', ko: '기울어진 방', need: 0.58, map: [
            '##################', '#................#', '#.....########...#', '#...##...........#', '#.....#.......####', '#.....#..........#',
            '#.....########...#', '#####............#', '#.########.......#', '#.#TTTTTT#.......#', '#.#TTTTTT#.......#', '#.#TTTTTT#.......#',
            '#.#TTTTTT#.......#', '#.#......#.......#', '#................#', '#................#', '#................#', '#..........#.....#',
            '#..........#.....#', '#..........#.....#', '#..........#.....#', '#..........#.....#', '#......#.......#.#', '#......#WWWWWWW..#',
            '#......#WWWWWWW#.#', '#......#WWWWWWW#.#', '#......#WWWWWWW#.#', '#......#########.#', '#................#', '##################'] },
        { en: 'HIDDEN CHANNEL', ko: '숨은 수로', need: 0.59, map: [
            '##################', '#................#', '#.#............#.#', '#.########....####', '#.#......#.....#.#', '#.#......#.....#.#',
            '#.#......#.....#.#', '#.#......#.......#', '#.#......#.......#', '#.#..............#', '#.#..............#', '#................#',
            '#.............#..#', '#..........#####.#', '#..............#.#', '#.########.#...#.#', '#.#TTTTTT#.#...#.#', '#.#TTTTTT#....#..#',
            '#.#TTTTTT#....#..#', '#.#......#.......#', '#................#', '#................#', '#.....#.....#....#', '#.....#WWWWW.....#',
            '#.....#WWWWW#....#', '#.....#WWWWW#....#', '#.....#WWWWW#....#', '#.....#######....#', '#........#.......#', '##################'] },
        { en: 'FORKS', ko: '갈림길', need: 0.6, map: [
            '##################', '#................#', '#......#########.#', '#......#TTTTTTT#.#', '#......#TTTTTTT#.#', '#......#TTTTTTT#.#',
            '#......#.......#.#', '#................#', '#..............###', '#..#......#......#', '#..#WWWWWW.......#', '#..#WWWWWW#......#',
            '#..#WWWWWW#......#', '#..########......#', '#................#', '#................#', '#................#', '#................#',
            '#...####.........#', '#................#', '#......#.........#', '#......#.........#', '#...####.........#', '#................#',
            '#................#', '#................#', '#................#', '#................#', '#................#', '##################'] },
        { en: 'SIDEWAYS', ko: '옆으로', need: 0.69, map: [
            '##################', '#................#', '#......#.........#', '#WWWWWW#.........#', '#WWWWWW#.........#', '#WWWWWW#.........#',
            '#WWWWWW#.........#', '########.........#', '#................#', '#................#', '#................#', '#................#',
            '#................#', '#................#', '#................#', '#................#', '#................#', '#................#',
            '#................#', '#................#', '#................#', '#................#', '#................#', '#.........#......#',
            '#.........#TTTTTT#', '#.........#TTTTTT#', '#.........#TTTTTT#', '#.........#TTTTTT#', '#.........#TTTTTT#', '##################'] },
        { en: 'THE LONG WAY', ko: '돌아가는 길', need: 0.7, map: [
            '##################', '#TTTTTT#.WWWWWWW.#', '#TTTTTT#.WWWWWWW.#', '#TTTTTT#.WWWWWWW.#', '#......#.........#', '#......#.........#',
            '#......#.........#', '#......#.........#', '#......#.........#', '#......#.........#', '#......#.........#', '#......#.........#',
            '#......#.........#', '#......#.........#', '#......#.........#', '#......#.........#', '#......#.........#', '#......#.........#',
            '#......#.........#', '#......#.........#', '#......#.........#', '#......#.........#', '#......#.........#', '#......#.........#',
            '#......#.........#', '#................#', '#................#', '#................#', '#................#', '##################'] },
        { en: 'BACKFLOW', ko: '역류', need: 0.73, map: [
            '##################', '#................#', '#..###############', '#..#TTTTTTT.######', '#..#TTTTTTT......#', '#..#TTTTTTT......#',
            '#..#########.....#', '#................#', '#....#........#..#', '#....#WWWWWWWW#..#', '#....#WWWWWWWW#..#', '#....#WWWWWWWW#..#',
            '#....##########..#', '#................#', '#................#', '#................#', '#................#', '#................#',
            '#......########..#', '#......#.........#', '#......#.........#', '#......#.........#', '#......#.........#', '#......########..#',
            '#................#', '#................#', '########.........#', '#................#', '#................#', '##################'] },
        { en: 'UPTURNED CUP', ko: '뒤집힌 컵', need: 0.44, map: [
            '##################', '#................#', '#................#', '#................#', '#...........####.#', '#...........#....#',
            '#....#####..#..#.#', '#........#..#..#.#', '#....#...#..#..#.#', '#....#...#..#..#.#', '#....#...#.......#', '#....#...#.......#',
            '#................#', '#................#', '#................#', '#................#', '#................#', '#.#.......#......#',
            '#.#WWWWWWW.......#', '#.#WWWWWWW#......#', '#.#WWWWWWW#......#', '#.#########......#', '#................#', '#.....#######....#',
            '#.....#TTTTT.....#', '#.....#TTTTT.....#', '#.....#TTTTT.....#', '#....########....#', '#....#...........#', '##################'] },
        { en: 'WATERWHEEL', ko: '물레방아', need: 0.45, map: [
            '##################', '#................#', '#.......####.....#', '#.......#..#.....#', '#.......#..#.....#', '#.......#..#.....#',
            '#.......#..#.....#', '#.......#..#.....#', '#................#', '#................#', '#................#', '#................#',
            '#................#', '#................#', '#..#.......#.....#', '#...WWWWWWW#.....#', '#..#WWWWWWW#.....#', '#..#WWWWWWW#.....#',
            '#..#WWWWWWW#.....#', '#..#########.....#', '#................#', '#.....#########..#', '#.....#TTTTTTT#..#', '#.....#TTTTTTT#..#',
            '#.....#TTTTTTT#..#', '#.....#.......#..#', '#................#', '#................#', '#................#', '##################'] },
        { en: 'CISTERN', ko: '지하 저수지', need: 0.48, map: [
            '##################', '#................#', '#................#', '#................#', '#..########......#', '#.........#......#',
            '#..#......#......#', '#..#......#......#', '#..#......#......#', '#................#', '#................#', '#................#',
            '#................#', '#................#', '#................#', '#..#........#....#', '#..#WWWWWWWW#....#', '#..#WWWWWWWW#....#',
            '#..#WWWWWWWW#....#', '#..#WWWWWWWW#....#', '#..##########....#', '#................#', '#...#######......#', '#....TTTTT#......#',
            '#....TTTTT#......#', '#....TTTTT#......#', '#....TTTTT##.....#', '#...########.....#', '#..........#.....#', '##################'] },
        { en: 'TIDES', ko: '조수 간만', need: 0.49, map: [
            '##################', '#................#', '#................#', '#................#', '#.#..............#', '#.#..............#',
            '#.#..............#', '#................#', '#..#........#....#', '#...WWWWWWWW#....#', '#..#WWWWWWWW#....#', '#..#WWWWWWWW#....#',
            '#..#WWWWWWWW#....#', '#..##########....#', '#................#', '#.......#......#.#', '#.......#......#.#', '#.......#......#.#',
            '#.......########.#', '#............#...#', '#............#...#', '#...##########...#', '#...#TTTTTTT.#...#', '#...#TTTTTTT.#...#',
            '#...#TTTTTTT.#...#', '#...#TTTTTTT.....#', '#...#########....#', '#....#.....#.....#', '#....#.....#.....#', '##################'] },
        { en: 'WHIRL TANK', ko: '소용돌이 통', need: 0.51, map: [
            '##################', '#................#', '#................#', '#................#', '#................#', '#................#',
            '#................#', '#................#', '#.....#####......#', '#.........#....#.#', '#.#####...#TTTT#.#', '#.....#...#TTTT###',
            '#.....#...#TTTT#.#', '#.#####...######.#', '#................#', '#................#', '#................#', '#........#.......#',
            '#..#.......#.....#', '#..#WWWWWWW#.....#', '#..#WWWWWWW#.....#', '#..#WWWWWWW#.....#', '#..#########.....#', '#....#...#.......#',
            '#....#...#####...#', '#....#...........#', '#................#', '#................#', '#................#', '##################'] },
        { en: 'WATER MAZE', ko: '물의 미로', need: 0.52, map: [
            '##################', '#................#', '#................#', '#.....#####......#', '#.....#...#......#', '#.....#...#......#',
            '#.....#...#......#', '#.....#...#......#', '#................#', '#................#', '#................#', '#................#',
            '#.......#......#.#', '#........WWWWWW#.#', '#.......#WWWWWW#.#', '#.......#WWWWWW#.#', '#.......########.#', '#................#',
            '#................#', '#..########......#', '#..#TTTTTT#......#', '#..#TTTTTT#......#', '#..#TTTTTT#......#', '#..#TTTTTT#......#',
            '#..#......#......#', '#................#', '#..........#######', '#................#', '#................#', '##################'] },
        { en: 'HOURGLASS', ko: '모래시계', need: 0.6, map: [
            '##################', '#................#', '#................#', '#................#', '#................#', '#..........#..#..#',
            '#..........#..#..#', '#..........#..#..#', '#..........####..#', '#................#', '#................#', '#................#',
            '#................#', '#................#', '#..###..##########', '#.......#TTTTTT..#', '#.......#TTTTTT..#', '#.......#TTTTTT..#',
            '#.......#TTTTTT..#', '#.......########.#', '#................#', '#................#', '#.#........#.....#', '#..WWWWWWWW#.....#',
            '#.#WWWWWWWW#.....#', '#.#WWWWWWWW#.....#', '#.#WWWWWWWW#.....#', '#.##########.....#', '#................#', '##################'] },
        { en: 'LAST DROP', ko: '마지막 한 방울', need: 0.44, map: [
            '##################', '#................#', '#................#', '#................#', '#.#.......#......#', '#..WWWWWWW#......#',
            '#.#WWWWWWW####...#', '#.#WWWWWWW#......#', '#.#########......#', '#................#', '#................#', '#.#####..........#',
            '#.....#..........#', '#.....#..........#', '#.....#..........#', '#.#####..#######.#', '#........#.......#', '#........#.....#.#',
            '#........#.....#.#', '#................#', '#................#', '#................#', '#................#', '#.........########',
            '#.........#TTTT#.#', '#.........#TTTT#.#', '#.........#TTTT#.#', '#.........#....#.#', '#................#', '##################'] }
    ];
    const TW = 18, TH = 30;

    function game(ox, oy) {
        if (document.querySelector('dialog.egg')) return;
        const g = K.open({ label: '모래시계 바다 미니게임', bg: '#0b1d3a', ox, oy });
        g.hud('HOURGLASS', '모래시계 바다', '');
        let lvl = 0, state = 'intro', world = null, need = 0, wallLayer = null, held = 0, manual = false;
        let gvx = 0, gvy = 1, manualDir = 0, flash = 0;                   // gravity, as a screen vector
        const tools = g.el(`<div class="eg-tools" hidden><button type="button" class="hg-l" aria-label="중력 왼쪽으로 돌리기">⟲</button><button type="button" class="hg-r" aria-label="중력 오른쪽으로 돌리기">⟳</button></div>`);
        const DIR = [[0, 1], [-1, 0], [0, -1], [1, 0]];
        const turn = (k) => { manual = true; manualDir = (manualDir + k + 4) % 4; flash = .6; buzz(10); };
        tools.querySelector('.hg-l').addEventListener('click', () => turn(3));
        tools.querySelector('.hg-r').addEventListener('click', () => turn(1));
        // water is drawn from a small density image, smoothed up: soft, round, moving surfaces
        const RES = 6, FW = TW * RES, FH = TH * RES;
        const field = new Float32Array(FW * FH), wc = document.createElement('canvas'); wc.width = FW; wc.height = FH;
        const wx = wc.getContext('2d'), img = wx.createImageData(FW, FH);
        const KR = 5, kern = []; for (let j = -KR; j <= KR; j++) for (let i = -KR; i <= KR; i++) { const d = Math.hypot(i, j) / (KR + .5); kern.push(d < 1 ? (1 - d * d) * (1 - d * d) : 0); }
        let cell = 6, offX = 0, offY = 0;
        function layout() { cell = Math.floor(Math.min((g.W - 16) / TW, (g.H - 150) / TH)); offX = Math.round((g.W - cell * TW) / 2); offY = Math.round(80 + (g.H - 150 - cell * TH) / 2); bakeWalls(); }
        g.onresize = () => { if (world) layout(); };

        function load(i) {
            lvl = i; if (i > store.get(REACH_KEY, 0)) store.set(REACH_KEY, i);
            world = makeWorld(LEVELS[i].map, 1);              // the same water the level was solved with
            need = Math.ceil(world.n * LEVELS[i].need);
            held = 0; manual = false; manualDir = 0; gvx = 0; gvy = 1; state = 'play'; layout();
            tools.hidden = false;
            g.toast(LEVELS[i].en, `${LEVELS[i].ko} · 물 ${Math.round(LEVELS[i].need * 100)}% 채우기`);
        }
        function bakeWalls() {
            const { W, H, dpr } = g, L = LEVELS[lvl].map, s = cell;
            wallLayer = document.createElement('canvas'); wallLayer.width = W * dpr; wallLayer.height = H * dpr;
            const c = wallLayer.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
            const gr = c.createLinearGradient(0, offY, 0, offY + TH * s); gr.addColorStop(0, '#d5e2f5'); gr.addColorStop(1, '#93acd2');     // pale stone, so the blue water stands out
            c.fillStyle = gr;
            c.save(); c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = s * .6; c.shadowOffsetY = s * .15; c.beginPath();
            for (let ty = 0; ty < TH; ty++) for (let tx = 0; tx < TW; tx++) if (L[ty][tx] === '#') c.rect(offX + tx * s - .5, offY + ty * s - .5, s + 1, s + 1);
            c.fill(); c.restore();
            c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 1;
            for (let ty = 0; ty < TH; ty++) for (let tx = 0; tx < TW; tx++) if (L[ty][tx] === '#' && ty > 0 && L[ty - 1][tx] !== '#') { c.beginPath(); c.moveTo(offX + tx * s + 1, offY + ty * s + .5); c.lineTo(offX + tx * s + s - 1, offY + ty * s + .5); c.stroke(); }
            let minX = 1e9, minY = 1e9, maxX = -1, maxY = -1;
            for (let ty = 0; ty < TH; ty++) for (let tx = 0; tx < TW; tx++) if (L[ty][tx] === 'T') { minX = Math.min(minX, tx); minY = Math.min(minY, ty); maxX = Math.max(maxX, tx); maxY = Math.max(maxY, ty); }
            c.fillStyle = 'rgba(220,236,255,.06)'; c.fillRect(offX + minX * s, offY + minY * s, (maxX - minX + 1) * s, (maxY - minY + 1) * s);
            c.strokeStyle = 'rgba(220,236,255,.55)'; c.lineWidth = 2; c.setLineDash([5, 5]);
            c.strokeRect(offX + minX * s + 2, offY + minY * s + 2, (maxX - minX + 1) * s - 4, (maxY - minY + 1) * s - 4); c.setLineDash([]);
            wallLayer.tank = [offX + minX * s, offY + minY * s, (maxX - minX + 1) * s, (maxY - minY + 1) * s];
        }
        function drawWater(t) {
            field.fill(0);
            const { n, x, y } = world;
            for (let p = 0; p < n; p++) {
                const cx = Math.round(x[p] * RES), cy = Math.round(y[p] * RES);
                let k = 0;
                for (let j = -KR; j <= KR; j++) { const Y = cy + j; if (Y < 0 || Y >= FH) { k += 2 * KR + 1; continue; }
                    for (let i = -KR; i <= KR; i++, k++) { const X = cx + i; if (X >= 0 && X < FW) field[Y * FW + X] += kern[k]; } }
            }
            const d = img.data, TH0 = 0.75;
            for (let k = 0; k < field.length; k++) {
                const v = field[k], o = k * 4;
                if (v < TH0 - .25) { d[o + 3] = 0; continue; }
                const a = Math.min(1, (v - (TH0 - .25)) / .5);                    // soft edge
                const depth = Math.min(1, (v - TH0) / 3), edge = Math.max(0, 1 - Math.abs(v - TH0) / .35);
                const sh = Math.sin((k % FW) * .35 + t * 3 + ((k / FW) | 0) * .2) * 8;
                d[o] = 70 - depth * 40 + edge * 150 + sh; d[o + 1] = 150 - depth * 50 + edge * 90 + sh; d[o + 2] = 235 - depth * 40 + edge * 20;
                d[o + 3] = a * (200 + edge * 55);
            }
            wx.putImageData(img, 0, 0);
            const { ctx } = g; ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(wc, offX, offY, TW * cell, TH * cell); ctx.restore();
        }

        function next() {
            state = 'between'; buzz([30, 50, 30]); tools.hidden = true;
            g.toast('FULL TANK', '물고기가 신나게 헤엄쳐요');
            setTimeout(() => { if (g.closed) return; if (lvl + 1 < LEVELS.length) load(lvl + 1); else finish(); }, 2000);
        }
        function finish() {
            state = 'end'; K.award('hourglass');
            const p = g.panel(`<p class="eg-kicker">ALL TANKS FULL</p><p class="eg-title">바다를 뒤집었어요</p>
                <p class="eg-text">위아래가 바뀌어도 물은 늘 길을 찾아요.<br>스무 개의 수조가 모두 찼어요.</p>
                <p class="eg-hint">마지막 물방울과 함께 보석 <b>P</b>가 떨어졌어요.<br><small style="opacity:.7">게임을 닫으면 보석함으로 날아가요.</small></p>
                <div class="eg-actions"><button type="button" class="btn btn-ghost eg-quit">수면으로</button><button type="button" class="btn btn-primary eg-again">처음부터</button></div>`);
            p.querySelector('.eg-quit').addEventListener('click', () => g.close());
            p.querySelector('.eg-again').addEventListener('click', () => { g.clearPanels(); load(0); });
        }

        let acc = 0;
        g.loop((dt, t) => {
            const { ctx, W, H } = g;
            const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0f2a55'); bg.addColorStop(1, '#06122a');
            ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
            if (!world) return;
            // gravity: the phone's own tilt (smoothly), or the buttons
            let tx = 0, ty = 1;
            if (manual || !motion.live) [tx, ty] = DIR[manualDir];
            else { const m = Math.hypot(motion.gx, motion.gy); if (m > .3) { tx = motion.gx / m; ty = motion.gy / m; } else { tx = gvx; ty = gvy; } }
            const ease = Math.min(1, dt * 8); gvx += (tx - gvx) * ease; gvy += (ty - gvy) * ease;
            const gl = Math.hypot(gvx, gvy) || 1;
            if (state === 'play' || state === 'between') {
                acc += dt; let n = 0;
                while (acc >= 1 / 120 && n++ < 4) { stepWorld(world, gvx / gl, gvy / gl, 1 / 120); acc -= 1 / 120; }
                if (n >= 4) acc = 0;
            }
            const got = inTank(world), k = clamp(got / need, 0, 1);
            if (state === 'play') { held = got >= need ? held + dt : 0; if (held > 1) next(); }
            ctx.drawImage(wallLayer, 0, 0, W, H);
            drawWater(t);
            // the fish: flops when dry, swims when the tank fills
            const [qx, qy, qw, qh] = wallLayer.tank, sw = k > .9 ? 2 : .6, fx = qx + qw / 2 + Math.sin(t * sw) * qw * .3 * k, fy = qy + qh * (k > .2 ? .55 : .85) + Math.sin(t * 8) * (k < .2 ? 3 : 1);
            ctx.save(); ctx.translate(fx, fy); ctx.rotate(k < .2 ? Math.sin(t * 9) * .5 : 0); ctx.scale(Math.cos(t * sw) > 0 ? 1 : -1, 1);
            ctx.fillStyle = '#ffafdc'; ctx.beginPath(); ctx.ellipse(0, 0, 9, 5, 0, 0, 6.283); ctx.fill(); ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(-14, -5); ctx.lineTo(-14, 5); ctx.fill();
            ctx.fillStyle = '#0b1d3a'; ctx.beginPath(); ctx.arc(4, -1.5, 1.4, 0, 6.283); ctx.fill(); ctx.restore();
            // which way is down
            flash = Math.max(0, flash - dt);
            ctx.save(); ctx.translate(W / 2, offY - 18); ctx.rotate(Math.atan2(gvy, gvx) - Math.PI / 2);
            ctx.fillStyle = `rgba(220,236,255,${.6 + flash})`; ctx.beginPath(); ctx.moveTo(0, 9); ctx.lineTo(-6, -2); ctx.lineTo(-2, -2); ctx.lineTo(-2, -9); ctx.lineTo(2, -9); ctx.lineTo(2, -2); ctx.lineTo(6, -2); ctx.closePath(); ctx.fill(); ctx.restore();
            g.hud(null, null, `${lvl + 1} / ${LEVELS.length}<br><span style="font-size:.8rem;opacity:.8">💧 ${Math.round(k * 100)}%</span>`);
        });

        const q = location.search.match(/[?&]hourglass=(\d+)/), reached = store.get(REACH_KEY, 0);
        const p = g.panel(`<p class="eg-kicker">HOURGLASS</p><p class="eg-title">모래시계 바다</p>
            <p class="eg-text">물은 언제나 바닥으로 흘러요.<br>그런데 바닥은 폰이 향한 쪽이에요.<br>폰을 기울이고 뒤집어서 물을 수조에 채워 주세요.</p>
            <p class="eg-small">화면 자동 회전은 꺼 두는 게 좋아요 · ⟲ ⟳ 버튼으로 돌려도 돼요 · ${LEVELS.length}단계</p>
            <div class="eg-actions">${reached > 0 ? `<button type="button" class="btn btn-ghost eg-cont">이어하기 · ${reached + 1}단계</button>` : ''}<button type="button" class="btn btn-primary eg-go">처음부터</button></div>`);
        p.querySelector('.eg-go').addEventListener('click', async () => { await motion.ask(); g.clearPanels(); load(q ? clamp(+q[1] - 1, 0, LEVELS.length - 1) : 0); });
        p.querySelector('.eg-cont')?.addEventListener('click', async () => { await motion.ask(); g.clearPanels(); load(reached); });
    }

    if (K.q('hourglass')) setTimeout(() => game(), 900);
    (window.MDPGames ||= {}).hourglass = (x, y) => game(x, y);
})();
