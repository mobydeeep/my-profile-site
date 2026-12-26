/* 리와인드 · 비디오에 찍힌 장면 40개. scenes/의 그림을 불러온다. b가 붙은 것은 구석까지 보이는 화면이다. */
(() => {
  const DIR = 'relive/scenes/', V = '?v=202612261800', MORE = [0, 1, 4, 8, 17, 18, 21, 25, 27, 34, 35, 38];
  const src = (n, all) => `${DIR}${String(n + 1).padStart(2, '0')}${all && MORE.includes(n) ? 'b' : ''}.webp${V}`;
  const kept = new Map();
  /* 다음 장 그림을 미리 받아 둔다 */
  const load = (n, all) => { const u = src(n, all); if (!kept.has(u)) { const i = new Image(); i.decoding = 'async'; i.src = u; kept.set(u, i); } return kept.get(u); };
  let reel;
  const strip = () => { if (!reel) { reel = new Image(); reel.src = DIR + 'reel.webp' + V; } return reel; };
  /* 되감을 때 지나가는 작은 화면 */
  const small = (c, n) => { const r = strip(); if (r.complete && r.naturalWidth) c.drawImage(r, n % 8 * 160, (n >> 3) * 100, 160, 100, 0, 0, c.canvas.width, c.canvas.height); };
  window.RELIVE_ART = { src, load, strip, small };
})();
