import test from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../../tools/wentest.mjs';
// diff：[底本, 课本]。cut：课本用省略号或直接删去的句子，[从, 到]
const { C, beats, L } = check(import.meta.url, 'Su', {
  diff: [['前后十馀辈', '前后十余辈'], ['百馀人', '百余人'], ['后月馀', '后月余'], ['七十馀人', '七十余人'], ['驰召毉', '驰召医'], ['弓弩于靬王', '弓弩於靬王'], ['女为人臣子', '汝为人臣子'], ['何以女为见', '何以汝为见'], ['单于信女', '单于信汝'], ['三岁馀', '三岁余'], ['时大夫人', '时太夫人'], ['十馀年', '十余年'], ['具自陈过', '具自陈道'], ['在荒泽中', '在某泽中']],
  cut: [['南越杀汉使者', '独匈奴未耳'], ['陵恶自赐武', '旦夕临数月'], ['于是李陵置酒贺武曰', '因与武决'], ['诏武奉一太守', '自有传']],
  outside: ['今足下还归，扬名于匈奴，功显于汉室，虽古竹帛所载，丹青所画，何以过子卿', '孟尝君客我', '渔人甚异之'],
});
test('说出来的话怎么判：同音字、口音、一整句里带着答案，都认得', () => { const b = beats.find((x) => /【赂】/.test(x.s || '')); assert.ok(C.gloss(['就是送财务的意思'], b).ok); assert.ok(C.gloss(['曾送'], b).ok); assert.equal(C.gloss(['行贿'], b).no, 0); assert.ok(!C.gloss(['不知道'], b).ok); });
test('一百多人、九个人、十九年：页面上的数字和原文一致', () => { const t = L.M.TEXT.map((p) => C.plain(p.src)).join(''); for (const w of ['百余人', '随武还者九人', '凡十九岁', '始元六年']) assert.ok(t.includes(w), w); assert.equal(100 - 81, 19); });
test('“亡”“使”的例句都归得开：每一类至少一句', () => { for (const g of [L.M.WANG, L.M.SHI]) g.bins.forEach((_, j) => assert.ok(g.items.some((x) => x[1] === j))); });
test('学生会说的说法：对的认得，反的不放过', () => { const at = (s) => beats.find((b) => (b.s || '').includes(s)); for (const [s, t, good] of [['【壮】', '单于认为他的气节豪壮', true], ['【壮】', '使他的气节壮大', false], ['【何以汝为见】', '何以见汝为', true], ['【何以汝为见】', '为什么见你', true], ['【何以汝为见】', '你为什么来见我', false], ['【斗】', '让两个君主互相争斗', true], ['【斗】', '使两主相斗', true], ['【斗】', '和两个君主相斗', false], ['【降】', '让他们都投降', true], ['【降】', '劝降', false], ['【乳】', '生了小羊', true], ['【实在】', '的确活着', true], ['【益】', '日益', true]]) assert.equal(!!C.gloss([t], at(s)).ok, good, `${s}：${t}`); });
