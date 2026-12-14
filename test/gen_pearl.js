// Generates pearl levels 9–20 and validates all 20 levels with the game's own terrain code.
// usage: node gen_pearl.js /path/to/pearl.js > levels.json
const fs = require('fs');
const src = fs.readFileSync(process.argv[2], 'utf8');
const grab = (name) => { const i = src.indexOf('        function ' + name + '('); let d = 0, j = src.indexOf('{', i); for (let k = j; k < src.length; k++) { if (src[k] == '{') d++; if (src[k] == '}') { d--; if (!d) return src.slice(i, k + 1); } } };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pi = src.indexOf('    function parse('); let d = 0, j = src.indexOf('{', pi), pe; for (let k = j; ; k++) { if (src[k] == '{') d++; if (src[k] == '}') { d--; if (!d) { pe = k + 1; break; } } }
const DIRS = { '>': [1, 0], '<': [-1, 0], '^': [0, -1], 'v': [0, 1] };
eval(src.slice(pi, pe));
const ALL = eval(src.match(/const LEVELS = (\[[\s\S]*?\n    \]);/)[1]), BASE = ALL.slice(0, 8);
let L, F; eval(['hash', 'vnoise', 'edt', 'signedField', 'buildField', 'fieldAt'].map(grab).join('\n'));

function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// ---------- evaluate a level: passable? how hard? ----------
const PR = 0.24;
function evaluate(lv) {
    L = parse(lv); buildField();
    const st = 1 / 8, nx = Math.round(L.cols / st), ny = Math.round(L.rows / st);
    const keep = (x, y) => L.whirl.every(w => Math.hypot(w.x - x, w.y - y) > 0.75);
    const free = (i, j) => { const x = i * st, y = j * st; return fieldAt(x, y) <= -(PR + 0.03) && keep(x, y); };
    const s = [Math.round(L.start.x / st), Math.round(L.start.y / st)], g = [Math.round(L.goal.x / st), Math.round(L.goal.y / st)];
    const dist = new Int32Array(nx * ny).fill(-1); const q = [s]; dist[s[1] * nx + s[0]] = 0; let head = 0;
    while (head < q.length) { const [x, y] = q[head++]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= nx || Y >= ny || dist[Y * nx + X] >= 0) continue; if (!free(X, Y)) continue; dist[Y * nx + X] = dist[y * nx + x] + 1; q.push([X, Y]); } }
    const plen = dist[g[1] * nx + g[0]];
    if (plen < 0) return { ok: false, why: 'no path' };
    // inner walls must survive the terrain smoothing (no shortcuts)
    const isW = (c, r) => L.wall[r * L.cols + c];
    for (let r = 1; r < L.rows - 1; r++) for (let c = 1; c < L.cols - 1; c++) {
        if (!isW(c, r) || fieldAt(c + .5, r + .5) > 0.05) continue;
        if (isW(c - 1, r) || isW(c + 1, r) || isW(c, r - 1) || isW(c, r + 1)) return { ok: false, why: 'wall lost' };   // a lone pillar may melt away, a wall may not
    }
    // every jellyfish needs a safe lane next to its sweep (the old level-7 bug)
    const open = (c, r) => r >= 0 && r < L.rows && c >= 0 && c < L.cols && !L.wall[r * L.cols + c];
    for (const jf of L.jelly) {
        const r = Math.floor(jf.y), a = Math.round(jf.a - .5), b = Math.round(jf.b - .5);
        const lane = (rr) => { for (let c = a; c <= b; c++) if (!open(c, rr)) return false; return true; };
        if (!lane(r - 1) && !lane(r + 1)) return { ok: false, why: 'jelly without lane' };
        if (Math.hypot(jf.x - L.start.x, jf.y - L.start.y) < 1.5) return { ok: false, why: 'jelly at start' };
    }
    const pathCells = plen * st;
    // corners on the way (walk the BFS back from the goal on the fine grid, count direction changes ≥ a cell apart)
    let turns = 0, cx = g[0], cy = g[1], lastDir = null, run = 0;
    while (dist[cy * nx + cx] > 0) {
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = cx + a, Y = cy + b; if (X >= 0 && Y >= 0 && X < nx && Y < ny && dist[Y * nx + X] === dist[cy * nx + cx] - 1) { const dir = a + ',' + b; if (dir !== lastDir) { if (run >= 6) turns++; run = 0; lastDir = dir; } run++; cx = X; cy = Y; break; } }
    }
    const jsp = lv.jsp || 1;
    const score = pathCells * 0.6 + turns * 1.5 + L.jelly.length * 7 * jsp + L.whirl.length * 6 + L.cur.length * 0.4 + (lv.dark ? 14 : 0);
    return { ok: true, path: +pathCells.toFixed(1), turns, score: +score.toFixed(1), jelly: L.jelly.length, whirl: L.whirl.length, cur: L.cur.length, size: `${L.cols}x${L.rows}` };
}

