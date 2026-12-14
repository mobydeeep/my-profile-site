// Robot player for the school game. Picks, for every sea 1..20, the first seed the robot can clear (2 of 3 tries,
// on a phone screen and a desktop screen), and checks that the difficulty score rises from sea to sea.
// usage: node check_school.js /path/to/school.js            → prints report + "SEEDS = [...]"
const fs = require('fs');
const src = fs.readFileSync(process.argv[2], 'utf8');
const core = src.slice(src.indexOf('// <sim>'), src.indexOf('// </sim>'));
const env = new Function(core.replace(/const SEEDS[\s\S]*$/, '') + '; return { makeSea, makeSim, rng };')();
const { makeSea, makeSim, rng } = env;

function bot(S, W, H, seed) {
    const rand = rng(seed + 99);
    const sim = makeSim(S, W, H, rand);
    const cell = 18, gw = Math.ceil(W / cell), gh = Math.ceil(H / cell);
    const blocked = new Uint8Array(gw * gh);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
        const x = (i + .5) * cell, y = (j + .5) * cell;
        if (sim.R.some(([rx, ry, rr]) => Math.hypot(x - rx, y - ry) < rr + 34) || y < 70) blocked[j * gw + i] = 1;
    }
    // distance field to home over the open grid
    const D = new Int32Array(gw * gh).fill(-1), q = [];
    const hi = Math.floor(sim.hx / cell), hj = Math.floor(sim.hy / cell); D[hj * gw + hi] = 0; q.push([hi, hj]);
    for (let k = 0; k < q.length; k++) { const [i, j] = q[k]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const I = i + a, J = j + b; if (I < 0 || J < 0 || I >= gw || J >= gh || D[J * gw + I] >= 0 || blocked[J * gw + I]) continue; D[J * gw + I] = D[j * gw + i] + 1; q.push([I, J]); } }
    const next = (x, y, steps) => {
        let i = clampI(Math.floor(x / cell), gw), j = clampI(Math.floor(y / cell), gh);
        for (let s = 0; s < steps; s++) {
            let best = null, bd = D[j * gw + i] < 0 ? 1e9 : D[j * gw + i];
            for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const I = i + a, J = j + b; if (I < 0 || J < 0 || I >= gw || J >= gh) continue; const d = D[J * gw + I]; if (d >= 0 && d < bd) { bd = d; best = [I, J]; } }
            if (!best) break; [i, j] = best;
        }
        return [(i + .5) * cell, (j + .5) * cell];
    };
    const clampI = (v, n) => Math.max(0, Math.min(n - 1, v));
    let t = 0;
    const dt = 1 / 60;
    while (t < 150 && !sim.done) {
        const live = sim.live(); let cx = 0, cy = 0; live.forEach(f => { cx += f.x; cy += f.y; }); cx /= live.length || 1; cy /= live.length || 1;
        let [tx, ty] = next(cx, cy, 5);
        // wait for a shark that is about to cross our way, step back from it
        let danger = null, dd = 1e9;
        for (const s of sim.sharks) { const d = Math.min(Math.hypot(s.x - tx, s.y - ty), Math.hypot(s.x - cx, s.y - cy)); if (d < dd) { dd = d; danger = s; } }
        if (danger && dd < sim.u * .3) { const ax = cx - danger.x, ay = cy - danger.y, al = Math.hypot(ax, ay) || 1; tx = cx + ax / al * 60; ty = cy + ay / al * 60; }
        sim.step(dt, t, [tx, ty]); t += dt;
    }
    return { win: sim.done === 'win', saved: sim.saved, eaten: sim.eaten, time: +t.toFixed(1) };
}
const score = (S) => +(S.need / S.fish * 10 + S.sharks.reduce((a, s) => a + s.sp * 25 + (s.chase ? 3 : 0), 0) + S.rocks.length * .6).toFixed(2);

const seeds = [], rows = []; let prev = 0, ok = true;
for (let n = 1; n <= 20; n++) {
    let picked = null;
    for (let seed = 1; seed <= 60 && !picked; seed++) {
        const S = makeSea(n, seed), sc = score(S);
        if (sc <= prev * 1.02) continue;                                          // must be harder than the sea before
        const runs = [[390, 844, 1], [390, 844, 2], [1280, 800, 3]].map(([W, H, s]) => bot(S, W, H, s));
        if (runs.filter(r => r.win).length >= 2 && runs[0].win) picked = { seed, S, sc, runs };
    }
    if (!picked) { ok = false; rows.push(`${n}: NO SEED FOUND`); seeds.push(1); continue; }
    prev = picked.sc; seeds.push(picked.seed);
    const P = picked.S;
    rows.push(`${String(n).padStart(2)}  seed ${String(picked.seed).padStart(2)}  score ${picked.sc.toFixed(2).padStart(6)}  fish ${P.fish} need ${P.need} rocks ${P.rocks.length} sharks ${P.sharks.length} (hunters ${P.sharks.filter(s => s.chase).length})  robot: ` + picked.runs.map(r => `${r.win ? 'WIN' : 'lose'} ${r.saved}/${P.need} ${r.time}s`).join(' | '));
}
console.log(rows.join('\n'));
console.log(ok ? 'all 20 seas cleared by the robot, difficulty rises every sea' : 'FAILED');
console.log('SEEDS = ' + JSON.stringify(seeds));
