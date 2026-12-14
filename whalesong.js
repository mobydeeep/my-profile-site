/* MOBYDEEEP secret game — WHALE SONG (고래의 대답).
 * Secret entry: a small conch lies on the shore at the bottom of the hero.
 *   Tap it (iPhone asks for motion access) — it wakes with a soft glow and the sound of the sea.
 *   Then hold the phone to your ear like a shell: the sea swells, a whale calls from far away,
 *   and when you bring the phone back down the game is open.
 *   No tilt sensor (desktop, or access denied): press and hold the conch instead.   Preview: ?song
 * Game: the whale sings a growing phrase of four notes; hum it back (mic) or tap the notes.
 *   Notes are tuned to the first comfortable "oo~" you hum. 20 stages: longer, faster, backwards, in the dark —
 *   finish the 20th and someone answers.
 *   The voice is analysed on the device only — nothing is recorded or sent anywhere.
 */
(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const BEST_KEY = 'mobydeeep.song.best', DONE_KEY = 'mobydeeep.song.answered';
    const store = {
        get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
        set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } }
    };
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const $ = (s, r = document) => r.querySelector(s);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const busy = () => !!document.querySelector('dialog[open], .vhs, .finale, .dream.show') ||
        !($('#deep')?.hidden ?? true) || document.body.classList.contains('mirroring');
    const buzz = (p) => { try { navigator.vibrate?.(p); } catch { } };

    // =====================================================================
    // Styles
    // =====================================================================
    document.head.insertAdjacentHTML('beforeend', `<style id="song-style">
    .song-conch {
        position: absolute; left: 47%; bottom: clamp(34px, 6vh, 64px); z-index: 2; width: 38px; height: 38px; padding: 4px;
        border: 0; background: transparent; cursor: pointer; -webkit-tap-highlight-color: transparent; touch-action: manipulation;
        opacity: .7; filter: drop-shadow(0 0 .8px rgba(255,255,255,.9)); transition: opacity .8s, filter .8s, transform .8s var(--ease);
    }
    .is-night .song-conch { opacity: .75; filter: drop-shadow(0 0 1px rgba(220,236,255,.9)) drop-shadow(0 0 10px rgba(141,188,240,.5)); }
    .song-conch svg { width: 100%; height: 100%; display: block; overflow: visible; }
    .song-conch:hover { opacity: .85; }
    .song-conch.awake { opacity: 1; filter: drop-shadow(0 0 6px rgba(220,236,255,.95)) drop-shadow(0 0 22px rgba(141,188,240,.8)); animation: conchBreath 2.4s ease-in-out infinite; }
    .song-conch.listening { transform: scale(1.18) rotate(-12deg); }
    @keyframes conchBreath { 50% { filter: drop-shadow(0 0 3px rgba(220,236,255,.7)) drop-shadow(0 0 10px rgba(141,188,240,.5)); } }
    .song-hint {
        position: absolute; left: calc(47% + 19px); bottom: calc(clamp(34px, 6vh, 64px) + 46px); z-index: 2; transform: translate(-50%, 6px);
        padding: 6px 12px; border-radius: 12px; white-space: nowrap; pointer-events: none;
        font-family: "Noto Serif KR", "Batang", Georgia, serif; font-size: .8rem; color: #eef4ff; background: rgba(6,18,42,.55);
        backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); opacity: 0; transition: opacity .8s, transform .8s var(--ease);
    }
    .song-hint.show { opacity: 1; transform: translate(-50%, 0); }

    dialog.ws {
        position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: 0; border: 0;
        z-index: 320; overflow: hidden; background: #030a1a; color: #fff; touch-action: none; user-select: none; -webkit-user-select: none;
        opacity: 0; transition: opacity 1.2s var(--ease);
    }
    dialog.ws.show { opacity: 1; }
    dialog.ws canvas { position: absolute; inset: 0; display: block; }
    .ws-hud { position: absolute; top: max(16px, env(safe-area-inset-top)); left: 20px; right: 76px; pointer-events: none; font-family: var(--wide); }
    .ws-round b { font-size: 1.5rem; font-weight: 600; letter-spacing: .06em; line-height: 1; }
    .ws-round span { display: block; margin-top: 6px; font-size: .62rem; letter-spacing: .3em; opacity: .7; }
    .ws-lives { display: flex; gap: 6px; margin-top: 10px; }
    .ws-lives i { width: 8px; height: 8px; border-radius: 50%; background: #dce8ff; box-shadow: 0 0 8px rgba(141,188,240,.9); transition: opacity .4s, transform .4s; }
    .ws-lives i.off { opacity: .15; transform: scale(.7); box-shadow: none; }
    .ws-x {
        position: absolute; top: max(12px, env(safe-area-inset-top)); right: 16px; width: 44px; height: 44px; border-radius: 14px;
        font-size: 1.5rem; line-height: 1; color: #fff; background: rgba(255,255,255,.08); border: 1px solid rgba(255,255,255,.55); cursor: pointer;
    }
    .ws-status {
        position: absolute; left: 0; right: 0; bottom: max(34px, calc(env(safe-area-inset-bottom) + 20px)); text-align: center; pointer-events: none;
        font-family: "Noto Serif KR", "Batang", Georgia, serif; font-size: 1rem; line-height: 1.6; white-space: pre-line; color: #dce8ff;
        text-shadow: 0 2px 14px rgba(2,6,23,.8); transition: opacity .5s;
    }
    .ws-status small { display: block; margin-top: 4px; font-family: "Pretendard Variable", sans-serif; font-size: .76rem; opacity: .65; }
    .ws-lines { position: absolute; left: 0; right: 0; top: 30%; text-align: center; pointer-events: none; font-family: "Noto Serif KR", "Batang", Georgia, serif; }
    .ws-lines p { margin: 14px 0; font-size: 1.08rem; color: #eef4ff; opacity: 0; animation: wsLine 1.6s var(--ease) forwards; white-space: pre-line; }
    .ws-lines p.big { font-family: var(--wide); font-weight: 600; font-size: 2.2rem; letter-spacing: .2em; padding-left: .2em; text-shadow: 0 0 30px rgba(141,188,240,.8); }
    @keyframes wsLine { from { opacity: 0; transform: translateY(10px); filter: blur(4px); } to { opacity: 1; transform: none; filter: none; } }
    .ws-panel {
        position: absolute; left: 50%; top: 50%; transform: translate(-50%, -48%); width: min(88vw, 360px); padding: 28px 24px 22px; border-radius: 26px;
        text-align: center; color: var(--navy); background: linear-gradient(180deg, rgba(255,255,255,.95), rgba(236,243,251,.95));
        box-shadow: 0 30px 80px rgba(0,0,0,.5); animation: wsPanel .5s var(--ease) both;
    }
    .ws-panel[hidden] { display: none; }
    @keyframes wsPanel { from { opacity: 0; transform: translate(-50%, -40%); } }
    .ws-kicker { font-family: var(--wide); font-size: .66rem; letter-spacing: .35em; padding-left: .35em; color: var(--red); }
    .ws-title { margin: 10px 0 6px; font-size: 1.45rem; font-weight: 800; }
    .ws-text { font-size: .92rem; line-height: 1.65; color: #33425c; word-break: keep-all; }
    .ws-small { margin-top: 10px; font-size: .76rem; color: var(--gray); word-break: keep-all; }
    .ws-big { margin: 12px 0 4px; font-family: var(--wide); font-weight: 600; font-size: 2.6rem; line-height: 1; background: var(--grad); -webkit-background-clip: text; background-clip: text; color: transparent; }
    .ws-actions { display: flex; flex-direction: column; gap: 8px; margin-top: 18px; }
    .ws-actions.row { flex-direction: row; }
    .ws-actions .btn { flex: 1; justify-content: center; padding-left: 10px; padding-right: 10px; }
    </style>`);

    // =====================================================================
    // Audio
    // =====================================================================
    let ac = null, out = null, verb = null;
    function getAC() {                                   // created inside a tap so phones let it play
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        if (!ac) {
            ac = new AC();
            out = ac.createGain(); out.gain.value = 0.9; out.connect(ac.destination);
            verb = ac.createConvolver();
            const len = ac.sampleRate * 3.2, ir = ac.createBuffer(2, len, ac.sampleRate);
            for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
            verb.buffer = ir;
            const wet = ac.createGain(); wet.gain.value = 0.55; verb.connect(wet); wet.connect(out);
        }
        if (ac.state === 'suspended') ac.resume();
        return ac;
    }
    // a whale-ish voice: a sine with a soft octave, sliding up into the note, with slow vibrato
    function tone(freq, t0, dur, vol = 0.28, pan = 0, wetOnly = false) {
        if (!ac) return;
        const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), g2 = ac.createGain();
        const lfo = ac.createOscillator(), lg = ac.createGain();
        lfo.frequency.value = 5; lg.gain.value = freq * 0.012; lfo.connect(lg); lg.connect(o.frequency);
        o.type = 'sine'; o2.type = 'sine';
        o.frequency.setValueAtTime(freq * 0.94, t0); o.frequency.exponentialRampToValueAtTime(freq, t0 + 0.14);
        o2.frequency.setValueAtTime(freq * 1.88, t0); o2.frequency.exponentialRampToValueAtTime(freq * 2, t0 + 0.14);
        g2.gain.value = 0.35;
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.08);
        g.gain.setValueAtTime(vol, t0 + dur - 0.18); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        o.connect(g); o2.connect(g2); g2.connect(g);
        let node = g;
        if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; g.connect(p); node = p; }
        if (!wetOnly) node.connect(out);
        node.connect(verb);
        [o, o2, lfo].forEach(n => { n.start(t0); n.stop(t0 + dur + 0.05); });
    }
    function whaleCall(far = false) {
        if (!ac) return 0;
        const t0 = ac.currentTime + 0.05, k = far ? 0.8 : 1, pan = far ? 0.6 : 0, v = far ? 0.2 : 0.26;
        const glide = (start, pts, vol) => {
            const o = ac.createOscillator(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
            lfo.frequency.value = 4.5; lg.gain.value = 4; lfo.connect(lg); lg.connect(o.frequency);
            o.type = 'sine'; o.frequency.setValueAtTime(pts[0][0] * k, start);
            pts.slice(1).forEach(([hz, at]) => o.frequency.exponentialRampToValueAtTime(hz * k, start + at));
            const end = start + pts[pts.length - 1][1];
            g.gain.setValueAtTime(0.0001, start); g.gain.exponentialRampToValueAtTime(vol, start + 0.5);
            g.gain.setValueAtTime(vol, end - 0.6); g.gain.exponentialRampToValueAtTime(0.0001, end);
            o.connect(g);
            let node = g;
            if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; g.connect(p); node = p; }
            if (!far) node.connect(out);
            node.connect(verb);
            [o, lfo].forEach(n => { n.start(start); n.stop(end + 0.05); });
            return end;
        };
        glide(t0, [[220, 0], [340, 1.1], [200, 2.3], [280, 3.1], [150, 4.2]], v);
        return glide(t0 + 4.6, [[190, 0], [270, 0.9], [160, 2.0]], v * 0.8) - ac.currentTime;
    }
    // looping sea: filtered noise with a slow swell
    function startSea() {
        if (!ac) return null;
        const len = ac.sampleRate * 4, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
        let b = 0; for (let i = 0; i < len; i++) { b = 0.985 * b + 0.015 * (Math.random() * 2 - 1); d[i] = b * 6; }
        const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
        const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
        const g = ac.createGain(); g.gain.value = 0.0001;
        const sw = ac.createGain(); sw.gain.value = 0.6;
        const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 0.18; lg.gain.value = 0.4; lfo.connect(lg); lg.connect(sw.gain);
        src.connect(lp); lp.connect(sw); sw.connect(g); g.connect(out);
        src.start(); lfo.start();
        return {
            to(v, s) { const n = ac.currentTime; g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), n); g.gain.exponentialRampToValueAtTime(Math.max(0.0001, v), n + s); },
            stop(s = 1.2) { this.to(0.0001, s); setTimeout(() => { try { src.stop(); lfo.stop(); } catch { } }, s * 1000 + 100); }
        };
    }

    // =====================================================================
    // Secret entry — the conch on the shore
    // =====================================================================
    const hero = $('#hero');
    if (!hero) return;
    const conch = document.createElement('button');
    conch.type = 'button';
    conch.className = 'song-conch';
    conch.setAttribute('aria-label', '소라껍데기');
    // a spiral shell drawn from a log spiral, in the same navy→sky gradient as the tail mark
    const spiral = (() => {
        const cx = 20.5, cy = 20, T = Math.PI * 4.4, P = (t) => { const r = 1.55 * Math.exp(0.165 * t); return [cx + Math.cos(t) * r, cy + Math.sin(t) * r]; };
        const pts = (a, b, n = 70) => Array.from({ length: n + 1 }, (_, i) => P(a + (b - a) * i / n));
        const f = (p) => p.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join(' L');
        const body = `M${f(pts(T - Math.PI * 2, T))} Z`;                 // the last whorl, closed by the lip
        const coil = `M${f(pts(0.2, T - Math.PI * 2 + 0.15, 90))}`;        // the inner turns
        return { body, coil };
    })();
    conch.innerHTML = `<svg viewBox="0 0 40 40" aria-hidden="true">
        <defs>
            <linearGradient id="conchG" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8dbcf0"/><stop offset=".45" stop-color="#4f8fdc"/><stop offset=".8" stop-color="#1f4f94"/><stop offset="1" stop-color="#0b1d3a"/></linearGradient>
        </defs>
        <g transform="rotate(-30 20 20)">
            <path d="${spiral.body}" fill="url(#conchG)"/>
            <path d="${spiral.coil}" fill="none" stroke="#e6efff" stroke-opacity=".7" stroke-width="1.1" stroke-linecap="round"/>
        </g>
    </svg>`;
    hero.appendChild(conch);
    const hint = document.createElement('p');
    hint.className = 'song-hint'; hint.setAttribute('aria-live', 'polite');
    hero.appendChild(hint);
    let hintT = 0;
    function say(text, ms = 3600) { hint.textContent = text; hint.classList.add('show'); clearTimeout(hintT); hintT = setTimeout(() => hint.classList.remove('show'), ms); }

    let awake = false, sleepT = 0, sea = null, cue = null, pose = false, poseSince = 0, live = false, listening = false, opened = false;
    function onOri(e) {
        if (e.beta == null) return;
        live = true;
        const p = e.beta > 50 && Math.abs(e.gamma) > 18;          // phone up on its side, like a shell to the ear
        if (p !== pose) { pose = p; poseSince = performance.now(); }
    }
    function nap() {
        awake = false; conch.classList.remove('awake', 'listening');
        if (cue) cancelCue();
    }
    conch.addEventListener('click', async (e) => {
        e.preventDefault(); e.stopPropagation();
        if (opened || busy()) return;
        const D = window.DeviceOrientationEvent;
        const ask = D && typeof D.requestPermission === 'function' ? D.requestPermission().catch(() => 'denied') : Promise.resolve('granted');
        getAC();
        if (!listening && D) { addEventListener('deviceorientation', onOri); listening = true; }
        if (!awake) {
            awake = true; conch.classList.add('awake');
            const s = startSea(); if (s) { s.to(0.18, 0.6); setTimeout(() => s.stop(1.6), 1100); }
        }
        clearTimeout(sleepT); sleepT = setTimeout(nap, 30000);
        await ask;
        for (let i = 0; i < 14 && !live; i++) await sleep(50);
        say(live ? '소라를 귀에 대 보세요…' : '소라를 길게 눌러 보세요…');
        if (live) watchEar();
    });
    // hold (desktop / no sensor)
    let holdT = 0;
    conch.addEventListener('pointerdown', () => {
        if (!awake || opened || cue) return;
        holdT = setTimeout(() => startCue('hold'), 350);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => conch.addEventListener(t, () => {
        clearTimeout(holdT);
        if (cue && cue.how === 'hold' && !cue.called) cancelCue();
    }));
    conch.addEventListener('contextmenu', (e) => e.preventDefault());

    let earRaf = 0;
    function watchEar() {
        cancelAnimationFrame(earRaf);
        const tick = () => {
            if (!awake || opened) return;
            const held = pose && performance.now() - poseSince > 450;
            if (held && !cue) startCue('ear');
            if (cue && cue.how === 'ear') {
                if (!pose && !cue.called) cancelCue();
                else if (!pose && cue.called) openFromCue();               // phone came back down after the call
                else if (cue.called && performance.now() - cue.calledAt > 9000) openFromCue();
            }
            earRaf = requestAnimationFrame(tick);
        };
        earRaf = requestAnimationFrame(tick);
    }
    function startCue(how) {
        clearTimeout(sleepT);
        cue = { how, called: false, calledAt: 0, t: 0 };
        conch.classList.add('listening');
        sea = startSea(); sea?.to(0.55, 2.2);
        cue.t = setTimeout(() => {
            if (!cue) return;
            cue.called = true; cue.calledAt = performance.now();
            const dur = whaleCall(false); buzz([60, 120, 60, 120, 200]);
            if (how === 'hold') setTimeout(openFromCue, Math.min(4500, dur * 1000));
        }, 2300);
    }
    function cancelCue() {
        if (!cue) return;
        clearTimeout(cue.t); cue = null;
        conch.classList.remove('listening');
        sea?.stop(0.8); sea = null;
        if (awake) sleepT = setTimeout(nap, 30000);
    }
    function openFromCue() {
        if (opened || !cue) return;
        opened = true; clearTimeout(cue.t); cue = null;
        cancelAnimationFrame(earRaf);
        sea?.to(0.25, 1.5);
        openGame();
    }

    // =====================================================================
    // Pitch detection (normalised autocorrelation, 70–900 Hz)
    // =====================================================================
    function detect(buf, sr) {
        const N = buf.length; let rms = 0;
        for (let i = 0; i < N; i++) rms += buf[i] * buf[i];
        if (Math.sqrt(rms / N) < 0.012) return 0;
        const minL = Math.floor(sr / 900), maxL = Math.min(Math.floor(sr / 70), N >> 1), M = N - maxL - 2;
        let e0 = 0; for (let j = 0; j < M; j++) e0 += buf[j] * buf[j];
        const corr = new Float32Array(maxL + 2); let best = 0;
        for (let l = minL; l <= maxL + 1; l++) {
            let s = 0, e1 = 0;
            for (let j = 0; j < M; j++) { const b = buf[j + l]; s += buf[j] * b; e1 += b * b; }
            const c = s / Math.sqrt(e0 * e1 + 1e-12); corr[l] = c; if (c > best) best = c;
        }
        if (best < 0.84) return 0;
        let L = 0;
        for (let l = minL + 1; l <= maxL; l++) if (corr[l] >= best * 0.93 && corr[l] >= corr[l - 1] && corr[l] >= corr[l + 1]) { L = l; break; }
        if (!L) return 0;
        const a = corr[L - 1], b = corr[L], c = corr[L + 1], den = a - 2 * b + c;
        return sr / (L + (den ? 0.5 * (a - c) / den : 0));
    }

    // =====================================================================
    // Game
    // =====================================================================
    const K = [-4, 0, 4, 8];                                  // note offsets in semitones from the hummed base
    const HUE = ['#6c9cf0', '#4fbbe8', '#62d6c6', '#b6ecff'];
    // 20 stages. len = notes in the phrase, dur = seconds per note, r = sing it backwards, d = in the dark (no lights while the whale sings)
    // difficulty = len × (0.7 / dur) × (r ? 1.5 : 1) × (d ? 1.4 : 1) rises every stage (checked by test/check_song.js)
    const STAGES = [
        [2, .65], [3, .65], [3, .55], [4, .6], [4, .5], [5, .55], [4, .6, 'r'], [5, .6, 'd'], [5, .55, 'r'], [7, .45],
        [6, .5, 'd'], [6, .5, 'r'], [8, .42], [5, .5, 'rd'], [7, .45, 'd'], [7, .45, 'r'], [10, .4], [6, .45, 'rd'], [9, .42, 'd'], [7, .42, 'rd']
    ].map(([len, dur, m = ''], i) => ({ n: i + 1, len, dur, rev: m.includes('r'), dim: m.includes('d') }));
    const REACH_KEY = 'mobydeeep.song.reached';
    let dlg = null;

    function openGame() {
        if (dlg) return;
        getAC();
        dlg = document.createElement('dialog');
        dlg.className = 'ws';
        dlg.setAttribute('aria-label', '고래의 대답 미니게임');
        dlg.innerHTML = `
            <canvas aria-hidden="true"></canvas>
            <div class="ws-hud" aria-hidden="true"><div class="ws-round"><b>WHALE SONG</b><span>고래의 대답</span></div><div class="ws-lives"></div></div>
            <button type="button" class="ws-x" aria-label="게임 닫기">×</button>
            <p class="ws-status" aria-live="polite"></p>
            <div class="ws-lines" aria-live="polite"></div>
            <div class="ws-panel ws-intro">
                <p class="ws-kicker">WHALE SONG</p>
                <p class="ws-title">고래의 대답</p>
                <p class="ws-text">고래가 부르는 노래를 듣고<br>그대로 따라 불러 주세요.<br>음마다 끊어서 "우-" "우-" 하고요.</p>
                <div class="ws-actions">
                    <button type="button" class="btn btn-primary ws-mic">목소리로 부르기</button>
                    <button type="button" class="btn btn-ghost ws-tap">손가락으로 부르기</button>
                </div>
                <p class="ws-small">목소리는 이 기기 안에서 음높이만 듣고, 녹음하거나 어디로 보내지 않아요.</p>
            </div>
            <div class="ws-panel ws-over" hidden>
                <p class="ws-kicker">THE WHALE RESTS</p>
                <p class="ws-big">0</p>
                <p class="ws-text ws-over-line"></p>
                <p class="ws-small ws-over-best"></p>
                <div class="ws-actions row"><button type="button" class="btn btn-ghost ws-from1">처음부터</button><button type="button" class="btn btn-primary ws-again">이 단계 다시</button></div>
            </div>
            <div class="ws-panel ws-done" hidden>
                <p class="ws-kicker">THE ANSWER</p>
                <p class="ws-title">대답이 왔어요</p>
                <p class="ws-text">스무 개의 노래가<br>바다 건너 누군가에게 닿았어요.</p><p class="ws-text" style="margin-top:10px">대답과 함께 보석 <b>E</b>가 떠내려왔어요.<br><small style="opacity:.7">게임을 닫으면 보석함으로 날아가요.</small></p>
                <div class="ws-actions row"><button type="button" class="btn btn-ghost ws-quit">수면으로</button><button type="button" class="btn btn-primary ws-more">처음부터</button></div>
            </div>`;
        document.body.appendChild(dlg);
        dlg.setAttribute('open', '');
        const prevOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
        ['wheel', 'touchstart', 'touchmove', 'touchend'].forEach(t => dlg.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
        requestAnimationFrame(() => dlg.classList.add('show'));

        const cv = $('canvas', dlg), ctx = cv.getContext('2d');
        const status = $('.ws-status', dlg), lines = $('.ws-lines', dlg), livesEl = $('.ws-lives', dlg);
        const roundB = $('.ws-round b', dlg), roundS = $('.ws-round span', dlg);
        let W = 0, H = 0, dpr = 1, raf = 0;
        function fit() { dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
        fit(); addEventListener('resize', fit);

        // ---- state ----
        let state = 'intro', useMic = false, base = 220, seq = [], pos = 0, lives = 3;
        let stream = null, src = null, an = null, buf = null, quietUntil = 0;
        let semis = null, hist = [], recent = [], lit = [0, 0, 0, 0], litWrong = 0, rings = [], singing = 0;
        let cand = -1, candT = 0, armed = true, silentT = 0, calib = [], calibStart = 0;
        const motes = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), s: .004 + Math.random() * .015, r: .5 + Math.random() * 1.6, p: Math.random() * 6.3 }));
        const setStatus = (t, small = '') => { status.innerHTML = t + (small ? `<small>${small}</small>` : ''); };
        const drawLives = () => { livesEl.innerHTML = [0, 1, 2].map(i => `<i class="${i < lives ? '' : 'off'}"></i>`).join(''); };
        const noteY = (s) => H * 0.78 - (clamp(s, -8, 12) + 8) / 20 * H * 0.5;
        const noteX = () => W * (W > 700 ? 0.68 : 0.76);
        const classify = (s) => s < -2 ? 0 : s < 2 ? 1 : s < 6 ? 2 : 3;

        // ---- mic ----
        async function startMic() {
            try {
                stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
            } catch { return false; }
            getAC();
            src = ac.createMediaStreamSource(stream);
            an = ac.createAnalyser(); an.fftSize = 2048; buf = new Float32Array(an.fftSize);
            src.connect(an);
            return true;
        }
        function stopMic() { try { src?.disconnect(); } catch { } stream?.getTracks().forEach(t => t.stop()); stream = src = an = null; }

        // ---- flow ----
        $('.ws-mic', dlg).addEventListener('click', async () => {
            getAC();
            $('.ws-intro', dlg).hidden = true;
            sea?.to(0.03, 1);                                         // keep the sea out of the mic
            setStatus('마이크를 여는 중…');
            useMic = await startMic();
            if (useMic) { state = 'calib'; calib = []; calibStart = performance.now(); setStatus('편한 높이로 "우~" 하고\n길게 불러 주세요', '그 높이에 고래가 노래를 맞춰요'); }
            else { setStatus('마이크를 쓸 수 없어서\n손가락으로 불러요'); await sleep(1600); startTap(); }
        });
        $('.ws-tap', dlg).addEventListener('click', () => { getAC(); $('.ws-intro', dlg).hidden = true; startTap(); });
        function startTap() { useMic = false; base = 220; greet(); }
        dlg.querySelectorAll('.ws-quit').forEach(b => b.addEventListener('click', close));
        $('.ws-x', dlg).addEventListener('click', close);
        dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
        $('.ws-again', dlg).addEventListener('click', () => { $('.ws-over', dlg).hidden = true; startStage(stage); });
        $('.ws-from1', dlg).addEventListener('click', () => { $('.ws-over', dlg).hidden = true; startStage(0); });
        $('.ws-more', dlg).addEventListener('click', () => { $('.ws-done', dlg).hidden = true; lines.innerHTML = ''; startStage(0); });

        let stage = 0, expect = [];
        const S = () => STAGES[stage];
        async function greet() {
            state = 'greet'; setStatus('고래가 인사해요');
            await sleep(500);
            await play([0, 1, 2, 3], 0.55);
            await sleep(400);
            const reached = clamp(store.get(REACH_KEY, 0), 0, STAGES.length - 1);
            if (reached > 0) { setStatus(`${reached + 1}단계부터 이어서 불러요`, '처음부터 하려면 틀렸을 때 나오는 화면에서 고를 수 있어요'); await sleep(1800); }
            startStage(reached);
        }
        function startStage(i) {
            stage = i; lives = 3; drawLives();
            if (i > store.get(REACH_KEY, 0)) store.set(REACH_KEY, i);
            seq = Array.from({ length: S().len }, rnd);
            whaleTurn();
        }
        const rnd = () => Math.floor(Math.random() * 4);
        async function whaleTurn() {
            state = 'whale';
            const st = S();
            roundB.textContent = `STAGE ${st.n}`;
            roundS.textContent = `${st.len}음${st.rev ? ' · 거꾸로' : ''}${st.dim ? ' · 어둠 속' : ''} · ${st.n} / ${STAGES.length}`;
            setStatus(st.dim ? '불빛 없이, 소리만 들어요…' : '고래가 부르는 중…', st.rev ? '이번엔 끝에서부터 거꾸로 불러야 해요' : '');
            await sleep(st.n === 1 ? 700 : 1100);
            if (!dlg) return;
            await play(seq, st.dur, st.dim);
            if (!dlg) return;
            expect = st.rev ? [...seq].reverse() : seq;
            state = 'you'; pos = 0; cand = -1; candT = 0; armed = true;
            setStatus(st.rev ? '거꾸로 불러 주세요' : '당신 차례예요', useMic ? `0 / ${seq.length} · 음마다 끊어서 불러 주세요` : `0 / ${seq.length} · ${st.rev ? '마지막 음부터 눌러 주세요' : '들은 순서대로 눌러 주세요'}`);
        }
        function play(list, dur, dim = false) {
            return new Promise(res => {
                const gap = 0.18, t0 = ac.currentTime + 0.1;
                list.forEach((n, i) => {
                    const t = t0 + i * (dur + gap);
                    tone(base * Math.pow(2, K[n] / 12), t, dur);
                    setTimeout(() => { if (!dlg) return; if (!dim) lit[n] = 1; singing = 1; rings.push({ r: 0, a: 1, c: dim ? '#dce8ff' : HUE[n] }); }, (t - ac.currentTime) * 1000);
                });
                const total = (list.length * (dur + gap) + 0.1) * 1000;
                quietUntil = performance.now() + total + 450;          // don't hear the whale through the mic
                setTimeout(res, total + 150);
            });
        }
        function register(n) {
            if (state !== 'you') return;
            if (n === expect[pos]) {
                lit[n] = 1; pos++;
                if (!useMic) tone(base * Math.pow(2, K[n] / 12), ac.currentTime + 0.01, 0.35, 0.18);
                setStatus(S().rev ? '거꾸로 불러 주세요' : '당신 차례예요', `${pos} / ${seq.length}`);
                if (pos === seq.length) stageDone();
            } else {
                litWrong = 1; lives--; drawLives(); buzz(80);
                if (lives <= 0) return gameOver();
                state = 'oops'; setStatus('음… 다시 들려줄게요');
                setTimeout(() => dlg && whaleTurn(), 1300);
            }
        }
        async function stageDone() {
            state = 'good';
            const best = store.get(BEST_KEY, 0); if (S().n > best) store.set(BEST_KEY, S().n);
            if (stage === STAGES.length - 1) return answer();
            setStatus(['좋아요', '고래가 기뻐해요', '바다가 조용히 듣고 있어요', '조금 더 깊이'][Math.floor(Math.random() * 4)], `${S().n}단계 완료`);
            await sleep(1300);
            if (dlg) startStage(stage + 1);
        }
        async function answer() {
            store.set(DONE_KEY, true);
            window.EggKit?.award('whalesong');
            state = 'answer'; setStatus('');
            await sleep(1200);
            const dur = whaleCall(true);
            const L = ['……', '아주 멀리서,\n다른 고래가 대답했어요.', '52Hz', '이제 이 노래는\n혼자가 아니에요.'];
            for (const l of L) {
                if (!dlg) return;
                const p = document.createElement('p'); p.textContent = l; if (l === '52Hz') p.className = 'big';
                lines.appendChild(p); await sleep(reduce ? 400 : 2100);
            }
            await sleep(Math.max(600, dur * 1000 - 8000));
            if (!dlg) return;
            lines.innerHTML = '';
            $('.ws-done', dlg).hidden = false;
        }
        function gameOver() {
            state = 'over';
            const best = Math.max(store.get(BEST_KEY, 0), stage);
            $('.ws-big', dlg).textContent = `${S().n}단계`;
            $('.ws-over-line', dlg).textContent = S().n >= 15 ? '깊은 노래까지 내려왔어요.' : S().n >= 8 ? '거의 닿을 뻔했어요.' : '고래가 잠시 쉬러 갔어요.';
            $('.ws-over-best', dlg).textContent = `가장 멀리 간 단계 ${best}` + (store.get(DONE_KEY, false) ? ' · 대답을 들은 적 있어요' : ` · ${STAGES.length}단계 끝에서 무언가 일어나요`);
            $('.ws-over', dlg).hidden = false; setStatus('');
        }

        // taps on the notes
        dlg.addEventListener('pointerdown', (e) => {
            if (e.target.closest('button, .ws-panel') || state !== 'you') return;
            const x = noteX();
            for (let n = 0; n < 4; n++) if (Math.hypot(e.clientX - x, e.clientY - noteY(K[n])) < 34) { register(n); break; }
        });

        // ---- listening ----
        function listen(dt) {
            if (!an) return;
            an.getFloatTimeDomainData(buf);
            const f = performance.now() < quietUntil ? 0 : detect(buf, ac.sampleRate);
            if (f) { recent.push(f); if (recent.length > 5) recent.shift(); } else recent = [];
            const fm = recent.length >= 3 ? [...recent].sort((a, b) => a - b)[recent.length >> 1] : 0;
            if (state === 'calib') {
                if (fm) {
                    calib.push(fm); if (calib.length > 70) calib.shift();
                    const sorted = [...calib].sort((a, b) => a - b), med = sorted[sorted.length >> 1];
                    semis = 12 * Math.log2(fm / med);
                    const win = calib.slice(-50);
                    if (win.length >= 50) {
                        const lo = Math.min(...win), hi = Math.max(...win);
                        if (12 * Math.log2(hi / lo) < 1.6) {
                            base = med; state = 'calibrated'; semis = null; recent = [];
                            setStatus('좋아요, 그 소리를 기억할게요');
                            setTimeout(() => dlg && greet(), 1300);
                        }
                    }
                } else {
                    semis = null;
                    if (calib.length) calib = calib.slice(-10);
                    if (performance.now() - calibStart > 6000 && !calib.length) setStatus('조금 더 크게, 길게\n"우~~~"', '조용한 곳이면 더 잘 들려요');
                }
                return;
            }
            if (!fm) {
                semis = null; silentT += dt;
                if (silentT > 0.12) { armed = true; cand = -1; candT = 0; }
                return;
            }
            silentT = 0;
            let s = 12 * Math.log2(fm / base);
            while (s > 14) s -= 12; while (s < -10) s += 12;               // octave slips
            semis = s;
            if (state !== 'you') return;
            const n = classify(s);
            if (n === cand) candT += dt; else { if (cand !== -1 && candT > 0.2) armed = true; cand = n; candT = 0; }
            if (armed && candT > 0.26) { armed = false; register(n); }
        }

        // ---- drawing ----
        function whale(x, y, s, tm) {
            ctx.save(); ctx.translate(x, y + Math.sin(tm * 0.8) * s * 0.04); ctx.scale(s, s); ctx.rotate(Math.sin(tm * 0.6) * 0.03);
            ctx.beginPath();
            ctx.moveTo(1, 0);
            ctx.bezierCurveTo(1, -0.36, 0.35, -0.46, -0.3, -0.26);
            ctx.bezierCurveTo(-0.7, -0.13, -0.92, -0.06, -1.05, -0.1);
            const flick = Math.sin(tm * 1.4) * 0.08;
            ctx.quadraticCurveTo(-1.18, -0.3 + flick, -1.38, -0.4 + flick);
            ctx.quadraticCurveTo(-1.26, -0.12, -1.14, -0.02);
            ctx.quadraticCurveTo(-1.26, 0.1, -1.38, 0.3 + flick);
            ctx.quadraticCurveTo(-1.16, 0.24 + flick, -1.04, 0.05);
            ctx.bezierCurveTo(-0.6, 0.2, 0.2, 0.44, 0.74, 0.26);
            ctx.bezierCurveTo(0.94, 0.19, 1, 0.09, 1, 0);
            const g = ctx.createLinearGradient(0, -0.5, 0, 0.45); g.addColorStop(0, '#1d3f78'); g.addColorStop(1, '#0a1c3c');
            ctx.fillStyle = g; ctx.shadowColor = `rgba(141,188,240,${0.35 + singing * 0.4})`; ctx.shadowBlur = 30; ctx.fill();
            ctx.shadowBlur = 0; ctx.lineWidth = 0.012; ctx.strokeStyle = `rgba(190,220,255,${0.45 + singing * 0.4})`; ctx.stroke();
            ctx.beginPath(); ctx.moveTo(0.2, 0.28); ctx.quadraticCurveTo(0.05, 0.5, -0.12, 0.55); ctx.quadraticCurveTo(0.02, 0.38, 0.0, 0.3); ctx.fillStyle = '#0f2a55'; ctx.fill(); ctx.stroke();
            ctx.fillStyle = `rgba(220,236,255,${0.7 + singing * 0.3})`; ctx.beginPath(); ctx.arc(0.62, -0.06, 0.028, 0, 6.283); ctx.fill();
            ctx.strokeStyle = 'rgba(190,220,255,.18)'; ctx.lineWidth = 0.01;
            for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(0.85 - i * 0.05, 0.12 + i * 0.03); ctx.quadraticCurveTo(0.4 - i * 0.05, 0.3 + i * 0.03, 0.05, 0.3 + i * 0.03); ctx.stroke(); }
            ctx.restore();
        }
        function draw(tm, dt) {
            const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0b1d3a'); bg.addColorStop(0.55, '#06122a'); bg.addColorStop(1, '#02060f');
            ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
            for (const m of motes) {
                m.y -= m.s / 60; if (m.y < -0.02) { m.y = 1.02; m.x = Math.random(); }
                ctx.fillStyle = `rgba(170,215,255,${0.12 + 0.4 * (0.5 + 0.5 * Math.sin(tm * 1.2 + m.p))})`;
                ctx.beginPath(); ctx.arc(m.x * W + Math.sin(tm * 0.7 + m.p) * 6, m.y * H, m.r, 0, 6.283); ctx.fill();
            }
            const small = W < 700, ws = small ? W * 0.22 : Math.min(W * 0.16, 200), wx = small ? W * 0.34 : W * 0.3, wy = H * 0.5;
            // sound rings from the whale's head
            const hx = wx + ws, hy = wy - ws * 0.05;
            rings = rings.filter(r => r.a > 0.02);
            for (const r of rings) {
                r.r += dt * 120; r.a *= Math.exp(-dt * 1.3);
                ctx.strokeStyle = r.c; ctx.globalAlpha = r.a * 0.7; ctx.lineWidth = 2;
                ctx.beginPath(); ctx.arc(hx, hy, r.r, -0.9, 0.9); ctx.stroke(); ctx.globalAlpha = 1;
            }
            whale(wx, wy, ws, tm);
            singing *= Math.exp(-dt * 2.2);
            // the four notes
            const x = noteX();
            ctx.strokeStyle = 'rgba(141,188,240,.12)'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(x, noteY(K[0]) + 40); ctx.lineTo(x, noteY(K[3]) - 40); ctx.stroke();
            for (let n = 0; n < 4; n++) {
                const y = noteY(K[n]), l = lit[n], hover = state === 'you' && cand === n && semis != null ? 0.35 : 0;
                lit[n] *= Math.exp(-dt * 2.6);
                const R = 16 + l * 8;
                const g = ctx.createRadialGradient(x, y, 0, x, y, R * 3); g.addColorStop(0, HUE[n]); g.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.globalAlpha = 0.12 + l * 0.7 + hover * 0.5; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R * 3, 0, 6.283); ctx.fill();
                ctx.globalAlpha = 0.35 + l * 0.65 + hover; ctx.fillStyle = HUE[n]; ctx.beginPath(); ctx.arc(x, y, R, 0, 6.283); ctx.fill();
                ctx.globalAlpha = 0.9; ctx.strokeStyle = 'rgba(230,240,255,.7)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, R, 0, 6.283); ctx.stroke();
                ctx.globalAlpha = 1;
            }
            if (litWrong > 0.02) {
                ctx.fillStyle = `rgba(255,110,140,${litWrong * 0.18})`; ctx.fillRect(0, 0, W, H); litWrong *= Math.exp(-dt * 3);
            }
            // your voice: a glowing dot with a wave trailing behind it
            const vx = x - (small ? W * 0.12 : 140);
            hist.push(semis == null ? null : noteY(semis)); if (hist.length > 90) hist.shift();
            ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
            let started = false; ctx.beginPath();
            hist.forEach((y, i) => {
                const px = vx - (hist.length - 1 - i) * (small ? 1.6 : 2.4);
                if (y == null) { started = false; return; }
                if (!started) { ctx.moveTo(px, y); started = true; } else ctx.lineTo(px, y);
            });
            ctx.strokeStyle = 'rgba(220,236,255,.55)'; ctx.stroke();
            if (semis != null && (state === 'you' || state === 'calib')) {
                const y = noteY(state === 'calib' ? clamp(semis, -4, 4) : semis);
                const g = ctx.createRadialGradient(vx, y, 0, vx, y, 22); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(220,236,255,0)');
                ctx.fillStyle = g; ctx.beginPath(); ctx.arc(vx, y, 22, 0, 6.283); ctx.fill();
                if (state === 'you') { ctx.strokeStyle = 'rgba(220,236,255,.25)'; ctx.setLineDash([3, 5]); ctx.beginPath(); ctx.moveTo(vx + 14, y); ctx.lineTo(x - 22, y); ctx.stroke(); ctx.setLineDash([]); }
            }
        }
        let last = 0;
        function loop(ms) {
            const tm = ms / 1000, dt = Math.min(0.05, (ms - (last || ms)) / 1000); last = ms;
            if (useMic) listen(dt);
            draw(tm, dt);
            raf = requestAnimationFrame(loop);
        }
        drawLives(); raf = requestAnimationFrame(loop);

        function close() {
            if (!dlg) return;
            const d = dlg; dlg = null;
            d.classList.remove('show'); stopMic();
            removeEventListener('resize', fit);
            sea?.stop(1); sea = null;
            setTimeout(() => {
                cancelAnimationFrame(raf); d.remove(); document.body.style.overflow = prevOverflow;
                opened = false; nap();
            }, 1200);
        }
    }

    (window.MDPGames ||= {}).whalesong = () => { getAC(); openGame(); };
    if (/[?&]song\b/.test(location.search)) setTimeout(openGame, 900);
})();
