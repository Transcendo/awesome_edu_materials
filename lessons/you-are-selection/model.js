/* 桦尺蛾的种群模型。一个基因位点：S（深色）对 s（浅色）完全显性。
   三条规矩：蛾的颜色由出生时拿到的两个基因决定，出生以后谁也不能改；鸟只看得见颜色，看不见基因；
   生孩子的时候只看父母有什么基因，不看树皮是什么颜色。 */
const Moths = (() => {
  const floor = Math.floor, imul = Math.imul;
  const N = 30, START = [[1, 1, 3], [1, 0, 6], [0, 0, 21]];   // SS 10%、Ss 20%、ss 70%，30 只正好是 3、6、21
  const FULL = 12, LOOKS = 46;                               // 一只鸟一早上最多吃 12 只，最多打量 46 眼
  const rng = (seed = 1) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = imul(t ^ (t >>> 15), t | 1); t ^= t + imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  let uid = 0;
  const moth = (gen, a, b, ma, pa, r) => Object.freeze({ id: ++uid, gen, a, b, dark: a + b > 0, ma, pa, v: floor(r() * 16), rot: (r() - 0.5) * 3.4, u: r(), w: r(), size: 0.84 + r() * 0.30 });   // 冻住：谁也改不了它的颜色
  const shuffle = (list, r) => { for (let i = list.length; i-- > 1;) { const j = floor(r() * (i + 1)), t = list[i]; list[i] = list[j]; list[j] = t; } return list; };
  const first = (r) => { const list = []; START.forEach(([a, b, n]) => { for (let i = 0; i < n; i++) list.push([a, b]); }); return shuffle(list, r).map(([a, b]) => moth(1, a, b, null, null, r)); };

  const share = (pop) => pop.filter((m) => m.dark).length / pop.length;            // 深色个体占的比例（看得见）
  const freq = (pop) => pop.reduce((n, m) => n + m.a + m.b, 0) / (2 * pop.length);  // S 占全部 S 和 s 的比例（看不见）

  // 平均明暗，0 黑 1 白。是从成品画面上量出来的（蛾身上和它周围一圈树皮的平均亮度），画面改了这里也要重量
  const LUM = { soot: 0.054, clean: 0.33, dark: 0.045, light: 0.39 };
  const contrast = (dark, bark) => { const a = dark ? LUM.dark : LUM.light, b = LUM[bark]; return Math.abs(a - b) / (a + b); };
  const notice = (dark, bark) => { const c = contrast(dark, bark); return 0.02 + 0.9 * c * c / (c * c + 0.16); };   // 看一眼就发现它的机会，只和明暗差有关
  // 一只鸟的一个早上：随便打量一只，看出来了就吃掉。返回吃掉的先后顺序。bark 不给就是闭着眼睛吃，这时 full 要写明吃几只
  const hunt = (pop, bark, r, full = FULL, looks = LOOKS) => { const left = pop.slice(), got = []; if (!bark) { while (got.length < full && left.length > 2) got.push(left.splice(floor(r() * left.length), 1)[0]); return got; } for (let i = 0; i < looks && got.length < full && left.length > 2; i++) { const k = floor(r() * left.length); if (r() < notice(left[k].dark, bark)) got.push(left.splice(k, 1)[0]); } return got; };
  // 活下来的随机配对，每个孩子从父母那里各随机拿一个基因，一直补到 n 只
  const breed = (alive, r, n = N) => { const one = (p) => (r() < 0.5 ? p.a : p.b), kids = [], gen = alive[0].gen + 1; for (let i = 0; i < n; i++) { const k = floor(r() * alive.length), j = (k + 1 + floor(r() * (alive.length - 1))) % alive.length; kids.push(moth(gen, one(alive[k]), one(alive[j]), alive[k], alive[j], r)); } return kids; };

  // 一群蛾过很多代。bark 是树皮的名字；不给树皮就是闭着眼睛吃，每代吃几只由 ate 决定，好和看着吃的那一群一只不差地对照
  const run = (seed, gens, bark, ate) => { const r = rng(seed), out = { share: [], freq: [], ate: [], pops: [] }; let pop = first(r); for (let g = 1; ; g++) { out.pops.push(pop); out.share.push(share(pop)); out.freq.push(freq(pop)); if (g === gens) return out; const got = bark ? hunt(pop, bark, r) : hunt(pop, null, r, ate ? ate[g - 1] : FULL); out.ate.push(got.length); pop = breed(pop.filter((m) => got.indexOf(m) < 0), r); } };
  // 这几代里，浅色是不是真的比深色更常被吃：两种颜色被吃掉的比例差了几个标准误。乱吃的人碰巧也会让深色变多，靠它认出来
  const picky = (gens) => { const n = (f, d) => gens.reduce((k, g) => k + f(g).filter((m) => m.dark === d).length, 0), all = (g) => g.pop, ate = (g) => g.eaten, tl = n(all, false), td = n(all, true), el = n(ate, false), ed = n(ate, true), p = (el + ed) / (tl + td), se = Math.sqrt(p * (1 - p) * (1 / Math.max(1, tl) + 1 / Math.max(1, td))); return se > 0 ? (el / Math.max(1, tl) - ed / Math.max(1, td)) / se : 0; };
  // 课本探究的算法：深色每年多一成，浅色每年少一成，不另算交配
  const textbook = (years, up = 1.1, down = 0.9) => { let g = [0.1, 0.2, 0.7]; const out = [g]; while (out.length < years) { const x = [g[0] * up, g[1] * up, g[2] * down], s = x[0] + x[1] + x[2]; g = x.map((v) => v / s); out.push(g); } return out.map((v) => ({ SS: v[0], Ss: v[1], ss: v[2], S: v[0] + v[1] / 2 })); };

  // 真实记录。出处见 lesson.json
  const REAL = { first: 1848, manchester: [1895, 98], cambridge: [[2001, 12], [2007, 1]], majerus: { all: 4864, light: [4522, 963], dark: [342, 100] } };
  // 示例记录用的种子：先在黑树皮上吃 5 代，再到浅树皮上吃 10 代。挑过的，结果在 test.mjs 里核对
  const EXAMPLE = { seed: 14, back: 77 };
  return { EXAMPLE, N, FULL, rng, moth, first, share, freq, LUM, contrast, notice, hunt, breed, run, picky, textbook, REAL };
})();
