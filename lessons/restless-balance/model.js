/* 平衡模型：2 NO2 ⇌ N2O4。合：两个 NO2 碰上，成一对；拆：一对自己散开。
   平衡位置由热力学数据算出来；发生多少次由随机模拟（Gillespie 法）一次一次抽出来，不手摆结果。 */
const Bal = (() => {
  const R = 8.314e-3, H = -57.11, DS = -0.1757, T0 = 298.15;       // 合成一对的焓变 kJ/mol、熵变 kJ/(mol·K)，由 JANAF 数据算得
  const C0 = 0.008;                                                // 瓶子里 NO2 单元的总浓度 mol/L（全拆开时），25 ℃ 平衡时约 0.14 个大气压
  const N = 600;                                                   // 课件里跟踪的 NO2 单元总数：单独的 + 成对的 × 2
  const KB0 = 0.25;                                                // 屏幕上每秒，每一对有多大机会散开（25 ℃）
  const REAL = 1.7e5;                                              // 真实的 N2O4 在 25 ℃ 每秒散开的速率常数，用来说明放慢了多少倍
  const SIG = [0.75, 2.7, 5.0];                                    // 红、绿、蓝光穿过一瓶全是 NO2 的气体时被吸收多少（示意）
  const K = (c) => c + 273.15;
  const Kp = (c) => Math.exp((DS - H / K(c)) / R);                 // 以 1 bar 为标准
  const Kc = (c) => Kp(c) * 0.0831446 * K(c);                      // L/mol
  // 平衡时还单独待着的 NO2 占多少（0 到 1）。V 是体积，原来的体积记作 1
  const free = (c, V = 1) => { const q = 8 * Kc(c) * C0 / V; return (Math.sqrt(1 + q) - 1) / (q / 2); };
  // 每一对每秒散开的机会 kb；两个 NO2 碰上并成对的机会 kf，由平衡常数定死，不能单独改
  const f0 = free(25), KF0 = KB0 * (N * (1 - f0) / 2) / (N * f0 * (N * f0 - 1));
  const speed = (c) => Math.exp(10 / R * (1 / T0 - 1 / K(c)));     // 升温时“合”也快一些：按课本的通则，给 10 kJ/mol
  const kf = (c) => KF0 * speed(c);
  const kb = (c) => KB0 * speed(c) * Kc(25) / Kc(c);
  const rates = (n, c, V = 1) => ({ join: kf(c) * n * (n - 1) / V, split: kb(c) * (N - n) / 2 });   // 每秒合几对、拆几对
  const shade = (n, V = 1) => n / N / V;                           // 颜色有多深：一瓶全是 NO2、体积没变时是 1
  const tint = (s) => SIG.map((k) => Math.exp(-k * s));            // 白光穿过以后剩下多少
  const rng = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  // 一瓶气体。n 是单独的 NO2 个数，pairs() 是 N2O4 个数。step(dt) 走一小段时间，返回这段时间里合了几次、拆了几次
  const gas = ({ n = N, c = 25, V = 1, seed = 7 } = {}) => {
    const r = rng(seed), g = { n: n - (n % 2), c, V, joins: 0, splits: 0, t: 0, pairs: () => (N - g.n) / 2,
      step(dt) { let left = dt, join = 0, split = 0; const log = []; for (;;) { const q = rates(g.n, g.c, g.V), sum = q.join + q.split, w = -Math.log(1 - r()) / sum; if (!(w < left)) break; left -= w; if (r() * sum < q.join) { g.n -= 2; join++; log.push(1); } else { g.n += 2; split++; log.push(-1); } } g.t += dt; g.joins += join; g.splits += split; return { join, split, log }; } };
    return g;
  };
  // 先算好一整段经过，供来回拖动：每隔 dt 记一次。join、split 是平滑过的“每秒几次”：前后各看 half 秒，按事件数算。
  // 刚开头前面没有那么长，窗口就按已经过去的时间缩短；缩得太短时次数太少，靠近 0 秒那一点点改用按个数算出的快慢，0 秒正好是 rates()
  const trace = ({ n = N, c = 25, V = 1, seed = 7, sec = 10, dt = 1 / 30, half = 0.6 } = {}) => {
    const g = gas({ n, c, V, seed }), m = Math.round(sec / dt), ns = [g.n], J = [0], S = [0], pad = Math.round(half / dt); for (let i = 0; i < m + pad; i++) { g.step(dt); ns.push(g.n); J.push(g.joins); S.push(g.splits); }
    const per = (A, i, now) => { const h = Math.min(i, pad), k = h / pad; return h ? k * (A[i + h] - A[i - h]) / (2 * h * dt) + (1 - k) * now : now; }, join = [], split = []; for (let i = 0; i <= m; i++) { const q = rates(ns[i], c, V); join.push(per(J, i, q.join)); split.push(per(S, i, q.split)); }
    return { sec, dt, n: ns.slice(0, m + 1), join, split, when: (t) => { const x = Math.max(0, Math.min(m, t / dt)), i = Math.min(m - 1, Math.floor(x)), f = x - i, L = (A) => A[i] + (A[i + 1] - A[i]) * f; return { n: L(ns), join: L(join), split: L(split) }; } };
  };
  // 泡在水里的瓶子：瓶子慢慢跟上水温；join、split 是眼睛读得过来的“每秒几次”，按最近两秒多平滑；瓶子稳住以后平均的时间慢慢加长到六秒，免得数字乱跳，水温一动又缩回来。
  // calm()：水温跟上了、个数离平衡很近、两个数也读着一样，才算又到了平衡
  const bath = ({ c = 25, seed = 11, tau = 2.2 } = {}) => {
    let still = 0; const g = gas({ n: Math.round(N * free(c) / 2) * 2, c, seed }), q = rates(g.n, c), b = { g, water: c, bulb: c, join: q.join, split: q.split,
      step(dt) { b.bulb += (b.water - b.bulb) * (1 - Math.exp(-dt * 1.6)); g.c = b.bulb; const e = g.step(dt), near = Math.abs(b.water - b.bulb) < 1 && Math.abs(g.n / N - free(b.bulb)) < 0.05; still = near ? still + dt : 0; const k = 1 - Math.exp(-dt / (tau + Math.min(3.8, still * 0.5))); b.join += (e.join / dt - b.join) * k; b.split += (e.split / dt - b.split) * k; return e; },
      calm: () => Math.abs(b.water - b.bulb) < 1 && Math.abs(g.n / N - free(b.bulb)) < 0.025 && Math.abs(b.join - b.split) < Math.max(2, 0.06 * (b.join + b.split)) };
    return b;
  };
  // 豆子：甲每次搬走自己那堆的一半，乙每次搬走自己那堆的三分之一，同时搬
  const beans = (a, b) => { const x = Math.round(a / 2), y = Math.round(b / 3); return { a: a - x + y, b: b - y + x, x, y }; };
  return { N, C0, KB0, REAL, SIG, Kp, Kc, free, kf, kb, rates, shade, tint, gas, trace, bath, beans };
})();
