(() => {
  const { poly, blob, rect, put, haw, paper, guest } = Cut, S = K.S, ui = K.ui;
  let uid = 0; const mk = () => ({ k: uid++, x: null, y: null, d: 0 });
  // 摊子、盘子、草把、包装纸都在哪儿
  const geo = (S) => { const a = S.safe, W = K.W || {}, top = a.y + a.h * K.lerp(0.77, 0.54, W.desk === undefined ? 1 : W.desk), d = Math.min((a.h * 0.545) / 11.6, (a.w * 0.5) / 7.4, (a.w * 0.4) / 5.4); return { a, top, d, gap: Math.min(d * 2, (a.w * 0.52) / 5.2), tx: a.x + d * 0.9, ox: a.x + a.w * 0.79, oy: top - d * 2.2, cy: top + a.h * 0.105, mx: a.x + a.w * 0.3, my: top + a.h * 0.215, mw: a.w * 0.68, mh: a.h * 0.25 }; };
  const spot = { t: (g, i, s) => ({ x: g.tx + g.gap * i, y: g.top - g.d * (1.15 + (9 - s) * 0.99) }), o: (g, i, n) => { const per = n > 15 ? 6 : 5, rows = Math.ceil(n / per), r = Math.floor(i / per), c = i % per; return { x: g.ox + (c - (per - 1) / 2) * g.d * 1.04, y: g.oy + (r - (rows - 1)) * g.d * 1.02 + g.d * (rows > 2 ? 0.9 : 0.3) }; }, bt: (g, i, s) => ({ x: g.mx + g.d * (1 + s * 0.99), y: g.my + g.d * (1 + i * 1.3) }), bo: (g, i, n, t) => { const per = t ? 5 : 11, rows = Math.ceil(n / per), gap = Math.min(1.04, 3.1 / Math.max(1, rows - 1)); return { x: g.mx + g.d * ((t ? 12 : 1) + (i % per) * 1.04), y: g.my + g.d * (0.95 + Math.floor(i / per) * gap) }; }, messy: (g, i) => { const q = K.rng(40 + i * 7), c = i % 6, r = Math.floor(i / 6); return { x: g.a.x + g.a.w * 0.5 + (c - 2.5 + (q() - 0.5) * 0.55) * g.d * 2.1, y: g.top - g.d * 1.1 - (3 - r) * g.d * 1.85 + (q() - 0.5) * g.d * 0.9 }; } };
  const W0 = () => ({ tens: [], ones: [], bagT: [], bagO: [], out: [], messy: false, want: 0, kind: 0, nod: 0, drag: null, shake: 0, desk: 0 });
  let g;

  K.lesson({
    side: 'right',
    setup() {
      const W = W0();
      W.set = (t, o, want = 0, kind = 0, messy = false) => { const pool = [...W.tens.reduce((a, b) => a.concat(b), []), ...W.ones, ...W.bagT.reduce((a, b) => a.concat(b), []), ...W.bagO], take = () => pool.pop() || mk(); W.tens = Array.from({ length: t }, () => Array.from({ length: 10 }, take)); W.ones = Array.from({ length: o }, take); W.bagT = []; W.bagO = []; W.out = pool; W.want = want; K.to(W, { desk: want ? 1 : 0 }, 0.7); W.kind = kind; W.messy = messy; W.shut = false; W.drag = null; W.wrong = false; };
      W.now = () => ({ t: W.tens.length, o: W.ones.length }); W.val = () => Haws.value(W.now()); W.bag = () => W.bagT.length * 10 + W.bagO.length; W.done = () => W.want > 0 && W.bag() === W.want;
      W.tie = () => { if (W.ones.length < 10) { W.no(); return false; } W.messy = false; W.tens.push(W.ones.splice(W.ones.length - 10, 10)); W.tens[W.tens.length - 1].forEach((h, i) => (h.d = i * 0.045)); [0, 1, 2, 3].forEach((i) => K.tone(330 + i * 70, 0.09, { type: 'triangle', gain: 0.1, at: i * 0.08 })); return true; };
      W.split = () => { if (!W.tens.length) { W.no(); return false; } const s = W.tens.pop(); s.forEach((h, i) => (h.d = (9 - i) * 0.035)); W.ones.push(...s); [3, 2, 1, 0].forEach((i) => K.tone(330 + i * 70, 0.09, { type: 'triangle', gain: 0.1, at: (3 - i) * 0.07 })); W.splits = (W.splits || 0) + 1; return true; };
      W.giveT = () => { if (!W.tens.length || W.bag() + 10 > W.want) { W.no(); return; } W.bagT.push(W.tens.pop()); K.tone(520, 0.12, { type: 'triangle', gain: 0.12 }); W.check(); };
      W.giveO = () => { if (!W.ones.length || W.bag() + 1 > W.want) { W.no(); return; } W.bagO.push(W.ones.pop()); K.tone(620, 0.08, { type: 'triangle', gain: 0.1 }); W.check(); };
      W.check = () => { if (W.done()) { W.nod = 1; K.to(W, { nod: 0 }, 1.2, null, (t) => 1 - Math.cos(t * 12.6) * (1 - t)); } };
      W.no = () => { W.shake = 1; K.to(W, { shake: 0 }, 0.5); K.tone(190, 0.12, { type: 'triangle', gain: 0.1, to: 150 }); };
      W.set(0, 24, 0, 0, true);
      const live = () => !K.S.noDrag && K.W.play && !W.shut;
      const drop = (x, y) => { const G = geo(S); if (y > G.top + G.a.h * 0.1) return 'bag'; return x > G.a.x + G.a.w * 0.56 ? 'o' : 't'; };
      const start = (kind) => () => { const p = at[kind](); W.drag = { kind, x: p.x, y: p.y }; }, move = (x, y) => { if (W.drag) { W.drag.x = x; W.drag.y = y; } };
      const at = { t: () => { const G = geo(S), i = Math.max(0, W.tens.length - 1); return W.drag && W.drag.kind === 't' ? W.drag : { x: G.tx + G.gap * i, y: G.top - G.d * 5.6 }; }, o: () => { const G = geo(S); if (W.drag && W.drag.kind === 'o') return W.drag; const n = W.ones.length; return n ? (W.messy ? spot.messy(G, n - 1) : spot.o(G, n - 1, n)) : { x: G.ox, y: G.oy }; } };
      K.handle({ label: '拖动最外面的一串', r: () => geo(S).d * 1.7, at: at.t, on: () => live() && W.tens.length > 0 && !(W.drag && W.drag.kind === 'o'), start: start('t'), move, end: () => { const z = drop(W.drag.x, W.drag.y); W.drag = null; if (z === 'o') W.split(); else if (z === 'bag' && W.want) W.giveT(); }, key: (dx, dy) => { if (dx > 0) W.split(); else if (dy > 0 && W.want) W.giveT(); } });
      K.handle({ label: '拖动一颗散的山楂', r: () => geo(S).d * 1.1, at: at.o, on: () => live() && !W.messy && W.ones.length > 0 && !(W.drag && W.drag.kind === 't'), start: start('o'), move, end: () => { const z = drop(W.drag.x, W.drag.y); W.drag = null; if (z === 't') { if (W.ones.length >= 10) W.tie(); else W.no(); } else if (z === 'bag' && W.want) W.giveO(); }, key: (dx, dy) => { if (dx < 0) W.tie(); else if (dy > 0 && W.want) W.giveO(); } });
      return W;
    },
    update(W, dt) {
      g = geo(S); const go = (h, p, fast) => { if (h.x === null) { h.x = p.x; h.y = p.y; } if (h.d > 0) { h.d -= dt; return; } const k = 1 - Math.exp(-dt * (fast ? 26 : 8.5)); h.x += (p.x - h.x) * k; h.y += (p.y - h.y) * k; };
      const jig = W.shake ? Math.sin(W.shake * 30) * W.shake * g.d * 0.22 : 0, D = W.drag;
      W.tens.forEach((s, i) => { const held = D && D.kind === 't' && i === W.tens.length - 1; s.forEach((h, j) => go(h, held ? { x: D.x, y: D.y + (j - 4.5) * g.d * 0.99 } : { x: spot.t(g, i, j).x + jig, y: spot.t(g, i, j).y }, held)); });
      W.ones.forEach((h, i) => { const held = D && D.kind === 'o' && i === W.ones.length - 1, p = W.messy ? spot.messy(g, i) : spot.o(g, i, W.ones.length); go(h, held ? D : { x: p.x + jig, y: p.y }, held); });
      const small = Math.min(0.94, g.mw / (g.d * 17.4)); W.bs = small; W.bagT.forEach((s, i) => s.forEach((h, j) => { const p = spot.bt(g, i, j); go(h, { x: g.mx + (p.x - g.mx) * small, y: g.my + (p.y - g.my) * small }); })); W.bagO.forEach((h, i) => { const p = spot.bo(g, i, W.bagO.length, W.bagT.length); go(h, { x: g.mx + (p.x - g.mx) * small, y: g.my + (p.y - g.my) * small }); });
      W.out.forEach((h) => go(h, { x: -g.d * 4, y: h.y === null ? 0 : h.y })); W.out = W.out.filter((h) => h.x > -g.d * 2);
    },
    draw(W, S, G, t) {
      const c = S.ctx, { a, top, d } = g = geo(S), w = S.w, h = S.h, D = S.dpr;
      // 天、远山、雪：一层一层贴上去
      c.fillStyle = '#cfe3df'; c.fillRect(0, 0, w, h); put(c, blob(a.x + a.w * 0.86, a.y + a.h * 0.13, d * 1.5, d * 1.5, 22, 3, 0.02), '#f4c95d', 3);
      const hill = (y0, amp, f, ph, col, lift) => { const pts = [[-20, h + 20]]; for (let i = 0; i <= 26; i++) { const x = -20 + ((w + 40) * i) / 26; pts.push([x, y0 - amp * (0.5 + 0.5 * Math.sin(i * f + ph)) + (i % 2) * 2]); } pts.push([w + 20, h + 20]); put(c, pts, col, lift); };
      hill(top - a.h * 0.16, a.h * 0.15, 0.42, 1, '#a9cbc8', 4); hill(top - a.h * 0.06, a.h * 0.12, 0.6, 3.1, '#86b3b3', 5);
      // 小房子和树，远远的
      const house = (x, y, s, col, roof) => { put(c, rect(x - s, y - s * 1.1, s * 2, s * 1.4, 3), col, 3); put(c, [[x - s * 1.3, y - s], [x - s * 0.9, y - s * 1.8], [x + s * 0.9, y - s * 1.8], [x + s * 1.3, y - s]], roof, 3); c.fillStyle = '#fff6e2'; poly(c, [[x - s * 1.24, y - s * 1.12], [x - s * 0.9, y - s * 1.8], [x + s * 0.9, y - s * 1.8], [x + s * 1.24, y - s * 1.12], [x + s * 0.8, y - s * 1.3], [x, y - s * 1.2], [x - s * 0.7, y - s * 1.32]]); c.fill(); c.fillStyle = '#e8b04a'; c.fillRect(x - s * 0.55, y - s * 0.72, s * 0.4, s * 0.42); c.fillRect(x + s * 0.15, y - s * 0.72, s * 0.4, s * 0.42); };
      house(w * 0.07, top - a.h * 0.07, d * 1.5, '#d98e5f', '#5c6b73'); house(w * 0.53, top - a.h * 0.1, d * 1.25, '#e5c38f', '#8a4b3c'); house(w * 0.93, top - a.h * 0.09, d * 1.5, '#c8785a', '#4f6f74');
      hill(top + a.h * 0.02, a.h * 0.05, 0.5, 0.6, '#fbf7ec', 6);
      const q = K.rng(11); for (let i = 0; i < 46; i++) { const x = (q() * w + Math.sin(t * 0.5 + i) * 14 + w) % w, y = ((q() * 1.2 + t * (0.018 + q() * 0.02)) % 1.1) * h * 0.72, r = 2.5 + q() * 4; c.fillStyle = 'rgba(255,255,255,.92)'; poly(c, blob(x, y, r, r, 6, i + 1, 0.2)); c.fill(); }
      // 草把：串插在上面
      if (!W.messy && !W.shut) { const sl = a.x - d * 0.3, sw = Math.max(g.gap * 5.1, d * 6); put(c, rect(sl, top - d * 0.95, sw, d * 1.3, 5, 2), '#dcae52', 5); c.strokeStyle = '#b98634'; c.lineWidth = Math.max(1, d * 0.05); const qs = K.rng(9); c.beginPath(); for (let i = 0; i < 60; i++) { const x = sl + 4 + qs() * (sw - 24), y = top - d * 0.85 + qs() * d * 1.05; c.moveTo(x, y); c.lineTo(x + d * 0.5, y + (qs() - 0.5) * 3); } c.stroke(); [0.16, 0.5, 0.84].forEach((k, i) => put(c, rect(sl + sw * k - d * 0.13, top - d * 1.03, d * 0.26, d * 1.45, 8 + i), '#8c5a34', 2)); }
      // 盘子
      if (W.shut) { const x0 = a.x + a.w * 0.04, x1 = a.x + a.w * 0.96, pts = [[x0, top + d * 0.2]]; for (let i = 0; i <= 16; i++) { const q = i / 16; pts.push([K.lerp(x0, x1, q), top - d * (1.5 + 2.3 * Math.sin(q * Math.PI) ** 0.6 + 0.5 * Math.sin(q * 13))]); } pts.push([x1, top + d * 0.2]); put(c, pts, '#b3261e', 7); for (let i = 0; i < 13; i++) { const q = (i + 1) / 14, x = K.lerp(x0, x1, q), y = top - d * (i % 2 ? 0.75 : 1.5); if (!(i % 2) && (i < 2 || i > 10)) continue; put(c, [[x, y - d * 0.3], [x + d * 0.3, y], [x, y + d * 0.3], [x - d * 0.3, y]], '#fff6e2', 1); } }
      else if (!W.messy) { const pr = Math.min(d * 3.7, a.w * 0.245); put(c, blob(g.ox, g.oy - d * 0.05, pr, Math.min(d * 2.9, pr), 34, 12, 0.008), '#f8f2e4', 6); c.strokeStyle = '#3f8b8a'; c.lineWidth = d * 0.13; poly(c, blob(g.ox, g.oy - d * 0.05, pr * 0.91, Math.min(d * 2.9, pr) * 0.9, 34, 12, 0.008)); c.stroke(); }
      else { const bx = g.a.x + g.a.w * 0.5, bw = d * 14.4, bh = d * 8.6; put(c, rect(bx - bw / 2, top - bh, bw, bh, 14, 2), '#b98050', 7); put(c, rect(bx - bw / 2 + d * 0.4, top - bh + d * 0.4, bw - d * 0.8, bh - d * 0.7, 15, 2), '#f8f2e4', 2); }
      // 推车的前面板
      put(c, rect(-20, top + d * 0.2, w + 40, a.h * 0.17, 21, 2.2), '#2f7d7c', 8); put(c, rect(-20, top + d * 0.08, w + 40, d * 0.42, 22, 2), '#245f61', 4); put(c, rect(-20, top + a.h * 0.185, w + 40, h, 23, 2.4), '#e9d3ab', 5);
      // 牌子：几串、几颗
      const plate = (x, n, unit) => { const big = Math.min(a.h * 0.115, d * 3.1), bw = big * (n > 9 ? 2.5 : 1.9); put(c, rect(x - bw / 2, g.cy - big * 0.5, bw, big, 31, 1.5), '#fff6e2', 4); c.textBaseline = 'middle'; c.textAlign = 'right'; c.fillStyle = '#b3261e'; c.font = `${big * 0.8}px KeKai, serif`; c.fillText(n, x + big * (n > 9 ? 0.3 : 0.02), g.cy + big * 0.02); c.textAlign = 'left'; c.fillStyle = '#2e2a33'; c.font = `${big * 0.46}px KeKai, serif`; c.fillText(unit, x + big * (n > 9 ? 0.4 : 0.12), g.cy + big * 0.09); };
      if (W.shut) { const big = Math.min(a.h * 0.115, d * 3.1), x = a.x + a.w / 2; put(c, rect(x - big * 1.7, g.cy - big * 0.5, big * 3.4, big, 31, 1.5), '#fff6e2', 4); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#b3261e'; c.font = `${big * 0.62}px KeKai, serif`; c.fillText('收摊了', x, g.cy + big * 0.04); }
      else if (!W.messy) { plate(a.x + a.w * 0.24, W.tens.length, '串'); plate(g.ox, W.ones.length, '颗'); }
      // 客人和包装纸
      if (W.want) { const r = Math.min(a.w * 0.12, a.h * 0.13), nod = W.nod * Math.sin(t * 9); guest(c, a.x + r * 1.1, g.my + r * 1.1, r, W.kind, t % 4.2 < 0.14, nod); const s = W.bs || 1; put(c, rect(g.mx - d * 0.2, g.my - d * 0.15, Math.min(g.mw, d * 18.3 * s), Math.min(g.mh, d * 4.4), 27, 2), '#fffaf0', 5); if (!W.bagT.length && !W.bagO.length) { c.fillStyle = '#5c5048'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = `${Math.max(17, d * 1.25)}px KeKai, serif`; c.fillText(`请给我 ${W.want} 颗`, g.mx + d * 0.7, g.my + d * 1.5); } }
      if (!S.portrait) hill(h - S.rem * 4.3, S.rem * 0.7, 0.8, 2, '#fbf7ec', 7);
      // 竹签、山楂
      const stick = (s) => { const p = s[0], e = s[9], L = Math.hypot(e.x - p.x, e.y - p.y); if (L > d * 11 || L < d * 7.5) return; const ux = (e.x - p.x) / L, uy = (e.y - p.y) / L; c.strokeStyle = '#a8743f'; c.lineWidth = d * 0.17; c.lineCap = 'round'; c.beginPath(); c.moveTo(p.x - ux * d * 0.95, p.y - uy * d * 0.95); c.lineTo(e.x + ux * d * 1.3, e.y + uy * d * 1.3); c.stroke(); };
      W.tens.forEach(stick); W.bagT.forEach(stick); const H = (x, k) => x.x !== null && haw(c, x.x, x.y, (d / 2) * (k || 1), x.k);
      W.out.forEach((x) => H(x)); W.ones.forEach((x, i) => { if (!(W.drag && W.drag.kind === 'o' && i === W.ones.length - 1)) H(x); }); W.tens.forEach((s) => s.forEach((x) => H(x))); W.bagT.forEach((s) => s.forEach((x) => H(x, W.bs))); W.bagO.forEach((x) => H(x, W.bs)); if (W.drag && W.drag.kind === 'o' && W.ones.length) H(W.ones[W.ones.length - 1]);
      paper(c);
    },
    scenes: [
      { h: '一大把山楂，怎么一眼看出有多少？', p: '一颗一颗数，数着数着就乱了。每 10 颗穿一串，试试看。', min: 2, say: '先让学生看三秒，问大概有多少颗，再动手。等有人说出“两串，还有四颗”，再翻页。穿好以后，把整串拖回盘子也能拆开。',
        enter(W) { W.set(0, 24, 0, 0, true); W.play = true; },
        ui(ui, W) { ui.buttons([{ text: '穿一串', on: () => W.tie() }, { text: '拆一串', on: () => W.split() }]); ui.tasks([{ text: '穿到不能再穿', test: () => W.tens.length === 2 && W.ones.length === 4, after: '2 串 4 颗，就是 24 颗' }]); } },
      { h: '都是 3 和 2，差多少？', p: '左边数串，右边数颗。3 站在左边，是 3 串；站在右边，是 3 颗。', min: 2, say: '摆完 32 再摆 23。追问：32 里的 3，是 3 颗吗？等学生说出“是 3 串，30 颗”。',
        enter(W) { W.set(2, 4); W.play = true; },
        ui(ui, W) { const add = (t, o) => () => { const n = W.now(); n.t += t; n.o += o; if (n.t < 0 || n.o < 0 || (t > 0 && n.t > 5) || (o > 0 && n.o > 9)) return W.no(); const take = (from, k) => from.splice(from.length - k, k); if (t > 0) W.tens.push(Array.from({ length: 10 }, mk)); if (t < 0) W.out.push(...W.tens.pop()); if (o > 0) W.ones.push(mk()); if (o < 0) W.out.push(...take(W.ones, 1)); }; ui.buttons([{ text: '加一串', on: add(1, 0) }, { text: '减一串', on: add(-1, 0) }, { text: '加一颗', on: add(0, 1) }, { text: '减一颗', on: add(0, -1) }]); ui.tasks([{ text: '摆出 32 颗', test: () => W.tens.length === 3 && W.ones.length === 2, after: '32：3 串 2 颗' }, { text: '摆出 23 颗', test: () => W.tens.length === 2 && W.ones.length === 3, after: '23：2 串 3 颗' }]); } },
      { h: '小猫要 15 颗，摊上还剩几颗？', p: '摊上有 3 串 2 颗。先别动手，猜一猜。', min: 1, say: '只记下来，不说对错。选 23 的学生多半是这样想的：3 减 1 是 2，5 减 2 是 3。请他说说自己的道理。',
        enter(W) { W.set(3, 2, 15, 0); W.play = false; },
        ui(ui) { ui.guess('left', ['还剩 23 颗', '还剩 17 颗', '还剩 27 颗', '散的只有 2 颗，卖不了']); } },
      { h: '把 15 颗递给小猫', p: '散的只有 2 颗，不够 5 颗。想想办法。', min: 4, say: '让学生自己卡住一会儿，不要提醒“拆”。拖动也行，按钮也行。有人拆一串全给散的，也对，问他：15 颗散的和 1 串 5 颗，一样多吗？',
        enter(W) { W.set(3, 2, 15, 0); W.play = true; }, next: '继续',
        ui(ui, W) { serve(ui, W); ui.tasks([{ text: '正好给小猫 15 颗', test: () => W.done(), done: () => K.mem('served', 1), after: '小猫拿到 15 颗' }]); ui.live(() => (W.done() ? `摊上还剩 ${say(W.now())}，一共 <b>${W.val()}</b> 颗。` : `摊上现在有 ${say(W.now())}。`)); } },
      { h: '写下来，就是竖式', p: '几串写十位，几颗写个位。', min: 3, say: '每点一步，先看摊子，再看竖式。问：3 上面的小点是什么意思？等学生说出“这里有一串拆掉了”。',
        enter(W) { W.set(3, 2, 15, 0); W.play = false; W.step = 0; },
        ui(ui, W) { const box = K.h('div'); ui.el.append(box); const show = () => { const s = W.step; box.innerHTML = `<div class="col"><span></span><span><small>十位</small></span><span><small>个位</small></span><span></span><span class="${s > 0 ? 'dot' : ''}">3</span><span>2</span><span>−</span><span>1</span><span>5</span><span class="r"></span><span class="r">${s > 2 ? 1 : ''}</span><span class="r">${s > 1 ? 7 : ''}</span></div>`; }; show(); const txt = ui.p('2 减 5 不够减。', 'sub'), T = ['拆一串：3 串剩 2 串，2 颗变 12 颗。点个小点记住。', '先减颗：12 减 5，剩 7 颗。', '再减串：剩下的 2 串减 1 串，剩 1 串。答案是 17。这叫退位减法。'];
          const b = ui.buttons([{ text: '第 1 步', on: () => { if (W.step > 2) { W.set(3, 2, 15, 0); W.step = 0; show(); txt.textContent = '2 减 5 不够减。'; b.textContent = '第 1 步'; return; } if (W.step === 0) W.split(); if (W.step === 1) for (let i = 0; i < 5; i++) W.giveO(); if (W.step === 2) W.giveT(); txt.textContent = T[W.step]; W.step++; show(); ui.reveal(txt); b.textContent = W.step > 2 ? '再看一遍' : `第 ${W.step + 1} 步`; if (W.step > 2) K.done(); } }])[0]; } },
      { h: '小熊要 16 颗，可散的一颗也没有', p: '摊上正好 4 串。', min: 2, say: '40 减 16 是最容易写成 36 的题。让学生先说打算怎么做，再动手。',
        enter(W) { W.set(4, 0, 16, 1); W.play = true; },
        ui(ui, W) { serve(ui, W); ui.tasks([{ text: '正好给小熊 16 颗', test: () => W.done(), after: '小熊拿到 16 颗' }]); ui.live(() => (W.done() ? `摊上还剩 ${say(W.now())}：40 − 16 = <b>24</b>。` : `摊上现在有 ${say(W.now())}。`)); } },
      { h: '进货了：17 颗，再加 25 颗', p: '串归串，颗归颗，倒在一起。散的超过 10 颗了，该做什么？', min: 2, say: '这一页把加法和减法连起来：满十颗就穿，不够减就拆，是同一件事倒过来做。',
        enter(W) { W.set(3, 12); W.play = true; },
        ui(ui, W) { ui.buttons([{ text: '穿一串', on: () => W.tie() }, { text: '拆一串', on: () => W.split() }]); ui.tasks([{ text: '收拾好，散的不超过 9 颗', test: () => W.tens.length === 4 && W.ones.length === 2, after: '4 串 2 颗：17 + 25 = 42' }]); ui.p('穿一串，拆一串，总数变了吗？', 'sub'); } },
      { h: '收摊，想一想', min: 3, say: '题目里没有山楂可以数了。错了先看解释，再选一次。', enter(W) { W.set(0, 0); W.play = false; W.shut = true; },
        ui(ui) { ui.quizzes([
          { q: '53 − 27 = ？', options: [{ t: '34', why: '个位上是不是用 7 减了 3？客人要 7 颗，不能倒过来减。' }, { t: '26', ok: true, why: '拆一串：4 串 13 颗。13 减 7 剩 6，4 减 2 剩 2。' }, { t: '36', why: '拆掉的那一串，还算在里面吗？看看十位还剩几串。' }] },
          { q: '把一串拆成 10 颗散的，山楂的总数：', options: [{ t: '变多了', why: '看着多，是因为散开了。一串本来就是 10 颗，再想想。' }, { t: '没变', ok: true, why: '一串换 10 颗，一颗没多，一颗没少。所以才能放心地拆。' }, { t: '变少了', why: '拆的时候没有人拿走山楂，再想想。' }] },
          { q: '有人这样算：41 − 17 = 36。他错在哪儿？', options: [{ t: '个位上，他用 7 减了 1', ok: true, why: '摊上只有 1 颗散的，客人要 7 颗，不能倒过来减。应该拆一串：11 减 7 剩 4，答案是 24。' }, { t: '十位上，4 减 1 不是 3', why: '4 减 1 是 3，这一步没算错。再想想个位。' }, { t: '他没错', why: '摊上 41 颗，给出去 17 颗，还能剩 36 颗吗？' }] }]); } },
      { h: '摊子交给你了', p: '', min: 2, say: '回看当初的猜测。之后可以一直玩：同桌当客人报数，这边来卖。下课以后真的用小棒或豆子摆一次。', free: true,
        enter(W) { W.play = true; W.more(); },
        ui(ui, W) { const m = K.mem('left'); ui.p(m === 1 ? '你一开始就猜对了：剩 17 颗。现在你还能说出为什么。' : m == null ? '32 − 15 = 17：拆一串，就够减了。' : `你一开始猜的是“${['还剩 23 颗', '', '还剩 27 颗', '卖不了'][m]}”。拆一串，就够卖了，剩 17 颗。`); W.more = () => { const a = 21 + Math.floor(Math.random() * 30), b = 11 + Math.floor(Math.random() * (a - 15)); W.kind0 = ((W.kind0 || 0) + 1) % 3; W.q = [a, b]; W.set(Math.floor(a / 10), a % 10, Math.min(b, 29), W.kind0); W.q[1] = W.want; }; serve(ui, W); ui.live(() => (W.q ? `${W.q[0]} − ${W.q[1]} = ${W.done() ? `<b>${W.val()}</b>` : '？'}` : '')); ui.buttons([{ text: '下一位客人', on: () => W.more() }]); ui.nextStop(); } },
    ],
  });
  function say(n) { return n.t && n.o ? `${n.t} 串 ${n.o} 颗` : n.t ? `${n.t} 串` : `${n.o} 颗`; }
  function serve(ui, W) { const B = ui.buttons([{ text: '给一串', on: () => W.giveT() }, { text: '给一颗', on: () => W.giveO() }, { text: '拆一串', on: () => W.split() }, { text: '穿一串', on: () => W.tie() }]); B[0].parentNode.classList.add('slim'); }
})();
