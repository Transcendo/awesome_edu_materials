/* 认字机器的模型。一个字 = 若干笔，每笔是一串 [x, y]，坐标在 0..1 之间（y 向下）。
   机器只做一件事：把 256 格的墨和 256 个「记忆数」对应相乘，再加起来，三个字各得一个分。
   记忆数一开始是乱填的，全靠例子一轮一轮调出来。这里没有偏置项，所以画面上看到的就是全部。 */
const Machine = (() => {
  const N = 16, D = N * N, LEVEL = 9, BOX = 12.4, PEN = 0.98;   // 16×16 格；墨分 0..9 级；字缩放到 12.4 格见方；笔的半径约 1 格
  const rng = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

  /* ---------- 看：把一笔一笔的字变成 256 个数。裁边、保持长宽比、居中都是人写好的规则，不是它学会的 ---------- */
  const box = (strokes) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const s of strokes) for (const p of s) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); } return { x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 }; };
  // 挪到正中、放大到一样大。返回的坐标单位是「格」，0..16
  const fit = (strokes) => { const b = box(strokes), k = Math.min((BOX - 2 * PEN) / Math.max(b.w, b.h, 0.06), 60); return strokes.map((s) => s.map((p) => [N / 2 + (p[0] - b.cx) * k, N / 2 + (p[1] - b.cy) * k])); };
  const see = (strokes) => {
    const x = new Float64Array(D); if (!strokes.length || !strokes[0].length) return x;
    const seg = []; for (const s of fit(strokes)) for (let i = 0; i < Math.max(1, s.length - 1); i++) { const a = s[i], b = s[Math.min(i + 1, s.length - 1)]; seg.push([a[0], a[1], b[0] - a[0], b[1] - a[1]]); }
    const S = 5;   // 每格取 5×5 个点，数有几个点沾了墨
    const hit = new Uint8Array(N * S * N * S), W = N * S;
    for (const [ax, ay, dx, dy] of seg) {
      const l2 = dx * dx + dy * dy, i0 = Math.max(0, Math.floor((Math.min(ax, ax + dx) - PEN) * S)), i1 = Math.min(W - 1, Math.ceil((Math.max(ax, ax + dx) + PEN) * S)), j0 = Math.max(0, Math.floor((Math.min(ay, ay + dy) - PEN) * S)), j1 = Math.min(W - 1, Math.ceil((Math.max(ay, ay + dy) + PEN) * S));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const px = (i + 0.5) / S - ax, py = (j + 0.5) / S - ay, t = l2 ? Math.max(0, Math.min(1, (px * dx + py * dy) / l2)) : 0, ex = px - t * dx, ey = py - t * dy; if (ex * ex + ey * ey <= PEN * PEN) hit[j * W + i] = 1; }
    }
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) if (hit[j * W + i]) x[Math.floor(j / S) * N + Math.floor(i / S)]++;
    for (let i = 0; i < D; i++) x[i] = Math.round((x[i] / (S * S)) * LEVEL) / LEVEL;   // 只留 0..9 十档：墙上写着几，机器用的就是几
    return x;
  };
  const tilt = (strokes, deg) => { const b = box(strokes), c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180); return strokes.map((q) => q.map((p) => { const x = p[0] - b.cx, y = p[1] - b.cy; return [b.cx + x * c - y * s, b.cy + x * s + y * c]; })); };   // 正数 = 顺时针

  /* ---------- 机器：K 个字，每个字 256 个记忆数 ---------- */
  const create = ({ classes = 3, seed = 1, scale = 0.1 } = {}) => { const r = rng(seed), w = new Float64Array(classes * D); for (let i = 0; i < w.length; i++) w[i] = gauss(r) * scale; return { K: classes, w }; };
  const parts = (m, x, k) => { const o = new Float64Array(D); for (let i = 0; i < D; i++) o[i] = m.w[k * D + i] * x[i]; return o; };   // 每一格给这个字加了几分、扣了几分
  const scores = (m, x) => { const s = []; for (let k = 0; k < m.K; k++) { let a = 0; for (let i = 0; i < D; i++) a += m.w[k * D + i] * x[i]; s.push(a); } return s; };
  const sure = (s) => { const top = Math.max(...s), e = s.map((v) => Math.exp(v - top)), sum = e.reduce((a, b) => a + b, 0); return e.map((v) => v / sum); };   // 三个分换算成加起来是 100% 的「把握程度」
  const share = (p) => { const q = p.map((v) => v * 100), o = q.map(Math.floor), rest = q.map((v, i) => [v - o[i], i]).sort((a, b) => b[0] - a[0]); for (let i = 0, n = 100 - o.reduce((a, b) => a + b, 0); i < n; i++) o[rest[i % o.length][1]]++; return o; };   // 取成整数以后，加起来还是 100
  const answer = (m, x) => { const s = scores(m, x), p = sure(s), k = p.indexOf(Math.max(...p)); return { k, p, s }; };
  const right = (m, data) => data.filter((d) => answer(m, d.x).k === d.k).length;

  /* ---------- 教：猜错多少，就把有墨的那些格子往对的方向调多少（最普通的梯度下降） ---------- */
  const loss = (m, data, decay = 0) => { let L = 0; for (const d of data) L -= Math.log(Math.max(1e-300, sure(scores(m, d.x))[d.k])) / data.length; if (decay) for (const v of m.w) L += (decay / 2) * v * v; return L; };
  const grad = (m, data, decay = 0) => { const g = new Float64Array(m.w.length); for (const d of data) { const p = sure(scores(m, d.x)); for (let k = 0; k < m.K; k++) { const e = (p[k] - (k === d.k ? 1 : 0)) / data.length; for (let i = 0; i < D; i++) if (d.x[i]) g[k * D + i] += e * d.x[i]; } } if (decay) for (let i = 0; i < g.length; i++) g[i] += decay * m.w[i]; return g; };
  // 教 rounds 轮。每一轮都留一份：记忆、练习题对几个、对正确答案的把握平均多少。画面播放的就是这些真实算出来的数。
  // 一格要是从来没沾过墨，它的数就一点也不会动
  const teach = (m, data, { rounds = 300, rate = 0.01, decay = 0 } = {}) => { const note = () => ({ w: m.w.slice(), right: right(m, data), sure: data.reduce((a, d) => a + answer(m, d.x).p[d.k], 0) / data.length }), log = [note()]; for (let r = 0; r < rounds; r++) { const g = grad(m, data, decay); for (let i = 0; i < g.length; i++) m.w[i] -= rate * g[i]; log.push(note()); } return log; };

  /* ---------- 示例笔迹：程序照着骨架画的字，带一点抖动。给来不及写字的老师用，不是真人写的 ---------- */
  const SHAPE = {
    1: [[[0.5, 0.08], [0.5, 0.92]]],
    2: [[[0.2, 0.28], [0.32, 0.1], [0.58, 0.07], [0.76, 0.24], [0.68, 0.48], [0.42, 0.72], [0.18, 0.92], [0.5, 0.9], [0.84, 0.9]]],
    3: [[[0.22, 0.16], [0.45, 0.06], [0.72, 0.14], [0.74, 0.34], [0.56, 0.45], [0.42, 0.47], [0.62, 0.5], [0.8, 0.64], [0.74, 0.86], [0.48, 0.95], [0.2, 0.85]]],
    4: [[[0.6, 0.06], [0.4, 0.34], [0.14, 0.64], [0.5, 0.64], [0.88, 0.62]], [[0.64, 0.36], [0.62, 0.66], [0.6, 0.96]]],
    5: [[[0.74, 0.08], [0.52, 0.09], [0.3, 0.1], [0.27, 0.28], [0.25, 0.45], [0.5, 0.4], [0.74, 0.52], [0.76, 0.76], [0.54, 0.93], [0.22, 0.86]]],
    6: [[[0.68, 0.08], [0.44, 0.22], [0.27, 0.48], [0.24, 0.74], [0.42, 0.94], [0.68, 0.88], [0.76, 0.68], [0.6, 0.52], [0.38, 0.56], [0.26, 0.72]]],
    7: [[[0.16, 0.12], [0.48, 0.1], [0.82, 0.09], [0.68, 0.34], [0.54, 0.62], [0.42, 0.94]]],
    8: [[[0.7, 0.2], [0.5, 0.07], [0.28, 0.18], [0.34, 0.38], [0.54, 0.5], [0.76, 0.68], [0.68, 0.9], [0.46, 0.95], [0.24, 0.84], [0.28, 0.62], [0.5, 0.48], [0.68, 0.36], [0.71, 0.2]]],
    9: [[[0.72, 0.28], [0.54, 0.08], [0.3, 0.16], [0.26, 0.38], [0.46, 0.5], [0.68, 0.42], [0.74, 0.24], [0.72, 0.5], [0.64, 0.74], [0.52, 0.95]]],
    // 一张猫脸：两只尖耳朵、两只眼睛、两撇胡子
    cat: [[[0.18, 0.62], [0.16, 0.4], [0.2, 0.1], [0.36, 0.26], [0.5, 0.23], [0.64, 0.26], [0.8, 0.1], [0.84, 0.4], [0.82, 0.62], [0.68, 0.8], [0.5, 0.86], [0.32, 0.8], [0.18, 0.62]], [[0.36, 0.48], [0.36, 0.54]], [[0.64, 0.48], [0.64, 0.54]], [[0.02, 0.56], [0.22, 0.6]], [[0.98, 0.56], [0.78, 0.6]]],
  };
  const curve = (P, step = 7) => { if (P.length < 3) return P.map((p) => p.slice()); const o = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; for (let j = 0; j < step; j++) { const t = j / step, t2 = t * t, t3 = t2 * t; o.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3))); } } o.push(P[P.length - 1].slice()); return o; };
  // char 可以是 1..9 或 'cat'；wob 是抖动大小，lean 是这个人写字习惯歪几度
  const write = (char, r = rng(1), { wob = 1, lean = 0 } = {}) => {
    const sx = 1 + gauss(r) * 0.07 * wob, sy = 1 + gauss(r) * 0.05 * wob, sh = gauss(r) * 0.06 * wob, rot = lean + gauss(r) * 3 * wob, size = (char === 'cat' ? 0.78 : 0.62) + r() * 0.1, ox = 0.5 + gauss(r) * 0.03 * wob, oy = 0.5 + gauss(r) * 0.03 * wob;
    const raw = SHAPE[char].map((s) => curve(s.map(([x, y]) => [x + gauss(r) * 0.022 * wob, y + gauss(r) * 0.022 * wob])).map(([x, y]) => [((x - 0.5) * sx - (y - 0.5) * sh) * size, (y - 0.5) * sy * size]));
    return tilt(raw, rot).map((s) => s.map(([x, y]) => [x + ox, y + oy]));
  };
  return { N, D, LEVEL, rng, box, fit, see, tilt, create, parts, scores, sure, share, answer, right, loss, grad, teach, write };
})();
