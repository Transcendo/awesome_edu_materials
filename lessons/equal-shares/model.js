/* 分糕模型。一条糕长 L，平均分成 n 份，每份就是 L ÷ n。只算“拿 1 份”的分数，也就是几分之一。 */
const Cake = (() => {
  const L = 12;                                                        // 一条糕长 12 格，方便看出 1/2、1/3、1/4、1/6、1/12
  const share = (n, len = L) => len / n;                               // 平均分成 n 份，每份多长
  const compare = (a, b, la = L, lb = L) => Math.sign(share(a, la) - share(b, lb));   // 1/a 和 1/b 谁大：1 前面大，-1 后面大，0 一样大
  const cuts = (n, len = L) => Array.from({ length: n - 1 }, (_, i) => (i + 1) * len / n);   // 平均切 n 份，刀口的位置
  // 人数从 n 变到 n+1 的路上，v 可以是小数：刀口一起往左挪，右头慢慢露出新的一块。v 是整数时每块一样长
  const slide = (v, len = L) => { const w = len / v, out = []; for (let x = 0; x < len - 1e-6; x += w) out.push([x, Math.min(len, x + w)]); return out; };
  const parts = (at, len = L) => { const p = [0, ...[...at].sort((a, b) => a - b), len]; return p.slice(1).map((x, i) => x - p[i]); };   // 手切的几块各多长
  const even = (at, len = L, tol = 0.02) => { const p = parts(at, len), w = len / p.length; return p.every((x) => Math.abs(x - w) <= tol * len); };   // 手切的算不算“平均”
  const snap = (x, i, n, len = L, r = 0.022) => { const t = i * len / n; return Math.abs(x - t) <= r * len ? t : x; };   // 第 i 刀离正确位置很近时，轻轻吸过去
  const order = (list) => [...list].sort((a, b) => share(b) - share(a));   // 几分之一按从长到短排
  const slot = (n, rows) => rows.filter((m) => share(m) > share(n)).length;   // 1/n 应当插在第几层
  const folded = (k) => 2 ** k;                                         // 纸条对折 k 次，平均分成几份
  const steps = (n) => share(n) - share(n + 1);                         // 多来一个人，每份短了多少
  const READ = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];
  const read = (n) => (n === 100 ? '一百' : READ[n]) + '分之一';
  return { L, share, compare, cuts, slide, parts, even, snap, order, slot, folded, steps, read };
})();
