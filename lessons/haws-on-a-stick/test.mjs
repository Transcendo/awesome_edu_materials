import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../../tools/model.mjs';
const M = load(import.meta.url, 'Haws'), eq = assert.equal;
test('穿一串、拆一串，总数都不变；互相抵消', () => { for (let t = 0; t < 10; t++) for (let o = 0; o < 20; o++) { const s = { t, o }, a = M.tie(s), b = M.split(s); eq(a === null, o < 10); eq(b === null, t < 1); if (a) { eq(M.value(a), M.value(s)); eq(M.value(M.split(a)), M.value(s)); } if (b) eq(M.value(b), M.value(s)); } });
test('拆一串再减，和普通减法结果一样', () => { for (let a = 10; a < 100; a++) for (let b = 1; b <= a; b++) { let s = { t: Math.floor(a / 10), o: a % 10 }; if (M.needSplit(a, b)) s = M.split(s); s = { t: s.t - Math.floor(b / 10), o: s.o - (b % 10) }; assert.ok(s.t >= 0 && s.o >= 0 && s.o < 10); eq(M.value(s), a - b); } });
test('课里写出来的数', () => { eq(32 - 15, 17); eq(M.bug(32, 15), 23); eq(40 - 16, 24); eq(M.bug(40, 16), 36); eq(M.bug(41, 17), 36); eq(53 - 28, 25); eq(M.bug(53, 28), 35); eq(M.noSlip(53, 28), 35); eq(M.value(M.tidy({ t: 3, o: 12 })), 42); const s = M.tidy({ t: 3, o: 12 }); eq(s.t, 4); eq(s.o, 2); });
