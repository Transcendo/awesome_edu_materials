import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../../tools/model.mjs';
const P = load(import.meta.url, 'Press'), near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} 应为 ${b}`);

test('沈括：“若止印三二本，未为简易”：活字现成，印两三本还不如抄', () => { for (const n of [2, 3]) assert.ok(P.type({ copies: n, ready: true }).total > P.hand(n)); });
test('沈括：“若印数十百千本，则极为神速”：印几十本已经省工，几百上千本省得多', () => { const k = (n) => P.hand(n) / P.type({ copies: n, ready: true }).total; assert.ok(k(30) > 3); assert.ok(k(100) > 10); assert.ok(k(1000) > 50); assert.ok(k(1000) > k(100) && k(100) > k(30)); });
test('加印不改变雕版和活字的差距：刷印的工两家一样', () => { const d = (n) => P.type({ copies: n }).total - P.block({ copies: n }).total; for (const n of [1, 3, 100, 1000]) near(d(n), d(1), 1e-9); assert.ok(d(1000) > 0); });
test('换的书越多，活字越占便宜；这个结论不靠印数', () => { for (let n = 1; n < 20; n++) { const d = (t) => P.block({ titles: t }).total - P.type({ titles: t }).total; assert.ok(d(n + 1) > d(n)); } assert.equal(P.breakTitles(100), 3); assert.equal(P.breakTitles(3), 3); assert.equal(P.breakTitles(1000), 3); });
test('同几种书一次次重印，雕版会反过来省工', () => { assert.ok(P.type({ titles: 4 }).total < P.block({ titles: 4 }).total); assert.equal(P.breakAgain(4), 2); near(P.block({ titles: 4, again: 3 }).make, P.block({ titles: 4 }).make); });
test('刻板的快慢合乎记载：一个刻工一天约 100 字', () => near(P.A.chars / P.A.carve, 100));
test('金简的账：刻一部《史记》一千四百五十余两，和一套木活字差不多；印第二部书，活字就省多了', () => { assert.ok(P.shiji() > 1450 && P.shiji() < 1460); assert.ok(Math.abs(P.shiji() - P.jin.font) / P.jin.font < 0.05); assert.ok(2 * P.shiji() > 1.9 * P.jin.font); });
test('总数等于各项相加，不会出现负数', () => { for (const o of [{}, { titles: 6, copies: 3, again: 5 }, { ready: true, copies: 1 }]) for (const f of [P.block, P.type]) { const r = f(o); near(r.total, r.make + r.set + r.ink); assert.ok(r.total > 0 && r.set >= 0); } });
test('揭纸：不伸长，不断开；揭到底，左右正好翻过来', () => { for (const f of [0, 0.7, 2]) { let last = P.curl(0, f, 0.3); for (let u = 0.01; u <= 2.4; u += 0.01) { const p = P.curl(u, f, 0.3); assert.ok(Math.hypot(p.x - last.x, p.z - last.z) < 0.0101); last = p; } } near(P.curl(2, 0, 1e-6).x, -2, 1e-4); near(P.flip(0.4, 2), 1.6); });
