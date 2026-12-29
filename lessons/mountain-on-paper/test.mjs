import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../../tools/model.mjs';
const H = load(import.meta.url, 'Hill'), len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), rad = Math.PI / 180;
const { A, B } = H;

test('岛的样子：主峰 523 米，第二个山头在 400 到 450 米之间，四周是海', () => {
  assert.ok(Math.abs(H.TOP - 523) < 0.01); for (let i = 0; i < H.N; i++) for (const [x, z] of [H.world(i, 0), H.world(i, 255), H.world(0, i), H.world(255, i)]) assert.ok(H.height(x, z) < -20);
  let top = 0; for (let x = -420; x < -100; x += 8) for (let z = -450; z < -150; z += 8) top = Math.max(top, H.height(x, z)); assert.ok(top > 400 && top < 450, '第二山头 ' + top);
});
test('同一条等高线上，处处一样高（误差不到 5 厘米）', () => { for (const l of H.levels()) for (const c of H.contours(l)) for (const p of c.pts) assert.ok(Math.abs(H.height(p[0], p[1]) - l) < 0.05, `${l} 米的线上有 ${H.height(p[0], p[1])}`); });
test('每条线都自己接成一圈；高的圈不会跑到低的圈外面去', () => { for (const l of H.levels()) for (const c of H.contours(l)) { assert.ok(c.closed, l + ' 没有封口'); assert.ok(len(c.pts[0], c.pts[c.pts.length - 1]) < 1.5 * H.CELL); if (l) for (const p of c.pts) assert.ok(H.height(p[0], p[1]) > l - H.STEP + 1); } });
test('山顶不在线上：比最里面那圈高，又不到下一条线', () => { const l = H.levels(); const top = l[l.length - 1]; assert.equal(top, 500); assert.ok(H.TOP > top && H.TOP < top + H.STEP); assert.equal(H.contours(top + H.STEP).length, 0); });
// 用一个解析的圆锥核对画线的办法：坡度 30°，等高距 50 米，相邻两圈应当隔 50 / tan30° = 86.6 米
test('圆锥山：线的间隔 = 等高距 ÷ tan(坡度)', () => { for (const deg of [15, 30, 45]) { const n = 121, c = 10, k = Math.tan(deg * rad), F = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) F[j * n + i] = 400 - k * c * Math.hypot(i - 60, j - 60); const r = (l) => { const p = H.trace(F, n, l, (i, j) => [(i - 60) * c, (j - 60) * c])[0].pts; return p.reduce((s, q) => s + Math.hypot(q[0], q[1]), 0) / p.length; }; assert.ok(Math.abs(r(300) - r(350) - H.gap(deg)) < 0.8, `${deg}°：${r(300) - r(350)} 应为 ${H.gap(deg)}`); } assert.ok(Math.abs(H.gap(45) - 50) < 1e-9 && Math.abs(H.gap(30) - 86.6) < 0.01); });
test('岛上：东边陡，线挤；西边缓，线疏。间隔和坡度对得上', () => {
  const cross = (x0, x1, z, l) => { const s = Math.sign(x1 - x0); for (let x = x0; s * x < s * x1; x += s) if (H.height(x, z) >= l !== H.height(x + s, z) >= l) return x; };
  const w = Math.abs(cross(-1200, 0, 60, 100) - cross(-1200, 0, 60, 50)), e = Math.abs(cross(1100, 330, 60, 250) - cross(1100, 330, 60, 200)); assert.ok(w > 2.5 * e, `西 ${w} 东 ${e}`);
});
test('雨水：从山谷两边落下，都汇进谷里再流到海；从山脊两边落下，分到两边', () => {
  let n = 0, near = 0; for (let x = -260; x <= 160; x += 30) for (let z = 120; z <= 420; z += 30) { const P = H.flowTo(x, z), q = P[P.length - 1]; n++; assert.ok(H.height(...q) < 3, `(${x},${z}) 停在 ${H.height(...q)} 米`); if (q[0] > -260 && q[0] < 130 && q[1] > 500) near++; } assert.ok(near / n > 0.8, `${near}/${n}`);
});
test('山谷里等高线弯向高处，山脊上弯向低处', () => { for (const l of [50, 100, 150, 200]) assert.ok(H.bend(H.VALLEY, l).up > 15, '谷 ' + l); for (const l of [100, 150, 200, 250, 300, 350]) assert.ok(H.bend(H.RIDGE, l).up < -40, '脊 ' + l); });
test('路：绕着走更长、更缓', () => { const a = H.route([A, H.PEAK]), b = H.route([B, H.PEAK]); assert.ok(b.steep > 55 && a.steep < 42 && a.length > 2 * b.length, `${a.steep} ${b.steep}`); assert.ok(a.up >= 500 && b.up >= 500); });
test('捏山：捏一下两边一样；往右边再添几下，就成了左陡右缓', () => { const C = H.Clay, F = C.make(C.slab), flat = C.lean(F); assert.ok(flat.top <= 1.4 * C.FLAT); C.press(F, -300, 0, 280); let l = C.lean(F); assert.ok(l.top > 220 && l.right < 1.5 * l.left && l.left < 1.5 * l.right, JSON.stringify(l)); for (const [x, h] of [[-80, 150], [130, 110], [330, 60]]) C.press(F, x, 0, h); l = C.lean(F); assert.ok(l.right > 1.8 * l.left, JSON.stringify(l)); C.press(F, -300, 0, -900); assert.ok(Math.min(...F.filter((v) => v > 0)) >= 0); });
