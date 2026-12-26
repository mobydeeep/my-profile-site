/* 지금의 바깥 · 그림
   장면은 scenes/에 있다. 혜담 쪽은 먹, 이현 쪽은 빛의 선이고 두 사람이 가까워질수록 겹친다. 여기서는 바닥의 선과 한지 결만 그린다. */
(() => {
  const DIR = 'outside/scenes/', V = '?v=202612261800';
  const rng = s => () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0, ((s ^ s >>> 13) >>> 0) / 4294967296);
  const canvas = (w, h) => { const k = Math.min(2, devicePixelRatio || 1), e = document.createElement('canvas'); e.width = Math.max(1, w * k); e.height = Math.max(1, h * k); e.setAttribute('aria-hidden', 'true'); const c = e.getContext('2d'); c.scale(k, k); return [e, c]; };

  /* n장의 그림. 바탕이 비치는 그림이라 종이나 유리 위에 그대로 얹힌다 */
  const kept = new Map(), src = n => `${DIR}${String(n + 1).padStart(2, '0')}.webp${V}`;
  const scene = n => { const i = new Image(); i.alt = ''; i.decoding = 'async'; i.draggable = false; i.src = src(n); return i; };
  const load = n => { if (!kept.has(n)) { const i = new Image(); i.src = src(n); kept.set(n, i); } };
  /* 바닥의 선: 혜담 쪽은 산줄기, 이현 쪽은 파형. 1에 가까워지면 같은 곡선이 된다 */
  const horizon = (n, own, m, pal, w, h) => {
    const [e, c] = canvas(w, h), k = own === 'h' ? m * .5 : 1 - m * .5, s = m > .5 ? 7 : n * 1.7;
    const ridge = (x, j) => .5 + .2 * Math.sin(x * 2.1 + s + j * 2) + .13 * Math.sin(x * 5.3 + s * 2 + j) + .05 * Math.sin(x * 13 + j * 4);
    const wave = x => .52 + .4 * Math.sin(x * 34) * Math.exp(-((x - 3.1) ** 2) * .5);
    const y = (x, j) => h * (1 - (ridge(x, j) * (1 - k) + wave(x) * k) * (.82 - j * .2));
    if (k < .95) for (let j = 0; j < 3; j++) {
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, pal.ink); g.addColorStop(1, pal.ink + '00'); c.fillStyle = g; c.globalAlpha = (1 - k) * [.1, .17, .26][j];
      c.beginPath(); c.moveTo(0, h); for (let i = 0; i <= 160; i++) c.lineTo(w * i / 160, y(i / 160 * 6, j)); c.lineTo(w, h); c.fill();
    }
    if (k > .05) {
      c.strokeStyle = c.fillStyle = pal.beam; c.lineWidth = 1.1; c.globalAlpha = .25 + k * .5; c.beginPath();
      for (let i = 0; i <= 300; i++) c.lineTo(w * i / 300, y(i / 300 * 6, 0)); c.stroke();
      c.globalAlpha *= .8; for (let i = 0; i <= 40; i++) c.fillRect(w * i / 40 - 1.2, y(i / 40 * 6, 0) - 1.2, 2.4, 2.4);
    }
    return e;
  };
  /* 한지의 닥섬유 */
  const fibre = () => {
    const e = document.createElement('canvas'); e.width = e.height = 320; const c = e.getContext('2d'), r = rng(41);
    for (let i = 0; i < 150; i++) {
      const x = r() * 320, y = r() * 320, a = r() * 6.3, l = 14 + r() * 46, b = (r() - .5) * 26;
      c.strokeStyle = r() < .55 ? '#fffaf0' : '#8a734f'; c.globalAlpha = .12 + r() * .22; c.lineWidth = .4 + r() * .8;
      for (const [ox, oy] of [[0, 0], [320, 0], [-320, 0], [0, 320], [0, -320]]) { c.beginPath(); c.moveTo(x + ox, y + oy); c.quadraticCurveTo(x + ox + Math.cos(a) * l / 2 + b, y + oy + Math.sin(a) * l / 2 - b, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); c.stroke(); }
    }
    return e.toDataURL();
  };
  window.OUTSIDE_ART = { scene, load, horizon, fibre };
})();
