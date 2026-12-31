import test from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../../tools/wentest.mjs';
// diff：[底本, 课本]。cut：课本用省略号或直接删去的句子，[从, 到]
const { C, beats, L } = check(import.meta.url, 'Ling', {
  diff: [['苍皇东出', '仓皇东出']],
  cut: [['作《伶官传》', '伶官传']],
  outside: ['吾其还也', '庄宗既好俳优，又知音，能度曲，至今汾、晋之俗，往往能歌其声'],
});
test('说出来的话怎么判：同音字、一整句里带着答案，都认得；说错的认得出是哪一种错', () => { const b = beats.find((x) => /【溺】/.test(x.s || '')); assert.ok(C.gloss(['太沉迷了'], b).ok); assert.equal(C.gloss(['淹死在水里'], b).no, 0); assert.ok(!C.gloss(['不知道'], b).ok); const z = beats.find((x) => /【组】/.test(x.s || '')); assert.ok(C.gloss(['生子'], z).ok); });
test('默写十二处，四段都有', () => { const r = beats.filter((b) => b.t === 'recite'); assert.equal(r.length, 12); L.M.TEXT.forEach((p) => assert.ok(r.some((b) => C.bare(p.src).includes(C.bare(b.lines.join('')))), p.h)); });
test('八个动作：备注里说到的，原文里都有', () => { const t = L.M.TEXT.map((p) => C.plain(p.src)).join(''); for (const w of ['遣', '告', '请', '盛', '负', '纳', '系', '函']) assert.ok(t.includes(w), w); });
test('“其”的例句归得开：每一类至少一句', () => { L.M.QI.bins.forEach((_, j) => assert.ok(L.M.QI.items.some((x) => x[1] === j))); });
test('学生会说的说法：对的认得，反的不放过', () => { const at = (s) => beats.find((b) => (b.s || '').includes(s)); for (const [s, t, good] of [['【其】无忘', '副词，表示祈使语气', true], ['【兴】', '使国家兴盛', true], ['【兴】', '兴盛', false], ['【归】', '投降', false], ['【盛】', '用容器装东西', true], ['【溺】', '沉湎', true], ['【函】', '用匣子装', true], ['【至于】', '直到', true]]) assert.equal(!!C.gloss([t], at(s)).ok, good, `${s}：${t}`); });
