/* 18분 이후 · 일기장에 그리고 붙인 것들. art/의 그림을 불러온다. 엄마는 볼펜과 물감, 미루(-m)는 색연필. */
(() => {
  const V = '?v=202612261800';
  /* 종이에 테이프로 붙인 사진 */
  const PHOTO = new Set(['photo', 'dish', 'window', 'train', 'seed', 'rocket', 'sea', 'curtain', 'stone']);
  const src = (k, miru) => `diary18/art/${k}${miru && !PHOTO.has(k) ? '-m' : ''}.webp${V}`;
  const kept = new Map();
  window.DIARY18_ART = {
    photo: k => PHOTO.has(k),
    img: (k, miru) => { const i = new Image(); i.alt = ''; i.decoding = 'async'; i.draggable = false; i.src = src(k, miru); return i; },
    load: (k, miru) => { const u = src(k, miru); if (!kept.has(u)) { const i = new Image(); i.src = u; kept.set(u, i); } }
  };
})();
