// Generates hourglass levels: random cups, spouts and baffles; a solver (the game's own fluid) finds the fewest
// gravity turns that fill the tank. Keeps levels by the number of turns they really need.
// usage: node gen_hourglass.js <seedFrom> <seedTo> > out.jsonl
const F = require('./fluid.js');
const DIRS = [[0, 1], [-1, 0], [0, -1], [1, 0]];
const TW = 18, TH = 30, SEG = 2.4;
function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function clone(w) { const c = { ...w }; for (const k of ['x', 'y', 'px', 'py', 'vx', 'vy']) c[k] = w[k].slice(); return c; }
function run(w, d, secs) { const [gx, gy] = DIRS[d], dt = 1 / 120; for (let t = 0; t < secs; t += dt) F.stepWorld(w, gx, gy, dt); }
function key(w) { const c = new Uint8Array(w.TW * w.TH); for (let i = 0; i < w.n; i++) { const k = (w.y[i] | 0) * w.TW + (w.x[i] | 0); if (c[k] < 255) c[k]++; } let s = ''; for (let k = 0; k < c.length; k++) s += String.fromCharCode(65 + (c[k] >> 1)); return s; }

function make(R) {
    const G = Array.from({ length: TH }, (_, y) => Array.from({ length: TW }, (_, x) => (x === 0 || y === 0 || x === TW - 1 || y === TH - 1) ? '#' : '.'));
    const free = (x0, y0, x1, y1) => { for (let y = y0 - 1; y <= y1 + 1; y++) for (let x = x0 - 1; x <= x1 + 1; x++) { if (x < 1 || y < 1 || x > TW - 2 || y > TH - 2) return false; if (G[y][x] !== '.') return false; } return true; };
    // a cup: walls on three sides, open on `open` (0 up, 1 left, 2 down, 3 right); a spout = a gap high in one side wall
    function cup(w, h, open, fill, spout) {
        for (let tries = 0; tries < 80; tries++) {
            const x0 = 1 + Math.floor(R() * (TW - w - 3)), y0 = 1 + Math.floor(R() * (TH - h - 3)), x1 = x0 + w + 1, y1 = y0 + h + 1;
            if (!free(x0, y0, x1, y1)) continue;
            for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
                const edge = x === x0 || x === x1 || y === y0 || y === y1;
                if (!edge) { G[y][x] = fill === 'T' ? 'T' : (fill === 'W' && y >= y1 - Math.ceil(h * .85)) ? 'W' : ','; continue; }
                const side = y === y0 ? 0 : x === x0 ? 1 : y === y1 ? 2 : 3;
                const corner = (x === x0 || x === x1) && (y === y0 || y === y1);
                G[y][x] = !corner && side === open ? ',' : '#';
            }
            if (spout != null) { const sx = spout === 1 ? x0 : x1; G[y0 + 1][sx] = ','; }
            return true;
        }
        return false;
    }
    const nCups = 1 + Math.floor(R() * 3);
    if (!cup(4 + Math.floor(R() * 5), 3 + Math.floor(R() * 2), 0, 'W', R() < .5 ? (R() < .5 ? 1 : 3) : null)) return null;
    for (let i = 0; i < nCups; i++) cup(2 + Math.floor(R() * 5), 2 + Math.floor(R() * 3), Math.floor(R() * 4), null, R() < .4 ? (R() < .5 ? 1 : 3) : null);
    if (!cup(4 + Math.floor(R() * 4), 3 + Math.floor(R() * 2), Math.floor(R() * 4), 'T', null)) return null;
    const nB = Math.floor(R() * 6);
    for (let i = 0; i < nB; i++) {                                      // stray baffles
        const horiz = R() < .6, len = 3 + Math.floor(R() * 7), x = 1 + Math.floor(R() * (TW - 2)), y = 2 + Math.floor(R() * (TH - 4));
        for (let k = 0; k < len; k++) { const X = horiz ? x + k : x, Y = horiz ? y : y + k; if (X > 0 && Y > 0 && X < TW - 1 && Y < TH - 1 && G[Y][X] === '.') G[Y][X] = '#'; }
    }
    return G.map(r => r.join('').replace(/,/g, '.'));
}
// best tank share reachable with 0..4 turns (after the first fall)
function analyse(map) {
    const w0 = F.makeWorld(map); if (w0.n < 60 || w0.n > 260) return null;
    let tankTiles = 0; for (const r of map) for (const c of r) if (c === 'T') tankTiles++;
    if (tankTiles * 4 * 0.8 < w0.n * 0.45) return null;              // the tank must be able to hold a good share
    run(w0, 0, SEG);
    const best = [F.inTank(w0) / w0.n], seqAt = [[0]];
    let frontier = [{ w: w0, last: 0, seq: [0] }]; const seen = new Set([key(w0)]);
    for (let m = 1; m <= 4; m++) {
        const nf = []; let b = best[m - 1], bs = seqAt[m - 1];
        for (const s of frontier) for (let d = 0; d < 4; d++) {
            if (d === s.last) continue;
            const w = clone(s.w); run(w, d, SEG);
            const f = F.inTank(w) / w.n; if (f > b) { b = f; bs = [...s.seq, d]; }
            const k = key(w); if (seen.has(k)) continue; seen.add(k); nf.push({ w, last: d, seq: [...s.seq, d] });
        }
        best.push(b); seqAt.push(bs); frontier = nf.sort((p, q) => F.inTank(q.w) - F.inTank(p.w)).slice(0, 40);   // keep the most promising branches
        if (!frontier.length) break;
    }
    return { n: w0.n, best: best.map(v => +v.toFixed(3)), seq: seqAt.map(s => s.join('')) };
}
const [from, to] = process.argv.slice(2).map(Number);
for (let seed = from; seed < to; seed++) {
    const R = rng(seed); const map = make(R); if (!map) continue;
    const a = analyse(map); if (!a) continue;
    // how many turns does it take to get past a meaningful share?
    let moves = -1, need = 0;
    for (let m = 1; m <= 4; m++) {
        const nd = Math.min(.8, +(a.best[m] * 0.9).toFixed(2));
        if (nd >= .45 && a.best[m - 1] < nd * 0.85) { moves = m; need = nd; break; }
    }
    if (moves < 1) continue;
    console.log(JSON.stringify({ seed, moves, need, n: a.n, best: a.best, seq: a.seq[moves], map }));
}
