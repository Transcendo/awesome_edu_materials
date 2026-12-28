/* 月相模型。E 是「日月夹角」：从地球看，月亮在太阳以东多少度。0 = 新月，90 = 上弦，180 = 满月，270 = 下弦。 */
const Moon = (() => {
  const D = Math.PI / 180, wrap = (a) => ((a % 360) + 360) % 360, SYNODIC = 29.530589, HOUR = 3600000;
  const lit = (E) => (1 - Math.cos(E * D)) / 2;                 // 看得见的亮面占整个圆面的比例
  // 月相名称。弦月、满月、新月只在正好那一两天用，其余叫蛾眉月、凸月、残月
  const NAMES = [[8, '新月'], [82, '蛾眉月'], [98, '上弦月'], [171, '凸月'], [189, '满月'], [262, '凸月'], [278, '下弦月'], [352, '残月'], [361, '新月']];
  const name = (E) => NAMES.find((n) => wrap(E) < n[0])[1];
  const day = (E) => Math.floor(wrap(E) / 360 * SYNODIC) + 1;   // 大约是农历初几
  const ofDay = (d) => wrap((d - 1) / SYNODIC * 360);

  // 太阳、月亮在天上的真实位置（黄经、黄纬，单位度）。用 Meeus《天文算法》第 25、47 章的主要周期项，误差在 0.3° 以内
  const place = (ms) => {
    const T = (ms / 86400000 + 2440587.5 + 69 / 86400 - 2451545) / 36525, s = (x) => Math.sin(x * D);
    const Ls = 280.46646 + 36000.76983 * T, M = 357.52911 + 35999.05029 * T, sun = Ls + (1.914602 - 0.004817 * T) * s(M) + 0.019993 * s(2 * M) + 0.000289 * s(3 * M);
    const L = 218.3164477 + 481267.88123421 * T, d = 297.8501921 + 445267.1114034 * T, m = 134.9633964 + 477198.8675055 * T, F = 93.272095 + 483202.0175233 * T;
    const moon = L + 6.288774 * s(m) + 1.274027 * s(2 * d - m) + 0.658314 * s(2 * d) + 0.213618 * s(2 * m) - 0.185116 * s(M) - 0.114332 * s(2 * F) + 0.058793 * s(2 * d - 2 * m) + 0.057066 * s(2 * d - M - m) + 0.053322 * s(2 * d + m) + 0.045758 * s(2 * d - M) - 0.040923 * s(M - m) - 0.03472 * s(d) - 0.030383 * s(M + m) + 0.015327 * s(2 * d - 2 * F);
    const lat = 5.128122 * s(F) + 0.280602 * s(m + F) + 0.277693 * s(m - F) + 0.173237 * s(2 * d - F) + 0.055413 * s(2 * d - m + F) + 0.046271 * s(2 * d - m - F);
    return { sun: wrap(sun), moon: wrap(moon), lat, T };
  };
  const elong = (ms) => { const p = place(ms); return wrap(p.moon - p.sun); };
  // 下一次日月夹角到达 target 的时刻（毫秒）
  const next = (ms, target) => { let t = ms + wrap(target - elong(ms)) / 360 * SYNODIC * 86400000; for (let i = 0; i < 6; i++) { let d = wrap(target - elong(t)); if (d > 180) d -= 360; t += d / 360 * SYNODIC * 86400000; } return t; };

  // 站在地上看：太阳和月亮离地平线多高（alt）、在哪个方向（az，正北 0，正东 90）
  const seen = (ms, lat, lon) => {
    const p = place(ms), eps = (23.4393 - 0.013 * p.T) * D, st = 280.46061837 + 360.98564736629 * (ms / 86400000 + 2440587.5 - 2451545) + lon, f = lat * D;
    const at = (l, b) => { const x = l * D, y = b * D, ra = Math.atan2(Math.sin(x) * Math.cos(eps) - Math.tan(y) * Math.sin(eps), Math.cos(x)), de = Math.asin(Math.sin(y) * Math.cos(eps) + Math.cos(y) * Math.sin(eps) * Math.sin(x)), H = st * D - ra; return { alt: Math.asin(Math.sin(f) * Math.sin(de) + Math.cos(f) * Math.cos(de) * Math.cos(H)) / D, az: wrap(Math.atan2(-Math.cos(de) * Math.sin(H), Math.sin(de) * Math.cos(f) - Math.cos(de) * Math.cos(H) * Math.sin(f)) / D) }; };
    const moon = at(p.moon, p.lat), sun = at(p.sun, 0); moon.alt -= 0.95 * Math.cos(moon.alt * D);   // 月亮离得近，人在地面上看会比在地心看低一点
    return { sun, moon };
  };
  // 今天中午到明天早上 9 点，月亮什么时候升起、落下，天黑时和明早 7 点它在哪儿。默认站在中国东部（北纬 35°、东经 120°）
  const night = (ms, lat = 35, lon = 120, zone = 8) => {
    const noon = (Math.floor((ms / HOUR + zone) / 24) * 24 + 12 - zone) * HOUR, hour = (t) => (t / HOUR + zone) % 24, r = { rise: null, set: null, dark: null }; let was = null;
    for (let i = 0; i <= 252; i++) { const t = noon + i * HOUR / 12, k = seen(t, lat, lon), up = k.moon.alt > -0.83; if (was === false && up && r.rise === null) r.rise = hour(t); if (was === true && !up && r.set === null) r.set = hour(t); was = up; if (!r.dark && k.sun.alt < -6) r.dark = { hour: hour(t), E: elong(t), ...k.moon }; if (i === 228) r.seven = { ...k.moon, sun: k.sun.alt }; }
    return r;
  };

  // 真实尺寸，单位 km
  const REAL = { earthR: 6371, moonR: 1737.4, sunR: 695700, dist: 384400, au: 149597870, tilt: 5.145 };
  const umbra = (d = REAL.dist) => REAL.earthR - d * (REAL.sunR - REAL.earthR) / REAL.au;   // 地球本影在月球那么远处的半径
  return { wrap, lit, name, day, ofDay, elong, next, seen, night, SYNODIC, REAL, umbra };
})();
