import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load } from '../../tools/model.mjs';
const M = load(import.meta.url, 'Pitch'), near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m || ''} 算出 ${a}，应为 ${b}`);
const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');

test('公认的音高关系：弦短到一半高一个八度（1200 音分），短到三分之二高一个纯五度（702 音分）', () => { for (const L of [60, 48, 36]) { near(M.cents(L, L / 2), 1200, 1e-6); near(M.cents(L, L * 2 / 3), 701.955, 0.001); near(M.cents(L, L * 3 / 4), 498.045, 0.001, '四分之三是纯四度'); } });
test('越短越快，每一步都是；次数乘弦长不变', () => { let last = 0; for (let L = 60; L >= M.MIN; L--) { const f = M.freq(L); assert.ok(f > last); near(f * L, M.F0 * M.OPEN, 1e-6); near(M.cm(f), L, 1e-9); last = f; } });
test('课里写出来的数：60、40、30、20 厘米是每秒 200、300、400、600 次', () => { near(M.freq(60), 200, 1e-9); near(M.freq(40), 300, 1e-9); near(M.freq(30), 400, 1e-9); near(M.freq(20), 600, 1e-9); });
test('第 5 页木块停在整厘米上，只有 40 和 20 厘米会显示 300 和 600 次', () => { for (let L = M.MIN; L <= 60; L++) { const f = Math.round(M.freq(L)); assert.equal(f === 300, L === 40); assert.equal(f === 600, L === 20); } });
test('放慢 200 倍以后，整根弦 1 秒来回 1 次；纸条上 4 道、8 道、6 道弯', () => { near(M.slow(60), 1, 1e-9); near(M.waves(60), 4, 1e-9); near(M.waves(30), 8, 1e-9); near(M.waves(40), 6, 1e-9); near(M.SPAN / M.SLOW, 0.02, 1e-12, '纸条是真实的 0.02 秒'); near(M.freq(30) * M.SPAN / M.SLOW, M.waves(30), 1e-9); });
test('弦的样子：两头不动，刚松手是三角形，后来变成一个弯，左右对称', () => {
  for (const t of [0, 0.3, 1, 3]) { near(M.move(0, t, 60), 0, 1e-9); near(M.move(1, t, 60), 0, 1e-9); near(M.move(0.2, t, 60), M.move(0.8, t, 60), 1e-9); }
  for (const u of [0.1, 0.25, 0.5, 0.7]) near(M.move(u, 0, 60), M.pulled(u), 0.03, `刚松手 u=${u}`);
  const mid = M.move(0.5, 4, 60); for (const u of [0.1, 0.25, 0.4]) near(M.move(u, 4, 60) / mid, Math.sin(Math.PI * u), 0.01, '第一驻波');
});
test('纸上数得出的弯，和模型说的次数一样多', () => { for (const [L, n] of [[60, 4], [30, 8], [40, 6]]) { let up = 0, last = M.move(0.5, 0, L); for (let t = 0.002; t < M.SPAN; t += 0.002) { const y = M.move(0.5, t, L); if (last > 0 && y <= 0) up++; last = y; } assert.equal(up, n, `弦长 ${L}`); } });
test('拨得轻重只改起伏大小，不改快慢：模型里次数和力度无关', () => { assert.equal(M.freq.length, 1); assert.equal(M.slow.length, 1); });
test('音名的位置：do re mi sol la 高 do，弦长 60、53.3、48、40、36、30', () => { [60, 160 / 3, 48, 40, 36, 30].forEach((cm, i) => near(M.NOTES[i].cm, cm, 1e-9)); const equal = [0, 200, 400, 700, 900, 1200]; M.NOTES.forEach((n, i) => near(M.cents(60, n.cm), equal[i], 16, `${n.name} 和钢琴的差别不超过 16 音分`)); });
test('《小星星》开头：do do sol sol la la sol，只用三个位置', () => { assert.deepEqual([...M.TUNE].map((i) => M.NOTES[i].name), ['do', 'do', 'sol', 'sol', 'la', 'la', 'sol']); assert.equal(new Set(M.TUNE).size, 3); });
test('换个东西：竹管短一半次数是 2 倍；木条短一半次数是 4 倍；都是越短越高', () => { near(M.pipe(10) / M.pipe(20), 2, 1e-9); near(M.pipe(20), 428.75, 0.01, '343 米每秒，20 厘米闭管'); near(M.bar(15) / M.bar(30), 4, 1e-9); });
test('family.json：字数和条数合规，挑战的数字和模型一致', () => {
  const f = JSON.parse(read('./family.json')); assert.ok([...f.gist].length <= 90); assert.equal(f.talk.length, 3); assert.equal(f.dare.length, 3); assert.ok(f.together.steps.length >= 3 && f.together.steps.length <= 4);
  for (const t of f.talk) for (const k of ['ask', 'hear', 'then']) assert.ok([...t[k]].length <= 60, t[k]); for (const d of f.dare) for (const k of ['do', 'answer']) assert.ok([...d[k]].length <= 60, d[k]); for (const s of f.together.steps) assert.ok([...s].length <= 40, s);
  assert.match(f.dare[1].answer, /24 厘米/); near(M.freq(24), 500, 1e-9); assert.match(f.dare[2].answer, /15 厘米.*800/); near(M.freq(15), 800, 1e-9);
});
test('第 4 页和学习单第三条用同一根整弦，都是 4 道弯；纸条从低处起笔，鼓起来的地方正好 4 个和 8 个', () => {
  const src = read('./lesson.js'); assert.match(src, /const P4 = M\.OPEN/); assert.match(src, /'p4', \{ len: P4/); assert.match(read('./sheet.mjs'), /'整根弦重拨'[^\n]*?, 60, 1\.1/); near(M.waves(M.OPEN), 4, 1e-9);
  for (const [L, n] of [[60, 4], [30, 8]]) { const y = Array.from({ length: 2001 }, (_, i) => -M.move(0.5, M.SPAN * i / 2000, L)); let tops = 0; for (let i = 1; i < 2000; i++) if (y[i] > y[i - 1] && y[i] >= y[i + 1] && y[i] > 0.2) tops++; assert.ok(y[0] < 0); assert.equal(tops, n, `弦长 ${L}`); }
});
