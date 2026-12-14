/* MOBYDEEEP — DEEP DIVER perks.
 * Once you've solved the sea's password and received the DEEP DIVER card (codex.js), a small diver badge appears
 * in the corner. It opens the diver's kit:
 *   · 고래 친구     a little whale that swims around the page after your finger, and sings when you tap it
 *   · 물방울 손끝   bubbles rise wherever you touch or move
 *   · 심해 모드     the night sea, at any hour (reloads the page)
 *   · 숨은 게임     every hidden game, one tap away
 *   · 소나          which gems and shells are still out there, with a hint for each
 *   · 내 카드       the DEEP DIVER card again
 * Preview: ?diver
 */
(() => {
    const K = window.EggKit; if (!K) return;
    const { store, buzz, reduce, $ } = K;
    const SOLVED_KEY = 'mobydeeep.codex.solved', OPT_KEY = 'mobydeeep.diver.opts';
    const unlocked = () => store.get(SOLVED_KEY, false) || K.q('diver');
    let opts = store.get(OPT_KEY, { buddy: true, bubbles: false });

    document.head.insertAdjacentHTML('beforeend', `<style id="diver-style">
    .dv-badge {
        position: fixed; right: 16px; bottom: max(16px, env(safe-area-inset-bottom)); z-index: 150; width: 48px; height: 48px; border-radius: 50%; padding: 0; cursor: pointer;
        border: 1px solid rgba(141,188,240,.7); background: radial-gradient(circle at 35% 30%, #4f8fdc, #0b1d3a 75%); box-shadow: 0 8px 24px rgba(11,29,58,.35), 0 0 0 4px rgba(141,188,240,.15);
        display: grid; place-items: center; transition: transform .3s var(--ease);
    }
    .dv-badge:hover { transform: translateY(-2px) scale(1.04); }
    .dv-badge svg { width: 26px; height: 26px; }
    .dv-badge.new::after { content: ""; position: absolute; top: 2px; right: 2px; width: 10px; height: 10px; border-radius: 50%; background: #ff8fc8; box-shadow: 0 0 8px #ff8fc8; }
    .dv-panel {
        position: fixed; right: 12px; bottom: calc(max(16px, env(safe-area-inset-bottom)) + 60px); z-index: 151; user-select: none; -webkit-user-select: none; width: min(calc(100vw - 24px), 360px); max-height: 70vh; overflow: auto;
        padding: 18px 16px 14px; border-radius: 22px; color: #eef4ff; background: rgba(6,18,42,.94); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
        border: 1px solid rgba(141,188,240,.35); box-shadow: 0 24px 60px rgba(2,6,23,.5); opacity: 0; transform: translateY(10px); transition: opacity .3s, transform .3s var(--ease); pointer-events: none;
    }
    .dv-panel.show { opacity: 1; transform: none; pointer-events: auto; }
    .dv-panel h3 { margin: 0 0 2px; font-family: var(--wide); font-size: .68rem; letter-spacing: .35em; opacity: .75; font-weight: 600; }
    .dv-panel .dv-title { margin: 0 0 12px; font-size: 1.05rem; font-weight: 800; }
    .dv-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 2px; border-top: 1px solid rgba(220,236,255,.1); font-size: .9rem; }
    .dv-row small { display: block; font-size: .74rem; opacity: .6; margin-top: 2px; }
    .dv-sw { position: relative; flex: none; width: 46px; height: 26px; border-radius: 13px; border: 0; padding: 0; cursor: pointer; background: rgba(220,236,255,.2); transition: background .25s; }
    .dv-sw::after { content: ""; position: absolute; left: 3px; top: 3px; width: 20px; height: 20px; border-radius: 50%; background: #fff; transition: transform .25s var(--ease); }
    .dv-sw[aria-checked="true"] { background: #4f8fdc; } .dv-sw[aria-checked="true"]::after { transform: translateX(20px); }
    .dv-games { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; padding: 8px 0 4px; }
    .dv-games button { padding: 9px 4px; border-radius: 12px; border: 1px solid rgba(141,188,240,.35); background: rgba(255,255,255,.05); color: #eef4ff; font-size: .74rem; cursor: pointer; line-height: 1.3; }
    .dv-games button b { display: block; font-size: 1.15rem; }
    .dv-sonar { margin: 6px 0 0; padding: 0; list-style: none; font-size: .78rem; line-height: 1.5; }
    .dv-sonar li { display: flex; gap: 8px; padding: 3px 0; opacity: .85; } .dv-sonar li.got { opacity: .4; text-decoration: line-through; }
    .dv-sonar li i { flex: none; width: 22px; font-style: normal; font-family: var(--wide); font-weight: 600; color: #8dbcf0; }
    .dv-card { width: 100%; border-radius: 14px; margin-top: 8px; }
    .dv-buddy { position: fixed; left: 0; top: 0; z-index: 140; width: 64px; height: 40px; margin: -20px 0 0 -32px; cursor: pointer; pointer-events: auto; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
    .dv-buddy svg { width: 100%; height: 100%; overflow: visible; filter: drop-shadow(0 4px 8px rgba(11,29,58,.25)); }
    .is-night .dv-buddy svg { filter: drop-shadow(0 0 8px rgba(141,188,240,.7)); }
    .dv-bub { position: fixed; z-index: 139; pointer-events: none; border-radius: 50%; border: 1px solid rgba(141,188,240,.8); background: radial-gradient(circle at 30% 30%, rgba(255,255,255,.8), rgba(141,188,240,.15) 60%, transparent 70%); }
    </style>`);

    // register every game so the kit can open them (each game file also adds itself to window.MDPGames)
    const GAMES = [
        ['dive', '🐋', '잠수'], ['pearl', '🫧', '진주 굴리기'], ['whalesong', '🐚', '고래의 대답'], ['ink', '🦑', '먹물 탈출'], ['stars', '🌙', '별자리'],
        ['school', '🐠', '물고기 떼'], ['lamp', '🔦', '탐사등'], ['hourglass', '⏳', '모래시계'], ['codex', '🗝️', '비밀번호']
    ];
    const GEM_HINTS = { M: '메뉴의 로고를 길게 눌러 보세요', O: '맨 위에서 세 번 연달아 당겨 보세요', B: '맨 아래, 더 아래 어둠 속', Y: '새벽 3시 33분의 꿈', D: '잠수 게임에서 1,000 m까지', E1: 'QR 코드 근처의 반짝임', E2: 'LIFE 옆의 반짝임', E3: '테이프를 되감아 보세요', P: '진주 굴리기 10단계' };
    const SHELLS = [['pearl', 'D', '진주 굴리기 20단계'], ['whalesong', 'E', '고래의 대답 20단계'], ['ink', 'E', '먹물 탈출'], ['stars', 'P', '달빛 별자리'], ['school', 'E', '물고기 떼 20단계'], ['lamp', 'S', '심해 탐사등'], ['hourglass', 'T', '모래시계 바다 20단계']];

    let badge = null, panel = null;
    function mount() {
        if (badge || !unlocked()) return;
        badge = document.createElement('button'); badge.type = 'button'; badge.className = 'dv-badge'; badge.setAttribute('aria-label', '다이버 특전');
        badge.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="15" r="10" fill="none" stroke="#dce8ff" stroke-width="2"/><rect x="10" y="11" width="12" height="8" rx="3" fill="#8dbcf0"/><path d="M16 25v4M11 29h10" stroke="#dce8ff" stroke-width="2" stroke-linecap="round"/><circle cx="24" cy="6" r="1.6" fill="#dce8ff"/><circle cx="27" cy="3" r="1" fill="#dce8ff"/></svg>`;
        if (!store.get('mobydeeep.diver.seen', false)) badge.classList.add('new');
        document.body.appendChild(badge);
        panel = document.createElement('div'); panel.className = 'dv-panel'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', '다이버 특전');
        document.body.appendChild(panel);
        badge.addEventListener('click', (e) => { e.stopPropagation(); panel.classList.contains('show') ? hide() : show(); });
        document.addEventListener('click', (e) => { if (panel.classList.contains('show') && !panel.contains(e.target) && e.target !== badge) hide(); });
        if (opts.buddy) buddyOn();
        if (opts.bubbles) bubblesOn();
    }
    function hide() { panel.classList.remove('show'); }
    function show() {
        store.set('mobydeeep.diver.seen', true); badge.classList.remove('new');
        const gems = window.MDPGems, gotG = gems ? gems.list() : [], shells = store.get(K.CLEAR_KEY, []);
        const night = store.get('mobydeeep.diver.night', false);
        panel.innerHTML = `<h3>DEEP DIVER</h3><p class="dv-title">다이버 특전</p>
            <div class="dv-row"><span>🐋 고래 친구<small>손끝을 따라 헤엄치고, 누르면 노래해요</small></span><button type="button" class="dv-sw" role="switch" data-k="buddy" aria-checked="${!!opts.buddy}"></button></div>
            <div class="dv-row"><span>🫧 물방울 손끝<small>닿는 곳마다 물방울이 올라와요</small></span><button type="button" class="dv-sw" role="switch" data-k="bubbles" aria-checked="${!!opts.bubbles}"></button></div>
            <div class="dv-row"><span>🌊 심해 모드<small>언제든 밤바다로 (페이지를 다시 열어요)</small></span><button type="button" class="dv-sw" role="switch" data-k="night" aria-checked="${night}"></button></div>
            <div class="dv-row" style="display:block"><span>🎮 숨은 게임 바로가기</span><div class="dv-games">${GAMES.filter(([id]) => window.MDPGames?.[id]).map(([id, ic, ko]) => `<button type="button" data-g="${id}"><b>${ic}</b>${ko}</button>`).join('')}</div></div>
            <div class="dv-row" style="display:block"><span>📡 소나 <small>아직 찾지 못한 것들</small></span>
                <ul class="dv-sonar">${(gems ? gems.all : []).map(id => `<li class="${gotG.includes(id) ? 'got' : ''}"><i>${id[0]}</i>보석 · ${GEM_HINTS[id]}</li>`).join('')}
                ${SHELLS.map(([id, l, ko]) => `<li class="${shells.includes(id) ? 'got' : ''}"><i>${l}</i>조개 · ${ko}</li>`).join('')}</ul></div>
            <div class="dv-row" style="display:block"><span>🪪 내 카드</span>${window.MDPCodex?.card ? `<img class="dv-card" alt="DEEP DIVER 카드" src="${window.MDPCodex.card()}">` : ''}</div>`;
        panel.querySelectorAll('.dv-sw').forEach(sw => sw.addEventListener('click', () => {
            const k = sw.dataset.k, on = sw.getAttribute('aria-checked') !== 'true';
            sw.setAttribute('aria-checked', on);
            if (k === 'night') { store.set('mobydeeep.diver.night', on); setTimeout(() => location.reload(), 350); return; }
            opts[k] = on; store.set(OPT_KEY, opts);
            if (k === 'buddy') on ? buddyOn() : buddyOff();
            if (k === 'bubbles') on ? bubblesOn() : bubblesOff();
        }));
        panel.querySelectorAll('[data-g]').forEach(b => b.addEventListener('click', () => { hide(); const f = window.MDPGames?.[b.dataset.g]; f && f(innerWidth / 2, innerHeight / 2); }));
        panel.classList.add('show');
    }

    // ---------- the whale buddy ----------
    let buddy = null, braf = 0, aim = null, bx = 0, by = 0, bvx = 0, bvy = 0, flipT = 0;
    function buddyOn() {
        if (buddy) return;
        buddy = document.createElement('div'); buddy.className = 'dv-buddy'; buddy.setAttribute('role', 'button'); buddy.setAttribute('aria-label', '고래 친구');
        buddy.innerHTML = `<svg viewBox="-34 -22 68 44" aria-hidden="true"><defs><linearGradient id="dvG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8dbcf0"/><stop offset=".55" stop-color="#4f8fdc"/><stop offset="1" stop-color="#1f4f94"/></linearGradient></defs>
            <g class="dv-b"><path d="M28 2 C28 -10 14 -15 0 -12 C-12 -10 -20 -4 -24 0 L-32 -9 L-30 1 L-33 10 L-23 4 C-16 10 -4 13 8 12 C20 11 28 9 28 2 Z" fill="url(#dvG)"/>
            <path d="M-2 10 C2 14 8 15 12 12" fill="#dce8ff" opacity=".7"/><circle cx="17" cy="-1" r="2" fill="#0b1d3a"/><circle cx="17.6" cy="-1.6" r=".6" fill="#fff"/></g></svg>`;
        document.body.appendChild(buddy);
        bx = innerWidth * .8; by = innerHeight * .7;
        buddy.addEventListener('click', (e) => { e.stopPropagation(); flipT = 1; buzz(15); sing(); puff(bx + 20, by - 10, 6); });
        const tick = () => {
            const t = performance.now() / 1000, W = innerWidth, H = innerHeight;
            const [tx, ty] = aim && performance.now() - aim[2] < 4000 ? [aim[0] - 50, aim[1] - 40] : [W * (.5 + .38 * Math.sin(t * .11)), H * (.55 + .3 * Math.sin(t * .17 + 1))];
            bvx += ((tx - bx) * 1.2 - bvx) * .03; bvy += ((ty - by) * 1.2 - bvy) * .03;
            bx += bvx / 60; by += bvy / 60;
            const face = bvx >= 0 ? 1 : -1, tilt = Math.max(-.4, Math.min(.4, bvy / 300));
            flipT = Math.max(0, flipT - 1 / 50);
            const spin = flipT ? (1 - flipT) * 360 : 0;
            buddy.style.transform = `translate(${bx}px, ${by + Math.sin(t * 2) * 4}px) scaleX(${face}) rotate(${(tilt * 57) + spin}deg)`;
            if (Math.random() < .01) puff(bx + face * 24, by - 6, 2);
            braf = requestAnimationFrame(tick);
        };
        braf = requestAnimationFrame(tick);
    }
    function buddyOff() { cancelAnimationFrame(braf); buddy?.remove(); buddy = null; }
    addEventListener('pointermove', (e) => { if (buddy) aim = [e.clientX, e.clientY, performance.now()]; }, { passive: true });
    addEventListener('pointerdown', (e) => { if (buddy) aim = [e.clientX, e.clientY, performance.now()]; }, { passive: true });
    let ac = null;
    function sing() {
        try {
            const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
            ac = ac || new AC(); if (ac.state === 'suspended') ac.resume();
            const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
            o.type = 'sine'; o.frequency.setValueAtTime(320, t); o.frequency.exponentialRampToValueAtTime(520, t + .35); o.frequency.exponentialRampToValueAtTime(300, t + .9);
            g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.18, t + .1); g.gain.exponentialRampToValueAtTime(.0001, t + 1);
            o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 1.05);
        } catch { }
    }

    // ---------- bubbles from your fingertip ----------
    let bubOn = false, lastBub = 0;
    function puff(x, y, n) {
        if (reduce) return;
        for (let i = 0; i < n; i++) {
            const b = document.createElement('span'); b.className = 'dv-bub'; const r = 4 + Math.random() * 8;
            b.style.width = b.style.height = r + 'px'; b.style.left = (x + (Math.random() - .5) * 16) + 'px'; b.style.top = y + 'px';
            document.body.appendChild(b);
            const rise = 60 + Math.random() * 90, sway = (Math.random() - .5) * 40;
            const an = b.animate?.([{ transform: 'translate(-50%,-50%)', opacity: .9 }, { transform: `translate(calc(-50% + ${sway}px), calc(-50% - ${rise}px))`, opacity: 0 }], { duration: 1400 + Math.random() * 800, easing: 'cubic-bezier(.3,.6,.4,1)' });
            if (an) an.onfinish = () => b.remove(); else setTimeout(() => b.remove(), 50);
        }
    }
    const onMove = (e) => { if (!bubOn || document.querySelector('dialog.egg')) return; const now = performance.now(); if (now - lastBub < 70) return; lastBub = now; puff(e.clientX, e.clientY, 1); };
    const onDown = (e) => { if (!bubOn || document.querySelector('dialog.egg')) return; puff(e.clientX, e.clientY, 4); };
    function bubblesOn() { bubOn = true; }
    function bubblesOff() { bubOn = false; }
    addEventListener('pointermove', onMove, { passive: true });
    addEventListener('pointerdown', onDown, { passive: true });

    // appear right after the password is solved, or on any later visit
    mount();
    addEventListener('mdp:diver', () => { mount(); badge?.animate?.([{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(1.2)', opacity: 1 }, { transform: 'scale(1)' }], { duration: 900, easing: 'cubic-bezier(.2,.8,.2,1)' }); });
})();
