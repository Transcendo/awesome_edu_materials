/* 三块正方形的几何。三角形 P、Q、R：PQ 是最长边 c，放平；R 是对着它的角。a = PR，b = QR。
   仪器的坐标原点在 PQ 的中点，y 朝上；大槽在 PQ 下面，两个小槽在 PR、QR 外侧。 */
const Gou = (() => {
  const D = Math.PI / 180, rot = (p, t) => { const c = Math.cos(t), s = Math.sin(t); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c]; };
  const len = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  const angle = (a, b, c) => Math.acos((a * a + b * b - c * c) / (2 * a * b)) / D;       // 对着 c 的角，单位是度
  const compare = (a, b, c) => { const d = a * a + b * b - c * c; return Math.abs(d) < 1e-9 * c * c ? 0 : Math.sign(d); };   // 1 两块小的多，0 一样多，-1 大的多

  // 已知三边，求 R 的位置；已知 R，三个正方形各在哪里（四个顶点，前两个是和三角形共用的）
  const apex = (a, b, c) => { const x = (a * a - b * b) / (2 * c); return [x, Math.sqrt(Math.max(0, a * a - (x + c / 2) * (x + c / 2)))]; };
  const square = (p, q, away) => { const dx = q[0] - p[0], dy = q[1] - p[1]; let n = [-dy, dx]; if (n[0] * (away[0] - p[0]) + n[1] * (away[1] - p[1]) > 0) n = [dy, -dx]; return [p, q, [q[0] + n[0], q[1] + n[1]], [p[0] + n[0], p[1] + n[1]]]; };
  const rig = (R, c, t = 0) => { const f = (p) => rot(p, t), P = [-c / 2, 0], Q = [c / 2, 0]; return { P: f(P), Q: f(Q), R: f(R), tanks: [square(P, R, Q), square(Q, R, P), square(P, Q, R)].map((s) => s.map(f)), a: len(P, R), b: len(Q, R), c }; };

  /* ---------- 水：按面积精确算水面。三个槽一样厚，所以面积之比就是水量之比 ---------- */
  const area = (g) => { let s = 0; for (let i = 0; i < g.length; i++) { const p = g[i], q = g[(i + 1) % g.length]; s += p[0] * q[1] - q[0] * p[1]; } return Math.abs(s) / 2; };
  const clip = (g, n, h) => { const o = []; for (let i = 0; i < g.length; i++) { const p = g[i], q = g[(i + 1) % g.length], u = p[0] * n[0] + p[1] * n[1] - h, v = q[0] * n[0] + q[1] * n[1] - h; if (u <= 0) o.push(p); if (u * v < 0) { const k = u / (u - v); o.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]); } } return o; };
  const level = (g, n, v) => { const d = g.map((p) => p[0] * n[0] + p[1] * n[1]); let lo = Math.min(...d), hi = Math.max(...d); if (v <= 0) return lo; if (v >= area(g)) return hi; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (area(clip(g, n, m)) < v) lo = m; else hi = m; } return (lo + hi) / 2; };
  const UP = [0, 1];

  // 两个小槽在 P、Q 两个角上各有一个口通到大槽。w = [a 槽里的水, b 槽里的水]，其余的都在大槽里
  const flow = (g, w, dt, k = 1) => { const cap = [g.a * g.a, g.b * g.b], port = [g.P[1], g.Q[1]], rate = [0, 0], hc = level(g.tanks[2], UP, cap[0] + cap[1] - w[0] - w[1]);
    for (let i = 0; i < 2; i++) { const h = w[i] > 1e-9 ? level(g.tanks[i], UP, w[i]) : -1e9, from = Math.max(h, port[i]), to = Math.max(hc, port[i]), room = g.c * g.c - (cap[0] + cap[1] - w[0] - w[1]);
      let q = 0; if (h > port[i] + 1e-6 && from > to) q = -Math.min(w[i], Math.max(0, room), k * Math.sqrt(from - to + 0.02) * dt); else if (hc > port[i] + 1e-6 && to > from) q = Math.min(cap[i] - w[i], k * Math.sqrt(to - from + 0.02) * dt); w[i] += q; rate[i] = q / dt; }
    return rate; };
  // 大槽在下面、水流停了以后，两个小槽里各剩多少：大槽装不下的水，按同一个水面退回两个小槽
  const rest = (g) => { const extra = g.a * g.a + g.b * g.b - g.c * g.c; if (extra <= 1e-9) return [0, 0]; let lo = 0, hi = g.R[1] + g.c; const at = (h) => [area(clip(g.tanks[0], UP, h)), area(clip(g.tanks[1], UP, h))]; for (let i = 0; i < 44; i++) { const m = (lo + hi) / 2, s = at(m); if (s[0] + s[1] < extra) lo = m; else hi = m; } return at(hi); };
  const fill = (g) => (g.a * g.a + g.b * g.b) / (g.c * g.c);                                // 两小槽的水是大槽的几倍

  /* ---------- 弦图：边长 a+b 的方盘里放四张一样的直角三角形。home 围出一个斜的正方形，挪动 move 以后空出两个正的 ---------- */
  const papers = (a, b) => { const s = a + b; return [{ home: [[0, 0], [a, 0], [0, b]], move: [0, 0] }, { home: [[s, 0], [s, a], [a, 0]], move: [0, b] }, { home: [[s, s], [b, s], [s, a]], move: [-b, -a] }, { home: [[0, s], [0, b], [b, s]], move: [a, 0] }]; };
  const shift = (g, d) => g.map((p) => [p[0] + d[0], p[1] + d[1]]);
  const holes = (a, b) => ({ one: [[a, 0], [a + b, a], [b, a + b], [0, b]], two: [[[0, b], [a, b], [a, a + b], [0, a + b]], [[a, 0], [a + b, 0], [a + b, b], [a, b]]] });
  // 赵爽弦图：四张三角形围在边长 c 的正方形里，中间剩一个边长 b-a 的小正方形
  const pinwheel = (a, b) => [0, 1, 2, 3].map((i) => [[-(b - a) / 2, (b - a) / 2 - b], [-(b - a) / 2, (b - a) / 2], [-(b - a) / 2 - a, (b - a) / 2]].map((p) => rot(p, (i * Math.PI) / 2)));

  /* ---------- 门、绳子、饼 ---------- */
  // 边长 L、厚 t 的方板，斜着侧身能不能穿过宽 w、高 h 的门
  const door = (w, h, L, t = 0) => { for (let d = 0; d <= 90; d += 0.1) { const s = Math.sin(d * D), c = Math.cos(d * D); if (L * s + t * c <= w && L * c + t * s <= h) return { ok: true, tilt: d }; } return { ok: false, tilt: 0 }; };
  // 打了等距结的绳子围成三边为 a、b、c 段的三角形：每个结在哪儿
  const knots = (a, b, c) => { const R = apex(a, b, c), P = [-c / 2, 0], Q = [c / 2, 0], o = []; [[P, R, a], [R, Q, b], [Q, P, c]].forEach(([p, q, n]) => { for (let i = 0; i < n; i++) o.push([p[0] + ((q[0] - p[0]) * i) / n, p[1] + ((q[1] - p[1]) * i) / n]); }); return o; };
  // 拿一张方纸片去比 R 那个角。角比直角尖，纸角塞不到底，两边先卡住；不尖，纸角到底，贴着左边放
  const card = (a, b, c) => { const R = apex(a, b, c), m = Math.min(0.30 * c, 0.62 * R[1]), un = (p) => { const l = len(p, R); return [(p[0] - R[0]) / l, (p[1] - R[1]) / l]; }, p = un([-c / 2, 0]), q = un([c / 2, 0]), s = Math.sign(p[0] * q[1] - p[1] * q[0]); let tip = R, d = p;
    if (compare(a, b, c) > 0) { const l = Math.hypot(p[0] + q[0], p[1] + q[1]), k = [(p[0] + q[0]) / l, (p[1] + q[1]) / l], t = (m / Math.SQRT2) * (1 / Math.tan((angle(a, b, c) * D) / 2) - 1); tip = [R[0] + k[0] * t, R[1] + k[1] * t]; d = rot(k, (-s * Math.PI) / 4); }
    const e = rot(d, (s * Math.PI) / 2), at = (x, y) => [tip[0] + (d[0] * x + e[0] * y) * m, tip[1] + (d[1] * x + e[1] * y) * m]; return [at(0, 0), at(1, 0), at(1, 1), at(0, 1)]; };
  const PIES = [20, 21, 29], MENUS = [[24, 24, 30], [18, 22, 32], [15, 20, 25]];
  return { D, rot, len, angle, compare, apex, square, rig, area, clip, level, flow, rest, fill, papers, shift, holes, pinwheel, door, knots, card, PIES, MENUS };
})();
if (typeof module !== 'undefined') module.exports = Gou;
