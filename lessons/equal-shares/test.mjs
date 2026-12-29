import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../../tools/model.mjs';
const C = load(import.meta.url, 'Cake'), near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} 应为 ${b}`), arr = (x) => Array.from(x);

test('同一条糕：1/3 比 1/4 长，1/6 比 1/9 长', () => { assert.equal(C.compare(3, 4), 1); assert.equal(C.compare(6, 9), 1); assert.equal(C.compare(4, 3), -1); assert.equal(C.compare(5, 5), 0); near(C.share(3), 4); near(C.share(4), 3); });
test('份数越多每份越小，而且永远不会变成 0', () => { for (let n = 1; n < 1000; n++) assert.ok(C.share(n) > C.share(n + 1) && C.share(n + 1) > 0); });
test('多来一个人，每份短一点；人越多，短得越少（楼梯先陡后缓）', () => { for (let n = 1; n < 100; n++) assert.ok(C.steps(n) > C.steps(n + 1)); near(C.steps(1) / C.L, 1 / 2); near(C.steps(3) / C.L, 1 / 12); });
test('n 份合起来就是整条糕', () => { for (const n of [2, 3, 4, 7, 12, 100]) { let s = 0; for (let i = 0; i < n; i++) s += C.share(n); near(s, C.L, 1e-9); } });
test('刀口位置：平均分成 4 份，切 3 刀', () => { assert.deepEqual(arr(C.cuts(4)), [3, 6, 9]); assert.equal(C.cuts(12).length, 11); C.parts(C.cuts(7)).forEach((x) => near(x, C.share(7))); });
test('人数变化途中刀口连续，整数时正好平均，任何时候合起来都是整条', () => {
  for (let v = 2; v <= 12; v += 0.05) { const p = C.slide(v); near(p.reduce((s, q) => s + q[1] - q[0], 0), C.L, 1e-6); assert.equal(p[0][0], 0); }
  for (let n = 2; n <= 12; n++) { const p = C.slide(n); assert.equal(p.length, n); p.forEach((q) => near(q[1] - q[0], C.share(n), 1e-6)); }
});
test('手切：差得多不算平均，切准了才算；离得近会吸过去', () => { assert.equal(C.even([2, 5.2, 10]), false); assert.equal(C.even([3, 6, 9]), true); assert.equal(C.even([3, 6, 9.6]), false); assert.equal(C.snap(3.2, 1, 4), 3); assert.equal(C.snap(3.6, 1, 4), 3.6); near(C.parts([9, 3, 6])[0], 3); });
test('从长到短排队；1/5 在 1/4 和 1/6 中间', () => { assert.deepEqual(arr(C.order([9, 2, 5, 4, 12])), [2, 4, 5, 9, 12]); const rows = [1, 2, 3, 4, 6, 7, 9, 10]; assert.equal(rows[C.slot(5, rows) - 1], 4); assert.equal(rows[C.slot(5, rows)], 6); assert.equal(rows[C.slot(8, rows) - 1], 7); });
test('两条糕不一样长，1/3 可以比 1/2 还长', () => { near(C.share(2, 6), 3); near(C.share(3, 12), 4); assert.equal(C.compare(3, 2, 12, 6), 1); assert.equal(C.compare(3, 2), -1); assert.equal(C.compare(3, 4, 6, 12), -1); });
test('对折 1、2、3 次：2、4、8 份', () => assert.deepEqual([1, 2, 3].map(C.folded), [2, 4, 8]));
test('读法', () => { assert.equal(C.read(4), '四分之一'); assert.equal(C.read(12), '十二分之一'); });
