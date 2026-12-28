import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../../tools/model.mjs';
const M = load(import.meta.url, 'Machine'), CLS = [2, 7, 8], near = (a, b, e, msg) => assert.ok(Math.abs(a - b) < e, `${msg || ''} ${a} 应当约等于 ${b}`);
const card = (r, k, o) => ({ k, s: M.write(CLS[k], r, o) }), set = (r, n, o) => CLS.flatMap((_, k) => Array.from({ length: n }, () => card(r, k, o))), px = (list, deg) => list.map((c) => ({ k: c.k, x: M.see(deg === undefined ? c.s : M.tilt(c.s, typeof deg === 'function' ? deg() : deg)) }));

test('得分换成把握：公认数值 1、2、3 分对应 9.0%、24.5%、66.5%，加起来是 100%', () => {
  const p = M.sure([1, 2, 3]); near(p[0], 0.09003, 1e-5); near(p[1], 0.24473, 1e-5); near(p[2], 0.66524, 1e-5);
  const r = M.rng(1); for (let i = 0; i < 200; i++) near(M.sure([r() * 900 - 450, r() * 900 - 450, r() * 900 - 450]).reduce((a, b) => a + b, 0), 1, 1e-12);
});
test('把握取成整数以后，加起来还是 100，大小顺序不变', () => {
  const r = M.rng(11); assert.deepEqual(M.share([0.863, 0.073, 0.064]), [86, 7, 7]);
  for (let i = 0; i < 2000; i++) { const p = M.sure([r() * 8 - 4, r() * 8 - 4, r() * 8 - 4]), q = M.share(p); assert.equal(q[0] + q[1] + q[2], 100); q.forEach((v, k) => { assert.ok(Number.isInteger(v) && Math.abs(v - p[k] * 100) < 1); p.forEach((o, j) => { if (p[k] > o) assert.ok(v >= q[j]); }); }); }
});
test('记忆全是 0 时，三个字各三分之一，误差是 ln 3', () => { const m = M.create({ scale: 0 }), d = px([card(M.rng(2), 0)]); near(M.answer(m, d[0].x).p[1], 1 / 3, 1e-12); near(M.loss(m, d), Math.log(3), 1e-12); });
test('调整的方向和用差分算出来的一致', () => {
  const m = M.create({ seed: 4, scale: 0.05 }), d = px(set(M.rng(5), 1)), g = M.grad(m, d, 0.03), r = M.rng(6), h = 1e-5; let seen = 0;
  for (let q = 0; q < 60; q++) { const i = Math.floor(r() * g.length), v = m.w[i]; m.w[i] = v + h; const a = M.loss(m, d, 0.03); m.w[i] = v - h; const b = M.loss(m, d, 0.03); m.w[i] = v; near(g[i], (a - b) / (2 * h), 1e-7); if (Math.abs(g[i]) > 0.01) seen++; } assert.ok(seen > 5);
});
test('能学会一组简单分得开的点', () => { const x = (i) => { const a = new Float64Array(M.D); a[i] = 1; return a; }, d = [0, 1, 2].map((k) => ({ k, x: x(k * 40) })), m = M.create({ seed: 9 }), log = M.teach(m, d, { rounds: 200, rate: 0.5, decay: 0 }); assert.equal(log[200].right, 3); assert.ok(M.loss(m, d) < 0.1); });
test('留下的每一轮记忆都是真算出来的', () => { const d = px(set(M.rng(7), 2)), m = M.create({ seed: 3 }), log = M.teach(M.create({ seed: 3 }), d, { rounds: 3, rate: 0.05, decay: 0.01 }); assert.equal(log.length, 4); const g = M.grad(m, d, 0.01); for (let i = 0; i < g.length; i += 37) near(log[1].w[i], m.w[i] - 0.05 * g[i], 1e-12); });
test('页面上说「没沾过墨，就没调过」：这些格子的数教完一点没变；沾过墨的都动过', () => {
  const d = px(set(M.rng(12), 5)), m = M.create({ seed: 165, scale: 0.02 }), old = m.w.slice(), log = M.teach(m, d); assert.equal(log.length, 301); let dry = 0;
  for (let i = 0; i < 256; i++) { const wet = d.some((c) => c.x[i] > 0); if (!wet) dry++; for (let k = 0; k < 3; k++) assert.equal(m.w[k * 256 + i] === old[k * 256 + i], !wet, `第 ${i} 格`); } assert.ok(dry > 30, `没沾过墨的有 ${dry} 格`);
  near(log[300].sure, d.reduce((a, c) => a + M.answer(m, c.x).p[c.k], 0) / 15, 1e-12); assert.ok(log[300].sure > 0.85 && log[0].sure < 0.45);
});
test('开头那台没教过的机器：把示例 2 说成 7；很多字它都说 7', () => {
  const m = M.create({ seed: 165, scale: 0.02 }); assert.equal(CLS[M.answer(m, M.see(M.write(2, M.rng(12)))).k], 7);
  const d = px(set(M.rng(13), 30)), seven = d.filter((c) => M.answer(m, c.x).k === 1).length, ok = M.right(m, d); assert.ok(seven > 45, `90 个里说 7 的有 ${seven}`); assert.ok(ok < 55, `90 个里蒙对 ${ok}`);
});
test('猫脸：教过的机器总会挑一个数字说，而且把握常常不低', () => {
  const p = []; for (let q = 0; q < 9; q++) { const r = M.rng(300 + q), m = M.create({ seed: 165, scale: 0.02 }); M.teach(m, px(set(r, 5))); p.push(Math.max(...M.answer(m, M.see(M.write('cat', M.rng(5), { wob: 0.4 }))).p)); } p.sort((a, b) => a - b); assert.ok(p[4] > 0.7, `中间那次的把握 ${p[4].toFixed(2)}`);
});
test('看字：256 个数，只有 0 到 9 十档；写大写小、写在哪儿都一样；不会把 1 拉胖', () => {
  const s = M.write(2, M.rng(8)), a = M.see(s), b = M.see(s.map((q) => q.map(([x, y]) => [x * 0.4 + 0.5, y * 0.4 + 0.1]))); assert.equal(a.length, 256); assert.ok([...a].every((v) => Math.abs(v * 9 - Math.round(v * 9)) < 1e-9)); assert.ok(a.some((v) => v === 1)); near([...a].reduce((t, v, i) => t + Math.abs(v - b[i]), 0), 0, 1.5);
  const one = M.see(M.write(1, M.rng(8), { wob: 0 })); for (let i = 0; i < 256; i++) if (one[i]) assert.ok(Math.abs((i % 16) - 7.5) < 3);
});
test('只教正的字：正的都认得，歪 35° 就大批认错；补几张歪的，又认得了', () => {
  let up = 0, bad = 0, back = 0, first = 0; const T = 4;
  for (let q = 0; q < T; q++) { const r = M.rng(40 + q), train = set(r, 5), fresh = set(r, 3), exam = train.filter((_, i) => i % 5 < 3 || i === 8), rest = train.filter((c) => !exam.includes(c)), m = M.create({ seed: 165, scale: 0.02 }); assert.equal(exam.length, 10);
    first += M.right(m, px(train)); assert.equal(M.teach(m, px(train))[300].right, 15); up += M.right(m, px(fresh)); bad += M.right(m, px(exam, 35)); M.teach(m, [...px(train), ...px(rest, () => 30 + r() * 10)]); back += M.right(m, px(exam, 35)); }
  assert.ok(first < 9 * T, `没教时 ${first}`); assert.ok(up >= 8.5 * T, `正的新字 ${up}`); assert.ok(bad <= 6 * T, `歪的 ${bad}`); assert.ok(back >= 8.5 * T, `补过以后 ${back}`);
});
