/* 机器说坏了，多半没坏。一个世界：秋天傍晚的苹果分拣棚。
   棚子、苹果、切面、红纸都是用 Blender 渲染好的底片（源文件在 art/）；哪个苹果坏、哪个亮灯，全部由 model.js 决定。 */
(() => {
  'use strict';
  const { clamp, lerp, smooth, TAU } = K, { max, min, round, floor, ceil, abs, exp, sin, cos, PI } = Math;
  const nb = (s) => `<span class="nb">${s}</span>`, node = (html) => K.h('span', { html }), pct = (x) => { const v = x * 100, r = round(v * 10) / 10; return (r === round(r) ? round(r) : r.toFixed(1)) + '%'; };
  const NOT = '<span class="ov">A</span>', I = '<span class="bar">|</span>', C1 = Sort.counts(), P1 = Sort.post(), CUT = 12;
  const GUESS = ['九成左右', '一半左右', '比 1% 高，但不到一成', '1% 左右，和没照一样'], GP = [0.9, 0.5, null, 0.01];
  let W, IMG = {};

  /* ========== 底片 ========== */
  const SHED = { ar: 16 / 9, x: 0.665, lamp: 0.189, belt: 0.8152, gap: 0.112, roll: [0.595, 0.64, 0.14, 0.19] };   // 都是渲染时量出来的，0 到 1，从左上角算
  const U = 3.2;                                                         // 苹果小图每格宽 3.2，苹果半径大约是 1
  // 苹果在屏幕上从 10 像素到 300 像素都有。先一级一级缩小，再挑合适的一级画，远看才不毛糙
  const mips = {}; const mip = (k, want) => { const im = IMG[k]; if (!mips[k]) { const a = [im]; let w = im.width, h = im.height; while (w > 90) { w = ceil(w / 2); h = ceil(h / 2); const c = document.createElement('canvas'), p = a[a.length - 1]; c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(p, 0, 0, w, h); a.push(c); } mips[k] = a; } const L = mips[k]; let i = 0; while (i < L.length - 1 && L[i + 1].width >= want) i++; return L[i]; };
  // 画图集里的一格：k 图集，列、行，cols、rows 总数，中心落在 (x,y)，每格宽 w
  const cell = (c, k, i, j, cols, rows, x, y, w, src) => { const m = src || mip(k, w * cols * K.S.dpr), sw = m.width / cols, sh = m.height / rows; const o = (k === 'paper' ? 0.24 : 0.45) / U; c.drawImage(m, i * sw, j * sh, sw, sh, x - w * (0.5 + o), y - w * (0.5 - o), w, w); };

  /* ========== 分拣棚 ========== */
  const shedAt = (S) => { const s = S.safe; if (S.portrait) { const h = max(180, s.y + s.h - S.rem * 0.3), pw = max(S.w, h * SHED.ar), x = clamp(S.w / 2 - SHED.x * pw, S.w - pw, 0); return { x, y: S.rem * 1.5, w: pw, h: pw / SHED.ar }; } const pw = max(S.w, S.h * SHED.ar) * 1.0, h = pw / SHED.ar; return { x: clamp(s.x + s.w * 0.5 - SHED.x * pw, S.w - pw, 0), y: (S.h - h) * 0.6, w: pw, h }; };
  let glow; const litPart = () => { if (glow) return glow; const im = IMG.shedL, c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
    // 渲染出来的灯泡亮得发粉，压回红灯泡的颜色
    const cx = im.width * SHED.x, cy = im.height * 0.181, R = im.width * 0.0475, q = g.createRadialGradient(cx + R * 0.25, cy - R * 0.2, 0, cx, cy, R * 1.08); q.addColorStop(0, '#ff9a72'); q.addColorStop(0.45, '#ff5a3c'); q.addColorStop(1, '#e0281a'); g.globalCompositeOperation = 'multiply'; g.fillStyle = q; g.beginPath(); g.ellipse(cx, cy, R, R * 1.1, 0, 0, TAU); g.fill(); return (glow = c); };
  const drawShed = (c, S, a) => {
    const r = shedAt(S); c.globalAlpha = a; if (r.y > 0) c.drawImage(IMG.shed, 0, 0, IMG.shed.width, 3, r.x, 0, r.w, r.y + 1); c.drawImage(IMG.shed, r.x, r.y, r.w, r.h); if (W.lamp > 0.01) { c.globalAlpha = a * W.lamp; c.drawImage(litPart(), r.x, r.y, r.w, r.h); }
    const X = (v) => r.x + v * r.w, Y = (v) => r.y + v * r.h, dia = 0.088 * r.w, b = W.belt, i0 = max(0, ceil(b - 5.5)), i1 = floor(b + 6.5), R = SHED.roll;
    const on = []; for (let i = i0; i <= i1; i++) { const x = X(SHED.x + (b - i) * SHED.gap); if (x > -dia && x < S.w + dia && i < 1000) on.push([i, x]); }
    c.globalAlpha = a; for (const [, x] of on) { const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(12,6,3,.85)'); g.addColorStop(0.55, 'rgba(12,6,3,.5)'); g.addColorStop(1, 'rgba(12,6,3,0)'); c.save(); c.translate(x - dia * 0.16, Y(SHED.belt - 0.002)); c.scale(dia * 0.66, dia * 0.17); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, TAU); c.fill(); c.restore(); }
    for (const [i, x] of on) { const v = i * 7 % 3, red = W.lamp * smooth(0.9, 0.1, abs(b - i)), w = R[2] * r.w, h = R[3] * r.h, x0 = x - (SHED.x - R[0]) * r.w, y0 = Y(R[1]); c.globalAlpha = a; c.drawImage(IMG.roll, 0, v * IMG.roll.height / 3, IMG.roll.width / 2, IMG.roll.height / 3, x0, y0, w, h); if (red > 0.01) { c.globalAlpha = a * red; c.drawImage(IMG.roll, IMG.roll.width / 2, v * IMG.roll.height / 3, IMG.roll.width / 2, IMG.roll.height / 3, x0, y0, w, h); } }
    c.globalAlpha = 1;
  };
  // 传送带：往前送一个，停一下；灯亮了就停住
  const lampOn = () => { const i = round(W.belt); return i >= 0 && i < 1000 && abs(W.belt - i) < 0.2 && W.A[i].lit; };
  const advance = () => { const to = round(W.belt) + 1; W.moving = true; K.to(W, { belt: to }, 0.62, () => { W.moving = false; W.passed = max(W.passed, to + 1); if (W.A[to].lit) { W.reds = W.A.slice(0, W.passed).filter((a) => a.lit).length; W.run = false; K.tone(196, 0.5, { type: 'triangle', gain: 0.16 }); } else { K.tone(150, 0.05, { gain: 0.05 }); if (W.run) advance(); } }); };

  /* ========== 地面：1000 个苹果 ========== */
  const cover = (c, S, k, a) => { const im = IMG[k], s = max(S.w / im.width, S.h / im.height), w = im.width * s, h = im.height * s; c.globalAlpha = a; c.drawImage(im, S.portrait ? (S.w - w) * 0.72 : S.w - w, (S.h - h) / 2, w, h); c.globalAlpha = 1; };
  const shade = (c, S, a, k = 0.68) => { if (S.portrait || !S.panel) return; const g = c.createLinearGradient(0, 0, S.panel.w * 1.14, 0); g.addColorStop(0, `rgba(13,8,6,${0.86 * a})`); g.addColorStop(0.7, `rgba(13,8,6,${k * a})`); g.addColorStop(1, 'rgba(13,8,6,0)'); c.fillStyle = g; c.fillRect(0, 0, S.panel.w * 1.14, S.h); };
  const lab = () => (K.S.portrait ? 2.9 : 1.9), tight = () => W.page === 4 && K.S.h < (K.S.portrait ? 700 : 450), gapX = () => (K.S.portrait ? (tight() ? 14 : K.S.h < 700 ? 12 : 7) : tight() ? 8 : K.S.h < 450 ? 6.5 : 5), T4 = () => { if (tight() && K.S.portrait) return { sub: -2.9, lit: -6.1, head: -9.2, top: -12.2, bot: 4.5, no: 8, y1: 10.6 }; if (tight()) return { sub: -1.8, lit: -3.75, head: -5.7, top: -7.6, bot: 3.9, no: 6.1, y1: 7.7 }; const t = K.S.portrait ? 1.4 : 0.85; return { sub: -t - 0.1, lit: -2 * t - 0.4, head: -3 * t - 0.6, top: -4 * t - 0.8, bot: 3.4, no: 3.6 + t, y1: 3.8 + 2 * t }; };   // 四堆之间留给字的地方，一格是一个苹果；小屏上只有第 5 页要画圈，行距放宽，圈才不压字
  const put = (n, cols, x0, y0, out, col) => { const rows = ceil(n / cols); for (let i = 0; i < n; i++) out.push(col ? [x0 + floor(i / col), y0 + i % col] : [x0 + i % cols, y0 + floor(i / cols)]); return rows; };
  // 每种摆法：给每个苹果一个位置，再给出整块地方有多大。一个苹果占 1 格
  const LAY = {
    mix: (L) => ({ pos: L.map((a, i) => [i % 40 + a.j[0] * 0.2, floor(i / 40) + a.j[1] * 0.2]), box: [-0.6, -0.6, 41.2, 26.2] }),
    mix2: (L) => ({ pos: L.map((a, i) => [i % 45 + a.j[0] * 0.16, floor(i / 45) + a.j[1] * 0.16]), box: [-0.6, -0.6, 46.2, 25.2] }),
    // 四堆：左边坏的，右边好的；上面亮灯，下面没亮。990 个好的正好排成 30 行，每行 33 个
    four: (L) => { const g = 3 + gapX(), q4 = T4(), y1 = q4.y1, n = [0, 0, 0, 0], at = [[0, 0, 3], [g, 0, 33], [0, y1, 3], [g, y1, 33]]; return { pos: L.map((a) => { const q = (a.bad ? 0 : 1) + (a.lit ? 0 : 2), i = n[q]++, [x, y, w] = at[q]; return [x + i % w, y + floor(i / w)]; }), box: [-1, q4.top - 0.3, g + 35, y1 + 27.6 - q4.top + 0.3] }; },
    // 两条带子：上面亮灯，下面没亮；每条里左边坏、右边好
    band: (L, n) => { const cols = 36, r1 = max(1, ceil(n.lit / cols)), r2 = max(1, ceil(n.dark / cols)), y1 = r1 + lab() * 1.15, k = [0, 0]; return { r1, pos: L.map((a) => { const q = a.kl ? 0 : 1, i = k[q]++, r = q ? r2 : r1; return [floor(i / r), (q ? y1 : 0) + i % r]; }), box: [-0.8, -lab() * 1.15, 37.6, 30.4 + lab() * 2.3] }; },
    // 只留亮灯的：12 个一排，坏的正好占最左边一列
    pile: (L) => { let i = 0; const lit = L.filter((a) => a.lit).sort((a, b) => b.bad - a.bad), at = new Map(lit.map((a, k) => [a, [floor(k / 9), k % 9]])); return { pos: L.map((a) => at.get(a) || [i++ % 40 - 14, 14 + floor(i / 40)]), box: [-0.9, -1.1, 13.8, 11.2] }; },
  };
  const lay = (name, sec = 0.9, n) => {                                  // 摆成另一种样子：每个苹果各走各的，先慢后快再稳住
    const L = W.L, o = LAY[name](L, n || W.n), box = { x: o.box[0], y: o.box[1], w: o.box[2], h: o.box[3] }; W.lay = name; W.r1 = o.r1; W.tMove = 0; W.secMove = sec; L.forEach((a, i) => { a.fx = a.x; a.fy = a.y; [a.tx, a.ty] = o.pos[i]; a.d = sec > 0.3 ? a.h * 0.7 : 0; if (!sec) { a.x = a.tx; a.y = a.ty; } }); if (sec) K.to(W.box, box, sec + 0.4); else { K.stop(W.box); Object.assign(W.box, box); } W.dirty++;
  };
  const view = (S) => { const b = W.box, s = S.safe, u = min(s.w / b.w, s.h / b.h); return { u, x: s.x + s.w / 2 - (b.x + b.w / 2) * u, y: s.y + s.h / 2 - (b.y + b.h / 2) * u }; };
  const pt = (S, x, y) => { const v = view(S); return [v.x + x * v.u, v.y + y * v.u]; };
  const papered = (a) => (W.beam === null ? a.kl : W.set === 'B' ? (a.x < W.reach ? a.l2 : true) : a.x < W.reach && a.kl);
  const beamX = (S) => { const s = S.safe; return lerp(s.x + S.rem * 1.1, s.x + s.w - S.rem * 1.1, W.beam || 0); };
  const layer = document.createElement('canvas'); let sig = '';
  const drawApples = (c, S) => {
    const v = view(S), u = v.u, w = u * U / 2.12, mt = mip('top', w * 4 * S.dpr), mp = mip('paper', w * 2 * S.dpr), moving = W.tMove < W.secMove + 0.8;
    if (moving || !W.order || W.orderOf !== W.L || W.orderAt !== W.dirty) { W.order = [...W.L].sort((a, b) => a.y - b.y || b.x - a.x); W.orderOf = W.L; W.orderAt = W.dirty; }
    const pick = W.pick, dim = W.dim, rev = W.rev;
    // 先铺完所有的红纸，再放苹果，这样旁边的纸不会压住苹果
    for (const top of [0, 1]) for (const a of W.order) { const p = papered(a); if (!top && !p) continue; const x = v.x + (a.x + 0.5) * u, y = v.y + (a.y + 0.5) * u, out = pick && !pick(a), al = out ? 1 - 0.8 * dim : 1; if (W.lay === 'pile' && !a.kl) { if (W.hide > 0.98) continue; c.globalAlpha = 1 - W.hide; } else c.globalAlpha = al; if (!top) { cell(c, 'paper', a.v % 2, 0, 2, 1, x, y, w * (W.lay === 'pile' ? 1.02 : 1.07), mp); continue; } const cut = a.kb && rev > a.h; cell(c, 'top', cut ? 2 + a.v % 2 : a.v % 4, cut ? 2 : floor(a.v / 4), 4, 3, x, y, p ? w * (W.lay === 'pile' ? 0.86 : 0.77) : w, mt); }
    c.globalAlpha = 1;
  };
  const drawBeam = (c, S) => {                                           // 横着推过去的灯架：下面两排红灯，照到哪儿哪儿发红
    if (W.beam === null || W.beamA < 0.02) return; const s = S.safe, x = beamX(S), v = view(S), h = min(s.h, (W.box.h + 1) * v.u), y = s.y + (s.h - h) / 2, w = max(h * 130 / 1690 * 1.1, S.rem * 2), z = w * 2; c.save(); c.translate(x, y + h / 2); c.scale(z, h * 0.56); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); [[0, 0.52], [0.35, 0.4], [0.7, 0.16], [1, 0]].forEach(([p, a]) => g.addColorStop(p, `rgba(206,20,8,${a * W.beamA})`)); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); c.globalAlpha = W.beamA; c.drawImage(IMG.beam, x - w / 2, y, w, h); c.globalAlpha = 1;
  };
  const chalk = (c, S, L, t) => {                                        // 粉笔圈
    if (t < 0.01) return; const v = view(S), [x0, y0, x1, y1] = L, r = 0.9, p = [], seg = (ax, ay, bx, by) => { const n = max(2, ceil(max(abs(bx - ax), abs(by - ay)) * 2)); for (let i = 0; i < n; i++) p.push([lerp(ax, bx, i / n), lerp(ay, by, i / n)]); }, arc = (cx, cy, a) => { for (let i = 0; i < 6; i++) p.push([cx + r * cos(a + i / 6 * PI / 2), cy + r * sin(a + i / 6 * PI / 2)]); };
    seg(x0 + r, y0, x1 - r, y0); arc(x1 - r, y0 + r, -PI / 2); seg(x1, y0 + r, x1, y1 - r); arc(x1 - r, y1 - r, 0); seg(x1 - r, y1, x0 + r, y1); arc(x0 + r, y1 - r, PI / 2); seg(x0, y1 - r, x0, y0 + r); arc(x0 + r, y0 + r, PI); p.push(p[0]);
    const n = max(2, floor(p.length * t)), R = K.rng(5), lw = max(2.4, S.rem * 0.16), J = p.map(() => [R() - 0.5, R() - 0.5]); c.lineCap = 'round'; c.lineJoin = 'round'; for (const [k, a, wd] of [[0, 0.92, 1], [1, 0.45, 0.6], [2, 0.35, 0.45]]) { c.strokeStyle = `rgba(250,240,218,${a})`; c.lineWidth = lw * wd; c.beginPath(); for (let i = 0; i < n; i++) { const o = k * lw * 0.45, x = v.x + p[i][0] * v.u + J[i][0] * lw * 0.7 + (k === 1 ? o : -o), y = v.y + p[i][1] * v.u + J[i][1] * lw * 0.7 + (k ? o : 0); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
  };
  const loops = () => { const g = 3 + gapX(), q = T4(); return { bad: [-0.7, q.top, g - (tight() ? 1.3 : 0.8), q.y1 + 1.5], lit: [-0.7, q.lit, g + 33.7, q.bot], all: [-0.7, q.top, g + 33.7, q.y1 + 27.6] }; };
  const labelFour = (S, op) => { if (op < 0.02) return; const g = 3 + gapX(), q = T4(), a = (id, t, x, y) => { const [X, Y] = pt(S, x, y); K.tag(id, t, X, Y, { op, ax: 0, ay: 0.5 }); }; a('hb', '坏的 10', 0.1, q.head); a('hg', '好的 990', g + 0.1, q.head); a('n1', '亮灯 9', 0.1, q.sub); a('n2', '亮灯 99', g + 0.1, q.sub); a('n3', '没亮 1', 0.1, q.no); a('n4', '没亮 891', g + 0.1, q.no); };
  const labelBand = (S, op, n) => { if (op < 0.02) return; const h = lab() * 1.15, a = (id, t, x, y, ax, col) => { const [X, Y] = pt(S, x, y); K.tag(id, t, X, Y, { op, ax, ay: 0.5, color: col || '' }); }, r = W.r1 || 1; a('b1', `坏的亮灯 ${n.badLit}`, 0, -h * 0.5, 0, '#ffc9a2'); a('b2', `好的误亮 ${n.goodLit}`, 36, -h * 0.5, 1); a('b3', `没亮 ${n.dark}`, 0, r + h * 0.5, 0); };
  // 红灯堆里，坏的和好的分界：一道粉笔线。坏的排不满一列，就沿最后一个坏苹果拐过去
  const divider = (S, c, n) => { if (!n.badLit) return; const v = view(S), r = W.r1, q = floor(n.badLit / r), m = n.badLit % r, L = m ? [[q + 1, -0.35], [q + 1, m], [q, m], [q, r + (q ? 0.35 : 0)]] : [[q, -0.35], [q, r + 0.35]]; c.strokeStyle = 'rgba(250,240,218,.95)'; c.lineWidth = max(2, S.rem * 0.13); c.lineCap = c.lineJoin = 'round'; c.beginPath(); L.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](v.x + x * v.u, v.y + y * v.u)); c.stroke(); };
  const drawFloor = (c, S, a) => {
    const moving = W.tMove < W.secMove + 0.8, s = S.safe, k = [S.w, S.h, S.dpr, s.x, s.y, s.w, s.h, W.box.x, W.box.y, W.box.w, W.box.h, W.set, W.lay, W.dirty, W.dim, W.rev, W.hide, W.reach, W.beam === null, moving ? W.tMove : 'still'].join();
    if (k !== sig) { sig = k; if (layer.width !== S.canvas.width || layer.height !== S.canvas.height) { layer.width = S.canvas.width; layer.height = S.canvas.height; } const g = layer.getContext('2d'); g.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); g.clearRect(0, 0, S.w, S.h); cover(g, S, 'floor', 1); shade(g, S, 1); drawApples(g, S); }
    c.globalAlpha = a; c.drawImage(layer, 0, 0, S.w, S.h); c.globalAlpha = 1; if (a < 0.98 || W.out) return; drawBeam(c, S); if (W.loop) chalk(c, S, loops()[W.loop], W.loopT);
    const still = smooth(W.secMove + 0.5, W.secMove + 0.9, W.tMove); if (W.page === 9) return; if (W.lay === 'four') labelFour(S, still); if (W.lay === 'band') { labelBand(S, still, W.n); if (still > 0.6) divider(S, c, W.n); }
  };

  /* ========== 切苹果 ========== */
  const bench = (S) => { const s = S.safe, R = 570 / 750, h = min(s.h * 1.04, s.w * 0.44 / 0.84 / R), w = h * R, cw = min(s.w - w * 0.86 - S.rem * 0.2, s.h * 1.25), ch = cw * 0.75, tot = w * 0.86 + cw, x = s.x + max(0, (s.w - tot) / 2) - w * 0.07; return { b: { x, y: s.y + (s.h - h) / 2, w, h }, cl: { x: x + w * 0.93, y: s.y + (s.h - ch) / 2, w: cw, h: ch }, ax: x + w * 0.53, ay: s.y + (s.h - h) / 2 + h * 0.29, d: h * 0.29 }; };
  const slot = (S, i) => { const q = bench(S).cl, col = i % 4, row = floor(i / 4); return { x: q.x + q.w * (0.155 + col * 0.23), y: q.y + q.h * (0.265 + row * 0.235), w: q.w * 0.235 }; };
  const knifeAt = (S) => { const b = bench(S), L = b.d * 1.9; return { L, w: L * 280 / 963, x: b.ax, tip: lerp(b.ay + b.d * 0.74, b.ay - b.d * 0.62, W.knife) }; };
  const drawBench = (c, S, a) => {
    c.save(); c.globalAlpha = a; const f = IMG.floor, s = max(S.w / f.width, S.h / f.height) * 1.9; c.globalAlpha = a; c.drawImage(f, S.w - f.width * s * 0.98, -f.height * s * 0.3, f.width * s, f.height * s); shade(c, S, a); const b = bench(S), im = (k, r) => { c.globalAlpha = a; c.drawImage(IMG[k], r.x, r.y, r.w, r.h); }; im('cloth', b.cl); im('board', b.b);
    const cut = W.cut, big = b.d / 2 * U, small = (o, i, p, x, y, w) => { c.globalAlpha = a * p; cell(c, 'paper', i % 2, 0, 2, 1, x, y, w * 0.92); cell(c, 'top', (o.bad ? 2 : 0) + i % 2, 2, 4, 3, x, y, w); };
    for (let i = 0; i < cut.n; i++) { const p = slot(S, i); small(cut.list[i], i, 1, p.x, p.y, p.w); }
    const o = cut.list[cut.n]; if (o) { const t = cut.open, fly = cut.fly, x0 = lerp(b.ax + b.d * 0.6, b.ax, smooth(0, 1, cut.come)), y0 = lerp(b.ay - b.d * 0.5, b.ay, smooth(0, 1, cut.come)), p = slot(S, cut.n), al = a * smooth(0, 0.5, cut.come) * (1 - fly), sp = b.d * 0.47 * t, half = o.bad ? 2 : 1;
      c.globalAlpha = al; cell(c, 'paper', cut.n % 2, 0, 2, 1, x0, y0, big * 0.96);
      if (t < 0.01) cell(c, 'big', 0, 0, 4, 1, x0, y0, big); else if (t < 1) for (const k of [-1, 1]) { c.save(); c.globalAlpha = al * (1 - smooth(0.35, 0.95, t)); c.beginPath(); c.rect(k < 0 ? x0 - big : x0, y0 - big, big, 2 * big); c.translate(k * sp, 0); c.clip(); cell(c, 'big', 0, 0, 4, 1, x0, y0, big); c.restore(); }
      if (t > 0.3) for (const k of [-1, 1]) { c.globalAlpha = al * smooth(0.3, 0.85, t); cell(c, 'big', o.bad && k > 0 ? 3 : half, 0, 4, 1, x0 + k * sp, y0, big * 0.86); }
      if (fly > 0) { const e = K.ease.io(fly); small(o, cut.n, smooth(0, 0.35, fly), lerp(x0 + sp, p.x, e), lerp(y0, p.y, e), lerp(big * 0.86, p.w, e)); }
    }
    if (cut.n < CUT) { const k = knifeAt(S); c.globalAlpha = a; c.drawImage(IMG.knife, k.x - k.w * 0.5, k.tip - k.L * 0.05, k.w, k.L); } c.restore();
    if (a > 0.95 && !W.out) { const q = b.cl, g = K.mem('guess'), e = g == null ? '' : g === 3 ? '多半一个也没有' : g === 2 ? '大约 0 到 1 个' : `该坏 ${round(CUT * GP[g])} 个`, h = min(q.y + q.h + S.rem * 0.9, S.safe.y + S.safe.h - S.rem * 0.6), bad = cut.list.slice(0, cut.n).filter((z) => z.bad).length; K.tag('cb', `切开 ${cut.n}，坏的 ${bad}`, q.x + q.w * 0.5, max(q.y - S.rem * 0.7, S.safe.y + S.rem * 0.3)); if (e) K.tag('ce', `你猜的：${e}`, q.x + q.w * 0.5, h, { color: '#e8cfae' }); }
  };
  const freshCut = (from) => { const lit = W.A.filter((a) => a.lit), n = lit.length; let f = from; if (f + CUT > n) f = 0; W.cut = { from: f, list: lit.slice(f, f + CUT), n: 0, open: 0, fly: 0, come: 1, busy: false }; W.knife = 0; };
  const doCut = (fast) => { const u = W.cut; if (u.busy || u.n >= CUT) return; u.busy = true; const q = fast ? 0.32 : 1; K.to(W, { knife: 1 }, 0.22 * q); K.tone(1100, 0.09, { type: 'triangle', gain: 0.05, to: 420 }); K.to(u, { open: 1 }, 0.6 * q, () => { if (W.cut !== u) return; if (u.list[u.n].bad) K.tone(170, 0.3, { type: 'triangle', gain: 0.14, to: 120 }); K.later(fast ? 0.12 : 0.75, () => { K.to(W, { knife: 0 }, 0.45 * q); K.to(u, { fly: 1 }, 0.55 * q, () => { u.n++; W.sum.cut++; if (u.list[u.n - 1].bad) W.sum.bad++; Object.assign(u, { open: 0, fly: 0, come: 0 }); if (u.n >= CUT) { u.busy = false; u.all = false; return; } K.to(u, { come: 1 }, 0.4 * q, () => { u.busy = false; if (u.all) doCut(true); }); }); }); }); };

  /* ========== 换页、换景 ========== */
  const real = () => { for (const a of W.A) { a.kb = a.bad; a.kl = a.lit; } W.n = C1; };
  const scene = (name) => { if (W.now !== name) { W.old = W.now; W.now = name; W.mix = W.old ? 0 : 1; if (W.old) K.to(W, { mix: 1 }, 0.8); } };
  const useSet = (k) => { if (W.set === k) return false; W.set = k; W.L = W[k]; W.dirty++; return true; };
  const floorPage = (W, name, set, { rev = 1, beam = null, n = C1 } = {}) => { const was = W.now === 'floor' && W.set === set; scene('floor'); useSet(set); W.n = n; W.beam = beam; W.reach = beam === null ? 99 : -9; W.beamA = beam === null ? 0 : 1; W.loop = null; W.loopT = 0; W.pick = null; W.dim = 0; W.hide = 0; K.stop(W); if (W.mix < 1) K.to(W, { mix: 1 }, 0.8); W.rev = was ? W.rev : rev; if (W.rev !== rev) K.to(W, { rev }, 1); lay(name, was ? 0.9 : 0, n); W.dirty++; };
  const ring = (k) => { W.dirty++; W.loop = k; W.loopT = 0; W.pick = { bad: (a) => a.bad, lit: (a) => a.lit, all: () => true }[k]; K.to(W, { loopT: 1, dim: 1 }, 0.7); };
  const term = (k) => { W.dirty++; W.term = k; W.seen[k] = true; W.pick = { a: (a) => a.bad && a.lit, b: (a) => !a.bad && a.lit, c: (a) => a.lit }[k]; W.dim = 0; K.to(W, { dim: 1 }, 0.5); };
  const setMix = (W) => { W.n = Sort.counts(W.p / 100, W.s / 100); const o = W.A; const L = [...o].sort((a, b) => a.rank - b.rank), n = W.n, e = [n.badLit, n.badLit + n.goodLit, n.lit + n.badDark]; L.forEach((a, i) => { a.kb = i < e[0] || (i >= e[1] && i < e[2]); a.kl = i < e[1]; }); W.L = L; };
  const scanned = (W) => W.beam !== null && W.reach > 90;
  let undo = null; const unsort = () => { if (undo) undo(); undo = null; };   // 推完灯架，过半秒才分堆；这半秒里改主意或翻页，就不分了
  const sweep = (W) => { if (W.reach > 90) return; const v = view(K.S), x = (beamX(K.S) - v.x) / v.u - 0.5; if (x > W.reach) { W.reach = x; } if (W.beam > 0.985) { W.reach = 99; K.sfx.ok(); K.to(W, { beamA: 0 }, 0.6); if (W.set === 'B') { unsort(); undo = K.later(0.5, () => { undo = null; sortB(W); }); } } };
  const redoB = (W, same) => { unsort(); W.same = same; for (const a of W.B) { a.l2 = same || a.keep; a.kl = true; a.kb = a.bad; } W.L = W.B; K.stop(W); W.mix = 1; W.beam = 0; W.beamA = 1; W.reach = -9; W.rev = 0; W.n = C1; W.sorted = false; lay('mix2', 0.6); };
  const sortB = (W) => { const t = Sort.twice(10000, W.same); for (const a of W.B) a.kl = a.l2; W.L = [...W.B].sort((a, b) => b.kl - a.kl || b.bad - a.bad); W.n = { badLit: t.badLit, goodLit: t.goodLit, lit: t.lit, dark: 1080 - t.lit }; W.beam = null; W.reach = 99; K.to(W, { rev: 1 }, 1.4); lay('band', 1, W.n); W.sorted = true; W.done2[W.same ? 1 : 0] = true; };

  const SCENES = [
    { h: '让红灯亮三次', min: 2, next: '继续',
      p: ['傍晚的分拣棚。这台机器隔着皮照苹果，觉得里面坏了，就亮红灯。'],
      say: '先别讲概率。让一个学生开传送带，灯亮了就停。<b>问：</b>从外面看，亮灯的和没亮灯的有什么不同？（看不出来，要切开才知道。）苹果的先后次序是随机打乱的，种子就用课号 18，没有挑过，所以第一个就亮灯纯属碰巧。也可以按住苹果往右拖。',
      ui: (ui) => { ui.live((W) => (W.passed > 1 ? `过了 ${W.passed} 个，红灯亮了 ${W.reds} 次。` : '第一个就亮了。接着送，看后面的。')); ui.tasks([{ text: '开传送带，让红灯亮三次', after: '亮了三次。它们真的坏了吗？', test: (W) => W.reds >= 3 }]); const [b] = ui.buttons([{ text: '开传送带', on: (W) => { if (W.moving) return; W.run = true; advance(); } }]); b.classList.add('main'); },
      enter: (W) => { scene('shed'); if (!W.moving) W.belt = round(W.belt); W.run = false; } },
    { h: '它真坏的可能有多大？', min: 2,
      p: [`1000 个苹果里坏了 10 个。坏苹果里，90% 会亮灯；好苹果里，也有 10% 会误亮。${nb('灯亮了，猜：')}`],
      say: '三个数都给了，先凭直觉选，不算。<b>追问选“九成”的同学：</b>90% 说的是哪些苹果里的 90%？先不评对错，把每种猜法的人数写在黑板边上。这三个数是课件假设的，方便数清楚，不是某台真机器的成绩。',
      ui: (ui) => { ui.guess('guess', GUESS); },
      enter: (W) => { scene('shed'); W.run = false; let j = round(W.belt); while (!W.A[j].lit) j++; const d = abs(j - W.belt); if (d) K.to(W, { belt: j }, clamp(0.5 * d, 0.25, 2.2)); W.passed = max(W.passed, j + 1); W.reds = W.A.slice(0, W.passed).filter((a) => a.lit).length; } },   // 传送带半路上翻过来，也停正，停在亮灯的那个
    { h: '切开看看', min: 2,
      p: ['亮过红灯的都垫上了红纸。把刀往上推，切开第一个。'],
      say: '第一刀切出来是坏的，很多人会说“看，机器没错”。别急，接着切。切完 12 个，<b>问：</b>和你猜的差多少？是运气不好吗？点“再切 12 个”多试几筐，累计着看。这些苹果就是第 1 页那一批里亮过灯的，按出现的先后切，没有挑。',
      ui: (ui, W) => { ui.live((W) => (W.sum.cut ? `一共切了 ${W.sum.cut} 个，坏的 ${W.sum.bad} 个。` : '猜一猜：第一个是好是坏？')); ui.tasks([{ text: '切开第一个', test: (W) => W.sum.cut > 0 }, { text: `切满 ${CUT} 个`, after: '大多是好苹果。红灯错得这么多？', test: (W) => W.sum.cut >= CUT }]); const [a, b] = ui.buttons([{ text: '接着切', on: (W) => { const u = W.cut; if (u.n >= CUT) return; u.all = true; doCut(true); } }, { text: '再切 12 个', on: (W) => { if (W.cut.n < CUT) return; const f = W.cut.from + CUT; if (f + CUT > C1.lit) W.sum = { cut: 0, bad: 0 }; freshCut(f); W.cut.all = true; doCut(true); } }]); a.hidden = b.hidden = true; ui.live((W) => { a.hidden = !(W.sum.cut > 0 && W.cut.n < CUT); b.hidden = W.cut.n < CUT; return ''; }).hidden = true; },
      enter: (W) => { scene('bench'); const u = W.cut; if (u.busy) { u.busy = u.all = false; Object.assign(u, { open: 0, fly: 0, come: 1 }); K.stop(u); W.knife = 0; } }, leave: (W) => { W.cut.all = false; } },
    { h: '把 1000 个全铺开', min: 3,
      p: ['12 个说明不了什么，那就全看：一行 40 个，25 行。抓住灯架，推到最右边。'],
      say: '推灯架的时候<b>问：</b>1000 个里会亮多少盏？推完先估一估，再看个数，然后点“按坏没坏分堆”。坏苹果会露出褐色的心，这是画面替我们看穿的，真的机器和人都看不见。<b>等学生自己说出：</b>99 个好苹果也在红灯堆里，因为好苹果实在太多。',
      ui: (ui) => { const t = ui.tasks([{ text: '把灯架推到最右边', after: `亮灯的有 ${C1.lit} 个，都垫了红纸`, test: scanned }, { text: '按坏没坏分左右，亮没亮分上下', after: `坏的亮 ${C1.badLit} 个，好的误亮 ${C1.goodLit} 个`, test: (W) => W.lay === 'four' && W.tMove > 1.6 }], () => { b.hidden = true; const e = ui.p(`红灯堆里，坏的只有 ${C1.badLit} 个。${nb('好苹果错得少，')}${nb('可它们有 990 个。')}`); ui.reveal(e); }); const [b] = ui.buttons([{ text: '按坏没坏分堆', on: (W) => { if (!scanned(W)) return; K.to(W, { rev: 1 }, 1.2); lay('four', 1.1); } }]); b.hidden = true; b.classList.add('main'); ui.live((W) => { if (!t.ok[1]) b.hidden = !scanned(W) || W.lay === 'four'; return ''; }).hidden = true; },
      enter: (W) => { W.set = ''; real(); floorPage(W, 'mix', 'A', { rev: 0, beam: 0 }); W.rev = 0; } },
    { h: '同样 9 个，圈法不一样', min: 3,
      p: ['又坏又亮灯的，就是左上角那 9 个。它们占多大比例，要看你圈了谁。圈一圈试试：'],
      say: '全课最要紧的一页。分子都是 9，分母从 10 换成 108。<b>问：</b>“坏的里面亮灯的”和“亮灯的里面坏的”，哪一句是第 2 页问的？让学生先自己写出两个分数，再点按钮核对。圈“全部”得到的 9/1000，是又坏又亮灯这件事本身的概率。',
      ui: (ui) => { ui.buttons([['bad', '圈坏的'], ['lit', '圈亮灯的'], ['all', '全圈']].map(([k, text]) => ({ text, on: () => ring(k), active: (W) => W.loop === k }))); const f = { bad: `坏苹果里，亮灯的占 ${K.frac(9, 10)}=90%。<br>P(亮灯|坏)，这是机器的本事。`, lit: `亮灯的里，坏的占 ${K.frac(9, 108)}≈${pct(P1)}。<br>P(坏|亮灯)，这才是我们问的。`, all: `全部里，又坏又亮灯的占 ${K.frac(9, 1000)}=0.9%。` }; ui.live((W) => (W.loop ? f[W.loop] : '先别点，自己写写看：圈坏的，是几分之几？圈亮灯的呢？')); ui.tasks([{ text: '圈出 90% 是从哪儿来的', after: '90%：在坏苹果里数', test: (W) => W.loop === 'bad' && W.loopT > 0.9 }, { text: '圈出“亮了灯，坏的占多少”', after: '8.3%：在亮灯的里数', test: (W) => W.loop === 'lit' && W.loopT > 0.9 }]); },
      enter: (W) => { real(); floorPage(W, 'four', 'A'); } },
    { h: '坏的多一点会怎样？', min: 3,
      p: ['机器不变，只换一批苹果。'],
      say: '先只动第一根滑块。<b>问：</b>机器一点没变，为什么红灯变可信了？坏的刚好占一半时停下来：有 10% 坏的，坏的亮 90 个，好的误亮 90 个，打平。直到一批里有一半是坏的，“亮灯就 90% 是坏的”才对。最后一项专门回应“机器再灵一点就行”：只提高抓坏苹果的本事，几乎没用；真正管用的是让好苹果少误亮，后面有题。',
      ui: (ui, W) => { ui.slider({ label: '坏苹果本来占', min: 0, max: 50, step: 1, get: (W) => W.p, fmt: (v) => v + '%', on: (v, W) => { W.p = v; setMix(W); lay('band', 0.25, W.n); } }); ui.live((W) => `红灯堆 ${W.n.lit} 个，坏的 ${W.n.badLit} 个，占 <b>${pct(W.n.badLit / W.n.lit)}</b>`); const t = ui.tasks([{ text: '让红灯堆里，坏的刚好占一半', after: '坏的本来要占 10%，才打平', test: (W) => W.n.badLit === W.n.goodLit, hold: 0.6 }, { text: '让红灯堆里，坏的占 90%', after: '坏的本来要占一半，才有 90%', test: (W) => W.n.badLit === 9 * W.n.goodLit, hold: 0.6 }], () => { t.box.hidden = true; ui.root.querySelector('p').hidden = true;  ui.slider({ label: '坏苹果里，会亮灯的占', min: 50, max: 100, step: 10, get: (W) => W.s, fmt: (v) => v + '%', on: (v, W) => { W.s = v; setMix(W); lay('band', 0.25, W.n); } }); ui.tasks([{ text: '坏的回到 1%，机器调到 100%', after: `只到 ${pct(Sort.post(0.01, 1))}，光靠抓得准不够`, test: (W) => W.p === 1 && W.s === 100, hold: 0.6 }]); ui.reveal(ui.el.lastChild); }); t.box = ui.el.lastChild; },
      enter: (W) => { W.p = 1; W.s = 90; const same = W.now === 'floor' && W.set === 'A'; if (!same) { W.set = ''; } setMix(W); const L = W.L; floorPage(W, 'band', 'A', { n: W.n }); W.L = L; lay('band', same ? 0.9 : 0, W.n); }, leave: (W) => { real(); W.L = W.A; W.dirty++; } },
    { h: '数出来的，写成公式', min: 3,
      p: ['个数除以 1000，就是随手拿一个的概率。', `${nb('A：坏了；')}${nb('B：亮红灯；')}${nb(`${NOT}：没坏。`)}${nb('竖线后面，是已经知道的。')}`],
      say: '<b>先让学生说：</b>刚才的 9/108，每个数各是怎么来的？再点三项，和地上的堆一一对上。分母“坏的亮灯+好的误亮”就是全概率公式，因为一个苹果不是坏就是好，两类不重不漏。竖线后面是“已经知道的”。各地教材对贝叶斯公式的要求不同，这里只求看懂每一项是哪一堆，不必背。',
      ui: (ui, W) => { W.term = ''; W.seen = {}; const T = { a: `P(A)P(B${I}A)`, b: `P(${NOT})P(B${I}${NOT})`, c: 'P(B)' }; ui.buttons(['a', 'b', 'c'].map((k) => ({ text: node(T[k]), on: () => term(k), active: (W) => W.term === k }))); const f = { a: '0.01 × 0.9=0.009<br>坏的，又亮灯：9 个', b: '0.99 × 0.1=0.099<br>好的，却误亮：99 个', c: '0.009+0.099=0.108<br>两路加起来，亮灯的 108 个' }; const g = { a: '坏的，又亮灯：9 个，0.009', b: '好的，却误亮：99 个，0.099', c: '两路加起来：108 个，0.108' }; const e = ui.eq(''); let last, fin = false; const lv = ui.live((W) => { if (W.term !== last) { last = W.term; e.innerHTML = (fin ? g : f)[W.term] || '点一项，看它是地上哪一堆。'; } return ''; }); lv.hidden = true; ui.tasks([{ text: '三项都点一遍', after: '三项都对上了', test: (W) => W.seen.a && W.seen.b && W.seen.c }], () => { fin = true; last = null; ui.root.querySelector('.tasks').hidden = ui.root.querySelector('p').hidden = true; const q = ui.eq(`P(B)=${T.a}+${T.b}<br>=0.009+0.099=0.108 <b>全概率公式</b>`), z = ui.eq(`P(A${I}B)=${K.frac(T.a, 'P(B)')}=${K.frac('0.009', '0.108')}≈<i>${pct(P1)}</i>`); q.classList.add('fin'); z.classList.add('fin'); ui.reveal(ui.p('这是<b>贝叶斯公式</b>，分母用全概率公式算。', 'sub')); }); },
      enter: (W) => { real(); floorPage(W, 'four', 'A'); } },
    { h: '再照一遍，信它吗？', min: 2,
      p: ['凑够十批，亮灯的有 1080 个，坏的 90 个。推灯架，再照一遍。'],
      say: '<b>先猜再推：</b>还亮着的里面，坏的占多少？互不影响时是 81/180=45%，因为第二遍的“本来”已经不是 1%，而是 8.3%。再换成“每次都一样”：同一块疤让机器两次都看错，第二遍等于没照。<b>收在一句：</b>重复同一种检查，不等于多了一份证据。现实多半在这两种之间。',
      ui: (ui) => { ui.buttons([{ text: '互不影响', on: (W) => redoB(W, false), active: (W) => !W.same }, { text: '每次都一样', on: (W) => redoB(W, true), active: (W) => W.same }]); ui.live((W) => (W.same ? '同一个苹果，第二次的结果总和第一次相同。' : '已经知道它是坏的（或好的），第一次亮不亮，不影响第二次。')); ui.live((W) => (W.sorted ? `还亮着 ${W.n.lit} 个，坏的 ${W.n.badLit} 个，占 <b>${pct(W.n.badLit / W.n.lit)}</b>` : '')); ui.tasks([{ text: '互不影响，再照一遍', after: `从 ${pct(P1)} 升到 ${pct(Sort.again())}`, test: (W) => W.done2[0] && W.tMove > 1 }, { text: '选“每次都一样”，再照', after: `还是 ${pct(P1)}，白照了`, test: (W) => W.done2[1] && W.tMove > 1 }], () => { ui.root.querySelector('p').hidden = true; ui.reveal(ui.p('现实里多在两者之间。换种查法更有用。', 'sub')); }); },
      enter: (W) => { W.done2 = [false, false]; scene('floor'); useSet('B'); W.pick = null; W.loop = null; W.hide = 0; W.dim = 0; redoB(W, false); lay('mix2', 0); if (W.mix < 1 || W.old !== 'floor') W.mix = 1; } },
    { h: '合上机器，想一想', min: 3,
      say: '一道一道出，画面里没有答案可找。<b>第 1 题</b>让学生先在纸上画两堆再选。<b>第 2 题</b>不谈具体病，只练怎么读一句话；这不是医疗建议，也别让学生带着“筛查没用”的印象离开：筛查把可能性大的人先挑出来，后面的复查才有的放矢。<b>第 3 题</b>回到第 6 页留下的问题。',
      ui: (ui) => { ui.quizzes([
        { q: '100 封邮件里有 20 封垃圾。过滤器拦下垃圾里的 90%，也误拦好邮件里的 10%。拦下的邮件里，垃圾占多少？', options: [{ t: '90%', why: '90% 是在垃圾里数的。拦下的里还有误拦的。' }, { t: '大约 69%', ok: true, why: '拦下 18 封垃圾、8 封好邮件，18÷26≈69%。垃圾本来就多，所以比苹果那批高。' }, { t: '20%，和拦之前一样', why: '20% 是拦之前的比例。拦下的这堆里，垃圾被挑得多，好邮件被挑得少。再想想。' }] },
        { q: '一项筛查针对很少见的情况。有人收到“需要复查”，怎样理解更合理？', options: [{ t: '筛查很准，所以多半就是了', why: '“有问题的多半查得出”和“查出的多半有问题”是两句话。没问题的人多，误报也会多。再想想。' }, { t: '更可能了，但没定论，该去复查', ok: true, why: '可能性升高了，所以复查值得做；它还不是结论。具体怎么办，听医生的。这道题只练怎么读概率，不是医疗建议。' }, { t: '多半是误报，不用管', why: '亮灯的苹果多半是好的，可坏的比例也从 1% 升到了 8.3%。这份提醒是有用的。再想想。' }] },
        { q: '坏苹果还是只占 1%。想让红灯更可信，改哪样最管用？', options: [{ t: '坏苹果 100% 都抓出来', why: '第 6 页试过：红灯堆里只多了 1 个坏的，99 个好的还在。再想想。' }, { t: '好苹果的误亮，从 10% 减到 1%', ok: true, why: `好的误亮从 99 个减到大约 10 个，坏的还有 9 个，红灯堆里坏的占到约 ${round(Sort.post(0.01, 0.9, 0.01) * 100)}%。` }, { t: '多照几批苹果', why: '批数多了，坏的和好的一起变多，比例不变。再想想。' }] },
      ]); },
      enter: (W) => { scene('shed'); W.run = false; let j = round(W.belt); while (W.A[j].lit) j++; K.stop(W); W.moving = false; if (W.mix < 1) K.to(W, { mix: 1 }, 0.5); if (j !== W.belt) K.to(W, { belt: j }, 0.8); } },
    { h: '十二个里，坏一个', min: 1, free: true,
      say: '回看当初的猜测。请两三个学生只用“在谁里面数”说清楚 90% 和 8.3% 的区别，听的人只问“在谁里面？”。<b>机器没用吗？</b>没照之前随手拿一个，100 个里才有 1 个坏的；亮了灯，12 个里就有 1 个。只看这 108 个，就能找到 10 个坏苹果里的 9 个，不用把 1000 个都切开。',
      ui: (ui) => { const g = K.mem('guess'); ui.p((g == null ? '' : g === 2 ? '你当初猜“比 1% 高，但不到一成”，对了。' : `你当初猜“${GUESS[g].split('，')[0]}”。`) + `红纸上，最左边一列是坏的：${nb(`${K.frac(9, 108)}=${K.frac(1, 12)}。`)}`); ui.p('红灯没白亮：坏的可能从 1% 升到 8.3%。只查这 108 个，就能找到 10 个坏的里的 9 个。'); ui.p('下次看到“准确率 90%”，追问两句：在谁里面数的？那种情况本来有多少？', 'sub'); },
      enter: (W) => { real(); const was = W.now === 'floor' && W.set === 'A'; floorPage(W, 'pile', 'A'); if (was) { W.hide = 0; K.to(W, { hide: 1 }, 0.8); } else W.hide = 1; } },
  ];
  SCENES.forEach((s, i) => { const f = s.enter; s.enter = (W, from) => {
    unsort(); W.page = i; W.gapWas = gapX(); W.run = W.moving = false; K.stop(W); W.mix = 1; if (i > 1) W.belt = round(W.belt); W.knife = 0; W.cut.all = false;     // 动作做到一半翻走，也从干净的样子开始
    if (i === 0 && from === SCENES.length - 1) { Object.assign(W, { belt: 0, passed: 1, reds: 1, sum: { cut: 0, bad: 0 } }); freshCut(0); }
    f(W, from);
  }; });

  /* ========== 主循环 ========== */
  const update = (W, dt) => {
    W.lamp = clamp(W.lamp + (lampOn() ? dt * 5 : -dt * 3.5)); W.tMove += dt;
    if (W.tMove < W.secMove + 0.8 + dt * 2) for (const a of W.L) { const t = clamp((W.tMove - a.d * min(1, W.secMove)) / W.secMove || 0), e = K.ease.io(W.secMove ? t : 1); a.x = lerp(a.fx, a.tx, e); a.y = lerp(a.fy, a.ty, e); }
    const f = gapX(); if (W.gapWas !== f) { W.gapWas = f; if (W.now === 'floor') lay(W.lay, 0, W.n); }       // 转屏后重新排
  };
  const DRAW = { shed: drawShed, bench: drawBench, floor: drawFloor };
  const draw = (W, S) => { const c = S.ctx; if (W.mix < 1 && W.old && W.old !== W.now) { W.out = true; DRAW[W.old](c, S, 1); W.out = false; } DRAW[W.now](c, S, W.mix); if (W.now === 'shed') { shade(c, S, W.mix, W.page ? 0.86 : 0.62); const h = S.rem * 5, g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, `rgba(22,11,6,${0.72 * W.mix})`); g.addColorStop(1, 'rgba(22,11,6,0)'); c.fillStyle = g; c.fillRect(0, 0, S.w, h); } };

  const begin = () => {
    K.lesson({
      setup: () => {
        const r = Sort.rng(5), dress = (o, i) => ({ ...o, kb: o.bad, kl: o.lit, v: floor(r() * 8), h: r() * 0.96, j: [r() - 0.5, r() - 0.5], x: 0, y: 0, tx: 0, ty: 0, fx: 0, fy: 0, d: 0, i });
        W = { page: 0, now: 'shed', old: null, mix: 1, belt: 0, moving: false, run: false, passed: 1, reds: 1, lamp: 1, knife: 0, sum: { cut: 0, bad: 0 }, p: 1, s: 90, n: C1, set: 'A', lay: 'mix', box: {}, tMove: 9, secMove: 0, dirty: 0, rev: 0, dim: 0, hide: 0, beam: null, beamA: 0, reach: 99, loop: null, loopT: 0, pick: null, term: '', seen: {}, same: false, sorted: false, done2: [false, false] };
        W.A = Sort.batch().map(dress); const cls = (a) => (a.lit ? 0 : 2) + (a.bad ? 0 : 1); [...W.A].sort((a, b) => cls(a) - cls(b) || a.i - b.i).forEach((a, i) => { a.rank = i; });
        const t = Sort.twice(), B = []; for (let i = 0; i < t.first.badLit; i++) B.push({ bad: true, lit: true, keep: i < t.badLit }); for (let i = 0; i < t.first.goodLit; i++) B.push({ bad: false, lit: true, keep: i < t.goodLit }); W.B = Sort.shuffle(B, Sort.SEED).map(dress); W.L = W.A; lay('mix', 0); freshCut(0); return W;
      },
      update, draw, scenes: SCENES,
    });
    K.handle({ label: '传送带上的苹果，按住往右拖', on: (W) => W.page === 0 && !W.run, at: (W, S) => { const r = shedAt(S); return { x: r.x + SHED.x * r.w, y: r.y + 0.745 * r.h }; }, r: (W, S) => shedAt(S).w * 0.055, start: () => { W.pull = 0; }, move: (x, y, W, S) => { const r = shedAt(S), d = (x - (r.x + SHED.x * r.w)) / (SHED.gap * r.w); if (d - W.pull > 0.55 && !W.moving) { W.pull += 1; advance(); } }, end: () => { if (!W.pull && !W.moving) advance(); }, key: (dx, dy) => { if (dx > 0 && !W.moving) advance(); } });
    K.handle({ label: '刀，往上推就切开。按向上键也可以', on: (W) => W.page === 2 && W.cut.n < CUT && !W.cut.all, at: (W, S) => { const k = knifeAt(S); return { x: k.x, y: k.tip + k.L * 0.72 }; }, r: (W, S) => knifeAt(S).L * 0.17, move: (x, y, W, S) => { if (W.cut.busy || W.cut.come < 1) return; const b = bench(S), k = knifeAt(S), a = b.ay + b.d * 0.74 + k.L * 0.72, z = b.ay - b.d * 0.62 + k.L * 0.72; W.knife = clamp((a - y) / (a - z)); if (W.knife > 0.8) doCut(false); }, end: () => { if (!W.cut.busy) { if (W.knife < 0.05) doCut(false); else K.to(W, { knife: 0 }, 0.3); } }, key: (dx, dy) => { if (dy < 0 && W.cut.come >= 1) doCut(false); } });
    K.handle({ label: '灯架，往右推，左右方向键也可以', on: (W) => (W.page === 3 || W.page === 7) && W.beam !== null && W.reach < 90 && W.mix > 0.9, at: (W, S) => ({ x: beamX(S), y: S.safe.y + S.safe.h * 0.5 }), r: (W, S) => S.rem * 1.7, move: (x, y, W, S) => { if (W.reach > 90) return; const s = S.safe, a = s.x + S.rem * 1.1, b = s.x + s.w - S.rem * 1.1; W.beam = clamp((x - a) / (b - a)); sweep(W); }, key: (dx) => { if (W.reach > 90) return; W.beam = clamp(W.beam + dx * 0.05); sweep(W); } });
  };
  // 底片先解开，再开课。哪张解不开也照样开
  const css = getComputedStyle(document.documentElement), names = ['shed', 'shedL', 'roll', 'top', 'big', 'paper', 'beam', 'board', 'cloth', 'knife', 'floor'];
  Promise.all(names.map((k) => new Promise((ok) => { const im = new Image(), blank = () => { const c = document.createElement('canvas'); c.width = c.height = 12; const x = c.getContext('2d'); x.fillStyle = '#4a3322'; x.fillRect(0, 0, 12, 12); IMG[k] = c; ok(); }; im.onload = () => { IMG[k] = im; ok(); }; im.onerror = blank; im.src = css.getPropertyValue('--art-' + k).trim().replace(/^["']|["']$/g, ''); }))).then(begin);
})();
