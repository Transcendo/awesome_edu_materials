/* 平抛与环绕的模型。只有两样东西：地球的引力，和苹果出手时水平方向的速度。没有空气。
   长度用千米，时间用秒，速度用千米每秒；加速度和“第一秒掉多少”用米。 */
const Orbit = (() => {
  const GM = 398600.4418, R = 6371.0, LOW = 0.96;              // LOW：山脚的地面在山顶以下多少（以 R 为 1）。山顶就取课本里的地球半径，7.9 和 11.2 才对得上
  const vc = (r = R) => Math.sqrt(GM / r), ve = (r = R) => Math.sqrt((2 * GM) / r);
  const g = (r = R) => (GM / (r * r)) * 1000;                  // 米每二次方秒
  const period = (r = R) => 2 * Math.PI * Math.sqrt((r * r * r) / GM);
  const fall = (r = R, t = 1) => (g(r) * t * t) / 2;           // 头 t 秒往下掉多少米
  const bend = (x) => (Math.sqrt(R * R + x * x) - R) * 1000;   // 沿水平方向走 x 千米，地面比水平线低了多少米
  const level = () => Math.sqrt((R + fall() / 1000) ** 2 - R * R); // 走多远，地面正好低下去这么多

  // 从 r0 处以速度 v 水平抛出，轨道是以地心为焦点的圆锥曲线。e 带符号：负的说明出手点是最远点，正的说明是最近点
  const path = (v, r0 = R) => {
    const e = (v * v * r0) / GM - 1, p = r0 * (1 + e), a = e < 1 - 1e-12 ? p / (1 - e * e) : Infinity, k = Math.abs(e);
    const r = (th) => p / (1 + e * Math.cos(th)), other = e < 1 ? p / (1 - e) : Infinity;
    const T = e < 1 ? 2 * Math.PI * Math.sqrt((a * a * a) / GM) : Infinity, lim = e >= 1 ? Math.acos(-1 / e) : Infinity;
    // 转过角度 th 要用多少秒
    const time = (th) => {
      if (k < 1e-9) return (th / (2 * Math.PI)) * T;
      if (e >= 1) { const F = 2 * Math.atanh(Math.sqrt((e - 1) / (e + 1)) * Math.tan(th / 2)), q = p / (e * e - 1); return Math.sqrt((q * q * q) / GM) * (e * Math.sinh(F) - F); }
      const n = th + (e < 0 ? Math.PI : 0), turn = Math.floor((n + Math.PI) / (2 * Math.PI)), m = n - turn * 2 * Math.PI, E = 2 * Math.atan2(Math.sqrt(1 - k) * Math.sin(m / 2), Math.sqrt(1 + k) * Math.cos(m / 2));
      return ((E - k * Math.sin(E) + turn * 2 * Math.PI) / (2 * Math.PI)) * T - (e < 0 ? T / 2 : 0);
    };
    return { v, e, p, a, r, other, T, lim, time };
  };
  // 落在地面 ground 上的角度；不落地返回 null
  const land = (v, r0 = R, ground = LOW * R) => { const q = path(v, r0); if (q.e >= 0 || q.other > ground) return null; return Math.acos(Math.max(-1, Math.min(1, (q.p / ground - 1) / q.e))); };
  const kind = (v) => (land(v) !== null ? 'land' : v >= ve() - 0.02 ? 'gone' : v < 7.95 ? 'round' : 'oval');

  // 一步一步往前算（四阶龙格—库塔）。on = 0 时把引力关掉。s = { x, y, vx, vy }
  const step = (s, dt, on = 1) => {
    const f = (q) => { const d = Math.hypot(q.x, q.y), k = (-on * GM) / (d * d * d); return { x: q.vx, y: q.vy, vx: k * q.x, vy: k * q.y }; }, add = (q, d, h) => ({ x: q.x + d.x * h, y: q.y + d.y * h, vx: q.vx + d.vx * h, vy: q.vy + d.vy * h });
    const a = f(s), b = f(add(s, a, dt / 2)), c = f(add(s, b, dt / 2)), d = f(add(s, c, dt)), o = {};
    for (const k of ['x', 'y', 'vx', 'vy']) o[k] = s[k] + ((a[k] + 2 * b[k] + 2 * c[k] + d[k]) * dt) / 6; return o;
  };
  const energy = (s) => (s.vx * s.vx + s.vy * s.vy) / 2 - GM / Math.hypot(s.x, s.y);

  // 用手扔（米、秒）：地面高度由 floor(x) 给出，返回落地点
  const toss = (v, h, floor) => { const G = g(); let t = 0, x = 0, y = h; while (t < 12) { t += 1 / 240; x = v * t; y = h - (G * t * t) / 2; if (y <= floor(x)) break; } return { t, x, y }; };
  // 电梯：缆绳托住重量的 k 倍（0 到 1）。返回电梯往下的加速度，和秤上的读数是体重的几倍
  const lift = (k) => ({ a: (1 - k) * g(), scale: k });
  return { GM, R, LOW, vc, ve, g, period, fall, bend, level, path, land, kind, step, energy, toss, lift, STATION: 400, SYNC: 42164, MOON: 60 };
})();
