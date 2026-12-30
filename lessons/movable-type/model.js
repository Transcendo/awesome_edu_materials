/* 两间作坊的工时账。1 工 = 一个人干一天。
   刻板的快慢有依据（一个刻工一天大约刻 100 字）；排字、做活字、抄写、刷印的快慢是我们假设的。
   只看关系的样子，不看具体数字。 */
const Press = (() => {
  const A = { pages: 30, chars: 400, carve: 4, set: 0.6, font: 300, sheets: 1000, copy: 3 };   // 一本 30 板，每板 400 字；刻一板 4 工，排一板（连拆字归位）0.6 工；备一套活字 300 工；一工刷 1000 张；抄一本 3 工
  const print = (copies) => (copies * A.pages) / A.sheets;             // 刷印：两家一样，都是一张一张刷
  // titles 几种书，copies 每次每种印几本，again 以后又印过几次
  const block = ({ titles = 1, copies = 100, again = 0 } = {}) => { const make = titles * A.pages * A.carve, ink = titles * print(copies) * (1 + again); return { make, set: 0, ink, total: make + ink }; };
  const type = ({ titles = 1, copies = 100, again = 0, ready = false } = {}) => { const make = ready ? 0 : A.font, set = titles * A.pages * A.set * (1 + again), ink = titles * print(copies) * (1 + again); return { make, set, ink, total: make + set + ink }; };
  const hand = (copies) => copies * A.copy;
  const first = (f, max = 1e4) => { for (let n = 0; n <= max; n++) if (f(n)) return n; return Infinity; };
  const breakTitles = (copies = 100) => first((n) => n > 0 && type({ titles: n, copies }).total < block({ titles: n, copies }).total);           // 至少印几种书，活字才省工
  const breakAgain = (titles, copies = 100) => first((r) => type({ titles, copies, again: r }).total > block({ titles, copies, again: r }).total);   // 以后又印到第几次，雕版反过来省工
  const breakHand = () => first((n) => n > 0 && type({ copies: n, ready: true }).total < hand(n));                                              // 活字备好以后，至少印几本才比抄写省工
  // 清代金简给乾隆皇帝算的账（银两）：刻一部《史记》，和备一套木活字
  const jin = { chars: 1189000, per100: 0.1, boards: 2675, board: 0.1, font: 1400 };
  const shiji = () => (jin.chars / 100) * jin.per100 + jin.boards * jin.board;
  // 排在铁板上的字左右反着；从纸背揭起来，左右再翻一次，就正了
  const flip = (x, w) => w - x;
  // 揭纸：纸从右边卷起来往左翻。f 是折线，R 是卷的半径，返回纸上离左边 u 的一点翻到哪儿
  const curl = (u, f, R) => { const a = u - f; if (a <= 0) return { x: u, z: 0 }; if (a >= Math.PI * R) return { x: f - (a - Math.PI * R), z: 2 * R }; return { x: f + R * Math.sin(a / R), z: R * (1 - Math.cos(a / R)) }; };
  return { A, print, block, type, hand, breakTitles, breakAgain, breakHand, jin, shiji, flip, curl };
})();
