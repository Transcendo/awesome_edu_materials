import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load } from '../../tools/model.mjs';
const F = load(import.meta.url, 'Float'), near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m || ''} 算出 ${a}，应为 ${b}`);
const run = (o, sec, level = 28, rho) => { for (let t = 0; t < sec; t += 1 / 60) F.step(o, 1 / 60, level, rho); return o; };
const put = (shape, weight, y = 0, more = {}) => ({ shape, weight, y, v: 0, flood: 0, solid: F.STEEL, ...more });

test('浮力等于推开的水的重：1 升水重 9.8 牛', () => { near(F.push(1000), 9.8, 1e-9); near(F.push(1000, 1030), 10.094, 1e-9); });
test('切条相加的体积，和公式算出的梯形一致', () => { const o = F.hull(1); near(F.volume(o, o.h), (o.a + o.b) / 2 * o.h * F.DEEP, 1e-6); near(F.volume(o, 99), F.volume(o, o.h), 1e-9, '全没进水里以后再深也不变'); });
test('怎么拉，铁都不多不少', () => { for (let s = 0; s <= 1.0001; s += 0.05) for (const open of [0, 0.5, 1]) { if (s < 0.3 && open) continue; const o = F.hull(s, open); near(F.used(o.a, o.b, o.h, o.t, open) * F.DEEP * F.RHO.steel * F.g * 1e-6, F.IRON, 1e-3, `s=${s}`); } });
test('同一块铁：实心的沉底，拉成船壳就浮起来', () => {
  assert.equal(F.draught(F.hull(0), F.IRON), null); const lump = run(put(F.hull(0), F.IRON, 20), 12); near(lump.y, 0, 1e-6); near(F.force(lump, 28), F.IRON / 7.9, 0.01, '铁块受到的浮力是自身重的 1/7.9');
  const boat = F.hull(1), d = F.draught(boat, F.IRON); assert.ok(d > 0 && d < boat.h); const b = run(put(boat, F.IRON), 20); near(28 - b.y, d, 0.02, '动起来以后停在算出的吃水'); near(F.force(b, 28), F.IRON, 0.05);
});
test('正好拉到推开的水和铁一样重，就离开水底', () => { const a = F.hull(F.needS - 0.02), b = F.hull(F.needS + 0.02); near(run(put(a, F.IRON), 20).y, 0, 1e-9); assert.ok(run(put(b, F.IRON), 20).y > 10); });
test('装货：每箱 5 牛，浮着时浮力正好多 5 牛；装到第四箱，水漫过船边，船沉下去', () => {
  const boat = F.hull(1, 1); let last = -1;
  for (let n = 0; n <= 3; n++) { const w = F.IRON + n * F.CRATE, o = run(put(boat, w, 20), 25); assert.equal(o.flood, 0, `${n} 箱时没进水`); near(F.force(o, 28), w, 0.05); assert.ok(28 - o.y > last); last = 28 - o.y; }
  const o = run(put(boat, F.IRON + 4 * F.CRATE, 28 - last, { solid: F.STEEL + 4 * F.CRATE_V }), 25); assert.equal(o.flood, 1); near(o.y, 0, 1e-9); assert.ok(F.force(o, 28) < o.weight);
});
test('大船从江里开进海里：浮力不变，推开的水变少，船升高三十厘米左右', () => { const r = F.ship(0), s = F.ship(35); near(r.lift, F.SHIP.ton * 1000 * F.g, 1); near(s.lift, r.lift, 1); assert.ok(s.m3 < r.m3 && s.draught < r.draught); near(r.draught, 12.5, 1e-9); near(r.draught - s.draught, 0.324, 0.01); near(s.rho, 1026.6, 1, '标准海水约 1.02 到 1.03'); });
test('冰浮在淡水上，九成在水下（冰的密度 0.917）', () => { const ice = F.box(10, 10); near(F.draught(ice, 917 * F.g * 1000 * 1.2e-6) / 10, 0.917, 0.001); });

// 画面里的船也要往上走。这里不看数字，直接照 lesson.js 画船的式子，算出水线落在吃水尺的几米处
test('照着画面读吃水尺：江水 12.50 米，加到 18 克 12.33 米，海水 12.18 米', () => {
  const src = readFileSync(new URL('./lesson.js', import.meta.url), 'utf8'), pick = (re, what) => { const m = src.match(re); assert.ok(m, `lesson.js 里找不到${what}`); return m[1]; };
  const NEAR = +pick(/ NEAR = ([\d.]+)/, '近景的比例'), HULL = +pick(/ HULL = ([\d.]+)/, '近景的基准高度'), line = +pick(/wl=([\d.]+)\/uNear/, '镜头前的水线') / 1.6;
  const at = new Function('F', 'W', 'v', 'NEAR', 'HULL', 'return ' + pick(/uHy: (.+?) \+ bob, uWl/, '船的高度')), tex = new Function('q', 'uHy', 'return ' + pick(/vec4 hull\(vec2 q\)\{.*?,\((.+?)-uHR\.y\)/, '船的取样')), flat = pick(/fillText\(i, X\(0\.02\), y\)/.test(src) ? /const y = Y\((.+?) \* NEAR\); c\.fillText\(i/ : /$^/, '简版的刻度');
  near(HULL, line, 0.002, '12.5 米那条线正对镜头前的水线');
  for (const S of [0, 18, 35]) { const real = F.ship(S).draught, uHy = at(F, { salt: S }, { near: 1 }, NEAR, HULL); near(12.5 + tex({ y: HULL }, uHy) / NEAR, real, 0.005, `盐 ${S} 克，水线在尺上的位置`); near(new Function('F', 'W', 'i', 'return ' + flat)(F, { salt: S }, real), 0, 1e-9, `简版，盐 ${S} 克`); }
});
