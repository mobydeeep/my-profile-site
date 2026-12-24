(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canHover = window.matchMedia('(hover: hover)').matches;

    // ----- Mobile menu -----
    const menuBtn = document.getElementById('menu-btn');
    const links = document.getElementById('nav-links');
    const setMenu = (open) => {
        links.classList.toggle('open', open);
        menuBtn.setAttribute('aria-expanded', String(open));
        document.body.style.overflow = open ? 'hidden' : '';
    };
    menuBtn.addEventListener('click', () => setMenu(!links.classList.contains('open')));
    links.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setMenu(false)));

    // ----- Nav background, scroll progress, active link -----
    const nav = document.getElementById('nav');
    const progress = document.querySelector('.progress');
    const sections = [...document.querySelectorAll('section[id]')];
    const navLinks = [...links.querySelectorAll('a')];
    let ticking = false;
    const onScroll = () => {
        const y = window.scrollY;
        const max = document.documentElement.scrollHeight - innerHeight;
        nav.classList.toggle('scrolled', y > 40);
        progress.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
        let current = '';
        sections.forEach(s => { if (y >= s.offsetTop - innerHeight * 0.4) current = s.id; });
        navLinks.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + current));
        ticking = false;
    };
    window.addEventListener('scroll', () => {
        if (!ticking) { requestAnimationFrame(onScroll); ticking = true; }
    }, { passive: true });
    onScroll();

    // ----- Reveal on scroll (staggered) -----
    const io = new IntersectionObserver((entries) => {
        entries.forEach(e => {
            if (!e.isIntersecting) return;
            const el = e.target;
            const siblings = [...el.parentElement.children].filter(c => c.classList.contains('reveal'));
            el.style.transitionDelay = `${Math.min(siblings.indexOf(el), 6) * 70}ms`;
            el.classList.add('visible');
            setTimeout(() => { el.style.transitionDelay = ''; }, 1200);
            io.unobserve(el);
        });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    document.querySelectorAll('.reveal').forEach(el => io.observe(el));

    // ----- Count-up stats -----
    const countIO = new IntersectionObserver((entries) => {
        entries.forEach(e => {
            if (!e.isIntersecting) return;
            const el = e.target, to = +el.dataset.to;
            if (reduce) { el.textContent = to; return; }
            const start = performance.now(), dur = 1400;
            const step = (t) => {
                const p = Math.min((t - start) / dur, 1);
                el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3)));
                if (p < 1) requestAnimationFrame(step);
            };
            requestAnimationFrame(step);
            countIO.unobserve(el);
        });
    }, { threshold: 0.6 });
    document.querySelectorAll('.count').forEach(el => countIO.observe(el));

    // ----- Category filter with sliding pill -----
    const filterBar = document.querySelector('.filters');
    const pill = document.querySelector('.filter-pill');
    const filters = [...document.querySelectorAll('.filter')];
    const cats = [...document.querySelectorAll('.category')];
    const movePill = (btn) => {
        pill.style.width = btn.offsetWidth + 'px';
        pill.style.transform = `translateX(${btn.offsetLeft}px)`;
    };
    filters.forEach(btn => btn.addEventListener('click', () => {
        filters.forEach(b => { b.classList.toggle('active', b === btn); b.setAttribute('aria-selected', String(b === btn)); });
        movePill(btn);
        // scroll only the bar itself; scrollIntoView would also move the page
        filterBar.scrollTo({ left: btn.offsetLeft - (filterBar.clientWidth - btn.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' });
        const f = btn.dataset.filter;
        cats.forEach(c => {
            const show = f === 'all' || c.dataset.cat === f;
            c.classList.toggle('hide', !show);
            if (show) c.querySelectorAll('.reveal').forEach(el => el.classList.add('visible'));
        });
        // back to the start of the list with the bar still stuck in place, so the buttons never
        // move under the finger. Instant: a tap during a smooth scroll is swallowed on phones.
        const bar = getComputedStyle(filterBar);
        const list = cats.find(c => !c.classList.contains('hide'));
        if (!list) return;
        const top = Math.ceil(list.getBoundingClientRect().top + window.scrollY
            - parseFloat(bar.marginBottom) - filterBar.offsetHeight - parseFloat(bar.top));
        if (window.scrollY > top) window.scrollTo({ top, behavior: 'instant' });
    }));
    const syncPill = () => movePill(filterBar.querySelector('.filter.active'));
    window.addEventListener('resize', syncPill);
    // fade the edge that still hides buttons
    const edges = () => {
        const x = filterBar.scrollLeft, max = filterBar.scrollWidth - filterBar.clientWidth;
        filterBar.classList.toggle('more-l', x > 4);
        filterBar.classList.toggle('more-r', x < max - 4);
    };
    filterBar.addEventListener('scroll', edges, { passive: true });
    window.addEventListener('resize', edges);
    window.addEventListener('load', edges);
    if (document.fonts) document.fonts.ready.then(edges);
    edges();
    window.addEventListener('load', syncPill);
    if (document.fonts) document.fonts.ready.then(syncPill);
    syncPill();

    // nav link to a hidden category: switch the filter to it first
    document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', () => {
        const t = document.querySelector(a.getAttribute('href'));
        if (t && t.classList.contains('category') && t.classList.contains('hide')) {
            filters.find(b => b.dataset.filter === t.dataset.cat)?.click();
        }
    }));

    if (reduce) return;

    // ----- Cursor glow -----
    if (canHover) {
        const glow = document.querySelector('.cursor-glow');
        window.addEventListener('pointermove', (e) => {
            glow.style.transform = `translate3d(${e.clientX - 210}px, ${e.clientY - 210}px, 0)`;
        }, { passive: true });
    }

    // ----- Card tilt + spotlight -----
    if (canHover) {
        document.querySelectorAll('.tilt').forEach(card => {
            card.addEventListener('pointermove', (e) => {
                const r = card.getBoundingClientRect();
                const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
                card.style.setProperty('--mx', `${x * 100}%`);
                card.style.setProperty('--my', `${y * 100}%`);
                card.style.setProperty('--rx', `${(0.5 - y) * 7}deg`);
                card.style.setProperty('--ry', `${(x - 0.5) * 9}deg`);
                card.style.transform = `perspective(900px) rotateX(var(--rx)) rotateY(var(--ry)) translateY(-4px)`;
            });
            card.addEventListener('pointerleave', () => {
                card.style.setProperty('--rx', '0deg');
                card.style.setProperty('--ry', '0deg');
                card.style.transform = '';
            });
        });

        // ----- Magnetic button -----
        document.querySelectorAll('.magnetic').forEach(btn => {
            btn.addEventListener('pointermove', (e) => {
                const r = btn.getBoundingClientRect();
                btn.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.25}px, ${(e.clientY - r.top - r.height / 2) * 0.35}px)`;
            });
            btn.addEventListener('pointerleave', () => { btn.style.transform = ''; });
        });
    }

    // ===== Touch devices: make the page react without a mouse =====
    if (!canHover) {
        document.documentElement.classList.add('touch');

        // Tap ripple on cards and buttons
        document.querySelectorAll('.card, .btn, .read-btn, .filter, .qr').forEach(el => {
            el.addEventListener('pointerdown', (e) => {
                const r = el.getBoundingClientRect();
                const dot = document.createElement('span');
                dot.className = 'tap-ripple';
                dot.style.left = (e.clientX - r.left) + 'px';
                dot.style.top = (e.clientY - r.top) + 'px';
                if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
                el.style.overflow = 'hidden';
                el.appendChild(dot);
                setTimeout(() => dot.remove(), 700);
            });
        });

        // Glow follows the finger while it moves
        const glow = document.querySelector('.cursor-glow');
        window.addEventListener('touchmove', (e) => {
            const t = e.touches[0];
            glow.classList.add('on');
            glow.style.transform = `translate3d(${t.clientX - 150}px, ${t.clientY - 150}px, 0)`;
        }, { passive: true });
        window.addEventListener('touchend', () => glow.classList.remove('on'), { passive: true });

        // Cards tilt and light up as they scroll through the screen
        const tiltEls = [...document.querySelectorAll('.card, .about-card, .qr')];
        let tilt = { x: 0, y: 0 };
        const update = () => {
            const vh = innerHeight;
            tiltEls.forEach(el => {
                const r = el.getBoundingClientRect();
                if (r.bottom < 0 || r.top > vh || !el.classList.contains('visible') && el.classList.contains('reveal')) return;
                const p = (r.top + r.height / 2) / vh;          // 0 top .. 1 bottom
                const rx = (0.5 - p) * 14 + tilt.y * 6;
                const ry = tilt.x * 8;
                el.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
                el.style.setProperty('--my', `${Math.min(Math.max((1 - p) * 100, 0), 100)}%`);
                el.style.setProperty('--mx', `${50 + tilt.x * 40}%`);
                el.classList.toggle('in-focus', p > 0.28 && p < 0.62);
            });
        };
        let queued = false;
        const queue = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; update(); heroTouch(); }); } };
        window.addEventListener('scroll', queue, { passive: true });
        window.addEventListener('resize', queue);

        // Hero logo drifts with the finger and with scroll
        const hero = document.getElementById('hero');
        const tail = document.querySelector('.hero-tail');
        const word = document.querySelector('.hero-word');
        const ripple = document.querySelector('.hero-ripple');
        let finger = { x: 0, y: 0 };
        hero.addEventListener('touchmove', (e) => {
            const t = e.touches[0];
            finger.x = (t.clientX / innerWidth - 0.5) * 2;
            finger.y = (t.clientY / innerHeight - 0.5) * 2;
            queue();
        }, { passive: true });
        hero.addEventListener('touchend', () => { finger = { x: 0, y: 0 }; queue(); }, { passive: true });
        const heroTouch = () => {
            const y = Math.min(window.scrollY, innerHeight);
            const fx = finger.x + tilt.x, fy = finger.y + tilt.y;
            tail.style.transform = `translate(${fx * 16}px, ${fy * 10 - y * 0.25}px) rotate(${fx * 6}deg)`;
            word.style.transform = `translate(${fx * -8}px, ${-y * 0.12}px)`;
            ripple.style.transform = `translateX(${fx * 10}px) scaleX(${1 + Math.abs(fx) * 0.15})`;
        };

        // Tilting the phone moves things too (where the browser allows it without asking)
        window.addEventListener('deviceorientation', (e) => {
            if (e.gamma == null) return;
            tilt.x = Math.max(-1, Math.min(1, e.gamma / 30));
            tilt.y = Math.max(-1, Math.min(1, (e.beta - 45) / 30));
            queue();
        });

        setTimeout(update, 600);
    }

    // ----- Hero parallax -----
    const clouds = document.querySelectorAll('.cloud');
    window.addEventListener('scroll', () => {
        const y = window.scrollY;
        if (y > innerHeight) return;
        clouds.forEach((c, i) => { c.style.translate = `0 ${y * (0.2 + i * 0.1)}px`; });
    }, { passive: true });
})();