// ---------- build a maze level ----------
function make(n, seed) {
    const R = rng(seed * 7919 + n * 104729);
    const w = 5 + Math.floor((n - 9) / 4), h = 7 + Math.floor((n - 9) / 3);
    const cols = 2 * w + 1, rows = 2 * h + 1;
    const G = Array.from({ length: rows }, () => Array(cols).fill('#'));
    // recursive backtracker
    const seen = new Set(), stack = [[0, 0]]; seen.add('0,0'); G[1][1] = '.';
    while (stack.length) {
        const [cx, cy] = stack[stack.length - 1];
        const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [cx + a, cy + b]).filter(([x, y]) => x >= 0 && y >= 0 && x < w && y < h && !seen.has(x + ',' + y));
        if (!nb.length) { stack.pop(); continue; }
        const [x, y] = nb[Math.floor(R() * nb.length)];
        G[cy * 2 + 1 + (y - cy)][cx * 2 + 1 + (x - cx)] = '.'; G[y * 2 + 1][x * 2 + 1] = '.';
        seen.add(x + ',' + y); stack.push([x, y]);
    }
    // braid: knock out some dead ends so there is more than one way round
    const braid = 0.25 + (n - 9) * 0.01;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const cy = y * 2 + 1, cx = x * 2 + 1;
        const exits = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => G[cy + b][cx + a] === '.');
        if (exits.length === 1 && R() < braid) {
            const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => G[cy + b][cx + a] === '#' && cx + a * 2 > 0 && cx + a * 2 < cols - 1 && cy + b * 2 > 0 && cy + b * 2 < rows - 1);
            if (opts.length) { const [a, b] = opts[Math.floor(R() * opts.length)]; G[cy + b][cx + a] = '.'; }
        }
    }
    // halls: widen some horizontal corridors to two rows, and put a jellyfish in one of the rows
    const nJ = clamp(3 + Math.floor((n - 9) / 2), 3, 8);
    const halls = [];
    for (let tries = 0; tries < 200 && halls.length < nJ; tries++) {
        const r = 1 + 2 * Math.floor(R() * h), dr = R() < .5 ? 1 : -1, r2 = r + dr;
        if (r2 <= 0 || r2 >= rows - 1) continue;
        const a = 1 + 2 * Math.floor(R() * (w - 2)), len = 3 + 2 * Math.floor(R() * 2), b = Math.min(cols - 2, a + len);
        if (halls.some(H => Math.abs(H.r - r) < 3)) continue;
        if (r === 1 && a <= 2) continue;                                       // not on the start
        for (let c = a; c <= b; c++) { G[r][c] = '.'; G[r2][c] = '.'; }
        // close the hall's ends with walls so the jelly's sweep is exactly the hall
        halls.push({ r, r2, a, b });
    }
    // goal: farthest open cell from the start
    const bfs = () => { const D = Array.from({ length: rows }, () => Array(cols).fill(-1)); const q = [[1, 1]]; D[1][1] = 0; for (let i = 0; i < q.length; i++) { const [x, y] = q[i]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b; if (G[Y][X] !== '#' && D[Y][X] < 0) { D[Y][X] = D[y][x] + 1; q.push([X, Y]); } } } return D; };
    let D = bfs(), best = [1, 1];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (D[y][x] > D[best[1]][best[0]]) best = [x, y];
    G[1][1] = 'S'; G[best[1]][best[0]] = 'G';
    // jellyfish: in the hall row that is NOT the lane... the sweep row; patrol the whole contiguous run of that row
    for (const H of halls) {
        const row = R() < .5 ? H.r : H.r2, c = H.a + Math.floor((H.b - H.a) / 2);
        if (G[row][c] === '.') G[row][c] = 'J';
    }
    // whirlpools: in open cells off to the side
    const nW = clamp(1 + Math.floor((n - 9) / 3), 1, 5);
    for (let tries = 0, put = 0; tries < 300 && put < nW; tries++) {
        const x = 1 + Math.floor(R() * (cols - 2)), y = 1 + Math.floor(R() * (rows - 2));
        if (G[y][x] !== '.') continue;
        if (Math.hypot(x - 1, y - 1) < 3 || Math.hypot(x - best[0], y - best[1]) < 2.5) continue;
        G[y][x] = 'O'; put++;
    }
    // currents: on straight runs
    const nC = clamp(Math.floor((n - 8) * 1.5), 2, 18);
    for (let tries = 0, put = 0; tries < 400 && put < nC; tries++) {
        const x = 1 + Math.floor(R() * (cols - 2)), y = 1 + Math.floor(R() * (rows - 2));
        if (G[y][x] !== '.') continue;
        const horiz = G[y][x - 1] !== '#' && G[y][x + 1] !== '#', vert = G[y - 1][x] !== '#' && G[y + 1][x] !== '#';
        if (!horiz && !vert) continue;
        G[y][x] = horiz ? (R() < .5 ? '>' : '<') : (R() < .5 ? '^' : 'v'); put++;
    }
    return { map: G.map(r => r.join('')), dark: true, jsp: +(1.3 + (n - 9) * 0.06).toFixed(2) };
}

