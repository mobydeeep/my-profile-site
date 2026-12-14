/* MOBYDEEEP — gems from games, and the deepest place.
 * Clearing a hidden game hands over one of the nine MOBYDEEEP gems (the gem tray lives in mysteries.js):
 *   M 52Hz (hold the logo, mysteries.js)   O pearl rolling   B deep-sea lamp   Y moonlit stars   D the dive (1,000 m)
 *   E whale song   E ink   E the school   P the hourglass sea
 * Put the nine in order (MOBYDEEEP) and you go all the way down: a dive to 10,994 m and a DEEP DIVER card to keep,
 * which unlocks the diver's kit (diver.js). Hold the name in the footer to open the gem box.
 * Previews: ?deepest (the ending)
 */
(() => {
    const K = window.EggKit; if (!K) return;
    const { $, sleep, store, busy, buzz, reduce } = K;
    const SOLVED_KEY = 'mobydeeep.codex.solved', FIRST_KEY = 'mobydeeep.codex.first';
    // which game gives which gem
    const GEM_OF = { pearl: 'O', lamp: 'B', stars: 'Y', whalesong: 'E1', ink: 'E2', school: 'E3', hourglass: 'P' };
    window.MDPGemOf = GEM_OF;

    document.head.insertAdjacentHTML('beforeend', `<style id="codex-style">
    .cx-end { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; z-index: 1; pointer-events: none; padding: 20px; }
    .cx-depth { font-family: var(--wide); font-weight: 600; font-size: clamp(2.4rem, 12vw, 4rem); letter-spacing: .04em; font-variant-numeric: tabular-nums; text-shadow: 0 0 30px rgba(141,188,240,.6); }
    .cx-zone { margin-top: 10px; font-family: var(--wide); font-size: .7rem; letter-spacing: .4em; padding-left: .4em; opacity: .75; }
    .cx-line { margin-top: 28px; font-family: "Noto Serif KR", "Batang", Georgia, serif; font-size: 1.05rem; line-height: 1.8; opacity: 0; white-space: pre-line; transition: opacity 1.4s; }
    .cx-line.show { opacity: 1; }
    .cx-card { pointer-events: auto; margin-top: 26px; width: min(80vw, 320px); border-radius: 18px; box-shadow: 0 24px 60px rgba(0,0,0,.6); opacity: 0; transform: translateY(16px); transition: opacity 1s, transform 1s var(--ease); }
    .cx-card.show { opacity: 1; transform: none; }
    .cx-btns { pointer-events: auto; display: flex; gap: 8px; margin-top: 18px; opacity: 0; transition: opacity 1s; }
    .cx-btns.show { opacity: 1; }
    .cx-btns .btn-ghost { color: #fff; border-color: rgba(255,255,255,.7); background: rgba(255,255,255,.08); }
    </style>`);

    // a game is cleared → its gem (handed over once the game layer is closed, so you see it fly into the tray)
    addEventListener('mdp:egg', ({ detail }) => {
        const id = GEM_OF[detail.id]; if (!id) return;
        if (!store.get(FIRST_KEY, 0)) store.set(FIRST_KEY, Date.now());
        window.MDPGems?.give(id);
    });

    // hold the name in the footer → the gem box
    const brand = $('.foot-brand');
    if (brand) K.longPress(brand, 900, () => { if (!busy()) window.MDPGems?.open(); });

    // ---------- the last secret: down to the very bottom ----------
    function deepest() {
        const g = K.open({ label: '가장 깊은 곳', bg: '#8dbcf0', fade: 1.4 });
        g.hud('', '', '');
        const end = g.el(`<div class="cx-end"><p class="cx-depth">0 m</p><p class="cx-zone">SUNLIGHT ZONE</p>
            <p class="cx-line"></p><img class="cx-card" alt="DEEP DIVER 카드"><div class="cx-btns"><a class="btn btn-ghost cx-save" download="mobydeeep-deep-diver.png">카드 저장</a><button type="button" class="btn btn-primary cx-up">수면으로</button></div></div>`);
        $('.cx-up', end).addEventListener('click', () => g.close());
        const depthEl = $('.cx-depth', end), zoneEl = $('.cx-zone', end), lineEl = $('.cx-line', end);
        const ZONES = [[0, 'SUNLIGHT ZONE'], [200, 'TWILIGHT ZONE'], [1000, 'MIDNIGHT ZONE'], [4000, 'ABYSS'], [6000, 'HADAL ZONE']];
        const MAX = 10994, DUR = reduce ? 2000 : 14000;
        const lerp = (a, b, k) => a + (b - a) * k;
        const col = (k) => { const s = [[141, 188, 240], [47, 111, 196], [11, 29, 58], [3, 8, 20], [0, 0, 0]], f = k * (s.length - 1), i = Math.min(s.length - 2, Math.floor(f)), u = f - i; return s[i].map((v, j) => Math.round(lerp(v, s[i + 1][j], u))); };
        // the friends from every game pass by on the way down
        const cast = [
            { at: .06, kind: 'whale' }, { at: .16, kind: 'school' }, { at: .28, kind: 'jelly' }, { at: .38, kind: 'squid' },
            { at: .5, kind: 'stars' }, { at: .62, kind: 'angler' }, { at: .74, kind: 'hourglass' }, { at: .86, kind: 'pearl' }
        ];
        const snow = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), r: .5 + Math.random() * 1.6 }));
        let t0 = 0, done = false;
        g.loop((dt, t) => {
            const { ctx, W, H } = g;
            if (!t0) t0 = t;
            const k = Math.min(1, (t - t0) / (DUR / 1000)), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
            const depth = Math.round(MAX * e);
            depthEl.textContent = depth.toLocaleString('en-US') + ' m';
            zoneEl.textContent = ZONES.filter(z => depth >= z[0]).pop()[1];
            const [r, gg, b] = col(e); g.dlg.style.background = `rgb(${r},${gg},${b})`;
            ctx.clearRect(0, 0, W, H);
            for (const s of snow) {                                   // marine snow falls upward as we sink
                s.y -= dt * (0.08 + 0.25 * (1 - Math.abs(0.5 - k) * 2)); if (s.y < 0) { s.y = 1; s.x = Math.random(); }
                ctx.fillStyle = `rgba(220,236,255,${0.25 + 0.5 * e})`; ctx.beginPath(); ctx.arc(s.x * W, s.y * H, s.r, 0, 6.283); ctx.fill();
            }
            for (const c of cast) {
                const p = (k - c.at) / 0.14; if (p < 0 || p > 1) continue;
                const y = H * (1.1 - p * 1.25), a = Math.sin(p * Math.PI);
                drawFriend(ctx, c.kind, W, y, a, t, e);
            }
            if (k >= 1 && !done) { done = true; finale(); }
        });
        async function finale() {
            zoneEl.textContent = 'CHALLENGER DEEP';
            await sleep(900);
            lineEl.textContent = '아홉 개의 보석이 가리킨 이름, MOBYDEEEP.\n여기가 가장 깊은 곳이에요.\n끝까지 내려와 줘서 고마워요.\n\n이제 오른쪽 아래에 다이버 배지가 생겼어요.';
            lineEl.classList.add('show');
            await sleep(2600);
            const url = card();
            const img = $('.cx-card', end); img.src = url; img.classList.add('show');
            $('.cx-save', end).href = url;
            await sleep(900); $('.cx-btns', end).classList.add('show');
            store.set(SOLVED_KEY, true); dispatchEvent(new CustomEvent('mdp:diver'));
        }
    }

    function drawFriend(ctx, kind, W, y, a, t, e) {
        ctx.save(); ctx.globalAlpha = a;
        const glow = e > .35;                                         // below the twilight everything glows
        const L = glow ? 'rgba(141,188,240,.9)' : 'rgba(11,29,58,.55)';
        ctx.fillStyle = L; ctx.strokeStyle = L; ctx.lineWidth = 2;
        if (glow) { ctx.shadowColor = 'rgba(141,188,240,.9)'; ctx.shadowBlur = 16; }
        const cx = W * 0.5;
        if (kind === 'whale') {
            ctx.translate(cx - W * 0.25 + Math.sin(t * .4) * 20, y); ctx.scale(W * .0016, W * .0016);
            ctx.beginPath(); ctx.ellipse(0, 0, 80, 26, 0, 0, 6.283); ctx.fill();
            ctx.beginPath(); ctx.moveTo(-70, 0); ctx.lineTo(-115, -24); ctx.lineTo(-105, 0); ctx.lineTo(-115, 24); ctx.closePath(); ctx.fill();
        } else if (kind === 'school') {
            for (let i = 0; i < 26; i++) { const x = cx + Math.cos(i * 2.4 + t) * 70 + Math.sin(i) * 40, yy = y + Math.sin(i * 1.7 + t * 1.3) * 30; ctx.beginPath(); ctx.ellipse(x, yy, 6, 2.4, 0, 0, 6.283); ctx.fill(); }
        } else if (kind === 'jelly') {
            const x = cx + W * .2; ctx.beginPath(); ctx.arc(x, y, 22, Math.PI, 0); ctx.fill();
            for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(x - 16 + i * 8, y); for (let k = 1; k < 6; k++) ctx.lineTo(x - 16 + i * 8 + Math.sin(t * 3 + i + k) * 3, y + k * 9); ctx.stroke(); }
        } else if (kind === 'squid') {
            const x = cx - W * .18; ctx.beginPath(); ctx.moveTo(x, y - 34); ctx.quadraticCurveTo(x + 16, y, x + 9, y + 14); ctx.lineTo(x - 9, y + 14); ctx.quadraticCurveTo(x - 16, y, x, y - 34); ctx.fill();
            for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(x - 7 + i * 2.8, y + 14); ctx.quadraticCurveTo(x - 10 + i * 4 + Math.sin(t * 4 + i) * 4, y + 30, x - 12 + i * 5, y + 44); ctx.stroke(); }
        } else if (kind === 'stars') {
            const pts = [[-60, 10], [-20, -20], [30, -14], [64, 14], [10, 30]];
            ctx.beginPath(); pts.forEach(([px, py], i) => i ? ctx.lineTo(cx + px, y + py) : ctx.moveTo(cx + px, y + py)); ctx.closePath(); ctx.lineWidth = 1.2; ctx.stroke();
            pts.forEach(([px, py]) => { ctx.beginPath(); ctx.arc(cx + px, y + py, 3, 0, 6.283); ctx.fill(); });
        } else if (kind === 'angler') {
            const x = cx + W * .16; ctx.fillStyle = 'rgba(255,240,200,.95)'; ctx.shadowColor = 'rgba(255,240,200,1)'; ctx.shadowBlur = 24;
            ctx.beginPath(); ctx.arc(x + Math.sin(t * 2) * 4, y, 5, 0, 6.283); ctx.fill();
            ctx.fillStyle = L; ctx.shadowBlur = 8; ctx.beginPath(); ctx.ellipse(x - 26, y + 24, 30, 20, 0, 0, 6.283); ctx.fill();
        } else if (kind === 'hourglass') {
            const x = cx - W * .2; ctx.beginPath(); ctx.moveTo(x - 16, y - 24); ctx.lineTo(x + 16, y - 24); ctx.lineTo(x, y); ctx.lineTo(x + 16, y + 24); ctx.lineTo(x - 16, y + 24); ctx.lineTo(x, y); ctx.closePath(); ctx.stroke();
        } else if (kind === 'pearl') {
            ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(255,255,255,1)'; ctx.shadowBlur = 30; ctx.beginPath(); ctx.arc(cx, y, 9, 0, 6.283); ctx.fill();
        }
        ctx.restore();
    }

    // the diver's card: a picture you can keep
    function card() {
        const W = 640, H = 400, c = document.createElement('canvas'); c.width = W; c.height = H;
        const x = c.getContext('2d');
        const gr = x.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#1f4f94'); gr.addColorStop(.55, '#0b1d3a'); gr.addColorStop(1, '#030a1a');
        x.fillStyle = gr; x.beginPath(); x.roundRect ? x.roundRect(0, 0, W, H, 36) : x.rect(0, 0, W, H); x.fill();
        for (let i = 0; i < 120; i++) { x.fillStyle = `rgba(220,236,255,${Math.random() * .5})`; x.beginPath(); x.arc(Math.random() * W, Math.random() * H, Math.random() * 1.6, 0, 6.283); x.fill(); }
        // the tail mark
        x.save(); x.translate(W - 120, 96); x.fillStyle = 'rgba(141,188,240,.9)';
        x.beginPath(); x.moveTo(0, 40); x.bezierCurveTo(-10, 10, -50, -10, -70, -4); x.bezierCurveTo(-46, 6, -24, 20, -10, 44); x.closePath(); x.fill();
        x.beginPath(); x.moveTo(6, 40); x.bezierCurveTo(16, 10, 56, -10, 76, -4); x.bezierCurveTo(52, 6, 30, 20, 16, 44); x.closePath(); x.fill();
        x.fillRect(4, 38, 8, 40); x.restore();
        const first = store.get(FIRST_KEY, Date.now()), no = String(Math.abs((first / 1000 | 0) * 2654435761 % 100000)).padStart(5, '0');
        const d = new Date(), date = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
        x.fillStyle = 'rgba(220,236,255,.75)'; x.font = '600 18px Montserrat, "Pretendard Variable", sans-serif'; x.fillText('MOBYDEEEP · DIVER\'S CARD', 44, 64);
        x.fillStyle = '#fff'; x.font = '700 54px Montserrat, "Pretendard Variable", sans-serif'; x.fillText('DEEP DIVER', 44, 150);
        x.fillStyle = 'rgba(220,236,255,.9)'; x.font = '600 22px Montserrat, sans-serif'; x.fillText(`No. ${no}`, 44, 190);
        x.font = '500 20px "Pretendard Variable", sans-serif'; x.fillText('10,994 m · CHALLENGER DEEP', 44, 252);
        x.fillText(`아홉 개의 보석을 모아 ${date}`, 44, 284);
        x.fillStyle = '#8dbcf0'; x.font = '700 26px Montserrat, sans-serif'; x.fillText('GO DEEEP.', 44, 350);
        return c.toDataURL('image/png');
    }

    window.MDPCodex = { card, deepest };
    (window.MDPGames ||= {}).codex = () => window.MDPGems?.open();
    if (K.q('deepest')) setTimeout(deepest, 900);
})();
