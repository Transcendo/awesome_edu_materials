(() => {
  const S = K.S, ui = K.ui, A = Shadow, M = Boats;
  const copy = (s) => ({ a: s.a, b: s.b, hot: s.hot || 0 });
  const stage = () => { const r = S.rem; return S.portrait ? { x: 0, y: 3.2 * r, w: S.w, h: S.safe.y + S.safe.h + r * 1.6 - 3.2 * r } : { x: r, y: 3.1 * r, w: (S.panel ? S.panel.x : S.w) - r * 1.2, h: S.h - 7.2 * r }; };
  // 一船货怎么摆：象在左，石头在右堆成垛
  const pack = (s, w, big) => { const er = big ? w * 0.19 : w * (K.W.L.a > 2 || K.W.R.a > 2 || (K.W.start && K.W.start[0].a > 2) ? 0.108 : 0.135), gap = big ? 2.5 : 2.12, out = { ele: [], st: [] }, n = s.b, eW = s.a * er * gap, room = w * 0.84 - eW; let base = 1; while ((base * (base + 1)) / 2 < n) base++; const r = Math.min(w * 0.046, room / (2 * Math.max(base, 1))); const total = eW + (n ? base * 2 * r : 0); let x = -total / 2; for (let i = 0; i < s.a; i++) { out.ele.push({ x: x + er * 1.12, y: -er * 0.95, r: er }); x += er * gap; } let k = 0; for (let row = 0; row < base && k < n; row++) for (let i = 0; i < base - row && k < n; i++, k++) out.st.push({ x: x + r + i * 2 * r + row * r, y: -r * 0.92 - row * r * 1.72, r }); return out; };
  const txt = (L, R, x) => { const g = M.sign(L, R, x); return `${M.side(L)} <i>${g}</i> ${M.side(R)}`; };

  K.lesson({
    side: 'right',
    setup() {
      const W = { L: { a: 0, b: 0 }, R: { a: 0, b: 0 }, x: 4, one: false, dl: 0, dr: 0, cap: 15, mark: null, off: null, hide: false, pop: [] };
      W.to = (o) => { Object.assign(W, { one: false, cap: 15, mark: null, parts: null, hide: false, note: '', gone: 0, start: [copy(o.L), copy(o.R || { a: 0, b: 0 })], R: { a: 0, b: 0 } }, o); W.L = copy(o.L); W.R = copy(o.R || { a: 0, b: 0 }); W.pop = []; };
      W.again = () => { W.L = copy(W.start[0]); W.R = copy(W.start[1]); W.note = ''; };
      W.no = (m) => { W.note = m; W.bump = 1; K.to(W, { bump: 0 }, 0.5); K.tone(170, 0.14, { type: 'triangle', gain: 0.12, to: 130 }); };
      W.ok = (n = 1) => { W.note = ''; K.tone(300 + n * 60, 0.16, { type: 'triangle', gain: 0.13, to: 380 + n * 60 }); };
      W.take = (k, kind) => { const s = W[k]; if (s[kind] < 1) return W.no('这边没有了。'); s[kind]--; W.ok(); };
      W.add = (k, n) => { const s = W[k], v = s.b + n; if (v < 0 || v > 17) return W.no(''); s.b = v; W.ok(n > 0 ? 1 : 0); };
      W.both = (a, b) => { const r = M.both(W.L, W.R, a, b); if (!r) return W.no(a ? '有一边没有象可牵了。' : '有一边没有石头了。'); [W.L, W.R] = r; W.ok(2); };
      W.half = () => { const r = M.half(W.L, W.R); if (!r) return W.no('有东西是单数，分不成一样的两半。'); [W.L, W.R] = r; W.ok(3); };
      W.level = () => Math.abs(W.dl - W.dr) < 0.06 && M.sign(W.L, W.R, W.x) === '=';
      W.to({ L: { a: 1, b: 0 }, one: true, x: 9 }); return W;
    },
    update(W, dt) { const k = 1 - Math.exp(-dt * 4.5); W.dl += (M.weigh(W.L, W.x) - W.dl) * k; W.dr += (M.weigh(W.R, W.x) - W.dr) * k; W.cp = (W.cp || W.cap) + (W.cap - (W.cp || W.cap)) * k; },
    draw(W, S, G, t) {
      const c = S.ctx, g = stage(), one = W.one; A.drape(c, 0, 0, S.w, S.h); A.weave(c, g.x, g.y, g.w, g.h); c.save(); A.P(c, (k) => k.rect(g.x, g.y, g.w, g.h)); c.clip();
      // 远山、太阳，都是淡淡的影
      c.globalAlpha = 0.3; c.fillStyle = A.OCH; A.P(c, (k) => { k.moveTo(g.x, g.y + g.h); for (let i = 0; i <= 40; i++) { const q = i / 40; k.lineTo(g.x + q * g.w, g.y + g.h * (0.6 - 0.13 * Math.abs(Math.sin(q * 7 + 0.5)) - 0.03 * Math.sin(q * 23))); } k.lineTo(g.x + g.w, g.y + g.h); k.closePath(); }); c.fill(); c.globalAlpha = 1; const cs = Math.min(g.w, g.h) * 0.06; A.sun(c, g.x + g.w * 0.84, g.y + g.h * 0.17, cs * 1.15); A.cloud(c, g.x + g.w * 0.2 + Math.sin(t * 0.12) * cs * 0.7, g.y + g.h * 0.2, cs, 1); A.cloud(c, g.x + g.w * 0.68 + Math.sin(t * 0.1 + 2) * cs * 0.7, g.y + g.h * 0.25, cs * 0.8, -1);
      const ws = g.y + g.h * (S.portrait ? 0.82 : 0.83), w = one ? Math.min(g.w * 0.62, g.h * 0.86) : Math.min(g.w * 0.462, g.h * 0.84), H = w * 0.34, cx = g.x + g.w / 2, off = (W.gone || 0) * g.w * 1.1, X = one ? [cx] : [g.x + g.w * 0.257 + off, g.x + g.w * 0.743 + off], deck = (d) => ws - H * 0.8 + (d / W.cp) * H * 0.62, D = [W.dl, W.dr], bob = (i) => Math.sin(t * 1.1 + i * 0.0) * H * 0.008, Y = X.map((_, i) => deck(D[i]) + bob(i));
      // 两根桅杆顶上拉一根线
      if (!one && !W.gone) { const a = { x: X[0], y: Y[0] - w * 0.6 }, b = { x: X[1], y: Y[1] - w * 0.6 }, flat = W.level(), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; c.strokeStyle = flat ? A.GREEN : A.RED; c.lineWidth = Math.max(2.5, w * 0.011); A.P(c, (k) => { k.moveTo(a.x, a.y); k.lineTo(b.x, b.y); }); c.stroke(); c.setLineDash([5, 6]); c.strokeStyle = 'rgba(43,23,18,.45)'; c.lineWidth = 1.5; const hi = Math.min(a.y, b.y); if (!flat) { A.P(c, (k) => { k.moveTo(a.x, hi); k.lineTo(b.x, hi); }); c.stroke(); } c.setLineDash([]);
        const r = w * 0.115; A.skin(c, (k) => { for (let i = 0; i <= 48; i++) { const q = (i / 48) * K.TAU, e = r * (1 + 0.07 * Math.cos(q * 12)); i ? k.lineTo(mx + Math.cos(q) * e, my + Math.sin(q) * e) : k.moveTo(mx + e, my); } k.closePath(); }, flat ? A.GREEN : A.RED, 2); A.hole(c, (k) => k.arc(mx, my, r * 0.78, 0, 7)); c.fillStyle = A.INK; c.font = `${r * 1.45}px KeKai, serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(W.parts && W.hideSign ? '？' : M.sign(W.L, W.R, W.x), mx, my - r * 0.02); }
      X.forEach((x, i) => { const s = i ? W.R : W.L, y = Y[i], jig = W.bump ? Math.sin(W.bump * 28) * W.bump * w * 0.012 : 0; c.strokeStyle = 'rgba(43,23,18,.35)'; c.lineWidth = 2; A.P(c, (k) => { k.moveTo(x - w * 0.1, y + H * 0.5); k.lineTo(x - w * 0.22, g.y + g.h); }); c.stroke(); A.boat(c, x + jig, y, w, i ? A.OCH : A.GREEN, t + i);
        const p = pack(s, w, one); p.st.forEach((q, j) => { let col = '#8a6a48'; if (W.parts) { const a = W.parts[i]; col = j < a ? '#8a6a48' : A.GREEN; if (i && j >= a) col = A.OCH; } A.stone(c, x + jig + q.x, y + q.y, q.r, col); }); p.ele.forEach((q, j) => { A.elephant(c, x + jig + q.x - q.r * 0.25, y + q.y, q.r, Math.sin(t * 1.3 + j * 1.7 + i)); if (W.hide) { const e = q.r * 0.52; c.fillStyle = A.CLOTH; A.P(c, (k) => k.arc(x + q.x - q.r * 0.34, y + q.y - q.r * 0.48, e, 0, 7)); c.fill(); c.fillStyle = A.INK; c.font = `${e * 1.5}px KeKai, serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('x', x + q.x - q.r * 0.34, y + q.y - q.r * 0.52); } });
 });
      A.water(c, g.x, g.x + g.w, ws, g.y + g.h - ws, t); X.forEach((x, i) => A.rods(c, x, Y[i] + H * 0.5, w, g.y + g.h)); A.grain(c, g.x, g.y, g.w, g.h);
      if (W.mark !== null) { const x = X[0], m = Y[0] + (ws - deck(W.mark)), q = w * 0.34; [[A.INK, 0.026], ['#fff6df', 0.014]].forEach(([col, k]) => { c.strokeStyle = col; c.lineWidth = Math.max(4, w * k); c.lineCap = 'round'; A.P(c, (p) => { p.moveTo(x - q, m); p.lineTo(x + q, m); }); c.stroke(); }); c.strokeStyle = A.INK; c.lineWidth = 2; A.P(c, (p) => { p.moveTo(x + q, m); p.lineTo(x + w * 0.58, m - Math.max(15, S.rem)); }); c.stroke(); }
      if (W.mark !== null) { const x = X[0], m = Y[0] + (ws - deck(W.mark)), hit = Math.abs(m - ws) < 2.5, f = Math.max(15, S.rem); if (m < ws + H * 0.3) { c.fillStyle = A.INK; c.font = `${f}px KeKai, serif`; c.textAlign = 'left'; c.textBaseline = 'middle'; const lx = Math.min(x + w * 0.58, g.x + g.w - f * 3.7); c.fillStyle = A.CLOTH; c.fillRect(lx - f * 0.4, m - f * 1.75, f * 3.9, f * 1.5); c.fillStyle = hit && !W.L.a ? A.GREEN : A.RED; c.fillText(hit && !W.L.a ? '对齐了' : '刻痕', lx, m - f); } }
      A.fringe(c, g.x, g.y - 2, g.w, S.portrait ? S.rem * 0.7 : S.rem * 0.95); c.restore(); c.strokeStyle = '#4f1512'; c.lineWidth = S.rem * 0.3; c.strokeRect(g.x, g.y, g.w, g.h); c.strokeStyle = '#d99a3a'; c.lineWidth = 2; c.strokeRect(g.x - S.rem * 0.15, g.y - S.rem * 0.15, g.w + S.rem * 0.3, g.h + S.rem * 0.3);
    },
    scenes: [
      { h: '象太大，秤太小，怎么称？', p: '古书上说，有个孩子想出办法：让象上船，在水面碰到船的地方刻一道痕。接下来呢？', min: 3, say: '先别点，让学生接着往下说。等有人说出“换成别的东西，装到一样深”，再动手。石头一块算 1 份。',
        enter(W) { W.to({ L: { a: 1, b: 0 }, one: true, x: 9, mark: 9 }); },
        ui(ui, W) { ui.buttons([{ text: '象下船', on: () => { if (W.L.a) { W.L.a = 0; W.ok(); } } }, { text: '加一块石头', on: () => (W.L.a ? W.no('先请象下船。') : W.add('L', 1)) }, { text: '拿走一块', on: () => W.add('L', -1) }]); ui.live(() => W.note || (W.L.a ? '' : `船上有 ${W.L.b} 块石头。`)); ui.tasks([{ text: '让刻痕又碰到水面', test: () => !W.L.a && W.L.b === 9 && Math.abs(W.dl - 9) < 0.1, after: '一样深，就一样重：象和 9 块石头一样重' }]); } },
      { h: '8 + 4 = □ + 5', p: '方框里该填几？', min: 1, say: '这道题很多学生会填 12。只记下来。选 12 的学生，是把“=”当成“算出答案”；选 17，是把所有数都加了起来。',
        enter(W) { W.to({ L: { a: 0, b: 12 }, R: { a: 0, b: 5 }, parts: [8, 5] }); W.hideSign = true; }, leave(W) { W.hideSign = false; },
        ui(ui) { ui.guess('box', ['12', '7', '17', '不知道']); } },
      { h: '“=”是说，两边一样重', p: '左船 8 块加 4 块，右船先有 5 块。两根桅杆之间拉着一根线。', min: 3, say: '加到第 7 块，线平了。回头问：那 12 错在哪儿？如果方框填 12，右船就是 17 块，线会往哪边斜？可以真的加上去看看。',
        enter(W) { W.to({ L: { a: 0, b: 12 }, R: { a: 0, b: 5 }, parts: [8, 5], cap: 18 }); },
        ui(ui, W) { const e = ui.eq(''); ui.live(() => { e.innerHTML = `8 + 4 <i>${M.sign(W.L, W.R, 1)}</i> ${W.R.b - 5} + 5`; return ''; }); ui.buttons([{ text: '加一块', on: () => W.add('R', 1) }, { text: '拿走一块', on: () => (W.R.b > 5 ? W.add('R', -1) : W.no('')) }]); ui.tasks([{ text: '把线拉平', test: () => W.level(), after: '12 和 12，一样重。方框是 7' }]); } },
      { h: '小象重几份？', p: '一块石头算 1 份。小象不能单独称。想办法让左船只剩小象，线还是平的。', min: 4, say: '让学生先试只动一边，看见线斜了，自己改主意。小象的重量先不知道，就叫它 x。',
        enter(W) { W.to({ L: { a: 1, b: 3 }, R: { a: 0, b: 8 }, x: 5, hide: true }); },
        ui(ui, W) { line(ui, W); ui.buttons([{ text: '左边拿一块', on: () => W.take('L', 'b') }, { text: '右边拿一块', on: () => W.take('R', 'b') }, { text: '两边各拿一块', on: () => W.both(0, 1) }, { text: '重来', on: () => W.again() }]); ui.live(() => W.note); ui.tasks([{ text: '左船只剩小象，线是平的', test: () => W.L.a === 1 && !W.L.b && W.level(), after: '两边都减 3：x = 5' }]); } },
      { h: '两头一样重的小象', p: '2x + 3 = 11。先做什么，再做什么？', min: 3, say: '有人会先点“只留一半”，11 块分不开，正好问：那要先做什么？',
        enter(W) { W.to({ L: { a: 2, b: 3 }, R: { a: 0, b: 11 }, x: 4, hide: true }); },
        ui(ui, W) { line(ui, W); ui.buttons([{ text: '两边各拿一块', on: () => W.both(0, 1) }, { text: '两边都只留一半', on: () => W.half() }, { text: '重来', on: () => W.again() }]); ui.live(() => W.note); ui.tasks([{ text: '左船只剩一头小象', test: () => W.L.a === 1 && !W.L.b && W.level(), after: '先减 3，再除以 2：x = 4' }]); } },
      { h: '两条船上都有象，怎么办？', p: '石头可以两边一起拿。象也可以吗？', min: 4, say: '关键一步是“两边各牵走一头”。问：不知道象多重，为什么也能牵？因为牵走的两头一样重。',
        enter(W) { W.to({ L: { a: 3, b: 2 }, R: { a: 1, b: 10 }, x: 4, hide: true }); },
        ui(ui, W) { line(ui, W); ui.buttons([{ text: '各牵走一头象', on: () => W.both(1, 0) }, { text: '各拿一块石头', on: () => W.both(0, 1) }, { text: '两边都只留一半', on: () => W.half() }, { text: '重来', on: () => W.again() }]); ui.live(() => W.note); ui.tasks([{ text: '左船只剩一头象，右船只剩石头', test: () => W.L.a === 1 && !W.L.b && !W.R.a && W.level(), after: 'x = 4。代回去：14 = 14' }]); } },
      { h: '轮到你出题', p: '两边同加、同减一个数或式子，同乘、同除以一个数（不能除以 0），还是相等。', min: 4, say: '先想好藏几，再配象和石头。出题的人自己最清楚答案，同桌解完，点“揭开”对一对。这叫等式的性质。',
        enter(W) { W.mk = W.mk || { x: 3, a: 2, b: 1 }; W.make(); },
        ui(ui, W) { W.mk = W.mk || { x: 3, a: 2, b: 1 }; W.make = () => { const q = W.mk; W.to({ L: { a: q.a, b: q.b }, R: { a: 0, b: q.a * q.x + q.b }, x: q.x, cap: 24, hide: true }); }; const e = ui.eq(''), out = []; const set = (k) => (v) => { W.mk[k] = v; W.make(); W.made = (W.made || 0) + 1; }; out.push(ui.slider({ label: '小象重几份', min: 1, max: 6, step: 1, value: W.mk.x, on: set('x') })); out.push(ui.slider({ label: '几头小象', min: 1, max: 3, step: 1, value: W.mk.a, on: set('a') })); out.push(ui.slider({ label: '几块石头', min: 0, max: 5, step: 1, value: W.mk.b, on: set('b') })); ui.live(() => { e.innerHTML = `${M.side(W.L)} <i>=</i> ${M.side(W.R)}`; return ''; }); if (W.peek === undefined) W.peek = true; out[0].set(W.mk.x); const b = ui.buttons([{ text: W.peek ? '藏好，给同桌' : '揭开 x', on: () => { W.peek = !W.peek; out[0].set(W.mk.x); b.textContent = W.peek ? '藏好，给同桌' : '揭开 x'; out.forEach((o) => { o.input.parentNode.hidden = !W.peek; }); K.done(); } }])[0]; out.forEach((o) => { o.input.parentNode.hidden = !W.peek; }); } },
      { h: '船开走了，想一想', min: 3, say: '三道题都没有船可以看了。答错的学生，请他画两条船。', enter(W) { W.to({ L: { a: 1, b: 0 }, R: { a: 0, b: 4 }, x: 4, hide: true }); K.to(W, { gone: 1 }, 2.6); }, leave(W) { K.stop(W); W.gone = 0; },
        ui(ui) { ui.quizzes([
          { q: '解 3x + 4 = 19，第一步做什么最省事？', options: [{ t: '两边都减 4', ok: true, why: '3x = 15，再两边都除以 3，x = 5。代回去，15 + 4 = 19。' }, { t: '左边减 4，右边不动', why: '只有左船变轻，线就斜了。再想想。' }, { t: '右边减 4，左边除以 3', why: '两边做的不是同一件事，线还能平吗？' }] },
          { q: 'x − 5 = 7，x 是多少？', options: [{ t: '2', why: '代回去：2 − 5 是 7 吗？' }, { t: '12', ok: true, why: '两边都加 5，x = 12。代回去，12 − 5 = 7。' }, { t: '−2', why: '代回去，−2 − 5 = −7，不是 7。两边都该加 5。' }] },
          { q: '“3 + 4 = 7 + 2 = 9”，这样写对吗？', options: [{ t: '对，一步步算下来的', why: '“=”两边要一样重。3 + 4 和 7 + 2 一样重吗？' }, { t: '不对，3 + 4 和 7 + 2 不相等', ok: true, why: '一边 7，一边 9，线是斜的。应该分两行写：3 + 4 = 7，7 + 2 = 9。' }, { t: '不对，答案算错了', why: '9 没有算错，毛病在中间那个“=”。再想想。' }] }]); } },
      { h: '两边一样，就画一个“=”', p: '', min: 1, say: '回看第 2 页的猜测。布置：在家找一样不好直接称的东西，想想怎么换着称。',
        enter(W) { W.to({ L: { a: 1, b: 0 }, R: { a: 0, b: 4 }, x: 4, hide: true }); },
        ui(ui) { const m = K.mem('box'); ui.p(m === 1 ? '8 + 4 = □ + 5，你一开始就填对了：7。' : m == null ? '8 + 4 = □ + 5，方框是 7：两边都是 12。' : `8 + 4 = □ + 5，你当初选的是“${['12', '', '17', '不知道'][m]}”。现在你知道了，是 7：两边都是 12。`); ui.p('今天试一次换着称：一块橡皮和几枚一元硬币一样重？用衣架和两个袋子，自己做一杆秤。'); ui.p('“置象大船之上，而刻其水痕所至。”——《三国志》', 'sub'); ui.nextStop(); } },
    ],
  });
  function line(ui, W) { const e = ui.eq(''); ui.live(() => { const h = txt(W.L, W.R, W.x); if (e.h !== h) { e.innerHTML = e.h = h; e.className = 'eq' + (M.sign(W.L, W.R, W.x) === '=' ? '' : ' bad'); } return ''; }); }
})();
