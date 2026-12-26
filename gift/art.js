/* 뜯지 않은 선물 · 그림
   장면은 scenes/에 있다. 흰 종이에 색연필로 그린 그림이라 책장 위에 곱하기로 얹는다. */
(() => {
  const DIR = 'gift/scenes/', V = '?v=202612262000', kept = new Map();
  const src = k => `${DIR}${typeof k === 'number' ? String(k + 1).padStart(2, '0') : k}.webp${V}`;
  const img = k => { const i = new Image(); i.alt = ''; i.decoding = 'async'; i.draggable = false; i.src = src(k); return i; };
  const load = k => { if (!kept.has(k)) kept.set(k, img(k)); };
  /* 도화지 결 */
  const paper = () => {
    const e = document.createElement('canvas'); e.width = e.height = 180; const c = e.getContext('2d'), d = c.createImageData(180, 180); let s = 7;
    for (let i = 0; i < d.data.length; i += 4) { s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0; const v = ((s ^ s >>> 13) >>> 0) / 4294967296; d.data[i] = 120; d.data[i + 1] = 96; d.data[i + 2] = 60; d.data[i + 3] = v * v * 22; }
    c.putImageData(d, 0, 0); return e.toDataURL();
  };
  /* 크레파스 초 하나 */
  const candle = c => `<svg viewBox="0 0 24 58" aria-hidden="true"><g class="fl"><path d="M12 2c5 6 6 9 5 12.500-1 3-3 4.300-5 4.300s-4-1.300-5-4.300C6 11 7 8 12 2z" fill="#ffc447"/><path d="M12 9c2.300 3 2.700 4.600 2.200 6.200-.4 1.400-1.300 2-2.200 2s-1.800-.6-2.200-2C9.300 13.600 9.700 12 12 9z" fill="#fff1b8"/></g><path d="M8.600 24.500 10.300 20h3.400l1.700 4.500z" fill="${c}"/><rect x="5.500" y="24" width="13" height="32" rx="1.500" fill="${c}"/><path d="M5.500 30h13v18h-13z" fill="#fff8e8"/><path d="M5.500 33h13M5.500 45h13" stroke="${c}" stroke-width="1.500"/><rect x="5.500" y="24" width="13" height="32" rx="1.500" fill="none" stroke="#4a3430" stroke-opacity=".55" stroke-width="1"/></svg>`;
  window.GIFT_ART = { img, load, paper, candle };
})();
