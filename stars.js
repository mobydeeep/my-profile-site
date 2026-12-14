/* MOBYDEEEP secret game — STARS (달빛 별자리).
 * Secret entry: only on the night sea (00:00–04:00, or ?night). Five stars a little brighter than the rest
 *   hang over the hero — press and hold one of them.   Preview: ?stars
 * Game: join the stars into sea creatures in ONE stroke — don't lift your finger, don't draw a line twice,
 *   don't draw a line that isn't there. Starfish, fish, jellyfish, turtle and, last, the whale.
 */
(() => {
    const K = window.EggKit; if (!K) return;
    const { clamp, buzz, busy, reduce, store } = K;

    document.head.insertAdjacentHTML('beforeend', `<style id="stars-style">
    .sky-key { position: absolute; z-index: 2; width: 30px; height: 30px; margin: -15px 0 0 -15px; padding: 0; border: 0; background: none; cursor: pointer;
        display: none; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
    .is-night .sky-key { display: block; }
    .sky-key i { position: absolute; left: 50%; top: 50%; width: 4px; height: 4px; margin: -2px 0 0 -2px; border-radius: 50%; background: #fff;
        box-shadow: 0 0 6px 2px rgba(220,236,255,.9), 0 0 14px 4px rgba(141,188,240,.45); animation: skyTw 3.2s ease-in-out infinite; }
    .sky-key:nth-of-type(2n) i { animation-delay: -1.1s; } .sky-key:nth-of-type(3n) i { animation-delay: -2.2s; }
    .sky-key.hold i { animation: none; transform: scale(2.6); transition: transform .7s; }
    @keyframes skyTw { 50% { opacity: .55; transform: scale(.75); } }
    </style>`);

    // ---------- five brighter stars (a little "W", like Cassiopeia) ----------
    const hero = document.getElementById('hero');
    if (hero) {
        [[10, 15], [24, 26], [39, 13], [62, 22], [80, 10]].forEach(([x, y]) => {
            const b = document.createElement('button'); b.type = 'button'; b.className = 'sky-key'; b.setAttribute('aria-label', '밝은 별');
            b.style.left = x + '%'; b.style.top = y + '%'; b.innerHTML = '<i></i>';
            hero.appendChild(b);
            b.addEventListener('pointerdown', () => b.classList.add('hold'));
            ['pointerup', 'pointerleave', 'pointercancel'].forEach(k => b.addEventListener(k, () => b.classList.remove('hold')));
            K.longPress(b, 750, () => { b.classList.remove('hold'); if (busy()) return; buzz([20, 40, 20]); const r = b.getBoundingClientRect(); game(r.left + r.width / 2, r.top + r.height / 2); });
        });
    }

    // ---------- the constellations (points 0..1, edges as index pairs; every one has a one-stroke path) ----------
    const FIGS = [
        { en: 'STARFISH', ko: '불가사리', pts: [[.5, .08], [.93, .4], [.77, .92], [.23, .92], [.07, .4]],
          e: [[0, 2], [2, 4], [4, 1], [1, 3], [3, 0]] },
        { en: 'FISH', ko: '물고기', pts: [[.1, .3], [.1, .7], [.32, .5], [.58, .26], [.92, .5], [.58, .74]],
          e: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 5], [5, 2]] },
        { en: 'JELLYFISH', ko: '해파리', pts: [[.16, .5], [.3, .2], [.7, .2], [.84, .5], [.62, .5], [.38, .5], [.5, .92]],
          e: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [5, 6], [6, 4]] },
        { en: 'SEA TURTLE', ko: '바다거북', pts: [[.38, .3], [.62, .3], [.74, .5], [.62, .7], [.38, .7], [.26, .5], [.5, .08], [.92, .32], [.88, .76], [.5, .94], [.12, .76], [.08, .32]],
          e: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [0, 6], [6, 1], [1, 7], [7, 2], [2, 8], [8, 3], [3, 9], [9, 4], [4, 10], [10, 5], [5, 11], [11, 0]] },
        { en: 'WHALE', ko: '고래', pts: [[.94, .52], [.66, .34], [.38, .36], [.2, .48], [.38, .64], [.68, .68], [.04, .3], [.06, .66], [.66, .08], [.78, .14], [.5, .86]],
          e: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [3, 6], [6, 7], [7, 3], [1, 8], [8, 9], [9, 1], [4, 10], [10, 5]] }
    ];

    function game(ox, oy) {
        if (document.querySelector('dialog.egg')) return;
        const g = K.open({ label: '달빛 별자리 미니게임', bg: 'linear-gradient(180deg, #020817 0%, #06122a 55%, #0b1d3a 100%)', ox, oy });
        g.hud('STARS', '달빛 별자리', '');
        let lvl = 0, state = 'intro', drawn = new Set(), path = [], cur = -1, finger = null, fail = 0, reveal = 0, shakeT = 0;
        const bgStars = Array.from({ length: 160 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.3 + .2, p: Math.random() * 6.3 }));
        const key = (a, b) => a < b ? `${a}-${b}` : `${b}-${a}`;
        const F = () => FIGS[lvl];
        function box() {                                                    // the square the figure lives in
            const { W, H } = g, s = Math.min(W * 0.86, H * 0.56);
            return { x: (W - s) / 2, y: H * 0.5 - s / 2 + 10, s };
        }
        const P = (i) => { const b = box(), [px, py] = F().pts[i]; return [b.x + px * b.s, b.y + py * b.s]; };
        const SNAP = () => Math.max(22, box().s * 0.07);
        function starAt(x, y) {
            let best = -1, bd = SNAP();
            F().pts.forEach((_, i) => { const [px, py] = P(i), d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; best = i; } });
            return best;
        }
        function reset(msg) {
            drawn.clear(); path = []; cur = -1; finger = null;
            if (msg) { fail = 1; shakeT = .5; buzz(60); g.toast('ONE STROKE', msg); }
        }
        function load(i) { lvl = i; reset(); reveal = 0; state = 'play'; g.hud(null, null, `${i + 1} / ${FIGS.length}`); g.toast(F().en, F().ko); }

        g.dlg.addEventListener('pointerdown', (e) => {
            if (state !== 'play' || e.target.closest('button, .eg-panel')) return;
            const s = starAt(e.clientX, e.clientY);
            if (s < 0) return;
            reset(); cur = s; path = [s]; finger = [e.clientX, e.clientY]; buzz(8);
        });
        g.dlg.addEventListener('pointermove', (e) => {
            if (state !== 'play' || cur < 0) return;
            finger = [e.clientX, e.clientY];
            const s = starAt(e.clientX, e.clientY);
            if (s < 0 || s === cur) return;
            const k = key(cur, s);
            if (!F().e.some(([a, b]) => key(a, b) === k)) return reset('그 별들 사이엔 선이 없어요');
            if (drawn.has(k)) return reset('같은 선은 두 번 그을 수 없어요');
            drawn.add(k); cur = s; path.push(s); buzz(10);
            if (drawn.size === F().e.length) done();
        });
        const lift = () => { if (state === 'play' && cur >= 0 && drawn.size < F().e.length) reset(drawn.size ? '손을 떼면 처음부터예요' : ''); };
        g.dlg.addEventListener('pointerup', lift); g.dlg.addEventListener('pointercancel', lift);

        async function done() {
            state = 'reveal'; cur = -1; finger = null; buzz([30, 50, 30]);
            await K.sleep(2600);
            if (g.closed) return;
            if (lvl + 1 < FIGS.length) load(lvl + 1);
            else finish();
        }
        function finish() {
            state = 'end'; K.award('stars');
            const p = g.panel(`<p class="eg-kicker">CONSTELLATIONS</p><p class="eg-title">밤바다가 완성됐어요</p>
                <p class="eg-text">불가사리, 물고기, 해파리, 바다거북,<br>그리고 고래까지 — 다섯 별자리를 모두 이었어요.</p>
                <p class="eg-hint">별빛이 비친 물 위로 보석 <b>Y</b>가 떠올랐어요.<br><small style="opacity:.7">게임을 닫으면 보석함으로 날아가요.</small></p>
                <div class="eg-actions"><button type="button" class="btn btn-ghost eg-quit">수면으로</button><button type="button" class="btn btn-primary eg-again">처음부터</button></div>`);
            p.querySelector('.eg-quit').addEventListener('click', () => g.close());
            p.querySelector('.eg-again').addEventListener('click', () => { g.clearPanels(); load(0); });
        }

        g.loop((dt, t) => {
            const { ctx, W, H } = g;
            ctx.clearRect(0, 0, W, H);
            for (const s of bgStars) { ctx.fillStyle = `rgba(230,240,255,${0.25 + 0.5 * (0.5 + 0.5 * Math.sin(t * 1.4 + s.p))})`; ctx.beginPath(); ctx.arc(s.x * W, s.y * H, s.r, 0, 6.283); ctx.fill(); }
            // moon
            const mx = W * .84, my = H * .12; const mg = ctx.createRadialGradient(mx, my, 0, mx, my, 60); mg.addColorStop(0, 'rgba(255,250,235,.9)'); mg.addColorStop(.25, 'rgba(255,250,235,.5)'); mg.addColorStop(1, 'rgba(255,250,235,0)');
            ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, 60, 0, 6.283); ctx.fill();
            if (state === 'intro') return;
            const fig = F();
            let sx = 0; if (shakeT > 0) { shakeT -= dt; sx = Math.sin(shakeT * 60) * 6 * shakeT; }
            ctx.save(); ctx.translate(sx, 0);
            if (state === 'reveal' || state === 'end') reveal = Math.min(1, reveal + dt * .7);
            // the creature shows through when it's done
            if (reveal > 0) {
                ctx.save(); ctx.globalAlpha = reveal * .25; ctx.fillStyle = '#8dbcf0';
                ctx.beginPath(); fig.e.forEach(([a, b]) => { const [x1, y1] = P(a), [x2, y2] = P(b); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); });
                ctx.lineWidth = 16; ctx.strokeStyle = 'rgba(141,188,240,.25)'; ctx.stroke(); ctx.restore();
            }
            // every line of the figure shows faintly; the ones you've drawn glow
            ctx.lineCap = 'round';
            ctx.strokeStyle = 'rgba(141,188,240,.22)'; ctx.lineWidth = 1.4; ctx.setLineDash([2, 6]);
            ctx.beginPath(); fig.e.forEach(([a, b]) => { if (drawn.has(key(a, b))) return; const [x1, y1] = P(a), [x2, y2] = P(b); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); }); ctx.stroke(); ctx.setLineDash([]);
            fig.e.forEach(([a, b]) => {
                if (!drawn.has(key(a, b)) && state === 'play') return;
                const [x1, y1] = P(a), [x2, y2] = P(b);
                ctx.strokeStyle = 'rgba(141,188,240,.35)'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
                ctx.strokeStyle = 'rgba(235,244,255,.95)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
            });
            if (cur >= 0 && finger) {
                const [x1, y1] = P(cur);
                ctx.setLineDash([4, 6]); ctx.strokeStyle = 'rgba(220,236,255,.6)'; ctx.lineWidth = 1.6;
                ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(finger[0], finger[1]); ctx.stroke(); ctx.setLineDash([]);
            }
            fig.pts.forEach((_, i) => {
                const [x, y] = P(i), on = path.includes(i), r = on ? 5 : 3.6;
                const gl = ctx.createRadialGradient(x, y, 0, x, y, r * 5); gl.addColorStop(0, on ? 'rgba(255,255,255,.95)' : 'rgba(220,236,255,.8)'); gl.addColorStop(1, 'rgba(141,188,240,0)');
                ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y, r * 5, 0, 6.283); ctx.fill();
                ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, r * (0.85 + 0.15 * Math.sin(t * 3 + i)), 0, 6.283); ctx.fill();
            });
            if (state === 'reveal' || (state === 'end' && reveal > 0)) {
                ctx.fillStyle = `rgba(235,244,255,${reveal})`; ctx.textAlign = 'center';
                ctx.font = '600 13px Montserrat, sans-serif'; ctx.fillText(fig.en.split('').join(' '), W / 2, box().y + box().s + 42);
                ctx.font = '500 16px "Noto Serif KR", serif'; ctx.fillText(fig.ko, W / 2, box().y + box().s + 66);
            }
            ctx.restore();
            // progress under the figure while drawing
            if (state === 'play') { ctx.fillStyle = 'rgba(220,236,255,.6)'; ctx.textAlign = 'center'; ctx.font = '500 12px "Pretendard Variable", sans-serif'; ctx.fillText(`선 ${drawn.size} / ${fig.e.length}`, W / 2, box().y + box().s + 44); }
        });

        const p = g.panel(`<p class="eg-kicker">STARS</p><p class="eg-title">달빛 별자리</p>
            <p class="eg-text">별을 이어 바다 생물 별자리를 그려 주세요.<br><b>한붓그리기</b>예요 — 손을 떼지 말고,<br>같은 선을 두 번 지나지 말고, 없는 선은 긋지 않기.</p>
            <p class="eg-small">어느 별에서 시작하느냐가 열쇠예요.</p>
            <div class="eg-actions"><button type="button" class="btn btn-primary eg-go">시작</button></div>`);
        p.querySelector('.eg-go').addEventListener('click', () => { g.clearPanels(); load(0); });
    }

    if (K.q('stars')) setTimeout(() => game(), 900);
    (window.MDPGames ||= {}).stars = (x, y) => game(x, y);
})();
