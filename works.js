/* MOBYDEEEP works: renders cards from works.json and holds the hidden admin editor.
 * Secret entry: tap "EST. 2024" in the footer 5 times quickly, or type d-e-e-e-p on a keyboard.
 */
(() => {
    const REPO = 'mobydeeep/my-profile-site';
    const FILE = 'works.json';
    const PASS_HASH = '07bf8720bc0c7b4e14a105f200baa47df52c688c7f295eaedba8a5dabb77ddea';
    // Saved list lives in Firestore (public read; only the owner's Google account can write, by Firestore rules).
    const FB = {
        apiKey: 'AIzaSyCuaJIflD99uCC6PiOqRQmf5bEfPf-1x8w',
        authDomain: 'smartjobcard-14e87.firebaseapp.com',
        projectId: 'smartjobcard-14e87',
        appId: '1:174669866321:web:3f4c997d159e32fe3e9f70'
    };
    const DOC = { col: 'meta', id: 'profile-works' };
    const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
    const STATUS = {
        live: { label: 'Live', cls: 'live', open: true },
        dev: { label: '제작 중', cls: 'dev', open: true },
        repo: { label: 'Repo', cls: '', open: true },
        private: { label: '비공개', cls: 'private', open: false },
        hidden: { label: '숨김', cls: 'private', open: false }
    };
    const PUBLIC = new Set(['live', 'dev']);              // these get their own page: w/<id>/
    const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const safeUrl = (u) => /^https?:\/\//i.test(u || '') ? u : '';
    const store = {
        get(k) { try { return localStorage.getItem(k); } catch { return null; } },
        set(k, v) { try { localStorage.setItem(k, v); } catch { } },
        del(k) { try { localStorage.removeItem(k); } catch { } }
    };
    let data = null;

    // ---------- Rendering ----------
    function cardHTML(it) {
        const st = STATUS[it.status] || STATUS.private;
        const url = safeUrl(it.url);
        const linked = st.open && url;
        const tag = linked ? 'a' : 'div';
        const attrs = linked ? ` href="${esc(url)}" target="_blank" rel="noopener"` : '';
        const go = linked
            ? `<span class="go">${esc(it.cta || '열어보기')} <i>→</i></span>`
            : `<span class="go muted">${it.status === 'private' ? '비공개 작업물' : '준비 중'}</span>`;
        const art = safeUrl(it.image)
            ? `<img src="${esc(it.image)}" alt="" loading="lazy">`
            : (window.MDCover ? MDCover.svg(it) : '');
        const share = PUBLIC.has(it.status) && it.id !== 'github'
            ? `<span class="share" role="button" tabindex="0" data-share="${esc(it.id)}" data-name="${esc(it.name)}" aria-label="${esc(it.name)} 링크 공유"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><em>링크 복사됨</em></span>`
            : '';
        return `<${tag} class="card reveal tilt${it.feature ? ' feature' : ''}"${it.span ? ` style="--span:${it.span};--span-t:${it.spanT}"` : ''}${attrs} data-id="${esc(it.id)}" data-status="${esc(it.status)}">
            <div class="cover">${art}<span class="cover-label">${esc(window.MDCover ? MDCover.label(it) : '')}</span><span class="badge ${st.cls}">${st.label}</span>${share}</div>
            <h4>${esc(it.name)}</h4>
            <p>${esc(it.desc)}</p>
            <div class="tags">${(it.tags || []).map(t => `<span>${esc(t)}</span>`).join('')}</div>
            ${linked && it.note ? `<small class="card-note">${esc(it.note)}</small>` : ''}
            ${go}
        </${tag}>`;
    }

    // Desktop rows on a 6-column grid with no holes: a big card takes a small one beside it (4 + 2);
    // big cards left over share a row (3 + 3), and whatever is alone fills the row.
    function layout(items) {
        const left = items.map(it => ({ ...it, span: 6 })), out = [];
        const take = (big) => { const i = left.findIndex(it => !!it.feature === big); return i < 0 ? null : left.splice(i, 1)[0]; };
        while (left.length) {
            const a = left.shift();
            let row = [a];
            const mate = take(!a.feature);
            if (mate) { row.push(mate); row.forEach(it => { it.span = it.feature ? 4 : 2; }); }
            else {
                const max = a.feature || left.length === 1 || left.length === 3 ? 2 : 3;
                row = row.concat(left.splice(0, max - 1));
                row.forEach(it => { it.span = 6 / row.length; });
            }
            out.push(...row);
        }
        // tablets have 2 columns: small cards pair up, an odd one fills its row
        const small = out.filter(it => !it.feature);
        out.forEach(it => { it.spanT = it.feature || (small.length % 2 && it === small[small.length - 1]) ? 2 : 1; });
        return out;
    }

    function render(target) {
        const html = data.categories.map((c, i) => {
            const items = data.items.filter(it => it.cat === c.id && it.status !== 'hidden');
            if (!items.length) return '';
            return `<div class="category" data-cat="${esc(c.id)}">
                <div class="cat-head reveal">
                    <span class="cat-no">${String(i + 1).padStart(2, '0')}</span>
                    <div><h3>${esc(c.title)}</h3><p>${esc(c.desc)}</p></div>
                </div>
                <div class="cards">${layout(items).map(cardHTML).join('')}</div>
            </div>`;
        }).join('');
        target.innerHTML = html;
        // stats
        const visible = data.items.filter(it => it.status !== 'hidden' && it.id !== 'github');
        const open = visible.filter(it => it.status === 'live' && safeUrl(it.url));
        const set = (sel, n) => { const el = document.querySelector(sel); if (el) el.dataset.to = n; };
        set('[data-stat="works"]', visible.length + document.querySelectorAll('#screenplays [data-story]').length); // currently published screenplays
        set('[data-stat="live"]', open.length);
    }

    // Works added to works.json after the admin list was saved are merged in.
    // `seen` (kept with the admin list) remembers every id the admin has had, so a work deleted there stays deleted.
    let fileIds = [];
    function mergeNew(base, file, savedAt) {
        if (!file || !Array.isArray(file.items)) return base;
        // works.json "overrides": a change made outside the admin screen. It applies until the admin list is saved
        // after it (that save already carries the change, so the admin screen stays in charge).
        for (const o of file.overrides || []) {
            if (savedAt && savedAt >= o.at) continue;
            base = { ...base, items: base.items.map(it => it.id === o.id ? { ...it, ...o.set } : it) };
        }
        // works.json "removed": works taken off the site, even if the admin list still has them
        const removed = new Set(file.removed || []);
        if (removed.size) base = { ...base, items: base.items.filter(it => !removed.has(it.id)) };
        fileIds = file.items.map(it => it.id);
        const seen = new Set([...(base.seen || []), ...base.items.map(it => it.id)]);
        const add = file.items.filter(it => !seen.has(it.id));
        if (!add.length) return base;
        const cats = [...base.categories];
        for (const c of file.categories || []) if (!cats.some(x => x.id === c.id)) cats.push(c);
        return { ...base, categories: cats, items: [...base.items, ...add] };
    }
    async function load() {
        let saved = null, file = null, savedAt = '';
        // 1) the list saved from the admin screen
        try {
            const r = await fetch(`https://firestore.googleapis.com/v1/projects/${FB.projectId}/databases/(default)/documents/${DOC.col}/${DOC.id}?key=${FB.apiKey}`, { cache: 'no-store' });
            if (r.ok) {
                const doc = await r.json();
                const txt = doc.fields && doc.fields.json && doc.fields.json.stringValue;
                if (txt) saved = JSON.parse(txt);
                savedAt = (doc.fields.updatedAt && doc.fields.updatedAt.stringValue) || '';
            }
        } catch { }
        // 2) the list shipped with the site
        try {
            const r = await fetch(`${FILE}?v=${Date.now()}`, { cache: 'no-store' });
            if (r.ok) file = await r.json();
        } catch { }
        if (saved) return mergeNew(saved, file, savedAt);
        if (file) return file;
        return JSON.parse(document.getElementById('works-fallback').textContent);
    }

    // ---------- Firebase (loaded only when the admin saves) ----------
    const loadScript = (src) => new Promise((ok, no) => {
        const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('불러오기 실패: ' + src)); document.head.appendChild(s);
    });
    let fbApp = null;
    async function firebaseReady() {
        if (fbApp) return fbApp;
        if (!window.firebase) {
            await loadScript(SDK + 'firebase-app-compat.js');
            await loadScript(SDK + 'firebase-auth-compat.js');
            await loadScript(SDK + 'firebase-firestore-compat.js');
        }
        fbApp = firebase.apps.find(a => a.name === 'profile') || firebase.initializeApp(FB, 'profile');
        return fbApp;
    }
    async function signIn() {
        const app = await firebaseReady();
        const auth = app.auth();
        if (auth.currentUser) return auth.currentUser;
        await new Promise(r => { const off = auth.onAuthStateChanged(() => { off(); r(); }); });
        if (auth.currentUser) return auth.currentUser;
        const prov = new firebase.auth.GoogleAuthProvider();
        try { return (await auth.signInWithPopup(prov)).user; }
        catch (e) {
            if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) { await auth.signInWithRedirect(prov); }
            throw e;
        }
    }

    function boot() {
        const s = document.createElement('script');
        s.src = 'script.js?v=202612250210';
        document.body.appendChild(s);
    }

    // ---------- Admin ----------
    async function sha256(text) {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
        return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
    }

    function openGate() {
        if (sessionStorage.getItem('mdp-admin') === '1') return openEditor();
        const dlg = document.getElementById('admin-gate');
        const input = dlg.querySelector('input');
        const msg = dlg.querySelector('.gate-msg');
        input.value = ''; msg.textContent = '';
        dlg.showModal(); input.focus();
        dlg.querySelector('form').onsubmit = async (e) => {
            e.preventDefault();
            if (await sha256(input.value) === PASS_HASH) {
                sessionStorage.setItem('mdp-admin', '1');
                dlg.close(); openEditor();
            } else {
                msg.textContent = '비밀번호가 맞지 않습니다.';
                dlg.querySelector('.gate-box').animate(
                    [{ transform: 'translateX(0)' }, { transform: 'translateX(-10px)' }, { transform: 'translateX(10px)' }, { transform: 'translateX(0)' }],
                    { duration: 300 });
                input.select();
            }
        };
    }

    function rowHTML(it, i) {
        const cats = data.categories.map(c => `<option value="${esc(c.id)}"${c.id === it.cat ? ' selected' : ''}>${esc(c.title)}</option>`).join('');
        const sts = Object.entries(STATUS).map(([k, v]) => `<option value="${k}"${k === it.status ? ' selected' : ''}>${v.label}</option>`).join('');
        return `<div class="adm-item" data-i="${i}">
            <div class="adm-head">
                <input class="adm-icon" data-f="icon" value="${esc(it.icon)}" aria-label="아이콘">
                <input class="adm-name" data-f="name" value="${esc(it.name)}" aria-label="이름">
                <div class="adm-move"><button type="button" data-act="up" aria-label="위로">↑</button><button type="button" data-act="down" aria-label="아래로">↓</button></div>
            </div>
            <div class="adm-grid">
                <label>상태<select data-f="status">${sts}</select></label>
                <label>분류<select data-f="cat">${cats}</select></label>
                <label class="adm-check"><input type="checkbox" data-f="feature"${it.feature ? ' checked' : ''}> 크게 보이기</label>
            </div>
            <label>설명<textarea data-f="desc" rows="2">${esc(it.desc)}</textarea></label>
            <div class="adm-grid">
                <label class="wide">링크<input data-f="url" value="${esc(it.url)}" placeholder="https://"></label>
                <label>버튼 글자<input data-f="cta" value="${esc(it.cta)}"></label>
            </div>
            <label>태그 (쉼표로 구분)<input data-f="tags" value="${esc((it.tags || []).join(', '))}"></label>
            <button type="button" class="adm-del" data-act="del">이 작업물 삭제</button>
        </div>`;
    }

    function openEditor() {
        const dlg = document.getElementById('admin-panel');
        const list = dlg.querySelector('.adm-list');
        const who = dlg.querySelector('.adm-who');
        const status = dlg.querySelector('.adm-status');
        let work = JSON.parse(JSON.stringify(data));
        const draw = () => { const keep = data; data = work; list.innerHTML = work.items.map(rowHTML).join(''); data = keep; };
        draw();
        who.textContent = '저장할 때 Google 계정으로 확인합니다.';
        if (window.firebase && fbApp && fbApp.auth().currentUser) who.textContent = fbApp.auth().currentUser.email + ' 로 로그인됨';
        status.textContent = '';

        list.oninput = list.onchange = (e) => {
            const row = e.target.closest('.adm-item'); const f = e.target.dataset.f;
            if (!row || !f) return;
            const it = work.items[+row.dataset.i];
            if (f === 'feature') it.feature = e.target.checked;
            else if (f === 'tags') it.tags = e.target.value.split(',').map(s => s.trim()).filter(Boolean);
            else it[f] = e.target.value;
        };
        list.onclick = (e) => {
            const act = e.target.dataset.act; if (!act) return;
            const i = +e.target.closest('.adm-item').dataset.i, arr = work.items;
            if (act === 'up' && i > 0) [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
            if (act === 'down' && i < arr.length - 1) [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]];
            if (act === 'del' && confirmDelete(arr[i])) arr.splice(i, 1);
            draw();
        };
        dlg.querySelector('#adm-add').onclick = () => {
            work.items.push({ id: 'item-' + Date.now(), cat: work.categories[0].id, status: 'private', feature: false, icon: '✦', name: '새 작업물', desc: '', tags: [], url: '', cta: '열어보기' });
            draw(); list.lastElementChild.scrollIntoView({ behavior: 'smooth' });
        };
        dlg.querySelector('#adm-download').onclick = () => {
            const a = document.createElement('a');
            a.href = URL.createObjectURL(new Blob([JSON.stringify(work, null, 2)], { type: 'application/json' }));
            a.download = 'works.json'; a.click();
        };
        dlg.querySelector('#adm-save').onclick = async () => {
            status.textContent = 'Google 계정 확인 중…';
            try {
                const user = await signIn();
                who.textContent = user.email + ' 로 로그인됨';
                status.textContent = '저장 중…';
                await fbApp.firestore().collection(DOC.col).doc(DOC.id).set({
                    json: JSON.stringify({ ...work, seen: [...new Set([...(work.seen || []), ...work.items.map(it => it.id), ...fileIds])] }), updatedAt: new Date().toISOString()
                });
                data = work;
                status.textContent = '저장했습니다. 바로 모든 방문자에게 반영됩니다. 새로고침합니다…';
                setTimeout(() => location.reload(), 1200);
            } catch (err) {
                const code = err && err.code || '';
                status.textContent = code === 'permission-denied'
                    ? '이 Google 계정에는 저장 권한이 없습니다. 관리자 계정으로 로그인하세요.'
                    : code === 'auth/popup-closed-by-user' ? '로그인 창이 닫혔습니다.' : '저장 실패: ' + (err.message || err);
            }
        };
        dlg.querySelector('#adm-logout').onclick = async () => {
            sessionStorage.removeItem('mdp-admin');
            try { if (fbApp) await fbApp.auth().signOut(); } catch { }
            dlg.close();
        };
        dlg.showModal();
    }

    function confirmDelete(it) { return window.confirm(`"${it.name}"을(를) 목록에서 지울까요?`); }

    function secretEntry() {
        // 1) tap "EST. 2024" in the footer five times within 2.5 seconds
        const trigger = document.querySelector('.foot-brand em');
        let taps = [];
        trigger?.addEventListener('click', () => {
            const now = Date.now();
            taps = taps.filter(t => now - t < 2500); taps.push(now);
            if (taps.length >= 5) { taps = []; openGate(); }
        });
        // 2) type d-e-e-e-p anywhere
        let buf = '';
        window.addEventListener('keydown', (e) => {
            if (e.target.closest('input, textarea, select')) return;
            buf = (buf + (e.key || '').toLowerCase()).slice(-5);
            if (buf === 'deeep') { buf = ''; openGate(); }
        });
        document.querySelectorAll('#admin-gate .gate-cancel, #admin-panel .adm-close').forEach(b =>
            b.addEventListener('click', () => b.closest('dialog').close()));
    }

    // ---------- Share a work: its own page, w/<id>/ ----------
    const pageUrl = (id) => new URL(`w/${encodeURIComponent(id)}/`, location.href.split(/[?#]/)[0].replace(/[^/]*$/, '')).href;
    async function shareWork(btn) {
        const url = pageUrl(btn.dataset.share), title = btn.dataset.name + ' — MOBYDEEEP';
        if (navigator.share && matchMedia('(hover: none)').matches) {
            try { await navigator.share({ title, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
        }
        try { await navigator.clipboard.writeText(url); } catch {
            const t = document.createElement('textarea'); t.value = url; document.body.appendChild(t); t.select();
            try { document.execCommand('copy'); } catch { } t.remove();
        }
        btn.classList.add('done'); setTimeout(() => btn.classList.remove('done'), 1600);
    }
    document.addEventListener('click', (e) => {
        const b = e.target.closest('[data-share]'); if (!b) return;
        e.preventDefault(); e.stopPropagation(); shareWork(b);
    }, true);
    document.addEventListener('keydown', (e) => {
        const b = e.target.closest && e.target.closest('[data-share]');
        if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); shareWork(b); }
    }, true);

    // arriving from a work's page (?w=<id>): bring that card into view and light it up
    function spotlight() {
        const id = new URLSearchParams(location.search).get('w'); if (!id) return;
        const el = document.querySelector(`.card[data-id="${CSS.escape(id)}"], [data-story="${CSS.escape(id)}"]`); if (!el) return;
        setTimeout(() => {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            el.classList.add('spot'); setTimeout(() => el.classList.remove('spot'), 3600);
        }, 500);
    }

    // ---------- Start ----------
    load().then(d => {
        data = d;
        render(document.getElementById('works-dynamic'));
        secretEntry();
        boot();
        spotlight();
    });
})();
