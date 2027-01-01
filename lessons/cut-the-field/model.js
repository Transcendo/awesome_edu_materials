// 一块 C 列 R 行的田。竖着切在第 v 列后面，横着切在第 h 行后面（0 或到头就是没切）
const Field = (() => {
  const parts = (n, cut) => (cut > 0 && cut < n ? [cut, n - cut] : [n]);
  // 切出来的每一块：{ c 第几个竖条, r 第几个横条, w 列数, h 行数, n 棵数 }
  const pieces = (C, R, v, h) => { const out = []; parts(R, h).forEach((y, r) => parts(C, v).forEach((x, c) => out.push({ c, r, w: x, h: y, n: x * y }))); return out; };
  const sum = (list) => list.reduce((s, p) => s + p.n, 0);
  const half = (C, R) => Math.floor(C / 10) * 10 * Math.floor(R / 10) * 10 + (C % 10) * (R % 10);   // 常见的错：只算十乘十、个乘个
  const fill = (C, R, add) => ({ big: (C + add) * R, extra: add * R, left: C * R });              // 先补几列，再减掉
  return { parts, pieces, sum, half, fill };
})();
