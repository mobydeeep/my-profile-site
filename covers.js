/* MOBYDEEEP covers: generative cover art for each work, in the site's ocean palette.
 * Same art is used on the cards, on each work's own page (/w/<id>/) and in its share image (og/<id>.png).
 * Each work gets its own variation, seeded from its id; the motif follows its category.
 *   MDCover.svg(item)          -> <svg> string (1200 x 630, scales to fit)
 *   MDCover.label(item)        -> short English category label
 * Works in the browser (window.MDCover) and in Node (require('./covers.js')).
 */
(function (root) {
    const W = 1200, H = 630;

    function seedOf(str) {
        let h = 2166136261;
        for (const ch of String(str)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
        return h >>> 0;
    }
    function rng(seed) {                                    // mulberry32
        let a = seed || 1;
        return () => {
            a |= 0; a = a + 0x6D2B79F5 | 0;
            let t = Math.imul(a ^ a >>> 15, 1 | a);
            t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
            return ((t ^ t >>> 14) >>> 0) / 4294967296;
        };
    }
    const PALETTES = [
        ['#06122a', '#1f4f94', '#8dbcf0'],
        ['#0b1d3a', '#2f6fc4', '#dce8ff'],
        ['#0a1630', '#3a5fa8', '#a9c8f5'],
        ['#081428', '#24508f', '#9fd0ff'],
        ['#0d1b36', '#4f8fdc', '#e6f0ff']
    ];
    const LABELS = { rail: 'SIMULATION', work: 'TOOL', game: 'GAME', app: 'WEB APP', film: 'SCREENPLAY' };
    const label = (it) => LABELS[it.cat] || String(it.cat || 'WORK').toUpperCase();
    const f = (n) => Math.round(n * 10) / 10;

    // ---------- motifs ----------
    const motifs = {
        // constellation over a quiet moon
        game(r, c) {
            let s = '';
            const mx = 760 + r() * 280, my = 120 + r() * 200, mr = 120 + r() * 70;
            s += `<circle cx="${f(mx)}" cy="${f(my)}" r="${f(mr)}" fill="${c[2]}" opacity=".08"/>`;
            s += `<circle cx="${f(mx)}" cy="${f(my)}" r="${f(mr)}" fill="none" stroke="${c[2]}" stroke-opacity=".35" stroke-width="1.2"/>`;
            s += `<circle cx="${f(mx + mr * .35)}" cy="${f(my - mr * .1)}" r="${f(mr * .92)}" fill="${c[0]}" opacity=".55"/>`;
            for (let i = 0; i < 90; i++) s += `<circle cx="${f(r() * W)}" cy="${f(r() * H)}" r="${f(.6 + r() * 1.4)}" fill="#fff" opacity="${f(.15 + r() * .5)}"/>`;
            const n = 7 + Math.floor(r() * 4);
            const pts = Array.from({ length: n }, (_, i) => [120 + (i / n) * 860 + r() * 60, 160 + r() * 330]);
            s += `<polyline points="${pts.map(p => p.map(f).join(',')).join(' ')}" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.4"/>`;
            if (pts.length > 5) s += `<line x1="${f(pts[2][0])}" y1="${f(pts[2][1])}" x2="${f(pts[5][0])}" y2="${f(pts[5][1])}" stroke="#fff" stroke-opacity=".25" stroke-width="1.2"/>`;
            for (const [x, y] of pts) s += `<circle cx="${f(x)}" cy="${f(y)}" r="9" fill="${c[2]}" opacity=".18"/><circle cx="${f(x)}" cy="${f(y)}" r="3.4" fill="#fff"/>`;
            return s;
        },
        // ocean currents: stacked flowing lines
        app(r, c) {
            let s = '';
            const n = 18, amp = 26 + r() * 30, freq = .004 + r() * .004, ph = r() * 6;
            for (let i = 0; i < n; i++) {
                const y0 = 90 + i * (470 / n), a = amp * (0.4 + 0.6 * Math.sin(i / n * Math.PI));
                let d = `M -20 ${f(y0)}`;
                for (let x = 0; x <= W + 40; x += 40) d += ` L ${x} ${f(y0 + Math.sin(x * freq + ph + i * .35) * a)}`;
                s += `<path d="${d}" fill="none" stroke="${i % 5 === 2 ? c[2] : '#fff'}" stroke-opacity="${f(.12 + (i % 5 === 2 ? .35 : .1))}" stroke-width="${i % 5 === 2 ? 2 : 1.2}"/>`;
            }
            for (let k = 0; k < 3; k++) {
                const i = 2 + k * 5, x = 200 + r() * 800, y0 = 90 + i * (470 / n);
                const y = y0 + Math.sin(x * freq + ph + i * .35) * amp * (0.4 + 0.6 * Math.sin(i / n * Math.PI));
                s += `<circle cx="${f(x)}" cy="${f(y)}" r="16" fill="${c[2]}" opacity=".2"/><circle cx="${f(x)}" cy="${f(y)}" r="5" fill="#fff"/>`;
            }
            return s;
        },
        // floating stack of cards with rows
        work(r, c) {
            let s = '';
            const cx = 640 + r() * 260, cy = 300 + r() * 40;
            for (let i = 3; i >= 0; i--) {
                const x = cx - 230 + i * 34, y = cy - 150 - i * 30, rot = -8 + i * 3 + r() * 2;
                s += `<g transform="rotate(${f(rot)} ${f(x + 200)} ${f(y + 130)})">`;
                s += `<rect x="${f(x)}" y="${f(y)}" width="400" height="260" rx="26" fill="${i === 0 ? c[1] : c[0]}" fill-opacity="${i === 0 ? .55 : .35}" stroke="#fff" stroke-opacity="${f(.18 + (3 - i) * .1)}" stroke-width="1.3"/>`;
                if (i === 0) {
                    s += `<circle cx="${f(x + 46)}" cy="${f(y + 52)}" r="12" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="2"/><path d="M${f(x + 40)} ${f(y + 52)} l5 5 l9 -10" fill="none" stroke="#fff" stroke-width="2"/>`;
                    for (let k = 0; k < 4; k++) s += `<rect x="${f(x + 78)}" y="${f(y + 44 + k * 44)}" width="${f(150 + r() * 160)}" height="10" rx="5" fill="#fff" opacity="${k ? .22 : .6}"/>`;
                }
                s += `</g>`;
            }
            return s;
        },
        // tracks running into the distance, splitting at switches
        rail(r, c) {
            let s = '';
            const vx = 820 + r() * 160, vy = 170 + r() * 50;
            for (let i = -4; i <= 4; i++) {
                const bx = vx + i * 260, by = H + 40;
                s += `<line x1="${f(vx + i * 6)}" y1="${f(vy)}" x2="${f(bx)}" y2="${by}" stroke="#fff" stroke-opacity="${f(.12 + (i % 2 ? 0 : .18))}" stroke-width="1.4"/>`;
            }
            for (let k = 1; k < 16; k++) {
                const t = Math.pow(k / 16, 1.8), y = vy + (H + 40 - vy) * t, w = 40 + 1100 * t;
                s += `<line x1="${f(vx - w)}" y1="${f(y)}" x2="${f(vx + w)}" y2="${f(y)}" stroke="#fff" stroke-opacity="${f(.04 + t * .1)}" stroke-width="1"/>`;
            }
            const sx = vx - 120 - r() * 120;
            s += `<path d="M ${f(vx - 6)} ${f(vy + 60)} C ${f(vx - 40)} ${f(vy + 200)}, ${f(sx)} ${f(vy + 260)}, ${f(sx - 200)} ${H + 40}" fill="none" stroke="${c[2]}" stroke-opacity=".65" stroke-width="2.4"/>`;
            s += `<circle cx="${f(vx)}" cy="${f(vy)}" r="60" fill="${c[2]}" opacity=".18"/><circle cx="${f(vx)}" cy="${f(vy)}" r="6" fill="#fff"/>`;
            return s;
        },
        // rings and ticks: a clock, or sonar
        film(r, c) {
            let s = '';
            const cx = 800 + r() * 160, cy = 300;
            [210, 160, 110].forEach((rr, i) => { s += `<circle cx="${f(cx)}" cy="${cy}" r="${rr}" fill="none" stroke="#fff" stroke-opacity="${f(.5 - i * .12)}" ${i === 1 ? 'stroke-dasharray="3 10"' : ''} stroke-width="1.3"/>`; });
            for (let k = 0; k < 60; k++) { const a = k / 60 * Math.PI * 2, l = k % 5 ? 8 : 18; s += `<line x1="${f(cx + Math.cos(a) * 210)}" y1="${f(cy + Math.sin(a) * 210)}" x2="${f(cx + Math.cos(a) * (210 - l))}" y2="${f(cy + Math.sin(a) * (210 - l))}" stroke="#fff" stroke-opacity=".45"/>`; }
            s += `<path d="M ${f(cx)} ${cy - 150} V ${cy} L ${f(cx - 95)} ${cy + 55}" fill="none" stroke="#fff" stroke-width="3"/>`;
            for (let k = 0; k < 3; k++) s += `<line x1="40" y1="${470 + k * 14}" x2="1160" y2="${470 + k * 14}" stroke="#fff" stroke-opacity=".3"/>`;
            return s;
        }
    };

    // ---------- motifs made for specific works (new works fall back to their category) ----------
    const byId = {
        // a cabin window over a night city
        'night-flight'(r, c) {
            let s = '';
            for (let i = 0; i < 70; i++) s += `<circle cx="${f(r() * W)}" cy="${f(r() * 300)}" r="${f(.5 + r() * 1.3)}" fill="#fff" opacity="${f(.2 + r() * .5)}"/>`;
            s += `<path d="M0 470 Q 600 430 1200 470 L1200 630 L0 630 Z" fill="${c[0]}" opacity=".75"/>`;
            for (let i = 0; i < 160; i++) { const x = r() * W, y = 470 + r() * 150; s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(.8 + r() * 1.8)}" fill="${r() < .7 ? '#ffd9a0' : '#fff'}" opacity="${f(.35 + r() * .6)}"/>`; }
            const wx = 700, wy = 70, ww = 330, wh = 470;
            s += `<rect x="${wx - 26}" y="${wy - 26}" width="${ww + 52}" height="${wh + 52}" rx="${(ww + 52) / 2.2}" fill="none" stroke="#dce8ff" stroke-opacity=".22" stroke-width="40"/>`;
            s += `<rect x="${wx}" y="${wy}" width="${ww}" height="${wh}" rx="${ww / 2.2}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="2"/>`;
            s += `<path d="M ${wx + 60} ${wy + 90} Q ${wx + 40} ${wy + 220} ${wx + 70} ${wy + 330}" stroke="#fff" stroke-opacity=".25" stroke-width="6" fill="none" stroke-linecap="round"/>`;
            s += `<path d="M120 200 C 360 120, 520 160, 640 120" fill="none" stroke="#fff" stroke-opacity=".45" stroke-dasharray="2 10" stroke-width="2" stroke-linecap="round"/>`;
            s += `<circle cx="640" cy="120" r="4" fill="#ffd9a0"/>`;
            return s;
        },
        // choices floating up, one of them picked
        mwohae(r, c) {
            let s = '';
            const n = 16, pick = Math.floor(r() * n);
            for (let i = 0; i < n; i++) {
                const w = 110 + r() * 120, x = 60 + r() * (W - 180 - w), y = 60 + r() * 470, on = i === pick;
                s += `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="44" rx="22" fill="${on ? '#fff' : c[2]}" fill-opacity="${on ? .95 : f(.06 + r() * .1)}" stroke="#fff" stroke-opacity="${on ? 0 : .28}"/>`;
                if (on) s += `<rect x="${f(x - 10)}" y="${f(y - 10)}" width="${f(w + 20)}" height="64" rx="32" fill="none" stroke="#fff" stroke-opacity=".5"/><circle cx="${f(x + 24)}" cy="${f(y + 22)}" r="7" fill="${c[1]}"/>`;
            }
            return s;
        },
        // a little village: houses with lit windows, paths of the people walking between them
        pandora(r, c) {
            let s = '';
            s += `<path d="M0 470 L1200 430 L1200 630 L0 630 Z" fill="${c[0]}" opacity=".5"/>`;
            const hs = [];
            for (let i = 0; i < 9; i++) {
                const x = 100 + i * 115 + r() * 30, b = 470 - i * 4 + r() * 20, w = 70 + r() * 30, h = 50 + r() * 40;
                hs.push([x + w / 2, b]);
                s += `<path d="M${f(x)} ${f(b)} V${f(b - h)} L${f(x + w / 2)} ${f(b - h - 36)} L${f(x + w)} ${f(b - h)} V${f(b)} Z" fill="${c[0]}" fill-opacity=".7" stroke="#fff" stroke-opacity=".35" stroke-width="1.3"/>`;
                s += `<rect x="${f(x + w / 2 - 9)}" y="${f(b - h + 14)}" width="18" height="18" rx="3" fill="#ffd9a0" opacity="${f(.4 + r() * .6)}"/>`;
            }
            for (let k = 0; k < 5; k++) {
                const a = hs[Math.floor(r() * hs.length)], b2 = hs[Math.floor(r() * hs.length)];
                s += `<path d="M${f(a[0])} ${f(a[1] + 12)} Q ${f((a[0] + b2[0]) / 2)} ${f(560 + r() * 50)} ${f(b2[0])} ${f(b2[1] + 12)}" fill="none" stroke="#fff" stroke-opacity=".3" stroke-dasharray="1 9" stroke-width="2.4" stroke-linecap="round"/>`;
            }
            for (let k = 0; k < 7; k++) s += `<circle cx="${f(100 + r() * 1000)}" cy="${f(500 + r() * 90)}" r="4" fill="#fff" opacity=".85"/>`;
            s += `<circle cx="1040" cy="120" r="46" fill="#fff" opacity=".12"/>`;
            return s;
        },
        // balloons and splashes
        'water-balloon'(r, c) {
            let s = '';
            for (let i = 0; i < 6; i++) {
                const x = 140 + r() * 920, y = 120 + r() * 360, rr = 30 + r() * 50;
                for (let k = 1; k <= 3; k++) s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rr + k * 26)}" fill="none" stroke="#fff" stroke-opacity="${f(.28 - k * .07)}" stroke-width="1.3"/>`;
                s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rr)}" fill="${c[2]}" fill-opacity=".28" stroke="#fff" stroke-opacity=".6"/>`;
                s += `<circle cx="${f(x - rr * .35)}" cy="${f(y - rr * .35)}" r="${f(rr * .18)}" fill="#fff" opacity=".7"/>`;
            }
            return s;
        },
        // a stopwatch closing in on the target
        'timing-game'(r, c) {
            const cx = 860, cy = 315, R = 210, tgt = .62 + r() * .2, now = tgt - .03;
            const pt = (k, rr) => [cx + Math.sin(k * 2 * Math.PI) * rr, cy - Math.cos(k * 2 * Math.PI) * rr];
            let s = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${c[0]}" fill-opacity=".35" stroke="#fff" stroke-opacity=".35" stroke-width="1.4"/>`;
            for (let k = 0; k < 60; k++) { const [x1, y1] = pt(k / 60, R - 6), [x2, y2] = pt(k / 60, R - (k % 5 ? 16 : 30)); s += `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="#fff" stroke-opacity="${k % 5 ? .3 : .7}" stroke-width="${k % 5 ? 1 : 2}"/>`; }
            const [ax, ay] = pt(now, R - 46);
            s += `<path d="M ${cx} ${cy - R + 46} A ${R - 46} ${R - 46} 0 ${now > .5 ? 1 : 0} 1 ${f(ax)} ${f(ay)}" fill="none" stroke="${c[2]}" stroke-width="10" stroke-linecap="round" opacity=".8"/>`;
            const [tx, ty] = pt(tgt, R + 22);
            s += `<circle cx="${f(tx)}" cy="${f(ty)}" r="9" fill="#ffd9a0"/>`;
            const [hx, hy] = pt(now, R - 70);
            s += `<line x1="${cx}" y1="${cy}" x2="${f(hx)}" y2="${f(hy)}" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="10" fill="#fff"/>`;
            s += `<rect x="${cx - 26}" y="${cy - R - 52}" width="52" height="26" rx="8" fill="#fff" opacity=".6"/>`;
            return s;
        },
        // an isometric yard: blocks and a track in 3D
        'korail-3d'(r, c) {
            let s = '';
            const ox = 760, oy = 170, u = 46;
            const iso = (x, y, z = 0) => [ox + (x - y) * u, oy + (x + y) * u * .5 - z * u];
            for (let i = 0; i <= 8; i++) {
                const [a1, b1] = iso(i, 0), [a2, b2] = iso(i, 8), [c1, d1] = iso(0, i), [c2, d2] = iso(8, i);
                s += `<line x1="${f(a1)}" y1="${f(b1)}" x2="${f(a2)}" y2="${f(b2)}" stroke="#fff" stroke-opacity=".12"/><line x1="${f(c1)}" y1="${f(d1)}" x2="${f(c2)}" y2="${f(d2)}" stroke="#fff" stroke-opacity=".12"/>`;
            }
            const [t1, t2] = [iso(0, 4.2), iso(8, 4.2)], [t3, t4] = [iso(0, 4.8), iso(8, 4.8)];
            s += `<line x1="${f(t1[0])}" y1="${f(t1[1])}" x2="${f(t2[0])}" y2="${f(t2[1])}" stroke="${c[2]}" stroke-width="2.5"/><line x1="${f(t3[0])}" y1="${f(t3[1])}" x2="${f(t4[0])}" y2="${f(t4[1])}" stroke="${c[2]}" stroke-width="2.5"/>`;
            const box = (x, y, w, d, h, op) => {
                const p = (a, b, z) => iso(a, b, z).map(f).join(',');
                return `<polygon points="${p(x, y, h)} ${p(x + w, y, h)} ${p(x + w, y + d, h)} ${p(x, y + d, h)}" fill="#fff" fill-opacity="${op}"/>` +
                    `<polygon points="${p(x, y + d, 0)} ${p(x + w, y + d, 0)} ${p(x + w, y + d, h)} ${p(x, y + d, h)}" fill="${c[1]}" fill-opacity=".85"/>` +
                    `<polygon points="${p(x + w, y, 0)} ${p(x + w, y + d, 0)} ${p(x + w, y + d, h)} ${p(x + w, y, h)}" fill="${c[0]}" fill-opacity=".85"/>`;
            };
            s += box(1, 3.9, 2.4, 1.2, .9, .55) + box(3.8, 3.9, 2.4, 1.2, .9, .4) + box(2, 1, 1, 1, 1.6, .25);
            const [px, py] = iso(6.8, 6.4);
            s += `<circle cx="${f(px)}" cy="${f(py - 22)}" r="9" fill="#ffd9a0"/><line x1="${f(px)}" y1="${f(py - 12)}" x2="${f(px)}" y2="${f(py + 10)}" stroke="#ffd9a0" stroke-width="4" stroke-linecap="round"/>`;
            return s;
        },
        // a planned route: numbered steps on a node graph
        'auto-shunting'(r, c) {
            let s = '';
            const nodes = Array.from({ length: 14 }, () => [480 + r() * 640, 90 + r() * 450]);
            for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
                const d = Math.hypot(nodes[i][0] - nodes[j][0], nodes[i][1] - nodes[j][1]);
                if (d < 190) s += `<line x1="${f(nodes[i][0])}" y1="${f(nodes[i][1])}" x2="${f(nodes[j][0])}" y2="${f(nodes[j][1])}" stroke="#fff" stroke-opacity=".14"/>`;
            }
            const route = [...nodes].sort((a, b) => a[0] - b[0]).filter((_, i) => i % 2 === 0);
            s += `<polyline points="${route.map(p => p.map(f).join(',')).join(' ')}" fill="none" stroke="${c[2]}" stroke-width="3" stroke-linejoin="round"/>`;
            for (const [x, y] of nodes) s += `<circle cx="${f(x)}" cy="${f(y)}" r="5" fill="#fff" opacity=".45"/>`;
            route.forEach(([x, y], i) => { s += `<circle cx="${f(x)}" cy="${f(y)}" r="16" fill="${c[0]}" stroke="${c[2]}" stroke-width="2.5"/><text x="${f(x)}" y="${f(y + 5)}" text-anchor="middle" font-family="Montserrat, sans-serif" font-size="14" font-weight="600" fill="#fff">${i + 1}</text>`; });
            return s;
        },
        // a maze, the cursor now and its echo from five seconds ago
        'time-echo'(r, c) {
            let s = '';
            const x0 = 560, y0 = 90, cw = 56, cols = 10, rows = 8;
            s += `<rect x="${x0 - 8}" y="${y0 - 8}" width="${cols * cw + 16}" height="${rows * cw + 16}" rx="18" fill="${c[0]}" fill-opacity=".35" stroke="#fff" stroke-opacity=".25"/>`;
            for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
                const x = x0 + i * cw, y = y0 + j * cw, k = r();
                if (k < .38) s += `<line x1="${x}" y1="${y}" x2="${x + cw}" y2="${y}" stroke="#fff" stroke-opacity=".55" stroke-width="5" stroke-linecap="round"/>`;
                else if (k < .72) s += `<line x1="${x}" y1="${y}" x2="${x}" y2="${y + cw}" stroke="#fff" stroke-opacity=".55" stroke-width="5" stroke-linecap="round"/>`;
            }
            const cur = (x, y, sc, fill, stroke, dash) => `<path transform="translate(${x} ${y}) scale(${sc})" d="M-8 -13 L-8 19 L1 12 L9 28 L17 24 L10 9 L23 8 Z" fill="${fill}" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"${dash ? ' stroke-dasharray="5 4"' : ''}/>`;
            const ax = x0 + cw * 2.5, ay = y0 + cw * 5.5, bx = x0 + cw * 7.5, by = y0 + cw * 2.5;
            s += `<path d="M ${ax} ${ay} C ${ax + 80} ${ay - 160}, ${bx - 140} ${by + 140}, ${bx} ${by}" fill="none" stroke="#ff7a85" stroke-opacity=".7" stroke-width="3" stroke-dasharray="3 9" stroke-linecap="round"/>`;
            for (let k = 1; k <= 3; k++) s += `<circle cx="${ax}" cy="${ay}" r="${18 + k * 16}" fill="none" stroke="#fff" stroke-opacity="${(.5 - k * .13).toFixed(2)}" stroke-dasharray="4 7"/>`;
            s += cur(ax, ay, 1.7, 'rgba(255,255,255,.75)', c[0], true);
            s += `<circle cx="${bx}" cy="${by}" r="40" fill="#ff5a68" opacity=".18"/>` + cur(bx, by, 1.8, '#ff5a68', '#fff');
            s += `<text x="${ax + 22}" y="${ay - 34}" font-family="Montserrat, sans-serif" font-size="18" font-weight="600" fill="#fff" opacity=".8" letter-spacing="2">T−5s</text>`;
            return s;
        },
        // a checklist
        todo(r, c) {
            let s = `<rect x="620" y="70" width="460" height="490" rx="34" fill="${c[0]}" fill-opacity=".45" stroke="#fff" stroke-opacity=".3"/>`;
            for (let k = 0; k < 6; k++) {
                const y = 130 + k * 72, done = k < 3;
                s += `<rect x="670" y="${y}" width="34" height="34" rx="10" fill="${done ? '#fff' : 'none'}" fill-opacity=".9" stroke="#fff" stroke-opacity=".7" stroke-width="2"/>`;
                if (done) s += `<path d="M678 ${y + 17} l8 8 l14 -16" fill="none" stroke="${c[1]}" stroke-width="3"/>`;
                s += `<rect x="726" y="${y + 12}" width="${f(140 + r() * 170)}" height="10" rx="5" fill="#fff" opacity="${done ? .25 : .6}"/>`;
            }
            return s;
        },
        // branches and commits
        github(r, c) {
            let s = '';
            const lanes = [250, 330, 410];
            s += `<line x1="60" y1="${lanes[1]}" x2="1140" y2="${lanes[1]}" stroke="#fff" stroke-opacity=".6" stroke-width="3"/>`;
            for (let b = 0; b < 4; b++) {
                const x0 = 140 + b * 240 + r() * 40, x1 = x0 + 160 + r() * 80, ly = lanes[b % 2 ? 2 : 0];
                s += `<path d="M${f(x0)} ${lanes[1]} C ${f(x0 + 40)} ${lanes[1]}, ${f(x0 + 30)} ${ly}, ${f(x0 + 70)} ${ly} L ${f(x1 - 70)} ${ly} C ${f(x1 - 30)} ${ly}, ${f(x1 - 40)} ${lanes[1]}, ${f(x1)} ${lanes[1]}" fill="none" stroke="${c[2]}" stroke-opacity=".7" stroke-width="2.5"/>`;
                s += `<circle cx="${f((x0 + x1) / 2)}" cy="${ly}" r="9" fill="${c[0]}" stroke="${c[2]}" stroke-width="3"/>`;
            }
            for (let x = 90; x < 1140; x += 120 + Math.floor(r() * 40)) s += `<circle cx="${x}" cy="${lanes[1]}" r="11" fill="${c[0]}" stroke="#fff" stroke-width="3"/>`;
            return s;
        }
    };

    function svg(it, opts = {}) {
        const id = String(it.id || it.name || 'x');
        const r = rng(seedOf(id));
        const c = PALETTES[seedOf(id + '#p') % PALETTES.length];
        const uid = 'cv' + seedOf(id).toString(36);
        const motif = byId[id] || motifs[it.cat] || motifs.film;
        const gx = f(20 + r() * 60), gy = f(10 + r() * 50);
        return `<svg class="cover-art" viewBox="0 0 ${W} ${H}" preserveAspectRatio="${opts.fit || 'xMidYMid slice'}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${String(it.name || '').replace(/[<>"&]/g, '')}">
<defs>
<linearGradient id="${uid}b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></linearGradient>
<radialGradient id="${uid}g" cx="${gx}%" cy="${gy}%" r="70%"><stop offset="0" stop-color="${c[2]}" stop-opacity=".38"/><stop offset="1" stop-color="${c[2]}" stop-opacity="0"/></radialGradient>
<linearGradient id="${uid}v" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="#020817" stop-opacity="0"/><stop offset="1" stop-color="#020817" stop-opacity=".55"/></linearGradient>
</defs>
<rect width="${W}" height="${H}" fill="url(#${uid}b)"/>
<rect width="${W}" height="${H}" fill="url(#${uid}g)"/>
${motif(r, c)}
<rect width="${W}" height="${H}" fill="url(#${uid}v)"/>
</svg>`;
    }

    const api = { svg, label };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.MDCover = api;
})(typeof window !== 'undefined' ? window : globalThis);
