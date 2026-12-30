/* 一根弦的模型。张紧程度、粗细、材料都不变，只改长短：每秒来回多少次，和弦长成反比。
   空弦 60 厘米、每秒 200 次是为了好算而假设的，换成别的数，规律不变。 */
const Pitch = (() => {
  const OPEN = 60, F0 = 200, SLOW = 200, MIN = 15;                      // 空弦长（厘米）、空弦每秒来回几次、画面放慢几倍、最短能按到多短
  const freq = (cm) => F0 * OPEN / cm;                                  // 弦长 → 每秒来回几次
  const cm = (f) => F0 * OPEN / f;                                      // 反过来：想要每秒 f 次，弦要多长
  const slow = (len) => freq(len) / SLOW;                               // 放慢以后，画面里每秒来回几次
  const SPAN = 4, waves = (len, sec = SPAN) => slow(len) * sec;         // 纸条记 4 秒慢动作（真实的 0.02 秒），上面有几道弯
  // 从正中间拨开再放手：一开始是个三角形，由许多个驻波叠成；细碎的先消失，剩下两头不动、中间最宽的一弯
  const N = [1, 3, 5, 7, 9, 11, 13, 15], A = N.map((n) => 8 / (Math.PI * n) ** 2 * (((n - 1) / 2) % 2 ? -1 : 1));
  const move = (u, t, len, tau = 9) => { let y = 0; const w = 2 * Math.PI * slow(len) * t; for (let i = 0; i < N.length; i++) y += A[i] * Math.sin(N[i] * Math.PI * u) * Math.cos(N[i] * w) * Math.exp(-(N[i] ** 2 - 1) * 0.3 * t); return y * Math.exp(-t / tau); };   // u：0 是木块那头，1 是另一头
  const pulled = (u) => (u < 0.5 ? 2 * u : 2 - 2 * u);                  // 还捏着没松手时的样子
  // 按弦长的简单分数取音（纯律）。比值是“每秒次数”和 do 的比
  const NOTES = [['do', 1, 1], ['re', 9, 8], ['mi', 5, 4], ['sol', 3, 2], ['la', 5, 3], ['高 do', 2, 1]].map(([name, a, b]) => ({ name, ratio: a / b, cm: OPEN * b / a }));
  const TUNE = [0, 0, 3, 3, 4, 4, 3];                                   // 《小星星》开头七个音：do do sol sol la la sol
  const near = (len, tol = 0.25) => NOTES.findIndex((n) => Math.abs(n.cm - len) <= tol);
  const cents = (a, b) => 1200 * Math.log2(freq(b) / freq(a));          // 两个弦长差多少音分，八度是 1200
  const pipe = (len) => 34300 / (4 * len);                              // 一头封住的竹管：长 len 厘米（没算管口的修正）
  const bar = (len, ref = 30, f = 220) => f * (ref / len) ** 2;         // 同样厚、同样木料的木条：和长度的平方成反比
  return { OPEN, F0, SLOW, MIN, SPAN, NOTES, TUNE, freq, cm, slow, waves, move, pulled, near, cents, pipe, bar };
})();
