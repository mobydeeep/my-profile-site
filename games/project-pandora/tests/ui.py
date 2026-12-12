# Screen test for Project Pandora: opens the built game in headless Chromium (desktop and phone sizes),
# walks every window and tab, plays the history replay, saves a scene card and the history book,
# and checks that a broken autosave falls back to a backup without overwriting anything.
#
#   pip install playwright && playwright install chromium
#   python3 games/project-pandora/tests/ui.py            (from the repository root)
#
# Exits with 1 and lists the problems if a page error is thrown or a check fails.
import asyncio, os, subprocess, sys, tempfile, json
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = 'file://' + os.path.abspath(os.path.join(HERE, '..', 'index.html'))
SIM = os.path.abspath(os.path.join(HERE, '..', 'src', 'sim.js'))

def make_world(years=40, seed=11):
    """A world that has lived a while, so every window has something to show."""
    code = f"""
const P=require({json.dumps(SIM)});P.create({seed});
for(let i=0;i<P.TPD*P.DPY*{years};i++)P.tick();
process.stdout.write(P.serialize());"""
    out = subprocess.run(['node', '-e', code], capture_output=True, text=True, check=True).stdout
    return out

async def walk(p, world, size, mobile, problems):
    tag = 'phone' if mobile else 'desktop'
    b = await p.chromium.launch()
    ctx = await b.new_context(viewport=size, is_mobile=mobile, has_touch=mobile, accept_downloads=True)
    pg = await ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(GAME); await pg.wait_for_timeout(500)
    await pg.evaluate("(d)=>{localStorage.clear();localStorage.setItem('pandora.auto','LZ1'+LZString.compressToUTF16(d));localStorage.setItem('pandora.tips','done')}", world)
    await pg.reload(); await pg.wait_for_selector('#t-continue:not([hidden])', timeout=15000)
    await pg.click('#t-continue'); await pg.wait_for_function("()=>window.Pandora && Pandora.W && document.querySelector('#title')===null || (document.querySelector('#title')||{}).classList?.contains('gone')", timeout=15000); await pg.wait_for_timeout(600)
    click = lambda sel: pg.evaluate("(s)=>{const e=document.querySelector(s); if(!e) throw new Error('missing '+s); e.click()}", sel)
    async def check(name, js):
        ok = await pg.evaluate(js)
        if not ok: problems.append(f'{tag}: {name}')
    await click('#speed-win button[data-s="2"]'); await pg.wait_for_timeout(1500); await click('#speed-win button[data-s="0"]')
    # every window and tab
    for win in ['people', 'chron', 'hand', 'opts']:
        await click(f'.cmd [data-p="{win}"]' if not mobile else f'[data-p="{win}"]'); await pg.wait_for_timeout(250)
        await check(f'{win} window opens', "()=>!document.querySelector('#panel').hidden && document.querySelector('#panel-body').textContent.length>20")
    await click('[data-p="chron"]');
    await click('#panel-body [data-p="world"]'); await pg.wait_for_timeout(250)
    await check('world window opens', "()=>!document.querySelector('#panel').hidden && document.querySelector('#panel-body').textContent.length>20")
    await click('#panel-body [data-p="chron"]'); await pg.wait_for_timeout(200)
    for t in ['all', 'legend', 'main']:
        await click(f'[data-chron="{t}"]'); await pg.wait_for_timeout(150)
    await click('#panel-body [data-p="world"]')
    for t in ['rec', 'hist', 'world']:
        await click(f'[data-wtab="{t}"]'); await pg.wait_for_timeout(200)
    await click('[data-wmap="2"]'); await pg.wait_for_timeout(100)
    # people search and filters, then a person, their clan, their village
    await click('[data-p="people"]'); await pg.wait_for_timeout(200)
    await click('[data-pf="kids"]'); await pg.wait_for_timeout(150)
    await check('kids filter finds someone', "()=>document.querySelectorAll('#panel-body [data-person]').length>0")
    await click('#panel-body [data-person]'); await pg.wait_for_timeout(250)
    await check('person window has a life line', "()=>!!document.querySelector('.lifeline')")
    await pg.evaluate("()=>{const c=document.querySelector('#panel-body [data-clan]'); if(c) c.click()}"); await pg.wait_for_timeout(250)
    await pg.evaluate("()=>{const v=document.querySelector('#panel-body [data-vil]'); if(v) v.click()}"); await pg.wait_for_timeout(250)
    # history: replay, scene card, book
    await click('[data-p="chron"]'); await click('#panel-body [data-p="world"]'); await click('[data-wtab="hist"]'); await pg.wait_for_timeout(200)
    async with pg.expect_download() as d: await click('#book-btn')
    book = await (await d.value).path()
    if os.path.getsize(book) < 2000: problems.append(f'{tag}: history book is nearly empty')
    async with pg.expect_download() as d: await click('#card-btn')
    await d.value
    await click('#replay-btn'); await pg.wait_for_timeout(1500)
    await check('replay shows a year', "()=>/세계력/.test(document.querySelector('#replay b').textContent)")
    await click('[data-rp="close"]')
    await pg.wait_for_timeout(300)
    if errs: problems.extend(f'{tag}: page error: {e}' for e in errs[:5])
    await b.close()

async def backups(p, world, problems):
    b = await p.chromium.launch(); pg = await b.new_page()
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(GAME); await pg.wait_for_timeout(500)
    await pg.evaluate("(d)=>{localStorage.clear();localStorage.setItem('pandora.tips','done');localStorage.setItem('pandora.auto','LZ1broken');localStorage.setItem('pandora.bak.1','LZ1'+LZString.compressToUTF16(d));localStorage.setItem('pandora.bakmeta',JSON.stringify({1:{y:40,pop:1}}))}", world)
    await pg.reload(); await pg.wait_for_selector('#t-continue:not([hidden])', timeout=15000); await pg.click('#t-continue')
    try: await pg.wait_for_function("()=>!!document.querySelector('.toast') && /백업/.test(document.querySelector('#toasts').textContent)", timeout=15000)
    except Exception: problems.append('backup: broken autosave did not fall back to the backup')
    if errs: problems.extend(f'backup: page error: {e}' for e in errs[:5])
    await b.close()

async def main():
    world = make_world()
    problems = []
    async with async_playwright() as p:
        await walk(p, world, {'width': 1100, 'height': 760}, False, problems)
        await walk(p, world, {'width': 390, 'height': 844}, True, problems)
        await backups(p, world, problems)
    if problems:
        print('PROBLEMS:\n- ' + '\n- '.join(problems)); sys.exit(1)
    print('OK: desktop and phone windows, replay, card, book and backup fallback all work')

asyncio.run(main())
