// DIG DEEEP – 백엔드: Supabase(설정이 있을 때) 또는 로컬 모의 서버.
// 두 서버는 같은 규칙을 쓴다: 저장은 버전(rev) 비교로만 덮어쓰고, 거래소의 가격·수량·잔액은 서버에 저장된 진행 데이터로 검증한다.
// Supabase 쪽 규칙은 supabase.sql의 함수(save_put, market_list, market_buy, market_cancel)에 같은 내용으로 들어 있다.
(function (DD) {
  const N = DD.Net = { kind: 'mock', ready: false };
  const C = DD.CONFIG || {};
  // ── 공통 규칙 ─────────────────────────────────────
  const RULE = N.RULE = { bandLo: 0.5, bandHi: 3, maxQty: 999, maxOpen: 20, fee: DD.FEE || 0.05 };
  N.band = it => [Math.max(1, Math.ceil(it.value * RULE.bandLo)), Math.max(1, Math.floor(it.value * RULE.bandHi))];
  function check(item, qty, price) {
    const it = DD.ITEM[item];
    if (!it || it.heritage) return '거래할 수 없는 물건이에요';
    if (!Number.isInteger(qty) || qty < 1 || qty > RULE.maxQty) return '수량은 1~' + RULE.maxQty + '개 정수여야 해요';
    const [lo, hi] = N.band(it);
    if (!Number.isInteger(price) || price < lo || price > hi) return '가격은 시세의 50%~300%(₩' + lo.toLocaleString() + '~₩' + hi.toLocaleString() + ') 안이어야 해요';
    return '';
  }
  const feeOf = total => Math.ceil(total * RULE.fee);
  N.feeOf = feeOf;

  // ── 로컬 모의 서버(localStorage) ──────────────────────
  // 실제 서버와 같은 함수 이름·규칙. 같은 브라우저의 다른 탭은 '다른 기기'처럼 같은 서버 저장을 공유한다.
  const MK = 'dd.mock.server.v1';
  function mload() { try { const o = JSON.parse(localStorage.getItem(MK)); if (o && o.saves) return o; } catch (e) { } return { saves: {}, listings: [], trades: [], seq: 1, npcDay: '' }; }
  function mstore(o) { if (o.trades.length > 3000) o.trades.splice(0, o.trades.length - 3000); try { localStorage.setItem(MK, JSON.stringify(o)); } catch (e) { } }
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  // NPC 플레이어: 매일 매물을 올리고, 시세보다 싸게 올린 내 매물은 시간이 지나면 사 감
  function npcTick(o) {
    const now = Date.now();
    if (o.npcDay !== today()) {
      o.npcDay = today(); o.listings = o.listings.filter(l => !(l.seller.startsWith('npc:') && l.status === 'open'));
      const R = DD.rng(DD.hash('mnpc' + today())), pool = DD.ITEMS.filter(it => !it.heritage && it.value >= 40);
      const who = ['npc:땅파는곰', 'npc:마사토장인', 'npc:한강모래', 'npc:석영수집', 'npc:고물대장'];
      for (let i = 0; i < 8; i++) { const it = pool[Math.floor(R() * pool.length)], [lo, hi] = N.band(it); o.listings.push({ id: 'L' + (o.seq++), seller: who[i % who.length], item: it.id, qty: it.value > 9000 ? 1 : 1 + Math.floor(R() * 6), price: Math.min(hi, Math.max(lo, Math.round(it.value * (0.95 + R() * 0.5)))), status: 'open', at: now - R() * 3600000 }); }
    }
    for (const l of o.listings) {
      if (l.status !== 'open' || l.seller.startsWith('npc:')) continue;
      const it = DD.ITEM[l.item], age = (now - l.at) / 60000, ratio = l.price / it.value;
      if (age > 2 && ratio <= 1.25 && Math.random() < Math.min(0.9, age / 30 * (1.4 - ratio))) settleBuy(o, l, 'npc:구매자');
    }
  }
  function settleBuy(o, l, buyer) {
    const total = l.price * l.qty, fee = feeOf(total);
    l.status = 'sold'; l.buyer = buyer; l.soldAt = Date.now(); l.fee = fee;
    const ss = o.saves[l.seller]; if (ss) { ss.data.money = (ss.data.money || 0) + total - fee; ss.rev++; }
    o.trades.push({ item: l.item, price: l.price, qty: l.qty, at: l.soldAt });
  }
  const mock = {
    uid() { let u = localStorage.getItem('dd.uid'); if (!u) { u = 'local-' + Math.random().toString(36).slice(2, 10); localStorage.setItem('dd.uid', u); } return u; },
    async pullSave() { const o = mload(), s = o.saves[mock.uid()]; return s ? { rev: s.rev, data: JSON.parse(JSON.stringify(s.data)) } : null; },
    async pushSave(expRev, data) { const o = mload(), u = mock.uid(), cur = o.saves[u]; if ((cur ? cur.rev : 0) !== expRev) return { ok: false, rev: cur ? cur.rev : 0 }; o.saves[u] = { rev: expRev + 1, data }; mstore(o); return { ok: true, rev: expRev + 1 }; },
    async listings() { const o = mload(); npcTick(o); mstore(o); return o.listings.slice().sort((a, b) => b.at - a.at).slice(0, 200); },
    async history(item) { const o = mload(); return o.trades.filter(t => t.item === item).slice(-60); },
    async list(item, qty, price) {
      const err = check(item, qty, price); if (err) return { ok: false, err };
      const o = mload(), u = mock.uid(), ss = o.saves[u]; if (!ss) return { ok: false, err: '서버에 저장된 진행이 없어요' };
      if (o.listings.filter(l => l.seller === u && l.status === 'open').length >= RULE.maxOpen) return { ok: false, err: '동시에 올릴 수 있는 매물은 ' + RULE.maxOpen + '개까지예요' };
      const inv = ss.data.inv || {}; if ((inv[item] || 0) < qty) return { ok: false, err: '서버에 기록된 보유 수량보다 많아요' };
      inv[item] -= qty; ss.data.inv = inv; ss.rev++;
      const l = { id: 'L' + (o.seq++), seller: u, item, qty, price, status: 'open', at: Date.now() }; o.listings.push(l); mstore(o); return { ok: true, listing: l };
    },
    async buy(id) {
      const o = mload(), u = mock.uid(), l = o.listings.find(x => x.id === id); if (!l || l.status !== 'open') return { ok: false, err: '이미 팔린 매물이에요' };
      if (l.seller === u) return { ok: false, err: '내 매물은 살 수 없어요' };
      const ss = o.saves[u]; if (!ss) return { ok: false, err: '서버에 저장된 진행이 없어요' };
      const total = l.price * l.qty; if ((ss.data.money || 0) < total) return { ok: false, err: '서버에 기록된 잔액이 부족해요' };
      ss.data.money -= total; ss.data.inv = ss.data.inv || {}; ss.data.inv[l.item] = (ss.data.inv[l.item] || 0) + l.qty; ss.data.dex = ss.data.dex || {}; ss.data.dex[l.item] = 1; ss.rev++;
      settleBuy(o, l, u); mstore(o); return { ok: true, item: l.item, qty: l.qty, total };
    },
    async cancel(id) {
      const o = mload(), u = mock.uid(), l = o.listings.find(x => x.id === id); if (!l || l.seller !== u || l.status !== 'open') return { ok: false, err: '내릴 수 없는 매물이에요' };
      const ss = o.saves[u]; l.status = 'cancelled'; if (ss) { ss.data.inv[l.item] = (ss.data.inv[l.item] || 0) + l.qty; ss.rev++; } mstore(o); return { ok: true };
    }
  };

  // ── Supabase(REST + RPC, 익명 로그인) ──────────────────
  const SK = 'dd.sb.session';
  let sess = null;
  const sb = {
    async auth() {
      try { sess = JSON.parse(localStorage.getItem(SK)); } catch (e) { sess = null; }
      if (sess && sess.expires_at * 1000 > Date.now() + 60000) return true;
      const body = sess && sess.refresh_token ? { refresh_token: sess.refresh_token } : {};
      const url = C.supabaseUrl + (sess && sess.refresh_token ? '/auth/v1/token?grant_type=refresh_token' : '/auth/v1/signup');
      const r = await fetch(url, { method: 'POST', headers: { apikey: C.supabaseAnonKey, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error('auth ' + r.status);
      const j = await r.json(); sess = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || (Date.now() / 1000 + (j.expires_in || 3600)), uid: j.user && j.user.id };
      localStorage.setItem(SK, JSON.stringify(sess)); return true;
    },
    async req(path, opt) {
      await sb.auth(); opt = opt || {};
      const r = await fetch(C.supabaseUrl + path, { method: opt.method || 'GET', headers: { apikey: C.supabaseAnonKey, Authorization: 'Bearer ' + sess.access_token, 'Content-Type': 'application/json' }, body: opt.body ? JSON.stringify(opt.body) : undefined });
      if (!r.ok) { let m = r.status; try { const j = await r.json(); m = j.message || m; } catch (e) { } throw new Error(m); }
      return r.status === 204 ? null : r.json();
    },
    rpc: (fn, args) => sb.req('/rest/v1/rpc/' + fn, { method: 'POST', body: args || {} }),
    uid: () => sess && sess.uid,
    async pullSave() { const rows = await sb.req('/rest/v1/saves?select=rev,data&user_id=eq.' + sess.uid); return rows && rows[0] ? { rev: rows[0].rev, data: rows[0].data } : null; },
    async pushSave(expRev, data) { const r = await sb.rpc('save_put', { p_rev: expRev, p_data: data }); return { ok: !!r.ok, rev: r.rev }; },
    async listings() { return sb.req('/rest/v1/listings?select=*&order=at.desc&limit=200&or=(status.eq.open,seller.eq.' + sess.uid + ')'); },
    async history(item) { return sb.req('/rest/v1/trades?select=item,price,qty,at&item=eq.' + encodeURIComponent(item) + '&order=at.desc&limit=60').then(a => a.reverse()); },
    async list(item, qty, price) { const err = check(item, qty, price); if (err) return { ok: false, err }; return sb.rpc('market_list', { p_item: item, p_qty: qty, p_price: price }); },
    async buy(id) { return sb.rpc('market_buy', { p_id: Number(id) }); },
    async cancel(id) { return sb.rpc('market_cancel', { p_id: Number(id) }); }
  };

  let impl = mock;
  N.init = async function () {
    if (C.supabaseUrl && C.supabaseAnonKey) {
      try { await sb.auth(); impl = sb; N.kind = 'supabase'; } catch (e) { impl = mock; N.kind = 'mock'; N.error = '서버 연결 실패 · 로컬 모의 서버로 동작'; }
    }
    N.ready = true; return N.kind;
  };
  N.uid = () => impl.uid();
  ['pullSave', 'pushSave', 'listings', 'history', 'list', 'buy', 'cancel'].forEach(k => {
    N[k] = async (...a) => { try { return await impl[k](...a); } catch (e) { if (k === 'pullSave' || k === 'pushSave') throw e; return k === 'listings' || k === 'history' ? [] : { ok: false, err: '서버 오류: ' + (e.message || e) }; } };
  });
  // 그래프용: 체결 기록이 적으면 과거 시세 흐름(결정적 난수)을 앞에 붙여 보여 줌
  N.series = function (it, trades) {
    const R = DD.rng(DD.hash('px' + it.id)), pts = []; let v = 1; const day = 864e5, t0 = Date.now() - 14 * day;
    for (let i = 0; i < 14; i++) { v = Math.max(0.7, Math.min(1.4, v + (R() - 0.5) * 0.16)); pts.push({ at: t0 + i * day, price: Math.round(it.value * v), npc: true }); }
    (trades || []).forEach(t => pts.push({ at: t.at, price: t.price, qty: t.qty }));
    return pts.sort((a, b) => a.at - b.at);
  };
})(window.DD);
