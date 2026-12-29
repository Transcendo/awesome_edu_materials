// 学习单和教案。写法见 tools/sheet.mjs 开头；生成：node tools/sheet.mjs restless-balance
export default (h) => {
  const Bal = h.model('Bal'), NO2 = 'NO<sub>2</sub>', N2O4 = 'N<sub>2</sub>O<sub>4</sub>', HOT = 45, HEAT = 8, END = 12.4;
  // 和课件同一个模型，只是用平均速率一小步一小步算，没有随机抖动。n 是单独的 NO2 个数
  const run = (n, c, sec) => { const dt = 1 / 500, out = []; for (let i = 0; i <= Math.round(sec / dt); i++) { const q = Bal.rates(n, c); out.push({ t: i * dt, n, m: (Bal.N - n) / 2, join: q.join, split: q.split }); n += 2 * (q.split - q.join) * dt; } return out; };
  const cold = run(Bal.N, 25, HEAT), warm = run(cold.at(-1).n, HOT, END - HEAT), at = (t) => cold[Math.round(t * 500)], r0 = Math.round;

  const plot = (x0, y0, kx, ky) => ({ x: (t) => x0 + t * kx, y: (v) => y0 - v * ky, curve(rows, key, from, o) { return h.path(rows.filter((_, i) => i % 25 === 0 || i === rows.length - 1).map((p, i) => `${i ? 'L' : 'M'}${this.x(p.t + from).toFixed(2)} ${this.y(p[key]).toFixed(2)}`).join(''), o); } });
  const table = (x, y, head, cw, times, name, vals, pt = 9.5) => h.rect(x, y, head + cw * times.length, 12, { w: 0.3, fill: '#fff' }) + h.line(x, y + 6, x + head + cw * times.length, y + 6, { w: 0.18 }) + times.map((_, i) => h.line(x + head + i * cw, y, x + head + i * cw, y + 12, { w: 0.18 })).join('') + h.text(x + head / 2, y + 3, '第几秒', { pt: 9.5 }) + h.text(x + head / 2, y + 9, name, { pt: 9.5 }) + times.map((t, i) => h.text(x + head + (i + 0.5) * cw, y + 3, t, { pt: 9.5 }) + h.text(x + head + (i + 0.5) * cw, y + 9, vals[i], { pt })).join('');
  const dash = { w: 0.5, dash: '1.8 1.2' }, base = 52.4, tall = 46.2;

  const rates = (all) => {
    const p = plot(11, base, 8, tall / 220), xe = p.x(END), times = [1, 2, 3, 4, 6, 8]; let g = '', s = '';
    for (let v = 20; v <= 220; v += 20) g += `M${p.x(0)} ${p.y(v).toFixed(2)}H${xe}`; for (let t = 1; t <= 12; t++) g += `M${p.x(t)} ${p.y(0)}V${p.y(220).toFixed(2)}`;
    s += h.path(g, { w: 0.2, grey: true }) + h.path(`M${p.x(0)} ${p.y(220)}V${p.y(0)}H${xe}`, { w: 0.4 });
    for (let v = 0; v <= 200; v += 40) s += h.text(p.x(0) - 1.6, p.y(v), v, { pt: 9, anchor: 'end' });
    for (let t = 0; t <= 12; t += 2) s += h.text(p.x(t), p.y(0) + 3.2, t, { pt: 9 }); s += h.text(xe + 1.2, p.y(0) + 3.2, '秒', { pt: 9 });
    s += h.text(p.x(0) - 9.6, 1.8, '每秒几对', { pt: 9.5, anchor: 'start' });
    s += h.line(p.x(HEAT), p.y(220) - 1.6, p.x(HEAT), p.y(0), { w: 0.4 }) + h.text(p.x(HEAT) + 5, 1.8, `水温突然升到 ${HOT} ℃`, { pt: 9.5 });
    s += p.curve(cold, 'join', 0, { w: 0.55 }) + [0, ...times].map((t) => h.dot(p.x(t), p.y(at(t).join), 0.7)).join('') + h.text(p.x(1) + 4.4, p.y(at(1).join) - 1.6, '合', { pt: 11, bold: true });
    s += table(p.x(1.35), p.y(205), 16, 5.8, times, '拆几对', times.map((t) => r0(at(t).split)));
    if (all) s += p.curve(cold, 'split', 0, dash) + times.map((t) => h.dot(p.x(t), p.y(at(t).split), 0.6)).join('') + h.text(p.x(1) + 2, p.y(at(1).split) + 3, '拆', { pt: 11, bold: true })
      + h.line(p.x(HEAT), p.y(at(HEAT).join), p.x(HEAT), p.y(warm[0].join), { w: 0.55 }) + p.curve(warm, 'join', HEAT, { w: 0.55 }) + p.curve(warm, 'split', HEAT, dash) + h.text(p.x(9.1), p.y(168), '拆', { pt: 11, bold: true }) + h.text(p.x(9.1), p.y(78), '合', { pt: 11, bold: true });
    return s;
  };
  const counts = (all) => {
    const p = plot(129.4, base, 5.5, tall / 600), xe = p.x(8), times = [1, 2, 4, 8]; let g = '', s = '';
    for (let v = 50; v <= 600; v += 50) g += `M${p.x(0)} ${p.y(v).toFixed(2)}H${xe}`; for (let t = 1; t <= 8; t++) g += `M${p.x(t)} ${p.y(0)}V${p.y(600).toFixed(2)}`;
    s += h.path(g, { w: 0.2, grey: true }) + h.path(`M${p.x(0)} ${p.y(600)}V${p.y(0)}H${xe}`, { w: 0.4 });
    for (let v = 0; v <= 600; v += 100) s += h.text(p.x(0) - 1.6, p.y(v), v, { pt: 9, anchor: 'end' });
    for (let t = 0; t <= 8; t += 2) s += h.text(p.x(t), p.y(0) + 3.2, t, { pt: 9 }); s += h.text(xe + 2.8, p.y(0) + 3.2, '秒', { pt: 9 });
    s += h.text(p.x(0) - 9.6, 1.8, '瓶里有几个', { pt: 9.5, anchor: 'start' });
    s += p.curve(cold, 'n', 0, { w: 0.55 }) + [0, ...times].map((t) => h.dot(p.x(t), p.y(at(t).n), 0.7)).join('') + h.text(p.x(5), p.y(at(5).n) - 3.4, 'NO₂', { pt: 11, bold: true });
    s += table(p.x(0.98), p.y(585), 11.4, 6.9, times, 'N₂O₄', times.map((t) => r0(at(t).m)), 9);
    if (all) s += p.curve(cold, 'm', 0, dash) + times.map((t) => h.dot(p.x(t), p.y(at(t).m), 0.6)).join('') + h.text(p.x(5), p.y(at(5).m) + 3.6, 'N₂O₄', { pt: 11, bold: true });
    return s;
  };
  const both = (all, k = 1) => h.svg(178, 57, rates(all) + counts(all), k);

  // 豆子：两个起点，搬几次、各剩几颗
  const seq = (a, b) => { const o = [[a, b]]; while (o.length < 5) { const q = Bal.beans(...o.at(-1)); o.push([q.a, q.b]); } return o; };
  const beans = h.svg(178, 18, [[50, 0], [0, 50]].map(([a, b], j) => { const x = j * 92.5, c = 25.5, w = 12, R = 6; return h.rect(x + 0.2, 0.2, c + w * 5 - 0.4, R * 3 - 0.4, { w: 0.35 }) + [1, 2].map((i) => h.line(x + 0.2, R * i, x + c + w * 5 - 0.2, R * i, { w: 0.18 })).join('') + [0, 1, 2, 3, 4].map((i) => h.line(x + c + i * w, 0.2, x + c + i * w, R * 3 - 0.2, { w: 0.18 })).join('') + ['搬了几次', '甲有几颗', '乙有几颗'].map((t, i) => h.text(x + c / 2, R * (i + 0.5), t, { pt: 10.5 })).join('') + [0, 1, 2, 3, 4].map((i) => h.text(x + c + (i + 0.5) * w, R / 2, i, { pt: 10.5 })).join('') + h.text(x + c + w / 2, R * 1.5, a, { pt: 11 }) + h.text(x + c + w / 2, R * 2.5, b, { pt: 11 }); }).join(''));
  const A = seq(50, 0), B = seq(0, 50), col = (s, i) => s.map((q) => q[i]).join('、');

  return {
    guess: { note: '颜色为什么不再变了？先选一个，猜错没关系', options: ['反应做完了', '反应停住了', '变到两种一样多，就停了', '还在进行，只是看不出来'] },
    see: {
      note: '第 1、2 步配合课件第 5 页，第 3 步配合第 7 页',
      steps: [
        '左图：照小表描点，用虚线画“拆”。约第{9}秒起两线贴住，每秒合{9}对、拆{9}对。',
        `右图：照小表画出 ${N2O4}。最后 ${NO2} 约{12}个，${N2O4} 约{12}个。一样多吗？{16}`,
        `左图右边：第 ${HEAT} 秒水温突然升高。<b>先猜</b>两条线怎么走，轻轻画上；看完课件再描清楚。`,
      ],
      figure: both(false),
    },
    say: { note: '用上“一样快”', ask: '瓶子里的颜色不再变了，反应停了吗？讲给没上这节课的人听。', lines: 2 },
    think: [
      { q: '一块缺了角的胆矾，吊在饱和硫酸铜溶液里。温度不变，水也没少，几天后角长齐了，质量却没变。这是怎么回事？', lines: 2 },
      { q: `H<sub>2</sub> + I<sub>2</sub> ⇌ 2HI，全是气体，只有碘是紫色。温度不变，体积压到一半，平衡移动吗？颜色怎么变？`, lines: 2 },
    ],
    home: { title: '停不下来的豆子', need: '50 颗豆子、一个搭档', text: '甲每次把自己那堆的一半搬给乙，乙<b>同时</b>把自己那堆的三分之一搬给甲，除不尽就四舍五入。堆不变以后，每次甲搬{12}颗，乙搬{12}颗。', figure: beans },

    plan: {
      fit: '高二化学，对应高中课标选择性必修 1 里化学平衡状态、温度和压强的影响。不算平衡常数。',
      time: '一节课 40 分钟，其中操作课件大约 24 分钟，其余时间在画和说。',
      need: '课件；每人一张学习单、一支铅笔。想当堂搬豆子，再给每两人备 50 颗豆子。',
      goal: '学生能说清：到了平衡，正、逆反应都没停，只是一样快；升温时两边都变快，只是快得不一样多。',
      schedule: [
        { min: 3, page: '1', do: '拖铜块。', ask: '颜色后来不变了。它停了吗？你怎么知道？', wait: '几种说法都有了。只收集，不评价。' },
        { min: 2, page: '2', do: '猜，填 ①。', ask: '举手统计，写在黑板角上。', wait: '每个人都选了。不公布答案。' },
        { min: 4, page: '3', do: '钻进瓶子。', ask: '看见了什么？退到瓶外，颜色变了吗？', wait: '说出“有的合，有的散开”。' },
        { min: 3, page: '4', do: '盯住一个分子。', ask: '下一次是合还是拆？总数为什么不变？', wait: '跟到它换过两次伙伴。' },
        { min: 9, page: '5', do: '数一数，画 ② 的第 1、2 步。', ask: '合为什么一开始最快？拆为什么从零开始？碰到一起以后是零吗？', wait: '自己说出“都不是零”“一样快，不是一样多”。全课最要紧的一页，别赶。' },
        { min: 3, page: '6', do: '从另一头开始。', ask: '右边这瓶几乎没颜色，最后会停在哪儿？', wait: '两瓶停在同一个颜色上。' },
        { min: 6, page: '7', do: '先猜，画第 3 步，再升温。', ask: '两条线都往上，还是一上一下？', wait: '看清两条都往上，再改自己的图。' },
        { min: 4, page: '8', do: '先猜，再压针筒。', ask: '刚压完和稳定以后，颜色各怎样？', wait: '说出“比刚压完浅，比原来深”。' },
        { min: 3, page: '9', do: '想三道题。', ask: '先说理由，再选。', wait: '错了先看解释，再选一次。' },
        { min: 3, page: '10', do: '写 ③，讲给同桌听。', ask: '谁改了主意？布置 ④ 和 ⑤。', wait: '每个人都开口讲过一遍。' },
      ],
      ideas: [
        { think: '平衡了，反应就停了', answer: `第 5 页：两条线贴到一起以后，停在每秒四十来对，没有掉到零。` },
        { think: '平衡就是两种一样多', answer: `第 5 页：那时约 280 个 ${NO2}、160 个 ${N2O4}，可是合和拆一样快。` },
        { think: '升温让一边变快，另一边变慢', answer: '第 7 页：两条线都往上跳，只是拆跳得更高。' },
        { think: '加压往合的方向走，颜色就变浅', answer: '第 8 页：比刚压完浅一点，可还是比原来深。' },
      ],
      board: [`2${NO2}（红棕色）⇌ ${N2O4}（无色）`, 'v<sub>正</sub> = v<sub>逆</sub> ≠ 0：一样快，不是一样多', '升温：两边都变快，吸热的一边快得更多'],
      answers: [
        { to: '①', a: '“还在进行，只是看不出来”。只统计，不批改，下课前让学生自己回头改。' },
        { to: '②', a: `第 1 步：写第 3 到第 6 秒都算对，每秒合、拆都是 ${r0(at(8).join)} 对左右。第 2 步：约 ${r0(at(8).n / 10) * 10} 个对 ${r0(at(8).m / 10) * 10} 个，不一样多；课件上写 280 个，也对。第 3 步：两条都往上跳，拆跳得更高，后来又贴住，停在每秒 ${r0(warm.at(-1).join / 10) * 10} 对左右。`, figure: both(true, 0.45) },
        { to: '③', a: `例：没停。${NO2} 一直在合，${N2O4} 一直在拆，只是一样快，合掉多少就拆回多少，所以颜色不变。` },
        { to: '④', a: '第 1 题：溶解和结晶都没停，一样快，所以质量不变；可是溶掉的和长出来的不在同一处，缺角就慢慢补齐了。<br>第 2 题：不移动。两边气体分子一样多，正、逆反应加快得一样多。碘的浓度加倍，紫色变深。' },
        { to: '⑤', a: `左表：甲 ${col(A, 0)}，乙 ${col(A, 1)}。右表：甲 ${col(B, 0)}，乙 ${col(B, 1)}。堆不变以后每次各搬 ${Bal.beans(...A[4]).x} 颗，手没停。两张表差一颗，是四舍五入造成的。` },
      ],
      short: '只上第 2、3、5、7、10 页，分别用 2、3、7、5、3 分钟。学习单做 ①②③，其余带回家。',
      care: [`${NO2} 有毒，这个实验只在屏幕上看，不要自己制备。课件把时间放慢了约七十万倍。`, '学习单上的数是同一个模型算的平均值；课件只跟踪 600 个，线会抖，差一些很正常。', '左图把升温当成一瞬间的事；课件里瓶子是慢慢热起来的，两条线张开得小一些。'],
    },
  };
};
