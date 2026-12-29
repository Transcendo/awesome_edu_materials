/* 一座岛的地形。x 向右（东），z 向下（南），单位都是米；高度从平静的海面（0 米）量起。
   山的骨架由几条公式定，再让几万滴“雨”冲刷一遍，冲出沟和脊。画面、等高线、剖面、水流都读同一张高度表。 */
const Hill = (() => {
  const N = 256, R = 1250, CELL = (2 * R) / (N - 1), STEP = 50, D = 180 / Math.PI;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const rng = (s) => () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const hash = (i, j) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return (hash(i, j) * (1 - f) + hash(i + 1, j) * f) * (1 - g) + (hash(i, j + 1) * (1 - f) + hash(i + 1, j + 1) * f) * g; };
  // 到一条折线的距离，和走到了折线的百分之几
  const toLine = (P, x, z) => { let best = 1e9, at = 0; const n = P.length - 1; for (let i = 0; i < n; i++) { const [ax, az] = P[i], bx = P[i + 1][0] - ax, bz = P[i + 1][1] - az, t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz), 0, 1), d = Math.hypot(x - ax - bx * t, z - az - bz * t); if (d < best) { best = d; at = (i + t) / n; } } return [best, at]; };

  /* ---------- 骨架：主峰偏右；右边离海很近，所以陡；左边离海远，所以缓 ---------- */
  const PEAK = [330, -20], PEAK2 = [-250, -300], SPUR = [[-960, -130], [-600, -90], [-200, -40], [330, -20]], VALLEY = [[20, 60], [-50, 240], [-80, 470], [-60, 800]], RIDGE = [[330, -20], [400, 240], [430, 460], [420, 740]];
  const REACH = [[-180, 1290], [-150, 1120], [-120, 860], [-90, 740], [-60, 640], [-30, 500], [0, 440], [30, 470], [60, 720], [90, 840], [120, 860], [150, 1060], [180, 1290]];   // 从主峰出发，往各个方向走多远到海
  const reach = (a) => { for (let i = 1; i < REACH.length; i++) if (a <= REACH[i][0]) { const [p, u] = REACH[i - 1], [q, v] = REACH[i], t = sm(p, q, a); return u + (v - u) * t; } return 1290; };
  const bone = (x, z) => {
    const wx = x + (noise(x / 260 + 9, z / 260) - 0.5) * 110 + (noise(x / 95 + 4, z / 95) - 0.5) * 46, wz = z + (noise(x / 260, z / 260 + 31) - 0.5) * 110 + (noise(x / 95, z / 95 + 6) - 0.5) * 46, dx = wx - PEAK[0], dz = wz - PEAK[1], r = Math.hypot(dx, dz), t = r / reach(Math.atan2(dz, dx) * D);
    let h = t < 1 ? 535 * Math.pow(1 - t, 1.12) : -260 * (t - 1);
    const p2 = Math.hypot(wx - PEAK2[0], wz - PEAK2[1]); h += 235 * Math.exp(-((p2 / 215) ** 2));
    const [dv, sv] = toLine(VALLEY, wx, wz); h -= 118 * Math.exp(-((dv / 115) ** 2)) * sm(-0.05, 0.3, sv) * (1 - 0.72 * sm(0.55, 1, sv));
    const [dr, sr] = toLine(RIDGE, wx, wz); h += 104 * Math.exp(-((dr / 88) ** 2)) * sm(0, 0.3, sr) * (1 - 0.6 * sm(0.75, 1, sr));
    const [ds, ss] = toLine(SPUR, wx, wz), len = Math.pow(clamp((x + 930) / 1260, 0, 1), 1.18) * 520 + (noise(x / 120 + 2, z / 120 + 8) - 0.5) * 40 - ds * 0.12; h += (len - h) * 0.9 * Math.exp(-((ds / 170) ** 2)) * (x > PEAK[0] ? 0 : 1) * sm(0, 0.12, ss) * (1 - sm(0.93, 1, ss));   // 西边一道长长的缓坡
    const land = sm(-40, 120, h), rug = (1 - Math.abs(2 * noise(x / 150 + 3, z / 150 + 7) - 1)) * 44 + (1 - Math.abs(2 * noise(x / 70 + 13, z / 70 + 5) - 1)) * 20 + noise(x / 34, z / 34) * 9 - 38;
    return h + rug * land * (0.35 + 0.65 * sm(20, 300, h));
  };

  /* ---------- 雨水冲刷：每一滴顺着坡往下走，快的地方带走泥土，慢的地方放下来 ---------- */
  const erode = (H, drops) => {
    const rnd = rng(7), W = N; let gx = 0, gy = 0; const at = (px, py) => { const i = px | 0, j = py | 0, u = px - i, v = py - j, k = j * W + i, a = H[k], b = H[k + 1], c = H[k + W], d = H[k + W + 1]; gx = (b - a) * (1 - v) + (d - c) * v; gy = (c - a) * (1 - u) + (d - b) * u; return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v; };
    for (let n = 0; n < drops; n++) {
      let x = 2 + rnd() * (W - 5), y = 2 + rnd() * (W - 5), dx = 0, dy = 0, sp = 1, wat = 1, sed = 0; if (H[(y | 0) * W + (x | 0)] < 4) continue;
      for (let s = 0; s < 44; s++) {
        const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * W + i, g = at(x, y); dx = dx * 0.08 - gx * 0.92; dy = dy * 0.08 - gy * 0.92; const l = Math.sqrt(dx * dx + dy * dy); if (l < 1e-6) break; dx /= l; dy /= l; x += dx; y += dy; if (x < 2 || y < 2 || x > W - 4 || y > W - 4) break;
        const h2 = at(x, y), dh = h2 - g, cap = Math.max(-dh / CELL, 0.02) * sp * wat * 9; if (h2 < -6) break;
        if (sed > cap || dh > 0) { const q = dh > 0 ? Math.min(dh, sed) : (sed - cap) * 0.25; sed -= q; H[k] += q * (1 - u) * (1 - v); H[k + 1] += q * u * (1 - v); H[k + W] += q * (1 - u) * v; H[k + W + 1] += q * u * v; }
        else { const q = Math.min((cap - sed) * 0.28, -dh); sed += q; for (let b = -1; b <= 2; b++) for (let a = -1; a <= 2; a++) { const w = Math.max(0, 1.7 - Math.sqrt((a - u) * (a - u) + (b - v) * (b - v))); H[k + b * W + a] -= (q * w) / 7.6; } }
        sp = Math.sqrt(Math.max(0, sp * sp - dh * 0.35)); if (sp > 9) sp = 9; wat *= 0.985;
      }
    }
  };
  const blur = (H, k) => { const T = new Float32Array(H.length); for (let n = 0; n < k; n++) { T.set(H); for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const q = j * N + i; H[q] = (T[q] * 4 + (T[q - 1] + T[q + 1] + T[q - N] + T[q + N]) * 2 + T[q - N - 1] + T[q - N + 1] + T[q + N - 1] + T[q + N + 1]) / 16; } } };
  // 填平小坑：真的山坡上，雨水总能流到海里
  const fill = (H) => { const done = new Uint8Array(N * N), hp = [], hk = []; const push = (h, k) => { let i = hp.length; hp.push(h); hk.push(k); while (i) { const p = (i - 1) >> 1; if (hp[p] <= h) break; hp[i] = hp[p]; hk[i] = hk[p]; i = p; } hp[i] = h; hk[i] = k; }, pop = () => { const r = hk[0], h = hp.pop(), k = hk.pop(), n = hp.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && hp[c + 1] < hp[c]) c++; if (hp[c] >= h) break; hp[i] = hp[c]; hk[i] = hk[c]; i = c; } hp[i] = h; hk[i] = k; } return r; };
    for (let i = 0; i < N; i++) [i, (N - 1) * N + i, i * N, i * N + N - 1].forEach((k) => { if (!done[k]) { done[k] = 1; push(H[k], k); } });
    while (hp.length) { const k = pop(), i = k % N, j = (k / N) | 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = i + a, y = j + b, q = y * N + x; if (x < 0 || y < 0 || x >= N || y >= N || done[q]) continue; done[q] = 1; if (H[q] <= H[k]) H[q] = H[k] + 0.02; push(H[q], q); } } };

  const H = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H[j * N + i] = bone(-R + i * CELL, -R + j * CELL);
  erode(H, 36000); blur(H, 4); fill(H); blur(H, 2);
  { let m = 0; for (const h of H) if (h > m) m = h; for (let k = 0; k < H.length; k++) if (H[k] > 0) H[k] *= 523 / m; }

  /* ---------- 读高度表 ---------- */
  const height = (x, z) => { const u = clamp((x + R) / CELL, 0, N - 1.001), v = clamp((z + R) / CELL, 0, N - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * N + i; return (H[k] * (1 - f) + H[k + 1] * f) * (1 - g) + (H[k + N] * (1 - f) + H[k + N + 1] * f) * g; };
  const grad = (x, z, e = 18) => [(height(x + e, z) - height(x - e, z)) / (2 * e), (height(x, z + e) - height(x, z - e)) / (2 * e)];
  const slope = (x, z, e = 18) => { const g = grad(x, z, e); return Math.atan(Math.hypot(g[0], g[1])) * D; };   // 坡度，单位度
  const gap = (deg, step = STEP) => step / Math.tan(deg / D);      // 坡度是 deg 时，相邻两条线在地图上隔多少米
  // 过一点、顺着坡走的一条剖面：从低到高，[走了多远, 多高]
  const section = (x, z, half = 150, n = 60) => { const g = grad(x, z, 30), l = Math.hypot(g[0], g[1]) || 1, ux = g[0] / l, uz = g[1] / l, out = []; for (let i = 0; i <= n; i++) { const s = -half + (2 * half * i) / n; out.push([s, height(x + ux * s, z + uz * s)]); } out.dir = [ux, uz]; return out; };

  /* ---------- 等高线：在每个小格子里找出高度正好等于 level 的地方，再首尾接起来 ---------- */
  const trace = (F, n, level, map) => {
    const seg = new Map(), add = (a, b) => { (seg.get(a) || seg.set(a, []).get(a)).push(b); (seg.get(b) || seg.set(b, []).get(b)).push(a); };
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const k = j * n + i, a = F[k] >= level, b = F[k + 1] >= level, c = F[k + n + 1] >= level, d = F[k + n] >= level; if (a === b && b === c && c === d) continue; const T = 2 * k, L = 2 * k + 1, B = 2 * (k + n), Q = 2 * (k + 1) + 1, e = []; if (a !== b) e.push(T); if (b !== c) e.push(Q); if (c !== d) e.push(B); if (d !== a) e.push(L); if (e.length === 2) add(e[0], e[1]); else { const mid = (F[k] + F[k + 1] + F[k + n] + F[k + n + 1]) / 4 >= level; if (mid === a) { add(T, Q); add(B, L); } else { add(T, L); add(Q, B); } } }
    const pt = (e) => { const k = e >> 1, i = k % n, j = (k / n) | 0, q = e & 1 ? k + n : k + 1, t = (level - F[k]) / (F[q] - F[k]); return e & 1 ? map(i, j + t) : map(i + t, j); }, used = new Set(), out = [];
    const walk = (s) => { const L = [s]; used.add(s); let p = s; for (;;) { const q = seg.get(p).find((x) => !used.has(x)); if (q === undefined) break; used.add(q); L.push(q); p = q; } return { ids: L, end: p }; };
    [...seg.keys()].filter((e) => seg.get(e).length === 1).forEach((e) => { if (!used.has(e)) out.push({ level, closed: false, pts: walk(e).ids.map(pt) }); });
    seg.forEach((_, e) => { if (!used.has(e)) out.push({ level, closed: true, pts: walk(e).ids.map(pt) }); });
    return out;
  };
  const world = (i, j) => [-R + i * CELL, -R + j * CELL];
  const contours = (level) => trace(H, N, level, world), levels = (step = STEP, top = 523) => { const a = []; for (let l = 0; l <= top; l += step) a.push(l); return a; };
  const sum = (() => { let k = 0; for (let i = 1; i < H.length; i++) if (H[i] > H[k]) k = i; return [...world(k % N, (k / N) | 0), H[k]]; })();

  /* ---------- 水往低处流 ---------- */
  const flowTo = (x, z, { step = 7, max = 900 } = {}) => { const P = [[x, z]]; let vx = 0, vz = 0; for (let n = 0; n < max; n++) { const g = grad(x, z, 9), l = Math.hypot(g[0], g[1]); if (height(x, z) <= 0.5) break; if (l < 1e-5) { x += vx * step; z += vz * step; } else { vx = vx * 0.45 - (g[0] / l) * 0.55; vz = vz * 0.45 - (g[1] / l) * 0.55; const q = Math.hypot(vx, vz) || 1; vx /= q; vz /= q; x += vx * step; z += vz * step; } P.push([x, z]); } return P; };
  // 每个格子上面有多少格子的雨会流过它
  const gather = () => { const A = new Float32Array(N * N).fill(1), o = Array.from({ length: N * N }, (_, k) => k).filter((k) => H[k] > 0).sort((a, b) => H[b] - H[a]); for (const k of o) { let to = -1, s = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { if (!a && !b) continue; const q = k + b * N + a, d = (H[k] - H[q]) / (a && b ? 1.4142 : 1); if (d > s) { s = d; to = q; } } if (to >= 0) A[to] += A[k]; } return A; };

  /* ---------- 路：把画出来的折线按 10 米重新取点，算每一小段往上（或往下）有多陡 ---------- */
  const route = (P, win = 60) => { const Q = [], ds = 10; let s = 0, next = 0; for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], dx = P[i][0] - ax, dz = P[i][1] - az, l = Math.hypot(dx, dz); while (next <= s + l && l > 0) { const t = (next - s) / l; Q.push({ s: next, x: ax + dx * t, z: az + dz * t }); next += ds; } s += l; } Q.forEach((q) => (q.h = height(q.x, q.z))); const k = Math.round(win / ds / 2); let steep = 0, up = 0; Q.forEach((q, i) => { const a = Q[Math.max(0, i - k)], b = Q[Math.min(Q.length - 1, i + k)]; q.deg = b.s > a.s ? Math.atan(Math.abs(b.h - a.h) / (b.s - a.s)) * D : 0; steep = Math.max(steep, q.deg); if (i) up += Math.max(0, q.h - Q[i - 1].h); }); return { pts: Q, length: s, steep, up }; };

  const STREAM = flowTo(-30, 140);   // 谷底：一滴水从谷顶流到海的路

  // 两个上岸的地方：A 在西边，B 在最东头的岸边
  const shore = (x, z, d) => { while (height(x, z) < 2) x += d; return [x, z]; }, A = shore(-1200, -120, 2), B = (() => { let b = [0, 0]; for (let z = -160; z <= 420; z += 10) { const p = shore(1100, z, -2); if (p[0] > b[0]) b = p; } return b; })();

  // 沿着“谷”和“脊”，等高线往哪边弯：正数表示弯向高处
  const bend = (line, level) => { let best = null; for (let i = 1; i < line.length; i++) { const a = height(line[i - 1][0], line[i - 1][1]), b = height(line[i][0], line[i][1]); if ((a - level) * (b - level) <= 0 && a !== b) { const t = (level - a) / (b - a); best = [line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t]; break; } } if (!best) return null; const g = grad(best[0], best[1], 30), l = Math.hypot(g[0], g[1]), ux = g[0] / l, uz = g[1] / l; let side = 0; [-1, 1].forEach((k) => { let q = null; for (let s = -260; s <= 260; s += 4) { const x = best[0] - uz * 80 * k + ux * s, z = best[1] + ux * 80 * k + uz * s; if (height(x, z) >= level) { q = s; break; } } side += (q === null ? 260 : q) / 2; }); return { at: best, up: -side }; };

  /* ---------- 一座可以捏的岛：同样大的地方，格子粗一些 ---------- */
  const Clay = (() => {
    const n = 128, cell = (2 * R) / (n - 1), CX = -80, FLAT = 24, slab = (x, z) => { const r = Math.hypot((x - CX) * 0.92, z) + (noise(x / 240 + 5, z / 240) - 0.5) * 120; return FLAT * (0.7 + 0.6 * noise(x / 130, z / 130 + 3)) * (1 - sm(600, 830, r)) - 190 * sm(730, 1235, r); }, grain = (x, z) => 0.82 + 0.25 * (1 - Math.abs(2 * noise(x / 175 + 21, z / 175 + 4) - 1)) + 0.12 * (1 - Math.abs(2 * noise(x / 78 + 1, z / 78 + 40) - 1));   // 长出来的山带一点天然的沟和脊
    const make = (f) => { const F = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) F[j * n + i] = f(-R + i * cell, -R + j * cell); return F; };
    const at = (F, x, z) => { const u = clamp((x + R) / cell, 0, n - 1.001), v = clamp((z + R) / cell, 0, n - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * n + i; return (F[k] * (1 - f) + F[k + 1] * f) * (1 - g) + (F[k + n] * (1 - f) + F[k + n + 1] * f) * g; };
    // 在 (x, z) 往上捏或往下按 dh 米；越靠近海边越捏不动，最高 520 米
    const press = (F, x, z, dh, w = 140) => { const m = Math.ceil((w * 3) / cell), ci = Math.round((x + R) / cell), cj = Math.round((z + R) / cell); for (let j = Math.max(1, cj - m); j < Math.min(n - 1, cj + m); j++) for (let i = Math.max(1, ci - m); i < Math.min(n - 1, ci + m); i++) { const X = -R + i * cell, Z = -R + j * cell, k = j * n + i; if (F[k] < 1) continue; const e = dh * Math.exp(-((X - x) ** 2 + (Z - z) ** 2) / (2 * w * w)) * (dh > 0 ? grain(X, Z) : 1) * (1 - sm(600, 830, Math.hypot((X - CX) * 0.92, Z))); F[k] = dh > 0 ? Math.min(520, F[k] + e) : Math.max(Math.min(F[k], 8), F[k] + e); } };
    // 从最高处往左、往右，各走多远才降到山高的三成
    const lean = (F) => { let k = 0; for (let i = 1; i < F.length; i++) if (F[i] > F[k]) k = i; const top = F[k], low = FLAT + (top - FLAT) * 0.3, go = (d) => { let q = k, m = 0; while (F[q] > low && m < n) { q += d; m++; } return m * cell; }; return { top, left: go(-1), right: go(1) }; };
    return { n, cell, FLAT, slab, make, at, press, lean };
  })();

  return { Clay, A, B, N, R, CELL, STEP, H, PEAK: [sum[0], sum[1]], TOP: sum[2], PEAK2, VALLEY: STREAM, RIDGE, height, grad, slope, gap, section, trace, contours, levels, flowTo, gather, route, bend, world, noise, hash, rng, clamp, sm };
})();
