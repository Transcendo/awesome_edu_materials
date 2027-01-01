import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../../tools/model.mjs';
const M = load(import.meta.url, 'Field'), eq = assert.equal;
test('随便怎么切，几块加起来都是原来那么多', () => { for (const [C, R] of [[23, 14], [18, 15], [19, 12]]) for (let v = 0; v <= C; v++) for (let h = 0; h <= R; h++) { const p = M.pieces(C, R, v, h); eq(M.sum(p), C * R); eq(p.length, (v > 0 && v < C ? 2 : 1) * (h > 0 && h < R ? 2 : 1)); } });
test('课里写出来的数', () => { eq(23 * 14, 322); eq(M.half(23, 14), 212); assert.deepEqual([...M.pieces(23, 14, 20, 10)].map((p) => p.n), [200, 30, 80, 12]); eq(322 - 212, 110); eq(23 * 10, 230); eq(23 * 4, 92); eq(M.half(32, 21), 602); eq(32 * 21, 672); eq(30 * 1 + 2 * 20, 70); });
test('补一列再减：19×12、99×7', () => { const f = M.fill(19, 12, 1); eq(f.big, 240); eq(f.extra, 12); eq(f.left, 228); const g = M.fill(99, 7, 1); eq(g.big - g.extra, 693); eq(g.left, 693); });
test('第 5 页的任务都切得出来：右边 42 棵是切在 20，左边 140 棵是切在 10', () => { eq(M.pieces(23, 14, 20, 0)[1].n, 42); eq(M.pieces(23, 14, 10, 0)[0].n, 140); });
