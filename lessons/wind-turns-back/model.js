/* 海陆风的理想模型。两根一样粗的空气柱，一根立在岸上，一根立在海上，只考虑离地 1000 米以内。
   算三件事：空气越热柱子越高（压高公式）；柱子里的空气搬走多少，地面气压就降多少；哪边气压高，风就从哪边吹过来。
   高度用米，气压用百帕，温度用摄氏度，风速用米每秒，时间用小时。 */
const Breeze = (() => {
  const R = 287.05, G = 9.80665, P0 = 1013.25, TOP = 1000, REF = 26, BIG = 10;       // REF：两边一样热时的气温。BIG：画面里等压面的起伏放大多少倍
  const K0 = 273.15, exp = Math.exp, log = Math.log;
  // 压高公式：地面气压 ps、平均气温 t 的空气柱里，高度 z 处的气压；和气压 p 所在的高度
  const at = (z, t, ps = P0) => ps * exp((-G * z) / (R * (t + K0)));
  const height = (p, t, ps = P0) => ((R * (t + K0)) / G) * log(ps / p);
  const thick = (p1, p2, t) => height(p2, t, p1);
  // 标准大气（对流层）：气温每升高 1000 米降 6.5 度。只用来核对
  const standard = (p) => (288.15 / 0.0065) * (1 - Math.pow(p / P0, (R * 0.0065) / G));

  // m：从岸上空搬到海上空的空气，折成百帕。岸上地面气压是 P0 - m，海面是 P0 + m
  const state = (land, sea, m = 0) => {
    const pl = P0 - m, ps = P0 + m;
    return { land, sea, m, pl, ps, high: at(TOP, land, pl) - at(TOP, sea, ps), low: pl - ps };       // 岸上减海上：高空差多少，地面差多少
  };
  // 高空往外搬多少、地面往回补多少，正好一样多的时候，环流就稳住了：high = -low
  const settle = (land, sea) => {
    const a = exp((-G * TOP) / (R * (land + K0))), b = exp((-G * TOP) / (R * (sea + K0)));
    return (P0 * (a - b)) / (a + b + 2);
  };
  // 风速和气压差成正比，系数是取的：差 1 百帕取每秒 5 米，让最热的时候大约每秒 5 米。正数表示从海上吹向岸上
  const C = 5, wind = (dp) => C * dp;

  // 一天里的气温（柱子的平均气温）。海面几乎不变；岸上日出前后最凉，午后 2 点最热。曲线是取的，不是某一天的记录
  const SEA = 26, LOW = 22.5, HIGH = 31.5, DAWN = 5.5, NOON = 14;
  const landAt = (h) => {
    const t = (((h - DAWN) % 24) + 24) % 24, up = NOON - DAWN, s = t < up ? Math.pow((1 - Math.cos((Math.PI * t) / up)) / 2, 0.7) : Math.pow((1 + Math.cos((Math.PI * (t - up)) / (24 - up))) / 2, 2);
    return LOW + (HIGH - LOW) * s;
  };
  // 近地面的风，比温差晚半小时转过来（空气有惯性，搬动也要时间；半小时是取的）
  const LAG = 0.5;
  const windAt = (h) => wind(2 * settle(landAt(h - LAG), SEA));
  const turns = () => { const out = []; for (let i = 0; i < 1440; i++) { const a = windAt(i / 60), b = windAt((i + 1) / 60); if (a <= 0 !== b <= 0) out.push({ h: (i + 1) / 60, to: b > 0 ? 'land' : 'sea' }); } return out; };

  // 一圈风该怎么转。warm：热的一边在哪一头（1 在右，-1 在左）。返回四段风的方向：近地面、热的一边、高空、凉的一边
  const loop = (warm) => ({ low: warm, warm: 'up', high: -warm, cold: 'down' });
  // 画面里的高度：起伏放大 BIG 倍
  const drawn = (p, t, ps) => { const z0 = height(p, REF); return z0 + BIG * (height(p, t, ps) - z0); };
  return { R, G, P0, TOP, REF, BIG, C, SEA, LOW, HIGH, DAWN, NOON, LAG, at, height, thick, standard, state, settle, wind, landAt, windAt, turns, loop, drawn };
})();
