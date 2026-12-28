/* 浮沉模型。长度用厘米，力用牛。形状都是「截面 × 纵深」：先算截面在水面以下的面积，再乘纵深得到推开的水的体积。 */
const Float = (() => {
  const g = 9.8, RHO = { fresh: 1000, sea: 1026.6, steel: 7900 }, DEEP = 12;                     // DEEP：所有东西垂直画面方向的纵深
  const push = (cm3, rho = RHO.fresh) => rho * g * cm3 * 1e-6;                                   // 这么多水有多重，也就是浮力（牛）
  const lerp = (a, b, t) => a + (b - a) * t;

  // 截面在水面以下的面积：把水下部分切成 240 条横条加起来。width(y) 是离底 y 处的宽
  const sub = (width, h, d) => { const top = Math.max(0, Math.min(h, d)), n = 240, dy = top / n; let s = 0; for (let i = 0; i < n; i++) s += width((i + 0.5) * dy) * dy; return s; };
  const volume = (o, d) => sub(o.width, o.h, d) * DEEP;                                           // 浸下去 d 厘米时，外形推开多少立方厘米的水

  /* ---------- 同一块铁 ---------- */
  const IRON = 20, STEEL = IRON / (RHO.steel * g * 1e-6), LUMP = { a: 7.2, h: STEEL / DEEP / 7.2 };   // 重 20 牛的铁，体积 258 立方厘米，开始是一块厚铁
  // 铁皮围成的截面用掉多少铁。t 是厚度，open 从 0 到 1 表示盖子打开了多少
  const used = (a, b, h, t, open) => { const k = Math.hypot(h, (a - b) / 2) / h, w = (y) => Math.max(0, lerp(b, a, y / h) - 2 * t * k), y1 = h - t * (1 - open); if (y1 <= t) return (a + b) / 2 * h; const m = w((t + y1) / 2); return (a + b) / 2 * h - m * (y1 - t); };
  // s 从 0（实心铁块）拉到 1（大船壳）。外形变大，铁不变，所以铁皮越来越薄：t 用二分法求
  const hull = (s, open = 0) => { const a = lerp(LUMP.a, 26, s), b = lerp(LUMP.a, 19, s), h = lerp(LUMP.h, 14, s); let lo = 0, hi = Math.min(a, b, h) / 2; for (let i = 0; i < 40; i++) { const t = (lo + hi) / 2; if (used(a, b, h, t, open) < STEEL / DEEP) lo = t; else hi = t; } return { a, b, h, t: hi, open, width: (y) => lerp(b, a, y / h) }; };
  const box = (w, h) => ({ a: w, b: w, h, t: 0, open: 0, width: () => w });
  const DRUM = box(16, 11);

  // 浮着的时候吃水多深：二分法找到「推开的水的重 = 东西的重」。整个按下去都不够，就返回 null：浮不起来
  const draught = (o, weight, rho = RHO.fresh) => { if (push(volume(o, o.h), rho) < weight) return null; let lo = 0, hi = o.h; for (let i = 0; i < 44; i++) { const d = (lo + hi) / 2; if (push(volume(o, d), rho) < weight) lo = d; else hi = d; } return (lo + hi) / 2; };
  const needS = (() => { let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const s = (lo + hi) / 2, o = hull(s); if (push(volume(o, o.h)) < IRON) lo = s; else hi = s; } return hi; })();   // 拉到多大就会自己离开水底

  /* ---------- 动起来：o = { shape, y 底离缸底多高, v, weight, solid 铁和货本身的体积, flood 灌进多少水 0..1 } ---------- */
  const force = (o, level, rho) => { const d = level - o.y, all = volume(o.shape, d); return push(lerp(all, Math.min(all, o.solid || 0), o.flood || 0), rho); };
  const step = (o, dt, level, rho = RHO.fresh) => {
    const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
    for (let i = 0; i < n; i++) {
      const wet = level > o.y, f = force(o, level, rho), a = (f - o.weight) / Math.max(o.weight, 4) * (wet ? 62 : 420), c = wet ? 3.4 : 0.1;
      o.v += (a - c * o.v - (wet ? 0.045 * o.v * Math.abs(o.v) : 0)) * h; o.y += o.v * h; if (o.y < 0) { o.y = 0; if (o.v < 0) o.v = 0; }
      if (o.shape.open > 0.5) { const over = level - (o.y + o.shape.h); if (over > 0) o.flood = Math.min(1, (o.flood || 0) + h * (0.35 + over * 0.5)); }   // 水没过船边就灌进去
    }
    return o;
  };

  /* ---------- 大船：重 6 万吨，水线面折合成 150 米 × 32 米的长方形 ---------- */
  const SHIP = { ton: 60000, len: 150, beam: 32 }, salty = (S) => RHO.fresh + 0.76 * S;           // S：每千克水里有几克盐
  const ship = (S) => { const rho = salty(S), m3 = SHIP.ton * 1000 / rho; return { rho, m3, draught: m3 / (SHIP.len * SHIP.beam), lift: rho * g * m3 }; };
  const markY = (i, S) => ship(S).draught - i;                                                    // 吃水尺上写着 i 米的那条线在水面下多少米；船升高，它就变小
  return { g, RHO, DEEP, IRON, STEEL, LUMP, CRATE: 5, CRATE_V: 4.4 * 4.4 * DEEP, DRUM, push, sub, volume, used, hull, box, draught, needS, force, step, SHIP, salty, ship, markY };
})();
