import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../../tools/model.mjs';
const T = load(import.meta.url, 'Tense'), J = (o) => { const r = T.judge(o); return [r.past.ok, r.perfect.ok, r.best]; };

test('钥匙还没找到、没有时间词：两句都说得通，看想说什么', () => { assert.deepEqual(J({ still: true }), [true, true, 'either']); assert.deepEqual(J({ still: true, focus: 'now' }), [true, true, 'perfect']); assert.deepEqual(J({ still: true, focus: 'then' }), [true, true, 'past']); });
test('钥匙找到了：have lost 说不通，lost 照样说得通', () => { for (const focus of ['', 'then', 'now']) assert.deepEqual(J({ still: false, focus }), [true, false, 'past']); assert.equal(T.judge({ still: false }).perfect.why, 'over'); });
test('过去时不等于“已经找到了”：听见 lost，两种现在都有可能；听见 have lost，只剩一种', () => { assert.deepEqual(Array.from(T.nows('past')), ['still', 'over']); assert.deepEqual(Array.from(T.nows('perfect')), ['still']); });
test('正着判断和倒着推，结果要一致', () => { for (const s of [true, false]) for (const f of ['past', 'perfect']) assert.equal(T.judge({ still: s })[f].ok, T.nows(f).includes(s ? 'still' : 'over')); });
test('有明确的过去时间，就算现在还没找到，也只能用过去时', () => { for (const when of ['yesterday', 'last week', 'an hour ago', 'at six', 'in 2020']) for (const still of [true, false]) for (const focus of ['', 'then', 'now']) { assert.deepEqual(J({ still, when, focus }), [true, false, 'past']); assert.equal(T.judge({ still, when }).perfect.why, 'time'); } });
test('没过完的时间不拦 have done：today、this week、just', () => { for (const when of ['today', 'this week', 'just']) { assert.equal(T.finished(when), false); assert.equal(T.judge({ still: true, when }).perfect.ok, true); } });
test('多久以前丢的不影响判断', () => { assert.ok(T.AGO.every((a, i) => !i || a.h > T.AGO[i - 1].h)); assert.equal(T.AGO[4].h, 7 * 24); });
// 下面几句和剑桥、英国文化教育协会语法页上讲的规则对得上
test('句子拼得对', () => { assert.equal(T.say('past'), 'I lost my key.'); assert.equal(T.say('perfect'), 'I have lost my key.'); assert.equal(T.say('past', 'yesterday'), 'I lost my key yesterday.'); assert.equal(T.say('perfect', '', 'Somebody', ['broke', 'broken'], 'the window'), 'Somebody has broken the window.'); assert.equal(T.say('perfect', '', 'They', ['went', 'gone'], 'home'), 'They have gone home.'); });
test('没回到家都是 has gone to，回到家才是 has been to', () => { for (const [u, p, f] of [[0, 'going', 'gone'], [0.5, 'there', 'gone'], [0.8, 'coming', 'gone'], [0.99, 'coming', 'gone'], [1, 'home', 'been']]) { assert.equal(T.trip(u).place, p); assert.equal(T.trip(u).form, f); } });
test('第 6 页：3 种时间词配 2 种动词，6 句里有 4 句说得通', () => { let n = 0; for (const when of ['', 'yesterday', 'last week']) for (const f of ['past', 'perfect']) n += T.judge({ still: true, when })[f].ok ? 1 : 0; assert.equal(n, 4); });
