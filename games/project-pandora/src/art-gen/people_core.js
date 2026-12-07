/* PandoraPeople — 무한 주민 생성기 (시대·성별·나이·직업·고유번호 → 걷기 스프라이트 + 표정 초상화)
 * 순수 JS. 브라우저와 Node 모두에서 동작. DATA 는 빌드 때 채워진다.
 *   const g = PandoraPeople.genome({era:'medieval', sex:'f', age:'adult', job:'merchant', seed:1234});
 *   const sheet = PandoraPeople.spriteCanvas(g);      // 48x96, 3프레임 x 4방향(아래,왼,오른,위)
 *   const face  = PandoraPeople.portraitCanvas(g,'happy'); // 32x32
 */
(function (root) {
  "use strict";
  const DATA = /*__PEOPLE_DATA__*/ null;

  // ---------- rng ----------
  function rng(seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  const chance = (r, p) => r() < p;

  // ---------- colour ops (python 과 같은 반올림) ----------
  const OUT = [40, 28, 38, 255];
  const shade = (c, f = 0.72) => [Math.floor(c[0] * f), Math.floor(c[1] * f), Math.floor(c[2] * f)];
  const light = (c, f) => c.slice(0, 3).map(v => Math.floor(v + (255 - v) * f));
  const SICK = [150, 200, 150];
  const sick = c => c.slice(0, 3).map((v, i) => Math.floor(v * 0.8 + SICK[i] * 0.2));
  function applyOp(c, op) {
    const [k, f] = op;
    if (k === "id") return c.slice(0, 3);
    if (k === "shade") return shade(c, f);
    if (k === "light") return light(c, f);
    if (k === "sick") return sick(c);
    if (k === "sickshade") return shade(sick(c), f);
  }

  // ---------- palettes / wardrobe ----------
  const SKINS = [[255, 226, 198], [250, 214, 176], [236, 190, 146], [226, 172, 124], [196, 140, 100], [172, 112, 76], [128, 84, 60]];
  const HAIR = [[34, 30, 34], [44, 36, 40], [58, 44, 40], [92, 62, 42], [120, 78, 44], [150, 96, 60], [196, 92, 54], [212, 180, 96], [230, 210, 150]];
  const GRAY = [[200, 200, 206], [220, 220, 224], [176, 176, 182], [236, 236, 240]];
  const NEON_HAIR = [[220, 110, 200], [90, 220, 230], [230, 230, 240], [150, 120, 240], [110, 230, 150]];
  const FUR = [[156, 110, 66], [176, 132, 84], [130, 96, 62], [196, 170, 130], [110, 84, 60]];
  const ERAS = ["stone", "ancient", "medieval", "industrial", "modern", "future"];
  const ERA_NAMES = { stone: "원시", ancient: "고대", medieval: "중세", industrial: "근대", modern: "현대", future: "미래" };

  const WARDROBE = {
    stone: {
      cloth: FUR, pants: null, boots: [[110, 74, 44], [90, 60, 40]], acc: [[230, 220, 200]], acc2: [[110, 74, 44], [80, 56, 40]],
      always: ["fur"], hairM: [["messy", 0.7], ["short", 0.3]], hairF: [["long", 0.8], ["messy", 0.2]],
      beardM: 0.4, head: [], extra: [],
    },
    ancient: {
      cloth: [[244, 240, 226], [236, 224, 196], [214, 196, 160], [230, 214, 186]], pants: null,
      boots: [[150, 100, 60], [170, 120, 74]], acc: [[110, 160, 70], [200, 170, 70]],
      acc2: [[190, 60, 50], [60, 110, 170], [130, 70, 140], [60, 140, 90], [220, 170, 60]],
      always: [], hairM: [["short", 1]], hairF: [["bun", 0.5], ["long", 0.5]], beardM: 0.35,
      head: [["laurel", 0.15]], extra: [["sash", 0.6]], robeF: 0.9, robeElder: 1,
    },
    medieval: {
      cloth: [[76, 118, 186], [186, 72, 58], [88, 150, 104], [120, 82, 168], [96, 160, 176], [214, 168, 64], [128, 106, 84], [150, 110, 150], [170, 120, 80]],
      pants: [[88, 78, 70], [96, 80, 60], [64, 92, 150], [84, 76, 66], [110, 90, 70]],
      boots: [[78, 52, 40], [60, 44, 36]], acc: [[232, 200, 112], [150, 98, 58], [84, 150, 112], [70, 120, 96]],
      acc2: [[196, 64, 56], [236, 226, 206], [244, 196, 72], [60, 110, 170]],
      always: [], hairM: [["short", 0.6], ["spiky", 0.2], ["messy", 0.2]], hairF: [["long", 0.55], ["bun", 0.3], ["short", 0.15]],
      beardM: 0.3, head: [["hat", 0.12], ["cap", 0.1], ["headband", 0.08], ["hood", 0.08]],
      headF: [["ribbon", 0.25], ["bonnet", 0.08], ["hood", 0.08]], extra: [["apron", 0.15]], robeF: 0.5,
    },
    industrial: {
      cloth: [[70, 66, 80], [56, 60, 90], [96, 110, 140], [110, 60, 60], [80, 90, 70], [140, 60, 80], [60, 80, 110]],
      pants: [[56, 54, 62], [70, 66, 60], [50, 50, 58], [90, 84, 74]], boots: [[30, 28, 32], [50, 40, 34]],
      acc: [[40, 38, 44], [80, 74, 66], [186, 204, 232], [236, 226, 200]], acc2: [[150, 40, 40], [80, 74, 66], [140, 60, 80], [200, 180, 120]],
      always: [], hairM: [["short", 0.8], ["bald", 0.05], ["messy", 0.15]], hairF: [["bun", 0.6], ["long", 0.4]], beardM: 0.35,
      head: [["tophat", 0.25], ["cap", 0.35]], headF: [["bonnet", 0.5]], extra: [["vest", 0.5]], extraF: [], robeF: 0.9,
    },
    modern: {
      cloth: [[240, 240, 236], [236, 120, 110], [90, 140, 220], [250, 210, 90], [120, 200, 140], [60, 60, 70], [200, 120, 200], [120, 130, 146], [250, 160, 80]],
      pants: [[64, 90, 150], [50, 50, 60], [190, 170, 130], [90, 96, 110], [40, 60, 100]],
      boots: [[240, 240, 240], [220, 80, 70], [40, 40, 46], [90, 140, 220]], acc: [[80, 120, 170], [40, 40, 46], [220, 80, 70]], acc2: [[240, 240, 240], [250, 210, 90]],
      always: [], hairM: [["short", 0.85], ["spiky", 0.1], ["bald", 0.05]], hairF: [["long", 0.6], ["bun", 0.2], ["short", 0.2]], beardM: 0.15,
      head: [["cap", 0.15], ["hoodie", 0.18]], headF: [["hoodie", 0.12]], extra: [["tshirt", 0.7], ["sneakers", 0.75], ["glasses", 0.2], ["backpack", 0.15]],
    },
    future: {
      cloth: [[196, 204, 216], [60, 64, 90], [236, 240, 246], [40, 44, 60], [150, 160, 200]],
      pants: [[160, 168, 184], [48, 50, 72], [210, 216, 226], [30, 32, 48]], boots: [[70, 76, 96], [30, 32, 48], [120, 130, 150]],
      acc: [[200, 210, 230]], acc2: [[80, 230, 240], [250, 120, 220], [110, 240, 160], [250, 200, 80]],
      always: ["glow"], hairM: [["short", 0.7], ["spiky", 0.2], ["bald", 0.1]], hairF: [["bun", 0.4], ["long", 0.4], ["short", 0.2]], beardM: 0.08,
      head: [["visor", 0.35]], extra: [], neonHair: 0.5,
    },
  };

  const JOBS = {
    farmer: { ancient: ["laurel"], medieval: ["hat"], industrial: ["cap"], modern: ["cap"], future: [], stone: [] },
    crafter: { all: ["apron"] },
    healer: { medieval: ["cross", "hood"], industrial: ["cross"], modern: ["cross"], future: ["cross"], ancient: ["sash"], robe: true },
    merchant: { f: ["ribbon"], industrial: ["vest"], medieval: [] },
    scholar: { industrial: ["glasses"], modern: ["glasses"], future: ["visor"], robe: true },
    worker: { industrial: ["cap"], modern: ["cap"] },
    explorer: { medieval: ["hood"], modern: ["backpack", "cap"], future: ["visor"], industrial: ["cap"] },
    leader: { all: ["crown"] },
  };

  const NAMES = {
    stone: { m: ["우르", "가로", "타크", "보른", "카이", "무르", "도간", "라쿠"], f: ["아라", "니아", "솔라", "에야", "미루", "타나", "유나", "카야"] },
    ancient: { m: ["마르쿠스", "티투스", "레온", "다리오", "니코", "클레온", "세토", "아몬"], f: ["리비아", "헬레나", "아리아", "네페르", "클로에", "율리아", "다프네", "이시스"] },
    medieval: { m: ["데이빗", "톰", "한스", "울프", "에릭", "롤랑", "고든", "베른"], f: ["안나", "미라", "엘사", "마틸다", "로즈", "이다", "헤다", "마리"] },
    industrial: { m: ["에드워드", "찰스", "아서", "헨리", "윌리엄", "프레드", "조지", "알버트"], f: ["에밀리", "샬럿", "에블린", "그레이스", "클라라", "앨리스", "도라", "메이"] },
    modern: { m: ["민준", "지훈", "도윤", "서준", "현우", "제이크", "노아", "리오"], f: ["서연", "지우", "하은", "수아", "민서", "엠마", "소피", "유나"] },
    future: { m: ["제노", "카이론", "오리온", "벡터", "녹스", "에이온", "릭스", "시온"], f: ["노바", "루나", "아이라", "베가", "제니스", "릴리스", "에코", "세라"] },
  };

  // 스프라이트 스타일을 덧입히는 순서 (머리 → 몸 → 얼굴 → 모자)
  const ORDER = ["long", "messy", "spiky", "bun", "bald", "fur", "sash", "vest", "tshirt", "apron", "robe", "cross", "glow",
    "sneakers", "backpack", "beard", "glasses", "visor", "hat", "cap", "tophat", "bonnet", "hood", "laurel", "ribbon", "headband", "crown"];
  const HAIR_STYLES = ["long", "messy", "spiky", "bun", "bald"];
  const HEADWEAR = ["hat", "cap", "tophat", "bonnet", "hood", "laurel", "ribbon", "headband", "visor"];

  function weighted(r, list) { // [[name,p],...] 독립 확률 중 첫 성공 (없으면 null)
    for (const [n, p] of list) if (chance(r, p)) return n;
    return null;
  }

  function genome(opts = {}) {
    const era = opts.era || "medieval";
    const sex = opts.sex || "m";
    const age = opts.age || "adult";
    const seed = opts.seed == null ? Math.floor(Math.random() * 1e9) : opts.seed;
    const r = rng(seed * 2654435761 + ERAS.indexOf(era) * 97 + (sex === "f" ? 7 : 3) + age.length);
    const W = WARDROBE[era];
    const styles = new Set(W.always);
    const skin = pick(r, SKINS);
    let hair = pick(r, HAIR);
    if (era === "future" && chance(r, W.neonHair || 0)) hair = pick(r, NEON_HAIR);
    if (age === "elder") hair = pick(r, GRAY);
    const cloth = pick(r, W.cloth);
    const pants = W.pants ? pick(r, W.pants) : (sex === "m" || age === "child" ? skin : shade(cloth, 0.9));
    let acc = pick(r, W.acc), acc2 = pick(r, W.acc2);
    // hair style
    const hs = sex === "f" ? weighted(r, W.hairF) || W.hairF[0][0] : weighted(r, W.hairM) || W.hairM[0][0];
    if (hs !== "short") styles.add(hs);
    if (sex === "m" && age === "elder" && chance(r, 0.4)) { styles.delete("messy"); styles.delete("spiky"); styles.add("bald"); }
    if (sex === "m" && age !== "child" && chance(r, age === "elder" ? Math.max(0.5, W.beardM) : W.beardM)) styles.add("beard");
    // headwear
    let head = weighted(r, (sex === "f" && W.headF) ? W.headF : W.head);
    if (age === "child" && head === "tophat") head = null;
    if (head === "hoodie") { styles.add("hood"); acc = shade(cloth, 0.95); }
    else if (head) styles.add(head);
    if (head === "visor" && styles.has("bald")) {/* android-ish */ }
    for (const [n, p] of (sex === "f" && W.extraF) ? W.extraF : W.extra) if (chance(r, p)) styles.add(n);
    if (sex === "f" && chance(r, W.robeF || 0)) styles.add("robe");
    if (age === "elder" && chance(r, W.robeElder || 0)) styles.add("robe");
    // job hints
    const J = JOBS[opts.job];
    if (J) {
      for (const s of (J.all || []).concat(J[era] || [], sex === "f" && era !== "stone" ? (J.f || []) : [])) styles.add(s);
      if (J.robe && era !== "stone" && era !== "modern") styles.add("robe");
      if (opts.job === "farmer" && era === "medieval") { acc = [232, 200, 112]; acc2 = [196, 64, 56]; }
    }
    if (styles.has("hat") || styles.has("tophat") || styles.has("visor") || styles.has("hood") || styles.has("bonnet")) {
      ["headband", "ribbon", "laurel", "cap"].forEach(s => styles.delete(s));
    }
    if (styles.has("hat")) { ["tophat", "bonnet", "hood", "visor"].forEach(s => styles.delete(s)); }
    if (styles.has("crown")) HEADWEAR.forEach(s => styles.delete(s));
    if (age === "child") styles.delete("beard");
    const name = opts.name || pick(r, NAMES[era][sex === "f" ? "f" : "m"]);
    return {
      id: opts.id || `${era}-${sex}-${age}-${seed}`, name, era, sex, age, job: opts.job || null, seed,
      skin, hair, cloth, pants, boots: pick(r, W.boots), belt: W.pants ? shade(pants, 0.8) : pick(r, W.acc2), acc, acc2,
      styles: ORDER.filter(s => styles.has(s)),
    };
  }

  // ---------- 고정 주민 (기존 4명) ----------
  const CAST = {
    david: { id: "david", name: "데이빗", job: "farmer", era: "medieval", sex: "m", age: "adult", skin: [226, 172, 124], hair: [120, 78, 44], cloth: [76, 118, 186], pants: [64, 92, 150], boots: [78, 52, 40], belt: [92, 60, 44], acc: [232, 200, 112], acc2: [196, 64, 56], styles: ["hat"] },
    tom: { id: "tom", name: "톰", job: "crafter", era: "medieval", sex: "m", age: "adult", skin: [250, 214, 176], hair: [58, 44, 40], cloth: [186, 72, 58], pants: [88, 78, 70], boots: [78, 52, 40], belt: [92, 60, 44], acc: [150, 98, 58], acc2: [236, 226, 206], styles: ["spiky", "apron", "beard", "headband"] },
    anna: { id: "anna", name: "안나", job: "merchant", era: "medieval", sex: "f", age: "adult", skin: [250, 214, 176], hair: [196, 92, 54], cloth: [120, 82, 168], pants: [98, 64, 140], boots: [78, 52, 40], belt: [232, 186, 80], acc: [240, 200, 90], acc2: [244, 196, 72], styles: ["long", "ribbon"] },
    mira: { id: "mira", name: "미라", job: "healer", era: "medieval", sex: "f", age: "adult", skin: [250, 214, 176], hair: [226, 226, 238], cloth: [236, 236, 222], pants: [222, 222, 206], boots: [70, 90, 80], belt: [84, 150, 112], acc: [84, 150, 112], acc2: [200, 60, 60], styles: ["robe", "cross", "hood"] },
  };

  // ---------- sprite ----------
  const FW = 16, FH = 24;
  function overlay(rows, over) {
    return rows.map((r, i) => {
      const o = over[i];
      if (o == null) return r;
      let s = "";
      for (let x = 0; x < r.length; x++) { const c = o[x]; s += c === "." ? r[x] : (c === "_" ? "." : c); }
      return s;
    });
  }
  function autoshade(rows) {
    const S = DATA.shade, h = rows.length, w = rows[0].length;
    return rows.map((r, y) => {
      let s = "";
      for (let x = 0; x < w; x++) {
        const ch = r[x];
        if (S[ch]) {
          const right = x + 1 < w ? r[x + 1] : ".", down = y + 1 < h ? rows[y + 1][x] : ".";
          s += (right === "O" || right === "." || down === "O" || down === ".") ? S[ch] : ch;
        } else s += ch;
      }
      return s;
    });
  }
  function spritePalette(g) {
    const p = {
      O: OUT, E: [40, 28, 38], W: [255, 250, 236], R: [240, 150, 140], S: g.skin, H: g.hair, C: g.cloth, P: g.pants,
      L: g.belt || [92, 60, 44], B: g.boots || [78, 52, 40], A: g.acc || [220, 190, 110], Y: g.acc2 || [200, 60, 60],
      G: [244, 196, 64], Z: [226, 56, 80],
    };
    for (const k of Object.keys(DATA.shade)) if (p[k]) p[DATA.shade[k]] = shade(p[k]);
    return p;
  }
  const CHILD_DROP = new Set([13, 15, 19, 20]);
  function frameRows(g, dir, phase) {
    const src = dir === "right" ? "left" : dir;
    let rows = DATA.frames[src + phase].slice();
    for (const st of g.styles) {
      const def = DATA.styles[st]; if (!def) continue;
      for (const ov of def[src] || []) rows = overlay(rows, ov);
    }
    rows = autoshade(rows);
    if (dir === "right") rows = rows.map(r => r.split("").reverse().join(""));
    if (g.age === "child") {
      rows = rows.filter((_, i) => !CHILD_DROP.has(i));
      while (rows.length < FH) rows.unshift(".".repeat(FW));
    }
    return rows;
  }
  function blitRows(buf, bw, ox, oy, rows, pal) {
    for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[y].length; x++) {
      const ch = rows[y][x]; if (ch === ".") continue;
      const c = pal[ch], i = ((oy + y) * bw + ox + x) * 4;
      buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2]; buf[i + 3] = 255;
    }
  }
  const DIRS = ["down", "left", "right", "up"];
  function spriteSheet(g) {
    const w = FW * 3, h = FH * 4, data = new Uint8ClampedArray(w * h * 4), pal = spritePalette(g);
    DIRS.forEach((d, row) => { for (let ph = 0; ph < 3; ph++) blitRows(data, w, ph * FW, row * FH, frameRows(g, d, ph), pal); });
    return { width: w, height: h, data, frameW: FW, frameH: FH, dirs: DIRS };
  }

  // ---------- portrait ----------
  const MOODS = ["normal", "happy", "sad", "angry", "tired", "sick"];
  function portraitLayers(g, mood) {
    const s = new Set(g.styles), L = [];
    if (s.has("long")) L.push("back_long");
    if (s.has("hood")) L.push("back_hood");
    if (s.has("bun")) L.push("back_bun");
    L.push("body_base");
    for (const b of ["apron", "cross", "fur", "sash", "vest", "tshirt", "glow"]) if (s.has(b)) L.push("body_" + b);
    L.push("face_" + mood);
    L.push(s.has("bald") ? "hair_bald" : "hair_short");
    if (s.has("spiky")) L.push("hair_spiky");
    if (s.has("messy")) L.push("hair_messy");
    for (const h of ["headband", "hat", "cap", "hood", "ribbon", "laurel", "tophat", "bonnet", "visor", "crown"]) if (s.has(h)) L.push("head_" + h);
    if (s.has("beard")) L.push("beard");
    if (!s.has("visor")) L.push("eyes_" + mood);
    if (s.has("glasses")) L.push("glasses");
    L.push("mouth_" + mood);
    return L;
  }
  function portrait(g, mood = "normal") {
    const P = DATA.portrait, S = 32, data = new Uint8ClampedArray(S * S * 4);
    const roleCol = { skin: g.skin, hair: g.hair, cloth: g.cloth, acc: g.acc || [220, 190, 110], acc2: g.acc2 || [200, 60, 60] };
    const cache = P.codes.map(c => Array.isArray(c) ? c : applyOp(roleCol[P.roles[c.r]], P.ops[c.o]).concat(255));
    for (const name of portraitLayers(g, mood)) {
      for (const [x, y, ci] of P.layers[name]) {
        const c = cache[ci], i = (y * S + x) * 4;
        data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = c[3];
      }
    }
    // 바깥 테두리
    const out = new Uint8ClampedArray(data);
    const isOut = i => data[i] === OUT[0] && data[i + 1] === OUT[1] && data[i + 2] === OUT[2];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4; if (data[i + 3]) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= S || ny >= S) continue;
        const j = (ny * S + nx) * 4;
        if (data[j + 3] && !isOut(j)) { out[i] = OUT[0]; out[i + 1] = OUT[1]; out[i + 2] = OUT[2]; out[i + 3] = 255; break; }
      }
    }
    return { width: S, height: S, data: out };
  }

  // ---------- 브라우저 도우미 (캐시 포함) ----------
  const _cache = new Map();
  function toCanvas(img) {
    const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
    c.getContext("2d").putImageData(new ImageData(img.data, img.width, img.height), 0, 0);
    return c;
  }
  const key = g => JSON.stringify([g.skin, g.hair, g.cloth, g.pants, g.boots, g.belt, g.acc, g.acc2, g.styles, g.age]);
  function spriteCanvas(g) { const k = "s" + key(g); if (!_cache.has(k)) _cache.set(k, toCanvas(spriteSheet(g))); return _cache.get(k); }
  function portraitCanvas(g, mood = "normal") { const k = "p" + mood + key(g); if (!_cache.has(k)) _cache.set(k, toCanvas(portrait(g, mood))); return _cache.get(k); }
  /** ctx 에 한 프레임 그리기. dir: down|left|right|up, step: 0..3 (걷기 순환 1-0-1-2) */
  function drawFrame(ctx, g, dir, step, x, y, scale = 1) {
    const col = [1, 0, 1, 2][step & 3], row = DIRS.indexOf(dir);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(spriteCanvas(g), col * FW, row * FH, FW, FH, x, y, FW * scale, FH * scale);
  }
  /** 아기가 태어나거나 이주민이 올 때: 부모 둘에게서 피부·머리색을 물려받은 아이 */
  function child(parentA, parentB, opts = {}) {
    const seed = opts.seed == null ? Math.floor(Math.random() * 1e9) : opts.seed;
    const r = rng(seed + 17);
    const g = genome(Object.assign({ era: parentA.era, age: "child", seed }, opts));
    g.skin = (chance(r, 0.5) ? parentA : parentB).skin;
    g.hair = (chance(r, 0.5) ? parentA : parentB).hair;
    if (parentA.age === "elder" || parentB.age === "elder") g.hair = pick(r, HAIR);
    return g;
  }
  /** 같은 사람을 나이 들게 하거나 시대가 바뀌었을 때 옷만 갈아입히기 */
  function grow(g, age) {
    const n = genome({ era: g.era, sex: g.sex, age, job: g.job, seed: g.seed, name: g.name, id: g.id });
    n.skin = g.skin; if (age !== "elder") n.hair = g.hair; return n;
  }
  function changeEra(g, era) {
    const n = genome({ era, sex: g.sex, age: g.age, job: g.job, seed: g.seed, name: g.name, id: g.id });
    n.skin = g.skin; n.hair = g.age === "elder" ? n.hair : g.hair; return n;
  }

  /** 다른 시스템이 이미 정한 겉모습(피부·머리색·머리 모양)을 입힌다. hairStyle: short|long|messy|spiky|bun|bald */
  function withLook(g, look = {}) {
    const n = Object.assign({}, g);
    if (look.skin) n.skin = look.skin;
    if (look.hair && g.age !== "elder") n.hair = look.hair;
    if (look.hairStyle) {
      const s = new Set(g.styles); HAIR_STYLES.forEach(h => s.delete(h));
      if (look.hairStyle !== "short") s.add(look.hairStyle);
      if (g.styles.includes("bald") && g.age === "elder") { s.delete("long"); s.add("bald"); }
      n.styles = ORDER.filter(x => s.has(x));
    }
    if (n.pants === g.skin && !WARDROBE[g.era].pants) n.pants = n.skin;
    return n;
  }

  const API = {
    ERAS, ERA_NAMES, MOODS, JOBS: Object.keys(JOBS), CAST, DIRS, FW, FH,
    genome, child, grow, changeEra, withLook, spriteSheet, portrait, spriteCanvas, portraitCanvas, drawFrame, rng,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = API; else root.PandoraPeople = API;
})(typeof globalThis !== "undefined" ? globalThis : this);
