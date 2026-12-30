import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load } from '../../tools/model.mjs';
const F = load(import.meta.url, 'Feast'), src = readFileSync(new URL('./lesson.js', import.meta.url), 'utf8').split('/* ==== 画面')[0];
const bare = (s) => s.replace(/<[^>]+>/g, '').replace(/[，。、；：？！…“”‘’（）\s]/g, '');

// 底本：维基文库《史记（维基文库点校本）》卷七、卷一百零七、卷一百一十三，《汉书（维基文库点校本）》卷五十二，《资治通鉴》卷九。原样抄录繁体，不改字
const BASE = {
  seat: '項王、項伯東嚮坐。亞父南嚮坐。亞父者，范增也。沛公北嚮坐，張良西向侍。',
  jue: '范增數目項王，舉所佩玉玦以示之者三，項王默然不應。',
  chen: '臣與將軍戮力而攻秦，將軍戰河北，臣戰河南，',
  cao: '此沛公左司馬曹無傷言之；不然，籍何以至此。',
  kind: '君王為人不忍',
  dance: '項莊拔劍起舞，項伯亦拔劍起舞，常以身翼蔽沛公，莊不得擊。',
  fan: '噲遂入，披帷西向立，瞋目視項王，頭髪上指，目眥盡裂。項王按劍而跽曰：「客何為者？」',
  tian: '嘗召客飲，坐其兄蓋侯南鄉，自坐東鄉，以為漢相尊，不可以兄故私橈。',
  han: '召客飲，坐其兄蓋侯北鄉，自坐東鄉，以為漢相尊，不可以兄故私橈。',
  yue: '使者皆東鄉，太后南鄉，王北鄉，相嘉、大臣皆西鄉，侍坐飲。',
  tong: '遂入，披帷立，瞋目視項羽，頭髮上指，目眥盡裂。',
};
const T2S = { 項: '项', 東: '东', 嚮: '向', 亞: '亚', 張: '张', 數: '数', 舉: '举', 應: '应', 莊: '庄', 劍: '剑', 擊: '击', 噲: '哙', 視: '视', 頭: '头', 髪: '发', 髮: '发', 盡: '尽', 眥: '眦', 為: '为', 嘗: '尝', 飲: '饮', 蓋: '盖', 鄉: '乡', 漢: '汉', 橈: '桡', 與: '与', 將: '将', 軍: '军', 戰: '战', 馬: '马', 無: '无', 傷: '伤' };
const simp = (s) => [...s].map((c) => T2S[c] || c).join('').replace(/[「」]/g, '');

