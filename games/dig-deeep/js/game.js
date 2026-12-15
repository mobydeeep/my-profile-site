// DIG DEEEP – 게임 로직과 UI
(function (DD) {
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const won = n => '₩ ' + Math.round(n).toLocaleString('ko-KR');
  const f1 = n => (Math.round(n * 10) / 10).toFixed(1);
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  const KEY = 'digdeeep.save.v1';
  const RB = 0.8, DZ = 0.05, NZ = 1600, BERM_MAX = 3.2;
  const RARITY = [{ n: '일반', c: '#C9D2D6' }, { n: '고급', c: '#7FD6A2' }, { n: '희귀', c: '#7FB8F2' }, { n: '전설', c: '#F2C14E' }, { n: '유산', c: '#C79BF2' }];
  const rarityOf = it => it.heritage ? 4 : it.rate >= 0.5 ? 0 : it.rate >= 0.1 ? 1 : it.rate >= 0.02 ? 2 : 3;
  DD.rarityOf = rarityOf; DD.RARITY = RARITY;

  // 세트 보너스: 세트의 물건을 모두 도감에 올리면 효과가 곱해짐
  const setDone = st => st.items.every(id => S.dex[id]);
  const eff = k => DD.SETS.reduce((m, st) => m * (st.eff[k] && setDone(st) ? st.eff[k] : 1), 1);
  DD.setDone = st => S && setDone(st);
  const durOf = t => (S.dur[t.id] === undefined ? t.dur : S.dur[t.id]);
  const isMachineT = t => t.id === 'mini' || t.id === 'breaker';
  function wearTool(t, cls, taps, auto) { const before = durOf(t); S.dur[t.id] = Math.max(0, before - taps * DD.WEAR[cls] * (isMachineT(t) ? 0.5 : 1) * (auto ? 0.3 : 1) * eff('wear')); if (before > t.dur * 0.2 && S.dur[t.id] <= t.dur * 0.2 && !auto) warn(t.name.split(' (')[0] + ' 내구도가 20% 아래예요 · 상점에서 수리하세요'); }
  const needChisel = (t, cls) => t.chisel && (cls === 'srock' || cls === 'hrock');
  function useChisel(vol) { S.chiselV = (S.chiselV || 0) - vol; while (S.chiselV < 0 && (S.cons.chisel || 0) > 0) { S.cons.chisel--; S.chiselV += 3; } if (S.chiselV < 0) S.chiselV = 0; }
  let S, site, geo, Sx, Vt, mapInfo = null, saveDirty = false;

  // ── 저장 ──────────────────────────────────────────
  function newSave() {
    return { v: 2, money: DD.START_MONEY, inv: {}, tools: ['shovel'], tool: 'shovel', gear: {}, fuel: 0, dur: {}, cons: { shoring: 1, gloves: 1 }, chiselV: 0, gloveUse: 0, sync: { rev: 0, base: null }, sites: {}, cur: null, dex: {}, quests: [], questDay: '', npcDay: '', npcBought: [], savedAt: 0, loc: null, tut: 0, onboarded: false, settings: { sfx: true, bgm: true, vib: true, quality: 'mid', time: 'real', autoQ: true, weather: true, vibK: 0.7, shakeK: 1 } };
  }
  function loadLocal() { try { const t = localStorage.getItem(KEY); if (t) return JSON.parse(t); } catch (e) { } return null; }
  // 자동 저장: 바뀌면 표시만 해 두고 15초마다 기기에 저장, 30초마다 서버와 동기화(버전 비교·병합)
  let syncDirty = false;
  function localSave() { S.savedAt = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }
  function save(force) {
    saveDirty = true; syncDirty = true; if (!force) return;
    localSave(); saveDirty = false; setSaveDot('저장됨');
  }
  let dotT = null;
  function setSaveDot(t) { const el = $('saveDot'); if (!el) return; el.textContent = t; el.classList.add('on'); clearTimeout(dotT); dotT = setTimeout(() => el.classList.remove('on'), 1600); }
  setInterval(() => { if (saveDirty) save(true); }, 15000);
  setInterval(() => { if (syncDirty && S && DD.Net.ready) { syncDirty = false; syncNow(); } }, 30000);
  window.addEventListener('pagehide', () => { save(true); if (DD.Net.ready) syncNow(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { save(true); if (DD.Net.ready) syncNow(); } });

  // ── 구덩이 기하(사면 기울기 + 1.5m마다 소단) ───────────
  function tablesFor(g) {
    const sx = new Float64Array(NZ + 1);
    for (let i = 1; i <= NZ; i++) { sx[i] = sx[i - 1] + DD.LAYERS[DD.layerAt(g, (i - 0.5) * DZ).key].slope * DZ; if (i % 30 === 0) sx[i] += 0.3; }
    const vt = new Float64Array(NZ + 1);
    for (let n = 1; n <= NZ; n++) { let sum = 0; const Sd = sx[n]; for (let i = 0; i < n; i++) { const R = RB + Sd - (sx[i] + sx[i + 1]) / 2; sum += R * R; } vt[n] = Math.PI * sum * DZ; }
    return { Sx: sx, Vt: vt, geo: g };
  }
  const ctxCache = new Map();
  function ctxFor(s) { let c = ctxCache.get(s.key); if (!c) { c = tablesFor(DD.genGeology(s.lat, s.lon, { nearWater: !!(mapInfo && mapInfo.nearWater) })); ctxCache.set(s.key, c); } return c; }
  const SatC = (c, z) => { const k = Math.min(NZ - 1, Math.floor(z / DZ)); const t = z / DZ - k; return c.Sx[k] + (c.Sx[k + 1] - c.Sx[k]) * t; };
  const radiusC = (c, z, D) => RB + SatC(c, D) - SatC(c, z);
  function DfromVC(c, V) { const vt = c.Vt; if (V <= 0) return 0; if (V >= vt[NZ]) return NZ * DZ; let lo = 0, hi = NZ; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (vt[m] < V) lo = m; else hi = m; } return (lo + (V - vt[lo]) / (vt[hi] - vt[lo])) * DZ; }
  let actx = null;
  const DfromV = V => DfromVC(actx, V);
  const radiusAt = (z, D) => radiusC(actx, z, D);
  const spoilTotal = (s0) => Object.values((s0 || site).spoil).reduce((a, b) => a + b, 0);
  function berm() {
    const tot = spoilTotal(), rim = radiusAt(0, site.D), inner = rim + 0.4, w = Math.min(16, Math.max(3, 3 + Math.sqrt(tot) * 0.45)), outer = Math.min(60, inner + w);
    const cap = BERM_MAX * 0.62 * Math.PI * (outer * outer - inner * inner);
    return { tot, cap, full: tot >= cap * 0.995 };
  }
  function spoilColor(s0) {
    const c = new THREE.Color(0, 0, 0); let w = 0;
    ((s0 || site).mix || []).forEach(m => { const col = new THREE.Color(DD.LAYERS[m.k].color); c.r += col.r * m.v; c.g += col.g * m.v; c.b += col.b * m.v; w += m.v; });
    if (!w) return '#9C7B57'; c.r /= w; c.g /= w; c.b /= w; c.offsetHSL(0.01, 0.12, 0.08); return '#' + c.getHexString();
  }
  const waterOf = (s0, c) => (s0.D > c.geo.gw && !S.gear.pump) ? Math.min(0.6, (s0.D - c.geo.gw) * 0.3) : 0;
  const waterNow = () => waterOf(site, actx);
  function stateOf(s0) { const c = ctxFor(s0); s0.D = DfromVC(c, s0.V); return { D: s0.D, rb: RB, radius: (z, D) => radiusC(c, z, D), geo: c.geo, spoilTot: spoilTotal(s0), spoilColor: spoilColor(s0), water: waterOf(s0, c), finds: s0.finds || [], key: s0.key }; }
  function drawPit() { if (site) DD.World.updateSite(site.key, stateOf(site)); }

  // ── 부지 ──────────────────────────────────────────
  const distM = (a, b, c, d) => Math.hypot((d - b) * 111320 * Math.cos(a * Math.PI / 180), (c - a) * 110540);
  let anchor = null, toLocal = null, toLL = null;
  function siteXZ(s0) { return toLocal(s0.lat, s0.lon); }
  function refreshSites() {
    if (!anchor) return;
    const list = Object.values(S.sites).filter(s0 => distM(anchor.lat, anchor.lon, s0.lat, s0.lon) < 450).map(s0 => { const [x, z] = siteXZ(s0); return { key: s0.key, x, z, state: stateOf(s0) }; });
    DD.World.setSites(list);
  }
  function activate(key) {
    const s0 = key ? S.sites[key] : null;
    if (s0 === site) return;
    if (cutOn && site) setCut(false);
    site = s0;
    if (site) { actx = ctxFor(site); geo = actx.geo; site.D = DfromV(site.V); S.cur = site.key; DD.World.setActive(site.key); autoRun(Date.now(), true); drawPit(); }
    else { DD.World.setActive(null); }
    render();
  }
  function updateActive() {
    if (!anchor) return; const [x, z] = DD.World.playerXZ(); const near = DD.World.siteNear(x, z, 5);
    activate(near ? near.key : null);
  }
  DD.World._.isBlocked = (x, z) => inBuilding(x, z);
  function inBuilding(x, z) { return mapInfo && mapInfo.buildings.some(b => !(b.mh > 2.5) && DD.World._.inPoly(x, z, b.pts)); }
  function onRoad(x, z) {
    if (!mapInfo) return false;
    return mapInfo.roads.some(r => { if (r.type === 'water' || r.w < 5) return false; for (let i = 1; i < r.pts.length; i++) { const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)); if (Math.hypot(x - ax - dx * t, z - az - dz * t) < r.w / 2 + 0.5) return true; } return false; });
  }
  function createSiteHere() {
    const [x, z] = DD.World.playerXZ();
    if (inBuilding(x, z)) { warn('건물 안에서는 팔 수 없어요 · 빈 땅으로 걸어가세요'); return; }
    if (onRoad(x, z)) { warn('도로는 굴착 허가 없이 팔 수 없어요 · 공터나 잔디로 이동하세요'); return; }
    const near = DD.World.pitCircles().find(p => Math.hypot(p.x - x, p.z - z) < p.r + 10);
    if (near) { warn('다른 부지와 너무 가까워요'); return; }
    const [lat, lon] = toLL(x, z);
    modal('여기에 새 부지를 만들까요?', '<p>지금 서 있는 곳(' + lat.toFixed(5) + ', ' + lon.toFixed(5) + ')에 굴착 부지를 만들어요. 만든 부지는 지도에 남아서 언제든 다시 와서 이어 팔 수 있어요.</p>',
      [{ t: '취소' }, { t: '여기서 파기', pri: true, fn: () => {
        const k = lat.toFixed(5) + ',' + lon.toFixed(5);
        S.sites[k] = { key: k, lat, lon, V: 0, D: 0, spoil: { mix: 0, waste: 0, aggregate: 0, masa: 0, rock: 0 }, mix: [], auto: { until: 0, last: 0 }, pausedUntil: 0, reward: 0, created: Date.now(), maxD: 0, finds: [] };
        refreshSites(); activate(k); save(true); DD.Audio.coin(); toast('새 부지를 만들었어요', '굴착 버튼으로 파기 시작', 'info');
      } }]);
  }

  // ── 굴착 ─────────────────────────────────────────
  let lastWarn = '', lastWarnAt = 0;
  function warn(msg) { const n = Date.now(); if (msg === lastWarn && n - lastWarnAt < 4000) return; lastWarn = msg; lastWarnAt = n; toast(msg, '', 'warn'); }
  function blockReason(tool, L) {
    const def = DD.LAYERS[L.key];
    if (Date.now() < site.pausedUntil) return '매장유산 조사 중이라 작업이 중지됐어요';
    if (!tool.f[def.cls]) return def.name + '은(는) ' + tool.name + '(으)로 팔 수 없어요 · 상점에서 장비를 갖추세요';
    if (durOf(tool) <= 0) return tool.name.split(' (')[0] + '이(가) 망가졌어요 · 상점에서 수리하거나 작업장에서 수리 키트를 만드세요';
    if (needChisel(tool, def.cls) && (S.chiselV || 0) <= 0 && !(S.cons.chisel > 0)) return '브레이커 치즐이 없어요 · 상점이나 작업장에서 마련하세요';
    if (site.D > geo.gw + 1 && !S.gear.pump) return '지하수가 차올라 더 팔 수 없어요 · 수중펌프가 필요해요';
    if (berm().full) return '흙더미가 가득 찼어요 · 상점에서 덤프트럭을 불러 반출하세요';
    if (site.D >= NZ * DZ - 0.1) return '최대 깊이(80m)에 도달했어요';
    return '';
  }
  const wetFactor = () => site.D > geo.gw && !S.gear.pump ? 0.3 : 1;
  const isHand = () => S.tool === 'shovel' || S.tool === 'pick';
  let digPending = 0;
  function digTap() {
    if (!site) return;
    if (DD.World.isWalking()) return;
    if (!DD.World.isCut() && !DD.World.digSelfWalk()) { const [x, z] = DD.World.playerXZ(), P = DD.World.pitCircles().find(p => p.key === site.key); if (P && Math.abs(Math.hypot(x - P.x, z - P.z) - (P.rim + 1.5)) > 0.9) { DD.World.goDig(() => digTap()); return; } }
    const tool = DD.TOOL[S.tool], L = DD.layerAt(geo, site.D + 0.01), def = DD.LAYERS[L.key];
    const why = blockReason(tool, L); if (why) { warn(why); return; }
    const fuel = tool.fuel ? tool.tap * tool.fuel / tool.auto : 0;
    if (fuel && S.fuel < fuel) { warn('경유가 없어요 · 상점에서 경유를 사세요'); return; }
    if (digPending > 2) return; digPending++;
    if (wetFactor() < 1) warn('지하수가 차올라 작업이 더뎌요 · 수중펌프가 필요해요');
    const rockish = ['wrock', 'srock', 'hrock'].includes(L.key);
    DD.World.dig(def.color, rockish, () => {
      digPending = Math.max(0, digPending - 1);
      const L2 = DD.layerAt(geo, site.D + 0.01), d2 = DD.LAYERS[L2.key];
      if (blockReason(tool, L2)) return;
      S.fuel = Math.max(0, S.fuel - fuel);
      const glove = isHand() && S.cons.gloves > 0 ? 1.15 : 1;
      if (glove > 1 && ++S.gloveUse >= 200) { S.gloveUse = 0; S.cons.gloves--; toast('작업 장갑이 해졌어요', '남은 장갑 ' + S.cons.gloves + '켤레', 'info'); }
      const vol = tool.tap * tool.f[d2.cls] * wetFactor() * glove * (isHand() ? eff('hand') : 1);
      wearTool(tool, d2.cls, 1, false); if (needChisel(tool, d2.cls)) useChisel(vol);
      addVolume(vol, L2, null);
      tapFloat(vol);
      S.stats = S.stats || { digs: 0 }; S.stats.digs++;
      tutCheck('dig');
      save();
    });
  }
  function addVolume(vol, L, sum) {
    const def = DD.LAYERS[L.key], prevKey = DD.layerAt(geo, site.D + 0.01).key;
    site.V += vol; site.D = DfromV(site.V); site.spoil[def.spoil] += vol * def.swell;
    const last = site.mix[site.mix.length - 1]; if (last && last.k === L.key) last.v += vol; else site.mix.push({ k: L.key, v: vol });
    if (site.D > site.maxD) site.maxD = site.D;
    rollItems(L.key, vol, sum);
    checkCollapse(vol, L, sum);
    const nowKey = DD.layerAt(geo, site.D + 0.01).key;
    if (nowKey !== prevKey && !sum) layerBanner(nowKey);
    drawPit(); render();
  }
  // 붕괴: 무른 지층에서 깊어지면 사면이 무너질 수 있음(버팀목이 있으면 1개 써서 막음)
  function checkCollapse(vol, L, sum) {
    const def = DD.LAYERS[L.key]; if ((def.cls !== 'soil' && def.cls !== 'wsoil') || site.D < 2.5) return;
    if (!sum && Date.now() - (site.lastCollapse || 0) < 30000) return;
    const p = vol * 0.08 * (L.key === 'sediment' ? 2 : 1) * (site.D > geo.gw ? 1.5 : 1);
    if (Math.random() >= p) return;
    site.lastCollapse = Date.now();
    if ((S.cons.shoring || 0) > 0) { S.cons.shoring--; if (sum) sum.__shoring = (sum.__shoring || 0) + 1; else toast('사면이 무너지려 했지만 버팀목이 막았어요', '흙막이 버팀목 1개 소모 · 남은 ' + S.cons.shoring + '개', 'info'); return; }
    const back = Math.min(3, site.V * 0.03), t = DD.TOOL[S.tool];
    site.V = Math.max(0, site.V - back); site.D = DfromV(site.V); S.dur[t.id] = Math.max(0, durOf(t) - t.dur * 0.08);
    if (sum) { sum.__collapse = (sum.__collapse || 0) + 1; return; }
    DD.World.shake(0.6); DD.Audio.collapse && DD.Audio.collapse(); DD.vib([60, 40, 120]);
    modal('사면 붕괴!', '<p>' + esc(def.name) + ' 사면이 무너져 흙 ' + f1(back) + '㎥가 다시 쏟아졌어요. 장비도 조금 상했어요.</p><p class="mute">무른 흙·모래층(특히 지하수위 아래)은 잘 무너져요. 상점이나 작업장에서 흙막이 버팀목을 갖춰 두면 막을 수 있어요.</p>', [{ t: '확인', pri: true }]);
  }
  function rollItems(key, vol, sum) {
    for (const it of DD.ITEMS) {
      if (!it.layer.includes(key) || (it.rock && it.rock !== geo.rock)) continue;
      const lam = it.rate * vol * (S.gear.lamp && site.D > 10 ? 1.1 : 1) * eff('find');
      let n = Math.floor(lam); if (Math.random() < lam - n) n++;
      if (!n) continue;
      if (it.heritage) { heritage(it); continue; }
      S.inv[it.id] = (S.inv[it.id] || 0) + n;
      const first = !S.dex[it.id]; S.dex[it.id] = 1;
      if (it.cat !== '골재' && it.cat !== '잡동사니' || Math.random() < 0.12) { site.finds = site.finds || []; site.finds.push({ id: it.id, d: site.D, s: Math.random() }); if (site.finds.length > 50) site.finds.shift(); }
      if (sum) { sum[it.id] = (sum[it.id] || 0) + n; continue; }
      const r = rarityOf(it), big = r >= 2;
      DD.Audio.find(r);
      DD.World.found(DD.Cut.icon(it.id, 128), RARITY[r].c, big, () => { if (big) showCard(it, n, first); });
      if (!big) findPill(it.name + ' ×' + n, (first ? '첫 발견 · 도감 등록 · ' : '') + RARITY[r].n + ' · GL-' + f1(site.D) + 'm');
      tutCheck('find');
    }
  }
  function heritage(it) {
    if (Date.now() < site.pausedUntil) return;
    site.pausedUntil = Date.now() + 3 * 60 * 1000;
    site.reward = Math.round((DD.HERITAGE_REWARD[0] + Math.random() * (DD.HERITAGE_REWARD[1] - DD.HERITAGE_REWARD[0])) * eff('heritage'));
    site.rewardItem = it.id; S.dex[it.id] = 1; save(true);
    DD.Audio.find(4);
    DD.World.found(DD.Cut.icon(it.id, 128), RARITY[4].c, true, () => modal('매장유산으로 보이는 유물이 나왔어요',
      '<div class="cardart" style="--rc:' + RARITY[4].c + '"><img alt="" src="' + DD.Cut.icon(it.id, 160).toDataURL() + '"></div><p><b>' + esc(it.name) + '</b> · GL-' + f1(site.D) + 'm</p><p>공사 중 매장유산을 발견하면 즉시 작업을 멈추고, 발견한 날부터 30일 안에 신고해야 해요(매장유산 보호 및 조사에 관한 법률). 신고 후 조사가 끝나면 보상금을 받아요.</p><p class="mute">게임에서는 3분 동안 이 부지의 굴착이 멈춰요.</p>',
      [{ t: '신고하기', pri: true, fn: () => toast('신고를 접수했어요', '조사가 끝나면 보상금이 지급돼요', 'info') }]));
  }
  function checkPause() {
    if (site.reward && Date.now() >= site.pausedUntil) {
      S.money += site.reward; DD.Audio.coin();
      toast('매장유산 조사 완료 · 보상금 ' + won(site.reward), DD.ITEM[site.rewardItem] ? DD.ITEM[site.rewardItem].name : '', 'info');
      site.reward = 0; save(true); render();
    }
  }

  // ── 자동 굴착 ─────────────────────────────────────
  function autoStep(hours, sum) {
    if (Date.now() < site.pausedUntil) return '';
    const tool = DD.TOOL[S.tool], L = DD.layerAt(geo, site.D + 0.01), def = DD.LAYERS[L.key];
    const why = blockReason(tool, L); if (why) return why;
    const fuel = tool.fuel * hours; if (fuel && S.fuel < fuel) return '경유가 떨어졌어요';
    const vol = tool.auto * tool.f[def.cls] * wetFactor() * hours;
    S.fuel -= fuel; wearTool(tool, def.cls, vol / tool.tap, true); if (needChisel(tool, def.cls)) useChisel(vol);
    addVolume(vol, L, sum); return '';
  }
  function autoRun(now, offline) {
    const a = site.auto; if (!a.until) return;
    // 자리를 비운 시간은 최대 8시간(하루 작업 시간)까지만 정산
    const end = Math.min(now, a.until); let t = Math.max(a.last || end, end - 8 * 3600000); const sum = offline ? {} : null; let stop = ''; const V0 = site.V, V0t = a.last || end;
    while (t < end) { const step = Math.min(offline ? 60000 : 5000, end - t); stop = autoStep(step / 3600000, sum); t += step; if (stop) break; }
    a.last = end;
    if (stop) { a.until = 0; if (!offline) warn('자동 굴착 멈춤 · ' + stop); }
    else if (now >= a.until) { a.until = 0; if (!offline) toast('자동 굴착 시간이 끝났어요', '', 'info'); }
    if (offline && site.V - V0 > 0.001) {
      const ids = Object.keys(sum).filter(k => DD.ITEM[k]);
      const ev = (sum.__collapse ? '<p>사면 붕괴 ' + sum.__collapse + '회로 흙이 다시 쏟아졌어요.</p>' : '') + (sum.__shoring ? '<p class="mute">버팀목 ' + sum.__shoring + '개로 붕괴를 막았어요.</p>' : '');
      modal('자리를 비운 동안', '<p>자동으로 <b>' + f1(site.V - V0) + '㎥</b>를 파서 지금 깊이는 <b>' + f1(site.D) + 'm</b>예요.</p>' + (ids.length ? '<div class="igrid small">' + ids.map(id => itemCard(DD.ITEM[id], sum[id])).join('') + '</div>' : '<p class="mute">새로 찾은 물건은 없어요.</p>') + ev + (Date.now() - V0t > 8 * 3600000 ? '<p class="mute">자리를 비운 시간이 8시간을 넘어 8시간까지만 정산했어요.</p>' : '') + (stop ? '<p class="mute">멈춘 이유: ' + esc(stop) + '</p>' : ''), [{ t: '확인', pri: true }]);
    }
    save();
  }
  function startAuto(h) {
    const tool = DD.TOOL[S.tool], cost = tool.hire * h;
    if (S.money < cost) { warn('돈이 부족해요 · 필요 ' + won(cost)); return; }
    S.money -= cost; site.auto = { until: Date.now() + h * 3600000, last: Date.now() };
    toast('자동 굴착 시작 · ' + h + '시간', (isHand() ? '인부' : '기사') + ' 인건비 ' + won(cost), 'info');
    save(true); render();
  }

  // ── HUD 갱신(숫자 롤링) ────────────────────────────
  const shown = { money: null, depth: null };
  // 돈·깊이 변화량 숫자 팝(짧은 시간 변화는 모아서 한 번에)
  const dlt = { m: 0, mt: 0, lm: null, d: 0, dt: 0, ld: null, key: null };
  function popDelta(id, txt, up) {
    const r = $(id).getBoundingClientRect(), el = document.createElement('div'); el.className = 'dpop ' + (up ? 'up' : 'down'); el.textContent = txt;
    el.style.top = (r.bottom + 2) + 'px'; if (id === 'coinPill') el.style.right = (innerWidth - r.right + 8) + 'px'; else el.style.left = (r.left + 4) + 'px';
    if (id === 'depthN') el.style.top = (r.top - 24) + 'px';
    $('fx').appendChild(el); setTimeout(() => el.remove(), 1300);
  }
  function deltaTick(now) {
    if (!S || !titleGone || !worldReady) { dlt.lm = S ? S.money : null; dlt.ld = site ? site.D : null; dlt.key = site && site.key; return; }
    if (dlt.lm === null) dlt.lm = S.money;
    const dm = S.money - dlt.lm; if (Math.abs(dm) >= 1) { dlt.m += dm; dlt.lm = S.money; dlt.mt = now; }
    if (dlt.m && now - dlt.mt > 350) { popDelta('coinPill', (dlt.m > 0 ? '+₩' : '−₩') + Math.round(Math.abs(dlt.m)).toLocaleString('ko-KR'), dlt.m > 0); dlt.m = 0; }
    const key = site && site.key; if (key !== dlt.key) { dlt.key = key; dlt.ld = site ? site.D : null; dlt.d = 0; }
    if (site) { const dd = site.D - dlt.ld; if (Math.abs(dd) >= 0.001) { dlt.d += dd; dlt.ld = site.D; dlt.dt = now; } if (Math.abs(dlt.d) >= 0.01 && now - dlt.dt > 500) { popDelta('depthN', (dlt.d > 0 ? '+' : '−') + Math.abs(dlt.d).toFixed(2) + 'm', dlt.d > 0); dlt.d = 0; } }
  }
  function tick(now) {
    deltaTick(now || performance.now());
    if (S && !site) $('money').textContent = Math.round(S.money).toLocaleString('ko-KR');
    if (S && site) {
      const m = S.money, d = site.D;
      if (shown.money === null) shown.money = m; if (shown.depth === null) shown.depth = d;
      shown.money += (m - shown.money) * 0.18; if (Math.abs(m - shown.money) < 1) shown.money = m;
      shown.depth += (d - shown.depth) * 0.2; if (Math.abs(d - shown.depth) < 0.005) shown.depth = d;
      $('money').textContent = Math.round(shown.money).toLocaleString('ko-KR');
      $('depthN').textContent = f1(shown.depth);
      if (cutOn) DD.Cut.draw({ D: shown.depth, geo });
    }
    requestAnimationFrame(tick);
  }
  function render() {
    if (!S) return;
    if (!site) {
      $('depthN').textContent = '—'; $('today').textContent = '구덩이 없음';
      $('layerNow').innerHTML = '근처에 구덩이가 없어요 · <b>굴착</b>을 누르면 지금 선 곳에 새 부지를 만들어요';
      $('rate').textContent = ''; $('spoilBar').style.width = '0%'; $('spoilTxt').textContent = '';
      $('bAuto').innerHTML = '자동 굴착<span class="off">OFF</span><span class="t" style="color:var(--mute)">부지 없음</span>';
      DD.World.setAuto(false); DD.Audio.engine(false); updateDigBtn(); return;
    }
    const tool = DD.TOOL[S.tool], L = DD.layerAt(geo, site.D + 0.01), def = DD.LAYERS[L.key];
    if (site.day !== today()) { site.day = today(); site.dayStart = site.D; }
    $('today').textContent = '오늘 +' + f1(site.D - (site.dayStart || 0)) + ' m';
    const wet = site.D > geo.gw;
    $('layerNow').innerHTML = '<b>' + esc(def.name) + '</b> 굴착 중' + (wet ? ' · <span style="color:var(--blue)">지하수위 아래</span>' : ' · 아래는 미확인');
    const f = tool.f[def.cls], tapL = Math.round(tool.tap * f * wetFactor() * 1000);
    const dp = Math.round(durOf(tool) / tool.dur * 100);
    $('rate').innerHTML = '내구도 <b style="color:' + (dp < 20 ? 'var(--red)' : 'inherit') + '">' + dp + '%</b> · 버팀목 <b>' + (S.cons.shoring || 0) + '</b>' + (S.cons.gloves > 0 && isHand() ? ' · 장갑 <b>' + S.cons.gloves + '</b>' : '') + (tool.chisel ? ' · 치즐 <b>' + (S.cons.chisel || 0) + '</b>' : '') + '<br>' + esc(tool.name.split(' (')[0]) + ' · 1회 <b>' + (tapL >= 1000 ? f1(tapL / 1000) + '㎥' : tapL + 'L') + '</b> · 자동 <b>' + (Math.round(tool.auto * f * wetFactor() * 100) / 100) + '㎥/h</b>' + (tool.fuel ? ' · 경유 <b>' + f1(S.fuel) + 'L</b>' : '');
    const b = berm();
    $('spoilBar').style.width = Math.min(100, b.tot / b.cap * 100) + '%'; $('spoilBar').className = b.full ? 'full' : '';
    $('spoilTxt').textContent = f1(b.tot) + ' / ' + f1(b.cap) + '㎥';
    const on = site.auto.until > Date.now();
    $('bAuto').innerHTML = '자동 굴착' + (on ? '<span class="on">ON</span><span class="t">' + hhmm(site.auto.until - Date.now()) + '</span>' : '<span class="off">OFF</span><span class="t" style="color:var(--mute)">꺼짐</span>');
    $('bAuto').classList.toggle('active', on);
    DD.World.setAuto(on); DD.Audio.engine(on && !isHand());
    $('questDot').style.display = S.quests.some(q => !q.done && (S.inv[q.item] || 0) >= q.qty) ? 'block' : 'none';
    updateDigBtn();
  }
  // 굴착 버튼: 새로 파기 / 이어 파기 / 걸어가는 중 / 막힘(이유)
  const ICO = {
    dig: '<svg width="28" height="28" viewBox="0 0 30 30" aria-hidden="true"><path d="M21 3l6 6-3 1-7 7-3-3 7-7z" fill="#fff"/><path d="M14 13l3 3-6 8c-2 2-5 3-7 2-1-2 0-5 2-7z" fill="#fff"/></svg>',
    new: '<svg width="28" height="28" viewBox="0 0 30 30" aria-hidden="true"><path d="M21 3l6 6-3 1-7 7-3-3 7-7z" fill="#fff"/><path d="M14 13l3 3-6 8c-2 2-5 3-7 2-1-2 0-5 2-7z" fill="#fff"/><circle cx="23" cy="23" r="6" fill="#fff"/><path d="M23 20v6M20 23h6" stroke="#E49A12" stroke-width="2" stroke-linecap="round"/></svg>',
    walk: '<svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><ellipse cx="9" cy="8" rx="3.2" ry="4.6" fill="#fff"/><ellipse cx="17" cy="15" rx="3.2" ry="4.6" fill="#fff"/><circle cx="9" cy="15.5" r="1.8" fill="#fff"/><circle cx="17" cy="22.5" r="1.8" fill="#fff"/></svg>',
    block: '<svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="#fff" stroke-width="2.4" aria-hidden="true"><circle cx="13" cy="13" r="10"/><path d="M6 6l14 14" stroke-linecap="round"/></svg>'
  };
  function shortWhy(w) { return /조사/.test(w) ? '매장유산 조사 중' : /팔 수 없/.test(w) ? '장비가 부족해요' : /망가/.test(w) ? '장비 수리 필요' : /치즐/.test(w) ? '치즐이 없어요' : /지하수|펌프/.test(w) ? '펌프가 필요해요' : /흙더미/.test(w) ? '흙더미가 가득' : /최대/.test(w) ? '최대 깊이' : /경유/.test(w) ? '경유가 없어요' : w.split(' · ')[0]; }
  function digState() {
    if (!S || !anchor) return { k: 'new', t: '굴착', s: '' };
    if (DD.World.isWalking() && !cutOn) return { k: 'walk', t: '걸어가는 중', s: '' };
    if (DD.World.isClimbing()) return { k: 'walk', t: '사다리 타는 중', s: '' };
    if (!site) return { k: 'new', t: '새로 파기', s: '지금 선 곳에 부지' };
    const tool = DD.TOOL[S.tool], L = DD.layerAt(geo, site.D + 0.01), why = blockReason(tool, L);
    if (why) return { k: 'block', t: '막힘', s: shortWhy(why) };
    if (tool.fuel && S.fuel < tool.tap * tool.fuel / tool.auto) return { k: 'block', t: '막힘', s: '경유가 없어요' };
    return site.V < 0.005 ? { k: 'new', t: '새로 파기', s: '' } : { k: 'go', t: '이어 파기', s: '' };
  }
  let digKey = '';
  function updateDigBtn() {
    const st = digState(), key = st.k + st.t + st.s; if (key === digKey) return; digKey = key;
    const b = $('bDig'); b.className = st.k === 'go' ? '' : st.k;
    b.innerHTML = (st.k === 'walk' ? ICO.walk : st.k === 'block' ? ICO.block : st.k === 'new' ? ICO.new : ICO.dig) + '<span class="dl">' + esc(st.t) + (st.s ? '<small>' + esc(st.s) + '</small>' : '') + '</span>';
    b.setAttribute('aria-label', st.t + (st.s ? ', ' + st.s : ''));
  }
  setInterval(updateDigBtn, 250);
  const hhmm = ms => { const m = Math.ceil(ms / 60000); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };

  // ── 알림·카드·배너 ────────────────────────────────
  function toast(t, sub, kind) {
    const el = document.createElement('div'); el.className = 'toast ' + (kind || '');
    el.textContent = t; if (sub) { const s = document.createElement('small'); s.textContent = sub; el.appendChild(s); }
    const box = $('toasts'); box.prepend(el); while (box.children.length > 4) box.lastChild.remove();
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, 3800);
  }
  let findT = null;
  function findPill(t, sub) {
    const el = $('findPill'); $('findTxt').textContent = t; $('findSub').textContent = sub || '';
    el.style.bottom = ($('panel').offsetHeight + 26) + 'px'; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    clearTimeout(findT); findT = setTimeout(() => el.classList.remove('on'), 2600);
  }
  let bannerT = null;
  function layerBanner(key) {
    const def = DD.LAYERS[key], el = $('banner');
    $('bannerT').textContent = '새 지층 · ' + def.name; $('bannerS').textContent = def.desc;
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); DD.Audio.layer();
    clearTimeout(bannerT); bannerT = setTimeout(() => el.classList.remove('on'), 3400);
  }
  function showCard(it, n, first) {
    const r = rarityOf(it), rc = RARITY[r];
    modal(first ? '첫 발견!' : rc.n + ' 발견',
      '<div class="cardart flip" style="--rc:' + rc.c + '"><img alt="" src="' + DD.Cut.icon(it.id, 160).toDataURL() + '"><span class="rar">' + rc.n + '</span></div><p class="cardname">' + esc(it.name) + ' <span class="mute">×' + n + '</span></p><p class="mute">' + esc(it.cat) + (it.note ? ' · ' + esc(it.note) : '') + '</p><p>GL-' + f1(site.D) + 'm · 시세 ' + won(it.value) + '</p>',
      [{ t: '가방에 넣기', pri: true }]);
    if (first) confetti(rc.c);
  }
  function confetti(color) {
    const box = $('fx'); const cols = [color, '#FFFFFF', '#F2C14E', '#7FE9F2'];
    for (let i = 0; i < 36; i++) { const p = document.createElement('i'); p.style.left = (50 + (Math.random() - 0.5) * 30) + '%'; p.style.background = cols[i % cols.length]; p.style.setProperty('--dx', ((Math.random() - 0.5) * 340) + 'px'); p.style.setProperty('--dy', (-160 - Math.random() * 260) + 'px'); p.style.setProperty('--r', (Math.random() * 720) + 'deg'); p.style.animationDelay = (Math.random() * 0.15) + 's'; box.appendChild(p); setTimeout(() => p.remove(), 1700); }
  }
  function modal(title, html, btns) {
    const box = $('modalBox'); box.innerHTML = '<h2>' + esc(title) + '</h2>' + html + '<div class="btns"></div>';
    (btns || [{ t: '확인', pri: true }]).forEach(b => { const el = document.createElement('button'); el.textContent = b.t; if (b.pri) el.className = 'pri'; el.onclick = () => { DD.Audio.click(); $('modal').classList.remove('open'); b.fn && b.fn(); }; box.querySelector('.btns').appendChild(el); });
    $('modal').classList.add('open');
  }

  // ── 시트 ─────────────────────────────────────────
  let sheetName = null; const sheetTab = {};
  function openSheet(name, tab) { sheetName = name; if (tab) sheetTab[name] = tab; $('sheet').classList.add('open'); drawSheet(); DD.Audio.click(); tutCheck('sheet:' + name); }
  function closeSheet() { sheetName = null; $('sheet').classList.remove('open'); }
  $('sheetClose').onclick = closeSheet;
  $('sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
  const tabs = (name, list) => { const cur = sheetTab[name] || list[0][0]; return '<div class="tabs" role="tablist">' + list.map(t => '<button role="tab" data-tab="' + t[0] + '" aria-selected="' + (t[0] === cur) + '">' + t[1] + '</button>').join('') + '</div>'; };
  $('sheetBody').addEventListener('click', e => {
    const b = e.target.closest('button,[data-item]'); if (!b) return;
    if (b.dataset.tab) { sheetTab[sheetName] = b.dataset.tab; drawSheet(); DD.Audio.click(); return; }
    if (b.dataset.item) { itemDetail(b.dataset.item); return; }
    const act = b.dataset.act; if (act && ACT[act]) { ACT[act](b.dataset.id, b.dataset.n); if (sheetName) drawSheet(); render(); }
  });
  function drawSheet() {
    if (!sheetName) return;
    const T = { bag: '가방', shop: '상점', market: '거래소', quest: '의뢰 게시판', dex: '도감', tool: '장비', loc: '위치', set: '설정', item: '물건' };
    $('sheetTitle').textContent = T[sheetName];
    $('sheetBody').innerHTML = SHEETS[sheetName]();
    if (sheetName === 'loc') bindLoc();
    if (sheetName === 'market') bindMarketForm();
    if (sheetName === 'set') bindSettings();
  }
  const invList = () => Object.keys(S.inv).filter(k => S.inv[k] > 0 && DD.ITEM[k]).map(k => DD.ITEM[k]).sort((a, b) => rarityOf(b) - rarityOf(a));
  function itemCard(it, n, sil) {
    const r = rarityOf(it), src = DD.Cut.icon(it.id, 96, sil).toDataURL();
    return '<button class="icard" data-item="' + it.id + '" style="--rc:' + (sil ? '#46606A' : RARITY[r].c) + '"><img alt="" src="' + src + '"><b>' + (sil ? '???' : esc(it.name)) + '</b>' + (n ? '<small>×' + n + '</small>' : sil ? '<small>' + DD.LAYERS[it.layer[0]].name + '</small>' : '') + '</button>';
  }
  let curItem = null;
  function itemDetail(id) {
    const it = DD.ITEM[id]; if (!S.dex[id] && sheetName === 'dex') return;
    curItem = id; sheetName = 'item'; drawSheet();
  }
  const SHEETS = {
    bag() { const list = invList(); return list.length ? '<div class="igrid">' + list.map(it => itemCard(it, S.inv[it.id])).join('') + '</div><p class="note">물건을 누르면 자세히 보고 팔 수 있어요.</p>' : '<p class="note">아직 찾은 물건이 없어요. 굴착을 시작해 보세요.</p>'; },
    item() {
      const it = DD.ITEM[curItem], r = rarityOf(it), n = S.inv[it.id] || 0;
      return '<div class="cardart" style="--rc:' + RARITY[r].c + '"><img alt="" src="' + DD.Cut.icon(it.id, 160).toDataURL() + '"><span class="rar">' + RARITY[r].n + '</span></div><p class="cardname">' + esc(it.name) + '</p><p class="mute">' + esc(it.cat) + (it.note ? ' · ' + esc(it.note) : '') + '</p><p>나오는 곳: ' + it.layer.map(k => DD.LAYERS[k].name).join(', ') + ' · 시세 ' + won(it.value) + '</p>' + historyChart(it) +
        (n ? '<p>보유 <b>' + n + '</b>개</p><div class="grid2"><button data-act="sell" data-id="' + it.id + '" data-n="1">1개 팔기 ' + won(sellP(it)) + '</button><button data-act="sell" data-id="' + it.id + '" data-n="all">전부 팔기 ' + won(sellP(it) * n) + '</button></div>' : '') + '<button data-act="back" style="width:100%;margin-top:8px">가방으로</button>';
    },
    tool() { return DD.TOOLS.map(t => { const own = S.tools.includes(t.id), cur = S.tool === t.id; return '<div class="row"><div class="main"><b>' + esc(t.name) + '</b><small>' + esc(t.desc) + ' · 1회 ' + (t.tap >= 0.05 ? t.tap + '㎥' : Math.round(t.tap * 1000) + 'L') + ' · 자동 ' + t.auto + '㎥/h</small></div>' + (cur ? '<span class="chip">사용 중</span>' : own ? '<button data-act="equip" data-id="' + t.id + '">사용</button>' : '<span class="chip">미보유</span>') + '</div>'; }).join('') + '<p class="note">장비는 상점에서 살 수 있어요. 지층이 단단할수록 더 강한 장비가 필요해요.</p>'; },
    shop() {
      const t = sheetTab.shop || 'sell';
      let h = tabs('shop', [['sell', '고물상·광물상'], ['spoil', '사토 반출'], ['tools', '장비·수리'], ['cons', '소모품'], ['craft', '작업장']]);
      if (t === 'sell') { const list = invList(); h += list.length ? list.map(it => '<div class="row"><img class="ri" alt="" src="' + DD.Cut.icon(it.id, 64).toDataURL() + '"><div class="main"><b>' + esc(it.name) + ' <span class="mute">×' + S.inv[it.id] + '</span></b><small>개당 ' + won(sellP(it)) + '</small></div><button data-act="sell" data-id="' + it.id + '" data-n="all">' + won(sellP(it) * S.inv[it.id]) + '</button></div>').join('') + (eff('sell') > 1 ? '<p class="note">세트 보너스로 판매가 +' + Math.round((eff('sell') - 1) * 100) + '%</p>' : '') : '<p class="note">팔 물건이 없어요.</p>'; }
      else if (t === 'spoil') {
        const b = berm(); let net = 0;
        h += '<p>현장에 쌓인 흙 <b>' + f1(b.tot) + '㎥</b> (흐트러진 부피)</p>';
        Object.keys(site.spoil).forEach(k => { const v = site.spoil[k]; if (v < 0.01) return; const p = DD.SPOIL[k]; net += v * p.price; h += '<div class="row"><div class="main"><b>' + p.name + '</b><small>' + esc(p.note || '') + '</small></div><div class="r">' + f1(v) + '㎥<br>' + (p.price >= 0 ? '+' : '') + won(v * p.price) + '</div></div>'; });
        const trips = Math.ceil(b.tot / DD.TRUCK.cap), cost = Math.round(trips * DD.TRUCK.cost * eff('haul'));
        h += '<div class="row"><div class="main"><b>15톤 덤프트럭 ' + trips + '회</b><small>1회 약 ' + DD.TRUCK.cap + '㎥ · ' + won(DD.TRUCK.cost) + '</small></div><div class="r">-' + won(cost) + '</div></div>';
        h += '<p>정산 <b>' + (net - cost >= 0 ? '+' : '') + won(net - cost) + '</b></p><button data-act="haul" class="wide" ' + (b.tot < 0.05 || hauling ? 'disabled' : '') + '>' + (hauling ? '트럭 작업 중…' : '덤프트럭 부르기') + '</button>';
        h += '<p class="note">파낸 흙은 부피가 늘어나요(토사 약 1.2~1.25배, 암석 1.4~1.55배). 게임 가격이에요.</p>';
      } else if (t === 'tools') {
        h += DD.TOOLS.filter(x => x.price).map(x => '<div class="row"><div class="main"><b>' + esc(x.name) + '</b><small>' + esc(x.desc) + '</small></div>' + (S.tools.includes(x.id) ? '<span class="chip">보유</span>' : '<button data-act="buyTool" data-id="' + x.id + '">' + won(x.price) + '</button>') + '</div>').join('');
        h += DD.GEAR.map(x => '<div class="row"><div class="main"><b>' + esc(x.name) + '</b><small>' + esc(x.desc) + '</small></div>' + (S.gear[x.id] ? '<span class="chip">보유</span>' : '<button data-act="buyGear" data-id="' + x.id + '">' + won(x.price) + '</button>') + '</div>').join('');
        h += '<h3>수리</h3>' + S.tools.map(id => { const t = DD.TOOL[id], d = durOf(t), pct = Math.round(d / t.dur * 100), c = repairCost(t); return '<div class="row"><div class="main"><b>' + esc(t.name.split(' (')[0]) + ' <span class="mute">' + pct + '%</span></b><div class="bar"><i style="width:' + pct + '%;background:' + (pct < 20 ? 'var(--red)' : 'var(--acc)') + '"></i></div></div>' + (pct >= 100 ? '<span class="chip">멀쩡함</span>' : '<button data-act="repair" data-id="' + id + '">' + won(c) + '</button>') + '</div>'; }).join('');
        h += '<p class="note">단단한 지층일수록 장비가 빨리 닳아요. 내구도가 0이 되면 수리 전까지 쓸 수 없어요.</p>';
      } else if (t === 'cons') {
        h += DD.CONS.map(c => '<div class="row"><div class="main"><b>' + esc(c.name) + ' <span class="mute">보유 ' + (S.cons[c.id] || 0) + '</span></b><small>' + esc(c.desc) + '</small></div><button data-act="buyCons" data-id="' + c.id + '">' + won(c.price) + '</button></div>').join('');
        h += '<h3>경유 <span class="mute">보유 ' + f1(S.fuel) + 'L</span></h3>';
        [20, 100, 400].forEach(n => { h += '<div class="row"><div class="main"><b>경유 ' + n + 'L</b><small>L당 ' + won(DD.FUEL_PRICE) + '</small></div><button data-act="fuel" data-n="' + n + '">' + won(n * DD.FUEL_PRICE) + '</button></div>'; });
        h += '<p class="note">미니굴착기는 시간당 약 3L, 굴착기는 약 12L를 써요. 치즐 남은 양 ' + f1(S.chiselV || 0) + '㎥</p>';
      } else {
        h += '<p class="note">파낸 물건을 재료로 장비·소모품을 만들어요. 재료는 가방에서 빠져요.</p>';
        h += DD.RECIPES.map(r => { const ok = canCraft(r), done = (r.out.tool && S.tools.includes(r.out.tool)) || (r.out.gear && S.gear[r.out.gear]); return '<div class="row"><div class="main"><b>' + esc(r.name) + '</b><small>' + esc(r.desc) + '</small><small>' + Object.keys(r.need).map(k => esc(DD.ITEM[k].name) + ' ' + Math.min(S.inv[k] || 0, r.need[k]) + '/' + r.need[k]).join(' · ') + '</small></div>' + (done ? '<span class="chip">보유</span>' : '<button data-act="craft" data-id="' + r.id + '" ' + (ok ? '' : 'disabled') + '>만들기</button>') + '</div>'; }).join('');
      }
      return h;
    },
    quest() {
      ensureQuests();
      return '<p class="note">오늘의 납품 의뢰예요. 매일 새로 바뀌어요.</p>' + S.quests.map((q, i) => {
        const it = DD.ITEM[q.item], have = S.inv[q.item] || 0, pct = Math.min(100, have / q.qty * 100);
        return '<div class="qcard' + (q.done ? ' done' : '') + '"><img alt="" src="' + DD.Cut.icon(it.id, 64).toDataURL() + '"><div class="main"><b>' + esc(it.name) + ' ' + q.qty + '개</b><small>' + esc(q.who) + '</small><div class="bar"><i style="width:' + pct + '%"></i></div><small>' + Math.min(have, q.qty) + ' / ' + q.qty + '</small></div>' + (q.done ? '<span class="chip">완료</span>' : '<button data-act="quest" data-id="' + i + '" ' + (have >= q.qty ? '' : 'disabled') + '>' + won(q.reward) + '</button>') + '</div>';
      }).join('');
    },
    dex() {
      const n = Object.keys(S.dex).length;
      let h = '<p>발견 <b>' + n + ' / ' + DD.ITEMS.length + '</b></p><div class="bar big"><i style="width:' + (n / DD.ITEMS.length * 100) + '%"></i></div>';
      h += '<h3>세트 보너스</h3>' + DD.SETS.map(st => { const got = st.items.filter(id => S.dex[id]).length, done = got === st.items.length; return '<div class="row"><div class="main"><b>' + esc(st.name) + ' <span class="mute">' + got + '/' + st.items.length + '</span></b><small>' + st.items.map(id => S.dex[id] ? esc(DD.ITEM[id].name) : '???').join(' · ') + '</small></div><span class="chip"' + (done ? ' style="border-color:var(--acc);color:#FBE7A9"' : '') + '>' + esc(st.bonus) + (done ? ' ✓' : '') + '</span></div>'; }).join('');
      Object.keys(DD.LAYERS).forEach(k => {
        const rk = (geo || DD.genGeology(anchor.lat, anchor.lon)).rock, list = DD.ITEMS.filter(it => it.layer[0] === k && (!it.rock || it.rock === rk || S.dex[it.id])); if (!list.length) return;
        h += '<h3>' + DD.LAYERS[k].name + '</h3><div class="igrid">' + list.map(it => itemCard(it, 0, !S.dex[it.id])).join('') + '</div>';
      });
      return h;
    },
    market() { return marketSheet(); },
    loc() {
      const P = [['서울시청', 37.5663, 126.9779], ['강남역', 37.4979, 127.0276], ['여의도 한강공원', 37.5284, 126.9327], ['대전역', 36.3324, 127.4342], ['부산 해운대', 35.1587, 129.1604], ['제주시청', 33.4996, 126.5312]];
      let h = site ? '<p>' + site.lat.toFixed(5) + ', ' + site.lon.toFixed(5) + ' · ' + (mapInfo && mapInfo.source === 'osm' ? '지도: OpenStreetMap' : '지도: 위치 기반 생성') + '</p>' : '';
      h += '<p class="note">' + (gpsOK ? '기기 GPS를 쓰고 있어요.' : '이 화면에서는 기기 위치를 쓸 수 없어요. GitHub Pages 같은 일반 웹 주소에서 열면 실제 GPS와 실제 지도로 시작해요.') + '</p>';
      h += '<button data-act="gps" class="wide">기기 GPS로 다시 찾기</button>';
      h += P.map(p => '<button data-act="goto" data-id="' + p[1] + ',' + p[2] + '" class="wide left">' + p[0] + '</button>').join('');
      h += '<h3>좌표 직접 입력</h3><div class="grid2"><label>위도<input id="inLat" inputmode="decimal" value="' + (site ? site.lat.toFixed(5) : '') + '"></label><label>경도<input id="inLon" inputmode="decimal" value="' + (site ? site.lon.toFixed(5) : '') + '"></label></div><button id="goLL" class="wide">이 위치로 이동</button>';
      const ks = Object.values(S.sites).map(s0 => ({ s0, d: anchor ? distM(anchor.lat, anchor.lon, s0.lat, s0.lon) : 0 })).sort((a, b) => a.d - b.d);
      if (ks.length) h += '<h3>내 부지 ' + ks.length + '곳</h3>' + ks.map(({ s0, d }) => '<div class="row"><div class="main"><b>' + f1(s0.D) + 'm 깊이</b><small>' + s0.lat.toFixed(4) + ', ' + s0.lon.toFixed(4) + ' · 여기서 ' + (d < 1000 ? Math.round(d) + 'm' : f1(d / 1000) + 'km') + '</small></div>' + (gpsOK ? (d < 450 ? '<button data-act="showSite" data-id="' + s0.key + '">지도</button>' : '<span class="chip">걸어서 가야 해요</span>') : '<button data-act="goto" data-id="' + s0.lat + ',' + s0.lon + '">여기로 이동</button>') + '</div>').join('') + (gpsOK ? '<p class="note">GPS를 쓰는 중에는 실제로 그 장소에 가야 이어서 팔 수 있어요.</p>' : '');
      return h;
    },
    set() {
      const rng = (id, v, label) => '<label class="field range"><span>' + label + ' <b id="' + id + 'V">' + Math.round(v * 100) + '%</b></span><input type="range" id="' + id + '" min="0" max="100" step="10" value="' + Math.round(v * 100) + '"></label>';
      const st = S.settings, sw = (id, on, label) => '<label class="sw"><span>' + label + '</span><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '><i></i></label>';
      return sw('stSfx', st.sfx, '효과음') + sw('stBgm', st.bgm, '배경음악·주변음') + sw('stVib', st.vib, '진동') + sw('stAutoQ', st.autoQ !== false, '자동 품질(30fps 안 되면 낮춤)') + sw('stWx', st.weather !== false, '날씨 효과(가끔 비·눈·안개)') + sw('stLbl', st.labels !== false, '건물·길 이름표') +
        rng('stVibK', st.vibK, '진동 세기') + rng('stShakeK', st.shakeK, '화면 흔들림 세기') +
        '<label class="field">그래픽 품질<select id="stQ"><option value="low">낮음 (배터리 절약)</option><option value="mid">중간</option><option value="high">높음 (틸트시프트 포함)</option></select></label>' +
        '<label class="field">하늘 시간<select id="stTime"><option value="real">실제 시간</option><option value="day">낮</option><option value="gold">노을</option><option value="night">밤</option></select></label>' +
        '<button data-act="tutReset" class="wide">튜토리얼 다시 보기</button><p class="note">DIG DEEEP · 지층 자료는 국토부 시추 데이터 분류와 한국 지질 분포를 참고했고, 가격과 속도는 게임 밸런스 값이에요.</p>';
    }
  };
  function bindSettings() {
    $('stQ').value = S.settings.quality; $('stTime').value = S.settings.time;
    const ap = () => { const st = S.settings; st.sfx = $('stSfx').checked; st.bgm = $('stBgm').checked; st.vib = $('stVib').checked; st.quality = $('stQ').value; st.time = $('stTime').value; st.autoQ = $('stAutoQ').checked; st.weather = $('stWx').checked; st.labels = $('stLbl').checked; st.vibK = $('stVibK').value / 100; st.shakeK = $('stShakeK').value / 100; applyFeel(); DD.World.setAutoQuality(st.autoQ); DD.World.setQuality(st.quality); DD.World.setTimeMode(st.time); save(true); };
    ['stSfx', 'stBgm', 'stVib', 'stQ', 'stTime', 'stAutoQ', 'stWx', 'stVibK', 'stShakeK'].forEach(id => $(id).onchange = ap);
    ['stVibK', 'stShakeK'].forEach(id => $(id).oninput = () => { $(id + 'V').textContent = $(id).value + '%'; if (id === 'stVibK') { S.settings.vibK = $(id).value / 100; applyFeel(); DD.vib(20); } else { S.settings.shakeK = $(id).value / 100; applyFeel(); DD.World.shake(0.25); } });
  }
  function bindLoc() {
    const b = $('goLL'); if (!b) return;
    b.onclick = () => { const la = parseFloat($('inLat').value), lo = parseFloat($('inLon').value); if (isFinite(la) && isFinite(lo) && Math.abs(la) < 85 && Math.abs(lo) <= 180) { closeSheet(); setLocation(la, lo, '직접 입력'); } else warn('좌표를 확인해 주세요'); };
  }


  let hauling = false;
  const ACT = {
    equip(id) { S.tool = id; DD.World.setTool(id); save(true); },
    back() { sheetName = 'bag'; },
    sell(id, n) { const c = n === 'all' ? S.inv[id] : 1; if (!c) return; S.money += sellP(DD.ITEM[id]) * c; S.inv[id] -= c; DD.Audio.coin(); save(true); tutCheck('sell'); if (sheetName === 'item' && !S.inv[id]) sheetName = 'bag'; },
    haul() {
      if (hauling) return;
      const b = berm(), trips = Math.ceil(b.tot / DD.TRUCK.cap); let net = -Math.round(trips * DD.TRUCK.cost * eff('haul'));
      Object.keys(site.spoil).forEach(k => net += site.spoil[k] * DD.SPOIL[k].price);
      if (S.money + net < 0) { warn('반출 비용이 부족해요'); return; }
      hauling = true; closeSheet();
      DD.World.haul(() => { S.money += net; Object.keys(site.spoil).forEach(k => site.spoil[k] = 0); site.mix = []; drawPit(); save(true); render(); DD.Audio.coin(); toast('사토 반출 · 정산 ' + won(net), '덤프트럭 ' + trips + '회분', 'info'); }, () => { hauling = false; });
    },
    buyTool(id) { const t = DD.TOOL[id]; if (S.money < t.price) { warn('돈이 부족해요'); return; } S.money -= t.price; S.tools.push(id); S.tool = id; DD.World.setTool(id); DD.Audio.coin(); toast(t.name + ' 구입', '바로 사용 중', 'info'); save(true); },
    buyGear(id) { const g = DD.GEAR.find(x => x.id === id); if (S.money < g.price) { warn('돈이 부족해요'); return; } S.money -= g.price; S.gear[id] = 1; drawPit(); DD.Audio.coin(); save(true); },
    repair(id) { const t = DD.TOOL[id], c = repairCost(t); if (S.money < c) { warn('돈이 부족해요'); return; } S.money -= c; S.dur[id] = t.dur; DD.Audio.coin(); toast(t.name.split(' (')[0] + ' 수리 완료', won(c), 'info'); save(true); },
    buyCons(id) { const c = DD.CON[id]; if (S.money < c.price) { warn('돈이 부족해요'); return; } S.money -= c.price; S.cons[id] = (S.cons[id] || 0) + 1; DD.Audio.coin(); save(true); },
    craft(id) {
      const r = DD.RECIPES.find(x => x.id === id); if (!r || !canCraft(r)) return;
      Object.keys(r.need).forEach(k => S.inv[k] -= r.need[k]);
      const o = r.out; let msg = r.name;
      if (o.cons) S.cons[o.cons] = (S.cons[o.cons] || 0) + o.n;
      else if (o.tool) { S.tools.push(o.tool); }
      else if (o.gear) S.gear[o.gear] = 1;
      else if (o.repair) { const ids = S.tools.filter(t => (o.repair === 'hand') !== isMachineT(DD.TOOL[t])); if (!ids.length) msg += ' (고칠 장비 없음)'; ids.forEach(t => { const T = DD.TOOL[t]; S.dur[t] = Math.min(T.dur, durOf(T) + T.dur * o.n); }); }
      DD.Audio.coin(); toast('작업장 · ' + msg + ' 완성', '', 'info'); save(true);
    },
    fuel(_, n) { n = +n; const c = n * DD.FUEL_PRICE; if (S.money < c) { warn('돈이 부족해요'); return; } S.money -= c; S.fuel += n; save(true); },
    quest(i) { const q = S.quests[+i]; if (q.done || (S.inv[q.item] || 0) < q.qty) return; S.inv[q.item] -= q.qty; S.money += q.reward; q.done = true; DD.Audio.coin(); confetti('#F2C14E'); toast('의뢰 완료 · ' + won(q.reward), q.who, 'info'); save(true); },
    showSite(key) { const s0 = S.sites[key]; closeSheet(); DD.Mini.open(); const [x, z] = siteXZ(s0); DD.Mini.focusSite(x, z); },
    goto(id) { const [la, lo] = id.split(',').map(Number); closeSheet(); setLocation(la, lo, '선택한 위치'); },
    gps() { closeSheet(); tryGPS(true); },
    tutReset() { S.tut = 0; closeSheet(); tutShow(); save(true); },
    buy(id) { marketBuy(id); }, cancel(id) { marketCancel(id); }, npcBuy(id) { npcBuy(id); }
  };
  const sellP = it => Math.round(it.value * eff('sell'));
  const repairCost = t => Math.max(500, Math.round((isMachineT(t) ? t.price * 0.08 : 3000) * (1 - durOf(t) / t.dur) / 10) * 10);
  const canCraft = r => Object.keys(r.need).every(k => (S.inv[k] || 0) >= r.need[k]);
  let floatT = 0;
  function tapFloat(vol) {
    const n = performance.now(); if (n - floatT < 120) return; floatT = n;
    const el = document.createElement('div'), b = $('bDig').getBoundingClientRect(); el.className = 'tapf';
    el.textContent = '+' + (vol >= 1 ? f1(vol) + '㎥' : Math.round(vol * 1000) + 'L'); el.style.left = (b.left + b.width / 2 + (Math.random() - 0.5) * 40) + 'px'; el.style.top = (b.top - 6) + 'px';
    $('fx').appendChild(el); setTimeout(() => el.remove(), 900);
  }
  function ensureQuests() {
    if (S.questDay === today() && S.quests.length) return;
    const qg = geo || DD.genGeology(anchor.lat, anchor.lon), md = site ? site.maxD : 0;
    const R = DD.rng(DD.hash(today() + (site ? site.key : anchor.lat.toFixed(3))));
    const pool = DD.ITEMS.filter(it => !it.heritage && it.rate >= 0.05 && (!it.rock || it.rock === qg.rock) && qg.layers.some(L => it.layer.includes(L.key) && L.top < Math.max(8, md + 4)));
    const who = ['동네 고물상', '조경 업체', '광물 수집가', '근대사 박물관', '건축 자재상', '지질 동호회'];
    S.quests = [];
    for (let i = 0; i < 3 && pool.length; i++) { const it = pool.splice(Math.floor(R() * pool.length), 1)[0]; const qty = Math.round(it.rate >= 1 ? 8 + R() * 12 : it.rate >= 0.3 ? 3 + R() * 5 : it.rate >= 0.1 ? 2 + R() * 2 : 1); S.quests.push({ item: it.id, qty, reward: Math.round((it.value * qty * 1.8 + 3000) / 100) * 100, who: who[Math.floor(R() * who.length)], done: false }); }
    S.questDay = today(); save(true);
  }

  // ── 거래소(서버 검증: DD.Net) ───────────────────────
  let listings = [], listingsReady = false, histCache = {};
  const uidNow = () => DD.Net.ready ? DD.Net.uid() : null;
  function npcOffers() {
    const R = DD.rng(DD.hash('npc' + today())), pool = DD.ITEMS.filter(it => !it.heritage && it.value >= 60), out = [];
    for (let i = 0; i < 6; i++) { const it = pool[Math.floor(R() * pool.length)], qty = it.value > 10000 ? 1 : 1 + Math.floor(R() * 5); out.push({ id: 'npc' + i, item: it.id, qty, price: Math.round(it.value * (1.05 + R() * 0.45) / 10) * 10, who: ['고물상 김씨', '광물상 이씨', '수집가 박씨'][Math.floor(R() * 3)] }); }
    if (S.npcDay !== today()) { S.npcDay = today(); S.npcBought = []; }
    return out.filter(o => !S.npcBought.includes(o.id));
  }
  async function refreshListings() { listings = await DD.Net.listings(); listingsReady = true; if (sheetName === 'market') drawSheet(); }
  async function loadHistory(id) { histCache[id] = { t: Date.now(), d: await DD.Net.history(id) }; if (sheetName === 'item' || sheetName === 'market') drawSheet(); }
  // 시세 그래프: 체결 기록(서버) + 과거 흐름
  function historyChart(it) {
    const hc = histCache[it.id]; if (!hc || Date.now() - hc.t > 60000) { if (!hc || !hc.loading) { histCache[it.id] = Object.assign(hc || { d: [] }, { loading: true, t: hc ? hc.t : 0 }); loadHistory(it.id); } }
    const pts = DD.Net.series(it, (histCache[it.id] || {}).d || []), w = 300, h = 70, ps = pts.map(p => p.price), mn = Math.min(...ps), mx = Math.max(...ps);
    const X = i => (i / Math.max(1, pts.length - 1) * w).toFixed(1), Y = v => (h - 8 - (v - mn) / (mx - mn + 1e-6) * (h - 16)).toFixed(1);
    const d = pts.map((p, i) => (i ? 'L' : 'M') + X(i) + ' ' + Y(p.price)).join(' ');
    const dots = pts.map((p, i) => p.npc ? '' : '<circle cx="' + X(i) + '" cy="' + Y(p.price) + '" r="3" fill="#7FE9F2"/>').join('');
    const real = pts.filter(p => !p.npc), last = pts[pts.length - 1].price;
    return '<div class="spark"><small>시세 그래프 · 점은 거래소 실제 체결(' + real.length + '건)</small><svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true"><path d="' + d + '" fill="none" stroke="#F2C14E" stroke-width="2.5" vector-effect="non-scaling-stroke"/>' + dots + '</svg><small>최저 ' + won(mn) + ' · 최고 ' + won(mx) + ' · 최근 ' + won(last) + '</small></div>';
  }
  function sparkSvg(it) { return historyChart(it); }
  function marketSheet() {
    const t = sheetTab.market || 'buy', me = uidNow();
    if (!listingsReady) refreshListings();
    let h = tabs('market', [['buy', '매물'], ['mine', '내 등록'], ['sell', '판매 등록']]);
    h += '<p class="note">' + (DD.Net.kind === 'supabase' ? '공유 서버(Supabase)에 연결됨' : '로컬 모의 서버로 거래 중 · Supabase 키를 넣으면 다른 플레이어와 거래해요') + ' · 판매 수수료 ' + Math.round(DD.Net.RULE.fee * 100) + '% · 가격·수량·잔액은 서버가 검증해요</p>';
    const row = (it, top, sub, btn) => '<div class="row"><img class="ri" alt="" src="' + DD.Cut.icon(it.id, 64).toDataURL() + '"><div class="main"><b>' + top + '</b><small>' + sub + '</small></div>' + btn + '</div>';
    const nm = s => String(s).startsWith('npc:') ? s.slice(4) : (s === me ? '나' : '플레이어');
    if (t === 'buy') {
      const open = listings.filter(l => l.status === 'open' && l.seller !== me);
      h += '<h3>플레이어 매물</h3>' + (open.length ? open.map(l => { const it = DD.ITEM[l.item]; if (!it) return ''; return row(it, esc(it.name) + ' ×' + l.qty, esc(nm(l.seller)) + ' · 개당 ' + won(l.price) + ' (시세 ' + won(it.value) + ')', '<button data-act="buy" data-id="' + esc(l.id) + '">' + won(l.price * l.qty) + '</button>'); }).join('') : '<p class="note">' + (listingsReady ? '올라온 매물이 없어요.' : '불러오는 중…') + '</p>');
      h += '<h3>NPC 상인</h3>' + npcOffers().map(o => { const it = DD.ITEM[o.item]; return row(it, esc(it.name) + ' ×' + o.qty, o.who + ' · 개당 ' + won(o.price), '<button data-act="npcBuy" data-id="' + o.id + '">' + won(o.price * o.qty) + '</button>'); }).join('');
    } else if (t === 'mine') {
      const mine = listings.filter(l => l.seller === me && l.status !== 'cancelled');
      h += mine.length ? mine.map(l => { const it = DD.ITEM[l.item]; if (!it) return ''; const tot = l.price * l.qty, fee = DD.Net.feeOf(tot); return row(it, esc(it.name) + ' ×' + l.qty, '개당 ' + won(l.price) + ' · ' + (l.status === 'open' ? '판매 중' : '판매 완료 · 수수료 ' + won(fee) + ' 빼고 ' + won(tot - fee) + ' 입금'), l.status === 'open' ? '<button data-act="cancel" data-id="' + esc(l.id) + '">내리기</button>' : '<span class="chip">정산됨</span>'); }).join('') : '<p class="note">등록한 매물이 없어요.</p>';
    } else {
      const list = invList();
      if (!list.filter(it => !it.heritage).length) h += '<p class="note">올릴 물건이 없어요.</p>';
      else h += '<form id="sellForm"><label class="field">물건<select id="sfItem">' + list.filter(it => !it.heritage).map(it => '<option value="' + it.id + '">' + esc(it.name) + ' (보유 ' + S.inv[it.id] + ')</option>').join('') + '</select></label><div id="sfSpark"></div><div class="grid2"><label class="field">수량<input id="sfQty" type="number" min="1" value="1" inputmode="numeric"></label><label class="field">개당 가격<input id="sfPrice" type="number" min="1" inputmode="numeric"></label></div><p class="note" id="sfFee"></p><button type="submit" class="wide pri">거래소에 올리기</button></form><p class="note">올린 물건은 서버 보관함으로 옮겨져요. 팔리면 수수료를 뺀 금액이 들어와요.</p>';
    }
    return h;
  }
  function bindMarketForm() {
    const f = $('sellForm'); if (!f) return;
    const fee = () => { const it = DD.ITEM[$('sfItem').value], q = Math.floor(+$('sfQty').value) || 0, p = Math.floor(+$('sfPrice').value) || 0, [lo, hi] = DD.Net.band(it), tot = q * p; $('sfFee').textContent = '허용 가격 ' + won(lo) + '~' + won(hi) + ' · 판매되면 ' + won(tot) + ' − 수수료 ' + won(DD.Net.feeOf(tot)) + ' = ' + won(tot - DD.Net.feeOf(tot)); };
    const setP = () => { const it = DD.ITEM[$('sfItem').value]; $('sfPrice').value = it.value; $('sfSpark').innerHTML = historyChart(it); fee(); };
    $('sfItem').onchange = setP; $('sfQty').oninput = fee; $('sfPrice').oninput = fee; setP();
    f.onsubmit = async e => {
      e.preventDefault();
      const id = $('sfItem').value, qty = Math.floor(+$('sfQty').value), price = Math.floor(+$('sfPrice').value);
      if (!(qty > 0) || qty > (S.inv[id] || 0)) { warn('수량을 확인해 주세요'); return; }
      await syncNow(); const r = await DD.Net.list(id, qty, price);
      if (!r || !r.ok) { warn((r && r.err) || '등록에 실패했어요'); return; }
      await syncNow(); toast('거래소에 올렸어요', DD.ITEM[id].name + ' ×' + qty, 'info'); sheetTab.market = 'mine'; await refreshListings(); render();
    };
  }
  async function marketBuy(id) {
    const l = listings.find(x => x.id === id); if (!l) return; if (S.money < l.price * l.qty) { warn('돈이 부족해요'); return; }
    await syncNow(); const r = await DD.Net.buy(id);
    if (!r || !r.ok) { warn((r && r.err) || '구매에 실패했어요'); await refreshListings(); return; }
    await syncNow(); DD.Audio.coin(); toast('구매 완료 · ' + DD.ITEM[r.item].name + ' ×' + r.qty, won(r.total), 'info'); await refreshListings(); render();
  }
  async function marketCancel(id) {
    await syncNow(); const r = await DD.Net.cancel(id);
    if (!r || !r.ok) { warn((r && r.err) || '내리기에 실패했어요'); return; }
    await syncNow(); toast('매물을 내렸어요', '물건이 가방으로 돌아왔어요', 'info'); await refreshListings(); render();
  }
  function npcBuy(id) {
    const o = npcOffers().find(x => x.id === id); if (!o) return; const total = o.price * o.qty; if (S.money < total) { warn('돈이 부족해요'); return; }
    S.money -= total; S.inv[o.item] = (S.inv[o.item] || 0) + o.qty; S.dex[o.item] = 1; S.npcBought.push(id); save(true); DD.Audio.coin();
    toast('구매 완료 · ' + DD.ITEM[o.item].name + ' ×' + o.qty, o.who, 'info');
  }

  // ── 여러 기기 저장 동기화: 버전(rev) 비교 + 3방향 병합 ─────────
  // base = 마지막으로 서버와 맞춘 순간의 값. 돈·연료·가방·소모품은 (서버 값 + 내 변화량)으로 합치고,
  // 부지는 더 깊이 판 쪽, 도감·장비는 합집합을 남겨 어느 기기의 진행도 덮어쓰지 않는다.
  const snap = o => ({ money: o.money, fuel: o.fuel, inv: Object.assign({}, o.inv), cons: Object.assign({}, o.cons) });
  function mergeInto(L, B, Rm) {
    const num = (l, b, r) => (b === undefined || b === null) ? Math.max(l || 0, r || 0) : Math.max(0, (r || 0) + ((l || 0) - (b || 0)));
    L.money = num(L.money, B && B.money, Rm.money); L.fuel = num(L.fuel, B && B.fuel, Rm.fuel);
    ['inv', 'cons'].forEach(k => { const keys = new Set([...Object.keys(L[k] || {}), ...Object.keys(Rm[k] || {})]); L[k] = L[k] || {}; keys.forEach(id => { L[k][id] = num(L[k][id], B ? (B[k][id] || 0) : undefined, (Rm[k] || {})[id]); }); });
    Object.values(Rm.sites || {}).forEach(rs => { const ls = L.sites[rs.key]; if (!ls) L.sites[rs.key] = rs; else if (rs.V > ls.V + 1e-6) Object.assign(ls, rs); });
    Object.assign(L.dex, Rm.dex || {}); Object.keys(Rm.gear || {}).forEach(g => { if (Rm.gear[g]) L.gear[g] = 1; });
    (Rm.tools || []).forEach(t => { if (!L.tools.includes(t)) L.tools.push(t); });
    L.tut = Math.max(L.tut || 0, Rm.tut || 0); L.onboarded = L.onboarded || Rm.onboarded;
    if (Rm.questDay === L.questDay && Rm.quests && Rm.quests.length === L.quests.length) L.quests.forEach((q, i) => { q.done = q.done || Rm.quests[i].done; });
    if (Rm.npcDay === L.npcDay) (Rm.npcBought || []).forEach(x => { if (!L.npcBought.includes(x)) L.npcBought.push(x); });
  }
  let syncing = null, lastSync = 0;
  function syncNow() {
    if (syncing) return syncing;
    syncing = (async () => {
      let merged = false;
      try {
        for (let i = 0; i < 4; i++) {
          const r = await DD.Net.pullSave(), rrev = r ? r.rev : 0;
          if (r && rrev !== S.sync.rev) { mergeInto(S, S.sync.base, r.data); merged = true; if (site) { actx = ctxFor(site); site.D = DfromV(site.V); } }
          const data = Object.assign({}, S); delete data.sync;
          const p = await DD.Net.pushSave(rrev, data);
          if (p.ok) { S.sync = { rev: p.rev, base: snap(S) }; lastSync = Date.now(); localSave(); setSaveDot('동기화됨'); break; }
        }
      } catch (e) { setSaveDot('오프라인 저장'); }
      syncing = null; if (merged) { refreshSites(); if (site) drawPit(); } render(); if (sheetName) drawSheet();
    })();
    return syncing;
  }

  // ── 튜토리얼 ─────────────────────────────────────
  const TUT = [
    { el: 'bDig', t: '굴착 버튼을 눌러 땅을 파 보세요', s: '누르고 있으면 계속 파요', ev: 'dig', need: 6 },
    { el: 'nav-bag', t: '무언가 나왔어요! 가방을 열어 보세요', ev: 'sheet:bag', wait: 'find' },
    { el: 'nav-shop', t: '상점의 고물상에 팔아 돈을 벌어요', ev: 'sell' },
    { el: 'nav-quest', t: '의뢰를 채우면 더 크게 벌 수 있어요', ev: 'sheet:quest' },
    { el: 'bSection', t: '단면을 눌러 땅속을 들여다보세요', ev: 'cut' },
    { el: '@player', t: '땅을 탭하면 그곳으로 걸어가요', s: '건물은 돌아서 가요 · 내 위치 주변 60m 안에서만', ev: 'walk' },
    { el: 'mini', t: '미니맵을 누르면 위성지도가 열려요', s: '지도에서 내 부지를 찾아 걸어갈 수 있어요', ev: 'map' }
  ];
  let tutCount = 0, tutWaitDone = false;
  function tutShow() {
    const el = $('coach');
    if (!S || S.tut >= TUT.length) { el.classList.remove('on'); return; }
    const step = TUT[S.tut]; if (step.wait && !tutWaitDone && !Object.keys(S.inv).some(k => S.inv[k] > 0)) { el.classList.remove('on'); return; }
    if (!worldReady || !$('title').classList.contains('gone') || cutOn && step.ev !== 'cut') { el.classList.remove('on'); return; }
    let r;
    if (step.el === '@player') { const p = DD.World._.player.position, q = DD.World.project(p.x, p.y + 1.6, p.z); r = { left: q[0] - 40, top: q[1] - 50, width: 80, height: 90, bottom: q[1] + 40 }; }
    else { const tgt = $(step.el); if (!tgt) return; r = tgt.getBoundingClientRect(); }
    $('coachT').textContent = step.t; $('coachS').textContent = step.s || ('튜토리얼 ' + (S.tut + 1) + ' / ' + TUT.length);
    el.classList.add('on');
    const ring = $('coachRing'); ring.style.left = (r.left - 6) + 'px'; ring.style.top = (r.top - 6) + 'px'; ring.style.width = (r.width + 12) + 'px'; ring.style.height = (r.height + 12) + 'px';
    // 말풍선 자리: 위·아래·왼쪽·오른쪽 후보 중 미니맵·버튼·패널·대상과 가장 덜 겹치는 곳
    const bub = $('coachBub'), bw = Math.min(300, innerWidth - 24); bub.style.width = bw + 'px';
    const bh = bub.offsetHeight || 64, cx = r.left + r.width / 2, cy = r.top + r.height / 2, M = 12;
    const avoid = ['miniBtn', 'tools', 'top', 'panel', 'toasts'].map(id => $(id)).filter(e => e && e.offsetParent !== null).map(e => e.getBoundingClientRect()).concat([{ left: r.left - 6, top: r.top - 6, right: r.left + r.width + 6, bottom: r.top + r.height + 6 }]);
    const ov = (x, y) => avoid.reduce((a, q) => a + Math.max(0, Math.min(x + bw, q.right) - Math.max(x, q.left)) * Math.max(0, Math.min(y + bh, q.bottom) - Math.max(y, q.top)), 0);
    const clampX = x => Math.max(M, Math.min(innerWidth - bw - M, x)), clampY = y => Math.max(M, Math.min(innerHeight - bh - M, y));
    const cands = [['up', clampX(cx - bw / 2), r.top - bh - 14], ['down', clampX(cx - bw / 2), r.top + r.height + 14], ['side', r.left - bw - 14, clampY(cy - bh / 2)], ['side', r.left + r.width + 14, clampY(cy - bh / 2)], ['side', clampX(cx - bw / 2), clampY(innerHeight * 0.42)]]
      .filter(c => c[1] >= M - 1 && c[1] + bw <= innerWidth - M + 1 && c[2] >= M - 1 && c[2] + bh <= innerHeight - M + 1)
      .map((c, i) => ({ c, s: ov(c[1], c[2]) + i * 30 })).sort((a, b) => a.s - b.s);
    const best = cands.length ? cands[0].c : ['side', clampX(cx - bw / 2), M];
    bub.style.left = best[1] + 'px'; bub.style.top = best[2] + 'px';
    bub.classList.toggle('below', best[0] === 'down'); bub.classList.toggle('side', best[0] === 'side');
    bub.style.setProperty('--ax', Math.max(18, Math.min(bw - 18, cx - best[1])) + 'px');
  }
  function tutCheck(ev) {
    if (!S || S.tut >= TUT.length) return;
    if (ev === 'find') { tutWaitDone = true; tutShow(); }
    const step = TUT[S.tut]; if (step.ev !== ev) return;
    if (step.need) { tutCount++; if (tutCount < step.need) return; }
    tutCount = 0; S.tut++; save(true);
    if (S.tut >= TUT.length) { S.money += 20000; DD.Audio.coin(); confetti('#7FE9F2'); toast('튜토리얼 완료!', '보너스 ₩20,000', 'info'); }
    setTimeout(tutShow, 400);
  }
  window.addEventListener('resize', () => setTimeout(tutShow, 100));
  $('coachSkip').onclick = () => { if (!S) return; DD.Audio.click(); S.tut = TUT.length; save(true); tutShow(); toast('튜토리얼을 건너뛰었어요', '설정에서 다시 볼 수 있어요', 'info'); };

  // ── 위치 & 지도 ───────────────────────────────────
  let gpsOK = false, watchId = null, locToken = 0;
  function tryGPS(manual) {
    if (!navigator.geolocation) { if (manual) warn('이 기기에서 GPS를 쓸 수 없어요'); fallbackLoc(); return; }
    let done = false;
    const fail = () => { if (done) return; done = true; gpsOK = false; if (manual) warn('위치 권한을 얻지 못했어요'); fallbackLoc(); };
    const t = setTimeout(fail, 8000);
    try {
      navigator.geolocation.getCurrentPosition(p => {
        if (done) return; done = true; clearTimeout(t); gpsOK = true;
        onGps(p.coords.latitude, p.coords.longitude, p.coords.accuracy);
        let lastW = 0; if (watchId == null) watchId = navigator.geolocation.watchPosition(q => { const n = Date.now(); if (n - lastW < 3000) return; lastW = n; onGps(q.coords.latitude, q.coords.longitude, q.coords.accuracy); }, () => { }, { enableHighAccuracy: true, maximumAge: 5000 });
      }, fail, { enableHighAccuracy: true, timeout: 7000, maximumAge: 60000 });
    } catch (e) { fail(); }
  }
  function fallbackLoc() { if (anchor) return; const l = S.loc || { lat: 37.5663, lon: 126.9779, how: '기본 위치' }; setLocation(l.lat, l.lon, l.how || '기본 위치', true); }
  async function setLocation(lat, lon, how, firstFallback) {
    const tk = ++locToken;
    S.loc = { lat, lon, how };
    $('locName').textContent = '현재 위치'; $('locSub').textContent = '지도 불러오는 중';
    window.DDLoad && !worldReady && DDLoad(0.62, '지도와 지형을 불러오는 중…');
    const [map, ter, sat] = await Promise.all([DD.fetchOSM(lat, lon).catch(() => DD.genMap(lat, lon)), DD.fetchTerrain(lat, lon).catch(() => null), DD.fetchSatCover(lat, lon).catch(() => null)]);
    map.sat = map.source === 'osm' ? sat : null;
    try { DD.infill(map); } catch (e) { console.warn('infill', e); }
    if (tk !== locToken) return;
    window.DDLoad && !worldReady && DDLoad(0.84, '도시를 짓는 중…');
    await new Promise(r => setTimeout(r, 30));
    DD.World.setTerrain(ter); S.alt = ter ? Math.round(ter.h0) : null;
    if (cutOn) setCut(false);
    anchor = { lat, lon }; S.anchor = anchor; toLocal = DD.toLocal(lat, lon); toLL = DD.toLatLon(lat, lon);
    mapInfo = map; ctxCache.clear(); site = null;
    DD.World.setMap(map); DD.World.setTool(S.tool); DD.World.setGps(0, 0, WALK_R);
    refreshSites();
    // 플레이어: 저장된 자리가 이동 범위 안이면 그 자리, 아니면 GPS 지점(구덩이 안이면 가장자리로)
    let px = 0, pz = 0;
    if (S.player) { const [x, z] = toLocal(S.player.lat, S.player.lon); if (Math.hypot(x, z) < WALK_R) { px = x; pz = z; } }
    DD.World.pitCircles().forEach(p => { const d = Math.hypot(px - p.x, pz - p.z); if (d < p.rim + 2) { const a = d > 0.01 ? Math.atan2(pz - p.z, px - p.x) : -0.35; px = p.x + Math.cos(a) * (p.rim + 2.2); pz = p.z + Math.sin(a) * (p.rim + 2.2); } });
    // GPS 지점이 건물·물 안이면(예: 시청 안) 가장 가까운 바깥 땅으로
    if (inBuilding(px, pz) || DD.World.blockedAt(px, pz)) { let done = false; for (let r = 2; r < 60 && !done; r += 1.5) for (let a = 0; a < 24 && !done; a++) { const x = px + Math.cos(a / 24 * 6.283) * r, z = pz + Math.sin(a / 24 * 6.283) * r; if (!inBuilding(x, z) && !DD.World.blockedAt(x, z)) { px = x; pz = z; done = true; } } }
    DD.World.setPlayer(px, pz); updateActive(); DD.World.focus();
    $('locSub').textContent = how + (S.alt !== null && S.alt !== undefined ? ' · 해발 ' + S.alt + 'm' : '');
    ensureQuests(); render(); save(true);
    if (firstFallback && !gpsOK) toast('기기 위치를 쓸 수 없어 기본 위치에서 시작해요', '왼쪽 위 위치를 눌러 바꿀 수 있어요', 'info');
    worldReady = true; hideLoading(); tutShow();
    if (map.source === 'osm' && !sat) retrySat(tk, map, lat, lon, 0);
  }
  // 위성 타일을 처음에 못 받으면(느린 망·일시 오류) 잠시 뒤 다시 받아 빈 땅을 채우고 도시를 다시 짓는다.
  // 캐릭터·구덩이 자리와 겹치는 채운 건물은 빼서 갇히지 않게 한다.
  function retrySat(tk, map, lat, lon, n) {
    if (n >= 3) return;
    setTimeout(async () => {
      if (tk !== locToken || map.sat) return;
      let s = null; try { s = await DD.fetchSatCover(lat, lon); } catch (e) { }
      if (tk !== locToken) return;
      if (!s) { retrySat(tk, map, lat, lon, n + 1); return; }
      map.sat = s; const b0 = map.buildings.length; let added = 0;
      try { added = DD.infill(map); } catch (e) { console.warn('infill', e); }
      if (!added) return;
      const [px, pz] = DD.World.playerXZ(), keep = DD.World.pitCircles().map(p => [p.x, p.z, p.rim + 3]).concat([[px, pz, 4]]);
      const inP = DD.World._.inPoly;
      map.buildings = map.buildings.filter((b, i) => i < b0 || !b.gen || !keep.some(([x, z, r]) => inP(x, z, b.pts) || b.pts.some(q => Math.hypot(q[0] - x, q[1] - z) < r)));
      DD.World.setMap(map); DD.World.setTool(S.tool); DD.World.setPlayer(px, pz); ctxCache.clear(); refreshSites();
    }, [6000, 15000, 40000][n]);
  }
  const WALK_R = 60;
  // GPS가 움직이면: 가까우면 이동 범위만 옮기고, 멀어지면 지도를 다시 불러옴
  function onGps(lat, lon, acc) {
    S.gpsPt = { lat, lon }; $('locSub').textContent = 'GPS ±' + Math.round(acc) + 'm';
    if (!anchor || distM(anchor.lat, anchor.lon, lat, lon) > 220) { setLocation(lat, lon, 'GPS ±' + Math.round(acc) + 'm'); return; }
    const [gx, gz] = toLocal(lat, lon); DD.World.setGps(gx, gz, WALK_R);
    const [px, pz] = DD.World.playerXZ(); if (Math.hypot(px - gx, pz - gz) > WALK_R) DD.World.walkTo(gx, gz, () => updateActive());
  }
  DD.World.onTapGround = function (nx, ny) {
    if (cutOn || !anchor) return; const hit = DD.World._.raycastGround(nx, ny); if (!hit) return;
    const [gx, gz, gR] = DD.World.gpsXZ(); if (Math.hypot(hit.x - gx, hit.z - gz) > gR) { DD.World.pulseWalkRing && DD.World.pulseWalkRing(); warn('여기가 걸을 수 있는 끝이에요 · 내 위치에서 ' + gR + 'm까지'); }
    if (!DD.World.walkTo(hit.x, hit.z, () => { updateActive(); savePlayer(); })) { warn('건물 안으로는 들어갈 수 없어요'); return; } tutCheck('walk');
  };
  function savePlayer() { if (!toLL) return; const [x, z] = DD.World.playerXZ(), [la, lo] = toLL(x, z); S.player = { lat: la, lon: lo }; save(); }
  function miniState() {
    if (!anchor) return null; const g = DD.World.gpsXZ(), a = site ? site.key : null;
    return { anchor, map: mapInfo, player: DD.World.playerXZ(), gps: g, yaw: DD.World._.cam.yaw, sites: DD.World.pitCircles().map(p => ({ key: p.key, x: p.x, z: p.z, rim: p.rim, D: p.D, active: p.key === a })) };
  }

  // ── 입력 ─────────────────────────────────────────
  let holdT = null;
  const bDig = $('bDig');
  bDig.addEventListener('pointerdown', e => { e.preventDefault(); DD.Audio.unlock(); if (!site) { if (anchor && !cutOn) createSiteHere(); return; } digTap(); clearInterval(holdT); holdT = setInterval(digTap, isHand() ? 900 : 650); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => bDig.addEventListener(ev, () => clearInterval(holdT)));
  bDig.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); digTap(); } });
  $('bAuto').onclick = () => {
    if (!site) return; DD.Audio.click(); const tool = DD.TOOL[S.tool];
    if (site.auto.until > Date.now()) { modal('자동 굴착 중', '<p>' + hhmm(site.auto.until - Date.now()) + ' 남았어요. 앱을 닫아도 다시 열었을 때 그동안 판 만큼 정산돼요.</p>', [{ t: '중지', fn: () => { site.auto.until = 0; save(true); render(); } }, { t: '계속', pri: true }]); return; }
    const who = isHand() ? '인부' : '굴착기 기사';
    modal('자동 굴착', '<p>' + who + '를 고용해 앱을 닫아 둔 동안에도 파요. 시간당 ' + won(tool.hire) + (tool.fuel ? ', 경유 약 ' + tool.fuel + 'L/h' : '') + '.</p><p class="mute">지층·흙더미·경유 상태 때문에 일찍 멈출 수 있어요.</p>', [1, 2, 4, 8].map(h => ({ t: h + '시간 ' + won(tool.hire * h), fn: () => startAuto(h) })).concat([{ t: '취소' }]));
  };
  $('bTool').onclick = () => openSheet('tool');
  $('nav').addEventListener('click', e => { const b = e.target.closest('button'); if (b) openSheet(b.dataset.sheet); });
  $('stat').onclick = () => { $('panel').classList.toggle('more'); DD.Audio.click(); setTimeout(tutShow, 250); };
  let cutOn = false;
  function setCut(on) {
    if (on && !site) { warn('가까운 구덩이가 없어요 · 구덩이 옆으로 가거나 새로 파세요'); return; }
    if (on && DD.World.isWalking()) return;
    cutOn = on; $('bSection').setAttribute('aria-pressed', on); $('bSection').textContent = on ? '지도' : '단면';
    $('bXray').style.display = $('bFocus').style.display = on ? 'none' : '';
    DD.Cut.show(on); DD.World.setCut(on); DD.Audio.click(); if (on) tutCheck('cut');
    $('miniBtn').style.display = on ? 'none' : '';
  }
  $('bSection').onclick = () => setCut(!cutOn);
  $('locPill').onclick = () => openSheet('loc');
  $('bSet').onclick = () => openSheet('set');
  $('bFocus').onclick = () => { DD.World.focus(); DD.Audio.click(); };
  const sndLabel = () => { const on = S.settings.sfx; $('bSnd').setAttribute('aria-pressed', !on); $('bSnd').innerHTML = '소리<small>' + (on ? 'ON' : 'OFF') + '</small>'; };
  $('bSnd').onclick = () => { S.settings.sfx = !S.settings.sfx; S.settings.bgm = S.settings.sfx; DD.Audio.set({ sfx: S.settings.sfx, bgm: S.settings.bgm }); sndLabel(); DD.Audio.click(); save(true); };
  $('bXray').onclick = () => { const on = $('bXray').getAttribute('aria-pressed') !== 'true'; $('bXray').setAttribute('aria-pressed', on); $('bXray').innerHTML = '투시<small>' + (on ? 'ON' : 'OFF') + '</small>'; DD.World.setXray(on); DD.Audio.click(); };
  document.addEventListener('pointerdown', () => DD.Audio.unlock(), { once: true });

  // ── 시작 화면·온보딩 ─────────────────────────────
  function applyFeel() { const st = S.settings; DD.Audio.set({ sfx: st.sfx, bgm: st.bgm, vib: st.vib, vibK: st.vibK }); DD.World.setShake(st.shakeK); DD.World.setWeatherOn(st.weather !== false); DD.World.setLabels && DD.World.setLabels(st.labels !== false); }
  let worldReady = false, titleGone = false;
  function hideLoading() { if (titleGone) $('title').classList.add('gone'); window.DDLoad && DDLoad(1, '준비됐어요'); }
  function start() {
    S = Object.assign(newSave(), loadLocal() || {}); S.settings = Object.assign(newSave().settings, S.settings || {});
    DD.World.init($('view'), { quality: S.settings.quality }); DD.World.setTimeMode(S.settings.time); applyFeel();
    const WXN = { rain: ['비가 와요', '빗방울이 구덩이에 고여요 · 굴착 속도는 그대로예요'], snow: ['눈이 내려요', '현장이 하얗게 덮여요 · 미끄럼 조심'], fog: ['안개가 꼈어요', '멀리 있는 건물이 흐릿해요'] };
    DD.World.onWeather = k => { if (WXN[k] && titleGone) toast(WXN[k][0], WXN[k][1], 'info'); };
    DD.World.setAutoQuality(S.settings.autoQ !== false);
    DD.World.onAutoQuality = (q, fps) => { S.settings.quality = q; save(true); toast('화면이 느려서 그래픽 품질을 낮췄어요', Math.round(fps) + 'fps → ' + (q === 'low' ? '낮음' : '중간') + ' · 설정에서 바꿀 수 있어요', 'info'); };
    DD.Cut.init($('cut')); sndLabel(); window.DDLoad && DDLoad(S.onboarded ? 0.58 : 1, S.onboarded ? '현장을 불러오는 중…' : '');
    if (S.onboarded && S.loc) setLocation(S.loc.lat, S.loc.lon, S.loc.how || '저장된 위치');
    $('bStart').disabled = false;
    $('bStart').onclick = () => {
      DD.Audio.unlock(); DD.Audio.click(); titleGone = true;
      if (!S.onboarded) {
        $('title').classList.add('gone');
        modal('내가 선 곳을 파요', '<p>DIG DEEEP은 지금 있는 곳의 땅을 파는 게임이에요. 위치를 쓰면 실제 동네 지도 위에 내 굴착 현장이 생겨요.</p><p class="mute">위치는 지도를 만드는 데만 쓰고, 다른 사람에게는 보이지 않아요.</p>',
          [{ t: '직접 고르기', fn: () => { S.onboarded = true; fallbackLoc(); setTimeout(() => openSheet('loc'), 600); setTimeout(tutShow, 1200); } }, { t: '현재 위치 사용', pri: true, fn: () => { S.onboarded = true; tryGPS(true); setTimeout(tutShow, 1500); } }]);
      } else { if (worldReady) $('title').classList.add('gone'); else $('loadMsg').textContent = '현장을 불러오는 중…'; tryGPS(false); setTimeout(tutShow, 1200); }
    };
    setInterval(() => { if (!anchor) return; if (!cutOn && !DD.World.isWalking()) updateActive(); if (site) { autoRun(Date.now(), false); checkPause(); } render(); }, 1000);
    setInterval(() => { const m = miniState(); if (m) DD.Mini.update(m); }, 250);
    DD.Mini.init({ mini: $('mini'), miniBtn: $('miniBtn'), full: $('mapCv'), close: $('mapClose'), modeBtns: [...document.querySelectorAll('#mapFull [data-mode]')], zoomIn: $('mapIn'), zoomOut: $('mapOut'), me: $('mapMe'), list: $('mapList'), attr: $('mapAttr'),
      onWalk: (x, z) => { const [gx, gz, R] = DD.World.gpsXZ(); if (Math.hypot(x - gx, z - gz) > R) { warn('이동 범위(' + R + 'm) 밖이에요 · 실제로 그쪽으로 걸어가 보세요'); return; } if (!DD.World.walkTo(x, z, () => { updateActive(); savePlayer(); })) { warn('건물 안으로는 들어갈 수 없어요'); return; } DD.Mini.close(); },
      onSite: key => { const p = DD.World.pitCircles().find(c => c.key === key), [gx, gz, R] = DD.World.gpsXZ(); if (!p) return; if (Math.hypot(p.x - gx, p.z - gz) > R + p.rim) { warn('이 부지는 이동 범위 밖이에요 · 실제로 가까이 가야 해요'); DD.Mini.focusSite(p.x, p.z); return; } DD.Mini.close(); const [px, pz] = DD.World.playerXZ(), a = Math.atan2(pz - p.z, px - p.x); DD.World.walkTo(p.x + Math.cos(a) * (p.rim + 1.6), p.z + Math.sin(a) * (p.rim + 1.6), () => { updateActive(); savePlayer(); }); } });
    $('miniBtn').addEventListener('click', () => tutCheck('map'));
    DD.Mini.renderList = () => {
      const st = miniState(); if (!st) return; const [gx, gz, R] = st.gps;
      $('mapList').innerHTML = st.sites.length ? st.sites.map(p => { const d = Math.hypot(p.x - gx, p.z - gz); return '<button class="msite" data-k="' + esc(p.key) + '"><b>' + f1(p.D) + 'm</b><small>' + Math.round(d) + 'm · ' + (d < R + p.rim ? '걸어서 갈 수 있음' : '범위 밖') + '</small></button>'; }).join('') : '<p class="note">아직 판 부지가 없어요. 빈 땅에서 굴착을 누르면 부지가 생겨요.</p>';
      $('mapList').querySelectorAll('.msite').forEach(b => b.onclick = () => { const p = st.sites.find(x => x.key === b.dataset.k); DD.Mini.focusSite(p.x, p.z); });
    };
    requestAnimationFrame(tick);
    // 자동 검증용 훅(헤드리스 테스트에서 상태를 읽고 장면을 만들 때 사용)
    DD.debug = { get S() { return S; }, site: () => site, dig: digTap, newSite: createSiteHere, openSheet, closeSheet, setCut, render, sync: syncNow, map: () => mapInfo,
      setV(v) { if (!site) return; site.V = v; site.D = DfromV(v); site.maxD = Math.max(site.maxD, site.D); drawPit(); DD.World.snapPit(); render(); },
      addSpoil(v) { if (!site) return; site.spoil.mix += v; site.mix.push({ k: 'fill', v }); drawPit(); DD.World.snapPit(); render(); } };
    DD.Net.init().then(k => { if (DD.Net.error) toast(DD.Net.error, '', 'warn'); syncNow(); });
    if ('serviceWorker' in navigator && window.top === window.self && location.protocol === 'https:' && !/claude/.test(location.host)) navigator.serviceWorker.register('sw.js').catch(() => { });
  }
  start();
})(window.DD);
