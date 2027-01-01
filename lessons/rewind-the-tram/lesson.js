(() => {
  const S = K.S, ui = K.ui, M = Tram; let cv, c, bw = 0, bh = 0, px = 4;
  /* ---------- 像素世界：全是时间的函数，时间倒着走，烟、鸟、猫就都倒着走 ---------- */
  const DAY = { sky: ['#8fd3e8', '#a9dfe6', '#c9ead9', '#f3efc4'], hill: '#7fb58c', hill2: '#5b9a7d', road: '#8d8a9b', road2: '#a9a6b5', rail: '#4b4a66', brick: ['#e4785a', '#f0b35c', '#7e93cf', '#d98aa8', '#6fb3a8'], roof: ['#a8473b', '#c77b35', '#4e5f9e', '#9c5678', '#43807a'], ink: '#2b2f4e', cream: '#fdf6e0', red: '#e5483d', yel: '#ffd23f' };
  const DIG = { 0: '757', 1: 0 }, FONT = { '0': ['111', '101', '101', '101', '111'], '1': ['010', '110', '010', '010', '111'], '2': ['111', '001', '111', '100', '111'], '3': ['111', '001', '111', '001', '111'], '4': ['101', '101', '111', '001', '001'], '5': ['111', '100', '111', '001', '111'], '6': ['111', '100', '111', '101', '111'], '7': ['111', '001', '010', '010', '010'], '8': ['111', '101', '111', '101', '111'], '9': ['111', '101', '111', '001', '111'], '-': ['000', '000', '111', '000', '000'], '+': ['000', '010', '111', '010', '000'] };
  const R = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const word = (s, x, y, col, k = 1) => { c.fillStyle = col; let q = Math.round(x - (s.length * 4 * k - k) / 2); for (const ch of s) { (FONT[ch] || []).forEach((row, j) => { for (let i = 0; i < 3; i++) if (row[i] === '1') c.fillRect(q + i * k, Math.round(y) + j * k, k, k); }); q += 4 * k; } };
  const view = () => { const a = S.safe, bottom = S.portrait ? a.y + a.h + S.rem * 1.4 : S.panel && S.panel.y ? S.panel.y : S.h - S.rem * 4.4; return { h: bottom, x0: S.portrait ? 0 : S.panel && S.panel.x ? 0 : S.panel && !S.panel.y && S.panel.w < S.w ? S.panel.w : 0, x1: S.panel && S.panel.x ? S.panel.x : S.w }; };
  const fitBuf = () => { const v = view(); px = Math.max(2, Math.round(Math.min((v.x1 - v.x0) / 262, v.h / 102))); const w = Math.ceil(S.w / px) + 1, h = Math.ceil(v.h / px); if (!cv) { cv = document.createElement('canvas'); c = cv.getContext('2d'); } if (w !== bw || h !== bh) { cv.width = bw = w; cv.height = bh = h; } return v; };

  const world = (W) => {
    const v = fitBuf(), T = W.show * 1, gy = Math.round(bh * 0.8), cx = (v.x0 + v.x1) / 2 / px, span = W.range + 1.3, u = (v.x1 - v.x0) / px / (2 * span), X = (n) => cx + n * u, r = K.rng(8); W.u = { gy, cx, u, v };
    DAY.sky.forEach((q, i) => R(0, (gy * i) / 4, bw, gy / 4 + 1, q)); for (let i = 1; i < 4; i++) for (let x = 0; x < bw; x += 2) { R(x + (i % 2), (gy * i) / 4 - 1, 1, 1, DAY.sky[i]); R(x + 1 - (i % 2), (gy * i) / 4, 1, 1, DAY.sky[i - 1]); }
    const sx = Math.round(bw * 0.78), sy = Math.round(gy * 0.3); R(sx - 5, sy - 7, 10, 14, DAY.yel); R(sx - 7, sy - 5, 14, 10, DAY.yel);
    const cloud = (x, y, k) => { x = K.wrap(x + T * 9, bw + 50) - 25; R(x, y, 18 * k, 3, '#fff'); R(x + 3 * k, y - 3, 11 * k, 3, '#fff'); R(x + 6 * k, y - 5, 5 * k, 2, '#fff'); R(x, y + 3, 18 * k, 1, '#d6eef0'); }; cloud(bw * 0.12, gy * 0.24, 1.3); cloud(bw * 0.45, gy * 0.16, 1); cloud(bw * 0.9, gy * 0.38, 1.1);
    for (let x = 0; x < bw; x++) { const a = gy * 0.63 - 8 * Math.sin(x * 0.03 + 1) - 4 * Math.sin(x * 0.071); R(x, a, 1, gy - a, DAY.hill); const b = gy * 0.75 - 5 * Math.sin(x * 0.045 + 3) - 2 * Math.sin(x * 0.13); R(x, b, 1, gy - b, DAY.hill2); }
    // 一排房子
    let x = -6, i = 0; while (x < bw) { const w = 20 + Math.floor(r() * 16), h = Math.round(gy * (0.2 + r() * 0.24)), q = i % 5, top = gy - 7 - h; if (r() > 0.16) { R(x, top, w, h + 2, DAY.brick[q]); R(x + w - 2, top, 2, h + 2, 'rgba(43,47,78,.18)'); R(x - 1, top - 3, w + 2, 3, DAY.roof[q]); for (let wy = top + 4; wy < gy - 15; wy += 9) for (let wx = x + 4; wx < x + w - 6; wx += 8) { R(wx, wy, 4, 5, '#fdf6e0'); R(wx, wy, 4, 2, '#9fd4dc'); } R(x + w / 2 - 2, gy - 13, 5, 8, DAY.roof[q]); if (i % 3 === 0) { const hx = x + 4; R(hx, top - 9, 4, 7, DAY.roof[q]); for (let p = 0; p < 7; p++) { const f = K.wrap(T * 1.1 + p / 7, 1), s = 1 + Math.round(f * 4); R(hx + 1 + f * 9 + Math.sin(f * 9) * 2, top - 11 - f * 22, s, s, `rgba(255,255,255,${0.9 - f * 0.8})`); } } } else { const tx = x + w / 2; R(tx - 1, gy - 15, 3, 10, '#7a5138'); R(tx - 7, gy - 26, 15, 9, '#3f8f63'); R(tx - 5, gy - 31, 11, 6, '#4fa873'); R(tx - 4, gy - 29, 4, 2, '#7cc98f'); } x += w + 2; i++; }
    // 鸟：往左飞
    for (let b = 0; b < 4; b++) { const bx = K.wrap(bw * 0.3 * b - T * 21, bw + 20) - 10, by = gy * 0.3 + b * 5, f = K.wrap(T * 5 + b * 0.3, 1) < 0.5; R(bx, by, 2, 1, DAY.ink); R(bx - 2, by + (f ? -1 : 1), 2, 1, DAY.ink); R(bx + 2, by + (f ? -1 : 1), 2, 1, DAY.ink); }
    // 路、站台、数
    R(0, gy - 5, bw, 5, '#d9cfae'); R(0, gy - 5, bw, 1, '#f1e9cb'); R(0, gy, bw, bh - gy, DAY.road); R(0, gy + 8, bw, 1, DAY.road2); R(0, gy + 2, bw, 1, DAY.rail); R(0, gy + 5, bw, 1, DAY.rail); for (let q = 0; q < bw; q += 6) R(q, gy + 3, 3, 2, '#6f5a50');
    const every = u < 9 && W.range > 9 ? 4 : u < 7 ? (W.range > 9 ? 4 : 2) : u < 13 ? 2 : 1, sg = gy + 11; for (let n = -W.range; n <= W.range; n++) { const q = X(n), big = n === 0; R(q, gy + 8, 1, big ? 3 : 2, DAY.cream); if (n % every === 0) { const s = (n < 0 ? '-' : '') + Math.abs(n), w = s.length * 4 + 3; R(q - w / 2, sg - 1, w, 7, big ? DAY.red : DAY.ink); word(s, q + 0.5, sg, DAY.cream); } }
    // 走过的路：虚线
    if (W.trail && Math.abs(W.pos) > 0.05) { const a = X(Math.min(0, W.pos)), b = X(Math.max(0, W.pos)); for (let q = a; q < b; q += 4) R(q, gy + 9, 2, 1, DAY.yel); }
    // 猫：往右走
    const kx = K.wrap(bw * 0.25 + T * 15, bw + 20) - 10, ky = gy - 2, leg = Math.floor(K.wrap(T * 6, 2)); R(kx, ky - 4, 7, 3, '#3a3350'); R(kx + 6, ky - 7, 4, 4, '#3a3350'); R(kx + 6, ky - 8, 1, 1, '#3a3350'); R(kx + 9, ky - 8, 1, 1, '#3a3350'); R(kx + 8, ky - 6, 1, 1, DAY.yel); R(kx - 2, ky - 7, 1, 4, '#3a3350'); R(kx - 1, ky - 4, 1, 1, '#3a3350'); R(kx + leg, ky - 1, 1, 1, '#3a3350'); R(kx + 5 - leg, ky - 1, 1, 1, '#3a3350');
    // 电车：车头朝着开的方向
    const tx = Math.round(X(W.pos)), d = W.dir, L = 15, ty = gy + 3, wob = Math.abs(W.moving) > 0.01 && K.wrap(W.pos * 3, 1) < 0.5 ? 1 : 0, y = ty - 17 - wob; R(tx - L, ty, L * 2 + 1, 1, 'rgba(43,47,78,.35)'); R(tx - L, y, L * 2 + 1, 15, DAY.cream); R(tx - L, y + 8, L * 2 + 1, 5, DAY.red); R(tx - L + 1, y - 2, L * 2 - 1, 2, '#b8392f'); R(tx - L, y + 13, L * 2 + 1, 2, DAY.ink); for (let q = 0; q < 4; q++) { R(tx - 11 + q * 6, y + 2, 4, 5, '#5b86b5'); R(tx - 11 + q * 6, y + 2, 4, 1, '#a9dfe6'); } const fx = d > 0 ? tx + L - 2 : tx - L; R(fx, y + 2, 3, 6, '#5b86b5'); R(d > 0 ? tx + L : tx - L, y + 9, 1, 3, DAY.yel); R(d > 0 ? tx + L + 1 : tx - L - 2, y + 11, 2, 2, DAY.ink); R(tx - L + 3, y + 15, 5, 2, '#4b4a66'); R(tx + L - 7, y + 15, 5, 2, '#4b4a66'); R(tx - 1, y - 7, 1, 5, DAY.ink); R(tx - 4, y - 8, 7, 1, DAY.ink); R(0, y - 9 + wob, bw, 1, 'rgba(43,47,78,.55)');
    const ay = y - 15, ax = tx - 6; R(ax, ay, 12, 2, DAY.ink); [0, 1, 2, 3].forEach((q) => R(d > 0 ? ax + 9 + q : ax + 2 - q, ay - 3 + q, 1, 8 - q * 2, DAY.ink)); R(tx, ty + 4, 1, 4, DAY.yel); R(tx - 1, ty + 4, 3, 1, DAY.yel);
  };

  const mins = (t) => (t === 0 ? '现在' : t > 0 ? `${t} 分钟后` : `${-t} 分钟前`), where = (p) => (p === 0 ? '0 号站' : `${M.sign(p)} 号站`);
  const tape = (ui, W, lim = 4) => ui.slider({ label: '录像带', min: -lim, max: lim, step: 1, get: () => W.t, fmt: mins, on: (v) => W.seek(v) });
  const eq = (v, t) => `${M.num(v)} × ${M.num(t)} = <i>${M.res(M.at(v, t))}</i>`;

  K.lesson({
    side: 'bottom',
    setup() { const W = { v: 2, t: 0, show: 0, pos: 0, range: 8, dir: 1, moving: 0, trail: true, hit: {} }; W.seek = (t) => { if (t !== W.t) { K.tone(t < W.t ? 260 : 340, 0.07, { type: 'square', gain: 0.03, to: t < W.t ? 200 : 420 }); W.t = t; } }; W.turn = (v) => { W.v = v; if (v) W.dir = Math.sign(v); }; return W; },
    update(W, dt) { const k = W.show, d = W.t - k; W.show += Math.sign(d) * Math.min(Math.abs(d), dt * Math.max(1.5, Math.abs(d) * 2.2)); W.moving = W.show - k; W.pos = M.at(W.v, W.show); W.range += ((W.wide ? 12 : 8) - W.range) * (1 - Math.exp(-dt * 6)); W.still = Math.abs(W.show - W.t) < 0.001; },
    draw(W) {
      if (W.off) { const x = S.ctx, q = Math.max(4, Math.round(S.h / 180)), mx = S.panel && S.panel.x ? S.panel.x / 2 : S.w / 2, my = S.portrait ? S.safe.y + S.safe.h * 0.5 : S.h * 0.46; fitBuf(); W.u = { v: view() }; x.fillStyle = '#171a30'; x.fillRect(0, 0, S.w, S.h); x.fillStyle = 'rgba(253,246,224,.035)'; for (let y = 0; y < S.h; y += q * 2) x.fillRect(0, y, S.w, q); const B = (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(mx + a * q, my + b * q, w * q, h * q); }; B(-34, -20, 68, 40, '#2b2f4e'); B(-32, -18, 64, 36, '#3b4068'); B(-26, -14, 52, 12, '#fdf6e0'); B(-26, -5, 52, 3, '#e5483d'); [-1, 1].forEach((d) => { B(d * 14 - 6, 2, 12, 12, '#171a30'); B(d * 14 - 2, 4, 4, 8, '#fdf6e0'); B(d * 14 - 4, 6, 8, 4, '#fdf6e0'); B(d * 14 - 1, 7, 2, 2, '#171a30'); }); return; }
      const keep = W.range; W.range = Math.round(W.range); world(W); W.range = keep; const x = S.ctx, v = W.u.v; x.fillStyle = '#2b2f4e'; x.fillRect(0, 0, S.w, S.h); x.imageSmoothingEnabled = false; x.drawImage(cv, 0, 0, bw * px, bh * px);
      // 倒带时，录像带上的横纹；右上角写着现在放到哪儿
      if (W.moving < -0.0005) { x.fillStyle = 'rgba(255,255,255,.3)'; for (let i = 0; i < 3; i++) x.fillRect(0, K.wrap(W.show * 130 + i * 190, v.h), S.w, px); }
      const f = Math.max(15, S.rem * 1.05), st = W.moving < -0.0005 ? '倒带' : W.moving > 0.0005 ? '播放' : '停', lab = `${st}　${mins(Math.round(W.show * 10) / 10)}`, y = S.rem * (S.portrait ? 4.1 : 1.5); x.font = `700 ${f}px 'PingFang SC','Microsoft YaHei',sans-serif`; const w = x.measureText(lab).width + f * 1.2, lx = S.portrait ? S.rem : (v.x0 + v.x1) / 2 - w / 2; x.fillStyle = '#2b2f4e'; x.fillRect(lx, y, w, f * 1.7); x.fillStyle = W.moving < -0.0005 ? '#ffd23f' : '#fdf6e0'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(lab, lx + f * 0.6, y + f * 0.88);
    },
    scenes: [
      { h: '录像能接着放，也能倒回去', p: '现在，电车正好经过 0 号站。它往右开，每分钟 2 站。拖动录像带，看看它去过哪儿。', min: 2, say: '先让学生随便拖，留意烟、鸟、猫也在倒着走。再立下规矩：往右为正，往左为负；以后为正，以前为负。',
        enter(W) { W.turn(2); W.t = 0; W.wide = false; }, ui(ui, W) { tape(ui, W); ui.tasks([{ text: '3 分钟后，车在哪儿？', test: () => W.t === 3 && W.still, after: '3 分钟后：+6 号站' }, { text: '3 分钟前，车在哪儿？', test: () => W.t === -3 && W.still, after: '3 分钟前：−6 号站' }]); } },
      { h: '这辆车一直往左开，3 分钟前它在哪边？', p: '每分钟 2 站，现在正好经过 0 号站。先别拖，猜。', min: 1, say: '请学生用手比一比：它正往左开，那它是从哪边来的？只记下来，不评对错。',
        enter(W) { W.turn(-2); W.t = 0; W.wide = false; }, ui(ui) { ui.guess('side', ['左边，−6 号站', '右边，+6 号站', '就在 0 号站']); } },
      { h: '倒回去看', p: '往左开是负的，倒回从前也是负的。两个“反过来”碰到一起，会怎么样？', min: 3, say: '倒带时盯着车：车头朝左，车却在往右退。让学生自己说出“反过来再反过来，就回到正的那边”。',
        enter(W) { W.turn(-2); W.t = 0; W.wide = false; },
        ui(ui, W) { tape(ui, W); ui.tasks([{ text: '倒到 3 分钟前', test: () => W.t === -3 && W.still, after: '3 分钟前，它在 +6 号站' }]); const e = ui.eq(''); ui.live(() => { e.innerHTML = W.t ? eq(-2, W.t) : '(−2) × ？'; return ''; }); } },
      { h: '四种情形，都看一遍', p: '换个方向开，再倒回去、接着放，把四格都点亮。', min: 3, say: '点亮以后，请学生找规律：什么时候到右边？别急着给口诀。',
        enter(W) { W.turn(2); W.t = 0; W.hit = {}; W.wide = false; },
        ui(ui, W) { const box = ui.el.appendChild(K.h('div.four.lf')), L = [[2, 3], [2, -3], [-2, 3], [-2, -3]], cell = L.map(() => box.appendChild(K.h('div'))); ui.live(() => { L.forEach(([v, t], i) => { const k = W.v === v && W.t === t && W.still; if (k) W.hit[i] = 1; cell[i].className = k ? 'on' : ''; cell[i].textContent = `${M.num(v)} × ${M.num(t)} = ${W.hit[i] ? M.res(v * t) : '？'}`; }); return ''; }); ui.buttons([{ text: '往左开', on: () => W.turn(-2), active: () => W.v < 0 }, { text: '往右开', on: () => W.turn(2), active: () => W.v > 0 }, { text: '3 分钟前', on: () => W.seek(-3), active: () => W.t === -3 }, { text: '3 分钟后', on: () => W.seek(3), active: () => W.t === 3 }]); ui.tasks([{ text: '点亮四格', test: () => [0, 1, 2, 3].every((i) => W.hit[i]), after: '方向和时间一正一负，车就在左边' }]); } },
      { h: '再看看这些数，也是这样', p: '一分钟一分钟倒回去。每倒 1 分钟，得数变多少？', min: 3, say: '倒到 0 的时候停一下，让学生先说下一个得数，再倒。关键是：规律没有理由在 0 这里突然拐弯。',
        enter(W) { W.turn(-2); W.t = 3; W.show = 3; W.low = 3; W.wide = false; },
        ui(ui, W) { const t = ui.el.appendChild(K.h('table.tab.lf')); let n; ui.live(() => { W.low = Math.min(W.low, W.t); if (n !== W.low) { n = W.low; const r = M.table(-2, 3, -3), td = (x) => `<td class="${x.t < W.low ? 'off' : x.t === W.low ? 'q' : ''}">(−2) × ${M.num(x.t)} = ${x.t < W.low ? '？' : M.res(x.p)}</td>`; t.innerHTML = [0, 1, 2, 3].map((i) => `<tr>${td(r[i])}${r[i + 4] ? td(r[i + 4]) : ''}</tr>`).join(''); } return ''; }); ui.buttons([{ text: '倒 1 分钟', on: () => { if (W.t > -3) W.seek(W.t - 1); } }, { text: '从头来', on: () => { W.seek(3); W.low = 3; } }]); ui.tasks([{ text: '一直倒到 3 分钟前', test: () => W.low === -3 && W.still, after: '每次都多 2，过了 0 也一样' }]); } },
      { h: '找两种办法，开到 +12 号站', p: '同号得正，异号得负，绝对值相乘。', min: 4, say: '先补一句：任何数和 0 相乘，都得 0。找到一种就追问：还有没有别的？第二个任务也有两种。写在黑板上，让学生看出它们是一对。',
        enter(W) { W.turn(1); W.t = 0; W.wide = true; W.found = {}; },
        ui(ui, W) { ui.live(() => { const p = M.at(W.v, W.t); if (W.still && p === 12) W.found[W.v] = 1; return eq(W.v, W.t); }).className = 'eq lf'; ui.tasks([{ text: '到 +12，找出两种办法', test: () => W.found[3] && W.found[-3], after: '3 × 4，(−3) × (−4)' }, { text: '到 −8', test: () => M.at(W.v, W.t) === -8 && W.still, after: '一正一负，才到得了左边' }]); ui.el.lastChild.className = 'tasks lf'; ui.slider({ label: '每分钟开几站', min: -3, max: 3, step: 1, get: () => W.v, fmt: M.sign, on: (v) => W.turn(v) }); tape(ui, W); } },
      { h: '关掉录像，想一想', side: 'right', min: 3, say: '三道题都换了情境。先让学生说清：哪个方向当正，什么时候是 0。', enter(W) { W.turn(-2); W.t = 0; W.wide = false; W.off = true; document.body.classList.add('dark'); }, leave(W) { W.off = false; document.body.classList.remove('dark'); },
        ui(ui) { ui.quizzes([
          { q: '水库的水位每天降 3 厘米。和今天比，4 天前的水位：', options: [{ t: '高 12 厘米', ok: true, why: '(−3) × (−4) = 12。一直在降，往回倒，当然更高。' }, { t: '低 12 厘米', why: '那是 4 天以后。倒回去，水位是一路升上去的。再想想。' }, { t: '一样高', why: '每天都在降，4 天前和今天不会一样。再想想。' }] },
          { q: '(−5) × 4 和 (−5) × (−4)，得数：', options: [{ t: '都是 −20', why: '第二个是倒带：往左开的车，4 分钟前在哪边？' }, { t: '一个 −20，一个 20', ok: true, why: '车一样，一个接着放，一个倒回去，正好落在 0 的两边。' }, { t: '都是 20', why: '第一个没有倒带，往左开 4 分钟，在哪边？' }] },
          { q: '有人说：“负负得正，所以 (−2) + (−3) = 5。”', options: [{ t: '对', why: '这是加法。先往左 2 站，再往左 3 站，会到右边去吗？' }, { t: '不对，应该是 −5', ok: true, why: '“负负得正”只说乘法。两次都往左走，停在 −5。' }, { t: '不对，应该是 −1', why: '两次都往左，不会抵消。再想想。' }] }]); } },
      { h: '两次“反过来”，就回到了正面', p: '', min: 1, say: '回看猜测，再请学生拿手机真的录一段倒着走，倒着放给家里人看。',
        enter(W) { W.turn(-2); W.t = -3; W.wide = false; },
        ui(ui) { const m = K.mem('side'); ui.p(m === 1 ? '你一开始就猜对了：3 分钟前它在 +6 号站。' : m == null ? '往左开的车，3 分钟前在右边的 +6 号站。' : `你一开始猜的是“${['左边，−6 号站', '', '就在 0 号站'][m]}”。倒回去看，它在右边，+6 号站。`); ui.p('回家录一段视频：一个人倒着往后走。再把视频倒着放，你会看见什么？'); ui.nextStop(); } },
    ],
  });
})();
