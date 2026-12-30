import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../../tools/model.mjs';
const S = load(import.meta.url, 'Sort'), near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} 应为 ${b}`);
// 另写一套：用整数分数精确计算，不借用 model.js 的算法
const gcd = (a, b) => (b ? gcd(b, a % b) : a), fr = (a, b) => { const g = gcd(a, b); return [a / g, b / g]; };
const bayes = (p, s, f) => fr(p * s, p * s + (100n - p) * f);           // p、s、f 都是百分数，用大整数

test('1000 个：坏 10，亮灯的坏 9、好 99，一共 108', () => { const c = S.counts(); assert.equal(JSON.stringify([c.bad, c.good, c.badLit, c.goodLit, c.lit, c.badDark, c.goodDark, c.dark]), '[10,990,9,99,108,1,891,892]'); });
test('P(坏|亮灯) 正好是 1/12，P(亮灯|坏) 是 9/10', () => { assert.deepEqual(bayes(1n, 90n, 10n), [1n, 12n]); near(S.post(), 1 / 12); const c = S.counts(); near(c.badLit / c.bad, 0.9); near(c.badLit / c.lit, 1 / 12); });
test('每一种坏苹果比例，公式、数个数、精确分数三样一致', () => { for (let p = 0; p <= 50; p++) for (let s = 50; s <= 100; s += 10) { const [a, b] = bayes(BigInt(p), BigInt(s), 10n), c = S.counts(p / 100, s / 100); near(S.post(p / 100, s / 100), Number(a) / Number(b)); near(c.badLit / c.lit, Number(a) / Number(b)); for (const k in c) assert.ok(Number.isInteger(c[k]), `${p}% ${s}% ${k}=${c[k]}`); assert.equal(c.lit + c.dark, 1000); near(S.pLit(p / 100, s / 100), c.lit / 1000); } });
test('滑块上的三个答案：10% 时打平，50% 时才有 90%，机器抓全了也只有 9.2%', () => { const half = [], nine = []; for (let p = 0; p <= 50; p++) for (let s = 50; s <= 100; s += 10) { const c = S.counts(p / 100, s / 100); if (c.badLit === c.goodLit) half.push([p, s]); if (c.badLit === 9 * c.goodLit) nine.push([p, s]); } assert.deepEqual(half, [[10, 90]]); assert.deepEqual(nine, [[50, 90]]); near(S.post(0.01, 1), 10 / 109); });
test('坏的一个都没有，还是会亮 100 盏灯；没有灯亮过就谈不上比例', () => { const c = S.counts(0); assert.equal(c.lit, 100); assert.equal(c.badLit, 0); assert.ok(Number.isNaN(S.post(0, 0.9, 0))); });
test('再照一遍：互不影响时 1080 个剩 180 个，坏的 81，占 45%；次次一样时不变', () => { const t = S.twice(); assert.deepEqual([t.first.badLit, t.first.goodLit, t.badLit, t.goodLit, t.lit], [90, 990, 81, 99, 180]); near(S.again(), 81 / 180); near(S.again(), 0.01 * 0.81 / (0.01 * 0.81 + 0.99 * 0.01)); const u = S.twice(10000, true); assert.deepEqual([u.badLit, u.goodLit], [90, 990]); near(S.again(0.01, 0.9, 0.1, true), 1 / 12); });
test('随机模拟 200 万个苹果，另写的程序也得到这些比例', () => {
  let x = 123456789n; const M = (1n << 64n) - 1n, R = () => { x ^= (x << 13n) & M; x ^= x >> 7n; x ^= (x << 17n) & M; return Number(x >> 11n) / 2 ** 53; }; // xorshift64，和 model.js 用的不是同一种
  let lit = 0, badLit = 0, lit2 = 0, bad2 = 0; for (let i = 0; i < 2e6; i++) { const bad = R() < 0.01, q = bad ? 0.9 : 0.1; if (R() < q) { lit++; if (bad) badLit++; if (R() < q) { lit2++; if (bad) bad2++; } } }
  near(lit / 2e6, S.pLit(), 0.0012); near(badLit / lit, S.post(), 0.0035); near(bad2 / lit2, S.again(), 0.014);
});
test('打乱以后一个不多一个不少；同一个种子每次都一样，换个种子就不一样', () => { const a = S.batch(), b = S.batch(18), c = S.batch(19), f = (l) => l.map((o) => +o.bad + 2 * +o.lit).join(''); assert.equal(S.SEED, 18); assert.equal(f(a), f(b)); assert.notEqual(f(a), f(c)); for (const l of [a, c]) { assert.equal(l.length, 1000); assert.equal(l.filter((o) => o.bad).length, 10); assert.equal(l.filter((o) => o.lit).length, 108); assert.equal(l.filter((o) => o.lit && o.bad).length, 9); } });
test('洗牌没有偏心：很多种子下，头 12 个亮灯的里平均正好 1 个坏的', () => { let n = 0; const T = 1500; for (let s = 1000; s < 1000 + T; s++) n += S.batch(s).filter((o) => o.lit).slice(0, 12).filter((o) => o.bad).length; near(n / T, 1, 0.09); });
test('小题的数：18/26 约 69%；误亮减到 1%，约 48%', () => { near(S.post(0.2), 18 / 26); assert.equal(Math.round(S.post(0.2) * 100), 69); assert.equal(Math.round(S.post(0.01, 0.9, 0.01) * 100), 48); });
