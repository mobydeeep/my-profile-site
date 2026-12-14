// <sim> fluid core (copied into hourglass.js). Units: 1 = one tile. Particle-based fluid with double density relaxation.
function makeWorld(map, seed = 1) {
    const TH = map.length, TW = map[0].length;
    const wall = new Uint8Array(TW * TH), tank = new Uint8Array(TW * TH);
    const xs = [], ys = [];
    let s = seed >>> 0 || 1; const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
    for (let ty = 0; ty < TH; ty++) for (let tx = 0; tx < TW; tx++) {
        const ch = map[ty][tx], k = ty * TW + tx;
        if (ch === '#') wall[k] = 1;
        if (ch === 'T') tank[k] = 1;
        if (ch === 'W') for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { xs.push(tx + .25 + a * .5 + (rnd() - .5) * .04); ys.push(ty + .25 + b * .5 + (rnd() - .5) * .04); }
    }
    const n = xs.length;
    const w = {
        TW, TH, wall, tank, n,
        x: Float32Array.from(xs), y: Float32Array.from(ys), px: new Float32Array(n), py: new Float32Array(n),
        vx: new Float32Array(n), vy: new Float32Array(n), rho: new Float32Array(n),
        head: new Int32Array(TW * TH), next: new Int32Array(n)
    };
    return w;
}
const FL = { H: 0.9, R0: 1.0, K: 900, KN: 2200, G: 38, VMAX: 22, PR: 0.16, VISC: 0.06 };
function isWall(w, tx, ty) { return tx < 0 || ty < 0 || tx >= w.TW || ty >= w.TH || w.wall[ty * w.TW + tx]; }
function stepWorld(w, gx, gy, dt) {
    const { n, x, y, px, py, vx, vy, head, next, TW, TH } = w, H = FL.H, H2 = H * H;
    for (let i = 0; i < n; i++) {
        vx[i] += gx * FL.G * dt; vy[i] += gy * FL.G * dt;
        px[i] = x[i]; py[i] = y[i];
        x[i] += vx[i] * dt; y[i] += vy[i] * dt;
    }
    // buckets per tile
    head.fill(-1);
    for (let i = 0; i < n; i++) { const tx = Math.min(TW - 1, Math.max(0, x[i] | 0)), ty = Math.min(TH - 1, Math.max(0, y[i] | 0)), k = ty * TW + tx; next[i] = head[k]; head[k] = i; }
    const dt2 = dt * dt;
    for (let i = 0; i < n; i++) {
        const xi = x[i], yi = y[i], tx = xi | 0, ty = yi | 0;
        let rho = 0, rhoN = 0;
        for (let b = ty - 1; b <= ty + 1; b++) { if (b < 0 || b >= TH) continue; for (let a = tx - 1; a <= tx + 1; a++) { if (a < 0 || a >= TW) continue;
            for (let j = head[b * TW + a]; j >= 0; j = next[j]) { if (j === i) continue; const dx = x[j] - xi, dy = y[j] - yi, d2 = dx * dx + dy * dy; if (d2 >= H2) continue; const q = 1 - Math.sqrt(d2) / H; rho += q * q; rhoN += q * q * q; } } }
        w.rho[i] = rho;
        const P = FL.K * (rho - FL.R0), PN = FL.KN * rhoN;
        let ox = 0, oy = 0;
        for (let b = ty - 1; b <= ty + 1; b++) { if (b < 0 || b >= TH) continue; for (let a = tx - 1; a <= tx + 1; a++) { if (a < 0 || a >= TW) continue;
            for (let j = head[b * TW + a]; j >= 0; j = next[j]) { if (j === i) continue; const dx = x[j] - xi, dy = y[j] - yi, d2 = dx * dx + dy * dy; if (d2 >= H2 || d2 < 1e-9) continue;
                const d = Math.sqrt(d2), q = 1 - d / H, D = dt2 * (P * q + PN * q * q) * 0.5, ux = dx / d, uy = dy / d;
                x[j] += ux * D; y[j] += uy * D; ox -= ux * D; oy -= uy * D;
                // a little viscosity: neighbours drift together, which is what makes it slosh as one body
                const rvx = vx[j] - vx[i], rvy = vy[j] - vy[i], inward = rvx * ux + rvy * uy;
                if (inward < 0) { const I = FL.VISC * q * inward * 0.5; vx[i] += ux * I; vy[i] += uy * I; vx[j] -= ux * I; vy[j] -= uy * I; }
            } } }
        x[i] += ox; y[i] += oy;
    }
    // walls: push particles out of solid tiles, then rebuild velocity from the move
    const r = FL.PR;
    for (let i = 0; i < n; i++) {
        for (let it = 0; it < 2; it++) {
            const tx = Math.floor(x[i]), ty = Math.floor(y[i]);
            for (let b = ty - 1; b <= ty + 1; b++) for (let a = tx - 1; a <= tx + 1; a++) {
                if (!isWall(w, a, b)) continue;
                const cx = Math.max(a, Math.min(a + 1, x[i])), cy = Math.max(b, Math.min(b + 1, y[i]));
                let dx = x[i] - cx, dy = y[i] - cy; const d = Math.hypot(dx, dy);
                if (d >= r) continue;
                if (d < 1e-6) {                                            // centre inside the block: leave by the nearest open face
                    const opts = [[a - r, y[i], !isWall(w, a - 1, b), x[i] - a], [a + 1 + r, y[i], !isWall(w, a + 1, b), a + 1 - x[i]], [x[i], b - r, !isWall(w, a, b - 1), y[i] - b], [x[i], b + 1 + r, !isWall(w, a, b + 1), b + 1 - y[i]]].filter(o => o[2]).sort((p, q) => p[3] - q[3]);
                    if (opts.length) { x[i] = opts[0][0]; y[i] = opts[0][1]; }
                    continue;
                }
                x[i] = cx + dx / d * r; y[i] = cy + dy / d * r;
            }
        }
        let nvx = (x[i] - px[i]) / dt, nvy = (y[i] - py[i]) / dt;
        const sp = Math.hypot(nvx, nvy); if (sp > FL.VMAX) { nvx *= FL.VMAX / sp; nvy *= FL.VMAX / sp; }
        vx[i] = nvx * 0.999; vy[i] = nvy * 0.999;
    }
}
function inTank(w) { let c = 0; for (let i = 0; i < w.n; i++) { const tx = w.x[i] | 0, ty = w.y[i] | 0; if (tx >= 0 && ty >= 0 && tx < w.TW && ty < w.TH && w.tank[ty * w.TW + tx]) c++; } return c; }
// </sim>
if (typeof module !== 'undefined') module.exports = { makeWorld, stepWorld, inTank, FL, isWall };