test('原文逐字核对：模型里的十一段引文，换成简体后和底本一字不差', () => { assert.deepEqual(Object.keys(F.TEXT).sort(), Object.keys(BASE).sort()); for (const k in BASE) assert.equal(bare(F.TEXT[k]), bare(simp(BASE[k])), k); });
test('讲台上拼出来的原文，都是引文里连着的字', () => {
  const shown = [...src.matchAll(/yuan\(ui, \[([\s\S]*?)\], /g)].map((m) => bare([...m[1].matchAll(/h: '([^']*)'/g)].map((x) => x[1]).join('')));
  assert.equal(shown.length, 5); const [seat, tian, jue, dance, fan] = shown;
  assert.equal(seat, bare(F.TEXT.seat)); assert.equal(jue, bare(F.TEXT.jue)); assert.equal(dance, bare(F.TEXT.dance));
  assert.equal(tian, '田蚡' + bare(F.TEXT.tian).replace('不可以兄故私桡', ''));
  assert.equal(fan.replace('向立', '西向立'), '披帷西向立瞋目视项王' + '项王按剑而跽');                       // 中间省去“头发上指，目眦尽裂”
  assert.ok(bare(src).includes(bare(F.TEXT.yue)));
  for (const w of ['东向坐', '默然不应', '为人不忍', '臣与将军戮力而攻秦', '此沛公左司马曹无伤言之']) { assert.ok(src.includes(`['${w}'`)); assert.ok(Object.values(F.TEXT).some((t) => bare(t).includes(w)), w); }
});
test('“X向坐”是脸朝 X：东向坐在西边，南向坐在北边', () => { assert.equal(F.sideOf('东'), '西'); assert.equal(F.sideOf('南'), '北'); assert.equal(F.sideOf('北'), '南'); assert.equal(F.sideOf('西'), '东'); for (const s in F.SEAT) { const v = F.VEC[F.faceAt(s)], p = F.SEAT[s]; assert.ok(p.x * v[0] + p.y * v[1] < -1, `${s} 应该脸朝席子当中`); } });
test('每个人的朝向和原文一致', () => { const t = F.TEXT.seat; for (const [k, name] of [['xw', '项王'], ['fz', '亚父'], ['lb', '沛公'], ['zl', '张良']]) assert.match(t, new RegExp(`${name}[^，。]*${F.FACE[k]}向`)); assert.equal(F.FACE.xb, F.FACE.xw); });
test('照原文坐才算对；把“东向坐”放到东边不算', () => { assert.ok(F.all(F.HOME)); assert.ok(F.all({ ...F.HOME, xw: 'w2', xb: 'w1' })); assert.ok(!F.right('xw', 'e')); assert.ok(!F.all({ ...F.HOME, xw: 'e', zl: 'w1' })); assert.ok(!F.all({ ...F.HOME, zl: null })); });
test('樊哙要和东向坐的项王脸对脸，只能西向；别的朝向谁也不正对', () => { assert.deepEqual([...F.facing(F.FAN, '西')], ['xw']); for (const d of ['东', '南', '北']) assert.equal(F.facing(F.FAN, d).length, 0); assert.equal(F.faceAt(F.HOME.xw), F.opposite('西')); });
test('学习单第 2 题：项王改成北向坐，他就在南席；西向立正对的是东向坐的那个人，不是他', () => { assert.equal(F.sideOf('北'), '南'); const d = { x: F.SEAT.s.x - F.FAN.x, y: F.SEAT.s.y - F.FAN.y }, v = F.VEC['西']; assert.ok((d.x * v[0] + d.y * v[1]) / Math.hypot(d.x, d.y) < 0.75); });
test('王文锦的室内次序：东、南、北、西，张良末位；余英时没有完整次序，课里不替他排', () => { assert.deepEqual([...F.ORDER], ['东', '南', '北', '西']); assert.deepEqual(['xw', 'fz', 'lb', 'zl'].map((k) => F.rank(k)), [1, 2, 3, 4]); assert.ok(src.includes("W.by === 'wang' ?")); });
test('另两桌：田蚡自己东向，哥哥《史记》作南向、《汉书》作北向；南越那桌使者东向，王北向', () => { assert.match(F.TEXT.tian, /兄盖侯南乡，自坐东乡/); assert.match(F.TEXT.yue, /使者皆东乡，太后南乡，王北乡/); assert.match(F.TEXT.han, /兄盖侯北乡，自坐东乡/); });
test('《通鉴》写樊哙没有“西向”，座次也没有', () => { assert.ok(!F.TEXT.tong.includes('西向')); assert.ok(F.TEXT.fan.includes('披帷西向立')); });
test('翼蔽：站在剑和人中间才挡得住，站在旁边、沛公身后都不行', () => { const m = F.SEAT.s, z = F.dancer(0); assert.ok(F.shields(z, F.step({ x: m.x, y: -0.4 }, z), m)); for (const q of [{ x: 1.2, y: 0.5 }, { x: 0.8, y: -1.9 }]) { const p = F.step(q, z); assert.ok(p && Math.hypot(p.x - q.x, p.y - q.y) < 0.01); assert.ok(!F.shields(z, p, m)); } });
test('拖到席案上、沛公身上不会自动站对：一律过不去', () => { const z = F.dancer(0); for (const q of [[-0.12, -0.85], [-0.12, -1.5], [-0.12, -1.0], [-0.95, 0], [1.5, -0.72], [-0.12, 1.5], [0.83, -0.7]]) assert.equal(F.step({ x: q[0], y: q[1] }, z), null, q.join()); });
test('舞剑的两个人不踩席案、不碰在一起；任何时候都有地方挡得住', () => {
  const solid = Object.keys(F.SEAT).filter((k) => k !== 'w2').map((k) => { const s = F.SEAT[k], v = F.VEC[F.faceAt(k)], p = [s.x - v[0] * 0.5, s.y - v[1] * 0.5], q = [s.x + v[0] * 0.84, s.y + v[1] * 0.84], w = v[0] ? [0, 0.4] : [0.4, 0]; return [Math.min(p[0], q[0]) - w[0], Math.max(p[0], q[0]) + w[0], Math.min(p[1], q[1]) - w[1], Math.max(p[1], q[1]) + w[1]]; }), hit = (o) => solid.some(([a, b, c, d]) => o.x > a && o.x < b && o.y > c && o.y < d);
  for (let t = 0; t < 60; t += 0.25) { const z = F.dancer(t); assert.ok(!hit(z)); let ok = false; for (let x = -2; x <= 2; x += 0.1) for (let y = -2; y <= 2; y += 0.1) { const p = F.step({ x, y }, z); if (!p) continue; assert.ok(!hit(p), `${p.x},${p.y}`); assert.ok(Math.hypot(p.x - z.x, p.y - z.y) > 0.5, `${t} ${p.x},${p.y}`); assert.ok(Math.hypot(p.x - x, p.y - y) < 0.95); ok = ok || F.shields(z, p, F.SEAT.s); } assert.ok(ok); }
});
test('各页分钟数加起来等于 lesson.json 里写的', () => { const meta = JSON.parse(readFileSync(new URL('./lesson.json', import.meta.url), 'utf8')), min = [...src.matchAll(/\{ h: '[^']*', min: (\d+)/g)].map((m) => +m[1]); assert.equal(min.length, 10); assert.equal(min.reduce((a, b) => a + b), meta.minutes); });
