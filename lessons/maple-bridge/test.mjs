import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../../tools/model.mjs';
const P = load(import.meta.url, 'Poem'), near = (a, b, d, m) => assert.ok(Math.abs(a - b) <= d, `${m || ''} 算出 ${a.toFixed(2)}，应为 ${b}`);

test('诗的文字一个不错', () => { assert.equal(P.LINES.join('，'), '月落乌啼霜满天，江枫渔火对愁眠，姑苏城外寒山寺，夜半钟声到客船'); assert.equal(P.TITLE, '枫桥夜泊'); assert.equal(P.AUTHOR, '张继'); assert.ok(P.LINES.every((l) => l.length === 7)); });
test('每个词都在它说的那一句、那个位置，连起来正好是整首诗', () => {
  for (const w of P.WORDS) assert.equal(P.LINES[w.line].substr(w.at, w.w.length), w.w); assert.equal(P.WORDS.map((w) => w.w).join(''), P.LINES.join(''));
  assert.equal(P.WORDS.filter((w) => w.by === '听见').map((w) => w.w).join('，'), '乌啼，钟声，到客船'); assert.equal(new Set(P.WORDS.map((w) => w.thing)).size, P.WORDS.length);
});
test('换一换：全换掉以后“愁”字还在，全换回来就是原诗', () => {
  const all = Object.fromEntries(P.SWAPS.map((s) => [s.id, true])); assert.equal(P.verse(all).join('，'), '日高燕舞花满天，江枫游船对愁眠'); assert.equal(P.verse({}).join(''), P.LINES.slice(0, 2).join(''));
  for (const s of P.SWAPS) { assert.equal(P.LINES[s.line].substr(s.at, s.old.length), s.old); assert.equal(s.old.length, s.now.length); const v = P.verse({ [s.id]: true }).join(''); assert.ok(v.includes(s.now) && v.includes('愁') && v.length === 14); }
});

// 参考值：另用 Meeus 算法独立算出的 755 年农历九月初八苏州的月亮（真太阳时 23:52 落山，方位约 242°；亮面方向 18 时 93°、22 时 146°、23:40 160°）
test('月亮在半夜前后落山，落在西南偏西', () => { near(P.moonset(), 23 + 52 / 60, 0.1, '月落时刻'); near(P.moon(P.moonset()).az, 242, 2, '月落方位'); assert.ok(P.moon(22).alt > 15 && P.moon(24.2).alt < 0); });
test('快落山时亮的一面朝下偏右，不是端端正正朝右', () => { near(P.moon(18).tilt, 93, 6, '18 时'); near(P.moon(22).tilt, 146, 6, '22 时'); near(P.moon(23 + 40 / 60).tilt, 160, 6, '23:40'); });
test('月亮一路往下、往右走，不会倒回去', () => { for (let h = 21; h < 24; h += 0.1) { assert.ok(P.moon(h + 0.1).alt < P.moon(h).alt); assert.ok(P.moon(h + 0.1).az > P.moon(h).az); } });

test('钟声先经过近处，最后到船上，越远越轻', () => {
  const t = P.STOPS.map((s) => P.eta(s.id)); for (let i = 1; i < t.length; i++) assert.ok(t[i] > t[i - 1]); assert.equal(P.STOPS[P.STOPS.length - 1].id, 'boat'); near(P.front(P.eta('boat')), P.stop('boat'), 1e-9);
  assert.ok(P.loud(0) === 1 && P.loud(P.stop('boat')) > 0.1 && P.loud(P.stop('boat')) < 0.3); near(P.eta('boat', P.SOUND), 1.88, 0.02, '真实的声音只要'); assert.ok(P.SHOWN < P.SOUND);
});
test('钟槌松手后荡回来，在四分之一个来回时碰到钟', () => { assert.equal(P.swing(1, 0), 1); near(P.swing(1, P.HIT - 1e-6), 0, 1e-4); near(P.HIT, 0.635, 0.01); for (let t = 0; t < 8; t += 0.05) assert.ok(P.swing(1, t) >= -0.35); });
test('钟的音不成整数倍，最低的音散得最慢', () => { const p = P.PARTIALS; near(p.reduce((s, x) => s + x.g, 0), 1, 0.01, '响度总和'); assert.ok(p.every((x) => x.d <= p[0].d)); assert.ok(p.slice(2).filter((x) => Math.abs(x.r - Math.round(x.r)) > 0.01).length >= 5); });
test('慢读：二二三，每个字读一次，句子之间停得最久', () => {
  const seen = []; let last = -1; for (let t = 0; t < P.total; t += 0.01) { const r = P.read(t), k = r.line * 7 + r.i; if (k !== last) { seen.push(k); last = k; } } assert.deepEqual(seen, [...Array(28).keys()]);
  const gap = (a, b) => P.when(0, b) - P.when(0, a); near(gap(0, 1), P.PACE.char, 1e-9); near(gap(1, 2), P.PACE.char + P.PACE.gap, 1e-9); near(gap(3, 4), P.PACE.char + P.PACE.gap, 1e-9); near(gap(4, 5), P.PACE.char, 1e-9); assert.equal(P.GROUPS.join(''), '223');
  assert.ok(P.PACE.line > P.PACE.gap); assert.ok(P.total > 22 && P.total < 32); assert.ok(P.read(P.total + 1).over && !P.read(P.total - 0.1).over);
});
