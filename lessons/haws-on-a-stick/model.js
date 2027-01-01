// 位值：10 颗穿成一串，一串拆成 10 颗。t 是串数，o 是散着的颗数
const Haws = (() => {
  const value = (s) => s.t * 10 + s.o;
  const tie = (s) => (s.o >= 10 ? { t: s.t + 1, o: s.o - 10 } : null);      // 满十颗，穿一串
  const split = (s) => (s.t >= 1 ? { t: s.t - 1, o: s.o + 10 } : null);     // 拆一串，变十颗
  const tidy = (s) => { while (s.o >= 10) s = tie(s); return s; };
  const bug = (a, b) => Math.abs(Math.floor(a / 10) - Math.floor(b / 10)) * 10 + Math.abs((a % 10) - (b % 10));   // 常见的错：每一位都用大的减小的
  const noSlip = (a, b) => (Math.floor(a / 10) - Math.floor(b / 10)) * 10 + (a % 10) + 10 - (b % 10);            // 另一种错：个位借了，十位忘了少 1
  const needSplit = (a, b) => a % 10 < b % 10;
  return { value, tie, split, tidy, bug, noSlip, needSplit };
})();
