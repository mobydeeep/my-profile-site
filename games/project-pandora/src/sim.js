/* ============================================================
 * PROJECT PANDORA — simulation core (no DOM)
 * 99% code: terrain, needs, schedules, families, villages, technology,
 * a storyteller, and a chronicle where every event remembers its causes.
 * ============================================================ */
const Pandora = (() => {
'use strict';
let MAP_W = 120, MAP_H = 76;    // older worlds keep their own size (W.mw, W.mh)
const TPD = 144;                 // ticks per day (10 minutes each)
const DPS = 6, DPY = 24;         // days per season, days per year
const SEASONS = ['봄', '여름', '가을', '겨울'];
const T = { DEEP: 0, WATER: 1, SAND: 2, GRASS: 3, FOREST: 4, HILL: 5, MOUNTAIN: 6, SWAMP: 7, MEADOW: 8, DESERT: 9, SNOW: 10, VOLCANO: 11, JUNGLE: 12 };
const TERRAIN_NAMES = ['깊은 바다', '물', '모래사장', '풀밭', '숲', '언덕', '산', '늪', '꽃밭', '사막', '설원', '화산', '밀림'];
const grassy = (t) => t === T.GRASS || t === T.MEADOW;
const woods = (t) => t === T.FOREST || t === T.JUNGLE;
const buildable = (t) => t === T.GRASS || t === T.SAND || t === T.MEADOW || t === T.DESERT || t === T.SNOW;
const farmable = (t) => t === T.GRASS || t === T.SAND || t === T.MEADOW;
const TECH = {
  fire:    { name: '불', verb: '불을 피우는 법을 알아냈다' },
  tools:   { name: '돌 도구', verb: '돌을 갈아 도구를 만들었다' },
  wood:    { name: '목조 건축', verb: '나무로 튼튼한 집을 짓는 법을 깨우쳤다' },
  farming: { name: '농업', verb: '씨앗을 심어 거두는 법을 알아냈다' },
  storage: { name: '곡물 창고', verb: '곡식을 오래 보관하는 창고를 고안했다' },
  writing: { name: '문자', verb: '기억을 글자로 새기는 법을 만들었다' },
  masonry: { name: '석조 건축', verb: '돌을 다듬어 쌓는 법을 익혔다' },
  iron:    { name: '철기', verb: '쇠를 녹여 단단한 연장을 벼려 냈다' },
  printing:{ name: '인쇄술', verb: '글을 한꺼번에 찍어 내는 틀을 만들었다' },
  steam:   { name: '증기기관', verb: '끓는 물의 힘으로 바퀴를 돌리는 기계를 만들었다' },
  electric:{ name: '전기', verb: '번개를 붙잡아 전선으로 흘려보냈다' },
  computer:{ name: '컴퓨터', verb: '스스로 셈하는 기계를 만들었다' },
  ai:      { name: '인공지능', verb: '생각하는 기계를 깨웠다' },
  metal:   { name: '구리 다루기', verb: '붉은 돌을 불에 녹여 단단한 날을 만들었다' },
  medicine:{ name: '약초', verb: '열을 내리는 풀을 찾아 약으로 쓰기 시작했다' }
};
// eras: the newest technology a village holds decides how its people dress and build
const PRE = { masonry: ['writing', 'tools'], iron: ['masonry'], printing: ['iron'], steam: ['printing'], electric: ['steam'], computer: ['electric'], ai: ['computer'] };
const POP_CAP = [150, 240, 360, 520, 760, 1000];
const ERAS = ['stone', 'ancient', 'medieval', 'industrial', 'modern', 'future'];
const ERA_NAMES = { stone: '원시', ancient: '고대', medieval: '중세', industrial: '근대', modern: '현대', future: '미래' };
const ERA_TECH = [['ai', 'future'], ['electric', 'modern'], ['steam', 'industrial'], ['iron', 'medieval'], ['writing', 'ancient']];
const LANDMARK = { ancient: 'temple', medieval: 'tower', industrial: 'factory', modern: 'tower2', future: 'spire' };
const LANDMARK_NAMES = { temple: '신전', tower: '성탑', factory: '공장', station: '기차역', tower2: '아파트', spire: '유리 탑' };
const JOBS = { sailor: '뱃사공', groom: '마부', soldier: '병사', priest: '사제', merchant: '상인', miller: '방앗간지기', host: '주인', clerk: '서기', guard: '경비병', firefighter: '소방관', banker: '은행원', reporter: '기자', librarian: '사서', actor: '배우', gardener: '정원사', researcher: '연구원', shepherd: '양치기', healer: '약초꾼', teacher: '훈장', smith: '대장장이', factory: '공장 노동자', rail: '철도원', office: '회사원', engineer: '기술자', gather: '채집꾼', chop: '나무꾼', farm: '농부', build: '목수', explore: '탐험가', hunt: '사냥꾼', trade: '상인', lead: '지도자', child: '아이', elder: '노인' };

let W = null;                                   // the current world (plain JSON-able object)
const ephemeral = { dirty: [], feed: [] };     // not saved: tiles to redraw, events for the UI

// ---------- random (state lives in the world, so snapshots replay and branches diverge) ----------
function R() { let t = W.rs = (W.rs + 0x6D2B79F5) | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
const RI = (a, b) => a + Math.floor(R() * (b - a + 1));
const pick = (a) => a[Math.floor(R() * a.length)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const idx = (x, y) => y * MAP_W + x;
const inb = (x, y) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;
const dist = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);

// ---------- time ----------
const day = () => Math.floor(W.tick / TPD);
const hour = () => (W.tick % TPD) / 6;
const yearOf = (d) => Math.floor(d / DPY) + 1;
const seasonOf = (d) => Math.floor((d % DPY) / DPS);
const sdayOf = (d) => (d % DPS) + 1;
const dateStr = (d) => `세계력 ${yearOf(d)}년 ${SEASONS[seasonOf(d)]} ${sdayOf(d)}일`;
const ageOf = (p) => ((p.alive ? day() : p.died) - p.born) / DPY;
const isNight = () => { const h = hour(); return h >= 21 || h < 5.5; };

// ---------- names ----------
const N1 = ['엘', '카', '도', '미', '세', '바', '루', '아', '테', '하', '이', '오', '레', '나', '시', '유', '라', '베', '키', '모', '소', '진', '한', '리', '에', '가', '로', '사'];
const N2 = ['리', '라', '로', '엔', '이', '아', '르', '민', '델', '시', '나', '', '', ''];
const N3 = ['온', '아', '란', '르', '나', '스', '엘', '안', '린', '오', '드', '', '', '', '', ''];
const NAME_BLOCK = new Set(['바나나', '나비', '아기', '바다', '하나', '다리', '머리', '나라', '사과', '오리', '고기', '모기', '가지', '바지', '치마', '나무', '도로', '소리', '노래', '바보', '미소', '수박', '사자', '여우', '이리', '파리', '라면', '우유', '피자', '케이크', '시계', '가방', '모자', '구두', '의자', '자두', '포도', '배추', '마늘', '고추', '도시', '마을', '사랑', '거미', '토끼', '소주', '맥주', '부자', '거지', '도둑', '죽음', '지옥', '천국']);
function personName() {
  // no stammered names (아아, 카르르) and no names made only of soft vowels (아이오)
  for (let k = 0; k < 20; k++) {
    let n = pick(N1) + pick(N2) + pick(N3); if (n.length < 2) n += pick(['온', '린', '란', '엘']);
    const ch = [...n]; if (ch.some((c, i) => i && c === ch[i - 1])) continue;
    if (ch.every(c => '아이오우에으어애'.includes(c))) continue;
    if (NAME_BLOCK.has(n)) continue;   // real words make poor names
    return n;
  }
  return pick(['아린', '도윤', '세라', '카엘', '미르']);
}
const V1 = ['푸른', '검은', '붉은', '은빛', '고요한', '바람', '안개', '소금', '늑대', '달빛', '새벽', '깊은', '하얀', '숨은'];
const V2 = ['물가', '언덕', '숲', '골', '나루', '들', '바위', '샘', '둔덕', '여울'];
function villageName() { for (let i = 0; i < 20; i++) { const n = pick(V1) + pick(V2); if (!W.vils.some(v => v.name === n)) return n; } return pick(['윗', '아랫', '새', '큰', '작은']) + pick(V1) + pick(V2); }
const ROOF = ['#b5523b', '#3b6fb5', '#8a4bb5', '#3b9a6a', '#c9862e', '#a33b6f', '#5a6a7a', '#2e8a9a'];
const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1); return (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28) ? a : b; };
const 로 = (w) => { const c = w.charCodeAt(w.length - 1), f = (c >= 0xAC00 && c <= 0xD7A3) ? (c - 0xAC00) % 28 : 0; return w + (f && f !== 8 ? '으로' : '로'); };
const 에게 = (w) => w + '에게';
const 이가 = (w) => w + josa(w, '이', '가'), 을를 = (w) => w + josa(w, '을', '를'), 과와 = (w) => w + josa(w, '과', '와'), 은는 = (w) => w + josa(w, '은', '는');
function dirWord(dx, dy) {
  const a = Math.atan2(dy, dx) * 180 / Math.PI;
  const D = ['동', '남동', '남', '남서', '서', '북서', '북', '북동'];
  return D[(Math.round(a / 45) + 8) % 8];
}

// ---------- terrain ----------
function makeNoise(seed) {
  let s = seed >>> 0; const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  const perm = new Uint8Array(512); for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const g = (h, x, y) => ((h & 1) ? -x : x) + ((h & 2) ? -y : y);
  const L = (t, a, b) => a + t * (b - a);
  const n2 = (x, y) => {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255; x -= Math.floor(x); y -= Math.floor(y);
    const u = x * x * (3 - 2 * x), v = y * y * (3 - 2 * y), a = perm[X] + Y, b = perm[X + 1] + Y;
    return L(v, L(u, g(perm[a], x, y), g(perm[b], x - 1, y)), L(u, g(perm[a + 1], x, y - 1), g(perm[b + 1], x - 1, y - 1)));
  };
  return (x, y, oct) => { let f = 1, a = 1, s2 = 0, n = 0; for (let o = 0; o < oct; o++) { s2 += a * n2(x * f, y * f); n += a; a *= .5; f *= 2; } return s2 / n; };
}
function genTerrain() {
  const N = makeNoise(W.seed), M = makeNoise(W.seed ^ 0x9e3779b9);
  const n = MAP_W * MAP_H, hs = new Float32Array(n);
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    const nx = x / MAP_W - .5, ny = y / MAP_H - .5;
    const d = Math.sqrt(nx * nx * 1.1 + ny * ny * 1.6) * 2;
    const shape = (W.opts || {}).shape;
    hs[idx(x, y)] = shape === 'islands' ? N(x / 11, y / 11, 5) * 1.6 + .3 - d * .25 + M(x / 5, y / 5, 2) * .25 : N(x / 15, y / 15, 5) * 1.2 + .55 - d * .6;
  }
  const sorted = Array.from(hs).sort((a, b) => a - b), q = (p) => sorted[Math.floor(p * (n - 1))];
  const isl = (W.opts || {}).shape === 'islands';
  const tD = q(isl ? .32 : .18), tW = q(isl ? .46 : .27), tS = q(isl ? .5 : .31), tH = q(.85), tM = q(.94);
  W.tile = new Array(n); W.wood = new Array(n).fill(0); W.bush = new Array(n).fill(0); W.berry = new Array(n).fill(0);
  W.farm = new Array(n).fill(null); W.fish = new Array(n).fill(0); W.bld = new Array(n).fill(-1); W.stump = new Array(n).fill(0); W.height = Array.from(hs, v => Math.round(v * 1000) / 1000);
  for (let i = 0; i < n; i++) {
    const e = hs[i], x = i % MAP_W, y = (i / MAP_W) | 0;
    W.tile[i] = e < tD ? T.DEEP : e < tW ? T.WATER : e < tS ? T.SAND : e < tH ? (M(x / 9, y / 9, 3) > .06 ? T.FOREST : T.GRASS) : e < tM ? T.HILL : T.MOUNTAIN;
  }
  // climate: the north is cold, the south is hot; wetness has its own noise
  const CT = makeNoise(W.seed ^ 0x2545f491), CW = makeNoise(W.seed ^ 0x6a09e667);
  for (let i = 0; i < n; i++) {
    const x = i % MAP_W, y = (i / MAP_W) | 0, t = W.tile[i];
    if (t !== T.GRASS && t !== T.FOREST && t !== T.SAND) continue;
    const shape = (W.opts || {}).shape, temp = y / MAP_H + CT(x / 22, y / 22, 3) * .5 + (shape === 'desert' ? .3 : shape === 'frozen' ? -.32 : 0), wet = CW(x / 13, y / 13, 3) - (shape === 'desert' ? .12 : 0), low = t !== T.SAND;
    if (temp < .16) W.tile[i] = t === T.FOREST && wet > 0 ? T.FOREST : T.SNOW;
    else if (temp > .84 && wet < -.02) W.tile[i] = T.DESERT;
    else if (low && temp > .74 && wet > .12) W.tile[i] = T.JUNGLE;
    else if (t === T.GRASS && M(x / 6 + 40, y / 6, 2) < -.2) W.tile[i] = T.MEADOW;
  }
  // one or two mountains still smoke
  { const peaks = []; for (let i = 0; i < n; i++) if (W.tile[i] === T.MOUNTAIN) peaks.push(i);
    peaks.sort((a, b) => hs[b] - hs[a]); const made = [];
    for (const i of peaks) { if (made.length >= 2) break; const x = i % MAP_W, y = (i / MAP_W) | 0; if (made.some(j => Math.abs(j % MAP_W - x) + Math.abs(((j / MAP_W) | 0) - y) < 25)) continue; if (made.length === 1 && R() < .4) break; W.tile[i] = T.VOLCANO; made.push(i); } }
  // rivers run downhill from the highlands to the sea
  const highs = []; for (let i = 0; i < n; i++) if (W.tile[i] === T.HILL || W.tile[i] === T.MOUNTAIN) highs.push(i);
  for (let r = 0; r < Math.round(n / 1300) && highs.length; r++) {
    let i = pick(highs), steps = 0; const seen = new Set();
    while (steps++ < 260) {
      seen.add(i); const x = i % MAP_W, y = (i / MAP_W) | 0;
      if (W.tile[i] === T.WATER || W.tile[i] === T.DEEP) break;
      if (steps > 1 && W.tile[i] !== T.VOLCANO) W.tile[i] = T.WATER;
      let best = -1, bh = Infinity;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy; if (!inb(nx, ny)) continue; const j = idx(nx, ny); if (seen.has(j)) continue;
        const hh = hs[j] + R() * .04; if (hh < bh) { bh = hh; best = j; }
      }
      if (best < 0) break; i = best;
    }
  }
  for (let i = 0; i < n; i++) {
    const t = W.tile[i];
    if (woods(t)) W.wood[i] = RI(3, 6);
    if (t === T.JUNGLE) W.wood[i] = RI(5, 8);
    const bp = t === T.GRASS ? .06 : t === T.MEADOW ? .16 : t === T.JUNGLE ? .1 : 0;
    if (R() < bp) { W.bush[i] = 1; W.berry[i] = RI(1, 4); }
  }
  const Q = makeNoise(W.seed ^ 0x51ed27);
  W.ore = new Array(n).fill(0); W.caves = [];
  for (let i = 0; i < n; i++) {
    const x = i % MAP_W, y = (i / MAP_W) | 0, e = hs[i];
    if ((W.tile[i] === T.GRASS || W.tile[i] === T.FOREST) && e < tS + (tH - tS) * .14 && Q(x / 6, y / 6, 2) > .16 && nearWaterR(i, 2)) { W.tile[i] = T.SWAMP; W.wood[i] = 0; W.bush[i] = 0; W.berry[i] = 0; }
    if (W.tile[i] === T.HILL && R() < .1) W.ore[i] = 1;
  }
  const foot = []; for (let i = 0; i < n; i++) { if (W.tile[i] !== T.MOUNTAIN) continue; const x = i % MAP_W, y = (i / MAP_W) | 0; if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => passable(x + dx, y + dy))) foot.push(i); }
  for (let k = 0; k < 4 && foot.length; k++) { const i = foot.splice(Math.floor(R() * foot.length), 1)[0]; const x = i % MAP_W, y = (i / MAP_W) | 0; const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => passable(x + dx, y + dy)); W.caves.push({ x: x + nb[0], y: y + nb[1], mx: x, my: y, found: 0, art: R() < .5, ore: R() < .5 }); }
  for (let i = 0; i < n; i++) if (passable(i % MAP_W, (i / MAP_W) | 0) && nearWater(i % MAP_W, (i / MAP_W) | 0)) W.fish[i] = 2;
}
const passable = (x, y) => { if (!inb(x, y)) return false; const t = W.tile[idx(x, y)]; return t !== T.DEEP && t !== T.WATER && t !== T.MOUNTAIN && t !== T.VOLCANO; };
const STEP = [9, 9, 1.3, 1, 2, 3, 9, 3, 1, 1.6, 1.8, 9, 2.5];
const stepCost = (i) => (STEP[W.tile[i]] || 1) * (W.road && (W.road[i] || W.railT[i]) ? .55 : 1);
let FIELD = null;
function fields() {
  const n = MAP_W * MAP_H; if (FIELD && FIELD.n === n && FIELD.W === W) return FIELD;
  const bfs = (src) => { const d = new Uint8Array(n).fill(255), q = new Int32Array(n); let h = 0, t = 0; for (let i = 0; i < n; i++) if (src(W.tile[i])) { d[i] = 0; q[t++] = i; }
    while (h < t) { const c = q[h++], x = c % MAP_W, y = (c / MAP_W) | 0; if (d[c] >= 20) continue; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (!inb(nx, ny)) continue; const j = ny * MAP_W + nx; if (d[j] === 255) { d[j] = d[c] + 1; q[t++] = j; } } } return d; };
  FIELD = { n, W, water: bfs(t => t === T.WATER), swamp: bfs(t => t === T.SWAMP), volcano: bfs(t => t === T.VOLCANO) };
  return FIELD;
}
const nearWater = (x, y) => { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (inb(nx, ny) && W.tile[idx(nx, ny)] === T.WATER) return true; } return false; };
function setTile(i, t) { W.tile[i] = t; ephemeral.dirty.push(i); }

// ---------- pathfinding (A*, 4 directions like an old RPG) ----------
const PF = {};
// connected land regions: a path between two regions never exists, so don't search for one
function components() {
  if (PF.compW === W && PF.comp) return PF.comp;
  const N = MAP_W * MAP_H, c = new Int32Array(N).fill(-1); let k = 0; PF.size = [];
  for (let i = 0; i < N; i++) {
    if (c[i] >= 0 || !passable(i % MAP_W, (i / MAP_W) | 0)) continue;
    const q = [i]; c[i] = k; let n = 0;
    while (q.length) { const j = q.pop(); n++; const x = j % MAP_W, y = (j / MAP_W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (!passable(nx, ny)) continue; const ni = ny * MAP_W + nx; if (c[ni] < 0) { c[ni] = k; q.push(ni); } } }
    PF.size[k++] = n;
  }
  PF.main = PF.size.indexOf(Math.max(...PF.size)); PF.comp = c; PF.compW = W; return c;
}
const onMain = (x, y) => { const c = components(); return c[idx(x, y)] === PF.main; };
function findPath(sx, sy, tx, ty, maxN = Math.max(3500, MAP_W * MAP_H * .35)) {
  if (!passable(tx, ty)) {
    let best = null, bd = 1e9;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const nx = tx + dx, ny = ty + dy; if (passable(nx, ny)) { const d = dist(sx, sy, nx, ny); if (d < bd) { bd = d; best = [nx, ny]; } }
    }
    if (!best) return null; [tx, ty] = best;
  }
  if (sx === tx && sy === ty) return [];
  const N = MAP_W * MAP_H, start = idx(sx, sy), goal = idx(tx, ty);
  // the same trips are made again and again (home to work, home to the pub): remember today's answers
  if (PC.day + 3 <= day() || PC.day > day() || PC.map.size > 16000) { PC.day = day(); PC.map.clear(); }   // a few days of answers: the town does not change that fast
  if (maxN !== Math.max(3500, N * .35)) return findPathRaw(sx, sy, tx, ty, start, goal, N, maxN);   // only ordinary searches are remembered
  const ck = start * N + goal, hit = PC.map.get(ck);
  if (hit !== undefined) return hit === null ? null : hit.slice();
  const res = findPathRaw(sx, sy, tx, ty, start, goal, N, maxN); PC.map.set(ck, res); return res === null ? null : res.slice();
}
const PC = { day: -1, map: new Map() };
function findPathRaw(sx, sy, tx, ty, start, goal, N, maxN) {
  const comp = components(); if (comp[start] !== comp[goal]) return null;
  if (!PF.g || PF.g.length !== N) { PF.g = new Float32Array(N); PF.from = new Int32Array(N); PF.seen = new Uint32Array(N); PF.hk = new Float32Array(N * 4); PF.hv = new Int32Array(N * 4); PF.stamp = 0; }
  const g = PF.g, from = PF.from, seen = PF.seen, hk = PF.hk, hv = PF.hv, st = ++PF.stamp;
  let hn = 0;
  const push = (k, v) => { let i = hn++; while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; } hk[i] = k; hv[i] = v; };
  const pop = () => { const top = hv[0]; const k = hk[--hn], v = hv[hn]; let i = 0; for (;;) { const l = 2 * i + 1; if (l >= hn) break; const r = l + 1, m = r < hn && hk[r] < hk[l] ? r : l; if (hk[m] >= k) break; hk[i] = hk[m]; hv[i] = hv[m]; i = m; } hk[i] = k; hv[i] = v; return top; };
  seen[start] = st; g[start] = 0; from[start] = -1; push(dist(sx, sy, tx, ty), start);
  let n = 0, found = false;
  while (hn && n++ < maxN) {
    const cur = pop(); if (cur === goal) { found = true; break; }
    const cx = cur % MAP_W, cy = (cur / MAP_W) | 0, cg = g[cur];
    for (let d = 0; d < 4; d++) {
      const nx = cx + (d === 0 ? 1 : d === 1 ? -1 : 0), ny = cy + (d === 2 ? 1 : d === 3 ? -1 : 0);
      if (!passable(nx, ny)) continue;
      const ni = ny * MAP_W + nx, ng = cg + stepCost(ni);
      if (seen[ni] !== st || ng < g[ni]) { seen[ni] = st; g[ni] = ng; from[ni] = cur; if (hn < hk.length) push(ng + Math.abs(nx - tx) + Math.abs(ny - ty), ni); }
    }
  }
  if (!found && seen[goal] !== st) return null;
  const path = []; for (let c = goal; c !== start; c = from[c]) path.push([c % MAP_W, (c / MAP_W) | 0]);
  return path.reverse();
}

// ---------- chronicle ----------
function addEvent(type, text, o = {}) {
  const e = { id: ++W.eid, d: day(), tk: W.tick, type, text, imp: o.imp || 1, who: o.who || [], v: o.v ?? -1, causes: (o.causes || []).filter(Boolean), x: o.x, y: o.y };
  if (o.era) e.era = o.era;
  W.events.push(e); ephemeral.feed.push(e);
  if (W.events.length > 2400) {
    // small happenings are kept for a few years so a chosen person's recent life can still be read; older big ones go to the archive
    let cut = W.events.findIndex(ev => ev.imp === 1); if (cut >= 0 && day() - W.events[cut].d < DPY * 3 && W.events[0].imp >= 2) cut = -1;
    // big events leaving the live list go to the archive in a compact form, so long histories keep their bones
    const gone = cut >= 0 ? W.events.splice(cut, 1)[0] : W.events.shift();
    if (gone && gone.imp >= 2) { W.arch = W.arch || []; W.arch.push({ id: gone.id, d: gone.d, type: gone.type, text: gone.text, imp: gone.imp, who: gone.who.slice(0, 4), v: gone.v, x: gone.x, y: gone.y }); if (W.arch.length > 4000) { const k = W.arch.findIndex(a => a.imp === 2); W.arch.splice(k >= 0 ? k : 0, 1); } }
  }
  return e;
}
const eventById = (id) => W.events.find(e => e.id === id) || (W.arch || []).find(e => e.id === id);
const allEvents = () => (W.arch && W.arch.length ? W.arch.concat(W.events) : W.events);
function life(p, text) { p.life.push({ d: day(), text }); if (p.life.length > 40) p.life.splice(1, 1); }
function remember(p, text, imp = 1, who = -1) {
  p.mem.push({ d: day(), text, imp, who });
  if (p.mem.length > (ageOf(p) < 14 ? 10 : 20)) {   // forget the least important, oldest memory (kept short so big worlds stay small)
    let worst = 0, ws = Infinity;
    p.mem.forEach((m, i) => { const s = m.imp * 10 - (day() - m.d) * .2; if (s < ws) { ws = s; worst = i; } });
    p.mem.splice(worst, 1);
  }
}
function emote(p, e, t = 24) { p.emote = e; p.emoteT = t; }

// ---------- people ----------
const SKIN = ['#f6d2b3', '#eebd98', '#d19a6f', '#a8714a', '#7a4e33'];
const HAIR = ['#2b1d14', '#4a2e1e', '#7a4a26', '#a8743a', '#d9b06a', '#e8dcb0', '#7a2d1f', '#2a2a3a'];
function makePerson(o) {
  const sex = o.sex || (R() < .5 ? 'm' : 'f');
  const tr = () => clamp(.5 + (R() - .5) * .9, 0, 1);
  const mix = (k) => o.parents ? clamp((o.parents[0].traits[k] + o.parents[1].traits[k]) / 2 + (R() - .5) * .4, 0, 1) : tr();
  let p = {
    id: ++W.pid, name: personName(), sex, born: day() - Math.round((o.age || 0) * DPY) - RI(0, DPY - 1),
    traits: { curious: mix('curious'), brave: mix('brave'), social: mix('social'), diligent: mix('diligent'), kind: mix('kind'), ambitious: mix('ambitious'), jealous: mix('jealous'), faithful: mix('faithful') },
    health: 100, hunger: RI(60, 90), energy: RI(60, 90), social: RI(50, 80),
    skill: { gather: R() * .3, chop: R() * .3, farm: R() * .3, build: R() * .3 },
    inv: { food: 0, wood: 0, stone: 0 }, x: o.x, y: o.y, fx: o.x, fy: o.y, path: null, act: null,
    home: -1, vil: o.vil, partner: -1, parents: o.parents ? o.parents.map(q => q.id) : [], kids: [], rel: {},
    mem: [], life: [], thoughts: [], news: [], job: '', goal: '', sick: 0, cared: false, preg: 0, alive: true, died: 0, cause: '',
    dir: 0, step: 0, emote: '', emoteT: 0, chrono: R() * 1.2 - .6, harm: '', moved: 0,
    diary: [], dl: {}, grief: 0, griefFor: 0, scars: 0, nick: '', dream: null, habit: null, heard: [], thefts: 0, labor: 0,
    rare: R() < .012 ? 'genius' : R() < .008 ? 'prophet' : R() < .005 ? 'mad' : '',
    look: {
      skin: o.parents ? pick(o.parents).look.skin : pick(SKIN), hair: o.parents ? pick(o.parents).look.hair : pick(HAIR),
      style: sex === 'f' ? pick(['long', 'pony', 'bob', 'braid']) : pick(['short', 'spiky', 'messy', 'short']), tint: RI(0, 5)
    }
  };
  if (PKEYS.length) { const o = {}; for (const k of PKEYS) o[k] = p[k]; for (const k in p) if (!PKSET.has(k)) { PKSET.add(k); PKEYS.push(k); o[k] = p[k]; } p = o; }
  if (W.clans && !o.parents) p.clan = newClan(p);
  W.people.push(p); bump();
  return p;
}
// lookups stay fast with many people: rebuilt when someone is born or dies, and at least once a tick
let idMap = new Map(), idN = -1, aliveC = null, cacheTick = -1;
// every person object gets the same keys in the same order: the engine then reads them several times faster
const PKEYS = [], PKSET = new Set();
function reshape() {
  for (const p of W.people) for (const k in p) if (!PKSET.has(k)) { PKSET.add(k); PKEYS.push(k); }
  W.people = W.people.map(p => { const o = {}; for (const k of PKEYS) o[k] = p[k]; return o; });
  idN = -1; bump();
}
const memC = new Map();
function bump() { aliveC = null; memC.clear(); }
const fresh = () => { if (W.tick !== cacheTick) { cacheTick = W.tick; bump(); } };
const byId = (id) => { if (idN !== W.people.length) { idMap = new Map(W.people.map(p => [p.id, p])); idN = W.people.length; } return idMap.get(id); };
const alive = () => { return aliveC || (aliveC = W.people.filter(p => p.alive)); };
let vilMap = null, vilArr = null, vilN = -1;
const vilOf = (p) => { if (vilArr !== W.vils || vilN !== W.vils.length) { vilMap = new Map(W.vils.map(v => [v.id, v])); vilArr = W.vils; vilN = W.vils.length; } return vilMap.get(p.vil); };
const members = (v) => { let m = memC.get(v.id); if (!m) { m = alive().filter(p => p.vil === v.id); memC.set(v.id, m); } return m; };
const aff = (a, b) => a.rel[b.id] || 0;
const hearts = (a, b) => clamp(Math.floor(aff(a, b) / 20), 0, 5);
function addAff(a, b, d) {
  const before = hearts(a, b);
  a.rel[b.id] = clamp(aff(a, b) + d, -100, 100);
  return [before, hearts(a, b)];
}

// ---------- villages & buildings ----------
function makeVillage(x, y, o = {}) {
  const v = {
    id: ++W.vid, name: o.name || villageName(), x, y, founded: day(), stock: { food: o.food || 0, wood: o.wood || 0, stone: 0 },
    leader: -1, tech: o.tech ? [...o.tech] : [], base: {}, grudges: [], alive: true, color: o.color || pick(ROOF), parent: o.parent ?? -1,
    famine: 0, famineDays: 0, gathered: 0, woodTotal: 0, queue: [], pop: 0, deadPop: 0,
    eth: { xeno: 0, war: 0, sea: 0, pious: 0 }, faith: o.faith ?? -1, cem: null, lord: -1, fest: null, spec: '', dogs: 0, festN: 0, riteN: 0
  };
  W.vils.push(v);
  return v;
}
const has = (v, t) => v && v.tech.includes(t);
function eraOf(v) { if (!v) return 'stone'; for (const [t, e] of ERA_TECH) if (v.tech.includes(t)) return e; return 'stone'; }
const eraIdx = (v) => ERAS.indexOf(eraOf(v));
const PCAP = { t: -1, map: new Map() };
const perCap = (v) => { if (PCAP.t !== W.tick) { PCAP.t = W.tick; PCAP.map.clear(); } let c = PCAP.map.get(v.id); if (c === undefined) { const m = members(v); c = m.length ? (v.stock.food + m.reduce((s, p) => s + p.inv.food, 0)) / m.length : 0; PCAP.map.set(v.id, c); } return c; };   // once per town per tick
function placeBuilding(type, x, y, v) {
  const b = { id: ++W.bid, type, x, y, vil: v.id, d: day() };
  W.blds.push(b); W.bld[idx(x, y)] = b.id; ephemeral.dirty.push(idx(x, y));
  if (W.bush[idx(x, y)]) { W.bush[idx(x, y)] = 0; W.berry[idx(x, y)] = 0; }
  return b;
}
let bldMap = null, bldArr = null, bldN = -1, fires = [];
function bldIdx() { if (bldArr !== W.blds || bldN !== W.blds.length) { bldMap = new Map(W.blds.map(b => [b.id, b])); bldArr = W.blds; bldN = W.blds.length; fires = W.blds.filter(b => b.type === 'fire'); } }
const bldById = (id) => { bldIdx(); return bldMap.get(id); };
// how far a place spreads: a camp stays tight, a town gets streets and room between its houses
const townR = (v) => 5 + Math.min(12, Math.floor(Math.sqrt(members(v).length) * 1.3));
function freeSpot(v, rMin, rMax, ok = () => true) {
  for (let tries = 0; tries < 80; tries++) {
    const r = RI(rMin, rMax), a = R() * Math.PI * 2;
    const x = Math.round(v.x + Math.cos(a) * r), y = Math.round(v.y + Math.sin(a) * r);
    if (!inb(x, y)) continue; const i = idx(x, y), t = W.tile[i];
    if (!buildable(t) || W.bld[i] >= 0 || W.farm[i] || W.road[i] || W.railT[i] || dist(x, y, v.x, v.y) < 2) continue;
    if (W.vils.some(o => o.alive && o.x === x && o.y === y)) continue;
    if ((inb(x - 1, y) && W.bld[idx(x - 1, y)] >= 0) || (inb(x + 1, y) && W.bld[idx(x + 1, y)] >= 0)) continue;
    if (v.queue && v.queue.some(q => Math.abs(q.x - x) <= 1 && q.y === y)) continue;
    if (!ok(x, y)) continue;
    return [x, y];
  }
  return null;
}

// ---------- world creation ----------
// opts: size small | normal | large, shape continent | islands | desert | frozen, start few | normal | many
const MAP_SIZES = { small: [120, 76], normal: [180, 114], large: [240, 150] };
function create(seed, teller = 'classic', opts = {}) { graceMemo.d = -1;VB.day = -1; PCAP.t = -1;
  [MAP_W, MAP_H] = MAP_SIZES[opts.size] || MAP_SIZES.normal; idN = -1; aliveC = null; memC.clear(); cacheTick = -1;
  W = {
    v: 1, clans: [], cid: 0, mw: MAP_W, mh: MAP_H, seed: seed >>> 0, rs: (seed ^ 0x5bd1e995) | 0, tick: 6 * 6, teller, branch: 1,
    pid: 0, vid: 0, bid: 0, eid: 0, sid: 0, people: [], vils: [], blds: [], events: [], sites: [], years: [], pop: [],
    weather: '맑음', active: {}, calm: 0, extinct: false,
    animals: [], aid: 0, rumors: [], rid: 0, myths: [], mid: 0, places: [], ruins: [], later: [], pacts: [], wars: [], routes: [], prophecies: [], feuds: [],
    climate: { k: 'normal', until: 0, since: 0 }, cool: {}, ai: {}, opts: { size: opts.size || 'normal', shape: opts.shape || 'continent', start: opts.start || 'normal', fog: opts.fog !== false, clim: opts.clim || 'normal', rich: opts.rich || 'normal' }
  };
  W.climate.until = DPY * RI(12, 25); if (W.opts.clim !== 'normal') W.climate.k = W.opts.clim;
  if (opts.scen && opts.scen !== 'none') W.scenario = { k: opts.scen, d0: 0, wars0: 0 };
  W.openBeats = [{ d: 1, k: 'hunt' }, { d: 2, k: 'spark' }, { d: 3, k: 'child' }, { d: 4, k: 'tale' }, { d: 6, k: 'baby' }, { d: 8, k: 'pray' }];
  genTerrain();
  { const rich = W.opts.rich; if (rich !== 'normal') for (let i = 0; i < W.bush.length; i++) { if (rich === 'poor' && W.bush[i] && R() < .5) W.bush[i] = 0; if (rich === 'rich' && !W.bush[i] && grassy(W.tile[i]) && R() < .03) { W.bush[i] = 1; W.berry[i] = RI(2, 4); } } }
  { const n = MAP_W * MAP_H; W.wear = new Array(n).fill(0); W.road = new Array(n).fill(0); W.railT = new Array(n).fill(0); W.rails = []; W.railId = 0; }
  // the first humans gather where water, wood and open land meet
  let best = null, bs = -1;
  for (let k = 0; k < 600; k++) {
    const x = RI(8, MAP_W - 9), y = RI(6, MAP_H - 7); if (!grassy(W.tile[idx(x, y)]) || !onMain(x, y)) continue;
    let s = 0;
    for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
      if (!inb(x + dx, y + dy)) continue; const t = W.tile[idx(x + dx, y + dy)];
      s += t === T.WATER ? .6 : woods(t) ? .8 : grassy(t) ? 1 : 0; if (W.bush[idx(x + dx, y + dy)]) s += 2;
    }
    if (s > bs) { bs = s; best = [x, y]; }
  }
  const v = makeVillage(best[0], best[1], { food: { rich: 30, poor: 6 }[W.opts.rich] || 14 });
  W.opts.scen = opts.scen || 'none'; if (W.opts.scen === 'brink') { W.active.drought = { id: 0, until: DPY * 5 }; W.active.plague = { id: 0, until: DPY * 4 }; v.stock.food = 0; }
  addEvent('genesis', `세계가 깨어났다. ${v.name} 근처의 들판에 최초의 사람들이 모여들었다.`, { imp: 3, v: v.id, x: v.x, y: v.y });
  if (opts.fog !== false) { W.seen = new Array(MAP_W * MAP_H).fill(0); seenDay(); }
  const spawn = () => { for (let i = 0; i < 40; i++) { const x = v.x + RI(-3, 3), y = v.y + RI(-3, 3); if (passable(x, y)) return [x, y]; } return [v.x, v.y]; };
  const firsts = [];
  for (let c = 0; c < ({ few: 2, many: 6 }[(W.opts || {}).start] || 3); c++) {
    const [x1, y1] = spawn(), [x2, y2] = spawn();
    const a = makePerson({ sex: 'm', age: RI(18, 34), x: x1, y: y1, vil: v.id }), b = makePerson({ sex: 'f', age: RI(18, 32), x: x2, y: y2, vil: v.id });
    a.partner = b.id; b.partner = a.id; a.rel[b.id] = 70; b.rel[a.id] = 70; firsts.push(a, b);
  }
  for (let c = 0; c < 2; c++) { const [x, y] = spawn(); firsts.push(makePerson({ age: RI(16, 26), x, y, vil: v.id })); }
  for (const p of firsts) {
    life(p, `${v.name}의 들판에서 깨어난 최초의 사람 가운데 하나`);
    for (const q of firsts) if (q !== p && !p.rel[q.id]) p.rel[q.id] = RI(5, 30);
    if (p.partner >= 0) life(p, `${과와(byId(p.partner).name)} 함께 살기 시작함`);
  }
  genAnimals();
  for (const p of firsts) { if (R() < .8) giveDream(p); if (R() < .5) giveHabit(p); }
  assignJobs(v); return W;
}

// ---------- actions ----------
function setAct(p, type, tx, ty, work, data = {}) {
  const path = (tx === p.x && ty === p.y) ? [] : findPath(p.x, p.y, tx, ty);
  if (path === null) return false;
  if (p.train && !p.train.on) p.train = null;
  p.path = path; p.act = { type, tx, ty, work, at: path.length === 0, data, t0: W.tick };
  p.ride = path.length >= 14 ? rideFor(p) : null;
  if (path.length >= 28) boardPlan(p, tx, ty);
  return true;
}
// ---------- getting about: on foot, on horseback, by bicycle and carriage, by car, by hovercar, by train ----------
const RIDES = { horse: [2, '말을 타고'], bike: [2, '자전거를 타고'], cart: [2, '마차를 타고'], car: [3, '차를 몰고'], bus: [2, '버스를 타고'], hover: [4, '호버카를 타고'] };
// what each age's people own to get about, and what it costs them
const VEHICLE = [null, null, ['horse', 25, '말을 한 필 샀다'], ['bike', 8, '자전거를 샀다'], ['car', 70, '첫 차를 샀다'], ['hover', 50, '호버카를 들였다']];
function rideFor(p) {
  const v = vilOf(p); if (!v || ageOf(p) < 15 || ageOf(p) > 75) return null;
  const e = eraIdx(v), far = ['trade', 'explore', 'lead', 'migrate', 'guard'].includes(p.job), h = (p.id * 31 + day()) % 100;
  // their own: buy one when the purse allows, ride it when the way is long
  const V = VEHICLE[e]; if (V && ageOf(p) >= 18 && (!p.vehicle || p.vehicle === 'bike' && V[0] !== 'bike') && (p.coin || 0) >= V[1] * 1.5) { p.vehicle = V[0]; p.coin -= V[1]; life(p, V[2]); }
  else if (e >= 3 && !p.vehicle && (p.coin || 0) >= 12 && h < 30) { p.vehicle = 'bike'; p.coin -= 8; life(p, '자전거를 샀다'); }
  if (p.vehicle && RIDES[p.vehicle]) { if (e >= 3 && p.vehicle === 'horse' && R() < .1) { p.vehicle = null; } else if (h < 85) return p.vehicle; }
  if (e === 4 && h < 35 && (W.vils.find(o => o.id === p.vil) || {}).city) return 'bus';   // in a city, the bus
  if (e === 3 && far && h < 60) return 'cart';
  if (e === 2) return (far ? h < 70 : h < 15) ? 'horse' : null;            // horses are for traders, riders, the well-off
  if (e === 3) return far ? (h < 60 ? 'cart' : 'horse') : h < 40 ? 'bike' : null;
  if (e === 4) return (p.coin || 0) >= 15 && h < (far ? 90 : 60) ? 'car' : h < 75 ? 'bike' : null;   // a car is for those who can afford one
  if (e >= 5) return h < 85 ? 'hover' : null;
  return null;
}
// a long trip toward a town the railway reaches: walk to the station, wait, ride, step off at the other end
function boardPlan(p, tx, ty) {
  const v = vilOf(p); if (!v || eraIdx(v) < 3 || !W.rails) return;
  for (const r of W.rails) {
    if (!r.done || r.idle) continue;
    const stops = railStops(r), mine = stops.find(x => x.v === v.id); if (!mine) continue;
    const other = stops.filter(x => x !== mine).sort((a, b) => { const ta = r.path[a.i], tb = r.path[b.i]; return dist(ta % MAP_W, (ta / MAP_W) | 0, tx, ty) - dist(tb % MAP_W, (tb / MAP_W) | 0, tx, ty); })[0]; if (!other) continue;
    const oi = r.path[other.i], si = r.path[mine.i], ox = oi % MAP_W, oy = (oi / MAP_W) | 0, sx = si % MAP_W, sy = (si / MAP_W) | 0;
    if (dist(ox, oy, tx, ty) > 12 || dist(sx, sy, p.x, p.y) > 14 || dist(p.x, p.y, tx, ty) < 24) continue;
    const toSt = findPath(p.x, p.y, sx, sy, 1500); if (!toSt) continue;
    p.path = toSt; p.ride = null; p.train = { r: r.id, from: mine.i, to: other.i, on: false }; return;
  }
}
const railById = (id) => W.rails.find(r => r.id === id);

function nearestTile(cx, cy, r, test) {
  let best = null, bd = 1e9;
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const x = cx + dx, y = cy + dy; if (!inb(x, y)) continue;
    const d = Math.abs(dx) + Math.abs(dy); if (d >= bd || !test(x, y, idx(x, y))) continue; bd = d; best = [x, y];
  }
  return best;
}
const reserved = new Map();     // tile -> person id (ephemeral)
function tileFree(i, p) { const r = reserved.get(i); return r === undefined || r === p.id || !byId(r)?.alive; }

function actSleep(p, v) {
  const h = p.home >= 0 && bldById(p.home);
  if (h && setAct(p, 'sleep', h.x, h.y, 0)) return true;
  if (p.sleepFail === W.tick) { p.act = { type: 'sleep', tx: p.x, ty: p.y, work: 0, at: true, data: {}, t0: W.tick }; p.path = []; return true; }
  p.sleepFail = W.tick;
  const fire = W.blds.find(b => b.vil === v.id && b.type === 'fire');
  const c = fire || v; const s = nearestTile(c.x, c.y, 3, (x, y) => passable(x, y) && (x !== c.x || y !== c.y) && R() < .5) || [c.x, c.y];
  if (setAct(p, 'sleep', s[0], s[1], 0)) return true;
  p.act = { type: 'sleep', tx: p.x, ty: p.y, work: 0, at: true, data: {}, t0: W.tick }; p.path = []; return true;
}
function actEat(p, v) {
  if (p.inv.food >= 1) { p.act = { type: 'eat', tx: p.x, ty: p.y, work: 2, at: true, data: { src: 'inv' } }; p.path = []; return true; }
  if (v.stock.food >= 1 && !(v.famine && v.leader >= 0 && v.leader !== p.id && p.hunger >= 16 && ageOf(p) >= 14)) return setAct(p, 'eat', v.x, v.y, 2, { src: 'stock' });
  return actForage(p, v, true);
}
function actForage(p, v, eatNow = false) {
  const b = nearestTile(p.x, p.y, 16, (x, y, i) => W.berry[i] >= 1 && tileFree(i, p) && dist(x, y, v.x, v.y) < 22);
  if (b) { reserved.set(idx(b[0], b[1]), p.id); return setAct(p, 'forage', b[0], b[1], 6, { eatNow }); }
  const s = nearestTile(v.x, v.y, 14, (x, y, i) => W.fish[i] >= 1 && passable(x, y) && tileFree(i, p));
  if (s) { reserved.set(idx(s[0], s[1]), p.id); return setAct(p, 'fish', s[0], s[1], 9, { eatNow }); }
  return false;
}
function actDeliver(p, v) { return setAct(p, 'deliver', v.x, v.y, 1); }
function actChop(p, v) {
  const t = nearestTile(v.x, v.y, 18, (x, y, i) => woods(W.tile[i]) && W.wood[i] > 0 && tileFree(i, p));
  if (!t) return false; reserved.set(idx(t[0], t[1]), p.id);
  return setAct(p, 'chop', t[0], t[1], (has(v, 'metal') ? 4 : has(v, 'tools') ? 6 : 9) + (tabooOf(v, 'forest') ? 3 : 0));
}
function actQuarry(p, v) {
  const t = nearestTile(v.x, v.y, 20, (x, y, i) => W.tile[i] === T.HILL && tileFree(i, p));
  if (!t) return false; reserved.set(idx(t[0], t[1]), p.id);
  return setAct(p, 'quarry', t[0], t[1], 10);
}
function actBuild(p, v) {
  const job = v.queue.find(q => q.started || (v.stock.wood >= q.wood && v.stock.stone >= q.stone));
  if (!job) return false;
  if (!job.started) { v.stock.wood -= job.wood; v.stock.stone -= job.stone; job.started = true; }
  return setAct(p, 'build', job.x, job.y, 4, { q: job.qid });
}
function farmTask(v, p) {
  const s = seasonOf(day()); let best = null, bs = -1;
  for (let dy = -8; dy <= 8; dy++) for (let dx = -8; dx <= 8; dx++) {
    const x = v.x + dx, y = v.y + dy; if (!inb(x, y)) continue; const i = idx(x, y), f = W.farm[i];
    if (!f || f.vil !== v.id || !tileFree(i, p)) continue;
    const sc = f.st === 'ripe' ? 3 : (f.st === 'plowed' && s <= 1) ? 2 : (f.st === 'sown' && !f.tend) ? 1 : 0;
    if (sc > bs) { bs = sc; best = [x, y, f.st]; }
  }
  if (bs > 0) return best;
  const want = Math.ceil(members(v).length * .32);
  if (v.farmN == null || v.farmDay !== day()) { v.farmN = 0; for (const f of W.farm) if (f && f.vil === v.id) v.farmN++; v.farmDay = day(); }
  const count = v.farmN;
  if (count < want && s <= 1) {
    const sp = freeSpot(v, 2, 7, (x, y) => tabooOf(v, 'river') ? !nearWaterR(idx(x, y), 2) : (!nearWater(x, y) || R() < .5)); if (sp) return [sp[0], sp[1], 'new'];
  }
  return null;
}
function actFarm(p, v) {
  const t = farmTask(v, p); if (!t) return false;
  reserved.set(idx(t[0], t[1]), p.id);
  return setAct(p, 'farm', t[0], t[1], t[2] === 'ripe' ? 8 : 6, { kind: t[2] });
}
function actSocial(p, v) {
  let best = null, bs = -1e9;
  for (const q of members(v && v.id === p.vil ? v : vilOf(p) || { id: p.vil })) {   // only townsfolk can be met: no need to walk the whole register, the dead included
    if (!q.alive || q === p || q.vil !== p.vil || (q.act && q.act.type === 'sleep' && q.act.at)) continue;
    const d = dist(p.x, p.y, q.x, q.y); if (d > 26) continue;
    const s = aff(p, q) + R() * 30 - d * 1.5 + (q.partner === p.id ? 20 : 0); if (s > bs) { bs = s; best = q; }
  }
  if (!best) return setAct(p, 'idle', v.x + RI(-1, 1), v.y + RI(-1, 1), RI(4, 10));
  return setAct(p, 'social', best.x, best.y, 6, { with: best.id });
}
function actIdle(p, v) {
  const t = nearestTile(p.x, p.y, 3, (x, y) => passable(x, y) && R() < .25) || [p.x, p.y];
  return setAct(p, 'idle', t[0], t[1], RI(3, 9));
}
function actPlay(p, v) {
  const c = p.home >= 0 ? bldById(p.home) || v : v;
  const t = nearestTile(c.x, c.y, 4, (x, y) => passable(x, y) && R() < .2) || [c.x, c.y];
  return setAct(p, 'play', t[0], t[1], RI(4, 10), { kite: (seasonOf(day()) === 0 || seasonOf(day()) === 2) && R() < .25 && eraIdx(v) >= 1 ? 1 : 0 });
}
function actExplore(p, v) {
  if (R() < .35) {
    const poi = [...W.caves.filter(c => !c.found).map(c => [c.x, c.y]), ...W.ruins.filter(r => !r.found.includes(v.id) && r.vil !== v.id).map(r => [r.x, r.y])].filter(([x, y]) => dist(x, y, v.x, v.y) < 34);
    if (poi.length) { const [x, y] = pick(poi); if (setAct(p, 'explore', x, y, 4)) return true; }
  }
  for (let k = 0; k < 12; k++) {
    const a = R() * Math.PI * 2, r = RI(14, 30), x = Math.round(v.x + Math.cos(a) * r), y = Math.round(v.y + Math.sin(a) * r);
    if (passable(x, y) && W.tile[idx(x, y)] !== T.HILL) return setAct(p, 'explore', x, y, 4);
  }
  return false;
}
function actCare(p) {
  const sick = members(vilOf(p) || { id: -1 }).find(q => q.alive && q.sick > 0 && !q.cared && q.vil === p.vil && q !== p && (q.partner === p.id || p.kids.includes(q.id) || q.kids.includes(p.id) || aff(p, q) >= 40));
  if (!sick) return false;
  return setAct(p, 'care', sick.x, sick.y, 8, { who: sick.id });
}

const ACT_TEXT = {
  sleep: '잠을 자는 중', eat: '밥을 먹는 중', forage: '열매를 따는 중', fish: '물고기를 잡는 중', deliver: '모은 것을 나르는 중',
  chop: '나무를 베는 중', quarry: '돌을 캐는 중', build: '집을 짓는 중', farm: '밭일을 하는 중', social: '이야기하러 가는 중',
  work: '일터에서 일하는 중', idle: '쉬는 중', play: '뛰어노는 중', explore: '미지의 땅을 탐험하는 중', care: '아픈 이를 돌보는 중', walk: '걷는 중',
  hunt: '사냥감을 쫓는 중', trade: '이웃 마을로 물건을 나르는 중', steal: '곳간 쪽을 기웃거리는 중', mourn: '무덤가를 찾은 중', fest: '사람들과 함께 모인 중',
  gaze: '하늘을 멍하니 올려다보는 중', sitwater: '물가에 가만히 앉아 있는 중', wander: '괜히 마을을 서성이는 중', hum: '흥얼거리며 걷는 중', story: '아이들에게 옛이야기를 들려주는 중',
  plant: '어린 나무를 심는 중', mad: '혼잣말을 하며 서성이는 중', habit: '늘 하던 일을 하는 중', listen: '옛이야기를 듣는 중', pray: '하늘에 비는 중'
};
const FEST_TEXT = { harvest: '추수 잔치에서 춤추는 중', spring: '봄맞이 잔치에 모인 중', wedding: '혼례를 축하하는 중', funeral: '장례에 모인 중', rain: '비를 비는 제사에 모인 중' };

function choose(p) {
  const v = vilOf(p), age = ageOf(p), adult = age >= 14, elder = age >= 60, h = hour();
  const night = h >= 21 + p.chrono || h < 5.5 + p.chrono;
  const work = h >= 7 + p.chrono && h < 18;                       // Ultima-style daily schedule
  const evening = h >= 18 && h < 21;
  const o = [];
  const add = (s, f) => { if (s > 0) o.push([s * (.85 + R() * .3), f]); };
  const invTotal = p.inv.food + p.inv.wood + p.inv.stone;
  const fest = festFor(p, v);
  if (p.jail > day()) { const g = v && instsOf(v, 'guard')[0]; if (g && setAct(p, 'idle', g.x, g.y + 1, 24, { jail: 1 })) return; }   // locked up: the cell is the whole world
  if (p.hobby && v && ageOf(p) >= 10 && p.energy > 25 && p.hunger > 30 && (evening || (!work && h >= 9 && h < 18) || day() % 7 >= 5)) add(30 + p.traits.curious * 15, () => actHobby(p, v));
  if (p.sick > 0 && !p.cared && v && p.energy > 5) { const c = instsOf(v, 'clinic')[0]; if (c) add(130, () => setAct(p, 'hospital', c.x + RI(-1, 1), c.y + 1, 40, { b: c.id })); }
  const nightFear = tabooOf(v, 'night') && day() % DPS === DPS - 1;
  add((night ? 90 : 0) + (p.energy < 25 ? 70 : 0) + (p.energy < 8 ? 120 : 0) - p.energy * .3 + (nightFear && h >= 19 ? 60 : 0), () => actSleep(p, v));
  if (p.hunger < 55) add((60 - p.hunger) * 2 + (p.hunger < 20 ? 90 : 0) + (h >= 6 && h < 8 || h >= 12 && h < 13 || h >= 18 && h < 19.5 ? 25 : 0), () => actEat(p, v));
  if (invTotal >= 1) add(invTotal >= 3 ? 95 : 45, () => actDeliver(p, v));
  if (fest && p.energy > 12 && p.hunger > 15) add(fest.k === 'funeral' ? 110 : 96, () => setAct(p, 'fest', fest.x + RI(-2, 2), fest.y + RI(-2, 2), Math.max(4, Math.min(40, fest.t1 - W.tick)), { f: fest.id }) || setAct(p, 'fest', fest.x, fest.y, 6, { f: fest.id }));
  // habits: the small rituals that make a person who they are
  const hb = p.habit && HABITS[p.habit.k];
  if (hb && p.habitDay !== day() && h >= hb.h[0] && h < hb.h[1] && !(p.habit.k === 'stars' && nightFear) && p.energy > 18 && p.hunger > 20) add(p.habit.k === 'stars' ? 108 : 72, () => setAct(p, 'habit', p.habit.x, p.habit.y, RI(5, 9)));
  // grief
  if (p.grief > 0 && p.mournDay !== day() && h >= 16 && h < 19.5) { const g = W.blds.find(b => b.type === 'grave' && b.who === p.griefFor); if (g) add(78, () => setAct(p, 'mourn', g.x + pick([-1, 1, 0]), g.y + 1, RI(6, 10), { g: g.id })); }
  if (adult && !night) {
    const pc = perCap(v), foodNeed = clamp(1 - pc / 6, -.6, 1), w = (work ? 18 : -10) + p.traits.diligent * 14 - (elder ? 20 : 0) - (p.preg ? 15 : 0) - (p.grief > 0 ? 14 : 0) + (p.labor > 0 ? 25 : 0);
    const job = p.job, winterSoon = seasonOf(day()) === 2 ? 15 : 0;
    add(w + 10 + foodNeed * 60 + winterSoon + (job === 'gather' ? 20 : 0) + (p.prudent ? 10 : 0) - (v.eth.sea < 0 ? 8 : 0), () => actForage(p, v));
    if (has(v, 'farming')) add(w + 12 + foodNeed * 30 + (job === 'farm' ? 30 : 0), () => actFarm(p, v));
    const woodNeed = clamp((v.queue.reduce((s, q) => s + (q.started ? 0 : q.wood), 0) + 10 - v.stock.wood) / 12, -.5, 1);
    add(w - 5 + woodNeed * 55 + (job === 'chop' ? 20 : 0) - (tabooOf(v, 'forest') ? 15 : 0), () => actChop(p, v));
    if (v.queue.some(q => !q.started && q.stone > v.stock.stone)) add(w + 20 + (job === 'chop' ? 10 : 0), () => actQuarry(p, v));
    if (v.queue.length) add(w + 30 + (job === 'build' ? 40 : 0), () => actBuild(p, v));
    if (job === 'explore' && (!p.lastExplore || day() - p.lastExplore > 3)) add(w + 50 + p.traits.curious * 30, () => actExplore(p, v));
    if (job === 'hunt' || p.traits.brave > .6) add(w + foodNeed * 40 + (job === 'hunt' ? 45 : 0) + p.traits.brave * 10 - 4, () => actHunt(p, v));
    if (job === 'trade') add(w + 55, () => actTrade(p, v));
    if (WORKPLACE[job] && work) add(w + 62, () => actWork(p, v));
    if (p.traits.kind > .45) add(30 + p.traits.kind * 40, () => actCare(p));
    // hunger tempts the hard-hearted
    if (v.famine && p.hunger < 22 && p.hunger >= 16 && p.inv.food < 1 && v.stock.food >= 2 && p.traits.kind < .4 && v.leader !== p.id) add(70 + (26 - p.hunger) * 2 + (1 - p.traits.kind) * 20, () => setAct(p, 'steal', v.x, v.y, 2));
    if (W.active.drought && p.traits.faithful > .7 && v.faith >= 0 && R() < .3) add(35, () => setAct(p, 'pray', v.x + RI(-2, 2), v.y + RI(-2, 2), RI(4, 8)));
    if (elder && evening && has(v, 'fire') && members(v).some(c => ageOf(c) < 14)) add(48 + p.traits.social * 20, () => { const [x, y] = fireSpot(v); return setAct(p, 'story', x + RI(-1, 1), y + 1, RI(8, 14)); });
  }
  if (!adult && !night && age >= 6 && work && h < 15 && day() % 7 < 5) add(75, () => actSchool(p, v));   // school days
  if (adult && !night && (evening || !work) && p.energy > 25) add(28 + (65 - p.social) * .6 + (evening ? 20 : 0), () => actLeisure(p, v, evening));
  if (!adult && !night) add(40, () => actPlay(p, v));
  if (!adult && !night && evening && has(v, 'fire') && members(v).some(e => ageOf(e) >= 60 && e.act?.type === 'story')) add(70, () => { const [x, y] = fireSpot(v); return setAct(p, 'listen', x + RI(-2, 2), y + 2, 8); });
  add((65 - p.social) * 1.1 + (evening ? 35 : 0) + p.traits.social * 15 - (work && adult ? 12 : 0) - (p.grief > 0 ? 15 : 0), () => actSocial(p, v));
  // the small, purposeless moments
  if (!night) add(12 + (1 - p.traits.diligent) * 14 + (work ? 0 : 10) + (p.traits.curious > .6 ? 6 : 0) + (p.grief > 0 ? 10 : 0), () => actDrift(p, v));
  if (p.rare === 'mad' && age >= 16) add(30, () => setAct(p, 'mad', p.x + RI(-5, 5), p.y + RI(-5, 5), RI(6, 14)) || false);
  add(18, () => actIdle(p, v));
  o.sort((a, b) => b[0] - a[0]);
  for (const [, f] of o) { if (f()) return; }
  p.act = { type: 'idle', tx: p.x, ty: p.y, work: 6, at: true, data: {} }; p.path = [];
}
// later-age work: go to the factory, station, office tower or spire and put in hours
const WORKPLACE = { sailor: ['inst:port'], groom: ['inst:stable'], soldier: ['inst:barracks'], priest: ['temple', 'shrine'], merchant: ['inst:market', 'inst:mart'], host: ['inst:inn', 'inst:pub'], clerk: ['inst:hall'], guard: ['inst:guard'], firefighter: ['inst:fire'], miller: ['inst:mill'], banker: ['inst:bank'], reporter: ['inst:press'], librarian: ['inst:library'], actor: ['inst:theater'], gardener: ['inst:park'], researcher: ['inst:lab'],
  shepherd: ['house', 'hut'], healer: ['inst:clinic', 'shrine', 'house', 'hut'], teacher: ['inst:school', 'temple', 'house', 'hut'], smith: ['inst:smithy', 'house', 'hut'], factory: ['factory'], rail: ['station'], office: ['tower2', 'station', 'house'], engineer: ['spire', 'tower2', 'factory'] };
// sent to work by a word from above: a workplace if the trade has one, else the trade's own task (field, woods, hunt...)
function goWork(p, v) {
  if (WORKPLACE[p.job]) return actWork(p, v);
  p.hunger = Math.max(p.hunger, 70); p.energy = Math.max(p.energy, 70); p.social = Math.max(p.social || 0, 70);   // nothing else pressing
  choose(p); return !!p.act;
}
// the first building of a kind in a town, remembered for the day (the whole building list is long in a big world)
const VB = { day: -1, n: -1, map: new Map() };
function vilBldOf(v, t) {
  if (VB.day !== day() || VB.n !== W.blds.length) { VB.day = day(); VB.n = W.blds.length; VB.map.clear(); }
  const k = v.id * 64 + (BT_IDX[t] ?? (BT_IDX[t] = Object.keys(BT_IDX).length)); let b = VB.map.get(k);
  if (b === undefined || (b && (b.vil !== v.id || b.type !== t || bldById(b.id) !== b))) { b = W.blds.find(x => x.vil === v.id && x.type === t) || null; VB.map.set(k, b); }
  return b;
}
const BT_IDX = {};
function actWork(p, v) {
  let b = p.work != null ? bldById(p.work) : null; if (b && b.vil !== v.id) b = null;
  if (!b)   for (const t of WORKPLACE[p.job]) { b = t.startsWith('inst:') ? vilInsts(v).find(x => x.kind === t.slice(5)) : vilBldOf(v, t); if (b) break; }
  if (!b) return false;
  return setAct(p, 'work', b.x, b.y, RI(14, 24), { b: b.id });
}
function actDrift(p, v) {
  const r = R();
  if (r < .3) { const w = nearestTile(p.x, p.y, 8, (x, y) => passable(x, y) && nearWater(x, y) && R() < .4); if (w) return setAct(p, 'sitwater', w[0], w[1], RI(6, 12)); }
  if (r < .55) { p.act = { type: 'gaze', tx: p.x, ty: p.y, work: RI(4, 9), at: true, data: {}, t0: W.tick }; p.path = []; return true; }
  if (r < .8) { const t = nearestTile(v.x, v.y, 5, (x, y) => passable(x, y) && R() < .15) || [v.x, v.y]; return setAct(p, 'wander', t[0], t[1], RI(2, 5)); }
  const t = nearestTile(p.x, p.y, 4, (x, y) => passable(x, y) && R() < .2) || [p.x, p.y]; if (R() < .4) emote(p, '♪', 24); return setAct(p, 'hum', t[0], t[1], RI(2, 5));
}

function finishAct(p) {
  const a = p.act, v = vilOf(p); if (!a) return;
  if (a.data && a.data.order && !a.data.told) {   // the god sent them: say when they get there (or give up)
    a.data.told = 1; const there = dist(p.x, p.y, a.tx, a.ty) <= 2;
    addEvent('life', there ? `${이가(p.name)} 알 수 없는 이끌림을 따라 ${placeName(a.tx, a.ty)}에 닿았다.` : `${이가(p.name)} 이끌림을 따라가다 길을 잃고 돌아섰다.`, { imp: 1, who: [p.id], v: p.vil, x: p.x, y: p.y });
  }
  const i = idx(a.tx, a.ty);
  if (reserved.get(i) === p.id) reserved.delete(i);
  if (p.dl) p.dl[a.type] = (p.dl[a.type] || 0) + 1;
  switch (a.type) {
    case 'hobby': {
      p.social = Math.min(100, (p.social || 0) + 12); p.energy = Math.max(0, p.energy - 3);
      if (p.hobby === 'fish' && R() < .35) { p.inv.food += 1; if (R() < .02) { remember(p, '팔뚝만 한 물고기를 낚았다', 2); emote(p, '!', 40); } }
      if (p.hobby === 'paint' && R() < .01) { remember(p, '마음에 드는 그림을 한 점 완성했다', 2); life(p, '그림 한 점을 완성함'); }
      if (p.hobby === 'music' && R() < .2) emote(p, '♪', 30);
      if (p.hobby === 'read') p.skill.lore = Math.min(2, (p.skill.lore || 0) + .002);
      const mate = members(v).find(q => q !== p && q.hobby === p.hobby && q.act && q.act.type === 'hobby' && dist(q.x, q.y, p.x, p.y) <= 4); if (mate) { addAff(p, mate, 3); addAff(mate, p, 3); }
      break;
    }
    case 'douse': break;
    case 'envoy': { const o = W.vils.find(x => x.id === a.data.to); if (o && o.alive) { addEvent('pact', `${v ? v.name + '의 ' : ''}사절 ${이가(p.name)} ${o.name}에 닿아 조약문을 건넸다. ${o.leader >= 0 && byId(o.leader) ? `${leaderTitle(o)} ${이가(byId(o.leader).name)} 직접 맞았다.` : ''}`, { imp: 1, who: [p.id, o.leader].filter(x => x >= 0), v: o.id, x: o.x, y: o.y }); o.base[p.vil] = (o.base[p.vil] || 0) + 5; } break; }   // the fire itself decides when it is out
    case 'chase': { const t = byId(a.data.who); if (t && t.alive && dist(t.x, t.y, p.x, p.y) <= 3) { emote(p, '!', 30); addEvent('theft', `${jobName(p)} ${이가(p.name)} 도둑 ${을를(t.name)} 붙잡아 끌고 갔다.`, { imp: 1, who: [p.id, t.id], v: p.vil, x: p.x, y: p.y }); } break; }
    case 'hospital': {
      if (!p.cared) { const b = bldById(a.data.b); life(p, `${b ? instName(b, v) : '의원'}에서 치료를 받음`); }
      p.cared = true; p.sick = Math.floor(p.sick * .5); p.health = Math.min(100, p.health + 8);
      const doc = members(v).find(q => q.job === 'healer'); if (doc) addAff(p, doc, 4);
      break;
    }
    case 'eat': {
      if (a.data.src === 'stock') { if (v.stock.food < 1) break; v.stock.food -= 1; } else if (a.data.src === 'inv') p.inv.food -= 1;
      const before = p.hunger; p.hunger = clamp(p.hunger + (has(v, 'fire') ? 45 : 36), 0, 100);
      if (before < 12) remember(p, '굶주리다 겨우 먹을 것을 얻었다', 2);
      break;
    }
    case 'forage': {
      const got = Math.min(W.berry[i], 1 + (has(v, 'tools') && R() < .5 ? 1 : 0));
      if (got > 0) { W.berry[i] -= got; ephemeral.dirty.push(i); p.skill.gather = Math.min(1, p.skill.gather + .01); }
      p.inv.food += got;
      if (a.data.eatNow && p.inv.food >= 1) { p.act = { type: 'eat', tx: p.x, ty: p.y, work: 2, at: true, data: { src: 'inv' } }; p.path = []; return; }
      break;
    }
    case 'fish': {
      if (W.weather === '폭풍' && R() < .025) { p.health = 0; die(p, '익사'); v.eth.sea--; const e = W.events[W.events.length - 1]; namePlace(p.x, p.y, 'drown', { n: p.name }, e); return; }
      const got = W.fish[i] >= 1 && R() < (.45 + p.skill.gather * .25 + (has(v, 'tools') ? .2 : 0)) * (seasonOf(day()) === 3 ? .6 : 1) ? 1 : 0;
      W.fish[i] -= got;
      p.inv.food += got; p.skill.gather = Math.min(1, p.skill.gather + .006);
      if (a.data.eatNow && p.inv.food >= 1) { p.act = { type: 'eat', tx: p.x, ty: p.y, work: 2, at: true, data: { src: 'inv' } }; p.path = []; return; }
      break;
    }
    case 'deliver':
      v.stock.food += p.inv.food; v.stock.wood += p.inv.wood; v.stock.stone += p.inv.stone; v.gathered += p.inv.food; v.woodTotal += p.inv.wood;
      p.inv.food = p.inv.wood = p.inv.stone = 0; break;
    case 'chop':
      if (woods(W.tile[i]) && W.wood[i] > 0) {
        W.wood[i]--; p.inv.wood += 1 + (R() < p.skill.chop ? 1 : 0); p.skill.chop = Math.min(1, p.skill.chop + .01);
        if (W.wood[i] <= 0) { setTile(i, T.GRASS); W.stump[i] = RI(30, 50); }
      }
      break;
    case 'quarry': p.inv.stone += 1; break;
    case 'build': {
      const q = v.queue.find(j => j.qid === a.data.q); if (!q) break;
      q.prog += 4 * (1 + p.skill.build) * (has(v, 'tools') ? 1.4 : 1); p.skill.build = Math.min(1, p.skill.build + .01);
      if (q.prog >= q.need) completeBuild(v, q, p); else { p.act = null; setAct(p, 'build', q.x, q.y, 4, { q: q.qid }); return; }
      break;
    }
    case 'farm': {
      let f = W.farm[i]; const k = a.data.kind;
      if (k === 'new' && !f && W.bld[i] < 0 && farmable(W.tile[i]) && !W.road[i] && !W.railT[i]) { W.farm[i] = { vil: v.id, st: 'plowed', g: 0, tend: false }; v.farmN = (v.farmN || 0) + 1; W.bush[i] = 0; ephemeral.dirty.push(i); }
      else if (f && f.st === 'plowed' && seasonOf(day()) <= 1) { f.st = 'sown'; f.g = 0; ephemeral.dirty.push(i); }
      else if (f && f.st === 'sown') { f.tend = true; }
      else if (f && f.st === 'ripe') {
        const y = Math.round((2 + p.skill.farm * 2.5) * (1 + eraIdx(v) * .3) * (fields().volcano[i] <= 10 ? 1.35 : 1) * (W.active.bounty ? 1.5 : 1) * (W.active.drought ? .6 : 1));
        p.inv.food += y; f.st = 'plowed'; f.g = 0; ephemeral.dirty.push(i);
      }
      p.skill.farm = Math.min(1, p.skill.farm + .012);
      break;
    }
    case 'social': {
      const q = byId(a.data.with); if (q && q.alive && dist(p.x, p.y, q.x, q.y) <= 2) interact(p, q);
      break;
    }
    case 'care': {
      const q = byId(a.data.who);
      if (q && q.alive && q.sick > 0) { q.cared = true; q.health = Math.min(100, q.health + 6); addAff(q, p, 10); remember(q, `${이가(p.name)} 아픈 나를 돌봐 주었다`, 2, p.id); emote(q, '♥'); }
      break;
    }
    case 'hunt': {
      const an = W.animals.find(x => x.id === a.data.aid && !x.dead);
      if (an && dist(p.x, p.y, an.x, an.y) <= 2) {
        const ch = .3 + p.traits.brave * .15 + (p.skill.hunt || 0) * .35 + (has(v, 'tools') ? .1 : 0) + (has(v, 'metal') ? .12 : 0) - (an.k === 'wolf' ? .25 : 0);
        p.skill.hunt = Math.min(1, (p.skill.hunt || 0) + .02);
        if (R() < ch) {
          an.dead = true; W.animals = W.animals.filter(x => x !== an); p.inv.food += ANIMAL[an.k].food; W.hunted = W.hunted || {}; W.hunted[an.k] = (W.hunted[an.k] || 0) + 1;
          if (an.k === 'deer' && !v.firstHunt) { v.firstHunt = true; addEvent('hunt', `${v.name}의 ${이가(p.name)} 처음으로 사슴을 잡아 어깨에 메고 돌아왔다.`, { imp: 2, who: [p.id], v: v.id, x: p.x, y: p.y }); life(p, '마을에서 처음으로 사슴을 사냥함'); }
          if (an.k === 'wolf') { giveNick(p, '늑대잡이'); dreamCheck(p, 'hunt'); life(p, '늑대를 사냥함'); }
          emote(p, '!', 24);
        } else if (an.k === 'wolf' && R() < .4) wolfAttack(an, p);
      }
      break;
    }
    case 'work': {
      // wages buy food from far away; factories also turn out building materials
      const ei = eraIdx(v), pay = { factory: 1.2, rail: 1.4, office: 1.8, engineer: 2.4, healer: .6, teacher: .6, smith: .8, shepherd: .9, merchant: 1.1, miller: 1.4, banker: 1.3, host: .9, clerk: .8, guard: .6, firefighter: .6, reporter: .7, librarian: .5, actor: .7, gardener: .5, researcher: 1.5 }[p.job] || 1;
      p.coin = (p.coin || 0) + pay * (1 + ei * .3) * ((v.policy || {}).focus === 'jobs' ? 1.15 : 1) * (p.work != null && ownerOf(bldById(p.work)) === p ? 1.8 : 1);   // the owner keeps more of the takings
      v.stock.food += pay * (1 + ei * .2) * (v.strike > day() && (p.job === 'factory' || p.job === 'rail') ? 0 : 1);   // a strike stops the lines
      if (p.job === 'healer') { const s = members(v).find(q => q.sick > 0); if (s) { s.sick = Math.max(0, s.sick - 25); if (s.sick === 0 && R() < .3) { remember(s, `${이가(p.name)} 약을 달여 주어 나았다`, 2, p.id); addAff(s, p, 6); } } }
      if (p.job === 'teacher') { for (const c of members(v)) if (ageOf(c) < 14 && ageOf(c) >= 6) { const k = pick(['build', 'farm', 'gather']); c.skill[k] = Math.min(1, (c.skill[k] || 0) + .01); if (R() < .01) remember(c, `${p.name} 선생님에게 글자를 배웠다`, 1, p.id); } }
      if (p.job === 'smith') { v.stock.stone = Math.max(0, v.stock.stone - .3); for (const q of members(v)) if (q.job === 'hunt' || q.job === 'farm') q.skill[q.job] = Math.min(1, (q.skill[q.job] || 0) + .002); }
      if (p.job === 'factory') { v.stock.wood += 1; v.stock.stone += .6; }
      jobEffect(p, v, ei);
      if (p.work != null && R() < .3) { const c = members(v).find(q => q !== p && q.work === p.work && q.act && q.act.type === 'work'); if (c) { addAff(p, c, 2); addAff(c, p, 2); } }
      p.skill.build = Math.min(1, p.skill.build + .004);
      if (R() < .02) remember(p, { factory: '하루 종일 기계 소리를 들었다', rail: '기차가 제시간에 떠났다', office: '서류 더미에 파묻혀 하루를 보냈다', engineer: '새 기계가 처음으로 움직였다' }[p.job] || '하루 일을 마쳤다', 1);
      break;
    }
    case 'trade': {
      const o = W.vils.find(x => x.id === a.data.to);
      doTrade(p, v, o, a.data.goods);
      p.act = null; p.path = null; actDeliver(p, v); return;
    }
    case 'leisure': {
      p.social = Math.min(100, p.social + 25); p.energy = Math.max(0, p.energy - 2);
      { const spend = Math.min(p.coin || 0, a.data.kind === 'park' ? 0 : a.data.kind === 'theater' || a.data.kind === 'inn' ? 3 : 1.5); p.coin = (p.coin || 0) - spend; const b = bldById(a.data.b), o = ownerOf(b); if (o && o !== p) o.coin = (o.coin || 0) + spend * .6; }
      if (a.data.kind === 'market' || a.data.kind === 'mart') { if (v.stock.food >= 1) { v.stock.food -= .5; p.hunger = Math.min(100, p.hunger + 12); } }
      if (a.data.kind === 'theater' && R() < .08) remember(p, `${instName(bldById(a.data.b) || { kind: 'theater', vil: v.id }, v)}에서 본 공연이 마음에 남았다`, 1);
      if (a.data.kind === 'library') { const k = pick(['build', 'farm', 'gather']); p.skill[k] = Math.min(1, (p.skill[k] || 0) + .004); }
      break;
    }
    case 'school': {
      const t = members(v).some(q => q.job === 'teacher'), k = pick(['build', 'farm', 'gather']);
      p.skill[k] = Math.min(1, (p.skill[k] || 0) + (t ? .006 : .002)); p.social = Math.min(100, p.social + 8);
      if (!p.schooled) { p.schooled = day(); life(p, `${instName(bldById(a.data.b) || { kind: 'school', vil: v.id }, v)}에 다니기 시작함`); }
      p.school = (p.school || 0) + 1;
      { const tch = members(v).find(q => q.job === 'teacher'); if (tch && !p.teacher) { p.teacher = tch.id; addAff(p, tch, 6); } }
      if (!p.grad && p.school >= 40 && ageOf(p) >= 12.5) { p.grad = day(); p.skill.lore = (p.skill.lore || 0) + .3; life(p, `${instName(bldById(a.data.b) || { kind: 'school', vil: v.id }, v)}을 마침`.replace(/(\S+)을 마침$/, (m, w) => `${을를(w)} 마침`)); }
      break;
    }
    case 'steal': {
      if (v.stock.food < 1) break;
      if (v.guarded && day() - v.guarded < 3 && R() < .5) { remember(p, '경비가 지켜보고 있어 손을 거두었다', 1); break; }
      const take = Math.min(Math.floor(v.stock.food), RI(2, 4)); v.stock.food -= take; p.inv.food += take; p.thefts++;
      const wit = members(v).filter(q => q !== p && dist(q.x, q.y, p.x, p.y) <= 4 && !(q.act && q.act.type === 'sleep'));
      const caught = R() < clamp(.12 + wit.length * .22, 0, .9);
      remember(p, '곳간에서 곡식을 몰래 가져왔다', 3);
      if (caught) {
        const e = addEvent('theft', `${이가(p.name)} 굶주림을 못 이기고 곳간의 곡식을 훔치다 들켰다.`, { imp: 2, who: [p.id, ...wit.slice(0, 1).map(q => q.id)], v: v.id, causes: [v.famine], x: p.x, y: p.y });
        makeRumor('theft', p, null, true); for (const q of wit) addAff(q, p, -15); arrest(p, v);
        later({ d: day() + 1, k: 'trial', p: p.id, v: v.id, ev: e.id });
      } else if (R() < .4) {
        const sus = members(v).filter(q => q !== p && ageOf(q) >= 14).sort((x, y) => members(v).reduce((s, z) => s + aff(z, x), 0) - members(v).reduce((s, z) => s + aff(z, y), 0))[0];
        if (sus) {
          const e = addEvent('misjudge', `곳간의 곡식이 사라졌다. 사람들은 ${을를(sus.name)} 의심했다. — 사실 가져간 것은 ${p.name}였다.`.replace(`${p.name}였다`, p.name + josa(p.name, '이었다', '였다')), { imp: 2, who: [sus.id, p.id], v: v.id, causes: [v.famine], x: v.x, y: v.y });
          const r = makeRumor('theft', sus, null, false, 1);
          for (const q of members(v)) if (q !== sus && R() < .5) { addAff(q, sus, -8); q.heard.push(r.id); }
          remember(sus, '억울하게 도둑으로 몰렸다', 3); remember(p, `나 대신 ${이가(sus.name)} 의심받고 있다`, 3, sus.id); p.guilt = sus.id;
          if (p.traits.kind > .2 && R() < .45) later({ d: day() + RI(3, 20), k: 'confess', p: p.id, s: sus.id, v: v.id, ev: e.id });
        }
      }
      break;
    }
    case 'fest': {
      const f = v.fest; if (f && f.id === a.data.f && !f.who.includes(p.id)) f.who.push(p.id);
      break;
    }
    case 'mourn': p.mournDay = day(); emote(p, 'tear', 50); if (R() < .3) remember(p, `${byId(p.griefFor)?.name || '그'}의 무덤에 다녀왔다`, 1, p.griefFor); break;
    case 'habit': p.habitDay = day(); if (p.habit) p.habit.n++; p.social = Math.min(100, p.social + 6); if ((p.habit?.k === 'dusk' || p.habit?.k === 'stars') && R() < .3) emote(p, '♪', 20); break;
    case 'story': {
      const kids = members(v).filter(c => ageOf(c) < 14 && dist(c.x, c.y, p.x, p.y) <= 4);
      const legend = W.events.filter(e => e.imp === 3 && day() - e.d > DPY * 5).sort(() => R() - .5)[0];
      for (const c of kids) { addAff(c, p, 6); if (legend && R() < .5) remember(c, `할머니 할아버지가 옛이야기를 들려주었다: ${legend.text.slice(0, 30)}…`, 2, p.id); }
      break;
    }
    case 'pray': if (R() < .3) emote(p, '…', 30); break;
    case 'play': if (!p.planted && R() < .0004 && grassy(W.tile[idx(p.x, p.y)]) && W.bld[idx(p.x, p.y)] < 0 && !W.farm[idx(p.x, p.y)] && dist(p.x, p.y, v.x, v.y) > 3) { later({ d: day() + DPY * RI(3, 5), k: 'sapling', i: idx(p.x, p.y), p: p.id }); life(p, '어린 나무 한 그루를 심음'); p.planted = true; remember(p, '들판에 어린 나무를 심었다', 2); W.saplings = W.saplings || []; W.saplings.push({ i: idx(p.x, p.y), p: p.id, d: day() }); } break;
    case 'explore': {
      p.lastExplore = day();
      const home = W.vils.find(o => o.id === (vilOf(p)?.parent ?? -1)) || v;
      if (dist(a.tx, a.ty, home.x, home.y) > 26) dreamCheck(p, 'far');
      if (exploreFind(p, v, a.tx, a.ty)) break;
      const sc = siteScore(a.tx, a.ty);
      const far = W.vils.every(o => !o.alive || dist(o.x, o.y, a.tx, a.ty) > 12);
      if (sc > 70 && far && !W.sites.some(s => dist(s.x, s.y, a.tx, a.ty) < 8)) {
        const s = { id: ++W.sid, x: a.tx, y: a.ty, score: Math.round(sc), by: p.id, d: day(), taken: false };
        W.sites.push(s); p.news.push(s.id);
        const dw = dirWord(a.tx - v.x, a.ty - v.y), again = p.lastFind != null && day() - p.lastFind < DPS;
        p.lastFind = day();
        addEvent('discover', again ? `탐험가 ${이가(p.name)} ${dw}쪽에서도 살기 좋은 땅을 한 곳 더 찾았다.` : `탐험가 ${이가(p.name)} ${dw}쪽에서 살기 좋은 땅을 발견했다.`, { imp: again ? 1 : 2, who: [p.id], v: v.id, x: a.tx, y: a.ty });
        life(p, `${dw}쪽에서 살기 좋은 새 땅을 발견함`); remember(p, `${dw}쪽에 살기 좋은 땅이 있다`, 3); emote(p, '!');
      }
      break;
    }
  }
  p.act = null; p.path = null;
}
function siteScore(x, y) {
  let s = 0;
  for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
    const nx = x + dx, ny = y + dy; if (!inb(nx, ny)) continue; const i = idx(nx, ny), t = W.tile[i];
    s += t === T.MEADOW ? 1.2 : t === T.GRASS ? 1 : t === T.FOREST ? .9 : t === T.JUNGLE ? .6 : t === T.WATER ? .5 : t === T.SAND || t === T.SNOW ? .3 : t === T.SWAMP ? .2 : 0; if (W.bush[i]) s += 2;
  }
  return s;
}
function completeBuild(v, q, p) {
  v.queue = v.queue.filter(j => j !== q);
  if (q.type === 'upgrade') {
    const b = bldById(q.target); if (b) { b.type = 'house'; ephemeral.dirty.push(idx(b.x, b.y)); }
    if (b) for (const m of W.people) if (m.alive && m.home === b.id) dreamCheck(m, 'house');
    addEvent('build', `${v.name}에 나무로 지은 첫 집이 섰다.`, { imp: W.blds.filter(x => x.type === 'house' && x.vil === v.id).length === 1 ? 2 : 1, who: [p.id], v: v.id, x: q.x, y: q.y });
    return;
  }
  const b = placeBuilding(q.type, q.x, q.y, v);
  if (q.type === 'inst') {
    b.kind = q.kind; const name = instName(b, v);
    addEvent('build', `${v.name}에 ${name}${josa(name, '이', '가')} 문을 열었다.`, { imp: ['hall', 'guard', 'fire', 'bank', 'press', 'theater', 'lab'].includes(q.kind) ? 2 : 1, who: [p.id], v: v.id, x: q.x, y: q.y });
    assignJobs(v); return;
  }
  if (q.type === 'hut' || q.type === 'house') {
    const fam = q.family.map(byId).filter(x => x && x.alive);
    for (const m of fam) { m.home = b.id; if (q.type === 'house') dreamCheck(m, 'house'); if (m.id === q.family[0]) life(m, `${v.name}에 우리 가족의 ${q.type === 'hut' ? '움막' : '집'}을 지음`); }
    addEvent('build', `${v.name}에 ${fam[0] ? fam[0].name + ' 가족의 ' : ''}${q.type === 'hut' ? '움막' : '집'}이 지어졌다.`, { imp: 1, who: [p.id], v: v.id, x: q.x, y: q.y });
  } else if (q.type === 'fire') addEvent('build', `${v.name} 한가운데 모닥불이 지펴졌다. 밤에도 마을이 밝다.`, { imp: 2, who: [p.id], v: v.id, x: q.x, y: q.y });
  else if (q.type === 'granary') addEvent('build', `${v.name}에 곡물 창고가 세워졌다.`, { imp: 2, who: [p.id], v: v.id, x: q.x, y: q.y });
  else if (q.type === 'shrine') { const m = W.myths.find(x => x.id === v.faith); addEvent('build', `${v.name}에 ${m ? `'${m.name}'${josa(m.name, '을', '를')} 모시는 ` : ''}작은 사당이 세워졌다.`, { imp: 2, who: [p.id], v: v.id, x: q.x, y: q.y }); }
  else if (LANDMARK_NAMES[q.type]) addEvent('build', `${v.name}에 ${LANDMARK_NAMES[q.type]}${josa(LANDMARK_NAMES[q.type], '이', '가')} 우뚝 섰다.`, { imp: 2, who: [p.id], v: v.id, x: q.x, y: q.y });
}


// ---------- what each trade actually does, in words for the window and in effects on the town ----------
const JOB_ACTS = {
  sailor: [[0, ['노를 손질하는 중', '그물을 깁는 중', '돛을 꿰매는 중', '짐을 배에 싣는 중']], [3, ['화물을 부리는 중', '증기 기관을 살피는 중', '갑판을 닦는 중']], [4, ['컨테이너를 내리는 중', '항로를 확인하는 중']]],
  groom: [[0, ['말에게 여물을 주는 중', '말발굽을 손질하는 중', '마차 바퀴를 고치는 중', '말을 빗질하는 중']]],
  soldier: [[0, ['창을 가는 중', '보초를 서는 중', '대열을 맞추는 중']], [3, ['총을 닦는 중', '행군 훈련을 하는 중', '보초를 서는 중']], [4, ['사격 훈련을 하는 중', '막사를 청소하는 중', '경계 근무를 서는 중']], [5, ['드론 편대를 점검하는 중', '방어막을 시험하는 중']]],
  priest: [[0, ['제단에 제물을 올리는 중', '신의 뜻을 점치는 중', '아픈 이를 위해 비는 중']], [3, ['설교를 준비하는 중', '신자의 고민을 들어 주는 중', '종을 치는 중']], [5, ['명상 모임을 이끄는 중']]],
  merchant: [[0, ['좌판에 물건을 늘어놓는 중', '손님과 값을 흥정하는 중', '창고에서 짐을 나르는 중', '장부에 오늘 판 것을 적는 중']], [4, ['계산대에서 손님을 맞는 중', '진열대에 물건을 채우는 중', '유통기한을 확인하는 중']]],
  teacher: [[0, ['아이들에게 글자를 가르치는 중', '천자문을 외우게 하는 중', '붓글씨를 고쳐 주는 중']], [3, ['칠판에 산수 문제를 적는 중', '아이들 숙제를 고치는 중', '교과서를 읽어 주는 중']], [5, ['아이들과 별자리 지도를 함께 보는 중']]],
  healer: [[0, ['약초를 달이는 중', '아픈 이의 맥을 짚는 중', '상처에 붕대를 감는 중']], [3, ['환자를 진찰하는 중', '처방전을 쓰는 중', '수술을 준비하는 중', '예방 주사를 놓는 중']]],
  smith: [[0, ['쇠를 달궈 두드리는 중', '낫과 괭이를 고치는 중', '말굽을 박는 중']], [3, ['기계 부품을 깎는 중', '보일러를 손보는 중']], [4, ['자동차를 고치는 중', '부품을 갈아 끼우는 중']]],
  miller: [[0, ['곡식을 빻는 중', '물레방아를 손보는 중', '밀가루 포대를 나르는 중']]],
  host: [[0, ['나그네에게 국밥을 내주는 중', '방을 치우는 중', '술동이를 나르는 중']], [4, ['커피를 내리는 중', '손님 주문을 받는 중', '객실을 정리하는 중']]],
  clerk: [[0, ['세금을 거두는 중', '토지 문서를 정리하는 중', '영주의 명을 알리는 중']], [3, ['민원 서류를 처리하는 중', '예산안을 검토하는 중', '회의록을 쓰는 중', '출생 신고를 받는 중']]],
  guard: [[0, ['성문을 지키는 중', '마을을 순찰하는 중', '수상한 나그네를 살피는 중']], [3, ['동네를 순찰하는 중', '교통을 정리하는 중', '다툼을 말리는 중', '분실물을 찾아 주는 중']]],
  firefighter: [[0, ['소방 펌프를 점검하는 중', '화재 훈련을 하는 중', '물탱크를 채우는 중', '사다리차를 닦는 중']]],
  banker: [[0, ['예금 장부를 맞추는 중', '대출 상담을 하는 중', '금고를 점검하는 중']]],
  reporter: [[0, ['기사를 쓰는 중', '사람들을 인터뷰하는 중', '신문을 찍어 내는 중']], [4, ['방송 원고를 쓰는 중', '현장 중계를 하는 중']]],
  librarian: [[0, ['책을 정리하는 중', '낡은 책을 고치는 중', '아이들에게 책을 골라 주는 중']]],
  actor: [[0, ['대사를 외우는 중', '무대에서 연극을 하는 중', '노래를 연습하는 중']]],
  gardener: [[0, ['꽃밭에 물을 주는 중', '나무를 다듬는 중', '벤치를 고치는 중']]],
  researcher: [[0, ['실험 결과를 기록하는 중', '새 장치를 시험하는 중', '동료와 이론을 토론하는 중']]],
  factory: [[0, ['기계를 돌리는 중', '물건을 포장하는 중', '용광로에 석탄을 넣는 중']]], rail: [[0, ['기관차에 석탄을 넣는 중', '철길을 점검하는 중', '기차를 모는 중', '표를 검사하는 중']]],
  office: [[0, ['서류를 정리하는 중', '회의 중', '전화를 받는 중', '보고서를 쓰는 중']]], engineer: [[0, ['설계도를 그리는 중', '발전기를 고치는 중', '로봇을 조정하는 중']]],
  shepherd: [[0, ['양 떼를 몰고 풀밭으로 가는 중', '울타리를 고치는 중', '양털을 깎는 중']]],
};
function jobAct(p) {
  if (p.job === 'factory' && vilOf(p) && vilOf(p).product && (p.id + Math.floor(W.tick / (TPD / 4))) % 3 === 0) return `${을를(vilOf(p).product)} 만드는 중`;
  const L = JOB_ACTS[p.job]; if (!L) return null;
  const e = eraIdx(vilOf(p)); let pool = L[0][1]; for (const [from, xs] of L) if (e >= from) pool = xs;
  return pool[(p.id + Math.floor(W.tick / (TPD / 4))) % pool.length];
}
// what the work does for the town
function jobEffect(p, v, ei) {
  const recent = (k) => (v[k] = day());
  switch (p.job) {
    case 'merchant': v.stock.food += .4; for (const q of members(v).slice(0, 3)) q.social = Math.min(100, q.social + 2); break;
    case 'miller': v.stock.food += 1; break;
    case 'clerk': recent('admin'); break;                      // a kept ledger: less spoils, fewer quarrels over shares
    case 'guard': recent('guarded'); { const thief = members(v).find(q => q.thefts > 0 && R() < .04); if (thief) { thief.thefts = 0; life(thief, `${jobName(p)} ${p.name}에게 붙잡힘`); remember(thief, '도둑질하다 붙잡혔다', 3, p.id); addEvent('crime', `${v.name}의 ${jobName(p)} ${이가(p.name)} 곡식 도둑 ${thief.name}${josa(thief.name, '을', '를')} 붙잡았다.`, { imp: 1, who: [p.id, thief.id], v: v.id }); } } break;
    case 'firefighter': recent('fireSafe'); break;
    case 'banker': v.stock.food += .3; recent('banked'); break;
    case 'reporter': recent('press'); break;
    case 'librarian': recent('libr'); break;
    case 'researcher': recent('lab'); break;
    case 'host': recent('inn'); break;
    case 'gardener': recent('garden'); break;
    case 'actor': recent('show'); break;
  }
}
// leisure: where people go after work, by age and place
// what people do at each place, by age (from era index): several so a town's evening is not one scene
const VENUES = {
  market: [[[0, ['장을 보는', '흥정하는', '구경하는']], [3, ['장을 보는', '군것질하는', '구경하는']]], 'day'],
  mart: [[[0, ['장을 보는', '할인 상품을 고르는', '카트를 미는']]], 'day'],
  pub: [[[0, ['막걸리를 마시는', '노름판을 구경하는', '소문을 나누는']], [3, ['맥주를 마시는', '당구를 치는', '신문을 보며 떠드는']], [4, ['커피를 마시는', '친구와 수다 떠는', '노트북을 두드리는']], [5, ['합성 커피를 마시는', '홀로 게임을 하는', '수다 떠는']]], 'eve'],
  inn: [[[0, ['국밥을 먹는', '나그네 이야기를 듣는']], [3, ['저녁을 사 먹는', '여행객과 이야기하는']], [4, ['외식하는', '연회에 참석하는']], [5, ['궤도 라운지에서 쉬는']]], 'eve'],
  theater: [[[0, ['광대놀음을 보는', '판소리를 듣는']], [3, ['연극을 보는', '활동사진을 보는']], [4, ['영화를 보는', '연극을 보는', '콘서트를 보는']], [5, ['몰입형 공연을 보는', '홀로그램 콘서트를 보는']]], 'eve'],
  park: [[[0, ['산책하는', '벤치에서 쉬는', '아이와 노는']], [4, ['산책하는', '조깅하는', '벤치에서 쉬는', '개를 산책시키는']]], 'any'],
  library: [[[0, ['책을 읽는', '필사하는']], [3, ['책을 읽는', '신문을 찾아보는']], [4, ['책을 빌리는', '시험 공부하는']], [5, ['기록 보관소를 뒤지는']]], 'day'],
};
const venueAct = (kind, v, seed) => { const L = VENUES[kind]; if (!L) return '쉬는'; const e = eraIdx(v); let pool = L[0][0][1]; for (const [from, xs] of L[0]) if (e >= from) pool = xs; return pool[seed % pool.length]; };
function actLeisure(p, v, eveningNow) {
  const opts = vilInsts(v).filter(b => VENUES[b.kind] && (VENUES[b.kind][1] === 'any' || (VENUES[b.kind][1] === 'eve') === eveningNow));
  if (!opts.length) return false;
  const b = opts[RI(0, opts.length - 1)];
  return setAct(p, 'leisure', b.x + RI(-2, 2), b.y + RI(1, 2), RI(6, 12), { b: b.id, kind: b.kind, s: RI(0, 99) });
}
function actSchool(p, v) {
  const b = instsOf(v, 'school')[0]; if (!b) return false;
  return setAct(p, 'school', b.x + RI(-1, 1), b.y + 1, RI(16, 24), { b: b.id });
}
// a line for the window: what this person is doing right now
const pick2 = (xs, n) => xs[Math.abs(n | 0) % xs.length];   // steady per person, so the status line does not flicker
function actText(p) {
  if (p.train) { const rr = railById(p.train.r), stp = rr && p.train.to != null && railStops(rr).find(x => x.i === p.train.to), end = stp ? W.vils.find(v => v.id === stp.v) : rr && W.vils.find(v => v.id === (p.train.from ? rr.a : rr.b)); return p.train.on ? `${end ? end.name + '행 ' : ''}기차를 타고 가는 중` : '역에서 기차를 기다리는 중'; }
  const a = p.act; if (!a) return p.path && p.path.length ? '어디론가 걸어가는 중' : ageOf(p) < 6 ? '엄마 곁에서 노는 중' : '잠시 숨을 돌리는 중';   // never a blank line in the status window
  if (a.type === 'habit') return p.habit && HABITS[p.habit.k] ? HABITS[p.habit.k].act : '늘 하던 대로 시간을 보내는 중';
  if (a.type === 'douse') return '불을 끄러 달려가는 중';
  if (a.type === 'hobby') return hobbyAct(p);
  if (a.type === 'envoy') { const o = W.vils.find(x => x.id === a.data.to); return `사절로 ${o ? 로(o.name) + ' ' : ''}가는 중`; }
  if (a.type === 'chase') return '도둑을 쫓는 중';
  if (a.type === 'hospital') return '치료를 받는 중';
  if (a.data && a.data.jail) return '감옥에 갇혀 있는 중';
  if (p.ride && RIDES[p.ride] && p.path && p.path.length) return `${RIDES[p.ride][1]} ${({ trade: '장사하러', explore: '탐험하러', social: '사람을 만나러', migrate: '새 터전으로', leisure: '놀러', work: '일하러' })[a.type] || '어디론가'} 가는 중`;
  const v = vilOf(p), b = a.data && a.data.b != null && bldById(a.data.b);
  const place = b && b.type === 'inst' ? instName(b, v) : null;
  if (a.type === 'work') { const t = jobAct(p); return t ? `${place && !/에서/.test(t) ? place + '에서 ' : ''}${t}` : '일하는 중'; }
  if (a.type === 'leisure') return `${place ? place + '에서 ' : ''}${venueAct(a.data.kind, v, a.data.s || 0)} 중`;
  if (a.type === 'school') return `${place || '서당'}에서 공부하는 중`;
  return ({ farm: '밭일하는 중', chop: '나무를 하는 중', build: '집을 짓는 중', hunt: '사냥하는 중', forage: '먹을거리를 찾는 중', explore: '탐험하는 중', trade: '장사하러 가는 중', sleep: '자는 중', eat: '밥 먹는 중', social: '이야기 나누는 중', play: '노는 중', fest: '잔치에 간 중', pray: '기도하는 중', story: '옛이야기를 들려주는 중', gaze: '먼 곳을 바라보는 중', sitwater: '물가에 앉아 있는 중', care: '누군가를 돌보는 중', deliver: '짐을 나르는 중', quarry: '돌을 캐는 중', idle: '쉬는 중', wander: pick2(['동네를 어슬렁거리는 중', '골목을 천천히 걷는 중', '이웃집 앞을 기웃거리는 중'], p.id), hum: pick2(['콧노래를 흥얼거리는 중', '혼자 노래를 부르는 중'], p.id) })[a.type] || '할 일을 찾는 중';
}
// each worker belongs to one building of their trade, and a shop has an owner
const OWNED = new Set(['market', 'mart', 'inn', 'pub', 'smithy', 'mill', 'theater']);
function linkWork(v, m) {
  const ins = vilInsts(v);
  for (const p of m) if (p.work != null) { const b = bldById(p.work); if (!b || b.vil !== v.id || !INST[b.kind] || INST[b.kind].job !== p.job) p.work = null; }
  for (const b of ins) {
    const k = INST[b.kind]; if (!k || !k.job) continue;
    const staff = m.filter(p => p.job === k.job && p.work === b.id);
    const free = m.filter(p => p.job === k.job && p.work == null);
    while (staff.length < k.staff + (m.length > 90 ? 1 : 0) && free.length) { const p = free.shift(); p.work = b.id; staff.push(p); }
    const own = b.owner != null && byId(b.owner);
    if (OWNED.has(b.kind) && eraIdx(v) >= 2 && (!own || !own.alive || own.vil !== v.id) && staff.length) { b.owner = staff.slice().sort((a, c) => c.traits.ambitious - a.traits.ambitious)[0].id; life(byId(b.owner), `${instName(b, v)}의 주인이 됨`); }
  }
}
const workOf = (p) => p.work != null ? bldById(p.work) : null;
const ownerOf = (b) => b && b.owner != null ? byId(b.owner) : null;
// ---------- money: wages for work, spent on evenings out and the market; a town's rich and poor ----------
const COIN = ['조개', '동전', '냥', '원', '원', '크레딧'];
const coinName = (v) => COIN[eraIdx(v)] || '닢';
function classOf(p) {
  const v = vilOf(p); if (!v || ageOf(p) < 16) return null;
  const cs = members(v).filter(q => ageOf(q) >= 16).map(q => q.coin || 0).sort((a, b) => a - b); if (cs.length < 6) return null;
  const c = p.coin || 0, lo = cs[Math.floor(cs.length * .25)], hi = cs[Math.floor(cs.length * .85)];
  return c >= hi && c > 20 ? 'rich' : c <= lo ? 'poor' : 'mid';
}
const CLASS_NAME = { rich: '넉넉함', mid: '그럭저럭', poor: '빠듯함' };
// ---------- fires: a house catches, firefighters (or neighbours) run with water; left alone it burns down ----------
function startFire(b, why) {
  if (!b || (W.fires || []).some(f => f.b === b.id)) return null;
  const v = W.vils.find(o => o.id === b.vil); if (!v || !v.alive) return null;
  W.fires = W.fires || []; const f = { b: b.id, v: v.id, t0: W.tick, burn: 0, put: 0 }; W.fires.push(f);
  const fam = W.people.filter(p => p.alive && p.home === b.id);
  addEvent('fire', `${fam.length ? fam[0].name + '네 ' : ''}집에 불이 났다${why ? ` — ${why}` : ''}. 연기가 ${v.name} 하늘로 솟았다.`, { imp: 2, who: fam.map(p => p.id).slice(0, 3), v: v.id, x: b.x, y: b.y });
  // who runs: firefighters first, then the neighbours if there is no fire station
  const ff = members(v).filter(p => p.job === 'firefighter' && ageOf(p) < 62);
  const help = ff.length ? ff : members(v).filter(p => ageOf(p) >= 14 && ageOf(p) < 60 && dist(p.x, p.y, b.x, b.y) < 14).slice(0, 5);
  for (const p of help) { p.train = null; setAct(p, 'douse', b.x + RI(-1, 1), b.y + 1, 30, { f: b.id }); emote(p, '!', 30); }
  return f;
}
function firesTick() {
  if (!W.fires || !W.fires.length || W.tick % 6) return;
  for (const f of W.fires.slice()) {
    const b = bldById(f.b), v = W.vils.find(o => o.id === f.v);
    if (!b || !v) { W.fires = W.fires.filter(x => x !== f); continue; }
    const at = alive().filter(p => p.act && p.act.type === 'douse' && p.act.data.f === f.b && dist(p.x, p.y, b.x, b.y) <= 2);
    f.put += at.reduce((s, p) => s + (p.job === 'firefighter' ? 1.2 : .45), 0); f.burn += W.active.drought ? 1.4 : 1;
    if (f.put >= 6) {
      W.fires = W.fires.filter(x => x !== f);
      const hero = at.slice().sort((a, c) => (c.job === 'firefighter') - (a.job === 'firefighter'))[0];
      for (const p of at) { p.act = null; life(p, '불 끄는 데 힘을 보탬'); p.fires = (p.fires || 0) + 1; if (p.fires >= 3 && R() < .5) nickFor(p, 'fire'); }
      addEvent('fire', `${hero ? `${jobName(hero)} ${이가(hero.name)} 앞장서` : '사람들이 힘을 모아'} 불을 껐다. ${b.type === 'house' || b.type === 'hut' ? '집은 그을렸지만 무너지지 않았다.' : ''}`, { imp: 1, who: at.map(p => p.id).slice(0, 4), v: v.id, x: b.x, y: b.y });
      for (const q of W.people.filter(p => p.alive && p.home === b.id)) for (const h of at) addAff(q, h, 10);
    } else if (f.burn >= 14) {
      W.fires = W.fires.filter(x => x !== f);
      const fam = W.people.filter(p => p.alive && p.home === b.id);
      W.blds = W.blds.filter(x => x !== b); W.bld[idx(b.x, b.y)] = -1; ephemeral.dirty.push(idx(b.x, b.y));
      for (const p of fam) { p.home = -1; remember(p, '집이 불에 타 버렸다', 3); life(p, '불에 집을 잃음'); }
      v.stock.food = Math.max(0, v.stock.food - 8);
      addEvent('fire', `불길을 잡지 못했다. ${fam.length ? fam[0].name + '네 ' : ''}집이 잿더미가 되었다.`, { imp: 2, who: fam.map(p => p.id).slice(0, 3), v: v.id, x: b.x, y: b.y });
      for (const p of alive()) if (p.act && p.act.type === 'douse' && p.act.data.f === f.b) p.act = null;
    }
  }
}
function fireDay(v) {
  const e = eraIdx(v); if (e < 1 || R() > .0018 * Math.min(3, members(v).length / 25) * (W.active.drought ? 2 : 1) * (e >= 4 ? .6 : 1)) return;
  const hs = W.blds.filter(b => b.vil === v.id && (b.type === 'house' || b.type === 'hut')); if (hs.length) startFire(pick(hs), pick(['아궁이 불씨가 옮겨붙었다', '등잔이 넘어졌다', '굴뚝에 불이 붙었다', e >= 3 ? '전기가 합선되었다' : '마른 짚에 불똥이 튀었다']));
}
// ---------- factories make a thing of their age, and the town knows itself by it ----------
const PRODUCTS = [[3, ['옷감', '철', '벽돌', '통조림', '성냥']], [4, ['자동차', '가전제품', '과자', '신발', '라디오']], [5, ['반도체', '로봇', '합성 식량', '태양 전지']]];
function productOf(v) {
  const e = eraIdx(v); let pool = PRODUCTS[0][1]; for (const [from, xs] of PRODUCTS) if (e >= from) pool = xs;
  if (!v.product || !pool.includes(v.product)) {
    v.product = pool[(v.id * 7 + e) % pool.length];
    if (W.blds.some(b => b.vil === v.id && b.type === 'factory')) addEvent('build', `${v.name} 공장에서 처음으로 ${을를(v.product)} 만들어 냈다. 사람들은 이제 ${을를(v.name)} ${v.product}의 고장이라 불렀다.`, { imp: 2, v: v.id, x: v.x, y: v.y });
  }
  return v.product;
}

// ---------- boats: harbours linked across water carry goods and news; slower than trains, but they go where rails cannot ----------
function waterPath(sx, sy, tx, ty, maxN = 60000) {
  const N = MAP_W * MAP_H, wet = (i) => W.tile[i] <= T.WATER, start = idx(sx, sy), goal = idx(tx, ty);
  if (!wet(start) || !wet(goal)) return null;
  const from = new Int32Array(N).fill(-2); from[start] = -1; const q = [start]; let h = 0;
  while (h < q.length && h < maxN) {
    const c = q[h++]; if (c === goal) break; const cx = c % MAP_W, cy = (c / MAP_W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, ny = cy + dy; if (!inb(nx, ny)) continue; const ni = ny * MAP_W + nx; if (from[ni] !== -2 || !wet(ni)) continue; from[ni] = c; q.push(ni); }
  }
  if (from[goal] === -2) return null;
  const out = []; for (let c = goal; c !== -1; c = from[c]) out.push(c); return out.reverse();
}
const wetBeside = (b) => { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) { const x = b.x + dx, y = b.y + dy; if (inb(x, y) && W.tile[idx(x, y)] <= T.WATER) return [x, y]; } return null; };
function boatsYear() {
  W.boats = W.boats || [];
  W.boats = W.boats.filter(bt => { const a = W.vils.find(v => v.id === bt.a), b = W.vils.find(v => v.id === bt.b); return a && b && a.alive && b.alive; });
  const ports = W.blds.filter(b => b.type === 'inst' && b.kind === 'port' && W.vils.some(v => v.id === b.vil && v.alive));
  for (const pa of ports) {
    if (W.boats.filter(bt => bt.a === pa.vil || bt.b === pa.vil).length >= 2) continue;
    const sa = wetBeside(pa); if (!sa) continue;
    const others = ports.filter(o => o.vil !== pa.vil && !W.boats.some(bt => (bt.a === pa.vil && bt.b === o.vil) || (bt.b === pa.vil && bt.a === o.vil))).sort((x, y) => dist(x.x, x.y, pa.x, pa.y) - dist(y.x, y.y, pa.x, pa.y)).slice(0, 3);
    for (const pb of others) {
      const sb = wetBeside(pb); if (!sb || dist(pa.x, pa.y, pb.x, pb.y) > 90) continue;
      const path = waterPath(sa[0], sa[1], sb[0], sb[1]); if (!path || path.length < 8) continue;
      const bt = { id: ++W.bid, a: pa.vil, b: pb.vil, path, t: 0, dir: 1, wait: 0, cargo: 0, trips: 0 }; W.boats.push(bt);
      const A = W.vils.find(v => v.id === pa.vil), B = W.vils.find(v => v.id === pb.vil);
      addEvent('trade', `${A.name}의 ${instName(pa, A)}에서 ${B.name}까지 뱃길이 열렸다. 물 위로 곡식과 소식이 오가기 시작했다.`, { imp: 2, v: A.id, x: pa.x, y: pa.y });
      break;
    }
  }
}
function boatsTick() {
  for (const bt of W.boats || []) {
    if (W.tick % 72 === bt.id % 72) bt.idle = !alive().some(q => q.job === 'sailor' && (q.vil === bt.a || q.vil === bt.b));
    if (bt.idle) continue;
    if (bt.wait > 0) { bt.wait--; continue; }
    const end = bt.path.length - 1; bt.t += bt.dir * (W.weather === '폭풍' ? .3 : .9);
    if (bt.t >= end || bt.t <= 0) {
      bt.t = Math.max(0, Math.min(end, bt.t)); bt.dir *= -1; bt.wait = 24; bt.trips++;
      const from = W.vils.find(v => v.id === (bt.t <= 0 ? bt.b : bt.a)), to = W.vils.find(v => v.id === (bt.t <= 0 ? bt.a : bt.b));
      if (from && to && from.alive && to.alive) {
        if (perCap(from) > perCap(to) + 1) { const mv = Math.min(from.stock.food * .06, 20); from.stock.food -= mv; to.stock.food += mv; bt.cargo += mv; }
        to.base[from.id] = Math.min(60, (to.base[from.id] || 0) + .4);
        for (const k of from.tech) if (!has(to, k) && R() < .08) { to.tech.push(k); addEvent('spread', `배를 타고 온 ${from.name} 뱃사람들에게서 ${이가(to.name)} ${TECH[k].name}${josa(TECH[k].name, '을', '를')} 배웠다.`, { imp: 2, v: to.id, x: to.x, y: to.y }); break; }
      }
    }
  }
}
// ---------- the watch: a caught thief is led away, judged, and in a town with a jail, locked up ----------
function arrest(p, v) {
  const g = members(v).filter(q => q.job === 'guard' && q !== p && ageOf(q) < 62)[0]; if (!g) return false;
  setAct(g, 'chase', p.x, p.y, 4, { who: p.id }); emote(g, '!', 40);
  life(p, `${jobName(g)} ${g.name}에게 붙잡힘`); remember(p, `${이가(g.name)} 나를 붙잡았다`, 3, g.id); addAff(p, g, -15);
  return true;
}
// ---------- the places a settlement grows into: halls, shops, schools, watchmen, fire brigades, newspapers ----------
// era: first..last age it is built in; name: what it is called in each age (stone, ancient, medieval, industrial, modern, future)
// ring: where it stands, as a share of the town's reach (0 = at the heart, 1 = at the edge); job: who works there
const INST = {
  totem:   { era: [0, 0], name: ['제사터'], pop: 8, ring: [.1, .4], job: null, staff: 0, icon: 'star' },
  lodge:   { era: [0, 1], name: ['사냥꾼 막사', '사냥꾼 막사'], pop: 10, ring: [.6, 1], job: 'hunt', staff: 0, icon: 'bow' },
  market:  { era: [1, 3], name: [, '장터', '장터', '시장'], pop: 14, tech: 'storage', ring: [.1, .4], job: 'merchant', staff: 2, icon: 'cart' },
  school:  { era: [1, 5], name: [, '서당', '학당', '학교', '학교', '배움터'], pop: 15, kids: 5, tech: 'writing', ring: [.3, .7], job: 'teacher', staff: 1, icon: 'book' },
  clinic:  { era: [1, 5], name: [, '약방', '의원', '병원', '병원', '치유센터'], pop: 18, tech: 'medicine', ring: [.3, .7], job: 'healer', staff: 1, icon: 'cross' },
  smithy:  { era: [1, 4], name: [, '대장간', '대장간', '공작소', '정비소'], pop: 12, tech: 'metal', ring: [.5, .9], job: 'smith', staff: 1, icon: 'hammer' },
  mill:    { era: [2, 3], name: [, , '방앗간', '제분소'], pop: 20, tech: 'farming', ring: [.7, 1.1], job: 'miller', staff: 1, icon: 'wheel', water: true },
  inn:     { era: [2, 5], name: [, , '주막', '여관', '호텔', '쉼터'], pop: 22, ring: [.3, .8], job: 'host', staff: 1, icon: 'bed' },
  hall:    { era: [2, 5], name: [, , '영주관', '시청', '시청', '의회'], pop: 30, ring: [0, .25], job: 'clerk', staff: 2, icon: 'flag' },
  guard:   { era: [2, 5], name: [, , '경비대', '경찰서', '경찰서', '치안국'], pop: 28, ring: [.2, .5], job: 'guard', staff: 2, icon: 'shield' },
  library: { era: [2, 5], name: [, , '서고', '도서관', '도서관', '기록관'], pop: 35, tech: 'writing', ring: [.3, .6], job: 'librarian', staff: 1, icon: 'book2' },
  fire:    { era: [3, 5], name: [, , , '소방서', '소방서', '방재소'], pop: 30, ring: [.4, .8], job: 'firefighter', staff: 2, icon: 'flame' },
  bank:    { era: [3, 5], name: [, , , '은행', '은행', '신용소'], pop: 40, ring: [.1, .4], job: 'banker', staff: 1, icon: 'coin' },
  press:   { era: [3, 5], name: [, , , '신문사', '방송국', '방송국'], pop: 45, tech: 'printing', ring: [.3, .7], job: 'reporter', staff: 1, icon: 'paper' },
  pub:     { era: [3, 5], name: [, , , '선술집', '카페', '카페'], pop: 25, ring: [.2, .6], job: 'host', staff: 1, icon: 'mug' },
  theater: { era: [3, 5], name: [, , , '극장', '극장', '공연장'], pop: 50, ring: [.2, .6], job: 'actor', staff: 2, icon: 'mask' },
  park:    { era: [3, 5], name: [, , , '공원', '공원', '정원'], pop: 40, ring: [.4, .9], job: 'gardener', staff: 1, icon: 'leaf' },
  mart:    { era: [4, 5], name: [, , , , '마트', '상점가'], pop: 30, ring: [.2, .6], job: 'merchant', staff: 3, icon: 'cart' },
  port: { era: [1, 5], name: [, '나루터', '나루터', '항구', '항구', '항만'], pop: 14, ring: [.5, 1.4], job: 'sailor', staff: 2, icon: 'anchor', water: true, strict: true },
  stable: { era: [2, 3], name: [, , '마구간', '마차 역'], pop: 26, ring: [.7, 1.1], job: 'groom', staff: 1, icon: 'horse' },
  garage: { era: [4, 5], name: [, , , , '주차장', '정류장'], pop: 40, ring: [.3, .7], job: null, staff: 0, icon: 'car' },
  barracks: { era: [2, 5], name: [, , '병영', '병영', '군부대', '방위대'], pop: 45, ring: [.8, 1.2], job: 'soldier', staff: 3, icon: 'shield2' },
  lab:     { era: [4, 5], name: [, , , , '연구소', '연구소'], pop: 50, ring: [.5, 1], job: 'researcher', staff: 2, icon: 'flask' },
};
const instName = (b, v) => { const k = INST[b.kind]; if (!k) return '시설'; const e = Math.max(k.era[0], Math.min(k.era[1], eraIdx(v || W.vils.find(x => x.id === b.vil)))); return k.name[e] || k.name.filter(Boolean).slice(-1)[0]; };
// each town's institutions, grouped once per change of the building list rather than searched for every person
let instArr = null, instN = -1, instTk = -1, instBy = new Map();
function vilInsts(v) {
  if (instArr !== W.blds || instN !== W.blds.length || instTk !== W.tick) {
    instArr = W.blds; instN = W.blds.length; instTk = W.tick; instBy = new Map();
    for (const b of W.blds) if (b.type === 'inst') { let l = instBy.get(b.vil); if (!l) instBy.set(b.vil, l = []); l.push(b); }
  }
  return instBy.get(v.id) || [];
}
const instsOf = (v, kind) => kind ? vilInsts(v).filter(b => b.kind === kind) : vilInsts(v).slice();
// how many of a kind a place of this size wants: one, and a second or third in a big city
function instWant(v, kind) {
  const k = INST[kind], e = eraIdx(v), m = members(v).length;
  if (e < k.era[0] || e > k.era[1] + 1 || m < k.pop) return 0;
  if (k.tech && !has(v, k.tech)) return 0;
  if (k.kids && m && members(v).filter(p => ageOf(p) < 14).length < k.kids) return 0;
  if (k.water && !W.blds.some(b => b.vil === v.id && nearWaterR(idx(b.x, b.y), 3)) && (k.strict || R() < .7)) return 0;
  return 1 + (['school', 'clinic', 'guard', 'market', 'mart', 'pub'].includes(kind) ? Math.floor(m / 120) : 0) + ((FOCUS_INST[(v.policy || {}).focus] || []).includes(kind) ? 1 : 0);
}
// places outlive their age only so long: the market becomes a supermarket, the hunters' lodge and the totem are let go
const INST_NEXT = { market: 'mart', inn: 'inn', smithy: null, lodge: null, totem: null, mill: null };
function instAge(v) {
  const e = eraIdx(v);
  for (const b of W.blds) {
    if (b.vil !== v.id || b.type !== 'inst' || !INST[b.kind]) continue;
    const nx = INST_NEXT[b.kind], over = instsOf(v, b.kind).length > instWant(v, b.kind) + 2;   // too many of one kind: the least of them closes
    if (over) { W.blds = W.blds.filter(x => x !== b); W.bld[idx(b.x, b.y)] = -1; ephemeral.dirty.push(idx(b.x, b.y)); addEvent('build', `${v.name}의 ${instName(b, v)} 하나가 손님이 없어 문을 닫았다.`, { imp: 1, v: v.id, x: b.x, y: b.y }); return; }
    if (e <= INST[b.kind].era[1]) continue;
    if (nx && INST[nx] && e >= INST[nx].era[0] && instsOf(v, nx).length < instWant(v, nx) + 1) { const old = instName(b, v); b.kind = nx; addEvent('build', `${v.name}의 ${old} 자리에 ${이가(instName(b, v))} 들어섰다.`, { imp: 1, v: v.id, x: b.x, y: b.y }); }
    else { W.blds = W.blds.filter(x => x !== b); W.bld[idx(b.x, b.y)] = -1; ephemeral.dirty.push(idx(b.x, b.y)); }
    return;   // one a day is plenty
  }
}
function instDay(v) {
  if (R() < .05) instAge(v);
  if (v.queue.some(q => q.type === 'inst') || R() > .15) return;
  const R0 = townR(v);
  for (const kind of Object.keys(INST)) {
    if (instsOf(v, kind).length >= instWant(v, kind)) continue;
    const k = INST[kind], sp = freeSpot(v, Math.max(2, Math.round(k.ring[0] * R0)), Math.max(3, Math.round(k.ring[1] * R0)), k.water ? (x, y) => (k.strict ? nearWater(x, y) : nearWaterR(idx(x, y), 3)) : undefined) || (k.strict ? null : freeSpot(v, 2, R0 + 2));
    if (!sp) continue;
    v.queue.push({ qid: ++W.bid * 1000, type: 'inst', kind, x: sp[0], y: sp[1], wood: 8, stone: eraIdx(v) >= 2 ? 6 : 2, need: 50, prog: 0 });
    return;
  }
}

// ---------- hobbies: what someone does with a free evening, and the friends it brings ----------
const HOBBIES = {
  fish: { name: '낚시', era: [0, 5], spot: 'water', act: ['낚싯대를 드리운 중', '찌를 바라보는 중'] },
  music: { name: '음악', era: [0, 5], spot: 'home', act: ['피리를 부는 중', '노래를 흥얼거리는 중'], late: [3, ['기타를 치는 중', '피아노를 치는 중']] },
  paint: { name: '그림', era: [1, 5], spot: 'out', act: ['풍경을 그리는 중', '물감을 섞는 중'] },
  baduk: { name: '바둑', era: [1, 5], spot: 'park', act: ['바둑을 두는 중', '수를 읽는 중'] },
  garden: { name: '텃밭', era: [1, 5], spot: 'home', act: ['꽃밭에 물을 주는 중', '잡초를 뽑는 중'] },
  read: { name: '책 읽기', era: [2, 5], spot: 'home', act: ['책장을 넘기는 중', '시를 소리 내어 읽는 중'] },
  sport: { name: '공놀이', era: [3, 5], spot: 'park', act: ['공을 차는 중', '친구들과 뛰는 중'], late: [4, ['축구를 하는 중', '농구를 하는 중', '배드민턴을 치는 중']] },
  game: { name: '게임', era: [4, 5], spot: 'home', act: ['게임기를 붙잡고 있는 중', '친구와 온라인으로 게임 중'] },
};
function hobbyAct(p) { const h = HOBBIES[p.hobby]; if (!h) return '쉬는 중'; const e = eraIdx(vilOf(p)), pool = h.late && e >= h.late[0] ? h.late[1] : h.act; return pool[(p.id + day()) % pool.length]; }
function giveHobby(p) {
  const e = eraIdx(vilOf(p)), opts = Object.keys(HOBBIES).filter(k => e >= HOBBIES[k].era[0] && e <= HOBBIES[k].era[1]);
  const w = (k) => k === 'paint' || k === 'music' ? p.traits.curious : k === 'sport' ? p.traits.brave : k === 'read' ? p.traits.curious * 1.2 : k === 'baduk' ? p.traits.diligent : .5;
  let best = null, bs = -1; for (const k of opts) { const sc = w(k) + R() * .6; if (sc > bs) { bs = sc; best = k; } }
  p.hobby = best; if (best) life(p, `${HOBBIES[best].name}에 빠지기 시작함`);
}
function actHobby(p, v) {
  const h = HOBBIES[p.hobby]; if (!h) return false; let sp = null;
  if (h.spot === 'water') sp = nearestTile(p.x, p.y, 12, (x, y) => passable(x, y) && nearWater(x, y));
  else if (h.spot === 'park') { const pk = instsOf(v, 'park')[0]; sp = pk ? [pk.x + RI(-2, 2), pk.y + RI(1, 2)] : [v.x + RI(-3, 3), v.y + RI(-3, 3)]; }
  else if (h.spot === 'out') sp = nearestTile(p.x + RI(-6, 6), p.y + RI(-6, 6), 6, (x, y) => passable(x, y) && W.bld[idx(x, y)] < 0);
  else { const hm = p.home >= 0 && bldById(p.home); sp = hm ? [hm.x, hm.y + 1] : [p.x, p.y]; }
  if (!sp) return false;
  return setAct(p, 'hobby', sp[0], sp[1], RI(8, 16));
}
// clubs form when enough people in a town share a pastime
function clubsYear(v) {
  const m = members(v).filter(p => ageOf(p) >= 12 && p.hobby), by = {};
  for (const p of m) (by[p.hobby] = by[p.hobby] || []).push(p);
  v.clubs = v.clubs || [];
  for (const k in by) {
    if (by[k].length < 4 || v.clubs.includes(k)) continue;
    v.clubs.push(k);
    const e = eraIdx(v), word = e >= 4 ? '동호회' : e >= 2 ? '모임' : '패';
    addEvent('club', `${v.name}에 ${HOBBIES[k].name} ${word}이 생겼다. ${by[k].slice(0, 3).map(p => p.name).join(', ')} 등 ${by[k].length}명이 모였다.`.replace(`${word}이`, word + josa(word, '이', '가')), { imp: 1, who: by[k].slice(0, 4).map(p => p.id), v: v.id, x: v.x, y: v.y });
    for (const a of by[k]) for (const b of by[k]) if (a !== b) addAff(a, b, 6);
  }
}
// when someone is called something new after what they did
function nickFor(p, why) {
  const N = { fire: ['불길 속의 ' + p.name, '불 끄는 ' + p.name], lottery: ['복권 부자'], elect3: ['세 번 뽑힌 ' + p.name], doctor: ['명의'], teacher: ['큰 스승'], sailor: ['바다 사나이'], old: ['백 살 ' + p.name], champion: ['달리기 왕'] }[why];
  if (N) giveNick(p, pick(N));
}
// a private venture: someone opens a shop or a pub with their own hands, beyond what the town planned
function buildInst(v, kind, by) {
  const k = INST[kind]; if (!k || v.queue.some(q => q.type === 'inst' && q.kind === kind) || instsOf(v, kind).length >= instWant(v, kind) + 1) return false;
  const R0 = townR(v), sp = freeSpot(v, Math.max(2, Math.round(k.ring[0] * R0)), Math.max(3, Math.round(k.ring[1] * R0))) || freeSpot(v, 2, R0 + 2);
  if (!sp) return false;
  v.queue.push({ qid: ++W.bid * 1000, type: 'inst', kind, x: sp[0], y: sp[1], wood: 6, stone: 2, need: 40, prog: 0, by: by ? by.id : -1 });
  return true;
}

// ---------- a person's own life: the small, human things of their age, which change them and sometimes their town ----------
// each: [first era, last era, min age, max age, may happen?(p, v), what happens(p, v) -> text for their story]
const TR = (p, k, d) => { p.traits[k] = clamp(p.traits[k] + d, 0, 1); };
const farVil = (v, min) => W.vils.filter(o => o.alive && o !== v && dist(o.x, o.y, v.x, v.y) >= min).sort(() => R() - .5)[0];
const LIFE_EVENTS = [
  // the old ages
  [0, 1, 14, 50, (p) => p.job === 'hunt' || p.job === 'gather', (p) => { p.health = Math.max(20, p.health - 35); p.scars = (p.scars || 0) + 1; TR(p, 'brave', -.04); emote(p, 'tear', 40); return '사냥 중 멧돼지에 받혀 다리를 다쳤다. 한동안 절뚝이며 다녔다'; }],
  [0, 2, 10, 70, () => R() < .12, (p) => { TR(p, 'faithful', .08); return '꿈에서 돌아가신 조상을 만났다. 무언가를 일러 주는 것 같았다'; }],
  [0, 1, 16, 40, () => true, (p) => { TR(p, 'curious', -.05); p.health = Math.max(30, p.health - 15); remember(p, '폭풍 속에서 길을 잃었다가 사흘 만에 돌아왔다', 3); return '폭풍 속에 길을 잃었다가 사흘 만에 돌아왔다'; }],
  [1, 2, 12, 18, (p) => !p.appr, (p, v) => { p.appr = true; const k = pick(['build', 'farm', 'chop']); p.skill[k] = Math.min(2, (p.skill[k] || 0) + .4); return `${pick(['목수', '대장장이', '도공', '석수'])} 밑에 도제로 들어갔다`; }],
  [1, 2, 20, 60, (p, v) => v && v.stock.food < members(v).length * 4, (p, v) => { TR(p, 'jealous', .06); v.stock.food += 6; return '세금을 내지 못해 곡식 반을 빼앗겼다. 마음속에 원망이 쌓였다'; }],
  [1, 3, 25, 65, (p) => p.traits.faithful > .5, (p, v) => {
    TR(p, 'faithful', .06); TR(p, 'curious', .05); const o = farVil(v, 25);
    if (o && v) { const k = o.tech.find(t => !has(v, t)); if (k && R() < .35) { v.tech.push(k); addEvent('spread', `순례에서 돌아온 ${이가(p.name)} ${o.name}에서 본 것을 마을에 전했다. ${v.name}도 이제 그것을 안다.`, { imp: 2, who: [p.id], v: v.id, x: v.x, y: v.y }); } }
    return `${o ? o.name + '까지 ' : '먼 곳으로 '}순례를 다녀왔다`; }],
  [2, 3, 18, 40, (p, v) => v && W.wars.some(w => !w.over && (w.a === v.id || w.b === v.id)), (p) => { TR(p, 'brave', .06); remember(p, '징집되어 성벽을 지켰다', 3); return '징집되어 한 철 내내 성벽을 지켰다'; }],
  [1, 5, 25, 70, (p) => p.home >= 0 && R() < .1 && bldById(p.home), (p, v) => { if (startFire(bldById(p.home), '부엌에서 불이 번졌다')) return null;
    const safe = v && (v.fireSafe || instsOf(v, 'fire').length > 0); v && (v.stock.food = Math.max(0, v.stock.food - (safe ? 2 : 12)));
    for (const q of members(v).filter(q => q !== p && aff(q, p) > 0).slice(0, 4)) addAff(q, p, 6);
    return safe ? `§집에 불이 났지만 ${instsOf(v, 'fire').length ? '소방관들이 달려와' : '이웃들이'} 금세 꺼 주었다` : '§집에 불이 나 겨울 양식을 잃었다. 이웃들이 곡식을 나눠 주었다'; }],
  [2, 2, 18, 35, (p) => p.traits.curious > .5 && !p.gwageo, (p, v) => {
    p.gwageo = true; const pass = R() < .2 + (p.skill.lore || 0) * .4 + p.traits.diligent * .2;
    if (pass) { p.job = 'clerk'; p.jobLock = day() + DPY * 6; p.noble = p.noble || R() < .3; emote(p, '!', 60); addEvent('life', `${이가(p.name)} 과거에 급제했다. ${v.name} 사람들이 길에 나와 축하했다.`, { imp: 2, who: [p.id], v: v.id }); return '과거에 급제해 관직에 나갔다'; }
    return '과거를 보러 먼 길을 갔다가 낙방했다'; }],
  [1, 3, 17, 26, (p) => p.partner < 0 && R() < .5, (p, v) => {
    const q = members(v).filter(x => x !== p && x.sex !== p.sex && x.partner < 0 && Math.abs(ageOf(x) - ageOf(p)) < 6 && ageOf(x) >= 17).sort(() => R() - .5)[0]; if (!q) return null;
    addAff(p, q, 25); addAff(q, p, 25); return `중매쟁이를 통해 ${과와(q.name)}의 혼담을 받았다`; }],
  [1, 3, 20, 60, (p, v) => v && (v.famine || perCap(v) < 1.5), (p, v) => {
    const lender = members(v).filter(x => x !== p && (x.coin || 0) > 30).sort((a, b) => (b.coin || 0) - (a.coin || 0))[0]; if (!lender) return null;
    const amt = 15; lender.coin -= amt; p.coin = (p.coin || 0) + amt; p.debt = { to: lender.id, amt, d: day() }; addAff(p, lender, -5); TR(p, 'jealous', .04);
    later({ d: day() + DPY * 2, k: 'debt', p: p.id }); return `흉년에 ${에게(lender.name)} 곡식 값을 빌렸다`; }],
  [0, 5, 20, 55, (p) => p.traits.brave > .55, (p, v) => {
    const c = members(v).filter(x => ageOf(x) < 9 && x !== p)[0]; if (!c) return null;
    addAff(c, p, 40); for (const par of c.parents.map(byId).filter(Boolean)) addAff(par, p, 30); remember(c, `${이가(p.name)} 물에 빠진 나를 건져 주었다`, 3, p.id);
    return `물에 빠진 ${을를(c.name)} 뛰어들어 건져 냈다`; }],
  [3, 3, 18, 40, (p) => R() < .3, (p, v) => {
    const o = farVil(v, 40); TR(p, 'curious', .1); if (R() < .4 && v) { later({ d: day() + DPY * RI(1, 3), k: 'emigre', p: p.id, v: v.id }); }
    return `${o ? o.name + '까지 가는 ' : ''}이민선 표를 끊을지 오래 고민했다`; }],
  [3, 4, 5, 70, (p) => !p.photo && R() < .3, (p) => { p.photo = true; remember(p, '처음으로 사진을 찍었다. 굳은 얼굴로', 2); return '생애 첫 사진을 찍었다'; }],
  [4, 4, 10, 80, (p) => !p.media && R() < .25, (p) => { p.media = true; TR(p, 'social', .05); return pick(['라디오에서 흘러나오는 노래를 따라 불렀다', '처음으로 텔레비전을 들여놓았다', '처음 휴대전화를 손에 쥐었다']); }],
  [3, 5, 22, 60, (p) => p.job === 'factory' || p.job === 'office', (p) => { p.energy = Math.max(10, p.energy - 30); return pick(['야근을 하다 동이 트는 걸 보았다', '밤샘 작업을 마치고 첫차를 탔다']); }],
  [1, 5, 60, 95, (p) => p.kids.length > 0, (p) => {
    const gk = p.kids.map(byId).filter(Boolean).flatMap(c => c.kids.map(byId)).filter(x => x && x.alive && ageOf(x) < 8)[0]; if (!gk) return null;
    addAff(p, gk, 15); addAff(gk, p, 15); remember(gk, `${p.name} 할${p.sex === 'm' ? '아버지' : '머니'}가 옛날이야기를 해 주었다`, 2, p.id); return `손주 ${에게(gk.name)} 옛날이야기를 들려주었다`; }],
  [2, 5, 70, 99, (p) => !p.memoir && (p.skill.lore || 0) > .2, (p) => { p.memoir = true; return '살아온 날들을 글로 적어 남겼다'; }],
  // the industrial age
  [3, 3, 16, 55, (p) => p.job === 'factory', (p, v) => {
    p.health = Math.max(25, p.health - 30); p.job = 'clerk'; p.jobLock = day() + DPY * 3;
    if (v && !v.safety && R() < .3) { v.safety = true; addEvent('life', `${이가(p.name)} 공장에서 손을 다친 뒤 ${v.name} 공장들에 안전 규칙이 생겼다.`, { imp: 2, who: [p.id], v: v.id }); }
    return '공장 기계에 손가락을 다쳐 사무 일로 옮겼다'; }],
  [3, 4, 18, 55, (p) => ['factory', 'rail'].includes(p.job), (p, v) => { TR(p, 'social', .05); if (v) v.strike = day() + RI(2, 6); return '임금을 올려 달라며 파업에 나섰다'; }],
  [3, 5, 16, 60, () => R() < .5, (p, v) => { const o = farVil(v, 20); if (o) { p.rel = p.rel || {}; v && (v.base[o.id] = (v.base[o.id] || 0) + 1); } return `${o ? o.name + '에 사는 ' : '먼 곳의 '}친척에게서 편지를 받았다`; }],
  [3, 4, 30, 55, (p) => p.traits.diligent > .6 && ['factory', 'office', 'rail', 'clerk'].includes(p.job), (p) => { TR(p, 'ambitious', .06); return '성실함을 인정받아 감독으로 승진했다'; }],
  // the modern age
  [4, 5, 18, 21, (p) => !p.exam && (!p.examAge || ageOf(p) >= p.examAge), (p) => {
    p.exam = true; const pass = R() < .35 + p.traits.diligent * .4 + (p.skill.lore || 0);
    if (pass) { p.skill.lore = (p.skill.lore || 0) + .5; TR(p, 'ambitious', .05); emote(p, '★', 50); return '입학시험에 붙었다. 온 집안이 잔치를 벌였다'; }
    TR(p, 'diligent', .05); emote(p, 'tear', 50); p.examTry = (p.examTry || 0) + 1; if (p.examTry < 3) { p.exam = false; p.examAge = ageOf(p) + 1; } return p.examTry >= 3 ? '세 번째 입학시험에도 떨어졌다. 다른 길을 찾기로 했다' : '입학시험에 떨어졌다. 이듬해 다시 보기로 했다'; }],
  [4, 5, 22, 32, (p) => !['office', 'engineer', 'researcher', 'banker', 'reporter'].includes(p.job), (p) => {
    const ok = R() < .45 + p.traits.diligent * .3; if (ok) { p.job = pick(['office', 'office', 'banker', 'reporter', 'engineer']); p.jobLock = day() + DPY * 4; return `면접을 보고 ${로(jobName(p))} 첫 출근을 했다`; }
    return '취직 면접에서 또 떨어졌다. 이력서를 고쳐 쓰는 밤이 길었다'; }],
  [4, 5, 30, 60, (p) => ['office', 'factory', 'clerk', 'banker'].includes(p.job), (p, v) => {
    p.job = 'gather'; p.jobLock = day() + DPY; TR(p, 'jealous', .05); p.laid = day();
    return '회사가 어려워져 정리해고를 당했다'; }],
  [3, 5, 28, 60, (p) => p.traits.ambitious > .55 || (p.laid && day() - p.laid < DPY * 2), (p, v) => {
    const kind = eraIdx(v) >= 4 ? pick(['pub', 'mart', 'pub']) : pick(['pub', 'market']);
    const ok = R() < .55 + p.traits.diligent * .3;
    if (ok && v && buildInst(v, kind, p)) { p.job = INST[kind].job || 'merchant'; p.jobLock = day() + DPY * 5; p.biz = kind; TR(p, 'ambitious', .04); return `모아 둔 돈으로 ${instName({ kind }, v)}${josa(instName({ kind }, v), '을', '를')} 차렸다`; }
    if (ok) return null;   // no room for another shop of that kind: the plan stays a plan
    TR(p, 'diligent', -.03); p.coin = Math.max(0, (p.coin || 0) - 20); return '가게를 차렸지만 손님이 없어 반년 만에 문을 닫았다'; }],
  [4, 5, 20, 80, () => R() < .08, (p, v) => {
    emote(p, '!', 60);
    nickFor(p, 'lottery'); emote(p, '$', 60);
    if (p.traits.kind > .6 && v) { v.stock.food += 60; for (const q of members(v)) addAff(q, p, 4); addEvent('life', `복권에 당첨된 ${이가(p.name)} 상금의 절반을 ${v.name} 사람들을 위해 내놓았다.`, { imp: 2, who: [p.id], v: v.id }); return '복권에 당첨되어 절반을 마을에 내놓았다'; }
    TR(p, 'ambitious', .1); return '복권에 당첨되었다. 사람들이 갑자기 친한 척을 했다'; }],
  [4, 5, 30, 65, (p) => p.partner >= 0 && (p.rel[p.partner] || 0) < 0, (p) => {
    const q = byId(p.partner); if (!q) return null; p.partner = -1; q.partner = -1; p.lastPartner = q.id; q.lastPartner = p.id;
    remember(q, `${과와(p.name)} 이혼했다`, 3); life(q, `${과와(p.name)} 이혼함`); emote(p, '…', 40); return `${과와(q.name)} 이혼했다`; }],
  [4, 5, 18, 80, (p) => R() < (p.vehicle === 'car' ? .25 : .04), (p) => { p.health = Math.max(15, p.health - 40); TR(p, 'brave', -.05); return p.vehicle === 'car' ? '빗길에 차가 미끄러져 크게 다쳤다. 한 달을 병원에서 지냈다' : '길을 건너다 차에 치여 한 달을 병원에서 지냈다'; }],
  [4, 5, 20, 70, () => true, (p, v) => { TR(p, 'curious', .08); const o = farVil(v, 30); if (o && v) { v.base[o.id] = (v.base[o.id] || 0) + 2; o.base[v.id] = (o.base[v.id] || 0) + 2; } return `${o ? 로(o.name) + ' ' : '먼 곳으로 '}여행을 다녀왔다`; }],
  [2, 5, 8, 70, (p) => !p.dog && R() < .15, (p) => { p.dog = true; TR(p, 'kind', .04); emote(p, '♥', 40); return eraIdx(vilOf(p)) >= 4 ? '유기견 보호소에서 강아지를 입양했다' : '떠돌이 강아지를 데려다 키우기 시작했다'; }],
  [4, 5, 25, 55, (p) => p.traits.diligent > .65, (p) => { TR(p, 'diligent', -.1); p.energy = 10; return '일에 치여 번아웃이 왔다. 한동안 아무것도 할 수 없었다'; }],
  [4, 5, 20, 60, (p) => !p.marathon && p.health > 70 && R() < .3, (p) => { p.marathon = true; p.health = Math.min(100, p.health + 10); TR(p, 'brave', .04); return '처음으로 마라톤을 완주했다'; }],
  // more of modern life, so a city year is not the same three stories
  [4, 5, 16, 30, () => R() < .5, (p) => { TR(p, 'curious', .05); return pick(['밤새 공부해 자격증 시험에 붙었다', '야간 대학에 들어가 새 공부를 시작했다']); }],
  [4, 5, 20, 70, () => R() < .4, (p) => { TR(p, 'kind', .05); return '주말마다 무료 급식소에서 봉사를 하기 시작했다'; }],
  [4, 5, 18, 60, () => R() < .35, (p) => { emote(p, '♪', 40); return pick(['동네 밴드에 들어가 처음으로 무대에 섰다', '노래방에서 밤새 노래를 불렀다']); }],
  [4, 5, 25, 70, (p) => p.home != null, (p) => '§집을 손수 고쳐 칠했다. 이웃들이 몰라보게 달라졌다고 했다'],
  [4, 5, 10, 40, () => R() < .3, (p) => { TR(p, 'ambitious', .04); return '찍은 영상이 뜻밖에 널리 퍼져 잠깐 유명해졌다'; }],
  [4, 5, 30, 80, () => R() < .3, (p) => { TR(p, 'diligent', .04); return '옥상에 작은 텃밭을 일구기 시작했다'; }],
  [4, 5, 20, 70, () => R() < .25, (p) => { p.health = Math.max(20, p.health - 15); return '독감에 걸려 일주일을 앓아누웠다'; }],
  [4, 5, 40, 90, () => R() < .3, (p) => { remember(p, '옛 사진첩을 정리했다', 1); return '옛 사진첩을 정리하다 한참을 울고 웃었다'; }],
  [4, 5, 18, 50, () => R() < .25, (p) => { TR(p, 'brave', .06); return '처음으로 혼자 먼 나라 여행을 떠났다'; }],
  [4, 5, 25, 75, () => R() < .2, (p) => { emote(p, '!', 30); return '오래 연락이 끊겼던 친구에게서 편지가 왔다'; }],
  // the age to come
  [5, 5, 18, 90, () => R() < .15, (p) => { p.health = Math.min(100, p.health + 20); return '유전자 치료를 받고 몸이 한결 가벼워졌다'; }],
  [5, 5, 20, 60, () => R() < .2, (p, v) => { TR(p, 'curious', .1); return '궤도 이주 추첨에 뽑혔지만, 끝내 고향에 남기로 했다'; }],
  [5, 5, 14, 90, () => R() < .15, (p) => { remember(p, '기억을 백업했다. 잃어버리고 싶지 않은 날들이 많았다', 2); return '기억을 백업 장치에 남겼다'; }],
  [5, 5, 16, 70, () => R() < .4, (p) => { TR(p, 'curious', .06); return '가상 세계에서 한 달을 살아 보고 돌아왔다'; }],
  [5, 5, 20, 80, () => R() < .35, (p) => { TR(p, 'kind', .04); return '집안일 로봇에게 이름을 붙여 주고 가족처럼 대했다'; }],
  [5, 5, 18, 60, () => R() < .25, (p) => { TR(p, 'brave', .05); return '달 궤도 관광선을 타고 지구를 내려다보았다'; }],
  [5, 5, 30, 90, () => R() < .3, (p) => { remember(p, '먼 조상의 기록을 찾아 읽었다', 2); return '기록 보관소에서 먼 조상의 일기를 찾아 읽었다'; }],
  [5, 5, 14, 40, () => R() < .3, (p) => { TR(p, 'ambitious', .05); return '인공지능 선생과 내기를 해서 처음으로 이겼다'; }],
  [5, 5, 25, 80, () => R() < .3, (p) => { emote(p, '♥', 40); return '옛날식으로 손편지를 써서 누군가에게 부쳤다'; }],
  // any age
  [0, 5, 16, 80, (p) => Object.keys(p.rel).length > 0, (p) => {
    const fid = Object.keys(p.rel).sort((a, b) => p.rel[b] - p.rel[a])[0], q = byId(+fid); if (!q || !q.alive) return null;
    addAff(p, q, -40); addAff(q, p, -40); remember(q, `${과와(p.name)} 크게 다퉜다`, 2); return `오랜 벗 ${과와(q.name)} 크게 다퉜다`; }],
  [0, 5, 6, 80, () => R() < .12, (p, v) => { v && (v.stock.food += 2); emote(p, '!', 30); const it = pick(['반짝이는 돌', '낡은 동전', '주인 잃은 지갑', '오래된 반지']); return `길에서 ${을를(it)} ${R() < .5 ? '주웠다' : '주워 주인을 찾아 주었다'}`; }],
];
function personalDay(p) {
  const v = vilOf(p); if (!v) return;
  const e = eraIdx(v), a = ageOf(p);
  const had = p.lev || (p.lev = []), y = yearOf(day());
  if (W.levY !== y) { W.levY = y; const n = W.levN || (W.levN = {}); for (const k in n) { n[k] *= .5; if (n[k] < .2) delete n[k]; } }   // the world's memory of what just happened, halved each year
  const opts = []; LIFE_EVENTS.forEach(([e0, e1, a0, a1, ok], i) => { if (e >= e0 && e <= e1 && a >= a0 && a <= a1 && !had.includes(i) && ok(p, v)) opts.push(i); });   // nobody lives the same story twice
  if (!opts.length) return;
  const wt = opts.map(i => 1 / (1 + (W.levN[i] || 0) / 4)), tot = wt.reduce((a, b) => a + b, 0);   // what everyone just did is less likely next
  let roll = R() * tot, idx = opts[opts.length - 1]; for (let j = 0; j < opts.length; j++) { roll -= wt[j]; if (roll <= 0) { idx = opts[j]; break; } }
  const ev = LIFE_EVENTS[idx], text = ev[5](p, v); if (!text) return;
  had.push(idx); W.levN[idx] = (W.levN[idx] || 0) + 1;
  const own = text[0] === '§', t = own ? text.slice(1) : text;   // '§' marks a sentence about their things: "X의 집에…"
  life(p, t); remember(p, t, 2);
  addEvent('life', `${own ? p.name + '의' : 이가(p.name)} ${t.replace(/다$/, '다.')}`, { imp: 1, who: [p.id], v: v.id, x: p.x, y: p.y });
}

// a few words over their heads, so the village can be overheard
const TALK = {
  any: ['오늘 날씨 좋네', '배고프지 않아?', '어제 꿈을 꿨어', '애들이 많이 컸네', '요즘 어때?', '좀 쉬었다 하자', '저기 봐!', '별일 없지?'],
  rain: ['비가 그치질 않네', '우산이 있으면 좋을 텐데', '밭이 좀 젖겠어'], snow: ['손이 꽁꽁 얼었어', '눈사람 만들자', '장작 더 있나?'], 폭풍: ['바람이 무서워', '문 꼭 닫아'],
  hungry: ['배가 너무 고파', '창고에 뭐 좀 남았나?'], tired: ['졸려 죽겠어', '오늘은 일찍 자야지'],
  stone: ['사슴 발자국을 봤어', '불씨 꺼트리지 마', '저 산 너머엔 뭐가 있을까'], ancient: ['새 글자를 배웠어', '신전에 다녀왔어', '돌 쌓는 거 힘들다'],
  medieval: ['성벽이 더 높아졌네', '시장에 소금 들어왔대', '대장간 불이 밤새 켜져 있더라'], industrial: ['기차 시간 늦겠다', '공장 굴뚝 연기 봐', '신문 봤어?'],
  modern: ['회의가 길어지네', '전화 좀 해 줘', '퇴근하고 뭐 해?'], future: ['오늘 하늘 화면 예쁘다', '탑 꼭대기 가 봤어?', '기계가 다 알아서 해 주네'],
  love: ['오늘도 고마워', '같이 걸을래?', '보고 싶었어'], fight: ['네 탓이잖아!', '그만 좀 해!', '다시는 말 안 해'], quarrel: ['그건 아니지', '흥', '말이 안 통하네'],
  kids: ['술래잡기 하자!', '내가 먼저야!', '저기까지 달리기!', '벌레 잡았다!'], old: ['내가 젊었을 땐 말이야…', '허리가 쑤시는구먼', '옛날엔 여기 아무것도 없었지'],
};
function say(p, kind, delay = 0) {
  const v = vilOf(p), age = ageOf(p), w = W.weather === '비' ? 'rain' : W.weather === '눈' ? 'snow' : W.weather === '폭풍' ? '폭풍' : null;
  let pool = TALK[kind] || null;
  if (!pool) {
    const opts = [TALK.any, TALK[ERAS[eraIdx(v)]]];
    if (w) opts.push(TALK[w], TALK[w]); if (p.hunger < 30) opts.push(TALK.hungry); if (p.energy < 25) opts.push(TALK.tired);
    if (age < 13) opts.splice(0, opts.length, TALK.kids); else if (age >= 60 && R() < .5) opts.push(TALK.old, TALK.old);
    const news = (v && W.events.filter(e => e.v === v.id && e.imp >= 2).slice(-1)[0]);
    if (news && day() - news.d < 3 && R() < .35) { p.say = { t: `${news.text.split(/[.,—]/)[0].slice(0, 18)}…래`, n: 70, d: delay }; return; }
    pool = pick(opts.filter(Boolean));
  }
  p.say = { t: pick(pool), n: 70, d: delay };
}
function interact(a, b) {
  const compat = 1 - Math.abs(a.traits.social - b.traits.social) * .5 - Math.abs(a.traits.kind - b.traits.kind) * .5;
  const stressed = a.hunger < 25 || b.hunger < 25 || a.energy < 15;
  let d;
  if (stressed && R() < .3 + (1 - a.traits.kind) * .2) {
    d = -RI(6, 14); emote(a, '💢'); emote(b, '💢'); say(a, 'fight'); say(b, 'fight', 14);
    remember(a, `${과와(b.name)} 크게 다퉜다`, 2, b.id); remember(b, `${과와(a.name)} 크게 다퉜다`, 2, a.id);
  } else if (compat < .62 && R() < .14 + (1 - a.traits.kind) * .1) {
    d = -RI(3, 9); emote(a, '💢', 16); say(a, 'quarrel'); a.dir = b.x < a.x ? 2 : 1; b.dir = a.x < b.x ? 2 : 1;      // they turn their backs on each other
    if (R() < .3) { remember(a, `${과와(b.name)} 말다툼을 했다`, 1, b.id); if (R() < .4) makeRumor('fight', a, b, true); }
  } else {
    d = compat * 8 - 1.5 + a.traits.kind * 3 + (R() - .5) * 4; emote(a, '…', 18); emote(b, '…', 18);
    if (R() < .5) { const lovers = a.partner === b.id; say(a, lovers && R() < .6 ? 'love' : null); if (R() < .7) say(b, lovers && R() < .6 ? 'love' : null, 16); }
    if (R() < .15) remember(a, `${과와(b.name)} 즐겁게 이야기를 나눴다`, 1, b.id);
  }
  const [h0, h1] = addAff(a, b, d); const [g0, g1] = addAff(b, a, d * .85);
  a.social = clamp(a.social + 32, 0, 100); b.social = clamp(b.social + 28, 0, 100); a.lastTalk = b.id; b.lastTalk = a.id;
  // news travels from mouth to mouth
  for (const n of a.news) if (!b.news.includes(n) && R() < .5) b.news.push(n);
  for (const n of b.news) if (!a.news.includes(n) && R() < .5) a.news.push(n);
  // gossip, which grows in the telling
  for (const [x, y] of [[a, b], [b, a]]) { const h = (x.heard || []).slice(-4); for (const id of h) { const r = W.rumors.find(z => z.id === id); if (r && R() < .45) hearRumor(y, r, x); } }
  if ((a.sick > 0 && !b.sick && R() < .15) || (b.sick > 0 && !a.sick && R() < .15)) { const t = a.sick ? b : a; t.sick = RI(60, 160); t.severe = R() < .2; t.harm = '역병'; }
  // heart events (Stardew style): crossing 2 and 4 hearts
  for (const lvl of [2, 4]) if (h0 < lvl && h1 >= lvl && g1 >= lvl - 1) heartEvent(a, b, lvl);
}
const PLACES = ['물가에서', '모닥불 곁에서', '들꽃 핀 언덕에서', '나무 그늘 아래서', '해 지는 들판에서'];
function heartEvent(a, b, lvl) {
  // the same moment is felt from both sides; tell it once
  a.hearted = a.hearted || {}; b.hearted = b.hearted || {};
  if ((a.hearted[b.id] || 0) >= lvl || (b.hearted[a.id] || 0) >= lvl) return;
  a.hearted[b.id] = lvl; b.hearted[a.id] = lvl;
  const place = has(vilOf(a), 'fire') ? pick(PLACES) : pick(PLACES.filter(x => !x.includes('모닥불')));
  const text = lvl === 2 ? `♥ ${과와(a.name)} ${b.name}, ${place} 오래 이야기를 나누며 가까워졌다.` : `♥♥ ${과와(a.name)} ${b.name}, ${place} 서로에게 가장 소중한 사람이 되었다.`;
  addEvent('heart', text, { imp: 2, who: [a.id, b.id], v: a.vil, x: a.x, y: a.y });
  remember(a, `${b.name}${josa(b.name, '과', '와')} ${place} 함께한 시간`, 3, b.id); remember(b, `${a.name}${josa(a.name, '과', '와')} ${place} 함께한 시간`, 3, a.id);
  emote(a, '♥', 40); emote(b, '♥', 40);
}

// ---------- per tick ----------
function sheltered(p) {
  if (p.home >= 0) { const h = bldById(p.home); if (h && h.x === p.x && h.y === p.y) return true; }
  bldIdx(); return fires.some(b => dist(b.x, b.y, p.x, p.y) <= 3);
}
const TK = { season: 0, night: false, cold: 1 };
function updPerson(p) {
  p.fx = p.x; p.fy = p.y;
  if (p.emoteT > 0 && --p.emoteT === 0) p.emote = '';
  if (p.say) { if (p.say.d > 0) p.say.d--; else if (--p.say.n <= 0) p.say = null; }
  const sleeping = p.act && p.act.type === 'sleep' && p.act.at;
  const age = ageOf(p);
  p.hunger -= .17 * (p.preg ? 1.2 : 1) * (age < 14 ? .75 : 1) * TK.cold;
  if (!sleeping) p.energy -= .1;
  p.social -= .035 * (.5 + p.traits.social);
  if (p.hunger <= 0) { p.hunger = 0; p.health -= .28; p.harm = '굶주림'; }
  else if (p.hunger > 35 && p.energy > 15 && !p.sick) p.health = Math.min(100, p.health + .03);
  if (p.energy < 0) p.energy = 0; if (p.social < 0) p.social = 0;
  if (p.sick > 0) { p.sick--; const frail = age < 6 || age > 55 ? 1.5 : 1; p.health -= (p.cared ? .09 : .22) * (p.severe ? 2.4 : 1) * frail * (has(vilOf(p), 'medicine') ? .55 : 1) * (p.cared && fields().swamp[p.y * MAP_W + p.x] <= 6 ? .7 : 1); if (!p.sick) { p.cared = false; p.severe = false; remember(p, '앓던 병에서 회복했다', 2); } }
  const here = W.tile[p.y * MAP_W + p.x];
  if (TK.season === 3 && TK.night && !sheltered(p)) { p.health -= (W.active.harsh ? .14 : .05) * (here === T.SNOW ? 1.8 : 1); if (p.health < 60) p.harm = '추위'; }
  if (here === T.SNOW && !sleeping) p.hunger -= .03;
  if (here === T.DESERT && !TK.night && fields().water[p.y * MAP_W + p.x] > 4) { p.hunger -= .05; p.energy -= .06; if (p.energy < 10) { p.health -= .05; p.harm = '갈증'; } }
  if (here === T.SWAMP && !p.sick && R() < .0005) { p.sick = RI(60, 140); p.harm = '늪 열병'; remember(p, '늪에서 열병을 얻었다', 2); emote(p, '…', 40); }
  if (p.health <= 0) { die(p, p.harm || '알 수 없는 이유'); return; }
  if (p.train && p.train.on) {
    const rr = railById(p.train.r); if (!rr) { p.train = null; return; }
    const ti = rr.path[Math.max(0, Math.min(rr.path.length - 1, Math.round(rr.t)))]; p.x = ti % MAP_W; p.y = (ti / MAP_W) | 0; return;
  }
  if (!p.act) choose(p);
  const a = p.act; if (!a) return;
  if (!a.at) {
    if (a.type === 'social' && W.tick % 6 === p.id % 6) {     // the friend may have moved
      const q = byId(a.data.with);
      if (!q || !q.alive) { p.act = null; return; }
      if (dist(q.x, q.y, a.tx, a.ty) > (p.path && p.path.length > 6 ? 5 : 2)) { const np = findPath(p.x, p.y, q.x, q.y, 1500); if (np) { p.path = np; a.tx = q.x; a.ty = q.y; } }
      if (dist(p.x, p.y, q.x, q.y) <= 1) { a.at = true; p.path = []; }
    }
    if (a.type === 'hunt' && W.tick % 6 === p.id % 6) {
      const an = W.animals.find(x => x.id === a.data.aid && !x.dead);
      if (!an || W.tick - a.t0 > 60) { p.act = null; return; }
      if (dist(an.x, an.y, a.tx, a.ty) > 2) { const np = findPath(p.x, p.y, an.x, an.y, 1200); if (np) { p.path = np; a.tx = an.x; a.ty = an.y; } }
      if (dist(p.x, p.y, an.x, an.y) <= 1) { a.at = true; p.path = []; }
    }
    if (p.path && p.path.length) {
      const n = p.ride && RIDES[p.ride] ? ((p.ride === 'car' || p.ride === 'bus') && !W.road[p.y * MAP_W + p.x] ? 1 : RIDES[p.ride][0]) : 1;   // a car crawls across a field
      for (let k = 0; k < n && p.path.length; k++) {
        const [nx, ny] = p.path.shift();
        if (!passable(nx, ny)) { p.act = null; p.path = null; p.ride = null; return; }
        p.dir = ny > p.y ? 0 : ny < p.y ? 3 : nx < p.x ? 1 : 2; p.x = nx; p.y = ny; p.step++; p.moved = W.tick;
        { const wi = ny * MAP_W + nx; if (W.wear[wi] < 250) W.wear[wi]++; if (!W.road[wi] && W.wear[wi] >= 40 && W.bld[wi] < 0 && !W.farm[wi] && !W.railT[wi]) { W.road[wi] = 1; ephemeral.dirty.push(wi); } }
      }
      if (!p.path.length) { p.ride = null; if (!p.train) a.at = true; }
      return;
    }
    if (p.train && !p.train.on) { if (W.tick - a.t0 > TPD) { p.train = null; finishAct(p); } return; }   // on the platform, waiting
    a.at = true;
  }
  if (a.type === 'sleep') {
    p.energy = Math.min(100, p.energy + .85);
    if (W.tick % 30 === 0) emote(p, 'z', 20);
    const h = hour(); if ((h >= 5.5 + p.chrono && h < 20 && p.energy > 80) || (p.energy >= 100 && !isNight()) || p.hunger < 12) finishAct(p);
    return;
  }
  if (a.type === 'fest' && W.tick % 36 === p.id % 36 && R() < .6) { const f = vilOf(p)?.fest; if (f) emote(p, f.k === 'funeral' ? (kinOfDead(p, f) ? 'tear' : '…') : '♪', 20); }
  if ((a.type === 'gaze' || a.type === 'sitwater') && W.tick % 40 === p.id % 40) emote(p, p.grief > 0 ? 'tear' : '…', 20);
  if (W.tick - a.t0 > TPD * 1.5) { finishAct(p); return; }       // never get stuck
  if (--a.work <= 0) finishAct(p);
}

function kinOfDead(p, f) { return f.dead.some(id => { const d = byId(id); return d && kinOf(p, d); }); }
// ---------- the records room: kept as the world goes, since the dead are pruned ----------
function recordDeath(p, cause) {
  const S = W.stats = W.stats || { causes: {}, oldest: null, mostKids: null, deaths: 0 };
  const k = String(cause || '알 수 없음').replace(/\(.*\)/, '').trim().slice(0, 12); S.causes[k] = (S.causes[k] || 0) + 1; S.deaths++;
  const age = Math.floor(ageOf(p)), y = yearOf(day()), v = vilOf(p);
  if (!S.oldest || age > S.oldest.age) S.oldest = { id: p.id, name: p.name, age, y, vil: v ? v.name : '' };
  if (!S.mostKids || p.kids.length > S.mostKids.n) S.mostKids = { id: p.id, name: p.name, n: p.kids.length, y, vil: v ? v.name : '' };
}
// worlds saved before the records room: fill it from what is still known
function statsInit() {
  if (W.stats) return;
  W.stats = { causes: {}, oldest: null, mostKids: null, deaths: 0 };
  for (const p of W.people) if (!p.alive) recordDeathAt(p, p.cause, p.died);
  const peak = (W.years || []).reduce((a, y) => (!a || y.pop > a.pop ? y : a), null); if (peak) W.stats.peak = { n: peak.pop, y: peak.y };
}
function recordDeathAt(p, cause, d) {
  const S = W.stats; const k = String(cause || '알 수 없음').replace(/\(.*\)/, '').trim().slice(0, 12); S.causes[k] = (S.causes[k] || 0) + 1; S.deaths++;
  const age = Math.floor((d - p.born) / DPY), y = yearOf(d), v = W.vils.find(x => x.id === p.vil);
  if (!S.oldest || age > S.oldest.age) S.oldest = { id: p.id, name: p.name, age, y, vil: v ? v.name : '' };
  if (!S.mostKids || p.kids.length > S.mostKids.n) S.mostKids = { id: p.id, name: p.name, n: p.kids.length, y, vil: v ? v.name : '' };
}
function statsYear() {
  const S = W.stats = W.stats || { causes: {}, oldest: null, mostKids: null, deaths: 0 }, n = alive().length, y = yearOf(day());
  if (!S.peak || n > S.peak.n) S.peak = { n, y };
  for (const v of W.vils) if (v.alive) { const m = members(v).length; if (!S.bigVil || m > S.bigVil.n) S.bigVil = { name: v.name, n: m, y }; }
  const wars = {}; for (const w of W.wars) for (const id of [w.a, w.b]) wars[id] = (wars[id] || 0) + 1;
  const top = Object.entries(wars).sort((a, b) => b[1] - a[1])[0]; if (top) { const v = W.vils.find(x => x.id === +top[0]); S.warVil = { name: v ? v.name : '?', n: top[1] }; }
}
// ---------- childhood: first words, first friend, letters, a scraped knee, a small dream ----------
const at = (p, y) => day() - p.born === y * DPY;   // exactly one day: the birthday
function childhood(p, age) {
  const v = vilOf(p); if (!v) return;
  if (at(p, 1) && R() < .8) { const m = byId(p.parents.find(id => byId(id)?.sex === 'f')), f = byId(p.parents.find(id => byId(id)?.sex === 'm')); const w = pick([m && '엄마', f && '아빠', '맘마', '멍멍', '불'].filter(Boolean)); life(p, `첫마디는 '${w}'`); if (m && w === '엄마') remember(m, `${이가(p.name)} 처음으로 엄마라고 불렀다`, 3, p.id); }
  if (at(p, 6)) {
    const pals = members(v).filter(q => q !== p && ageOf(q) >= 4 && ageOf(q) < 10);
    const f = pals.sort((a, b) => (b.rel[p.id] || 0) - (a.rel[p.id] || 0) || R() - .5)[0];
    if (f) { life(p, `${과와(f.name)} 단짝이 됨`); addAff(p, f, 20); addAff(f, p, 18); remember(p, `${과와(f.name)} 해 질 때까지 뛰어놀았다`, 2, f.id); }
  }
  if (at(p, 8) && has(v, 'writing')) { const t = members(v).find(q => q.job === 'teacher'); life(p, t ? `${t.name} ${jobName(t)}에게 글을 깨침` : '어깨너머로 글을 깨침'); if (t) addAff(p, t, 8); }
  if (at(p, 9) && R() < .35) { const what = pick(['나무에서 떨어져 무릎이 깨짐', '강가에서 길을 잃었다 밤늦게 돌아옴', '몰래 부엌의 꿀을 훔쳐 먹다 들킴', '처음으로 혼자 물고기를 잡음', '들개에게 쫓겨 울며 돌아옴']); life(p, what); }
  if (at(p, 11) && R() < .5) {
    const v2 = vilOf(p), hero = (W.heroes || []).find(h => h.vil === v2.id);
    const dream = pick(['탐험가', '상인', '지도자', '이야기꾼', jobName({ job: pick(['healer', 'teacher', 'smith']), vil: p.vil })]);
    const want = hero && R() < .5 ? `${hero.name} 같은 사람이 되고 싶어 함` : `커서 ${이가(dream)} 되고 싶어 함`;
    life(p, want);
  }
}
// ---------- one family line, followed through the generations ----------
function setLine(id) {
  const p = byId(id); if (!p || !p.alive) { W.line = null; return; }
  W.line = { id, gen: 1, ids: [id], start: day(), root: id };
}
function passLine(p) {
  const L = W.line; if (!L || L.id !== p.id) return;
  const live = (ids) => ids.map(byId).filter(q => q && q.alive);
  const kids = live(p.kids).sort((a, b) => a.born - b.born), grand = live(p.kids.flatMap(k => (byId(k) || { kids: [] }).kids)).sort((a, b) => a.born - b.born);
  const sibs = live(p.parents.flatMap(x => (byId(x) || { kids: [] }).kids)).filter(q => q.id !== p.id), mate = live([p.partner]);
  const kin = p.clan ? alive().filter(q => q.clan === p.clan && ageOf(q) >= 10).sort((a, b) => a.born - b.born) : [];
  const pickFrom = [[kids, (q) => q.sex === 'm' ? '아들' : '딸'], [grand, (q) => q.sex === 'm' ? '손자' : '손녀'], [mate, () => '남은 짝'], [sibs, () => '형제'], [kin, () => '같은 가문의']];
  for (const [list, word] of pickFrom) {
    const h = list.find(q => ageOf(q) >= 14) || list[0];
    if (!h) continue;
    L.id = h.id; L.ids.push(h.id); L.how = (L.how || ['처음']).concat(word(h)); if (list === kids || list === grand) L.gen++;
    addEvent('line', `${p.name}의 이야기는 ${word(h)} ${h.name}에게 이어진다. (${L.gen}대째)`, { imp: 3, who: [h.id, p.id], v: h.vil, x: h.x, y: h.y });
    return;
  }
  addEvent('line', `${p.name}${josa(p.name, '과', '와')} 함께 ${byId(L.root) ? byId(L.root).name + '에서 시작된 ' : ''}이야기 한 줄기가 끝났다. ${L.gen}대, ${Math.floor((day() - L.start) / DPY)}년의 이야기였다.`, { imp: 3, who: [p.id] });
  L.over = true; L.end = day();
  W.lines = (W.lines || []).concat({ ...L, ids: L.ids.slice() }).slice(-6);
}
function die(p, cause, o = {}) {
  if (!p.alive) return;
  p.alive = false; p.died = day(); p.cause = cause; p.act = null; p.path = null; bump(); clanDeath(p); heroCheck(p);
  recordDeath(p, cause); feudOnDeath(p); successionOnDeath(p);
  passLine(p);
  const v = vilOf(p), age = Math.floor(ageOf(p));
  const causes = [];
  if (cause === '굶주림' && v && v.famine) causes.push(v.famine);
  if (cause === '역병' && W.active.plague) causes.push(W.active.plague.id);
  if (cause === '추위' && W.active.harsh) causes.push(W.active.harsh.id);
  if ((cause === '늑대' || cause === '곰') && W.events.length) { const e = [...W.events].reverse().find(e => (e.type === 'wolf' || e.type === 'bear') && e.who.includes(p.id)); if (e) causes.push(e.id); }
  if (o.cause) causes.push(o.cause);
  const words = { '매연': '매캐한 연기 속에', '갈증': '목마름 끝에', '늪 열병': '늪 열병으로', '굶주림': '굶주림 끝에', '역병': '역병으로', '추위': '혹독한 추위 속에', '노환': '천수를 누리고', '부상': '부상을 이기지 못하고', '늑대': '늑대에게 물린 상처로', '곰': '곰에게 입은 상처로', '결투': '결투에서 입은 상처로', '전쟁': '싸움터에서', '익사': '거센 물살에 휩쓸려', '사고': '뜻밖의 사고로', '실종': '' };
  const isLeader = v && v.leader === p.id;
  const pl = placeNear(p.x, p.y);
  const text = cause === '실종' ? `숲으로 사라진 ${p.name}의 소식은 끝내 들려오지 않았다.` : `${isLeader ? v.name + '의 ' + leaderTitle(v) + ' ' : ''}${이가(disp(p))} ${words[cause] || ''} 세상을 떠났다. (${age}세)${pl ? ` — ${pl.name} 근처` : ''}`;
  const de = addEvent('death', text, { imp: isLeader || age < 6 && cause !== '노환' ? 3 : 2, who: [p.id], v: p.vil, causes, x: p.x, y: p.y });
  life(p, cause === '실종' ? '숲으로 사라짐' : `${words[cause] || ''} 세상을 떠남 (${age}세)`);
  if (v) { v.stock.food += p.inv.food; v.stock.wood += p.inv.wood; if (isLeader) v.leader = -1; v.deadPop++; }
  // the dead keep a place among the living
  if (p.dream && p.dream.st === 'on') p.dream.st = 'unmet';
  p.story = lifeStory(p);
  const g = cause !== '실종' && cause !== '익사' ? makeGrave(p) : null;
  if (g && v) { p.epitaph = g.text; startFest(v, 'funeral', g.x, g.y, 9, 11.5, { dead: [p.id] }); }
  else p.epitaph = epitaph(p);
  if (p.habit && p.habit.n >= 15) later({ d: day() + 1, k: 'absence', text: `${HABITS[p.habit.k].desc}던 ${p.name}의 모습이 오늘은 보이지 않는다.`, who: [p.id], vil: p.vil, x: p.habit.x, y: p.habit.y });
  if (cause === '역병' && v && R() < .35) makeRumor('curse', p, null, true);
  for (const q of W.people) {
    if (!q.alive) continue;
    const kin = q.partner === p.id || q.kids.includes(p.id) || p.kids.includes(q.id);
    const sib = !kin && p.parents.length && p.parents.some(x => q.parents.includes(x));
    if (kin || sib || aff(q, p) >= 50) {
      q.social = Math.max(0, q.social - 30); remember(q, `${이가(p.name)} 세상을 떠났다`, kin ? 3 : 2, p.id); emote(q, 'tear', 60);
      if (kin) life(q, `${q.partner === p.id ? '배우자' : p.kids.includes(q.id) ? (p.sex === 'm' ? '아버지' : '어머니') : '자식'} ${을를(p.name)} 잃음`);
      if (sib) life(q, `${p.sex === 'm' ? '형제' : '자매'} ${을를(p.name)} 잃음`);
      const gl = q.partner === p.id ? RI(14, 22) : kin ? RI(8, 14) : sib ? RI(5, 9) : RI(2, 4);
      if (gl > q.grief) { q.grief = gl; q.griefFor = p.id; }
      if (q.partner === p.id) { q.partner = -1; q.widowOf = p.id; }
    }
  }
  return de;
}

// ---------- per day ----------
// ---------- roads & railways ----------
// a road appears where feet keep passing and fades when nobody walks there any more
function roadsDay() {
  for (let i = 0; i < W.wear.length; i++) {
    const w = W.wear[i]; if (!w) continue;
    W.wear[i] = w > 2 ? Math.floor(w * .97) : 0;
    if (W.road[i] && W.wear[i] < 12 && !W.railT[i]) { W.road[i] = 0; ephemeral.dirty.push(i); }
  }
}
const railLinked = (a, b) => W.rails.some(r => r.done && ((r.a === a.id && r.b === b.id) || (r.a === b.id && r.b === a.id)));
const stationOf = (v) => W.blds.find(b => b.vil === v.id && b.type === 'station');
function railsDay() {
  // plan: two stations that get along and are not yet joined
  for (const v of W.vils) {
    if (!v.alive || R() > .08) continue;
    const sa = stationOf(v); if (!sa) continue;
    const cands = W.vils.filter(o => o !== v && o.alive && stationOf(o) && relation(v, o) >= 0 && dist(o.x, o.y, v.x, v.y) <= 80 && !W.rails.some(r => (r.a === v.id && r.b === o.id) || (r.a === o.id && r.b === v.id)));
    if (!cands.length) continue;
    const o = cands.sort((a, b) => dist(a.x, a.y, v.x, v.y) - dist(b.x, b.y, v.x, v.y))[0], sb = stationOf(o);
    if (v.stock.wood < 15 || v.stock.stone < 10) continue;
    const path = findPath(sa.x, sa.y, sb.x, sb.y, 30000); if (!path || path.length < 4 || path.length > 140) continue;
    v.stock.wood -= 15; v.stock.stone -= 10;
    const line = [idx(sa.x, sa.y)].concat(path.map(([x, y]) => idx(x, y)));
    W.rails.push({ id: ++W.railId, a: v.id, b: o.id, path: line, laid: 0, done: false, t: 0, dir: 1, d0: day() });
    addEvent('rail', `${v.name}${josa(v.name, '과', '와')} ${o.name} 사이에 철길을 놓기 시작했다. 침목 ${line.length}개가 필요하다.`, { imp: 2, v: v.id, x: v.x, y: v.y });
  }
  // build: a few sleepers a day from each end
  for (const r of W.rails) {
    if (r.done || r.broken) continue;
    const a = W.vils.find(v => v.id === r.a), b = W.vils.find(v => v.id === r.b);
    if (!a || !b || !a.alive || !b.alive) continue;
    const workers = Math.min(6, Math.floor((members(a).length + members(b).length) / 8)) + 2;
    for (let k = 0; k < workers && r.laid < r.path.length; k++) { const i = r.path[r.laid++]; W.railT[i] = 1; ephemeral.dirty.push(i); }
    if (r.laid >= r.path.length) {
      r.done = true;
      a.base[b.id] = (a.base[b.id] || 0) + 10; b.base[a.id] = (b.base[a.id] || 0) + 10;
      addEvent('rail', `🚂 ${a.name}${josa(a.name, '과', '와')} ${을를(b.name)} 잇는 철도가 개통되었다. 첫 기차가 기적을 울리며 달렸다.`, { imp: 3, v: a.id, x: a.x, y: a.y });
      for (const p of members(a).concat(members(b))) if (R() < .3) { remember(p, '첫 기차가 들어오는 것을 보았다', 2); emote(p, '!', 40); }
    }
  }
}
// trains run along finished lines; arriving brings goods and news
const TRAIN_SPEED = 1.6;   // tiles per tick: a walker manages one
function trainsTick() {
  for (const r of W.rails) {
    if (!r.done) continue;
    if (W.tick % 72 === r.id % 72) {   // someone has to drive it: a railwayman from a town on the line
      const st = railStops(r).map(x => x.v), drv = alive().find(q => q.job === 'rail' && st.includes(q.vil));
      r.idle = !drv; r.drv = drv ? drv.id : -1;
    }
    if (r.idle) continue;
    if (r.wait > 0) { r.wait--; continue; }   // at the platform: doors open
    const stops = railStops(r), end = r.path.length - 1;
    const next = r.dir > 0 ? stops.find(x => x.i > r.t + .001) : stops.slice().reverse().find(x => x.i < r.t - .001);
    r.t += r.dir * (W.active.blizzard ? .7 : TRAIN_SPEED);
    if (!next) { r.t = Math.max(0, Math.min(end, r.t)); r.dir *= -1; continue; }
    if ((r.dir > 0 && r.t >= next.i) || (r.dir < 0 && r.t <= next.i)) {
      r.t = next.i; r.wait = next.i === 0 || next.i === end ? 18 : 10;
      if (next.i === 0 || next.i === end) r.dir = next.i === 0 ? 1 : -1;
      serveStop(r, next, stops);
    }
  }
}
// where a line stops: both ends, and any town it passes close by
function railStops(r) {
  if (r.stops && r.stopsD === (day() / DPY | 0)) return r.stops;
  const end = r.path.length - 1, out = [{ i: 0, v: r.a }, { i: end, v: r.b }];
  for (const v of W.vils) {
    if (!v.alive || v.id === r.a || v.id === r.b) continue;
    let bi = -1, bd = 6; for (let i = 3; i < end - 3; i += 2) { const t = r.path[i], d = dist(t % MAP_W, (t / MAP_W) | 0, v.x, v.y); if (d < bd) { bd = d; bi = i; } }
    if (bi >= 0) out.push({ i: bi, v: v.id });
  }
  r.stops = out.sort((a, b) => a.i - b.i); r.stopsD = day() / DPY | 0; return r.stops;
}
function serveStop(r, st, stops) {
  const end = r.path.length - 1, goDir = st.i === 0 ? 1 : st.i === end ? -1 : r.dir; let off = 0, on = 0;
  const sx = r.path[st.i] % MAP_W, sy = (r.path[st.i] / MAP_W) | 0;
  for (const q of alive()) {
    if (!q.train || q.train.r !== r.id) continue;
    if (q.train.to == null) q.train.to = q.train.from === 0 ? end : 0;
    if (q.train.on && q.train.to === st.i) {      // step off and walk on to wherever they were going
      q.train = null; off++; q.x = sx; q.y = sy; q.fx = q.x; q.fy = q.y; q.trips = (q.trips || 0) + 1;
      if (q.act) { const np = findPath(q.x, q.y, q.act.tx, q.act.ty, 2500); if (np) q.path = np; else q.act.at = true; }
      if (q.trips === 1) life(q, '처음으로 기차를 탐');
    } else if (!q.train.on && q.train.from === st.i && Math.sign(q.train.to - st.i) === goDir && dist(q.x, q.y, sx, sy) <= 2) { q.train.on = true; on++; q.coin = Math.max(0, (q.coin || 0) - 1); }
  }
  r.pax = (r.pax || 0) + on; r.now = (r.now || 0) + on - off; if (r.now < 0) r.now = 0;
  const to = W.vils.find(v => v.id === st.v), prev = r.lastStop != null ? W.vils.find(v => v.id === r.lastStop) : null; r.lastStop = st.v;
  if (prev && to && prev !== to && prev.alive && to.alive) {
    // freight: food flows from plenty to want
    const pf = perCap(prev), pt = perCap(to);
    if (pf > pt + 1) { const move = Math.min(prev.stock.food * .08, 30); prev.stock.food -= move; to.stock.food += move; r.cargo = (r.cargo || 0) + move; }
    for (const k of prev.tech) if (!has(to, k) && R() < .15) { to.tech.push(k); addEvent('spread', `기차를 타고 온 ${prev.name} 사람들에게서 ${이가(to.name)} ${TECH[k].name}${josa(TECH[k].name, '을', '를')} 배웠다.`, { imp: 2, v: to.id, x: to.x, y: to.y }); break; }
    to.base[prev.id] = Math.min(60, (to.base[prev.id] || 0) + .3);
  }
}
function tidyDay() {
  if (W.clanRel && day() % DPY === 0) for (const k in W.clanRel) { const r = W.clanRel[k]; if (r.feud && day() - r.feud.d > DPY * 50) { r.feud = null; const [a, b] = k.split('-').map(Number), A = W.clans.find(c => c.id === a), B = W.clans.find(c => c.id === b); if (A && B) addEvent('clan', `오십 년이 흘렀다. ${A.name} 가문과 ${B.name} 가문의 젊은이들은 왜 서로를 미워해야 하는지 더는 알지 못했다.`, { imp: 2 }); } }
  for (const v of W.vils) {
    if (!v.alive) continue;
    // feelings between places fade a little every year unless something renews them, so they never pin at the top
    const fade = day() % DPY === 0 ? .93 : 1;
    for (const k in v.base) { const b = v.base[k] * fade; v.base[k] = b > 100 ? 100 : b < -100 ? -100 : b; }
    const n = members(v).length;
    v.stock.wood = Math.min(v.stock.wood, 60 + n * 10);
    v.stock.stone = Math.min(v.stock.stone, 40 + n * 8);
  }
}
// ---------- the price of progress: smoke, lost forests, and later the will to plant them again ----------
function heroDays() {
  for (const h of W.heroes || []) {
    if ((day() - h.d) % DPY || day() === h.d) continue;
    const v = W.vils.find(x => x.id === h.vil); if (!v || !v.alive) continue;
    const yrs = Math.round((day() - h.d) / DPY);
    for (const p of members(v)) if (R() < .15) remember(p, `${h.name}을 기리는 날이었다`, 1);
    if (yrs % 10 === 0) addEvent('hero', `${v.name} 사람들이 ${h.name}을(를) 기리는 날을 맞았다. 그가 세상을 떠난 지 ${yrs}년.`.replace('을(를)', josa(h.name, '을', '를')), { imp: yrs >= 50 ? 3 : 2, who: [h.id], v: v.id, x: v.x, y: v.y });
  }
}
function envDay() {
  let woodsN = 0; for (let i = 0; i < W.tile.length; i++) if (woods(W.tile[i])) woodsN++;
  if (W.forest0 == null) W.forest0 = woodsN;
  const live = W.vils.filter(v => v.alive), vm = new Map(live.map(v => [v.id, v]));
  let factories = 0; for (const b of W.blds) if (b.type === 'factory' && vm.has(b.vil)) { const e = eraIdx(vm.get(b.vil)); factories += e >= 5 ? .1 : e >= 4 ? .5 : 1; }
  const ind = live.filter(v => eraIdx(v) === 3).length, clean = live.some(v => eraIdx(v) >= 5);
  const before = W.smog || 0;
  // smoke in from chimneys, out with wind, rain and trees: it settles where the two balance
  W.smog = Math.max(0, Math.min(100, before + Math.min(2, factories * .045) + ind * .01 - before * .02 - (clean ? .6 : 0) - woodsN / Math.max(1, W.forest0) * .1));
  const forest = woodsN / Math.max(1, W.forest0);
  if (before < 40 && W.smog >= 40) addEvent('smog', '공장 굴뚝의 연기가 하늘을 덮었다. 빨래가 잿빛으로 마르고, 기침하는 사람이 늘었다.', { imp: 3 });
  if (before >= 25 && W.smog < 15 && W.smogSeen) addEvent('smog', '오랜만에 하늘이 다시 파래졌다. 아이들이 처음 보는 맑은 하늘이라며 뛰어다녔다.', { imp: 2 });
  if (W.smog >= 40) W.smogSeen = true;
  if (!W.forestWarn && forest < .55 && live.some(v => eraIdx(v) >= 2)) { W.forestWarn = true; addEvent('forest', '숲이 예전의 절반밖에 남지 않았다. 늙은 나무꾼들은 어릴 적 숲이 얼마나 깊었는지 이야기했다.', { imp: 3 }); }
  // smoke makes the weak cough
  if (W.smog > 30) for (const v of live) if (eraIdx(v) >= 3) for (const p of members(v)) if (!p.sick && R() < W.smog / 30000 * (ageOf(p) < 6 || ageOf(p) > 60 ? 2 : 1)) { p.sick = RI(40, 100); p.harm = '매연'; remember(p, '매캐한 연기에 기침이 멈추지 않는다', 1); }
  // modern towns plant trees when the air or the forests suffer
  for (const v of live) {
    if (eraIdx(v) < 4 || !(W.smog > 25 || forest < .7) || R() > .15) continue;
    let n = 0;
    for (let k = 0; k < 30 && n < 4; k++) {
      const x = v.x + RI(-9, 9), y = v.y + RI(-9, 9); if (!inb(x, y)) continue; const i = idx(x, y);
      if (!grassy(W.tile[i]) || W.bld[i] >= 0 || W.farm[i] || W.road[i] || W.railT[i] || dist(x, y, v.x, v.y) < 3) continue;
      W.saplings = W.saplings || []; if (W.saplings.some(sp => sp.i === i)) continue;
      W.saplings.push({ i, p: -1, d: day() }); later({ d: day() + DPY * RI(2, 4), k: 'grove', i }); n++;
    }
    if (n && !v.greenDay) { v.greenDay = true; const first = !W.greenFirst; W.greenFirst = true; addEvent('green', first ? `${v.name} 사람들이 세상에서 처음으로 '나무 심는 날'을 정했다. 아이들 손에 묘목이 하나씩 들렸다.` : `${v.name}도 나무 심는 날을 정했다.`, { imp: first ? 3 : 1, v: v.id, x: v.x, y: v.y }); }
  }
}
// ---------- what the people of this world have seen: the map starts as their small valley and opens as they walk ----------
function reveal(x, y, r) {
  if (!W.seen) return; const r2 = r * r;
  for (let dy = -r; dy <= r; dy++) { const yy = y + dy; if (yy < 0 || yy >= MAP_H) continue; for (let dx = -r; dx <= r; dx++) { const xx = x + dx; if (xx < 0 || xx >= MAP_W || dx * dx + dy * dy > r2) continue; W.seen[yy * MAP_W + xx] = 1; } }
}
function seenDay() {
  if (!W.seen) return;
  for (const v of W.vils) if (v.alive) reveal(v.x, v.y, townR(v) + 6);
  for (const p of alive()) reveal(p.x, p.y, p.job === 'explore' || p.job === 'trade' ? 7 : 4);
}
function newDay() {
  seenDay(); openingDay(); crisisDay(); endingDay(); scenarioDay(); if (day() % 4 === 0) { milesDay(); } sagaDay();
  tidyDay(); envDay(); heroDays(); graceDay();
  if (day() % DPY === 0) { pruneDead(); reshape(); }
  roadsDay(); railsDay();
  const d = day(), s = seasonOf(d);
  if (d % DPS === 0) {
    ephemeral.dirty.push(-1);                                      // whole map changes colour
    if (W.active.drought && d >= W.active.drought.until) { addEvent('weather', '긴 가뭄이 끝나고 마침내 비가 내렸다.', { imp: 2, causes: [W.active.drought.id] }); W.active.drought = null; }
    if (W.active.bounty && d >= W.active.bounty.until) W.active.bounty = null;
    if (s !== 3 && W.active.harsh) W.active.harsh = null;
    if (W.active.plague && d >= W.active.plague.until) W.active.plague = null;
    if (W.active.locust && d >= W.active.locust.until) W.active.locust = null;
  }
  if (d % DPY === 0 && d > 0) yearEnd(yearOf(d) - 1);
  // weather
  const rainP = [.35, .25, .3, .0][s] * (W.active.drought ? .15 : 1);
  W.weather = s === 3 ? (R() < .45 ? '눈' : R() < .5 ? '흐림' : '맑음') : R() < rainP ? (s === 1 && R() < .2 ? '폭풍' : '비') : R() < .3 ? '흐림' : '맑음';
  if (W.stormUntil > day()) W.weather = '폭풍';
  if (W.weather === '비' || W.weather === '폭풍') W.lastRain = day();
  const rain = W.weather === '비' || W.weather === '폭풍';
  // nature regrows
  for (let i = 0; i < W.tile.length; i++) {
    if (W.bush[i] && W.berry[i] < 4) {
      const g = [.3, .28, .14, 0][s] * (rain ? 1.3 : 1) * (W.active.drought ? .25 : 1) * (W.active.bounty ? 2 : 1) * climMul() * (W.active.ash ? .6 : 1);
      if (R() < g) { W.berry[i]++; ephemeral.dirty.push(i); }
    }
    if (W.fish[i] < 2 && (W.fish[i] > 0 || nearWater(i % MAP_W, (i / MAP_W) | 0)) && R() < (W.active.drought ? .05 : seasonOf(day()) === 3 ? .08 : .2)) W.fish[i]++;
    if (W.stump[i] > 0 && --W.stump[i] === 0 && grassy(W.tile[i]) && W.bld[i] < 0 && !W.farm[i]) { setTile(i, T.FOREST); W.wood[i] = 3; }
    else if (woods(W.tile[i]) && W.wood[i] < (W.tile[i] === T.JUNGLE ? 8 : 6) && R() < .04) W.wood[i]++;
    else if (grassy(W.tile[i]) && !W.bush[i] && W.bld[i] < 0 && !W.farm[i] && s === 0 && R() < .0025) { W.bush[i] = 1; W.berry[i] = 1; ephemeral.dirty.push(i); }
    const f = W.farm[i];
    if (f) {
      if (f.st === 'sown') {
        const g = [10, 15, 9, 0][s] * (rain ? 1.3 : 1) * (W.active.drought ? .2 : 1) * (f.tend ? 1.25 : .8) * (W.active.bounty ? 1.3 : 1) * climMul() * (W.active.ash ? .5 : 1) * (W.active.locust ? .3 : 1);
        f.g += g; f.tend = false; if (f.g >= 100) f.st = 'ripe'; ephemeral.dirty.push(i);
        if (s === 3) { f.st = 'plowed'; f.g = 0; }
      } else if (f.st === 'ripe' && s === 3 && R() < .3) { f.st = 'plowed'; f.g = 0; ephemeral.dirty.push(i); }
    }
  }
  // stores have limits: what doesn't fit rots away
  for (const v of W.vils) if (!v.alive) continue; else {
    const n = Math.max(1, members(v).length), granary = W.blds.some(b => b.vil === v.id && b.type === 'granary');
    const cap = n * (granary ? 10 : 6) * (1 + eraIdx(v) * .35) + 8;
    v.stock.food *= granary ? .985 : .96; if (v.stock.food > cap) v.stock.food -= (v.stock.food - cap) * .35;
    const wcap = 25 + v.queue.reduce((a, q) => a + (q.started ? 0 : q.wood + 2), 0); if (v.stock.wood > wcap) v.stock.wood -= (v.stock.wood - wcap) * .2;
  }
  // people
  for (const p of W.people) {
    if (!p.alive) continue;
    const age = ageOf(p);
    if (p.youth > 0) p.youth--; else if (age >= 55 && R() < Math.pow((age - 55) / 28, 3) * .25 + .0015) { die(p, '노환'); continue; }
    if (p.preg > 0 && --p.preg === 0) birth(p);
    if ((p.id + d) % 6 === 0) reflect(p);
    if (age < 14) childhood(p, age);
    if (day() - p.born === 14 * DPY) { life(p, '어른이 됨'); }
    if (day() - p.born === 45 * DPY) life(p, '머리에 흰 서리가 내리기 시작함');
  }
  if (W.active.plague) for (const p of W.people) if (p.alive && p.sick > 0 && R() < (tabooOf(vilOf(p), 'bury') ? .24 : .35) * (has(vilOf(p), 'medicine') ? .7 : 1)) {
    const q = pick(members(vilOf(p)) || []); if (q && !q.sick && q !== p) { q.sick = RI(80, 200); q.severe = R() < .25; q.harm = '역병'; }
  }
  for (const v of W.vils) if (v.alive) villageDay(v);
  lifeDay();
  courtship();
  storyteller();
  if (d % 2 === 0) { W.pop.push([d, alive().length, W.vils.filter(v => v.alive).length]); if (W.pop.length > 800) W.pop.splice(0, 2).length; }
  if (!alive().length && !W.extinct) { W.extinct = true; addEvent('end', '마지막 사람이 숨을 거두었다. 세계는 다시 고요해졌다.', { imp: 3 }); }
}

// ---------- clans: a family name handed down, so a crowd still has houses to follow ----------
const CLAN_A = ['한', '윤', '설', '도', '마', '라', '엘', '카', '로', '세', '아', '바', '오', '하', '미', '소', '루', '진', '온', '벨', '모', '타', '이', '누'];
const CLAN_B = ['로', '린', '하', '벤', '솔', '마', '덴', '란', '온', '가', '르', '사', '윈', '레', '단', '호'];
function newClan(founder) {
  let name = ''; for (let k = 0; k < 30; k++) { name = pick(CLAN_A) + pick(CLAN_B); if (!W.clans.some(c => c.name === name)) break; }
  const c = { id: ++W.cid, name, founder: founder ? founder.id : -1, v: founder ? founder.vil : -1, d: day(), fame: 0, leaders: 0, out: false };
  W.clans.push(c); return c.id;
}
const clanOf = (p) => p && W.clans ? W.clans.find(c => c.id === p.clan) : null;
const clanName = (p) => { const c = clanOf(p); return c ? c.name : ''; };
function clanFame(p, n, why) {
  const c = clanOf(p); if (!c) return; c.fame += n;
  if (why === 'leader') {
    c.leaders++;
    if (c.leaders === 3 || c.leaders === 5 || c.leaders === 10) addEvent('clan', `${c.name} 가문에서 ${c.leaders}번째 지도자가 나왔다. 사람들은 그 집안을 우러러보기 시작했다.`, { imp: 2, who: [p.id], v: p.vil, x: p.x, y: p.y });
  }
}
const ckey = (a, b) => a < b ? a + '-' + b : b + '-' + a;
function clanTie(p, q) {
  if (!p.clan || !q.clan || p.clan === q.clan) return;
  W.clanRel = W.clanRel || {}; const k = ckey(p.clan, q.clan), r = W.clanRel[k] = W.clanRel[k] || { ties: 0, feud: null };
  const A = W.clans.find(c => c.id === p.clan), B = W.clans.find(c => c.id === q.clan); if (!A || !B) return;
  if (r.feud) {
    r.feud = null;
    addEvent('clan', `원수였던 ${A.name} 가문의 ${과와(p.name)} ${B.name} 가문의 ${q.name}, 집안의 반대를 무릅쓰고 혼인했다. 대를 이어 온 원한이 그날로 풀렸다.`, { imp: 3, who: [p.id, q.id], v: p.vil, x: p.x, y: p.y });
    return;
  }
  r.ties++;
  if (r.ties === 2) addEvent('clan', `${A.name} 가문과 ${B.name} 가문이 두 번째 혼인으로 맺어졌다. 두 집안은 서로를 사돈 가문이라 부르게 되었다.`, { imp: 2, who: [p.id, q.id], v: p.vil, x: p.x, y: p.y });
}
function clanFeud(dead, killer, why) {
  if (!dead.clan || !killer.clan || dead.clan === killer.clan) return;
  W.clanRel = W.clanRel || {}; const k = ckey(dead.clan, killer.clan), r = W.clanRel[k] = W.clanRel[k] || { ties: 0, feud: null };
  if (r.feud) return;
  const A = W.clans.find(c => c.id === dead.clan), B = W.clans.find(c => c.id === killer.clan); if (!A || !B) return;
  r.feud = { d: day(), why }; r.ties = 0;
  addEvent('clan', `${A.name} 가문은 ${why}을(를) 잊지 않기로 했다. ${A.name} 가문과 ${B.name} 가문은 대를 이어 원수가 되었다.`.replace('을(를)', josa(why, '을', '를')), { imp: 3, who: [dead.id, killer.id], v: dead.vil, x: dead.x, y: dead.y });
}
const clanRelOf = (p, q) => (p.clan && q.clan && p.clan !== q.clan && W.clanRel) ? W.clanRel[ckey(p.clan, q.clan)] : null;
// heroes: a statue near home, a day of remembrance, and newborns named after them
function heroCheck(p) {
  if (ageOf(p) < 25) return;
  const big = W.events.filter(e => e.imp >= 3 && e.who.includes(p.id)).length;
  const v = vilOf(p); if (!v || !v.alive) return;
  const led = W.vils.some(v => (v.pastLeaders || []).includes(p.id)) || W.vils.some(v => v.leader === p.id);
  const score = big + (p.nick ? 2 : 0) + (led ? 1 : 0);
  if (score < 5) return;
  W.heroes = W.heroes || []; if (W.heroes.some(h => h.id === p.id)) return;
  // a hero is rare: one per place a generation, and the world remembers only so many at once
  if (W.heroes.some(h => h.vil === v.id && day() - h.d < DPY * 25)) return;
  if (W.heroes.filter(h => day() - h.d < DPY * 10).length >= 2) return;
  if (W.heroes.filter(h => day() - h.d < DPY * 100).length >= 12) return;   // a century remembers a dozen at most
  const hero = { id: p.id, name: p.nick ? `${p.nick} ${p.name}` : p.name, vil: v.id, d: day(), stat: -1, clan: p.clan };
  W.heroes.push(hero); clanFame(p, 2, 'hero');
  later({ d: day() + RI(6, 18), k: 'statue', p: p.id });
}
function clanDeath(p) {
  const c = clanOf(p); if (!c || c.out) return;
  if (alive().some(q => q.clan === c.id)) return;
  c.out = true; c.endD = day();
  const age = Math.floor((day() - c.d) / DPY);
  if (age >= 20 || c.fame >= 3) addEvent('clan', `${c.name} 가문의 마지막 사람 ${이가(p.name)} 세상을 떠났다. ${age}년을 이어 온 이름이 끊겼다.`, { imp: 2, who: [p.id], v: p.vil, x: p.x, y: p.y });
}
function birth(m, twin) {
  const f = byId(m.partner) || byId(m.lastPartner);
  const v = vilOf(m);
  const c = makePerson({ x: m.x, y: m.y, vil: m.vil, parents: f ? [m, f] : [m, m], age: 0 });
  c.clan = (f && f.clan) || m.clan || newClan(c);
  // a big house born far from its first hearth may branch off under a new name
  { const cl = W.clans.find(x => x.id === c.clan); if (cl && cl.v !== c.vil && R() < .2 && alive().filter(q => q.clan === cl.id).length > 40) { c.clan = newClan(c); W.clans[W.clans.length - 1].of = cl.id; } }
  c.born = day(); c.home = m.home;
  // a name handed down from a grandparent who is gone
  const gps = [...m.parents, ...(f ? f.parents : [])].map(byId).filter(g => g && !g.alive && (g.sex === c.sex));
  if (gps.length && R() < .3) { const g = pick(gps); c.name = g.name; c.namedAfter = g.id; }
  else { const hs = (W.heroes || []).filter(h => h.vil === c.vil && byId(h.id) && byId(h.id).sex === c.sex); if (hs.length && R() < .08) { const h = pick(hs), hp = byId(h.id); c.name = hp.name; c.namedAfter = hp.id; life(c, `영웅 ${hp.name}의 이름을 물려받음`); } }
  m.kids.push(c.id); if (f) f.kids.push(c.id);
  c.rel[m.id] = 60; m.rel[c.id] = 80; if (f) { c.rel[f.id] = 60; f.rel[c.id] = 80; }
  // old hatreds are inherited, softened
  for (const par of [m, f]) if (par) for (const [id, a] of Object.entries(par.rel)) if (a < -40) c.rel[id] = Math.min(c.rel[id] || 0, Math.round(a * .45));
  const first = W.people.filter(p => p.vil === m.vil && p.parents.length).length === 1;
  const parents = f && f !== m ? `${과와(m.name)} ${f.name}의` : `${m.name}의`;
  addEvent('birth', `${parents} ${c.sex === 'm' ? '아들' : '딸'} ${이가(c.name)} 태어났다.${twin ? ' 쌍둥이였다.' : ''}${c.rare === 'genius' && R() < .3 ? ' 유난히 눈빛이 맑은 아이였다.' : ''}`, { imp: first || twin ? 3 : 1, who: [c.id, m.id], v: m.vil, x: m.x, y: m.y });
  life(c, `${v ? v.name + '에서 ' : ''}${parents} ${c.sex === 'm' ? '아들' : '딸'}로 태어남`);
  if (c.namedAfter) { const g = byId(c.namedAfter); life(c, `세상을 떠난 ${g.sex === 'm' ? '할아버지' : '할머니'}의 이름을 물려받음`); }
  life(m, `${c.sex === 'm' ? '아들' : '딸'} ${c.name} 출산`); if (f) life(f, `${c.sex === 'm' ? '아들' : '딸'} ${c.name} 얻음`);
  emote(m, '♥', 40);
  for (const par of [m, f]) if (par && par.kids.filter(k => byId(k)?.alive).length >= 3) dreamCheck(par, 'family');
  if (!twin && R() < .025) birth(m, true);
}
function courtship() {
  const singles = W.people.filter(p => p.alive && p.partner < 0 && ageOf(p) >= 17 && ageOf(p) < 50);
  for (const p of singles) {
    if (p.partner >= 0 || R() > .25) continue;
    // the longer someone stays alone, the less they ask of a match
    let best = null, bs = Math.max(22, 48 - (ageOf(p) - 17) * 1.6);
    for (const q of singles) {
      if (q === p || q.partner >= 0 || Math.abs(ageOf(q) - ageOf(p)) > 15) continue;
      if (q.vil !== p.vil && (aff(p, q) < 60 || aff(q, p) < 55)) continue;
      if (p.parents.some(x => q.parents.includes(x))) continue;
      const same = q.sex === p.sex; if (same && R() > .08) continue;
      const cr = clanRelOf(p, q), s = Math.min(aff(p, q), aff(q, p)) + (cr ? (cr.feud ? (R() < .1 ? 0 : -25) : Math.min(18, cr.ties * 12)) : 0); if (s > bs) { bs = s; best = q; }
    }
    if (best) {
      p.partner = best.id; best.partner = p.id; p.lastPartner = best.id; best.lastPartner = p.id;
      let note = '';
      if (best.vil !== p.vil) {
        const [mover, stay] = R() < .5 ? [best, p] : [p, best], from = vilOf(mover), to = vilOf(stay);
        mover.vil = stay.vil; bump(); mover.home = -1; mover.act = null; mover.path = null; life(mover, `혼인하여 ${from.name}에서 ${to.name}로 옮겨 감`);
        note = ` ${이가(mover.name)} ${from.name}을 떠나 ${to.name}로 왔다.`.replace(`${from.name}을`, 을를(from.name));
        const royal = [from, to].some(x => [mover, stay].some(q => q.parents.includes(x.leader) || x.leader === q.id));
        from.base[to.id] = (from.base[to.id] || 0) + (royal ? 22 : 8); to.base[from.id] = (to.base[from.id] || 0) + (royal ? 22 : 8);
        if (royal) note += ` 두 마을 지도자 집안이 사돈이 되었다.`;
      }
      const me = addEvent('marry', `♥ ${과와(p.name)} ${best.name}, 평생을 함께하기로 약속했다.${note}`, { imp: 2, who: [p.id, best.id], v: p.vil, x: p.x, y: p.y }); clanTie(p, best);
      dreamCheck(p, 'love'); dreamCheck(best, 'love');
      for (const [x, y] of [[p, best], [best, p]]) for (const q of members(vilOf(x) || { id: -1 })) if (q !== x && q !== y && q.partner < 0 && aff(q, y) >= 55 && q.traits.jealous > .58) { addAff(q, x, -35); remember(q, `${이가(y.name)} ${과와(x.name)} 혼인했다. 축하할 수가 없다`, 3, x.id); life(q, `${y.name}에게 품었던 마음을 접음`); if (R() < .4) addEvent('jealous', `${이가(q.name)} ${과와(x.name)} ${y.name}의 혼례를 먼발치에서 지켜보았다. 그 자리에 함께하지 않았다.`, { imp: 2, who: [q.id, x.id, y.id], v: q.vil }); }
      const hv = vilOf(p); if (hv) { const hm = (p.home >= 0 && bldById(p.home)) || (best.home >= 0 && bldById(best.home)); const [fx, fy] = hm ? [hm.x, hm.y] : fireSpot(hv); startFest(hv, 'wedding', fx, fy, 18, 21, { pair: [p.id, best.id] }); }
      if (W.places && R() < .15) namePlace(p.x, p.y, 'love', { a: p.name, b: best.name }, me);
      life(p, `${best.name}${josa(best.name, '과', '와')} 혼인`); life(best, `${p.name}${josa(p.name, '과', '와')} 혼인`);
      emote(p, '♥', 60); emote(best, '♥', 60);
      const ph = p.home >= 0 ? p.home : best.home; if (ph >= 0) { p.home = best.home = ph; }
    }
  }
  // matchmaking: lonely adults may be introduced to someone from a neighbouring village
  if (day() % 3 === 0) for (const p of singles) {
    if (p.partner >= 0 || ageOf(p) < 21 || R() > .06) continue;
    const vp = vilOf(p); if (!vp) continue;
    const ok = singles.filter(q => { if (q.partner >= 0 || q.vil === p.vil || q.sex === p.sex || Math.abs(ageOf(q) - ageOf(p)) > 10 || p.parents.some(x => q.parents.includes(x))) return false; const vq = vilOf(q); return vq && vq.alive && (dist(vq.x, vq.y, vp.x, vp.y) <= 40 || railLinked(vp, vq)) && relation(vp, vq) > -10; });
    if (!ok.length) continue;
    const q = pick(ok);
    const mover = (p.kids.length + (p.home >= 0 ? 1 : 0)) <= (q.kids.length + (q.home >= 0 ? 1 : 0)) ? p : q, stay = mover === p ? q : p, to = vilOf(stay), from = vilOf(mover);
    mover.vil = stay.vil; bump(); mover.home = stay.home; mover.act = null; mover.path = null; bump();
    for (const k of mover.kids) { const c = byId(k); if (c && c.alive && ageOf(c) < 14 && c.vil === from.id) { c.vil = stay.vil; bump(); c.home = stay.home; c.act = null; c.path = null; } }
    p.partner = q.id; q.partner = p.id; p.lastPartner = q.id; q.lastPartner = p.id; p.rel[q.id] = Math.max(aff(p, q), 55); q.rel[p.id] = Math.max(aff(q, p), 55);
    from.base[to.id] = (from.base[to.id] || 0) + 6; to.base[from.id] = (to.base[from.id] || 0) + 6;
    addEvent('marry', `♥ 중매로 만난 ${from.name}의 ${과와(mover.name)} ${to.name}의 ${stay.name}, 평생을 함께하기로 약속했다. ${이가(mover.name)} ${로(to.name)} 옮겨 왔다.`, { imp: 2, who: [mover.id, stay.id], v: to.id, x: stay.x, y: stay.y });
    life(mover, `중매로 ${과와(stay.name)} 혼인하여 ${로(to.name)} 옮겨 감`); life(stay, `${from.name}에서 온 ${과와(mover.name)} 혼인`);
    emote(p, '♥', 60); emote(q, '♥', 60);
  }
  // births: how many the world can hold grows with its most advanced village
  const pop = alive().length, cap = Math.min(POP_CAP[W.vils.reduce((a, v) => v.alive ? Math.max(a, eraIdx(v)) : a, 0)], W.lastFall != null && yearOf(day()) - W.lastFall < 60 ? (W.cycles[W.cycles.length - 1].peak * (.45 + (yearOf(day()) - W.lastFall) / 60 * .6)) : Infinity);
  const crowd = pop < cap * .8 ? 1 : Math.max(0, (cap * 1.1 - pop) / (cap * .3));
  // the lean years after a fall: fewer children for a generation, however fast the old knowledge comes back
  const lean = W.lastFall != null && yearOf(day()) - W.lastFall < 40 ? .35 + (yearOf(day()) - W.lastFall) / 40 * .65 : 1;
  for (const p of W.people) {
    if (!p.alive || p.sex !== 'f' || p.preg || p.partner < 0) continue;
    const q = byId(p.partner); if (!q || q.sex !== 'm') continue;
    const age = ageOf(p); if (age < 18 || age > 42) continue;
    const v = vilOf(p), kids = p.kids.filter(k => byId(k)?.alive).length;
    const chance = (p.home >= 0 ? .08 : .04) * (perCap(v) >= 1.2 ? 1 : .15) * (kids >= 5 ? .2 : 1) * crowd * lean * (p.health > 60 ? 1 : .3);
    if (R() < chance) p.preg = 4;
  }
}
function reflect(p) {
  if (ageOf(p) < 6) return;
  const th = [], age = ageOf(p), v = vilOf(p);
  let best = null, bv = 39, worst = null, wv = -29;
  for (const [id, a] of Object.entries(p.rel)) { const q = byId(+id); if (!q || !q.alive) continue; if (a > bv) { bv = a; best = q; } if (a < wv) { wv = a; worst = q; } }
  if (p.grief > 0 && p.griefFor) { const g = byId(p.griefFor); if (g) th.push(pick([`${g.name}… 보고 싶다.`, `${이가(g.name)} 없는 집은 너무 조용하다.`, `아직도 ${g.name}의 목소리가 들리는 것 같다.`])); }
  if (p.guilt && byId(p.guilt)?.alive) th.push(`${이가(byId(p.guilt).name)} 나 때문에 의심받고 있다…`);
  if (p.dream && p.dream.st === 'on') {
    const t = p.dream.k === 'revenge' ? `언젠가 ${typeof p.dream.target === 'number' ? (byId(p.dream.target)?.name || W.vils.find(x => x.id === p.dream.target)?.name || '그') : '그'}에게 갚아 주겠다.` : `언젠가는 ${DREAMS[p.dream.k].text.replace(/것$/, '거야').replace(/집$/, '집을 꾸릴 거야')}.`;
    th.push(t.replace('거야.', '거야.'));
  }
  if (best) th.push(`${은는(best.name)} 믿을 수 있는 사람이다.`);
  if (worst) th.push(`${과와(worst.name)}는 아무래도 맞지 않는다.`.replace(`${worst.name}${josa(worst.name, '과', '와')}는`, `${과와(worst.name)}는`));
  const recent = p.mem.filter(m => day() - m.d < 12);
  if (recent.filter(m => m.text.includes('굶주')).length >= 1) { th.push('먹을 것을 더 모아 두어야 한다.'); p.prudent = true; }
  if (age >= 50) {
    const old = p.mem.filter(m => m.imp >= 3 && day() - m.d > DPY * 8).sort(() => R() - .5)[0];
    if (old) th.push(`${Math.round((day() - old.d) / DPY)}년 전… ${old.text}.`);
  }
  if (p.news.length && p.traits.curious > .55) { const s = W.sites.find(x => x.id === p.news[p.news.length - 1] && !x.taken); if (s) th.push(`${dirWord(s.x - p.x, s.y - p.y)}쪽 땅이 궁금하다.`); }
  if (p.rare === 'mad' && R() < .7) th.push(pick(['나무들이 내 이름을 부른다.', '밤마다 누가 창밖에서 노래를 한다.', '물속에 또 하나의 마을이 있다.']));
  if (p.rare === 'genius' && R() < .5) th.push(pick(['저 돌을 불에 넣으면 어떻게 될까.', '물이 흐르는 길을 바꿀 수 있지 않을까.', '별은 왜 매일 같은 자리에서 뜰까.']));
  if (W.comet && R() < .5) th.push('꼬리 달린 별… 무슨 일이 일어나려는 걸까.');
  if (p.captive) th.push('고향의 강 냄새가 그립다.');
  if (v && v.lord >= 0 && R() < .4) th.push('언제까지 남의 곳간을 채워야 하나.');
  if (v && (v.unrest || 0) >= 45 && R() < .5) th.push(pick(['세금이 너무 무겁다.', '이대로는 못 살겠다.', '누군가 나서야 해.', '위에 있는 사람들은 우리 사정을 몰라.']));
  if (v && v.campaign && R() < .4) { const c = pick(v.campaign.c), cp = byId(c.id); if (cp) th.push(`${cp.name}${josa(cp.name, '이', '가')} ${PLEDGE[c.pledge]}고 했지.`); }
  if (!th.length) th.push(pick(['오늘도 무사히 지나갔다.', '바람 냄새가 바뀌었다.', '내일은 더 많이 거둘 수 있을까.', '저 언덕 너머엔 뭐가 있을까.', '아이들 웃음소리가 좋다.']));
  p.thoughts = th.slice(0, 3);
}

function villageDay(v) {
  const m = members(v); v.pop = m.length;
  if (!m.length) { if (v.alive) { addEvent('fall', `${v.name}에는 이제 아무도 남지 않았다.`, { imp: 3, v: v.id, causes: [v.famine].filter(Boolean), x: v.x, y: v.y }); fallVillage(v, '사라짐'); } return; }
  assignJobs(v); instDay(v); fireDay(v); if (v.campaign) electionDay(v); if (eraIdx(v) >= 3 && W.blds.some(b => b.vil === v.id && b.type === 'factory')) productOf(v);
  // leader
  if (m.length >= 4 && (v.leader < 0 || !byId(v.leader)?.alive || byId(v.leader).vil !== v.id)) electLeader(v);
  // build plans
  const fams = families(v);
  for (const f of fams) {
    if (f.home >= 0) continue;
    if (v.queue.some(q => q.family && q.family.includes(f.head.id))) continue;
    const house = has(v, 'wood');
    const sp = freeSpot(v, 2, townR(v)) || freeSpot(v, 3, townR(v) + 3); if (!sp) continue;
    v.queue.push({ qid: ++W.bid * 1000, type: house ? 'house' : 'hut', x: sp[0], y: sp[1], wood: house ? 6 : 3, stone: 0, need: house ? 40 : 18, prog: 0, family: f.ids });
  }
  if (has(v, 'fire') && !W.blds.some(b => b.vil === v.id && b.type === 'fire') && !v.queue.some(q => q.type === 'fire')) {
    const sp = nearestTile(v.x, v.y, 2, (x, y, i) => (x !== v.x || y !== v.y) && buildable(W.tile[i]) && W.bld[i] < 0 && !W.farm[i]);
    if (sp) v.queue.push({ qid: ++W.bid * 1000, type: 'fire', x: sp[0], y: sp[1], wood: 2, stone: 0, need: 6, prog: 0 });
  }
  if (has(v, 'storage') && !W.blds.some(b => b.vil === v.id && b.type === 'granary') && !v.queue.some(q => q.type === 'granary')) {
    const sp = freeSpot(v, 2, 4); if (sp) v.queue.push({ qid: ++W.bid * 1000, type: 'granary', x: sp[0], y: sp[1], wood: 5, stone: 4, need: 40, prog: 0 });
  }
  for (const q of v.queue) if (q.type !== 'shrine' && tabooOf(v, 'stone') && !q.started && !q.offer) { q.stone += 1; q.offer = true; }
  if (has(v, 'wood') && !v.queue.some(q => q.type === 'upgrade')) {
    const hut = W.blds.find(b => b.vil === v.id && b.type === 'hut');
    if (hut) v.queue.push({ qid: ++W.bid * 1000, type: 'upgrade', target: hut.id, x: hut.x, y: hut.y, wood: 4, stone: 0, need: 24, prog: 0 });
  }
  techDay(v, m);
  const era = eraOf(v);
  if (v.era !== era) {
    W.eraSeen = W.eraSeen || ['stone'];
    if (v.era && !W.eraSeen.includes(era)) { W.eraSeen.push(era); W.eraYear = W.eraYear || {}; W.eraYear[era] = yearOf(day()); addEvent('chapter', `${ERA_NAMES[era]} 시대가 열렸다. ${이가(v.name)} 세계에서 가장 먼저 새 시대의 문을 열었다.`, { imp: 3, v: v.id, x: v.x, y: v.y, era }); }
    if (v.era) addEvent('era', `${v.name}${josa(v.name, '이', '가')} ${ERA_NAMES[era]} 시대에 들어섰다. 사람들의 옷차림과 집이 달라지기 시작했다.`, { imp: 3, v: v.id, x: v.x, y: v.y });
    v.eraHist = v.eraHist || [[yearOf(v.founded), v.era || 'stone']]; v.eraHist.push([yearOf(day()), era]);
    v.era = era;
    for (let i = 0; i < W.road.length; i++) if ((W.road[i] || W.railT[i]) && dist(i % MAP_W, (i / MAP_W) | 0, v.x, v.y) <= 30) ephemeral.dirty.push(i);
  }
  const lm = LANDMARK[era], wantLm = lm ? [lm] : [];
  if (era === 'industrial' && m.length >= 10) wantLm.push('station');
  for (const t of wantLm) {
    if (W.blds.some(b => b.vil === v.id && b.type === t) || v.queue.some(q => q.type === t)) continue;
    const sp = freeSpot(v, 3, 7, (x, y) => { for (let dy = -2; dy <= 0; dy++) for (let dx = -2; dx <= 2; dx++) { if (!inb(x + dx, y + dy)) return false; const i = idx(x + dx, y + dy); if (W.bld[i] >= 0 || W.tile[i] === T.WATER || W.tile[i] === T.DEEP) return false; } return true; });
    if (sp) v.queue.push({ qid: ++W.bid * 1000, type: t, x: sp[0], y: sp[1], wood: 12, stone: 10, need: 90, prog: 0 });
  }
  famineDay(v, m);
  urbanDay(v, m);
  // homes of families that left
  for (const p of m) if (p.home >= 0) { const b = bldById(p.home); if (!b || b.vil !== v.id) p.home = -1; }
}
function families(v) {
  const m = members(v), seen = new Set(), out = [];
  for (const p of m) {
    if (seen.has(p.id) || ageOf(p) < 16) continue;
    const ids = [p.id]; seen.add(p.id);
    const q = p.partner >= 0 && byId(p.partner); if (q && q.alive && q.vil === v.id) { ids.push(q.id); seen.add(q.id); }
    for (const k of p.kids) { const c = byId(k); if (c && c.alive && c.vil === v.id && ageOf(c) < 16 && !seen.has(k)) { ids.push(k); seen.add(k); } }
    const home = ids.map(byId).find(x => x.home >= 0)?.home ?? -1;
    if (home >= 0) for (const id of ids) byId(id).home = home;
    if (ids.length >= 2 || ageOf(p) > 20) out.push({ head: p, ids, home });
  }
  return out;
}
// some trades change their name with the age
const JOB_BY_ERA = {
  sailor: ['', '뱃사공', '뱃사공', '선원', '항해사', '항해사'],
  groom: ['', '', '마부', '마부', '정비공', '정비공'],
  soldier: ['전사', '창병', '병사', '군인', '군인', '방위대원'], priest: ['무당', '제사장', '사제', '목회자', '성직자', '대사제'],
  merchant: ['장사꾼', '장사꾼', '상인', '상인', '점원', '관리인'], host: ['', '', '주막 주인', '여관 주인', '카페 사장', '쉼터지기'], clerk: ['', '', '영주의 집사', '시청 서기', '공무원', '의회 보좌관'],
  guard: ['', '', '경비병', '순경', '경찰관', '치안관'], firefighter: ['', '', '', '소방수', '소방관', '방재 요원'], miller: ['', '', '방앗간지기', '제분공'], banker: ['', '', '', '은행원', '은행원', '신용 관리인'],
  reporter: ['', '', '', '신문 기자', '방송 기자', '기록가'], librarian: ['', '', '서고지기', '사서', '사서', '기록관'], actor: ['', '', '', '배우', '배우', '공연가'], gardener: ['', '', '', '정원사', '조경사', '정원사'], researcher: ['', '', '', '', '연구원', '연구원'],
  shepherd: ['양치기', '양치기', '양치기', '목장지기', '목장지기', '목장지기'], healer: ['약초꾼', '약초꾼', '약사', '의사', '의사', '치유사'], teacher: ['훈장', '훈장', '스승', '교사', '교사', '길잡이'], smith: ['대장장이', '대장장이', '대장장이', '기계공', '기계공', '기계공'] };
const jobName = (p) => p.job === 'lead' && leaderTitleOf(p) ? leaderTitleOf(p) : JOB_BY_ERA[p.job] ? JOB_BY_ERA[p.job][eraIdx(vilOf(p))] || JOBS[p.job] : JOBS[p.job];
function assignJobs(v) {
  const m = members(v); const adults = m.filter(p => ageOf(p) >= 14 && ageOf(p) < 62);
  for (const p of m) { const a = ageOf(p); if (a < 14) p.job = 'child'; else if (a >= 62) p.job = 'elder'; }
  const fit = (p, k) => (p.skill[k] || 0) + (k === 'explore' ? p.traits.curious + p.traits.brave : k === 'hunt' ? p.traits.brave : k === 'trade' ? p.traits.social + p.traits.curious * .5 : p.traits.diligent * .3) + R() * .2;
  const game = (W.animals || []).filter(a => (a.k === 'deer' || a.k === 'rabbit') && dist(a.x, a.y, v.x, v.y) < 18).length;
  const want = { explore: m.length >= 6 ? 1 : 0, trade: m.length >= 7 && tradePartner(v) ? 1 : 0, hunt: m.length >= 5 && game >= 4 ? Math.min(2, Math.ceil(game / 6)) : 0, farm: has(v, 'farming') ? Math.ceil(adults.length * .35) : 0, build: v.queue.length ? Math.min(2, Math.ceil(adults.length * .2)) : 0, chop: Math.ceil(adults.length * .2) };
  const locked = adults.filter(p => p.id !== v.leader && p.jobLock > day());   // just hired, just laid off, just opened a shop
  const pool = adults.filter(p => p.id !== v.leader && !(p.jobLock > day()));
  const before = new Map(pool.map(p => [p.id, p.job]));
  for (const p of pool) p.job = 'gather';
  // workplaces of later ages take people away from gathering
  const hasB = (t) => W.blds.some(b => b.vil === v.id && b.type === t), ei = eraIdx(v);
  want.rail = hasB('station') && W.rails.some(r => r.done && (r.a === v.id || r.b === v.id)) ? Math.min(3, Math.ceil(adults.length * .06)) : 0;
  want.factory = hasB('factory') ? Math.ceil(adults.length * (ei >= 4 ? .12 : .25)) : 0;
  want.office = ei >= 4 && (hasB('tower2') || hasB('station') || v.city) ? Math.ceil(adults.length * (ei >= 5 ? .15 : .25)) : 0;
  want.engineer = ei >= 5 ? Math.ceil(adults.length * .2) : 0;
  // trades that come with what a place knows: herb lore makes healers, letters make teachers, iron makes smiths
  want.healer = has(v, 'medicine') && adults.length >= 8 ? (ei >= 4 ? 2 : 1) : 0;
  want.teacher = has(v, 'writing') && m.filter(p => ageOf(p) < 14).length >= 4 ? (ei >= 3 ? 2 : 1) : 0;
  want.smith = has(v, 'iron') && ei <= 3 && adults.length >= 8 ? 1 : 0;
  want.priest = hasB('temple') || hasB('shrine') ? (adults.length >= 40 ? 2 : 1) : 0;
  want.shepherd = v.herd && ei <= 3 && W.animals.filter(a => a.k === 'sheep' && a.vil === v.id && !a.dead).length >= 3 ? 1 : 0;
  // the town's halls, shops and services each need their people
  const staff = {}; for (const b of W.blds) if (b.vil === v.id && b.type === 'inst' && INST[b.kind] && INST[b.kind].job) { const k = INST[b.kind]; staff[k.job] = (staff[k.job] || 0) + k.staff + (k.staff && m.length > 90 ? 1 : 0); }
  for (const j in staff) want[j] = Math.max(want[j] || 0, staff[j]);
  if (ei >= 3) want.gather = 0;
  for (const p of locked) if (want[p.job] > 0) want[p.job]--;
  for (const k of ['sailor', 'groom', 'soldier', 'priest', 'explore', 'trade', 'hunt', 'healer', 'teacher', 'guard', 'firefighter', 'clerk', 'merchant', 'smith', 'shepherd', 'rail', 'factory', 'office', 'engineer', 'researcher', 'host', 'miller', 'banker', 'reporter', 'librarian', 'actor', 'gardener', 'farm', 'build', 'chop']) {
    const cands = pool.filter(p => p.job === 'gather').sort((a, b) => (before.get(b.id) === k) - (before.get(a.id) === k) || fit(b, k) - fit(a, k));
    for (let i = 0; i < want[k] && i < cands.length; i++) cands[i].job = k;
  }
  if (v.leader >= 0) { const l = byId(v.leader); if (l && l.alive) l.job = 'lead'; }
  linkWork(v, m);
  for (const p of m) if (ageOf(p) >= 62 && p.wasJob && p.wasJob !== 'elder' && p.wasJob !== 'child' && !p.retired) { p.retired = day(); life(p, `${jobName({ job: p.wasJob, vil: p.vil })} 일을 그만두고 은퇴함`); }
  for (const p of m) p.wasJob = p.job;
  for (const p of pool) if (before.get(p.id) && before.get(p.id) !== p.job && R() < .5) life(p, `${이가(jobName(p))} 됨`);
  for (const p of m) p.goal = goalOf(p, v);
}
function goalOf(p, v) {
  const a = ageOf(p);
  if (a < 14) return '무럭무럭 자라기';
  if (v.famine) return '굶주림에서 살아남기';
  if (p.job === 'lead') return `${v.name}을(를) 지키기`.replace('을(를)', josa(v.name, '을', '를'));
  if (p.home < 0 && (p.partner >= 0 || p.kids.length)) return '우리 가족의 집 짓기';
  if (p.job === 'explore') return '미지의 땅 탐험';
  if (p.partner < 0 && a < 40) return '평생의 짝 찾기';
  if (a >= 62) return '편안한 노후';
  if (p.dream && p.dream.st === 'on' && R() < .5) return DREAMS[p.dream.k].text.replace(/것$/, '기').replace(/는 기$/, '기');
  return { factory: '공장의 굴뚝을 쉬지 않게', rail: '기차를 제시간에 보내기', office: '이번 해에 승진하기', engineer: '더 똑똑한 기계 만들기', gather: '넉넉한 겨울 준비', chop: '튼튼한 집에 쓸 나무 모으기', farm: '올해의 풍년', build: '마을의 집 늘리기', hunt: '큰 사슴 잡기', trade: '이웃 마을과 좋은 거래' }[p.job] || '하루하루 살아가기';
}
function electLeader(v, not = -1) {
  const m = members(v).filter(p => ageOf(p) >= 20 && p.id !== not);
  if (!m.length) return;
  const all = members(v);
  const score = (c) => all.reduce((s, q) => s + aff(q, c), 0) + c.traits.brave * 25 + c.traits.kind * 20 + c.traits.ambitious * 15 + Math.min(ageOf(c), 50) * .6 + (c.nick ? 15 : 0) + (c.outcast ? -40 : 0);
  const best = m.sort((a, b) => score(b) - score(a))[0];
  const old = v.leader; v.leader = best.id; best.job = 'lead';
  addEvent('leader', `${v.name} 사람들이 ${을를(best.name)} ${로(leaderTitle(v))} 받들었다.`, { imp: 2, who: [best.id], v: v.id, x: v.x, y: v.y }); clanFame(best, 2, 'leader');
  life(best, `${v.name}의 ${이가(leaderTitle(v))} 됨`); dreamCheck(best, 'lead');
  return old;
}
function techDay(v, m) {
  if (m.length < 2) return;
  const adults = m.filter(p => ageOf(p) >= 14);
  if (!adults.length) return;
  const s = seasonOf(day()), curious = adults.reduce((a, p) => a + p.traits.curious, 0) / adults.length;
  const try_ = (k, chance, cause) => {
    if (has(v, k)) return;
    if (eraIdx(v) === 0 && yearOf(day()) < 30) chance *= 1.35;   // the first decades move a little quicker, so the stone age does not drag
    W.techYear = W.techYear || {};
    if (PRE[k] && !W.techYear[k] && W.techYear[PRE[k][0]] != null && yearOf(day()) - W.techYear[PRE[k][0]] < 10) return;
    // later ages: the whole world shares one pace, however many villages there are
    const share = PRE[k] ? Math.max(1, W.vils.filter(o => o.alive && !has(o, k) && PRE[k].every(t => has(o, t)) && members(o).length >= 6).length) : 1;
    if (R() > chance * (.6 + curious) * (v.lab && day() - v.lab < 5 ? 1.5 : 1) * (v.libr && day() - v.libr < 5 ? 1.1 : 1) * (adults.some(p => p.rare === 'genius') ? 2.5 : 1) * (v.idea === 'progress' ? 1.3 : v.idea === 'rank' ? .85 : 1) * (v.lost && v.lost.length ? (v.museum ? 1.7 : 1.4) : 1) / share) return;
    let r = R() * adults.reduce((a, p) => a + p.traits.curious ** 2, 0), who = adults[0];
    for (const p of adults) { r -= p.traits.curious ** 2; if (r <= 0) { who = p; break; } }
    const gen = adults.find(p => p.rare === 'genius'); if (gen && R() < .7) who = gen;
    v.tech.push(k); if (W.techYear[k] == null) W.techYear[k] = yearOf(day());
    addEvent('tech', `${v.name}의 ${이가(who.name)} ${TECH[k].verb}.`, { imp: 3, who: [who.id], v: v.id, causes: cause ? [cause] : [], x: v.x, y: v.y });
    life(who, `${TECH[k].name}을(를) 처음 발견함`.replace('을(를)', josa(TECH[k].name, '을', '를'))); remember(who, `${TECH[k].name}의 비밀을 알아냈다`, 3); emote(who, '!', 50);
  };
  const age = (day() - v.founded) / DPY;
  try_('fire', s >= 2 ? .05 : .004, W.active.harsh?.id);
  if (has(v, 'fire')) try_('tools', v.woodTotal >= 40 ? .02 : .002);
  if (has(v, 'tools')) try_('wood', v.woodTotal >= 120 ? .015 : .001);
  if (has(v, 'fire') && W.vils.reduce((a, o) => Math.max(a, (day() - o.founded) / DPY), 0) >= 2) try_('farming', (perCap(v) < 2.5 ? .03 : .005) * (s <= 1 ? 1.5 : .4), v.famine || W.active.drought?.id);
  if (has(v, 'farming') && has(v, 'wood')) try_('storage', (v.farmN || 0) >= 6 ? .02 : .002);
  if (has(v, 'farming') && m.length >= 12 && v.leader >= 0) try_('writing', .006);
  // later ages come slowly: each needs the one before and a village big enough to keep the knowledge
  // later ages: about 12~22 years each for the world as a whole, found by whoever gets there first
  if (m.length >= 6) for (const [k, c] of [['masonry', .0032], ['iron', .0027], ['printing', .0021], ['steam', .0017], ['electric', .0016], ['computer', .0014], ['ai', .0012]])
    if (PRE[k].every(t => has(v, t))) try_(k, c);
  // ideas travel between friendly villages
  for (const o of W.vils) {
    if (o === v || !o.alive || relation(v, o) < 20 || dist(o.x, o.y, v.x, v.y) > 45) continue;
    for (const k of o.tech) if (!has(v, k) && R() < .04) { v.tech.push(k); addEvent('spread', `${o.name}에서 전해진 ${TECH[k].name}의 지식이 ${v.name}에 퍼졌다.`, { imp: 2, v: v.id, x: v.x, y: v.y }); }
  }
}
// what one village feels about another: a base bond, plus grudges remembered in writing or by those still alive
function relation(a, b) {
  let r = Math.max(-100, Math.min(100, a.base[b.id] || 0));
  for (const g of a.grudges) {
    if (g.vs !== b.id) continue;
    const years = (day() - g.d) / DPY;
    const f = g.written ? .55 + .45 * Math.exp(-years / 40) : (g.wit.length ? g.wit.filter(id => byId(id)?.alive).length / g.wit.length : 0);
    r += g.amt * f;
  }
  // shared belief draws people together; a rival one keeps them wary (less so in ages that care less)
  if (a.faith >= 0 && b.faith >= 0) r += a.faith === b.faith ? 10 : (eraIdx(a) >= 4 ? -1 : -3);
  if (a.idea && b.idea) r += a.idea === b.idea ? 8 : IDEAS[a.idea].vs === b.idea ? -6 : 0;
  return Math.max(-100, Math.min(100, r));
}
function famineDay(v, m) {
  const pc = perCap(v), hungry = m.filter(p => p.hunger < 25).length;
  if (!v.famine && pc < 1.4 && hungry >= Math.max(1, m.length * .15)) {
    const causes = [W.active.drought?.id, W.active.harsh?.id, W.active.flood?.id].filter(Boolean);
    const e = addEvent('famine', `${v.name}에 기근이 들었다. 곳간이 비고 사람들이 굶주린다.`, { imp: 3, v: v.id, causes, x: v.x, y: v.y });
    v.famine = e.id; v.famineDays = 0;
  } else if (v.famine && pc > 3 && hungry === 0) {
    addEvent('famine-end', `${v.name}의 기근이 끝났다.`, { imp: 2, v: v.id, causes: [v.famine], x: v.x, y: v.y }); v.famine = 0;
  }
  if (!v.famine) { if (m.length > 22 && R() < .05) migrate(v, null); return; }
  v.famineDays++;
  // the people lose faith in the leader
  if (v.famineDays >= 3 && v.leader >= 0 && R() < .18 && members(v).filter(p => ageOf(p) >= 20).length >= 2 && !(v.ousted && day() - v.ousted < DPY)) {
    v.ousted = day();
    const old = byId(v.leader); v.leader = -1;
    if (old) { old.job = 'gather'; remember(old, '굶주린 사람들이 나를 따르지 않게 되었다', 3); life(old, `기근 속에 ${leaderTitle(v)} 자리를 잃음`); }
    electLeader(v, old ? old.id : -1);
    const cur = byId(v.leader), e = W.events[W.events.length - 1];
    if (cur && old && cur !== old && e.type === 'leader') { e.text = `굶주림에 지친 ${v.name} 사람들이 ${old.name} 대신 ${을를(cur.name)} 따르기 시작했다.`; e.causes = [v.famine]; e.imp = 3; }
  }
  // aid or raid from neighbours
  if (R() < .35) {
    for (const o of W.vils) {
      if (o === v || !o.alive || dist(o.x, o.y, v.x, v.y) > 45) continue;
      const opc = perCap(o), r = relation(o, v);
      if ((r >= 25 || (pactOf(o, v) && r >= 10)) && opc >= (pactOf(o, v) ? 2.5 : 3.5)) {
        const amt = Math.min(12, o.stock.food * .25); o.stock.food -= amt; v.stock.food += amt;
        o.base[v.id] = (o.base[v.id] || 0) + 5; v.base[o.id] = (v.base[o.id] || 0) + 12; v.eth.xeno++;
        addEvent('aid', `${o.name}이(가) 굶주리는 ${v.name}에 곡식 ${Math.round(amt)}자루를 보냈다.`.replace('이(가)', josa(o.name, '이', '가')), { imp: 2, v: v.id, causes: [v.famine], x: o.x, y: o.y });
        return;
      }
      if (relation(v, o) < 8 && opc >= 2.5 && !pactOf(v, o) && R() < .45 + v.eth.war * .1) { raid(v, o); return; }
    }
  }
  if (v.famineDays >= 2 && R() < .25) migrate(v, v.famine);
}
function raid(a, b) {
  const steal = Math.round(b.stock.food * .35); b.stock.food -= steal; a.stock.food += steal;
  const hurt = [];
  for (const side of [a, b]) for (const p of members(side).filter(q => ageOf(q) >= 16).sort(() => R() - .5).slice(0, RI(1, 2))) { p.health -= RI(20, 45); p.harm = '부상'; hurt.push(p.id); emote(p, '💢', 40); remember(p, `${side === a ? b.name : a.name} 사람들과 싸웠다`, 3); }
  const writtenB = has(b, 'writing'), writtenA = has(a, 'writing');
  b.grudges.push({ vs: a.id, d: day(), amt: -55, written: writtenB, wit: members(b).map(p => p.id), why: '약탈' });
  a.grudges.push({ vs: b.id, d: day(), amt: -20, written: writtenA, wit: members(a).map(p => p.id), why: '맞서 싸움' });
  const e = addEvent('raid', `${a.outcast ? '쫓겨난 이들의 마을' : '굶주린'} ${a.name} 사람들이 ${b.name}의 곳간을 습격해 곡식 ${steal}자루를 빼앗았다.`, { imp: 3, v: a.id, causes: [a.famine, ...(a.outcast ? W.events.filter(x => x.type === 'exile' && x.v === b.id).slice(-1).map(x => x.id) : [])], who: hurt, x: b.x, y: b.y });
  for (const p of members(b)) life(p, `${a.name}의 습격을 겪음`);
  b.eth.xeno--; a.eth.war++;
  for (const p of members(a)) dreamCheck(p, 'revenge', b.id);
  for (const id of hurt) { const p = byId(id); if (p && p.vil === b.id && p.health <= 0) for (const k of [...p.kids, p.partner]) { const c = byId(k); if (c && c.alive) setRevenge(c, a.id, `${a.name}의 습격`); } }
  if (hurt.some(id => byId(id)?.health <= 0)) namePlace(b.x + RI(-3, 3), b.y + RI(-3, 3), 'blood', {}, e);
  for (const pa of W.pacts) { const ally = pa.a === b.id ? pa.b : pa.b === b.id ? pa.a : -1; const al = W.vils.find(x => x.id === ally && x.alive); if (al && al !== a) { al.base[a.id] = (al.base[a.id] || 0) - 25; addEvent('pact', `동맹 ${al.name}도 ${a.name}의 습격에 분노했다.`, { imp: 2, v: al.id, causes: [e.id] }); } }
  return e;
}
function migrate(v, cause) {
  const fams = families(v).filter(f => f.ids.length >= 2 && f.head.id !== v.leader);
  if (!fams.length) return;
  const f = fams.sort((x, y) => (y.head.traits.brave + y.head.traits.curious) - (x.head.traits.brave + x.head.traits.curious))[0];
  // where to: a site they've heard about, or somewhere promising
  let site = W.sites.find(s => !s.taken && f.head.news.includes(s.id));
  let target = site ? [site.x, site.y] : null;
  if (!target) {
    let best = null, bs = 0;
    for (let k = 0; k < 60; k++) {
      const a = R() * Math.PI * 2, r = RI(16, Math.round(42 * Math.max(1, MAP_W / 140))), x = Math.round(v.x + Math.cos(a) * r), y = Math.round(v.y + Math.sin(a) * r);
      if (!passable(x, y) || !grassy(W.tile[idx(x, y)]) || W.vils.some(o => o.alive && dist(o.x, o.y, x, y) < 17)) continue;
      // open country is worth more: settlers spread out over a big map instead of crowding one corner
      const dn = Math.min(...W.vils.filter(o => o.alive).map(o => dist(o.x, o.y, x, y)));
      const sc = siteScore(x, y) * (1 + Math.min(dn, 45) / 70); if (sc > bs) { bs = sc; best = [x, y]; }
    }
    target = best;
  }
  if (!target || !findPath(v.x, v.y, target[0], target[1], 6000)) return;
  if (site) site.taken = true;
  const share = Math.min(v.stock.food * .2, f.ids.length * 3); v.stock.food -= share;
  const nv = makeVillage(target[0], target[1], { tech: v.tech, parent: v.id, food: share, faith: v.faith });
  nv.base[v.id] = 30; v.base[nv.id] = 30;
  for (const id of f.ids) { const p = byId(id); p.vil = nv.id; bump(); p.home = -1; p.act = null; p.path = null; life(p, `${v.name}을(를) 떠나 ${nv.name}에 정착함`.replace('을(를)', josa(v.name, '을', '를'))); }
  const dw = dirWord(nv.x - v.x, nv.y - v.y);
  const e1 = addEvent('migrate', `${f.head.name} 가족 ${f.ids.length}명이 ${v.name}을(를) 떠나 ${dw}쪽으로 길을 나섰다.`.replace('을(를)', josa(v.name, '을', '를')), { imp: 3, who: f.ids, v: v.id, causes: cause ? [cause] : site ? [] : [], x: v.x, y: v.y });
  addEvent('found', `새 마을 ${이가(nv.name)} 세워졌다.${site ? ` (${byId(site.by)?.name || '누군가'}의 탐험으로 알려진 땅)` : ''}`, { imp: 3, who: [f.head.id], v: nv.id, causes: [e1.id], x: nv.x, y: nv.y });
  assignJobs(nv);
}

// ---------- storyteller (RimWorld-like pacing) ----------
const TELLERS = {
  calm: { name: '평온', desc: '고난은 드물고, 힘든 일 뒤에는 꼭 쉴 틈을 줍니다.', mtb: 9 },
  classic: { name: '고전', desc: '긴장이 차오르고 가라앉기를 되풀이합니다. 평화가 길면 시련이 옵니다.', mtb: 8 },
  chaos: { name: '혼돈', desc: '무엇이든, 언제든 일어납니다.', mtb: 5 }
};
function storyteller() {
  const t = TELLERS[W.teller] || TELLERS.classic;
  const d = day(), s = seasonOf(d);
  const famines = W.vils.filter(v => v.alive && v.famine).length;
  const deaths = W.events.filter(e => e.type === 'death' && d - e.d < 8).length;
  const hardship = famines * 30 + deaths * 8;
  W.calm++;
  if (R() > 1 / t.mtb || !alive().length) return;
  let neg = W.teller === 'chaos' ? .55 : W.teller === 'calm' ? (hardship > 10 ? .03 : .3) : (hardship > 20 ? .12 : clamp(.3 + W.calm * .03, .3, .75));
  if (R() < neg) negative(s); else positive(s);
}
const cool = (k, years) => { W.cool = W.cool || {}; return !W.cool[k] || day() - W.cool[k] > years * DPY * (W.teller === 'chaos' ? .5 : W.teller === 'calm' ? 1.5 : 1); };
function negative(s) {
  const pop = alive().length, opts = [];
  if (s <= 1 && !W.active.drought && cool('drought', 2.5)) opts.push('drought');
  if (s === 2 && !W.active.harsh && cool('harsh', 2)) opts.push('harsh');
  if (pop >= 9 && !W.active.plague && cool('plague', 4)) opts.push('plague');
  if (s === 0 && W.farm.some(f => f) && cool('flood', 3)) opts.push('flood');
  if (W.active.drought && s === 1 && cool('wildfire', 3)) opts.push('wildfire');
  if (s === 1 && W.farm.filter(f => f && f.st === 'sown').length >= 6 && cool('locust', 6)) opts.push('locust');
  if (cool('wolfpack', 7) && W.animals.filter(a => a.k === 'wolf').length < 6 && !eraVils(3).length) opts.push('wolfpack');
  if (W.blds.some(b => b.type === 'factory') && cool('strike', 7)) opts.push('strike');
  if (eraVils(4).length && cool('blackout', 6)) opts.push('blackout');
  if (eraVils(5).length && cool('glitch', 9)) opts.push('glitch');
  if (W.climate.k === 'cold' && s === 2 && !W.active.harsh && cool('harsh', .8)) opts.push('harsh', 'harsh');
  // a pending prophecy tilts fate, a little
  const pr = W.prophecies.find(x => !x.done && opts.includes(x.k)); if (pr && R() < .4) opts.push(pr.k, pr.k);
  if (!opts.length) return;
  W.calm = 0;
  const k = pick(opts), d = day(); W.cool[k] = d;
  if (k === 'drought') { const e = addEvent('drought', '하늘이 메말랐다. 긴 가뭄이 시작되었다.', { imp: 3 }); W.active.drought = { id: e.id, until: d + DPS + RI(0, 3) }; fulfil('drought', e); }
  if (k === 'harsh') { const e = addEvent('harsh', '북쪽에서 매서운 바람이 분다. 혹독한 겨울이 다가온다.', { imp: 3 }); W.active.harsh = { id: e.id }; fulfil('harsh', e); }
  if (k === 'locust') { let lost = 0; for (let i = 0; i < W.farm.length; i++) { const f = W.farm[i]; if (f && f.st === 'sown' && R() < .65) { f.st = 'plowed'; f.g = 0; ephemeral.dirty.push(i); lost++; } } const e = addEvent('locust', `메뚜기 떼가 하늘을 덮었다. 밭 ${lost}뙈기의 싹이 하룻밤 새 사라졌다.`, { imp: 3 }); W.active.locust = { id: e.id, until: d + 3 }; }
  if (k === 'wolfpack') { const sp = randomLand(t => woods(t), 14); if (sp) { for (let n = RI(3, 4); n > 0; n--) spawnAnimal('wolf', ...sp); const v = W.vils.filter(x => x.alive).sort((a, b) => dist(a.x, a.y, sp[0], sp[1]) - dist(b.x, b.y, sp[0], sp[1]))[0]; addEvent('wolves', `굶주린 늑대 무리가 ${v ? v.name + ' 근처 ' : ''}숲으로 몰려왔다. 밤마다 울음소리가 들린다.`, { imp: 2, v: v ? v.id : -1, x: sp[0], y: sp[1] }); } }
  if (k === 'strike') {
    const b = pick(W.blds.filter(b => b.type === 'factory')), v = W.vils.find(x => x.id === b.vil); if (!v || !v.alive) return;
    const ws = members(v).filter(p => p.job === 'factory'); v.stock.wood = Math.max(0, v.stock.wood - 15);
    for (const p of ws) { emote(p, '💢', 60); remember(p, '공장 앞에 모여 일손을 놓았다', 2); }
    addEvent('strike', `${v.name} 공장의 노동자들이 일손을 놓았다. "우리에게도 쉴 날을 달라!" 굴뚝의 연기가 사흘 동안 멎었다.`, { imp: 3, who: ws.slice(0, 2).map(p => p.id), v: v.id, x: b.x, y: b.y });
  }
  if (k === 'blackout') {
    const v = pick(eraVils(4)); v.stock.food *= .9;
    for (const p of members(v)) if (R() < .2) emote(p, '…', 40);
    addEvent('blackout', `${v.name}에 큰 정전이 일어났다. 밤새 촛불을 켜 놓고 이웃끼리 옛이야기를 나눴다.`, { imp: 2, v: v.id, x: v.x, y: v.y });
  }
  if (k === 'glitch') {
    const v = pick(eraVils(5)); v.stock.food *= .8;
    addEvent('glitch', `${v.name}의 생각하는 기계가 이상한 명령을 내리기 시작했다. 곳간 문이 잠겨 사흘 동안 열리지 않았다.`, { imp: 3, v: v.id, x: v.x, y: v.y });
  }
  if (k === 'plague') {
    const e = addEvent('plague', '정체 모를 기침병이 돌기 시작했다.', { imp: 3 });
    W.active.plague = { id: e.id, until: d + DPS }; fulfil('plague', e);
    for (const p of alive().sort(() => R() - .5).slice(0, RI(2, 4))) { p.sick = RI(90, 240); p.severe = R() < .3; p.harm = '역병'; remember(p, '열이 나고 기침이 멈추지 않는다', 2); }
  }
  if (k === 'flood') {
    let lost = 0; for (let i = 0; i < W.farm.length; i++) if (W.farm[i] && nearWaterR(i, 2) && R() < .7) { W.farm[i] = null; ephemeral.dirty.push(i); lost++; }
    const e = addEvent('flood', `강물이 넘쳐 밭 ${lost}뙈기가 물에 잠겼다.`, { imp: lost ? 3 : 2 }); W.active.flood = { id: e.id }; fulfil('flood', e);
    if (R() < .4) {
      const banks = []; for (let i = 0; i < W.tile.length; i++) if (W.tile[i] === T.WATER) { const x = i % MAP_W, y = (i / MAP_W) | 0; if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => inb(x + dx, y + dy) && grassy(W.tile[idx(x + dx, y + dy)]))) banks.push(i); }
      if (banks.length) {
        const b = pick(banks), [k, ex, ey] = walkGeo(b % MAP_W, (b / MAP_W) | 0, RI(6, 12), (t) => grassy(t) || t === T.SAND || t === T.SWAMP, T.WATER);
        if (k >= 3) {
          let dried = 0; for (let s = 0; s < 80 && dried < Math.floor(k / 2); s++) { const i = pick(banks); if (i !== b && W.tile[i] === T.WATER && centerSafe(i) && geo(i, T.SWAMP)) dried++; }
          const near = W.vils.filter(v => v.alive).sort((a, c) => dist(a.x, a.y, ex, ey) - dist(c.x, c.y, ex, ey))[0];
          addEvent('flood', `물이 빠지고 보니 강줄기가 바뀌어 있었다.${near && dist(near.x, near.y, ex, ey) < 14 ? ` 새 물길이 ${near.name} 곁을 흐른다.` : ''}${dried ? ' 옛 물길은 늪이 되었다.' : ''}`, { imp: 3, causes: [e.id], x: ex, y: ey });
          if (near && dist(near.x, near.y, ex, ey) < 4) refugees(near, '물난리', e.id);
        }
      }
    }
  }
  if (k === 'wildfire') {
    const f = []; for (let i = 0; i < W.tile.length; i++) if (woods(W.tile[i])) f.push(i);
    if (!f.length) return; let c = pick(f), burned = 0; const q = [c], seen = new Set([c]);
    while (q.length && burned < 40) { const i = q.shift(); if (!woods(W.tile[i])) continue; setTile(i, T.GRASS); W.wood[i] = 0; W.stump[i] = RI(40, 70); burned++;
      const x = i % MAP_W, y = (i / MAP_W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = idx(x + dx, y + dy); if (inb(x + dx, y + dy) && !seen.has(j) && R() < .75) { seen.add(j); q.push(j); } } }
    addEvent('wildfire', `메마른 숲에 불이 붙어 나무 ${burned}그루가 타 버렸다.`, { imp: 3, causes: [W.active.drought.id], x: c % MAP_W, y: (c / MAP_W) | 0 });
  }
}
function nearWaterR(i, r) { const x = i % MAP_W, y = (i / MAP_W) | 0; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (inb(x + dx, y + dy) && W.tile[idx(x + dx, y + dy)] === T.WATER) return true; return false; }
const eraVils = (i) => W.vils.filter(v => v.alive && eraIdx(v) >= i && members(v).length >= 8);
function positive(s) {
  const opts = [];
  if (eraVils(2).length && cool('knight', 6)) opts.push('knight');
  if (eraVils(3).some(v => has(v, 'printing')) && cool('paper', 12)) opts.push('paper');
  if (eraVils(4).length && cool('vote', 8)) opts.push('vote');
  if (eraVils(5).length && cool('robots', 10)) opts.push('robots');
  if (cool('wanderer', 1.5)) opts.push('wanderer');
  if (cool('herd', 4)) opts.push('herd');
  if (cool('teacher', 10) && W.vils.some(v => v.alive && v.tech.length < 5)) opts.push('teacher');
  if (s <= 2 && cool('bounty', 1.5)) opts.push('bounty', 'bounty');
  if (!opts.length) return;
  const k = pick(opts), d = day(); W.cool = W.cool || {}; W.cool[k] = d;
  if (k === 'knight') {
    const v = pick(eraVils(2)), p = members(v).filter(q => ageOf(q) >= 18 && ageOf(q) < 50 && !q.nick).sort((a, b) => b.traits.brave - a.traits.brave)[0];
    if (p) { giveNick(p, '기사'); emote(p, '!', 50); remember(p, `${v.name}의 기사로 서임되었다`, 3); addEvent('knight', `${v.name}에서 서임식이 열렸다. 용감한 ${이가(p.name)} 무릎을 꿇고 일어나자 사람들은 그를 '기사 ${p.name}'${josa(p.name, '이라', '라')} 불렀다.`, { imp: 3, who: [p.id], v: v.id, x: p.x, y: p.y }); }
  }
  if (k === 'paper') {
    const v = pick(eraVils(3).filter(x => has(x, 'printing')));
    for (const o of W.vils) if (o.alive && o !== v && dist(o.x, o.y, v.x, v.y) <= 50) { o.base[v.id] = (o.base[v.id] || 0) + 4; v.base[o.id] = (v.base[o.id] || 0) + 4; }
    addEvent('paper', `${v.name}에서 첫 신문이 찍혀 나왔다. 이웃 마을들의 소식이 하루 만에 퍼지기 시작했다.`, { imp: 2, v: v.id, x: v.x, y: v.y });
  }
  if (k === 'vote') {
    const v = pick(eraVils(4)), c = members(v).filter(q => ageOf(q) >= 30 && ageOf(q) < 70).sort((a, b) => (b.traits.social + b.traits.kind) - (a.traits.social + a.traits.kind));
    if (c.length >= 2) {
      const win = R() < .6 ? c[0] : c[1], old = v.leader >= 0 ? byId(v.leader) : null;
      if (old && old !== win) old.job = 'gather';
      v.leader = win.id; win.job = 'lead'; v.elect = true; v.gov = 'elect'; emote(win, '!', 60); life(win, `${v.name}의 선거에서 뽑힘`);
      addEvent('vote', `${v.name}에서 처음으로 선거가 열렸다. 표를 센 끝에 ${이가(win.name)} 새 ${로(leaderTitle(v))} 뽑혔다.${old && old !== win && old.alive ? ` ${old.name}은(는) 자리에서 물러났다.`.replace('은(는)', josa(old.name, '은', '는')) : ''}`, { imp: 3, who: [win.id], v: v.id, x: v.x, y: v.y });
    }
  }
  if (k === 'robots') {
    const v = pick(eraVils(5)); v.stock.food += members(v).length * 2; v.stock.wood += 20;
    addEvent('robots', `${v.name}의 기계들이 스스로 밭을 갈고 집을 고치기 시작했다. 사람들은 처음으로 일하지 않는 오후를 맞았다.`, { imp: 2, v: v.id, x: v.x, y: v.y });
  }
  if (k === 'bounty') { const e = addEvent('bounty', '들판에 열매가 주렁주렁 열렸다. 풍요로운 계절이다.', { imp: 2 }); W.active.bounty = { id: e.id, until: d + DPS }; fulfil('bounty', e); }
  if (k === 'herd') { const sp = randomLand(t => grassy(t), 10); if (sp) { for (let n = RI(5, 8); n > 0; n--) spawnAnimal('deer', sp[0], sp[1]); addEvent('herd', '사슴 떼가 들판을 가로질러 왔다. 사냥꾼들의 눈이 반짝였다.', { imp: 2, x: sp[0], y: sp[1] }); } }
  if (k === 'teacher') {
    const v = pick(W.vils.filter(x => x.alive && x.tech.length < 5)); const known = [...new Set(W.vils.flatMap(x => x.tech))].filter(t => !has(v, t));
    const BASIC = ['fire', 'tools', 'wood', 'farming', 'storage', 'writing'];
    const t = known.length ? pick(known) : BASIC.find(t => !has(v, t));
    if (v && t) { const p = makePerson({ age: RI(40, 60), x: v.x, y: v.y, vil: v.id }); life(p, `먼 곳에서 와서 ${v.name}에 머묾`); v.tech.push(t); addEvent('teacher', `흰 수염의 나그네 ${이가(p.name)} ${v.name}에 머물며 ${TECH[t].name}에 대해 가르쳐 주었다.`, { imp: 3, who: [p.id], v: v.id }); }
  }
  if (k === 'wanderer') {
    const vs = W.vils.filter(v => v.alive); if (!vs.length) return; const v = pick(vs);
    if (v.eth.xeno <= -2 && R() < (v.inn && day() - v.inn < 5 ? .4 : .7)) { addEvent('wanderer', `낯선 떠돌이가 ${v.name}을 찾아왔지만, 사람들은 문을 열어 주지 않았다.`.replace(`${v.name}을`, 을를(v.name)), { imp: 2, v: v.id }); return; }
    const n = RI(1, 2); const ps = [];
    for (let i = 0; i < n; i++) {
      const edge = nearestTile(v.x + RI(-12, 12), v.y + RI(-12, 12), 6, (x, y) => passable(x, y) && components()[idx(x, y)] === components()[idx(v.x, v.y)]) || [v.x, v.y];
      const p = makePerson({ age: RI(16, 40), x: edge[0], y: edge[1], vil: v.id }); ps.push(p);
      life(p, `먼 곳에서 떠돌다 ${v.name}에 합류함`);
      for (const q of members(v)) { q.rel[p.id] = RI(-5, 15); p.rel[q.id] = RI(0, 20); }
    }
    addEvent('wanderer', `낯선 떠돌이 ${ps.map(p => p.name).join(', ')}${josa(ps[ps.length - 1].name, '이', '가')} ${v.name}에 찾아와 함께 살기로 했다.`, { imp: 2, who: ps.map(p => p.id), v: v.id, x: v.x, y: v.y });
  }
}


// ============================================================
// PART II — a world that feels lived in
// animals, dreams, habits, grief, diaries, rumours, crime, rites,
// faith and myths, trade and diplomacy, omens, place names, ruins
// ============================================================

// ---------- small helpers ----------
const terrWord = (x, y) => { const t = W.tile[idx(x, y)]; return nearWaterR(idx(x, y), 1) ? pick(['여울', '물가', '나루']) : woods(t) ? '숲' : t === T.HILL ? '언덕' : t === T.SAND ? '모래톱' : t === T.SWAMP ? '늪' : pick(['들', '벌판', '둔덕']); };
const nearFire = (q) => W.blds.some(b => b.type === 'fire' && dist(b.x, b.y, q.x, q.y) <= 3);
const kinOf = (a, b) => a.partner === b.id || a.kids.includes(b.id) || b.kids.includes(a.id) || (a.parents.length && a.parents.some(x => b.parents.includes(x)));
const adultsOf = (v) => members(v).filter(p => ageOf(p) >= 16);
const tabooOf = (v, k) => v && v.faith >= 0 && W.myths.find(m => m.id === v.faith)?.taboo?.k === k;
const disp = (p) => p.nick ? `${p.nick} ${p.name}` : p.name;
// people bucketed into 8x8-tile cells once per tick, so "who is near here?" only looks next door
let GRID = null, gridTick = -1;
function grid() {
  if (gridTick === W.tick && GRID) return GRID;
  GRID = new Map(); gridTick = W.tick;
  for (const p of alive()) { const k = (p.x >> 3) * 1024 + (p.y >> 3); let c = GRID.get(k); if (!c) GRID.set(k, c = []); c.push(p); }
  return GRID;
}
function nearestPerson(x, y, r, test = () => true) {
  if (r <= 24) {
    let b = null, bd = r + 1; const G = grid(), c0 = (x - r - 1) >> 3, c1 = (x + r + 1) >> 3, d0 = (y - r - 1) >> 3, d1 = (y + r + 1) >> 3;
    for (let cx = c0; cx <= c1; cx++) for (let cy = d0; cy <= d1; cy++) { const c = G.get(cx * 1024 + cy); if (!c) continue;
      for (const p of c) { if (!p.alive || !test(p)) continue; const d = dist(x, y, p.x, p.y); if (d < bd) { bd = d; b = p; } } }
    return b;
  }
  let b = null, bd = r + 1; for (const p of alive()) { if (!p.alive || !test(p)) continue; const d = dist(x, y, p.x, p.y); if (d < bd) { bd = d; b = p; } } return b; }
function giveNick(p, nick) { if (p.nick) return; p.nick = nick; life(p, `'${nick}'라는 별명으로 불리게 됨`); clanFame(p, 1, 'nick'); }
function later(o) { W.later.push(o); }
// a name for a spot: a named place nearby, else the nearest town and which way from it
function placeName(x, y) {
  const pl = placeNear(x, y, 5); if (pl) return pl.name;
  const v = W.vils.filter(o => o.alive).sort((a, b) => dist(a.x, a.y, x, y) - dist(b.x, b.y, x, y))[0];
  if (!v) return '낯선 땅'; const d = dist(v.x, v.y, x, y); if (d < 6) return v.name;
  const dx = x - v.x, dy = y - v.y, dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? '동쪽' : '서쪽') : (dy > 0 ? '남쪽' : '북쪽');
  return `${v.name} ${dir}의 ${TERRAIN_NAMES[W.tile[idx(x, y)]] || '땅'}`;
}
function placeNear(x, y, r = 4) { let b = null, bd = r + 1; for (const pl of W.places) { const d = dist(pl.x, pl.y, x, y); if (d < bd) { bd = d; b = pl; } } return b; }

// ---------- place names ----------
const PLACE_T = {
  far: ['{n}이 본 해안', '먼 바다 끝의 {t}', '{n}의 새 땅'],
  blood: ['피의 {t}', '울음의 {t}', '붉은 {t}', '칼바람 {t}'], love: ['연인의 {t}', '{a}와 {b}의 {t}', '약속의 {t}'],
  wolf: ['늑대 {t}', '{n}의 {t}'], grave: ['{n}의 무덤'], tree: ['{n}의 나무'], find: ['{n}의 {t}', '첫 발자국 {t}'],
  drown: ['{n}이 잠든 {t}'], star: ['별이 떨어진 자리'], quake: ['갈라진 {t}'], prophecy: ['예언의 {t}'], battle: ['싸움터 {t}', '{n} 싸움터']
};
function namePlace(x, y, kind, o = {}, ev) {
  if (W.places.some(pl => dist(pl.x, pl.y, x, y) < 5)) return null;
  const tpl = pick(PLACE_T[kind] || PLACE_T.find);
  const name = tpl.replace('{t}', terrWord(x, y)).replace('{n}이', o.n ? 이가(o.n) : '').replace('{n}', o.n || '').replace('{a}와', o.a ? 과와(o.a) : '').replace('{b}', o.b || '');
  if (W.places.some(pl => pl.name === name)) return null;
  const pl = { id: W.places.length + 1, x, y, name, d: day(), ev: ev ? ev.id : 0 };
  W.places.push(pl);
  addEvent('place', `그 뒤로 사람들은 그곳을 '${name}'${josa(name, '이라', '라')} 불렀다.`, { imp: 2, causes: ev ? [ev.id] : [], x, y });
  return pl;
}

// ---------- animals ----------
const ANIMAL = { sheep: { name: '양', food: 3, step: 4 }, deer: { name: '사슴', food: 4, step: 3 }, rabbit: { name: '토끼', food: 1, step: 2 }, wolf: { name: '늑대', food: 2, step: 2 }, bear: { name: '곰', food: 6, step: 4 } };
function spawnAnimal(k, x, y) { const a = { id: ++W.aid, k, x, y, fx: x, fy: y, dir: 0, born: day() - RI(0, DPY * 3), fed: day() }; W.animals.push(a); return a; }
function randomLand(ok, avoid = 0, tries = 400) {
  for (let n = 0; n < tries; n++) {
    const x = RI(1, MAP_W - 2), y = RI(1, MAP_H - 2);
    if (!passable(x, y) || !onMain(x, y) || !ok(W.tile[idx(x, y)], x, y)) continue;
    if (avoid && W.vils.some(v => v.alive && dist(v.x, v.y, x, y) < avoid)) continue;
    return [x, y];
  }
  return null;
}
function genAnimals() {
  W.animals = []; W.aid = W.aid || 0;
  for (let n = 0; n < 16; n++) { const s = randomLand(t => grassy(t) || woods(t), 6); if (s) spawnAnimal('deer', ...s); }
  for (let n = 0; n < 12; n++) { const s = randomLand(t => grassy(t), 4); if (s) spawnAnimal('rabbit', ...s); }
  for (let pk = 0; pk < 2; pk++) { const s = randomLand(t => woods(t), 18); if (s) for (let n = RI(2, 3); n > 0; n--) spawnAnimal('wolf', s[0], s[1]); }
  const b = randomLand(t => woods(t) || t === T.HILL, 20); if (b) spawnAnimal('bear', ...b);
}
function stepAnimal(a, tx, ty, away) {
  let best = null, bs = Infinity;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = a.x + dx, ny = a.y + dy; if (!passable(nx, ny) || W.tile[idx(nx, ny)] === T.SWAMP && a.k !== 'deer') continue;
    const s = dist(nx, ny, tx, ty) * (away ? -1 : 1) + R() * 1.2;
    if (s < bs) { bs = s; best = [nx, ny]; }
  }
  if (best) { a.dir = best[1] > a.y ? 0 : best[1] < a.y ? 3 : best[0] < a.x ? 1 : 2; a.x = best[0]; a.y = best[1]; }
}
function animalsTick() {
  const night = isNight();
  const vilNear = (x, y, r) => W.vils.find(v => v.alive && dist(v.x, v.y, x, y) <= r);
  for (const a of W.animals) {
    a.fx = a.x; a.fy = a.y;
    if (a.dead || (W.tick + a.id) % ANIMAL[a.k].step) continue;
    if (a.k === 'sheep') {
      // a village's flock grazes close to home and never runs from people
      const v = W.vils.find(x => x.id === a.vil);
      if (!v || !v.alive) { a.dead = true; continue; }
      if (R() < .6) continue;
      if (dist(a.x, a.y, v.x, v.y) > 6) stepAnimal(a, v.x, v.y); else stepAnimal(a, a.x + RI(-2, 2), a.y + RI(-2, 2));
      continue;
    }
    if (a.k === 'deer' || a.k === 'rabbit') {
      const p = nearestPerson(a.x, a.y, 3);
      if (p) { stepAnimal(a, p.x, p.y, true); continue; }
      if (R() < .55) continue;
      const v = vilNear(a.x, a.y, 4);
      if (v) stepAnimal(a, v.x, v.y, true); else stepAnimal(a, a.x + RI(-3, 3), a.y + RI(-3, 3));
    } else if (a.k === 'wolf') {
      const hungry = day() - a.fed > 3;
      if (night || hungry) {
        let prey = null, pd = 10;
        for (const b of W.animals) { if (b.dead || (b.k !== 'deer' && b.k !== 'rabbit' && !(b.k === 'sheep' && night))) continue; const d = dist(a.x, a.y, b.x, b.y); if (d < pd) { pd = d; prey = b; } }
        if (prey) {
          if (pd <= 1) {
            const fold = prey.k === 'sheep' && W.vils.find(v => v.id === prey.vil), herder = fold && members(fold).find(q => q.job === 'shepherd' && dist(q.x, q.y, prey.x, prey.y) < 10);
            if (herder && R() < .7) { emote(herder, '!', 30); if (R() < .3) { addEvent('herd', `${fold.name}의 양치기 ${이가(herder.name)} 횃불을 휘둘러 늑대를 쫓아냈다.`, { imp: 2, who: [herder.id], v: fold.id, x: prey.x, y: prey.y }); remember(herder, '밤중에 늑대를 쫓아 양을 지켰다', 2); } stepAnimal(a, a.x * 2 - prey.x, a.y * 2 - prey.y); continue; }
            if (R() < .3) {
              prey.dead = true; a.fed = day();
              if (fold && cool('sheepLoss' + fold.id, 3)) { W.cool['sheepLoss' + fold.id] = day(); addEvent('herd', `늑대가 밤사이 ${fold.name}의 양을 물어갔다. 아침에 울타리 곁에 털뭉치만 남아 있었다.`, { imp: 2, v: fold.id, x: prey.x, y: prey.y }); for (const q of adultsOf(fold).filter(q => q.traits.brave > .6).slice(0, 2)) remember(q, '늑대가 우리 양을 물어갔다', 2); }
            }
          } else stepAnimal(a, prey.x, prey.y);
          continue;
        }
        if (night && day() - a.fed > 6 && R() < .35) {
          const p = nearestPerson(a.x, a.y, 9, q => !nearFire(q) && !(W.vils.find(v => v.id === q.vil)?.dogs && dist(vilOf(q).x, vilOf(q).y, q.x, q.y) < 8));
          if (p) { if (dist(a.x, a.y, p.x, p.y) <= 1) wolfAttack(a, p); else stepAnimal(a, p.x, p.y); continue; }
        }
      }
      const v = vilNear(a.x, a.y, 7);
      if (v && !night) stepAnimal(a, v.x, v.y, true);
      else if (R() < .5) { const mate = W.animals.find(b => b.k === 'wolf' && b !== a && dist(a.x, a.y, b.x, b.y) < 12); if (mate && dist(a.x, a.y, mate.x, mate.y) > 3) stepAnimal(a, mate.x, mate.y); else stepAnimal(a, a.x + RI(-3, 3), a.y + RI(-3, 3)); }
    } else if (a.k === 'bear') {
      if (R() < .6) continue;
      const p = nearestPerson(a.x, a.y, 1);
      if (p && R() < .05) { bearAttack(a, p); continue; }
      const v = vilNear(a.x, a.y, 9);
      if (v) stepAnimal(a, v.x, v.y, true); else stepAnimal(a, a.x + RI(-3, 3), a.y + RI(-3, 3));
    }
  }
  if (W.tick % 12 === 0) W.animals = W.animals.filter(a => !a.dead);
}
function wolfAttack(a, p) {
  a.fed = day() - 1;
  const v = vilOf(p), age = ageOf(p);
  const fight = p.traits.brave * .5 + (p.skill.hunt || 0) * .4 + (has(v, 'metal') ? .2 : 0) + (age >= 16 && age < 60 ? .15 : -.25) + R() * .45;
  p.health -= RI(18, 40); p.harm = '늑대'; p.scars = (p.scars || 0) + 1; emote(p, '!', 40);
  const killed = fight > .78;
  if (killed) { a.dead = true; giveNick(p, '늑대잡이'); dreamCheck(p, 'hunt'); }
  remember(p, killed ? '덤벼든 늑대와 싸워 이겼다' : '늑대에게 물렸다. 그 노란 눈을 잊을 수 없다', 3);
  life(p, killed ? '늑대와 맞서 싸워 이김' : '늑대에게 물려 흉터가 남음');
  const pl = placeNear(p.x, p.y);
  const e = addEvent('wolf', killed ? `${이가(p.name)} 덤벼든 늑대를 물리쳤다.${pl ? ` (${pl.name})` : ''}` : `${ageOf(p) < 14 ? '아이 ' : ''}${이가(p.name)} 늑대에게 물렸다.${pl ? ` (${pl.name})` : ''}`, { imp: killed || age < 14 ? 3 : 2, who: [p.id], v: p.vil, x: p.x, y: p.y });
  if (killed) namePlace(p.x, p.y, 'wolf', { n: p.name }, e);
  if (v && !killed && !W.later.some(l => l.k === 'wolfhunt' && l.v === v.id)) later({ d: day() + 1, k: 'wolfhunt', v: v.id, ev: e.id });
  return e;
}
function bearAttack(a, p) {
  const fight = p.traits.brave * .4 + (p.skill.hunt || 0) * .4 + (has(vilOf(p), 'metal') ? .25 : 0) + R() * .35;
  p.health -= RI(30, 60); p.harm = '곰'; p.scars = (p.scars || 0) + 1; emote(p, '!', 40);
  const killed = fight > .92;
  if (killed) { a.dead = true; giveNick(p, '곰을 쓰러뜨린'); dreamCheck(p, 'hunt'); }
  remember(p, killed ? '곰을 쓰러뜨렸다. 아직도 손이 떨린다' : '곰의 발톱에 찢겼다', 3);
  life(p, killed ? '곰과 싸워 쓰러뜨림' : '곰에게 습격당함');
  const e = addEvent('bear', killed ? `${이가(p.name)} 숲에서 마주친 곰을 쓰러뜨렸다. 마을 사람들이 몰려와 그 가죽을 구경했다.` : `${이가(p.name)} 숲에서 곰에게 습격당했다.`, { imp: 3, who: [p.id], v: p.vil, x: p.x, y: p.y });
  if (killed) { const v = vilOf(p); if (v) v.stock.food += 6; namePlace(p.x, p.y, 'wolf', { n: p.name }, e); }
}
// flocks: once a place can farm and store, some families keep sheep; the flock feeds them through the year
function herdDay(s) {
  for (const v of W.vils) {
    if (!v.alive) continue;
    const m = members(v).length, flock = W.animals.filter(a => a.k === 'sheep' && a.vil === v.id && !a.dead);
    if (!has(v, 'farming') || !has(v, 'storage') || m < 10) continue;
    if (!v.herd && R() < .05) { v.herd = day(); addEvent('herd', `${v.name} 사람들이 들판의 양을 붙잡아 울타리 안에 기르기 시작했다.`, { imp: 2, v: v.id, x: v.x, y: v.y }); }
    if (!v.herd) continue;
    const want = Math.min(8, 2 + Math.floor(m / 7));
    if (flock.length < want && R() < .3) { const sp = freeSpot(v, 2, 5); if (sp) { const a = spawnAnimal('sheep', sp[0], sp[1]); a.vil = v.id; a.born = day() - RI(0, DPY * 6); } }   // mixed ages, so a flock never grows old all at once
    if (s === 2) v.stock.food += flock.length * 2;
  }
}
function animalsDay() {
  const s = seasonOf(day()), cnt = (k) => W.animals.filter(a => a.k === k && !a.dead).length;
  let forest = 0; for (const t of W.tile) if (woods(t)) forest++;
  const deerCap = Math.max(6, Math.round(forest / 14 * (W.climate.k === 'cold' ? .8 : 1)));
  if (s === 0) {
    const born = [];
    for (const a of W.animals) {
      if (a.dead) continue;
      if (a.k === 'deer' && cnt('deer') + born.length < deerCap && R() < .07) born.push(['deer', a.x, a.y]);
      if (a.k === 'rabbit' && cnt('rabbit') + born.length < 30 && R() < .1) born.push(['rabbit', a.x, a.y]);
      if (a.k === 'wolf' && cnt('wolf') + born.length < 9 && cnt('deer') > 10 && R() < .025) born.push(['wolf', a.x, a.y]);
    }
    for (const b of born) { const c = spawnAnimal(...b); c.born = day(); }
  }
  for (const a of W.animals) {
    if (a.k === 'wolf' && day() - a.fed > 16) a.dead = true;
    if ((day() - a.born) / DPY > ({ rabbit: 4, bear: 22 }[a.k] || 11) && R() < .03) a.dead = true;
  }
  W.animals = W.animals.filter(a => !a.dead);
  herdDay(s);
  // hunted out and fenced out: a wild kind can vanish from the world, and come back only if the woods do
  W.gone = W.gone || {}; W.hunted = W.hunted || {};
  for (const k of ['deer', 'wolf', 'bear']) {
    const n = cnt(k), y = yearOf(day());
    if (!W.gone[k] && n === 0 && (W.hunted[k] || 0) >= (k === 'deer' ? 25 : 4) && (forest < W.tile.length * .12 || W.vils.some(v => v.alive && eraIdx(v) >= 3))) {
      W.gone[k] = y; addEvent('extinct', `마지막 ${ANIMAL[k].name}${josa(ANIMAL[k].name, '이', '가')} 사라졌다. 아이들은 ${ANIMAL[k].name}${josa(ANIMAL[k].name, '을', '를')} 이야기로만 듣게 되었다.`, { imp: 3 });
    } else if (W.gone[k] && ((forest > W.tile.length * .15 && y - W.gone[k] > 30) || y - W.gone[k] > 70) && R() < .008) {
      const sp = randomLand(t => woods(t), 16); if (sp) { const gone = y - W.gone[k]; for (let m = 0; m < 3; m++) spawnAnimal(k, ...sp); delete W.gone[k]; W.hunted[k] = 0; addEvent('extinct', `${gone}년 만에 숲으로 ${ANIMAL[k].name} 무리가 돌아왔다. 노인들이 눈을 비볐다.`, { imp: 3, x: sp[0], y: sp[1] }); }
    }
  }
  if (cnt('deer') < 3 && !W.gone.deer && R() < .05) { const sp = randomLand(t => woods(t), 14); if (sp) for (let n = 0; n < 3; n++) spawnAnimal('deer', ...sp); }
  if (cnt('rabbit') < 3 && R() < .08) { const sp = randomLand(t => grassy(t), 10); if (sp) for (let n = 0; n < 3; n++) spawnAnimal('rabbit', ...sp); }
  if (!cnt('wolf') && !W.gone.wolf && R() < .004) { const sp = randomLand(t => woods(t), 18); if (sp) { for (let n = 0; n < 3; n++) spawnAnimal('wolf', ...sp); addEvent('wolves', '먼 숲에서 늑대 울음소리가 다시 들려오기 시작했다.', { imp: 2, x: sp[0], y: sp[1] }); } }
  if (!cnt('bear') && !W.gone.bear && R() < .002) { const sp = randomLand(t => woods(t) || t === T.HILL, 20); if (sp) spawnAnimal('bear', ...sp); }
}
function actHunt(p, v) {
  let best = null, bd = 15;
  for (const a of W.animals) {
    if (a.dead || !(a.k === 'deer' || a.k === 'rabbit' || (a.k === 'wolf' && p.traits.brave > .72))) continue;
    if (a.k === 'deer' && tabooOf(v, 'deer')) continue;
    const d = dist(p.x, p.y, a.x, a.y); if (d < bd && dist(a.x, a.y, v.x, v.y) < 24) { bd = d; best = a; }
  }
  if (!best) return false;
  return setAct(p, 'hunt', best.x, best.y, 3, { aid: best.id });
}

// ---------- dreams ----------
const DREAMS = {
  lead: { text: '마을을 이끄는 사람이 되는 것', done: '마을을 이끄는 자리에 올랐다' },
  far: { text: '세상 끝을 보는 것', done: '아무도 가 보지 못한 먼 땅을 밟았다' },
  family: { text: '아이들로 북적이는 집', done: '아이 셋을 키워 냈다' },
  house: { text: '가족을 위한 튼튼한 나무 집', done: '가족의 나무 집을 지었다' },
  master: { text: '누구보다 솜씨 좋은 사람이 되는 것', done: '마을에서 가장 솜씨 좋은 사람이 되었다' },
  love: { text: '평생을 함께할 사람을 만나는 것', done: '평생의 짝을 만났다' },
  hunt: { text: '맹수를 쓰러뜨리는 것', done: '맹수를 쓰러뜨렸다' },
  revenge: { text: '원수를 갚는 것', done: '마침내 원수를 갚았다' }
};
function giveDream(p) {
  const t = p.traits;
  const w = [['lead', t.ambitious * 2], ['far', t.curious * 1.6], ['family', t.kind + t.social * .5], ['house', t.diligent * .8], ['master', t.diligent * 1.1], ['love', p.partner < 0 ? t.social * 1.4 : 0], ['hunt', t.brave * 1.1]];
  let r = R() * w.reduce((s, x) => s + x[1], 0), k = 'family';
  for (const [kk, ww] of w) { r -= ww; if (r <= 0) { k = kk; break; } }
  p.dream = { k, d: day(), st: 'on' }; life(p, `꿈이 생김 — ${DREAMS[k].text}`);
}
function dreamCheck(p, k, target) {
  if (!p || !p.dream || p.dream.st !== 'on' || p.dream.k !== k) return;
  if (k === 'revenge' && target !== undefined && p.dream.target !== target) return;
  if (day() - p.dream.d < DPY * 3) return;   // a dream has to be carried a few years before it can come true
  p.dream.st = 'done'; p.dream.done = day();
  life(p, `꿈을 이룸 — ${DREAMS[k].done}`); remember(p, `오랜 꿈을 이뤘다. ${DREAMS[k].done}`, 3); emote(p, '!', 50);
  addEvent('dream', `${이가(p.name)} 오랜 꿈을 이뤘다 — ${DREAMS[k].done}.`, { imp: 2, who: [p.id], v: p.vil, x: p.x, y: p.y });
}
function setRevenge(p, target, why) {
  if (ageOf(p) < 10 || (p.dream && p.dream.st === 'on' && p.dream.k === 'revenge')) return;
  if (p.dream && p.dream.st === 'on' && R() > .6) return;
  p.dream = { k: 'revenge', d: day(), st: 'on', target, why };
  life(p, `복수를 다짐함 — ${why}`);
}
function dreamsDay(p) {
  if (!p.hobby && ageOf(p) >= 11 && R() < .03) giveHobby(p);
  const d = p.dream, a = ageOf(p); if (!d || d.st !== 'on') return;
  const give = (d.k === 'love' && a > 48) || (d.k === 'lead' && a > 62) || (d.k === 'far' && a > 56) || (d.k === 'family' && a > 46 && p.sex === 'f') || (d.k === 'hunt' && a > 58);
  if (give) { d.st = 'lost'; life(p, `꿈을 접음 — ${DREAMS[d.k].text}`); remember(p, `${DREAMS[d.k].text}… 이제는 놓아주기로 했다`, 2); }
  if (d.k === 'master' && Math.max(...Object.values(p.skill)) >= .8) dreamCheck(p, 'master');
  if (d.k === 'family' && p.kids.filter(k => byId(k)?.alive).length >= 3) dreamCheck(p, 'family');
}

// ---------- habits ----------
const HABITS = {
  dawn: { h: [5.6, 7], act: '새벽 강가를 거니는 중', desc: '새벽마다 강가를 거닐' },
  dusk: { h: [18, 19.5], act: '해 지는 언덕에 앉아 있는 중', desc: '해 질 녘마다 언덕에 앉아 있' },
  stars: { h: [21, 22.5], act: '풀밭에 누워 별을 세는 중', desc: '밤마다 풀밭에 누워 별을 세' },
  shade: { h: [12, 13.5], act: '늘 찾는 나무 그늘에서 쉬는 중', desc: '한낮이면 늘 같은 나무 그늘에서 쉬' },
  fire: { h: [19, 21], act: '모닥불가에서 옛이야기를 하는 중', desc: '저녁마다 모닥불가에서 이야기를 들려주' }
};
function giveHabit(p) {
  const v = vilOf(p); if (!v) return;
  const home = (p.home >= 0 && bldById(p.home)) || v;
  const opts = [];
  const w = nearestTile(home.x, home.y, 12, (x, y, i) => passable(x, y) && nearWater(x, y) && W.bld[i] < 0); if (w) opts.push(['dawn', w]);
  const hill = nearestTile(home.x, home.y, 12, (x, y, i) => W.tile[i] === T.HILL); if (hill) opts.push(['dusk', hill]);
  const st = nearestTile(home.x, home.y, 6, (x, y, i) => grassy(W.tile[i]) && W.bld[i] < 0 && !W.farm[i] && dist(x, y, home.x, home.y) >= 3); if (st) opts.push(['stars', st]);
  const tr = nearestTile(home.x, home.y, 10, (x, y, i) => passable(x, y) && grassy(W.tile[i]) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => inb(x + dx, y + dy) && woods(W.tile[idx(x + dx, y + dy)]))); if (tr) opts.push(['shade', tr]);
  if (ageOf(p) >= 45 && has(v, 'fire')) opts.push(['fire', [v.x, v.y]]);
  if (!opts.length) return;
  const [k, at] = pick(opts);
  p.habit = { k, x: at[0], y: at[1], since: day(), n: 0 };
}

// ---------- diary ----------
const DL_WORDS = { gaze: '하늘만 실컷 올려다봤다', sitwater: '물가에 오래 앉아 있었다', hum: '하루 종일 노래가 입에 붙어 다녔다', wander: '괜히 마을을 몇 바퀴나 돌았다', story: '아이들에게 옛이야기를 해 주었다', listen: '할머니 할아버지 이야기를 들었다', chop: '나무를 베었다', forage: '열매를 땄다', fish: '물고기를 잡았다', farm: '밭일을 했다', build: '집을 지었다', hunt: '사냥을 나갔다', play: '뛰어놀았다', social: '사람들과 이야기를 나눴다', care: '아픈 이를 돌봤다', explore: '먼 곳까지 걸었다', trade: '이웃 마을에 다녀왔다', quarry: '돌을 캤다', fest: '잔치에 갔다', mourn: '무덤에 다녀왔다', habit: '늘 하던 대로 시간을 보냈다', steal: '…아무것도 쓰지 않겠다', idle: '하루 종일 빈둥거렸다', pray: '하늘에 빌었다' };
const DL_TERSE = { gaze: '하늘', sitwater: '물가', hum: '노래', wander: '어슬렁', story: '옛이야기', listen: '옛이야기', chop: '나무 벰', forage: '열매', fish: '물고기', farm: '밭', build: '집 짓기', hunt: '사냥', play: '놂', social: '수다', care: '간호', explore: '먼 길', trade: '이웃 마을', quarry: '돌', fest: '잔치', mourn: '무덤', habit: '늘 하던 일', steal: '…', idle: '쉼', pray: '기도' };
const WX = { '맑음': ['맑음', '하늘이 맑았다', '볕이 좋았다'], '흐림': ['흐림', '하늘이 낮게 내려앉았다', '구름이 많았다'], '비': ['비', '비가 왔다', '빗소리가 좋았다'], '폭풍': ['폭풍', '바람이 무섭게 불었다', '지붕이 날아갈 것 같았다'], '눈': ['눈', '눈이 내렸다', '온 세상이 하얬다'] };
function writeDiary(p) {
  if (!p.alive || ageOf(p) < 8) return;
  const d = day(), mem = p.mem.filter(m => m.d === d - 1 && m.imp >= 2).sort((a, b) => b.imp - a.imp)[0];
  const IDLE = ['idle', 'gaze', 'wander', 'hum', 'sitwater', 'walk', 'sleep', 'eat', 'deliver'];
  const acts = Object.entries(p.dl || {}).filter(([k]) => !IDLE.includes(k)).sort((a, b) => b[1] - a[1]);
  const top = acts.length ? (acts.length > 1 && R() < .4 ? acts[1] : acts[0]) : Object.entries(p.dl || {}).filter(([k]) => ['gaze', 'sitwater', 'hum', 'wander', 'idle'].includes(k)).sort((a, b) => b[1] - a[1])[0];
  if (!mem && p.grief <= 0 && R() < .35) { p.dl = {}; return; }                     // not every day is worth writing down
  const voice = p.traits.social < .35 ? 'terse' : p.traits.social > .68 ? 'chatty' : (p.traits.curious > .6 && p.traits.kind > .55) ? 'poet' : 'plain';
  const wx = WX[W.weather] || WX['맑음'];
  let t;
  if (p.grief > 0 && p.griefFor && R() < .6) {
    const g = byId(p.griefFor)?.name || '그 사람';
    t = voice === 'terse' ? `${g}. 없다.` : voice === 'chatty' ? `${이가(g)} 없는 아침이 또 왔다. 누구한테라도 ${g} 얘기를 하고 싶다.` : voice === 'poet' ? `${wx[2]}. ${g}도 이 하늘을 보면 좋을 텐데.` : `${이가(g)} 없는 하루가 또 지나갔다.`;
  } else if (mem) {
    t = voice === 'terse' ? `${mem.text.split(/[.,]/)[0]}.` : voice === 'chatty' ? `${mem.text}. 아직도 가슴이 두근거린다. 다들 이 얘기를 들어야 한다!` : voice === 'poet' ? `${wx[1]}. ${mem.text}. 오래 기억하게 될 것 같다.` : `${mem.text}.`;
  } else if (top) {
    const k = top[0];
    if (k === 'habit' && p.habit) { DL_WORDS.habit = { dawn: '새벽 강가를 걸었다', dusk: '해 지는 언덕에 앉아 있었다', stars: '풀밭에 누워 별을 셌다', shade: '늘 가는 나무 그늘에서 쉬었다', fire: '모닥불가에서 이야기를 들려주었다' }[p.habit.k]; DL_TERSE.habit = { dawn: '새벽 강', dusk: '노을', stars: '별', shade: '그늘', fire: '모닥불' }[p.habit.k]; }
    const friend = p.lastTalk && byId(p.lastTalk), fr = friend && friend.alive && R() < .45 ? (voice === 'terse' ? ` ${friend.name}.` : ` ${과와(friend.name)} ${pick(['한참 이야기했다', '같이 웃었다', '잠깐 마주쳤다', '말다툼을 할 뻔했다'])}.`) : '';
    const SEA = [['들꽃이 피기 시작했다', '새싹 냄새가 난다', '아침 공기가 아직 차다'], ['햇볕이 뜨겁다', '매미 소리가 시끄럽다', '저녁 바람이 좋다'], ['나뭇잎이 붉게 물들었다', '해가 짧아졌다', '겨울 준비를 해야 한다'], ['손이 곱는다', '입김이 하얗다', '밤이 길다']][seasonOf(day())];
    t = voice === 'terse' ? `${DL_TERSE[k] || '하루'}. ${wx[0]}.${fr}` : voice === 'chatty' ? `오늘은 ${DL_WORDS[k] || '하루를 보냈다'}. ${pick([wx[1], pick(SEA)])}.${fr} ${pick(['힘들었지만 뿌듯하다.', '내일도 이랬으면.', '저녁에 먹은 게 맛있었다!', '누가 내 얘기 좀 들어 줬으면.', '오늘은 일찍 자야지.'])}` : voice === 'poet' ? `${pick([wx[2], pick(SEA)])}. ${DL_WORDS[k] || '하루를 보냈다'}.${fr}` : `${DL_WORDS[k] || '하루를 보냈다'}. ${pick([wx[1], pick(SEA)])}.${fr}`;
  } else return;
  if (p.hunger < 20 && R() < .6) t += voice === 'terse' ? ' 배고픔.' : ' 배가 고프다.';
  if (p.sick > 0 && R() < .6) t += voice === 'terse' ? ' 기침.' : ' 몸이 뜨겁고 기침이 난다.';
  if (p.diary.slice(-3).some(x => x.t === t)) return;   // the same line again so soon says nothing new
  p.diary.push({ d: d - 1, t }); while (p.diary.length > 14) p.diary.shift();
  p.dl = {};
}

// ---------- rumours ----------
const RUMOR = {
  fight: [(a, b) => `${과와(a)} ${이가(b)} 크게 다퉜다`, (a, b) => `${이가(a)} ${을를(b)} 때렸다고 한다`, (a, b) => `${이가(a)} ${을를(b)} 해치려 했다고 한다`],
  love: [(a, b) => `${이가(a)} ${을를(b)} 좋아한다`, (a, b) => `${과와(a)} ${이가(b)} 몰래 만난다고 한다`, (a, b) => `${과와(a)} ${b} 사이에 아이가 있다고 한다`],
  theft: [(a) => `${이가(a)} 곳간의 곡식을 가져갔다`, (a) => `${이가(a)} 곡식을 잔뜩 훔쳐 숨겨 두었다고 한다`, (a) => `${이가(a)} 곳간을 몽땅 털었다고 한다`],
  curse: [(a) => `${이가(a)} 병으로 세상을 떠났다`, (a) => `${a}의 집에 저주가 내렸다고 한다`, (a, b) => `${이가(b)} ${a}에게 저주를 걸었다고 한다`]
};
function makeRumor(kind, a, b, truth = true, level = 0, origin = 0) {
  const r = { id: ++W.rid, kind, a: a.id, b: b ? b.id : -1, level, truth, d: day(), origin };
  r.text = RUMOR[kind][level](a.name, b ? b.name : '누군가');
  W.rumors.push(r); if (W.rumors.length > 80) { const gone = W.rumors.shift(); for (const p of W.people) if (p.heard) p.heard = p.heard.filter(x => x !== gone.id); }
  return r;
}
function hearRumor(p, r, from) {
  if (!p.heard) p.heard = [];
  if (p.heard.includes(r.id) || p.id === r.a) return;
  // the story grows a little each time it is told
  if (r.level < 2 && R() < .1 + (1 - from.traits.kind) * .08) {
    let b = r.b >= 0 ? byId(r.b) : null;
    if (r.kind === 'curse' && r.level === 1) { const victim = byId(r.a); const cand = members(vilOf(victim) || { id: -1 }).filter(q => q !== victim && aff(q, victim) < -10); b = cand.length ? pick(cand) : null; if (!b) return; }
    r = makeRumor(r.kind, byId(r.a), b, false, r.level + 1, r.origin || r.id);
    if (r.level === 2) {
      const subj = r.kind === 'curse' ? byId(r.b) : byId(r.a);
      addEvent('rumor', `헛소문이 돌기 시작했다 — "${r.text}". 사실과 다르다.`, { imp: 2, who: [subj?.id].filter(Boolean), v: p.vil, causes: [], x: p.x, y: p.y });
    }
  }
  p.heard.push(r.id); if (p.heard.length > 30) p.heard.shift();
  const A = byId(r.a), B = r.b >= 0 ? byId(r.b) : null;
  if (r.kind === 'theft' && A) addAff(p, A, -3 - r.level * 3);
  if (r.kind === 'fight' && A && r.level >= 1) addAff(p, A, -2 - r.level * 2);
  if (r.kind === 'curse' && r.level === 2 && B && A && kinOf(p, A)) {
    addAff(p, B, -35); remember(p, `${이가(B.name)} ${A.name}에게 저주를 걸었다고 들었다`, 3, B.id);
    if (!p.dream || p.dream.st !== 'on') setRevenge(p, B.id, `${A.name}의 죽음`);
    if (!W.later.some(l => l.k === 'misunderstand' && l.p === p.id)) later({ d: day() + 1, k: 'misunderstand', p: p.id, b: B.id, a: A.id });
  }
  if (r.kind === 'love' && A && B && r.level >= 1) {
    for (const [x, y] of [[A, B], [B, A]]) if (x.partner === p.id && p.traits.jealous > .55) { addAff(p, x, -20); addAff(p, y, -25); emote(p, '💢', 40); remember(p, `${과와(x.name)} ${y.name} 이야기를 들었다. 믿고 싶지 않다`, 3, y.id); }
  }
}

// ---------- rites: festivals, weddings, funerals, rain ----------
function startFest(v, k, x, y, h0, h1, o = {}) {
  if (!v || !v.alive) return null;
  if (v.fest && v.fest.t1 > W.tick && !(k === 'funeral' && v.fest.k !== 'funeral')) { if (k === 'funeral' && v.fest.k === 'funeral' && o.dead) v.fest.dead.push(...o.dead); return null; }
  const base = day() * TPD, now = W.tick;
  let t0 = base + Math.round(h0 * 6), t1 = base + Math.round(h1 * 6);
  if (t0 < now + 6) { t0 += TPD; t1 += TPD; }
  v.fest = { id: ++W.eid * 10, k, x, y, t0, t1, who: [], dead: o.dead || [], pair: o.pair || [] };
  return v.fest;
}
function festFor(p, v) {
  const f = v && v.fest; if (!f || W.tick < f.t0 - 8 || W.tick >= f.t1) return null;
  if (f.k === 'funeral') { const ok = f.dead.some(id => { const d = byId(id); return d && (kinOf(p, d) || aff(p, d) >= 25); }) || v.leader === p.id; return ok ? f : null; }
  return f;
}
function endFest(v) {
  const f = v.fest; v.fest = null; if (!f) return;
  const who = f.who.map(byId).filter(p => p && p.alive);
  for (let n = 0; n < Math.min(40, who.length * 2); n++) { const a = pick(who), b = pick(who); if (a && b && a !== b) { addAff(a, b, f.k === 'funeral' ? 2 : 3); addAff(b, a, f.k === 'funeral' ? 2 : 3); } }
  const M = { harvest: '추수 잔치에서 밤늦도록 춤을 췄다', spring: '봄맞이 잔치에서 노래를 불렀다', wedding: '혼례를 축하하며 함께 웃었다', funeral: '장례에서 함께 울었다', rain: '비를 비는 제사에 함께했다' };
  for (const p of who) if (R() < .4) remember(p, M[f.k] || '마을 사람들과 함께 모였다', f.k === 'funeral' ? 2 : 1);
  if (f.k === 'funeral' && who.length) {
    const d = f.dead.map(byId).filter(Boolean);
    const mourner = who.filter(p => d.some(x => p.partner === x.id || x.kids.includes(p.id) || p.kids.includes(x.id))).sort((a, b) => b.traits.kind - a.traits.kind)[0];
    addEvent('funeral', `${d.map(x => x.name).join(', ')}의 장례가 치러졌다. ${who.length}명이 무덤가에 모였다.${mourner ? ` ${이가(mourner.name)} 가장 오래 그 자리를 떠나지 못했다.` : ''}`, { imp: 1, who: [...d.map(x => x.id), mourner?.id].filter(Boolean), v: v.id, x: f.x, y: f.y });
  }
  if ((f.k === 'harvest' || f.k === 'spring') && who.length >= 4 && R() < .5) {
    const [a, b] = [pick(who), pick(who)];
    if (a && b && a !== b && a.partner < 0 && b.partner < 0 && ageOf(a) >= 17 && ageOf(b) >= 17 && a.sex !== b.sex && !kinOf(a, b)) { addAff(a, b, 18); addAff(b, a, 15); remember(a, `잔치에서 ${과와(b.name)} 춤을 췄다`, 2, b.id); remember(b, `잔치에서 ${과와(a.name)} 춤을 췄다`, 2, a.id); makeRumor('love', a, b, true); }
  }
}
function fireSpot(v) { const f = W.blds.find(b => b.vil === v.id && b.type === 'fire'); return f ? [f.x, f.y] : [v.x, v.y]; }
function ritesDay(v) {
  const d = day(), s = seasonOf(d), sd = d % DPS, m = members(v);
  if (v.fest && W.tick >= v.fest.t1) endFest(v);
  if (m.length < 4 || v.fest) return;
  if (s === 2 && sd === 4 && perCap(v) >= 2 && has(v, 'fire')) {
    const [x, y] = fireSpot(v); startFest(v, 'harvest', x, y, 18, 22.5);
    addEvent('fest', `${v.name} 사람들이 ${['모닥불 둘레에서 추수 잔치를 열었다', '모닥불 둘레에서 추수 잔치를 열었다', '장터에 모여 추수 축제를 열었다', '광장에 악단을 불러 추수 축제를 열었다', '거리를 막고 가을 축제를 열었다. 밤하늘에 불꽃이 터졌다', '빛의 축제를 열었다. 도시 위로 빛 그림이 떠올랐다'][Math.min(5, eraIdx(v))]}.${W.active.bounty ? ' 올해는 유난히 풍성했다.' : ''}`, { imp: !v.festN++ || W.active.bounty ? 2 : 1, v: v.id, x, y });
  } else if (s === 0 && sd === 0 && m.length >= 6 && !v.famine) {
    const [x, y] = fireSpot(v); startFest(v, 'spring', x, y, 10, 13);
    if (R() < .5) addEvent('fest', `${v.name}에 봄맞이 잔치가 열렸다. 아이들이 들꽃을 꺾어 왔다.`, { imp: 1, v: v.id, x, y });
  } else if (W.active.drought && (tabooOf(v, 'rain') || W.blds.some(b => b.vil === v.id && b.type === 'shrine')) && v.rainRite !== W.active.drought.id) {
    v.rainRite = W.active.drought.id;
    const sh = W.blds.find(b => b.vil === v.id && b.type === 'shrine'); const [x, y] = sh ? [sh.x, sh.y] : fireSpot(v);
    startFest(v, 'rain', x, y, 16, 19);
    const e = addEvent('rite', `${v.name} 사람들이 모여 비를 내려 달라고 빌었다.`, { imp: v.riteN++ ? 1 : 2, v: v.id, causes: [W.active.drought.id], x, y });
    later({ d: d + 4, k: 'rainCheck', v: v.id, ev: e.id, dr: W.active.drought.id });
  }
}

// ---------- graves & life stories ----------
function epitaph(p) {
  const v = W.vils.find(x => x.id === p.vil);
  const lines = [];
  if (p.dream && p.dream.st === 'done') lines.push({ lead: '마을을 이끈 사람', far: '세상 끝을 본 사람', family: `${p.kids.length}남매의 ${p.sex === 'm' ? '아버지' : '어머니'}`, house: '손수 지은 집에서 살다 간 사람', master: '누구보다 솜씨 좋던 손', love: '한 사람만을 사랑한 이', hunt: '맹수를 쓰러뜨린 사람', revenge: '끝내 원수를 갚은 사람' }[p.dream.k]);
  if (p.nick) lines.push(`'${p.nick}'라 불린 이`);
  if (p.rare === 'prophet') lines.push('앞날을 본 사람');
  if (p.rare === 'genius') lines.push('세상을 앞서 간 머리');
  if (p.kids.length >= 5) lines.push(`${p.kids.length}남매의 ${p.sex === 'm' ? '아버지' : '어머니'}`);
  const t = p.traits;
  lines.push(t.kind > .7 ? '누구에게나 다정했던 사람' : t.brave > .72 ? '두려움을 몰랐던 사람' : t.diligent > .72 ? '해 뜨기 전부터 일하던 손' : t.curious > .72 ? '늘 먼 곳을 바라보던 눈' : t.social > .72 ? '웃음소리가 크던 사람' : ageOf(p) < 10 ? '너무 일찍 떠난 아이' : `${v ? v.name + '의 ' : ''}${JOBS[p.job] || '사람'}`);
  return `${p.name}, 여기 잠들다 — ${lines[0]}`;
}
const PAST = [['태어남', '태어났다'], ['머묾', '머물렀다'], ['쓰러뜨림', '쓰러뜨렸다'], ['길들임', '길들였다'], ['찾아냄', '찾아냈다'], ['끌려감', '끌려갔다'], ['옮겨 감', '옮겨 갔다'], ['돌아옴', '돌아왔다'], ['사라짐', '사라졌다'], ['이룸', '이루었다'], ['접음', '접었다'], ['심음', '심었다'], ['세움', '세웠다'], ['떠남', '떠났다'], ['받음', '받았다'], ['남음', '남았다'], ['이김', '이겼다'], ['짐', '졌다'], ['잃음', '잃었다'], ['얻음', '얻었다'], ['옴', '왔다'], ['됨', '되었다'], ['함', '했다'], ['겪음', '겪었다'], ['헤어짐', '헤어졌다'], ['물려받음', '물려받았다'], ['하나', '하나였다']];
function past(t) { t = t.replace(/\.$/, ''); for (const [a, b] of PAST) if (t.endsWith(a)) return t.slice(0, -a.length) + b; return t + '.'.replace('.', ''); }
const yearWord = (d) => yearOf(d) >= 1 ? `세계력 ${yearOf(d)}년` : '세계가 기록되기 전';
function lifeStory(p) {
  const born = p.life[0]?.text || '';
  const partner = byId(p.lastPartner ?? p.partner) || byId(p.widowOf);
  const kids = p.kids.length, age = Math.floor(ageOf(p));
  const parts = [];
  parts.push(`${은는(p.name)} ${yearWord(p.born)}에 태어났다.`);
  if (born && !born.includes('태어남')) parts.push(past(born) + '.');
  else if (born) parts.push(past(born).replace(/에서 (.+)로 태어났다$/, '의 $1였다').replace(/로 태어났다$/, '였다') + '.');
  if (p.dream) { const t = DREAMS[p.dream.k].text; parts.push(p.dream.st === 'done' ? `${t}${josa(t, '을', '를')} 꿈꿨고, 끝내 그 꿈을 이뤘다.` : p.dream.st === 'lost' ? `${t}${josa(t, '을', '를')} 꿈꿨지만 언젠가 놓아주었다.` : `${t}${josa(t, '을', '를')} 꿈꿨지만, 이루지 못한 채 눈을 감았다.`); }
  if (partner) parts.push(`${과와(partner.name)} 함께 살며 ${kids ? `아이 ${kids}명을 두었다` : '아이는 없었다'}.`);
  else if (kids) parts.push(`아이 ${kids}명을 두었다.`);
  const keys = p.life.slice(1).filter(l => LEADER_RE.test(l.text) || /(발견|물리침|쓰러뜨림|추방|습격|별명|떠나|정착|예언|싸워|흉터|길들임|찾아냄|이김|포로|정변|심음)/.test(l.text)).slice(-3).map(l => past(l.text));
  if (keys.length) parts.push(keys.join('. ') + '.');
  const loss = p.life.filter(l => /잃음$/.test(l.text)).map(l => l.text.replace(/ 잃음$/, ''));
  if (loss.length) { const L = loss.slice(-2).join(', '); parts.push(`${L} 먼저 떠나보냈다.`.replace(/(\S)( 먼저)/, (m, c) => c + josa(L, '을', '를') + ' 먼저').replace(/(을|를)(을|를) 먼저/, '$1 먼저')); }
  if (p.habit && p.habit.n > 20) parts.push(`${HABITS[p.habit.k].desc}던 사람으로 기억된다.`);
  const how = { '매연': '매연에', '갈증': '목말라', '늪 열병': '늪 열병으로', '굶주림': '굶주림 끝에', '역병': '역병으로', '추위': '추위 속에', '노환': '천수를 누리고', '부상': '부상으로', '늑대': '늑대에게 당해', '곰': '곰에게 당해', '결투': '결투 끝에', '전쟁': '싸움터에서', '익사': '물에 빠져', '사고': '뜻밖의 사고로', '실종': '숲으로 사라진 뒤' }[p.cause] || '';
  if (p.alive) parts.push(`지금 ${age}세, 이야기는 아직 이어지고 있다.`); else parts.push(`${age}세에 ${how} 세상을 떠났다.`.replace('  ', ' '));
  return parts.join(' ').replace(/\.\./g, '.');
}
function makeGrave(p) {
  const v = vilOf(p); if (!v || !v.alive) return null;
  if (!v.cem) { const r = tabooOf(v, 'bury') ? [9, 11] : [5, 7]; const sp = freeSpot(v, r[0], r[1]); if (!sp) return null; v.cem = { x: sp[0], y: sp[1] }; }
  const okG = (x, y, i) => buildable(W.tile[i]) && W.bld[i] < 0 && !W.farm[i] && !W.road[i] && W.wear[i] < 15 && !(x === v.x && y === v.y);
  const sp = nearestTile(v.cem.x, v.cem.y, 2, okG) || nearestTile(v.cem.x, v.cem.y, 3, okG);   // keep the graveyard tight
  if (!sp) return null;
  const old = W.blds.filter(b => b.type === 'grave' && b.vil === v.id);
  // the forgotten go first; heroes keep their stones
  if (old.length >= 16) { const o = old.find(b => !(byId(b.who) || {}).nick && !(W.heroes || []).some(h => h.id === b.who)) || old[0]; W.blds = W.blds.filter(b => b !== o); W.bld[idx(o.x, o.y)] = -1; ephemeral.dirty.push(idx(o.x, o.y)); }
  const b = placeBuilding('grave', sp[0], sp[1], v); b.who = p.id; b.text = epitaph(p); p.grave = b.id;
  return b;
}

// ---------- crime and judgement ----------
function exile(p, v, ev) {
  if (v.leader === p.id) v.leader = -1;
  const fam = [p]; const q = p.partner >= 0 && byId(p.partner);
  if (q && q.alive && q.vil === v.id && aff(q, p) > 55 && R() < .55) { fam.push(q); for (const k of p.kids) { const c = byId(k); if (c && c.alive && c.vil === v.id && ageOf(c) < 16) fam.push(c); } }
  const dest = W.vils.filter(o => o.alive && o !== v && !o.outcast && o.eth.xeno > -2 && dist(o.x, o.y, v.x, v.y) < 55).sort((a, b) => dist(a.x, a.y, v.x, v.y) - dist(b.x, b.y, v.x, v.y))[0];
  let nv = dest, text;
  if (!nv) {
    let sp = null; for (let k = 0; k < 60 && !sp; k++) { const a = R() * Math.PI * 2, r = RI(12, 20), x = Math.round(v.x + Math.cos(a) * r), y = Math.round(v.y + Math.sin(a) * r); if (passable(x, y) && grassy(W.tile[idx(x, y)]) && components()[idx(x, y)] === components()[idx(v.x, v.y)] && W.vils.every(o => !o.alive || dist(o.x, o.y, x, y) > 9)) sp = [x, y]; }
    if (!sp) return;
    nv = makeVillage(sp[0], sp[1], { name: `${p.name}의 움막`, tech: v.tech.filter(t => t !== 'writing'), parent: v.id, food: 2 }); nv.outcast = true;
    nv.grudges.push({ vs: v.id, d: day(), amt: -45, written: false, wit: fam.map(x => x.id), why: '추방' });
    text = `${이가(p.name)} ${fam.length > 1 ? '가족과 함께 ' : ''}${v.name}에서 쫓겨나 ${dirWord(sp[0] - v.x, sp[1] - v.y)}쪽 외딴 곳에 움막을 지었다.`;
  } else text = `${v.name}에서 쫓겨난 ${이가(p.name)} ${nv.name}로 흘러들어 갔다.`;
  for (const x of fam) { x.vil = nv.id; bump(); x.home = -1; x.act = null; x.path = null; life(x, x === p ? `${v.name}에서 추방됨` : `${p.name}을 따라 ${v.name}을 떠남`.replace(/을 떠남$/, josa(v.name, '을', '를') + ' 떠남').replace(`${p.name}을`, 을를(p.name))); }
  remember(p, `${v.name} 사람들이 나를 내쫓았다`, 3); setRevenge(p, v.id, '추방');
  p.outcast = true;
  const e = addEvent('exile', text, { imp: 3, who: fam.map(x => x.id), v: v.id, causes: ev ? [ev.id] : [], x: v.x, y: v.y });
  assignJobs(nv); return e;
}
function trial(p, v, evId) {
  if (!p.alive || p.vil !== v.id) return;
  const judge = byId(v.leader) && byId(v.leader).alive ? byId(v.leader) : adultsOf(v).filter(q => q !== p).sort((a, b) => ageOf(b) - ageOf(a))[0];
  if (!judge) return;
  const mercy = judge.traits.kind * .6 + aff(judge, p) / 120 + (p.thefts <= 1 ? .2 : -.25) + (v.famine ? .05 : -.05) + R() * .3;
  let k = mercy > .72 ? 'forgive' : mercy < .32 || p.thefts >= 3 ? 'exile' : 'labor';
  if (k !== 'forgive' && instsOf(v, 'guard').length && eraIdx(v) >= 2) k = 'jail';   // a town with a watch house locks thieves up rather than driving them out
  const ev = { forgive: `${이가(judge.name)} 곡식을 훔친 ${을를(p.name)} 용서했다. "배고픔은 죄가 아니다."`, labor: `${이가(judge.name)} ${p.name}에게 한 계절 동안 곳간을 채우는 벌을 내렸다.`, jail: `${이가(judge.name)} ${을를(p.name)} ${instName(instsOf(v, 'guard')[0] || { kind: 'guard', vil: v.id }, v)} 감옥에 한 철 가두었다.`, exile: `${이가(judge.name)} ${을를(p.name)} 마을에서 내쫓기로 했다.` }[k];
  const e = addEvent('trial', ev, { imp: k === 'exile' ? 3 : 2, who: [judge.id, p.id], v: v.id, causes: [evId], x: v.x, y: v.y });
  life(p, k === 'forgive' ? '도둑질을 용서받음' : k === 'labor' ? '도둑질의 벌로 노역을 함' : k === 'jail' ? '도둑질로 감옥에 갇힘' : '도둑질로 재판을 받음');
  if (k === 'jail') { p.jail = day() + DPS; remember(p, '감옥의 차가운 벽', 3); }
  if (k === 'forgive') { addAff(p, judge, 30); remember(p, `${이가(judge.name)} 나를 용서해 주었다`, 3, judge.id); }
  if (k === 'labor') { p.labor = DPS; addAff(p, judge, -10); }
  if (k === 'exile') exile(p, v, e);
}

// ---------- society: affairs, duels, feuds, coups ----------
function duel(a, b, why, cause) {
  const v = vilOf(a);
  const L = v && byId(v.leader);
  if (L && L.alive && L !== a && L !== b && L.traits.kind > .6 && R() < .5) {
    addAff(a, b, 15); addAff(b, a, 15);
    addEvent('duel', `${과와(a.name)} ${b.name}이 결투를 벌이려 하자 ${이가(L.name)} 둘 사이를 막아섰다.`.replace(`${b.name}이`, 이가(b.name)), { imp: 2, who: [a.id, b.id, L.id], v: a.vil, causes: cause ? [cause] : [], x: a.x, y: a.y });
    return;
  }
  const sc = (p) => p.traits.brave * .6 + p.health / 150 + (p.skill.hunt || 0) * .4 + (ageOf(p) < 45 ? .2 : 0) + R() * .6;
  const [w, l] = sc(a) >= sc(b) ? [a, b] : [b, a];
  l.health -= RI(35, 75); l.harm = '결투'; l.scars = (l.scars || 0) + 1; w.scars = (w.scars || 0) + (R() < .5 ? 1 : 0);
  addAff(l, w, -40); addAff(w, l, -10);
  const e = addEvent('duel', `${why} ${과와(a.name)} ${b.name}, 마침내 결투를 벌였다. ${이가(w.name)} 이겼다.`, { imp: 3, who: [a.id, b.id], v: a.vil, causes: cause ? [cause] : [], x: a.x, y: a.y });
  life(w, `${과와(l.name)}의 결투에서 이김`); life(l, `${과와(w.name)}의 결투에서 짐`);
  dreamCheck(w, 'revenge', l.id);
  if (l.health <= 0) { die(l, '결투', { cause: e.id }); clanFeud(l, w, `${l.name}의 죽음`); namePlace(a.x, a.y, 'blood', {}, e); for (const k of l.kids) { const c = byId(k); if (c && c.alive) setRevenge(c, w.id, `${l.name}의 죽음`); } }
}
function societyDay(v) {
  const m = members(v), d = day(); if (m.length < 3) return;
  for (const p of m) {
    const age = ageOf(p); if (age < 18) continue;
    // a quiet affair
    if (p.partner >= 0 && !p.affair && R() < .01) {
      const sp = byId(p.partner);
      if (sp && aff(p, sp) < 40) {
        const q = m.find(x => x !== p && x !== sp && ageOf(x) >= 18 && x.sex !== p.sex && aff(p, x) >= 65 && aff(x, p) >= 50 && !kinOf(p, x));
        if (q) { p.affair = q.id; q.affair = p.id; addEvent('affair', `${과와(p.name)} ${q.name}, 남몰래 만나기 시작했다.`, { imp: 2, who: [p.id, q.id], v: v.id, x: p.x, y: p.y }); remember(p, `${과와(q.name)} 몰래 만났다`, 2, q.id); }
      }
    }
    if (p.affair && R() < .07) {
      const q = byId(p.affair), sp = byId(p.partner);
      if (!q || !q.alive || !sp || !sp.alive) { p.affair = 0; continue; }
      addAff(sp, p, -55); addAff(sp, q, -65); emote(sp, '💢', 50); p.affair = 0; q.affair = 0;
      const e = addEvent('affair', `${이가(sp.name)} ${과와(p.name)} ${q.name}의 사이를 알아 버렸다.`, { imp: 3, who: [sp.id, p.id, q.id], v: v.id, x: sp.x, y: sp.y });
      makeRumor('love', p, q, true, 1);
      remember(sp, `${이가(p.name)} 나를 속였다`, 3, p.id); life(sp, '배우자의 배신을 알게 됨');
      if (aff(sp, p) < -20 && R() < .6) {
        sp.partner = -1; p.partner = -1; life(sp, `${과와(p.name)} 헤어짐`); life(p, `${과와(sp.name)} 헤어짐`);
        addEvent('divorce', `${과와(sp.name)} ${p.name}, 더는 한 지붕 아래 살지 않기로 했다.`, { imp: 2, who: [sp.id, p.id], v: v.id, causes: [e.id] });
        if (sp.traits.brave > .62 && R() < .5) later({ d: d + RI(2, 10), k: 'duel', a: sp.id, b: q.id, why: '배신에 분노한', cause: e.id });
      }
    }
    // old hatred boils over
    if (p.traits.brave > .6 && R() < .012) {
      const foe = m.find(x => x !== p && ageOf(x) >= 18 && aff(p, x) < -60 && aff(x, p) < -30);
      if (foe) duel(p, foe, '오래 서로를 미워하던');
    }
    // revenge on a person
    if (p.dream && p.dream.st === 'on' && p.dream.k === 'revenge' && typeof p.dream.target === 'number' && byId(p.dream.target)?.alive && byId(p.dream.target).vil === p.vil && age >= 18 && R() < .01) duel(p, byId(p.dream.target), '복수를 다짐한');
  }
  // feuds that outlive their founders
  if (R() < .05) {
    for (const p of m) {
      if (!p.parents.length || ageOf(p) < 16) continue;
      for (const [id, a] of Object.entries(p.rel)) {
        const q = byId(+id); if (!q || !q.alive || a > -35 || !q.parents.length) continue;
        const key = [p.parents[0], q.parents[0]].sort().join('-');
        const pp = byId(p.parents[0]), qp = byId(q.parents[0]);
        if (!pp || !qp || aff(pp, qp) > -30 || W.feuds.includes(key)) continue;
        W.feuds.push(key);
        addEvent('feud', `${pp.name} 집안과 ${qp.name} 집안의 반목이 자식 대까지 이어졌다. ${과와(p.name)} ${q.name}도 서로 말을 섞지 않는다.`, { imp: 2, who: [p.id, q.id], v: v.id });
        break;
      }
    }
  }
  // ambition and coups
  const L = byId(v.leader);
  if (L && L.alive && m.length >= 8 && R() < .05 && !(v.coup && d - v.coup < DPY * 3)) {
    const c = m.filter(p => p !== L && ageOf(p) >= 22 && ageOf(p) < 58 && p.traits.ambitious > .68).sort((a, b) => b.traits.ambitious - a.traits.ambitious)[0];
    if (c) {
      const sup = m.filter(q => q !== c && q !== L && aff(q, c) > aff(q, L) + 12).length, n = m.length - 2;
      if (sup / n > .55) {
        v.coup = d;
        if (L.traits.brave > .65 && sup / n < .7 && R() < .5) {
          const e = addEvent('coup', `${이가(c.name)} ${을를(L.name)} 몰아내려 했지만, ${이가(L.name)} 끝내 자리를 지켰다.`, { imp: 3, who: [c.id, L.id], v: v.id });
          addAff(L, c, -60); exile(c, v, e);
        } else {
          L.job = 'gather'; v.leader = c.id; c.job = 'lead'; dreamCheck(c, 'lead');
          const e = addEvent('coup', `${이가(c.name)} 사람들을 등에 업고 ${을를(L.name)} ${leaderTitle(v)} 자리에서 끌어내렸다.`, { imp: 3, who: [c.id, L.id], v: v.id });
          life(c, `${을를(L.name)} 몰아내고 ${이가(leaderTitle(v))} 됨`); life(L, `${이가(c.name)} 일으킨 정변으로 자리를 잃음`); addAff(L, c, -70);
          const loyal = m.filter(q => q !== L && q !== c && aff(q, L) > aff(q, c) + 10 && ageOf(q) >= 16);
          if (loyal.length >= 3) splitVillage(v, L, loyal, e);
        }
      }
    }
  }
}
function splitVillage(v, head, followers, cause) {
  let best = null, bs = 0;
  for (let k = 0; k < 60; k++) {
    const a = R() * Math.PI * 2, r = RI(16, 38), x = Math.round(v.x + Math.cos(a) * r), y = Math.round(v.y + Math.sin(a) * r);
    if (!passable(x, y) || !grassy(W.tile[idx(x, y)]) || W.vils.some(o => o.alive && dist(o.x, o.y, x, y) < 16)) continue;
    const sc = siteScore(x, y); if (sc > bs) { bs = sc; best = [x, y]; }
  }
  if (!best || !findPath(v.x, v.y, best[0], best[1], 6000)) return;
  const group = [head, ...followers];
  for (const p of [...group]) { for (const k of p.kids) { const c = byId(k); if (c && c.alive && c.vil === v.id && ageOf(c) < 16 && !group.includes(c)) group.push(c); } }
  const share = Math.min(v.stock.food * .3, group.length * 3); v.stock.food -= share;
  const nv = makeVillage(best[0], best[1], { tech: v.tech, parent: v.id, food: share });
  nv.faith = v.faith; nv.leader = head.id; head.job = 'lead';
  nv.grudges.push({ vs: v.id, d: day(), amt: -30, written: has(v, 'writing'), wit: group.map(p => p.id), why: '분열' });
  v.grudges.push({ vs: nv.id, d: day(), amt: -20, written: has(v, 'writing'), wit: members(v).map(p => p.id), why: '분열' });
  for (const p of group) { p.vil = nv.id; bump(); p.home = -1; p.act = null; p.path = null; life(p, `${v.name}을 떠나 ${nv.name}을 세움`.replace(`${v.name}을`, 을를(v.name)).replace(`${nv.name}을`, 을를(nv.name))); }
  addEvent('split', `${v.name}이 둘로 갈라졌다. ${이가(head.name)} 자신을 따르는 ${group.length - 1}명과 함께 떠나 ${을를(nv.name)} 세웠다.`.replace(`${v.name}이`, 이가(v.name)), { imp: 3, who: [head.id], v: nv.id, causes: cause ? [cause.id] : [], x: nv.x, y: nv.y });
  assignJobs(nv); assignJobs(v);
}

// ---------- the land itself changes: slides, new lakes, wandering rivers, lava that makes new shore ----------
function geo(i, t) {
  const old = W.tile[i]; if (old === t) return false;
  PC.map.clear();   // the land changed: yesterday's ways may be wrong
  setTile(i, t); W.geo = W.geo || []; W.geo.push([i, old, t]);
  if (t <= T.WATER || t === T.MOUNTAIN) { W.wood[i] = 0; if (W.farm[i]) W.farm[i] = null; W.bush[i] = 0; W.berry[i] = 0; if (W.road) W.road[i] = 0; const b = W.bld[i] >= 0 && W.blds.find(x => x.id === W.bld[i]); if (b && b.type !== 'statue') { W.blds = W.blds.filter(x => x !== b); W.bld[i] = -1; } }
  PF.comp = null; PF.compW = null;
  return true;
}
const centerSafe = (i) => W.vils.every(v => !v.alive || Math.abs(v.x - i % MAP_W) > 1 || Math.abs(v.y - ((i / MAP_W) | 0)) > 1);
function walkGeo(x, y, steps, can, to, bias) {
  let n = 0;
  for (let s = 0; s < steps; s++) {
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].sort(() => R() - .5); if (bias) dirs.sort((a, b) => bias(x + b[0], y + b[1]) - bias(x + a[0], y + a[1]));
    const d = dirs.find(([dx, dy]) => inb(x + dx, y + dy)); if (!d) break; x += d[0]; y += d[1];
    const i = idx(x, y); if (!can(W.tile[i], i)) { if (R() < .5) break; continue; }
    if (centerSafe(i) && geo(i, typeof to === 'function' ? to(W.tile[i]) : to)) n++;
  }
  return [n, x, y];
}
function refugees(v, why, cause) {
  const m = members(v); if (m.length < 6 || R() > .6) return;
  const go = m.filter(p => R() < .4), head = go.find(p => ageOf(p) >= 20); if (!head || go.length < 3) return;
  let best = null, bs = 0;
  for (let k = 0; k < 60; k++) {
    const a = R() * Math.PI * 2, r = RI(14, 34), x = Math.round(v.x + Math.cos(a) * r), y = Math.round(v.y + Math.sin(a) * r);
    if (!passable(x, y) || !grassy(W.tile[idx(x, y)]) || W.vils.some(o => o.alive && dist(o.x, o.y, x, y) < 15)) continue;
    const sc = siteScore(x, y); if (sc > bs) { bs = sc; best = [x, y]; }
  }
  if (!best || !findPath(v.x, v.y, best[0], best[1], 6000)) return;
  const share = Math.min(v.stock.food * .3, go.length * 3); v.stock.food -= share;
  const nv = makeVillage(best[0], best[1], { tech: v.tech, parent: v.id, food: share, faith: v.faith });
  nv.base[v.id] = 40; v.base[nv.id] = 40; nv.idea = v.idea;
  for (const p of go) { p.vil = nv.id; p.home = -1; p.act = null; p.path = null; life(p, `${을를(why)} 피해 ${nv.name}${josa(nv.name, '으로', '로')} 옮겨 감`); remember(p, `${why} 뒤 살던 곳을 떠났다`, 3); }
  bump();
  addEvent('migrate', `${why} 뒤 ${v.name} 사람 ${go.length}명이 짐을 싸서 떠났다. 그들은 ${dirWord(nv.x - v.x, nv.y - v.y)}쪽에 ${을를(nv.name)} 세웠다.`, { imp: 3, who: [head.id], v: nv.id, causes: cause ? [cause] : [], x: nv.x, y: nv.y });
  electLeader(nv); assignJobs(nv); assignJobs(v);
}

// ---------- faith: myths, taboos, prophets ----------
const GOD_A = { sky: ['하늘', '구름', '비'], river: ['강', '물', '여울'], forest: ['숲', '나무', '잎사귀'], stone: ['땅', '바위', '산'], star: ['별', '달', '해'], sick: ['기침', '열', '검은 숨'], beast: ['늑대', '짐승', '어둠'] };
const GOD_B = ['의 어머니', '의 늙은 눈', '의 주인', '의 아이', '을 삼키는 자', '의 목소리', '의 노인', '을 지키는 자'];
const TABOO = { sky: { k: 'rain', text: '가뭄이 들면 모두 모여 비를 빈다' }, river: { k: 'river', text: '강가에는 밭을 일구지 않는다' }, forest: { k: 'forest', text: '큰 나무는 함부로 베지 않는다' }, stone: { k: 'stone', text: '집을 지을 때는 돌을 바친다' }, star: { k: 'night', text: '그믐밤에는 집 밖에 나가지 않는다' }, sick: { k: 'bury', text: '죽은 이는 마을에서 멀리 묻는다' }, beast: { k: 'deer', text: '사슴을 사냥하지 않는다' } };
const DOMAIN_OF = { drought: 'sky', flood: 'river', wildfire: 'forest', quake: 'stone', volcano: 'stone', eclipse: 'star', comet: 'star', meteor: 'star', plague: 'sick', wolf: 'beast', locust: 'sky', harsh: 'sky' };
function makeMyth(v, domain, ev, founder) {
  const god = pick(GOD_A[domain]) + pick(GOD_B);
  const fixed = god.replace(/을 (삼키는|지키는)/, (m, w) => josa(god.split('을')[0], '을', '를') + ' ' + w);
  const name = fixed.startsWith(god.split('을')[0]) ? fixed : god;
  const why = { sky: '하늘이 비를 거둔', river: '강이 넘친', forest: '숲이 불탄', stone: '땅이 흔들린', star: '하늘의 빛이 이상해진', sick: '병이 돈', beast: '짐승이 사람을 덮친' }[domain];
  const m = { id: ++W.mid, name, domain, vil: v.id, d: day(), ev: ev ? ev.id : 0, taboo: TABOO[domain], story: `${v.name} 사람들은 ${why} 것이 '${name}'의 노여움 때문이라고 믿게 되었다.`, believers: [v.id], founder: founder ? founder.id : -1 };
  W.myths.push(m);
  const old = v.faith >= 0 ? W.myths.find(x => x.id === v.faith) : null;
  v.faith = m.id; v.eth.pious++;
  const e = addEvent('myth', `${m.story} 그때부터 ${m.taboo.text}.`, { imp: 3, who: founder ? [founder.id] : [], v: v.id, causes: ev ? [ev.id] : [], x: v.x, y: v.y });
  if (old) {
    old.believers = old.believers.filter(x => x !== v.id);
    const hurt = W.vils.filter(o => o.alive && o !== v && o.faith === old.id);
    for (const o of hurt) { o.base[v.id] = (o.base[v.id] || 0) - 15; v.base[o.id] = (v.base[o.id] || 0) - 10; }
    if (hurt.length) addEvent('schism', `${이가(v.name)} '${old.name}' 대신 '${name}'${josa(name, '을', '를')} 믿기 시작하자, ${hurt.slice(0, 3).map(o => o.name).join('·')}${hurt.length > 3 ? ` 등 ${hurt.length}곳` : ''} 사람들이 등을 돌렸다.`, { imp: 2, v: v.id, causes: [e.id] });
  }
  if (!v.queue.some(q => q.type === 'shrine') && !W.blds.some(b => b.vil === v.id && b.type === 'shrine')) { const sp = freeSpot(v, 2, 5); if (sp) v.queue.push({ qid: ++W.bid * 1000, type: 'shrine', x: sp[0], y: sp[1], wood: 4, stone: has(v, 'tools') ? 3 : 0, need: 26, prog: 0 }); }
  return m;
}
function faithDay(v) {
  // a disaster asks for an explanation
  const recent = W.events.filter(e => day() - e.d === 2 && DOMAIN_OF[e.type] && (e.v === -1 || e.v === v.id)).slice(-1)[0];
  if (recent && members(v).length >= 4) {
    const dom = DOMAIN_OF[recent.type], cur = v.faith >= 0 && W.myths.find(m => m.id === v.faith);
    const believer = adultsOf(v).sort((a, b) => b.traits.faithful - a.traits.faithful)[0];
    if (believer && believer.traits.faithful > .62 && (!cur || (cur.domain !== dom && R() < .02)) && R() < (cur ? 1 : .3) && !(v.mythD && day() - v.mythD < DPY * 12)) { v.mythD = day(); makeMyth(v, dom, recent, believer); }
  }
  // faith spreads along friendship
  if (v.faith >= 0 && R() < .02) for (const o of W.vils) { if (o === v || !o.alive || o.faith >= 0 || relation(v, o) < 25) continue; const m = W.myths.find(x => x.id === v.faith); if (!m) break; o.faith = m.id; m.believers.push(o.id); addEvent('faith', `${v.name}의 '${m.name}' 이야기가 ${o.name}에도 전해졌다.`, { imp: 2, v: o.id }); break; }
  // prophets
  for (const p of members(v)) {
    if (p.rare !== 'prophet' || ageOf(p) < 18 || W.prophecies.some(x => x.pid === p.id && !x.done)) continue;
    if (R() > .004) continue;
    const k = pick(['drought', 'plague', 'harsh', 'flood', 'eclipse', 'bounty']);
    const words = { drought: '하늘이 마를 것이다', plague: '검은 기침이 온다', harsh: '얼음의 겨울이 온다', flood: '강이 들판을 삼킬 것이다', eclipse: '한낮에 해가 사라질 것이다', bounty: '들판이 황금빛으로 물들 것이다' }[k];
    const e = addEvent('prophecy', `${이가(p.name)} 예언했다. "두 해 안에 ${words}."`, { imp: 3, who: [p.id], v: v.id, x: p.x, y: p.y });
    W.prophecies.push({ pid: p.id, k, until: day() + DPY * 2, ev: e.id, done: false, words });
    life(p, `"${words}"라고 예언함`); emote(p, '!', 60);
  }
}
function fulfil(type, ev) {
  for (const pr of W.prophecies) {
    if (pr.done || pr.k !== type || day() > pr.until) continue;
    pr.done = true; const p = byId(pr.pid);
    const e = addEvent('prophecy', `${p ? p.name + '의 ' : ''}예언이 들어맞았다. 사람들은 이제 그를 두려워하며 우러러본다.`, { imp: 3, who: p ? [p.id] : [], v: p ? p.vil : -1, causes: [pr.ev, ev.id] });
    if (p && p.alive) {
      giveNick(p, '예언자'); const v = vilOf(p);
      for (const q of members(v)) addAff(q, p, 25);
      if (v && (!v.faith || v.faith < 0 || R() < .15)) makeMyth(v, DOMAIN_OF[type] || 'star', e, p);
      if (v && v.leader !== p.id && R() < .5) { const old = byId(v.leader); v.leader = p.id; p.job = 'lead'; addEvent('leader', `${v.name} 사람들이 예언자 ${을를(p.name)} 새 우두머리로 받들었다.`, { imp: 3, who: [p.id], v: v.id, causes: [e.id] }); if (old) life(old, '예언자에게 자리를 내줌'); dreamCheck(p, 'lead'); }
      namePlace(p.x, p.y, 'prophecy', {}, e);
    }
  }
}
function prophecyDay() {
  for (const pr of W.prophecies) {
    if (pr.done || day() <= pr.until) continue;
    pr.done = true; const p = byId(pr.pid);
    if (p && p.alive) { for (const q of members(vilOf(p))) addAff(q, p, -10); remember(p, '내 예언은 빗나갔다', 3); }
    addEvent('prophecy', `${p ? p.name + '의 ' : ''}예언은 빗나갔다. "${pr.words}"라던 말은 사람들 사이에서 우스갯소리가 되었다.`, { imp: 2, who: p ? [p.id] : [], v: p ? p.vil : -1, causes: [pr.ev] });
  }
  W.prophecies = W.prophecies.filter(x => !x.done || day() - x.until < DPY * 10);
}

// ---------- village temperament ----------
function ethosWords(v) {
  const e = v.eth, out = [];
  if (e.xeno <= -2) out.push('낯선 이를 경계함'); else if (e.xeno >= 2) out.push('손님을 반김');
  if (e.war >= 2) out.push('호전적'); if (e.sea <= -1) out.push('물을 두려워함'); if (e.pious >= 2) out.push('신앙심이 깊음');
  if (v.outcast) out.push('쫓겨난 이들의 마을');
  return out;
}
function specOf(v) {
  let f = 0, w = 0, h = 0, o = 0;
  for (let dy = -7; dy <= 7; dy++) for (let dx = -7; dx <= 7; dx++) { const x = v.x + dx, y = v.y + dy; if (!inb(x, y)) continue; const i = idx(x, y), t = W.tile[i]; if (t === T.WATER) f++; if (woods(t)) w++; if (t === T.HILL) h++; if (W.ore[i]) o++; }
  const farms = W.farm.filter(x => x && x.vil === v.id).length;
  return [['물고기', f], ['목재', w * .8], ['돌', h * 1.2], ['구리', o * 4], ['곡식', farms * 2.5]].sort((a, b) => b[1] - a[1])[0][0];
}

// ---------- trade & diplomacy ----------
function tradePartner(v) {
  return W.vils.filter(o => o !== v && o.alive && !o.outcast && relation(v, o) >= 12 && relation(o, v) >= 5 && dist(o.x, o.y, v.x, v.y) <= 50 && members(o).length >= 3).sort((a, b) => dist(a.x, a.y, v.x, v.y) - dist(b.x, b.y, v.x, v.y))[0];
}
function actTrade(p, v) {
  const o = tradePartner(v); if (!o) return false;
  if (p.lastTrade && day() - p.lastTrade < 4) return false;
  const goods = perCap(v) > 3.5 ? { food: Math.min(8, Math.floor(v.stock.food * .2)) } : v.stock.wood > 20 ? { wood: 6 } : v.stock.stone > 8 ? { stone: 4 } : null;
  if (!goods) return false;
  if (goods.food) v.stock.food -= goods.food; if (goods.wood) v.stock.wood -= goods.wood; if (goods.stone) v.stock.stone -= goods.stone;
  if (!setAct(p, 'trade', o.x, o.y, 6, { to: o.id, goods })) { if (goods.food) v.stock.food += goods.food; if (goods.wood) v.stock.wood += goods.wood; if (goods.stone) v.stock.stone += goods.stone; return false; }
  p.lastTrade = day(); return true;
}
function doTrade(p, v, o, goods) {
  if (!o || !o.alive) return;
  if (goods.food) o.stock.food += goods.food; if (goods.wood) o.stock.wood += goods.wood; if (goods.stone) o.stock.stone += goods.stone;
  const back = {};
  if (!goods.food && perCap(o) > 2.5) back.food = Math.min(o.stock.food * .15, 8);
  else if (!goods.wood && o.stock.wood > 12) back.wood = 5;
  else if (!goods.stone && o.stock.stone > 6) back.stone = 3;
  else back.food = Math.min(o.stock.food * .08, 4);
  if (o.famine && goods.food) { back.wood = (back.wood || 0) + 6; o.stock.wood = Math.max(0, o.stock.wood - 6); if (R() < .3) addEvent('trade', `기근에 시달리는 ${o.name}에서 곡식 값이 치솟았다. ${v.name} 상인 ${이가(p.name)} 나무를 잔뜩 받아 갔다.`, { imp: 2, who: [p.id], v: o.id }); o.base[v.id] = (o.base[v.id] || 0) - 3; }
  for (const k in back) o.stock[k] = Math.max(0, o.stock[k] - back[k]);
  p.inv.food += Math.floor(back.food || 0); p.inv.wood += back.wood || 0; p.inv.stone += back.stone || 0;
  o.base[v.id] = (o.base[v.id] || 0) + 2; v.base[o.id] = (v.base[o.id] || 0) + 2;
  const key = [v.id, o.id].sort().join('-');
  const route = W.routes.find(r => r.k === key);
  if (!route) { W.routes.push({ k: key, a: v.id, b: o.id, n: 1, d: day() }); addEvent('trade', `${v.name}의 ${이가(p.name)} ${o.name}에 처음으로 물건을 바꾸러 갔다. 두 마을 사이에 길이 났다.`, { imp: 2, who: [p.id], v: v.id, x: o.x, y: o.y }); }
  else route.n++;
  const carried = carryGoods(p, v, o, route || W.routes[W.routes.length - 1]);
  const bookish = carried === 'books' ? 3 : 1;
  // traders carry their gods and their ideas, too
  if (v.faith >= 0 && o.faith !== v.faith && R() < (o.faith < 0 ? .04 : .006 * (members(o).filter(q => q.traits.faithful > .7).length ? .3 : 1))) {
    const m = W.myths.find(x => x.id === v.faith), old = o.faith >= 0 && W.myths.find(x => x.id === o.faith);
    if (m) {
      if (old) old.believers = old.believers.filter(x => x !== o.id);
      o.faith = m.id; if (!m.believers.includes(o.id)) m.believers.push(o.id);
      addEvent('faith', old ? `${v.name} 상인들이 전한 '${m.name}' 이야기가 ${o.name}에 퍼져, 사람들이 '${old.name}' 대신 그를 섬기기 시작했다.` : `${v.name}의 상인 ${이가(p.name)} 들려준 '${m.name}' 이야기에 ${o.name} 사람들이 귀를 기울였다. 그들도 같은 신을 모시기 시작했다.`, { imp: 2, who: [p.id], v: o.id, x: o.x, y: o.y });
    }
  }
  if (v.idea && o.idea !== v.idea && eraIdx(o) >= 3 && R() < (bookish > 1 ? .05 : .015)) { o.idea = v.idea; addEvent('idea', `${v.name}에서 건너온 ${IDEAS[v.idea].name} 사상이 ${o.name}에도 뿌리를 내렸다.`, { imp: 2, v: o.id, x: o.x, y: o.y }); }
  // ideas, faith and news travel with traders
  const EARLY = ['fire', 'tools', 'wood', 'farming', 'storage', 'writing', 'metal', 'medicine'];
  for (const t of o.tech) if (!has(v, t) && R() < (EARLY.includes(t) ? .15 : .025) * bookish) { v.tech.push(t); addEvent('spread', `상인 ${이가(p.name)} ${o.name}에서 ${TECH[t].name}의 지식을 배워 왔다.`, { imp: 2, who: [p.id], v: v.id }); }
  for (const t of v.tech) if (!has(o, t) && R() < (EARLY.includes(t) ? .1 : .015)) o.tech.push(t);
  for (const q of members(o)) { if (dist(q.x, q.y, p.x, p.y) > 4 || ageOf(q) < 17) continue; addAff(p, q, RI(4, 12)); addAff(q, p, RI(3, 10)); for (const r of (q.heard || []).slice(-3)) { const rr = W.rumors.find(x => x.id === r); if (rr) hearRumor(p, rr, q); } }
  p.skill.trade = Math.min(1, (p.skill.trade || 0) + .03);
}
// ---------- what each place is known for: carried along by its traders ----------
const GOODS = { spice: '향신료', oil: '석유', grain: '곡식', fish: '생선', salt: '소금', timber: '목재', fur: '모피', stoneware: '돌그릇', iron: '철', cloth: '옷감', books: '책', glass: '유리', machines: '기계', chips: '칩' };
function specialty(v) {
  if (v.good && day() - v.goodD < DPY * 5) return v.good;
  const e = eraIdx(v); let water = 0, wood = 0, rock = 0, sand = 0;
  for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) { const x = v.x + dx, y = v.y + dy; if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) continue; const t = W.tile[idx(x, y)]; if (t <= T.WATER) water++; else if (woods(t)) wood++; else if (t === T.HILL || t === T.MOUNTAIN) rock++; else if (t === T.SAND || t === T.DESERT) sand++; }
  let jungle = 0, dry = 0; for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) { const x = v.x + dx, y = v.y + dy; if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) continue; const t = W.tile[idx(x, y)]; if (t === T.JUNGLE) jungle++; if (t === T.DESERT || t === T.SWAMP) dry++; }
  let k = e >= 3 && e <= 4 && dry > 18 ? 'oil' : e >= 1 && jungle > 14 ? 'spice' : e >= 5 ? 'chips' : e >= 3 && W.blds.some(b => b.type === 'factory' && b.vil === v.id) ? 'machines' : has(v, 'printing') && R() < .5 ? 'books' : has(v, 'iron') && rock > 12 ? 'iron' : null;
  if (!k) { const opts = [['grain', 10 + v.stock.food / 20], ['fish', water * .6], ['salt', water > 30 && sand > 4 ? 25 : 0], ['timber', wood * .5], ['fur', wood > 30 ? 12 : 0], ['stoneware', rock * .7], ['cloth', has(v, 'writing') ? 14 : 0], ['glass', sand > 15 && e >= 2 ? 20 : 0]].sort((a, b) => b[1] - a[1]); k = opts[0][0]; }
  v.good = k; v.goodD = day(); return k;
}
function carryGoods(p, v, o, route) {
  const g = specialty(v); route.g = route.g || {}; route.g[g] = (route.g[g] || 0) + 1;
  o.got = o.got || [];
  if (!o.got.includes(g)) {
    o.got.push(g);
    addEvent('trade', `${v.name}의 ${GOODS[g]}${josa(GOODS[g], '이', '가')} 처음으로 ${o.name}에 들어왔다. 사람들이 신기한 듯 만져 보았다.`, { imp: 2, who: [p.id], v: o.id, x: o.x, y: o.y });
    for (const q of members(o)) if (R() < .2) remember(q, `${v.name}에서 온 ${GOODS[g]}${josa(GOODS[g], '을', '를')} 처음 보았다`, 1);
  }
  o.base[v.id] = (o.base[v.id] || 0) + 1;
  return g;
}
// ---------- ideas: later ages argue about how to live, not only about which god to fear ----------
const IDEAS = {
  free: { name: '자유', vs: 'order', text: '누구나 원하는 곳에서 원하는 일을 할 수 있어야 한다' },
  order: { name: '질서', vs: 'free', text: '모두가 제자리를 지켜야 마을이 선다' },
  equal: { name: '평등', vs: 'rank', text: '지도자의 아이도 대장장이의 아이도 똑같다' },
  rank: { name: '전통', vs: 'equal', text: '오래된 집안과 옛 방식을 따라야 한다' },
  progress: { name: '진보', vs: 'rank', text: '내일은 오늘보다 나아야 한다' },
};
function ideaDay(v) {
  if (v.idea || eraIdx(v) < 3 || members(v).length < 10 || R() > .01) return;
  const m = members(v), avg = (k) => m.reduce((a, p) => a + p.traits[k], 0) / m.length;
  const sc = { free: avg('curious') + avg('brave') * .5, order: avg('diligent') + avg('faithful') * .5, equal: avg('kind') + avg('social') * .5, rank: avg('faithful') + avg('ambitious') * .5, progress: avg('curious') + avg('diligent') * .5 };
  const common = (k) => W.vils.filter(o => o.alive && o.idea === k).length;
  const k = Object.entries(sc).map(([k, x]) => [k, x + R() * .8 - common(k) * .12]).sort((a, b) => b[1] - a[1])[0][0];
  const who = adultsOf(v).sort((a, b) => b.traits.curious - a.traits.curious)[0];
  v.idea = k; v.ideaD = day();
  addEvent('idea', `${v.name}에서 ${IDEAS[k].name} 사상이 일어났다. '${IDEAS[k].text}'고 ${who ? `${이가(who.name)} 외치자` : '누군가 외치자'} 많은 이가 고개를 끄덕였다.`, { imp: 3, who: who ? [who.id] : [], v: v.id, x: v.x, y: v.y });
}
const wearyOf = (v) => W.weary && W.weary[v.id] > day();
function truceOf(a, b) { return (W.truces || []).find(t => ((t.a === a.id && t.b === b.id) || (t.a === b.id && t.b === a.id)) && t.until > day()); }
function pactOf(a, b) { return W.pacts.find(x => (x.a === a.id && x.b === b.id) || (x.a === b.id && x.b === a.id)); }
function warOf(a, b) { return W.wars.find(x => !x.over && ((x.a === a.id && x.b === b.id) || (x.a === b.id && x.b === a.id))); }
function diploDay() {
  const vs = W.vils.filter(v => v.alive && !v.outcast);
  for (let i = 0; i < vs.length; i++) for (let j = i + 1; j < vs.length; j++) {
    const a = vs[i], b = vs[j], ra = relation(a, b), rb = relation(b, a), pact = pactOf(a, b);
    const pk = 'pact' + Math.min(a.id, b.id) + '-' + Math.max(a.id, b.id);
    if (!pact && ra >= 45 && rb >= 45 && R() < .02 && cool(pk, 6)) { W.pacts.push({ a: a.id, b: b.id, d: day() }); sendEnvoy(a, b, 'pact'); addEvent('pact', `${과와(a.name)} ${b.name}이 동맹을 맺었다. 한쪽이 굶주리면 다른 쪽이 돕기로 했다.`.replace(`${b.name}이`, 이가(b.name)), { imp: 3, v: a.id, x: a.x, y: a.y }); }
    // envoys: a leader who wants a friend sends gifts; a wiser one sends them to an old enemy
    if (!pact && !warOf(a, b) && dist(a.x, a.y, b.x, b.y) < 60 && R() < .004 && cool('envoy' + pk, 4)) {
      const [from, to] = R() < .5 ? [a, b] : [b, a], L = byId(from.leader), r = relation(from, to);
      if (L && ((r >= 15 && r < 45) || (r < -15 && r > -45 && L.traits.kind > .6)) && from.stock.food > 30) {
        W.cool['envoy' + pk] = day(); from.stock.food -= 10; to.stock.food += 10;
        from.base[to.id] = (from.base[to.id] || 0) + 6; to.base[from.id] = (to.base[from.id] || 0) + (r < 0 ? 12 : 8);
        addEvent('pact', r < 0 ? `${from.name}의 ${leaderTitle(from)} ${이가(L.name)} 원수 ${to.name}에 화해의 선물을 보냈다. 곡식 열 자루와 함께 사절이 떠났다.` : `${이가(from.name)} ${to.name}에 사절을 보냈다. 곡식을 나누며 더 가까이 지내자고 했다.`, { imp: 2, who: [L.id], v: from.id, x: to.x, y: to.y });
      }
    }
    if (pact && (ra < -5 || rb < -5)) { W.cool[pk] = day(); W.pacts = W.pacts.filter(x => x !== pact); addEvent('pact', `${과와(a.name)} ${b.name}의 동맹이 깨졌다.`, { imp: 2, v: a.id }); }
  }
  for (const a of vs) {
    if (warOf(a, a)) continue;
    const L = byId(a.leader);
    for (const b of vs) {
      if (a === b || warOf(a, b) || pactOf(a, b) || truceOf(a, b) || a.lord === b.id || b.lord === a.id || wearyOf(a) || wearyOf(b)) continue;
      const pa = members(a).length, pb = members(b).length;
      if (relation(a, b) < -40 && pa > pb * 1.3 && pa >= 8 && (a.eth.war >= 1 || (L && L.traits.ambitious > .65)) && dist(a.x, a.y, b.x, b.y) < 50 && R() < .015 && cool("war" + a.id, 6)) {
        W.cool['war' + a.id] = day();
        const e = addEvent('war', `${이가(a.name)} ${b.name}에 싸움을 걸었다. 오랜 원한이 끝내 칼끝이 되었다.`, { imp: 3, v: a.id, causes: a.grudges.filter(g => g.vs === b.id).slice(-1).map(() => 0), x: b.x, y: b.y });
        W.wars.push({ a: a.id, b: b.id, d: day(), ev: e.id, battles: 0, over: false });
        a.eth.war++;
      }
    }
  }
  for (const w of W.wars) {
    if (w.over) continue;
    const a = W.vils.find(v => v.id === w.a), b = W.vils.find(v => v.id === w.b);
    if (!a || !b || !a.alive || !b.alive) { w.over = true; continue; }
    if ((day() - w.d) % 3 === 0) battle(a, b, w);
  }
  // vassals pay, or rise
  for (const v of vs) {
    if (v.lord < 0) continue;
    const lord = W.vils.find(x => x.id === v.lord);
    if (!lord || !lord.alive) { v.lord = -1; continue; }
    if (day() % DPS === 0) { const t = v.stock.food * .2; v.stock.food -= t; lord.stock.food += t; }
    if (members(v).length < 4 && R() < .1) { annex(lord, v); continue; }
    if (relation(v, lord) < -30 && members(v).length >= members(lord).length * .7 && R() < .03) {
      v.lord = -1; addEvent('rebel', `${이가(v.name)} ${lord.name}에 바치던 곡식을 끊고 다시 홀로 서겠다고 선언했다.`, { imp: 3, v: v.id, x: v.x, y: v.y });
    }
  }
}
function battle(a, b, w) {
  w.battles++;
  const pa = adultsOf(a), pb = adultsOf(b);
  const pow = (v, ps) => ps.reduce((s, p) => s + .5 + p.traits.brave * .5 + (p.skill.hunt || 0) * .5 + (p.job === 'soldier' ? 1 : 0), 0) * (has(v, 'metal') ? 1.4 : 1) * (W.pacts.some(x => x.a === v.id || x.b === v.id) ? 1.15 : 1);
  const sa = pow(a, pa) * (.7 + R() * .6), sb = pow(b, pb) * (.8 + R() * .6);
  const win = sa > sb ? a : b, lose = win === a ? b : a;
  const dead = [];
  for (const [side, n] of [[win, RI(0, 2)], [lose, RI(1, 3)]]) for (const p of adultsOf(side).sort(() => R() - .5).slice(0, n)) { p.health -= RI(25, 70); p.harm = '전쟁'; p.scars = (p.scars || 0) + 1; remember(p, `${side === a ? b.name : a.name} 사람들과 싸웠다`, 3); if (p.health <= 0) dead.push(p); }
  const steal = Math.round(lose.stock.food * .25); lose.stock.food -= steal; win.stock.food += steal;
  const e = addEvent('battle', `${과와(a.name)} ${b.name}의 싸움 — ${이가(win.name)} 이겼다.${dead.length ? ` ${dead.map(p => p.name).join(', ')}이(가) 쓰러졌다.` : ''}`.replace('이(가)', dead.length ? josa(dead[dead.length - 1].name, '이', '가') : ''), { imp: 3, v: win.id, causes: [w.ev], who: dead.map(p => p.id), x: lose.x, y: lose.y });
  for (const p of dead) { die(p, '전쟁', { cause: e.id }); { const foe = p.vil === a.id ? b : a, fl = foe.leader >= 0 && byId(foe.leader); if (fl && R() < .35) clanFeud(p, fl, `${p.name}의 전사`); } for (const k of [...p.kids, p.partner]) { const c = byId(k); if (c && c.alive) setRevenge(c, (p.vil === a.id ? b : a).id, `${p.name}의 죽음`); } }
  for (const p of members(win)) dreamCheck(p, 'revenge', lose.id);
  lose.grudges.push({ vs: win.id, d: day(), amt: -35, written: has(lose, 'writing'), wit: members(lose).map(p => p.id), why: '전쟁' });
  if (dead.length) namePlace(Math.round((a.x + b.x) / 2), Math.round((a.y + b.y) / 2), 'battle', { n: lose.name }, e);
  // captives
  if (R() < .3 && win === a) { const c = members(lose).filter(p => ageOf(p) >= 12 && ageOf(p) < 40 && lose.leader !== p.id)[0]; if (c) { c.vil = win.id; bump(); c.home = -1; c.captive = lose.id; c.act = null; c.path = null; life(c, `${win.name}에 포로로 끌려감`); remember(c, `${win.name}에 끌려왔다. 고향이 그립다`, 3); addEvent('captive', `${lose.name}의 ${이가(c.name)} ${win.name}에 포로로 끌려갔다.`, { imp: 2, who: [c.id], v: win.id, causes: [e.id] }); } }
  const end = w.battles >= 4 || members(lose).length <= 4 || R() < .2;
  if (end) {
    w.over = true;
    const crush = members(win).length > members(lose).length * 1.8;
    W.truces = W.truces || []; W.truces = W.truces.filter(t => t.until > day()); W.truces.push({ a: a.id, b: b.id, until: day() + DPY * 12 });
    // a war leaves both sides tired of fighting anyone for a while
    W.weary = W.weary || {}; for (const x of [a, b]) W.weary[x.id] = Math.max(W.weary[x.id] || 0, day() + DPY * RI(6, 10));
    if (crush && lose === b) { b.lord = a.id; addEvent('peace', `싸움이 끝났다. ${이가(b.name)} ${a.name}에 해마다 곡식을 바치기로 했다.`, { imp: 3, v: b.id, causes: [e.id] }); }
    else addEvent('peace', `${과와(a.name)} ${b.name}의 싸움이 끝났다. 두 마을은 지쳐 칼을 내려놓았다.`, { imp: 3, v: a.id, causes: [e.id] });
    for (const p of W.people) if (p.alive && p.captive && (p.captive === a.id || p.captive === b.id) && R() < .5) { const home = W.vils.find(v => v.id === p.captive); if (home && home.alive) { p.vil = home.id; bump(); p.home = -1; p.captive = 0; life(p, '포로에서 풀려나 고향으로 돌아옴'); addEvent('captive', `포로였던 ${이가(p.name)} 고향 ${home.name}으로 돌아왔다.`, { imp: 2, who: [p.id], v: home.id }); } }
  }
}
function annex(lord, v) {
  for (const p of members(v)) { p.vil = lord.id; bump(); p.home = -1; p.act = null; p.path = null; life(p, `${v.name}이 ${lord.name}에 흡수됨`.replace(`${v.name}이`, 이가(v.name))); }
  lord.stock.food += v.stock.food; v.stock.food = 0;
  addEvent('annex', `${이가(v.name)} ${lord.name}에 흡수되었다. 이제 그 이름은 옛이야기에만 남는다.`, { imp: 3, v: lord.id, x: v.x, y: v.y });
  fallVillage(v, '흡수');
}

// ---------- figure of the day ----------
let spot = null;
function spotlight() {
  const d = day(); if (spot && spot.d === d && byId(spot.id)?.alive) return byId(spot.id);
  const recent = new Map();
  for (let i = W.events.length - 1; i >= 0 && W.events[i].d >= d - 4; i--) { const e = W.events[i]; for (const id of e.who) recent.set(id, (recent.get(id) || 0) + e.imp * 3); }
  let best = null, bs = -1; const r = mulberry(d * 7919 + W.seed);
  for (const p of alive()) {
    if (ageOf(p) < 6) continue;
    const v = vilOf(p), sc = (recent.get(p.id) || 0) + (p.nick ? 4 : 0) + (p.rare ? 3 : 0) + (v && v.leader === p.id ? 3 : 0) + (ageOf(p) >= 80 ? 2 : 0) + (p.dream && p.dream.st === 'on' ? 1 : 0) + r() * 3;
    if (sc > bs) { bs = sc; best = p; }
  }
  spot = best ? { d, id: best.id } : null; return best;
}
function mulberry(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// a village at a glance
function vilStats(v) {
  const m = members(v), adults = m.filter(p => ageOf(p) >= 14 && ageOf(p) < 62), jobs = {};
  for (const p of m) jobs[p.job] = (jobs[p.job] || 0) + 1;
  const mood = m.length ? m.reduce((a, p) => a + Math.min(100, p.hunger) * .35 + p.social * .25 + p.health * .4, 0) / m.length : 0;
  const clans = {}; for (const p of m) if (p.clan) clans[p.clan] = (clans[p.clan] || 0) + 1;
  return {
    pop: m.length, adults: adults.length, kids: m.filter(p => ageOf(p) < 14).length, elders: m.filter(p => ageOf(p) >= 62).length,
    jobs, mood: Math.round(mood), food: Math.round(v.stock.food), wood: Math.round(v.stock.wood), stone: Math.round(v.stock.stone),
    houses: W.blds.filter(b => b.vil === v.id && (b.type === 'house' || b.type === 'hut')).length,
    rails: W.rails.filter(r => r.done && (r.a === v.id || r.b === v.id)).map(r => r.a === v.id ? r.b : r.a),
    clans: Object.entries(clans).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, n]) => ({ name: (W.clans.find(c => c.id === +id) || {}).name, n })),
    age: Math.floor((day() - v.founded) / DPY)
  };
}
// ---------- the hand from above: small nudges a watcher may give ----------
const MIRACLES = {
  smite: { name: '벼락을 내리친다', cd: 4, price: '하늘을 두려워한 사람들이 제물을 바치느라 곳간을 비울 수 있다', at: true, tip: '누른 곳에 떨어집니다. 사람을 누르면 그 사람에게' },
  wisdom: { name: '지혜를 내린다', cd: 16, price: '서둘러 얻은 지식은 사고를 부르기도 한다', at: true, tip: '누른 곳에서 가장 가까운 마을이 다음 기술을 깨친다' },
  revive: { name: '죽은 이를 되살린다', cd: 30, price: '되살아난 이를 두려워하는 사람들이 생긴다', tip: '고른 고인이나, 가장 최근에 세상을 떠난 이' },
  golden: { name: '황금기를 연다', cd: 48, price: '한 해의 풍요가 끝나면 사람들이 게을러진다', tip: '온 세상에 한 해 동안 풍년과 평화' },
  plague: { name: '역병을 내린다', cd: 12, price: '살아남은 이들이 하늘을 원망한다', at: true, tip: '누른 곳에서 가장 가까운 마을에 벌을' },
  storm: { name: '폭풍을 부른다', cd: 6, price: '바람이 지붕과 밭을 할퀸다', tip: '온 세상에 사흘 동안 폭풍' },
  discord: { name: '불화의 씨를 뿌린다', cd: 12, price: '미움은 하늘이 거둔다 해도 쉽게 사라지지 않는다', at: true, tip: '누른 곳의 마을과 가장 가까운 이웃 사이에' },
  meteor: { name: '별똥별을 떨어뜨린다', cd: 20, price: '떨어진 자리 둘레의 짐승과 나무가 사라진다', at: true, tip: '누른 곳에 쇠붙이가 가득한 구덩이가 생긴다' },
  rain: { name: '단비와 풍년을 내린다', cd: 8, price: '물이 불어 밭이 잠기거나, 남은 곡식에 벌레가 끓을 수 있다' }, bounty: { name: '풍년을 내린다', cd: 10, price: '이듬해 벌레와 들쥐가 들끓을 수 있다', hidden: true }, wanderer: { name: '나그네를 보낸다', cd: 4, price: '나그네가 낯선 병을 묻혀 올 수 있다' },
  heal: { name: '병을 거둔다', cd: 8, price: '아무도 몸을 살피지 않아 병이 다시 돌 수 있다' },
  bless: { name: '한 사람을 축복한다', cd: 6, price: '이웃들이 그 사람을 시샘할 수 있다', target: true }, bridge: { name: '물 위에 다리를 놓는다', cd: 12, price: '다리를 건너 원한도 병도 오갈 수 있다' },
  prophecy: { name: '예언을 꿈꾸게 한다', cd: 10, price: '예언이 빗나가면 믿음이 흔들린다' },
  land: { name: '땅을 손본다', cd: 5, tip: '누른 곳 둘레의 늪을 메우거나 빈 땅에 숲을 일으킨다', price: '늪을 메우면 약초가, 숲을 일으키면 늑대가 따라온다', at: true },
  grove: { name: '보는 곳에 숲을 일으킨다', cd: 5, price: '숲이 깊어지면 늑대도 돌아온다', at: true, hidden: true }, fill: { name: '보는 곳의 늪을 메운다', cd: 5, price: '물새와 약초가 사라질 수 있다', at: true, hidden: true }, dream: { name: '꿈을 꾸게 한다', cd: 3, price: '꿈에 사로잡혀 가족과 일을 소홀히 할 수 있다' }, calm: { name: '다툼을 잠재운다', cd: 8, price: '눌러 둔 미움이 몇 해 뒤 다시 터질 수 있다' },
};
// every gift from the sky leaves a debt; it may or may not be called in
const MIRACLE2 = new Set(['smite', 'wisdom', 'revive', 'golden', 'plague', 'storm', 'discord', 'meteor']);
function miraclePrice(l) {
  const ev = l.ev ? [l.ev] : [], m = l.m;
  if (MIRACLE2.has(m)) {
    if (m === 'golden') { for (const p of alive()) p.traits.diligent = Math.max(0, p.traits.diligent - .08); W.active.golden = null; addEvent('price', '황금의 해가 저물었다. 넘치는 곡식에 길든 사람들은 예전처럼 일하려 들지 않았다.', { imp: 2, causes: ev }); return; }
    if (R() > .5) return;
    if (m === 'smite') { for (const v of W.vils) if (v.alive && R() < .4) v.stock.food *= .85; addEvent('price', '벼락을 본 사람들이 앞다투어 제물을 바쳤다. 곳간이 눈에 띄게 줄었다.', { imp: 2, causes: ev }); }
    if (m === 'wisdom') { const v = W.vils.find(x => x.id === l.v); const q = v && pick(members(v)); if (q) { q.health -= 30; addEvent('price', `${v.name}에서 새 지식을 서툴게 다루다 ${이가(q.name)} 크게 다쳤다.`, { imp: 2, who: [q.id], causes: ev }); } }
    if (m === 'revive') { const p = byId(l.p); if (p && p.alive) { const v = vilOf(p); for (const q of members(v)) if (q !== p && q.traits.faithful < .4) addAff(q, p, -20); addEvent('price', `되살아난 ${을를(p.name)} 꺼리는 사람들이 늘었다. 아이들은 그의 그림자만 봐도 달아났다.`, { imp: 2, who: [p.id], causes: ev }); } }
    if (m === 'plague') { const v = W.vils.find(x => x.id === l.v); if (v && v.alive) { for (const q of members(v)) q.traits.faithful = Math.max(0, q.traits.faithful - .1); addEvent('price', `${v.name} 사람들이 하늘을 원망하기 시작했다. 제단에 올리던 곡식이 끊겼다.`, { imp: 2, v: v.id, causes: ev }); } }
    if (m === 'storm') { let lost = 0; for (let i = 0; i < W.farm.length; i++) if (W.farm[i] && R() < .15) { W.farm[i] = null; ephemeral.dirty.push(i); lost++; } if (lost) addEvent('price', `폭풍이 지나간 자리, 밭 ${lost}뙈기가 쓸려 나갔다.`, { imp: 2, causes: ev }); }
    if (m === 'discord') { const v = W.vils.find(x => x.id === l.v); if (v) for (const k in v.base) if (v.base[k] < 0) v.base[k] -= 10; }
    return;
  }
  if (m === 'rain' && R() < .5) { if (R() < .4) { for (const v of W.vils) if (v.alive) v.stock.food *= .82; addEvent('price', '단비 뒤 풍년이 들었지만, 남은 곡식을 노리고 벌레와 들쥐가 들끓었다.', { imp: 2, causes: ev }); return; }
    let lost = 0; for (let i = 0; i < W.farm.length; i++) if (W.farm[i] && nearWaterR(i, 2) && R() < .5) { W.farm[i] = null; ephemeral.dirty.push(i); lost++; }
    if (lost) addEvent('price', `그해 내린 단비는 그치지 않았다. 강물이 불어 밭 ${lost}뙈기가 잠겼다.`, { imp: 2, causes: ev });
  } else if (m === 'bounty' && R() < .6) {
    for (const v of W.vils) if (v.alive) v.stock.food *= .78;
    addEvent('price', '풍년 뒤 남은 곡식을 노리고 벌레와 들쥐가 들끓었다. 창고마다 곡식이 줄었다.', { imp: 2, causes: ev });
  } else if (m === 'heal' && R() < .4 && !W.active.plague) {
    const e = addEvent('price', '병을 거둔 손길을 믿고 아무도 몸을 살피지 않았다. 기침병이 다시 돌기 시작했다.', { imp: 2, causes: ev });
    W.active.plague = { id: e.id, until: day() + DPS };
    for (const p of alive().sort(() => R() - .5).slice(0, RI(2, 3))) { p.sick = RI(80, 160); p.harm = '역병'; }
  } else if (m === 'wanderer' && R() < .25) {
    const v = pick(W.vils.filter(x => x.alive)); if (!v) return;
    for (const p of members(v).slice(0, RI(1, 2))) { p.sick = RI(60, 120); p.harm = '열병'; }
    addEvent('price', `나그네가 머물다 간 ${v.name}에서 낯선 열병이 돌았다.`, { imp: 2, v: v.id, causes: ev });
  } else if (m === 'dream') {
    const p = byId(l.p); if (!p || !p.alive || !(p.dream && p.dream.st === 'on') || R() > .45) return;
    p.traits.diligent = Math.max(0, p.traits.diligent - .15);
    for (const id of [p.partner, ...p.kids]) { const q = byId(id); if (q && q.alive) addAff(q, p, -12); }
    addEvent('price', `빛나는 꿈을 꾼 뒤로 ${은는(p.name)} 꿈에만 매달렸다. 가족들은 그가 멀어졌다고 느꼈다.`, { imp: 2, who: [p.id], v: p.vil, causes: ev });
  } else if (m === 'grove' && R() < .5 && l.at) {
    if (!W.gone || !W.gone.wolf) { for (let n = 0; n < 2; n++) spawnAnimal('wolf', l.at[0] + RI(-2, 2), l.at[1] + RI(-2, 2)); addEvent('price', '새로 돋은 숲이 깊어지자 밤마다 늑대 울음이 가까워졌다.', { imp: 2, x: l.at[0], y: l.at[1], causes: ev }); }
  } else if (m === 'fill' && R() < .5) {
    const v = W.vils.find(x => x.id === l.v); if (v && v.alive) { for (const q of members(v).filter(q => q.job === 'healer')) q.skill.gather = Math.max(0, (q.skill.gather || 0) - .1); addEvent('price', `메운 늪에서 물새가 떠나고, ${v.name}의 약초꾼은 늘 캐던 풀을 찾지 못했다.`, { imp: 2, v: v.id, causes: ev }); }
  } else if (m === 'bless' && R() < .55) {
    const p = byId(l.p); if (!p || !p.alive) return;
    const env = members(vilOf(p)).filter(q => q !== p && q.traits.jealous > .55 && ageOf(q) >= 16);
    for (const q of env) addAff(q, p, -15);
    if (env.length) addEvent('price', `하늘이 ${p.name}만 아끼는 것 같다며 ${env.slice(0, 2).map(q => q.name).join('·')} 들이 수군거렸다.`, { imp: 2, who: [p.id, ...env.slice(0, 2).map(q => q.id)], v: p.vil, causes: ev });
  } else if (m === 'bridge' && R() < .5) {
    const a = W.vils.find(v => v.id === l.a), b = W.vils.find(v => v.id === l.b); if (!a || !b || !a.alive || !b.alive) return;
    if (R() < .5) { a.grudges.push({ vs: b.id, d: day(), amt: -15, written: false, wit: members(a).slice(0, 4).map(q => q.id), why: '다리 건너 온 도둑' }); addEvent('price', `하늘다리를 건너온 ${b.name} 사람이 ${a.name}의 곡식을 훔쳐 달아났다.`, { imp: 2, v: a.id, causes: ev }); }
    else { for (const q of members(a).slice(0, 2)) { q.sick = RI(60, 120); q.harm = '열병'; } addEvent('price', `하늘다리를 건너 ${b.name}의 열병이 ${a.name}까지 번졌다.`, { imp: 2, v: a.id, causes: ev }); }
  } else if (m === 'prophecy') {
    const pr = W.prophecies.find(x => x.ev === l.pr); if (!pr || pr.done) { if (pr) addEvent('price', '하늘이 보낸 예언이 들어맞자, 사람들의 믿음이 한층 깊어졌다.', { imp: 2, causes: ev }); for (const p of alive()) if (pr) p.traits.faithful = Math.min(1, p.traits.faithful + .03); return; }
    for (const p of alive()) p.traits.faithful = Math.max(0, p.traits.faithful - .06);
    addEvent('price', `"${pr.words}" — 하늘이 보낸 예언은 빗나갔다. 사람들은 사당 앞을 그냥 지나치기 시작했다.`, { imp: 2, causes: ev });
  } else if (m === 'calm' && R() < .6) {
    let n = 0; for (const [a, b, amt] of l.old || []) { const A = W.vils.find(v => v.id === a); if (A && A.alive) { A.base[b] = (A.base[b] || 0) + amt * .6; n++; } }
    if (n) addEvent('price', '고요한 밤에 눌러 두었던 미움이 몇 해 만에 다시 고개를 들었다. 오래된 일들이 다시 입에 올랐다.', { imp: 2, causes: ev });
  }
}
// ---------- goals the watcher can chase in one world ----------
const ACH = [
  ['pop500', '오백의 목소리', '살아 있는 사람 500명', () => alive().length >= 500],
  ['pop1000', '천 명의 세계', '살아 있는 사람 1000명', () => alive().length >= 1000],
  ['vil30', '서른 마을', '살아 있는 마을 30곳', () => W.vils.filter(v => v.alive).length >= 30],
  ['city', '첫 도시', '도시가 처음 생김', () => W.vils.some(v => v.alive && v.city)],
  ['rail', '철길', '철도가 처음 놓임', () => W.rails.some(r => r.done)],
  ['future', '미래에 닿다', '미래 시대에 이름', () => W.vils.some(v => v.alive && eraIdx(v) >= 5)],
  ['peace', '칼 없는 길', '전쟁 한 번 없이 현대에 이름', () => !W.wars.length && W.vils.some(v => v.alive && eraIdx(v) >= 4)],
  ['heroes3', '영웅의 집안', '한 가문에서 영웅 셋', () => { const n = {}; for (const h of W.heroes || []) if (h.clan) n[h.clan] = (n[h.clan] || 0) + 1; return Object.values(n).some(x => x >= 3); }],
  ['statue5', '기억의 광장', '동상 다섯 개', () => W.blds.filter(b => b.type === 'statue').length >= 5],
  ['faith5', '널리 퍼진 믿음', '한 신앙을 다섯 마을이 믿음', () => W.myths.some(m => W.vils.filter(v => v.alive && v.faith === m.id).length >= 5)],
  ['goods6', '먼 곳의 물건', '한 마을에 여섯 가지 물건이 들어옴', () => W.vils.some(v => v.alive && (v.got || []).length >= 6)],
  ['clean', '다시 맑은 하늘', '짙던 매연을 걷어 냄', () => (W.smogMax || 0) >= 30 && (W.smog || 0) < 5],
  ['untouched', '손대지 않은 세계', '기적 없이 100년', () => yearOf(day()) >= 100 && !W.divine],
  ['century', '백 년의 역사', '세계력 100년', () => yearOf(day()) >= 100],
  ['fall', '무너진 하늘', '문명이 한 번 무너짐', () => (W.cycle || 0) >= 1],
  ['train1', '첫 손님', '기차가 처음 사람을 태움', () => W.rails.some(r => (r.pax || 0) > 0)],
  ['boat', '뱃길', '두 항구 사이에 뱃길이 열림', () => (W.boats || []).length > 0],
  ['vote4', '표로 뽑다', '선거가 네 번 치러짐', () => W.events.filter(e => e.type === 'vote').length >= 8 || (W.arch || []).filter(e => e.type === 'vote').length >= 8],
  ['realm', '나라를 세우다', '여러 마을이 하나의 나라로 묶임', () => (W.realmSeen || []).length > 0],
  ['prayer', '응답하는 하늘', '기도에 세 번 답함', () => (W.answered || 0) >= 3],
  ['club', '같은 취미', '동호회가 생김', () => W.vils.some(v => (v.clubs || []).length)],
  ['saga', '큰 이야기', '세계를 흔든 긴 이야기가 끝남', () => (W.sagaDone || []).length > 0],
  ['rise', '다시 일어선 세계', '무너진 뒤 다시 중세에 이름', () => (W.cycle || 0) >= 1 && W.vils.some(v => v.alive && eraIdx(v) >= 2 && v.lost)],
];
// ---------- milestones: the great crossroads a world may reach, shown with how close it is ----------
const MILES = [
  ['fire', '불을 다루다', () => W.vils.some(v => v.alive && has(v, 'fire')) ? 1 : 0],
  ['farm', '첫 밭', () => W.vils.some(v => v.alive && has(v, 'farming')) ? 1 : 0],
  ['town10', '열 개의 마을', () => Math.min(1, W.vils.filter(v => v.alive).length / 10)],
  ['writing', '글자를 남기다', () => W.vils.some(v => v.alive && has(v, 'writing')) ? 1 : 0],
  ['city', '첫 도시', () => W.vils.some(v => v.alive && v.city) ? 1 : Math.min(.95, Math.max(0, ...W.vils.filter(v => v.alive).map(v => members(v).length)) / 120)],
  ['realm', '첫 나라', () => (W.realmSeen || []).length ? 1 : 0],
  ['sea', '바다를 건너다', () => (W.boats || []).length ? 1 : 0],
  ['rail', '첫 기차', () => W.rails.some(r => r.done) ? 1 : 0],
  ['vote', '첫 선거', () => W.vils.some(v => v.alive && v.gov === 'elect') ? 1 : 0],
  ['pop1000', '천 명의 세계', () => Math.min(1, alive().length / 1000)],
  ['peace10', '평화의 10년', () => { const last = Math.max(0, ...(W.wars || []).map(w => w.d || 0)); return (W.wars || []).length ? Math.min(1, (day() - last) / (DPY * 10)) : Math.min(1, day() / (DPY * 10)); }],
  ['space', '하늘 너머로', () => (W.saga && W.saga.k === 'space' && W.saga.stage >= 3) || (W.miles || {}).space ? 1 : 0],
];
function milesDay() {
  if (!W.miles) { W.miles = {}; for (const [k, , prog] of MILES) { let p = 0; try { p = prog(); } catch { } if (p >= 1) W.miles[k] = -1; } return; }   // an older world: what is already true is simply known
  for (const [k, name, prog] of MILES) {
    if (W.miles[k] != null) continue;
    let p = 0; try { p = prog(); } catch { }
    if (p >= 1) { W.miles[k] = day(); W.grace = Math.min(GRACE_MAX, graceOf() + 20); addEvent('mile', `세계가 한 걸음 나아갔다 — 「${name}」. 하늘에 믿음이 차올랐다.`, { imp: 3 }); }
  }
}
function milesView() { return MILES.map(([k, name, prog]) => { let p = 0; try { p = prog(); } catch { } return { k, name, done: (W.miles || {})[k], p: Math.max(0, Math.min(1, p)) }; }); }

// ---------- sagas: once in a long while a story bigger than a town, told over years ----------
const SAGAS = {
  expedition: { era: 2, name: '먼 바다의 탐험' }, greatwar: { era: 3, name: '큰 전쟁' }, pandemic: { era: 1, name: '역병의 해들' },
  renaissance: { era: 2, name: '꽃피는 예술' }, space: { era: 5, name: '하늘 너머로' },
};
function sagaDay() {
  const d = day(), sg = W.saga;
  if (sg) { if (d >= sg.next) sagaStep(sg); return; }
  if (d - (W.sagaLast || 0) < DPY * 22 || R() > .02) return;
  const top = Math.max(0, ...W.vils.filter(v => v.alive).map(eraIdx)), done = W.sagaDone || [];
  const opts = Object.keys(SAGAS).filter(k => top >= SAGAS[k].era && !(done.includes(k) && k !== 'pandemic'));
  if (!opts.length) return;
  const k = pick(opts); W.saga = { k, stage: 0, next: d, d0: d, data: {} }; sagaStep(W.saga);
}
function sagaEnd(sg, text, v) { addEvent('saga', text, { imp: 3, v: v ? v.id : undefined, x: v ? v.x : undefined, y: v ? v.y : undefined }); W.sagaDone = [...(W.sagaDone || []), sg.k]; W.sagaLast = day(); W.saga = null; }
function sagaStep(sg) {
  const d = day(), vs = W.vils.filter(v => v.alive), big = vs.slice().sort((a, b) => members(b).length - members(a).length);
  const say = (t, v, who) => addEvent('saga', t, { imp: 3, who: who || [], v: v ? v.id : undefined, x: v ? v.x : undefined, y: v ? v.y : undefined });
  if (sg.k === 'expedition') {
    if (sg.stage === 0) {
      const v = big.find(x => eraIdx(x) >= 2) || big[0], p = members(v).filter(q => ageOf(q) >= 20 && ageOf(q) < 50).sort((a, b) => (b.traits.curious + b.traits.brave) - (a.traits.curious + a.traits.brave))[0]; if (!p) { W.saga = null; return; }
      sg.data = { v: v.id, p: p.id }; p.away = true; say(`${v.name}의 ${이가(p.name)} 배 세 척을 이끌고 아무도 가 본 적 없는 바다 끝으로 떠났다.`, v, [p.id]); life(p, '먼 바다로 탐험을 떠남');
      sg.stage = 1; sg.next = d + DPY * RI(1, 2);
    } else if (sg.stage === 1) {
      const v = W.vils.find(x => x.id === sg.data.v), p = byId(sg.data.p);
      // somewhere far comes into view
      const far = randomLand(t => grassy(t), 30); if (far && W.seen) reveal(far[0], far[1], 14);
      if (far) namePlace(far[0], far[1], 'far', { n: p ? p.name : '' }, null);
      if (p && p.alive && R() < .8) { p.away = false; giveNick(p, '바다를 건넌 자'); for (const o of vs) o.base[v.id] = (o.base[v.id] || 0) + 3; v && (v.stock.food += 30);
        sagaEnd(sg, `${이가(p.name)} 돌아왔다. 낯선 해안과 처음 보는 열매, 그리고 지도에 없던 땅의 이야기를 가지고. 세상이 조금 넓어졌다.`, v); }
      else { if (p && p.alive) die(p, '실종'); sagaEnd(sg, `${p ? p.name + '의 ' : ''}배는 끝내 돌아오지 않았다. 사람들은 해마다 바닷가에 등불을 띄웠다.`, v); }
    }
  } else if (sg.k === 'greatwar') {
    if (sg.stage === 0) {
      const cand = big.filter(v => members(v).length >= 20).slice(0, 6); if (cand.length < 4) { W.saga = null; W.sagaLast = d; return; }
      const A = cand.filter((_, i) => i % 2 === 0), B = cand.filter((_, i) => i % 2 === 1);
      for (const a of A) for (const b of B) { a.base[b.id] = (a.base[b.id] || 0) - 60; b.base[a.id] = (b.base[a.id] || 0) - 60; }
      sg.data = { A: A.map(v => v.id), B: B.map(v => v.id) };
      say(`세상이 두 편으로 갈라졌다. ${A.map(v => v.name).join('·')} 쪽과 ${B.map(v => v.name).join('·')} 쪽. 국경마다 군대가 모였다.`, A[0]);
      for (const v of [...A, ...B]) { const pol = policyOf(v); pol.focus = 'war'; }
      sg.stage = 1; sg.next = d + DPY;
    } else if (sg.stage === 1) {
      const A = sg.data.A.map(id => W.vils.find(v => v.id === id)).filter(v => v && v.alive), B = sg.data.B.map(id => W.vils.find(v => v.id === id)).filter(v => v && v.alive);
      for (const a of A) { const b = pick(B); if (b && !warOf(a, b)) { W.wars.push({ a: a.id, b: b.id, d, battles: 0, over: false, why: '큰 전쟁' }); } }
      say('큰 전쟁이 시작되었다. 젊은이들이 징집되어 떠났고, 마을마다 빈자리가 늘었다.', A[0]);
      for (const v of [...A, ...B]) for (const p of members(v).filter(q => ageOf(q) >= 18 && ageOf(q) < 35 && q.sex === 'm').slice(0, 4)) { p.job = 'soldier'; p.jobLock = d + DPY * 3; life(p, '큰 전쟁에 징집됨'); }
      sg.stage = 2; sg.next = d + DPY * RI(3, 6);
    } else {
      for (const w of W.wars) if (!w.over && w.why === '큰 전쟁') w.over = true;
      const v = big[0]; if (v) { const sp = freeSpot(v, 2, townR(v) + 2); if (sp) { placeBuilding('statue', sp[0], sp[1], v); } }
      for (const p of alive()) if (p.job === 'soldier' && p.jobLock > d) p.jobLock = 0;
      sagaEnd(sg, '큰 전쟁이 끝났다. 양쪽 대표가 한자리에 앉아 다시는 이러지 말자고 서약했다. 광장에 이름 없는 병사들을 위한 비석이 섰다.', v);
      W.truces = (W.truces || []).filter(t => t.until > d); for (const a of sg.data.A) for (const b of sg.data.B) W.truces.push({ a, b, until: d + DPY * 25 });
    }
  } else if (sg.k === 'pandemic') {
    if (sg.stage === 0) {
      const v = big[0]; let n = 0; for (const p of members(v)) if (R() < .3) { p.sick = RI(60, 120); n++; }
      W.active.plague = W.active.plague || { id: W.eid + 1, until: d + DPY * 2 };
      say(`${v.name}에서 처음 보는 열병이 돌기 시작했다. 사람들은 서로의 얼굴을 피했다.`, v); sg.stage = 1; sg.next = d + DPY;
    } else if (sg.stage === 1) {
      for (const v of vs) for (const p of members(v)) if (R() < .12) p.sick = Math.max(p.sick, RI(40, 90));
      say('열병이 길을 따라 이웃 마을로 번졌다. 장터가 닫히고 잔치가 미뤄졌다.', big[0]); sg.stage = 2; sg.next = d + DPY * 2;
    } else { W.active.plague = null; for (const v of vs) if (has(v, 'medicine') && instsOf(v, 'clinic').length) for (const p of members(v)) p.traits.faithful = Math.max(0, p.traits.faithful - .03); sagaEnd(sg, '역병이 물러갔다. 살아남은 사람들은 손을 씻는 버릇과 몇 개의 새 무덤을 얻었다.', big[0]); }
  } else if (sg.k === 'renaissance') {
    if (sg.stage === 0) {
      const v = big.find(x => eraIdx(x) >= 2) || big[0]; sg.data = { v: v.id }; v.arts = d + DPY * 10;
      for (const p of members(v)) if (!p.hobby && ageOf(p) >= 12 && R() < .3) { p.hobby = R() < .5 ? 'paint' : 'music'; }
      say(`${v.name}에 화가와 음악가, 글 쓰는 이들이 몰려들었다. 거리마다 그림이 걸리고 밤마다 노래가 들렸다.`, v); sg.stage = 1; sg.next = d + DPY * 5;
    } else { const v = W.vils.find(x => x.id === sg.data.v); if (v && v.alive) { const k = nextTechOf(v); if (k) v.tech.push(k); } sagaEnd(sg, `${v ? v.name + '의 ' : ''}꽃피던 시절이 저물었다. 남은 그림과 노래는 오래도록 사람들 입에 오르내렸다.`, v); }
  } else if (sg.k === 'space') {
    const v = big.find(x => eraIdx(x) >= 5) || big[0];
    if (sg.stage === 0) { sg.data = { v: v.id }; say(`${v.name} 바깥 들판에 거대한 발사대가 세워지기 시작했다.`, v); sg.stage = 1; sg.next = d + DPY * 2; }
    else if (sg.stage === 1) { say(`${v.name}에서 첫 로켓이 불꽃을 뿜으며 솟아올랐다. 온 세상 사람들이 하늘을 올려다보았다.`, v); sg.stage = 2; sg.next = d + DPY; }
    else if (sg.stage === 2) { const p = members(v).filter(q => ageOf(q) >= 25 && ageOf(q) < 45).sort((a, b) => b.traits.brave - a.traits.brave)[0]; if (p) { giveNick(p, '하늘을 다녀온 자'); life(p, '처음으로 하늘 너머에 다녀옴'); } sg.stage = 3; W.miles = W.miles || {}; sagaEnd(sg, `${p ? p.name + '이(가) ' : ''}처음으로 하늘 너머에 다녀왔다. 둥근 세계를 내려다본 이야기에 사람들은 밤새 잠들지 못했다.`.replace('이(가)', p ? josa(p.name, '이', '가') : ''), v); }
  }
}
function achDay() {
  W.ach = W.ach || {};
  W.smogMax = Math.max(W.smogMax || 0, W.smog || 0);
  for (const [k, name, desc, test] of ACH) if (!W.ach[k] && test()) { W.ach[k] = yearOf(day()); addEvent('ach', `업적 — 「${name}」 ${desc}.`, { imp: 2 }); ephemeral.ach = (ephemeral.ach || []).concat(k); }
}
function miracleReady(k) { const last = (W.miracle || {})[k]; return last == null || day() - last >= MIRACLES[k].cd; }
// the narrowest water between two nearby villages that cannot reach each other on foot
function bridgePlan() {
  const live = W.vils.filter(v => v.alive); let best = null;
  for (const a of live) for (const b of live) {
    if (a.id >= b.id || dist(a.x, a.y, b.x, b.y) > 40 || findPath(a.x, a.y, b.x, b.y, 4000)) continue;
    const n = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)); let wet = 0; const line = [];
    for (let s = 0; s <= n; s++) { const x = Math.round(a.x + (b.x - a.x) * s / n), y = Math.round(a.y + (b.y - a.y) * s / n), i = idx(x, y); line.push(i); if (W.tile[i] <= T.WATER) wet++; }
    if (wet && (!best || wet < best.wet)) best = { a, b, line, wet };
  }
  return best && best.wet <= 14 ? best : null;
}
function shapeSpots(k, at) {
  if (!at) return [];
  const out = []; for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
    const x = at[0] + dx, y = at[1] + dy; if (!inb(x, y) || dx * dx + dy * dy > 18) continue; const i = idx(x, y), t = W.tile[i];
    if (W.bld[i] >= 0 || (W.farm && W.farm[i]) || !centerSafe(i)) continue;
    if (k === 'grove' && grassy(t) && !W.wood[i]) out.push(i);
    if (k === 'fill' && (t === T.SWAMP || (t === T.WATER && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => inb(x + a, y + b) && W.tile[idx(x + a, y + b)] > T.WATER)))) out.push(i);
  }
  return out;
}
function miracleCan(k, target, at) {
  if (k === 'revive') return !!reviveWho(target);
  if (k === 'wisdom') { const v = nearVil(at); return !!(v && nextTechOf(v)); }
  if (k === 'plague' || k === 'discord') return !!nearVil(at);
  if (k === 'land') return shapeSpots('fill', at).length >= 3 || shapeSpots('grove', at).length >= 3;
  if (k === 'grove' || k === 'fill') return shapeSpots(k, at).length >= 3;
  if (k === 'bless') { const p = byId(target); return !!(p && p.alive); }
  if (k === 'bridge') return !!bridgePlan();
  return true;
}

const nearVil = (at) => at ? W.vils.filter(v => v.alive).sort((a, b) => dist(a.x, a.y, at[0], at[1]) - dist(b.x, b.y, at[0], at[1]))[0] : null;
function nextTechOf(v) { return Object.keys(TECH).find(k => !has(v, k) && (!PRE[k] || PRE[k].every(t => has(v, t)))); }
// the dead may be raised once, not from old age, and not long after
const okRevive = (p) => !p.alive && !p.packed && !p.revived && p.vil >= 0 && ageOf(p) >= 8 && !['실종', '노환', '이민'].includes(p.cause);
function reviveWho(target) {
  const t = target != null && byId(target); if (t && okRevive(t) && day() - t.died < DPY * 3) return t;
  return W.people.filter(p => okRevive(p) && day() - p.died < DPY).sort((a, b) => b.died - a.died)[0] || null;
}
// the new powers: lightning, wisdom, a raising, a golden year, plague, storm, discord, a falling star
function miracle2(k, target, at) {
  const d = day();
  if (k === 'smite') {
    const p = target != null && byId(target);
    if (p && p.alive) {
      p.health -= 70; emote(p, '!', 60); p.scars = (p.scars || 0) + 1;
      const v = vilOf(p); for (const q of members(v)) { q.traits.faithful = Math.min(1, q.traits.faithful + .04); if (q !== p) remember(q, `하늘이 ${p.name}에게 벼락을 내리는 것을 보았다`, 2); }
      addEvent('miracle', `맑은 하늘에서 벼락이 떨어져 ${이가(p.name)} 쓰러졌다. ${v ? v.name + ' 사람들은 하늘을 우러러 떨었다.' : ''}`, { imp: 3, who: [p.id], v: p.vil, x: p.x, y: p.y });
      if (p.health <= 0) die(p, '벼락'); else { life(p, '벼락을 맞고 살아남음'); remember(p, '하늘이 나를 내리쳤다', 3); TR(p, 'faithful', .2); }
      return { at: [p.x, p.y] };
    }
    let kill = 0, burn = 0;
    for (const a of W.animals || []) if (!a.dead && dist(a.x, a.y, at[0], at[1]) <= 4) { a.dead = true; kill++; }
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const x = at[0] + dx, y = at[1] + dy; if (!inb(x, y)) continue; const i = idx(x, y); if (W.wood[i] > 0) { W.wood[i] = 0; burn++; ephemeral.dirty.push(i); } }
    const v = nearVil(at);
    addEvent('miracle', `${v && dist(v.x, v.y, at[0], at[1]) < 20 ? v.name + ' 곁 ' : ''}들판에 벼락이 떨어졌다.${kill ? ` 짐승 ${kill}마리가 쓰러지고` : ''}${burn ? ` 나무 ${burn}그루가 불탔다.` : ' 땅이 검게 그을렸다.'}`, { imp: 2, x: at[0], y: at[1] });
    return { at };
  }
  if (k === 'wisdom') {
    const v = nearVil(at), t = nextTechOf(v), who = members(v).filter(p => ageOf(p) >= 16).sort((a, b) => b.traits.curious - a.traits.curious)[0];
    v.tech.push(t); W.techYear = W.techYear || {}; if (W.techYear[t] == null) W.techYear[t] = yearOf(d);
    if (who) { life(who, `꿈에서 ${TECH[t].name}의 비밀을 받음`); emote(who, '!', 60); }
    addEvent('tech', `${who ? who.name + '의 ' : ''}꿈에 빛이 내렸다. 아침이 되자 ${v.name} 사람들은 ${TECH[t].name}${josa(TECH[t].name, '을', '를')} 알고 있었다.`, { imp: 3, who: who ? [who.id] : [], v: v.id, x: v.x, y: v.y });
    return { v: v.id };
  }
  if (k === 'revive') {
    const p = reviveWho(target); if (!p) return false;
    let v = W.vils.find(o => o.id === p.vil && o.alive) || nearVil([p.x, p.y]); if (!v) return false;
    p.alive = true; p.revived = true; p.vil = v.id; p.health = 60; p.hunger = 80; p.energy = 80; p.sick = 0; p.cause = ''; p.act = null; p.path = null; p.home = -1; p.died = 0;
    if (!inb(p.x, p.y) || !passable(p.x, p.y)) { p.x = v.x; p.y = v.y; } p.fx = p.x; p.fy = p.y;
    bump(); giveNick(p, '돌아온 자'); life(p, '죽음에서 되살아남'); remember(p, '어둠 속에서 누군가 내 이름을 불렀다', 3); emote(p, '!', 80);
    for (const q of members(v)) if (q !== p) { remember(q, `죽었던 ${이가(p.name)} 걸어서 돌아왔다`, 3); addAff(q, p, q.traits.faithful > .5 ? 20 : -15); }
    addEvent('miracle', `무덤에 묻혔던 ${이가(p.name)} 다시 눈을 떴다. ${v.name} 사람들은 그를 보고 무릎을 꿇거나 문을 걸어 잠갔다.`, { imp: 3, who: [p.id], v: v.id, x: p.x, y: p.y });
    return { p: p.id };
  }
  if (k === 'golden') {
    W.active.bounty = { id: W.eid, until: d + DPY }; W.active.golden = { until: d + DPY };
    for (const w of W.wars) if (!w.over && R() < .5) w.over = true;   // half the wars tire out in the plenty
    for (const v of W.vils) if (v.alive) { v.stock.food += 30 + members(v).length; v.famine = 0; }
    for (const p of alive()) { p.health = Math.max(p.health, 80); p.social = 100; }
    addEvent('miracle', '하늘이 열렸다. 들판은 넘치고 싸움은 그쳤으며, 사람들은 이 해를 오래도록 황금의 해라 불렀다.', { imp: 3 });
    return {};
  }
  if (k === 'plague') {
    const v = nearVil(at); let n = 0;
    for (const p of members(v)) if (R() < .45) { p.sick = RI(60, 140); p.harm = '하늘이 내린 역병'; n++; emote(p, '…', 40); }
    addEvent('miracle', `${v.name}에 하늘의 벌이 내렸다. 하룻밤 사이 ${n}명이 열병에 쓰러졌다.`, { imp: 3, v: v.id, x: v.x, y: v.y });
    return { v: v.id };
  }
  if (k === 'storm') {
    W.weather = '폭풍'; W.stormUntil = d + 3;
    for (const v of W.vils) if (v.alive) v.stock.food *= .95;
    addEvent('miracle', '하늘이 어두워지고 사흘 밤낮 폭풍이 몰아쳤다. 사람들은 집 안에 웅크렸다.', { imp: 2 });
    return {};
  }
  if (k === 'discord') {
    const v = nearVil(at), o = W.vils.filter(x => x.alive && x !== v).sort((a, b) => dist(a.x, a.y, v.x, v.y) - dist(b.x, b.y, v.x, v.y))[0]; if (!o) return false;
    v.base[o.id] = (v.base[o.id] || 0) - 50; o.base[v.id] = (o.base[v.id] || 0) - 50;
    v.grudges.push({ vs: o.id, d, amt: -30, written: false, wit: [], why: '하늘이 뿌린 의심' });
    addEvent('miracle', `${과와(v.name)} ${o.name} 사이에 이상한 소문이 돌았다. 우물에 독을 탔다는 말, 밤에 곳간을 털었다는 말. 아무도 처음 말한 이를 몰랐다.`, { imp: 3, v: v.id, x: v.x, y: v.y });
    return { v: v.id };
  }
  if (k === 'meteor') {
    let kill = 0;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const x = at[0] + dx, y = at[1] + dy, r2 = dx * dx + dy * dy; if (!inb(x, y) || r2 > 9) continue; const i = idx(x, y);
      if (W.bld[i] >= 0) continue;
      W.wood[i] = 0; if (r2 <= 2) geo(i, T.WATER); else { W.ore[i] = 3; ephemeral.dirty.push(i); }
    }
    for (const a of W.animals || []) if (!a.dead && dist(a.x, a.y, at[0], at[1]) <= 4) { a.dead = true; kill++; }
    for (const p of alive()) if (dist(p.x, p.y, at[0], at[1]) <= 3) { p.health -= 50; if (p.health <= 0) die(p, '별똥별'); }
    const e = addEvent('miracle', `밤하늘을 가르며 별 하나가 떨어졌다. 땅이 울리고, 떨어진 자리에는 물이 고인 구덩이와 번쩍이는 쇠붙이가 남았다.`, { imp: 3, x: at[0], y: at[1] });
    namePlace(at[0], at[1], 'star', {}, e);
    return { at };
  }
  return false;
}
// ---------- grace: what the god has to spend, gathered from people's faith; and the prayers that ask for it ----------
const GRACE_BASE = { rain: 10, bounty: 10, heal: 10, bless: 6, calm: 12, wanderer: 8, dream: 4, prophecy: 12, land: 6, grove: 6, fill: 6, bridge: 10,
  smite: 8, plague: 20, storm: 15, discord: 15, wisdom: 30, revive: 40, golden: 60, meteor: 25 };
const GRACE_MAX = 100;
// a crowded world prays more, so its heaven grows dearer: costs rise with the people, keeping ✦ a little short
let graceMemo = { d: -1, t: null };
function graceCosts() {
  if (graceMemo.d === day() && graceMemo.t) return graceMemo.t;
  const n = alive().length, m = 1 + Math.min(1.5, Math.max(0, n - 150) / 500), t = {};
  for (const k in GRACE_BASE) t[k] = Math.min(Math.round(GRACE_BASE[k] * m), Math.max(GRACE_BASE[k], GRACE_MAX - 10));   // never beyond what heaven can hold
  graceMemo = { d: day(), t }; return t;
}
const graceOf = () => W.scenario && W.scenario.k === 'faithless' ? 0 : W.grace == null ? (W.grace = 50) : W.grace;

// ---------- the opening: the first days of a new world are full of small firsts, so there is something to watch at once ----------
function openingDay() {
  const d = day(); if (d > 14 || !W.openBeats) return;
  const v = W.vils.find(x => x.alive); if (!v) return;
  const m = members(v), adults = m.filter(p => ageOf(p) >= 16), kids = m.filter(p => ageOf(p) < 12);
  const beat = W.openBeats.find(b => b.d <= d && !b.done); if (!beat) return; beat.done = true;
  const pk = (xs) => xs[RI(0, xs.length - 1)];
  if (beat.k === 'hunt' && adults.length) { const p = adults.sort((a, b) => b.traits.brave - a.traits.brave)[0]; v.stock.food += 12; emote(p, '!', 60); life(p, '처음으로 큰 사슴을 잡아 옴'); addEvent('hunt', `${이가(p.name)} 큰 사슴을 메고 돌아왔다. 그날 밤 모두가 배불리 먹었다.`, { imp: 2, who: [p.id], v: v.id, x: p.x, y: p.y }); }
  if (beat.k === 'spark') { const ms = adults.filter(p => p.partner < 0); const a = ms.find(p => p.sex === 'm'), b = ms.find(p => p.sex === 'f'); if (a && b) { addAff(a, b, 30); addAff(b, a, 30); emote(a, '♥', 60); emote(b, '♥', 60); addEvent('heart', `${과와(a.name)} ${이가(b.name)} 모닥불 너머로 자꾸 눈이 마주쳤다.`, { imp: 2, who: [a.id, b.id], v: v.id, x: a.x, y: a.y }); } }
  if (beat.k === 'child' && kids.length) { const c = pk(kids); emote(c, '♪', 60); addEvent('life', `아이 ${이가(c.name)} 처음으로 혼자 강가까지 걸어갔다 왔다. 어른들이 웃으며 머리를 쓰다듬었다.`, { imp: 2, who: [c.id], v: v.id, x: c.x, y: c.y }); }
  if (beat.k === 'baby') { const f = adults.find(p => p.sex === 'f' && p.partner >= 0 && !p.preg && ageOf(p) < 40); if (f) { f.preg = 2; addEvent('life', `${이가(f.name)} 아이를 가졌다는 소식에 마을이 들떴다.`, { imp: 2, who: [f.id, f.partner], v: v.id, x: f.x, y: f.y }); } }
  if (beat.k === 'tale' && adults.length) { const p = adults.sort((a, b) => ageOf(b) - ageOf(a))[0]; addEvent('myth', `가장 나이 든 ${이가(p.name)} 밤하늘을 가리키며 말했다. "저 위에 우리를 지켜보는 이가 있다." 사람들은 처음으로 하늘을 올려다보았다.`, { imp: 2, who: [p.id], v: v.id, x: p.x, y: p.y }); for (const q of m) q.traits.faithful = Math.min(1, q.traits.faithful + .1); }
  if (beat.k === 'pray') forcePrayer(v);
}
// ---------- crises: moments where the god is asked to choose; left alone, the world chooses for itself ----------
// W.crisis = { k, d, until, ...data }; resolveCrisis(choice) applies it; 'watch' is what happens when nobody answers
const CRISES = {
  war: { title: (c) => `${vn(c.a)}${josa(vn(c.a), '과', '와')} ${vn(c.b)}, 전쟁 직전`, text: (c) => `${vn(c.a)} 젊은이들이 창을 갈고 있습니다. 한 철 안에 ${vn(c.b)}${josa(vn(c.b), '으로', '로')} 쳐들어갈 듯합니다.`,
    opts: [['stop', '싸움을 막는다', 12, 'mercy'], ['watch', '지켜본다', 0, null], ['spur', '불을 붙인다', 6, 'wrath']] },
  famine: { title: (c) => `${vn(c.v)}의 굶주림`, text: (c) => `${vn(c.v)} 곳간이 바닥났습니다. 아이들이 나무껍질을 씹고 있습니다.`,
    opts: [['feed', '곳간을 채운다', 12, 'mercy'], ['watch', '지켜본다', 0, null], ['test', '시험으로 둔다', 0, 'wrath']] },
  elder: { title: (c) => `${pn(c.p)}의 마지막 겨울`, text: (c) => `${vn(c.v)}의 큰 어른 ${이가(pn(c.p))} 자리에 누웠습니다. 이번 겨울을 넘기지 못할 것 같습니다.`,
    opts: [['extend', '몇 해 더 살게 한다', 20, 'mercy'], ['watch', '편히 보내 준다', 0, null]] },
  love: { title: (c) => `${pn(c.p)}${josa(pn(c.p), '과', '와')} ${pn(c.q)}, 금지된 사랑`, text: (c) => `서로 원수인 ${vn(c.v)}${josa(vn(c.v), '과', '와')} ${vn(c.w)}의 두 젊은이가 몰래 만나고 있습니다. 들키면 피를 볼 겁니다.`,
    opts: [['join', '두 사람을 이어 준다', 10, 'mercy'], ['watch', '지켜본다', 0, null], ['part', '떼어 놓는다', 4, 'wrath']] },
  revolt: { title: (c) => `${vn(c.v)}의 들끓는 민심`, text: (c) => `${vn(c.v)} 광장에 사람들이 모여 웅성거립니다. 곧 봉기가 일어날 듯합니다.`,
    opts: [['soothe', '민심을 달랜다', 10, 'mercy'], ['watch', '지켜본다', 0, null], ['crush', '다스리는 쪽 편을 든다', 8, 'wrath']] },
  strike: { title: (c) => `${vn(c.v)} 공장의 큰 파업`, text: (c) => `${vn(c.v)} 공장 노동자들이 일손을 놓고 거리로 나왔습니다. 임금을 올려 달라는 외침이 거셉니다.`,
    opts: [['mediate', '양쪽을 중재한다', 10, 'mercy'], ['watch', '지켜본다', 0, null], ['owners', '공장주 편을 든다', 6, 'wrath']] },
  blaze: { title: (c) => `${vn(c.v)}의 큰불`, text: (c) => `${vn(c.v)} 골목에서 시작된 불이 바람을 타고 번지려 합니다.`,
    opts: [['rain', '비를 내려 끈다', 10, 'mercy'], ['watch', '사람들에게 맡긴다', 0, null]] },
  storm: { title: (c) => `${vn(c.v)}로 다가오는 큰 폭풍`.replace(`${vn(c.v)}로`, 로(vn(c.v))), text: (c) => `먹구름이 ${vn(c.v)} 쪽으로 몰려옵니다. 이대로라면 지붕이 날아가고 밭이 쓸려 갈 겁니다.`,
    opts: [['turn', '폭풍을 돌려보낸다', 10, 'mercy'], ['watch', '지켜본다', 0, null], ['grow', '더 키운다', 6, 'wrath']] },
  plague: { title: (c) => `${vn(c.v)}에 번지는 병`, text: (c) => `${vn(c.v)}에서 열병이 번지고 있습니다. 벌써 여럿이 앓아누웠습니다.`,
    opts: [['cure', '병을 거둔다', 14, 'mercy'], ['watch', '지켜본다', 0, null], ['spread', '더 퍼지게 둔다', 0, 'wrath']] },
};
const vn = (id) => (W.vils.find(v => v.id === id) || {}).name || '어느 마을';
const pn = (id) => (byId(id) || {}).name || '누군가';
function crisisDay() {
  const d = day(), c = W.crisis;
  if (c) { if (d >= c.until) resolveCrisis('watch', true); return; }
  if (d < DPY * 2 || d - (W.crisisLast || -1e9) < DPY * 1.2 || R() > .05) return;
  const vs = W.vils.filter(v => v.alive && members(v).length >= 6), found = [];
  for (const a of vs) for (const b of vs) { if (a.id < b.id && !warOf(a, b) && !truceOf(a, b) && relation(a, b) < -30 && dist(a.x, a.y, b.x, b.y) < 50) found.push({ k: 'war', a: a.id, b: b.id }); }
  for (const v of vs) {
    if (v.famine || perCap(v) < .6) found.push({ k: 'famine', v: v.id });
    if ((v.unrest || 0) >= 58) found.push({ k: 'revolt', v: v.id });
    const sick = members(v).filter(p => p.sick > 0).length; if (sick >= Math.max(3, members(v).length * .2)) found.push({ k: 'plague', v: v.id });
    const el = members(v).find(p => ageOf(p) >= 72 && !p.extended && (p.id === v.leader || p.nick || p.kids.length >= 4 || (W.heroes || []).some(h => h.id === p.id))); if (el) found.push({ k: 'elder', v: v.id, p: el.id });
    if (R() < .15) found.push({ k: 'storm', v: v.id });
    if (eraIdx(v) >= 3 && W.blds.some(b => b.vil === v.id && b.type === 'factory') && R() < .3) found.push({ k: 'strike', v: v.id });
    if (eraIdx(v) >= 2 && members(v).length >= 40 && R() < .2) found.push({ k: 'blaze', v: v.id });
  }
  for (const p of alive()) { if (ageOf(p) < 16 || ageOf(p) > 30 || p.partner >= 0) continue; for (const id in p.rel) { const q = byId(+id); if (!q || !q.alive || q.partner >= 0 || q.sex === p.sex || p.rel[id] < 40 || q.vil === p.vil) continue; const a = vilOf(p), b = vilOf(q); if (a && b && relation(a, b) < -15) { found.push({ k: 'love', p: p.id, q: q.id, v: a.id, w: b.id }); break; } } if (found.length > 30) break; }
  if (!found.length) return;
  const kinds = [...new Set(found.map(f => f.k))], kk = pick(kinds), c2 = pick(found.filter(f => f.k === kk));   // every kind of trouble gets its turn
  c2.d = d; c2.until = d + DPS; W.crisis = c2; W.crisisLast = d;
  addEvent('crisis', `${CRISES[c2.k].title(c2)} — ${CRISES[c2.k].text(c2)}`, { imp: 3, v: c2.v ?? c2.a, who: [c2.p, c2.q].filter(x => x != null) });
}
// the deeds a god leaves behind, so later years can point back to them
function deed(k, ids, text) { W.deeds = W.deeds || []; W.deeds.push({ k, d: day(), ids: ids.filter(x => x != null), text, seen: [] }); if (W.deeds.length > 80) W.deeds.shift(); }
function styleAdd(kind, n = 1) { if (!kind) return; W.style = W.style || { mercy: 0, wrath: 0, trick: 0 }; W.style[kind] += n; personaCheck(); }
function resolveCrisis(choice, timeout) {
  const c = W.crisis; if (!c) return false; const C = CRISES[c.k], o = C.opts.find(x => x[0] === choice); if (!o) return false;
  if (o[2] && graceOf() < o[2]) return false;
  W.grace = graceOf() - o[2]; W.crisis = null; styleAdd(o[3], 2);
  const A = W.vils.find(v => v.id === (c.v ?? c.a)), B = W.vils.find(v => v.id === (c.w ?? c.b)), p = c.p != null ? byId(c.p) : null, q = c.q != null ? byId(c.q) : null, d = day();
  const say = (t, imp = 3) => addEvent('crisis', t, { imp, v: A ? A.id : undefined, who: [c.p, c.q].filter(x => x != null), x: A ? A.x : undefined, y: A ? A.y : undefined });
  if (c.k === 'war') {
    if (choice === 'stop' && A && B) { W.truces = (W.truces || []).filter(t => t.until > d); W.truces.push({ a: A.id, b: B.id, until: d + DPY * 10 }); A.base[B.id] = (A.base[B.id] || 0) + 30; B.base[A.id] = (B.base[A.id] || 0) + 30; say(`창을 갈던 ${A.name} 젊은이들이 같은 꿈을 꾸었다. 피 흘리는 형제의 꿈. 아무도 먼저 나서지 않았고, ${과와(A.name)} ${B.name}에 평화가 왔다.`); deed('peace', [], `${과와(A.name)} ${B.name}의 전쟁을 막았다`); }
    else if (A && B) { if (!warOf(A, B)) { W.wars.push({ a: A.id, b: B.id, d, battles: 0, over: false }); say(choice === 'spur' ? `하늘이 ${A.name}의 분노에 불을 붙였다. ${이가(A.name)} ${B.name}에 싸움을 걸었다.` : `아무도 막지 않았다. ${이가(A.name)} ${B.name}에 싸움을 걸었다.`); } }
  } else if (c.k === 'famine') {
    if (choice === 'feed' && A) { A.stock.food += 25 + members(A).length * 2; A.famine = 0; say(`${A.name} 곳간 문을 열자 어디서 왔는지 모를 곡식이 가득했다. 사람들은 무릎을 꿇었다.`); deed('feed', [], `${A.name}의 굶주림을 거두었다`); for (const x of members(A)) x.traits.faithful = Math.min(1, x.traits.faithful + .05); }
    else if (choice === 'test' && A) { for (const x of members(A)) { x.traits.brave = Math.min(1, x.traits.brave + .04); x.traits.faithful = Math.max(0, x.traits.faithful - .05); } say(`하늘은 ${A.name}을 시험하기로 했다. 살아남는 이들은 더 단단해질 것이다.`.replace(`${A.name}을`, 을를(A.name)), 2); }
    else say(`${A ? A.name + '의 ' : ''}굶주림은 스스로 끝나기를 기다려야 했다.`, 2);
  } else if (c.k === 'elder') {
    if (choice === 'extend' && p && p.alive) { p.extended = d; p.health = 100; p.youth = DPY * 6; life(p, '하늘이 몇 해를 더 허락함'); remember(p, '죽음 문턱에서 누군가 나를 돌려보냈다', 3); say(`자리에 누웠던 ${이가(p.name)} 아침에 일어나 밭으로 나갔다. 사람들은 하늘이 그를 붙잡아 두었다고 수군거렸다.`); deed('extend', [p.id], `${p.name}에게 몇 해를 더 주었다`); }
    else if (p) { p.extended = d; say(`${이가(p.name)} 가족들 곁에서 조용히 눈을 감을 준비를 했다.`, 2); }
  } else if (c.k === 'love') {
    if (choice === 'join' && p && q && p.alive && q.alive && p.partner < 0 && q.partner < 0) {
      p.partner = q.id; q.partner = p.id; q.vil = p.vil; q.home = p.home; bump(); addAff(p, q, 30); addAff(q, p, 30);
      if (A && B) { A.base[B.id] = (A.base[B.id] || 0) + 20; B.base[A.id] = (B.base[A.id] || 0) + 20; }
      life(p, `${과와(q.name)} 원수 마을을 넘어 혼인함`); life(q, `${과와(p.name)} 원수 마을을 넘어 혼인함`);
      say(`${과와(p.name)} ${q.name}의 혼례 날, 두 원수 마을 사람들이 처음으로 한 상에 앉았다. 하늘이 맺어 준 인연이라고들 했다.`); deed('join', [p.id, q.id], `${과와(p.name)} ${q.name}을 이어 주었다`);
    } else if (choice === 'part' && p && q) { addAff(p, q, -60); addAff(q, p, -60); remember(p, `${과와(q.name)} 헤어졌다`, 3, q.id); remember(q, `${과와(p.name)} 헤어졌다`, 3, p.id); say(`${과와(p.name)} ${q.name} 사이에 이상한 오해가 생겼다. 두 사람은 다시 만나지 않았다.`, 2); }
    else say(`${과와(p ? p.name : '')} ${q ? q.name : ''}의 사랑은 하늘의 도움 없이 제 길을 가야 했다.`, 2);
  } else if (c.k === 'revolt') {
    if (choice === 'soothe' && A) { A.unrest = Math.max(0, (A.unrest || 0) - 35); policyOf(A).tax = Math.max(0, policyOf(A).tax - 1); say(`${A.name}의 다스리는 이가 꿈에서 깨어 세금을 줄였다. 광장의 웅성거림이 잦아들었다.`); deed('soothe', [], `${A.name}의 봉기를 달랬다`); }
    else if (choice === 'crush' && A) { A.coup = d; A.unrest = Math.min(100, (A.unrest || 0) + 5); for (const x of members(A)) x.traits.faithful = Math.max(0, x.traits.faithful - .06); say(`하늘이 ${A.name}의 다스리는 쪽 손을 들었다. 광장은 조용해졌지만, 사람들의 눈빛은 어두워졌다.`); }
    else if (A && (A.unrest || 0) >= 60) revolt(A);
  } else if (c.k === 'strike') {
    if (!A) return true;
    if (choice === 'mediate') { for (const x of members(A)) if (x.job === 'factory') x.coin = (x.coin || 0) + 15; A.unrest = Math.max(0, (A.unrest || 0) - 20); say(`${A.name}의 공장주와 노동자들이 한자리에 앉았다. 임금이 조금 오르고, 공장은 다시 돌아갔다.`); deed('mediate', [], `${A.name}의 파업을 중재했다`); }
    else if (choice === 'owners') { A.unrest = Math.min(100, (A.unrest || 0) + 20); say(`${A.name}의 파업은 꺾였다. 노동자들은 고개를 숙이고 공장으로 돌아갔지만, 눈빛은 달랐다.`); }
    else { A.strike = d + DPS; A.unrest = Math.min(100, (A.unrest || 0) + 8); say(`${A.name}의 공장이 한 철 동안 멈췄다.`, 2); }
  } else if (c.k === 'blaze') {
    if (!A) return true;
    if (choice === 'rain') say(`${A.name} 하늘에서 갑자기 소나기가 쏟아졌다. 번지던 불길이 쉭 소리를 내며 꺼졌다.`);
    else { const hs = W.blds.filter(b => b.vil === A.id && (b.type === 'house' || b.type === 'hut')).sort(() => R() - .5).slice(0, 3); for (const b of hs) startFire(b, '골목에서 번진 불'); }
  } else if (c.k === 'storm') {
    if (choice === 'turn' && A) { say(`${A.name} 하늘까지 왔던 먹구름이 갑자기 방향을 틀었다. 사람들은 고개를 갸웃하며 하늘에 절했다.`); for (const x of members(A)) x.traits.faithful = Math.min(1, x.traits.faithful + .04); }
    else if (A) { const k = choice === 'grow' ? 2 : 1; A.stock.food *= 1 - .12 * k; let lost = 0; for (const b of W.blds.filter(b => b.vil === A.id && (b.type === 'house' || b.type === 'hut'))) if (R() < .06 * k) { b.empty = Math.max(b.empty || 0, 3); lost++; } W.weather = '폭풍'; W.stormUntil = d + 2;
      say(`폭풍이 ${A.name}을 할퀴고 지나갔다. 곡식이 쓸려 갔다${lost ? `. 지붕 ${lost}채가 날아갔다` : ''}.${choice === 'grow' ? ' 사람들은 하늘이 노했다고 믿었다.' : ''}`.replace(`${A.name}을`, 을를(A.name)), 2); }
  } else if (c.k === 'plague') {
    if (choice === 'cure' && A) { for (const x of members(A)) x.sick = 0; say(`${A.name}에 맑은 바람이 불었다. 앓던 이들이 하나둘 자리에서 일어났다.`); deed('cure', [], `${A.name}의 병을 거두었다`); }
    else if (choice === 'spread' && A) { for (const o of W.vils.filter(v => v.alive && v !== A && dist(v.x, v.y, A.x, A.y) < 30)) for (const x of members(o)) if (R() < .15) x.sick = Math.max(x.sick, RI(40, 90)); say(`열병이 ${A.name} 밖으로 번져 나갔다.`); }
    else say(`${A ? A.name + '의 ' : ''}병은 제 갈 길을 갔다.`, 2);
  }
  return true;
}
// echoes: years later, what came of the god's deeds
function echoYear() {
  for (const dd of W.deeds || []) {
    for (const id of dd.ids) {
      const p = byId(id); if (!p || dd.seen.includes(id + 'L') && dd.seen.includes(id + 'K')) continue;
      const yrs = Math.round((day() - dd.d) / DPY); if (yrs < 3) continue;
      const rose = (p.life || []).some(l => l.d > dd.d && LEADER_RE.test(l.text));
      if (rose && !dd.seen.includes(id + 'L')) { dd.seen.push(id + 'L'); addEvent('echo', `${yrs}년 전, 당신이 ${dd.text}. 그때의 ${이가(p.name)} 이제 ${vilOf(p) ? vilOf(p).name + '의 ' + leaderTitle(vilOf(p)) : '사람들의 우두머리'}${josa(vilOf(p) ? leaderTitle(vilOf(p)) : '우두머리', '이', '가')} 되었다.`, { imp: 3, who: [p.id] }); }
      const kin = (q, n = 0) => q.kids.map(byId).filter(Boolean).reduce((s, c) => s + 1 + (n < 2 ? kin(c, n + 1) : 0), 0), k = kin(p);
      if (k >= 8 && !dd.seen.includes(id + 'K')) { dd.seen.push(id + 'K'); addEvent('echo', `${yrs}년 전, 당신이 ${dd.text}. 그 덕에 ${p.name}의 자손이 벌써 ${k}명이다.`, { imp: 2, who: [p.id] }); }
    }
  }
}
// the god's reputation: what people come to call the sky, from what it has done
const STYLE_OF = { rain: 'mercy', heal: 'mercy', bless: 'mercy', calm: 'mercy', golden: 'mercy', revive: 'mercy', wisdom: 'mercy', bridge: 'mercy', smite: 'wrath', plague: 'wrath', storm: 'wrath', discord: 'wrath', meteor: 'wrath', dream: 'trick', prophecy: 'trick', wanderer: 'trick', land: 'trick' };
const PERSONA = { mercy: '자비로운 하늘', wrath: '두려운 하늘', trick: '알 수 없는 장난꾸러기 하늘', none: '말 없는 하늘' };
function personaOf() {
  const s = W.style || { mercy: 0, wrath: 0, trick: 0 }, tot = s.mercy + s.wrath + s.trick; if (tot < 4) return 'none';
  const top = Object.keys(s).sort((a, b) => s[b] - s[a])[0]; return s[top] / tot >= .5 ? top : 'none';
}
function personaCheck() {
  const now = personaOf(); if (now === (W.persona || 'none')) return; W.persona = now;
  if (now === 'none') return;
  addEvent('persona', { mercy: '사람들은 이제 하늘을 자비롭다고 믿는다. 아이들 이름에 하늘의 은혜를 담는 집이 늘었다.', wrath: '사람들은 이제 하늘을 두려워한다. 마을마다 제단에 바치는 제물이 늘고, 하늘을 원망하는 목소리도 함께 늘었다.', trick: '사람들은 하늘의 뜻을 알 수 없다고 수군거린다. 점쟁이와 예언자들이 바빠졌다.' }[now], { imp: 3 });
}
// what the reputation does: the merciful sky is prayed to more; the feared sky gets offerings and grumbling; the trickster breeds prophets
function personaYear() {
  const k = personaOf();
  for (const v of W.vils) { if (!v.alive) continue;
    if (k === 'mercy') for (const p of members(v)) p.traits.faithful = Math.min(1, p.traits.faithful + .01);
    if (k === 'wrath') { v.stock.food *= .97; v.unrest = Math.min(100, (v.unrest || 0) + 3); for (const p of members(v)) p.traits.faithful = Math.min(1, p.traits.faithful + .015); }
    if (k === 'trick' && R() < .2) { const p = members(v).sort((a, b) => b.traits.curious - a.traits.curious)[0]; if (p) TR(p, 'faithful', .1); } }
}
// ---------- rivals: two people who cannot stand each other become each other's story ----------
function rivalYear() {
  for (const p of alive()) {
    if (ageOf(p) < 18) continue;
    if (p.rival != null) { const q = byId(p.rival); if (!q || !q.alive) { if (q && !q.alive && !p.rivalMourned) { p.rivalMourned = true; remember(p, `숙적 ${이가(q.name)} 죽었다. 이상하게 허전했다`, 3, q.id); life(p, `숙적 ${q.name}의 죽음을 지켜봄`); } p.rival = null; } continue; }
    let worst = null, wv = -30;
    for (const id in p.rel) { const r = p.rel[id]; if (r < wv) { const q = byId(+id); if (q && q.alive && q.rival == null && ageOf(q) >= 18 && (q.rel[p.id] || 0) < -20) { worst = q; wv = r; } } }
    if (worst && (p.nick || worst.nick || p.id === (vilOf(p) || {}).leader || worst.id === (vilOf(worst) || {}).leader || R() < .25)) {
      p.rival = worst.id; worst.rival = p.id;
      addEvent('rival', `${과와(p.name)} ${worst.name}, 이제 서로를 숙적이라 부른다. ${p.vil === worst.vil ? '같은 마을에서 눈만 마주쳐도 불꽃이 튀었다.' : '두 마을 사이 길목마다 그들의 소문이 돌았다.'}`, { imp: 2, who: [p.id, worst.id], v: p.vil, x: p.x, y: p.y });
      life(p, `${과와(worst.name)} 숙적이 됨`); life(worst, `${과와(p.name)} 숙적이 됨`);
    }
  }
}
// a feud outlives the feuders: when a rival dies, the children carry it on
function feudOnDeath(p) {
  if (p.rival == null) return; const q = byId(p.rival); if (!q) return;
  const pk = p.kids.map(byId).filter(x => x && x.alive && ageOf(x) >= 10), qk = q.kids.map(byId).filter(x => x && x.alive && ageOf(x) >= 10);
  if (!pk.length || !qk.length || R() > .6) return;
  for (const a of pk) for (const b of qk) { addAff(a, b, -30); addAff(b, a, -30); }
  const a = pk[0], b = qk[0]; W.feuds = W.feuds || []; W.feuds.push({ a: p.id, b: q.id, d: day(), gen: 2 });
  addEvent('feud', `${p.name}의 장례식에서 ${이가(a.name)} ${q.name}의 자식 ${을를(b.name)} 노려보았다. 아버지 대의 원한이 자식 대로 넘어갔다.`, { imp: 2, who: [a.id, b.id], v: a.vil, x: a.x, y: a.y });
  for (const x of pk) remember(x, `${q.name} 집안은 우리 집안의 원수다`, 3, q.id);
}
// a crown with two heirs: when a king or a lord dies, the children may quarrel, and the loser may leave with followers
function successionOnDeath(p) {
  const v = vilOf(p); if (!v || v.leader !== p.id || !['king', 'lord'].includes(v.gov)) return;
  const heirs = p.kids.map(byId).filter(x => x && x.alive && x.vil === v.id && ageOf(x) >= 18).sort((a, b) => ageOf(b) - ageOf(a));
  if (heirs.length < 2) return;
  const [a, b] = heirs, pa = a.traits.ambitious + R() * .5, pb = b.traits.ambitious + R() * .5 + .1;
  addAff(a, b, -35); addAff(b, a, -35);
  const win = pa >= pb ? a : b, lose = win === a ? b : a; v.leader = win.id; win.job = 'lead';
  addEvent('succession', `${p.name}의 뒤를 두고 ${과와(a.name)} ${b.name} 형제가 다투었다. 신하들의 손은 ${에게(win.name)} 갔다.`, { imp: 3, who: [a.id, b.id], v: v.id, x: v.x, y: v.y });
  life(win, `형제 ${과와(lose.name)} 다툰 끝에 자리를 이음`); life(lose, `형제 ${에게(win.name)} 왕위를 빼앗김`);
  if (lose.traits.ambitious > .55 && members(v).length >= 20) later({ d: day() + DPY * RI(1, 3), k: 'split', p: lose.id, v: v.id });
}
function splitLater(l) {
  const p = byId(l.p), v = W.vils.find(x => x.id === l.v); if (!p || !p.alive || !v || !v.alive || p.vil !== v.id) return;
  const fol = members(v).filter(q => q !== p && ageOf(q) >= 16 && aff(q, p) > 20).slice(0, 8); if (fol.length < 3) return;
  const sp = nearestTile(v.x + RI(-22, 22), v.y + RI(-22, 22), 8, (x, y) => passable(x, y) && grassy(W.tile[idx(x, y)]) && !W.vils.some(o => o.alive && dist(o.x, o.y, x, y) < 12)); if (!sp) return;
  const nv = makeVillage(sp[0], sp[1], { tech: v.tech.slice(), parent: v.id, food: 20, faith: v.faith });
  for (const q of [p, ...fol]) { q.vil = nv.id; q.home = -1; q.act = null; q.path = null; }
  bump(); nv.leader = p.id; p.job = 'lead'; nv.gov = v.gov; v.base[nv.id] = -40; nv.base[v.id] = -40;
  addEvent('succession', `왕위를 잃은 ${이가(p.name)} 따르는 ${fol.length}명을 데리고 ${을를(v.name)} 떠나 ${을를(nv.name)} 세웠다. 형제의 나라가 둘로 갈라졌다.`, { imp: 3, who: [p.id], v: nv.id, x: sp[0], y: sp[1] });
  assignJobs(nv);
}
// ---------- endings: a world can arrive somewhere, and is told so; it may go on after ----------
function endingDay() {
  if (day() % 4 || (W.scenario && !W.scenario.done)) return;
  const got = W.endings || (W.endings = W.ending ? [W.ending.k] : []);   // one world can reach each ending once, one after another
  if (W.ending && !W.ending.shown && W.ending.d > day() - DPY) return;   // let the last one be seen first
  const vs = W.vils.filter(v => v.alive);
  const tops = new Set(vs.map(v => realmTop(v).id));
  if (!got.includes('unity') && vs.length >= 6 && tops.size === 1) return setEnding('unity', `${realmName(realmTop(vs[0]))}${josa(realmName(realmTop(vs[0])), '이', '가')} 온 세상을 하나로 묶었다. 더는 국경이 없다.`);
  if (!got.includes('stars') && (W.sagaDone || []).includes('space') && vs.some(v => eraIdx(v) >= 5) && alive().length >= 900) return setEnding('stars', '하늘 너머를 다녀온 사람들이 별로 가는 배를 띄웠다. 이 세계의 이야기는 이제 별들 사이에서 이어진다.');
  const lastWar = Math.max(0, ...(W.wars || []).map(w => w.d || 0));
  if (!got.includes('peace') && day() > DPY * 120 && day() - lastWar > DPY * 50 && alive().length >= 300) return setEnding('peace', '오십 년 동안 아무도 칼을 들지 않았다. 사람들은 이 시대를 큰 평화라 불렀다.');
}
const ENDING_GOALS = { unity: ['하나가 된 세계', '온 세상의 마을이 한 나라 아래 모이면'], stars: ['별로 떠난 세계', '미래 시대에 하늘 너머를 다녀오고, 사람이 900명을 넘으면'], peace: ['큰 평화의 세계', '세계력 120년이 지나고, 오십 년 동안 전쟁이 없으면'] };
function setEnding(k, text) {
  W.ending = { k, d: day(), text, pop: alive().length, vils: W.vils.filter(v => v.alive).length };
  (W.endings || (W.endings = [])).includes(k) || W.endings.push(k);
  addEvent('ending', text, { imp: 3 });
}

// ---------- scenarios: a world started with a goal, judged when it is met or lost ----------
const SCENARIOS = {
  peace100: { name: '평화의 100년', goal: '100년 동안 전쟁이 한 번도 일어나지 않게 하세요.' },
  faithless: { name: '믿음 없는 하늘', goal: '손길 없이, 150년 안에 산업 시대에 이르게 지켜보세요.' },
  brink: { name: '벼랑 끝의 세계', goal: '긴 가뭄과 역병 속에서, 빈 곳간으로 시작합니다. 30년 뒤에도 60명 넘게 살아 있게 하세요.' },
  growth: { name: '천 명의 세계', goal: '120년 안에 사람이 1,000명을 넘게 하세요.' },
};
function scenarioDay() {
  const S0 = W.scenario; if (!S0 || S0.done || day() % 2) return;
  const d = day() - S0.d0, y = d / DPY, pop = alive().length, top = Math.max(0, ...W.vils.filter(v => v.alive).map(eraIdx));
  const win = (t) => { S0.done = 'win'; setEnding('scen-win', `도전 「${SCENARIOS[S0.k].name}」 성공 — ${t}`); }, lose = (t) => { S0.done = 'lose'; setEnding('scen-lose', `도전 「${SCENARIOS[S0.k].name}」 실패 — ${t}`); };
  if (!pop) return lose('마지막 사람이 숨을 거두었다.');
  if (S0.k === 'peace100') { if ((W.wars || []).length > S0.wars0) return lose(`${Math.floor(y)}년째에 전쟁이 일어났다.`); if (y >= 100) return win('백 년 동안 아무도 칼을 들지 않았다.'); }
  if (S0.k === 'faithless') { if (top >= 3) return win(`${Math.floor(y)}년 만에 하늘의 도움 없이 산업 시대에 이르렀다.`); if (y >= 150) return lose('150년이 지나도록 산업 시대에 이르지 못했다.'); }
  if (S0.k === 'brink') { if (y >= 30) return pop >= 60 ? win(`30년을 버텨 ${pop}명이 살아남았다.`) : lose(`30년 뒤 남은 사람은 ${pop}명뿐이었다.`); }
  if (S0.k === 'growth') { if (pop >= 1000) return win(`${Math.floor(y)}년 만에 천 명을 넘었다.`); if (y >= 120) return lose(`120년이 지났지만 ${pop}명에 그쳤다.`); }
}
function forcePrayer(v, kind) {
  if (W.prayer || !v) return false;
  const pp = members(v).sort((a, b) => b.traits.faithful - a.traits.faithful)[0], k = kind || (W.active.drought ? 'rain' : 'food'), d = day();
  W.prayer = { v: v.id, k, who: pp ? pp.id : -1, d, until: d + DPS * 2 };
  addEvent('prayer', `${v.name} 사람들이 처음으로 하늘을 향해 손을 모았다. "${PRAYERS[k][0]}." ${pp ? `맨 앞에 ${이가(pp.name)} 무릎을 꿇었다.` : ''}`, { imp: 2, who: pp ? [pp.id] : [], v: v.id, x: v.x, y: v.y });
  return true;
}
function graceDay() {
  const faithful = alive().reduce((n, p) => n + (p.traits.faithful > .6 ? 1 : 0), 0);
  const holy = W.blds.reduce((n, b) => n + (b.type === 'shrine' || b.type === 'temple' ? 1 : 0), 0);
  W.grace = Math.min(GRACE_MAX, graceOf() + Math.min(2.5, .4 + faithful / 60 + holy * .05));
  prayerDay();
}
// a town in trouble lifts its hands: drought, sickness, war, hunger, a childless couple
const PRAYERS = {
  rain: ['비를 내려 주소서', ['rain']], heal: ['병을 거두어 주소서', ['heal']], peace: ['싸움을 멈추게 해 주소서', ['calm', 'vpeace']],
  food: ['굶주림을 거두어 주소서', ['rain', 'bounty', 'golden']], child: ['아이를 점지해 주소서', ['bless']],
};
function prayerDay() {
  const d = day(), pr = W.prayer;
  if (pr && d > pr.until) {   // unheard
    const v = W.vils.find(o => o.id === pr.v);
    if (v && v.alive) { for (const p of members(v)) p.traits.faithful = Math.max(0, p.traits.faithful - .06); addEvent('prayer', `${v.name}의 기도에 하늘은 끝내 답하지 않았다. 사람들의 믿음이 흔들렸다.`, { imp: 2, v: v.id, x: v.x, y: v.y }); }
    W.prayer = null; return;
  }
  if (pr || R() > (personaOf() === 'mercy' ? .18 : personaOf() === 'wrath' ? .07 : .12)) return;
  const vs = W.vils.filter(v => v.alive && members(v).length >= 6 && v.faith >= 0);
  const need = [];
  for (const v of vs) {
    const m = members(v);
    if (W.active.drought) need.push([v, 'rain']);
    if (m.filter(p => p.sick > 0).length >= Math.max(3, m.length * .2)) need.push([v, 'heal']);
    if ((W.wars || []).some(w => !w.over && (w.a === v.id || w.b === v.id))) need.push([v, 'peace']);
    if (v.famine || perCap(v) < 1) need.push([v, 'food']);
    const cp = m.find(p => p.partner >= 0 && !p.kids.length && ageOf(p) > 25 && ageOf(p) < 40 && p.traits.faithful > .5);
    if (cp && R() < .3) need.push([v, 'child', cp.id]);
  }
  if (!need.length) return;
  const [v, k, who] = pick(need), pp = who != null ? byId(who) : members(v).sort((a, b) => b.traits.faithful - a.traits.faithful)[0];
  W.prayer = { v: v.id, k, who: pp ? pp.id : -1, d, until: d + DPS * 2 };
  addEvent('prayer', `${v.name} 사람들이 제단 앞에 모여 빌었다. "${PRAYERS[k][0]}." ${pp ? `가장 앞에 ${이가(pp.name)} 엎드려 있었다.` : ''}`, { imp: 2, who: pp ? [pp.id] : [], v: v.id, x: v.x, y: v.y });
}
function answerPrayer(k, target, at) {
  const pr = W.prayer; if (!pr) return;
  const v = W.vils.find(o => o.id === pr.v); if (!v) { W.prayer = null; return; }
  const fits = PRAYERS[pr.k][1].includes(k) && (k !== 'bless' || target === pr.who) && (!at || !['heal'].includes(k) || dist(at[0], at[1], v.x, v.y) < 30);
  if (!fits) return;
  W.prayer = null; W.grace = Math.min(GRACE_MAX, graceOf() + 15); W.answered = (W.answered || 0) + 1;
  for (const p of members(v)) { p.traits.faithful = Math.min(1, p.traits.faithful + .08); if (R() < .3) remember(p, '우리의 기도가 하늘에 닿았다', 2); }
  addEvent('prayer', `${v.name}의 기도가 이루어졌다. 사람들은 하늘을 우러러 감사의 노래를 불렀다.`, { imp: 2, v: v.id, x: v.x, y: v.y });
}
function miracle(k, target, at) {
  const c = graceCosts()[k] || 0; if (graceOf() < c) return false;
  const ok = miracleRaw(k, target, at);
  if (ok !== false) { W.grace = graceOf() - c; answerPrayer(k, target, at); styleAdd(STYLE_OF[k]); if ((k === 'revive' || k === 'bless' || k === 'heal') && target != null && byId(target)) deed(k, [target], { revive: `죽은 ${을를(byId(target).name)} 되살렸다`, bless: `${을를(byId(target).name)} 축복했다`, heal: `${을를(byId(target).name)} 낫게 했다` }[k]); }
  return ok;
}
function miracleRaw(k, target, at) {
  // one gift for the land: fill the marsh if there is one in view, otherwise raise a wood
  if (k === 'land') {
    if (!miracleReady('land') || !miracleCan('land', target, at)) return false;
    const sub = shapeSpots('fill', at).length >= 3 ? 'fill' : 'grove'; W.miracle = W.miracle || {}; delete W.miracle[sub];
    const ok = miracleRaw(sub, target, at); if (ok !== false) W.miracle.land = day(); return ok;
  }
  if (!MIRACLES[k] || !miracleReady(k) || !miracleCan(k, target, at)) return false;
  const d = day(), ev0 = W.eid + 1;
  if (MIRACLE2.has(k)) {
    const res = miracle2(k, target, at); if (res === false) return false;
    W.miracle = W.miracle || {}; W.miracle[k] = d; W.divine = (W.divine || 0) + 1;
    later({ d: d + (k === 'golden' ? DPY + 1 : RI(DPS, DPY)), k: 'price', m: k, ev: ev0, p: target, ...res });
    return true;
  }
  W.miracle = W.miracle || {}; W.miracle[k] = day(); W.divine = (W.divine || 0) + 1;
  const debt = { d: d + (k === 'calm' ? DPY * RI(2, 4) : k === 'bounty' ? DPY : k === 'heal' ? RI(DPS, DPY) : k === 'wanderer' ? RI(3, 10) : RI(DPS / 2, DPS * 2)), k: 'price', m: k, ev: ev0, p: target };
  if (k === 'grove' || k === 'fill') {
    const spots = shapeSpots(k, at), near = W.vils.filter(v => v.alive).sort((a, b) => dist(a.x, a.y, at[0], at[1]) - dist(b.x, b.y, at[0], at[1]))[0];
    for (const i of spots) { if (k === 'grove') { W.wood[i] = RI(2, 4); W.geo = W.geo || []; } else geo(i, T.GRASS); }
    addEvent('miracle', k === 'grove' ? `하룻밤 사이 ${near ? near.name + ' 곁' : '빈 들'}에 나무 ${spots.length}그루가 솟아 작은 숲이 되었다.` : `${near ? near.name + ' 곁의 ' : ''}늪과 물가 ${spots.length}칸이 하룻밤 사이 단단한 땅이 되었다.`, { imp: 2, x: at[0], y: at[1], v: near ? near.id : undefined });
    debt.at = at; debt.v = near ? near.id : -1;
  }
  if (k === 'bless') {
    const p = byId(target); if (!p || !p.alive) return false;
    p.health = 100; p.sick = 0; p.traits.diligent = Math.min(1, p.traits.diligent + .1); for (const kk of Object.keys(p.skill)) p.skill[kk] = Math.min(1, p.skill[kk] + .15);
    W.blessed = W.blessed || {}; W.blessed[p.id] = day();
    emote(p, '✦', 80); life(p, '하늘의 축복을 받음'); remember(p, '온몸에 따스한 빛이 스며드는 꿈을 꾸었다', 3);
    addEvent('miracle', `${p.name}에게 알 수 없는 빛이 내렸다. 그날부터 손대는 일마다 술술 풀렸다.`, { imp: 2, who: [p.id], v: p.vil, x: p.x, y: p.y });
    debt.p = p.id;
  }
  if (k === 'bridge') {
    const best = bridgePlan();
    for (const i of best.line) if (W.tile[i] <= T.WATER) { geo(i, T.SAND); if (W.road) { W.road[i] = 1; W.wear[i] = 60; } }
    best.a.base[best.b.id] = (best.a.base[best.b.id] || 0) + 10; best.b.base[best.a.id] = (best.b.base[best.a.id] || 0) + 10;
    addEvent('miracle', `밤사이 ${과와(best.a.name)} ${best.b.name} 사이 물 위로 모래톱이 솟아 길이 났다. 사람들은 그것을 '하늘다리'라 불렀다.`, { imp: 3, x: best.a.x, y: best.a.y });
    debt.a = best.a.id; debt.b = best.b.id;
  }
  if (k === 'prophecy') {
    const prophet = alive().filter(p => ageOf(p) >= 18).sort((a, b) => b.traits.faithful - a.traits.faithful)[0]; if (!prophet) return false;
    const kk = pick(['drought', 'plague', 'harsh', 'flood', 'eclipse', 'bounty']);
    const words = { drought: '하늘이 마를 것이다', plague: '검은 기침이 온다', harsh: '얼음의 겨울이 온다', flood: '강이 들판을 삼킬 것이다', eclipse: '한낮에 해가 사라질 것이다', bounty: '들판이 넘치도록 거둘 것이다' }[kk];
    const e = addEvent('prophecy', `${이가(prophet.name)} 꿈에서 깨어 외쳤다. "두 해 안에 ${words}."`, { imp: 3, who: [prophet.id], v: prophet.vil, x: prophet.x, y: prophet.y });
    W.prophecies.push({ pid: prophet.id, k: kk, until: day() + DPY * 2, ev: e.id, done: false, words, sky: true });
    prophet.rare = prophet.rare || 'prophet'; life(prophet, `"${words}"라고 예언함`);
    debt.d = day() + DPY * 2 + 1; debt.pr = e.id;
  }
  if (k === 'calm') debt.old = W.vils.flatMap(v => W.vils.filter(o => o !== v && (v.base[o.id] || 0) < -10).map(o => [v.id, o.id, v.base[o.id]]));
  later(debt);
  if (W.divine === 8) { addEvent('price', '사람들이 스스로 애쓰기보다 하늘만 올려다보기 시작했다.', { imp: 2 }); for (const p of alive()) p.traits.diligent = Math.max(0, p.traits.diligent - .05); }
  if (k === 'rain') {
    if (W.active.drought) { W.active.drought = null; }
    for (let i = 0; i < W.farm.length; i++) { const f = W.farm[i]; if (f && f.st === 'sown') f.g = Math.min(99, f.g + 15); }
    W.weather = '비'; addEvent('miracle', '마른 하늘에서 갑자기 단비가 쏟아졌다. 사람들은 하늘을 올려다보며 고개를 숙였다.', { imp: 2 });
    if (!W.active.bounty) { W.active.bounty = { id: W.eid, until: d + DPS }; for (const v of W.vils) if (v.alive) v.stock.food += 10; }
  }
  if (k === 'bounty') { const e = addEvent('miracle', '어디서 온 기운인지, 들판의 열매가 하룻밤 새 주렁주렁 열렸다.', { imp: 2 }); W.active.bounty = { id: e.id, until: d + DPS }; for (let i = 0; i < W.bush.length; i++) if (W.bush[i]) W.berry[i] = 4; }
  if (k === 'wanderer') { W.cool.wanderer = -999; positive(seasonOf(d)); }
  if (k === 'heal') { let n = 0; for (const p of alive()) if (p.sick > 0) { p.sick = 0; p.severe = false; p.health = Math.max(p.health, 50); n++; } if (W.active.plague) W.active.plague = null; addEvent('miracle', n ? `앓던 ${n}명이 같은 날 아침 열이 내린 채 깨어났다. 아무도 그 까닭을 몰랐다.` : '바람이 바뀌었다. 한동안 병이 돌지 않을 것 같았다.', { imp: 2 }); }
  if (k === 'dream') {
    const p = (target != null && byId(target)?.alive) ? byId(target) : pick(alive().filter(q => ageOf(q) >= 14));
    if (!p) return false;
    p.traits.curious = Math.min(1, p.traits.curious + .15); p.energy = 100; remember(p, '빛나는 꿈을 꾸었다. 무언가를 해야 할 것 같다', 3); emote(p, '!', 80);
    if (!p.dream || p.dream.st !== 'on') dreamCheck(p, 'far');
    addEvent('miracle', `${이가(p.name)} 밤새 빛나는 꿈을 꾸었다. 아침이 되자 눈빛이 달라져 있었다.`, { imp: 2, who: [p.id], v: p.vil, x: p.x, y: p.y });
  }
  if (k === 'calm') {
    for (const w of W.wars) if (!w.over) w.over = true;
    for (const v of W.vils) for (const o of W.vils) if (v !== o && (v.base[o.id] || 0) < 0) v.base[o.id] = (v.base[o.id] || 0) * .3;
    addEvent('miracle', '이상하게 고요한 밤이 지나갔다. 다음 날 아침, 오래 미워하던 이들이 서로 먼저 인사를 건넸다.', { imp: 3 });
  }
  return true;
}

// ---------- the hand on one person: send them, set them to work or rest, make them meet someone, change their trade, found a town ----------
// the trades a person can be set to in their town's age (a stone-age healer, but no stone-age researcher)
const ORDER_MIN_ERA = { farm: 1, build: 0, chop: 0, gather: 0, hunt: 0, explore: 0, trade: 1, healer: 0, teacher: 1, smith: 1, merchant: 1, guard: 2, factory: 3, office: 4, engineer: 4, researcher: 4, actor: 1 };
const orderJobs = (p) => { const e = eraIdx(vilOf(p)); return ORDER_JOBS.filter(j => e >= (ORDER_MIN_ERA[j] ?? 0) && !(j === 'gather' && e >= 3) && !(j === 'hunt' && e >= 4)); };
const ORDER_JOBS = ['farm', 'build', 'chop', 'gather', 'hunt', 'explore', 'trade', 'healer', 'teacher', 'smith', 'merchant', 'guard', 'factory', 'office', 'engineer', 'researcher', 'actor'];
function command(pid, kind, a, b) {
  const p = byId(pid); if (!p || !p.alive) return false;
  const v = vilOf(p), say = (t) => { p.say = { t, n: 90, d: 0 }; };
  p.train = null; p.ride = null;
  if (kind === 'go') {
    const sp = nearestTile(a, b, 4, (x, y) => passable(x, y)); if (!sp) return false;
    if (!setAct(p, 'idle', sp[0], sp[1], RI(30, 50), { order: 1 })) return false;
    say('어디선가 부르는 소리가…'); emote(p, '?', 40); life(p, '알 수 없는 이끌림에 길을 떠남'); return true;
  }
  if (kind === 'work') { p.act = null; p.path = null; if (v && goWork(p, v)) { say('일하러 가자!'); return true; } return false; }
  if (kind === 'rest') {
    const h = p.home >= 0 && bldById(p.home); p.energy = Math.min(p.energy, 30);
    if (!setAct(p, 'sleep', h ? h.x : p.x, h ? h.y : p.y, 0)) return false; say('좀 쉬어야겠어'); return true;
  }
  if (kind === 'meet') {
    let q = a != null ? byId(a) : null;
    if (!q || !q.alive || q === p) q = alive().filter(x => x !== p && x.vil === p.vil).sort((x, y) => aff(p, y) - aff(p, x))[0];
    if (!q) return false;
    if (!setAct(p, 'social', q.x, q.y, 10, { with: q.id })) return false;
    addAff(p, q, 8); addAff(q, p, 8); say(`${q.name}에게 가 봐야겠어`); return true;
  }
  if (kind === 'job') {
    if (!orderJobs(p).includes(a) || ageOf(p) < 14) return false;
    p.job = a; p.jobLock = day() + DPY * 6; life(p, `${로(jobName(p))} 일하기로 마음먹음`); say(`이제 ${jobName(p)}${josa(jobName(p), '이', '가')} 될 거야`); return true;
  }
  if (kind === 'found') {
    if (ageOf(p) < 16 || !v) return false;
    const sp = nearestTile(a, b, 5, (x, y) => passable(x, y) && grassy(W.tile[idx(x, y)]) && W.bld[idx(x, y)] < 0);
    if (!sp || W.vils.some(o => o.alive && dist(o.x, o.y, sp[0], sp[1]) < 8)) return false;
    const nv = makeVillage(sp[0], sp[1], { tech: v.tech.slice(), parent: v.id, food: 20, wood: 15, faith: v.faith });
    const fam = [p]; const q = p.partner >= 0 && byId(p.partner); if (q && q.alive && q.vil === v.id) fam.push(q);
    for (const k of p.kids) { const c = byId(k); if (c && c.alive && c.vil === v.id && ageOf(c) < 16) fam.push(c); }
    for (const x of fam) { x.vil = nv.id; x.home = -1; x.act = null; x.path = null; x.jobLock = 0; }
    bump(); if (v.leader === p.id) v.leader = -1; nv.leader = p.id; p.job = 'lead';
    for (const x of fam) life(x, x === p ? `하늘의 계시를 받고 ${을를(nv.name)} 세움` : `${을를(p.name)} 따라 ${로(nv.name)} 떠남`);
    addEvent('found', `${이가(p.name)} 하늘의 계시를 받았다며 ${fam.length > 1 ? '가족을 데리고 ' : ''}${을를(v.name)} 떠나 새 마을 ${을를(nv.name)} 세웠다.`, { imp: 3, who: fam.map(x => x.id), v: nv.id, x: sp[0], y: sp[1] });
    assignJobs(nv); return true;
  }
  return false;
}

// ---------- the hand on a whole town: a feast, a muster, a day of rest, a working day, peace with its enemies, all to one spot ----------
function villageCommand(vid, kind, x, y) {
  const v = W.vils.find(o => o.id === vid && o.alive); if (!v) return false;
  const m = members(v).filter(p => ageOf(p) >= 6), d = day();
  W.vcmd = W.vcmd || {}; if (W.vcmd[v.id + kind] != null && d - W.vcmd[v.id + kind] < 3) return false;   // a town will not jump at every word
  let n = 0;
  if (kind === 'fest') {
    const f = startFest(v, seasonOf(d) === 2 ? 'harvest' : 'spring', v.x, v.y + 1, 16, 22); if (!f) return false;
    addEvent('fest', `하늘의 뜻이라며 ${v.name}에 잔치가 열렸다. 사람들은 일손을 놓고 광장으로 모였다.`, { imp: 2, v: v.id, x: v.x, y: v.y });
  } else if (kind === 'go') {
    const sp = nearestTile(x, y, 5, (a, b) => passable(a, b)); if (!sp) return false;
    for (const p of m) if (ageOf(p) >= 14 && setAct(p, 'idle', sp[0] + RI(-2, 2), sp[1] + RI(-2, 2), RI(20, 40), { order: 1, told: 1 })) n++;
    if (!n) return false;
    addEvent('life', `${v.name} 사람 ${n}명이 무언가에 이끌려 ${placeName(sp[0], sp[1])}(으)로 줄지어 걸어갔다.`.replace(/\(으\)로/, josa(placeName(sp[0], sp[1]), '으로', '로')), { imp: 2, v: v.id, x: sp[0], y: sp[1] });
  } else if (kind === 'work') {
    for (const p of m) if (ageOf(p) >= 14 && ageOf(p) < 62) { p.act = null; p.path = null; if (goWork(p, v)) n++; }
    for (const p of m) p.traits.diligent = Math.min(1, p.traits.diligent + .01);
    addEvent('life', `${v.name}의 온 마을이 새벽부터 일터로 나섰다.`, { imp: 1, v: v.id });
  } else if (kind === 'rest') {
    for (const p of m) { p.act = null; p.path = null; p.energy = Math.min(100, p.energy + 30); if (actLeisure(p, v, false)) n++; p.social = Math.min(100, (p.social || 0) + 15); }
    addEvent('life', `${v.name}에 쉬는 날이 내려졌다. 사람들은 장터와 공원으로 흩어졌다.`, { imp: 1, v: v.id });
  } else if (kind === 'peace') {
    const ws = W.wars.filter(w => !w.over && (w.a === v.id || w.b === v.id)); if (!ws.length) return false;
    W.truces = (W.truces || []).filter(t => t.until > d);
    for (const w of ws) { w.over = true; W.truces.push({ a: w.a, b: w.b, until: d + DPY * 8 }); }
    answerPrayer('vpeace', null, null);
    addEvent('miracle', `하늘이 ${v.name}의 싸움을 멈추게 했다. 양쪽 병사들이 동시에 창을 내려놓았다.`, { imp: 3, v: v.id, x: v.x, y: v.y });
  } else return false;
  W.vcmd[v.id + kind] = d; return true;
}

// ---------- cities: a big village swallows its small neighbours peacefully and becomes a city ----------
function urbanDay(v, m) {
  if (!v.alive) return;
  if (!v.city && m.length >= 60 && eraIdx(v) >= 3) {
    v.city = true;
    addEvent('city', `${이가(v.name)} 도시가 되었다. 골목마다 낯선 얼굴이 오가고, 밤에도 불빛이 꺼지지 않는다.`, { imp: 3, v: v.id, x: v.x, y: v.y });
    for (const p of m) if (R() < .2) remember(p, `${v.name}이 도시가 되던 해를 기억한다`, 2);
  }
  if (eraIdx(v) < 2 || m.length < 15 || R() > .05) return;
  const war = (a, b) => W.wars.some(w => !w.over && ((w.a === a.id && w.b === b.id) || (w.a === b.id && w.b === a.id)));
  const o = W.vils.find(o => o !== v && o.alive && dist(o.x, o.y, v.x, v.y) <= 11 && members(o).length <= m.length * .8 && (relation(v, o) >= 0 || o.lord === v.id) && !war(v, o) && v.lord !== o.id);
  if (o) mergeInto(v, o);
}
function mergeInto(big, small) {
  const sm = members(small).slice();
  for (const p of sm) { p.vil = big.id; bump(); life(p, `${이가(small.name)} ${big.name}에 합쳐져 한 고을이 됨`); }
  for (const b of W.blds) if (b.vil === small.id) b.vil = big.id;
  for (let i = 0; i < W.farm.length; i++) if (W.farm[i] && W.farm[i].vil === small.id) W.farm[i].vil = big.id;
  for (const k of Object.keys(small.stock)) big.stock[k] = (big.stock[k] || 0) + small.stock[k];
  for (const t of small.tech) if (!big.tech.includes(t)) big.tech.push(t);
  for (const q of small.queue || []) big.queue.push(q);
  for (const r of W.rails) { if (r.a === small.id) r.a = big.id; if (r.b === small.id) r.b = big.id; }
  for (const r of W.routes) { if (r.a === small.id) r.a = big.id; if (r.b === small.id) r.b = big.id; }
  W.rails = W.rails.filter(r => r.a !== r.b); W.routes = W.routes.filter(r => r.a !== r.b);
  W.pacts = W.pacts.filter(x => x.a !== small.id && x.b !== small.id);
  for (const w of W.wars) if (w.a === small.id || w.b === small.id) w.over = true;
  for (const o of W.vils) if (o.lord === small.id) o.lord = big.id;
  small.alive = false; small.merged = big.id; small.queue = []; small.leader = -1; small.stock = { food: 0, wood: 0, stone: 0 };
  big.districts = (big.districts || []).concat(small.name);
  addEvent('merge', `${과와(small.name)} ${이가(big.name)} 하나로 합쳐졌다. 이제 ${은는(small.name)} ${big.name}의 한 동네 이름으로 남는다.`.replace('은(는)', josa(small.name, '은', '는')), { imp: 3, who: sm.slice(0, 2).map(p => p.id), v: big.id, x: small.x, y: small.y });
}
// people gone for sixty years leave the save unless someone still tells their story
function pruneDead() {
  const gone = day() - DPY * 40; if (gone <= 0) return;
  const keep = new Set();
  for (const e of W.events) if (e.who) for (const id of e.who) keep.add(id);
  for (const x of W.prophecies) keep.add(x.pid);
  for (const c of W.clans || []) keep.add(c.founder);
  for (const p of alive()) { for (const id of p.parents) keep.add(id); if (p.lastPartner >= 0) keep.add(p.lastPartner); }
  const before = W.people.length;
  W.people = W.people.filter(p => p.alive || p.died >= gone || keep.has(p.id) || p.nick || p.rare);
  if (W.people.length !== before) { idN = -1; bump(); }
  // the living keep only fresh rumours of open land (taken sites are old news)
  const open = new Set(W.sites.filter(x => !x.taken).map(x => x.id));
  for (const p of W.people) if (p.alive && p.news.length) p.news = p.news.filter(id => open.has(id)).slice(-6);
  // the dead keep what their window shows (life, story, last diary pages, closest ties); the rest of their mind can go
  for (const p of W.people) if (!p.alive && !p.slim && day() - p.died > DPY) {
    p.mem = []; p.news = []; p.thoughts = []; p.heard = []; p.act = null; p.path = null;
    if (p.diary && p.diary.length > 4) p.diary = p.diary.slice(-4);
    p.rel = Object.fromEntries(Object.entries(p.rel).sort((a, b) => b[1] - a[1]).slice(0, 4));
    p.slim = 1;
  }
}

// ---------- the cycle: a world that reached the far future can fall, and climb again from its ruins ----------
const KEEP_TECH = ['fire', 'tools', 'wood', 'farming', 'storage', 'medicine', 'metal'];
const FALLS = [
  ['긴 겨울', '하늘이 잿빛으로 덮이고 여름이 오지 않았다'],
  ['멈춘 기계', '생각하는 기계들이 한꺼번에 멈추자, 밭 가는 법도 불 피우는 법도 기억하는 이가 드물었다'],
  ['대역병', '바다 건너온 병이 도시와 도시를 잇는 철길을 따라 번졌다'],
  ['마지막 다툼', '마을과 마을이 마지막 남은 것을 두고 싸우다 모두 잃었다'],
];
const OMENS = [
  ['여름인데도 아침마다 서리가 내렸다.', '해가 흐릿해지고 낮이 짧아졌다는 이야기가 돌았다.', '노인들이 이런 추위는 처음이라고 했다.'],
  ['탑의 불빛이 밤새 몇 번이나 꺼졌다 켜졌다.', '말하는 기계가 엉뚱한 대답을 하기 시작했다.', '아무도 고치는 법을 모르는 기계가 늘어 갔다.'],
  ['먼 도시에서 낯선 기침이 돈다는 소문이 철길을 타고 왔다.', '역에서 쓰러진 나그네가 열에 들떠 있었다.', '약사들이 처음 보는 병이라고 고개를 저었다.'],
  ['마을과 마을 사이 곡식 값이 하루가 다르게 뛰었다.', '창고 앞에서 고성이 오가는 날이 잦아졌다.', '지도자들이 서로를 믿지 않는다는 말이 돌았다.'],
];
// a village down to a handful of old people for years is not a village: they move in with kin or the nearest town

// ---------- how a town is ruled, and what its ruler is called ----------
// chief: the strongest or oldest hand; elders: a council; priest: rule by the faith; lord: a noble house;
// king: the crown of the greatest town; elect: chosen by vote; junta: soldiers after a coup; corp: run like a company
const GOV_NAME = { chief: '족장의 다스림', elders: '원로회', priest: '신정', lord: '영주의 다스림', king: '왕정', elect: '선출 의회', junta: '군정', corp: '기업 자치' };
const TITLES = {
  chief: ['족장', '촌장', '촌장', '이장', '이장', '구역 대표'],
  elders: ['큰어른', '원로회 수장', '원로회 의장', '마을 의회 의장', '의회 의장', '평의회 의장'],
  priest: ['제사장', '대제사장', '사제왕', '교주', '교단 지도자', '대사제'],
  lord: ['족장', '귀족 수장', '영주', '지주', '지주', '지주'],
  king: ['족장', '왕', '국왕', '국왕', '국왕', '군주'],
  elect: ['족장', '집정관', '시장', '시장', '시장', '행정관'],
  junta: ['우두머리', '장군', '무신 집정', '군정 사령관', '군정 사령관', '보안 총감'],
  corp: ['족장', '족장', '조합장', '회장', '최고경영자', '총괄 관리자'],
};
function govFor(v) {
  const e = eraIdx(v), n = members(v).length, L = v.leader >= 0 ? byId(v.leader) : null, d = day();
  if (v.coup != null && d - v.coup < DPY * 12 && e >= 2 && n >= 20) return 'junta';   // soldiers rule only where there is an army to speak of
  if (L && L.nick === '예언자') return 'priest';
  if (v.elect && e >= 2) return 'elect';
  const big = W.vils.filter(o => o.alive).sort((a, b) => members(b).length - members(a).length)[0];
  if (e >= 1 && e <= 4 && big === v && n >= 50) return 'king';
  if (e === 2 && n >= 24) return 'lord';
  if (e === 1 && n >= 30 && (v.id * 7919) % 10 >= 7) return 'priest';
  const h = (v.id * 7919) % 10;   // each town's own temper, so neighbours of one age are not ruled alike
  if (e >= 4 && n >= 30 && h >= 8) return 'corp';
  if (e >= 4 && n >= 12 && h <= 4) { v.elect = true; return 'elect'; }   // the modern town mostly votes
  if (e === 3 && n >= 30 && h <= 3) { v.elect = true; return 'elect'; }
  if (e === 3 && n >= 30 && h >= 8) return 'lord';
  if (v.id % 4 === 0 || (L && ageOf(L) >= 60)) return 'elders';
  return 'chief';
}
// any of the titles, for spotting a rise to power in a life story
const LEADER_RE = new RegExp('지도자|선거에서 뽑힘|(' + [...new Set(Object.values(TITLES).flat())].join('|') + ')(이|가) 됨');
const leaderTitle = (v) => { if (!v) return '지도자'; const g = v.gov || 'chief'; return (TITLES[g] || TITLES.chief)[eraIdx(v)] || '지도자'; };
const leaderTitleOf = (p) => { const v = vilOf(p); return v && v.leader === p.id ? leaderTitle(v) : null; };
// once a year: the way a town is ruled shifts with its size, its age, its faith and its coups
// ---------- how a town is run: taxes and what its rulers put first; the mood of the street; elections with candidates and promises ----------
const FOCUS_NAME = { none: '특별한 방침 없음', school: '배움', safety: '치안', jobs: '일자리', welfare: '복지', war: '군비', faith: '신앙', order: '질서' };
const PLEDGE = { school: '학교를 늘리겠다', safety: '밤길을 안전하게 하겠다', jobs: '일자리를 만들겠다', welfare: '가난한 이웃을 돌보겠다', tax: '세금을 낮추겠다' };
const TAX_NAME = ['가벼운 세금', '보통 세금', '무거운 세금'];
// a form of rule brings its own habits
const GOV_POLICY = { chief: [0, 'none'], elders: [1, 'welfare'], priest: [1, 'faith'], lord: [2, 'order'], king: [2, 'war'], elect: [1, 'jobs'], junta: [1, 'war'], corp: [1, 'jobs'] };
function policyOf(v) { if (!v.policy) { const g = GOV_POLICY[v.gov || 'chief'] || GOV_POLICY.chief; v.policy = { tax: g[0], focus: g[1] }; } return v.policy; }
// what the town's focus adds to what it builds
const FOCUS_INST = { school: ['school', 'library'], safety: ['guard'], war: ['barracks'], faith: [], jobs: ['mart', 'bank'], welfare: ['clinic', 'park'], order: ['guard', 'hall'] };
function societyYear() {
  const d = day();
  for (const v of W.vils) {
    if (!v.alive) continue;
    const m = members(v), adults = m.filter(p => ageOf(p) >= 16); if (adults.length < 4) continue;
    const pol = policyOf(v), e = eraIdx(v);
    // taxes: a share of every purse goes to the common store
    if (pol.tax > 0 && e >= 1) { let got = 0; for (const p of adults) { const t = (p.coin || 0) * pol.tax * .08; p.coin = (p.coin || 0) - t; got += t; } v.stock.food += got * .5; v.taxed = Math.round(got); }
    if (pol.focus === 'welfare') for (const p of adults) if (classOf(p) === 'poor') { p.coin = (p.coin || 0) + 6; p.hunger = Math.max(p.hunger, 60); }
    if (pol.focus === 'faith') for (const p of m) p.traits.faithful = Math.min(1, p.traits.faithful + .015);
    // the mood of the street
    const poor = adults.filter(p => classOf(p) === 'poor').length / adults.length;
    const atWar = (W.wars || []).some(w => !w.over && (w.a === v.id || w.b === v.id));
    const target = clamp(pol.tax * 17 + (v.famine ? 30 : 0) + poor * 45 + (v.gov === 'junta' ? 20 : 0) + (atWar ? 15 : 0) + (v.lord >= 0 ? 12 : 0)
      - (pol.focus === 'welfare' ? 15 : 0) - Math.min(15, (v.festN || 0) * 2) - (v.gov === 'elect' ? 8 : 0) - (perCap(v) > 6 ? 8 : 0), 0, 100);
    const before = v.unrest || 0; v.unrest = Math.round(before * .6 + target * .4);
    if (before < 45 && v.unrest >= 45) addEvent('unrest', `${v.name} 거리에서 불만의 목소리가 커졌다. ${pol.tax >= 2 ? '무거운 세금에' : v.famine ? '굶주림에' : poor > .35 ? '가난에' : '다스림에'} 지친 사람들이 모여 수군거렸다.`, { imp: 2, v: v.id, x: v.x, y: v.y });
    if (v.unrest >= 70 && !(v.coup && d - v.coup < DPY * 4)) revolt(v);
    // elections fall due every four years
    if (v.gov === 'elect' && v.elected == null) v.elected = d - RI(0, DPY * 4);   // terms fall in different years
    if (v.gov === 'elect' && !v.campaign && d - v.elected >= DPY * 4 && adults.length >= 8) startCampaign(v);
    // nobles: the ruling house of a lord or a king
    if ((v.gov === 'lord' || v.gov === 'king') && v.leader >= 0) { const L = byId(v.leader); if (L && !L.noble) { for (const p of [L, ...L.kids.map(byId).filter(Boolean), L.partner >= 0 ? byId(L.partner) : null].filter(Boolean)) if (!p.noble) { p.noble = true; if (p.alive) life(p, '귀족 집안이 됨'); } } }
    // small towns may come under a great one of their own accord
    if (v.lord < 0 && v.gov !== 'king') { const k = W.vils.find(o => o.alive && o.gov === 'king' && o !== v && dist(o.x, o.y, v.x, v.y) <= 40 && relation(v, o) >= 35 && members(o).length >= members(v).length * 2.5); if (k && R() < .08) { v.lord = k.id; addEvent('realm', `${이가(v.name)} 스스로 ${realmName(k)}의 일부가 되기를 청했다. 해마다 곡식을 바치는 대신 그 보호를 받기로 했다.`, { imp: 3, v: v.id, x: v.x, y: v.y }); } }
  }
  // a realm is named the first time a crown holds two or more towns
  W.realmSeen = W.realmSeen || [];
  for (const v of W.vils) { if (!v.alive || v.lord >= 0) continue; const vs = W.vils.filter(o => o.alive && realmTop(o) === v && o !== v); if (vs.length >= 2 && !W.realmSeen.includes(v.id)) { W.realmSeen.push(v.id); addEvent('realm', `${v.name}을 중심으로 ${vs.length + 1}개 마을이 하나로 묶였다. 사람들은 그것을 ${realmName(v)}이라 불렀다.`.replace(`${v.name}을`, 을를(v.name)).replace(`${realmName(v)}이라`, realmName(v) + josa(realmName(v), '이라', '라')), { imp: 3, v: v.id, x: v.x, y: v.y }); } }
}
function realmTop(v) { let t = v, n = 0; while (t && t.lord >= 0 && n++ < 6) { const u = W.vils.find(o => o.id === t.lord && o.alive); if (!u) break; t = u; } return t; }
function realmName(top) {
  const n = W.vils.filter(o => o.alive && o !== top && realmTop(o) === top).length, e = eraIdx(top);
  const kind = top.gov === 'elect' ? (n >= 3 ? '연방' : '연합') : top.gov === 'priest' ? '신성국' : top.gov === 'junta' ? '군정국' : n >= 4 ? '제국' : e >= 4 ? '공화국' : '왕국';
  return `${top.name} ${kind}`;
}
function revolt(v) {
  const m = members(v), L = v.leader >= 0 ? byId(v.leader) : null, d = day(); v.coup = d;
  if (v.gov === 'elect') { v.elected = 0; addEvent('unrest', `${v.name}에서 큰 시위가 일어났다. 사람들은 광장을 메우고 새 선거를 외쳤다.`, { imp: 3, v: v.id, x: v.x, y: v.y }); v.unrest = 40; return; }
  const c = m.filter(p => p !== L && ageOf(p) >= 22 && ageOf(p) < 60).sort((a, b) => (b.traits.ambitious + b.traits.brave + (classOf(b) === 'poor' ? .3 : 0)) - (a.traits.ambitious + a.traits.brave + (classOf(a) === 'poor' ? .3 : 0)))[0];
  if (L) { L.job = 'gather'; life(L, '들고일어난 백성에게 쫓겨남'); }
  if (c) { v.leader = c.id; c.job = 'lead'; life(c, '봉기를 이끌어 마을을 손에 넣음'); }
  const old = v.gov || 'chief'; v.gov = eraIdx(v) >= 3 ? 'elect' : 'elders'; if (v.gov === 'elect') { v.elect = true; v.elected = d; } v.govSet = true; v.policy = null; policyOf(v); v.unrest = 25;
  for (const p of m) if (p.noble && p !== c) { p.noble = false; }
  addEvent('revolt', `${v.name} 백성이 들고일어났다. ${L ? `${이가(L.name)} 쫓겨나고 ` : ''}${GOV_NAME[old]}${josa(GOV_NAME[old], '이', '가')} 무너졌다.${c ? ` 봉기를 이끈 ${이가(c.name)} 새 ${leaderTitle(v)}${josa(leaderTitle(v), '이', '가')} 되었다.` : ''}`, { imp: 3, who: [c, L].filter(Boolean).map(p => p.id), v: v.id, x: v.x, y: v.y });
}
function startCampaign(v) {
  const m = members(v).filter(p => ageOf(p) >= 25 && ageOf(p) < 72), L = v.leader >= 0 ? byId(v.leader) : null;
  const c = m.filter(p => p !== L).sort((a, b) => (b.traits.ambitious + b.traits.social) - (a.traits.ambitious + a.traits.social)).slice(0, R() < .4 ? 2 : 1);
  const cands = [...(L && L.alive && L.vil === v.id && ageOf(L) < 75 ? [L] : []), ...c].slice(0, 3); if (cands.length < 2) { v.elected = day(); return; }
  const pledgeOf = (p) => p.traits.kind > .65 ? 'welfare' : p.traits.ambitious > .7 ? 'jobs' : p.traits.brave > .65 ? 'safety' : p.traits.curious > .6 ? 'school' : 'tax';
  v.campaign = { d: day(), until: day() + DPS, c: cands.map(p => ({ id: p.id, pledge: pledgeOf(p) })) };
  addEvent('vote', `${v.name}에 선거철이 왔다. 후보는 ${v.campaign.c.map(x => { const p = byId(x.id); return `${p.name}(“${PLEDGE[x.pledge]}”)`; }).join(', ')}.`, { imp: 2, who: cands.map(p => p.id), v: v.id, x: v.x, y: v.y });
  for (const p of cands) life(p, `${v.name} 선거에 나섬`);
}
function electionDay(v) {
  const cp = v.campaign; if (!cp || day() < cp.until) return;
  v.campaign = null; v.elected = day();
  const cands = cp.c.map(x => ({ ...x, p: byId(x.id) })).filter(x => x.p && x.p.alive && x.p.vil === v.id); if (!cands.length) return;
  const votes = new Map(cands.map(x => [x.id, 0]));
  for (const q of members(v)) {
    if (ageOf(q) < 18) continue; const cls = classOf(q), parent = q.kids.some(k => { const c = byId(k); return c && c.alive && ageOf(c) < 14; });
    let best = null, bs = -1e9;
    for (const x of cands) {
      const appeal = (x.pledge === 'welfare' && cls === 'poor' ? 25 : 0) + (x.pledge === 'tax' && cls !== 'poor' ? 18 : 0) + (x.pledge === 'school' && parent ? 20 : 0) + (x.pledge === 'jobs' && (q.job === 'gather' || q.laid) ? 22 : 0) + (x.pledge === 'safety' && v.unrest > 40 ? 15 : 0);
      const sc = (q === x.p ? 999 : aff(q, x.p)) + appeal + R() * 20; if (sc > bs) { bs = sc; best = x; }
    }
    votes.set(best.id, votes.get(best.id) + 1);
  }
  const ranked = cands.slice().sort((a, b) => votes.get(b.id) - votes.get(a.id)), win = ranked[0], old = v.leader >= 0 ? byId(v.leader) : null;
  if (old && old !== win.p) old.job = 'gather';
  v.leader = win.p.id; win.p.job = 'lead';
  const pol = policyOf(v); if (win.pledge === 'tax') pol.tax = Math.max(0, pol.tax - 1); else pol.focus = win.pledge;
  for (const x of ranked.slice(1)) { addAff(x.p, win.p, -15); remember(x.p, `${v.name} 선거에서 ${win.p.name}에게 졌다`, 2, win.p.id); life(x.p, '선거에서 낙선함'); }
  win.p.wins = (win.p.wins || 0) + 1; if (win.p.wins >= 3) nickFor(win.p, 'elect3');
  life(win.p, old === win.p ? '선거에서 다시 뽑힘' : `${v.name}의 ${이가(leaderTitle(v))} 됨 (선거)`); emote(win.p, '!', 60);
  addEvent('vote', `${v.name} 선거 결과 — ${ranked.map(x => `${x.p.name} ${votes.get(x.id)}표`).join(', ')}. ${이가(win.p.name)} ${old === win.p ? '다시 ' : ''}${로(leaderTitle(v))} 뽑혔다.`, { imp: 2, who: ranked.map(x => x.id), v: v.id, x: v.x, y: v.y });
}
// envoys: a pact is carried by someone on foot, and their arrival is noted
function sendEnvoy(a, b, why) {
  const p = members(a).filter(q => ageOf(q) >= 20 && ageOf(q) < 60 && q.id !== a.leader).sort((x, y) => y.traits.social - x.traits.social)[0]; if (!p) return;
  if (setAct(p, 'envoy', b.x + RI(-1, 1), b.y + 1, 12, { to: b.id, why })) { emote(p, '!', 30); life(p, `${a.name}의 사절로 ${로(b.name)} 떠남`); }
}
function govDay() {
  for (const v of W.vils) {
    if (!v.alive) continue;
    const was = v.gov || 'chief', now = govFor(v);
    if (now === was) { v.govNext = null; continue; }
    if (v.govSet && v.govNext !== now) { v.govNext = now; continue; }   // a change must hold two years running before it sticks
    v.govNext = null;
    const t0 = (TITLES[was] || TITLES.chief)[eraIdx(v)], oldGov = was; v.gov = now; v.policy = null; const t1 = leaderTitle(v); if (now === 'elect' && !v.elected) v.elected = day();
    if (t0 === t1 || !v.govSet) { v.govSet = true; continue; }
    const L = v.leader >= 0 ? byId(v.leader) : null, big = now === 'king' || now === 'elect' || now === 'junta';
    const why = { king: `가장 큰 고을이 된 ${v.name}에 왕관이 생겼다.`, elect: `${v.name} 사람들이 이제 표로 ${을를(t1)} 뽑기로 했다.`, junta: `군대가 ${v.name}의 다스림을 쥐었다.`, priest: `${은는(v.name)} 이제 신의 뜻으로 다스려진다.`, lord: `${은는(v.name)} 이제 영주가 다스리는 고을이 되었다.`, elders: `${v.name}의 일은 이제 원로들이 함께 정한다.`, corp: `${v.name}의 살림은 이제 회사처럼 굴러간다.`, chief: `${v.name}의 다스림이 다시 소박해졌다.` }[now];
    const why2 = was === 'king' ? `더 큰 고을에 밀려 ${은는(v.name)} 왕관을 내려놓았다.` : was === 'junta' ? `${v.name}의 군정이 끝났다.` : why;
    addEvent('gov', `${why2}${L ? ` ${L.name}의 호칭은 ${t0}에서 ${로(t1)} 바뀌었다.` : ''}`, { imp: big ? 2 : 1, who: L ? [L.id] : [], v: v.id, x: v.x, y: v.y });
    if (L) life(L, `${v.name}의 ${이가(t1)} 됨`);
    void oldGov;
  }
}
// houses nobody lives in grow shabby, and after long enough are taken down
// people build their own bridges once they know stonework: a short crossing between two towns the water keeps apart
function bridgeYear() {
  if (R() > .25) return;
  const best = bridgePlan(); if (!best || best.line.length > 6) return;
  if (eraIdx(best.a) < 2 && eraIdx(best.b) < 2) return;
  for (const i of best.line) if (W.tile[i] <= T.WATER) { geo(i, T.SAND); if (W.road) { W.road[i] = 1; W.wear[i] = 80; } }
  best.a.base[best.b.id] = (best.a.base[best.b.id] || 0) + 8; best.b.base[best.a.id] = (best.b.base[best.a.id] || 0) + 8;
  const e = addEvent('build', `${과와(best.a.name)} ${best.b.name} 사람들이 함께 돌을 날라 물 위에 다리를 놓았다. 이제 걸어서 오갈 수 있다.`, { imp: 2, v: best.a.id, x: best.a.x, y: best.a.y });
  const mid = best.line[best.line.length >> 1]; namePlace(mid % MAP_W, (mid / MAP_W) | 0, 'find', {}, e);
}
function shabbyYear() {
  const lived = new Set(); for (const p of W.people) if (p.alive && p.home >= 0) lived.add(p.home);
  for (const b of W.blds.slice()) { if (b.type !== 'house' && b.type !== 'hut') continue;
    if (lived.has(b.id)) { b.empty = 0; continue; } b.empty = (b.empty || 0) + 1;
    if (b.empty >= 8 && R() < .3) { W.blds = W.blds.filter(x => x !== b); W.bld[idx(b.x, b.y)] = -1; ephemeral.dirty.push(idx(b.x, b.y)); } }
}
function emptyingDay() {
  for (const v of W.vils) {
    if (!v.alive) continue;
    const m = members(v); if (m.length > 3) { v.fewSince = null; continue; }
    const young = m.some(p => ageOf(p) < 40);
    if (v.fewSince == null) { v.fewSince = day(); continue; }
    if (day() - v.fewSince < DPY * (young ? 8 : 3)) continue;
    const to = W.vils.filter(o => o.alive && o !== v && members(o).length >= 6).sort((a, b) => {
      const kin = (o) => m.filter(p => members(o).some(q => p.parents.includes(q.id) || q.parents.includes(p.id) || p.kids.includes(q.id))).length;
      return kin(b) - kin(a) || dist(a.x, a.y, v.x, v.y) - dist(b.x, b.y, v.x, v.y);
    })[0];
    if (!to) continue;
    for (const p of m) { p.vil = to.id; p.home = -1; p.act = null; p.path = null; life(p, `${v.name}을 떠나 ${to.name}에 몸을 의탁함`.replace(`${v.name}을`, 을를(v.name))); }
    bump();
    addEvent('fall', `${m.length ? `${v.name}에 마지막까지 남았던 ${m.map(p => p.name).join('·')}${josa(m[m.length - 1].name, '이', '가')} ${to.name}${josa(to.name, '으로', '로')} 옮겨 갔다. ` : ''}${v.name}은 이제 옛터로만 남는다.`.replace(`${v.name}은 이제`, `${은는(v.name)} 이제`), { imp: 2, v: to.id, x: v.x, y: v.y });
    fallVillage(v, '사람이 떠나서');
  }
}
function cycleCheck(y) {
  const live = W.vils.filter(v => v.alive); if (!live.length) return;
  const top = Math.max(...live.map(eraIdx));
  if (top >= 5) { if (W.futureSince == null) W.futureSince = y; } else if (top < 4) { W.futureSince = null; W.fallCause = null; }
  if (W.futureSince == null || (W.lastFall != null && y - W.lastFall < 80)) return;
  // the fall casts its shadow first: the same trouble shows itself in small ways for some years
  if (y - W.futureSince >= 12) {
    if (W.fallCause == null) W.fallCause = RI(0, FALLS.length - 1);
    if (R() < .35) {
      const v = pick(live), om = OMENS[W.fallCause];
      W.omenN = (W.omenN || 0) + 1; addEvent('omen', `${v.name}: ${om[W.omenN % om.length]}`, { imp: 2, v: v.id, x: v.x, y: v.y });
    }
  }
  if (y - W.futureSince < 20) return;
  const strain = (W.smog || 0) / 100 + W.wars.filter(w => !w.over).length * .05 + alive().length / 1400;
  if (R() > .015 + strain * .03 + (y - W.futureSince - 20) * .0015) return;
  collapse(y);
}
function collapse(y) {
  const [name, text] = W.fallCause != null ? FALLS[W.fallCause] : pick(FALLS), peak = alive().length; W.fallCause = null;
  const e = addEvent('collapse', `${name} — ${text}. 세계력 ${y}년, 문명이 무너졌다.`, { imp: 3 });
  W.cycle = (W.cycle || 0) + 1; W.cycles = (W.cycles || []).concat({ y, name, peak, n: W.cycle }); W.lastFall = y; W.futureSince = null;
  for (const t in W.techYear || {}) if (!KEEP_TECH.includes(t)) delete W.techYear[t];   // each age must be found again, step by step
  for (const p of alive()) if (R() < (ageOf(p) > 60 || ageOf(p) < 5 ? .6 : .42)) die(p, name, { cause: e.id });
  for (const v of W.vils) {
    if (!v.alive) continue;
    const before = v.tech.slice();
    v.lost = [...new Set([...(v.lost || []), ...before.filter(t => !KEEP_TECH.includes(t))])];
    v.tech = before.filter(t => KEEP_TECH.includes(t) || (t === 'writing' && R() < .3));
    // the great buildings of the old world stand empty; their sites remember what was known there
    const big = W.blds.filter(b => b.vil === v.id && (b.type === 'station' || b.type === 'factory' || b.type === 'tower2' || b.type === 'spire'));
    for (const b of big) { b.type = 'ruin'; ephemeral.dirty.push(idx(b.x, b.y)); }
    if (big.length || v.city) W.ruins.push({ id: W.ruins.length + 1, vil: -1 - v.id, from: v.id, name: `${v.name}${v.city ? ' 도시' : ''}`, x: big[0] ? big[0].x : v.x + 2, y: big[0] ? big[0].y : v.y + 2, d: day(), written: true, memo: [e.id], found: [], why: name, lost: v.lost.slice() });
    v.city = false;
  }
  for (const r of W.rails) if (r.done || r.laid) { r.done = false; r.broken = true; }
  for (const v of W.vils) if (v.alive && members(v).length < 4) { for (const p of members(v)) { const o = W.vils.filter(x => x.alive && x !== v && members(x).length >= 4).sort((a, b) => dist(a.x, a.y, v.x, v.y) - dist(b.x, b.y, v.x, v.y))[0]; if (o) { p.vil = o.id; p.home = -1; } } fallVillage(v, name); }
  bump();
  for (const v of W.vils) if (v.alive) { electLeader(v); assignJobs(v); }
  addEvent('chapter', `— 제${W.cycle + 1}문명: 살아남은 ${alive().length}명이 폐허 사이에서 다시 불을 지핀다. 녹슨 철길과 빈 탑이 옛 세계를 기억한다. —`, { imp: 3, causes: [e.id] });
  later({ d: day() + DPY * RI(3, 6), k: 'relic' });
}
// things from the fallen world, carried home and kept; a place with enough of them opens a museum
const RELIC = { steam: '녹슨 톱니바퀴', electric: '깨진 유리 전구', printing: '바랜 책장 묶음', railway: '녹슨 레일 조각', iron: '옛 쇠칼', writing: '글씨 새긴 흙판', masonry: '조각된 주춧돌', computer: '빛을 잃은 얇은 판', future: '멈춘 작은 기계', telegraph: '끊어진 구리줄', medicine: '빈 약병', factory: '찌그러진 쇠통' };
function relicTake(p, v, r) {
  if (!r.lost || !r.lost.length || r.from === v.id || R() > .35) return;
  const k = pick(r.lost), name = RELIC[k] || `알 수 없는 옛 물건`;
  W.relics = W.relics || [];
  if (W.relics.filter(x => x.from === r.id).length >= 3) return;
  W.relics.push({ id: W.relics.length + 1, name, from: r.id, fromName: r.name, y: yearOf(day()), vil: v.id, by: p.id, k });
  life(p, `옛 ${r.name} 터에서 '${name}'${josa(name, '을', '를')} 주워 옴`);
  if (W.relics.filter(x => x.vil === v.id).length === 1) addEvent('ruin', `${이가(p.name)} 옛 ${r.name} 터에서 '${name}'${josa(name, '을', '를')} 가져왔다. 마을 사람들이 모여 그것이 무엇에 쓰던 물건인지 오래 이야기했다.`, { imp: 2, who: [p.id], v: v.id, x: r.x, y: r.y });
  const mine = W.relics.filter(x => x.vil === v.id);
  if (!v.museum && mine.length >= 3 && eraIdx(v) >= 2 && has(v, 'writing')) {
    v.museum = day();
    addEvent('ruin', `${v.name} 사람들이 옛 세계의 물건 ${mine.length}점을 한데 모아 작은 박물관을 열었다. 아이들은 '${mine[0].name}' 앞에서 가장 오래 머물렀다.`, { imp: 3, v: v.id, x: v.x, y: v.y });
  }
}
// survivors' grandchildren find the old world in pieces and take back what they can understand
function relicFind(p, v, r) {
  relicTake(p, v, r);
  if (!r.lost || !r.lost.length || r.from === v.id || day() - r.d < DPY * 8 || (r.used || 0) >= 2) return;
  const can = r.lost.filter(t => !v.tech.includes(t) && (PRE[t] || []).every(q => v.tech.includes(q)));
  if (!can.length || R() > .3) return;
  const t = pick(can); v.tech.push(t); r.used = (r.used || 0) + 1;
  addEvent('tech', `${p.name} 일행이 옛 ${r.name}의 무너진 벽에서 ${TECH[t].name}의 흔적을 읽어 냈다. ${v.name} 사람들은 잊혔던 것을 되찾았다.`, { imp: 3, who: [p.id], v: v.id, x: r.x, y: r.y });
}

// ---------- ruins ----------
function fallVillage(v, why) {
  v.alive = false;
  const memo = W.events.filter(e => e.v === v.id && e.imp === 3 && ['raid', 'war', 'battle', 'famine', 'plague', 'myth', 'exile', 'coup', 'tech'].includes(e.type)).slice(-3).map(e => e.id);
  W.ruins.push({ id: W.ruins.length + 1, vil: v.id, name: v.name, x: v.x, y: v.y, d: day(), written: has(v, 'writing'), memo, found: [], why });
  for (const b of W.blds) if (b.vil === v.id && b.type !== 'grave') { b.type = 'ruin'; ephemeral.dirty.push(idx(b.x, b.y)); }
}
function exploreFind(p, v, x, y) {
  const r = W.ruins.find(r => dist(r.x, r.y, x, y) <= 4 && !r.found.includes(v.id) && r.vil !== v.id);
  if (r) {
    const firstFind = !r.found.length; r.found.push(v.id);
    relicFind(p, v, r);
    if (!firstFind && !(r.written && has(v, 'writing'))) return true;
    const e = addEvent('ruin', firstFind ? `탐험가 ${이가(p.name)} 옛 마을 ${r.name}의 무너진 터를 처음으로 찾아냈다.` : `탐험가 ${이가(p.name)} 옛 ${r.name} 터에 다녀왔다.`, { imp: firstFind ? 3 : 1, who: [p.id], v: v.id, x: r.x, y: r.y });
    life(p, `옛 마을 ${r.name}의 폐허를 찾아냄`); remember(p, `${r.name}의 폐허에서 오래된 집터를 보았다`, 3);
    dreamCheck(p, 'far');
    if (r.written && r.memo.length && has(v, 'writing')) {
      const old = eventById(r.memo[r.memo.length - 1]);
      if (old) {
        addEvent('ruin', `무너진 벽에 새겨진 글을 읽었다 — "${old.text}"`, { imp: 3, who: [p.id], v: v.id, causes: [e.id, old.id] });
        const foe = old.type === 'raid' || old.type === 'battle' || old.type === 'war' ? W.vils.find(o => o.alive && o.id === old.v && o !== v) : null;
        if (foe) { v.grudges.push({ vs: foe.id, d: day(), amt: -25, written: true, wit: [], why: `${r.name}의 원한` }); addEvent('ruin', `${v.name} 사람들은 ${r.name}을 무너뜨린 것이 ${foe.name}이었다는 사실을 알게 되었다. 잠들어 있던 원한이 되살아났다.`.replace(`${r.name}을`, 을를(r.name)), { imp: 3, v: v.id, causes: [e.id] }); }
      }
    } else if (firstFind && R() < .25) { addEvent('ruin', `${r.name}의 폐허에서 쓸 만한 도구들이 나왔다.`, { imp: 1, v: v.id }); v.stock.wood += 6; v.stock.stone += 4; }
    return true;
  }
  const c = W.caves.find(c => dist(c.x, c.y, x, y) <= 3 && !c.found);
  if (c) {
    c.found = v.id;
    const e = addEvent('cave', `탐험가 ${이가(p.name)} 산기슭에서 깊은 동굴을 발견했다.`, { imp: 2, who: [p.id], v: v.id, x: c.x, y: c.y });
    life(p, '산기슭의 동굴을 발견함'); dreamCheck(p, 'far');
    if (c.art) {
      const e2 = addEvent('cave', `동굴 벽에는 누가 그렸는지 모를 사람과 짐승의 그림이 빼곡했다. ${p.name}은 한참을 그 앞에 서 있었다.`, { imp: 3, who: [p.id], v: v.id, causes: [e.id] });
      remember(p, '동굴 벽의 오래된 그림을 보았다. 우리보다 먼저 누군가 있었다', 3);
      if (v.faith < 0 && R() < .5) makeMyth(v, 'star', e2, p);
    }
    if (c.ore) { v.oreFound = true; addEvent('cave', `동굴 안쪽에서 붉게 빛나는 돌이 나왔다.`, { imp: 2, v: v.id, causes: [e.id] }); }
    namePlace(c.x, c.y, 'find', { n: p.name }, e);
    return true;
  }
  return false;
}

// ---------- the later queue ----------
function runLater() {
  const d = day(), due = W.later.filter(l => l.d <= d); if (!due.length) return;
  W.later = W.later.filter(l => l.d > d);
  for (const l of due) {
    const v = l.v !== undefined ? W.vils.find(x => x.id === l.v) : null;
    if (l.k === 'absence') addEvent('absence', l.text, { imp: 2, who: l.who, v: l.vil, x: l.x, y: l.y });
    else if (l.k === 'split') splitLater(l);
    else if (l.k === 'debt') { const p = byId(l.p); if (p && p.alive && p.debt) { const L = byId(p.debt.to); if ((p.coin || 0) >= p.debt.amt) { p.coin -= p.debt.amt; if (L) { L.coin = (L.coin || 0) + p.debt.amt; addAff(L, p, 8); } life(p, '빚을 다 갚음'); } else { if (L) { addAff(L, p, -20); remember(L, `${이가(p.name)} 빚을 갚지 않았다`, 2, p.id); } life(p, '빚을 갚지 못해 쫓기듯 지냄'); TR(p, 'jealous', .05); } p.debt = null; } }
    else if (l.k === 'emigre') { const p = byId(l.p), v0 = W.vils.find(x => x.id === l.v); if (p && p.alive && v0 && R() < .6) { addEvent('migrate', `${이가(p.name)} 이민선을 타고 바다 건너로 떠났다. 몇 해 뒤 낯선 도시의 소인이 찍힌 편지가 왔다.`, { imp: 2, who: [p.id], v: v0.id }); for (const q of members(v0).filter(q => aff(q, p) > 20)) remember(q, `${이가(p.name)} 바다 건너로 떠났다`, 2, p.id); die(p, '이민'); } }
    else if (l.k === 'trial') { const p = byId(l.p); if (p && v && v.alive) trial(p, v, l.ev); }
    else if (l.k === 'confess') {
      const p = byId(l.p), s = byId(l.s); if (!p || !p.alive || !s || !v || !v.alive) continue;
      const e = addEvent('confess', `${이가(p.name)} 사람들 앞에 나섰다. 곳간의 곡식을 가져간 것은 ${s.name}이 아니라 자신이었다고.`.replace(`${s.name}이 아니라`, `${이가(s.name)} 아니라`), { imp: 3, who: [p.id, s.id], v: v.id, causes: [l.ev] });
      for (const q of members(v)) addAff(q, s, 10); addAff(s, p, -20); remember(s, `${이가(p.name)} 진실을 털어놓았다`, 3, p.id);
      trial(p, v, e.id);
    } else if (l.k === 'duel') { const a = byId(l.a), b = byId(l.b); if (a && b && a.alive && b.alive && a.vil === b.vil) duel(a, b, l.why, l.cause); }
    else if (l.k === 'misunderstand') {
      const p = byId(l.p), b = byId(l.b), a = byId(l.a); if (!p || !b || !p.alive) continue;
      addEvent('rumor', `${이가(p.name)} ${b.name}을 노려보았다. ${a ? a.name + '의 죽음이 ' : ''}${b.name}의 저주 때문이라는 헛소문을 믿고 있다. — 그런 일은 없었다.`.replace(`${b.name}을 노려`, `${을를(b.name)} 노려`), { imp: 2, who: [p.id, b.id], v: p.vil });
    } else if (l.k === 'wolfhunt') {
      if (!v || !v.alive) continue;
      const hunters = adultsOf(v).filter(p => p.traits.brave > .5 && ageOf(p) < 55).sort((a, b) => b.traits.brave - a.traits.brave).slice(0, 3);
      if (!hunters.length) continue;
      let killed = 0; for (const w of W.animals.filter(a => a.k === 'wolf' && dist(a.x, a.y, v.x, v.y) < 18)) if (R() < .25 * hunters.length) { w.dead = true; killed++; }
      W.animals = W.animals.filter(a => !a.dead);
      const e = addEvent('wolfhunt', `${이가(hunters[0].name)} 사람들을 모아 늑대 사냥에 나섰다.${killed ? ` 늑대 ${killed}마리를 잡았다.` : ' 늑대들은 숲 깊이 숨어 버렸다.'}`, { imp: 2, who: hunters.map(p => p.id), v: v.id, causes: [l.ev] });
      if (killed) { giveNick(hunters[0], '늑대잡이'); for (const h of hunters) { dreamCheck(h, 'hunt'); h.skill.hunt = Math.min(1, (h.skill.hunt || 0) + .1); } }
      if (killed && !v.dogs && seasonOf(day()) <= 1 && R() < .35) {
        const kid = members(v).filter(p => ageOf(p) >= 7 && ageOf(p) < 16).sort((a, b) => b.traits.kind - a.traits.kind)[0];
        if (kid) { v.dogs = 1; kid.dog = true; addEvent('dog', `${이가(kid.name)} 어미 잃은 늑대 새끼를 품에 안고 돌아왔다. ${v.name}의 첫 개가 되었다.`, { imp: 3, who: [kid.id], v: v.id, causes: [e.id] }); life(kid, '늑대 새끼를 데려와 길들임'); remember(kid, '내 개가 생겼다', 3); }
      }
    } else if (l.k === 'rainCheck') {
      if (!v || !v.alive) continue;
      if (!W.active.drought || W.active.drought.id !== l.dr) { addEvent('rite', `비가 내렸다. ${v.name} 사람들은 제사가 하늘에 닿았다고 믿었다.`, { imp: 2, v: v.id, causes: [l.ev] }); v.eth.pious += 2; }
      else { addEvent('rite', `${v.name}의 제사에도 하늘은 대답하지 않았다.`, { imp: 1, v: v.id, causes: [l.ev] }); }
    } else if (l.k === 'sapling') {
      const i = l.i; if (!grassy(W.tile[i]) || W.bld[i] >= 0 || W.farm[i]) continue;
      setTile(i, T.FOREST); W.wood[i] = 3; const p = byId(l.p);
      if (p) { const e = addEvent('tree', `${p.alive ? '' : '이제는 세상에 없는 '}${이가(p.name)} 어릴 적 심은 나무가 어느새 큰 나무가 되었다.`, { imp: 2, who: [p.id], x: i % MAP_W, y: (i / MAP_W) | 0 }); namePlace(i % MAP_W, (i / MAP_W) | 0, 'tree', { n: p.name }, e); if (p.alive) remember(p, '어릴 때 심은 나무가 자랐다', 2); }
    } else if (l.k === 'statue') {
      const h = (W.heroes || []).find(x => x.id === l.p), p = byId(l.p), home = h && W.vils.find(x => x.id === h.vil);
      if (!h || h.stat >= 0) continue;
      // if the hero's own place is gone, the descendants (or the nearest neighbours) raise the statue instead
      let v = home && home.alive ? home : null, moved = false;
      if (!v) {
        const kin = alive().filter(q => q.clan && q.clan === h.clan), byV = {}; for (const q of kin) byV[q.vil] = (byV[q.vil] || 0) + 1;
        const best = Object.entries(byV).sort((a, b) => b[1] - a[1])[0];
        v = best ? W.vils.find(x => x.id === +best[0]) : home && W.vils.filter(x => x.alive).sort((a, b) => dist(a.x, a.y, home.x, home.y) - dist(b.x, b.y, home.x, home.y))[0];
        moved = !!v;
      }
      if (!v) continue;
      const sp = freeSpot(v, 2, 6); if (!sp) { if ((l.n || 0) < 4) later({ d: day() + DPS, k: 'statue', p: l.p, n: (l.n || 0) + 1 }); continue; }
      const b = placeBuilding('statue', sp[0], sp[1], v); b.who = h.id; h.stat = b.id;
      addEvent('hero', moved ? `${home ? `${은는(home.name)} 이제 없지만, ` : ''}${v.name} 사람들이 ${h.name}의 동상을 세웠다. 옛 고향을 잊지 말자는 뜻이었다.` : `${v.name} 사람들이 ${h.name}의 동상을 세웠다. 아이들은 그 앞을 지날 때마다 이야기를 들었다.`, { imp: 3, who: [h.id], v: v.id, x: sp[0], y: sp[1] });
      namePlace(sp[0], sp[1], 'grave', { n: p ? p.name : h.name });
    } else if (l.k === 'relic') {
      const v = pick(W.vils.filter(x => x.alive)); if (!v) continue;
      addEvent('ruin', `${v.name} 아이들이 녹슨 철길 위에서 놀았다. 어른들은 그 길이 어디로 이어졌는지 아무도 몰랐다.`, { imp: 2, v: v.id });
    } else if (l.k === 'price') {
      miraclePrice(l);
    } else if (l.k === 'grove') {
      const i = l.i; if (!grassy(W.tile[i]) || W.bld[i] >= 0 || W.farm[i] || W.road[i]) continue;
      setTile(i, T.FOREST); W.wood[i] = 2; W.saplings = (W.saplings || []).filter(x => x.i !== i);
    } else if (l.k === 'vanish') {
      const p = byId(l.p); if (p && p.alive) { p.health = 0; die(p, '실종'); }
    }
  }
}

// ---------- rare and strange happenings ----------
const N_FOREIGN = ['아즈', '케르', '우마', '벨', '조르', '이스', '타르', '쿠'], N_FOREIGN2 = ['완', '딘', '라크', '무', '셰', '토', '반'];
function blackSwan() {
  if (day() < DPY * 8) return;
  const opts = [];
  if (cool('fleet', 40) && !W.fleet) opts.push('fleet');
  if (cool('meteor', 30)) opts.push('meteor');
  if (cool('blackfever', 30) && alive().length > 25) opts.push('blackfever');
  if (cool('quake', 18)) opts.push('quake');
  if (cool('volcano', W.tile.includes(T.VOLCANO) ? 14 : 35) && W.tile.some(t => t === T.MOUNTAIN || t === T.VOLCANO)) opts.push('volcano');
  if (!opts.length) return;
  const k = pick(opts); W.cool[k] = day();
  if (k === 'fleet') {
    const sp = randomLand((t, x, y) => t === T.SAND && W.vils.every(v => !v.alive || dist(v.x, v.y, x, y) > 14), 0, 800); if (!sp) return;
    W.fleet = true;
    const v = makeVillage(sp[0], sp[1], { name: pick(N_FOREIGN) + pick(N_FOREIGN2) + ' 나루', tech: ['fire', 'tools', 'wood', 'farming', 'metal', 'writing'], food: 30 });
    v.color = '#d8d0c0'; v.foreign = true; v.stock.wood = 20;
    const e = addEvent('fleet', '수평선 너머에서 낯선 배들이 나타났다. 알아들을 수 없는 말을 하는 사람들이 바닷가에 내렸다.', { imp: 3, v: v.id, x: sp[0], y: sp[1] });
    const ps = [];
    for (let n = RI(4, 7); n > 0; n--) { const p = makePerson({ age: RI(18, 40), x: sp[0], y: sp[1], vil: v.id }); p.name = pick(N_FOREIGN) + pick(N_FOREIGN2); p.look.hair = pick(['#d8d0c0', '#b04a2a', '#e8d070']); p.look.skin = pick(['#f2e0d0', '#c08a60']); p.foreign = true; life(p, '바다 건너에서 배를 타고 옴'); ps.push(p); }
    for (const p of ps) for (const q of ps) if (p !== q) p.rel[q.id] = RI(30, 60);
    const a = ps[0], b = ps.find(x => x.sex !== a.sex); if (b) { a.partner = b.id; b.partner = a.id; }
    for (const o of W.vils) if (o.alive && o !== v) { o.base[v.id] = o.eth.xeno <= -2 ? -20 : o.eth.xeno >= 2 ? 15 : 0; v.base[o.id] = 0; }
    electLeader(v); assignJobs(v);
    namePlace(sp[0], sp[1], 'find', { n: '낯선 배' }, e);
  }
  if (k === 'meteor') {
    const sp = randomLand(t => grassy(t) || woods(t), 6); if (!sp) return;
    W.ore[idx(sp[0], sp[1])] = 1;
    const e = addEvent('meteor', '한밤중에 불타는 돌이 하늘을 가르며 떨어졌다. 땅이 울렸다.', { imp: 3, x: sp[0], y: sp[1] });
    namePlace(sp[0], sp[1], 'star', {}, e);
    const near = W.vils.filter(v => v.alive).sort((a, b) => dist(a.x, a.y, sp[0], sp[1]) - dist(b.x, b.y, sp[0], sp[1]))[0];
    if (near) { near.oreFound = true; if (near.faith < 0 || R() < .3) later({ d: day() + 2, k: 'noop' }); }
  }
  if (k === 'blackfever') {
    const e = addEvent('plague', '검은 열병이 돌기 시작했다. 예전의 기침병과는 다르다. 몸에 검은 반점이 핀다.', { imp: 3 });
    W.active.plague = { id: e.id, until: day() + DPS * 2 };
    for (const p of alive().sort(() => R() - .5).slice(0, RI(3, 6))) { p.sick = RI(120, 260); p.severe = true; p.harm = '역병'; }
    fulfil('plague', e);
  }
  if (k === 'quake') {
    const v = pick(W.vils.filter(x => x.alive)); if (!v) return;
    const e = addEvent('quake', `땅이 크게 흔들렸다. ${v.name}의 집들이 무너져 내렸다.`, { imp: 3, v: v.id, x: v.x, y: v.y });
    let n = 0;
    for (const b of W.blds.filter(b => b.vil === v.id && (b.type === 'house' || b.type === 'hut' || b.type === 'granary'))) if (R() < .3) { W.blds = W.blds.filter(x => x !== b); W.bld[idx(b.x, b.y)] = -1; ephemeral.dirty.push(idx(b.x, b.y)); for (const p of W.people) if (p.home === b.id) p.home = -1; n++; }
    for (const p of members(v)) if (R() < .2) { p.health -= RI(15, 45); p.harm = '사고'; }
    if (n) addEvent('quake', `집 ${n}채가 무너졌다. 사람들은 다시 처음부터 짓기 시작했다.`, { imp: 2, v: v.id, causes: [e.id] });
    {
      const a = R() * Math.PI * 2, r = RI(4, 9), sx = Math.round(v.x + Math.cos(a) * r), sy = Math.round(v.y + Math.sin(a) * r);
      if (inb(sx, sy)) {
        if (R() < .55) { const [k] = walkGeo(sx, sy, RI(6, 12), (t) => grassy(t) || woods(t) || t === T.SAND, T.HILL); if (k >= 3) addEvent('quake', `흔들림 끝에 ${v.name} ${dirWord(sx - v.x, sy - v.y)}쪽 비탈이 무너져 내려 새 언덕이 생겼다.`, { imp: 2, v: v.id, causes: [e.id], x: sx, y: sy }); }
        else { const [k] = walkGeo(sx, sy, RI(5, 9), (t) => grassy(t) || t === T.SWAMP || t === T.SAND, T.WATER); if (k >= 3) { addEvent('quake', `갈라진 땅에 물이 고여 ${v.name} 곁에 새 못이 생겼다.`, { imp: 2, v: v.id, causes: [e.id], x: sx, y: sy }); namePlace(sx, sy, 'quake', {}, e); } }
      }
    }
    if (n >= 3) refugees(v, '지진', e.id);
    namePlace(v.x + RI(-4, 4), v.y + RI(-4, 4), 'quake', {}, e);
  }
  if (k === 'volcano') {
    const vs = []; for (let i = 0; i < W.tile.length; i++) if (W.tile[i] === T.VOLCANO) vs.push(i);
    let burned = 0, hit = [], cx = -1, cy = -1;
    if (vs.length) {
      const c = pick(vs); cx = c % MAP_W; cy = (c / MAP_W) | 0;
      for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
        const x = cx + dx, y = cy + dy; if (!inb(x, y) || dx * dx + dy * dy > 36) continue; const i = idx(x, y);
        if (woods(W.tile[i]) && R() < .7) { setTile(i, T.GRASS); W.wood[i] = 0; W.stump[i] = RI(60, 90); burned++; }
        if (W.bush[i]) { W.bush[i] = 0; W.berry[i] = 0; ephemeral.dirty.push(i); }
      }
      hit = W.vils.filter(v => v.alive && dist(v.x, v.y, cx, cy) <= 14);
      for (const v of hit) { v.stock.food *= .6; for (const p of members(v)) if (R() < .25) { p.health -= RI(10, 30); remember(p, '불의 산이 터져 하늘이 잿빛이 되었다', 3); emote(p, '!', 50); } }
    }
    const e = addEvent('volcano', `${vs.length ? '불의 산이 깨어나 불길과 재를 뿜었다.' : '먼 산이 불을 뿜었다.'}${burned ? ` 숲 ${burned}곳이 타 버렸다.` : ''}${hit.length ? ` ${hit.map(v => v.name).join(', ')}의 곳간이 잿더미가 되었다.` : ''} 하늘이 잿빛으로 덮였다. 한 해 동안 해가 흐릴 것이다.`, { imp: 3, ...(cx >= 0 ? { x: cx, y: cy } : {}) });
    W.active.ash = { id: e.id, until: day() + DPY };
    if (cx >= 0) {
      let shore = 0, rock = 0;
      for (let f = RI(1, 3); f > 0; f--) {
        let x = cx, y = cy;
        for (let s = 0; s < RI(8, 16); s++) {
          const d = pick([[1, 0], [-1, 0], [0, 1], [0, -1]]); x += d[0]; y += d[1]; if (!inb(x, y)) break;
          const i = idx(x, y), t = W.tile[i];
          if (t === T.DEEP) break;
          if (t === T.WATER) { if (centerSafe(i) && geo(i, T.SAND)) shore++; break; }
          if (t !== T.VOLCANO && t !== T.MOUNTAIN && centerSafe(i) && geo(i, R() < .5 ? T.HILL : T.MOUNTAIN)) rock++;
        }
      }
      if (rock + shore) addEvent('volcano', `흘러내린 불물이 식어 바위 ${rock}곳이 되었다.${shore ? ` 바다에 닿은 곳에는 새 물가 ${shore}곳이 생겼다.` : ''}`, { imp: 2, causes: [e.id], x: cx, y: cy });
      for (const v of hit) if (dist(v.x, v.y, cx, cy) <= 8) refugees(v, '화산', e.id);
    }
    if (cx >= 0) W.active.eruption = { id: e.id, x: cx, y: cy, until: day() + 3 };
  }
}
function omens() {
  const d = day();
  if (!W.eclipse && cool('eclipse', 12) && R() < .006) {
    W.cool.eclipse = d; const t0 = d * TPD + 6 * 12 + RI(0, 12);
    W.eclipse = { t0, t1: t0 + 9 };
    const e = addEvent('eclipse', '한낮에 해가 검게 가려졌다. 새들이 울음을 멈추고, 사람들은 하늘을 올려다보며 떨었다.', { imp: 3 });
    for (const p of alive()) if (p.traits.faithful > .6 && R() < .5) remember(p, '해가 사라지는 것을 보았다', 3);
    fulfil('eclipse', e);
  }
  if (W.eclipse && W.tick > W.eclipse.t1 + TPD) W.eclipse = null;
  if (!W.comet && cool('comet', 15) && R() < .004) {
    W.cool.comet = d; W.comet = { until: d + DPS * 2 };
    addEvent('comet', '꼬리 달린 별이 밤하늘에 나타났다. 노인들은 불길한 징조라고 수군거렸다.', { imp: 3 });
    for (const p of alive()) if (ageOf(p) >= 40) p.thoughts.unshift('꼬리 달린 별… 무슨 일이 일어나려는 걸까.');
  }
  if (W.comet && d > W.comet.until) W.comet = null;
}
function climateDay() {
  const c = W.climate; if (day() < c.until) return;
  const r = R(), lean = (W.opts || {}).clim, k = lean && lean !== 'normal' && r < .45 ? lean : r < .3 ? 'cold' : r < .6 ? 'warm' : 'normal';
  if (k === c.k) { c.until = day() + DPY * RI(8, 15); return; }
  c.k = k; c.until = day() + DPY * RI(15, 35); c.since = day();
  addEvent('climate', { cold: '기나긴 추위가 시작되었다. 겨울은 길어지고 여름은 짧아질 것이다.', warm: '따뜻한 기후가 찾아왔다. 봄이 일찍 오고 열매가 잘 여문다.', normal: '추위도 더위도 물러가고, 계절이 제자리를 찾았다.' }[k], { imp: 3 });
}
const climMul = () => W.climate.k === 'cold' ? .82 : W.climate.k === 'warm' ? 1.15 : 1;

// ---------- the whole day ----------
function lifeDay() {
  const d = day();
  if (!W.animals) genAnimals();
  runLater();
  animalsDay();
  climateDay();
  omens();
  prophecyDay();
  if (W.active.ash && d >= W.active.ash.until) W.active.ash = null;
  if (R() < .004) blackSwan();
  for (const p of W.people) {
    if (!p.alive) continue;
    const age = ageOf(p);
    writeDiary(p);
    if (p.grief > 0) { p.grief--; if (!p.grief) { remember(p, `${byId(p.griefFor)?.name || '그 사람'}을 떠올려도 이제 덜 아프다`.replace(/(\S+)을 떠올려/, (m, w) => 을를(w) + ' 떠올려'), 1); } }
    if (p.labor > 0) p.labor--;
    if (age >= 16 && !p.dream && R() < .1) giveDream(p);
    if (age >= 16 && !p.habit && !p.noHabit) { if (R() < .55) giveHabit(p); else p.noHabit = true; }
    if (d % 4 === p.id % 4) dreamsDay(p);
    if (age >= 16 && p.coin) { const v0 = vilOf(p); p.coin = Math.max(0, p.coin - 1.2 * (1 + (v0 ? eraIdx(v0) : 0) * .3)); }   // bread and rent
    if (age >= 6 && R() < 1 / (DPY * 2.5)) personalDay(p);
    // the madman's strange nights
    if (p.rare === 'mad' && age >= 18 && R() < .004) {
      const v = vilOf(p);
      if (R() < .5 && v) { const lost = Math.round(v.stock.food * .3); v.stock.food -= lost; addEvent('mad', `${이가(p.name)} 한밤중에 곳간에 불을 질렀다. 곡식 ${lost}자루가 타 버렸다.`, { imp: 3, who: [p.id], v: p.vil }); for (const q of members(v)) addAff(q, p, -15); }
      else { addEvent('mad', `${이가(p.name)} 혼잣말을 하며 숲으로 걸어 들어갔다. 다시는 돌아오지 않았다.`, { imp: 3, who: [p.id], v: p.vil, x: p.x, y: p.y }); later({ d: d + 1, k: 'vanish', p: p.id }); }
    }
  }
  for (const v of W.vils) {
    if (!v.alive) continue;
    if (!v.eth) v.eth = { xeno: 0, war: 0, sea: 0, pious: 0 };
    if (d % DPS === 0) v.spec = specOf(v);
    ritesDay(v); societyDay(v); faithDay(v); ideaDay(v);
    if (v.oreFound && has(v, 'tools') && has(v, 'fire') && !has(v, 'metal') && R() < .02 * (members(v).some(p => p.rare === 'genius') ? 2.5 : 1)) {
      const who = adultsOf(v).sort((a, b) => b.traits.curious - a.traits.curious)[0];
      if (who) { v.tech.push('metal'); addEvent('tech', `${v.name}의 ${이가(who.name)} ${TECH.metal.verb}.`, { imp: 3, who: [who.id], v: v.id }); life(who, '구리를 녹여 쓰는 법을 찾아냄'); }
    }
    if (has(v, 'tools') && !has(v, 'medicine') && W.events.some(e => e.type === 'plague' && d - e.d < DPY * 3) && R() < .006 * (members(v).some(p => p.rare === 'genius') ? 2.5 : 1)) {
      const who = adultsOf(v).sort((a, b) => b.traits.kind - a.traits.kind)[0];
      if (who) { v.tech.push('medicine'); addEvent('tech', `${v.name}의 ${이가(who.name)} ${TECH.medicine.verb}.`, { imp: 3, who: [who.id], v: v.id, causes: [W.events.filter(e => e.type === 'plague').slice(-1)[0]?.id] }); life(who, '약초 다루는 법을 찾아냄'); }
    }
  }
  diploDay();
}

// ---------- years and their names ----------
const YEAR_NAMES = { omen: '불길한 징조의 해', collapse: '무너진 해', hero: '영웅을 기린 해', smog: '잿빛 하늘의 해', forest: '숲이 줄어든 해', green: '나무 심는 해', miracle: '기적의 해', clan: '가문의 해', chapter: '새 장이 열린 해', vote: '첫 선거의 해', strike: '멈춘 굴뚝의 해', knight: '기사의 해', city: '도시의 해', merge: '하나가 된 해', rail: '철길의 해', era: '새 시대의 해', war: '칼의 해', battle: '칼의 해', fleet: '배가 온 해', eclipse: '해가 숨은 해', comet: '꼬리별의 해', meteor: '별이 떨어진 해', quake: '땅이 운 해', volcano: '잿빛 하늘의 해', locust: '메뚜기의 해', coup: '뒤집힌 해', split: '갈라진 해', exile: '쫓겨난 이의 해', myth: '신이 태어난 해', prophecy: '예언의 해', duel: '결투의 해', pact: '맹세의 해', climate: '시대가 바뀐 해', annex: '이름이 사라진 해', drought: '마른 하늘의 해', famine: '굶주림의 해', plague: '검은 기침의 해', bounty: '황금 들판의 해', raid: '피 묻은 곡식의 해', migrate: '떠남의 해', found: '새 터의 해', flood: '넘친 강의 해', wildfire: '붉은 숲의 해', harsh: '얼어붙은 해', fall: '사라진 마을의 해', genesis: '깨어남의 해' };
function yearEnd(y) {
  const evs = W.events.filter(e => yearOf(e.d) === y && e.imp >= 2);
  const top = evs.filter(e => e.imp === 3).sort((a, b) => (b.type === 'tech') - (a.type === 'tech') || a.id - b.id);
  let name = '고요한 해', key = null;
  const tech = top.find(e => e.type === 'tech');
  const plagueDeaths = W.events.some(e => yearOf(e.d) === y && e.type === 'death' && e.text.includes('역병'));
  const bad = top.find(e => ['collapse', 'fleet', 'meteor', 'eclipse', 'volcano', 'war', 'quake', 'climate'].includes(e.type)) || top.find(e => ['famine', 'raid', 'fall', 'wildfire', 'coup', 'split', 'annex', 'locust', 'battle'].includes(e.type) || (e.type === 'plague' && plagueDeaths)) || top.find(e => ['myth', 'prophecy', 'duel', 'pact', 'exile', 'comet', 'migrate', 'found'].includes(e.type));
  const pickE = bad || tech || top[0];
  const nameOf = (e) => e.type === 'tech' ? `${Object.values(TECH).find(t => e.text.includes(t.verb))?.name || '발견'}의 해` : YEAR_NAMES[e.type] || null;
  if (pickE) { key = pickE.type; name = nameOf(pickE) || '고요한 해'; }
  // the same name year after year reads like a stuck record: prefer another big thing of the year, else count the run
  const prev = W.years[W.years.length - 1]; let base = name, run = 1;
  if (prev && (prev.base || prev.name) === name) {
    const alt = [...top, ...evs.filter(e => e.imp === 2)].map(e => [e, nameOf(e)]).find(([, n]) => n && n !== name);
    if (alt) { key = alt[0].type; base = name = alt[1]; }
    else { run = (prev.run || 1) + 1; name = `${name} · ${run}년째`; }
  }
  cycleCheck(y);
  emptyingDay();
  govDay(); boatsYear(); societyYear(); shabbyYear(); bridgeYear(); echoYear(); personaYear(); rivalYear(); for (const v of W.vils) if (v.alive) clubsYear(v);
  statsYear();
  achDay();
  W.years.push({ y, name, base, run, pop: alive().length, vils: W.vils.filter(v => v.alive).length, key });
  // a small yearly snapshot for the history replay: where villages stood, how big, which age; and the railways
  W.hist = W.hist || [];
  W.hist.push({ y, v: W.vils.filter(v => v.alive).map(v => [v.x, v.y, members(v).length, eraIdx(v), v.id, v.city ? 1 : 0]), r: W.rails.filter(r => r.done).map(r => [r.a, r.b]),
    g: (W.geo || []).splice(0), f: W.vils.filter(v => v.alive && v.faith >= 0).map(v => [v.id, v.faith]),
    p: W.pacts.map(x => [x.a, x.b]), w: W.wars.filter(x => !x.over).map(x => [x.a, x.b]), t: W.routes.filter(x => x.n >= 3).map(x => [x.a, x.b]),
    e: W.events.filter(e => e.d > day() - DPY && e.imp >= 3 && e.x != null).sort((a, b) => b.imp - a.imp).slice(0, 4).map(e => [e.type, e.x, e.y, e.text.length > 140 ? e.text.slice(0, 138) + '…' : e.text]) });
  if (W.hist.length > 600) W.hist.splice(0, W.hist.length - 600);
  // long-gone people keep their name, family and life story, but let go of daily memories so saves stay small
  const old = day() - DPY * 8;
  for (const p of W.people) if (!p.alive && p.died < old && !p.packed) { p.mem = []; p.rel = {}; p.thoughts = []; p.news = []; p.heard = []; p.path = null; p.act = null; p.packed = true; }
}

// ---------- the loop ----------
function tick() {
  if (W.extinct) { W.tick++; return; }
  W.tick++;
  if (W.tick % TPD === 0) newDay();
  // the same for everyone this tick: worked out once rather than once per person
  const sn = seasonOf(day()); TK.season = sn; TK.night = isNight();
  TK.cold = sn === 3 ? (W.active.harsh ? 1.4 : 1.2) * (W.climate.k === 'cold' ? 1.1 : 1) : 1;
  for (const p of alive()) if (p.alive) updPerson(p);
  if (W.seen && W.tick % 12 === 0) for (const p of alive()) if (p.job === 'explore' || p.job === 'trade' || (p.act && p.act.type === 'explore')) reveal(p.x, p.y, 6);
  animalsTick();
  trainsTick(); firesTick(); boatsTick();
  if (W.tick % 6 === 0) for (const v of W.vils) if (v.fest && W.tick >= v.fest.t1) endFest(v);
}

// ---------- snapshots & branches ----------
// fractions are kept to three places when saved: traits, skills, feelings and positions never need more, and it trims the file by a lot
const keep3 = (k, v) => typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1000) / 1000 : v;
function serialize() { return JSON.stringify(W, keep3); }
function load(json) { graceMemo.d = -1; gridTick = -1; VB.day = -1; PCAP.t = -1; W = typeof json === 'string' ? JSON.parse(json) : json; MAP_W = W.mw || 72; MAP_H = W.mh || 48; idN = -1; bump(); upgrade(); reshape(); reserved.clear(); ephemeral.dirty.push(-1); ephemeral.feed.length = 0; return W; }
function upgrade() {
  const n = MAP_W * MAP_H;
  for (const [k, v] of Object.entries({ rumors: [], myths: [], places: [], ruins: [], later: [], pacts: [], wars: [], routes: [], prophecies: [], feuds: [], cool: {}, ai: {}, caves: [] })) if (!W[k]) W[k] = v;
  W.rid = W.rid || 0; W.mid = W.mid || 0; W.aid = W.aid || 0;
  if (!W.ore) W.ore = new Array(n).fill(0);
  if (!W.clans) { W.clans = []; W.cid = 0; const sorted = W.people.slice().sort((a, b) => a.id - b.id); for (const p of sorted) { if (p.clan) continue; const f = p.parents.map(byId).find(q => q && q.sex === 'm' && q.clan) || p.parents.map(byId).find(q => q && q.clan); p.clan = f ? f.clan : newClan(p); } }
  if (W.clans && !W.clanFix) {
    W.clanFix = 1;
    for (const c of W.clans.slice()) {
      const live = W.people.filter(p => p.alive && p.clan === c.id); if (live.length <= 60) continue;
      const byV = {}; for (const p of live) (byV[p.vil] = byV[p.vil] || []).push(p);
      const groups = Object.values(byV).sort((a, b) => b.length - a.length);
      for (const g of groups.slice(1)) { const nid = newClan(g[0]); W.clans[W.clans.length - 1].of = c.id; for (const p of g) p.clan = nid; }
    }
  }
  if (!W.eraSeen) W.eraSeen = [...new Set(['stone', ...W.vils.map(v => v.era).filter(Boolean)])];
  if (!W.wear) { W.wear = new Array(n).fill(0); W.road = new Array(n).fill(0); W.railT = new Array(n).fill(0); W.rails = []; W.railId = 0; }
  if (!W.climate) W.climate = { k: 'normal', until: day() + DPY * 10, since: 0 };
  // every list and table later versions added, so a save from any earlier version opens and keeps running
  for (const k of ['wear', 'road', 'railT']) if (!W[k]) W[k] = new Array(n).fill(0);
  for (const [k, v] of Object.entries({ rails: [], years: [], hist: [], heroes: [], truces: [], geo: [], chron: [] })) if (!Array.isArray(W[k])) W[k] = v;
  for (const [k, v] of Object.entries({ clanRel: {}, ach: {}, miracle: {} })) if (!W[k] || typeof W[k] !== 'object') W[k] = v;
  W.railId = W.railId || 0; W.smog = W.smog || 0; W.divine = W.divine || 0;
  statsInit();
  if (!W.animals) genAnimals();
  for (const p of W.people) {
    const t = p.traits; for (const k of ['ambitious', 'jealous', 'faithful']) if (t[k] === undefined) t[k] = ((p.id * 2654435761 + k.length * 97) >>> 0) % 1000 / 1000;
    for (const [k, v] of Object.entries({ diary: [], dl: {}, grief: 0, griefFor: 0, scars: 0, nick: '', dream: null, habit: null, heard: [], thefts: 0, labor: 0, rare: '', news: [], thoughts: [], hearted: {} })) if (p[k] === undefined) p[k] = Array.isArray(v) ? [] : (typeof v === 'object' && v) ? {} : v;
  }
  for (const v of W.vils) { if (!v.base) v.base = {}; if (!v.got) v.got = []; if (!v.stock) v.stock = { food: 0, wood: 0, stone: 0 }; v.festN = v.festN || 0; v.riteN = v.riteN || 0; if (!v.eth) v.eth = { xeno: 0, war: 0, sea: 0, pious: 0 }; if (v.faith === undefined) v.faith = -1; if (v.lord === undefined) v.lord = -1; if (v.dogs === undefined) v.dogs = 0; if (v.cem === undefined) v.cem = null; if (v.fest === undefined) v.fest = null; }
}
function branchFrom(json, n) {
  load(json); W.branch = n; W.rs = (W.rs ^ (Date.now() & 0x7fffffff) ^ (n * 2654435761)) | 0;
  addEvent('branch', `— 이 시점에서 평행세계 #${n}이 갈라져 나왔다. —`, { imp: 3 });
  return W;
}

return {
  get MAP_W() { return MAP_W; }, allEvents, clanRelOf, ckey, GOODS, specialty, truceOf, warOf, wearyOf, railLinked, stationOf, spotlight, vilStats, clanOf, clanName, MIRACLES, ACH, IDEAS, INST, instName, actText, jobAct, command, villageCommand, SCENARIOS,  CRISES, resolveCrisis, personaOf, PERSONA, forcePrayer, milesView, SAGAS, HOBBIES, policyOf, FOCUS_NAME, TAX_NAME, PLEDGE, realmTop, realmName, workOf, ownerOf, classOf, CLASS_NAME, coinName, startFire, get GRACE_COST() { return graceCosts(); }, ENDING_GOALS, GRACE_MAX, graceOf, PRAYERS, reviveWho, ORDER_JOBS, orderJobs, findPath, railStops, TRAIN_SPEED, RIDES, railById, leaderTitle, LEADER_RE, GOV_NAME, RELIC, miracleCan, setLine, jobName, _collapse: () => collapse(yearOf(day())), takeAch: () => { const a = ephemeral.ach || []; ephemeral.ach = []; return a; }, _swan: () => blackSwan(), _neg: (s) => negative(s), miracle, miracleReady, get MAP_H() { return MAP_H; }, TERRAIN_NAMES, TPD, DPS, DPY, SEASONS, T, TECH, JOBS, TELLERS, ACT_TEXT, ERAS, ERA_NAMES, LANDMARK_NAMES, eraOf,
  get W() { return W; }, ephemeral,
  create, tick, serialize, load, branchFrom,
  day, hour, yearOf, seasonOf, sdayOf, dateStr, ageOf, isNight, byId, alive, members, vilOf, aff, hearts, relation, perCap, eventById, has, idx, josa,
  DREAMS, HABITS, FEST_TEXT, ANIMAL, ethosWords, lifeStory, disp, pactOf, kinOf, yearWord
};
})();
if (typeof module !== 'undefined') module.exports = Pandora;
