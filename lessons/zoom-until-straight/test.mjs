import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../../tools/model.mjs';
const M = load(import.meta.url, 'Slope'), near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} 应为 ${b}`);

test('在 x = 1 从右边靠近：3、2.1、2.01、2.001', () => { for (const [h, k] of [[1, 3], [0.1, 2.1], [0.01, 2.01], [0.001, 2.001]]) { near(M.secant(1, h), k); near(M.ratio(M.f, 1, h), k, 1e-9); } });
test('从左边靠近：1、1.9、1.99、1.999', () => { for (const [h, k] of [[-1, 1], [-0.1, 1.9], [-0.01, 1.99], [-0.001, 1.999]]) { near(M.secant(1, h), k); near(M.ratio(M.f, 1, h), k, 1e-9); } });
test('h = 0 时没有这条线', () => { assert.equal(M.secant(1, 0), null); assert.ok(Number.isNaN(M.ratio(M.f, 1, 0))); });
test('走开 d，雪面离切线 d²；近十倍，就直十倍', () => { for (const a of [-1.4, 0, 1]) for (const d of [1, 0.1, -0.01]) { near(M.off(a, d), d * d); near(M.off(a, d) / Math.abs(d), M.bend(d)); } near(M.bend(0.1) / M.bend(0.01), 10); });
test('放大时显示的米数', () => { const s = (z) => { const k = M.look(z); return [M.len(k.walk), M.len(k.gap)]; }; assert.deepEqual([1, 10, 100, 1000].map(s), [['100 米', '100 米'], ['10 米', '1 米'], ['1 米', '1 厘米'], ['10 厘米', '0.1 毫米']]); });
test('导数 2x，用很小的 h 从两边核对', () => { for (let a = -1.5; a <= 1.5; a += 0.25) near((M.f(a + 1e-5) - M.f(a - 1e-5)) / 2e-5, M.df(a), 1e-6); assert.equal(M.df(-1.5), -3); });
test('雪碗在 |x| ≤ 1.55 严格等于 x²，往外接得平滑', () => { for (let x = -1.55; x <= 1.55; x += 0.05) near(M.terrain(x), x * x); for (const s of [-1, 1]) { const e = 1e-5, r = M.RIM; near((M.terrain(s * (r + e)) - M.terrain(s * r)) / e, 2 * r, 0.25); } });
test('尖角：再近，两边的斜率也碰不到一起', () => { for (const h of [0.1, 0.01, 0.001, 1e-6]) { near(M.lip.secant(-h), 0.5, h); near(M.lip.secant(h), -1.2, h); assert.ok(M.lip.secant(-h) - M.lip.secant(h) > 1.6); } });
test('三次曲线的切线会在 −2a 再穿过曲线', () => { const a = -0.9, W = M.wave, x = W.again(a); near(W.f(a) + W.df(a) * (x - a), W.f(x)); near((W.f(a + 1e-5) - W.f(a - 1e-5)) / 2e-5, W.df(a), 1e-6); });
test('落体：第 1 秒末的速度是 9.8 米每秒', () => { for (const [h, v] of [[1, 14.7], [0.1, 10.29], [0.01, 9.849], [0.001, 9.8049]]) { near(M.fall.avg(1, h), v); near((M.fall.s(1 + h) - M.fall.s(1)) / h, v, 1e-6); } assert.equal(M.fall.v(1), 9.8); });
