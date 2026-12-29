// 学习单和教案。写法见 tools/sheet.mjs 开头；生成：node tools/sheet.mjs why-ships-float
export default (h) => {
  const F = h.model('Float'), K = 0.95, TW = 40 * K, WH = 28 * K, C = 3.7, N = 5;      // K：1 厘米在纸上是几毫米；缸宽 40、水深 28 厘米，和课件一样。C：一格的边长，一格是 N 牛
  const r1 = (x) => Math.round(x * 10) / 10;
  // 三种情形：形状、重、底离缸底多高、浮力，全由 model.js 算
  const LUMP = F.hull(0), SHIP = F.hull(1, 1), CASES = [[LUMP, F.IRON, 0], [SHIP, F.IRON, 0], [SHIP, F.IRON + 2 * F.CRATE, 2]].map(([o, weight, crates]) => {
    const d = F.draught(o, weight), deep = d === null ? o.h : d; return { o, weight, crates, sunk: d === null, deep, lift: F.push(F.volume(o, deep)) };
  });
  CASES.forEach((c) => { c.rest = c.weight - c.lift; });

  const panel = (i, x, done) => {
    const { o, weight, crates, sunk, deep, lift, rest } = CASES[i], wy = 12.4, by = wy + WH, cx = x + TW / 2, y0 = sunk ? by : wy + deep * K;       // y0：东西的底
    const P = (dx, up) => `${(cx + dx * K).toFixed(3)} ${(y0 - up * K).toFixed(3)}`, half = (up) => o.width(up) / 2;
    let s = '';
    // 水：几排短横线，东西挡住的地方用白色盖掉
    for (let j = 1; j < 6; j++) for (let k = 0; k < 6; k++) { const a = x + 2.5 + k * 6.1 + (j % 2 ? 0 : 3); if (a + 3 < x + TW - 1) s += h.line(a, wy + j * 4.6, a + 3, wy + j * 4.6, { w: 0.16, grey: true }); }
    s += h.line(x, wy, x + TW, wy, { w: 0.35 });
    const outer = `M${P(-half(0), 0)}L${P(half(0), 0)}L${P(half(o.h), o.h)}L${P(-half(o.h), o.h)}Z`, wet = `M${P(-half(0), 0)}L${P(half(0), 0)}L${P(half(deep), deep)}L${P(-half(deep), deep)}Z`;
    s += h.path(outer, { fill: '#fff', stroke: '#fff', w: 0.2 });
    if (done) s += h.hatch(wet, [cx - TW / 2, y0 - deep * K, TW, deep * K], { gap: 1.1, w: 0.3 });
    if (sunk) s += h.path(outer, { w: 0.5 });
    else {
      const t = o.t, k = Math.hypot(o.h, (o.a - o.b) / 2) / o.h;
      s += h.path(`M${P(-half(0), 0)}L${P(half(0), 0)}L${P(half(o.h), o.h)}L${P(half(o.h) - t * k, o.h)}L${P(half(t) - t * k, t)}L${P(-half(t) + t * k, t)}L${P(-half(o.h) + t * k, o.h)}L${P(-half(o.h), o.h)}Z`, { fill: '#000', w: 0.12 });
      s += h.line(cx - (half(deep) - 1) * K, wy, cx + (half(deep) - 1) * K, wy, { w: 0.25, dash: '0.9 1' });
      for (let j = 0; j < crates; j++) { const a = cx + (j ? 0.2 : -4.6) * K, b = y0 - (t + 4.4) * K; s += h.rect(a, b, 4.4 * K, 4.4 * K, { w: 0.35 }) + (done ? '' : h.text(a + 2.2 * K, b + 2.2 * K, '货', { pt: 9 })); }
    }
    s += h.path(`M${x} ${wy - 1.6}V${by}H${x + TW}V${wy - 1.6}`, { w: 0.7 });
    // 力：从圆点画起。沉底时，缸底托着的力接在浮力上面
    const gx = x + TW + 3.6, gy = 7.2, mx = gx + 2 * C, my = gy + 6 * C, L = (f) => (f / N) * C, ar = (a, b, w) => h.arrow(mx, a, mx, b, { w, head: Math.min(2.4, Math.abs(b - a)) });
    s += h.grid(gx, gy, 4, 12, C) + h.dot(mx, my, 0.85);
    if (done || i === 0) s += ar(my, my + L(weight), 0.7);
    if (i === 0 && !done) s += h.circle(mx + 2.6, my + L(weight) / 2, 1.95, { w: 0, fill: '#fff', stroke: '#fff' }) + h.text(mx + 2.6, my + L(weight) / 2, '重', { pt: 10.5 });
    if (done) s += ar(my, my - L(lift), 0.7) + (sunk ? ar(my - L(lift), my - L(lift) - L(rest), 0.35) + h.rect(mx + 2, my - 11, 4.8, 22, { w: 0, fill: '#fff', stroke: '#fff' }) + [['托', -L(lift) - L(rest) / 2], ['浮', -L(lift) / 2], ['重', L(weight) / 2]].map(([w, d]) => h.text(mx + 4.4, my + d, w, { pt: 13 })).join('') : '');
    const title = ['甲：实心铁块', '乙：拉成了船', '丙：装两箱货'][i];
    if (done) return s + h.text(cx, 3, '甲乙丙'[i], { pt: 16 });
    s += h.text(cx, 2.6, title, { pt: 11.5 });
    const ask = (a, y, w, len) => h.text(a, y, w, { pt: 10.5, anchor: 'start' }) + h.line(a + w.length * 3.72 + 0.5, y + 2.1, a + w.length * 3.72 + 0.5 + len, y + 2.1, { w: 0.25, grey: true }) + h.text(a + w.length * 3.72 + 1 + len, y, '牛', { pt: 10.5, anchor: 'start' });
    return s + ask(x, 44.2, '重', 9) + ask(x + 18.6, 44.2, '浮力', 8) + ask(x, 50.6, '缸底托', 9);
  };
  const PW = TW + 3.6 + 4 * C, GAP = (178 - 0.8 - 3 * PW) / 2, three = (done, k, H) => h.svg(178, H, [0, 1, 2].map((i) => panel(i, 0.4 + i * (PW + GAP), done)).join(''), k);
  const boats = h.svg(178, 25, ['第一条船', '改一改，第二条船', '捏紧的锡纸团'].map((t, i) => { const x = 0.2 + i * 60.3; return h.rect(x, 0.2, 57, 24.6, { w: 0.3 }) + h.text(x + 2, 3.4, t, { pt: 10, anchor: 'start', grey: true }) + (i < 2 ? h.text(x + 32.6, 21.4, '装了', { pt: 10.5, anchor: 'start' }) + h.line(x + 40.6, 23.3, x + 50.6, 23.3, { w: 0.25, grey: true }) + h.text(x + 51.2, 21.4, '枚', { pt: 10.5, anchor: 'start' }) : h.text(x + 23, 21.4, '浮还是沉？', { pt: 10.5, anchor: 'start' }) + h.line(x + 42.6, 23.3, x + 55, 23.3, { w: 0.25, grey: true })); }).join(''));
  const num = (i) => { const c = CASES[i]; return `重 ${c.weight}，浮力 ${r1(c.lift)}，缸底托 ${r1(c.rest)}`; };

  return {
    guess: { note: '铁船凭什么不沉？先选一个，猜错没关系', options: ['船里有空气，空气是往上跑的', '船太大了，水压不住它', '船底宽，把重摊开了', '船推开的水特别多'] },
    see: {
      note: '配合课件第 3、4、5、7 页',
      steps: [
        '按空桶：桶上的表和罐下的秤，两个数总是{17}；全没进水里再往下按，数{17}。',
        '水面以下，被铁块或船占住的地方涂上斜线，船里空着的也算。这就是<b>推开的水</b>。',
        '在格子里画力，从圆点画起，一格是 5 牛：重向下，浮力向上，缸底托的力接在浮力上面。再把数写在图下。甲的重已经画好了。',
        '从甲到乙，铁变多了吗？{14}变多的是{30}。',
      ],
      figure: three(false, 1, 53),
    },
    say: { note: '说到“推开的水有多重”，就说清楚了', start: '铁钉沉了，几万吨的铁船却浮着，是因为', lines: 2 },
    think: [
      { q: '一杯水满到杯口，上面浮着一块冰。冰慢慢化完，水会溢出来吗？为什么？', lines: 2 },
      { q: '空油桶每个最多推开 50 牛的水，桶重不算。扎筏子托起 520 牛的人，至少几个？', lines: 2 },
    ],
    home: { title: '用锡纸造一条船', need: '两张一样大的锡纸、硬币、一盆浅水、一位大人', text: '折成船，一枚一枚放硬币，放到它沉。画下船，改一改再试。另一张捏成紧紧的团，放下去。', figure: boats },

    plan: {
      fit: '初中八年级下册“浮力”一章，放在学阿基米德原理的前后都行。要先知道重力，知道力有大小和方向。',
      time: '一节课 40 分钟，课件本身大约 22 分钟，其余时间在画和说。',
      need: '课件；每人一张学习单、铅笔、直尺。想当堂做锡纸船，再备锡纸、硬币、浅水盆和抹布。',
      goal: '学生能说清：东西推开的水有多重，水就用多大的力托它；铁船不沉，是因为它推开的水和船一样重。',
      schedule: [
        { min: 3, page: '1', do: '扔铁钉。', ask: '钉子多重，船多重？谁沉了？', wait: '把学生的疑问原样写在黑板上。' },
        { min: 3, page: '2', do: '猜，填 ①。', ask: '选“空气”的：空气托得动 6 万吨吗？', wait: '每个人都选了。先不说答案。' },
        { min: 6, page: '3', do: '按空桶，填 ② 的第 1 步。', ask: '一人慢慢按，一人报数。', wait: '说出“两个数一样”，再讲原理。' },
        { min: 9, page: '4', do: '拉开铁块，画甲和乙。', ask: '盯住罐里的水和红线。铁变轻了吗？变的是什么？', wait: '说出“重没变，推开的水变多了”。全课最重要的一页，别赶。' },
        { min: 6, page: '5', do: '装货，画丙。', ask: '再放一箱，罐里会到几牛？第四箱呢？', wait: '每次都先说数，再放。' },
        { min: 3, page: '6', do: '开到海里。', ask: '海水重一点，船会升高还是往下沉一点？', wait: '说出“浮力没变，少推开一些就够了”。' },
        { min: 3, page: '7', do: '剪断绳子，再看甲。', ask: '沉了的铁，有没有浮力？', wait: '说出“有，2.5 牛”，甲的数都填对。' },
        { min: 3, page: '8', do: '收起手，想三道题。', ask: '选得不一样的，互相说理由。', wait: '错了先看解释，再选一次。' },
        { min: 4, page: '9、10', do: '写 ③，讲给同桌听。', ask: '谁改了主意？④⑤ 带回家。', wait: '每个人都讲过一遍。' },
      ],
      ideas: [
        { think: '船里有空气，空气把船提起来', answer: '第 8 页第 3 题：托着船的是外面的水，空气只是帮船占住地方。' },
        { think: '重的沉，轻的浮', answer: '第 4 页：铁还是重 20 牛，拉开就浮。' },
        { think: '沉了就是没有浮力', answer: '第 7 页：铁块全没进水里，秤上少了 2.5 牛，和推开的水一样重。' },
      ],
      board: ['浮力 = 排开的水的重（阿基米德原理）', '漂着：浮力 = 重', '沉底：浮力比重小，剩下的由缸底托着'],
      answers: [
        { to: '①', a: '“船推开的水特别多”。只统计，不批改，下课前让学生自己回头改。' },
        { to: '②', a: `第 1 步：一样；不变。<br>第 2、3 步：见右图，单位都是牛。<br>甲：${num(0)}。<br>乙：${num(1)}。<br>丙：${num(2)}。<br>第 4 步：没有；变多的是推开的水，写浮力也对。`, figure: three(true, 0.52, 52.4) },
        { to: '③', a: '例：船推开了一大块水，这块水和整艘船一样重，所以托得住；铁钉推开的水比铁钉轻，托不住。' },
        { to: '④', a: '第 1 题：不会。冰浮着，推开的水和冰一样重；冰化成的水也和冰一样重，正好填满原来占住的地方。<br>第 2 题：11 个。50 牛的水就是 5 升，说的是家用的小油桶。520÷50 = 10.4，10 个不够。这时桶几乎全在水下，真做还得多加几个。' },
        { to: '⑤', a: '做法也在课件第 10 页，没有标准答案。把船压沉的那一枚不算。船边折得高、肚子大的，能多推开水，装得就多。捏紧的团会沉；要是浮着，说明里面还空着。' },
      ],
      short: '只上第 2、3、4、7、9 页，分别用 2、5、8、3、2 分钟。学习单做 ①、② 的甲和乙、③，其余带回家。',
      care: ['课件里说的“重”就是重力，“推开的水”就是课本上“排开的水”，写作业时用课本的说法。', '锡纸船用浅盆，放在稳的桌子上，旁边有大人，洒出来的水马上擦干。筏子那道题只在纸上算，不要下水试。', '缸底托的力接在浮力上面画，是为了看出两个合起来和重一样长。写作业时，几个力都从同一点画起。', '图里的缸和铁是按比例画的切面，前后都当作 12 厘米宽；数取到一位小数。'],
    },
  };
};
