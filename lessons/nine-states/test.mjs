import test from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../../tools/wentest.mjs';
// diff：[底本, 课本]。cut：课本用省略号或直接删去的句子，[从, 到]
const { C, beats, L } = check(import.meta.url, 'Qin', {
  diff: [['宁越徐尚', '甯越徐尚'], ['开关而延敌', '开关延敌'], ['有馀力', '有余力'], ['之馀烈', '之余烈'], ['七百馀里', '七百余里'], ['馀威', '余威'], ['猗顿之富也', '猗顿之富'], ['云集回响', '云集响应'], ['锄耰棘矜', '锄櫌棘矜'], ['非及向时', '非及乡时'], ['然而秦以区区', '然秦以区区'], ['百有馀年', '百有余年']],
  outside: ['因人之力而敝之，不仁', '又因厚币用事者臣靳尚', '君子为国，观之上古，验之当世，参以人事，察盛衰之理，审权势之宜'],
});
test('说出来的话怎么判：同音字、一整句里带着答案，都认得；说错的认得出是哪一种错', () => { const b = beats.find((x) => /【履】/.test(x.s || '')); assert.ok(C.gloss(['应该是登上的意思'], b).ok); assert.equal(C.gloss(['鞋子'], b).no, 0); assert.ok(!C.gloss(['不知道'], b).ok); const y = beats.find((x) => /【牖】/.test(x.s || '')); assert.ok(C.gloss(['窗护'], y).ok); });
test('默写十六处，五段都有', () => { const r = beats.filter((b) => b.t === 'recite'); assert.equal(r.length, 16); L.M.TEXT.forEach((p) => assert.ok(r.some((b) => C.bare(p.src).includes(C.bare(b.lines.join('')))), p.h)); });
test('九国的名字、九个动词：页面上说到的，原文里都有', () => { const t = L.M.TEXT.map((p) => C.plain(p.src)).join(''); assert.ok(t.includes('韩、魏、燕、楚、齐、赵、宋、卫、中山')); for (const w of ['奋', '振', '御', '吞', '亡', '履', '制', '执', '鞭笞']) assert.ok(C.plain(L.M.TEXT[2].src).slice(0, 48).includes(w), w); });
test('“因”的例句归得开：每一类至少一句', () => { L.M.YIN.bins.forEach((_, j) => assert.ok(L.M.YIN.items.some((x) => x[1] === j))); });
test('学生会说的说法：对的认得，反的不放过', () => { const at = (s) => beats.find((b) => (b.s || '').includes(s)); for (const [s, t, good] of [['【斗】', '使诸侯互相争斗', true], ['【斗】', '让诸侯自相残杀地争斗', true], ['【斗】', '和诸侯作战', false], ['【愚】', '让百姓变得愚昧', true], ['【愚】', '使人民愚蠢', true], ['【愚】', '愚蠢的', false], ['【朝】', '使六国诸侯都来朝见', true], ['【朝】', '使诸侯朝拜', true], ['【景】', '如影随形', true], ['【殊俗】', '不同的风俗', true], ['【殊俗】', '特别的习惯', false], ['【窥】', '觊觎', true], ['【弱】', '使秦国衰弱', true]]) assert.equal(!!C.gloss([t], at(s)).ok, good, `${s}：${t}`); });
