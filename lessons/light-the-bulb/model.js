/* 一节电池、一只小灯泡的连通性模型。只有四个接点：P 电池正极，N 电池负极，T 灯泡底下的点，S 灯泡的螺纹壳；别的名字（开关两端、口子两端）随便起。
   links 是一条条连线 [接点, 接点, 电阻]，电阻不写就是 0（好导线）。灯丝永远连着 T 和 S。 */
const Circuit = (() => {
  const E = 1.5, LAMP = 5;                                             // 电池 1.5 伏；灯丝亮着时按 5 欧算（1.5 伏、0.3 安的小灯泡），是假设的常用值
  // 放进口子的东西。ohm 是整件东西两头之间的电阻，null 表示不导电。铅笔芯的 4 欧是假设值，只为了算出“暗一些”
  const THINGS = {
    key: { name: '铜钥匙', ohm: 0 }, eraser: { name: '橡皮', ohm: null }, clip: { name: '铁回形针', ohm: 0 },
    stick: { name: '木片', ohm: null }, lead: { name: '铅笔芯', ohm: 4 }, ruler: { name: '塑料尺', ohm: null },
  };
  // 用好导线连着的接点归成一堆，返回“这个接点属于哪一堆”
  const groups = (links) => { const up = {}, find = (a) => { if (!(a in up)) up[a] = a; while (up[a] !== a) a = up[a]; return a; }; ['P', 'N', 'T', 'S'].forEach(find); for (const [a, b, r] of links) { if (a == null || b == null) continue; find(a); find(b); if (!r) up[find(a)] = find(b); } return { find, all: () => Object.keys(up) }; };
  // 解出每一堆的电压，得到流过灯丝的电流（安）
  const amps = (links) => {
    const g = groups(links), id = (a) => g.find(a), P = id('P'), N = id('N'); if (P === N) return 0;
    const free = [...new Set(g.all().map(id))].filter((x) => x !== P && x !== N), R = [...links.filter((l) => l[2] && l[0] != null && l[1] != null), ['T', 'S', LAMP]].map(([a, b, r]) => [id(a), id(b), r]).filter(([a, b]) => a !== b), n = free.length;
    const M = free.map((x, i) => { const row = Array(n + 1).fill(0); row[i] = 1e-12; for (const [a, b, r] of R) { const o = a === x ? b : b === x ? a : null; if (o == null) continue; row[i] += 1 / r; if (o === P) row[n] += E / r; else if (o !== N) row[free.indexOf(o)] -= 1 / r; } return row; });
    for (let i = 0; i < n; i++) { let k = i; for (let j = i; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[k][i])) k = j; [M[i], M[k]] = [M[k], M[i]]; for (let j = 0; j < n; j++) if (j !== i) { const f = M[j][i] / M[i][i]; for (let c = i; c <= n; c++) M[j][c] -= f * M[i][c]; } }
    const v = (x) => (x === P ? E : x === N ? 0 : M[free.indexOf(x)][n] / M[free.indexOf(x)][free.indexOf(x)]);
    return (v(id('T')) - v(id('S'))) / LAMP;
  };
  // lit 通路，灯亮；open 断路；short 短路：电池两头被导线直接连上
  const state = (links) => { const g = groups(links); if (g.find('P') === g.find('N')) return 'short'; return Math.abs(amps(links)) > 0.02 ? 'lit' : 'open'; };
  const bright = (links) => { const i = amps(links) / (E / LAMP); return state(links) === 'lit' ? Math.min(1, i * i) : 0; };   // 灯丝每秒发出的热和光，和正常时相比
  const conducts = (k) => THINGS[k].ohm !== null;
  const bridge = (k, a, b) => (k && conducts(k) ? [[a, b, THINGS[k].ohm]] : []);   // 把一样东西放进 a、b 之间的口子
  // 第 3 页的提示：按每根线两头分别接在哪儿来说。返回 [情况, 说的话]。r、b 是红线、蓝线的 [一头, 另一头]
  const tell = (r, b) => {
    const st = state([r, b]), pole = (n) => n === 'P' || n === 'N', lamp = (n) => n === 'T' || n === 'S';
    if (st === 'lit') return ['lit', '亮了。电从电池一头出来，穿过灯泡，回到了另一头。'];
    if (st === 'short') return ['short', '电抄了近路，没进灯丝。真的导线会发烫，所以只在画面里试。'];
    const link = (w) => (pole(w[0]) && lamp(w[1])) || (lamp(w[0]) && pole(w[1])), n = [r, b].filter(link).length, end = [r, b].some((w) => !w[0] || !w[1]);
    if (n === 2) return ['same', '两根线接在电池的同一头，另一头空着，圈是断的。'];
    if (n === 1) return ['one', '只有一根线把电池和灯泡连上了。电过得来，回不去。'];
    return end ? ['free', '有线头还空着，圈是断的。'] : ['none', '电池和灯泡之间，还没有线连着。'];
  };
  // 两根线各有一头碰着接点 n，另一头分别接在电池两极。线哪头朝哪边都算
  const bothOn = (n, r, b) => { const far = (w) => (w[0] === n ? w[1] : w[1] === n ? w[0] : null), x = far(r), y = far(b); return (x === 'P' && y === 'N') || (x === 'N' && y === 'P'); };
  return { tell, bothOn, E, LAMP, THINGS, groups, amps, state, bright, conducts, bridge };
})();
