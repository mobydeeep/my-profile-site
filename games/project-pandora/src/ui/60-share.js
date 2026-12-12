// ui/60-share.js — part of one shared scope: build.py joins ui/*.js in name order inside the IIFE opened in 00-core.js
// ---------- sharing: a picture card, a book of the world's history, a link to the same land ----------
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
const worldLink = () => { const o = P.W.opts || {}; return `${location.href.split('#')[0]}#seed=${P.W.seed}&tel=${P.W.teller || 'classic'}&size=${o.size || 'normal'}&shape=${o.shape || 'continent'}&start=${o.start || 'normal'}`; };
function copyLink() {
  const url = worldLink(), m = $('#share-msg');
  const ok = () => { if (m) m.textContent = '링크를 복사했습니다. 이 링크로 열면 같은 씨앗이 채워진 채로 시작합니다.'; };
  if (navigator.clipboard) navigator.clipboard.writeText(url).then(ok, () => { if (m) m.textContent = url; }); else if (m) m.textContent = url;
}
function sceneCard() {
  const W = P.W, cw = 1200, ch = 675, c = document.createElement('canvas'); c.width = cw; c.height = ch; const g = c.getContext('2d');
  const k = Math.max(cw / view.width, ch / view.height), w = view.width * k, h = view.height * k;
  g.imageSmoothingEnabled = false; g.drawImage(view, (cw - w) / 2, (ch - h) / 2, w, h);
  const grad = g.createLinearGradient(0, ch - 230, 0, ch); grad.addColorStop(0, 'rgba(6,8,28,0)'); grad.addColorStop(.35, 'rgba(6,8,28,.85)'); grad.addColorStop(1, 'rgba(6,8,28,.95)');
  g.fillStyle = grad; g.fillRect(0, ch - 230, cw, 230);
  const vs = W.vils.filter(v => v.alive), top = vs.reduce((a, v) => Math.max(a, P.ERAS.indexOf(Art.eraOf(v, P))), 0), yn = W.years.slice(-1)[0];
  const ev = W.events.filter(e => e.imp >= 3).slice(-1)[0];
  g.fillStyle = '#ffe58a'; g.font = 'bold 22px sans-serif'; g.fillText('PROJECT PANDORA', 36, ch - 150);
  g.fillStyle = '#ffffff'; g.font = 'bold 34px sans-serif'; g.fillText(`세계력 ${P.yearOf(P.day())}년 · ${P.ERA_NAMES[P.ERAS[top]]} 시대`, 36, ch - 108);
  g.fillStyle = '#cfd6ff'; g.font = '20px sans-serif'; g.fillText(`인구 ${P.alive().length}명 · 마을 ${vs.length}곳${yn && yn.name ? ` · 지난해는 「${yn.name}」` : ''}`, 36, ch - 74);
  if (ev) { g.fillStyle = '#aab2e0'; g.font = '17px sans-serif'; const t = ev.text.length > 64 ? ev.text.slice(0, 62) + '…' : ev.text; g.fillText(t, 36, ch - 44); }
  g.fillStyle = '#7a82b0'; g.font = '14px sans-serif'; g.textAlign = 'right'; g.fillText(`씨앗 ${W.seed}`, cw - 30, ch - 20);
  c.toBlob(b => b && download(b, `판도라 장면 ${P.yearOf(P.day())}년.png`), 'image/png');
}
function historyBook() {
  const W = P.W, E = (t) => esc(t), yr = P.yearOf(P.day());
  // chapters follow the most advanced age the world had reached; each year gives its name and its biggest happenings
  const H = W.hist || [], chapters = [];
  const firstY = H.length ? H[0].y : yr, old = P.allEvents().filter(e => e.imp >= 3 && P.yearOf(e.d) < firstY);
  for (const h of H) {
    const top = h.v.reduce((a, v) => Math.max(a, v[3]), 0), yn = W.years.find(y => y.y === h.y);
    let c = chapters[chapters.length - 1];
    const cyc = 1 + (W.cycles || []).filter(x => x.y < h.y).length;
    if (!c || c.era !== top || c.cyc !== cyc) { c = { era: top, cyc, title: `${(W.cycles || []).length ? `제${cyc}문명 · ` : ''}${P.ERA_NAMES[P.ERAS[top]]} 시대`, from: h.y, to: h.y, years: [] }; chapters.push(c); }
    c.to = h.y; c.years.push({ y: h.y, name: yn && yn.name, pop: h.v.reduce((a, v) => a + v[2], 0), vils: h.v.length, evs: (h.e || []).map(e => e[3]) });
  }
  if (old.length || !chapters.length) chapters.unshift({ title: '기록이 남기 전', from: old.length ? P.yearOf(old[0].d) : 1, to: firstY - 1, years: [...new Set(old.map(e => P.yearOf(e.d)))].map(y => ({ y, name: (W.years.find(x => x.y === y) || {}).name, evs: old.filter(e => P.yearOf(e.d) === y).map(e => e.text) })) });
  let h = `<!DOCTYPE html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>판도라 역사책 — 씨앗 ${W.seed}</title>
<style>body{font:17px/1.8 Georgia,'Nanum Myeongjo',serif;max-width:720px;margin:40px auto;padding:0 20px;color:#2a2418;background:#f6f0e2}h1{font-size:34px;margin-bottom:0}h2{margin-top:2.2em;border-bottom:1px solid #c8b890;padding-bottom:4px}h3{margin:1.4em 0 .2em}.meta{color:#7a6a50}.y{color:#8a6a30;font-weight:bold;margin-right:.5em}p{margin:.4em 0}ul{padding-left:1.2em}</style>
<h1>판도라 역사책</h1><p class="meta">씨앗 ${W.seed} · 세계력 1년부터 ${yr}년까지 · 지금 ${P.alive().length}명이 ${W.vils.filter(v => v.alive).length}곳에 살고 있다</p>`;
  h += `<h2>차례</h2><ul>${chapters.map((c, i) => `<li>${i + 1}장. ${E(c.title)} (${c.from}–${c.to}년)</li>`).join('')}${(W.cycles || []).length ? '<li>문명의 흥망</li>' : ''}<li>영웅 열전</li>${(W.lines || []).length || W.line ? '<li>대를 이은 이야기</li>' : ''}<li>가문들</li><li>신앙과 사상</li>${(W.relics || []).length ? '<li>옛 물건과 박물관</li>' : ''}<li>기록</li></ul>`;
  chapters.forEach((c, i) => {
    const first = c.years[0], last = c.years[c.years.length - 1];
    h += `<h2>${i + 1}장. ${E(c.title)} <small class="meta">${c.from}–${c.to}년</small></h2>`;
    if (first && first.pop != null) h += `<p class="meta">${first.pop}명, 마을 ${first.vils}곳에서 시작해 ${last.pop}명, 마을 ${last.vils}곳이 되었다.</p>`;
    for (const y of c.years) { if (!y.evs.length && !y.name) continue; h += `<h3>${y.y}년${y.name ? ` 「${E(y.name)}」` : ''}</h3>${y.evs.map(t => `<p>${E(t)}</p>`).join('')}`; }
  });
  if ((W.cycles || []).length) {
    h += `<h2>문명의 흥망</h2>`;
    for (const c of W.cycles) h += `<p><span class="y">${c.y}년</span>제${c.n}문명이 「${E(c.name)}」로 무너졌다. 그때 이 세계에는 ${c.peak}명이 살고 있었다. 살아남은 이들은 불과 도구와 농사만을 기억한 채 다시 시작했다.</p>`;
    h += `<p>지금은 제${W.cycles.length + 1}문명이다.</p>`;
  }
  h += `<h2>영웅 열전</h2>`;
  for (const hr of W.heroes || []) { const p = P.byId(hr.id), v = W.vils.find(x => x.id === hr.vil); h += `<h3>${E(hr.name)} <small class="meta">${v ? E(v.name) : ''} · ${P.yearOf(hr.d)}년에 떠남</small></h3><p>${E(p ? (p.story || P.lifeStory(p)) : '이야기는 전해지지 않는다.')}</p>`; }
  if (!(W.heroes || []).length) h += `<p>아직 영웅으로 기억되는 이는 없다.</p>`;
  const lines = [...(W.lines || []), ...(W.line && !W.line.over ? [W.line] : [])];
  if (lines.length) {
    h += `<h2>대를 이은 이야기</h2>`;
    for (const L of lines) { const names = L.ids.map(id => P.byId(id)).filter(Boolean); h += `<p>${names.map((p, i) => `${i ? `→ ${E((L.how || [])[i] || '')} ` : ''}${E(p.name)}`).join(' ')} <span class="meta">(${L.gen}대, ${Math.floor(((L.end ?? P.day()) - L.start) / P.DPY)}년${L.over ? '' : ', 이어지는 중'})</span></p>`; }
  }
  h += `<h2>가문들</h2>`;
  for (const c of (W.clans || []).filter(c => c.fame >= 2 || c.leaders >= 2).sort((a, b) => b.fame - a.fame).slice(0, 12)) { const f = P.byId(c.founder); h += `<h3>${E(c.name)} 가문</h3><p>${P.yearOf(c.d)}년${f ? `, ${E(f.name)}에게서` : ''} 시작되었다. 이름 ${c.fame}, 지도자 ${c.leaders}명.${c.out ? ` ${P.yearOf(c.endD)}년에 대가 끊겼다.` : ` 지금 ${P.alive().filter(p => p.clan === c.id).length}명이 그 이름을 잇는다.`}</p>`; }
  h += `<h2>신앙과 사상</h2>`;
  for (const m of W.myths.filter(m => W.vils.some(v => v.alive && v.faith === m.id) || m.believers.length >= 2).slice(-12)) h += `<h3>'${E(m.name)}'</h3><p>${E(m.story)} 금기: ${E(m.taboo.text)}. 지금 ${W.vils.filter(v => v.alive && v.faith === m.id).length}곳이 섬긴다.</p>`;
  const ideas = {}; for (const v of W.vils) if (v.alive && v.idea) ideas[v.idea] = (ideas[v.idea] || 0) + 1;
  if (Object.keys(ideas).length) h += `<p>사상: ${Object.entries(ideas).map(([k, n]) => `${P.IDEAS[k].name} ${n}곳`).join(', ')}.</p>`;
  if ((W.relics || []).length) {
    h += `<h2>옛 물건과 박물관</h2>`;
    const byV = {}; for (const r of W.relics) (byV[r.vil] = byV[r.vil] || []).push(r);
    for (const [vid, rs] of Object.entries(byV)) { const v = W.vils.find(x => x.id === +vid); h += `<p><b>${v ? E(v.name) : '사라진 마을'}</b>${v && v.museum ? ` <span class="meta">(박물관, ${P.yearOf(v.museum)}년)</span>` : ''}: ${rs.map(r => `'${E(r.name)}' (옛 ${E(r.fromName)}, ${r.y}년)`).join(', ')}</p>`; }
  }
  const S = W.stats || {};
  h += `<h2>기록</h2><ul>${S.peak ? `<li>가장 많았던 인구: ${S.peak.n}명 (${S.peak.y}년)</li>` : ''}${S.oldest ? `<li>가장 오래 산 사람: ${E(S.oldest.name)}, ${S.oldest.age}세 (${S.oldest.y}년)</li>` : ''}${S.mostKids ? `<li>아이를 가장 많이 둔 사람: ${E(S.mostKids.name)}, ${S.mostKids.n}명</li>` : ''}${Object.keys(S.causes || {}).length ? `<li>가장 많이 떠난 까닭: ${Object.entries(S.causes).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${E(k)} ${n}명`).join(', ')}</li>` : ''}<li>전쟁 ${W.wars.length}번, 영웅 ${(W.heroes || []).length}명, 동상 ${W.blds.filter(b => b.type === 'statue').length}개</li></ul>`;
  const ach = W.ach || {}; const got = P.ACH.filter(a => ach[a[0]] != null);
  if (got.length) h += `<h2>이 세계가 이룬 것</h2><ul>${got.map(a => `<li>${ach[a[0]]}년 — ${E(a[1])}: ${E(a[2])}</li>`).join('')}</ul>`;
  h += `<p class="meta" style="margin-top:3em">PROJECT PANDORA에서 ${new Date().toLocaleDateString('ko-KR')}에 엮음.</p></html>`;
  download(new Blob([h], { type: 'text/html' }), `판도라 역사책 씨앗${W.seed} ${yr}년.html`);
}
// ---------- a few seconds of the world as a moving picture (a small GIF encoder, no libraries) ----------
function gifEncode(frames, w, h, delayCs) {
  const out = []; const b = (x) => out.push(x & 255), w16 = (x) => { b(x); b(x >> 8); }, str = (t) => { for (const c of t) b(c.charCodeAt(0)); };
  // a palette made from the colours actually on screen: count 15-bit colours, keep the 255 most used (index 255 = "same as before")
  const hist = new Uint32Array(32768);
  for (const px of frames) for (let j = 0; j < px.length; j += 16) hist[((px[j] >> 3) << 10) | ((px[j + 1] >> 3) << 5) | (px[j + 2] >> 3)]++;
  const used = []; for (let c = 0; c < 32768; c++) if (hist[c]) used.push(c);
  used.sort((a, c) => hist[c] - hist[a]);
  const pal = used.slice(0, 255).map(c => [((c >> 10) & 31) * 8 + 4, ((c >> 5) & 31) * 8 + 4, (c & 31) * 8 + 4]);
  while (pal.length < 256) pal.push([0, 0, 0]);
  const near = new Int16Array(32768).fill(-1);
  const look = (c) => { if (near[c] >= 0) return near[c]; const r = ((c >> 10) & 31) * 8 + 4, g = ((c >> 5) & 31) * 8 + 4, bl = (c & 31) * 8 + 4; let best = 0, bd = 1e9; for (let i = 0; i < 255; i++) { const p = pal[i], d = (p[0] - r) ** 2 * 3 + (p[1] - g) ** 2 * 4 + (p[2] - bl) ** 2 * 2; if (d < bd) { bd = d; best = i; } } near[c] = best; return best; };
  str('GIF89a'); w16(w); w16(h); b(0xf7); b(0); b(0); for (const [r, g, bl] of pal) { b(r); b(g); b(bl); }
  str('!'); b(0xff); b(11); str('NETSCAPE2.0'); b(3); b(1); w16(0); b(0);
  let prev = null;
  for (const px of frames) {
    // keep the previous frame (disposal 1) and mark unchanged pixels transparent: long runs compress to almost nothing
    b(0x21); b(0xf9); b(4); b(prev ? 0x05 : 0x04); w16(delayCs); b(255); b(0);
    b(0x2c); w16(0); w16(0); w16(w); w16(h); b(0);
    const idx = new Uint8Array(w * h);
    for (let i = 0, j = 0; i < idx.length; i++, j += 4) {
      const k = look(((px[j] >> 3) << 10) | ((px[j + 1] >> 3) << 5) | (px[j + 2] >> 3));
      idx[i] = prev && prev[i] === k ? 255 : k;
    }
    if (prev) for (let i = 0; i < idx.length; i++) if (idx[i] !== 255) prev[i] = idx[i];
    if (!prev) prev = idx.slice();
    // LZW with 8-bit minimum code size, codes packed into sub-blocks of up to 255 bytes
    b(8); const bytes = []; let cur = 0, nb = 0; const emit = (code, size) => { cur |= code << nb; nb += size; while (nb >= 8) { bytes.push(cur & 255); cur >>>= 8; nb -= 8; } };
    const CLEAR = 256, END = 257; let dict = new Map(), next = 258, size = 9; emit(CLEAR, size);
    let prefix = idx[0];
    for (let i = 1; i < idx.length; i++) {
      const k = idx[i], key = prefix * 4096 + k;
      if (dict.has(key)) { prefix = dict.get(key); continue; }
      emit(prefix, size);
      if (next < 4096) { dict.set(key, next++); if (next > (1 << size) && size < 12) size++; }
      else { emit(CLEAR, size); dict = new Map(); next = 258; size = 9; }
      prefix = k;
    }
    emit(prefix, size); emit(END, size); if (nb > 0) bytes.push(cur & 255);
    for (let i = 0; i < bytes.length; i += 255) { const n = Math.min(255, bytes.length - i); b(n); for (let k = 0; k < n; k++) b(bytes[i + k]); }
    b(0);
  }
  b(0x3b); return new Uint8Array(out);
}
let gifBusy = false;
function recordGif() {
  if (gifBusy) return; gifBusy = true;
  closePanel(); if (!speed) setSpeed(2);
  const w = Math.min(480, Math.round(view.width / Math.max(1, view.width / 480))), h = Math.round(w * view.height / view.width);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false;
  const frames = []; toast('● 4초 동안 지금 화면을 담습니다…');
  const iv = setInterval(() => {
    g.drawImage(view, 0, 0, w, h); frames.push(g.getImageData(0, 0, w, h).data);
    if (frames.length >= 32) {
      clearInterval(iv);
      setTimeout(() => { try { const bytes = gifEncode(frames, w, h, 12); download(new Blob([bytes], { type: 'image/gif' }), `판도라 ${P.yearOf(P.day())}년.gif`); toast('움직이는 그림을 저장했습니다.'); } catch (e) { toast('움직이는 그림을 만들지 못했습니다.'); } gifBusy = false; }, 30);
    }
  }, 125);
}
// ---------- goals ever reached, across every world this browser has watched ----------
function goalsEver() { try { return new Set(JSON.parse(store.get('pandora.goals') || '[]')); } catch { return new Set(); } }
function goalToast() {
  const ks = P.takeAch ? P.takeAch() : []; if (!ks.length) return;
  const ever = goalsEver(); for (const k of ks) ever.add(k); store.set('pandora.goals', JSON.stringify([...ever]));
  for (const k of ks) { const a = P.ACH.find(x => x[0] === k); if (a) toast(`★ 도전 과제 달성 — ${a[1]}`); }
}
function toast(text) {
  let box = document.getElementById('toasts'); if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
  while (box.children.length >= 3) box.firstChild.remove();
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = text; box.appendChild(t);
  setTimeout(() => t.classList.add('out'), 3800); setTimeout(() => t.remove(), 4600);
}
// ---------- a short word the first time someone opens each new thing ----------
const HINTS = {
  clan: '가문 창: 족보 나무의 점을 누르면 그 사람에게 갑니다. 같은 가문끼리 혼인이 두 번이면 사돈, 피를 흘리면 원수가 됩니다.',
  faith: '신앙 창: 같은 신을 믿는 마을끼리는 가까워지고, 상인이 신앙을 다른 마을로 실어 나릅니다.',
  hand: '손길: 기적에는 대가가 따를 수 있습니다. 아래에서 도전 과제도 확인해 보세요.',
  replay: '역사 다시 보기: 아래 막대를 끌면 그해로 건너뛰고, ◀ ▶로 한 해씩 넘깁니다.',
  vil: '마을 창: 아래쪽 \'이웃과의 관계\'에서 동맹·교역·전쟁을 볼 수 있습니다.',
  person: '상태창: 생애 연표의 표시에 손을 올리면 그날 무슨 일이 있었는지 나옵니다.',
};
function hint(k) {
  let seen; try { seen = JSON.parse(store.get('pandora.hints') || '{}'); } catch { seen = {}; }
  if (seen[k] || !HINTS[k]) return;
  if (document.getElementById('guide')) return;   // the walk-through is talking; the little hints wait their turn
  seen[k] = 1; store.set('pandora.hints', JSON.stringify(seen)); toast(HINTS[k]);
}
