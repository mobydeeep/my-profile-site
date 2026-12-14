/* MOBYDEEEP egg kit — shared parts for the hidden games (ink, stars, school, lamp, hourglass, codex).
 *  · EggKit.open({...})  a full-screen game layer (canvas + HUD + close button + panels + toast)
 *  · EggKit.motion       one shared tilt listener (iPhone asks for access from a tap: EggKit.motion.ask())
 *  · EggKit.award(id)    marks a game as cleared; codex.js turns each one into a letter of the sea's password
 */
(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const $ = (s, r = document) => r.querySelector(s);
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const buzz = (p) => { try { navigator.vibrate?.(p); } catch { } };
    const store = {
        get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
        set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } }
    };
    const busy = () => !!document.querySelector('dialog[open], .vhs, .finale, .dream.show') ||
        !($('#deep')?.hidden ?? true) || document.body.classList.contains('mirroring');
    const q = (name) => new RegExp(`[?&]${name}\\b`).test(location.search);

    document.head.insertAdjacentHTML('beforeend', `<style id="eggkit-style">
    dialog.egg {
        position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: 0; border: 0;
        z-index: 320; overflow: hidden; background: #06122a; color: #fff; touch-action: none; user-select: none; -webkit-user-select: none;
        opacity: 0; transition: opacity .8s var(--ease);
    }
    dialog.egg.show { opacity: 1; }
    dialog.egg > canvas { position: absolute; inset: 0; display: block; }
    .eg-hud { position: absolute; top: max(16px, env(safe-area-inset-top)); left: 20px; right: 76px; display: flex; justify-content: space-between; align-items: flex-start; pointer-events: none; font-family: var(--wide); z-index: 2; }
    .eg-hud b { display: block; font-size: 1.5rem; font-weight: 600; letter-spacing: .06em; line-height: 1; }
    .eg-hud span { display: block; margin-top: 6px; font-size: .62rem; letter-spacing: .3em; opacity: .7; }
    .eg-r { font-size: 1rem; font-weight: 600; letter-spacing: .08em; font-variant-numeric: tabular-nums; padding-top: 4px; opacity: .92; text-align: right; }
    .eg-x {
        position: absolute; top: max(12px, env(safe-area-inset-top)); right: 16px; width: 44px; height: 44px; border-radius: 14px; z-index: 3;
        font-size: 1.5rem; line-height: 1; color: #fff; background: rgba(255,255,255,.1); border: 1px solid rgba(255,255,255,.6); cursor: pointer;
    }
    .eg-toast { position: absolute; left: 0; right: 0; top: 40%; text-align: center; pointer-events: none; opacity: 0; font-family: var(--wide); text-shadow: 0 2px 20px rgba(2,6,23,.7); z-index: 2; }
    .eg-toast b { display: block; font-size: clamp(1.05rem, 4.4vw, 1.45rem); font-weight: 600; letter-spacing: .35em; padding-left: .35em; }
    .eg-toast span { display: block; margin-top: 8px; font-family: "Pretendard Variable", sans-serif; font-size: .9rem; letter-spacing: .06em; opacity: .88; }
    .eg-toast.show { animation: egToast 2.3s var(--ease) both; }
    @keyframes egToast { 0% { opacity: 0; transform: translateY(12px); } 18%, 72% { opacity: 1; transform: none; } 100% { opacity: 0; transform: translateY(-8px); } }
    .eg-panel {
        position: absolute; left: 50%; top: 50%; transform: translate(-50%, -48%); width: min(88vw, 360px); padding: 28px 24px 22px; border-radius: 26px; z-index: 4;
        text-align: center; color: var(--navy); background: linear-gradient(180deg, rgba(255,255,255,.96), rgba(236,243,251,.96));
        box-shadow: 0 30px 80px rgba(2,6,23,.5); animation: egPanel .5s var(--ease) both;
    }
    @keyframes egPanel { from { opacity: 0; transform: translate(-50%, -40%); } }
    .eg-kicker { font-family: var(--wide); font-size: .66rem; letter-spacing: .35em; padding-left: .35em; color: var(--red); }
    .eg-title { margin: 10px 0 6px; font-size: 1.45rem; font-weight: 800; }
    .eg-text { font-size: .92rem; line-height: 1.65; color: #33425c; word-break: keep-all; }
    .eg-small { margin-top: 10px; font-size: .78rem; color: var(--gray); word-break: keep-all; }
    .eg-big { margin: 12px 0 4px; font-family: var(--wide); font-weight: 600; font-size: 2.6rem; line-height: 1; font-variant-numeric: tabular-nums; background: var(--grad); -webkit-background-clip: text; background-clip: text; color: transparent; }
    .eg-hint { margin: 14px 0 4px; padding: 12px 14px; border-radius: 14px; background: rgba(47,111,196,.08); font-family: "Noto Serif KR", "Batang", Georgia, serif; font-size: .88rem; line-height: 1.6; color: var(--navy); word-break: keep-all; }
    .eg-actions { display: flex; gap: 8px; margin-top: 18px; }
    .eg-actions .btn { flex: 1; justify-content: center; padding-left: 10px; padding-right: 10px; }
    .eg-tools { position: absolute; left: 0; right: 0; bottom: max(18px, env(safe-area-inset-bottom)); display: flex; justify-content: center; gap: 14px; z-index: 2; }
    .eg-tools button {
        width: 54px; height: 54px; border-radius: 18px; font-size: 1.4rem; color: #fff; cursor: pointer;
        background: rgba(255,255,255,.1); border: 1px solid rgba(255,255,255,.45); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px);
    }
    .eg-tools button.on { background: rgba(141,188,240,.35); }
    </style>`);

    // =====================================================================
    // Tilt — one listener for every game
    // =====================================================================
    const motion = {
        live: false, beta: 0, gamma: 0, x: 0, y: 0,
        // gravity on the screen, in screen axes (x right, y down), length ≈ how upright the phone is
        gx: 0, gy: 1,
        async ask() {
            const D = window.DeviceOrientationEvent;
            if (!D) return false;
            if (typeof D.requestPermission === 'function' && !this.live) {      // iPhone: call straight from a tap
                try { await D.requestPermission(); } catch { }
            }
            for (let i = 0; i < 14 && !this.live; i++) await sleep(50);
            return this.live;
        }
    };
    addEventListener('deviceorientation', (e) => {
        if (e.beta == null || e.gamma == null) return;
        motion.live = true; motion.beta = e.beta; motion.gamma = e.gamma;
        const a = ((screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0) % 360;
        let x = e.gamma, y = e.beta;
        if (a === 90) { x = e.beta; y = -e.gamma; } else if (a === 270 || a === -90) { x = -e.beta; y = e.gamma; } else if (a === 180) { x = -e.gamma; y = -e.beta; }
        motion.x = x; motion.y = y;
        const r = Math.PI / 180;
        let gx = Math.cos(e.beta * r) * Math.sin(e.gamma * r), gy = Math.sin(e.beta * r);
        if (a === 90) [gx, gy] = [gy, -gx]; else if (a === 270 || a === -90) [gx, gy] = [-gy, gx]; else if (a === 180) [gx, gy] = [-gx, -gy];
        motion.gx = gx; motion.gy = gy;
    });

    // =====================================================================
    // A game layer
    // =====================================================================
    function open({ label, bg = '#06122a', ox, oy, fade = 0.8 } = {}) {
        const dlg = document.createElement('dialog');
        dlg.className = 'egg';
        dlg.style.background = bg;
        dlg.style.transitionDuration = fade + 's';
        dlg.setAttribute('aria-label', label || '숨은 게임');
        dlg.innerHTML = `<canvas aria-hidden="true"></canvas>
            <div class="eg-hud" aria-hidden="true"><div class="eg-l"><b></b><span></span></div><div class="eg-r"></div></div>
            <button type="button" class="eg-x" aria-label="게임 닫기">×</button>
            <p class="eg-toast" aria-live="polite"></p>`;
        document.body.appendChild(dlg);
        dlg.setAttribute('open', '');
        const prevOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
        ['wheel', 'touchstart', 'touchmove', 'touchend'].forEach(t => dlg.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
        const cv = $('canvas', dlg), ctx = cv.getContext('2d');
        const api = {
            dlg, cv, ctx, W: 0, H: 0, dpr: 1, closed: false, onresize: null, onclose: null,
            hud(title, sub, right) {
                if (title != null) $('.eg-l b', dlg).textContent = title;
                if (sub != null) $('.eg-l span', dlg).textContent = sub;
                if (right != null) $('.eg-r', dlg).innerHTML = right;
            },
            toast(b, s = '') {
                const t = $('.eg-toast', dlg); t.innerHTML = `<b>${b}</b>${s ? `<span>${s}</span>` : ''}`;
                t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
            },
            panel(html) {
                api.clearPanels();
                const p = document.createElement('div'); p.className = 'eg-panel'; p.innerHTML = html;
                dlg.appendChild(p); return p;
            },
            clearPanels() { dlg.querySelectorAll('.eg-panel').forEach(p => p.remove()); },
            el(html) { const d = document.createElement('div'); d.innerHTML = html.trim(); const n = d.firstChild; dlg.appendChild(n); return n; },
            loop(fn) {
                let last = 0;
                const step = (ms) => {
                    if (api.closed) return;
                    const dt = Math.min(0.05, (ms - (last || ms)) / 1000); last = ms;
                    fn(dt, ms / 1000);
                    api.raf = requestAnimationFrame(step);
                };
                api.raf = requestAnimationFrame(step);
            },
            close() {
                if (api.closed) return;
                api.closed = true;
                dlg.classList.remove('show');
                removeEventListener('resize', fit); removeEventListener('keydown', onKey);
                try { api.onclose?.(); } catch { }
                setTimeout(() => { cancelAnimationFrame(api.raf); dlg.remove(); document.body.style.overflow = prevOverflow; }, fade * 1000);
            }
        };
        function fit() {
            api.dpr = Math.min(devicePixelRatio || 1, 2); api.W = innerWidth; api.H = innerHeight;
            cv.width = api.W * api.dpr; cv.height = api.H * api.dpr; cv.style.width = api.W + 'px'; cv.style.height = api.H + 'px';
            ctx.setTransform(api.dpr, 0, 0, api.dpr, 0, 0);
            api.onresize?.();
        }
        const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); api.close(); } };
        fit(); addEventListener('resize', fit); addEventListener('keydown', onKey);
        dlg.addEventListener('cancel', (e) => { e.preventDefault(); api.close(); });
        $('.eg-x', dlg).addEventListener('click', () => api.close());
        if (ox != null && !reduce && dlg.animate) {
            dlg.animate([{ clipPath: `circle(0px at ${ox}px ${oy}px)` }, { clipPath: `circle(150vmax at ${ox}px ${oy}px)` }],
                { duration: 1100, easing: 'cubic-bezier(.55,0,.2,1)' });
        }
        requestAnimationFrame(() => dlg.classList.add('show'));
        return api;
    }

    // =====================================================================
    // Clearing a game → a piece of the sea's password (see codex.js)
    // =====================================================================
    const CLEAR_KEY = 'mobydeeep.codex.found';
    function award(id) {
        const got = store.get(CLEAR_KEY, []);
        const fresh = !got.includes(id);
        if (fresh) { got.push(id); store.set(CLEAR_KEY, got); }
        dispatchEvent(new CustomEvent('mdp:egg', { detail: { id, fresh, count: got.length } }));
    }

    // long press helper: calls fn after ms of holding still on el
    function longPress(el, ms, fn) {
        let t = 0, x = 0, y = 0;
        el.addEventListener('pointerdown', (e) => { x = e.clientX; y = e.clientY; clearTimeout(t); t = setTimeout(() => fn(e), ms); });
        el.addEventListener('pointermove', (e) => { if (Math.hypot(e.clientX - x, e.clientY - y) > 12) clearTimeout(t); });
        ['pointerup', 'pointerleave', 'pointercancel'].forEach(k => el.addEventListener(k, () => clearTimeout(t)));
        el.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    // the site's colours, for canvas work
    const C = { navy: '#0b1d3a', deep: '#1f4f94', blue: '#2f6fc4', mid: '#4f8fdc', sky: '#8dbcf0', foam: '#dce8ff', teal: '#62d6c6', pink: '#ffafdc' };

    window.EggKit = { reduce, $, sleep, clamp, buzz, store, busy, q, motion, open, award, longPress, C, CLEAR_KEY };
})();
