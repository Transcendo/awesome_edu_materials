import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../../tools/model.mjs';
const C = load(import.meta.url, 'Circuit'), near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} 应为 ${b}`), is = (l, s) => assert.equal(C.state(l), s, JSON.stringify(l));

test('什么都不接、只接一根线：断路，不管碰哪儿', () => { is([], 'open'); for (const a of ['P', 'N']) for (const b of ['T', 'S']) is([[a, b]], 'open'); is([['P', null]], 'open'); });
test('两根线分别碰两个接点：通路。正反都亮', () => { is([['P', 'T'], ['N', 'S']], 'lit'); is([['P', 'S'], ['N', 'T']], 'lit'); near(C.amps([['P', 'T'], ['N', 'S']]), 0.3); near(C.amps([['P', 'S'], ['N', 'T']]), -0.3); near(C.bright([['P', 'S'], ['N', 'T']]), 1); });
test('两根线碰同一个接点：电池两头直接连上，短路，不亮', () => { is([['P', 'T'], ['N', 'T']], 'short'); is([['P', 'S'], ['N', 'S']], 'short'); is([['P', 'N']], 'short'); assert.equal(C.bright([['P', 'T'], ['N', 'T']]), 0); });
test('两根线都接在电池同一头：断路', () => { is([['P', 'T'], ['P', 'S']], 'open'); is([['N', 'T'], ['N', 'S']], 'open'); });
test('灯亮着，再把两根线在半路碰到一起：短路，灯灭', () => is([['P', 'T'], ['N', 'S'], ['T', 'S']], 'short'));
test('把四个线头所有的接法都试一遍：亮，当且仅当两极分别连到两个接点', () => {
  const at = [null, 'P', 'N', 'T', 'S']; let lit = 0, short = 0;
  for (const a of at) for (const b of at) for (const c of at) for (const d of at) {
    const l = [[a, b], [c, d]], w = (x, y) => l.some((k) => (k[0] === x && k[1] === y) || (k[0] === y && k[1] === x)), s = C.state(l);
    const want = (w('P', 'T') && w('N', 'S')) || (w('P', 'S') && w('N', 'T'));
    assert.equal(s === 'lit', want, JSON.stringify(l)); if (s === 'lit') lit++; if (s === 'short') short++;
  }
  assert.equal(lit, 16); assert.ok(short > 0);
});
test('第 3 页的提示：625 种接法，每一句都和线头真正接的地方对得上', () => {
  const at = [null, 'P', 'N', 'T', 'S'], seen = {};
  for (const a of at) for (const b of at) for (const c of at) for (const d of at) {
    const r = [a, b], w = [c, d], [k, t] = C.tell(r, w), m = JSON.stringify([r, w]), all = [a, b, c, d]; seen[k] = (seen[k] || 0) + 1;
    // 不用模型里的算法，另外数一遍：每根线碰着电池哪一极、碰没碰着灯泡
    const info = [r, w].map((x) => ({ P: x.includes('P'), N: x.includes('N'), lamp: x.includes('T') || x.includes('S') })), join = info.filter((x) => (x.P || x.N) && x.lamp);
    assert.equal(k === 'lit', C.state([r, w]) === 'lit', m); assert.equal(k === 'short', C.state([r, w]) === 'short', m); assert.equal(t.includes('发烫'), k === 'short', m);
    if (t.includes('同一头')) { assert.equal(join.length, 2, m); assert.ok(join.every((x) => x.P) || join.every((x) => x.N), m); assert.ok(!(all.includes('P') && all.includes('N')), m); }
    if (t.includes('只有一根线')) assert.equal(join.length, 1, m);
    if (t.includes('还没有线连着')) assert.equal(join.length, 0, m);
    if (t.includes('线头还空着')) { assert.ok(all.includes(null), m); assert.equal(join.length, 0, m); }
    assert.ok(t.length <= 32, t);
  }
  assert.equal(Object.values(seen).reduce((x, y) => x + y), 625); assert.deepEqual(Object.keys(seen).sort(), ['free', 'lit', 'none', 'one', 'same', 'short']);
});
test('审查里说错话的两种接法', () => { assert.equal(C.tell(['P', 'T'], [null, 'S'])[0], 'one'); assert.equal(C.tell(['P', 'T'], ['T', 'S'])[0], 'one'); });
test('“两根线都碰底下的点”：线哪头朝哪边都认，两根得分在两极', () => {
  for (const r of [['P', 'T'], ['T', 'P']]) for (const b of [['N', 'T'], ['T', 'N']]) { assert.ok(C.bothOn('T', r, b)); assert.ok(C.bothOn('T', b, r)); is([r, b], 'short'); }
  assert.ok(!C.bothOn('T', ['P', 'T'], ['P', 'T'])); assert.ok(!C.bothOn('T', ['P', 'T'], ['N', 'S'])); assert.ok(!C.bothOn('T', ['P', 'T'], [null, 'T'])); assert.ok(!C.bothOn('T', ['P', 'T'], ['S', 'T']));
});
test('开关放在圈上哪一段都管用', () => { for (const on of [0, 1]) { is([['P', 'A'], ...(on ? [['A', 'B']] : []), ['B', 'T'], ['S', 'N']], on ? 'lit' : 'open'); is([['P', 'T'], ['S', 'A'], ...(on ? [['A', 'B']] : []), ['B', 'N']], on ? 'lit' : 'open'); } });
test('口子里放东西：金属和铅笔芯能接上，橡皮、木片、塑料不能', () => {
  const put = (k) => [['P', 'A'], ...C.bridge(k, 'A', 'B'), ['B', 'T'], ['S', 'N']];
  for (const k of ['key', 'clip', 'lead']) is(put(k), 'lit'); for (const k of ['eraser', 'stick', 'ruler']) is(put(k), 'open'); is(put(null), 'open');
  near(C.amps(put('lead')), 1.5 / 9); near(C.bright(put('key')), 1); assert.ok(C.bright(put('lead')) < 0.5 && C.bright(put('lead')) > 0.1);
});
test('只用一根线也能亮：灯泡底下的点直接顶着电池一头', () => is([['P', 'T', 0], ['N', 'S']], 'lit'));
