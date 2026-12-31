import test from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../../tools/wentest.mjs';
// diff：[底本, 课本]。cut：课本用省略号或直接删去的句子，[从, 到]
const { C, beats, L } = check(import.meta.url, 'Qu', {
  diff: [['博闻彊志', '博闻强志'], ['草槁', '草稿'], ['其志絜其行', '其志洁其行'], ['其志絜故', '其志洁故'], ['商于之地', '商於之地'], ['屈丐', '屈匄'], ['唐眛', '唐眜'], ['欲反复之', '欲反覆之'], ['皓皓', '晧晧'], ['自沈渊', '自沉渊']],
  cut: [['易曰井泄不食', '岂足福哉'], ['其辞曰陶陶孟夏兮', '以为类兮']],
  outside: ['井泄不食，为我心恻，可以汲。王明，并受其福。王之不明，岂足福哉'],
});
test('说出来的话怎么判：同音字、一整句里带着答案，都认得；说错的认得出是哪一种错', () => { const b = beats.find((x) => /【详】/.test(x.s || '')); assert.ok(C.gloss(['就是假装的意思'], b).ok); assert.ok(C.gloss(['加装'], b).ok); assert.equal(C.gloss(['详细'], b).no, 0); assert.ok(!C.gloss(['不知道'], b).ok); });
test('六百里、六里、八万、三闾大夫：页面上说到的，原文里都有', () => { const t = L.M.TEXT.map((p) => C.plain(p.src)).join(''); for (const w of ['商於之地六百里', '仪与王约六里', '斩首八万', '一篇之中三致志焉', '新沐者必弹冠']) assert.ok(t.includes(w), w); });
test('背诵的只有第三自然段，默写的十三处都出自这一段', () => { const both = L.scenes.find((s) => s.passage); assert.equal(both.by.length, 1); const t = C.bare(both.by[0].src); const r = beats.filter((b) => b.t === 'recite'); assert.equal(r.length, 13); r.forEach((b) => assert.ok(t.includes(C.bare(b.lines.join(''))), b.lines[0])); });
test('“见”的例句归得开：每一类至少一句', () => { L.M.JIAN.bins.forEach((_, j) => assert.ok(L.M.JIAN.items.some((x) => x[1] === j))); });
test('学生会说的说法：对的认得，反的不放过', () => { const at = (s) => beats.find((b) => (b.s || '').includes(s)); for (const [s, t, good] of [['【欺】', '被张仪欺骗', true], ['【欺】', '受到了张仪的欺骗', true], ['【欺】', '被骗', true], ['【欺】', '受到欺骗', true], ['【欺】', '欺骗张仪', false], ['【获】', '被辱', true], ['【获】', '得到', false], ['【短】', '诽谤', true], ['【短】', '说屈原的坏话', true]]) assert.equal(!!C.gloss([t], at(s)).ok, good, `${s}：${t}`); });
