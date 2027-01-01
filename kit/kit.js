/* 课件底座 K。一节课 = K.lesson({ setup, update, draw, scenes })。
   零依赖，不联网，不收集任何数据；只在本机记住学生猜的答案。 */
(function () {
  'use strict';
  const K = (window.K = { noGL: /[?&#]nogl/.test(location.href) }), $ = (s) => document.querySelector(s);

  /* ---------- 小工具 ---------- */
  K.TAU = Math.PI * 2;
  K.clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  K.lerp = (a, b, t) => a + (b - a) * t;
  K.smooth = (a, b, v) => { const t = K.clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  K.ease = { io: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2), out: (t) => 1 - Math.pow(1 - t, 3), in: (t) => t * t * t, lin: (t) => t };
  K.wrap = (a, m = K.TAU) => ((a % m) + m) % m;                       // 角度归到 0..m
  K.near = (a, b, m = K.TAU) => { const d = K.wrap(a - b, m); return d > m / 2 ? d - m : d; }; // 两个角的有符号差
  K.rng = (seed = 1) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  K.hex = (h) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16));
  K.mix = (a, b, t) => { const p = K.hex(a), q = K.hex(b); return `rgb(${p.map((v, i) => Math.round(K.lerp(v, q[i], t))).join(',')})`; };
  K.rgba = (h, a) => `rgba(${K.hex(h).join(',')},${a})`;
  K.h = (sel, attr, ...kids) => { const [tag, ...cls] = sel.split('.'), e = document.createElement(tag || 'div'); if (cls.length) e.className = cls.join(' '); for (const k in attr || {}) { const v = attr[k]; if (k === 'html') e.innerHTML = v; else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v); else if (v === true) e.setAttribute(k, ''); else if (v !== false && v != null) e.setAttribute(k, v); } kids.forEach((c) => c != null && e.append(c)); return e; };
  K.frac = (a, b) => `<span class="fr"><span>${a}</span><span>${b}</span></span>`;

  /* ---------- 缓动：K.to(对象, {属性: 目标}, 秒, 完成后做什么) ---------- */
  const tweens = [];
  K.to = (o, to, sec = 1, done, ease = K.ease.io) => { for (const k in to) for (let i = tweens.length; i--;) if (tweens[i].o === o && k in tweens[i].to) delete tweens[i].to[k]; const t = { o, to: { ...to }, from: {}, t: 0, sec: calm ? Math.min(sec, 0.01) : sec, done, ease }; for (const k in to) t.from[k] = o[k]; tweens.push(t); return t; };
  K.stop = (o) => { for (let i = tweens.length; i--;) if (tweens[i].o === o) tweens.splice(i, 1); };   // 停掉一个对象身上所有的缓动
  // 过几秒再做：跟着课件的时钟走，翻页就自动取消。课件里不要用 setTimeout
  let waits = []; K.later = (sec, fn) => { const w = { t: sec, fn }; waits.push(w); return () => { waits = waits.filter((x) => x !== w); }; };
  const runWaits = (dt) => { const due = waits.filter((w) => (w.t -= dt) <= 0); if (due.length) { waits = waits.filter((w) => w.t > 0); due.forEach((w) => w.fn()); } };
  const runTweens = (dt) => { const over = []; for (let i = 0; i < tweens.length; i++) { const w = tweens[i]; w.t += dt; const p = K.clamp(w.t / w.sec), e = w.ease(p); for (const k in w.to) w.o[k] = p >= 1 ? w.to[k] : w.from[k] + (w.to[k] - w.from[k]) * e; if (p >= 1) { tweens.splice(i--, 1); if (w.done) over.push(w.done); } } over.forEach((f) => f()); };
  const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; K.calm = calm;

  /* ---------- 声音：全部现场合成 ---------- */
  let ac, out, mute = false;
  try { mute = localStorage.getItem('aem:mute') === '1'; } catch (e) { /* 有的浏览器打开本地文件时不给存 */ }
  K.audio = () => { if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ac = new A(); out = ac.createGain(); out.gain.value = mute ? 0 : 0.5; out.connect(ac.destination); } if (ac.state === 'suspended') ac.resume(); return { ctx: ac, out }; };
  K.tone = (f, dur = 0.18, { type = 'sine', gain = 0.2, to = f, at = 0 } = {}) => { if (testing) return; const a = K.audio(); if (!a) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.03); };
  K.sfx = { tap: () => K.tone(520, 0.07, { gain: 0.1, to: 640 }), pick: () => { K.tone(440, 0.12, { gain: 0.13 }); K.tone(660, 0.16, { gain: 0.1, at: 0.06 }); }, ok: () => [523, 659, 784].forEach((f, i) => K.tone(f, 0.3, { type: 'triangle', gain: 0.15, at: i * 0.09 })), page: () => K.tone(300, 0.1, { type: 'triangle', gain: 0.06, to: 380 }) };

  /* ---------- 舞台 ---------- */
  const S = (K.S = { w: 0, h: 0, dpr: 1, q: 1, portrait: false, safe: {} });
  const cv = document.createElement('canvas'), ctx = cv.getContext('2d'); S.ctx = ctx; S.canvas = cv;
  let G = null, L, W, cur = -1, clock = 0, testing = false;

  const fit = () => {
    S.w = Math.max(1, window.innerWidth); S.h = Math.max(1, window.innerHeight); S.portrait = S.h >= S.w;
    S.dpr = Math.min(window.devicePixelRatio || 1, 2) * S.q; S.rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    cv.width = Math.round(S.w * S.dpr); cv.height = Math.round(S.h * S.dpr); if (G) G.size(S.w, S.h, S.dpr);
    layout(true); if (L && L.resize) L.resize(W, S);
  };
  // 画面里没有被讲台、顶栏盖住的地方。重要的东西都画在 S.safe 里
  // 讲台放哪边：课或某一页写 side: 'right' | 'bottom'，不写就在左边。竖屏一律在下面；横着的手机太矮，'bottom' 退回左边
  const sideOf = () => { if (S.portrait || !L || cur < 0) return ''; const v = L.scenes[cur].side || L.side || 'left'; return v === 'bottom' && S.h <= 480 ? 'left' : v; };
  const layout = (snap) => { const side = sideOf(), B = document.body.classList; ['right', 'bottom'].forEach((v) => B.toggle('side-' + v, side === v)); const p = $('#panel').getBoundingClientRect(), r = S.rem, bare = L && cur >= 0 && L.scenes[cur].bare;
    const to = S.portrait ? { x: r, y: 3.4 * r, w: S.w - 2 * r, h: Math.max(80, (bare ? S.h - 5 * r : p.top) - 4.4 * r) } : bare ? { x: 2 * r, y: 3.6 * r, w: S.w - 4 * r, h: S.h - 7.6 * r } : side === 'right' ? { x: 2 * r, y: 3.6 * r, w: p.left - 3.6 * r, h: S.h - 7.6 * r } : side === 'bottom' ? { x: 2 * r, y: 3.6 * r, w: S.w - 4 * r, h: p.top - 4.4 * r } : { x: p.right + 1.6 * r, y: 3.6 * r, w: S.w - p.right - 3.4 * r, h: S.h - 7.6 * r };
    S.panel = bare || S.portrait ? null : side === 'right' ? { x: p.left - r, y: 0, w: S.w - p.left + r, h: S.h } : side === 'bottom' ? { x: 0, y: p.top - 0.6 * r, w: S.w, h: S.h - p.top + 0.6 * r } : { x: 0, y: 0, w: p.right + r, h: S.h }; K.stop(S.safe); if (snap || calm) Object.assign(S.safe, to); else K.to(S.safe, to, 0.6); };

  /* ---------- WebGL：G.prog(片元着色器)、G.draw(...)、G.bake(...) 烘焙贴图 ---------- */
  const makeGL = () => {
    const c = document.createElement('canvas'), o = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }, gl = c.getContext('webgl', o); if (!gl) return null;
    $('#stage').insertBefore(c, cv); const cap = 2.4e6; let sc = 1, H = 1;
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const VS = 'attribute vec2 a;uniform vec4 uRect;varying vec2 uv;void main(){uv=a;gl_Position=vec4(uRect.xy+a*uRect.zw,0.,1.);}';
    const HEAD = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nvarying vec2 uv;uniform vec2 uRes;uniform float uTime;\n' + K.glsl;
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const g = {
      gl, size(w, h, d) { sc = Math.min(d, Math.sqrt(cap / (w * h))); H = h; c.width = Math.round(w * sc); c.height = Math.round(h * sc); g.w = w; g.h = h; g.scale = sc; },
      prog(frag) { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, HEAD + frag)); gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p)); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); u[k] = { l: gl.getUniformLocation(p, a.name), t: a.type }; } return { p, u }; },
      set(P, vals) { gl.useProgram(P.p); let unit = 0; for (const k in vals) { const u = P.u[k], v = vals[k]; if (!u) continue; if (u.t === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(u.l, unit++); } else if (u.t === gl.FLOAT) v.length ? gl.uniform1fv(u.l, v) : gl.uniform1f(u.l, v); else if (u.t === gl.FLOAT_VEC2) gl.uniform2fv(u.l, v); else if (u.t === gl.FLOAT_VEC3) gl.uniform3fv(u.l, v); else if (u.t === gl.FLOAT_VEC4) gl.uniform4fv(u.l, v); else if (u.t === gl.FLOAT_MAT3) gl.uniformMatrix3fv(u.l, false, v); else gl.uniform1i(u.l, v); } },
      // 在屏幕的矩形 r（CSS 像素）里跑一遍着色器；着色器输出预乘透明度的颜色
      draw(P, r, vals, blend = true) { const x = r.x === undefined ? { x: 0, y: 0, w: g.w, h: g.h } : r; blend ? gl.enable(gl.BLEND) : gl.disable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); g.set(P, { uTime: clock, ...vals, uRes: [x.w, x.h], uRect: [(x.x / g.w) * 2 - 1, 1 - ((x.y + x.h) / g.h) * 2, (x.w / g.w) * 2, (x.h / g.h) * 2] }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); },
      // 烘焙：着色器只跑一次，结果存成贴图。长宽要是 2 的幂
      bake(frag, w, h, vals, raw) { const P = g.prog(frag), t = g.tex(null, w, h, false), f = gl.createFramebuffer(), n = 8; gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); g.set(P, { ...vals, uRes: [w, h], uRect: [-1, -1, 2, 2] }); gl.enable(gl.SCISSOR_TEST); for (let i = 0; i < n; i++) { gl.scissor(0, (h / n) * i, w, h / n); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.flush(); } gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.bindTexture(gl.TEXTURE_2D, t); if (raw) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); } else { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); } return t; },
      tex(data, w, h, mip = true) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); if (data && data.nodeName) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, data); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip && w ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (mip && w) gl.generateMipmap(gl.TEXTURE_2D); return t; },
      begin() { gl.viewport(0, 0, c.width, c.height); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); },
    };
    c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); G = null; c.remove(); L.gl(null, W, S); });
    c.addEventListener('webglcontextrestored', () => startGL());
    return g;
  };
  // 着色器里现成的噪声：hash、noise、fbm（二维和三维）
  K.glsl = 'float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*noise(p);p=p*2.03+17.1;a*=.5;}return s;}float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*noise(p);p=p*2.03+17.1;a*=.5;}return s;}\n';
  // 课件的 gl(G) 会被调用一次；没有 WebGL 时 G 是 null，课件要自己换成简版画法
  const startGL = () => { if (!L.gl) return; try { G = K.noGL ? null : makeGL(); if (G) G.size(S.w, S.h, S.dpr); L.gl(G, W, S); } catch (e) { console.error(e); const c = G && G.gl.canvas; G = null; if (c) c.remove(); L.gl(null, W, S); } };

  /* ---------- 能拖的东西：一个看不见的按钮盖在画面上，鼠标、触屏、键盘都能用 ---------- */
  const handles = [];
  // K.handle({ at:()=>({x,y}), r:半径, on:()=>现在能不能拖, move(x,y), start, end, key(dx,dy), label })
  K.handle = (o) => { const b = K.h('button', { type: 'button', 'aria-label': o.label || '拖动' }); $('#handles').append(b); const h = { ...o, b, used: false, grab: null };
    const drop = () => { if (!h.grab) return; h.grab = null; if (o.end) o.end(W); };
    b.addEventListener('pointerdown', (e) => { K.audio(); const p = o.at(W, S); h.grab = { id: e.pointerId, dx: p.x - e.clientX, dy: p.y - e.clientY }; try { b.setPointerCapture(e.pointerId); } catch (_) { /* 旧浏览器 */ } h.used = true; b.classList.remove('hint'); if (o.start) o.start(W); e.preventDefault(); });
    b.addEventListener('pointermove', (e) => { if (h.grab && e.pointerId === h.grab.id) o.move(e.clientX + h.grab.dx, e.clientY + h.grab.dy, W, S); });
    b.addEventListener('pointerup', drop); b.addEventListener('pointercancel', drop); b.addEventListener('lostpointercapture', drop);
    b.addEventListener('keydown', (e) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d && o.key) { o.key(d[0], d[1], W, S); h.used = true; b.classList.remove('hint'); e.preventDefault(); e.stopPropagation(); } });
    handles.push(h); return h; };
  const placeHandles = () => { for (const h of handles) { const on = !h.on || h.on(W); h.b.hidden = !on; if (!on) continue; const p = h.at(W, S), r = Math.max(24, typeof h.r === 'function' ? h.r(W, S) : h.r || 24); h.b.style.width = h.b.style.height = 2 * r + 'px'; h.b.style.transform = `translate(${p.x - r}px,${p.y - r}px)`; h.b.classList.toggle('hint', !h.used); } };

  /* ---------- 画面上的字：K.tag('名字', 文字, x, y, {op, dx, dy, color}) 每帧调用 ---------- */
  const tags = {}; K.tag = (id, text, x, y, { op = 1, ax = 0.5, ay = 0.5, color = '', size = '' } = {}) => { let t = tags[id]; if (!t) { t = tags[id] = { e: K.h('span'), s: '' }; $('#tags').append(t.e); } if (t.s !== text) { t.e.textContent = text; t.s = text; } t.f = clock; t.e.style.opacity = op; t.e.style.color = color; t.e.style.fontSize = size; t.e.style.transform = `translate(${x}px,${y}px) translate(${-ax * 100}%,${-ay * 100}%)`; };
  const sweepTags = () => { for (const k in tags) if (tags[k].f !== clock) tags[k].e.style.opacity = 0; };

  /* ---------- 讲台上的控件 ---------- */
  const ui = { el: null };
  // 讲台放不下时能滚动，底部渐隐提示下面还有；新出现的解释自动滚到看得见的地方
  const more = () => { const e = ui.root; if (e) e.classList.toggle('more', Math.max(0, ...[...e.children].filter((c) => c.offsetHeight).map((c) => c.getBoundingClientRect().bottom)) - e.getBoundingClientRect().bottom > 6); }, reveal = (e) => requestAnimationFrame(() => { const r = ui.root; if (!r || !r.contains(e)) return; const d = e.getBoundingClientRect().bottom - r.getBoundingClientRect().bottom; if (d > 0) r.scrollTop += d + 4; more(); }); ui.reveal = reveal;
  const put = (e) => { ui.el.append(e); return e; };
  ui.p = (html, cls = '') => put(K.h('p' + (cls ? '.' + cls : ''), { html }));
  ui.eq = (html) => put(K.h('div.eq', { html }));
  // 猜一猜：只记下来，不当场判对错
  ui.guess = (id, options, onPick) => { const box = put(K.h('div', { role: 'group' })), bs = options.map((o, i) => K.h('button.pick', { type: 'button', onclick: () => { K.sfx.pick(); mem(id, i); mark(i); done(); if (onPick) onPick(i, W); } }, o)), mark = (i) => bs.forEach((b, j) => { b.classList.toggle('on', i === j); b.setAttribute('aria-pressed', i === j); }); bs.forEach((b) => box.append(b)); const m = mem(id); if (m != null) { mark(m); done(true); } return box; };
  // 收尾的小测：options = [{ t: 选项, ok: 是否正确, why: 解释 }]。答错先给针对性的解释，再错一次就公布答案
  ui.quiz = (q, options, onOver, last = true) => { put(K.h('p', { html: q })); const box = put(K.h('div', { role: 'group' })), why = put(K.h('p.sub.why', { hidden: true, 'aria-live': 'polite' })); let miss = 0, over = false; if (last) quizzes++;
    const show = (html, yes) => { why.hidden = false; why.className = 'sub why' + (yes ? ' yes' : ''); why.innerHTML = html; reveal(why); }, end = () => { over = true; bs.forEach((b) => { if (!b.classList.contains('yes')) b.hidden = true; }); if (onOver) onOver(W); if (last && !--quizzes) done(); };
    const bs = options.map((o, i) => K.h('button.pick', { type: 'button', onclick: () => { if (over || bs[i].classList.contains('no')) return; if (o.ok) { bs[i].classList.add('yes'); K.sfx.ok(); end(); show(o.why, true); return; } miss++; bs[i].classList.add('no'); K.sfx.tap(); if (miss < 2) return show(o.why); const r = options.findIndex((x) => x.ok); bs[r].classList.add('yes'); end(); show(o.why.replace(/，再想想[^。]*。/g, '。').replace(/再想想[^。]*。/g, '') + '<br>' + options[r].why, true); } }, o.t)); bs.forEach((b) => box.append(b)); return box; };
  // 几道题一道一道出：list = [{ q, options, before?(W), after?(W) }]，before 在出题时调用，after 在答完时调用
  ui.quizzes = (list) => { const host = ui.el, box = put(K.h('div')); quizzes++; const ask = (i) => { const o = list[i]; box.innerHTML = ''; ui.el = box; if (o.before) o.before(W); if (list.length > 1) ui.p(`第 ${i + 1} 题，共 ${list.length} 题`, 'sub'); ui.quiz(o.q, o.options, () => { if (o.after) o.after(W); if (i === list.length - 1) { if (!--quizzes) done(); return; } ui.el = box; const b = ui.buttons([{ text: '下一题', on: () => ask(i + 1) }])[0]; b.classList.add('main'); reveal(b); ui.el = host; }, false); ui.el = host; }; ask(0); };
  ui.slider = ({ label, min = 0, max = 1, step = 0.01, value, get, fmt = (v) => v, on }) => { const out = K.h('output'), r = K.h('input', { type: 'range', min, max, step, 'aria-label': label }), show = () => { out.textContent = fmt(+r.value); r.style.setProperty('--v', ((r.value - min) / (max - min)) * 100 + '%'); }, set = (v) => { r.value = v; show(); }; r.addEventListener('input', () => { K.audio(); show(); on(+r.value, W); }); r.addEventListener('pointerup', () => r.blur()); set(value !== undefined ? value : get(W)); if (get) live.push(() => { if (document.activeElement !== r || !r.matches(':active')) { const v = get(W); if (Math.abs(v - r.value) > step / 2) set(v); } }); put(K.h('label.sl', null, K.h('span', null, label, out), r)); return { set, input: r }; };
  ui.buttons = (list) => { const box = put(K.h('div.row')); return list.map((o) => { const b = K.h('button.go', { type: 'button', onclick: () => { K.sfx.tap(); o.on(W); } }, o.text); if (o.active) live.push(() => { const a = !!o.active(W); b.classList.toggle('on', a); b.setAttribute('aria-pressed', a); }); box.append(b); return b; }); };
  // 任务清单：[{ text, test(W), done?, hold?, after? }]。条件满足就自动打勾，不用学生交卷；after 是打勾后换上的字
  ui.tasks = (list, onAll) => { const ul = put(K.h('ul.tasks')), li = list.map((t) => { const e = K.h('li', null, t.text); ul.append(e); return e; }), ok = list.map(() => false); live.push((dt) => list.forEach((t, i) => { if (ok[i]) return; t.held = t.test(W) ? (t.held || 0) + dt : 0; if (t.held > (t.hold === undefined ? 0.35 : t.hold)) { ok[i] = true; li[i].classList.add('ok'); if (t.after) li[i].textContent = t.after; K.sfx.ok(); if (t.done) t.done(W); if (ok.every(Boolean)) { done(); if (onAll) onAll(W); } } })); return { ok }; };
  ui.live = (fn) => { const e = put(K.h('p')); let last; live.push(() => { const s = fn(W); if (s !== last) { e.innerHTML = s; last = s; } }); return e; };
  ui.copy = (text, label = '复制') => { const b = K.h('button.go', { type: 'button', onclick: () => { K.sfx.tap(); const ok = () => { b.textContent = '已复制'; setTimeout(() => (b.textContent = label), 1600); }, old = () => { const t = K.h('textarea', { style: 'position:fixed;top:0;left:0;opacity:0' }); t.value = text; document.body.append(t); t.select(); try { document.execCommand('copy') ? ok() : (b.textContent = '这里不能复制'); } catch (e) { b.textContent = '这里不能复制'; } t.remove(); }; if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(ok, old); else old(); } }, label); put(K.h('div.row', null, b)); return b; };
  // 最后一页放一块路牌，通到课程地图里的下一节。在 Claude 的教学楼里没有别的文件，就不放
  ui.nextStop = () => { const n = (window.LESSON || {}).next; if (n && !(fromHome && fromHome[1] === 'room')) put(K.h('div.row', null, K.h('a.go.stop', { href: `../${n.id}/index.html${fromHome ? '#home' : ''}` }, `下一站：${n.title}`))); };
  K.ui = ui;

  /* ---------- 记住学生的猜测（只存在这台设备上） ---------- */
  const store = {}; const mem = (k, v) => { const key = `aem:${L.id}:${k}`; if (v === undefined) { if (k in store) return store[k]; try { const s = sessionStorage.getItem(key); return s == null ? null : JSON.parse(s); } catch (e) { return null; } } store[k] = v; try { sessionStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* 存不了就算了 */ } }; K.mem = mem;

  /* ---------- 翻页 ---------- */
  // 讲台里的字变多变少，画面跟着重新让位
  let tall = 0, press = false, late = false; const watch = window.ResizeObserver ? new ResizeObserver(() => { more(); const h = $('#panel').offsetHeight; if (S.portrait && cur >= 0 && Math.abs(h - tall) > 4 && !testing) { if (press) late = true; else layout(); } tall = h; }) : null;   // 手指还按着画面时先不重排，不然东西会从手指下跑掉
  window.addEventListener('pointerdown', (e) => { press = !!(e.target.closest && e.target.closest('#stage,#handles')); }, true); ['pointerup', 'pointercancel'].forEach((n) => window.addEventListener(n, () => { press = false; if (late) { late = false; layout(); } }, true));
  let live = [], seen = [], finished = false, quizzes = 0, dots = [], next, prev;
  const done = (quiet) => { if (finished) return; finished = true; next.classList.add('main'); if (!quiet && L.scenes[cur].onDone) L.scenes[cur].onDone(W); };
  K.done = done;
  const go = (i) => {
    i = K.clamp(i, 0, L.scenes.length - 1); if (i === cur) return; const from = cur, old = L.scenes[cur]; if (old && old.leave) old.leave(W);
    cur = i; waits = []; live = []; finished = false; quizzes = 0; seen[i] = true; const s = L.scenes[i], box = K.h('div.in.rise'); next.classList.remove('main'); handles.forEach((h) => { h.used = false; });
    box.append(K.h('h1', { html: s.h })); if (s.p) [].concat(s.p).forEach((t) => box.append(K.h('p', { html: t }))); ui.el = ui.root = box; box.addEventListener('scroll', more); if (s.ui) s.ui(ui, W); $('#panel').replaceChildren ? $('#panel').replaceChildren(box) : ($('#panel').innerHTML = '', $('#panel').append(box));
    $('#panel').hidden = !!s.bare; dots.forEach((d, j) => { d.classList.toggle('on', j === i); d.classList.toggle('seen', !!seen[j]); d.setAttribute('aria-current', j === i ? 'step' : 'false'); }); prev.disabled = i === 0; next.textContent = i === L.scenes.length - 1 ? '再来一遍' : s.next || '继续'; if (!s.ui || s.free) done(true);
    layout(from < 0); tall = $('#panel').offsetHeight; more(); if (watch) { watch.disconnect(); watch.observe(box); } try { history.replaceState(null, '', '#' + (K.noGL ? 'nogl&' : '') + (fromHome ? fromHome[1] + '&' : '') + 'p' + (i + 1)); } catch (e) { /* 有的地方不让改地址 */ } if (s.enter) s.enter(W, from); note(); if (from >= 0) K.sfx.page();
  };
  // 一页里有好几步的，写 turn(d, W)：自己走得动就返回 true，走完了返回 false，再翻到下一页
  const step = (d) => { const s = L.scenes[cur]; if (s.turn && s.turn(d, W)) return; if (d > 0 && cur === L.scenes.length - 1) go(0); else go(cur + d); };
  K.nextText = (text, main) => { next.textContent = text; next.classList.toggle('main', !!main); };
  const note = () => { const s = L.scenes[cur], n = $('#note'), A = (window.LESSON || {}).about || {}, li = (a) => '<ul>' + (a || []).map((x) => `<li>${x}</li>`).join('') + '</ul>', open = n.querySelector('details') && n.querySelector('details').open; n.innerHTML = '';
    n.append(K.h('h2', null, `教师备注 ${cur + 1} / ${L.scenes.length}`), K.h('p', { html: s.say || '这一页没有备注。' }), K.h('small', null, `约 ${s.min || 1} 分钟。键盘：T 收起备注，B 黑屏，F 全屏。`));
    n.append(K.h('details', open ? { open: true } : null, K.h('summary', null, '关于这节课'), K.h('div', { html: `<p>${A.fit || ''}</p>${A.simplified ? '<p>为了看得清，这节课做了这些简化：</p>' + li(A.simplified) : ''}${A.sources ? '<p>依据：</p>' + li(A.sources) : ''}<p>免费开源课件，由 AI 辅助编写，非官方，未经出版社授权或认可。${A.net || '不联网，不收集任何信息。'}猜过的答案只留在这个标签页里，关掉就没了。</p>` }), K.h('button', { type: 'button', onclick: (e) => { for (const k in store) delete store[k]; try { [localStorage, sessionStorage].forEach((s) => Object.keys(s).filter((k) => k.indexOf('aem:') === 0).forEach((k) => s.removeItem(k))); } catch (_) { /* 本来就没存 */ } e.target.textContent = '已清除'; } }, '清除刚才的记录'))); };

  const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`, I = { on: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.500 9.500zM15.500 9a4 4 0 010 6M18 6.500a7.500 7.500 0 010 11"/>', off: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/>', full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', note: '<path d="M5 4h14v16H5zM8.500 9h7M8.500 12.500h7M8.500 16h4"/>' };
  const fromHome = /[#&](home|room)\b/.exec(location.hash), home = () => fromHome || /\.github\.io$/.test(location.hostname);   // 从教学楼首页进来的，左上角给一条回去的路
  const chrome = () => {
    const snd = K.h('button', { type: 'button', 'aria-label': '声音', html: icon(mute ? I.off : I.on), onclick: () => { mute = !mute; try { localStorage.setItem('aem:mute', mute ? '1' : '0'); } catch (e) { /* 存不了就算了 */ } K.audio(); if (out) out.gain.value = mute ? 0 : 0.5; snd.innerHTML = icon(mute ? I.off : I.on); } });
    const R = document.documentElement, canFull = R.requestFullscreen || R.webkitRequestFullscreen, full = () => { const on = document.fullscreenElement || document.webkitFullscreenElement; (on ? document.exitFullscreen || document.webkitExitFullscreen : canFull).call(on ? document : R); };
    $('#bar').append(home() ? K.h('a.name', { href: '../../index.html', onclick: (e) => { if (fromHome && fromHome[1] === 'room') { e.preventDefault(); window.parent.postMessage('aem:home', '*'); } }, html: `${icon('<path d="M14.5 5l-7 7 7 7"/>')}<span>教学楼</span>` }) : K.h('span.name', null, L.title), K.h('button', { type: 'button', 'aria-label': '教师备注', html: icon(I.note), onclick: () => ($('#note').hidden = !$('#note').hidden) }), snd); if (canFull) $('#bar').append(K.h('button', { type: 'button', 'aria-label': '全屏', html: icon(I.full), onclick: full }));
    prev = K.h('button.go.prev', { type: 'button', 'aria-label': '上一页', html: icon('<path d="M14.500 5.500L8 12l6.500 6.500"/>'), onclick: () => step(-1) }); prev.firstChild.setAttribute('style', 'width:1.4rem;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round'); next = K.h('button.go.next', { type: 'button', onclick: () => step(1) }); dots = L.scenes.map((s, i) => K.h('button', { type: 'button', 'aria-label': `第 ${i + 1} 页`, onclick: () => go(i) }, K.h('i'))); const d = K.h('div.dots', null, ...dots); $('#nav').append(prev, d, K.h('span', { style: 'flex:1' }), next);
    // 键盘和翻页笔：→ 空格 PageDown 下一页，← PageUp 上一页，B 或 . 黑屏，F 全屏，T 备注
    window.addEventListener('keydown', (e) => { document.body.classList.add('kb'); const k = e.key, t = document.activeElement, busy = t && t !== document.body && (t.tagName === 'INPUT' || t.tagName === 'BUTTON' || t.tagName === 'SUMMARY'), range = t && t.type === 'range'; if (k === 'F5' && (document.fullscreenElement || document.webkitFullscreenElement)) e.preventDefault(); if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (k === 'PageDown' || (!range && (k === 'ArrowRight' || k === 'ArrowDown')) || (!busy && (k === ' ' || k === 'Enter'))) { step(1); e.preventDefault(); } else if (k === 'PageUp' || (!range && (k === 'ArrowLeft' || k === 'ArrowUp'))) { step(-1); e.preventDefault(); } else if (/^[bB.,]$/.test(k)) $('#black').hidden = !$('#black').hidden; else if (/^[fF]$/.test(k) && canFull) full(); else if (/^[tT]$/.test(k)) $('#note').hidden = !$('#note').hidden; });
    window.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('pointerdown', () => { document.body.classList.remove('kb'); K.audio(); }, true); $('#black').addEventListener('click', () => ($('#black').hidden = true));
  };

  /* ---------- 主循环 ---------- */
  const update = (dt) => { clock += dt; runTweens(dt); runWaits(dt); if (L.update) L.update(W, dt, clock); live.forEach((f) => f(dt)); };
  const paint = () => { if (G) G.begin(); ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); ctx.clearRect(0, 0, S.w, S.h); L.draw(W, S, G, clock); placeHandles(); sweepTags(); };
  let last = 0, slow = 0; const frame = (now) => { if (testing) return; requestAnimationFrame(frame); try { if (S.w !== Math.max(1, window.innerWidth) || S.h !== Math.max(1, window.innerHeight)) fit(); tick(now); } catch (e) { if (!K.failed) console.error(e); K.failed = true; } };
  const tick = (now) => { const raw = (now - last) / 1000; last = now; if (raw > 0 && raw < 0.5) { update(Math.min(raw, 0.05)); paint(); slow = K.lerp(slow, raw, 0.05); if (slow > 0.03 && S.q > 0.5 && clock > 3) { S.q *= 0.8; slow = 0; fit(); } } };   // 机器慢就自动降低清晰度

  K.lesson = (def) => {
    L = def; const meta = window.LESSON || {}; L.id = L.id || meta.id; L.title = L.title || meta.title; $('#stage').append(cv); chrome(); W = L.setup ? L.setup(S) || {} : {}; K.W = W;
    const start = () => { fit(); startGL(); const at = /[#&]p(\d+)/.exec(location.hash); go(at ? at[1] - 1 : 0); window.addEventListener('resize', fit); requestAnimationFrame((t) => { last = t; requestAnimationFrame(frame); }); const bt = $('#boot'); if (bt) bt.remove(); K.ready = true; };
    (document.fonts && document.fonts.load ? Promise.race([document.fonts.load('20px KeKai', '月'), new Promise((r) => setTimeout(r, 1500))]) : Promise.resolve()).then(start, start);
  };
  // 给自动检查用：停掉真实时钟，按需要快进
  K.test = { on() { testing = true; document.body.classList.add('still'); }, go, bare(i) { L.scenes[i].bare = true; go(i); }, get i() { return cur; }, get n() { return L.scenes.length; }, get done() { return finished; }, get W() { return W; }, get gl() { return !!G; }, run(sec) { testing = true; for (let t = 0; t < sec; t += 1 / 60) update(1 / 60); layout(true); paint(); }, handles };
})();
