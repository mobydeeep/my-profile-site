/* ============================================================
 * PROJECT PANDORA — simulation core (no DOM)
 * 99% code: terrain, needs, schedules, families, villages, technology,
 * a storyteller, and a chronicle where every event remembers its causes.
 * ============================================================ */
const Pandora = (() => {
'use strict';
const MAP_W = 72, MAP_H = 48;
const TPD = 144;                 // ticks per day (10 minutes each)
const DPS = 6, DPY = 24;         // days per season, days per year
const SEASONS = ['봄', '여름', '가을', '겨울'];
const T = { DEEP: 0, WATER: 1, SAND: 2, GRASS: 3, FOREST: 4, HILL: 5, MOUNTAIN: 6 };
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
  ai:      { name: '인공지능', verb: '생각하는 기계를 깨웠다' }
};
// eras: the newest technology a village holds decides how its people dress and build
const ERAS = ['stone', 'ancient', 'medieval', 'industrial', 'modern', 'future'];
const ERA_NAMES = { stone: '원시', ancient: '고대', medieval: '중세', industrial: '근대', modern: '현대', future: '미래' };
const ERA_TECH = [['ai', 'future'], ['electric', 'modern'], ['steam', 'industrial'], ['iron', 'medieval'], ['writing', 'ancient']];
const LANDMARK = { ancient: 'temple', medieval: 'tower', industrial: 'factory', modern: 'tower2', future: 'spire' };
const LANDMARK_NAMES = { temple: '신전', tower: '성탑', factory: '공장', station: '기차역', tower2: '아파트', spire: '유리 탑' };
const JOBS = { gather: '채집꾼', chop: '나무꾼', farm: '농부', build: '목수', explore: '탐험가', lead: '지도자', child: '아이', elder: '노인' };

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
function personName() { let n = pick(N1) + pick(N2) + pick(N3); if (n.length < 2) n += pick(['온', '아', '린', '오']); return n; }
const V1 = ['푸른', '검은', '붉은', '은빛', '고요한', '바람', '안개', '소금', '늑대', '달빛', '새벽', '깊은', '하얀', '숨은'];
const V2 = ['물가', '언덕', '숲', '골', '나루', '들', '바위', '샘', '둔덕', '여울'];
function villageName() { for (let i = 0; i < 20; i++) { const n = pick(V1) + pick(V2); if (!W.vils.some(v => v.name === n)) return n; } return pick(V1) + pick(V2) + W.vid; }
const ROOF = ['#b5523b', '#3b6fb5', '#8a4bb5', '#3b9a6a', '#c9862e', '#a33b6f', '#5a6a7a', '#2e8a9a'];
const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1); return (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28) ? a : b; };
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
    hs[idx(x, y)] = N(x / 15, y / 15, 5) * 1.2 + .55 - d * .6;
  }
  const sorted = Array.from(hs).sort((a, b) => a - b), q = (p) => sorted[Math.floor(p * (n - 1))];
  const tD = q(.18), tW = q(.27), tS = q(.31), tH = q(.85), tM = q(.94);
  W.tile = new Array(n); W.wood = new Array(n).fill(0); W.bush = new Array(n).fill(0); W.berry = new Array(n).fill(0);
  W.farm = new Array(n).fill(null); W.fish = new Array(n).fill(0); W.bld = new Array(n).fill(-1); W.stump = new Array(n).fill(0); W.height = Array.from(hs, v => Math.round(v * 1000) / 1000);
  for (let i = 0; i < n; i++) {
    const e = hs[i], x = i % MAP_W, y = (i / MAP_W) | 0;
    W.tile[i] = e < tD ? T.DEEP : e < tW ? T.WATER : e < tS ? T.SAND : e < tH ? (M(x / 9, y / 9, 3) > .06 ? T.FOREST : T.GRASS) : e < tM ? T.HILL : T.MOUNTAIN;
  }
  // rivers run downhill from the highlands to the sea
  const highs = []; for (let i = 0; i < n; i++) if (W.tile[i] === T.HILL || W.tile[i] === T.MOUNTAIN) highs.push(i);
  for (let r = 0; r < 3 && highs.length; r++) {
    let i = pick(highs), steps = 0; const seen = new Set();
    while (steps++ < 160) {
      seen.add(i); const x = i % MAP_W, y = (i / MAP_W) | 0;
      if (W.tile[i] === T.WATER || W.tile[i] === T.DEEP) break;
      if (steps > 1) W.tile[i] = T.WATER;
      let best = -1, bh = Infinity;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy; if (!inb(nx, ny)) continue; const j = idx(nx, ny); if (seen.has(j)) continue;
        const hh = hs[j] + R() * .04; if (hh < bh) { bh = hh; best = j; }
      }
      if (best < 0) break; i = best;
    }
  }
  for (let i = 0; i < n; i++) {
    if (W.tile[i] === T.FOREST) W.wood[i] = RI(3, 6);
    if (W.tile[i] === T.GRASS && R() < .06) { W.bush[i] = 1; W.berry[i] = RI(1, 4); }
  }
  for (let i = 0; i < n; i++) if (passable(i % MAP_W, (i / MAP_W) | 0) && nearWater(i % MAP_W, (i / MAP_W) | 0)) W.fish[i] = 2;
}
const passable = (x, y) => { if (!inb(x, y)) return false; const t = W.tile[idx(x, y)]; return t !== T.DEEP && t !== T.WATER && t !== T.MOUNTAIN; };
const stepCost = (i) => { const t = W.tile[i]; return t === T.FOREST ? 2 : t === T.HILL ? 3 : t === T.SAND ? 1.3 : 1; };
const nearWater = (x, y) => { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (inb(nx, ny) && W.tile[idx(nx, ny)] === T.WATER) return true; } return false; };
function setTile(i, t) { W.tile[i] = t; ephemeral.dirty.push(i); }

// ---------- pathfinding (A*, 4 directions like an old RPG) ----------
function findPath(sx, sy, tx, ty, maxN = 3500) {
  if (!passable(tx, ty)) {
    let best = null, bd = 1e9;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const nx = tx + dx, ny = ty + dy; if (passable(nx, ny)) { const d = dist(sx, sy, nx, ny); if (d < bd) { bd = d; best = [nx, ny]; } }
    }
    if (!best) return null; [tx, ty] = best;
  }
  if (sx === tx && sy === ty) return [];
  const start = idx(sx, sy), goal = idx(tx, ty);
  const g = new Map([[start, 0]]), from = new Map(), heap = [[dist(sx, sy, tx, ty), start]];
  const push = (it) => { heap.push(it); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  let n = 0;
  while (heap.length && n++ < maxN) {
    const [, cur] = pop(); if (cur === goal) break;
    const cx = cur % MAP_W, cy = (cur / MAP_W) | 0, cg = g.get(cur);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy; if (!passable(nx, ny)) continue;
      const ni = idx(nx, ny), ng = cg + stepCost(ni);
      if (ng < (g.get(ni) ?? Infinity)) { g.set(ni, ng); from.set(ni, cur); push([ng + dist(nx, ny, tx, ty), ni]); }
    }
  }
  if (!from.has(goal)) return null;
  const path = []; for (let c = goal; c !== start; c = from.get(c)) path.push([c % MAP_W, (c / MAP_W) | 0]);
  return path.reverse();
}

