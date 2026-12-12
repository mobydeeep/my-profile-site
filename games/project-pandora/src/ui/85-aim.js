// ui/85-aim.js — part of one shared scope: build.py joins ui/*.js in name order inside the IIFE opened in 00-core.js
// ---------- choosing a spot on the map for an order or a power, and the flash when a power lands ----------
// aim = { type: 'cmd' | 'miracle', key, pid, hover: [x, y], bad }
let aim = null;
const jo = (w, a, b) => { const c = w.charCodeAt(w.length - 1); return w + ((c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28) ? a : b); };
const AIM_TEXT = {
  go: (p) => `${jo(p.name, '을', '를')} 보낼 곳을 지도에서 누르세요`, found: (p) => `${jo(p.name, '이', '가')} 새 마을을 세울 풀밭을 누르세요`,
  smite: () => '벼락이 떨어질 곳을 누르세요 (사람을 누르면 그 사람에게)', wisdom: () => '지혜를 받을 마을 근처를 누르세요', plague: () => '벌을 받을 마을을 누르세요',
  discord: () => '불화가 시작될 마을을 누르세요', meteor: () => '별이 떨어질 곳을 누르세요', land: () => '손볼 땅을 누르세요', vgo: () => '마을 사람들을 모을 곳을 누르세요',
};
function aimBar() {
  let bar = document.getElementById('aim-bar');
  if (!aim) { if (bar) bar.remove(); return; }
  if (!bar) { bar = document.createElement('div'); bar.id = 'aim-bar'; bar.setAttribute('role', 'status'); document.body.appendChild(bar); }
  const p = aim.type === 'cmd' && aim.pid != null && P.byId(aim.pid), f = AIM_TEXT[aim.type === 'vcmd' ? 'vgo' : aim.key];
  bar.innerHTML = `<span>🎯 ${esc(f ? f(p || { name: '그 사람' }) : '지도에서 곳을 누르세요')}</span><button class="btn" id="aim-cancel">취소</button>`;
}
function startAim(type, key, pid) {
  aim = { type, key, pid, hover: null };
  if (innerWidth < 720) closePanel();   // the window would hide the map on a phone
  aimBar();
}
function endAim() { aim = null; aimBar(); }
document.addEventListener('click', (e) => { if (e.target.id === 'aim-cancel') { endAim(); toast('취소했습니다.'); } });
view.addEventListener('pointermove', (e) => {
  if (!aim || e.pointerType === 'touch') return;
  const r = view.getBoundingClientRect(), [wx, wy] = toWorld(e.clientX - r.left, e.clientY - r.top), x = Math.floor(wx / S), y = Math.floor(wy / S);
  aim.hover = [x, y]; aim.bad = !(x >= 0 && y >= 0 && x < P.MAP_W && y < P.MAP_H) || (aim.type === 'miracle' && !P.miracleCan(aim.key, sel, [x, y]));
});
// returns true when the tap was used for aiming
function aimTap(wx, wy, person) {
  if (!aim) return false;
  const x = Math.floor(wx / S), y = Math.floor(wy / S);
  if (!(x >= 0 && y >= 0 && x < P.MAP_W && y < P.MAP_H)) { toast('지도 밖입니다.'); return true; }
  const a = aim;
  if (a.type === 'cmd') {
    const ok = P.command(a.pid, a.key, x, y);
    if (ok) { endAim(); fx('ring', x, y); toast(a.key === 'found' ? '새 마을이 세워졌습니다!' : `길을 나섭니다. 닿으면 소식으로 알려 드려요.`); feed(); if (panel) renderPanel(false); }
    else toast(a.key === 'found' ? '여기엔 세울 수 없습니다. 풀밭이어야 하고, 다른 마을과 8칸 넘게 떨어져야 합니다.' : '그곳에는 갈 수 없습니다. 물이나 막힌 곳인지 보세요.');
    return true;
  }
  if (a.type === 'vcmd') {
    if (P.villageCommand(a.pid, a.key, x, y)) { endAim(); fx('ring', x, y); toast('마을 사람들이 그곳으로 모입니다.'); feed(); } else toast('그곳으로는 모을 수 없습니다.');
    return true;
  }
  const target = a.key === 'smite' && person ? person.id : sel;
  if (!P.miracleCan(a.key, target, [x, y])) { toast('그곳에는 이 손길을 내릴 수 없습니다.'); return true; }
  saveSlot(`갈림길: ${P.MIRACLES[a.key].name} 직전`);
  if (P.miracle(a.key, a.key === 'smite' ? (person ? person.id : null) : target, [x, y])) {
    endAim(); fx(a.key, x, y); feed(); if (panel) renderPanel(false);
    if (['land', 'meteor'].includes(a.key)) { rebuildTerrain(); MINI.day = -1; }
  } else toast('지금은 내릴 수 없습니다.');
  return true;
}
// ---------- effects: lightning, a falling star, a ring where an order points ----------
const fxs = [];
let shake = 0;
function fx(kind, x, y) {
  fxs.push({ kind, x, y, t0: performance.now() });
  if (kind === 'smite') { shake = 10; if (snd.on && snd.ac) try { tone(90, 30, .9, .6, 'sawtooth', 0, snd.fx); tone(60, 20, 1.2, .4, 'square', .05, snd.fx); } catch { } }
  if (kind === 'meteor') { shake = 16; if (snd.on && snd.ac) try { tone(900, 60, 1.1, .35, 'sine', 0, snd.fx); tone(70, 25, 1, .6, 'sawtooth', .5, snd.fx); } catch { } }
}
function drawFx(t, ox, oy, k) {
  // seen from afar: what is happening in each town, big enough to notice when zoomed out
  if (cam.z < 2.4) for (const v of P.W.vils) {
    if (!v.alive) continue; const sx = ox + (v.x * S + 8) * k, sy = oy + (v.y * S) * k;
    if (sx < -80 || sy < -120 || sx > view.width + 80 || sy > view.height + 80) continue;
    const z = Math.max(1.8, k) * dpr / Math.max(1, dpr);
    if (v.fest) {   // a feast: lanterns in old times, fireworks later
      const era = P.ERAS.indexOf(Art.eraOf(v, P));
      for (let j = 0; j < 4; j++) { const ph = ((t / 1500 + j / 4 + v.id * .13) % 1), bx = sx + Math.sin(j * 2.1 + v.id) * 18 * z, by = sy - 20 * z - ph * 30 * z;
        if (era >= 3) { const r = ph * 14 * z; ctx.strokeStyle = `hsla(${(j * 90 + v.id * 40) % 360},90%,65%,${1 - ph})`; ctx.lineWidth = 1.5 * dpr; for (let a = 0; a < 8; a++) { ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a * .785) * r, by + Math.sin(a * .785) * r); ctx.stroke(); } }
        else { ctx.fillStyle = `rgba(255,190,90,${.9 - ph * .6})`; ctx.fillRect(bx - 2 * z, by - 3 * z, 4 * z, 5 * z); } }
    }
    if ((P.W.wars || []).some(w => !w.over && (w.a === v.id || w.b === v.id))) {   // war: smoke and crossed blades
      for (let j = 0; j < 4; j++) { const q = ((t / 1800 + j / 4) % 1); ctx.fillStyle = `rgba(60,50,50,${.6 * (1 - q)})`; ctx.beginPath(); ctx.arc(sx + (j - 1.5) * 8 * z, sy - 10 * z - q * 34 * z, (5 + q * 9) * z, 0, Math.PI * 2); ctx.fill(); }
      ctx.font = `bold ${Math.round(16 * z)}px sans-serif`; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.strokeText('⚔', sx, sy - 40 * z); ctx.fillStyle = `rgba(255,90,80,${.7 + Math.sin(t / 250) * .3})`; ctx.fillText('⚔', sx, sy - 40 * z);
    }
    if (P.W.prayer && P.W.prayer.v === v.id) {   // a prayer: a column of light rising
      const g = ctx.createLinearGradient(0, sy - 120 * z, 0, sy); g.addColorStop(0, 'rgba(255,240,170,0)'); g.addColorStop(1, `rgba(255,240,170,${.35 + Math.sin(t / 400) * .1})`);
      ctx.fillStyle = g; ctx.fillRect(sx - 9 * z, sy - 140 * z, 18 * z, 140 * z); ctx.font = `${Math.round(14 * z)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('🙏', sx, sy - 36 * z);
    }
    if (P.W.crisis && (P.W.crisis.v === v.id || P.W.crisis.a === v.id)) { const r = (22 + ((t / 30) % 30)) * z; ctx.strokeStyle = `rgba(255,120,90,${1 - ((t / 30) % 30) / 30})`; ctx.lineWidth = 2 * dpr; ctx.beginPath(); ctx.arc(sx, sy - 6 * z, r, 0, Math.PI * 2); ctx.stroke(); }
    if (v.campaign) { ctx.font = `${Math.round(14 * z)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('🗳', sx + 16 * z, sy - 30 * z); }
    if ((v.unrest || 0) >= 60) { ctx.font = `bold ${Math.round(12 * z)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#ff8a6a'; ctx.fillText('!!', sx - 16 * z, sy - 30 * z); }
  }
  for (const f of P.W.fires || []) { if (cam.z >= 2.4) break; const b = P.W.blds.find(x => x.id === f.b); if (!b) continue; const sx = ox + (b.x * S + 8) * k, sy = oy + (b.y * S) * k, g = ctx.createRadialGradient(sx, sy, 0, sx, sy, 30 * k); g.addColorStop(0, `rgba(255,140,40,${.7 + Math.sin(t / 120) * .2})`); g.addColorStop(1, 'rgba(255,90,20,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, 30 * k, 0, Math.PI * 2); ctx.fill(); }
  // houses on fire: flickering tongues and a column of smoke, so a fire can be found by eye
  for (const f of P.W.fires || []) {
    const b = P.W.blds.find(x => x.id === f.b); if (!b) continue;
    const sx = ox + (b.x * S + 8) * k, sy = oy + (b.y * S) * k;
    if (sx < -60 || sy < -80 || sx > view.width + 60 || sy > view.height + 60) continue;
    for (let j = 0; j < 7; j++) { const ph = t / 90 + j * 1.7, fx2 = sx + Math.sin(ph) * 7 * k + (j - 3) * 3 * k, h = (8 + (Math.sin(ph * 1.3) + 1) * 6) * k;
      ctx.fillStyle = j % 2 ? 'rgba(255,200,60,.85)' : 'rgba(240,90,30,.85)'; ctx.beginPath(); ctx.moveTo(fx2 - 3 * k, sy); ctx.lineTo(fx2, sy - h); ctx.lineTo(fx2 + 3 * k, sy); ctx.fill(); }
    for (let j = 0; j < 5; j++) { const q = ((t / 1400 + j / 5) % 1); ctx.fillStyle = `rgba(80,80,90,${.45 * (1 - q)})`; ctx.beginPath(); ctx.arc(sx + Math.sin(q * 6 + j) * 6 * k, sy - 20 * k - q * 50 * k, (4 + q * 8) * k, 0, Math.PI * 2); ctx.fill(); }
  }
  for (let i = fxs.length - 1; i >= 0; i--) {
    const f = fxs[i], age = t - f.t0, sx = ox + (f.x * S + 8) * k, sy = oy + (f.y * S + 8) * k;
    if (age > 1400) { fxs.splice(i, 1); continue; }
    if (f.kind === 'smite' && age < 500) {   // a white flash and a jagged bolt from the top of the screen
      ctx.fillStyle = `rgba(255,255,255,${.5 * (1 - age / 500)})`; ctx.fillRect(0, 0, view.width, view.height);
      ctx.strokeStyle = '#fffbe0'; ctx.lineWidth = 3 * dpr; ctx.beginPath(); let bx = sx, by = 0; ctx.moveTo(bx, by);
      for (let j = 1; j <= 8; j++) { by = sy * j / 8; bx = sx + (j < 8 ? ((f.t0 * 7 + j * 131) % 40 - 20) * dpr : 0); ctx.lineTo(bx, by); } ctx.stroke();
    } else if (f.kind === 'meteor' && age < 900) {   // a streak falling in from the upper left, then a burst
      const q = Math.min(1, age / 500), hx = sx - (1 - q) * 300 * dpr, hy = sy - (1 - q) * 300 * dpr;
      ctx.strokeStyle = 'rgba(255,200,120,.9)'; ctx.lineWidth = 4 * dpr; ctx.beginPath(); ctx.moveTo(hx - 60 * dpr, hy - 60 * dpr); ctx.lineTo(hx, hy); ctx.stroke();
      if (q >= 1) { const r = (age - 500) / 400 * 60 * k; ctx.fillStyle = `rgba(255,170,80,${.6 * (1 - (age - 500) / 400)})`; ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill(); }
    } else if (f.kind === 'plague' || f.kind === 'discord') {
      ctx.fillStyle = f.kind === 'plague' ? `rgba(120,200,80,${.35 * (1 - age / 1400)})` : `rgba(180,60,200,${.3 * (1 - age / 1400)})`; ctx.beginPath(); ctx.arc(sx, sy, (20 + age / 20) * k, 0, Math.PI * 2); ctx.fill();
    } else {   // a golden ring that widens and fades
      ctx.strokeStyle = `rgba(255,230,120,${1 - age / 1400})`; ctx.lineWidth = 2 * dpr; ctx.beginPath(); ctx.arc(sx, sy, (6 + age / 30) * k, 0, Math.PI * 2); ctx.stroke();
    }
  }
}
