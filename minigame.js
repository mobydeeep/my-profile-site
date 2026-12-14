/* MOBYDEEEP secret mini game — "GO DEEEP." dive.
 * Secret entry: tap the big whale tail in the hero 3 times quickly, or type d-i-v-e on a keyboard.
 * The tail dives into the ripple, the ocean opens from there and the dive starts on its own.
 * Steer the tail down through the ocean zones, collect air bubbles, dodge the jellyfish.
 */
(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const BEST_KEY = 'mobydeeep.dive.best';
    const store = {
        get() { try { return +localStorage.getItem(BEST_KEY) || 0; } catch { return 0; } },
        set(v) { try { localStorage.setItem(BEST_KEY, String(v)); } catch { } }
    };
    const fmt = (n) => Math.floor(n).toLocaleString('ko-KR');

    // ----- Ocean zones and colors (site palette, getting darker with depth) -----
    const ZONES = [
        { m: 0, name: 'SURFACE', ko: '수면', line: '아직 수면 근처예요. 숨을 크게 쉬고 다시.' },
        { m: 200, name: 'TWILIGHT ZONE', ko: '어스름 바다', line: '빛이 희미해지는 곳까지 내려왔어요.' },
        { m: 1000, name: 'MIDNIGHT ZONE', ko: '한밤의 바다', line: '빛이 닿지 않는 곳, 스스로 빛나는 것들의 바다.' },
        { m: 4000, name: 'ABYSS', ko: '심연', line: '같은 바다, 조금 더 깊이.' },
        { m: 6000, name: 'HADAL ZONE', ko: '초심연', line: '아무도 가 보지 않은 깊이까지.' },
        { m: 10900, name: 'CHALLENGER DEEP', ko: '바다의 가장 깊은 곳', line: '바다의 바닥에 닿았어요. GO DEEEP.' }
    ];
    const zoneAt = (m) => { let z = ZONES[0]; for (const k of ZONES) if (m >= k.m) z = k; return z; };
    const STOPS = [[0, '#f2f7fd'], [60, '#8dbcf0'], [250, '#2f6fc4'], [700, '#1f4f94'], [1500, '#0b1d3a'], [4000, '#06122a'], [8000, '#02060f']];
    const hex = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const STOP_RGB = STOPS.map(([m, h]) => [m, hex(h)]);
    const colorAt = (m) => {
        if (m <= 0) return `rgb(${STOP_RGB[0][1]})`;
        for (let i = 1; i < STOP_RGB.length; i++) {
            const [m1, c1] = STOP_RGB[i];
            if (m <= m1) {
                const [m0, c0] = STOP_RGB[i - 1], t = (m - m0) / (m1 - m0);
                return `rgb(${c0.map((v, k) => Math.round(v + (c1[k] - v) * t)).join(',')})`;
            }
        }
        return `rgb(${STOP_RGB[STOP_RGB.length - 1][1]})`;
    };

    // ----- Markup (built here so index.html stays untouched apart from one script tag) -----
    const root = document.createElement('div');
    root.id = 'deep';
    root.className = 'deep';
    root.hidden = true;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'GO DEEEP 잠수 미니게임');
    root.innerHTML = `
        <canvas class="deep-canvas" aria-hidden="true"></canvas>
        <div class="deep-hud" aria-hidden="true">
            <div class="deep-depth"><b>0</b><span>m</span></div>
            <p class="deep-zone">SURFACE</p>
            <div class="deep-air"><span>AIR</span><div class="deep-air-bar"><i></i></div></div>
        </div>
        <button type="button" class="deep-x" aria-label="게임 닫기">×</button>
        <p class="deep-toast" aria-live="polite"></p>
        <div class="deep-panel deep-over" hidden>
            <p class="deep-kicker">RESURFACED</p>
            <p class="deep-final"><b>0</b><span>m</span></p>
            <p class="deep-reached">SURFACE · 수면</p>
            <p class="deep-new" hidden>새 기록!</p>
            <p class="deep-line"></p>
            <p class="deep-best">최고 기록 <b>0</b> m</p>
            <div class="deep-actions">
                <button type="button" class="btn btn-ghost deep-quit">수면으로</button>
                <button type="button" class="btn btn-primary deep-again">다시 잠수 <span aria-hidden="true">↓</span></button>
            </div>
        </div>`;
    document.body.appendChild(root);

    const $ = (s) => root.querySelector(s);
    const canvas = $('.deep-canvas'), ctx = canvas.getContext('2d');
    const hud = { depth: $('.deep-depth b'), zone: $('.deep-zone'), air: $('.deep-air-bar i'), wrap: $('.deep-hud') };
    const overPanel = $('.deep-over'), toast = $('.deep-toast');

    const tailImg = new Image(); tailImg.src = 'assets/tail.png';
    const seaImg = new Image(); seaImg.src = 'assets/waves.jpg';

    // ----- State -----
    let W = 0, H = 0, unit = 1, dpr = 1;
    let state = 'idle';          // idle | play | over
    let raf = 0, last = 0, opener = null, prevOverflow = '';
    let g = null;                // current run
    const keys = { left: false, right: false };
    let pointer = null;          // { id, x } while a finger/mouse is steering

    function resize() {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        W = root.clientWidth; H = root.clientHeight;
        unit = Math.max(0.75, Math.min(1.35, Math.min(W / 480, H / 800)));
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
        canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (g) { g.x = Math.min(Math.max(g.x, 30), W - 30); g.tx = g.x; }
    }

    // intro: where the tail re-appears underwater (screen px) before it settles into place
    function newRun(from, dur) {
        const snow = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), z: 0.3 + Math.random() * 0.7, r: Math.random() }));
        g = {
            m: 0, px: 0, x: W / 2, tx: W / 2, vx: 0, air: 100, hurt: 0, t: 0,
            jellies: [], bubbles: [], trail: [], pops: [], snow,
            nextJelly: H * 0.95, nextBubble: H * 0.45, zone: ZONES[0], flash: 0,
            ramp: 0, moved: false,
            intro: { t: 0, dur, x: from.x, y: from.y, w: from.w }
        };
        g.tx = g.x;
    }
    const ease = (k) => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    const introK = () => g.intro.dur ? Math.min(1, g.intro.t / g.intro.dur) : 1;

    const pxPerM = () => 7 * unit;
    const playerY = () => H * 0.34;
    const playerW = () => Math.max(54, Math.min(92, 72 * unit));
    const difficulty = () => Math.min(1, g.m / 5000);

    // ----- Spawning -----
    function spawnJelly(y) {
        const d = difficulty();
        const r = (18 + Math.random() * (16 + d * 10)) * unit;
        g.jellies.push({ x: r + Math.random() * (W - r * 2), y, r, ph: Math.random() * 6.28, sway: (10 + Math.random() * 30 * (0.4 + d)) * unit, base: 0 });
        const j = g.jellies[g.jellies.length - 1]; j.base = j.x;
    }
    function spawnBubble(y) {
        const r = (9 + Math.random() * 5) * unit;
        g.bubbles.push({ x: r + 20 + Math.random() * (W - r * 2 - 40), y, r, ph: Math.random() * 6.28 });
    }

    // ----- Update -----
    function update(dt) {
        g.t += dt;
        const d = difficulty();
        const intro = g.intro.t < g.intro.dur;
        if (intro) { g.intro.t += dt; if (g.intro.t >= g.intro.dur) root.classList.remove('intro'); }
        g.ramp = Math.min(1, g.ramp + dt / 2.2);                         // start slow, glide up to speed
        const mps = Math.min(100, 18 + 1.1 * Math.sqrt(g.m)) * (0.15 + 0.85 * ease(g.ramp)); // metres per second
        const dy = mps * pxPerM() * dt;                                   // world scroll in px
        g.m += mps * dt; g.px += dy;

        // steering
        const keyDir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        if (keyDir && !intro) { g.tx += keyDir * 520 * unit * dt; g.moved = true; }
        if (pointer && !intro) { g.tx = pointer.x; g.moved = true; }
        const pw = playerW();
        g.tx = Math.min(Math.max(g.tx, pw * 0.4), W - pw * 0.4);
        const nx = g.x + (g.tx - g.x) * Math.min(1, dt * 9);
        g.vx = (nx - g.x) / Math.max(dt, 0.001); g.x = nx;

        // air
        if (!intro) g.air -= (6 + 4 * d) * dt;
        if (g.hurt > 0) g.hurt -= dt;
        if (g.flash > 0) g.flash -= dt;

        // spawn ahead (below the screen)
        g.nextJelly -= dy; g.nextBubble -= dy;
        while (g.nextJelly <= 0) {
            spawnJelly(H + 60 * unit + Math.random() * 40);
            if (d > 0.45 && Math.random() < d * 0.5) spawnJelly(H + 140 * unit + Math.random() * 60);
            g.nextJelly += (150 + Math.random() * (260 - 150 * d)) * unit;
        }
        while (g.nextBubble <= 0) {
            spawnBubble(H + 40 * unit + Math.random() * 60);
            g.nextBubble += (240 + Math.random() * 180) * unit;
        }

        const py = playerY(), pr = pw * 0.27;
        // jellies
        for (const j of g.jellies) {
            j.ph += dt * 1.6;
            j.y -= dy - Math.sin(j.ph) * 14 * unit * dt;              // pulse slightly against the flow
            j.x = j.base + Math.sin(j.ph * 0.55) * j.sway;
            if (g.hurt <= 0 && !intro) {
                const dx = j.x - g.x, dyy = (j.y - j.r * 0.1) - py;
                if (dx * dx + dyy * dyy < Math.pow(j.r * 0.85 + pr, 2)) {
                    g.air -= 28; g.hurt = 1.2; g.flash = 0.35;
                    try { navigator.vibrate && navigator.vibrate(60); } catch { }
                }
            }
        }
        g.jellies = g.jellies.filter(j => j.y > -j.r * 4);

        // bubbles
        for (const b of g.bubbles) {
            b.ph += dt * 3;
            b.y -= dy + 24 * unit * dt;
            const dx = b.x + Math.sin(b.ph) * 4 - g.x, dyy = b.y - py;
            if (!b.got && !intro && dx * dx + dyy * dyy < Math.pow(b.r + pr * 1.15, 2)) {
                b.got = true; g.air = Math.min(100, g.air + 20);
                g.pops.push({ x: b.x, y: b.y, t: 0 });
            }
        }
        g.bubbles = g.bubbles.filter(b => !b.got && b.y > -b.r * 2);
        for (const p of g.pops) { p.t += dt; p.y -= dy; }
        g.pops = g.pops.filter(p => p.t < 0.45);

        // trail of little bubbles rising from the tail
        const tp = tailPose();
        if (Math.random() < 0.55) g.trail.push({ x: tp.x + (Math.random() - 0.5) * tp.w * 0.5, y: tp.y - tp.w * 0.12, r: (1.5 + Math.random() * 2.5) * unit, t: 0 });
        for (const s of g.trail) { s.t += dt; s.y -= dy * 0.55 + 30 * unit * dt; s.x += Math.sin(s.t * 6 + s.r) * 0.3; }
        g.trail = g.trail.filter(s => s.t < 1.4 && s.y > -10);

        // marine snow parallax
        for (const s of g.snow) { s.y -= (dy * s.z) / H; if (s.y < -0.02) { s.y += 1.04; s.x = Math.random(); } }

        // zone change
        const z = zoneAt(g.m);
        if (z !== g.zone) { g.zone = z; showToast(z); }

        // HUD
        hud.depth.textContent = fmt(g.m);
        hud.zone.textContent = g.zone.name;
        hud.air.style.transform = `scaleX(${Math.max(0, g.air) / 100})`;
        hud.air.classList.toggle('low', g.air < 30);
        const dark = g.m > 110 || document.documentElement.classList.contains('is-night');
        hud.wrap.classList.toggle('dark', dark);
        root.classList.toggle('dark', dark);

        if (g.air <= 0) gameOver();
    }

    // where the tail is drawn: glides from the intro point into its place
    function tailPose() {
        const k = ease(introK()), pw = playerW(), py = playerY();
        return { x: g.intro.x + (g.x - g.intro.x) * k, y: g.intro.y + (py - g.intro.y) * k, w: g.intro.w + (pw - g.intro.w) * k, k };
    }

    function showToast(z, line) {
        toast.innerHTML = line ? `<b>${z}</b><span>${line}</span>` : `<b>${z.name}</b><span>${fmt(z.m)} m · ${z.ko}</span>`;
        toast.classList.remove('show'); void toast.offsetWidth; toast.classList.add('show');
    }

    // ----- Drawing -----
    function draw() {
        const night = root.ownerDocument.documentElement.classList.contains('is-night');
        const m = g ? g.m : 0, ppm = pxPerM(), py = playerY();
        const tint = (v) => colorAt(night ? v + 450 : v);              // the night sea starts darker
        const mm = night ? m + 450 : m;
        const topM = m - py / ppm, botM = m + (H - py) / ppm;

        // water
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, tint(Math.max(0, topM)));
        bg.addColorStop(1, tint(Math.max(0, botM)));
        ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

        // surface: sky + the site's wave photo, scrolling away as we dive
        const surfY = py - m * ppm - H * 0.06;                 // waterline in screen px
        if (surfY > -H * 0.5) {
            const sky = ctx.createLinearGradient(0, surfY - H * 0.4, 0, surfY);
            sky.addColorStop(0, night ? '#020817' : '#ffffff'); sky.addColorStop(1, night ? '#1a3563' : '#dce8f7');
            ctx.fillStyle = sky; ctx.fillRect(0, 0, W, Math.max(0, surfY));
            if (seaImg.complete && seaImg.naturalWidth) {
                const ih = Math.max(W * seaImg.naturalHeight / seaImg.naturalWidth, H * 0.2);
                const iw = ih * seaImg.naturalWidth / seaImg.naturalHeight;
                const top = surfY - ih * 0.35;
                ctx.drawImage(seaImg, (W - iw) / 2, top, iw, ih);
                if (night) { ctx.fillStyle = 'rgba(2,8,23,.62)'; ctx.fillRect(0, top, W, ih); }
                const fade = ctx.createLinearGradient(0, top + ih * 0.55, 0, top + ih);
                fade.addColorStop(0, 'rgba(141,188,240,0)'); fade.addColorStop(1, tint(Math.max(0, (top + ih - py) / ppm + m)));
                ctx.fillStyle = fade; ctx.fillRect(0, top + ih * 0.55, W, ih * 0.45 + 1);
            }
        }

        // light rays near the surface
        if (m < 450) {
            const a = (1 - m / 450) * (night ? 0.04 : 0.13);
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            for (let i = 0; i < 5; i++) {
                const x = ((i + 0.5) / 5) * W + Math.sin((g ? g.t : performance.now() / 1000) * 0.4 + i) * 30;
                const grd = ctx.createLinearGradient(0, 0, 0, H);
                grd.addColorStop(0, `rgba(255,255,255,${a})`); grd.addColorStop(1, 'rgba(255,255,255,0)');
                ctx.fillStyle = grd;
                ctx.beginPath(); ctx.moveTo(x - 18, Math.max(0, surfY)); ctx.lineTo(x + 18, Math.max(0, surfY));
                ctx.lineTo(x + 120, H); ctx.lineTo(x + 40, H); ctx.closePath(); ctx.fill();
            }
            ctx.restore();
        }

        // marine snow (glows once it's dark)
        if (g) {
            const glow = Math.min(1, Math.max(0, (mm - 600) / 900));
            for (const s of g.snow) {
                const sy = s.y * H; if (sy < surfY) continue;
                const r = (0.8 + s.r * 1.6) * s.z * unit;
                ctx.fillStyle = glow > 0 && s.r > 0.75
                    ? `rgba(141,188,240,${0.35 + 0.5 * glow * (0.5 + 0.5 * Math.sin(g.t * 2 + s.x * 20))})`
                    : `rgba(255,255,255,${0.25 + 0.3 * s.z})`;
                ctx.beginPath(); ctx.arc(s.x * W, sy, glow > 0 && s.r > 0.75 ? r * 1.6 : r, 0, 6.283); ctx.fill();
            }
        }
        if (!g) return;

        const dark = Math.min(1, Math.max(0, (mm - 300) / 1200));

        // bubbles (air)
        for (const b of g.bubbles) {
            const x = b.x + Math.sin(b.ph) * 4;
            ctx.fillStyle = 'rgba(255,255,255,.14)';
            ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.arc(x, b.y, b.r, 0, 6.283); ctx.fill(); ctx.stroke();
            ctx.fillStyle = 'rgba(255,255,255,.9)';
            ctx.beginPath(); ctx.arc(x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.22, 0, 6.283); ctx.fill();
        }
        for (const p of g.pops) {
            const k = p.t / 0.45;
            ctx.strokeStyle = `rgba(255,255,255,${1 - k})`; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(p.x, p.y, (10 + k * 26) * unit, 0, 6.283); ctx.stroke();
            ctx.fillStyle = `rgba(255,255,255,${1 - k})`; ctx.font = `600 ${12 * unit}px Montserrat, sans-serif`; ctx.textAlign = 'center';
            ctx.fillText('+AIR', p.x, p.y - (14 + k * 20) * unit);
        }

        // jellyfish
        for (const j of g.jellies) drawJelly(j, dark);

        // trail
        for (const s of g.trail) {
            ctx.strokeStyle = `rgba(255,255,255,${0.7 * (1 - s.t / 1.4)})`; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.stroke();
        }

        // the tail (player)
        const tp = tailPose(), pw = tp.w, ph = pw * 152 / 349;
        const blink = g.hurt > 0 && Math.floor(g.hurt * 12) % 2 === 0;
        if (tailImg.complete && !blink) {
            const halo = Math.max(Math.min(1, Math.max(0, (mm - 120) / 400)), (1 - tp.k) * 0.9);
            if (halo > 0) {                                     // soft light: the arrival glow, and visibility in dark water
                const hg = ctx.createRadialGradient(tp.x, tp.y, 0, tp.x, tp.y, pw * 0.9);
                hg.addColorStop(0, `rgba(220,236,255,${0.45 * halo})`); hg.addColorStop(1, 'rgba(220,236,255,0)');
                ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(tp.x, tp.y, pw * 0.9, 0, 6.283); ctx.fill();
            }
            ctx.save();
            ctx.globalAlpha = Math.min(1, 0.15 + tp.k * 2);
            ctx.translate(tp.x, tp.y);
            ctx.rotate(Math.max(-0.45, Math.min(0.45, g.vx / (900 * unit))) + Math.sin(g.t * 5) * 0.05);
            if (dark > 0) { ctx.shadowColor = 'rgba(141,188,240,.8)'; ctx.shadowBlur = 18 * dark; }
            ctx.drawImage(tailImg, -pw / 2, -ph / 2, pw, ph);
            ctx.restore();
        }

        // silent steering cue: two soft chevrons until the first move
        const since = g.t - g.intro.dur;
        if (!g.moved && state === 'play' && since > 0.3 && since < 6) {
            const a = Math.min(1, (since - 0.3) * 2, (6 - since)) * (0.35 + 0.35 * Math.sin(since * 4));
            ctx.save();
            ctx.strokeStyle = mm > 110 ? `rgba(255,255,255,${a})` : `rgba(11,29,58,${a})`;
            ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
            const off = pw * 0.85 + Math.sin(since * 4) * 4, sz = 7 * unit;
            for (const dir of [-1, 1]) {
                const cx = tp.x + dir * off;
                ctx.beginPath(); ctx.moveTo(cx - dir * sz * 0.6, tp.y - sz); ctx.lineTo(cx + dir * sz * 0.4, tp.y); ctx.lineTo(cx - dir * sz * 0.6, tp.y + sz); ctx.stroke();
            }
            ctx.restore();
        }

        if (g.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${g.flash * 0.9})`; ctx.fillRect(0, 0, W, H); }

        // vignette at depth
        if (dark > 0) {
            const v = ctx.createRadialGradient(W / 2, py, Math.min(W, H) * 0.25, W / 2, py, Math.max(W, H) * 0.8);
            v.addColorStop(0, 'rgba(2,6,15,0)'); v.addColorStop(1, `rgba(2,6,15,${0.55 * dark})`);
            ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
        }
    }

    function drawJelly(j, dark) {
        const { x, y, r } = j, pulse = 1 + Math.sin(j.ph * 2) * 0.06;
        ctx.save();
        ctx.translate(x, y);
        // tentacles
        ctx.strokeStyle = dark > 0.2 ? `rgba(141,188,240,${0.35 + dark * 0.4})` : 'rgba(31,79,148,.45)';
        ctx.lineWidth = 1.4 * unit;
        for (let i = 0; i < 4; i++) {
            const tx = (-0.6 + i * 0.4) * r;
            ctx.beginPath(); ctx.moveTo(tx, 0);
            for (let k = 1; k <= 6; k++) ctx.lineTo(tx + Math.sin(j.ph * 2 + k * 0.9 + i) * 4 * unit, k * r * 0.32);
            ctx.stroke();
        }
        // bell
        if (dark > 0.2) { ctx.shadowColor = 'rgba(141,188,240,.9)'; ctx.shadowBlur = 16 * dark; }
        const bell = ctx.createRadialGradient(0, -r * 0.4, r * 0.1, 0, 0, r * 1.1);
        bell.addColorStop(0, dark > 0.2 ? 'rgba(220,236,255,.95)' : 'rgba(255,255,255,.9)');
        bell.addColorStop(1, dark > 0.2 ? 'rgba(79,143,220,.55)' : 'rgba(47,111,196,.55)');
        ctx.fillStyle = bell;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * pulse, r * 0.85 / pulse, 0, Math.PI, 0);
        for (let k = 0; k < 4; k++) {                           // scalloped rim
            const x1 = r * pulse - (k + 0.5) * (r * 2 * pulse / 4), x2 = r * pulse - (k + 1) * (r * 2 * pulse / 4);
            ctx.quadraticCurveTo(x1, r * 0.22, x2, 0);
        }
        ctx.closePath(); ctx.fill();
        ctx.restore();
    }

    // ----- Loop -----
    function frame(t) {
        raf = requestAnimationFrame(frame);
        const dt = Math.max(0, Math.min(0.05, (t - last) / 1000 || 0)); last = t;
        if (state === 'play') update(dt);
        else if (g) { g.t += dt; for (const s of g.snow) { s.y -= dt * 0.01 * s.z; if (s.y < -0.02) s.y += 1.04; } }
        draw();
    }

    // ----- Flow -----
    function open(from) {
        if (!root.hidden) return;
        opener = document.activeElement;
        prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        root.hidden = false;
        root.classList.remove('out', 'dark');
        hud.wrap.classList.remove('dark');
        resize();
        from = from || { x: W / 2, y: H * 0.55, w: playerW() * 0.5 };
        root.style.setProperty('--ox', from.x + 'px');
        root.style.setProperty('--oy', from.y + 'px');
        root.classList.add('in', 'intro');
        overPanel.hidden = true;
        hud.depth.textContent = '0'; hud.zone.textContent = 'SURFACE'; hud.air.style.transform = 'scaleX(1)';
        newRun(from, reduce ? 0.4 : 1.8); state = 'play';
        setTimeout(() => { if (state === 'play' && g && g.m < 150) showToast('GO DEEEP.', '같은 바다, 조금 더 깊이.'); }, reduce ? 0 : 700);
        last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
        root.focus({ preventScroll: true });
    }
    function close() {
        if (root.hidden || root.classList.contains('out')) return;
        state = 'idle'; pointer = null; keys.left = keys.right = false;
        root.classList.add('out');
        surfaceHero();
        setTimeout(() => {
            cancelAnimationFrame(raf);
            root.hidden = true; root.classList.remove('in', 'out', 'intro'); g = null;
            toast.classList.remove('show');
            document.body.style.overflow = prevOverflow;
            opener && opener.focus && opener.focus({ preventScroll: true });
        }, reduce ? 0 : 700);
    }
    function start() {                                    // dive again from where the tail is
        newRun({ x: g ? g.x : W / 2, y: playerY() - 40 * unit, w: playerW() }, 0.6);
        root.classList.remove('dark'); hud.wrap.classList.remove('dark');
        state = 'play';
        overPanel.hidden = true;
        root.focus({ preventScroll: true });
    }
    function gameOver() {
        state = 'over';
        if (g.m >= 1000) setTimeout(() => window.MDPGems?.give('D'), 600);     // the D gem: reach the midnight zone
        const best = store.get(), isNew = g.m > best;
        if (isNew) store.set(Math.floor(g.m));
        $('.deep-final b').textContent = fmt(g.m);
        $('.deep-reached').textContent = `${g.zone.name} · ${g.zone.ko}`;
        $('.deep-line').textContent = g.zone.line;
        $('.deep-new').hidden = !isNew;
        overPanel.querySelector('.deep-best b').textContent = fmt(Math.max(best, g.m));
        overPanel.hidden = false;
        setTimeout(() => $('.deep-again').focus(), 50);
    }

    $('.deep-again').addEventListener('click', start);
    $('.deep-quit').addEventListener('click', close);
    $('.deep-x').addEventListener('click', close);
    root.tabIndex = -1;
    root.addEventListener('animationend', (e) => { if (e.target === root && e.animationName === 'deepIn') root.classList.remove('in'); });

    // steering: drag anywhere (touch) or move the mouse
    const local = (e) => e.clientX - root.getBoundingClientRect().left;
    canvas.addEventListener('pointerdown', (e) => { if (state === 'play') { pointer = { id: e.pointerId, x: local(e) }; canvas.setPointerCapture?.(e.pointerId); } });
    canvas.addEventListener('pointermove', (e) => {
        if (state !== 'play') return;
        if (pointer && pointer.id === e.pointerId) pointer.x = local(e);
        else if (e.pointerType === 'mouse' && g.intro.t >= g.intro.dur) { g.tx = local(e); g.moved = true; }
    });
    const release = (e) => { if (pointer && pointer.id === e.pointerId) pointer = null; };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);

    window.addEventListener('keydown', (e) => {
        if (root.hidden) return;
        if (e.key === 'Escape') { e.preventDefault(); close(); return; }
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { keys.left = true; e.preventDefault(); }
        if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { keys.right = true; e.preventDefault(); }
        if ((e.key === ' ' || e.key === 'Enter') && state === 'over' && !e.target.closest('button')) { e.preventDefault(); start(); }
    });
    window.addEventListener('keyup', (e) => {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
        if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
    });
    window.addEventListener('resize', () => { if (!root.hidden) resize(); });
    document.addEventListener('visibilitychange', () => {
        if (root.hidden) return;
        if (document.hidden) cancelAnimationFrame(raf);
        else { last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); }
    });

    // ----- Secret entry: the tail breathes in, dives into the ripple, and the sea opens from there -----
    const hero = document.getElementById('hero');
    const heroTail = document.querySelector('.hero-tail');
    const heroRipple = document.querySelector('.hero-ripple');
    let taps = [], diving = false, wiggle = null, anims = [], sink = 0;

    function rings(x, y, w) {
        for (let i = 0; i < 3; i++) {
            const r = document.createElement('span');
            r.className = 'deep-ring';
            r.style.left = x + 'px'; r.style.top = y + 'px'; r.style.width = w + 'px'; r.style.height = w * 0.34 + 'px';
            document.body.appendChild(r);
            const a = r.animate([
                { transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 },
                { transform: 'translate(-50%,-50%) scale(1.2)', opacity: .9, offset: .15 },
                { transform: `translate(-50%,-50%) scale(${7 + i * 2})`, opacity: 0 }
            ], { duration: 1900, delay: i * 260, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'both' });
            a.onfinish = () => r.remove();
        }
    }
    function dive() {
        if (diving || !root.hidden) return; diving = true;
        const tr = heroTail.getBoundingClientRect(), rr = heroRipple.getBoundingClientRect();
        const cx = rr.left + rr.width / 2, cy = rr.top + rr.height * 0.32;
        const from = { x: cx, y: cy, w: tr.width * 0.42 };
        if (reduce || !heroTail.animate) { open(from); return; }
        wiggle && wiggle.cancel();
        sink = cy - (tr.top + tr.height / 2);
        hero.classList.add('diving'); document.body.classList.add('deep-diving');
        anims = [
            heroTail.animate([
                { transform: 'translateY(0) scale(1)', filter: 'drop-shadow(0 0 0 rgba(141,188,240,0))', opacity: 1 },
                { transform: 'translateY(-22px) scale(1.06) rotate(-3deg)', filter: 'drop-shadow(0 0 22px rgba(141,188,240,.95))', opacity: 1, offset: .38 },
                { transform: `translateY(${sink * 0.55}px) scale(.7)`, filter: 'drop-shadow(0 0 26px rgba(141,188,240,1))', opacity: .9, offset: .72 },
                { transform: `translateY(${sink}px) scale(.42)`, filter: 'drop-shadow(0 0 30px rgba(220,236,255,1))', opacity: 0 }
            ], { duration: 1500, easing: 'cubic-bezier(.45,0,.3,1)', fill: 'forwards' }),
            heroRipple.animate([
                { transform: 'scaleX(1)', opacity: 1 },
                { transform: 'scaleX(1)', opacity: 1, offset: .5 },
                { transform: 'scaleX(1.35)', opacity: 1, offset: .7 },
                { transform: 'scaleX(1.9)', opacity: 0 }
            ], { duration: 1900, easing: 'ease-out', fill: 'forwards' })
        ];
        setTimeout(() => rings(cx, cy, rr.width * 1.1), 1050);
        setTimeout(() => open(from), 1350);
    }
    // coming back: the tail rises out of the ripple and the hero fades back in
    function surfaceHero() {
        if (!diving) return;
        diving = false;
        anims.forEach(a => a.cancel()); anims = [];
        hero.classList.remove('diving'); document.body.classList.remove('deep-diving');
        if (reduce || !heroTail.animate) return;
        heroTail.animate([
            { transform: `translateY(${sink}px) scale(.42)`, opacity: 0 },
            { transform: 'translateY(-10px) scale(1.02)', opacity: 1, offset: .75 },
            { transform: 'none', opacity: 1 }
        ], { duration: 1300, easing: 'cubic-bezier(.2,.8,.2,1)' });
        heroRipple.animate([{ transform: 'scaleX(1.6)', opacity: 0 }, { transform: 'scaleX(1)', opacity: 1 }], { duration: 1100, easing: 'ease-out' });
    }
    if (heroTail) {
        heroTail.draggable = false;
        heroTail.addEventListener('click', () => {
            const now = Date.now();
            taps = taps.filter(t => now - t < 1400); taps.push(now);
            if (taps.length >= 3) { taps = []; dive(); return; }
            if (!reduce && heroTail.animate && !diving) {           // a little flick on each tap
                wiggle && wiggle.cancel();
                wiggle = heroTail.animate([{ rotate: '0deg' }, { rotate: '-7deg' }, { rotate: '5deg' }, { rotate: '0deg' }], { duration: 420, easing: 'ease-out' });
            }
        });
    }
    let buf = '';
    window.addEventListener('keydown', (e) => {
        if (!root.hidden || e.target.closest('input, textarea, select') || document.querySelector('dialog[open]')) return;
        buf = (buf + (e.key || '').toLowerCase()).slice(-4);
        if (buf === 'dive') { buf = ''; if (heroTail && heroTail.getBoundingClientRect().bottom > 40) dive(); else open(); }
    });

    console.log('%c🐋 GO DEEEP.', 'font:600 14px Montserrat,sans-serif;letter-spacing:.3em;color:#2f6fc4', '\n꼬리를 세 번 두드려 보세요.');
    (window.MDPGames ||= {}).dive = () => open();
})();
