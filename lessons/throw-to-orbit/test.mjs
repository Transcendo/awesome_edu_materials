import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../../tools/model.mjs';
const O = load(import.meta.url, 'Orbit'), near = (a, b, d, m = '') => assert.ok(Math.abs(a - b) <= d, `${m} 算出 ${a}，应为 ${b} ± ${d}`), R = O.R;

test('第一宇宙速度 7.9，第二宇宙速度 11.2，贴地一圈约 84 分钟', () => { near(O.vc(), 7.91, 0.005); near(O.ve(), 11.186, 0.005); near(O.period() / 60, 84.4, 0.2); });
test('第一秒：苹果往下掉 4.9 米；水平走 7.9 千米，地面也低下去 4.9 米', () => { near(O.fall(), 4.91, 0.01); near(O.bend(7.91), 4.91, 0.01); near(O.level(), O.vc(), 0.002); assert.ok(O.bend(5) < 2 && O.bend(11) > 9); });
test('空间站：400 千米高，重力还有地面的 89%，约 92 分钟一圈，每秒约 7.7 千米', () => { const r = R + O.STATION; near(O.g(r) / O.g(), 0.885, 0.005); near(O.period(r) / 60, 92.4, 0.3); near(O.vc(r), 7.67, 0.01); });
test('同步卫星：约 6.6 个地球半径，一圈一天', () => { near(O.SYNC / R, 6.62, 0.01); near(O.period(O.SYNC) / 3600, 23.93, 0.02); });
test('月地检验：60 倍远，引力 1/3600，第一秒只掉约 1.4 毫米，一圈约 27.3 天', () => { const r = 60 * R; near(O.g(r) * 3600 / O.g(), 1, 1e-9); near(O.fall(r) * 1000, 1.36, 0.01); near(O.period(r) / 86400, 27.3, 0.3); near(O.period(384400) / 86400, 27.4, 0.15); });
test('不到 7.9 会落地，越快落得越远；7.9 不再落地；到 11.2 不再回来', () => {
  let last = 0; for (let v = 0.5; v < 7.85; v += 0.1) { const a = O.land(v); assert.ok(a !== null && a > last, `每秒 ${v.toFixed(1)} 千米应当落得更远`); last = a; }
  assert.equal(O.land(7.9), null); assert.equal(O.kind(7.8), 'land'); assert.equal(O.kind(7.9), 'round'); assert.equal(O.kind(8), 'oval'); assert.equal(O.kind(11.1), 'oval'); assert.equal(O.kind(11.2), 'gone'); assert.equal(O.path(11.2).T, Infinity);
});
test('更快的椭圆：每秒 9 千米时最高到 5320 千米，2.37 小时一圈', () => { const q = O.path(9); near(q.other - R, 5320, 15); near(q.T / 3600, 2.37, 0.01); near(q.r(Math.PI), q.other, 1e-6); near(q.time(2 * Math.PI), q.T, 1e-6); near(q.time(Math.PI), q.T / 2, 1e-6); });
test('一步步算和公式对得上，能量守恒', () => {
  for (const v of [5, 7.905, 9, 10.5, 12]) { const q = O.path(v), dt = 5; let s = { x: 0, y: R, vx: v, vy: 0 }, e0 = O.energy(s), t = 0; for (let i = 0; i < 900 && Math.hypot(s.x, s.y) > 0.5 * R; i++) { s = O.step(s, dt); t += dt; }
    assert.ok(Math.abs(O.energy(s) / e0 - 1) < 1e-6, `${v} 能量变了`); let th = Math.atan2(s.x, s.y); if (th < 0) th += 2 * Math.PI; near(Math.hypot(s.x, s.y), q.r(th), 0.5, `v=${v} 半径`); near(q.time(th), t, 0.5, `v=${v} 时间`); }
});
test('从 7.9 出发转 10 圈，还在同一个高度', () => { let s = { x: 0, y: R, vx: O.vc(), vy: 0 }; const n = Math.round(O.period() * 10 / 10); for (let i = 0; i < n; i++) { s = O.step(s, 10); assert.ok(Math.abs(Math.hypot(s.x, s.y) - R) < 0.01); } });
test('关掉引力就走直线，速度不变', () => { let s = { x: 0, y: R, vx: O.vc(), vy: 0 }; for (let i = 0; i < 200; i++) s = O.step(s, 10, 0); near(s.y, R, 1e-9); near(s.x, O.vc() * 2000, 1e-6); near(s.vy, 0, 1e-12); });
test('用手扔：平地上从 4.9 米高落下正好 1 秒', () => { const a = O.toss(5, O.fall(), () => 0), b = O.toss(9, O.fall(), () => 0); near(a.t, 1, 0.01); near(b.t, 1, 0.01); assert.ok(b.x > a.x); });
test('电梯：托住时秤上是体重，松开时秤上是零', () => { assert.equal(O.lift(1).a, 0); near(O.lift(0).a, 9.82, 0.01); assert.equal(O.lift(0).scale, 0); });
