// Builds a page and a share image for every public work.
//   w/<id>/index.html  — the work's own page, with Open Graph tags so links preview nicely in chats and social posts
//   og/<id>.png        — its 1200x630 share image (cover art + title), og/site.png for the home page
//   sitemap.xml, robots.txt
// The list comes from the admin screen (Firestore); works.json is the fallback.
// Runs in GitHub Actions (.github/workflows/work-pages.yml). Locally: CHROME=/path/to/chrome node tools/build-pages.mjs
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const Cover = require(path.join(ROOT, 'covers.js'));
const BASE = (process.env.SITE_URL || 'https://mobydeeep.github.io/my-profile-site/').replace(/\/?$/, '/');
const FB = { projectId: 'smartjobcard-14e87', apiKey: 'AIzaSyCuaJIflD99uCC6PiOqRQmf5bEfPf-1x8w' };
const PUBLIC = new Set(['live', 'dev']);
const STATUS = { live: 'Live', dev: '제작 중' };
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = (u) => /^https?:\/\//i.test(u || '') ? u : '';
const safeId = (id) => /^[a-z0-9][a-z0-9-]{0,60}$/i.test(id || '');

// screenplays live in index.html, not in the works list
const STORIES = [{
    id: 'rewind', cat: 'film', status: 'live', name: '리와인드', en: 'RE:LIVE',
    desc: '내가 처음 살아가는 삶이라면, 왜 모든 것이 낯익은가. 반복되는 데자뷔와 예지몽 속에서 기억과 시간의 진실을 의심하기 시작하는 한 사람의 이야기. 20막을 40장의 소설형 카드로 풀어낸 오리지널 시나리오.',
    tags: ['SF · 심리 스릴러', '기억', '자아와 시간'], cta: '소설처럼 읽기', url: '', story: true
}];

async function loadWorks() {
    const file = JSON.parse(await fs.readFile(path.join(ROOT, 'works.json'), 'utf8'));
    // same rule as the site: works added to works.json later are merged in, unless the admin list has already had them
    const removed = new Set(file.removed || []);
    const merge = (base, savedAt) => {
        base = { ...base, items: base.items.filter(it => !removed.has(it.id)) };
        for (const o of file.overrides || []) {
            if (savedAt && savedAt >= o.at) continue;
            base = { ...base, items: base.items.map(it => it.id === o.id ? { ...it, ...o.set } : it) };
        }
        const seen = new Set([...(base.seen || []), ...base.items.map(it => it.id)]);
        return { ...base, items: [...base.items, ...file.items.filter(it => !seen.has(it.id))] };
    };
    try {
        const ctl = AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined;
        const r = await fetch(`https://firestore.googleapis.com/v1/projects/${FB.projectId}/databases/(default)/documents/meta/profile-works?key=${FB.apiKey}`, { signal: ctl });
        if (r.ok) {
            const doc = await r.json();
            const txt = doc?.fields?.json?.stringValue;
            if (txt) { console.log('works: Firestore + works.json changes'); return merge(JSON.parse(txt), doc?.fields?.updatedAt?.stringValue || ''); }
        }
        console.log('works: Firestore answered', r.status);
    } catch (e) { console.log('works: Firestore unreachable,', e.message); }
    console.log('works: works.json');
    return file;
}

