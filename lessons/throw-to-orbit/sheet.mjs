// 学习单和教案。写法见 tools/sheet.mjs 开头；生成：node tools/sheet.mjs throw-to-orbit
export default (h) => {
  const Orbit = h.model('Orbit'), D = Math.PI / 180, f1 = (x) => (Math.round(x * 10) / 10).toFixed(1);
  const SPEEDS = [3, 5, 7.9, 10], DROP = Orbit.fall();        // 第 1 种替学生画好；DROP：第一秒往下掉几米

  // 左：只看第一秒。横 1 格 1 千米，竖 1 格 1 米，地面由 model.js 的 bend 算
  const KX = 10, KY = 3.6, X0 = 16, TOP = 8, FLAT = TOP + DROP * KY, END = 10.4;
  const gx = (km) => X0 + km * KX, ground = (km) => FLAT + Orbit.bend(km) * KY;
  const line = (from, to, dy = 0) => Array.from({ length: 61 }, (_, i) => { const x = from + ((to - from) * i) / 60; return `${i ? 'L' : 'M'}${gx(x).toFixed(2)} ${(ground(x) + dy).toFixed(2)}`; }).join('');
  const back = (from, to, dy) => Array.from({ length: 61 }, (_, i) => { const x = to - ((to - from) * i) / 60; return `L${gx(x).toFixed(2)} ${(ground(x) + dy).toFixed(2)}`; }).join('');
  const flight = (v) => h.path(Array.from({ length: 31 }, (_, i) => { const t = i / 30; return `${i ? 'L' : 'M'}${gx(v * t).toFixed(2)} ${(TOP + Orbit.fall(Orbit.R, t) * KY).toFixed(2)}`; }).join(''), { w: 0.45 }) + h.dot(gx(v), FLAT, 1.1);
  const first = (all) => {
    let s = '', g = '';
    for (let k = 0; k <= 10; k++) g += `M${gx(k)} ${TOP}V${ground(k).toFixed(2)}`;
    for (let m = 1; m <= 4; m++) g += `M${gx(0)} ${(FLAT - m * KY).toFixed(2)}H${gx(END)}`;
    for (let m = 1; m <= 8; m++) { const x = Math.sqrt((Orbit.R + m / 1000) ** 2 - Orbit.R ** 2); g += `M${gx(x).toFixed(2)} ${(FLAT + m * KY).toFixed(2)}H${gx(END)}`; }
    s += h.path(g + `M${gx(0)} ${TOP}H${gx(END)}`, { w: 0.2, grey: true });
    s += h.line(gx(0), FLAT, gx(END), FLAT, { w: 0.4, dash: '2 1.4' });
    s += h.hatch(line(0, END) + back(0, END, 2.4) + 'Z', [X0, FLAT, END * KX, 40]) + h.path(line(0, END), { w: 0.6 });
    s += h.hatch(`M${X0 - 2.6} ${TOP}H${X0}V${FLAT + 2.4}H${X0 - 2.6}Z`, [X0 - 2.6, TOP, 2.6, FLAT - TOP + 2.4]) + h.line(X0, TOP, X0, FLAT, { w: 0.6 }) + h.line(X0 - 2.6, TOP, X0, TOP, { w: 0.6 });
    s += h.text(6.2, (TOP + FLAT) / 2, f1(DROP) + ' 米', { pt: 10 });
    for (let k = 0; k <= 10; k += 1) s += h.text(gx(k), 4.6, k, { pt: 9 });
    s += h.text(122.6, 4.6, '千米', { pt: 9 });
    SPEEDS.forEach((v, i) => { if (all || !i) s += flight(v); });
    s += h.dot(X0, TOP - 0.4, 1.1);
    const tx = 0.3, ty = 41, c0 = 33, cw = 11, rh = 7;
    s += h.rect(tx, ty, c0 + cw * 4, rh * 2, { w: 0.35 }) + h.line(tx, ty + rh, tx + c0 + cw * 4, ty + rh, { w: 0.2 }) + SPEEDS.map((_, i) => h.line(tx + c0 + i * cw, ty, tx + c0 + i * cw, ty + 2 * rh, { w: 0.2 })).join('');
    s += h.text(tx + c0 / 2, ty + rh / 2, '一秒飞几千米', { pt: 10 }) + h.text(tx + c0 / 2, ty + rh * 1.5, '这时离地几米', { pt: 10 });
    SPEEDS.forEach((v, i) => { const x = tx + c0 + (i + 0.5) * cw; s += h.text(x, ty + rh / 2, v, { pt: 11 }); if (all || !i) s += h.text(x, ty + rh * 1.5, f1(Orbit.bend(v)), { pt: 11 }); });
    return s;
  };

  // 右：八步绕一圈。每步先沿切线走到下一条半径上，再朝地心掉回圈上
  const ring = (all) => {
    const x = 152.5, y = 31, r = 17, far = r / Math.cos(45 * D), at = (k, q) => [x + q * Math.sin(k * 45 * D), y - q * Math.cos(k * 45 * D)];
    let s = h.circle(x, y, r, { w: 0.35, dash: '0.1 1.3' }) + h.hatch(`M${x - 8} ${y}a8 8 0 1 0 16 0a8 8 0 1 0 -16 0Z`, [x - 8, y - 8, 16, 16], { gap: 1.6, w: 0.18 }) + h.circle(x, y, 8, { w: 0.5 }) + h.rect(x - 4.4, y - 2.3, 8.8, 4.6, { fill: '#fff', stroke: '#fff' }) + h.text(x, y, '地球', { pt: 10 });
    for (let k = 0; k < 8; k++) { s += h.line(...at(k, 9.4), ...at(k, far), { w: 0.22, grey: true, dash: '0.8 0.9' }) + h.dot(...at(k, r), 0.75); s += h.circle(...at(k, far), 0.7, { w: 0.3, fill: '#fff' }); }
    for (let k = 0; k < (all ? 8 : 1); k++) s += h.line(...at(k, r), ...at(k + 1, far), { w: 0.5 }) + h.arrow(...at(k + 1, far), ...at(k + 1, r + 0.7), { w: 0.5, head: 2 });
    const [ax, ay] = at(0, r); s += h.circle(ax, ay, 1.5, { w: 0.5, fill: '#fff' });
    return s + (all ? '' : h.text(ax - 6.8, ay - 2.8, '苹果', { pt: 10 })) + h.text(ax + 8.6, ay - 2.8, '先直走', { pt: 10 }) + h.text(ax + 21, ay + 3.4, '再掉', { pt: 10 });
  };
  const both = (all, k = 1) => h.svg(178, 56, first(all) + ring(all), k);

  // 回家做：两个瓶子，让学生画水
  const bottles = h.svg(178, 25, [['拿着不动', 0], ['松手以后', 45]].map(([t, x]) => {
    const b = x + 27; let s = h.path(`M${b - 1.8} 1.2h3.6v3.2c0 1.6 3.2 2 3.2 4.6v13.4q0 1.4 -1.4 1.4h-7.2q-1.4 0 -1.4 -1.4v-13.4c0 -2.6 3.2 -3 3.2 -4.6Z`, { w: 0.45 }) + h.line(b - 1.8, 2.8, b + 1.8, 2.8, { w: 0.3 });
    s += h.line(b - 5, 11, b + 5, 11, { w: 0.25 }) + [13.4, 16, 18.6, 21.2].map((y, i) => h.line(b - 3.4 + (i % 2) * 1.6, y, b + 0.4 + (i % 2) * 1.6, y, { w: 0.16, grey: true })).join('') + h.line(b + 5, 18.4, b + 5, 19.8, { w: 1, stroke: '#fff' }) + h.text(x + 10, 13, t, { pt: 10.5 }) + (x ? h.arrow(b - 8.2, 17, b - 8.2, 23, { w: 0.35 }) : ''); return s;
  }).join('') + h.text(103.5, 6.2, '为什么？', { pt: 11.5 }) + [8.2, 16.4, 24.6].map((y, i) => h.line(i ? 96 : 112, y, 178, y, { w: 0.22, grey: true })).join(''));

  return {
    guess: { note: '先选一个，猜错没关系', options: ['离地球太远，重力没了', '太空没有空气，也就没有重力', '它其实一直在往下掉', '有发动机一直托着它'] },
    see: {
      note: '左图配合课件第 4 页，右图配合第 6 页',
      steps: [
        `左图：不管多快，1 秒都往下掉 ${f1(DROP)} 米，正好到虚线。照样子画出 ${SPEEDS.slice(1).join('、')} 千米的三条。`,
        '从虚线往下数格子到地面，1 格 1 米，填表。圈出离地和出手时<b>一样高</b>的那个。',
        '右图：每一步先沿切线走到下一个小圆圈，再朝地心掉回圈上。用尺子画完剩下七步。',
      ],
      figure: both(false),
    },
    say: { note: '用上“往下掉”和“地面往下弯”', ask: '空间站里的苹果，为什么一直落不到地上？', lines: 2 },
    think: [
      { q: '月球没有空气，半径约 1740 千米，表面重力加速度约 1.6 m/s²。贴着月面平着扔苹果，至少多快才不落回月面？', lines: 2 },
      { q: '失重飞机在七八千米的高空飞，有二十多秒，舱里的人会飘起来。那里的重力几乎没变小，人为什么会飘？', lines: 2 },
    ],
    home: { title: '会停的水', need: '塑料瓶、图钉、水、盆', text: '瓶子侧面扎小孔，装水，不盖盖子。到室外平地上举高、松手，落进盆里。画出两次看到的水。', figure: bottles },

    plan: {
      fit: '高一物理，学完平抛运动和匀速圆周运动以后。对应高中课标必修 2 里环绕速度的要求。',
      time: '一节课 40 分钟，其中操作课件大约 22 分钟，其余时间在画、算和说。',
      need: '课件；每人一张学习单、一支铅笔、一把直尺。想当堂做瓶子实验，再备带孔的塑料瓶、水和盆。',
      goal: '学生能说清“绕圈就是一直往下掉，又一直落不到地”，并能由 mg = mv²/R 算出 7.9 千米每秒。',
      schedule: [
        { min: 2, page: '1', do: '松开苹果。', ask: '它为什么不落到地板上？地球就在下面。', wait: '有人觉得奇怪就行，先不讲道理。' },
        { min: 2, page: '2', do: '猜，填 ①。', ask: '举手统计，写在黑板角上。', wait: '每个人都选了。不公布答案。' },
        { min: 3, page: '3', do: '站在假想的高山上扔。', ask: '每次松手前先问：会落在哪儿？', wait: '说出“越快越远”“远了地面是弯的”。' },
        { min: 9, page: '4', do: '只看第一秒，画 ② 左图，填表。', ask: '飞多远，离地还是 4.9 米？下一秒会怎样？再下一秒呢？', wait: '学生自己说出“永远落不到地上”。全课最要紧的一页，别赶。' },
        { min: 6, page: '5', do: '先预测，再扔 7.9。', ask: '转圈时重力全用来拐弯，该多快？', wait: '自己由 mg = mv²/R 算出 7.9。' },
        { min: 5, page: '6', do: '关掉引力，画 ② 右图。', ask: '它会往哪儿飞？先用手指。', wait: '说出“沿直线”，再动笔画八步。' },
        { min: 3, page: '7', do: '推到月亮那里。', ask: '离得越远，要跑得更快还是更慢？', wait: '400 千米高 7.7，月亮只要 1.0。' },
        { min: 4, page: '8', do: '放开电梯。', ask: '秤为什么变成 0？重力没了吗？', wait: '说出“人和秤一起掉，谁也不压着谁”。' },
        { min: 3, page: '9', do: '合上图想三道题。', ask: '先和同桌说理由，再选。', wait: '错了先看解释，再选一次。' },
        { min: 3, page: '10', do: '写 ③，讲给同桌听。', ask: '谁改了主意？布置 ④ 和 ⑤。', wait: '听到“往下掉”和“往下弯”两件事。' },
      ],
      ideas: [
        { think: '空间站那么高，重力没了', answer: '第 8 页：400 千米高处，重力还有地面的 89%。第 6 页：真的关掉引力，苹果会沿直线飞走，绕不成圈。' },
        { think: '离心力和重力抵消了', answer: '第 6 页的图上只有引力这一个力。要是抵消了，它就该走直线。' },
        { think: '越高的卫星跑得越快', answer: '第 7 页：越高引力越弱，绕圈反而越慢。送得更高费力气，是另一回事。' },
      ],
      board: ['1 秒掉 4.9 米，飞 7.9 千米，地面也低 4.9 米', 'mg = mv²/R，v = √(gR) ≈ 7.9 千米每秒', '完全失重：重力还在，大家一起往下掉'],
      answers: [
        { to: '①', a: '“它其实一直在往下掉”。只统计，不批改，下课前让学生自己回头改。' },
        { to: '②', a: `离地 ${SPEEDS.map((v) => f1(Orbit.bend(v))).join('、')} 米，差 0.3 米以内都算对。圈 7.9：掉了 4.9 米，地面也低了 4.9 米。右图每一步都一样长，八步以后正好回到出发点。`, figure: both(true, 0.44) },
        { to: '③', a: '例：它一直在往下掉，可它往前跑得够快，掉下去多少，地面就往下弯多少，所以永远落不到地上。' },
        { to: '④', a: '第 1 题：mg = mv²/R，v = √(gR) = √(1.6 × 1.74 × 10<sup>6</sup>) ≈ 1.7 × 10<sup>3</sup> m/s，也就是每秒约 1.7 千米。<br>第 2 题：那段时间飞机几乎没有升力，推力只用来抵掉阻力，合起来就像只受重力。飞机和人一起掉，地板不再托着人。往上冲的那一段也一样。' },
        { to: '⑤', a: '拿着不动，水从小孔流出来；松手以后，下落的一小会儿几乎不流。瓶子和水一起掉，水不再压着小孔。' },
      ],
      short: '只上第 2、3、4、5、8、10 页，分别用 1、2、7、4、3、3 分钟。学习单做 ①、② 的左图和 ③。',
      care: ['瓶子实验到室外做，站在平地上松手，不要爬高，小心地上的水。电梯是假想的实验，谁也不能去试。', `左图的竖直方向比水平方向放大了 ${Math.round((KY / KX) * 1000)} 倍，弯得很夸张，数是真的。右图把同时发生的“往前走”和“往下掉”拆成两步，步子也画大了；步子越小，越贴近圆。`, '高山是假想的，整节课都没有算空气阻力。课里讲到第一、第二宇宙速度，没有讲第三宇宙速度。'],
    },
  };
};
