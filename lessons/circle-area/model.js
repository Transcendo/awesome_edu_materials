/* 圆的剪拼模型。圆的半径是 1，圆心在原点，y 朝上。所有画面里的位置和数字都从这里来。 */
const Circle = (() => {
  const PI = Math.PI, NS = [4, 8, 16, 32, 64, 128], clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ease = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };

  // n 份交错排好以后的样子：half 半个圆心角，len 上（下）边各段弦连起来的长，tall 直边的高，bulge 每段弧鼓出来多少，shift 两头歪了多少
  const row = (n) => { const h = PI / n; return { half: h, len: n * Math.sin(h), tall: Math.cos(h), bulge: 1 - Math.cos(h), shift: Math.sin(h), rim: 2 * PI + 2, area: n * h }; };

  // 上半圈拆到进度 t 时，圆边最高处离中线多远。伸直的时候要抬高一点，两头的尖角才不会和下半圈打架
  const high = (t) => { const c = 1 - ease((t - 0.06) / 0.62), b = (PI / 2) * c; return Math.cos(b) + (c > 1e-4 ? (1 - Math.cos(b)) / c : 0) + 0.06 * ease(t / 0.2) * (1 - ease((t - 0.62) / 0.38)); };

  /* 第 i 块（从正右方起，逆时针数）在进度 t 时的位置：x、y 是尖角的位置，a 是朝向（从正上方起，顺时针），z 是离桌面多高，tilt 是侧过来多少。
     t = 0 是整圆；上半圈和下半圈先分开，再像卷尺一样慢慢伸直，最后尖角插进缝里；t = 1 是排好的一排。 */
  const pose = (i, n, t) => {
    const h = PI / n, up = i < n / 2, k = up ? n / 2 - 1 - i : i - n / 2, al = (2 * k + 1) * h - PI / 2;
    const u = ease((t - 0.06) / 0.62), join = ease((t - 0.62) / 0.38), c = 1 - u, b = al * c;
    const X = (c > 1e-4 ? Math.sin(b) / c : al) * (1 + (Math.sin(h) / h - 1) * u) + (up ? -0.5 : 0.5) * Math.sin(h) * u, Y = c > 1e-4 ? (Math.cos(b) - 1) / c : 0;
    const top = high(t) - (Math.cos(h) / 2) * join, x = X - Math.sin(b), y = Y - Math.cos(b) + top;
    const wave = Math.sin(PI * clamp(t * 1.25 - 0.25 * Math.abs(al) / (PI / 2)));
    return { x, y: up ? y : -y, a: up ? b : PI - b, z: 0.42 * wave * wave * (1 - 0.45 * join), tilt: 0.3 * wave * Math.sin(al * 1.3) * (1 - join), up };
  };

  // 数格子：四分之一圆，半径等于 n 格。最远的角没出圆是整格；圆边穿过去的是不满一格，算半格
  const grid = (n) => { let full = 0, part = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { if ((i + 1) ** 2 + (j + 1) ** 2 <= n * n) full++; else if (i * i + j * j < n * n) part++; } return { full, part, times: ((full + part / 2) * 4) / (n * n) }; };

  // 第 1 页的方纸片：边长是半径的三分之一，6 × 6 个位置。corner 是最远的角到圆心的距离
  const cells = (() => { const a = []; for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { const x = (i - 2.5) / 3, y = (j - 2.5) / 3; a.push({ x, y, over: Math.hypot(Math.abs(x) + 1 / 6, Math.abs(y) + 1 / 6) > 1 }); } return a; })();
  const tiled = (on) => ({ laid: on.filter(Boolean).length, over: cells.filter((c, i) => on[i] && c.over).length, bare: cells.filter((c, i) => !on[i]).length });

  // 把圆看成 m 圈绳子：第 k 圈（1 是最里面）的半径 rho、长 len，伸直的程度 u 随进度 t 变；最低点不动
  const ring = (k, m, t) => { const rho = (k - 0.5) / m, u = ease((t * 1.45 - 0.45 * (1 - rho))), len = 2 * PI * rho; return { rho, len, w: 1 / m, bend: (1 - u) / rho, u }; };

  // 圆里面画正 n 边形，它的面积是“半径乘半径”的几倍（刘徽的办法）
  const polygon = (n) => (n / 2) * Math.sin((2 * PI) / n);
  return { NS, row, high, pose, grid, cells, tiled, ring, polygon, ease, area: (r) => 3.14 * r * r };
})();
