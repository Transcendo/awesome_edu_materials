// 学习单和教案。写法见 tools/sheet.mjs 开头；生成：node tools/sheet.mjs teach-a-machine
export default (h) => {
  const M = h.model('Machine');

  /* 一台能用笔算的小机器：5×7 格，一格只有“有墨”和“没墨”。
     教法和课件一样（model.js 的 teach），例子是程序写的 2、7、8 各 5 张。教完把数放大、取整到 -3..3，印在纸上 */
  const C = 5, R = 7, PEN = 0.48, CLS = [2, 7, 8], TILT = 38;
  const fit = (st) => { const b = M.box(st), k = Math.min((C - 2 * PEN) / b.w, (R - 2 * PEN) / b.h); return st.map((s) => s.map((p) => [C / 2 + (p[0] - b.cx) * k, R / 2 + (p[1] - b.cy) * k])); };   // 挪到正中、放大到一样大
  const dist = (st, x, y) => { let d = 99; for (const s of st) for (let i = 0; i < s.length - 1; i++) { const [a, b] = s[i], dx = s[i + 1][0] - a, dy = s[i + 1][1] - b, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - a) * dx + (y - b) * dy) / l)) : 0; d = Math.min(d, Math.hypot(x - a - t * dx, y - b - t * dy)); } return d; };
  const look = (st) => { const f = fit(st), at = []; for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) at.push(dist(f, i + 0.5, j + 0.5)); return { line: f, ink: at.map((d) => d < PEN), near: Math.min(...at.map((d) => Math.abs(d - PEN))) }; };   // 墨盖住格子中间的点，就算有墨
  const vec = (v) => { const x = new Float64Array(M.D); v.ink.forEach((q, i) => { if (q) x[i] = 1; }); return x; };
  const m = M.create({ scale: 0 }), r = M.rng(2), cards = CLS.flatMap((c, k) => Array.from({ length: 5 }, () => ({ k, x: vec(look(M.write(c, r))) })));
  const log = M.teach(m, cards, { rounds: 300, rate: 0.05 }), top = Math.max(...m.w.map(Math.abs)), wall = CLS.map((_, k) => Array.from(m.w.slice(k * M.D, k * M.D + C * R), (v) => Math.round((v / top) * 3) + 0));
  const two = M.write(2, M.rng(701), { wob: 0.8 }), UP = look(two), LEAN = look(M.tilt(two, TILT)), score = (v, k) => wall[k].reduce((a, w, i) => a + (v.ink[i] ? w : 0), 0);
  const sum = [UP, LEAN].map((v) => CLS.map((_, k) => score(v, k)));
  const steady = LEAN.ink.every((q, i) => { const d = q ? -1 : 1, t = wall.map((w, k) => sum[1][k] + d * w[i]); return t[1] > Math.max(t[0], t[2]); });      // 学生涂错任意一格，答案还是 7
  // 纸上写的结论，改了数就会在这里报错
  if (log[300].right !== 15 || CLS[sum[1].indexOf(Math.max(...sum[1]))] !== 7 || LEAN.near < 0.13 || !steady || sum[0][0] <= Math.max(sum[0][1], sum[0][2]) || sum[1][1] <= Math.max(sum[1][0], sum[1][2])) throw new Error('小机器的结果和学习单对不上 ' + JSON.stringify(sum));

  const G = 5.2, minus = (v) => (v < 0 ? '−' + -v : v > 0 ? '+' + v : '0');
  const outline = (x, y, v) => { const d = v.line.map((s) => 'M' + s.map((p) => `${(x + p[0] * G).toFixed(2)} ${(y + p[1] * G).toFixed(2)}`).join('L')).join(''), w = 2 * PEN * G; return `<path d="${d}" fill="none" stroke="#000" stroke-width="${w + 0.35}"/><path d="${d}" fill="none" stroke="#fff" stroke-width="${w - 0.35}"/>`; };
  const cells = (f) => { let s = ''; for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) s += f(i, j, j * C + i) || ''; return s; };
  const input = (x, y, v, on) => outline(x, y, v) + (on ? cells((i, j, q) => (v.ink[q] ? h.hatch(`M${x + i * G} ${y + j * G}h${G}v${G}h${-G}Z`, [x + i * G, y + j * G, G, G], { gap: 1.05, w: 0.25 }) : '')) : '') + h.grid(x, y, C, R, G, { w: 0.2 }) + h.rect(x, y, C * G, R * G, { w: 0.45 }) + cells((i, j) => h.dot(x + (i + 0.5) * G, y + (j + 0.5) * G, 0.32));
  const memory = (x, y, k, v) => h.grid(x, y, C, R, G, { w: 0.2 }) + h.rect(x, y, C * G, R * G, { w: 0.45 }) + cells((i, j, q) => h.text(x + (i + 0.5) * G, y + (j + 0.5) * G, minus(wall[k][q]), { pt: 9.5 }) + (v && v.ink[q] ? h.circle(x + (i + 0.5) * G, y + (j + 0.5) * G, G * 0.45, { w: 0.4 }) : ''));
  const panel = (x, v, t, on, done, n) => { const y = 5.4, xs = [x, x + 30, x + 59.5], T = (a, b, c, o) => h.text(a, b, c, { pt: 10.5, ...o }), mid = C * G / 2, b = y + R * G + 4.6; let s = T(xs[0] + mid, 2, t, { bold: true }) + T(xs[1] + mid, 2, '认 2 的记忆') + T(xs[2] + mid, 2, '认 7 的记忆') + input(xs[0], y, v, on) + memory(xs[1], y, 0, done && v) + memory(xs[2], y, 1, done && v);
    const say = CLS[sum[n].indexOf(Math.max(...sum[n]))];
    s += [0, 1].map((k) => T(xs[k + 1] + 1, b, '得', { anchor: 'start' }) + h.line(xs[k + 1] + 5.6, b + 2, xs[k + 1] + 19, b + 2, { w: 0.22, grey: true }) + T(xs[k + 1] + 20, b, '分', { anchor: 'start' }) + (done ? T(xs[k + 1] + 12.3, b, sum[n][k] < 0 ? '−' + -sum[n][k] : sum[n][k], { pt: 12 }) : '')).join('') + T(xs[0], b, '它说：', { anchor: 'start' }) + h.line(xs[0] + 11, b + 2, xs[0] + 24, b + 2, { w: 0.22, grey: true }) + (done ? T(xs[0] + 17.5, b, say, { pt: 12 }) : ''); return s; };
  const machine = (done, k = 1) => h.svg(178, 49.4, panel(0.3, UP, '正着写的 2', true, done, 0) + panel(92.2, LEAN, '歪了的 2', done, done, 1), k);

  const pts = (n, k) => (sum[n][k] < 0 ? '−' + -sum[n][k] : sum[n][k]) + ' 分';

  return {
    guess: { note: '先选一个，猜错没关系', ask: '怎样才能让它认得你写的字？', options: ['把“2 长什么样”写成一条条规则', '给它看很多写好的例子', '换一台更快的电脑', '让它联网查一查'] },
    see: {
      note: '配合课件第 5、6 页。这是一台能用笔算的小机器',
      ask: '这两面记忆墙也是教出来的，例子全是<b>正着写</b>的字。正数就是课件里的红格，负数是蓝格。',
      steps: ['左边：墨盖住了小点的格子算有墨，已经画好斜线。在两面记忆墙的同一位置画圈，把圈里的数加起来，就是得分。', '哪面墙得分高，它就说是哪个字。填好三个空。', '右边是同一个 2，只是歪了。墨盖住了哪些小点，就给那些格子画上斜线，再圈，再算。'],
      figure: machine(false),
    },
    say: { note: '不许只写“它笨”', start: '同一个 2，歪了它就认错，是因为', lines: 1 },
    think: [
      { q: '语音助手只听过普通话录音。奶奶说方言，它常常听错。问题在哪儿？怎么补？', lines: 3 },
      { q: '程序只学过认猫和狗。看到兔子，它说“是猫，把握 90%”。能信吗？为什么？', lines: 3 },
    ],
    home: { title: '写规则的人和照规则认字的人', need: '一位搭档、纸、笔', text: '你写“什么是 2”的规则，搭档只照规则认字，不许猜。再写几个 2 和 Z 考他。', figure: h.svg(178, 24.6, [0, 1, 2].map((i) => h.text(0.2, 4 + i * 8.8, `规则 ${i + 1}`, { pt: 11.5, anchor: 'start' }) + h.line(15, 6.4 + i * 8.8, 128, 6.4 + i * 8.8, { w: 0.22, grey: true })).join('') + ['第几条规则出了错？', '错认了什么？'].map((t, i) => h.text(133, 4 + i * 13, t, { pt: 11, anchor: 'start' })).join('') + h.line(133, 10.6, 177.8, 10.6, { w: 0.22, grey: true }) + h.line(133, 24, 177.8, 24, { w: 0.22, grey: true })) },

    plan: {
      fit: '八、九年级信息科技，对应 2022 年版课标“人工智能与智慧社会”里机器学习的要求。不用先学编程。',
      time: '一节课 40 分钟，其中用课件大约 23 分钟，其余时间在算、写和说。',
      need: '课件；每人一张学习单、一支铅笔。大屏能触摸最好，不能就用鼠标写字，或者按“用示例笔迹”。',
      goal: '学生能用自己的话说清：机器靠例子调出一堆数来认字，不靠人写的规则，所以只会它见过的样子。',
      schedule: [
        { min: 3, page: '1', do: '上来写字。', ask: '写 7 常常对，这算认得吗？你打算怎么教它？', wait: '收两三个说法，先不评价。' },
        { min: 2, page: '2', do: '猜，填 ①。', ask: '四个选项各有多少人？写在黑板角上。', wait: '每个人都选了。先不说答案。' },
        { min: 3, page: '3', do: '翻瓷片。', ask: '边上的瓷片为什么是灰的？能从数里找出字吗？', wait: '说出“它看见的是一格一格的数”。' },
        { min: 6, page: '4', do: '写 15 张例子，教它。', ask: '认 2 的墙，下面那一横为什么红？', wait: '说出“2 在那里有一长横，7 没有”。' },
        { min: 9, page: '5', do: '考新字，再做 ② 的左边。', ask: '没墨的格子算不算数？红的、蓝的各做什么？', wait: `多数人算出 ${pts(0, 0)}和 ${pts(0, 1)}，再对答案。` },
        { min: 8, page: '6', do: '先猜，再弄歪，补例子，做 ② 的右边。', ask: '字还是那些字，它怎么就不认得了？', wait: '说出“没见过歪的”。全课最重要的一页。' },
        { min: 3, page: '7', do: '画猫。', ask: '它明明没学过猫，为什么还是说了一个数字？', wait: '说出“它只有三个答案可选”。' },
        { min: 3, page: '8', do: '两道小题。', ask: '只对大人认得准，对谁不公平？', wait: '错了先看解释，再选一次。' },
        { min: 3, page: '9', do: '写 ③，讲给同桌听。', ask: '再看黑板角上的投票。布置 ④ 和 ⑤。', wait: '每个人都开口讲过一遍。' },
      ],
      ideas: [
        { think: '是程序员把‘2 长什么样’写进去的', answer: '第 4 页：人只给了例子和答案，墙上的数是一轮一轮调出来的。' },
        { think: '练习题全对，就是学会了', answer: '第 6 页：15 张例子全对，字歪多了就认错。要拿没见过的题考它。' },
        { think: '把握 90%，就是九成可能对', answer: '第 7 页：把握是三个分互相比出来的，加起来总是 100%。画一只猫，它也照样有把握。' },
      ],
      board: ['例子 → 调数 → 记忆墙', '有墨的格子：红的加分，蓝的扣分', '它只会它见过的样子。'],
      answers: [
        { to: '①', a: '“给它看很多写好的例子”。只统计，不批改，下课前让学生自己回头改。' },
        { to: '②', a: `左边 ${UP.ink.filter(Boolean).length} 格：认 2 得 ${pts(0, 0)}，认 7 得 ${pts(0, 1)}，它说 2，对了。右边 ${LEAN.ink.filter(Boolean).length} 格：认 2 得 ${pts(1, 0)}，认 7 得 ${pts(1, 1)}，它说 7，认错了。字没变，墨换了格子，加的数就不一样了。涂错一格，得分会差一点，它还是说 7。`, figure: machine(true, 0.56) },
        { to: '③', a: '例：……教它的例子全是正着的，数都调在正着的位置上。字一歪，墨压到了别的格子，加起来的分就变了。' },
        { to: '④', a: '第 1 题：例子里没有方言。请说方言的人多录一些，标好意思，放进例子里重新教。<br>第 2 题：不能信。它只有猫和狗两个答案，看到什么都得挑一个，90% 只表示猫的分比狗高得多。可以补上兔子的例子，或者让它也能说“不认识”。' },
        { to: '⑤', a: '没有标准答案。多半写到第三四条就发现，总有一个 2 不合规则，又总有一个 Z 混进来。' },
      ],
      short: '只上第 2、4、5、6、9 页，分别用 2、4、6、6、2 分钟。② 只做左边，右边带回家。',
      care: ['学习单上的小机器只有 35 格，墨只分有和没有，数也取了整。认 8 的墙没印，它两次都没得最高分。', '学生写的字只留在课件页面里，不会上传。人脸是画的，没有真的人脸识别。'],
    },
  };
};
