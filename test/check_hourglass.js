// Replays a solution for every level with the fluid code embedded in hourglass.js (seed 1, like the game).
const src = require('fs').readFileSync(process.argv[2] || 'hourglass.js', 'utf8');
const core = src.slice(src.indexOf('// <sim>'), src.indexOf('// </sim>'));
const { makeWorld, stepWorld, inTank } = new Function(core + '; return { makeWorld, stepWorld, inTank };')();
const LV = eval(src.match(/const LEVELS = (\[[\s\S]*?\n    \]);/)[1]);
const DIRS = [[0, 1], [-1, 0], [0, -1], [1, 0]], names = ['↓', '←', '↑', '→'], SEG = 2.4;
const run = (w, d) => { const [gx, gy] = DIRS[d]; for (let t = 0; t < SEG; t += 1 / 120) stepWorld(w, gx, gy, 1 / 120); };
function solve(L) {                                       // breadth-first over gravity turns, up to 4
    const w0 = makeWorld(L.map, 1), need = Math.ceil(w0.n * L.need); run(w0, 0);
    if (inTank(w0) >= need) return [0];
    let fr = [{ w: w0, seq: [0] }];
    for (let m = 1; m <= 4; m++) {
        const nf = [];
        for (const s of fr) for (let d = 0; d < 4; d++) {
            if (d === s.seq[s.seq.length - 1]) continue;
            const w = { ...s.w }; for (const k of ['x', 'y', 'px', 'py', 'vx', 'vy']) w[k] = s.w[k].slice();
            run(w, d); if (inTank(w) >= need) return [...s.seq, d];
            nf.push({ w, seq: [...s.seq, d] });
        }
        fr = nf.sort((a, b) => inTank(b.w) - inTank(a.w)).slice(0, 40);
    }
    return null;
}
let all = true;
LV.forEach((L, i) => { const s = solve(L); if (!s) all = false; console.log(String(i + 1).padStart(2), L.en.padEnd(15), 'need', L.need, s ? 'solved in ' + (s.length - 1) + ' turns ' + s.map(d => names[d]).join('') : 'NOT SOLVED'); });
console.log(all ? 'all 20 levels solvable' : 'FAILED');
