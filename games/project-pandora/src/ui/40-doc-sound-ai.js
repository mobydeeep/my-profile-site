// ui/40-doc-sound-ai.js — part of one shared scope: build.py joins ui/*.js in name order inside the IIFE opened in 00-core.js
// ---------- documentary mode ----------
const doc = { on: false, t: 0, id: 0, q: [], shown: new Set() };
const INTEREST = { douse: 7, chase: 6, envoy: 3, hobby: 2, hospital: 3, school: 1, fest: 3, mourn: 6, habit: 4, story: 4, listen: 2, hunt: 3, trade: 3, explore: 3, care: 4, gaze: 2, sitwater: 3, hum: 2, pray: 3, mad: 4, steal: 6, play: 1, build: 1 };
const pick1 = (a) => a[Math.floor(Math.random() * a.length)];
const HABIT_NOW = { dawn: '오늘도 새벽 강가를 거닌다.', dusk: '오늘도 해 지는 언덕에 앉아 있다.', stars: '오늘 밤도 풀밭에 누워 별을 센다.', shade: '오늘도 늘 찾는 나무 그늘에서 쉰다.', fire: '오늘도 모닥불가에서 옛이야기를 들려준다.' };
const ACT_SENT = { sleep: '곤히 잠들어 있다.', eat: '밥을 먹고 있다.', forage: '열매를 따고 있다.', fish: '물가에서 물고기를 기다린다.', deliver: '모은 것을 마을로 나른다.', chop: '도끼질 소리가 숲에 울린다.', quarry: '돌을 캐고 있다.', build: '집을 짓고 있다.', farm: '밭을 일구고 있다.', social: '누군가를 찾아 걸어간다.', idle: '잠시 쉬고 있다.', play: '정신없이 뛰어논다.', explore: '아무도 가 보지 않은 땅으로 걸어간다.', care: '아픈 이의 곁을 지킨다.', hunt: '숨을 죽이고 사냥감을 쫓는다.', trade: '짐을 지고 이웃 마을로 향한다.', steal: '아무도 없는 곳간 쪽을 기웃거린다.', gaze: '하늘을 멍하니 올려다본다.', sitwater: '물가에 가만히 앉아 있다.', wander: '괜히 마을을 서성인다.', hum: '흥얼거리며 걷는다.', story: '아이들에게 옛이야기를 들려준다.', listen: '노인의 옛이야기에 귀를 기울인다.', pray: '하늘에 무언가를 빌고 있다.', mad: '혼잣말을 하며 서성인다.' };
function docCaption(p, line) {
  const v = P.vilOf(p), age = Math.floor(P.ageOf(p));
  const who = `${p.nick ? p.nick + ' ' : ''}${p.name}, ${age < 1 ? '갓난아기' : age + '세'}${age >= 14 && age < 62 ? ' ' + (P.jobName(p) || '') : ''}${v ? ' · ' + v.name : ''}`;
  let sit = line;
  if (!sit) {
    const a = p.act?.type, f = v?.fest;
    if (a === 'fest' && f) sit = { harvest: '추수 잔치. 모닥불 둘레로 발소리가 울린다.', spring: '봄맞이 잔치가 한창이다.', wedding: '혼례 날. 마을 사람들이 모여 웃고 있다.', funeral: `${f.dead.map(id => P.byId(id)?.name).filter(Boolean).join(', ')}의 장례.`, rain: '비를 비는 제사. 모두 하늘을 올려다본다.' }[f.k];
    else if (a === 'mourn') sit = `${P.byId(p.griefFor)?.name || '그'}의 무덤 앞에 서 있다.`;
    else if (a === 'habit' && p.habit) sit = HABIT_NOW[p.habit.k];
    else if (p.grief > 0) sit = `얼마 전 ${P.byId(p.griefFor)?.name || '소중한 사람'}을(를) 잃었다.`;
    else sit = age < 1 ? pick1(['엄마 품에서 잠들어 있다.', '세상에 온 지 얼마 되지 않았다.', '작은 손을 꼼지락거린다.']) : ACT_SENT[a] || '';
    const th = p.thoughts && p.thoughts[0];
    if (th && age >= 6 && Math.random() < .6) sit += ` “${th}”`;
  }
  return [who, sit];
}
function docShow(p, line) {
  sel = p.id; cam.follow = true; cam.z = Math.max(cam.z, 3);
  const [a, b] = docCaption(p, line);
  const el = $('#doc-sub'); el.classList.remove('show'); void el.offsetWidth;
  $('#doc-who').textContent = a; $('#doc-line').textContent = b; el.classList.add('show');
  doc.id = p.id; doc.t = line ? 15000 : 11000;
}
function docStep(dt) {
  if (!doc.on || !P.W || !running) return;
  doc.t -= dt;
  const cur = P.byId(doc.id);
  if (doc.q.length && (doc.t < 7000 || !cur || !cur.alive)) {
    const e = doc.q.shift(); const p = e.who.map(P.byId).find(x => x && x.alive);
    if (p && !doc.shown.has(e.id)) { doc.shown.add(e.id); docShow(p, e.text); return; }
  }
  if (doc.t > 0 && cur && cur.alive) return;
  // a crisis on the table comes first: show the place it is about
  { const c = P.W.crisis; if (c && !doc.shown.has('c' + c.k + c.d)) { doc.shown.add('c' + c.k + c.d); const vv = P.W.vils.find(x => x.id === (c.v ?? c.a)), who = c.p != null ? P.byId(c.p) : vv && P.members(vv).find(q => q.id === vv.leader) || (vv && P.members(vv)[0]); if (who && who.alive) { docShow(who, P.CRISES[c.k].title(c) + ' — ' + P.CRISES[c.k].text(c)); return; } } }
  const cand = [];
  for (const p of P.alive()) {
    let w = INTEREST[p.act?.type] || 0;
    if (p.act?.type === 'fest' && P.vilOf(p)?.fest?.k === 'funeral') w += 3;
    if (p.grief > 0) w += 2; if (P.ageOf(p) < .2) w += 4; if (p.rival != null || p.nick) w += 2; if (p.sick) w += 1; if (p.emote) w += 1; if (p.rare) w += 1;
    if (w > 0 && p.id !== doc.id) cand.push([w * (0.5 + Math.random()), p]);
  }
  cand.sort((a, b) => b[0] - a[0]);
  if (cand.length) docShow(cand[0][1]);
}
function setDoc(on) {
  doc.on = on; $('#doc-btn').classList.toggle('on', on); document.body.classList.toggle('doc', on);
  if (!on) { $('#doc-sub').classList.remove('show'); cam.follow = false; } else { doc.t = 0; if (speed > 2) setSpeed(1); }
  if (panel === 'opts') renderPanel(false);
}

