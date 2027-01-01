// 电车：v 是每分钟开几站（往右为正），t 是第几分（现在是 0，以前是负），位置 = v × t
const Tram = (() => {
  const at = (v, t) => { const p = v * t; return p === 0 ? 0 : p; };
  const sign = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);          // 位置和快慢都带上正负号
  const num = (n) => (n < 0 ? `(−${Math.abs(n)})` : String(n));                 // 写进算式，负数加括号
  const res = (n) => (n < 0 ? `−${Math.abs(n)}` : String(n));
  const table = (v, from, to) => { const out = []; for (let t = from; t >= to; t--) out.push({ t, p: at(v, t) }); return out; };
  const ways = (p, V, T) => { const out = []; for (let v = -V; v <= V; v++) for (let t = -T; t <= T; t++) if (v * t === p) out.push([v, t]); return out; };
  return { at, sign, num, res, table, ways };
})();
