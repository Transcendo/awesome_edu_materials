import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load } from '../../tools/model.mjs';
const B = load(import.meta.url, 'Breeze'), near = (a, b, d, m = '') => assert.ok(Math.abs(a - b) <= d, `${m} 算出 ${a}，应为 ${b} ± ${d}`);

test('标准大气：850、700、500 百帕约在 1.46、3.01、5.57 千米', () => { near(B.standard(850), 1457, 2); near(B.standard(700), 3012, 2); near(B.standard(500), 5574, 2); });
test('1000 到 500 百帕：平均气温每高 1 度，厚度约多 20 米；平均零下 4 度左右时厚 5.46 千米', () => { near(B.thick(1000, 500, 1) - B.thick(1000, 500, 0), 20.3, 0.1); near(B.thick(1000, 500, -4), B.standard(500) - B.standard(1000), 15); });
test('近地面每升高 8 米多，气压约降 1 百帕', () => near(B.height(1012.25, 15), 8.3, 0.1));
test('压高公式来回换算对得上', () => { for (const t of [10, 26, 34]) for (const z of [0, 200, 900]) near(B.height(B.at(z, t), t), z, 1e-6); });
test('刚晒热、空气还没搬走：地面两边一样，越高岸上越高', () => { const s = B.state(32, 26, 0); assert.equal(s.low, 0); let last = 0; for (let z = 100; z <= 1000; z += 100) { const d = B.at(z, 32) - B.at(z, 26); assert.ok(d > last); last = d; } });
test('热的一边等压面拱起，凉的一边不动；热 5 度，905 百帕高出约 17 米', () => near(B.height(905, 31) - B.height(905, 26), 17, 0.6));
test('空气搬走以后：地面岸上低、海面高；高空仍然岸上高；两层的差一样大，方向相反', () => { for (const d of [2, 5, 8]) { const s = B.state(26 + d, 26, B.settle(26 + d, 26)); assert.ok(s.pl < s.ps && s.high > 0 && s.low < 0); near(s.high, -s.low, 1e-9); } near(B.state(32, 26, B.settle(32, 26)).low, -1.08, 0.03); });
test('不管搬多少，同一根柱子里总是下面气压大', () => { const m = B.settle(34, 22); assert.ok(B.at(900, 34, B.P0 - m) < B.P0 - m); });
test('岸上凉的时候全部反过来；一样热就没有风', () => { const s = B.state(22, 26, B.settle(22, 26)); assert.ok(s.low > 0 && s.high < 0); near(B.settle(26, 26), 0, 1e-12); });
test('一天：午后海风最强，约每秒 5 米；陆风弱一些；一天掉头两次', () => { let hi = -9, lo = 9, at = 0; for (let h = 0; h < 24; h += 0.05) { const v = B.windAt(h); if (v > hi) { hi = v; at = h; } lo = Math.min(lo, v); } near(hi, 4.9, 0.2); assert.ok(at > 14 && at < 17); assert.ok(lo < -2 && -lo < hi); const t = B.turns(); assert.equal(t.length, 2); assert.equal(t[0].to, 'land'); near(t[0].h, 8.9, 0.4); assert.equal(t[1].to, 'sea'); near(t[1].h, 21, 0.4); });
test('一天的气温首尾相接，最凉在清早，最热在午后 2 点', () => { near(B.landAt(14), B.HIGH, 1e-9); near(B.landAt(5.5), B.LOW, 1e-9); near(B.landAt(5.499), B.landAt(29.501), 0.01); });
test('箭头的方向：热的一边上升，高空从热到凉，近地面从凉到热', () => { assert.equal(B.loop(1).warm, 'up'); assert.equal(B.loop(1).low, 1); assert.equal(B.loop(1).high, -1); assert.equal(B.loop(-1).low, -1); });
test('学习单和家长页用到的数', () => {
  const f = JSON.parse(readFileSync(new URL('./family.json', import.meta.url), 'utf8')), gap = (a, b) => +(B.at(900, a) - B.at(900, b)).toFixed(1); assert.ok(gap(30, 23.5) >= 2 && gap(30, 24) < 2, `${gap(30, 23.5)} ${gap(30, 24)}`);
  assert.ok(f.gist.length <= 90, `${f.gist.length}`); assert.equal(f.talk.length, 3); assert.equal(f.dare.length, 3); f.together.steps.forEach((s) => assert.ok(s.length <= 40)); [...f.talk, ...f.dare].forEach((o) => ['ask', 'hear', 'then', 'do', 'answer'].forEach((k) => o[k] && assert.ok(o[k].length <= 60, o[k])));
});