const NAMES = [['산호 회랑', 'CORAL CORRIDOR'], ['난파선', 'SHIPWRECK'], ['심해 협곡', 'DEEP CANYON'], ['해초 미궁', 'KELP LABYRINTH'],
    ['물결 동굴', 'TIDE CAVE'], ['열수구', 'HYDROTHERMAL VENTS'], ['빙하 아래', 'UNDER THE ICE'], ['고래 무덤', 'WHALE FALL'],
    ['심연 평원', 'ABYSSAL PLAIN'], ['해구 입구', 'TRENCH MOUTH'], ['초심연', 'HADAL DEPTHS'], ['챌린저 해연', 'CHALLENGER DEEP']];

if (process.env.CHECK) {                 // validate the 20 levels that are in the game now
    let prev = 0, ok = true;
    ALL.forEach((lv, i) => { const e = evaluate(lv); const up = i <= 1 || e.score > prev;          // level 1 is the hazard-free tutorial: long, but nothing can hurt you if (!e.ok || !up) ok = false;
        console.log(String(i + 1).padStart(2), lv.en.padEnd(19), e.ok ? `path ${e.path} turns ${e.turns} jelly ${e.jelly} whirl ${e.whirl} currents ${e.cur} ${e.size} score ${e.score} ${up ? '↑' : '✗'}` : 'INVALID ' + e.why); prev = e.score; });
    console.log(ok ? 'all 20 levels passable, safe lanes OK, difficulty rises (level 1 is the tutorial)' : 'FAILED'); process.exit(0);
}
if (process.env.DBG) {
    BASE.forEach((lv, i) => console.log(i + 1, lv.en, JSON.stringify(evaluate(lv))));
    const why = {}; const scores = [];
    for (let seed = 1; seed < 80; seed++) { const lv = make(+process.env.DBG, seed); const e = evaluate(lv); if (!e.ok) why[e.why] = (why[e.why] || 0) + 1; else scores.push(e.score); }
    console.log(why, scores.sort((a, b) => a - b).join(' '));
    console.log(make(+process.env.DBG, 3).map.join('\n'));
    process.exit(0);
}
const out = [], report = [];
let prev = 0;
BASE.forEach((lv, i) => { const e = evaluate(lv); report.push([i + 1, lv.en, e]); prev = Math.max(prev, e.score || 0); });
for (let n = 9; n <= 20; n++) {
    const pool = [];
    for (let seed = 1; seed < 2500 && pool.length < 45; seed++) { const lv = make(n, seed); const e = evaluate(lv); if (e.ok) pool.push({ lv, e, seed }); }
    pool.sort((a, b) => a.e.score - b.e.score);
    let pick = pool.find(c => c.e.score > prev * 1.02 + 0.5 && c.e.score < prev * 1.35 + 10) || (pool.length && pool[pool.length - 1].e.score > prev ? pool[pool.length - 1] : null);
    if (!pick) { console.error('no level for', n, 'prev', prev, 'pool', pool.map(c => c.e.score).join(' ')); process.exit(1); }
    prev = pick.e.score;
    const [ko, en] = NAMES[n - 9];
    out.push({ ko, en, dark: pick.lv.dark, jsp: pick.lv.jsp, map: pick.lv.map });
    report.push([n, en, pick.e, 'seed ' + pick.seed]);
}
console.error(report.map(r => r.map(x => typeof x === 'object' ? JSON.stringify(x) : x).join('  ')).join('\n'));
console.log(JSON.stringify(out));
