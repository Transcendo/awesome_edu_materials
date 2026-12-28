import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../../tools/model.mjs';
const Moon = load(import.meta.url, 'Moon'), off = (E, t) => Math.abs(((E - t + 540) % 360) - 180), utc = (s) => Date.parse(s);

// 日食一定发生在新月，月食一定发生在满月。拿已经发生或已推算好的日月食时刻来对
test('真实日月食时刻，日月夹角应当是 0° 或 180°', () => {
  for (const [t, E] of [['2024-04-08T18:17Z', 0], ['2025-03-14T06:59Z', 180], ['2025-09-07T18:12Z', 180], ['2026-03-03T11:34Z', 180], ['2026-08-12T17:46Z', 0], ['2027-08-02T10:07Z', 0]]) assert.ok(off(Moon.elong(utc(t)), E) < 0.8, `${t} 算出 ${Moon.elong(utc(t)).toFixed(2)}°`);
});
test('平均两次新月相隔 29.53 天', () => { const a = utc('2026-01-01T00:00Z'), first = Moon.next(a, 0); let t = first; for (let i = 0; i < 124; i++) t = Moon.next(t + 20 * 86400000, 0); assert.ok(Math.abs((t - first) / 124 / 86400000 - Moon.SYNODIC) < 0.01); });
test('亮面比例：新月 0，弦月一半，满月全部', () => { assert.ok(Moon.lit(0) < 1e-9); assert.ok(Math.abs(Moon.lit(90) - 0.5) < 1e-9 && Math.abs(Moon.lit(270) - 0.5) < 1e-9); assert.equal(Moon.lit(180), 1); });
test('名称和农历日期对得上', () => { assert.equal(Moon.name(0), '新月'); assert.equal(Moon.name(40), '蛾眉月'); assert.equal(Moon.name(90), '上弦月'); assert.equal(Moon.name(180), '满月'); assert.equal(Moon.name(270), '下弦月'); assert.equal(Moon.name(320), '残月'); assert.equal(Moon.day(90), 8); assert.equal(Moon.day(180), 15); });
test('月地之间能排下约 30 个地球；地球本影在月球处约为月球的 2.6 到 2.7 倍宽', () => { const R = Moon.REAL; assert.ok(Math.abs(R.dist / (2 * R.earthR) - 30.17) < 0.01); assert.ok(Math.abs(Moon.umbra() / R.moonR - 2.65) < 0.06); });

// 北京的月出、月落时间，由审查时另写的一套站心算法（含折射和视差）算出
test('北京的月出月落，和独立算出的时间相差不到 12 分钟', () => {
  const h = (s) => +s.split(':')[0] + s.split(':')[1] / 60, near = (a, b) => assert.ok(Math.abs(a - h(b)) < 0.2, `算出 ${a.toFixed(2)}，应为 ${b}`), at = (d) => Moon.night(utc(d + 'T04:00Z'), 39.9, 116.4);
  near(at('2026-04-09').rise, '1:48'); near(at('2026-05-06').rise, '23:44'); near(at('2027-10-17').rise, '18:04'); near(at('2026-09-12').set, '18:47'); near(at('2026-09-12').dark.hour, '18:55');
});
test('天黑时：上弦月高挂，满月刚在东边升起，下弦月还没升起来', () => {
  let t = utc('2026-01-01T00:00Z'); for (let i = 0; i < 24; i++) { t = Moon.next(t + 10 * 86400000, 0); const q = Moon.night(Moon.next(t, 90)), f = Moon.night(Moon.next(t, 180)), l = Moon.night(Moon.next(t, 270)); assert.ok(q.dark.alt > 25, '上弦 ' + q.dark.alt); assert.ok(f.dark.az > 50 && f.dark.az < 130 && f.dark.alt < 25, '满月 ' + f.dark.alt); assert.ok(l.dark.alt < -5, '下弦 ' + l.dark.alt); }
});
