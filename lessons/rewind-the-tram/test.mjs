import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../../tools/model.mjs';
const M = load(import.meta.url, 'Tram'), eq = assert.equal;
test('四种正负搭配', () => { eq(M.at(2, 3), 6); eq(M.at(2, -3), -6); eq(M.at(-2, 3), -6); eq(M.at(-2, -3), 6); assert.ok(Object.is(M.at(-2, 0), 0)); });
test('规律表：时间每少 1，往左开的车位置多 2；一路穿过 0 没有拐弯', () => { const r = M.table(-2, 3, -3); assert.deepEqual([...r].map((x) => x.p), [-6, -4, -2, 0, 2, 4, 6]); for (let i = 1; i < r.length; i++) eq(r[i].p - r[i - 1].p, 2); });
test('分配律在负数里也成立，所以只能负负得正', () => { for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) for (let v = -3; v <= 3; v++) eq(M.at(v, a + b), M.at(0, 0) + M.at(v, a) + M.at(v, b)); });
test('沙盘里到 12 号站、−8 号站都不止一种办法', () => { assert.deepEqual([...M.ways(12, 3, 4)].map((w) => [...w]), [[-3, -4], [3, 4]]); assert.deepEqual([...M.ways(-8, 3, 4)].map((w) => [...w]), [[-2, 4], [2, -4]]); });
test('写法', () => { eq(M.num(-2), '(−2)'); eq(M.num(3), '3'); eq(M.sign(6), '+6'); eq(M.sign(-6), '−6'); eq(M.res(-6), '−6'); eq(M.res(0), '0'); });