// ---------- sound (made on the fly, no files) ----------
const snd = { on: false, ac: null };
function sndInit() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
  const ac = snd.ac = new AC(), master = snd.master = ac.createGain(); master.gain.value = .5; master.connect(ac.destination);
  // three volumes the listener can set: the world around (rain, wind, sea, towns), small sounds, and the morning tunes
  const vol = vols(); for (const k of ['amb', 'fx', 'mel']) { snd[k] = ac.createGain(); snd[k].gain.value = vol[k]; snd[k].connect(master); }
  const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const loop = (freq, type) => { const src = ac.createBufferSource(); src.buffer = buf; src.loop = true; const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; const g = ac.createGain(); g.gain.value = 0; src.connect(f); f.connect(g); g.connect(snd.amb); src.start(); return g; };
  snd.rain = loop(1500, 'lowpass'); snd.wind = loop(320, 'lowpass'); snd.sea = loop(500, 'lowpass');
  snd.hum = loop(140, 'lowpass');                                     // factories and traffic: a low city murmur
  // the far future hums a slow chord
  snd.pad = ac.createGain(); snd.pad.gain.value = 0; snd.pad.connect(snd.mel);
  for (const f of [110, 164.8, 220, 277.2]) { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f; const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = .07 + Math.random() * .05; lg.gain.value = 1.5; l.connect(lg); lg.connect(o.frequency); o.connect(snd.pad); o.start(); l.start(); }
  snd.beat = 0; snd.dawn = -1; return true;
}
function vols() { try { return { amb: .8, fx: .8, mel: .8, ...JSON.parse(store.get('pandora.vol') || '{}') }; } catch { return { amb: .8, fx: .8, mel: .8 }; } }
function setVol(k, v) { const o = vols(); o[k] = v; store.set('pandora.vol', JSON.stringify(o)); if (snd[k]) snd[k].gain.value = v; }
function tone(f0, f1, dur, vol, type = 'sine', delay = 0, bus) {
  const ac = snd.ac, t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g); g.connect(bus || snd.fx || snd.master); o.start(t); o.stop(t + dur + .02);
}
// each age has its own voice: drums and bone flutes, bells and hammers, whistles and engines, horns, soft machines
const PENTA = [0, 2, 4, 7, 9, 12, 14];
function eraVoice(e, notes, delay = 0) {
  const base = [220, 247, 262, 294, 330, 349][e] || 262;
  notes.forEach((n, i) => {
    const f = base * Math.pow(2, PENTA[n % PENTA.length] / 12), t = delay + i * (e <= 1 ? .32 : e === 2 ? .26 : .22);
    if (e <= 1) { tone(f * 2, f * 2 * .98, .42, .035, 'sine', t, snd.mel); tone(f * 4, f * 4, .2, .006, 'sine', t, snd.mel); }          // bone flute
    else if (e === 2) { tone(f, f * .995, .6, .05, 'triangle', t, snd.mel); tone(f * 2, f * 2, .25, .012, 'sine', t, snd.mel); }        // lute pluck
    else if (e <= 4) { tone(f, f, .9, .045, 'sine', t, snd.mel); tone(f * 2, f * 2, .5, .015, 'sine', t, snd.mel); tone(f * 3, f * 3, .3, .006, 'sine', t, snd.mel); } // piano-ish
    else { tone(f, f * 1.003, 1.2, .03, 'sawtooth', t, snd.mel); tone(f * 1.5, f * 1.5, 1.0, .015, 'sine', t + .05, snd.mel); }        // synth
  });
}
function sndStep(dt) {
  if (!snd.on || !snd.ac || !P.W) return;
  const W = P.W, h = P.hour(), s = P.seasonOf(P.day()), now = snd.ac.currentTime, paused = !running || speed === 0;
  const cx = Math.floor(cam.x / S), cy = Math.floor(cam.y / S);
  const funeral = W.vils.some(v => v.fest && v.fest.k === 'funeral' && W.tick >= v.fest.t0 && Math.abs(v.fest.x - cx) + Math.abs(v.fest.y - cy) < 14);
  const party = W.vils.find(v => v.fest && v.fest.k !== 'funeral' && v.fest.k !== 'rain' && W.tick >= v.fest.t0 && Math.abs(v.fest.x - cx) + Math.abs(v.fest.y - cy) < 16);
  snd.master.gain.setTargetAtTime(paused ? .15 : funeral ? .25 : .5, now, .5);
  snd.rain.gain.setTargetAtTime(W.weather === '폭풍' ? .3 : W.weather === '비' ? .14 : 0, now, .8);
  snd.wind.gain.setTargetAtTime(W.weather === '눈' || W.weather === '폭풍' ? .18 : W.active.ash ? .1 : .03, now, .8);
  let sea = 0; for (let dy = -6; dy <= 6; dy += 3) for (let dx = -8; dx <= 8; dx += 4) { const x = cx + dx, y = cy + dy; if (x >= 0 && y >= 0 && x < P.MAP_W && y < P.MAP_H && W.tile[y * P.MAP_W + x] === 0) sea++; }
  snd.sea.gain.setTargetAtTime(Math.min(.12, sea * .02) * (.7 + .3 * Math.sin(now * .7)), now, .4);
  // which age is the place the camera looks at living in?
  let near = null, nd = 1e9; for (const v of W.vils) if (v.alive) { const d = Math.abs(v.x - cx) + Math.abs(v.y - cy); if (d < nd) { nd = d; near = v; } }
  const e = near && nd < 22 ? P.ERAS.indexOf(Art.eraOf(near, P)) : -1, big = near ? P.members(near).length : 0, day_ = h >= 6 && h < 20;
  snd.hum.gain.setTargetAtTime(e >= 3 && !paused ? Math.min(.09, big * .0012) * (e >= 5 ? .4 : day_ ? 1 : .5) : 0, now, 1.2);
  snd.pad.gain.setTargetAtTime(e >= 5 && !paused ? .018 : 0, now, 2);
  if (paused || funeral) return;
  const k = dt / 1000, wet = W.weather === '비' || W.weather === '폭풍';
  // a short phrase at first light, in the voice of the age
  const dd = P.day(); if (h >= 6 && h < 6.6 && snd.dawn !== dd && e >= 0) { snd.dawn = dd; const n0 = Math.floor(Math.random() * 3); eraVoice(e, [n0, n0 + 2, n0 + 1, n0 + 4, n0 + 3].slice(0, e >= 3 ? 5 : 4)); }
  if (e >= 0 && day_ && !wet) {
    if (e <= 1 && Math.random() < k * .05) for (let i = 0; i < 4; i++) tone(90, 50, .25, .12, 'sine', i * .42 + (i % 2) * .1);                     // far drums
    if (e === 2 && Math.random() < k * .25) tone(1800, 1700, .08, .02, 'square');                                                              // a smith's hammer
    if (e === 2 && Math.abs(h - 12) < .05 && Math.random() < k * 6) { for (let i = 0; i < 3; i++) { tone(523, 520, 2.2, .05, 'sine', i * 1.1); tone(1310, 1300, 1.4, .015, 'sine', i * 1.1); } } // noon bells
    if (e >= 3 && W.railT && Math.random() < k * .03) { let rail = false; for (let dy = -8; dy <= 8 && !rail; dy += 2) for (let dx = -10; dx <= 10; dx += 2) { const x = cx + dx, y = cy + dy; if (x >= 0 && y >= 0 && x < P.MAP_W && y < P.MAP_H && W.railT[y * P.MAP_W + x]) { rail = true; break; } } if (rail) { tone(660, 660, .5, .05, 'triangle'); tone(784, 784, .9, .05, 'triangle', .45); } } // whistle
    if (e === 4 && Math.random() < k * .04) tone(420, 410, .3, .03, 'square');                                                                // a horn in the street
    if (e >= 5 && Math.random() < k * .15) tone(1800 + Math.random() * 1600, 2400 + Math.random() * 1200, .06, .01, 'sine');                 // soft machine chirps
  }
  if (h >= 5 && h < 18.5 && s !== 3 && !wet && Math.random() < k * (h < 8 ? 1.4 : .5)) { const f = 2200 + Math.random() * 1600, n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) tone(f, f * (1.2 + Math.random() * .4), .07, .05, 'sine', i * .11); }
  if ((h >= 20 || h < 4.5) && (s === 1 || s === 2) && Math.random() < k * 2.2) for (let i = 0; i < 3; i++) tone(4300, 4200, .025, .012, 'square', i * .05);
  if ((h >= 21 || h < 4) && Math.random() < k * .03 && W.animals?.some(a => a.k === 'wolf')) { tone(420, 620, .5, .05, 'sine'); tone(620, 380, 1.2, .05, 'sine', .5); }
  if (party) { snd.beat += dt; if (snd.beat > 430) { snd.beat = 0; tone(110, 55, .22, .22); if (Math.random() < .35) tone(220, 120, .1, .08, 'triangle', .21); } }
}
function setSound(on) {
  if (on && !snd.ac && !sndInit()) return;
  snd.on = on; if (snd.ac) { if (on) snd.ac.resume(); else snd.ac.suspend(); }
  $('#snd-btn').classList.toggle('on', on); store.set('pandora.sound', on ? '1' : '0');
  if (panel === 'opts') renderPanel(false);
}

