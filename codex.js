/* MOBYDEEEP secret — the sea's password (바다의 비밀번호).
 * Every hidden game you clear washes up a shell with one letter scratched into it:
 *   pearl · whale song · ink · stars · school · lamp · hourglass  →  seven letters.
 * Press and hold the name in the footer (MOBYDEEEP) to open the shell box, put the letters in order —
 * the deepest place — and the last secret opens: a dive to the very bottom and a diver's card to keep.
 * Previews: ?codex (all shells in hand) · ?deepest (the ending)
 */
(() => {
    const K = window.EggKit; if (!K) return;
    const { $, sleep, store, busy, buzz, reduce } = K;
    const ANSWER = 'DEEPEST';
    const GAMES = [
        { id: 'pearl', l: 'D', ko: '진주 굴리기', where: '물결 옆 물방울' },
        { id: 'whalesong', l: 'E', ko: '고래의 대답', where: '해변의 소라' },
        { id: 'ink', l: 'E', ko: '먹물 탈출', where: '스쳐 가는 그림자' },
        { id: 'stars', l: 'P', ko: '달빛 별자리', where: '밤하늘' },
        { id: 'school', l: 'E', ko: '물고기 떼', where: '흔들리는 카드' },
        { id: 'lamp', l: 'S', ko: '심해 탐사등', where: '심연의 눈' },
        { id: 'hourglass', l: 'T', ko: '모래시계 바다', where: '뒤집힌 세상' }
    ];
    const SOLVED_KEY = 'mobydeeep.codex.solved', FIRST_KEY = 'mobydeeep.codex.first';
    const found = () => (K.q('codex') || K.q('deepest')) ? GAMES.map(g => g.id) : store.get(K.CLEAR_KEY, []);

    document.head.insertAdjacentHTML('beforeend', `<style id="codex-style">
    .cx-wash {
        position: fixed; left: 50%; bottom: max(22px, env(safe-area-inset-bottom)); z-index: 330; display: flex; align-items: center; gap: 12px;
        padding: 10px 18px 10px 10px; border-radius: 20px; color: #fff; background: rgba(6,18,42,.82); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
        box-shadow: 0 16px 40px rgba(2,6,23,.4); width: max-content; transform: translate(-50%, 140%); opacity: 0; visibility: hidden; transition: transform .8s var(--ease), opacity .8s, visibility 0s .8s; pointer-events: none; max-width: 92vw;
    }
    .cx-wash.show { transform: translate(-50%, 0); opacity: 1; visibility: visible; transition: transform .8s var(--ease), opacity .8s, visibility 0s; }
    .cx-wash p { margin: 0; font-size: .86rem; line-height: 1.45; word-break: keep-all; }
    .cx-wash small { display: block; opacity: .7; font-size: .74rem; }
    .cx-shell { position: relative; flex: none; width: 48px; height: 44px; }
    .cx-shell svg { position: absolute; inset: 0; width: 100%; height: 100%; }
    .cx-shell b { position: absolute; left: 0; right: 0; top: 13px; text-align: center; font-family: var(--wide); font-weight: 600; font-size: 1.05rem; color: var(--navy); }
    .cx-box { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 22px; padding: 80px 16px 40px; z-index: 1; }
    .cx-box h2 { margin: 0; font-family: var(--wide); font-weight: 600; font-size: .7rem; letter-spacing: .4em; padding-left: .4em; opacity: .75; }
    .cx-box .cx-q { margin: -10px 0 0; font-family: "Noto Serif KR", "Batang", Georgia, serif; font-size: 1.02rem; color: #dce8ff; text-align: center; }
    .cx-slots, .cx-tray { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }
    .cx-slot {
        width: 42px; height: 52px; border-radius: 12px; border: 1px dashed rgba(220,236,255,.4); background: rgba(255,255,255,.04);
        font-family: var(--wide); font-weight: 600; font-size: 1.35rem; color: #fff; cursor: pointer; display: grid; place-items: center; padding: 0;
    }
    .cx-slot.filled { border-style: solid; border-color: rgba(141,188,240,.8); background: rgba(141,188,240,.16); }
    .cx-slots.shake { animation: cxShake .5s; }
    .cx-slots.right .cx-slot { border-color: #fff; background: rgba(255,255,255,.3); box-shadow: 0 0 24px rgba(141,188,240,.9); }
    @keyframes cxShake { 20%, 60% { transform: translateX(-10px); } 40%, 80% { transform: translateX(10px); } }
    .cx-tray .cx-shell { width: 58px; height: 54px; cursor: pointer; border: 0; padding: 0; background: none; transition: transform .25s, opacity .25s; }
    .cx-tray .cx-shell b { top: 17px; font-size: 1.2rem; }
    .cx-tray .cx-shell.used { opacity: .18; transform: scale(.85); pointer-events: none; }
    .cx-tray .cx-shell.missing { cursor: default; opacity: .5; }
    .cx-tray .cx-shell.missing b { color: rgba(11,29,58,.35); }
    .cx-list { margin: 0; padding: 0; list-style: none; display: grid; grid-template-columns: 1fr 1fr; gap: 4px 16px; font-size: .76rem; color: rgba(220,236,255,.75); }
    .cx-list li.got { color: #fff; }
    .cx-list li::before { content: "○ "; } .cx-list li.got::before { content: "● "; color: var(--sky); }
    .cx-end { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; z-index: 1; pointer-events: none; padding: 20px; }
    .cx-depth { font-family: var(--wide); font-weight: 600; font-size: clamp(2.4rem, 12vw, 4rem); letter-spacing: .04em; font-variant-numeric: tabular-nums; text-shadow: 0 0 30px rgba(141,188,240,.6); }
    .cx-zone { margin-top: 10px; font-family: var(--wide); font-size: .7rem; letter-spacing: .4em; padding-left: .4em; opacity: .75; }
    .cx-line { margin-top: 28px; font-family: "Noto Serif KR", "Batang", Georgia, serif; font-size: 1.05rem; line-height: 1.8; opacity: 0; white-space: pre-line; transition: opacity 1.4s; }
    .cx-line.show { opacity: 1; }
    .cx-card { pointer-events: auto; margin-top: 26px; width: min(80vw, 320px); border-radius: 18px; box-shadow: 0 24px 60px rgba(0,0,0,.6); opacity: 0; transform: translateY(16px); transition: opacity 1s, transform 1s var(--ease); }
    .cx-card.show { opacity: 1; transform: none; }
    .cx-btns { pointer-events: auto; display: flex; gap: 8px; margin-top: 18px; opacity: 0; transition: opacity 1s; }
    .cx-btns.show { opacity: 1; }
    </style>`);

    const shellSVG = (fill = '#f6e9f0') => `<svg viewBox="0 0 48 44" aria-hidden="true"><path d="M24 41 L4.5 20 C3 12 11 3.5 24 3.5 C37 3.5 45 12 43.5 20 Z" fill="${fill}" stroke="rgba(11,29,58,.25)" stroke-width="1"/>
        <path d="M24 41 L10 9 M24 41 L17 5.5 M24 41 L24 4 M24 41 L31 5.5 M24 41 L38 9" stroke="rgba(11,29,58,.12)" stroke-width="1" fill="none"/><path d="M18 41 h12 l-2 3 h-8 z" fill="${fill}" stroke="rgba(11,29,58,.25)" stroke-width="1"/></svg>`;

    // ---------- a shell washes up whenever a game is cleared ----------
    const wash = document.createElement('div'); wash.className = 'cx-wash'; wash.setAttribute('aria-live', 'polite');
    document.body.appendChild(wash);
    let washT = 0;
    addEventListener('mdp:egg', ({ detail }) => {
        const g = GAMES.find(x => x.id === detail.id); if (!g) return;
        if (!store.get(FIRST_KEY, 0)) store.set(FIRST_KEY, Date.now());
        const n = found().length;
        const sub = !detail.fresh ? '이미 주운 조개예요' : n >= GAMES.length ? '조개를 모두 모았어요 · 맨 아래 MOBYDEEEP을 길게 눌러 보세요' : n === 1 ? '맨 아래 MOBYDEEEP을 길게 누르면 모은 조개를 볼 수 있어요' : '';
        wash.innerHTML = `<span class="cx-shell">${shellSVG()}<b>${g.l}</b></span><p>조개에 글자가 새겨져 있어요 · ${n} / ${GAMES.length}${sub ? `<small>${sub}</small>` : ''}</p>`;
        setTimeout(() => wash.classList.add('show'), 1200);
        clearTimeout(washT); washT = setTimeout(() => wash.classList.remove('show'), 7200);
        buzz([20, 60, 20]);
    });

    // ---------- the box: hold the footer name ----------
    const brand = $('.foot-brand');
    if (brand) K.longPress(brand, 900, () => { if (!busy()) openBox(); });

    function openBox() {
        const have = found();
        const g = K.open({ label: '바다의 비밀번호', bg: 'radial-gradient(120% 80% at 50% 0%, #1f4f94 0%, #0b1d3a 45%, #030a1a 100%)' });
        g.hud('CODEX', '바다의 비밀번호', `${have.length} / ${GAMES.length}`);
        // shells in a shuffled order so the order has to be worked out
        const pieces = GAMES.map((x, i) => ({ ...x, i, got: have.includes(x.id) })).sort(() => Math.random() - 0.5);
        const box = g.el(`<div class="cx-box">
            <h2>THE SEA'S PASSWORD</h2>
            <p class="cx-q">가장 깊은 곳은 어디일까요</p>
            <div class="cx-slots">${ANSWER.split('').map((_, i) => `<button type="button" class="cx-slot" data-i="${i}" aria-label="${i + 1}번째 칸"></button>`).join('')}</div>
            <div class="cx-tray">${pieces.map((p, k) => `<button type="button" class="cx-shell${p.got ? '' : ' missing'}" data-k="${k}" aria-label="${p.got ? p.l + ' 조개' : '아직 못 찾은 조개'}">${shellSVG(p.got ? '#f6e9f0' : 'rgba(220,236,255,.35)')}<b>${p.got ? p.l : '?'}</b></button>`).join('')}</div>
            <ul class="cx-list">${GAMES.map(x => `<li class="${have.includes(x.id) ? 'got' : ''}">${have.includes(x.id) ? x.ko : x.where}</li>`).join('')}</ul>
        </div>`);
        const slots = [...box.querySelectorAll('.cx-slot')], shells = [...box.querySelectorAll('.cx-tray .cx-shell')];
        const put = new Array(ANSWER.length).fill(null);
        const render = () => {
            slots.forEach((s, i) => { const k = put[i]; s.textContent = k == null ? '' : pieces[k].l; s.classList.toggle('filled', k != null); });
            shells.forEach((s, k) => s.classList.toggle('used', put.includes(k)));
        };
        shells.forEach((s, k) => s.addEventListener('click', () => {
            if (!pieces[k].got || put.includes(k)) return;
            const i = put.indexOf(null); if (i < 0) return;
            put[i] = k; render(); buzz(8);
            if (!put.includes(null)) check();
        }));
        slots.forEach((s, i) => s.addEventListener('click', () => { put[i] = null; render(); }));
        async function check() {
            const word = put.map(k => pieces[k].l).join('');
            const wrap = $('.cx-slots', box);
            if (word === ANSWER) {
                wrap.classList.add('right'); buzz([40, 80, 40, 80, 160]);
                store.set(SOLVED_KEY, true);
                await sleep(1400); g.close(); await sleep(900); deepest();
            } else {
                wrap.classList.remove('shake'); void wrap.offsetWidth; wrap.classList.add('shake'); buzz(80);
                await sleep(700); put.fill(null); render();
            }
        }
        // ambient: slow bubbles
        const bub = Array.from({ length: 40 }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 3, s: 0.02 + Math.random() * 0.05 }));
        g.loop((dt, t) => {
            const { ctx, W, H } = g; ctx.clearRect(0, 0, W, H);
            for (const b of bub) {
                b.y -= b.s * dt; if (b.y < -0.05) { b.y = 1.05; b.x = Math.random(); }
                ctx.strokeStyle = 'rgba(220,236,255,.35)'; ctx.lineWidth = 1;
                ctx.beginPath(); ctx.arc(b.x * W + Math.sin(t + b.r * 3) * 6, b.y * H, b.r, 0, 6.283); ctx.stroke();
            }
        });
    }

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
            lineEl.textContent = '여기가 가장 깊은 곳이에요.\n끝까지 내려와 줘서 고마워요.\n\n이제 오른쪽 아래에 다이버 배지가 생겼어요.';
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
        x.fillText(`7개의 바다를 건너 ${date}`, 44, 284);
        x.fillStyle = '#8dbcf0'; x.font = '700 26px Montserrat, sans-serif'; x.fillText('GO DEEEP.', 44, 350);
        return c.toDataURL('image/png');
    }

    window.MDPCodex = { card, open: openBox };
    (window.MDPGames ||= {}).codex = () => openBox();
    if (K.q('codex')) setTimeout(openBox, 900);
    if (K.q('deepest')) setTimeout(deepest, 900);
})();
