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
    const REACH_KEY = 'mobydeeep.pearl.reached';
    const store = {
        get() { try { return +localStorage.getItem(BEST_KEY) || 0; } catch { return 0; } },
        set(v) { try { localStorage.setItem(BEST_KEY, String(v)); } catch { } },
        getN(k) { try { return +localStorage.getItem(k) || 0; } catch { return 0; } },
        setN(k, v) { try { localStorage.setItem(k, String(v)); } catch { } }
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
        { ko: '역류', en: 'UNDERTOW', map: [
            '#########', '#S......#', '#vvvv...#', '#vvvv.J.#', '#vvvv...#', '#.......#', '#...^^^^#',
            '#.J.^^^^#', '#...^^^^#', '#.......#', '#>>>>>..#', '#....O.G#', '#########'] },
        { ko: '어스름 미로', en: 'TWILIGHT MAZE', dark: true, map: [
            '#########', '#S#.....#', '#.#.###.#', '#.#.#...#', '#...#.###', '#####...#', '#...###.#',
            '#.#.....#', '#.#######', '#.#.....#', '#.#.###.#', '#...#..G#', '#########'] },
        { ko: '심연의 조개', en: 'ABYSSAL SHELL', dark: true, map: [
            '#########', '#S..>>>.#', '#...>>>.#', '#.O.....#', '#.......#', '#..J..O.#', '#.......#',
            '#<<<<...#', '#<<<<.J.#', '#.......#', '#.O...O.#', '#...G...#', '#########'] },
        { ko: '한밤의 회랑', en: 'MIDNIGHT HALL', dark: true, jsp: 1.4, map: [      // wait in the upper lane, slip past when the jellyfish turns
            '#########', '#S......#', '#######.#', '#.......#', '#...J...#', '#.#######', '#.......#',
            '#..J....#', '#######.#', '#.......#', '#.....J.#', '#G#######', '#########'] },
        // 9–20: generated mazes, checked for a clear path, a safe lane beside every jellyfish and a rising difficulty score
        { ko: '산호 회랑', en: 'CORAL CORRIDOR', dark: true, jsp: 1.3, map: ['###########', '#S#...>.#.#', '#.#.J...#.#', '#.....#.#.#', '#######.#.#', '#.....#.#.#', '###.#....O#', '#...#.J...#', '#.###.#.#.#', '#.#...#...#', '#.#.#####.#', '#.......>.#', '#.###.J...#', '#..G..#...#', '###########'] },
        { ko: '난파선', en: 'SHIPWRECK', dark: true, jsp: 1.36, map: ['###########', '#S....#...#', '#####..J>.#', '#...#.>...#', '#.#.#.#.#.#', '#.....#.#.#', '#.#####.#.#', '#....<..#.#', '###.J.O##.#', '#.........#', '#.###.#.###', '#...#.#...#', '###.#.....#', '#G..#..J..#', '###########'] },
        { ko: '심해 협곡', en: 'DEEP CANYON', dark: true, jsp: 1.42, map: ['###########', '#S#G..<...#', '#.###.<J..#', '#...#.#...#', '###.###.#.#', '#.<...#.#.#', '#.JO.^#.#.#', '#...#.#.#.#', '#.###..J..#', '#.#.......#', '#.#.###.#.#', '#.#.#...#.#', '#.#.#..J..#', '#.........#', '###########'] },
        { ko: '해초 미궁', en: 'KELP LABYRINTH', dark: true, jsp: 1.48, map: ['###########', '#S..#.#.O.#', '#.#.#.#.#.#', '#.>.....#^#', '#.J..####.#', '#.#.#...>O#', '#.#.#.###.#', '#...#.#...#', '#v###.###.#', '#.........#', '###^.J..v##', '#G#...#...#', '#.###.###.#', '#...#...#.#', '#.#.#..J..#', '#.#.......#', '###########'] },
        { ko: '물결 동굴', en: 'TIDE CAVE', dark: true, jsp: 1.54, map: ['#############', '#S....<>....#', '#.#.J...###.#', '#...>.#...#.#', '#.###.###.#.#', '#.#..O.O....#', '#.#.#..J>...#', '#.#.......#.#', '#.#######.#v#', '#...#.....#.#', '#.###.#####.#', '#...#.....#.#', '#.#.#.J.<.#.#', '#.#v....#...#', '#.#.J...###.#', '#.#........G#', '#############'] },
        { ko: '열수구', en: 'HYDROTHERMAL VENTS', dark: true, jsp: 1.6, map: ['#############', '#S..#.....#.#', '#..J....#.#^#', '#.......#.#.#', '#.#####.#.#^#', '#.<.#...#...#', '###.#.#######', '#..v#.......#', '#O#..J...##.#', '#.#.......#.#', '#.#######v#.#', '#....<>.#..^#', '#.#####.###.#', '#v#..O......#', '#.#.###..J..#', '#.#G........#', '#############'] },
        { ko: '빙하 아래', en: 'UNDER THE ICE', dark: true, jsp: 1.66, map: ['#############', '#S#.#..<....#', '#.#.#.#####.#', '#..J....#...#', '#...<.<.#.#.#', '#.#v#...#.#.#', '#.#.###.#.###', '#.#...#.#...#', '#.###.<J....#', '#...#......O#', '###.###.#.###', '#O....#.#...#', '#v###.#.###.#', '#.><..#.#...#', '#.J..####.#^#', '#.........#.#', '#.#####.###.#', '#.O..>..#G..#', '#############'] },
        { ko: '고래 무덤', en: 'WHALE FALL', dark: true, jsp: 1.72, map: ['#############', '#S....#.....#', '#.###^..<...#', '#.>.#..J.<<.#', '#.#####.#.#v#', '#.....#...#.#', '###.#######.#', '#...#.....#v#', '#.#.#.###.#.#', '#.#.#.#.....#', '#.###.#v.J..#', '#.....#O#O..#', '#.#####.#####', '#.#.......>.#', '#.###^#O#####', '#...#.#.>..G#', '###.###.J>..#', '#...........#', '#############'] },
        { ko: '심연 평원', en: 'ABYSSAL PLAIN', dark: true, jsp: 1.78, map: ['###############', '#S..#...#..O..#', '#.#.#.#.#.#.#.#', '#...<.....#.#.#', '#..J...####^###', '#^..#.....#...#', '#.#v#####.#.#.#', '#^#.#.....#.#.#', '#.#.#^#######^#', '#.#.#.#......v#', '#.#.#.#.#..J..#', '#.#.#...#.#v#.#', '#.#.#####.#.###', '#.#...#.<.#..G#', '#.#v#.J..####.#', '#O#.<O..<...#.#', '#.#########.#.#', '#.............#', '###############'] },
        { ko: '해구 입구', en: 'TRENCH MOUTH', dark: true, jsp: 1.84, map: ['###############', '#S#...........#', '#.#.#.#..J<...#', '#v#.#.#...#..O#', '#.###.#.###.###', '#^........#...#', '#..J>..##.#.#.#', '#.O.....#.#.#O#', '#.#.#####.#v#.#', '#.#.#.>.O.#.#.#', '#^#.#.#######.#', '#...........#.#', '#..J....###.#.#', '#.#...#.#...#.#', '#v#####.###.#G#', '#.....>...#.#^#', '#.#.#####.#.#.#', '#.#..>..>>....#', '#v###..J..^##.#', '#.............#', '###############'] },
        { ko: '초심연', en: 'HADAL DEPTHS', dark: true, jsp: 1.9, map: ['###############', '#S............#', '#.#..J....###.#', '#...#...#...#.#', '#.#.###.#.#.#.#', '#.J.>.#O#.#^#.#', '#^...v#.#.#.#.#', '#..<..#.#v#.#.#', '#.#####.#.#.#.#', '#.>.....#...#.#', '#.#######..J>.#', '#O#..<.......O#', '#.###.###.#.#.#', '#.<...>.#.#.#.#', '#######.#.###.#', '#....>.v#.<...#', '#..J....#####^#', '#.........#G..#', '#.###.#.###.###', '#.<...#..O....#', '###############'] },
        { ko: '챌린저 해연', en: 'CHALLENGER DEEP', dark: true, jsp: 1.96, map: ['###############', '#S.........<.O#', '#.###.J...###.#', '#.....#.#...#.#', '#.#^#.#v###.#.#', '#.#.O...O.#...#', '###.J..##v###.#', '#...#v..#.....#', '#.###^#.#####.#', '#.#...#...#...#', '#.#.#####.J..##', '#.#.....#.....#', '#.#^###.#.###.#', '#.#^#....><.#.#', '#.#.#.#######.#', '#...#...>.#.>.#', '#^#######.#.###', '#v#G.......>..#', '#.#####v.J..>.#', '#...>......O..#', '###############'] }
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
        // open water cells — the terrain field is carved around them
        out.open = [];
        g.forEach((row, r) => row.forEach((ch, c) => { if (ch !== '#') out.open.push({ x: c + .5, y: r + .5 }); }));
        out.seed = L.map.join('').split('').reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) | 0, 7);
        return out;
    }

    // =====================================================================
    // Game
    // =====================================================================
    let dlg = null;
    let startAt = clamp((+(location.search.match(/[?&]pearl=(\d+)/) || [])[1] || 1) - 1, 0, LEVELS.length - 1);   // ?pearl=15 → start at level 15
    function openGame(ox, oy) {
        if (dlg) return;
        dlg = document.createElement('dialog');
        dlg.className = 'pearl';
        dlg.setAttribute('aria-label', '진주 굴리기 미니게임');
        dlg.innerHTML = `
            <canvas aria-hidden="true"></canvas>
            <div class="pg-hud" aria-hidden="true"><div class="pg-lv"><b>1 / 20</b><span>SHALLOWS</span></div><div class="pg-time">00:00.0</div></div>
            <button type="button" class="pg-x" aria-label="게임 닫기">×</button>
            <p class="pg-toast" aria-live="polite"></p>
            <div class="pg-panel pg-start">
                <p class="pg-kicker">PEARL</p>
                <p class="pg-title">진주 굴리기</p>
                <p class="pg-text">폰을 기울여 진주를 굴려<br>열린 조개까지 데려다 주세요.</p>
                <p class="pg-small">시작할 때의 자세가 수평이 돼요. 두 번 탭하면 지금 자세로 다시 맞춰요.</p>
                <div class="pg-actions"><button type="button" class="btn btn-ghost pg-cont" hidden>이어하기</button><button type="button" class="btn btn-primary pg-go">처음부터</button></div>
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
        const P = { x: 0, y: 0, vx: 0, vy: 0, r: 0.24, trail: [], flash: 0, win: 0 };
        const motes = Array.from({ length: 50 }, () => ({ x: Math.random(), y: Math.random(), s: .01 + Math.random() * .03, r: .5 + Math.random() * 1.6, p: Math.random() * 6.3 }));
        let joy = null, keys = {}, lastTap = 0, raf = 0, last = 0;

        function fit() {
            dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
            cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            const top = 84, bottom = 28, cols = L ? L.cols : 9, rows = L ? L.rows : 13;
            cell = Math.floor(Math.min((W - 24) / cols, (H - top - bottom) / rows));
            offX = (W - cell * cols) / 2; offY = top + (H - top - bottom - cell * rows) / 2;
        }
        fit(); addEventListener('resize', () => { fit(); bakeRock(); });

        // ---- terrain ----
        // A smooth field over the whole screen (in cell units): negative = open water, positive = rock.
        // It is the open cells as rounded boxes melted together (smooth-min), then roughened with noise,
        // so the caves look carved by the sea. The same field is used to paint the rock and to bounce the pearl.
        let F = null, rockLayer = null, weed = [];
        function hash(i, j) {
            let h = (i * 374761393 + j * 668265263 + L.seed * 1442695041) | 0;
            h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
        }
        function vnoise(x, y) {
            const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
            const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
            return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
        }
        // exact squared distance transform (Felzenszwalb) on a grid, used to turn the cell map into smooth caves
        function edt(src, nx, ny) {
            const INF = 1e20, out = new Float64Array(nx * ny), n = Math.max(nx, ny);
            const f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
            const pass = (len) => {
                let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
                for (let q = 1; q < len; q++) {
                    let s2 = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
                    while (s2 <= z[k]) { k--; s2 = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
                    k++; v[k] = q; z[k] = s2; z[k + 1] = INF;
                }
                k = 0;
                for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
            };
            for (let x = 0; x < nx; x++) { for (let y = 0; y < ny; y++) f[y] = src[y * nx + x] ? 0 : INF; pass(ny); for (let y = 0; y < ny; y++) out[y * nx + x] = d[y]; }
            for (let y = 0; y < ny; y++) { for (let x = 0; x < nx; x++) f[x] = out[y * nx + x]; pass(nx); for (let x = 0; x < nx; x++) out[y * nx + x] = d[x]; }
            return out;
        }
        function signedField(open, nx, ny, step) {                      // − inside open water, + inside rock (cell units)
            const rock = open.map(o => o ? 0 : 1), toRock = edt(rock, nx, ny), toOpen = edt(open, nx, ny);
            const out = new Float32Array(nx * ny);
            for (let k = 0; k < out.length; k++) out[k] = open[k] ? -(Math.sqrt(toRock[k]) - 0.5) * step : (Math.sqrt(toOpen[k]) - 0.5) * step;
            return out;
        }
        function buildField() {
            const step = 1 / 6, M = 3, x0 = -M + step / 2, y0 = -M + step / 2;
            const nx = Math.round((L.cols + 2 * M) / step), ny = Math.round((L.rows + 2 * M) / step);
            const open = new Uint8Array(nx * ny), frame = new Uint8Array(nx * ny), inner = new Uint8Array(nx * ny);
            for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
                const c = Math.floor(x0 + i * step), r = Math.floor(y0 + j * step), k = j * nx + i;
                const inMap = c >= 0 && r >= 0 && c < L.cols && r < L.rows, wall = !inMap || L.wall[r * L.cols + c];
                open[k] = wall ? 0 : 1;
                const border = !inMap || c === 0 || r === 0 || c === L.cols - 1 || r === L.rows - 1;
                frame[k] = wall && border ? 1 : 0; inner[k] = wall && !border ? 1 : 0;
            }
            // how far each point is from the outer frame and from the inner walls (cell units)
            const toFrame = edt(frame, nx, ny), toInner = edt(inner, nx, ny);
            // exact distance to the shore, then softened
            const sd = signedField(open, nx, ny, step);
            const tmp = new Float32Array(nx * ny), sm = new Float32Array(nx * ny), tmp2 = new Float32Array(sd), R = 2;
            for (let pass = 0; pass < 2; pass++) {
                for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let acc = 0, n = 0; for (let d = -R; d <= R; d++) { const x = i + d; if (x >= 0 && x < nx) { acc += tmp2[j * nx + x]; n++; } } tmp[j * nx + i] = acc / n; }
                for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let acc = 0, n = 0; for (let d = -R; d <= R; d++) { const y = j + d; if (y >= 0 && y < ny) { acc += tmp[y * nx + i]; n++; } } sm[j * nx + i] = acc / n; }
                if (pass === 0) sm.forEach((v, k) => { tmp2[k] = v; });
            }
            // the blur rounds the rock's corners; taking the lower value keeps every passage at least as wide as the map says
            const s2 = new Float32Array(nx * ny); for (let k = 0; k < s2.length; k++) s2[k] = Math.min(sm[k], sd[k]);
            const data = new Float32Array(nx * ny);
            for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
                const x = x0 + i * step, y = y0 + j * step;
                const bump = 0.05 * vnoise(x * 1.4, y * 1.4) + 0.02 * vnoise(x * 3.3 + 7, y * 3.3 + 3);
                const scoop = 0.12 * Math.max(0, vnoise(x * 0.75 + 13, y * 0.75 + 5));      // only ever opens the cave up
                // the outer cave wall gets deep, uneven bays — but never next to an inner wall, so no shortcut opens round its end
                const k = j * nx + i, nearFrame = clamp(1 - Math.sqrt(toFrame[k]) * step / 0.35, 0, 1);
                const clearOfInner = clamp((Math.sqrt(toInner[k]) * step - 0.45) / 0.5, 0, 1);
                const bay = 0.55 * nearFrame * clearOfInner * Math.max(0, vnoise(x * 0.9 + 31, y * 0.9 + 17) + 0.15);
                data[k] = s2[k] + bump - scoop - bay;
            }
            F = { step, x0, y0, nx, ny, data };
        }
        function fieldAt(x, y) {
            const fx = (x - F.x0) / F.step, fy = (y - F.y0) / F.step;
            const i = clamp(Math.floor(fx), 0, F.nx - 2), j = clamp(Math.floor(fy), 0, F.ny - 2), u = clamp(fx - i, 0, 1), v = clamp(fy - j, 0, 1);
            const d = F.data, n = F.nx, a = d[j * n + i], b = d[j * n + i + 1], c = d[(j + 1) * n + i], e = d[(j + 1) * n + i + 1];
            return a + (b - a) * u + (c - a) * v + (a - b - c + e) * u * v;
        }
        function bakeRock() {
            if (!L) return;
            buildField();
            const deep = lvl / (LEVELS.length - 1), res = Math.min(dpr, 1.5);
            const pw = Math.ceil(W * res), ph = Math.ceil(H * res), img = new ImageData(pw, ph), px = img.data;
            const edge = deep < .5 ? [44, 86, 150] : [28, 54, 98], core = deep < .5 ? [12, 32, 70] : [4, 13, 32];
            const rim = [205, 228, 255], e = F.step * 0.6, ppc = cell * res;
            for (let y = 0; y < ph; y++) {
                const cy = (y / res - offY) / cell;
                for (let x = 0; x < pw; x++) {
                    const cx = (x / res - offX) / cell, o = fieldAt(cx, cy);
                    const a = clamp(0.5 + o * ppc, 0, 1);
                    const k = (y * pw + x) * 4;
                    if (a <= 0) { px[k + 3] = 0; continue; }
                    let gx = fieldAt(cx + e, cy) - fieldAt(cx - e, cy), gy = fieldAt(cx, cy + e) - fieldAt(cx, cy - e);
                    const gl = Math.hypot(gx, gy) || 1; gx /= gl; gy /= gl;
                    const t = clamp(o / 0.45, 0, 1), t2 = t * t * (3 - 2 * t);
                    const lit = 0.9 + 0.22 * gy * (1 - t) - 0.06 * gx * (1 - t);          // light from above, a touch from the left
                    const rm = o < 0.1 ? (1 - o / 0.1) * Math.max(0, gy) * 0.75 : 0;          // moonlit lip on the tops
                    const grain = (hash(x, y) - 0.5) * 10 + vnoise(cx * 6, cy * 6) * 6;
                    for (let ch = 0; ch < 3; ch++) {
                        const base = (edge[ch] + (core[ch] - edge[ch]) * t2) * lit + grain;
                        px[k + ch] = clamp(base + (rim[ch] - base) * rm * (1 - deep * 0.5), 0, 255);
                    }
                    px[k + 3] = a * 255;
                }
            }
            const paint = document.createElement('canvas'); paint.width = pw; paint.height = ph; paint.getContext('2d').putImageData(img, 0, 0);
            const out = document.createElement('canvas'); out.width = W * dpr; out.height = H * dpr;
            const og = out.getContext('2d'); og.setTransform(dpr, 0, 0, dpr, 0, 0);
            og.save(); og.shadowColor = 'rgba(2,8,22,.45)'; og.shadowBlur = cell * 0.5; og.shadowOffsetY = cell * 0.12;
            og.drawImage(paint, 0, 0, W, H); og.restore();
            og.drawImage(paint, 0, 0, W, H);
            rockLayer = out;
            // seaweed where open water sits right on top of rock
            weed = [];
            const st = F.step;
            for (let j = 1; j < F.ny; j++) for (let i = 0; i < F.nx; i++) {
                const o = F.data[j * F.nx + i], up = F.data[(j - 1) * F.nx + i];
                if (!(o >= 0 && up < 0)) continue;
                const x = F.x0 + i * st, y = F.y0 + j * st;
                if (x < 0.3 || x > L.cols - 0.3 || y < 0.3 || y > L.rows - 0.3 || hash(i * 7, j * 3) > 0.2) continue;
                weed.push({ x, y: y + 0.04, h: 0.3 + hash(i, j * 5) * 0.45, p: hash(j, i) * 6.3, hue: hash(i * 3, j) });
            }
        }

        function load(i) {
            lvl = i; L = parse(LEVELS[i]); fit(); bakeRock();
            if (i > store.getN(REACH_KEY)) store.setN(REACH_KEY, i);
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
        function collide() {
            const e = F.step * 0.5;
            for (let it = 0; it < 3; it++) {
                const o = fieldAt(P.x, P.y);
                if (o <= -P.r) return;
                let gx = fieldAt(P.x + e, P.y) - fieldAt(P.x - e, P.y), gy = fieldAt(P.x, P.y + e) - fieldAt(P.x, P.y - e);
                const gl = Math.hypot(gx, gy) || 1; gx /= gl; gy /= gl;              // points into the rock
                const pen = o + P.r;
                P.x -= gx * pen; P.y -= gy * pen;
                const vn = P.vx * gx + P.vy * gy;
                if (vn > 0) { P.vx -= 1.35 * vn * gx; P.vy -= 1.35 * vn * gy; }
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
            if (lvl === 9) setTimeout(() => window.MDPGems?.give('P'), 400);          // level 10 cleared: the P gem
            setTimeout(() => {
                if (!dlg) return;
                if (lvl + 1 < LEVELS.length) { load(lvl + 1); state = 'play'; }
                else finish();
            }, 1300);
        }
        function finish() {
            state = 'end';
            window.EggKit?.award('pearl');
            const best = store.get(), isNew = fromStart && (!best || total < best);     // the record only counts for a run from level 1
            if (isNew) store.set(total);
            $('.pg-big', dlg).textContent = fmtTime(total);
            $('.pg-stat', dlg).textContent = `휩쓸리거나 쏘인 횟수 ${falls}번` + (fromStart ? ` · 최고 기록 ${fmtTime(isNew ? total : best)}` : ' · 이어하기 기록');
            $('.pg-new', dlg).hidden = !isNew;
            $('.pg-end', dlg).hidden = false;
        }

        // ---- drawing ----
        const X = (x) => offX + x * cell, Y = (y) => offY + y * cell;
        function draw(tm) {
            const [c1, c2] = SEA[Math.min(lvl, SEA.length - 1)];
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
            for (const w of weed) {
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
                const px = X(P.x), py = Y(P.y), rr = Math.max(cell * 2.6, Math.min(W, H) * .3);
                const gr = ctx.createRadialGradient(px, py, rr * 0.25, px, py, rr);
                gr.addColorStop(0, 'rgba(2,6,15,0)'); gr.addColorStop(1, 'rgba(2,6,15,.9)');            // the cave walls still show faintly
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

        let fromStart = true;
        function begin(at = startAt) {
            $('.pg-start', dlg).hidden = true; $('.pg-end', dlg).hidden = true;
            fromStart = at === 0;
            total = 0; falls = 0; recalibrate(); load(at); startAt = 0; state = 'play';
        }
        // pick up where you left off: the furthest level reached is remembered
        const reached = store.getN(REACH_KEY), cont = $('.pg-cont', dlg);
        if (reached > 0 && !startAt) { cont.hidden = false; cont.textContent = `이어하기 · ${reached + 1}단계`; }
        cont.addEventListener('click', async () => { if (!tilt.live) await askMotion(); begin(reached); });
        $('.pg-go', dlg).addEventListener('click', async () => {
            if (!tilt.live) await askMotion();               // came in by holding? ask now, from this tap
            begin();
        });
        $('.pg-again', dlg).addEventListener('click', () => begin(0));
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

    (window.MDPGames ||= {}).pearl = (x, y) => openGame(x ?? innerWidth / 2, y ?? innerHeight / 2);
    if (/[?&]pearl\b/.test(location.search)) setTimeout(() => openGame(innerWidth / 2, innerHeight / 2), 900);
})();
