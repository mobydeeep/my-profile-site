/* 지금의 바깥 · 그림
   같은 밑그림을 혜담 쪽은 붓(먹)으로, 이현 쪽은 빛나는 선으로 그린다. 두 사람이 가까워질수록 두 획이 겹친다. */
(() => {
  /* 200×140 밑그림. 배열의 원소 하나가 한 획 */
  const M = {
    bell: ['M70 104C64 84 72 74 74 56C76 30 124 30 126 56C128 74 136 84 130 104', 'M66 104C84 110 116 110 134 104', 'M94 33C92 20 108 20 106 33', 'M74 62C90 67 110 67 126 62', 'M100 20V4', 'M48 52C40 66 40 82 48 96', 'M152 52C160 66 160 82 152 96'],
    tank: ['M52 30V112H148V30', 'M52 46C76 42 120 50 148 45', 'M100 8C94 17 94 24 100 25C106 24 106 17 100 8', 'M100 50C88 62 112 66 94 78C82 86 100 96 88 104', 'M100 52C116 64 104 74 118 84C126 92 114 100 122 105', 'M96 72C84 74 76 84 72 82'],
    boat: ['M36 84C58 106 138 108 166 80', 'M36 84C78 92 124 90 166 80', 'M88 88L146 34', 'M146 34C152 28 156 32 150 40', 'M16 112C46 104 70 118 100 111S158 106 186 113', 'M34 126C60 120 84 130 112 124S152 122 172 126'],
    lost: ['M44 88C66 108 132 108 158 86', 'M44 88C80 95 122 94 158 86', 'M12 58C52 48 86 66 128 55S172 52 190 58', 'M22 42C62 34 92 48 142 40', 'M104 118L128 112', 'M136 118L160 126', 'M14 108C34 102 52 112 76 108'],
    clocks: ['M66 30C106 30 106 90 66 90S26 30 66 30', 'M136 48C176 48 176 108 136 108S96 48 136 48', 'M66 60V40', 'M66 60L80 66', 'M136 78V58', 'M136 78L144 92', 'M20 124H180'],
    dots: ['M28 118V20', 'M28 118H180', 'M36 108C78 96 118 60 172 34', 'M52 98h1', 'M66 102h1', 'M78 84h1', 'M92 86h1', 'M104 68h1', 'M118 72h1', 'M130 52h1', 'M146 50h1', 'M160 36h1', 'M112 104h1'],
    book: ['M30 38C54 28 82 30 100 42C118 30 146 28 170 38V108C146 98 118 100 100 112C82 100 54 98 30 108Z', 'M100 42V112', 'M50 48V88', 'M64 46V92', 'M78 48V78', 'M150 26C140 48 128 66 120 84', 'M120 84C116 90 116 96 118 92'],
    mic: ['M100 20C116 20 116 62 100 62S84 20 100 20', 'M76 48C76 84 124 84 124 48', 'M100 76V112', 'M76 114H124', 'M52 34C42 48 42 62 52 74', 'M148 34C158 48 158 62 148 74'],
    cups: ['M40 66C42 100 86 100 88 66', 'M40 66C52 72 76 72 88 66C76 60 52 60 40 66', 'M112 66C114 100 158 100 160 66', 'M112 66C124 72 148 72 160 66C148 60 124 60 112 66', 'M62 52C54 42 70 36 62 22', 'M136 52C128 42 144 36 136 22', 'M20 104C70 110 130 110 182 103'],
    cupone: ['M40 66C42 100 86 100 88 66', 'M40 66C52 72 76 72 88 66C76 60 52 60 40 66', 'M112 66C114 100 158 100 160 66', 'M112 66C124 72 148 72 160 66C148 60 124 60 112 66', 'M136 52C128 42 144 36 136 22', 'M20 104C70 110 130 110 182 103'],
    frames: ['M22 38H78V98H22Z', 'M72 32H128V104H72Z', 'M122 38H178V98H122Z', 'M100 20V116', 'M100 60C94 66 106 70 98 78', 'M150 52C138 62 164 70 146 88', 'M150 56C164 66 140 78 156 90'],
    tally: ['M30 34V74', 'M42 32V76', 'M54 34V73', 'M66 33V75', 'M24 66L74 40', 'M94 34V74', 'M106 32V76', 'M118 34V73', 'M130 33V75', 'M88 66L138 40', 'M156 34V74', 'M168 33V75', 'M30 100C60 94 80 106 110 99S150 98 176 102'],
    tower: ['M40 50C70 46 88 30 100 16C112 30 130 46 160 50', 'M52 50V112', 'M148 50V112', 'M40 112H160', 'M84 88C82 74 88 70 88 62C90 52 110 52 112 62C112 70 118 74 116 88', 'M82 88H118', 'M100 53V48'],
    grid: ['M30 28H170V112H30Z', 'M30 48H170', 'M30 70H170', 'M30 91H170', 'M78 28V112', 'M124 28V112', 'M42 59H64', 'M42 80H60', 'M90 59H112', 'M90 80H108', 'M42 102H66', 'M90 102H110'],
    rings: ['M100 58C118 58 118 80 100 80S82 58 100 58', 'M100 42C142 42 142 96 100 96S58 42 100 42', 'M100 26C168 26 168 112 100 112S32 26 100 26'],
    rope: ['M92 20V116', 'M108 20V116', 'M86 58C98 50 104 66 116 57', 'M85 68C98 60 104 76 117 67', 'M86 78C98 70 104 86 116 77', 'M117 62C142 60 150 86 186 80', 'M20 118C60 110 80 124 120 116S164 114 184 118'],
    page: ['M58 16H126L146 36V122H58Z', 'M126 16V36H146', 'M72 50H132', 'M70 53L134 47', 'M72 66H124', 'M72 80H130', 'M72 94H112'],
    nail: ['M84 22C92 18 110 18 116 22', 'M100 21C101 50 102 66 98 78C94 94 82 98 66 98', 'M90 72C96 66 108 70 110 76C104 82 92 80 90 72', 'M88 80C94 74 106 78 108 84C102 90 90 88 88 80', 'M108 84C124 90 128 104 146 106', 'M20 46C48 42 64 50 90 46', 'M110 46C140 42 160 50 182 45'],
    speaker: ['M44 56H64L92 34V106L64 84H44Z', 'M108 54C116 64 116 76 108 86', 'M124 44C138 60 138 80 124 96', 'M142 34C162 56 162 84 142 106'],
    meet: ['M74 58C88 58 88 80 74 80S60 58 74 58', 'M74 38C114 38 114 100 74 100S34 38 74 38', 'M74 20C138 20 138 118 74 118S10 20 74 20', 'M126 58C140 58 140 80 126 80S112 58 126 58', 'M126 38C166 38 166 100 126 100S86 38 126 38', 'M126 20C190 20 190 118 126 118S62 20 126 20'],
    third: ['M78 78C74 62 80 54 81 42C83 24 117 24 119 42C120 54 126 62 122 78', 'M76 78C90 83 110 83 124 78', 'M100 26V8', 'M56 28C44 44 44 62 56 78', 'M144 28C156 44 156 62 144 78', 'M40 20C22 42 22 66 40 88', 'M160 20C178 42 178 66 160 88', 'M10 112C46 102 70 120 106 110S160 106 190 112', 'M46 118C64 112 92 122 112 118'],
    envelope: ['M36 36H164V108H36Z', 'M36 36L100 80L164 36', 'M36 108L82 68', 'M164 108L118 68', 'M94 74C94 66 106 66 106 74S94 82 94 74'],
    chairs: ['M52 26V116', 'M52 70H86V116', 'M52 30H60V68', 'M148 26V116', 'M148 70H114V116', 'M148 30H140V68', 'M20 118H180'],
    stone: ['M62 92C60 66 78 54 98 56C122 56 142 70 140 94', 'M72 78C90 72 112 82 134 76', 'M10 96C40 88 60 102 92 94S152 90 190 97', 'M28 114C60 106 88 120 122 111S160 110 176 114', 'M24 40C40 24 56 22 74 34C92 18 116 18 130 34C146 26 164 30 176 42'],
    files: ['M46 26H98V96H46Z', 'M102 44H154V114H102Z', 'M56 42H86', 'M56 54H88', 'M56 66H80', 'M112 60H142', 'M112 72H144', 'M112 84H136', 'M98 60L102 78'],
    river: ['M14 34C70 24 100 40 92 62C84 84 120 98 188 92', 'M10 56C60 46 78 54 70 72C64 98 114 120 186 112', 'M112 46C126 26 140 18 152 34C162 26 176 34 186 50', 'M24 100C32 86 40 84 48 100', 'M126 66H138V78H126Z'],
    seal: ['M66 24H134V116H66Z', 'M72 30H128V110H72Z'],
    letter: ['M46 86L112 66L164 88L96 112Z', 'M78 92L128 76', 'M90 98L140 82', 'M70 56C72 82 112 82 114 56', 'M70 56C82 62 102 62 114 56C102 50 82 50 70 56', 'M92 42C86 34 98 28 92 16'],
    twocups: ['M52 52L60 102H84L92 52', 'M52 52C62 58 82 58 92 52C82 46 62 46 52 52', 'M112 58L119 104H141L148 58', 'M112 58C122 64 138 64 148 58C138 52 122 52 112 58', 'M70 40C62 30 78 26 70 12', 'M130 46C122 36 138 32 130 18', 'M16 110C56 100 80 116 118 108S164 106 188 110']
  };
  const PAGES = ['bell', 'tank', 'boat', 'clocks', 'lost', 'dots', 'book', 'mic', 'cups', 'frames', 'cupone', 'tally', 'tower', 'grid', 'rings', 'frames', 'rope', 'page', 'nail', 'speaker', 'bell', 'rings', 'meet', 'meet', 'third', 'envelope', 'book', 'mic', 'boat', 'chairs', 'stone', 'files', 'river', 'nail', 'seal', 'letter', 'tank', 'boat', 'twocups', 'cups'];

  const rng = s => () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0, ((s ^ s >>> 13) >>> 0) / 4294967296);
  const NS = 'http://www.w3.org/2000/svg', pts = {};
  const sample = d => pts[d] ??= (() => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); const L = p.getTotalLength(), n = Math.max(1, Math.round(L / 1.1)); return Array.from({ length: n + 1 }, (_, i) => { const q = p.getPointAtLength(L * i / n); return [q.x, q.y]; }); })();

  const brush = (c, list, ink, a, r) => {
    list.forEach(d => {
      const P = sample(d), n = P.length, w0 = 1.5 + r() * 1.5, ph = r() * 9;
      c.fillStyle = ink;
      for (let i = 0; i < n; i += 9) { /* 번진 먹 */
        const g = c.createRadialGradient(...P[i], 0, ...P[i], 13); g.addColorStop(0, ink); g.addColorStop(1, ink + '00');
        c.globalAlpha = a * .045; c.fillStyle = g; c.fillRect(P[i][0] - 13, P[i][1] - 13, 26, 26);
      }
      c.fillStyle = ink;
      for (let i = 0; i < n; i++) {
        const t = n > 1 ? i / (n - 1) : .5, press = .45 + .75 * Math.sin(Math.PI * Math.min(1, t * 1.15 + .06)) + .18 * Math.sin(i * .11 + ph), dry = t > .72 && r() < (t - .72) * 1.9;
        const w = Math.max(.35, w0 * press) * (n < 4 ? 1.5 : 1);
        c.globalAlpha = a * (dry ? .16 : .62); c.beginPath(); c.ellipse(P[i][0] + (r() - .5) * .35, P[i][1] + (r() - .5) * .35, w, w * .8, .6, 0, 7); c.fill();
      }
    });
    c.globalAlpha = 1;
  };
  const beam = (c, list, col, a) => {
    c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = c.fillStyle = col;
    list.forEach(d => {
      const p = new Path2D(d), P = sample(d);
      c.globalAlpha = a * .13; c.lineWidth = 6; c.stroke(p); c.globalAlpha = a * .22; c.lineWidth = 3; c.stroke(p);
      c.globalAlpha = a; c.lineWidth = .9; c.stroke(p);
      for (let i = 0; i < P.length; i += 26) c.fillRect(P[i][0] - 1.3, P[i][1] - 1.3, 2.6, 2.6);
    });
    c.globalAlpha = a * .5; c.lineWidth = .6;
    [[4, 4, 1, 1], [196, 4, -1, 1], [4, 136, 1, -1], [196, 136, -1, -1]].forEach(([x, y, i, j]) => { c.beginPath(); c.moveTo(x + 9 * i, y); c.lineTo(x, y); c.lineTo(x, y + 9 * j); c.stroke(); });
    c.globalAlpha = 1;
  };
  const canvas = (w, h) => { const k = Math.min(2, devicePixelRatio || 1), e = document.createElement('canvas'); e.width = Math.max(1, w * k); e.height = Math.max(1, h * k); e.setAttribute('aria-hidden', 'true'); const c = e.getContext('2d'); c.scale(k, k); return [e, c]; };

  /* n장의 그림. m: 섞인 정도(0~1) */
  const scene = (n, own, m, pal, w, h) => {
    const [e, c] = canvas(w, h), k = Math.min(w / 200, h / 140), list = M[PAGES[n]];
    c.translate((w - 200 * k) / 2, (h - 140 * k) / 2); c.scale(k, k);
    const mine = 1 - m * .3, other = m < .1 ? 0 : .15 + m * .6, A = own === 'h' ? mine : other, B = own === 'h' ? other : mine;
    if (A) { c.save(); if (m > .1) c.translate(-1.4, .8); brush(c, list, pal.ink, A, rng(n * 77 + 5)); c.restore(); }
    if (B) { c.save(); if (m > .1) c.translate(1.4, -.8); beam(c, list, pal.beam, B); c.restore(); }
    if (PAGES[n] === 'seal') { /* 장부에서 읽은 이름 */
      c.fillStyle = pal.seal; c.globalAlpha = .9; c.font = '40px "OS Brush"'; c.textAlign = 'center'; c.fillText('혜', 100, 64); c.fillText('담', 100, 102); c.globalAlpha = 1;
    }
    if (own === 'h' && m < .5) { c.fillStyle = pal.seal; c.globalAlpha = .82; c.fillRect(176, 116, 13, 13); c.globalAlpha = .9; c.strokeStyle = pal.bg; c.lineWidth = 1.2; c.beginPath(); c.moveTo(179, 119.5); c.lineTo(186, 119.5); c.moveTo(182.5, 119.5); c.lineTo(182.5, 126); c.moveTo(179, 126); c.lineTo(186, 126); c.stroke(); }
    return e;
  };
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
  window.OUTSIDE_ART = { scene, horizon, fibre };
})();
