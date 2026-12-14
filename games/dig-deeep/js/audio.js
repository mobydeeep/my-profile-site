// DIG DEEEP – 소리: 모두 브라우저에서 직접 합성(외부 음원 없음)
(function (DD) {
  const A = DD.Audio = { sfx: true, bgm: true, vol: 0.8 };
  let ctx = null, master, sfxBus, bgmBus, ambBus, noiseBuf, engine = null, bgmTimer = null, ambTimer = null;
  A.unlock = function () {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    master = ctx.createGain(); master.gain.value = A.vol; master.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = A.sfx ? 1 : 0; sfxBus.connect(master);
    bgmBus = ctx.createGain(); bgmBus.gain.value = A.bgm ? 0.22 : 0; bgmBus.connect(master);
    ambBus = ctx.createGain(); ambBus.gain.value = A.bgm ? 0.5 : 0; ambBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    startBgm(); startAmbience();
  };
  // 진동: 설정의 세기(0~1)만큼 길이를 줄임
  DD.vib = p => { if (!navigator.vibrate || A.vib === false) return; const k = A.vibK === undefined ? 0.7 : A.vibK; if (k <= 0) return; try { navigator.vibrate(Array.isArray(p) ? p.map((v, i) => i % 2 ? v : Math.max(1, Math.round(v * k * 1.4))) : Math.max(1, Math.round(p * k * 1.4))); } catch (e) { } };
  A.set = function (o) { Object.assign(A, o); if (!ctx) return; master.gain.value = A.vol; sfxBus.gain.value = A.sfx ? 1 : 0; bgmBus.gain.value = A.bgm ? 0.22 : 0; ambBus.gain.value = A.bgm ? 0.5 : 0; };
  function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function noise(t, dur, f0, f1, q, peak, bus, type) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter(); f.type = type || 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); env(g, t, 0.005, peak, dur); s.connect(f); f.connect(g); g.connect(bus || sfxBus); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  function tone(t, freq, dur, type, peak, bus, glide) {
    const o = ctx.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t); if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + dur);
    const g = ctx.createGain(); env(g, t, 0.01, peak, dur); o.connect(g); g.connect(bus || sfxBus); o.start(t); o.stop(t + dur + 0.05);
  }
  A.dig = function (rock, hand) {
    if (!ctx) return; const t = ctx.currentTime;
    if (rock) { tone(t, 1800 + Math.random() * 600, 0.12, 'triangle', 0.25); tone(t, 2900, 0.08, 'sine', 0.12); noise(t, 0.12, 3000, 1500, 2, 0.3); }
    else { noise(t, hand ? 0.22 : 0.35, 900, 220, 0.9, hand ? 0.55 : 0.8); tone(t, hand ? 110 : 70, 0.18, 'sine', 0.4, sfxBus, 50); noise(t + 0.12, 0.25, 2400, 800, 1.2, 0.18); }
    DD.vib(hand ? 8 : 15);
  };
  A.collapse = function () { if (!ctx) return; const t = ctx.currentTime; noise(t, 1.4, 400, 90, 0.7, 0.9); tone(t, 55, 1.2, 'sine', 0.5, sfxBus, 30); for (let i = 0; i < 6; i++) noise(t + 0.1 + i * 0.15, 0.12, 1800, 700, 1.5, 0.2); };
  A.hit = function () { if (!ctx) return; const t = ctx.currentTime; noise(t, 0.05, 2600, 1800, 3, 0.18); tone(t, 900 + Math.random() * 300, 0.05, 'square', 0.04); };
  A.click = function () { if (!ctx) return; const t = ctx.currentTime; tone(t, 880, 0.05, 'sine', 0.12, sfxBus, 660); };
  A.coin = function () { if (!ctx) return; const t = ctx.currentTime; tone(t, 1320, 0.08, 'triangle', 0.18); tone(t + 0.07, 1760, 0.14, 'triangle', 0.18); };
  const RAR = { 0: [523, 659], 1: [523, 659, 784], 2: [523, 659, 784, 1047], 3: [392, 523, 659, 784, 1047, 1319], 4: [440, 554, 659, 880] };
  A.find = function (r) {
    if (!ctx) return; const t = ctx.currentTime, notes = RAR[r] || RAR[0];
    notes.forEach((f, i) => { tone(t + i * 0.08, f, 0.5 + r * 0.15, 'triangle', 0.16); tone(t + i * 0.08, f * 2, 0.3, 'sine', 0.05); });
    if (r >= 3) noise(t, 1.2, 6000, 9000, 1, 0.06, sfxBus, 'highpass');
  };
  A.layer = function () { if (!ctx) return; const t = ctx.currentTime; tone(t, 330, 0.8, 'sine', 0.15); tone(t + 0.15, 440, 0.9, 'sine', 0.13); tone(t + 0.3, 494, 1.2, 'sine', 0.11); };
  A.truck = function () { if (!ctx) return; const t = ctx.currentTime; const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(48, t); o.frequency.linearRampToValueAtTime(62, t + 3); o.frequency.linearRampToValueAtTime(45, t + 9); const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260; const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.12, t + 1); g.gain.linearRampToValueAtTime(0.08, t + 6); g.gain.linearRampToValueAtTime(0.0001, t + 9.5); o.connect(f); f.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + 9.6); };
  // 굴착기 엔진: 자동 굴착 중 낮게 깔림
  A.engine = function (on) {
    if (!ctx) return;
    if (on && !engine) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 42; const l = ctx.createOscillator(); l.frequency.value = 6; const lg = ctx.createGain(); lg.gain.value = 4; l.connect(lg); lg.connect(o.frequency);
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180; const g = ctx.createGain(); g.gain.value = 0.0001; g.gain.linearRampToValueAtTime(0.07, ctx.currentTime + 1);
      o.connect(f); f.connect(g); g.connect(sfxBus); o.start(); l.start(); engine = { o, l, g };
    } else if (!on && engine) { const e = engine; engine = null; e.g.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.8); setTimeout(() => { try { e.o.stop(); e.l.stop(); } catch (x) { } }, 900); }
  };
  // 배경음악: 잔잔한 펜타토닉 생성 음악
  function startBgm() {
    const scale = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3];
    const chords = [[0, 2, 4], [3, 5, 7], [1, 3, 5], [2, 4, 6]]; let bar = 0;
    const play = () => {
      if (!ctx) return; const t = ctx.currentTime + 0.05, ch = chords[bar % chords.length];
      ch.forEach((n, i) => tone(t + i * 0.02, scale[n] / 2, 3.6, 'sine', 0.09, bgmBus));
      for (let i = 0; i < 4; i++) if (Math.random() < 0.7) { const n = ch[Math.floor(Math.random() * 3)] + (Math.random() < 0.5 ? 0 : 1); tone(t + i * 0.9 + Math.random() * 0.1, scale[Math.min(7, n)] , 1.4, 'triangle', 0.07, bgmBus); }
      bar++;
    };
    play(); bgmTimer = setInterval(play, 3600);
  }
  // 주변음: 바람 + 가끔 새소리
  function startAmbience() {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; const g = ctx.createGain(); g.gain.value = 0.05; s.connect(f); f.connect(g); g.connect(ambBus); s.start();
    ambTimer = setInterval(() => { if (!ctx || Math.random() < 0.5 || (DD.World._.night || 0) > 0.6) return; const t = ctx.currentTime, b = 2200 + Math.random() * 1500; for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) tone(t + i * 0.12, b, 0.09, 'sine', 0.04, ambBus, b * 1.3); }, 2600);
  }
})(window.DD);
