/* 分拣模型。一批苹果 n 个，坏的占 p；坏苹果里亮灯的占 s，好苹果里误亮的占 f。全课的个数和概率都从这里来。 */
const Sort = (() => {
  const N = 1000, P = 0.01, S = 0.9, F = 0.1, SEED = 18;               // P、S、F 是这节课假设的数；种子就用课号 18，没有挑过
  // 按比例算出来的个数（期望）。只清掉浮点误差，不替学生四舍五入
  const tidy = (x) => Math.round(x * 1e6) / 1e6;
  const counts = (p = P, s = S, f = F, n = N) => { const bad = tidy(n * p), good = tidy(n - bad), badLit = tidy(bad * s), goodLit = tidy(good * f); return { n, bad, good, badLit, goodLit, badDark: tidy(bad - badLit), goodDark: tidy(good - goodLit), lit: tidy(badLit + goodLit), dark: tidy(n - badLit - goodLit) }; };
  const pLit = (p = P, s = S, f = F) => p * s + (1 - p) * f;            // 全概率公式：P(亮灯)
  const post = (p = P, s = S, f = F) => { const b = pLit(p, s, f); return b ? p * s / b : NaN; };   // 贝叶斯公式：P(坏|亮灯)。没有灯亮过，就谈不上
  // 亮灯的再照一遍。同在坏的里（或好的里），两次互不影响：上一次的结果就是这一次的“本来”。每次都照样：一点新消息也没有
  const again = (p = P, s = S, f = F, same = false) => (same ? post(p, s, f) : post(post(p, s, f), s, f));
  const twice = (n = 10 * N, same = false, p = P, s = S, f = F) => { const c = counts(p, s, f, n), k = same ? [1, 1] : [s, f], badLit = tidy(c.badLit * k[0]), goodLit = tidy(c.goodLit * k[1]); return { first: c, badLit, goodLit, lit: tidy(badLit + goodLit) }; };
  // 随机数：给定种子，结果就能重来一遍
  const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const shuffle = (list, seed) => { const a = [...list], r = rng(seed); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // 一批苹果：四种各有几个是按比例定好的，先后次序由种子打乱
  const batch = (seed = SEED, c = counts()) => { const a = [], put = (k, bad, lit) => { for (let i = 0; i < k; i++) a.push({ bad, lit }); }; put(c.badLit, true, true); put(c.badDark, true, false); put(c.goodLit, false, true); put(c.goodDark, false, false); return shuffle(a, seed); };
  return { N, P, S, F, SEED, counts, pLit, post, again, twice, rng, shuffle, batch };
})();
