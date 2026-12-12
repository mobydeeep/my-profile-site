/* MOBYDEEEP secret game — PEARL (진주 굴리기).
 * Secret entry: a tiny water drop rests just right of the ripple under the hero wordmark.
 *   Tap it (iPhone asks for motion access), then hold the phone level: the drop rolls with the tilt
 *   and settles in the middle of a faint ring like a spirit level. Keep it there for 2.5 s →
 *   it hardens into a pearl and the game opens.
 *   No tilt sensor (desktop, or access denied): press and hold the drop instead.   Preview: ?pearl
 * Game: tilt to roll the pearl through 8 sea-floor mazes into the open shell.
 *   Currents push, whirlpools swallow, jellyfish sting, the deepest levels are dark.
 *   No tilt? Drag anywhere like a joystick, or use the arrow keys / WASD. Double-tap = re-level.
 */
(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const BEST_KEY = 'mobydeeep.pearl.best';
    const store = {
        get() { try { return +localStorage.getItem(BEST_KEY) || 0; } catch { return 0; } },
        set(v) { try { localStorage.setItem(BEST_KEY, String(v)); } catch { } }
    };
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const $ = (s, r = document) => r.querySelector(s);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const busy = () => !!document.querySelector('dialog[open], .vhs, .finale, .dream.show') ||
        !($('#deep')?.hidden ?? true) || document.body.classList.contains('mirroring');
    const fmtTime = (s) => { const m = Math.floor(s / 60), r = s - m * 60; return `${String(m).padStart(2, '0')}:${r.toFixed(1).padStart(4, '0')}`; };
    const buzz = (p) => { try { navigator.vibrate?.(p); } catch { } };

    // =====================================================================
    // Styles
    // =====================================================================
    document.head.insertAdjacentHTML('beforeend', `<style id="pearl-style">
    .pearl-spot { position: relative; width: 0; height: 0; z-index: 3; }
    .pearl-drop {
        position: absolute; left: clamp(54px, 7vw, 80px); top: -26px; width: 34px; height: 34px; margin: -17px 0 0 -17px;
        padding: 0; border: 0; background: transparent; cursor: pointer; -webkit-tap-highlight-color: transparent; touch-action: manipulation;
    }
    .pearl-drop i {
        position: absolute; left: 50%; top: 50%; width: 10px; height: 10px; margin: -5px 0 0 -5px;
        transform: translate(var(--dx, 0px), var(--dy, 0px)) rotate(45deg);
        border-radius: 0 50% 50% 50%;                                   /* a teardrop, point up — flat like the tail mark */
        background: linear-gradient(135deg, #8dbcf0 0%, #4f8fdc 45%, #1f4f94 80%, #0b1d3a 100%);
        opacity: .6; transition: opacity .6s, border-radius .8s var(--ease), background .8s, box-shadow .8s, width .8s, height .8s, margin .8s;
    }
    .pearl-drop i::after {
        content: ""; position: absolute; left: 22%; top: 30%; width: 26%; height: 26%; border-radius: 50%; background: rgba(255,255,255,.75);
        transition: opacity .6s;
    }
    .pearl-drop:hover i, .pearl-spot.on .pearl-drop i { opacity: 1; }
    .pearl-ring {
        position: absolute; left: clamp(54px, 7vw, 80px); top: -26px; width: 44px; height: 44px; margin: -22px 0 0 -22px; border-radius: 50%;
        pointer-events: none; opacity: 0; transform: scale(.6); transition: opacity .6s, transform .6s var(--ease);
        background: conic-gradient(from -90deg, #8dbcf0, #2f6fc4 calc(var(--p, 0) * 360deg), transparent 0);
        -webkit-mask: radial-gradient(circle, transparent 20px, #000 20.5px); mask: radial-gradient(circle, transparent 20px, #000 20.5px);
    }
    .pearl-ring::before { content: ""; position: absolute; inset: 0; border-radius: 50%; box-shadow: inset 0 0 0 1px rgba(47,111,196,.22); }
    .pearl-ring::after { content: ""; position: absolute; left: 50%; top: 50%; width: 14px; height: 14px; margin: -7px 0 0 -7px; border-radius: 50%; box-shadow: inset 0 0 0 1px rgba(47,111,196,.3); }
    .is-night .pearl-ring::before { box-shadow: inset 0 0 0 1px rgba(220,236,255,.25); }
    .is-night .pearl-ring::after { box-shadow: inset 0 0 0 1px rgba(220,236,255,.35); }
    .pearl-spot.on .pearl-ring { opacity: 1; transform: none; }
    .pearl-spot.hard .pearl-drop i {
        width: 13px; height: 13px; margin: -6.5px 0 0 -6.5px; border-radius: 50%; opacity: 1;
        background: radial-gradient(circle at 34% 30%, #fff 0 22%, #f4f0ff 40%, #d9e4f7 70%, #b8c9e6 100%);
        box-shadow: 0 0 14px 4px rgba(220,236,255,.95), 0 0 34px 10px rgba(141,188,240,.55);
    }
    .pearl-spot.hard .pearl-drop i::after { opacity: 0; }
    .is-night .pearl-drop i { opacity: .85; filter: drop-shadow(0 0 1px rgba(220,236,255,.9)) drop-shadow(0 0 8px rgba(141,188,240,.6)); }

    dialog.pearl {
        position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: 0; border: 0;
        z-index: 320; overflow: hidden; background: #0b1d3a; color: #fff; touch-action: none; user-select: none; -webkit-user-select: none;
        opacity: 0; transition: opacity .8s var(--ease);
    }
    dialog.pearl.show { opacity: 1; }
    dialog.pearl canvas { position: absolute; inset: 0; display: block; }
    .pg-hud { position: absolute; top: max(16px, env(safe-area-inset-top)); left: 20px; right: 76px; display: flex; justify-content: space-between; align-items: flex-start; pointer-events: none; font-family: var(--wide); }
    .pg-lv b { display: block; font-size: 1.5rem; font-weight: 600; letter-spacing: .06em; line-height: 1; }
    .pg-lv span { display: block; margin-top: 6px; font-size: .62rem; letter-spacing: .3em; opacity: .7; }
    .pg-time { font-size: 1rem; font-weight: 600; letter-spacing: .08em; font-variant-numeric: tabular-nums; padding-top: 4px; opacity: .9; }
    .pg-x {
        position: absolute; top: max(12px, env(safe-area-inset-top)); right: 16px; width: 44px; height: 44px; border-radius: 14px;
        font-size: 1.5rem; line-height: 1; color: #fff; background: rgba(255,255,255,.1); border: 1px solid rgba(255,255,255,.6); cursor: pointer;
    }
    .pg-toast { position: absolute; left: 0; right: 0; top: 40%; text-align: center; pointer-events: none; opacity: 0; font-family: var(--wide); text-shadow: 0 2px 20px rgba(6,18,42,.6); }
    .pg-toast b { display: block; font-size: clamp(1.1rem, 4.4vw, 1.5rem); font-weight: 600; letter-spacing: .35em; padding-left: .35em; }
    .pg-toast span { display: block; margin-top: 8px; font-family: "Pretendard Variable", sans-serif; font-size: .9rem; letter-spacing: .08em; opacity: .85; }
    .pg-toast.show { animation: pgToast 2.2s var(--ease) both; }
    @keyframes pgToast { 0% { opacity: 0; transform: translateY(12px); } 18%, 72% { opacity: 1; transform: none; } 100% { opacity: 0; transform: translateY(-8px); } }
    .pg-panel {
        position: absolute; left: 50%; top: 50%; transform: translate(-50%, -48%); width: min(88vw, 360px); padding: 28px 24px 22px; border-radius: 26px;
        text-align: center; color: var(--navy); background: linear-gradient(180deg, rgba(255,255,255,.95), rgba(236,243,251,.95));
        box-shadow: 0 30px 80px rgba(2,6,23,.45); animation: pgPanel .5s var(--ease) both;
    }
    .pg-panel[hidden] { display: none; }
    @keyframes pgPanel { from { opacity: 0; transform: translate(-50%, -40%); } }
    .pg-kicker { font-family: var(--wide); font-size: .66rem; letter-spacing: .35em; padding-left: .35em; color: var(--red); }
    .pg-title { margin: 10px 0 6px; font-size: 1.45rem; font-weight: 800; }
    .pg-text { font-size: .92rem; line-height: 1.65; color: #33425c; word-break: keep-all; }
    .pg-small { margin-top: 10px; font-size: .78rem; color: var(--gray); word-break: keep-all; }
    .pg-big { margin: 12px 0 4px; font-family: var(--wide); font-weight: 600; font-size: 2.6rem; line-height: 1; font-variant-numeric: tabular-nums; background: var(--grad); -webkit-background-clip: text; background-clip: text; color: transparent; }
    .pg-new { display: inline-block; margin-top: 8px; padding: 3px 12px; border-radius: 999px; font-size: .76rem; font-weight: 800; color: #fff; background: var(--grad); }
    .pg-new[hidden] { display: none; }
    .pg-hint { margin: 14px 0 4px; padding: 12px 14px; border-radius: 14px; background: rgba(47,111,196,.08); font-family: "Noto Serif KR", "Batang", Georgia, serif; font-size: .88rem; line-height: 1.6; color: var(--navy); word-break: keep-all; }
    .pg-actions { display: flex; gap: 8px; margin-top: 18px; }
    .pg-actions .btn { flex: 1; justify-content: center; padding-left: 10px; padding-right: 10px; }
    </style>`);

    // =====================================================================
    // Tilt (deviceorientation, corrected for screen rotation)
    // =====================================================================
    const tilt = { x: 0, y: 0, live: false };
    let listening = false;
    function onOri(e) {
        if (e.beta == null || e.gamma == null) return;
        const a = ((screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0) % 360;
        const g = e.gamma, b = e.beta;
        let x = g, y = b;
        if (a === 90) { x = b; y = -g; } else if (a === 270 || a === -90) { x = -b; y = g; } else if (a === 180) { x = -g; y = -b; }
        tilt.x = x; tilt.y = y; tilt.live = true;
    }
    async function askMotion() {
        const D = window.DeviceOrientationEvent;
        if (!D) return false;
        let ok = true;
        if (typeof D.requestPermission === 'function') {          // iPhone: must be called straight from the tap
            ok = D.requestPermission().then(r => r === 'granted', () => false);
        }
        if (!listening) { addEventListener('deviceorientation', onOri); listening = true; }
        if (!(await ok) && !tilt.live) return false;
        for (let i = 0; i < 14 && !tilt.live; i++) await sleep(50);
        return tilt.live;
    }

    // =====================================================================
    // Secret entry — the drop that becomes a pearl
    // =====================================================================
    const ripple = $('.hero-ripple');
    if (!ripple) return;
    const spot = document.createElement('span');
    spot.className = 'pearl-spot';
    spot.innerHTML = `<span class="pearl-ring"></span><button type="button" class="pearl-drop" aria-label="물방울"><i></i></button>`;
    ripple.after(spot);
    const drop = $('.pearl-drop', spot), dropI = $('i', drop), ring = $('.pearl-ring', spot);

    let mode = '', prog = 0, idle = 0, dx = 0, dy = 0, eraf = 0, elast = 0, holding = false, opening = false;
    function setProg(p) { prog = clamp(p, 0, 1); ring.style.setProperty('--p', prog.toFixed(3)); }
    function stopEntry() {
        cancelAnimationFrame(eraf); mode = ''; setProg(0); holding = false;
        spot.classList.remove('on'); dropI.style.setProperty('--dx', '0px'); dropI.style.setProperty('--dy', '0px');
    }
    function entryLoop(ms) {
        const dt = Math.min(0.05, (ms - (elast || ms)) / 1000); elast = ms;
        if (mode === 'level') {
            const R = 17, tx = clamp(tilt.x / 14, -1, 1) * R, ty = clamp(tilt.y / 14, -1, 1) * R;
            dx += (tx - dx) * Math.min(1, dt * 6); dy += (ty - dy) * Math.min(1, dt * 6);
            dropI.style.setProperty('--dx', dx.toFixed(1) + 'px'); dropI.style.setProperty('--dy', dy.toFixed(1) + 'px');
            const level = Math.abs(tilt.x) < 3 && Math.abs(tilt.y) < 3;
            setProg(prog + (level ? dt / 2.5 : -dt * 0.8));
            idle = level || prog > 0 ? 0 : idle + dt;
            if (idle > 20) { stopEntry(); return; }                       // gave up quietly
        } else if (mode === 'hold') {
            if (tilt.live) { mode = 'level'; eraf = requestAnimationFrame(entryLoop); return; }   // the sensor woke up late
            setProg(prog + (holding ? dt / 2.5 : -dt * 1.5));
            idle = holding || prog > 0 ? 0 : idle + dt;
            if (idle > 20) { stopEntry(); return; }
        }
        if (prog >= 1) { harden(); return; }
        eraf = requestAnimationFrame(entryLoop);
    }
    function startEntry(m) {
        mode = m; idle = 0; elast = 0; spot.classList.add('on');
        cancelAnimationFrame(eraf); eraf = requestAnimationFrame(entryLoop);
    }
    drop.addEventListener('click', async (e) => {
        e.preventDefault(); e.stopPropagation();
        if (mode || opening || busy()) return;
        mode = 'asking';
        const ok = await askMotion();
        startEntry(ok ? 'level' : 'hold');
    });
    drop.addEventListener('pointerdown', () => { if (mode === 'hold') holding = true; });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => drop.addEventListener(t, () => { holding = false; }));
    drop.addEventListener('contextmenu', (e) => e.preventDefault());

    async function harden() {
        cancelAnimationFrame(eraf); mode = ''; opening = true;
        spot.classList.add('hard'); buzz([20, 40, 30]);
        dropI.style.setProperty('--dx', '0px'); dropI.style.setProperty('--dy', '0px');
        await sleep(reduce ? 200 : 1300);
        const r = drop.getBoundingClientRect();
        openGame(r.left + r.width / 2, r.top + r.height / 2);
    }

    // =====================================================================
    // Levels  (# rock · S start · G shell · J jellyfish · O whirlpool · > < ^ v current)
    // =====================================================================
    const LEVELS = [
        { ko: '얕은 여울', en: 'SHALLOWS', map: [
            '#########', '#S......#', '#######.#', '#.......#', '#.#######', '#.......#', '#######.#',
            '#.......#', '#.#######', '#.......#', '#######.#', '#G......#', '#########'] },
        { ko: '해류', en: 'CURRENTS', map: [
            '#########', '#S......#', '#####...#', '#>>>>>>.#', '#...#####', '#.......#', '#.<<<<<<#',
            '#####...#', '#.......#', '#>>>>>>.#', '#...#####', '#......G#', '#########'] },
        { ko: '해파리 정원', en: 'JELLY GARDEN', map: [
            '#########', '#S......#', '#.......#', '#...J...#', '#.......#', '###...###', '#.......#',
            '#..J....#', '#.......#', '###...###', '#.......#', '#...J..G#', '#########'] },
        { ko: '소용돌이', en: 'MAELSTROM', map: [
            '#########', '#S..#...#', '#...#...#', '#...O...#', '#.......#', '#.......#', '#.O...O.#',
            '#.......#', '#...#...#', '#...#.O.#', '#...#...#', '#...#..G#', '#########'] },
        { ko: '어스름 미로', en: 'TWILIGHT MAZE', dark: true, map: [
            '#########', '#S#.....#', '#.#.###.#', '#.#.#...#', '#...#.###', '#####...#', '#...###.#',
            '#.#.....#', '#.#######', '#.#.....#', '#.#.###.#', '#...#..G#', '#########'] },
        { ko: '역류', en: 'UNDERTOW', map: [
            '#########', '#S......#', '#vvvv...#', '#vvvv.J.#', '#vvvv...#', '#.......#', '#...^^^^#',
            '#.J.^^^^#', '#...^^^^#', '#.......#', '#>>>>>..#', '#....O.G#', '#########'] },
        { ko: '한밤의 회랑', en: 'MIDNIGHT HALL', dark: true, jsp: 1.6, map: [      // wait in the upper lane, slip past when the jellyfish turns
            '#########', '#S......#', '#######.#', '#.......#', '#...J...#', '#.#######', '#.......#',
            '#..J....#', '#######.#', '#.......#', '#.....J.#', '#G#######', '#########'] },
        { ko: '심연의 조개', en: 'ABYSSAL SHELL', dark: true, map: [
            '#########', '#S..>>>.#', '#...>>>.#', '#.O.....#', '#.......#', '#..J..O.#', '#.......#',
            '#<<<<...#', '#<<<<.J.#', '#.......#', '#.O...O.#', '#...G...#', '#########'] }
    ];
    const SEA = [['#6aa6e6', '#2f6fc4'], ['#4f8fdc', '#1f4f94'], ['#3a7bcf', '#173f7d'], ['#2c66b4', '#10305f'],
                 ['#163a6e', '#06122a'], ['#1d4785', '#0a1d3d'], ['#0d2246', '#030a1a'], ['#0a1a38', '#02060f']];
    const DIRS = { '>': [1, 0], '<': [-1, 0], '^': [0, -1], 'v': [0, 1] };
    function parse(L) {
        const g = L.map.map(r => r.split(''));
        const out = { rows: g.length, cols: g[0].length, wall: [], cur: [], jelly: [], whirl: [], start: null, goal: null };
        g.forEach((row, r) => row.forEach((ch, c) => {
            out.wall[r * out.cols + c] = ch === '#';
            if (DIRS[ch]) out.cur.push({ c, r, d: DIRS[ch] });
            if (ch === 'S') out.start = { x: c + .5, y: r + .5 };
            if (ch === 'G') out.goal = { x: c + .5, y: r + .5 };
            if (ch === 'O') out.whirl.push({ x: c + .5, y: r + .5 });
            if (ch === 'J') {
                let a = c, b = c;
                while (g[r][a - 1] && g[r][a - 1] !== '#') a--;
                while (g[r][b + 1] && g[r][b + 1] !== '#') b++;
                out.jelly.push({ r: r + .5, a: a + .5, b: b + .5, ph: Math.random() * 6.28, sp: 0.55 + Math.random() * 0.25, x: c + .5, y: r + .5 });
            }
        }));
        out.curMap = {}; out.cur.forEach(k => { out.curMap[k.r * out.cols + k.c] = k.d; });
        if (L.jsp) out.jelly.forEach(j => { j.sp *= L.jsp; });
        // rock = a round boulder on every wall cell, bridged to its wall neighbours → soft outer corners
        const wl = (c, r) => g[r] && g[r][c] === '#';
        out.rocks = [];
        g.forEach((row, r) => row.forEach((ch, c) => {
            if (ch !== '#') return;
            out.rocks.push({ k: 'c', x: c + .5, y: r + .5 });
            if (wl(c + 1, r)) out.rocks.push({ k: 'r', x0: c + .5, x1: c + 1.5, y0: r, y1: r + 1 });
            if (wl(c, r + 1)) out.rocks.push({ k: 'r', x0: c, x1: c + 1, y0: r + .5, y1: r + 1.5 });
        }));
        // seaweed on rock tops that face open water
        let seed = (L.map.join('').length * 9301 + out.rows * 49297) % 233280;
        const rand = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
        out.weed = [];
        g.forEach((row, r) => row.forEach((ch, c) => {
            if (ch !== '#' || r === 0 || wl(c, r - 1) || rand() > 0.42) return;
            const n = 2 + Math.floor(rand() * 2);
            for (let i = 0; i < n; i++) out.weed.push({ x: c + 0.25 + rand() * 0.5, y: r + 0.12, h: 0.35 + rand() * 0.4, p: rand() * 6.3, hue: rand() });
        }));
        return out;
    }

    // =====================================================================
    // Game
    // =====================================================================
    let dlg = null;
    let startAt = clamp((+(location.search.match(/[?&]pearl=(\d)/) || [])[1] || 1) - 1, 0, 7);   // ?pearl=5 → start at level 5
    function openGame(ox, oy) {
        if (dlg) return;
        dlg = document.createElement('dialog');
        dlg.className = 'pearl';
        dlg.setAttribute('aria-label', '진주 굴리기 미니게임');
        dlg.innerHTML = `
            <canvas aria-hidden="true"></canvas>
            <div class="pg-hud" aria-hidden="true"><div class="pg-lv"><b>1 / 8</b><span>SHALLOWS</span></div><div class="pg-time">00:00.0</div></div>
            <button type="button" class="pg-x" aria-label="게임 닫기">×</button>
            <p class="pg-toast" aria-live="polite"></p>
            <div class="pg-panel pg-start">
                <p class="pg-kicker">PEARL</p>
                <p class="pg-title">진주 굴리기</p>
                <p class="pg-text">폰을 기울여 진주를 굴려<br>열린 조개까지 데려다 주세요.</p>
                <p class="pg-small">시작할 때의 자세가 수평이 돼요. 두 번 탭하면 지금 자세로 다시 맞춰요.</p>
                <div class="pg-actions"><button type="button" class="btn btn-primary pg-go">시작</button></div>
            </div>
            <div class="pg-panel pg-end" hidden>
                <p class="pg-kicker">PEARL COMPLETE</p>
                <p class="pg-big">00:00.0</p>
                <p class="pg-small pg-stat"></p>
                <p class="pg-new" hidden>새 기록!</p>
                <p class="pg-hint">모든 진주가 조개로 돌아갔어요.<br>바닷가의 소라를 귀에 대 보면,<br>무언가 들릴지도 몰라요.</p>
                <div class="pg-actions"><button type="button" class="btn btn-ghost pg-quit">수면으로</button><button type="button" class="btn btn-primary pg-again">다시</button></div>
            </div>`;
        document.body.appendChild(dlg);
        dlg.setAttribute('open', '');
        const prevOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
        // keep the page's own secrets (mirror, abyss…) from hearing gestures made inside the game
        ['wheel', 'touchstart', 'touchmove', 'touchend'].forEach(t => dlg.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));

        const cv = $('canvas', dlg), ctx = cv.getContext('2d');
        const hudLv = $('.pg-lv b', dlg), hudEn = $('.pg-lv span', dlg), hudTime = $('.pg-time', dlg), toast = $('.pg-toast', dlg);
        let W = 0, H = 0, dpr = 1, cell = 20, offX = 0, offY = 0;
        let lvl = 0, L = null, state = 'start', t = 0, total = 0, falls = 0, neutral = { x: 0, y: 0 };
        const P = { x: 0, y: 0, vx: 0, vy: 0, r: 0.3, trail: [], flash: 0, win: 0 };
        const motes = Array.from({ length: 50 }, () => ({ x: Math.random(), y: Math.random(), s: .01 + Math.random() * .03, r: .5 + Math.random() * 1.6, p: Math.random() * 6.3 }));
        let joy = null, keys = {}, lastTap = 0, raf = 0, last = 0;

        function fit() {
            dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
            cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            const top = 84, bottom = 28, cols = 9, rows = 13;
            cell = Math.floor(Math.min((W - 24) / cols, (H - top - bottom) / rows));
            offX = (W - cell * cols) / 2; offY = top + (H - top - bottom - cell * rows) / 2;
        }
        fit(); addEventListener('resize', () => { fit(); bakeRock(); });

        // rocks are painted once per level into a layer: soft shadow, deep-blue body, a moonlit rim on top
        let rockLayer = null;
        const mk = () => { const c = document.createElement('canvas'); c.width = W * dpr; c.height = H * dpr; const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); return [c, g]; };
        function rockPath(g, dx = 0, dy = 0) {
            g.beginPath();
            for (const k of L.rocks) {
                if (k.k === 'c') { const x = X(k.x) + dx, y = Y(k.y) + dy, r = cell * 0.5; g.moveTo(x + r, y); g.arc(x, y, r, 0, 6.2832); }
                else g.rect(X(k.x0) + dx - .3, Y(k.y0) + dy - .3, (k.x1 - k.x0) * cell + .6, (k.y1 - k.y0) * cell + .6);
            }
        }
        function bakeRock() {
            if (!L) return;
            const deep = lvl / (LEVELS.length - 1);
            const [body, bg] = mk();
            rockPath(bg); bg.fillStyle = '#000'; bg.fill();
            bg.globalCompositeOperation = 'source-in';
            const gr = bg.createLinearGradient(0, 0, 0, H);
            gr.addColorStop(0, deep < .5 ? '#2a5597' : '#16335f'); gr.addColorStop(1, deep < .5 ? '#0f2a55' : '#061430');
            bg.fillStyle = gr; bg.fillRect(0, 0, W, H);
            bg.globalCompositeOperation = 'source-atop';                       // a little grain
            for (let i = 0; i < 900; i++) { bg.fillStyle = `rgba(${Math.random() < .5 ? '255,255,255' : '0,8,24'},${0.04 + Math.random() * 0.05})`; bg.beginPath(); bg.arc(Math.random() * W, Math.random() * H, 0.6 + Math.random() * 1.8, 0, 6.283); bg.fill(); }
            const sh = bg.createLinearGradient(0, 0, W, 0); sh.addColorStop(0, 'rgba(141,188,240,.10)'); sh.addColorStop(.5, 'rgba(141,188,240,0)'); sh.addColorStop(1, 'rgba(6,18,42,.15)');
            bg.fillStyle = sh; bg.fillRect(0, 0, W, H);
            const [rim, rg] = mk();
            rockPath(rg); rg.fillStyle = '#000'; rg.fill();
            rg.globalCompositeOperation = 'destination-out'; rockPath(rg, 0, Math.max(2, cell * 0.07)); rg.fill();
            rg.globalCompositeOperation = 'source-in'; rg.fillStyle = `rgba(190,222,255,${0.55 - deep * 0.25})`; rg.fillRect(0, 0, W, H);
            const [out, og] = mk();
            og.save(); og.shadowColor = 'rgba(2,8,22,.5)'; og.shadowBlur = cell * 0.6; og.shadowOffsetY = cell * 0.14;
            og.drawImage(body, 0, 0, W, H); og.restore();
            og.drawImage(body, 0, 0, W, H); og.drawImage(rim, 0, 0, W, H);
            rockLayer = out;
        }

        function load(i) {
            lvl = i; L = parse(LEVELS[i]); bakeRock();
            Object.assign(P, { x: L.start.x, y: L.start.y, vx: 0, vy: 0, trail: [], flash: 0, win: 0 });
            hudLv.textContent = `${i + 1} / ${LEVELS.length}`; hudEn.textContent = LEVELS[i].en;
            showToast(LEVELS[i].en, LEVELS[i].ko);
        }
        function showToast(b, s) { toast.innerHTML = `<b>${b}</b><span>${s}</span>`; toast.classList.remove('show'); void toast.offsetWidth; toast.classList.add('show'); }
        function recalibrate() { if (tilt.live) neutral = { x: tilt.x, y: tilt.y }; }

        // ---- input ----
        dlg.addEventListener('pointerdown', (e) => {
            if (e.target.closest('button, .pg-panel')) return;
            const now = performance.now();
            if (now - lastTap < 320 && state === 'play') { recalibrate(); showToast('LEVEL', '지금 자세를 수평으로 맞췄어요'); }
            lastTap = now;
            joy = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY };
        });
        dlg.addEventListener('pointermove', (e) => { if (joy && e.pointerId === joy.id) { joy.x = e.clientX; joy.y = e.clientY; } });
        const endJoy = (e) => { if (joy && e.pointerId === joy.id) joy = null; };
        dlg.addEventListener('pointerup', endJoy); dlg.addEventListener('pointercancel', endJoy);
        const onKey = (e) => {
            const k = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', a: 'l', d: 'r', w: 'u', s: 'd' }[e.key];
            if (k) { keys[k] = e.type === 'keydown'; e.preventDefault(); }
            if (e.key === 'Escape' && e.type === 'keydown') { e.preventDefault(); close(); }
        };
        addEventListener('keydown', onKey); addEventListener('keyup', onKey);
        dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });

        // tilt (degrees) from whichever input is active
        function input() {
            let x = 0, y = 0;
            if (tilt.live) { x = tilt.x - neutral.x; y = tilt.y - neutral.y; }
            if (joy) { x = clamp((joy.x - joy.x0) / 70, -1, 1) * 25; y = clamp((joy.y - joy.y0) / 70, -1, 1) * 25; }
            if (keys.l || keys.r || keys.u || keys.d) { x = ((keys.r ? 1 : 0) - (keys.l ? 1 : 0)) * 20; y = ((keys.d ? 1 : 0) - (keys.u ? 1 : 0)) * 20; }
            return { x: clamp(x, -35, 35), y: clamp(y, -35, 35) };
        }

        // ---- physics (cell units) ----
        const isWall = (c, r) => c < 0 || r < 0 || c >= L.cols || r >= L.rows || L.wall[r * L.cols + c];
        function collide() {
            for (const k of L.rocks) {
                let nx, ny, rad;
                if (k.k === 'c') { if (Math.abs(P.x - k.x) > 1.2 || Math.abs(P.y - k.y) > 1.2) continue; nx = k.x; ny = k.y; rad = 0.5; }
                else { if (P.x < k.x0 - 1 || P.x > k.x1 + 1 || P.y < k.y0 - 1 || P.y > k.y1 + 1) continue; nx = clamp(P.x, k.x0, k.x1); ny = clamp(P.y, k.y0, k.y1); rad = 0; }
                let ddx = P.x - nx, ddy = P.y - ny; const d = Math.hypot(ddx, ddy);
                if (d >= P.r + rad) continue;
                if (d < 1e-6) { ddx = 0; ddy = -1; } else { ddx /= d; ddy /= d; }
                P.x = nx + ddx * (P.r + rad); P.y = ny + ddy * (P.r + rad);
                const vn = P.vx * ddx + P.vy * ddy;
                if (vn < 0) { P.vx -= 1.35 * vn * ddx; P.vy -= 1.35 * vn * ddy; }
            }
        }
        function fall(why) {
            falls++; buzz(60);
            P.flash = 1; P.trail = [];
            showToast(why === 'whirl' ? 'SWALLOWED' : 'STUNG', why === 'whirl' ? '소용돌이에 휩쓸렸어요' : '해파리에 쏘였어요');
            Object.assign(P, { x: L.start.x, y: L.start.y, vx: 0, vy: 0 });
        }
        function step(dt, tm) {
            const g = input(), G = 30;
            P.vx += Math.sin(g.x * Math.PI / 180) * G * dt;
            P.vy += Math.sin(g.y * Math.PI / 180) * G * dt;
            const cd = L.curMap[Math.floor(P.y) * L.cols + Math.floor(P.x)];
            if (cd) { P.vx += cd[0] * 7 * dt; P.vy += cd[1] * 7 * dt; }
            for (const w of L.whirl) {
                const ddx = w.x - P.x, ddy = w.y - P.y, d = Math.hypot(ddx, ddy);
                if (d < 1.7) {
                    const k = 1 - d / 1.7, f = 4 + 12 * k;
                    P.vx += (ddx / d * f - ddy / d * 5 * k) * dt; P.vy += (ddy / d * f + ddx / d * 5 * k) * dt;
                    if (d < 0.26) { fall('whirl'); return; }
                }
            }
            const fr = Math.exp(-1.1 * dt); P.vx *= fr; P.vy *= fr;
            const sp = Math.hypot(P.vx, P.vy); if (sp > 9) { P.vx *= 9 / sp; P.vy *= 9 / sp; }
            P.x += P.vx * dt; P.y += P.vy * dt;
            collide();
            for (const j of L.jelly) {
                const span = j.b - j.a;
                j.x = j.a + span * (0.5 - 0.5 * Math.cos(tm * j.sp + j.ph));
                if (Math.hypot(j.x - P.x, j.y - P.y) < P.r + 0.3) { fall('jelly'); return; }
            }
            if (Math.hypot(L.goal.x - P.x, L.goal.y - P.y) < 0.38) win();
        }
        function win() {
            state = 'win'; P.win = 0; buzz([30, 50, 30]);
            Object.assign(P, { vx: 0, vy: 0 });
            setTimeout(() => {
                if (!dlg) return;
                if (lvl + 1 < LEVELS.length) { load(lvl + 1); state = 'play'; }
                else finish();
            }, 1300);
        }
        function finish() {
            state = 'end';
            const best = store.get(), isNew = !best || total < best;
            if (isNew) store.set(total);
            $('.pg-big', dlg).textContent = fmtTime(total);
            $('.pg-stat', dlg).textContent = `휩쓸리거나 쏘인 횟수 ${falls}번 · 최고 기록 ${fmtTime(isNew ? total : best)}`;
            $('.pg-new', dlg).hidden = !isNew;
            $('.pg-end', dlg).hidden = false;
        }

        // ---- drawing ----
        const X = (x) => offX + x * cell, Y = (y) => offY + y * cell;
        function draw(tm) {
            const [c1, c2] = SEA[lvl];
            const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, c1); bg.addColorStop(1, c2);
            ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
            // light shafts on the shallow levels
            if (!LEVELS[lvl].dark) {
                ctx.save(); ctx.globalCompositeOperation = 'lighter';
                for (let i = 0; i < 4; i++) {
                    const x = W * (0.15 + i * 0.25) + Math.sin(tm * 0.2 + i) * 30;
                    const gr = ctx.createLinearGradient(0, 0, 0, H * 0.8); gr.addColorStop(0, `rgba(255,255,255,${0.06 - lvl * 0.006})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
                    ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(x - 20, 0); ctx.lineTo(x + 30, 0); ctx.lineTo(x + 120, H * 0.8); ctx.lineTo(x - 40, H * 0.8); ctx.fill();
                }
                ctx.restore();
            }
            // caustics: soft patches of light drifting over the sea floor
            if (!LEVELS[lvl].dark) {
                ctx.save(); ctx.globalCompositeOperation = 'lighter';
                for (let i = 0; i < 7; i++) {
                    const x = W * (0.5 + 0.45 * Math.sin(tm * 0.13 + i * 1.7)), y = H * (0.5 + 0.42 * Math.cos(tm * 0.11 + i * 2.3)), r = Math.min(W, H) * (0.18 + 0.06 * Math.sin(tm * 0.5 + i));
                    const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(200,230,255,${0.09 - lvl * 0.01})`); g.addColorStop(1, 'rgba(200,230,255,0)');
                    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
                }
                ctx.restore();
            }
            for (const m of motes) {
                m.y -= m.s / 60; if (m.y < -0.02) { m.y = 1.02; m.x = Math.random(); }
                ctx.fillStyle = `rgba(220,236,255,${0.15 + 0.35 * (0.5 + 0.5 * Math.sin(tm * 1.3 + m.p))})`;
                ctx.beginPath(); ctx.arc(m.x * W + Math.sin(tm + m.p) * 5, m.y * H, m.r, 0, 6.283); ctx.fill();
            }
            // currents: streaks of drifting sand
            ctx.lineCap = 'round';
            for (const k of L.cur) {
                const [ux, uy] = k.d;
                for (let n = 0; n < 3; n++) {
                    const s = ((tm * 0.8 + n / 3 + (k.c * 0.37 + k.r * 0.61)) % 1), a = Math.sin(s * Math.PI);
                    const lat = (n - 1) * 0.28, cx = k.c + .5 + ux * (s - .5) + uy * lat, cy = k.r + .5 + uy * (s - .5) + ux * lat;
                    ctx.strokeStyle = `rgba(225,240,255,${0.35 * a})`; ctx.lineWidth = Math.max(1.2, cell * 0.045);
                    ctx.beginPath(); ctx.moveTo(X(cx - ux * .18), Y(cy - uy * .18)); ctx.lineTo(X(cx + ux * .12), Y(cy + uy * .12)); ctx.stroke();
                }
            }
            // whirlpools: a soft spiral sinking into the dark
            for (const w of L.whirl) {
                const x = X(w.x), y = Y(w.y), R = cell * 1.05;
                const hole = ctx.createRadialGradient(x, y, 0, x, y, R); hole.addColorStop(0, 'rgba(2,8,22,.6)'); hole.addColorStop(.35, 'rgba(2,8,22,.22)'); hole.addColorStop(1, 'rgba(2,8,22,0)');
                ctx.fillStyle = hole; ctx.beginPath(); ctx.arc(x, y, R, 0, 6.283); ctx.fill();
                ctx.save(); ctx.translate(x, y); ctx.rotate(tm * 1.8); ctx.lineWidth = 1.6;
                for (let a = 0; a < 3; a++) {
                    ctx.beginPath();
                    for (let i = 0; i <= 26; i++) { const k = i / 26, th = a * 2.094 + k * 4.2, rr = R * (0.95 - k * 0.8); i ? ctx.lineTo(Math.cos(th) * rr, Math.sin(th) * rr) : ctx.moveTo(Math.cos(th) * rr, Math.sin(th) * rr); }
                    ctx.strokeStyle = 'rgba(210,232,255,.32)'; ctx.stroke();
                }
                ctx.restore();
            }
            // rock + seaweed
            if (rockLayer) ctx.drawImage(rockLayer, 0, 0, W, H);
            for (const w of L.weed) {
                const bx = X(w.x), by = Y(w.y), h = w.h * cell, sw = Math.sin(tm * 1.3 + w.p) * h * 0.25;
                const wd = Math.max(1.4, cell * 0.06);
                ctx.fillStyle = w.hue < .5 ? 'rgba(98,214,198,.6)' : 'rgba(141,188,240,.55)';
                ctx.beginPath(); ctx.moveTo(bx - wd, by);
                ctx.quadraticCurveTo(bx + sw * 0.4 - wd * 1.4, by - h * 0.55, bx + sw, by - h);
                ctx.quadraticCurveTo(bx + sw * 0.4 + wd * 1.4, by - h * 0.55, bx + wd, by); ctx.fill();
            }
            drawShell(tm);
            drawPearl(tm);
            if (LEVELS[lvl].dark) {
                const px = X(P.x), py = Y(P.y), rr = cell * 2.4;
                const gr = ctx.createRadialGradient(px, py, rr * 0.25, px, py, rr);
                gr.addColorStop(0, 'rgba(2,6,15,0)'); gr.addColorStop(1, 'rgba(2,6,15,.96)');
                ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
                // the shell glows faintly through the dark
                const gx = X(L.goal.x), gy = Y(L.goal.y), gg = ctx.createRadialGradient(gx, gy, 0, gx, gy, cell * 1.2);
                gg.addColorStop(0, `rgba(220,236,255,${0.3 + 0.15 * Math.sin(tm * 2)})`); gg.addColorStop(1, 'rgba(220,236,255,0)');
                ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(gx, gy, cell * 1.2, 0, 6.283); ctx.fill();
            }
            for (const j of L.jelly) drawJelly(j, tm);                 // jellyfish glow, even in the dark
        }
        function drawShell(tm) {
            const gx = X(L.goal.x), gy = Y(L.goal.y), s = cell * 0.42;
            const open = state === 'win' ? Math.max(0, 1 - P.win * 1.6) : 1;
            ctx.save(); ctx.translate(gx, gy + s * 0.35);
            const fan = (dir) => {
                ctx.beginPath(); ctx.moveTo(0, 0);
                for (let i = 0; i <= 10; i++) { const a = Math.PI + (i / 10) * Math.PI, rr = s * (1 + 0.08 * (i % 2)); ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * dir); }
                ctx.closePath();
            };
            ctx.fillStyle = '#f3d9e4'; ctx.strokeStyle = 'rgba(120,60,90,.35)'; ctx.lineWidth = 1;
            ctx.save(); ctx.scale(1, -0.55); fan(-1); ctx.fill(); ctx.stroke(); ctx.restore();          // bottom half
            ctx.save(); ctx.scale(1, 0.25 + 0.75 * open); fan(1); ctx.fillStyle = '#fbe9f0'; ctx.fill(); ctx.stroke();
            ctx.strokeStyle = 'rgba(160,90,120,.25)';
            for (let i = 1; i < 6; i++) { const a = Math.PI + (i / 6) * Math.PI; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * s, Math.sin(a) * s); ctx.stroke(); }
            ctx.restore(); ctx.restore();
            if (state !== 'win') {
                const near = Math.max(0, 1 - Math.hypot(L.goal.x - P.x, L.goal.y - P.y) / 3);
                ctx.fillStyle = `rgba(255,240,250,${0.15 + 0.35 * near + 0.1 * Math.sin(tm * 3)})`;
                ctx.beginPath(); ctx.arc(gx, gy, cell * 0.55, 0, 6.283); ctx.fill();
            }
        }
        function drawPearl(tm) {
            if (state === 'win') { P.win += 1 / 60; if (P.win > 0.5) return; }
            P.trail.push([P.x, P.y]); if (P.trail.length > 14) P.trail.shift();
            P.trail.forEach(([x, y], i) => { ctx.fillStyle = `rgba(230,240,255,${i / P.trail.length * 0.25})`; ctx.beginPath(); ctx.arc(X(x), Y(y), cell * P.r * (i / P.trail.length), 0, 6.283); ctx.fill(); });
            const px = X(P.x), py = Y(P.y), r = cell * P.r * (state === 'win' ? 1 - P.win * 1.6 : 1);
            if (P.flash > 0) { P.flash -= 1 / 40; ctx.fillStyle = `rgba(255,120,150,${P.flash * 0.5})`; ctx.beginPath(); ctx.arc(px, py, r * 3, 0, 6.283); ctx.fill(); }
            const glow = ctx.createRadialGradient(px, py, 0, px, py, r * 3); glow.addColorStop(0, 'rgba(220,236,255,.55)'); glow.addColorStop(1, 'rgba(220,236,255,0)');
            ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(px, py, r * 3, 0, 6.283); ctx.fill();
            const gr = ctx.createRadialGradient(px - r * .35, py - r * .4, r * .1, px, py, r);
            gr.addColorStop(0, '#ffffff'); gr.addColorStop(.45, '#f1edfb'); gr.addColorStop(1, '#a9bcdd');
            ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(px, py, Math.max(0, r), 0, 6.283); ctx.fill();
        }
        function drawJelly(j, tm) {
            const x = X(j.x), y = Y(j.y), s = cell * 0.3, pulse = 1 + 0.12 * Math.sin(tm * 4 + j.ph);
            ctx.save(); ctx.shadowColor = 'rgba(255,150,210,.9)'; ctx.shadowBlur = 14;
            ctx.fillStyle = 'rgba(255,175,220,.85)';
            ctx.beginPath(); ctx.ellipse(x, y - s * 0.2, s * pulse, s * 0.8 / pulse, 0, Math.PI, 0); ctx.closePath(); ctx.fill();
            ctx.restore();
            ctx.strokeStyle = 'rgba(255,190,230,.7)'; ctx.lineWidth = 1.4;
            for (let i = 0; i < 4; i++) {
                const tx = x + (i - 1.5) * s * 0.45; ctx.beginPath(); ctx.moveTo(tx, y - s * 0.2);
                for (let k = 1; k <= 4; k++) ctx.lineTo(tx + Math.sin(tm * 5 + i + k) * s * 0.15, y - s * 0.2 + k * s * 0.28);
                ctx.stroke();
            }
        }

        function loop(ms) {
            const tm = ms / 1000, dt = Math.min(1 / 30, (ms - (last || ms)) / 1000); last = ms;
            if (state === 'play') {
                t += dt; total += dt; hudTime.textContent = fmtTime(total);
                const n = 4; for (let i = 0; i < n && state === 'play'; i++) step(dt / n, tm);
            }
            draw(tm);
            raf = requestAnimationFrame(loop);
        }

        function begin() {
            $('.pg-start', dlg).hidden = true; $('.pg-end', dlg).hidden = true;
            total = 0; falls = 0; recalibrate(); load(startAt); startAt = 0; state = 'play';
        }
        $('.pg-go', dlg).addEventListener('click', async () => {
            if (!tilt.live) await askMotion();               // came in by holding? ask now, from this tap
            begin();
        });
        $('.pg-again', dlg).addEventListener('click', begin);
        $('.pg-quit', dlg).addEventListener('click', close);
        $('.pg-x', dlg).addEventListener('click', close);

        L = parse(LEVELS[startAt]); lvl = startAt; Object.assign(P, { x: L.start.x, y: L.start.y }); bakeRock();
        // the sea opens from the pearl
        dlg.style.setProperty('clip-path', `circle(0px at ${ox}px ${oy}px)`);
        requestAnimationFrame(() => {
            dlg.classList.add('show');
            if (reduce || !dlg.animate) { dlg.style.clipPath = 'none'; return; }
            dlg.animate([{ clipPath: `circle(0px at ${ox}px ${oy}px)` }, { clipPath: `circle(150vmax at ${ox}px ${oy}px)` }],
                { duration: 1200, easing: 'cubic-bezier(.55,0,.2,1)', fill: 'forwards' }).onfinish = (ev) => { if (dlg) dlg.style.clipPath = 'none'; ev.target.cancel(); };
        });
        raf = requestAnimationFrame(loop);

        function close() {
            if (!dlg) return;
            const d = dlg; dlg = null;
            d.classList.remove('show');
            removeEventListener('resize', fit); removeEventListener('keydown', onKey); removeEventListener('keyup', onKey);
            setTimeout(() => {
                cancelAnimationFrame(raf); d.remove(); document.body.style.overflow = prevOverflow;
                spot.classList.remove('hard'); opening = false; stopEntry();
            }, 800);
        }
    }

    if (/[?&]pearl\b/.test(location.search)) setTimeout(() => openGame(innerWidth / 2, innerHeight / 2), 900);
})();
