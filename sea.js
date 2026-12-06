/* Living sea: animates the hero wave photo with a WebGL shader so the waves roll toward the viewer.
 * Falls back to the still photo when WebGL is missing or the visitor prefers reduced motion. */
(() => {
    const wrap = document.querySelector('.hero-sea');
    const photo = wrap && wrap.querySelector('img');
    if (!wrap || !photo) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const canvas = document.createElement('canvas');
    canvas.className = 'sea-gl';
    canvas.setAttribute('aria-hidden', 'true');
    const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false, alpha: false });
    if (!gl) return;

    const vs = `
        attribute vec2 a;
        varying vec2 vUv;
        void main() { vUv = vec2(a.x * 0.5 + 0.5, 0.5 - a.y * 0.5); gl_Position = vec4(a, 0.0, 1.0); }`;
    const fs = `
        precision mediump float;
        varying vec2 vUv;
        uniform sampler2D img;
        uniform vec2 res;
        uniform vec2 imgSize;
        uniform float t;

        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
            vec2 i = floor(p), f = fract(p);
            vec2 u = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                       mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
        }
        float fbm(vec2 p) {
            float v = 0.0, a = 0.5;
            for (int k = 0; k < 4; k++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
            return v;
        }

        void main() {
            // object-fit: cover, anchored to the top like the CSS fallback
            vec2 uv = vUv;
            float ca = res.x / res.y, ia = imgSize.x / imgSize.y;
            if (ca > ia) uv.y *= ia / ca; else uv.x = (uv.x - 0.5) * (ca / ia) + 0.5;

            float d = vUv.y;                         // 0 = horizon, 1 = closest to the viewer
            float near = mix(0.12, 1.0, d * d);
            vec2 p = vec2(uv.x * 3.0, 1.2 / (0.18 + d));   // perspective: rows bunch up toward the horizon

            // swells rolling toward the viewer, bent by slow noise so they never look like stripes
            float bend = fbm(p * 1.3 + vec2(t * 0.05, 0.0)) * 3.2;
            float swell = sin(p.y * 5.5 - t * 1.35 + bend);
            float swell2 = sin(p.y * 9.0 + p.x * 1.7 - t * 2.1 + bend * 0.6);
            float chop = fbm(vec2(p.x * 2.2 + t * 0.06, p.y * 2.4 - t * 0.55));

            vec2 disp = vec2((chop - 0.5) * 0.9 + swell2 * 0.15, swell * 0.55 + swell2 * 0.25) * 0.022 * near;
            vec3 col = texture2D(img, clamp(uv + disp, 0.0, 1.0)).rgb;

            // light on the crests, shade in the troughs
            float crest = smoothstep(0.55, 1.0, swell) * (0.6 + 0.4 * chop);
            col += vec3(0.78, 0.88, 1.0) * crest * 0.14 * near;
            col *= 1.0 - smoothstep(0.5, 1.0, -swell) * 0.10 * near;

            // foam lines that break on the strongest crests near the viewer
            float foam = smoothstep(0.92, 1.0, swell) * smoothstep(0.55, 0.75, chop) * smoothstep(0.35, 1.0, d);
            col = mix(col, vec3(0.93, 0.97, 1.0), foam * 0.35);

            // glitter: brief sparkles where the photo is already bright
            vec2 cell = floor(vUv * res / 3.0);
            float s = hash(cell + floor(t * 5.0));
            float lum = dot(col, vec3(0.299, 0.587, 0.114));
            col += vec3(1.0) * step(0.996, s) * smoothstep(0.55, 0.85, lum) * 0.55;

            gl_FragColor = vec4(col, 1.0);
        }`;

    const sh = (type, src) => {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
    };
    let prog;
    try {
        prog = gl.createProgram();
        gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs));
        gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    } catch (e) { console.warn('sea shader off:', e); return; }
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const U = (n) => gl.getUniformLocation(prog, n);
    const uRes = U('res'), uImg = U('imgSize'), uT = U('t');

    const start = () => {
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        try {
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, photo);
        } catch (e) { console.warn('sea texture off:', e); return; }
        gl.uniform2f(uImg, photo.naturalWidth, photo.naturalHeight);

        wrap.appendChild(canvas);
        wrap.classList.add('gl-on');

        const dprCap = Math.min(window.devicePixelRatio || 1, innerWidth < 720 ? 1.25 : 1.5);
        const resize = () => {
            const w = Math.max(1, Math.round(wrap.clientWidth * dprCap));
            const h = Math.max(1, Math.round(wrap.clientHeight * dprCap));
            if (canvas.width !== w || canvas.height !== h) {
                canvas.width = w; canvas.height = h;
                gl.viewport(0, 0, w, h);
                gl.uniform2f(uRes, w, h);
            }
        };
        resize();
        addEventListener('resize', resize);

        let running = true, raf = 0;
        const t0 = performance.now();
        const frame = (now) => {
            if (!running) return;
            gl.uniform1f(uT, (now - t0) / 1000);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            raf = requestAnimationFrame(frame);
        };
        const setRunning = (on) => {
            if (on === running) return;
            running = on;
            if (on) raf = requestAnimationFrame(frame); else cancelAnimationFrame(raf);
        };
        raf = requestAnimationFrame(frame);
        // pause when the hero is off screen or the tab is hidden, to save battery
        new IntersectionObserver(([e]) => setRunning(e.isIntersecting && !document.hidden)).observe(wrap);
        document.addEventListener('visibilitychange', () => setRunning(!document.hidden));
    };

    if (photo.complete && photo.naturalWidth) start();
    else photo.addEventListener('load', start, { once: true });
})();