// ---------- chronicle ----------
function addEvent(type, text, o = {}) {
  const e = { id: ++W.eid, d: day(), tk: W.tick, type, text, imp: o.imp || 1, who: o.who || [], v: o.v ?? -1, causes: (o.causes || []).filter(Boolean), x: o.x, y: o.y };
  W.events.push(e); ephemeral.feed.push(e);
  if (W.events.length > 2400) { const cut = W.events.findIndex(ev => ev.imp === 1); if (cut >= 0) W.events.splice(cut, 1); else W.events.shift(); }
  return e;
}
const eventById = (id) => W.events.find(e => e.id === id);
function life(p, text) { p.life.push({ d: day(), text }); if (p.life.length > 40) p.life.splice(1, 1); }
function remember(p, text, imp = 1, who = -1) {
  p.mem.push({ d: day(), text, imp, who });
  if (p.mem.length > 30) {               // forget the least important, oldest memory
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
  const p = {
    id: ++W.pid, name: personName(), sex, born: day() - Math.round((o.age || 0) * DPY) - RI(0, DPY - 1),
    traits: { curious: mix('curious'), brave: mix('brave'), social: mix('social'), diligent: mix('diligent'), kind: mix('kind') },
    health: 100, hunger: RI(60, 90), energy: RI(60, 90), social: RI(50, 80),
    skill: { gather: R() * .3, chop: R() * .3, farm: R() * .3, build: R() * .3 },
    inv: { food: 0, wood: 0, stone: 0 }, x: o.x, y: o.y, fx: o.x, fy: o.y, path: null, act: null,
    home: -1, vil: o.vil, partner: -1, parents: o.parents ? o.parents.map(q => q.id) : [], kids: [], rel: {},
    mem: [], life: [], thoughts: [], news: [], job: '', goal: '', sick: 0, cared: false, preg: 0, alive: true, died: 0, cause: '',
    dir: 0, step: 0, emote: '', emoteT: 0, chrono: R() * 1.2 - .6, harm: '', moved: 0,
    look: {
      skin: o.parents ? pick(o.parents).look.skin : pick(SKIN), hair: o.parents ? pick(o.parents).look.hair : pick(HAIR),
      style: sex === 'f' ? pick(['long', 'pony', 'bob', 'braid']) : pick(['short', 'spiky', 'messy', 'short']), tint: RI(0, 5)
    }
  };
  W.people.push(p);
  return p;
}
const byId = (id) => W.people.find(p => p.id === id);
const alive = () => W.people.filter(p => p.alive);
const vilOf = (p) => W.vils.find(v => v.id === p.vil);
const members = (v) => W.people.filter(p => p.alive && p.vil === v.id);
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
    famine: 0, famineDays: 0, gathered: 0, woodTotal: 0, queue: [], pop: 0, deadPop: 0
  };
  W.vils.push(v);
  return v;
}
const has = (v, t) => v && v.tech.includes(t);
function eraOf(v) { if (!v) return 'stone'; for (const [t, e] of ERA_TECH) if (v.tech.includes(t)) return e; return 'stone'; }
const eraIdx = (v) => ERAS.indexOf(eraOf(v));
const perCap = (v) => { const m = members(v); return m.length ? (v.stock.food + m.reduce((s, p) => s + p.inv.food, 0)) / m.length : 0; };
function placeBuilding(type, x, y, v) {
  const b = { id: ++W.bid, type, x, y, vil: v.id, d: day() };
  W.blds.push(b); W.bld[idx(x, y)] = b.id; ephemeral.dirty.push(idx(x, y));
  if (W.bush[idx(x, y)]) { W.bush[idx(x, y)] = 0; W.berry[idx(x, y)] = 0; }
  return b;
}
const bldById = (id) => W.blds.find(b => b.id === id);
function freeSpot(v, rMin, rMax, ok = () => true) {
  for (let tries = 0; tries < 80; tries++) {
    const r = RI(rMin, rMax), a = R() * Math.PI * 2;
    const x = Math.round(v.x + Math.cos(a) * r), y = Math.round(v.y + Math.sin(a) * r);
    if (!inb(x, y)) continue; const i = idx(x, y), t = W.tile[i];
    if ((t !== T.GRASS && t !== T.SAND) || W.bld[i] >= 0 || W.farm[i] || dist(x, y, v.x, v.y) < 2) continue;
    if (W.vils.some(o => o.alive && o.x === x && o.y === y)) continue;
    if ((inb(x - 1, y) && W.bld[idx(x - 1, y)] >= 0) || (inb(x + 1, y) && W.bld[idx(x + 1, y)] >= 0)) continue;
    if (v.queue && v.queue.some(q => Math.abs(q.x - x) <= 1 && q.y === y)) continue;
    if (!ok(x, y)) continue;
    return [x, y];
  }
  return null;
}

// ---------- world creation ----------
function create(seed, teller = 'classic') {
  W = {
    v: 1, seed: seed >>> 0, rs: (seed ^ 0x5bd1e995) | 0, tick: 6 * 6, teller, branch: 1,
    pid: 0, vid: 0, bid: 0, eid: 0, sid: 0, people: [], vils: [], blds: [], events: [], sites: [], years: [], pop: [],
    weather: '맑음', active: {}, calm: 0, extinct: false
  };
  genTerrain();
  // the first humans gather where water, wood and open land meet
  let best = null, bs = -1;
  for (let k = 0; k < 600; k++) {
    const x = RI(8, MAP_W - 9), y = RI(6, MAP_H - 7); if (W.tile[idx(x, y)] !== T.GRASS) continue;
    let s = 0;
    for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
      if (!inb(x + dx, y + dy)) continue; const t = W.tile[idx(x + dx, y + dy)];
      s += t === T.WATER ? .6 : t === T.FOREST ? .8 : t === T.GRASS ? 1 : 0; if (W.bush[idx(x + dx, y + dy)]) s += 2;
    }
    if (s > bs) { bs = s; best = [x, y]; }
  }
  const v = makeVillage(best[0], best[1], { food: 14 });
  addEvent('genesis', `세계가 깨어났다. ${v.name} 근처의 들판에 최초의 사람들이 모여들었다.`, { imp: 3, v: v.id, x: v.x, y: v.y });
  const spawn = () => { for (let i = 0; i < 40; i++) { const x = v.x + RI(-3, 3), y = v.y + RI(-3, 3); if (passable(x, y)) return [x, y]; } return [v.x, v.y]; };
  const firsts = [];
  for (let c = 0; c < 3; c++) {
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
  assignJobs(v); return W;
}

