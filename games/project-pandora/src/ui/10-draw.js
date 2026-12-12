// ui/10-draw.js — part of one shared scope: build.py joins ui/*.js in name order inside the IIFE opened in 00-core.js
// ---------- drawing ----------
function personTool(p) {
  const a = p.act; if (!a) return '';
  if (a.type === 'hunt') return 'spear';
  if (a.at && a.work > 0) return { chop: 'axe', farm: 'hoe', build: 'hammer', fish: 'rod', forage: 'basket', quarry: 'hammer' }[a.type] || '';
  if (p.inv.food >= 1) return 'basket'; if (p.inv.wood >= 1) return 'wood';
  return '';
}
function draw(t) {
  const W = P.W; if (!W) return;
  const speech = [], season = P.seasonOf(P.day());
  Art.setSnow(season === 3 && W.climate.k !== 'hot');
  flushDirty();
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#2b5aa6'; ctx.fillRect(0, 0, view.width, view.height);
  if (sel && cam.follow) { const p = P.byId(sel); if (p && p.alive) { const fr = Math.min(1, acc); cam.x += ((p.fx + (p.x - p.fx) * fr) * S + 8 - cam.x) * .15; cam.y += ((p.fy + (p.y - p.fy) * fr) * S + 8 - cam.y) * .15; clampCam(); } }
  const shk = shake > 0 ? (shake--, shake) : 0;   // the ground jolts when a power lands
  const k = cam.z * dpr, ox = Math.round(view.width / 2 - cam.x * k + (shk ? (Math.random() - .5) * shk * dpr : 0)), oy = Math.round(view.height / 2 - cam.y * k + (shk ? (Math.random() - .5) * shk * dpr : 0));
  ctx.setTransform(k, 0, 0, k, ox, oy);
  ctx.drawImage(terrain, 0, 0);
  // visible window in tiles
  const [x0, y0] = toWorld(0, 0), [x1, y1] = toWorld(VW, VH);
  const tx0 = Math.max(0, Math.floor(x0 / S) - 1), ty0 = Math.max(0, Math.floor(y0 / S) - 1), tx1 = Math.min(P.MAP_W - 1, Math.ceil(x1 / S) + 1), ty1 = Math.min(P.MAP_H - 1, Math.ceil(y1 / S) + 2);
  // water sparkle
  const ft = Math.floor(t / 400);
  for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
    const i = y * P.MAP_W + x; if (W.tile[i] > 1) continue;
    const h = Art.hash(i * 3 + ft); if (h % 7) continue;
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(x * S + (h >> 3) % 13, y * S + (h >> 7) % 14, 2, 1);
  }
  // smoke and glow over burning mountains
  for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
    if (W.tile[y * P.MAP_W + x] !== P.T.VOLCANO) continue;
    const hot = W.active.eruption && Math.abs(W.active.eruption.x - x) + Math.abs(W.active.eruption.y - y) < 2;
    for (let k = 0; k < (hot ? 7 : 3); k++) {
      const ph = ((t / (hot ? 18 : 40) + k * 37) % 100) / 100, sx = x * S + 8 + Math.sin(ph * 6 + k) * 3 + ph * 6, sy = y * S + 1 - ph * (hot ? 40 : 22), r = 1 + ph * (hot ? 5 : 3);
      ctx.fillStyle = hot && k % 2 ? `rgba(255,140,60,${.7 * (1 - ph)})` : `rgba(${hot ? 70 : 150},${hot ? 60 : 146},${hot ? 64 : 150},${.6 * (1 - ph)})`;
      ctx.fillRect(Math.round(sx - r), Math.round(sy - r), Math.round(r * 2), Math.round(r * 2));
    }
  }
  // objects sorted by depth
  const night = P.isNight(), objs = [];
  for (const b of W.blds) if (b.x >= tx0 - 2 && b.x <= tx1 + 2 && b.y >= ty0 && b.y <= ty1 + 6) objs.push([b.y + .1, 'b', b]);
  for (const v of W.vils) if (v.alive && v.x >= tx0 - 2 && v.x <= tx1 + 2 && v.y >= ty0 - 2 && v.y <= ty1 + 2) objs.push([v.y, 'v', v]);
  const fr = Math.min(1, acc);
  for (const a of W.animals || []) if (a.x >= tx0 - 1 && a.x <= tx1 + 1 && a.y >= ty0 - 1 && a.y <= ty1 + 1) objs.push([a.fy + (a.y - a.fy) * fr + .15, 'a', a]);
  for (const sp of W.saplings || []) { const x = sp.i % P.MAP_W, y = (sp.i / P.MAP_W) | 0; if (W.tile[sp.i] === 3 && x >= tx0 && x <= tx1 && y >= ty0 && y <= ty1) objs.push([y, 's', [x, y]]); }
  const bmap = new Map(); for (const b of W.blds) bmap.set(b.id, b);
  for (const p of P.alive()) {
    if (p.x < tx0 - 1 || p.x > tx1 + 1 || p.y < ty0 - 1 || p.y > ty1 + 1) continue;
    if (p.act && p.act.type === 'sleep' && p.act.at && p.home >= 0) { const h = bmap.get(p.home); if (h && h.x === p.x && h.y === p.y) continue; }
    if (p.train && p.train.on) continue;   // inside the train
    objs.push([p.fy + (p.y - p.fy) * fr + .2, 'p', p]);
  }
  // boats on their water roads
  for (const bt of W.boats || []) {
    const end = bt.path.length - 1, tt = Math.max(0, Math.min(end, bt.t + (bt.wait > 0 || bt.idle ? 0 : bt.dir * .9 * fr))), i0 = Math.floor(tt), i1 = Math.min(end, i0 + 1), f = tt - i0, a0 = bt.path[i0], a1 = bt.path[i1];
    const x = (a0 % P.MAP_W) * (1 - f) + (a1 % P.MAP_W) * f, y = ((a0 / P.MAP_W) | 0) * (1 - f) + ((a1 / P.MAP_W) | 0) * f;
    if (x < tx0 - 1 || x > tx1 + 1 || y < ty0 - 1 || y > ty1 + 1) continue;
    objs.push([y + .1, 'boat', { x, y, left: (a1 % P.MAP_W) < (a0 % P.MAP_W) ? bt.dir > 0 : bt.dir < 0, bt }]);
  }
  // trains: an engine and two cars along the line
  for (const r of W.rails || []) {
    if (!r.done) continue;
    const end = r.path.length - 1, head = Math.max(0, Math.min(end, r.t + (r.wait > 0 || r.idle ? 0 : r.dir * P.TRAIN_SPEED * fr)));
    const cars = 3 + Math.min(2, Math.floor((r.now || 0) / 4));   // a fuller train runs longer
    for (let k = 0; k < cars; k++) {
      const tt = head - r.dir * k * 1.05; if (tt < 0 || tt > end) continue;
      const i0 = Math.floor(tt), i1 = Math.min(end, i0 + 1), f = tt - i0, a0 = r.path[i0], a1 = r.path[i1];
      const x = (a0 % P.MAP_W) * (1 - f) + (a1 % P.MAP_W) * f, y = ((a0 / P.MAP_W) | 0) * (1 - f) + ((a1 / P.MAP_W) | 0) * f;
      if (x < tx0 - 1 || x > tx1 + 1 || y < ty0 - 1 || y > ty1 + 1) continue;
      const nb = r.path[Math.min(end, i0 + 1)] === a0 ? r.path[Math.max(0, i0 - 1)] : r.path[Math.min(end, i0 + 1)];
      const horiz = Math.abs((nb % P.MAP_W) - (a0 % P.MAP_W)) >= Math.abs(((nb / P.MAP_W) | 0) - ((a0 / P.MAP_W) | 0));
      objs.push([y + .12, 't', { x, y, k, horiz, r }]);
    }
  }
  objs.sort((a, b) => a[0] - b[0]);
  const vilMap = new Map(W.vils.map(v => [v.id, v]));
  const occupied = new Set(); if (night) for (const p of P.alive()) if (p.home >= 0 && p.act && p.act.type === 'sleep') occupied.add(p.home);
  for (const [, kind, o] of objs) {
    if (kind === 'b') {
      const v = vilMap.get(o.vil);
      Art.buildingAny(ctx, o, v, P, o.x * S, o.y * S, Math.floor(t / 140), night && o.type !== 'fire' && (occupied.has(o.id) || o.type === 'shrine' || cityLit(v)));
    } else if (kind === 'a') {
      const a = o, wx = (a.fx + (a.x - a.fx) * fr) * S, wy = (a.fy + (a.y - a.fy) * fr) * S, mv = a.fx !== a.x || a.fy !== a.y;
      ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(wx + 4, wy + 14, 8, 2);
      ctx.drawImage(Art.animalSprite(a.k, a.dir, mv ? Math.floor(t / 180) % 2 : 0), Math.round(wx), Math.round(wy - 2));
    } else if (kind === 's') {
      Art.sapling(ctx, o[0] * S, o[1] * S);
    } else if (kind === 'boat') {
      const va = vilMap.get(o.bt.a); Art.boat(ctx, o.x * S, o.y * S, o.left, va ? P.ERAS.indexOf(Art.eraOf(va, P)) : 1, t);
    } else if (kind === 't') {
      const va = vilMap.get(o.r.a), vb = vilMap.get(o.r.b);
      const era = Math.max(P.ERAS.indexOf(Art.eraOf(va, P)), P.ERAS.indexOf(Art.eraOf(vb, P)));
      Art.trainCar(ctx, o.x * S, o.y * S, o.k, o.horiz, era, t);
    } else if (kind === 'v') {
      Art.stock(ctx, o, o.x * S, o.y * S); Art.banner(ctx, o, o.x * S, o.y * S - 4, t);
    } else {
      const p = o, wx = (p.fx + (p.x - p.fx) * fr) * S, wy = (p.fy + (p.y - p.fy) * fr) * S;
      const moving = p.fx !== p.x || p.fy !== p.y, working = p.act && p.act.at && p.act.work > 0 && p.act.type !== 'sleep' && p.act.type !== 'eat';
      const frame = moving ? 1 + (Math.floor(t / 160) % 2) : working ? (Math.floor(t / 220) % 2) : 0;
      if (p.id === sel) { ctx.fillStyle = 'rgba(255,230,90,.85)'; ctx.fillRect(wx + 3, wy + 15, 10, 1); ctx.fillRect(wx + 2, wy + 14, 1, 1); ctx.fillRect(wx + 13, wy + 14, 1, 1); }
      ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(wx + 4, wy + 14, 8, 2);
      const fv = p.act && p.act.type === 'fest' && p.act.at ? P.vilOf(p)?.fest : null;
      const dance = !!fv && fv.k !== 'funeral' && fv.k !== 'rain';
      const bounce = dance ? (Math.floor(t / 200 + p.id) % 2) * 2 : 0;
      const dfr = dance ? 1 + Math.floor(t / 260 + p.id) % 2 : frame;
      if (p.dog) { ctx.drawImage(Art.animalSprite('dog', p.dir === 1 ? 1 : 2, moving ? Math.floor(t / 150) % 2 : 0), Math.round(wx + (p.dir === 1 ? 9 : -9)), Math.round(wy + 2)); }
      const riding = p.ride && moving ? Art.drawRide(ctx, p.ride, Math.round(wx), Math.round(wy), p.dir, Math.floor(t / 120), p.id) : 0;
      const spr = Art.personSpriteAny(p, P, riding ? 0 : dfr, riding ? null : personTool(p), (moving && !riding) || dance, vilMap.get(p.vil)), top = Math.round(wy + 13 - spr.height) - bounce - (riding || 0);
      if (riding !== null) ctx.drawImage(spr, Math.round(wx), top);
      if (season === 3 && riding !== null && P.ageOf(p) >= 3) { ctx.fillStyle = ['#c83a3a', '#3a6ad8', '#e8b030', '#3aa86a', '#a05ad0'][p.id % 5]; ctx.fillRect(Math.round(wx) + 5, top + Math.round(spr.height * .42), 6, 2); }   // scarves in winter
      if (p.act && p.act.type === 'play' && p.act.data && p.act.data.kite) {   // a kite on a string, tugging in the wind
        const kx = Math.round(wx + 14 + Math.sin(t / 500 + p.id) * 4), ky = Math.round(top - 22 + Math.cos(t / 400 + p.id) * 3);
        ctx.strokeStyle = 'rgba(240,240,240,.7)'; ctx.lineWidth = .5; ctx.beginPath(); ctx.moveTo(Math.round(wx) + 10, top + 6); ctx.lineTo(kx + 3, ky + 6); ctx.stroke();
        ctx.fillStyle = ['#e23b52', '#3a7ad8', '#ffd23a', '#3aa86a'][p.id % 4]; ctx.beginPath(); ctx.moveTo(kx + 3, ky); ctx.lineTo(kx + 6, ky + 4); ctx.lineTo(kx + 3, ky + 8); ctx.lineTo(kx, ky + 4); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillRect(kx + 3, ky + 8, 1, 3); ctx.fillRect(kx + 2, ky + 11, 1, 2);
      }
      // who they are in the story, at a glance: a star for the famous, crossed blades for those with a sworn rival, a skull for the wicked
      if (cam.z >= 1.6 && !p.emote && !p.say) { const mk = p.rival != null ? ['⚔', '#ff7a6a'] : (p.thefts >= 2 || p.jail > P.day()) ? ['☠', '#c8c8d0'] : p.nick ? ['★', '#ffd76a'] : null;
        if (mk) { ctx.font = 'bold 8px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillText(mk[0], Math.round(wx + 8) + .5, top - 1.5); ctx.fillStyle = mk[1]; ctx.fillText(mk[0], Math.round(wx + 8), top - 2); } }
      if (p.say && !(p.say.d > 0) && cam.z >= 2) speech.push([p.say.t, wx + 8, top - 2, p.id === sel]);
      else if (p.emote && cam.z >= 1.5 && (p.emote !== 'z' || p.id === sel || (cam.z >= 4 && p.id % 3 === 0))) Art.balloonAny(ctx, p.emote, Math.round(wx + 7), top - 14);   // sleepers mostly keep their Zs to themselves
      else if (p.sick > 0 && Math.floor(t / 600) % 2) { ctx.fillStyle = '#7ac24a'; ctx.fillRect(Math.round(wx + 12), top - 2, 2, 2); }
    }
  }
  // night: darkness with warm light around fires and lived-in houses
  const h = P.hour(), ecl = W.eclipse && W.tick >= W.eclipse.t0 && W.tick <= W.eclipse.t1;
  const dark = Math.max(h >= 20 || h < 6 ? (h >= 21.5 || h < 4.5 ? .62 : .38) : h >= 18.5 ? .18 : h < 7 ? .2 : 0, ecl ? .58 : 0);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (dark > 0) {
    if (!draw.light) draw.light = Art.canvas(1, 1);
    const L = draw.light; if (L.width !== view.width || L.height !== view.height) { L.width = view.width; L.height = view.height; }
    const g = L.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, L.width, L.height);
    g.fillStyle = `rgba(10,14,46,${dark})`; g.fillRect(0, 0, L.width, L.height);
    g.globalCompositeOperation = 'destination-out';
    const glow = (wx, wy, r, a) => { const sx = ox + wx * k, sy = oy + wy * k, rr = r * k; const gr = g.createRadialGradient(sx, sy, 0, sx, sy, rr); gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(sx - rr, sy - rr, rr * 2, rr * 2); };
    for (const b of W.blds) {
      if (b.x < tx0 - 3 || b.x > tx1 + 3 || b.y < ty0 - 3 || b.y > ty1 + 6) continue;
      if (b.type === 'fire') glow(b.x * S + 8, b.y * S + 9, cityLit(vilMap.get(b.vil)) ? 30 : 46 + Math.sin(t / 120) * 3, .95);
      else if (occupied.has(b.id) || cityLit(vilMap.get(b.vil))) glow(b.x * S + 8, b.y * S + 6, b.type === 'house' || b.type === 'hut' ? 18 : 30, .8);
    }
    // street lamps along the roads of industrial-age towns and later
    const lamps = W.vils.filter(cityLit);
    if (lamps.length && W.road) for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
      const i = y * P.MAP_W + x; if (!W.road[i] || ((x * 7 + y * 13) % 5)) continue;
      if (lamps.some(v => Math.abs(v.x - x) + Math.abs(v.y - y) <= 14)) glow(x * S + 8, y * S + 8, 22, .75);
    }
    ctx.drawImage(L, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    for (const b of W.blds) if (b.type === 'fire') { const sx = ox + (b.x * S + 8) * k, sy = oy + (b.y * S + 9) * k, rr = 30 * k; const gr = ctx.createRadialGradient(sx, sy, 0, sx, sy, rr); gr.addColorStop(0, `rgba(255,150,60,${.25 * dark})`); gr.addColorStop(1, 'rgba(255,150,60,0)'); ctx.fillStyle = gr; ctx.fillRect(sx - rr, sy - rr, rr * 2, rr * 2); }
    ctx.globalCompositeOperation = 'source-over';
  }
  if (W.active.ash) { ctx.fillStyle = 'rgba(120,110,100,.22)'; ctx.fillRect(0, 0, view.width, view.height); }
  if ((W.smog || 0) > 15) { ctx.fillStyle = `rgba(110,104,96,${Math.min(.3, (W.smog - 15) / 250)})`; ctx.fillRect(0, 0, view.width, view.height); }
  if (W.comet && dark > .3) {
    const cx = view.width * .78, cy = view.height * .16, L = 90 * dpr;
    const gr = ctx.createLinearGradient(cx, cy, cx - L, cy - L * .45); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(160,200,255,0)');
    ctx.strokeStyle = gr; ctx.lineWidth = 3 * dpr; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx - L, cy - L * .45); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(cx - 2 * dpr, cy - 2 * dpr, 4 * dpr, 4 * dpr);
  }
  // the unknown: land nobody here has walked yet is an old map's blank, with a soft edge where knowledge ends
  if (W.seen) {
    const seen = W.seen, mw = P.MAP_W;
    for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
      const i = y * mw + x; if (seen[i]) continue;
      const sx = ox + x * S * k, sy = oy + y * S * k, sz = S * k + 1;
      const edge = (x > 0 && seen[i - 1]) || (x < mw - 1 && seen[i + 1]) || (y > 0 && seen[i - mw]) || (y < P.MAP_H - 1 && seen[i + mw]);
      ctx.fillStyle = edge ? 'rgba(46,40,58,.72)' : '#2b2536'; ctx.fillRect(sx, sy, sz, sz);
      if (!edge && ((x * 7 + y * 13) % 29 === 0)) { ctx.fillStyle = 'rgba(120,104,140,.25)'; ctx.fillRect(sx + S * k * .3, sy + S * k * .45, S * k * .4, Math.max(1, k)); }
    }
  }
  // seasons in the air: petals in spring, leaves in autumn; puddles after rain; a brown dusk under smog
  if (cam.z >= 1.5 && (season === 0 || season === 2) && W.weather !== '폭풍') {
    const n = season === 0 ? 18 : 26;
    for (let i = 0; i < n; i++) {
      const hh = Art.hash(i * 104729 + 7), x = ((hh % 1000) / 1000 * VW + Math.sin(t / 1300 + i) * 30 + t * .02) % VW, y = (((hh >> 10) % 1000) / 1000 * VH + t * .025) % VH;
      ctx.fillStyle = season === 0 ? 'rgba(255,190,215,.85)' : ['rgba(230,140,50,.85)', 'rgba(200,90,40,.85)', 'rgba(240,190,70,.85)'][i % 3];
      ctx.fillRect(((x % VW) + VW) % VW * dpr, y * dpr, 2 * dpr, (season === 0 ? 2 : 3) * dpr);
    }
  }
  if (W.weather === '비' || W.lastRain && P.day() - W.lastRain < 2) {
    ctx.fillStyle = 'rgba(120,160,220,.28)';
    for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
      const i = y * P.MAP_W + x; if (Art.hash(i * 31 + 5) % 23 || W.tile[i] <= P.T.WATER || W.bld[i] >= 0) continue;
      const sx = ox + (x * S + 4) * k, sy = oy + (y * S + 10) * k; ctx.beginPath(); ctx.ellipse(sx + 4 * k, sy, 5 * k, 2 * k, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  if ((W.smog || 0) > 15) { const h = P.hour(); if ((h > 16.5 && h < 19.5) || (h > 5 && h < 7)) { const gr = ctx.createLinearGradient(0, 0, 0, view.height); gr.addColorStop(0, `rgba(150,90,50,${Math.min(.35, W.smog / 200)})`); gr.addColorStop(1, 'rgba(150,90,50,0)'); ctx.fillStyle = gr; ctx.fillRect(0, 0, view.width, view.height); } }
  // weather
  const wthr = W.weather;
  if (wthr === '비' || wthr === '폭풍' || wthr === '눈') {
    if (wthr !== '눈') { ctx.fillStyle = wthr === '폭풍' ? 'rgba(20,30,60,.28)' : 'rgba(40,55,90,.16)'; ctx.fillRect(0, 0, view.width, view.height); }   // a grey wet light
    const n = wthr === '눈' ? 90 : wthr === '폭풍' ? 380 : 240;
    for (let i = 0; i < n; i++) {
      const hh = Art.hash(i * 7919), sp = wthr === '눈' ? .03 : .5;
      const x = ((hh % 1000) / 1000 * VW + (wthr === '눈' ? Math.sin(t / 900 + i) * 12 : -t * .12)) % VW, y = (((hh >> 10) % 1000) / 1000 * VH + t * sp) % VH;
      const X = ((x % VW) + VW) % VW * dpr, Y = y * dpr;
      if (wthr === '눈') { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(X, Y, 2 * dpr, 2 * dpr); }
      else { ctx.fillStyle = 'rgba(200,222,255,.7)'; ctx.fillRect(X, Y, Math.max(1, 1.5 * dpr), 10 * dpr); ctx.fillRect(X - dpr, Y + 10 * dpr, Math.max(1, dpr), 3 * dpr); }
    }
    if (wthr === '폭풍' && Math.floor(t / 90) % 53 === 0) { ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(0, 0, view.width, view.height); }
  }
  // labels
  ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
  ctx.font = `${11 * dpr}px Galmuri11, "Galmuri11", monospace`;
  const label = (text, wx, wy, color = '#fff') => {
    const sx = ox + wx * k, sy = oy + wy * k; const w = ctx.measureText(text).width + 8 * dpr;
    ctx.fillStyle = 'rgba(8,12,32,.78)'; ctx.fillRect(sx - w / 2, sy - 15 * dpr, w, 15 * dpr);
    ctx.fillStyle = color; ctx.fillText(text, sx, sy - 2 * dpr);
  };
  if (cam.z >= 2) {
    ctx.font = `${10 * dpr}px Galmuri11, "Galmuri11", monospace`;
    if (cam.z >= 3) { const taken = []; for (const b of W.blds) {   // institution names, skipping any that would sit on top of another
      if (b.type !== 'inst' || b.x < tx0 || b.x > tx1 || b.y < ty0 || b.y > ty1) continue;
      const sx = ox + (b.x * S + 8) * k, sy = oy + (b.y * S + 22) * k; if (taken.some(([x, y]) => Math.abs(x - sx) < 70 * dpr && Math.abs(y - sy) < 14 * dpr)) continue; taken.push([sx, sy]);
      const v = vilMap.get(b.vil); ctx.globalAlpha = .85; label(P.instName(b, v), b.x * S + 8, b.y * S + 22, '#d8f0ff'); ctx.globalAlpha = 1; } }
    if (cam.z >= 2 && cam.z < 4) for (const v of W.vils) {   // a city's quarters, named where their buildings gather
      if (!v.alive || !v.city || Math.abs(v.x - (tx0 + tx1) / 2) > (tx1 - tx0) || Math.abs(v.y - (ty0 + ty1) / 2) > (ty1 - ty0)) continue;
      const Q = [['공장 지대', b => b.type === 'factory'], ['상가', b => b.type === 'inst' && ['market', 'mart', 'pub', 'bank', 'inn', 'theater'].includes(b.kind)], ['관청가', b => b.type === 'inst' && ['hall', 'guard', 'fire', 'press', 'library'].includes(b.kind)]];
      for (const [name, f] of Q) { const bs = W.blds.filter(b => b.vil === v.id && f(b)); if (bs.length < 2) continue; const cx = bs.reduce((s, b) => s + b.x, 0) / bs.length, cy = bs.reduce((s, b) => s + b.y, 0) / bs.length; ctx.globalAlpha = .65; label(`〔${name}〕`, cx * S + 8, cy * S - 20, '#c8f0c8'); ctx.globalAlpha = 1; }
    }
    for (const pl of cam.z >= 3.5 ? W.places || [] : []) { const sx = ox + (pl.x * S + 8) * k, sy = oy + (pl.y * S + 20) * k; if (sx < -80 || sy < -20 || sx > view.width + 80 || sy > view.height + 20) continue; ctx.fillStyle = 'rgba(8,12,32,.55)'; const w = ctx.measureText(pl.name).width + 6 * dpr; ctx.fillRect(sx - w / 2, sy - 12 * dpr, w, 12 * dpr); ctx.fillStyle = '#d8e4ff'; ctx.fillText(pl.name, sx, sy - 1.5 * dpr); }
    for (const r of W.ruins || []) { if (W.seen && !W.seen[r.y * P.MAP_W + r.x]) continue; if (cam.z < 4 && W.vils.some(v => v.alive && Math.abs(v.x - r.x) <= 4 && Math.abs(v.y - r.y) <= 4)) continue; const sx = ox + (r.x * S + 8) * k, sy = oy + (r.y * S + 14) * k; ctx.fillStyle = 'rgba(8,12,32,.55)'; const tx = `옛 ${r.name}`; const w = ctx.measureText(tx).width + 6 * dpr; ctx.fillRect(sx - w / 2, sy - 12 * dpr, w, 12 * dpr); ctx.fillStyle = '#b8a890'; ctx.fillText(tx, sx, sy - 1.5 * dpr); }
    ctx.font = `${11 * dpr}px Galmuri11, "Galmuri11", monospace`;
  }
  for (const v of W.vils) if (v.alive) label(`${v.city ? '◆ ' : ''}${v.name}${v.city ? ' 시' : ''} · ${v.pop || P.members(v).length}`, v.x * S + 10, v.y * S - 12, v.foreign ? '#ffd0a0' : '#ffe58a');
  if (tapInfo && t < tapInfo.until) label(tapInfo.text, tapInfo.x * S + 8, tapInfo.y * S + 2, '#cfe8ff');
  // choosing a place for an order or a power: a ring under the pointer; afterwards a brief mark where it landed
  if (aim && aim.hover) { const [hx, hy] = aim.hover, sx = ox + (hx * S + 8) * k, sy = oy + (hy * S + 8) * k, r = (10 + Math.sin(t / 150) * 3) * k;
    ctx.strokeStyle = aim.bad ? 'rgba(255,90,90,.95)' : 'rgba(255,236,140,.95)'; ctx.lineWidth = 2 * dpr; ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(sx - r * 1.4, sy); ctx.lineTo(sx + r * 1.4, sy); ctx.moveTo(sx, sy - r * 1.4); ctx.lineTo(sx, sy + r * 1.4); ctx.stroke(); }
  drawFx(t, ox, oy, k);
  if (sel) { const p = P.byId(sel); if (p && p.alive) label(p.name, (p.fx + (p.x - p.fx) * fr) * S + 8, (p.fy + (p.y - p.fy) * fr) * S - (p.emote ? 26 : 12)); }
  // overheard words: a few at a time, nearest the middle of the screen first
  if (speech.length) {
    const cx = view.width / 2, cy = view.height / 2;
    speech.sort((a, b) => b[3] - a[3] || Math.hypot(ox + a[1] * k - cx, oy + a[2] * k - cy) - Math.hypot(ox + b[1] * k - cx, oy + b[2] * k - cy));
    ctx.font = `${11 * dpr}px Galmuri11, "Galmuri11", monospace`;
    for (const [text, wx, wy] of speech.slice(0, 7)) {
      const sx = ox + wx * k, sy = oy + wy * k, w = ctx.measureText(text).width + 10 * dpr, h = 16 * dpr;
      if (sx < -w || sx > view.width + w || sy < 0 || sy > view.height + h) continue;
      ctx.fillStyle = 'rgba(255,253,240,.95)'; ctx.fillRect(sx - w / 2, sy - h - 5 * dpr, w, h);
      ctx.fillStyle = 'rgba(30,24,40,.9)'; ctx.fillRect(sx - w / 2, sy - h - 5 * dpr, w, dpr); ctx.fillRect(sx - w / 2, sy - 5 * dpr, w, dpr);
      ctx.fillStyle = 'rgba(255,253,240,.95)'; ctx.beginPath(); ctx.moveTo(sx - 4 * dpr, sy - 5 * dpr); ctx.lineTo(sx, sy); ctx.lineTo(sx + 3 * dpr, sy - 5 * dpr); ctx.fill();
      ctx.fillStyle = '#2a2030'; ctx.fillText(text, sx, sy - 8 * dpr);
    }
    ctx.textBaseline = 'bottom';
  }
}
