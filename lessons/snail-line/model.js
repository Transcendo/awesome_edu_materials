// 蜗牛：t 是第几分钟（0～10），d 是离花盆多少厘米（0～60）。一条线 = 一串 [t, d]
const Snail = (() => {
  const T = 10, D = 60, MAX = 30;
  const HILL = [[0, 0], [3, 45], [6, 45], [10, 0]], RING = Array.from({ length: 41 }, (_, i) => [5 + 2.6 * Math.cos((i / 40) * 2 * Math.PI + Math.PI), 30 + 18 * Math.sin((i / 40) * 2 * Math.PI + Math.PI)]), BACK = [[0, 5], [6, 25], [3.5, 40], [10, 55]];
  // 在时刻 t，这条线上有几个距离。蜗牛不会分身，所以只能有一个
  const at = (c, t) => { const out = [], add = (d) => { if (!out.some((v) => Math.abs(v - d) < 0.8)) out.push(d); }; for (let i = 1; i < c.length; i++) { const [a, p] = c[i - 1], [b, q] = c[i]; if (t < Math.min(a, b) - 1e-9 || t > Math.max(a, b) + 1e-9) continue; if (Math.abs(a - b) < 1e-9) { add(p); add(q); } else add(p + ((q - p) * (t - a)) / (b - a)); } return out.sort((x, y) => x - y); };
  const span = (c) => (c.length ? [Math.min(...c.map((p) => p[0])), Math.max(...c.map((p) => p[0]))] : [0, 0]);
  // 手抖一下不算：同一时刻两个距离差 4 厘米以上，才算分身
  const twins = (c) => { const [a, b] = span(c); for (let t = a; t <= b; t += 0.05) { const v = at(c, t); if (v.length > 1 && v[v.length - 1] - v[0] > 4) return t; } return -1; };
  const steep = (c) => { let m = 0; const [a, b] = span(c); for (let t = a; t + 0.5 <= b; t += 0.1) { const p = at(c, t)[0], q = at(c, t + 0.5)[0]; if (p !== undefined && q !== undefined) m = Math.max(m, Math.abs(q - p) / 0.5); } return m; };
  const off = (c, goal) => { let s = 0, n = 0; for (let t = 0.25; t < T; t += 0.25) { const p = at(c, t)[0], q = at(goal, t)[0]; if (p !== undefined) { s += Math.abs(p - q); n++; } } return n ? s / n : 99; };
  const chase = (d, to, dt) => d + Math.max(-MAX * dt, Math.min(MAX * dt, to - d));      // 一小会儿以后走到哪儿
  const story = (c) => { const v = (t) => { const a = at(c, t); return a.length === 1 || (a.length > 1 && a[a.length - 1] - a[0] < 4) ? a[0] : -99; }, near = (t, d) => Math.abs(v(t) - d) <= 7, [s, e] = span(c); return { a: s < 0.7 && near(Math.max(s, 0.1), s * 10) && near(3, 30), b: near(3.8, 30) && near(5, 30) && near(6.4, 30), c: near(8.5, 15) && e > 9.3 && near(Math.min(e, 9.9), (10 - e) * 10), one: twins(c) < 0 }; };
  return { T, D, MAX, HILL, RING, BACK, at, span, twins, steep, off, chase, story };
})();