// ---------- actions ----------
function setAct(p, type, tx, ty, work, data = {}) {
  const path = (tx === p.x && ty === p.y) ? [] : findPath(p.x, p.y, tx, ty);
  if (path === null) return false;
  p.path = path; p.act = { type, tx, ty, work, at: path.length === 0, data, t0: W.tick };
  return true;
}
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
  if (h) return setAct(p, 'sleep', h.x, h.y, 0);
  const fire = W.blds.find(b => b.vil === v.id && b.type === 'fire');
  const c = fire || v; const s = nearestTile(c.x, c.y, 3, (x, y) => passable(x, y) && (x !== c.x || y !== c.y) && R() < .5) || [c.x, c.y];
  return setAct(p, 'sleep', s[0], s[1], 0);
}
function actEat(p, v) {
  if (p.inv.food >= 1) { p.act = { type: 'eat', tx: p.x, ty: p.y, work: 2, at: true, data: { src: 'inv' } }; p.path = []; return true; }
  if (v.stock.food >= 1) return setAct(p, 'eat', v.x, v.y, 2, { src: 'stock' });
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
  const t = nearestTile(v.x, v.y, 18, (x, y, i) => W.tile[i] === T.FOREST && W.wood[i] > 0 && tileFree(i, p));
  if (!t) return false; reserved.set(idx(t[0], t[1]), p.id);
  return setAct(p, 'chop', t[0], t[1], has(v, 'tools') ? 6 : 9);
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
  const count = W.farm.filter(f => f && f.vil === v.id).length;
  if (count < want && s <= 1) {
    const sp = freeSpot(v, 2, 7, (x, y) => !nearWater(x, y) || R() < .5); if (sp) return [sp[0], sp[1], 'new'];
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
  for (const q of W.people) {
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
  return setAct(p, 'play', t[0], t[1], RI(4, 10));
}
function actExplore(p, v) {
  for (let k = 0; k < 12; k++) {
    const a = R() * Math.PI * 2, r = RI(14, 30), x = Math.round(v.x + Math.cos(a) * r), y = Math.round(v.y + Math.sin(a) * r);
    if (passable(x, y) && W.tile[idx(x, y)] !== T.HILL) return setAct(p, 'explore', x, y, 4);
  }
  return false;
}
function actCare(p) {
  const sick = W.people.find(q => q.alive && q.sick > 0 && !q.cared && q.vil === p.vil && q !== p && (q.partner === p.id || p.kids.includes(q.id) || q.kids.includes(p.id) || aff(p, q) >= 40));
  if (!sick) return false;
  return setAct(p, 'care', sick.x, sick.y, 8, { who: sick.id });
}

const ACT_TEXT = {
  sleep: '잠을 자는 중', eat: '밥을 먹는 중', forage: '열매를 따는 중', fish: '물고기를 잡는 중', deliver: '모은 것을 나르는 중',
  chop: '나무를 베는 중', quarry: '돌을 캐는 중', build: '집을 짓는 중', farm: '밭일을 하는 중', social: '이야기하러 가는 중',
  idle: '쉬는 중', play: '뛰어노는 중', explore: '미지의 땅을 탐험하는 중', care: '아픈 이를 돌보는 중', walk: '걷는 중'
};

function choose(p) {
  const v = vilOf(p), age = ageOf(p), adult = age >= 14, elder = age >= 60, h = hour();
  const night = h >= 21 + p.chrono || h < 5.5 + p.chrono;
  const work = h >= 7 + p.chrono && h < 18;                       // Ultima-style daily schedule
  const evening = h >= 18 && h < 21;
  const o = [];
  const add = (s, f) => { if (s > 0) o.push([s * (.85 + R() * .3), f]); };
  const invTotal = p.inv.food + p.inv.wood + p.inv.stone;
  add((night ? 90 : 0) + (p.energy < 25 ? 70 : 0) + (p.energy < 8 ? 120 : 0) - p.energy * .3, () => actSleep(p, v));
  if (p.hunger < 55) add((60 - p.hunger) * 2 + (p.hunger < 20 ? 90 : 0) + (h >= 6 && h < 8 || h >= 12 && h < 13 || h >= 18 && h < 19.5 ? 25 : 0), () => actEat(p, v));
  if (invTotal >= 1) add(invTotal >= 3 ? 95 : 45, () => actDeliver(p, v));
  if (adult && !night) {
    const pc = perCap(v), foodNeed = clamp(1 - pc / 6, -.6, 1), w = (work ? 18 : -10) + p.traits.diligent * 14 - (elder ? 20 : 0) - (p.preg ? 15 : 0);
    const job = p.job, winterSoon = seasonOf(day()) === 2 ? 15 : 0;
    add(w + 10 + foodNeed * 60 + winterSoon + (job === 'gather' ? 20 : 0) + (p.prudent ? 10 : 0), () => actForage(p, v));
    if (has(v, 'farming')) add(w + 12 + foodNeed * 30 + (job === 'farm' ? 30 : 0), () => actFarm(p, v));
    const woodNeed = clamp((v.queue.reduce((s, q) => s + (q.started ? 0 : q.wood), 0) + 10 - v.stock.wood) / 12, -.5, 1);
    add(w - 5 + woodNeed * 55 + (job === 'chop' ? 20 : 0), () => actChop(p, v));
    if (v.queue.some(q => !q.started && q.stone > v.stock.stone)) add(w + 20 + (job === 'chop' ? 10 : 0), () => actQuarry(p, v));
    if (v.queue.length) add(w + 30 + (job === 'build' ? 40 : 0), () => actBuild(p, v));
    if (job === 'explore' && (!p.lastExplore || day() - p.lastExplore > 3)) add(w + 50 + p.traits.curious * 30, () => actExplore(p, v));
    if (p.traits.kind > .45) add(30 + p.traits.kind * 40, () => actCare(p));
  }
  if (!adult && !night) add(40, () => actPlay(p, v));
  add((65 - p.social) * 1.1 + (evening ? 35 : 0) + p.traits.social * 15 - (work && adult ? 12 : 0), () => actSocial(p, v));
  add(18, () => actIdle(p, v));
  o.sort((a, b) => b[0] - a[0]);
  for (const [, f] of o) { if (f()) return; }
  p.act = { type: 'idle', tx: p.x, ty: p.y, work: 6, at: true, data: {} }; p.path = [];
}

function finishAct(p) {
  const a = p.act, v = vilOf(p); if (!a) return;
  const i = idx(a.tx, a.ty);
  if (reserved.get(i) === p.id) reserved.delete(i);
  switch (a.type) {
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
      if (W.tile[i] === T.FOREST && W.wood[i] > 0) {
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
      if (k === 'new' && !f && W.bld[i] < 0 && (W.tile[i] === T.GRASS || W.tile[i] === T.SAND)) { W.farm[i] = { vil: v.id, st: 'plowed', g: 0, tend: false }; W.bush[i] = 0; ephemeral.dirty.push(i); }
      else if (f && f.st === 'plowed' && seasonOf(day()) <= 1) { f.st = 'sown'; f.g = 0; ephemeral.dirty.push(i); }
      else if (f && f.st === 'sown') { f.tend = true; }
      else if (f && f.st === 'ripe') {
        const y = Math.round((2 + p.skill.farm * 2.5) * (1 + eraIdx(v) * .3) * (W.active.bounty ? 1.5 : 1) * (W.active.drought ? .6 : 1));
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
    case 'explore': {
      p.lastExplore = day();
      const sc = siteScore(a.tx, a.ty);
      const far = W.vils.every(o => !o.alive || dist(o.x, o.y, a.tx, a.ty) > 12);
      if (sc > 70 && far && !W.sites.some(s => dist(s.x, s.y, a.tx, a.ty) < 8)) {
        const s = { id: ++W.sid, x: a.tx, y: a.ty, score: Math.round(sc), by: p.id, d: day(), taken: false };
        W.sites.push(s); p.news.push(s.id);
        const dw = dirWord(a.tx - v.x, a.ty - v.y);
        addEvent('discover', `탐험가 ${이가(p.name)} ${dw}쪽에서 살기 좋은 땅을 발견했다.`, { imp: 2, who: [p.id], v: v.id, x: a.tx, y: a.ty });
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
    s += t === T.GRASS ? 1 : t === T.FOREST ? .9 : t === T.WATER ? .5 : t === T.SAND ? .3 : 0; if (W.bush[i]) s += 2;
  }
  return s;
}
function completeBuild(v, q, p) {
  v.queue = v.queue.filter(j => j !== q);
  if (q.type === 'upgrade') {
    const b = bldById(q.target); if (b) { b.type = 'house'; ephemeral.dirty.push(idx(b.x, b.y)); }
    addEvent('build', `${v.name}에 나무로 지은 첫 집이 섰다.`, { imp: W.blds.filter(x => x.type === 'house' && x.vil === v.id).length === 1 ? 2 : 1, who: [p.id], v: v.id, x: q.x, y: q.y });
    return;
  }
  const b = placeBuilding(q.type, q.x, q.y, v);
  if (q.type === 'hut' || q.type === 'house') {
    const fam = q.family.map(byId).filter(x => x && x.alive);
    for (const m of fam) { m.home = b.id; if (m.id === q.family[0]) life(m, `${v.name}에 우리 가족의 ${q.type === 'hut' ? '움막' : '집'}을 지음`); }
    addEvent('build', `${v.name}에 ${fam[0] ? fam[0].name + ' 가족의 ' : ''}${q.type === 'hut' ? '움막' : '집'}이 지어졌다.`, { imp: 1, who: [p.id], v: v.id, x: q.x, y: q.y });
  } else if (q.type === 'fire') addEvent('build', `${v.name} 한가운데 모닥불이 지펴졌다. 밤에도 마을이 밝다.`, { imp: 2, who: [p.id], v: v.id, x: q.x, y: q.y });
  else if (q.type === 'granary') addEvent('build', `${v.name}에 곡물 창고가 세워졌다.`, { imp: 2, who: [p.id], v: v.id, x: q.x, y: q.y });
  else if (LANDMARK_NAMES[q.type]) addEvent('build', `${v.name}에 ${LANDMARK_NAMES[q.type]}${josa(LANDMARK_NAMES[q.type], '이', '가')} 우뚝 섰다.`, { imp: 2, who: [p.id], v: v.id, x: q.x, y: q.y });
}

function interact(a, b) {
  const compat = 1 - Math.abs(a.traits.social - b.traits.social) * .5 - Math.abs(a.traits.kind - b.traits.kind) * .5;
  const stressed = a.hunger < 25 || b.hunger < 25 || a.energy < 15;
  let d;
  if (stressed && R() < .3 + (1 - a.traits.kind) * .2) {
    d = -RI(6, 14); emote(a, '💢'); emote(b, '💢');
    remember(a, `${과와(b.name)} 크게 다퉜다`, 2, b.id); remember(b, `${과와(a.name)} 크게 다퉜다`, 2, a.id);
  } else {
    d = compat * 8 - 1.5 + a.traits.kind * 3 + (R() - .5) * 4; emote(a, '…', 18); emote(b, '…', 18);
    if (R() < .15) remember(a, `${과와(b.name)} 즐겁게 이야기를 나눴다`, 1, b.id);
  }
  const [h0, h1] = addAff(a, b, d); const [g0, g1] = addAff(b, a, d * .85);
  a.social = clamp(a.social + 32, 0, 100); b.social = clamp(b.social + 28, 0, 100);
  // news travels from mouth to mouth
  for (const n of a.news) if (!b.news.includes(n) && R() < .5) b.news.push(n);
  for (const n of b.news) if (!a.news.includes(n) && R() < .5) a.news.push(n);
  if ((a.sick > 0 && !b.sick && R() < .15) || (b.sick > 0 && !a.sick && R() < .15)) { const t = a.sick ? b : a; t.sick = RI(60, 160); t.severe = R() < .2; t.harm = '역병'; }
  // heart events (Stardew style): crossing 2 and 4 hearts
  for (const lvl of [2, 4]) if (h0 < lvl && h1 >= lvl && g1 >= lvl - 1) heartEvent(a, b, lvl);
}
const PLACES = ['물가에서', '모닥불 곁에서', '들꽃 핀 언덕에서', '나무 그늘 아래서', '해 지는 들판에서'];
function heartEvent(a, b, lvl) {
  const place = has(vilOf(a), 'fire') ? pick(PLACES) : pick(PLACES.filter(x => !x.includes('모닥불')));
  const text = lvl === 2 ? `♥ ${과와(a.name)} ${b.name}, ${place} 오래 이야기를 나누며 가까워졌다.` : `♥♥ ${과와(a.name)} ${b.name}, ${place} 서로에게 가장 소중한 사람이 되었다.`;
  addEvent('heart', text, { imp: 2, who: [a.id, b.id], v: a.vil, x: a.x, y: a.y });
  remember(a, `${b.name}${josa(b.name, '과', '와')} ${place} 함께한 시간`, 3, b.id); remember(b, `${a.name}${josa(a.name, '과', '와')} ${place} 함께한 시간`, 3, a.id);
  emote(a, '♥', 40); emote(b, '♥', 40);
}

// ---------- per tick ----------
function sheltered(p) {
  if (p.home >= 0) { const h = bldById(p.home); if (h && h.x === p.x && h.y === p.y) return true; }
  return W.blds.some(b => b.type === 'fire' && dist(b.x, b.y, p.x, p.y) <= 3);
}
function updPerson(p) {
  p.fx = p.x; p.fy = p.y;
  if (p.emoteT > 0 && --p.emoteT === 0) p.emote = '';
  const sleeping = p.act && p.act.type === 'sleep' && p.act.at;
  p.hunger -= .17 * (p.preg ? 1.2 : 1) * (ageOf(p) < 14 ? .75 : 1) * (seasonOf(day()) === 3 ? (W.active.harsh ? 1.4 : 1.2) : 1);
  if (!sleeping) p.energy -= .1;
  p.social -= .035 * (.5 + p.traits.social);
  if (p.hunger <= 0) { p.hunger = 0; p.health -= .28; p.harm = '굶주림'; }
  else if (p.hunger > 35 && p.energy > 15 && !p.sick) p.health = Math.min(100, p.health + .03);
  if (p.energy < 0) p.energy = 0; if (p.social < 0) p.social = 0;
  if (p.sick > 0) { p.sick--; const frail = ageOf(p) < 6 || ageOf(p) > 55 ? 1.5 : 1; p.health -= (p.cared ? .09 : .22) * (p.severe ? 2.4 : 1) * frail; if (!p.sick) { p.cared = false; p.severe = false; remember(p, '앓던 병에서 회복했다', 2); } }
  if (seasonOf(day()) === 3 && isNight() && !sheltered(p)) { p.health -= W.active.harsh ? .14 : .05; if (p.health < 60) p.harm = '추위'; }
  if (p.health <= 0) { die(p, p.harm || '알 수 없는 이유'); return; }
  if (!p.act) choose(p);
  const a = p.act; if (!a) return;
  if (!a.at) {
    if (a.type === 'social' && W.tick % 6 === 0) {             // the friend may have moved
      const q = byId(a.data.with);
      if (!q || !q.alive) { p.act = null; return; }
      if (dist(q.x, q.y, a.tx, a.ty) > 2) { const np = findPath(p.x, p.y, q.x, q.y, 1500); if (np) { p.path = np; a.tx = q.x; a.ty = q.y; } }
      if (dist(p.x, p.y, q.x, q.y) <= 1) { a.at = true; p.path = []; }
    }
    if (p.path && p.path.length) {
      const [nx, ny] = p.path.shift();
      if (!passable(nx, ny)) { p.act = null; p.path = null; return; }
      p.dir = ny > p.y ? 0 : ny < p.y ? 3 : nx < p.x ? 1 : 2; p.x = nx; p.y = ny; p.step++; p.moved = W.tick;
      if (!p.path.length) a.at = true;
      return;
    }
    a.at = true;
  }
  if (a.type === 'sleep') {
    p.energy = Math.min(100, p.energy + .85);
    if (W.tick % 30 === 0) emote(p, 'z', 20);
    const h = hour(); if ((h >= 5.5 + p.chrono && h < 20 && p.energy > 80) || (p.energy >= 100 && !isNight()) || p.hunger < 12) finishAct(p);
    return;
  }
  if (W.tick - a.t0 > TPD * 1.5) { finishAct(p); return; }       // never get stuck
  if (--a.work <= 0) finishAct(p);
}

function die(p, cause, o = {}) {
  p.alive = false; p.died = day(); p.cause = cause; p.act = null; p.path = null;
  const v = vilOf(p), age = Math.floor(ageOf(p));
  const causes = [];
  if (cause === '굶주림' && v && v.famine) causes.push(v.famine);
  if (cause === '역병' && W.active.plague) causes.push(W.active.plague.id);
  if (cause === '추위' && W.active.harsh) causes.push(W.active.harsh.id);
  if (o.cause) causes.push(o.cause);
  const words = { '굶주림': '굶주림 끝에', '역병': '역병으로', '추위': '혹독한 추위 속에', '노환': '천수를 누리고', '부상': '부상을 이기지 못하고' };
  const isLeader = v && v.leader === p.id;
  addEvent('death', `${isLeader ? v.name + '의 지도자 ' : ''}${이가(p.name)} ${words[cause] || ''} 세상을 떠났다. (${age}세)`, { imp: isLeader ? 3 : 2, who: [p.id], v: p.vil, causes, x: p.x, y: p.y });
  life(p, `${words[cause] || ''} 세상을 떠남 (${age}세)`);
  if (v) { v.stock.food += p.inv.food; v.stock.wood += p.inv.wood; if (isLeader) v.leader = -1; v.deadPop++; }
  for (const q of W.people) {
    if (!q.alive) continue;
    const kin = q.partner === p.id || q.kids.includes(p.id) || p.kids.includes(q.id);
    if (kin || aff(q, p) >= 50) {
      q.social = Math.max(0, q.social - 30); remember(q, `${이가(p.name)} 세상을 떠났다`, kin ? 3 : 2, p.id); emote(q, '…', 40);
      if (kin) life(q, `${q.partner === p.id ? '배우자' : p.kids.includes(q.id) ? (p.sex === 'm' ? '아버지' : '어머니') : '자식'} ${을를(p.name)} 잃음`);
      if (q.partner === p.id) q.partner = -1;
    }
  }
}

// ---------- per day ----------
function newDay() {
  const d = day(), s = seasonOf(d);
  if (d % DPS === 0) {
    ephemeral.dirty.push(-1);                                      // whole map changes colour
    if (W.active.drought && d >= W.active.drought.until) { addEvent('weather', '긴 가뭄이 끝나고 마침내 비가 내렸다.', { imp: 2, causes: [W.active.drought.id] }); W.active.drought = null; }
    if (W.active.bounty && d >= W.active.bounty.until) W.active.bounty = null;
    if (s !== 3 && W.active.harsh) W.active.harsh = null;
    if (W.active.plague && d >= W.active.plague.until) W.active.plague = null;
  }
  if (d % DPY === 0 && d > 0) yearEnd(yearOf(d) - 1);
  // weather
  const rainP = [.35, .25, .3, .0][s] * (W.active.drought ? .15 : 1);
  W.weather = s === 3 ? (R() < .45 ? '눈' : R() < .5 ? '흐림' : '맑음') : R() < rainP ? (s === 1 && R() < .2 ? '폭풍' : '비') : R() < .3 ? '흐림' : '맑음';
  const rain = W.weather === '비' || W.weather === '폭풍';
  // nature regrows
  for (let i = 0; i < W.tile.length; i++) {
    if (W.bush[i] && W.berry[i] < 4) {
      const g = [.3, .28, .14, 0][s] * (rain ? 1.3 : 1) * (W.active.drought ? .25 : 1) * (W.active.bounty ? 2 : 1);
      if (R() < g) { W.berry[i]++; ephemeral.dirty.push(i); }
    }
    if (W.fish[i] < 2 && (W.fish[i] > 0 || nearWater(i % MAP_W, (i / MAP_W) | 0)) && R() < (W.active.drought ? .05 : seasonOf(day()) === 3 ? .08 : .2)) W.fish[i]++;
    if (W.stump[i] > 0 && --W.stump[i] === 0 && W.tile[i] === T.GRASS && W.bld[i] < 0 && !W.farm[i]) { setTile(i, T.FOREST); W.wood[i] = 3; }
    else if (W.tile[i] === T.FOREST && W.wood[i] < 6 && R() < .04) W.wood[i]++;
    else if (W.tile[i] === T.GRASS && !W.bush[i] && W.bld[i] < 0 && !W.farm[i] && s === 0 && R() < .0025) { W.bush[i] = 1; W.berry[i] = 1; ephemeral.dirty.push(i); }
    const f = W.farm[i];
    if (f) {
      if (f.st === 'sown') {
        const g = [10, 15, 9, 0][s] * (rain ? 1.3 : 1) * (W.active.drought ? .2 : 1) * (f.tend ? 1.25 : .8) * (W.active.bounty ? 1.3 : 1);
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
    if (age >= 55 && R() < Math.pow((age - 55) / 28, 3) * .25 + .0015) { die(p, '노환'); continue; }
    if (p.preg > 0 && --p.preg === 0) birth(p);
    if ((p.id + d) % 6 === 0) reflect(p);
    if (Math.abs(age - 14) < 1 / DPY + 1e-9 && age >= 14) { life(p, '어른이 됨'); }
  }
  if (W.active.plague) for (const p of W.people) if (p.alive && p.sick > 0 && R() < .35) {
    const q = pick(members(vilOf(p)) || []); if (q && !q.sick && q !== p) { q.sick = RI(80, 200); q.severe = R() < .25; q.harm = '역병'; }
  }
  for (const v of W.vils) if (v.alive) villageDay(v);
  courtship();
  storyteller();
  if (d % 2 === 0) { W.pop.push([d, alive().length, W.vils.filter(v => v.alive).length]); if (W.pop.length > 800) W.pop.splice(0, 2).length; }
  if (!alive().length && !W.extinct) { W.extinct = true; addEvent('end', '마지막 사람이 숨을 거두었다. 세계는 다시 고요해졌다.', { imp: 3 }); }
}

function birth(m) {
  const f = byId(m.partner) || byId(m.lastPartner);
  const v = vilOf(m);
  const c = makePerson({ x: m.x, y: m.y, vil: m.vil, parents: f ? [m, f] : [m, m], age: 0 });
  c.born = day(); c.home = m.home;
  m.kids.push(c.id); if (f) f.kids.push(c.id);
  c.rel[m.id] = 60; m.rel[c.id] = 80; if (f) { c.rel[f.id] = 60; f.rel[c.id] = 80; }
  const first = W.people.filter(p => p.vil === m.vil && p.parents.length).length === 1;
  const parents = f && f !== m ? `${과와(m.name)} ${f.name}의` : `${m.name}의`;
  addEvent('birth', `${parents} ${c.sex === 'm' ? '아들' : '딸'} ${이가(c.name)} 태어났다.`, { imp: first ? 3 : 1, who: [c.id, m.id], v: m.vil, x: m.x, y: m.y });
  life(c, `${v ? v.name + '에서 ' : ''}${parents} ${c.sex === 'm' ? '아들' : '딸'}로 태어남`);
  life(m, `${c.sex === 'm' ? '아들' : '딸'} ${c.name} 출산`); if (f) life(f, `${c.sex === 'm' ? '아들' : '딸'} ${c.name} 얻음`);
  emote(m, '♥', 40);
}
function courtship() {
  const singles = W.people.filter(p => p.alive && p.partner < 0 && ageOf(p) >= 17 && ageOf(p) < 50);
  for (const p of singles) {
    if (p.partner >= 0 || R() > .25) continue;
    let best = null, bs = 54;
    for (const q of singles) {
      if (q === p || q.partner >= 0 || q.vil !== p.vil || Math.abs(ageOf(q) - ageOf(p)) > 15) continue;
      if (p.parents.some(x => q.parents.includes(x))) continue;
      const same = q.sex === p.sex; if (same && R() > .08) continue;
      const s = Math.min(aff(p, q), aff(q, p)); if (s > bs) { bs = s; best = q; }
    }
    if (best) {
      p.partner = best.id; best.partner = p.id; p.lastPartner = best.id; best.lastPartner = p.id;
      addEvent('marry', `♥ ${과와(p.name)} ${best.name}, 평생을 함께하기로 약속했다.`, { imp: 2, who: [p.id, best.id], v: p.vil, x: p.x, y: p.y });
      life(p, `${best.name}${josa(best.name, '과', '와')} 혼인`); life(best, `${p.name}${josa(p.name, '과', '와')} 혼인`);
      emote(p, '♥', 60); emote(best, '♥', 60);
      const ph = p.home >= 0 ? p.home : best.home; if (ph >= 0) { p.home = best.home = ph; }
    }
  }
  // births
  const pop = alive().length;
  for (const p of W.people) {
    if (!p.alive || p.sex !== 'f' || p.preg || p.partner < 0) continue;
    const q = byId(p.partner); if (!q || q.sex !== 'm') continue;
    const age = ageOf(p); if (age < 18 || age > 42) continue;
    const v = vilOf(p), kids = p.kids.filter(k => byId(k)?.alive).length;
    const chance = (p.home >= 0 ? .08 : .04) * (perCap(v) >= 1.2 ? 1 : .3) * (kids >= 5 ? .2 : 1) * (pop > 150 ? .05 : 1) * (p.health > 60 ? 1 : .3);
    if (R() < chance) p.preg = 4;
  }
}
function reflect(p) {
  if (ageOf(p) < 10) return;
  const th = [];
  let best = null, bv = 39, worst = null, wv = -29;
  for (const [id, a] of Object.entries(p.rel)) { const q = byId(+id); if (!q || !q.alive) continue; if (a > bv) { bv = a; best = q; } if (a < wv) { wv = a; worst = q; } }
  if (best) th.push(`${은는(best.name)} 믿을 수 있는 사람이다.`);
  if (worst) th.push(`${과와(worst.name)}는 아무래도 맞지 않는다.`);
  const recent = p.mem.filter(m => day() - m.d < 12);
  if (recent.filter(m => m.text.includes('굶주')).length >= 1) { th.push('먹을 것을 더 모아 두어야 한다.'); p.prudent = true; }
  const loss = recent.find(m => m.text.includes('세상을 떠났다')); if (loss) th.push(`${loss.text.replace(/[이가] 세상을 떠났다$/, '')}… 보고 싶다.`);
  if (p.news.length && p.traits.curious > .55) { const s = W.sites.find(x => x.id === p.news[p.news.length - 1] && !x.taken); if (s) th.push(`${dirWord(s.x - p.x, s.y - p.y)}쪽 땅이 궁금하다.`); }
  if (!th.length) th.push(pick(['오늘도 무사히 지나갔다.', '바람 냄새가 바뀌었다.', '내일은 더 많이 거둘 수 있을까.']));
  p.thoughts = th.slice(0, 3);
}

function villageDay(v) {
  const m = members(v); v.pop = m.length;
  if (!m.length) { if (v.alive) { v.alive = false; addEvent('fall', `${v.name}에는 이제 아무도 남지 않았다.`, { imp: 3, v: v.id, causes: [v.famine].filter(Boolean), x: v.x, y: v.y }); } return; }
  assignJobs(v);
  // leader
  if (m.length >= 4 && (v.leader < 0 || !byId(v.leader)?.alive || byId(v.leader).vil !== v.id)) electLeader(v);
  // build plans
  const fams = families(v);
  for (const f of fams) {
    if (f.home >= 0) continue;
    if (v.queue.some(q => q.family && q.family.includes(f.head.id))) continue;
    const house = has(v, 'wood');
    const sp = freeSpot(v, 2, 6); if (!sp) continue;
    v.queue.push({ qid: ++W.bid * 1000, type: house ? 'house' : 'hut', x: sp[0], y: sp[1], wood: house ? 6 : 3, stone: 0, need: house ? 40 : 18, prog: 0, family: f.ids });
  }
  if (has(v, 'fire') && !W.blds.some(b => b.vil === v.id && b.type === 'fire') && !v.queue.some(q => q.type === 'fire')) {
    const sp = nearestTile(v.x, v.y, 2, (x, y, i) => (x !== v.x || y !== v.y) && (W.tile[i] === T.GRASS || W.tile[i] === T.SAND) && W.bld[i] < 0 && !W.farm[i]);
    if (sp) v.queue.push({ qid: ++W.bid * 1000, type: 'fire', x: sp[0], y: sp[1], wood: 2, stone: 0, need: 6, prog: 0 });
  }
  if (has(v, 'storage') && !W.blds.some(b => b.vil === v.id && b.type === 'granary') && !v.queue.some(q => q.type === 'granary')) {
    const sp = freeSpot(v, 2, 4); if (sp) v.queue.push({ qid: ++W.bid * 1000, type: 'granary', x: sp[0], y: sp[1], wood: 5, stone: 4, need: 40, prog: 0 });
  }
  if (has(v, 'wood') && !v.queue.some(q => q.type === 'upgrade')) {
    const hut = W.blds.find(b => b.vil === v.id && b.type === 'hut');
    if (hut) v.queue.push({ qid: ++W.bid * 1000, type: 'upgrade', target: hut.id, x: hut.x, y: hut.y, wood: 4, stone: 0, need: 24, prog: 0 });
  }
  techDay(v, m);
  const era = eraOf(v);
  if (v.era !== era) {
    if (v.era) addEvent('era', `${v.name}${josa(v.name, '이', '가')} ${ERA_NAMES[era]} 시대에 들어섰다. 사람들의 옷차림과 집이 달라지기 시작했다.`, { imp: 3, v: v.id, x: v.x, y: v.y });
    v.era = era;
  }
  const lm = LANDMARK[era], wantLm = lm ? [lm] : [];
  if (era === 'industrial' && m.length >= 10) wantLm.push('station');
  for (const t of wantLm) {
    if (W.blds.some(b => b.vil === v.id && b.type === t) || v.queue.some(q => q.type === t)) continue;
    const sp = freeSpot(v, 3, 7, (x, y) => { for (let dy = -2; dy <= 0; dy++) for (let dx = -2; dx <= 2; dx++) { if (!inb(x + dx, y + dy)) return false; const i = idx(x + dx, y + dy); if (W.bld[i] >= 0 || W.tile[i] === T.WATER || W.tile[i] === T.DEEP) return false; } return true; });
    if (sp) v.queue.push({ qid: ++W.bid * 1000, type: t, x: sp[0], y: sp[1], wood: 12, stone: 10, need: 90, prog: 0 });
  }
  famineDay(v, m);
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
function assignJobs(v) {
  const m = members(v); const adults = m.filter(p => ageOf(p) >= 14 && ageOf(p) < 62);
  for (const p of m) { const a = ageOf(p); if (a < 14) p.job = 'child'; else if (a >= 62) p.job = 'elder'; }
  const fit = (p, k) => (p.skill[k] || 0) + (k === 'explore' ? p.traits.curious + p.traits.brave : p.traits.diligent * .3) + R() * .2;
  const want = { explore: m.length >= 6 ? 1 : 0, farm: has(v, 'farming') ? Math.ceil(adults.length * .35) : 0, build: v.queue.length ? Math.min(2, Math.ceil(adults.length * .2)) : 0, chop: Math.ceil(adults.length * .2) };
  const pool = adults.filter(p => p.id !== v.leader);
  const before = new Map(pool.map(p => [p.id, p.job]));
  for (const p of pool) p.job = 'gather';
  for (const k of ['explore', 'farm', 'build', 'chop']) {
    const cands = pool.filter(p => p.job === 'gather').sort((a, b) => (before.get(b.id) === k) - (before.get(a.id) === k) || fit(b, k) - fit(a, k));
    for (let i = 0; i < want[k] && i < cands.length; i++) cands[i].job = k;
  }
  if (v.leader >= 0) { const l = byId(v.leader); if (l && l.alive) l.job = 'lead'; }
  for (const p of pool) if (before.get(p.id) && before.get(p.id) !== p.job && R() < .5) life(p, `${JOBS[p.job]}${josa(JOBS[p.job], '이', '가')} 됨`);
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
  return { gather: '넉넉한 겨울 준비', chop: '튼튼한 집에 쓸 나무 모으기', farm: '올해의 풍년', build: '마을의 집 늘리기' }[p.job] || '하루하루 살아가기';
}
function electLeader(v, not = -1) {
  const m = members(v).filter(p => ageOf(p) >= 20 && p.id !== not);
  if (!m.length) return;
  const all = members(v);
  const score = (c) => all.reduce((s, q) => s + aff(q, c), 0) + c.traits.brave * 25 + c.traits.kind * 20 + Math.min(ageOf(c), 50) * .6;
  const best = m.sort((a, b) => score(b) - score(a))[0];
  const old = v.leader; v.leader = best.id; best.job = 'lead';
  addEvent('leader', `${v.name} 사람들이 ${을를(best.name)} 지도자로 받들었다.`, { imp: 2, who: [best.id], v: v.id, x: v.x, y: v.y });
  life(best, `${v.name}의 지도자가 됨`);
  return old;
}
function techDay(v, m) {
  if (m.length < 2) return;
  const adults = m.filter(p => ageOf(p) >= 14);
  if (!adults.length) return;
  const s = seasonOf(day()), curious = adults.reduce((a, p) => a + p.traits.curious, 0) / adults.length;
  const try_ = (k, chance, cause) => {
    if (has(v, k) || R() > chance * (.6 + curious)) return;
    let r = R() * adults.reduce((a, p) => a + p.traits.curious ** 2, 0), who = adults[0];
    for (const p of adults) { r -= p.traits.curious ** 2; if (r <= 0) { who = p; break; } }
    v.tech.push(k);
    addEvent('tech', `${v.name}의 ${이가(who.name)} ${TECH[k].verb}.`, { imp: 3, who: [who.id], v: v.id, causes: cause ? [cause] : [], x: v.x, y: v.y });
    life(who, `${TECH[k].name}을(를) 처음 발견함`.replace('을(를)', josa(TECH[k].name, '을', '를'))); remember(who, `${TECH[k].name}의 비밀을 알아냈다`, 3); emote(who, '!', 50);
  };
  const age = (day() - v.founded) / DPY;
  try_('fire', s >= 2 ? .05 : .004, W.active.harsh?.id);
  if (has(v, 'fire')) try_('tools', v.woodTotal >= 40 ? .02 : .002);
  if (has(v, 'tools')) try_('wood', v.woodTotal >= 120 ? .015 : .001);
  if (has(v, 'fire') && W.vils.reduce((a, o) => Math.max(a, (day() - o.founded) / DPY), 0) >= 2) try_('farming', (perCap(v) < 2.5 ? .03 : .005) * (s <= 1 ? 1.5 : .4), v.famine || W.active.drought?.id);
  if (has(v, 'farming') && has(v, 'wood')) try_('storage', W.farm.filter(f => f && f.vil === v.id).length >= 6 ? .02 : .002);
  if (has(v, 'farming') && m.length >= 12 && v.leader >= 0) try_('writing', .006);
  // later ages come slowly: each needs the one before and a village big enough to keep the knowledge
  if (has(v, 'writing') && has(v, 'tools')) try_('masonry', v.stock.stone >= 8 ? .0016 : .0006);
  if (has(v, 'masonry') && m.length >= 10) try_('iron', .0011);
  if (has(v, 'iron') && m.length >= 14) try_('printing', .0008);
  if (has(v, 'printing') && m.length >= 14) try_('steam', v.woodTotal >= 400 ? .0008 : .0004);
  if (has(v, 'steam') && m.length >= 16) try_('electric', .0008);
  if (has(v, 'electric') && m.length >= 16) try_('computer', .0007);
  if (has(v, 'computer') && m.length >= 18) try_('ai', .0005);
  // ideas travel between friendly villages
  for (const o of W.vils) {
    if (o === v || !o.alive || relation(v, o) < 20 || dist(o.x, o.y, v.x, v.y) > 45) continue;
    for (const k of o.tech) if (!has(v, k) && R() < .04) { v.tech.push(k); addEvent('spread', `${o.name}에서 전해진 ${TECH[k].name}의 지식이 ${v.name}에 퍼졌다.`, { imp: 2, v: v.id, x: v.x, y: v.y }); }
  }
}
// what one village feels about another: a base bond, plus grudges remembered in writing or by those still alive
function relation(a, b) {
  let r = a.base[b.id] || 0;
  for (const g of a.grudges) {
    if (g.vs !== b.id) continue;
    const years = (day() - g.d) / DPY;
    const f = g.written ? .55 + .45 * Math.exp(-years / 40) : (g.wit.length ? g.wit.filter(id => byId(id)?.alive).length / g.wit.length : 0);
    r += g.amt * f;
  }
  return r;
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
    if (old) { old.job = 'gather'; remember(old, '굶주린 사람들이 나를 따르지 않게 되었다', 3); life(old, '기근 속에 지도자 자리를 잃음'); }
    electLeader(v, old ? old.id : -1);
    const cur = byId(v.leader), e = W.events[W.events.length - 1];
    if (cur && old && cur !== old && e.type === 'leader') { e.text = `굶주림에 지친 ${v.name} 사람들이 ${old.name} 대신 ${을를(cur.name)} 따르기 시작했다.`; e.causes = [v.famine]; e.imp = 3; }
  }
  // aid or raid from neighbours
  if (R() < .35) {
    for (const o of W.vils) {
      if (o === v || !o.alive || dist(o.x, o.y, v.x, v.y) > 45) continue;
      const opc = perCap(o), r = relation(o, v);
      if (r >= 25 && opc >= 3.5) {
        const amt = Math.min(12, o.stock.food * .25); o.stock.food -= amt; v.stock.food += amt;
        o.base[v.id] = (o.base[v.id] || 0) + 5; v.base[o.id] = (v.base[o.id] || 0) + 12;
        addEvent('aid', `${o.name}이(가) 굶주리는 ${v.name}에 곡식 ${Math.round(amt)}자루를 보냈다.`.replace('이(가)', josa(o.name, '이', '가')), { imp: 2, v: v.id, causes: [v.famine], x: o.x, y: o.y });
        return;
      }
      if (relation(v, o) < 8 && opc >= 2.5 && R() < .45) { raid(v, o); return; }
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
  const e = addEvent('raid', `굶주린 ${a.name} 사람들이 ${b.name}의 곳간을 습격해 곡식 ${steal}자루를 빼앗았다.`, { imp: 3, v: a.id, causes: [a.famine], who: hurt, x: b.x, y: b.y });
  for (const p of members(b)) life(p, `${a.name}의 습격을 겪음`);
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
      const a = R() * Math.PI * 2, r = RI(14, 32), x = Math.round(v.x + Math.cos(a) * r), y = Math.round(v.y + Math.sin(a) * r);
      if (!passable(x, y) || W.tile[idx(x, y)] !== T.GRASS || W.vils.some(o => o.alive && dist(o.x, o.y, x, y) < 12)) continue;
      const sc = siteScore(x, y); if (sc > bs) { bs = sc; best = [x, y]; }
    }
    target = best;
  }
  if (!target || !findPath(v.x, v.y, target[0], target[1], 6000)) return;
  if (site) site.taken = true;
  const share = Math.min(v.stock.food * .2, f.ids.length * 3); v.stock.food -= share;
  const nv = makeVillage(target[0], target[1], { tech: v.tech, parent: v.id, food: share });
  nv.base[v.id] = 30; v.base[nv.id] = 30;
  for (const id of f.ids) { const p = byId(id); p.vil = nv.id; p.home = -1; p.act = null; p.path = null; life(p, `${v.name}을(를) 떠나 ${nv.name}에 정착함`.replace('을(를)', josa(v.name, '을', '를'))); }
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
  if (!opts.length) return;
  W.calm = 0;
  const k = pick(opts), d = day(); W.cool[k] = d;
  if (k === 'drought') { const e = addEvent('drought', '하늘이 메말랐다. 긴 가뭄이 시작되었다.', { imp: 3 }); W.active.drought = { id: e.id, until: d + DPS + RI(0, 3) }; }
  if (k === 'harsh') { const e = addEvent('harsh', '북쪽에서 매서운 바람이 분다. 혹독한 겨울이 다가온다.', { imp: 3 }); W.active.harsh = { id: e.id }; }
  if (k === 'plague') {
    const e = addEvent('plague', '정체 모를 기침병이 돌기 시작했다.', { imp: 3 });
    W.active.plague = { id: e.id, until: d + DPS };
    for (const p of alive().sort(() => R() - .5).slice(0, RI(2, 4))) { p.sick = RI(90, 240); p.severe = R() < .3; p.harm = '역병'; remember(p, '열이 나고 기침이 멈추지 않는다', 2); }
  }
  if (k === 'flood') {
    let lost = 0; for (let i = 0; i < W.farm.length; i++) if (W.farm[i] && nearWaterR(i, 2) && R() < .7) { W.farm[i] = null; ephemeral.dirty.push(i); lost++; }
    const e = addEvent('flood', `강물이 넘쳐 밭 ${lost}뙈기가 물에 잠겼다.`, { imp: lost ? 3 : 2 }); W.active.flood = { id: e.id };
  }
  if (k === 'wildfire') {
    const f = []; for (let i = 0; i < W.tile.length; i++) if (W.tile[i] === T.FOREST) f.push(i);
    if (!f.length) return; let c = pick(f), burned = 0; const q = [c], seen = new Set([c]);
    while (q.length && burned < 40) { const i = q.shift(); if (W.tile[i] !== T.FOREST) continue; setTile(i, T.GRASS); W.wood[i] = 0; W.stump[i] = RI(40, 70); burned++;
      const x = i % MAP_W, y = (i / MAP_W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = idx(x + dx, y + dy); if (inb(x + dx, y + dy) && !seen.has(j) && R() < .75) { seen.add(j); q.push(j); } } }
    addEvent('wildfire', `메마른 숲에 불이 붙어 나무 ${burned}그루가 타 버렸다.`, { imp: 3, causes: [W.active.drought.id], x: c % MAP_W, y: (c / MAP_W) | 0 });
  }
}
const nearWaterR = (i, r) => { const x = i % MAP_W, y = (i / MAP_W) | 0; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (inb(x + dx, y + dy) && W.tile[idx(x + dx, y + dy)] === T.WATER) return true; return false; };
function positive(s) {
  const opts = [];
  if (cool('wanderer', 1.5)) opts.push('wanderer');
  if (s <= 2 && cool('bounty', 1.5)) opts.push('bounty', 'bounty');
  if (!opts.length) return;
  const k = pick(opts), d = day(); W.cool = W.cool || {}; W.cool[k] = d;
  if (k === 'bounty') { const e = addEvent('bounty', '들판에 열매가 주렁주렁 열렸다. 풍요로운 계절이다.', { imp: 2 }); W.active.bounty = { id: e.id, until: d + DPS }; }
  if (k === 'wanderer') {
    const vs = W.vils.filter(v => v.alive); if (!vs.length) return; const v = pick(vs);
    const n = RI(1, 2); const ps = [];
    for (let i = 0; i < n; i++) {
      const edge = nearestTile(v.x + RI(-12, 12), v.y + RI(-12, 12), 6, (x, y) => passable(x, y)) || [v.x, v.y];
      const p = makePerson({ age: RI(16, 40), x: edge[0], y: edge[1], vil: v.id }); ps.push(p);
      life(p, `먼 곳에서 떠돌다 ${v.name}에 합류함`);
      for (const q of members(v)) { q.rel[p.id] = RI(-5, 15); p.rel[q.id] = RI(0, 20); }
    }
    addEvent('wanderer', `낯선 떠돌이 ${ps.map(p => p.name).join(', ')}${ps.length > 1 ? '이' : josa(ps[0].name, '이', '가')} ${v.name}에 찾아와 함께 살기로 했다.`, { imp: 2, who: ps.map(p => p.id), v: v.id, x: v.x, y: v.y });
  }
}

// ---------- years and their names ----------
const YEAR_NAMES = { era: '새 시대의 해', drought: '마른 하늘의 해', famine: '굶주림의 해', plague: '검은 기침의 해', bounty: '황금 들판의 해', raid: '피 묻은 곡식의 해', migrate: '떠남의 해', found: '새 터의 해', flood: '넘친 강의 해', wildfire: '붉은 숲의 해', harsh: '얼어붙은 해', fall: '사라진 마을의 해', genesis: '깨어남의 해' };
function yearEnd(y) {
  const evs = W.events.filter(e => yearOf(e.d) === y && e.imp >= 2);
  const top = evs.filter(e => e.imp === 3).sort((a, b) => (b.type === 'tech') - (a.type === 'tech') || a.id - b.id);
  let name = '고요한 해', key = null;
  const tech = top.find(e => e.type === 'tech');
  const plagueDeaths = W.events.some(e => yearOf(e.d) === y && e.type === 'death' && e.text.includes('역병'));
  const bad = top.find(e => ['famine', 'raid', 'fall', 'wildfire'].includes(e.type) || (e.type === 'plague' && plagueDeaths)) || top.find(e => ['migrate', 'found'].includes(e.type));
  const pickE = bad || tech || top[0];
  if (pickE) { key = pickE.type; name = pickE.type === 'tech' ? `${Object.values(TECH).find(t => pickE.text.includes(t.verb))?.name || '발견'}의 해` : YEAR_NAMES[pickE.type] || '고요한 해'; }
  W.years.push({ y, name, pop: alive().length, vils: W.vils.filter(v => v.alive).length, key });
}

// ---------- the loop ----------
function tick() {
  if (W.extinct) { W.tick++; return; }
  W.tick++;
  if (W.tick % TPD === 0) newDay();
  for (const p of W.people) if (p.alive) updPerson(p);
}

// ---------- snapshots & branches ----------
function serialize() { return JSON.stringify(W); }
function load(json) { W = typeof json === 'string' ? JSON.parse(json) : json; reserved.clear(); ephemeral.dirty.push(-1); ephemeral.feed.length = 0; return W; }
function branchFrom(json, n) {
  load(json); W.branch = n; W.rs = (W.rs ^ (Date.now() & 0x7fffffff) ^ (n * 2654435761)) | 0;
  addEvent('branch', `— 이 시점에서 평행세계 #${n}이 갈라져 나왔다. —`, { imp: 3 });
  return W;
}

return {
  MAP_W, MAP_H, TPD, DPS, DPY, SEASONS, T, TECH, JOBS, TELLERS, ACT_TEXT, ERAS, ERA_NAMES, LANDMARK_NAMES, eraOf,
  get W() { return W; }, ephemeral,
  create, tick, serialize, load, branchFrom,
  day, hour, yearOf, seasonOf, sdayOf, dateStr, ageOf, isNight, byId, alive, members, vilOf, aff, hearts, relation, perCap, eventById, has, idx, josa
};
})();
if (typeof module !== 'undefined') module.exports = Pandora;
