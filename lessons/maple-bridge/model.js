/* 《枫桥夜泊》的模型：诗的字句、每个词对应画面里的什么、那一夜的月亮、钟声怎么走、慢读的节拍。全是纯函数。 */
const Poem = (() => {
  const D = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = (a) => ((a % 360) + 360) % 360;
  const TITLE = '枫桥夜泊', AUTHOR = '张继', LINES = ['月落乌啼霜满天', '江枫渔火对愁眠', '姑苏城外寒山寺', '夜半钟声到客船'];

  // 每个词在第几句、从第几个字开始、是怎么知道的、对应画面里的哪一样
  const WORDS = [
    { w: '月落', line: 0, at: 0, by: '看见', thing: 'moon' }, { w: '乌啼', line: 0, at: 2, by: '听见', thing: 'crow' }, { w: '霜满天', line: 0, at: 4, by: '感到', thing: 'frost' },
    { w: '江枫', line: 1, at: 0, by: '看见', thing: 'maple' }, { w: '渔火', line: 1, at: 2, by: '看见', thing: 'fire' }, { w: '对愁眠', line: 1, at: 4, by: '感到', thing: 'man' },
    { w: '姑苏城外', line: 2, at: 0, by: '地方', thing: 'city' }, { w: '寒山寺', line: 2, at: 4, by: '地方', thing: 'temple' },
    { w: '夜半', line: 3, at: 0, by: '时候', thing: 'hour' }, { w: '钟声', line: 3, at: 2, by: '听见', thing: 'bell' }, { w: '到客船', line: 3, at: 4, by: '听见', thing: 'boat' },
  ];
  const word = (thing) => WORDS.find((x) => x.thing === thing);

  // 换一换：同一个位置上换成热闹的东西。换完以后“愁”字还在
  const SWAPS = [{ id: 'moon', line: 0, at: 0, old: '月落', now: '日高' }, { id: 'crow', line: 0, at: 2, old: '乌啼', now: '燕舞' }, { id: 'frost', line: 0, at: 4, old: '霜', now: '花' }, { id: 'fire', line: 1, at: 2, old: '渔火', now: '游船' }];
  const verse = (changed) => { const out = LINES.slice(0, 2).map((s) => s.split('')); SWAPS.forEach((s) => { if (changed[s.id]) s.now.split('').forEach((c, i) => { out[s.line][s.at + i] = c; }); }); return out.map((a) => a.join('')); };

  /* 那一夜的月亮。苏州，农历九月初八前后，比半圆稍胖。h 是钟点（24 = 半夜）。
     alt 离地平线多高，az 方位（正南 180，正西 270），tilt 亮的那面朝哪儿（正上方 0，顺时针数）。单位都是度 */
  const LAT = 31.3, MOON = { dec: -23.65, transit: 18.72, rate: 14.49 }, SUN = { dec: -10.6 }, LIT = 0.57;
  const sky = (H, dec) => { const f = LAT * D, d = dec * D, x = H * D, alt = Math.asin(Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(x)); return { alt: alt / D, az: wrap(180 + Math.atan2(Math.sin(x) * Math.cos(d), Math.cos(x) * Math.cos(d) * Math.sin(f) - Math.sin(d) * Math.cos(f)) / D) }; };
  const moon = (h) => { const m = sky((h - MOON.transit) * MOON.rate, MOON.dec), s = sky((h - 12) * 15, SUN.dec), a = m.alt * D, b = s.alt * D, z = (s.az - m.az) * D; return { ...m, tilt: wrap(Math.atan2(Math.sin(z) * Math.cos(b), Math.sin(b) * Math.cos(a) - Math.cos(b) * Math.sin(a) * Math.cos(z)) / D), lit: LIT }; };
  const moonset = () => { let a = 20, b = 27; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; moon(m).alt > 0 ? (a = m) : (b = m); } return a; };

  /* 钟声怎么走。距离是为画面定的；声音每秒约 340 米，画面里放慢，好让人看见它走过来 */
  const SOUND = 340, SHOWN = 80, STOPS = [{ id: 'temple', m: 0 }, { id: 'wall', m: 70 }, { id: 'wood', m: 230 }, { id: 'bridge', m: 430 }, { id: 'boat', m: 640 }];
  const front = (t) => Math.max(0, t) * SHOWN, stop = (id) => STOPS.find((s) => s.id === id).m, eta = (id, v = SHOWN) => stop(id) / v;
  const loud = (m) => 1 / (1 + m / 130);                          // 越远越轻，但到船上还听得见
  // 钟槌挂在绳上，拉开以后像秋千一样荡回来。x 是离钟多远（米），hit 是碰到钟的时刻
  const ROPE = 1.6, OMEGA = Math.sqrt(9.8 / ROPE), HIT = Math.PI / 2 / OMEGA;
  const swing = (pull, t) => (t < HIT ? pull * Math.cos(OMEGA * t) : pull * 0.34 * Math.sin(OMEGA * (t - HIT)) * Math.exp(-(t - HIT) * 0.9));
  // 钟的声音由许多不成整数倍的音叠成：r 是和最低音的比，g 是响度（总和约为 1），d 是要几秒才散
  const BASE = 104, PARTIALS = [[1, 0.30, 11], [1.007, 0.10, 10], [2.03, 0.20, 7.5], [2.42, 0.12, 5.5], [2.98, 0.09, 4.2], [4.07, 0.08, 2.8], [5.43, 0.06, 1.7], [6.79, 0.05, 1.1]].map(([r, g, d]) => ({ r, g, d }));

  // 慢读：每句两个字、两个字、三个字。返回第 t 秒读到哪一句、哪个字；rest 为真是在停顿
  const PACE = { char: 0.62, gap: 0.42, line: 1.25 }, GROUPS = [2, 2, 3], ends = [2, 4, 7];
  const lineTime = 7 * PACE.char + 2 * PACE.gap, period = lineTime + PACE.line, total = 4 * period - PACE.line;
  const when = (line, i) => line * period + i * PACE.char + ends.filter((e) => e <= i).length * PACE.gap;   // 第 line 句第 i 个字开始读的时刻
  const read = (t) => { const x = clamp(t, 0, total - 1e-6), line = Math.min(3, Math.floor(x / period)); let i = 6; while (i > 0 && when(line, i) > x) i--; const p = (x - when(line, i)) / PACE.char; return { line, i, group: ends.findIndex((e) => i < e), p: Math.min(1, p), rest: p >= 1, over: t >= total }; };
  return { TITLE, AUTHOR, LINES, WORDS, word, SWAPS, verse, moon, moonset, LIT, SOUND, SHOWN, STOPS, stop, front, eta, loud, swing, HIT, BASE, PARTIALS, PACE, GROUPS, read, when, total, lineTime };
})();
