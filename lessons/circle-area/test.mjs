import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../../tools/model.mjs';
const C = load(import.meta.url, 'Circle'), PI = Math.PI, near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `算出 ${a}，应为 ${b}`);
// 点 (px, py) 在不在第 i 块里
const inside = (p, h, px, py) => { const dx = px - p.x, dy = py - p.y, along = dx * Math.sin(p.a) + dy * Math.cos(p.a), side = dx * Math.cos(p.a) - dy * Math.sin(p.a); return Math.hypot(along, side) < 1 && Math.atan2(Math.abs(side), along) < h; };

test('一开始正好是整圆：每块的尖角都在圆心，朝向正好分完一圈', () => { for (const n of C.NS) for (let i = 0; i < n; i++) { const p = C.pose(i, n, 0); near(p.x, 0); near(p.y, 0); near(p.z, 0); const phi = ((i + 0.5) * 2 * PI) / n; near(Math.sin(p.a), Math.cos(phi)); near(Math.cos(p.a), Math.sin(phi)); } });
test('排好以后：尖角和邻居的弧端点严丝合缝，红的全在上边，蓝的全在下边', () => {
  for (const n of C.NS) { const r = C.row(n), ps = Array.from({ length: n }, (_, i) => C.pose(i, n, 1)).sort((a, b) => a.x - b.x); near(ps[n - 1].x - ps[0].x, (n - 1) * r.shift, 1e-6); ps.forEach((p, i) => { assert.equal(p.up, i % 2 === 0); near(p.y, (p.up ? -1 : 1) * r.tall / 2, 1e-6); near(p.z, 0, 1e-6); if (i) near(p.x - ps[i - 1].x, r.shift, 1e-6); }); }
});
test('拆开的路上，红的尖角始终在中线上面，蓝的始终在下面，不会撞上', () => { for (const n of [4, 16, 64]) for (let t = 0; t <= 0.62; t += 0.01) for (let i = 0; i < n; i++) { const p = C.pose(i, n, t); assert.ok(p.up ? p.y > -1e-9 : p.y < 1e-9, `n=${n} t=${t.toFixed(2)} y=${p.y}`); } });
test('面积一点没变：随便撒点来数，拼成的图形和圆一样大，而且没有两块叠在一起', () => {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const n of [4, 16, 64]) { const ps = Array.from({ length: n }, (_, i) => C.pose(i, n, 1)), h = PI / n, W = 4, H = 1.8, N = 60000; let hit = 0; for (let k = 0; k < N; k++) { const x = (rnd() - 0.5) * W, y = (rnd() - 0.5) * H; let c = 0; for (const p of ps) if (inside(p, h, x, y)) c++; assert.ok(c <= 1, `${n} 份时有重叠`); hit += c; } near((hit / N) * W * H, PI, 0.05); near(C.row(n).area, PI); }
});
test('份数越多：长越接近半圈，宽越接近半径，弧边越平', () => {
  const T = { 4: [0.90032, 0.29289], 8: [0.9745, 0.07612], 16: [0.99359, 0.01921], 32: [0.99839, 0.00482], 64: [0.9996, 0.0012], 128: [0.9999, 0.0003] }; let last = 9;
  for (const n of C.NS) { const r = C.row(n); near(r.len / PI, T[n][0], 1e-5); near(r.bulge, T[n][1], 1e-5); assert.ok(r.bulge < last / 3.5); last = r.bulge; near(r.rim - 2 * PI, 2); }
});
test('数格子：半径 10 格时整格 69 个、不满一格 17 个，约 3.1 倍；格子越细越接近 3.14', () => { const g = C.grid(10); assert.equal(g.full, 69); assert.equal(g.part, 17); near(g.times, 3.1); assert.deepEqual([5, 10, 20, 40].map((n) => C.grid(n).times.toFixed(2)), ['2.96', '3.10', '3.13', '3.14']); });
test('方纸片：36 个位置里 16 个不出界、20 个会出界；不出界就一定有缝', () => { assert.equal(C.cells.filter((c) => c.over).length, 20); const only = C.tiled(C.cells.map((c) => !c.over)); assert.equal(only.over, 0); assert.equal(only.bare, 20); assert.ok(16 / 9 < PI); });
test('绳圈：每圈伸直以后长短不变，合起来还是圆的面积，底边接近一整圈', () => { const m = 20; let a = 0; for (let k = 1; k <= m; k++) { const r = C.ring(k, m, 0), z = C.ring(k, m, 1); near(r.len, z.len); near(r.bend * r.rho, 1); near(z.bend, 0); a += z.len * z.w; } near(a, PI); near(C.ring(m, m, 1).len / (2 * PI), 1, 0.03); });
test('刘徽从六边形算起：边数越多，差得越少', () => { near(C.polygon(12), 3); near(C.polygon(192), 3.14103, 1e-4); near(C.polygon(96), 3.1394, 1e-4); });
test('例题：半径 3、直径 6 厘米的圆约 28.26 平方厘米；半径变 2 倍，面积变 4 倍', () => { near(C.area(3), 28.26); near(C.area(6) / C.area(3), 4); });
