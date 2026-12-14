// DIG DEEEP – 게임 데이터 (지층, 아이템, 장비, 가격)
// 가격은 모두 게임 내 화폐(₩) 기준의 게임 밸런스 값이며 실제 시세가 아님.
window.DD = window.DD || {};
(function (DD) {
  // ── 지층 ──────────────────────────────────────────
  // slope: 굴착 사면 기울기(수평/수직). 1.5m마다 0.3m 폭의 소단(계단)을 둔다.
  // cls: 장비 적용 등급, spoil: 파낸 흙의 처리 분류, swell: 흐트러진 부피 증가율
  DD.LAYERS = {
    topsoil: { name: '표토', color: '#5C4E3E', slope: 0.55, cls: 'soil', spoil: 'mix', swell: 1.25, desc: '포장 아래 흙과 잡석이 섞인 지표층' },
    fill: { name: '매립층', color: '#76614E', slope: 0.55, cls: 'soil', spoil: 'waste', swell: 1.25, desc: '도시가 생기며 메운 흙. 벽돌·연탄재·생활 잔해가 섞여 있음' },
    sediment: { name: '퇴적층', color: '#9C8463', wet: '#7E6C52', slope: 0.6, cls: 'soil', spoil: 'aggregate', swell: 1.2, desc: '하천이 쌓은 모래·자갈층. 지하수가 잘 흐르고 무너지기 쉬움' },
    wsoil: { name: '풍화토', color: '#AC8752', wet: '#94754A', slope: 0.45, cls: 'wsoil', spoil: 'masa', swell: 1.25, desc: '기반암이 풍화돼 흙처럼 부서지는 층(마사토)' },
    wrock: { name: '풍화암', color: '#8A7860', slope: 0.25, cls: 'wrock', spoil: 'rock', swell: 1.4, desc: '암석 조직이 남아 있지만 균열이 많고 무른 층' },
    srock: { name: '연암', color: '#7A7670', slope: 0.15, cls: 'srock', spoil: 'rock', swell: 1.5, desc: '균열이 있는 단단한 기반암' },
    hrock: { name: '경암', color: '#64615D', slope: 0.1, cls: 'hrock', spoil: 'rock', swell: 1.55, desc: '신선한 기반암. 브레이커 없이는 깰 수 없음' }
  };
  DD.ROCKS = { granite: '흑운모 화강암 (쥐라기 대보화강암)', gneiss: '호상편마암 (선캄브리아 경기편마암복합체)' };

  // 시드 기반 난수
  DD.rng = function (seed) {
    let s = seed >>> 0 || 1;
    return function () { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  };
  DD.hash = function (str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

  // 위치 → 지층 주상도. 약 200m 단위로 같은 지질을 공유하고, 부지별로 약간씩 달라짐.
  DD.genGeology = function (lat, lon, opts) {
    opts = opts || {};
    const area = DD.rng(DD.hash('geo' + lat.toFixed(3) + ',' + lon.toFixed(3)));
    const site = DD.rng(DD.hash('site' + lat.toFixed(4) + ',' + lon.toFixed(4)));
    const v = (a, b) => a + (b - a) * (area() * 0.7 + site() * 0.3);
    const river = !!opts.nearWater;
    const th = {
      topsoil: v(0.3, 0.6),
      fill: v(0.6, 3.0),
      sediment: river ? v(4, 11) : v(0, 5),
      wsoil: v(1.5, 7),
      wrock: v(1.5, 5),
      srock: v(3, 9)
    };
    if (th.sediment < 0.8) th.sediment = 0;
    const layers = []; let z = 0;
    ['topsoil', 'fill', 'sediment', 'wsoil', 'wrock', 'srock'].forEach(k => { if (th[k] > 0) { layers.push({ key: k, top: z, bot: z + th[k] }); z += th[k]; } });
    layers.push({ key: 'hrock', top: z, bot: 400 });
    const rock = area() < 0.55 ? 'gneiss' : 'granite';
    const gw = Math.min(z - 1, (river ? v(1.5, 3.5) : v(3, 8)));
    return { layers, rock, gw, river };
  };
  DD.layerAt = function (geo, d) { for (const L of geo.layers) if (d < L.bot) return L; return geo.layers[geo.layers.length - 1]; };

  // ── 아이템 ────────────────────────────────────────
  // rate: 해당 지층 1㎥(자연 상태)를 팔 때 나오는 기대 개수
  // value: 고물상·광물상에 팔 때 기본 가격. heritage: 매장유산 의심 → 신고 대상
  DD.ITEMS = [
    { id: 'conc', name: '콘크리트 조각', layer: ['topsoil'], rate: 2.0, value: 10, cat: '잡동사니', note: '보도블록 기층에서 흔히 나옴' },
    { id: 'cap', name: '녹슨 병뚜껑', layer: ['topsoil'], rate: 0.6, value: 5, cat: '잡동사니', note: '' },
    { id: 'coin10', name: '옛 10원 주화', layer: ['topsoil', 'fill'], rate: 0.08, value: 400, cat: '수집품', note: '다보탑이 새겨진 구형 10원' },
    { id: 'brick', name: '붉은 벽돌 조각', layer: ['fill'], rate: 3.0, value: 20, cat: '잡동사니', note: '헐린 옛 건물의 잔해' },
    { id: 'tile', name: '깨진 기와', layer: ['fill'], rate: 0.6, value: 150, cat: '수집품', note: '근대 한옥 지붕의 흔적' },
    { id: 'rebar', name: '녹슨 철근', layer: ['fill'], rate: 0.5, value: 400, cat: '고철', note: '고물상에 무게로 팔림' },
    { id: 'wire', name: '구리 전선 조각', layer: ['fill'], rate: 0.35, value: 600, cat: '고철', note: '' },
    { id: 'bottle', name: '옛 소주병', layer: ['fill'], rate: 0.15, value: 2500, cat: '수집품', note: '1970~80년대 초록 유리병' },
    { id: 'sagi', name: '근대 사기그릇 파편', layer: ['fill'], rate: 0.3, value: 900, cat: '수집품', note: '20세기 생활 자기' },
    { id: 'coinold', name: '옛 주화 (1960~70년대)', layer: ['fill'], rate: 0.06, value: 3000, cat: '수집품', note: '' },
    { id: 'baekja', name: '백자 파편', layer: ['fill'], rate: 0.012, value: 0, cat: '매장유산', heritage: true, note: '조선시대 백자로 보임 · 신고 대상' },
    { id: 'gravel', name: '강자갈', layer: ['sediment'], rate: 4.0, value: 15, cat: '골재', note: '물에 닳아 둥근 자갈' },
    { id: 'qpebble', name: '석영 자갈', layer: ['sediment'], rate: 0.8, value: 60, cat: '광물', note: '' },
    { id: 'shell', name: '재첩 껍데기', layer: ['sediment'], rate: 0.5, value: 80, cat: '화석·생물', note: '민물 조개의 껍데기' },
    { id: 'wood', name: '매몰목 조각', layer: ['sediment'], rate: 0.15, value: 1200, cat: '화석·생물', note: '옛 하천에 묻힌 나무' },
    { id: 'gold', name: '사금 (0.1g)', layer: ['sediment'], rate: 0.012, value: 9000, cat: '귀금속', note: '하천 모래에 섞인 금 알갱이' },
    { id: 'togi', name: '토기 파편', layer: ['sediment'], rate: 0.006, value: 0, cat: '매장유산', heritage: true, note: '삼국~고려 시대 토기로 보임 · 신고 대상' },
    { id: 'qgrain', name: '석영 알갱이', layer: ['wsoil'], rate: 3.0, value: 8, cat: '광물', note: '마사토의 주성분' },
    { id: 'mica', name: '운모 조각', layer: ['wsoil', 'wrock'], rate: 0.8, value: 120, cat: '광물', note: '얇게 벗겨지는 반짝이는 광물' },
    { id: 'feld', name: '장석 조각', layer: ['wsoil'], rate: 0.8, value: 150, cat: '광물', note: '' },
    { id: 'wchip', name: '풍화 암편', layer: ['wrock'], rate: 2.0, value: 40, cat: '광물', note: '' },
    { id: 'qvein', name: '석영맥 조각', layer: ['wrock', 'srock'], rate: 0.5, value: 600, cat: '광물', note: '암석 틈을 메운 흰 석영' },
    { id: 'biotite', name: '흑운모 결정', layer: ['wrock', 'srock'], rate: 0.3, value: 500, cat: '광물', note: '' },
    { id: 'garnet', name: '석류석', layer: ['wrock', 'srock', 'hrock'], rate: 0.08, value: 3500, cat: '광물', rock: 'gneiss', note: '편마암 속 붉은 결정' },
    { id: 'fcrystal', name: '장석 결정', layer: ['srock', 'hrock'], rate: 0.15, value: 2000, cat: '광물', rock: 'granite', note: '' },
    { id: 'pyrite', name: '황철석 결정', layer: ['srock', 'hrock'], rate: 0.06, value: 4000, cat: '광물', note: '금처럼 보이는 정육면체 결정' },
    { id: 'crystal', name: '석영 결정 (수정)', layer: ['srock', 'hrock'], rate: 0.05, value: 15000, cat: '광물', note: '암석 틈 공동에서 자란 결정' },
    { id: 'gblock', name: '화강암 석재', layer: ['srock', 'hrock'], rate: 0.15, value: 25000, cat: '석재', rock: 'granite', note: '조경·건축용으로 팔림' },
    { id: 'nblock', name: '편마암 석재', layer: ['srock', 'hrock'], rate: 0.15, value: 18000, cat: '석재', rock: 'gneiss', note: '' },
    { id: 'goldq', name: '금 함유 석영', layer: ['srock', 'hrock'], rate: 0.004, value: 150000, cat: '귀금속', note: '경기 지역 옛 금광과 같은 석영맥' },
    { id: 'briquette', name: '연탄재', layer: ['fill'], rate: 1.2, value: 8, cat: '잡동사니', note: '1960~80년대 서울 골목에 버려 메운 연탄재' },
    { id: 'marble', name: '유리구슬', layer: ['fill'], rate: 0.1, value: 1800, cat: '수집품', note: '골목 놀이에 쓰던 유리구슬' },
    { id: 'graphite', name: '흑연 편', layer: ['wrock', 'srock'], rate: 0.12, value: 1500, cat: '광물', rock: 'gneiss', note: '경기 편마암 지대에 흔한 흑연 박편' },
    { id: 'tourmaline', name: '흑전기석', layer: ['srock', 'hrock'], rate: 0.05, value: 6000, cat: '광물', rock: 'granite', note: '화강암 페그마타이트의 검은 기둥 결정' }
  ];
  DD.ITEM = {}; DD.ITEMS.forEach(it => DD.ITEM[it.id] = it);

  // ── 장비 ──────────────────────────────────────────
  // tap: 한 번 누를 때 파내는 부피(㎥). 삽 한 번 ≈ 7L, 미니굴착기 버킷 0.08㎥, 굴착기 0.4㎥
  // f: 지층 등급별 효율(0 = 해당 장비로 굴착 불가)
  // auto: 자동 굴착(인부·기사 고용) 시간당 부피, hire: 시간당 인건비, fuel: 시간당 경유(L)
  DD.TOOLS = [
    { id: 'shovel', name: '삽', price: 0, tap: 0.007, f: { soil: 1, wsoil: 0.7, wrock: 0, srock: 0, hrock: 0 }, auto: 0.35, hire: 8000, fuel: 0, dur: 120, desc: '인력 굴착(한 번 약 7L). 토사와 풍화토까지' },
    { id: 'pick', name: '곡괭이 + 삽', price: 20000, tap: 0.008, f: { soil: 1, wsoil: 1, wrock: 0.25, srock: 0, hrock: 0 }, auto: 0.45, hire: 8000, fuel: 0, dur: 160, desc: '풍화암을 조금씩 깰 수 있음' },
    { id: 'mini', name: '미니굴착기 (0.08㎥)', price: 900000, tap: 0.08, f: { soil: 1, wsoil: 0.8, wrock: 0.3, srock: 0, hrock: 0 }, auto: 5, hire: 12000, fuel: 3, dur: 400, desc: '좁은 부지용 소형 굴착기(버킷 0.08㎥)' },
    { id: 'breaker', name: '굴착기 0.4㎥ + 유압브레이커', price: 4500000, tap: 0.4, f: { soil: 1, wsoil: 0.9, wrock: 0.6, srock: 0.25, hrock: 0.1 }, auto: 14, hire: 15000, fuel: 12, dur: 600, chisel: true, desc: '연암·경암은 브레이커 치즐을 소모하며 깸' }
  ];
  DD.TOOL = {}; DD.TOOLS.forEach(t => DD.TOOL[t.id] = t);
  DD.GEAR = [
    { id: 'pump', name: '수중펌프', price: 120000, desc: '지하수위 아래에서 물을 퍼내야 제대로 팔 수 있음' },
    { id: 'lamp', name: '작업등', price: 30000, desc: '깊은 곳 탐색 시 발견 확률 +10%' }
  ];
  // 내구도: 지층이 단단할수록 빨리 닳음(1회 굴착당 마모)
  DD.WEAR = { soil: 0.5, wsoil: 0.8, wrock: 1.6, srock: 2.4, hrock: 3.2 };
  // 소모품: 상점에서 사거나 작업장에서 만듦
  DD.CONS = [
    { id: 'shoring', name: '흙막이 버팀목', price: 15000, desc: '무른 지층에서 사면이 무너질 때 1개를 써서 막아 줌' },
    { id: 'chisel', name: '브레이커 치즐', price: 40000, desc: '연암·경암을 브레이커로 깰 때 소모(1개로 암반 약 3㎥)' },
    { id: 'gloves', name: '작업 장갑', price: 5000, desc: '손 굴착량 +15% · 200회 쓰면 해짐' }
  ];
  DD.CON = {}; DD.CONS.forEach(c => DD.CON[c.id] = c);
  // 작업장 제작: 파낸 물건을 재료로 씀
  DD.RECIPES = [
    { id: 'r_shoring', out: { cons: 'shoring', n: 2 }, need: { wood: 1, rebar: 2 }, name: '흙막이 버팀목 ×2', desc: '매몰목과 철근으로 엮은 버팀목' },
    { id: 'r_chisel', out: { cons: 'chisel', n: 1 }, need: { rebar: 4, wire: 2 }, name: '재생 브레이커 치즐', desc: '고철을 녹여 다시 벼린 치즐' },
    { id: 'r_gloves', out: { cons: 'gloves', n: 1 }, need: { cap: 6, briquette: 4 }, name: '작업 장갑', desc: '고물을 팔아 마련한 장갑(재료 교환)' },
    { id: 'r_fix', out: { repair: 'hand', n: 1 }, need: { rebar: 2, conc: 5 }, name: '삽·곡괭이 수리 키트', desc: '손 장비 내구도를 가득 채움' },
    { id: 'r_maint', out: { repair: 'machine', n: 0.5 }, need: { wire: 3, rebar: 3 }, name: '굴착기 정비 키트', desc: '기계 장비 내구도 50% 회복' },
    { id: 'r_pick', out: { tool: 'pick' }, need: { rebar: 6, wood: 1 }, name: '곡괭이 제작', desc: '철근을 두들겨 만든 곡괭이(상점가 ₩20,000)' },
    { id: 'r_lamp', out: { gear: 'lamp' }, need: { wire: 4, bottle: 1 }, name: '작업등 제작', desc: '구리 전선과 유리병으로 만든 작업등' }
  ];
  // 세트: 도감에서 세트를 모두 찾으면 영구 보너스
  DD.SETS = [
    { id: 'modern', name: '근대 생활사', items: ['coin10', 'bottle', 'sagi', 'coinold', 'marble'], bonus: '모든 판매가 +10%', eff: { sell: 1.1 } },
    { id: 'river', name: '옛 하천 바닥', items: ['gravel', 'qpebble', 'shell', 'wood', 'gold'], bonus: '발견 확률 +10%', eff: { find: 1.1 } },
    { id: 'masa', name: '마사토 광물', items: ['qgrain', 'mica', 'feld'], bonus: '손 굴착량 +10%', eff: { hand: 1.1 } },
    { id: 'scrap', name: '고물 수집가', items: ['conc', 'cap', 'brick', 'rebar', 'wire', 'briquette'], bonus: '사토 반출 비용 -20%', eff: { haul: 0.8 } },
    { id: 'bedrock', name: '기반암 결정', items: ['qvein', 'biotite', 'pyrite', 'crystal'], bonus: '장비 마모 -25%', eff: { wear: 0.75 } },
    { id: 'heritage', name: '땅속의 역사', items: ['tile', 'baekja', 'togi'], bonus: '매장유산 보상 +30%', eff: { heritage: 1.3 } }
  ];
  DD.FEE = 0.05; // 거래소 판매 수수료
  DD.FUEL_PRICE = 1600;
  // 사토 반출: 15톤 덤프트럭 1회 ≈ 12㎥(흐트러진 부피)
  DD.TRUCK = { cap: 12, cost: 60000 };
  DD.SPOIL = {
    mix: { name: '혼합토', price: -2000 },
    waste: { name: '매립 잔토', price: -6000, note: '건설폐기물 섞임 · 처리비 발생' },
    aggregate: { name: '모래·자갈', price: 7000, note: '골재로 판매' },
    masa: { name: '마사토', price: 4000, note: '조경용으로 판매' },
    rock: { name: '암버럭', price: 5000, note: '쇄석 원료로 판매' }
  };
  DD.HERITAGE_REWARD = [50000, 300000];
  DD.START_MONEY = 50000;
})(window.DD);
