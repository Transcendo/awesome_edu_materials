// 两条一样的船。一边 = { a 几头小象, b 几块石头 }，小象每头重 x 份
const Boats = (() => {
  const weigh = (s, x) => s.a * x + s.b;
  const sign = (L, R, x) => { const d = weigh(L, x) - weigh(R, x); return d === 0 ? '=' : d < 0 ? '<' : '>'; };
  const both = (L, R, a, b) => (L.a >= a && R.a >= a && L.b >= b && R.b >= b ? [{ a: L.a - a, b: L.b - b }, { a: R.a - a, b: R.b - b }] : null);   // 两边拿走同样的东西
  const half = (L, R) => ([L.a, L.b, R.a, R.b].every((n) => n % 2 === 0) ? [{ a: L.a / 2, b: L.b / 2 }, { a: R.a / 2, b: R.b / 2 }] : null);        // 两边都只留一半
  const side = (s) => { const p = []; if (s.a) p.push(s.a === 1 ? 'x' : `${s.a}x`); if (s.b || !s.a) p.push(String(s.b)); return p.join(' + '); };
  const solve = (L, R) => (R.b - L.b) / (L.a - R.a);
  return { weigh, sign, both, half, side, solve };
})();