// a work with its own picture (item.image) shows it instead of the generated cover
const localImage = (u) => u.startsWith(BASE) ? pathToFileURL(path.join(ROOT, decodeURIComponent(u.slice(BASE.length).split(/[?#]/)[0]))).href : u;
const art = (it, local) => safeUrl(it.image) ? `<img src="${esc(local ? localImage(it.image) : it.image)}" alt="">` : Cover.svg(it);

const FONTS = `<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fontsource/montserrat@5/500.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fontsource/montserrat@5/600.css">`;
const SANS = `"Pretendard Variable", Pretendard, "Noto Sans CJK KR", "Noto Sans KR", system-ui, sans-serif`;
const WIDE = `Montserrat, ${SANS}`;

// ---------- the work's own page ----------
function pageHTML(it, cats) {
    const cat = (cats.find(c => c.id === it.cat) || {}).title || '';
    const url = safeUrl(it.url);
    const home = `../../?w=${encodeURIComponent(it.id)}#${it.story ? 'screenplays' : 'works'}`;
    const primary = it.story ? home : url;
    const title = `${it.name}${it.en ? ' · ' + it.en : ''} — MOBYDEEEP`;
    const desc = String(it.desc || '').slice(0, 160);
    const me = `${BASE}w/${it.id}/`;
    return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${me}">
<meta name="theme-color" content="#0b1d3a">
<meta property="og:type" content="website">
<meta property="og:site_name" content="MOBYDEEEP">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${me}">
<meta property="og:image" content="${BASE}og/${it.id}.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" sizes="64x64" href="../../assets/icons/favicon-64.png">
<link rel="apple-touch-icon" href="../../assets/icons/apple-touch-icon.png">
${FONTS}
<style>
*{box-sizing:border-box;margin:0;padding:0}
:root{--navy:#0b1d3a;--deep:#06122a;--sky:#8dbcf0;--ocean:#2f6fc4;--gray:#5b6476;--line:#e3e8f0;--grad:linear-gradient(100deg,#0b1d3a,#2f6fc4 55%,#8dbcf0)}
body{font-family:${SANS};color:var(--navy);background:linear-gradient(180deg,#f4f8fd,#fff 40%);min-height:100vh;-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}
.top{display:flex;align-items:center;justify-content:space-between;max-width:980px;margin:0 auto;padding:22px 22px 0}
.brand{display:flex;align-items:center;gap:12px;font-family:${WIDE};font-weight:600;font-size:.95rem;letter-spacing:.32em}
.brand img{width:38px;height:auto}.brand b{font-weight:600;background:var(--grad);-webkit-background-clip:text;background-clip:text;color:transparent}
.top .all{font-size:.85rem;font-weight:700;color:var(--gray)}
main{max-width:980px;margin:0 auto;padding:26px 22px 70px}
.cover{position:relative;aspect-ratio:1.91/1;border-radius:26px;overflow:hidden;box-shadow:0 30px 70px -30px rgba(11,29,58,.55)}
.cover svg,.cover img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.cover .lab{position:absolute;left:24px;bottom:18px;font-family:${WIDE};font-size:.7rem;letter-spacing:.35em;color:rgba(255,255,255,.8)}
.cover .st{position:absolute;right:20px;top:18px;font-size:.75rem;font-weight:800;letter-spacing:.06em;padding:6px 12px;border-radius:999px;color:#fff;background:${'#e0566b'}}
.cover .st.dev{background:var(--grad)}
.info{display:grid;grid-template-columns:1fr auto;gap:28px;align-items:end;margin-top:34px}
.kicker{font-family:${WIDE};font-size:.72rem;letter-spacing:.3em;color:var(--ocean)}
h1{margin-top:10px;font-size:clamp(2rem,6vw,3.2rem);font-weight:800;letter-spacing:-.03em;line-height:1.15}
h1 small{display:block;margin-top:6px;font-family:${WIDE};font-size:.38em;font-weight:500;letter-spacing:.4em;color:var(--gray)}
.desc{margin-top:18px;font-size:1.05rem;line-height:1.8;color:#3c4558;word-break:keep-all;max-width:620px}
.tags{display:flex;flex-wrap:wrap;gap:7px;margin-top:20px}.tags span{font-size:.78rem;font-weight:700;padding:5px 11px;border-radius:9px;background:#eef2f8;color:#454a5a}
.acts{display:flex;flex-direction:column;gap:10px;min-width:220px}
.btn{display:inline-flex;justify-content:center;align-items:center;gap:8px;padding:15px 22px;border-radius:999px;font-weight:800;font-size:.98rem;transition:transform .3s,box-shadow .3s}
.btn.pri{color:#fff;background:var(--grad);box-shadow:0 14px 30px -12px rgba(47,111,196,.7)}
.btn.sec{border:1.5px solid var(--line);background:#fff}
.btn:hover{transform:translateY(-2px)}
.btn.share.done::after{content:" ✓"}
footer{text-align:center;padding:0 0 40px;font-family:${WIDE};font-size:.7rem;letter-spacing:.4em;color:#9aa3b5}
@media (max-width:720px){.info{grid-template-columns:1fr}.acts{min-width:0}.cover{border-radius:20px}}
</style>
</head>
<body>
<header class="top">
  <a class="brand" href="../../"><img src="../../assets/tail.png" alt=""><span>MOBY<b>DEEE</b>P</span></a>
  <a class="all" href="${home}">모든 작업물 →</a>
</header>
<main>
  <div class="cover">${art(it)}<span class="lab">${esc(Cover.label(it))}${cat ? ' · ' + esc(cat) : ''}</span>${STATUS[it.status] ? `<span class="st ${it.status}">${STATUS[it.status]}</span>` : ''}</div>
  <div class="info">
    <div>
      <p class="kicker">${esc(Cover.label(it))}</p>
      <h1>${esc(it.name)}${it.en ? `<small>${esc(it.en)}</small>` : ''}</h1>
      <p class="desc">${esc(it.desc)}</p>
      <div class="tags">${(it.tags || []).map(t => `<span>${esc(t)}</span>`).join('')}</div>
    </div>
    <div class="acts">
      ${primary ? `<a class="btn pri" href="${esc(primary)}"${it.story ? '' : ' target="_blank" rel="noopener"'}>${esc(it.cta || '열어보기')} →</a>` : ''}
      <button class="btn sec share" type="button">링크 공유</button>
      <a class="btn sec" href="${home}">MOBYDEEEP 다른 작업물</a>
    </div>
  </div>
</main>
<footer>GO DEEEP.</footer>
<script>
document.querySelector('.share').addEventListener('click', async function () {
  var u = location.href.split(/[?#]/)[0], b = this;
  if (navigator.share && matchMedia('(hover: none)').matches) { try { await navigator.share({ title: document.title, url: u }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(u); } catch (e) {}
  b.classList.add('done'); b.textContent = '링크 복사됨'; setTimeout(function () { b.classList.remove('done'); b.textContent = '링크 공유'; }, 1600);
});
</script>
</body>
</html>
`;
}

// ---------- share images ----------
function ogHTML(it) {
    const tail = pathToFileURL(path.join(ROOT, 'assets/tail.png')).href;
    const desc = String(it.desc || '');
    return `<!DOCTYPE html><html><head><meta charset="UTF-8">${FONTS}<style>
*{margin:0;padding:0;box-sizing:border-box}html,body{width:1200px;height:630px;overflow:hidden}
body{position:relative;font-family:${SANS};color:#fff}
.art{position:absolute;inset:0}.art svg,.art img{width:100%;height:100%;object-fit:cover;display:block}
.veil{position:absolute;inset:0;background:linear-gradient(90deg,rgba(2,8,23,.82) 0%,rgba(2,8,23,.55) 45%,rgba(2,8,23,0) 75%)}
.brand{position:absolute;left:64px;top:56px;display:flex;align-items:center;gap:16px;font-family:${WIDE};font-weight:600;font-size:24px;letter-spacing:.32em}
.brand img{width:58px;filter:drop-shadow(0 0 1px #fff) drop-shadow(0 0 14px rgba(141,188,240,.6))}
.brand b{font-weight:600;color:#8dbcf0}
.txt{position:absolute;left:64px;bottom:70px;width:640px}
.lab{font-family:${WIDE};font-size:18px;letter-spacing:.38em;color:#a9c8f5}
h1{margin-top:16px;font-size:${(it.name || '').length > 12 ? 60 : 76}px;font-weight:800;letter-spacing:-.03em;line-height:1.12}
h1 small{display:block;margin-top:8px;font-family:${WIDE};font-size:24px;font-weight:500;letter-spacing:.42em;color:#dce8ff}
p{margin-top:18px;font-size:25px;line-height:1.55;color:rgba(235,242,255,.85);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:keep-all}
.st{position:absolute;right:56px;top:56px;font-size:18px;font-weight:800;letter-spacing:.08em;padding:9px 18px;border-radius:999px;background:#e0566b}
.st.dev{background:linear-gradient(100deg,#2f6fc4,#8dbcf0)}
.go{position:absolute;right:60px;bottom:58px;font-family:${WIDE};font-size:16px;letter-spacing:.45em;color:rgba(220,236,255,.65)}
</style></head><body>
<div class="art">${art(it, true)}</div><div class="veil"></div>
<div class="brand"><img src="${tail}" alt=""><span>MOBY<b>DEEE</b>P</span></div>
${STATUS[it.status] && !it.story ? `<span class="st ${it.status}">${STATUS[it.status]}</span>` : ''}
<div class="txt"><div class="lab">${esc(Cover.label(it))}</div><h1>${esc(it.name)}${it.en ? `<small>${esc(it.en)}</small>` : ''}</h1><p>${esc(desc)}</p></div>
<div class="go">GO DEEEP.</div>
</body></html>`;
}
function siteOgHTML() {
    const a = (f) => pathToFileURL(path.join(ROOT, 'assets', f)).href;
    return `<!DOCTYPE html><html><head><meta charset="UTF-8">${FONTS}<style>
*{margin:0;padding:0;box-sizing:border-box}html,body{width:1200px;height:630px;overflow:hidden}
body{position:relative;font-family:${SANS};background:linear-gradient(180deg,#fff 0%,#eaf2fb 50%,#dce8f7 100%);color:#0b1d3a;text-align:center}
.sea{position:absolute;left:0;right:0;bottom:0;height:250px;background:url(${a('waves.jpg')}) center/cover;-webkit-mask:linear-gradient(180deg,transparent,#000 40%);mask:linear-gradient(180deg,transparent,#000 40%)}
.tail{position:absolute;left:50%;top:70px;width:170px;transform:translateX(-50%)}
h1{position:absolute;left:0;right:0;top:220px;font-family:${WIDE};font-weight:600;font-size:84px;letter-spacing:.3em;padding-left:.3em}
h1 b{font-weight:600;background:linear-gradient(100deg,#2f6fc4,#8dbcf0);-webkit-background-clip:text;background-clip:text;color:transparent}
p{position:absolute;left:0;right:0;top:340px;font-family:${WIDE};font-size:22px;letter-spacing:.55em;padding-left:.55em;color:#1f4f94}
</style></head><body><div class="sea"></div><img class="tail" src="${a('tail.png')}" alt=""><h1>MOBY<b>DEEE</b>P</h1><p>GO DEEEP.</p></body></html>`;
}

async function shots(jobs) {
    let pw;
    try { pw = await import('playwright'); } catch { pw = await import('playwright-core'); }
    const browser = await pw.chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'og-'));
    for (const [html, out] of jobs) {
        const f = path.join(tmp, 'p.html');
        await fs.writeFile(f, html);
        await page.goto(pathToFileURL(f).href, { waitUntil: 'networkidle' }).catch(() => { });
        await page.evaluate(() => document.fonts && document.fonts.ready);
        await page.waitForTimeout(150);
        await page.screenshot({ path: out, type: 'png' });
        console.log('image', path.relative(ROOT, out));
    }
    await browser.close();
    await fs.rm(tmp, { recursive: true, force: true });
}

// ---------- run ----------
const data = await loadWorks();
const cats = data.categories || [];
const works = (data.items || []).filter(it => PUBLIC.has(it.status) && safeId(it.id) && it.id !== 'github');
const all = [...works, ...STORIES];
const keep = new Set(all.map(it => it.id));

await fs.mkdir(path.join(ROOT, 'w'), { recursive: true });
await fs.mkdir(path.join(ROOT, 'og'), { recursive: true });
// remove pages and images of works that are no longer public
for (const d of await fs.readdir(path.join(ROOT, 'w'))) if (!keep.has(d)) await fs.rm(path.join(ROOT, 'w', d), { recursive: true, force: true });
for (const f of await fs.readdir(path.join(ROOT, 'og'))) if (f !== 'site.png' && !keep.has(f.replace(/\.png$/, ''))) await fs.rm(path.join(ROOT, 'og', f), { force: true });

for (const it of all) {
    await fs.mkdir(path.join(ROOT, 'w', it.id), { recursive: true });
    await fs.writeFile(path.join(ROOT, 'w', it.id, 'index.html'), pageHTML(it, cats));
    console.log('page', `w/${it.id}/`);
}
if (!process.argv.includes('--no-images')) {
    await shots([[siteOgHTML(), path.join(ROOT, 'og', 'site.png')], ...all.map(it => [ogHTML(it), path.join(ROOT, 'og', it.id + '.png')])]);
}
await fs.writeFile(path.join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${BASE}</loc></url>
${all.map(it => `  <url><loc>${BASE}w/${it.id}/</loc></url>`).join('\n')}
</urlset>
`);
await fs.writeFile(path.join(ROOT, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${BASE}sitemap.xml\n`);
console.log(`done: ${all.length} pages`);
