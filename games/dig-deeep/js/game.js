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

  let S, site, geo, Sx, Vt, db = null, userApi = null, uid = null, mapInfo = null, saveDirty = false;

  // ── 저장 ──────────────────────────────────────────
  function newSave() {
    return { v: 1, money: DD.START_MONEY, inv: {}, tools: ['shovel'], tool: 'shovel', gear: {}, fuel: 0, sites: {}, cur: null, dex: {}, quests: [], questDay: '', npcDay: '', npcBought: [], savedAt: 0, loc: null, tut: 0, onboarded: false, settings: { sfx: true, bgm: true, vib: true, quality: 'mid', time: 'real' } };
  }
  function loadLocal() { try { const t = localStorage.getItem(KEY); if (t) return JSON.parse(t); } catch (e) { } return null; }
  function save(force) {
    saveDirty = true; if (!force) return;
    S.savedAt = Date.now(); const json = JSON.stringify(S);
    try { localStorage.setItem(KEY, json); } catch (e) { }
    if (db && uid) db.doc('data/users/' + uid + '/save').set({ json, savedAt: S.savedAt }).catch(() => { });
    saveDirty = false;
  }
  setInterval(() => { if (saveDirty) save(true); }, 15000);
  window.addEventListener('pagehide', () => save(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(true); });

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
  function inBuilding(x, z) { return mapInfo && mapInfo.buildings.some(b => DD.World._.inPoly(x, z, b.pts)); }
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
    if (!DD.World.isCut()) { const [x, z] = DD.World.playerXZ(), P = DD.World.pitCircles().find(p => p.key === site.key); if (P && Math.abs(Math.hypot(x - P.x, z - P.z) - (P.rim + 1.5)) > 0.9) { DD.World.goDig(() => digTap()); return; } }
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
      addVolume(tool.tap * tool.f[d2.cls] * wetFactor(), L2, null);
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
    const nowKey = DD.layerAt(geo, site.D + 0.01).key;
    if (nowKey !== prevKey && !sum) layerBanner(nowKey);
    drawPit(); render();
  }
  function rollItems(key, vol, sum) {
    for (const it of DD.ITEMS) {
      if (!it.layer.includes(key) || (it.rock && it.rock !== geo.rock)) continue;
      const lam = it.rate * vol * (S.gear.lamp && site.D > 10 ? 1.1 : 1);
      let n = Math.floor(lam); if (Math.random() < lam - n) n++;
      if (!n) continue;
      if (it.heritage) { heritage(it); continue; }
      S.inv[it.id] = (S.inv[it.id] || 0) + n;
      const first = !S.dex[it.id]; S.dex[it.id] = 1;
      if (it.cat !== '골재' && it.cat !== '잡동사니' || Math.random() < 0.12) { site.finds = site.finds || []; site.finds.push({ id: it.id, d: site.D, s: Math.random() }); if (site.finds.length > 50) site.finds.shift(); }
      if (sum) { sum[it.id] = (sum[it.id] || 0) + n; continue; }
      const r = rarityOf(it), big = first || r >= 2;
      DD.Audio.find(r);
      DD.World.found(DD.Cut.icon(it.id, 128), RARITY[r].c, big, () => { if (big) showCard(it, n, first); });
      findPill(it.name + ' ×' + n, (first ? '첫 발견 · ' : '') + RARITY[r].n + ' · GL-' + f1(site.D) + 'm');
      tutCheck('find');
    }
  }
  function heritage(it) {
    if (Date.now() < site.pausedUntil) return;
    site.pausedUntil = Date.now() + 3 * 60 * 1000;
    site.reward = Math.round(DD.HERITAGE_REWARD[0] + Math.random() * (DD.HERITAGE_REWARD[1] - DD.HERITAGE_REWARD[0]));
    site.rewardItem = it.id; S.dex[it.id] = 1; save(true);
    DD.Audio.find(4);
    DD.World.found(DD.Cut.icon(it.id, 128), RARITY[4].c, true, () => modal('매장유산으로 보이는 유물이 나왔어요',
      '<div class="cardart" style="--rc:' + RARITY[4].c + '"><img alt="" src="' + DD.Cut.icon(it.id, 160).toDataURL() + '"></div><p><b>' + esc(it.name) + '</b> · GL-' + f1(site.D) + 'm</p><p>공사 중 매장유산을 발견하면 즉시 작업을 멈추고 신고해야 해요(매장유산 보호 및 조사에 관한 법률). 신고 후 조사가 끝나면 보상금을 받아요.</p><p class="mute">게임에서는 3분 동안 이 부지의 굴착이 멈춰요.</p>',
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
    S.fuel -= fuel; addVolume(tool.auto * tool.f[def.cls] * wetFactor() * hours, L, sum); return '';
  }
  function autoRun(now, offline) {
    const a = site.auto; if (!a.until) return;
    const end = Math.min(now, a.until); let t = a.last || end; const sum = offline ? {} : null; let stop = ''; const V0 = site.V;
    while (t < end) { const step = Math.min(offline ? 60000 : 5000, end - t); stop = autoStep(step / 3600000, sum); t += step; if (stop) break; }
    a.last = end;
    if (stop) { a.until = 0; if (!offline) warn('자동 굴착 멈춤 · ' + stop); }
    else if (now >= a.until) { a.until = 0; if (!offline) toast('자동 굴착 시간이 끝났어요', '', 'info'); }
    if (offline && site.V - V0 > 0.001) {
      const ids = Object.keys(sum);
      modal('자리를 비운 동안', '<p>자동으로 <b>' + f1(site.V - V0) + '㎥</b>를 파서 지금 깊이는 <b>' + f1(site.D) + 'm</b>예요.</p>' + (ids.length ? '<div class="igrid small">' + ids.map(id => itemCard(DD.ITEM[id], sum[id])).join('') + '</div>' : '<p class="mute">새로 찾은 물건은 없어요.</p>') + (stop ? '<p class="mute">멈춘 이유: ' + esc(stop) + '</p>' : ''), [{ t: '확인', pri: true }]);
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
  function tick() {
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
      DD.World.setAuto(false); DD.Audio.engine(false); return;
    }
    const tool = DD.TOOL[S.tool], L = DD.layerAt(geo, site.D + 0.01), def = DD.LAYERS[L.key];
    if (site.day !== today()) { site.day = today(); site.dayStart = site.D; }
    $('today').textContent = '오늘 +' + f1(site.D - (site.dayStart || 0)) + ' m';
    const wet = site.D > geo.gw;
    $('layerNow').innerHTML = '<b>' + esc(def.name) + '</b> 굴착 중' + (wet ? ' · <span style="color:var(--blue)">지하수위 아래</span>' : ' · 아래는 미확인');
    const f = tool.f[def.cls], tapL = Math.round(tool.tap * f * wetFactor() * 1000);
    $('rate').innerHTML = esc(tool.name.split(' (')[0]) + ' · 1회 <b>' + (tapL >= 1000 ? f1(tapL / 1000) + '㎥' : tapL + 'L') + '</b> · 자동 <b>' + (Math.round(tool.auto * f * wetFactor() * 100) / 100) + '㎥/h</b>' + (tool.fuel ? ' · 경유 <b>' + f1(S.fuel) + 'L</b>' : '');
    const b = berm();
    $('spoilBar').style.width = Math.min(100, b.tot / b.cap * 100) + '%'; $('spoilBar').className = b.full ? 'full' : '';
    $('spoilTxt').textContent = f1(b.tot) + ' / ' + f1(b.cap) + '㎥';
    const on = site.auto.until > Date.now();
    $('bAuto').innerHTML = '자동 굴착' + (on ? '<span class="on">ON</span><span class="t">' + hhmm(site.auto.until - Date.now()) + '</span>' : '<span class="off">OFF</span><span class="t" style="color:var(--mute)">꺼짐</span>');
    $('bAuto').classList.toggle('active', on);
    DD.World.setAuto(on); DD.Audio.engine(on && !isHand());
    $('questDot').style.display = S.quests.some(q => !q.done && (S.inv[q.item] || 0) >= q.qty) ? 'block' : 'none';
  }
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
      return '<div class="cardart" style="--rc:' + RARITY[r].c + '"><img alt="" src="' + DD.Cut.icon(it.id, 160).toDataURL() + '"><span class="rar">' + RARITY[r].n + '</span></div><p class="cardname">' + esc(it.name) + '</p><p class="mute">' + esc(it.cat) + (it.note ? ' · ' + esc(it.note) : '') + '</p><p>나오는 곳: ' + it.layer.map(k => DD.LAYERS[k].name).join(', ') + ' · 시세 ' + won(it.value) + '</p>' + sparkSvg(it, 14) +
        (n ? '<p>보유 <b>' + n + '</b>개</p><div class="grid2"><button data-act="sell" data-id="' + it.id + '" data-n="1">1개 팔기 ' + won(it.value) + '</button><button data-act="sell" data-id="' + it.id + '" data-n="all">전부 팔기 ' + won(it.value * n) + '</button></div>' : '') + '<button data-act="back" style="width:100%;margin-top:8px">가방으로</button>';
    },
    tool() { return DD.TOOLS.map(t => { const own = S.tools.includes(t.id), cur = S.tool === t.id; return '<div class="row"><div class="main"><b>' + esc(t.name) + '</b><small>' + esc(t.desc) + ' · 1회 ' + (t.tap >= 0.05 ? t.tap + '㎥' : Math.round(t.tap * 1000) + 'L') + ' · 자동 ' + t.auto + '㎥/h</small></div>' + (cur ? '<span class="chip">사용 중</span>' : own ? '<button data-act="equip" data-id="' + t.id + '">사용</button>' : '<span class="chip">미보유</span>') + '</div>'; }).join('') + '<p class="note">장비는 상점에서 살 수 있어요. 지층이 단단할수록 더 강한 장비가 필요해요.</p>'; },
    shop() {
      const t = sheetTab.shop || 'sell';
      let h = tabs('shop', [['sell', '고물상·광물상'], ['spoil', '사토 반출'], ['tools', '장비'], ['fuel', '경유']]);
      if (t === 'sell') { const list = invList(); h += list.length ? list.map(it => '<div class="row"><img class="ri" alt="" src="' + DD.Cut.icon(it.id, 64).toDataURL() + '"><div class="main"><b>' + esc(it.name) + ' <span class="mute">×' + S.inv[it.id] + '</span></b><small>개당 ' + won(it.value) + '</small></div><button data-act="sell" data-id="' + it.id + '" data-n="all">' + won(it.value * S.inv[it.id]) + '</button></div>').join('') : '<p class="note">팔 물건이 없어요.</p>'; }
      else if (t === 'spoil') {
        const b = berm(); let net = 0;
        h += '<p>현장에 쌓인 흙 <b>' + f1(b.tot) + '㎥</b> (흐트러진 부피)</p>';
        Object.keys(site.spoil).forEach(k => { const v = site.spoil[k]; if (v < 0.01) return; const p = DD.SPOIL[k]; net += v * p.price; h += '<div class="row"><div class="main"><b>' + p.name + '</b><small>' + esc(p.note || '') + '</small></div><div class="r">' + f1(v) + '㎥<br>' + (p.price >= 0 ? '+' : '') + won(v * p.price) + '</div></div>'; });
        const trips = Math.ceil(b.tot / DD.TRUCK.cap), cost = trips * DD.TRUCK.cost;
        h += '<div class="row"><div class="main"><b>15톤 덤프트럭 ' + trips + '회</b><small>1회 약 ' + DD.TRUCK.cap + '㎥ · ' + won(DD.TRUCK.cost) + '</small></div><div class="r">-' + won(cost) + '</div></div>';
        h += '<p>정산 <b>' + (net - cost >= 0 ? '+' : '') + won(net - cost) + '</b></p><button data-act="haul" class="wide" ' + (b.tot < 0.05 || hauling ? 'disabled' : '') + '>' + (hauling ? '트럭 작업 중…' : '덤프트럭 부르기') + '</button>';
        h += '<p class="note">파낸 흙은 부피가 늘어나요(토사 약 1.2~1.25배, 암석 1.4~1.55배). 게임 가격이에요.</p>';
      } else if (t === 'tools') {
        h += DD.TOOLS.filter(x => x.price).map(x => '<div class="row"><div class="main"><b>' + esc(x.name) + '</b><small>' + esc(x.desc) + '</small></div>' + (S.tools.includes(x.id) ? '<span class="chip">보유</span>' : '<button data-act="buyTool" data-id="' + x.id + '">' + won(x.price) + '</button>') + '</div>').join('');
        h += DD.GEAR.map(x => '<div class="row"><div class="main"><b>' + esc(x.name) + '</b><small>' + esc(x.desc) + '</small></div>' + (S.gear[x.id] ? '<span class="chip">보유</span>' : '<button data-act="buyGear" data-id="' + x.id + '">' + won(x.price) + '</button>') + '</div>').join('');
      } else {
        h += '<p>보유 경유 <b>' + f1(S.fuel) + 'L</b></p>';
        [20, 100, 400].forEach(n => { h += '<div class="row"><div class="main"><b>경유 ' + n + 'L</b><small>L당 ' + won(DD.FUEL_PRICE) + '</small></div><button data-act="fuel" data-n="' + n + '">' + won(n * DD.FUEL_PRICE) + '</button></div>'; });
        h += '<p class="note">미니굴착기는 시간당 약 3L, 굴착기는 약 12L를 써요.</p>';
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
      const st = S.settings, sw = (id, on, label) => '<label class="sw"><span>' + label + '</span><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '><i></i></label>';
      return sw('stSfx', st.sfx, '효과음') + sw('stBgm', st.bgm, '배경음악·주변음') + sw('stVib', st.vib, '진동') +
        '<label class="field">그래픽 품질<select id="stQ"><option value="low">낮음 (배터리 절약)</option><option value="mid">중간</option><option value="high">높음 (틸트시프트 포함)</option></select></label>' +
        '<label class="field">하늘 시간<select id="stTime"><option value="real">실제 시간</option><option value="day">낮</option><option value="gold">노을</option><option value="night">밤</option></select></label>' +
        '<button data-act="tutReset" class="wide">튜토리얼 다시 보기</button><p class="note">DIG DEEEP · 지층 자료는 국토부 시추 데이터 분류와 한국 지질 분포를 참고했고, 가격과 속도는 게임 밸런스 값이에요.</p>';
    }
  };
  function bindSettings() {
    $('stQ').value = S.settings.quality; $('stTime').value = S.settings.time;
    const ap = () => { const st = S.settings; st.sfx = $('stSfx').checked; st.bgm = $('stBgm').checked; st.vib = $('stVib').checked; st.quality = $('stQ').value; st.time = $('stTime').value; DD.Audio.set({ sfx: st.sfx, bgm: st.bgm, vib: st.vib }); DD.World.setQuality(st.quality); DD.World.setTimeMode(st.time); save(true); };
    ['stSfx', 'stBgm', 'stVib', 'stQ', 'stTime'].forEach(id => $(id).onchange = ap);
  }
  function bindLoc() {
    const b = $('goLL'); if (!b) return;
    b.onclick = () => { const la = parseFloat($('inLat').value), lo = parseFloat($('inLon').value); if (isFinite(la) && isFinite(lo) && Math.abs(la) < 85 && Math.abs(lo) <= 180) { closeSheet(); setLocation(la, lo, '직접 입력'); } else warn('좌표를 확인해 주세요'); };
  }
  function sparkSvg(it, days) {
    const R = DD.rng(DD.hash('px' + it.id)), pts = []; let v = 1;
    for (let i = 0; i < days; i++) { v = Math.max(0.7, Math.min(1.4, v + (R() - 0.5) * 0.16)); pts.push(v); }
    const w = 300, h = 54, mn = Math.min(...pts), mx = Math.max(...pts);
    const d = pts.map((p, i) => (i ? 'L' : 'M') + (i / (days - 1) * w).toFixed(1) + ' ' + (h - 6 - (p - mn) / (mx - mn + 1e-6) * (h - 12)).toFixed(1)).join(' ');
    return '<div class="spark"><small>최근 ' + days + '일 시세 (NPC 기준)</small><svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true"><path d="' + d + '" fill="none" stroke="#F2C14E" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg><small>' + won(it.value * pts[0]) + ' → ' + won(it.value * pts[days - 1]) + '</small></div>';
  }

  let hauling = false;
  const ACT = {
    equip(id) { S.tool = id; DD.World.setTool(id); save(true); },
    back() { sheetName = 'bag'; },
    sell(id, n) { const c = n === 'all' ? S.inv[id] : 1; if (!c) return; S.money += DD.ITEM[id].value * c; S.inv[id] -= c; DD.Audio.coin(); save(true); tutCheck('sell'); if (sheetName === 'item' && !S.inv[id]) sheetName = 'bag'; },
    haul() {
      if (hauling) return;
      const b = berm(), trips = Math.ceil(b.tot / DD.TRUCK.cap); let net = -trips * DD.TRUCK.cost;
      Object.keys(site.spoil).forEach(k => net += site.spoil[k] * DD.SPOIL[k].price);
      if (S.money + net < 0) { warn('반출 비용이 부족해요'); return; }
      hauling = true; closeSheet();
      DD.World.haul(() => { S.money += net; Object.keys(site.spoil).forEach(k => site.spoil[k] = 0); site.mix = []; drawPit(); save(true); render(); DD.Audio.coin(); toast('사토 반출 · 정산 ' + won(net), '덤프트럭 ' + trips + '회분', 'info'); }, () => { hauling = false; });
    },
    buyTool(id) { const t = DD.TOOL[id]; if (S.money < t.price) { warn('돈이 부족해요'); return; } S.money -= t.price; S.tools.push(id); S.tool = id; DD.World.setTool(id); DD.Audio.coin(); toast(t.name + ' 구입', '바로 사용 중', 'info'); save(true); },
    buyGear(id) { const g = DD.GEAR.find(x => x.id === id); if (S.money < g.price) { warn('돈이 부족해요'); return; } S.money -= g.price; S.gear[id] = 1; drawPit(); DD.Audio.coin(); save(true); },
    fuel(_, n) { n = +n; const c = n * DD.FUEL_PRICE; if (S.money < c) { warn('돈이 부족해요'); return; } S.money -= c; S.fuel += n; save(true); },
    quest(i) { const q = S.quests[+i]; if (q.done || (S.inv[q.item] || 0) < q.qty) return; S.inv[q.item] -= q.qty; S.money += q.reward; q.done = true; DD.Audio.coin(); confetti('#F2C14E'); toast('의뢰 완료 · ' + won(q.reward), q.who, 'info'); save(true); },
    showSite(key) { const s0 = S.sites[key]; closeSheet(); DD.Mini.open(); const [x, z] = siteXZ(s0); DD.Mini.focusSite(x, z); },
    goto(id) { const [la, lo] = id.split(',').map(Number); closeSheet(); setLocation(la, lo, '선택한 위치'); },
    gps() { closeSheet(); tryGPS(true); },
    tutReset() { S.tut = 0; closeSheet(); tutShow(); save(true); },
    buy(id) { marketBuy(id); }, cancel(id) { marketCancel(id); }, npcBuy(id) { npcBuy(id); }
  };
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

  // ── 거래소 ────────────────────────────────────────
  let listings = [], listingsReady = false; const names = {};
  function npcOffers() {
    const R = DD.rng(DD.hash('npc' + today())), pool = DD.ITEMS.filter(it => !it.heritage && it.value >= 60), out = [];
    for (let i = 0; i < 6; i++) { const it = pool[Math.floor(R() * pool.length)], qty = it.value > 10000 ? 1 : 1 + Math.floor(R() * 5); out.push({ id: 'npc' + i, item: it.id, qty, price: Math.round(it.value * (1.05 + R() * 0.45) / 10) * 10, who: ['고물상 김씨', '광물상 이씨', '수집가 박씨'][Math.floor(R() * 3)] }); }
    if (S.npcDay !== today()) { S.npcDay = today(); S.npcBought = []; }
    return out.filter(o => !S.npcBought.includes(o.id));
  }
  function marketSheet() {
    const t = sheetTab.market || 'buy';
    let h = tabs('market', [['buy', '매물'], ['mine', '내 등록'], ['sell', '판매 등록']]);
    if (!db) h += '<p class="note">다른 플레이어와의 거래는 공유 저장소에 연결돼야 열려요. 지금은 NPC 상인과만 거래할 수 있어요.</p>';
    const row = (it, top, sub, btn) => '<div class="row"><img class="ri" alt="" src="' + DD.Cut.icon(it.id, 64).toDataURL() + '"><div class="main"><b>' + top + '</b><small>' + sub + '</small></div>' + btn + '</div>';
    if (t === 'buy') {
      const open = listings.filter(l => l.status === 'open' && l.seller !== uid);
      if (db) h += '<h3>플레이어 매물</h3>' + (open.length ? open.map(l => { const it = DD.ITEM[l.item]; if (!it) return ''; return row(it, esc(it.name) + ' ×' + l.qty, '판매자 ' + esc(names[l.seller] || '플레이어') + ' · 개당 ' + won(l.price) + ' (시세 ' + won(it.value) + ')', '<button data-act="buy" data-id="' + esc(l.id) + '">' + won(l.price * l.qty) + '</button>'); }).join('') : '<p class="note">' + (listingsReady ? '올라온 매물이 없어요.' : '불러오는 중…') + '</p>');
      h += '<h3>NPC 상인</h3>' + npcOffers().map(o => { const it = DD.ITEM[o.item]; return row(it, esc(it.name) + ' ×' + o.qty, o.who + ' · 개당 ' + won(o.price), '<button data-act="npcBuy" data-id="' + o.id + '">' + won(o.price * o.qty) + '</button>'); }).join('');
    } else if (t === 'mine') {
      const mine = listings.filter(l => l.seller === uid);
      h += mine.length ? mine.map(l => { const it = DD.ITEM[l.item]; return it ? row(it, esc(it.name) + ' ×' + l.qty, '개당 ' + won(l.price) + ' · ' + (l.status === 'open' ? '판매 중' : '판매 완료'), l.status === 'open' ? '<button data-act="cancel" data-id="' + esc(l.id) + '">내리기</button>' : '<span class="chip">정산됨</span>') : ''; }).join('') : '<p class="note">등록한 매물이 없어요.</p>';
    } else {
      const list = invList();
      if (!db) h += '<p class="note">판매 등록은 공유 저장소 연결이 필요해요.</p>';
      else if (!list.length) h += '<p class="note">올릴 물건이 없어요.</p>';
      else h += '<form id="sellForm"><label class="field">물건<select id="sfItem">' + list.map(it => '<option value="' + it.id + '">' + esc(it.name) + ' (보유 ' + S.inv[it.id] + ')</option>').join('') + '</select></label><div id="sfSpark"></div><div class="grid2"><label class="field">수량<input id="sfQty" type="number" min="1" value="1" inputmode="numeric"></label><label class="field">개당 가격<input id="sfPrice" type="number" min="1" inputmode="numeric"></label></div><button type="submit" class="wide pri">거래소에 올리기</button></form><p class="note">올린 물건은 팔리거나 내릴 때까지 가방에서 빠져요. 팔리면 다음 접속 때 자동으로 정산돼요.</p>';
    }
    return h;
  }
  function bindMarketForm() {
    const f = $('sellForm'); if (!f) return;
    const setP = () => { const it = DD.ITEM[$('sfItem').value]; $('sfPrice').value = it.value; $('sfSpark').innerHTML = sparkSvg(it, 14); };
    $('sfItem').onchange = setP; setP();
    f.onsubmit = async e => {
      e.preventDefault();
      const id = $('sfItem').value, qty = Math.floor(+$('sfQty').value), price = Math.floor(+$('sfPrice').value);
      if (!(qty > 0) || qty > (S.inv[id] || 0) || !(price > 0)) { warn('수량과 가격을 확인해 주세요'); return; }
      S.inv[id] -= qty; save(true);
      try { await db.collection('market').add({ seller: uid, item: id, qty, price, status: 'open', at: Date.now() }); toast('거래소에 올렸어요', DD.ITEM[id].name + ' ×' + qty, 'info'); sheetTab.market = 'mine'; }
      catch (err) { S.inv[id] += qty; save(true); warn(err && err.code === 'invalid_argument' ? '이 계정은 거래소에 쓸 권한이 없어요' : '등록에 실패했어요'); }
      drawSheet(); render();
    };
  }
  async function marketBuy(id) {
    const l = listings.find(x => x.id === id); if (!l) return; const total = l.price * l.qty; if (S.money < total) { warn('돈이 부족해요'); return; }
    const ref = db.doc('market/' + id);
    try {
      const lease = await ref.acquire({ holder: uid, ttlMs: 5000 }); if (!lease.acquired) { warn('다른 사람이 거래 중이에요'); return; }
      const snap = await ref.get(); if (!snap.exists || snap.data().status !== 'open') { warn('이미 팔린 매물이에요'); return; }
      await ref.update({ status: 'sold', buyer: uid, soldAt: Date.now() });
      S.money -= total; S.inv[l.item] = (S.inv[l.item] || 0) + l.qty; S.dex[l.item] = 1; save(true); DD.Audio.coin();
      toast('구매 완료 · ' + DD.ITEM[l.item].name + ' ×' + l.qty, won(total), 'info');
    } catch (e) { warn('구매에 실패했어요'); }
    drawSheet(); render();
  }
  async function marketCancel(id) {
    const l = listings.find(x => x.id === id); if (!l || l.status !== 'open') return; const ref = db.doc('market/' + id);
    try { const lease = await ref.acquire({ holder: uid, ttlMs: 5000 }); if (!lease.acquired) { warn('지금 거래 중이에요 · 잠시 뒤 다시'); return; } const snap = await ref.get(); if (!snap.exists || snap.data().status !== 'open') return; await ref.delete(); S.inv[l.item] = (S.inv[l.item] || 0) + l.qty; save(true); toast('매물을 내렸어요', '', 'info'); } catch (e) { warn('내리기에 실패했어요'); }
    drawSheet(); render();
  }
  function npcBuy(id) {
    const o = npcOffers().find(x => x.id === id); if (!o) return; const total = o.price * o.qty; if (S.money < total) { warn('돈이 부족해요'); return; }
    S.money -= total; S.inv[o.item] = (S.inv[o.item] || 0) + o.qty; S.dex[o.item] = 1; S.npcBought.push(id); save(true); DD.Audio.coin();
    toast('구매 완료 · ' + DD.ITEM[o.item].name + ' ×' + o.qty, o.who, 'info');
  }
  let settling = false;
  async function settle() {
    if (settling || !db) return; settling = true;
    for (const l of listings.filter(x => x.seller === uid && x.status === 'sold')) { try { await db.doc('market/' + l.id).update({ status: 'settled' }); S.money += l.price * l.qty; save(true); DD.Audio.coin(); toast('거래소 판매 정산 · ' + won(l.price * l.qty), DD.ITEM[l.item] ? DD.ITEM[l.item].name + ' ×' + l.qty : '', 'info'); } catch (e) { } }
    settling = false; render();
  }
  async function connectShared() {
    try {
      const c = window.claude; if (!c || !c.use) return;
      db = await c.use('db'); userApi = await c.use('user');
      if (!db || !userApi) { db = null; return; }
      uid = await userApi.id(); if (!uid) { db = null; return; }
      try { const snap = await db.doc('data/users/' + uid + '/save').get(); if (snap.exists) { const d = snap.data(); if (d.savedAt > (S.savedAt || 0)) { S = Object.assign(newSave(), JSON.parse(d.json)); if (S.loc) { site = null; setLocation(S.loc.lat, S.loc.lon, S.loc.how || '저장된 위치'); } toast('저장된 진행을 불러왔어요', '', 'info'); } } } catch (e) { }
      db.collection('market').orderBy('at', 'desc').limit(200).onSnapshot(async snap => {
        listings = snap.docs.map(d => Object.assign({ id: d.id }, d.data())); listingsReady = !snap.metadata.fromCache;
        const ids = [...new Set(listings.map(l => l.seller))].filter(Boolean);
        try { const ps = await userApi.profiles(ids); ids.forEach(id => names[id] = (ps[id] && ps[id].name) || '플레이어'); } catch (e) { }
        settle(); if (sheetName === 'market') drawSheet();
      }, () => { listingsReady = true; });
    } catch (e) { db = null; }
  }

  // ── 튜토리얼 ─────────────────────────────────────
  const TUT = [
    { el: 'bDig', t: '굴착 버튼을 눌러 땅을 파 보세요', s: '누르고 있으면 계속 파요', ev: 'dig', need: 6 },
    { el: 'nav-bag', t: '무언가 나왔어요! 가방을 열어 보세요', ev: 'sheet:bag', wait: 'find' },
    { el: 'nav-shop', t: '상점의 고물상에 팔아 돈을 벌어요', ev: 'sell' },
    { el: 'nav-quest', t: '의뢰를 채우면 더 크게 벌 수 있어요', ev: 'sheet:quest' },
    { el: 'bSection', t: '단면을 눌러 땅속을 들여다보세요', ev: 'cut' },
    { el: 'mini', t: '땅을 탭하면 걸어가요. 미니맵을 누르면 위성지도가 열려요', s: '이동은 내 위치 주변 60m 안에서만 돼요', ev: 'map' }
  ];
  let tutCount = 0, tutWaitDone = false;
  function tutShow() {
    const el = $('coach');
    if (!S || S.tut >= TUT.length) { el.classList.remove('on'); return; }
    const step = TUT[S.tut]; if (step.wait && !tutWaitDone && !Object.keys(S.inv).some(k => S.inv[k] > 0)) { el.classList.remove('on'); return; }
    if (!worldReady || !$('title').classList.contains('gone') || cutOn && step.ev !== 'cut') { el.classList.remove('on'); return; }
    const tgt = $(step.el); if (!tgt) return;
    const r = tgt.getBoundingClientRect();
    $('coachT').textContent = step.t; $('coachS').textContent = step.s || ('튜토리얼 ' + (S.tut + 1) + ' / ' + TUT.length);
    el.classList.add('on');
    const ring = $('coachRing'); ring.style.left = (r.left - 6) + 'px'; ring.style.top = (r.top - 6) + 'px'; ring.style.width = (r.width + 12) + 'px'; ring.style.height = (r.height + 12) + 'px';
    const bub = $('coachBub'), bw = Math.min(280, innerWidth - 24); bub.style.width = bw + 'px';
    bub.style.left = Math.max(12, Math.min(innerWidth - bw - 12, r.left + r.width / 2 - bw / 2)) + 'px';
    const above = r.top > 160; bub.style.top = above ? (r.top - 86) + 'px' : (r.bottom + 14) + 'px'; bub.classList.toggle('below', !above);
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
    let map; try { map = await DD.fetchOSM(lat, lon); } catch (e) { map = DD.genMap(lat, lon); }
    if (tk !== locToken) return;
    if (cutOn) setCut(false);
    anchor = { lat, lon }; S.anchor = anchor; toLocal = DD.toLocal(lat, lon); toLL = DD.toLatLon(lat, lon);
    mapInfo = map; ctxCache.clear(); site = null;
    DD.World.setMap(map); DD.World.setTool(S.tool); DD.World.setGps(0, 0, WALK_R);
    refreshSites();
    // 플레이어: 저장된 자리가 이동 범위 안이면 그 자리, 아니면 GPS 지점(구덩이 안이면 가장자리로)
    let px = 0, pz = 0;
    if (S.player) { const [x, z] = toLocal(S.player.lat, S.player.lon); if (Math.hypot(x, z) < WALK_R) { px = x; pz = z; } }
    DD.World.pitCircles().forEach(p => { const d = Math.hypot(px - p.x, pz - p.z); if (d < p.rim + 2) { const a = d > 0.01 ? Math.atan2(pz - p.z, px - p.x) : -0.35; px = p.x + Math.cos(a) * (p.rim + 2.2); pz = p.z + Math.sin(a) * (p.rim + 2.2); } });
    DD.World.setPlayer(px, pz); updateActive(); DD.World.focus();
    $('locSub').textContent = how;
    ensureQuests(); render(); save(true);
    if (firstFallback && !gpsOK) toast('기기 위치를 쓸 수 없어 기본 위치에서 시작해요', '왼쪽 위 위치를 눌러 바꿀 수 있어요', 'info');
    worldReady = true; hideLoading(); tutShow();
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
    $('mini').style.display = on ? 'none' : '';
  }
  $('bSection').onclick = () => setCut(!cutOn);
  $('locPill').onclick = () => openSheet('loc');
  $('bSet').onclick = () => openSheet('set');
  $('bFocus').onclick = () => { DD.World.focus(); DD.Audio.click(); };
  $('bXray').onclick = () => { const on = $('bXray').getAttribute('aria-pressed') !== 'true'; $('bXray').setAttribute('aria-pressed', on); $('bXray').innerHTML = '투시<small>' + (on ? 'ON' : 'OFF') + '</small>'; DD.World.setXray(on); DD.Audio.click(); };
  document.addEventListener('pointerdown', () => DD.Audio.unlock(), { once: true });

  // ── 시작 화면·온보딩 ─────────────────────────────
  let worldReady = false, titleGone = false;
  function hideLoading() { if (titleGone) $('title').classList.add('gone'); $('loadMsg').textContent = '준비됐어요'; }
  function start() {
    S = Object.assign(newSave(), loadLocal() || {}); S.settings = Object.assign(newSave().settings, S.settings || {});
    DD.Audio.set({ sfx: S.settings.sfx, bgm: S.settings.bgm, vib: S.settings.vib });
    DD.World.init($('view'), { quality: S.settings.quality }); DD.World.setTimeMode(S.settings.time);
    DD.Cut.init($('cut'));
    if (S.onboarded && S.loc) setLocation(S.loc.lat, S.loc.lon, S.loc.how || '저장된 위치');
    $('loadMsg').textContent = S.onboarded ? '현장을 불러오는 중…' : '';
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
    connectShared();
    if ('serviceWorker' in navigator && window.top === window.self && location.protocol === 'https:' && !/claude/.test(location.host)) navigator.serviceWorker.register('sw.js').catch(() => { });
  }
  start();
})(window.DD);
