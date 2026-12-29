/* 雪碗模型。雪碗的剖面就是 y = x²，1 份 = 100 米。
   Slope 里全是纯函数：两点连线的斜率、离开切线多远、尖角两边的斜率、落体的平均速度。 */
const Slope = (() => {
  const UNIT = 100;                                   // 1 份是多少米
  const f = (x) => x * x, df = (x) => 2 * x;          // 雪碗和它在每一点的斜率
  const secant = (a, h) => (h === 0 ? null : 2 * a + h);          // ((a+h)² − a²) / h 约分以后；h = 0 时没有这条线
  const ratio = (g, a, h) => (g(a + h) - g(a)) / h;               // 不约分，直接按定义算
  const tangent = (a, x) => f(a) + df(a) * (x - a);
  const off = (a, d) => f(a + d) - tangent(a, a + d);             // 从 a 走开 d，雪面离切线多远；对 y = x² 恰好是 d²
  const bend = (d) => Math.abs(d);                                // 离开的距离 ÷ 走开的距离
  // 走开多远、离开多远，单位米。zoom 是放大倍数，走开的那一点在画面里的位置不变
  const look = (zoom) => { const d = 1 / zoom; return { walk: d * UNIT, gap: d * d * UNIT, share: d }; };

  // 真正的 y = x² 只画到 |x| ≤ RIM，再往外圆滑地变成山脊，好让它像一座雪碗
  const RIM = 1.55;
  const terrain = (x) => { const u = Math.abs(x) - RIM; return u <= 0 ? f(x) : RIM * RIM + 2 * RIM * u * Math.exp(-(x < 0 ? 2.6 : 2.2) * u) - (x < 0 ? 0.03 : 0.22) * u; };

  // 跳台的尖：左边是上翘的助滑坡，右边是往下的落地坡，在 x = 0 碰头
  const lip = { L: 0.5, R: -1.2, cL: 0.15, cR: 0.2, f: (x) => (x < 0 ? 0.5 * x + 0.15 * x * x : -1.2 * x + 0.2 * x * x) };
  lip.secant = (h) => (h === 0 ? null : ratio(lip.f, 0, h));

  // 一条起伏的坡（三次曲线）：切线碰着它，又在别处穿过它
  const wave = { k: 0.5, m: -0.9, f: (x) => 0.5 * x * x * x - 0.9 * x, df: (x) => 1.5 * x * x - 0.9 };
  wave.again = (a) => -2 * a;                         // 在 a 点的切线，会在 −2a 再穿过曲线

  // 自由落体 s = 4.9 t²（米、秒），不算空气阻力
  const fall = { s: (t) => 4.9 * t * t, v: (t) => 9.8 * t, avg: (t, h) => (h === 0 ? null : 4.9 * (2 * t + h)) };

  // 数字和长度的写法
  const num = (v, n = 2) => { const s = Math.abs(v).toFixed(n); return (v < 0 && +s !== 0 ? '−' : '') + s; };
  const trim = (v, n = 2) => num(v, n).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
  const len = (m) => (m >= 9.95 ? `${Math.round(m)} 米` : m >= 0.995 ? `${trim(m, 1)} 米` : m >= 0.00995 ? `${trim(m * 100, m >= 0.0995 ? 0 : 1)} 厘米` : `${trim(m * 1000, m >= 0.000995 ? 1 : 2)} 毫米`);
  return { UNIT, RIM, f, df, secant, ratio, tangent, off, bend, look, terrain, lip, wave, fall, num, trim, len };
})();