// ---------- the 1%: AI writes only when asked ----------
const aiReady = () => !!store.get('pandora.aikey');
function aiButton(kind, id, label) { return aiReady() ? `<button class="btn sm ai" data-ai="${kind}:${id}">✦ ${label}</button>` : ''; }   // without a key, no AI buttons cluttering every line
function aiFacts(kind, id) {
  const W = P.W;
  if (kind === 'life' || kind === 'voice') {
    const p = P.byId(id); if (!p) return null;
    const v = W.vils.find(x => x.id === p.vil);
    return [`이름: ${p.name}${p.nick ? ` (별명: ${p.nick})` : ''}`, `성별: ${p.sex === 'm' ? '남' : '여'}, 나이: ${Math.floor(P.ageOf(p))}세, 마을: ${v ? v.name : '없음'}, 직업: ${P.jobName(p) || ''}`,
      `성격: ${traitText(p)}`, p.dream ? `꿈: ${P.DREAMS[p.dream.k]?.text} (${{ on: '꿈꾸는 중', done: '이룸', lost: '접음', unmet: '이루지 못함' }[p.dream.st]})` : '',
      `생애 기록:\n${p.life.map(l => `- 세계력 ${P.yearOf(l.d)}년: ${l.text}`).join('\n')}`,
      p.diary?.length ? `최근 일기:\n${p.diary.slice(-5).map(d => `- ${d.t}`).join('\n')}` : '', p.thoughts?.length ? `요즘 생각: ${p.thoughts.join(' / ')}` : '',
      p.mem?.length ? `기억: ${p.mem.filter(m => m.imp >= 2).slice(-6).map(m => m.text).join(' / ')}` : '', !p.alive ? `세상을 떠남: ${P.yearOf(p.died)}년, 원인: ${p.cause}` : `지금 하는 일: ${P.ACT_TEXT[p.act?.type] || '쉬는 중'}`].filter(Boolean).join('\n');
  }
  if (kind === 'moment') {
    const e = P.eventById(id); if (!e) return null;
    const v = W.vils.find(x => x.id === e.v), causes = (e.causes || []).map(P.eventById).filter(Boolean);
    const near = W.events.filter(x => x.v === e.v && x.imp >= 2 && x.d <= e.d && x.d >= e.d - P.DPY && x.id !== e.id).slice(-5);
    const who = (e.who || []).map(P.byId).filter(Boolean).map(p => `${p.name}(${Math.floor(P.ageOf(p))}세, ${P.jobName(p) || ''}, 성격: ${traitText(p)})`);
    return [`사건: ${e.text}`, `때: ${P.dateStr(e.d)}`, v ? `곳: ${v.name} (${P.ERA_NAMES[Art.eraOf(v, P)]} 시대, 주민 ${P.members(v).length}명)` : '', who.length ? `사람: ${who.join(', ')}` : '',
      causes.length ? `계기: ${causes.map(c => c.text).join(' / ')}` : '', near.length ? `그 무렵의 일:\n${near.map(x => '- ' + x.text).join('\n')}` : ''].filter(Boolean).join('\n');
  }
  if (kind === 'year') return W.events.filter(e => P.yearOf(e.d) === id && e.imp >= 2).map(e => `- ${P.SEASONS[P.seasonOf(e.d)]}: ${e.text}`).join('\n') + `\n(이 해의 이름: ${W.years.find(y => y.y === id)?.name || ''})`;
  if (kind === 'myth') { const m = (W.myths || []).find(x => x.id === id); if (!m) return null; const v = W.vils.find(x => x.id === m.vil); const ev = m.ev && P.eventById(m.ev); return `신의 이름: ${m.name}\n생겨난 마을: ${v ? v.name : ''}\n계기: ${ev ? ev.text : ''}\n믿음: ${m.story}\n금기: ${m.taboo.text}`; }
  return null;
}
const AI_ASK = {
  life: '아래 사실만 바탕으로, 이 사람의 생애를 옛 연대기 문체의 한국어로 5~7문장 써 주세요. 사실에 없는 사건이나 인물은 지어내지 마세요. 제목이나 머리말 없이 본문만 쓰세요.',
  voice: '아래 사실을 바탕으로, 이 사람이 지금 속으로 하는 생각을 1인칭 반말 독백으로 2~3문장 써 주세요. 사실에 없는 사건은 지어내지 마세요. 따옴표 없이 본문만 쓰세요.',
  moment: '아래는 가상 세계에서 일어난 큰 사건 하나입니다. 그 순간의 장면을 곁에서 본 사람의 눈으로, 한국어 3~4문장으로 생생하게 그려 주세요. 사실에 없는 사건이나 인물은 지어내지 마세요. 제목 없이 본문만 쓰세요.',
  year: '아래는 가상 세계의 한 해 동안 일어난 일입니다. 이 해를 역사서의 한 장처럼 한국어 4~6문장으로 서술해 주세요. 목록에 없는 사건은 지어내지 마세요. 제목 없이 본문만 쓰세요.',
  myth: '아래는 가상 세계의 한 마을에서 생겨난 믿음입니다. 그 마을 노인이 아이들에게 들려주는 신화 원문을 옛이야기체 한국어로 6~8문장 써 주세요. 제목 없이 본문만 쓰세요.'
};
async function aiRun(kind, id, btn) {
  const key = store.get('pandora.aikey');
  if (!key) { openPanel('opts'); setTimeout(() => { const el = $('#ai-key'); if (el) { el.focus(); el.scrollIntoView({ block: 'center' }); } }, 50); return; }
  const facts = aiFacts(kind, id); if (!facts) return;
  if (btn) { btn.disabled = true; btn.textContent = '✦ 쓰는 중…'; }
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model: 'claude-haiku-5-5', max_tokens: 700, messages: [{ role: 'user', content: `${AI_ASK[kind]}\n\n${facts}` }] })
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j?.error?.message || r.status);
    const text = (j.content || []).map(c => c.text || '').join('').trim();
    if (text) { P.W.ai = P.W.ai || {}; P.W.ai[kind + id] = text; autosave(); }
    renderPanel(false);
  } catch (err) { if (btn) { btn.disabled = false; btn.textContent = '✦ 실패: ' + String(err.message || err).slice(0, 40); } }
}
