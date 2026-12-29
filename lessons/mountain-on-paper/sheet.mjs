// 学习单和教案。写法见 tools/sheet.mjs 开头；生成：node tools/sheet.mjs mountain-on-paper
export default (h) => {
  const Hill = h.model('Hill'), M = 20;                                 // 1 毫米 = 20 米，也就是 1 厘米 = 200 米；高低用同一个比例，没有拉高
  const [PX, PZ] = Hill.PEAK, X0 = 9, X = (x) => X0 + (x + 1000) / M, Y = (z) => 1 + (z + 842) / M, p2 = (v) => v.toFixed(2);
  const BASE = Y(812) + 33, G = (m) => BASE - m / M;                    // 下面剖面格子的 0 米线；格子 5 毫米 = 100 米
  // 沿着经过山顶的东西向直线，高度正好等于 level 的地方：[西边的 x, 东边的 x]。西边一路上坡，东边一路下坡
  const cross = (level, z = PZ) => { const out = []; for (let x = -1100; x < 900; x += 0.5) { const a = Hill.height(x, z) - level, b = Hill.height(x + 0.5, z) - level; if (a * b < 0) out.push(x + (0.5 * a) / (a - b)); } return out; };
  const LV = [0, 100, 200, 300, 400, 500], CR = LV.map((l) => cross(l)), [WEST, EAST] = CR[0];
  if (CR.some((c) => c.length !== 2)) throw new Error('这条线不是一上一下，换一条');
  const cm = (m) => (m / M / 10).toFixed(1), DW = PX - WEST, DE = EAST - PX, tilt = (d) => Math.round((Math.atan(Hill.TOP / d) * 180) / Math.PI);
  const steep = (x) => Math.round(Hill.route([[x, PZ], Hill.PEAK]).steep);

  const island = (on) => {
    let s = '';
    for (const l of Hill.levels()) for (const c of Hill.contours(l)) s += h.path('M' + c.pts.filter((_, i) => i % 2 === 0).map((q) => `${p2(X(q[0]))} ${p2(Y(q[1]))}`).join('L') + (c.closed ? 'Z' : ''), { w: l === 0 ? 0.6 : l % 100 ? 0.16 : 0.36 });
    if (!on) for (const l of LV.slice(1)) { const z = { 100: -150, 300: -130, 400: -130, 500: 70 }[l] || 120, x = X(cross(l, z)[0]), y = Y(z); s += h.rect(x - 2.5, y - 1.3, 5, 2.6, { fill: '#fff', stroke: '#fff', w: 0 }) + h.text(x, y, l, { pt: 7.5 }); }
    return s;
  };
  const main = (on, k = 1) => {
    const y = Y(PZ); let s = island(on); const big = on ? 22 : 12;
    s += h.line(X(WEST) - 1.6, y, X(EAST) + 1.6, y, { w: 0.4, dash: '2 1.1' }) + h.path(`M${X(PX)} ${y - 1.1}l1 1.8h-2Z`, { fill: '#000', w: 0.1 });
    s += h.text(X(WEST) - 4.2, y, '甲', { pt: big }) + h.text(X(EAST) + 4.2, y, '乙', { pt: big });
    if (!on) {
      s += h.path(`M${X0} 4.8v1.2h20v-1.2M${X0 + 10} 4.8v1.2`, { w: 0.35 }) + h.text(X0, 3, 0, { pt: 8 }) + h.text(X0 + 10, 3, 200, { pt: 8 }) + h.text(X0 + 21, 3, '400 米', { pt: 8 });
      s += h.arrow(X0 + 1, 18.5, X0 + 1, 10, { w: 0.35 }) + h.text(X0 + 5, 11.5, '北', { pt: 10 }) + LV.map((l) => h.text(X0 - 1.2, G(l), l, { pt: 8, anchor: 'end' })).join('') + h.text(X0 - 1.2, G(600), '米', { pt: 8, anchor: 'end' });
    }
    s += h.grid(X0, G(600), 18, 6, 5) + h.line(X0, BASE, X0 + 90, BASE, { w: 0.4 }) + h.line(X0, G(600), X0, BASE, { w: 0.4 });
    const drop = (x, l) => h.line(X(x), y, X(x), G(l), { w: 0.22, dash: '1 0.9' }) + h.dot(X(x), G(l), 0.75);
    s += drop(CR[0][0], 0) + drop(CR[1][0], 100);                       // 先替学生点好两个点
    if (on) {
      s += LV.map((l, i) => CR[i].map((x) => h.dot(X(x), G(l), 0.75)).join('')).join('') + h.dot(X(PX), G(Hill.TOP), 0.75);
      let d = ''; for (let x = WEST; x <= EAST; x += 10) d += `${d ? 'L' : 'M'}${p2(X(x))} ${p2(G(Hill.height(x, PZ)))}`; s += h.path(d, { w: 0.7 });
      const V = Hill.VALLEY.filter((_, i) => i % 4 === 0), a = V[V.length - 2], b = V[V.length - 1];
      s += h.path('M' + V.slice(0, -1).map((q) => `${p2(X(q[0]))} ${p2(Y(q[1]))}`).join('L'), { w: 1 }) + h.arrow(X(a[0]), Y(a[1]), X(b[0]), Y(b[1]), { w: 1, head: 3.4 });
      const cx = X(560), cy = Y(-60); s += h.path(`M${cx - 2} ${cy - 2}l4 4m0 -4l-4 4`, { w: 1 });
      s += h.line(X(WEST), y, X(PX) - 2, y, { w: 1 });
    }
    return h.svg(105, BASE + 1.6, s, k);
  };

  return {
    guess: { note: '要是由你来画这张图，怎么记下山的高低？', options: ['画上阴影就行', '在每个地方都写上高度', '把一样高的地方连成线', '做不到，纸是平的'], cols: 2 },
    see: {
      note: '配合课件第 5、6、7 页，要用尺子',
      ask: '这就是课件里的那座岛。相邻两条线差 50 米，小三角是山顶，高 ' + Math.round(Hill.TOP) + ' 米。',
      steps: [
        '<b>哪里最难爬？</b>找一处，打个叉。',
        '<b>切开看看。</b>沿甲乙这条虚线，每碰到一条粗线，就垂直往下，在同样高度的格线上点一个点。左边两个已经点好，山顶也点上，再连线。',
        '<b>量海边到山顶。</b>从甲 {11} <span class="nw">厘米，合</span> {13} 米；从乙 {11} 厘米，合 {13} 米。',
        '<b>画一条路。</b>从海边任选一处，画一条好走的路到山顶。',
        '<b>画一条小河。</b>雨水会在哪儿汇拢？用带箭头的线，画到海里。',
      ],
      beside: main(false),
    },
    say: { note: '讲给同桌听', start: '看等高线图，就知道哪边好爬，因为', lines: 1 },
    think: [
      { q: '夜里有大雨。山谷底和山脊旁各有一块平地，帐篷搭哪儿？图上怎么认出山谷？', lines: 2 },
      { q: '两张图比例尺相同，线一样密。一张相邻两线差 50 米，一张差 10 米。哪座山更陡？', lines: 2 },
    ],
    home: { title: '碗里的小岛', need: '橡皮泥、塑料碗、牙签、直尺、水', text: '橡皮泥捏一座小山，放进碗里。每加 1 厘米深的水，用牙签沿水边划一圈。倒掉水，从正上方看，把这几圈画下来，圈出最陡的一边。' },

    plan: {
      fit: '初中七年级地理，第一次读等高线地形图。对应 2022 年版课标里的“地理工具”（我们自己的理解）。',
      time: '一节课 40 分钟，其中拖课件大约 22 分钟，其余时间在画、量和说。',
      need: '课件；每人一张学习单、一支铅笔、一把直尺。',
      goal: '学生能在等高线图上指出哪边陡、哪边缓，说出理由，并能找到山谷。',
      schedule: [
        { min: 2, page: '1', do: '从侧面抬到正上方。', ask: '只给你这张图，还说得出哪边好爬吗？', wait: '有人说出“看不出高低了”。' },
        { min: 3, page: '2', do: '猜，填 ①。', ask: '阴影能告诉你有多高吗？每处都写，写得下吗？', wait: '四种办法都有人说，不评对错。' },
        { min: 5, page: '3', do: '拉浮标，海水涨。', ask: '同一道白印上，左边高还是右边高？', wait: '说出“水面是平的，一样高”。' },
        { min: 3, page: '4', do: '盯住一条线，再抬镜头。', ask: '线动过吗？动的是谁？', wait: '来回看过两遍。' },
        { min: 8, page: '5', do: '放针，做 ② 的第 1 到 3 步。', ask: '升 50 米，哪边走的路短？', wait: '侧面图连好了，看出一边缓一边陡。' },
        { min: 5, page: '6', do: '画路，做 ② 的第 4 步。', ask: '升高一样多，差别在哪儿？', wait: '说出“走得远，就缓”。' },
        { min: 4, page: '7', do: '拖雨云，做 ② 的第 5 步。', ask: '山谷里的线，朝哪边拐？', wait: '先看数字，说出“弯向高处”。' },
        { min: 2, page: '8', do: '捏一座山。', ask: '同桌只看平面图：哪边陡？', wait: '每组请一人上来捏一次。' },
        { min: 4, page: '9', do: '三道小题。', ask: '先说理由，再点。', wait: '错了先看解释，再选一次。' },
        { min: 4, page: '10', do: '写 ③，讲给同桌听。', ask: '听的人只问“为什么”。布置 ④ 和 ⑤。', wait: '每个人都开口讲过一遍。' },
      ],
      ideas: [
        { think: '圈越大，山越陡', answer: '第 9 页第 1 题：看线和线隔多远，不看圈多大。' },
        { think: '顺着弯弯的线走，会一会儿上一会儿下', answer: '第 3 页：线是同一刻的水边，沿着它走，一直一样高。' },
        { think: '线往外凸，就是山谷', answer: '第 7 页：先看数字分清高低。弯向高处是谷，弯向低处是脊。' },
      ],
      board: ['同一条线上，一样高', '线密，坡陡；线疏，坡缓', '弯向高处是谷，弯向低处是脊'],
      answers: [
        { to: '①', a: '把一样高的地方连成线。只统计，不批改。' },
        { to: '②', a: `1. 最难爬的是东边，靠近乙，线最密。<br>2. 粗线一共碰 10 次，两边各 5 次；再加上两头的海边 0 米和山顶 ${Math.round(Hill.TOP)} 米。半路的小坑照粗线连不出来，没画不算错。<br>3. 甲到山顶约 ${cm(DW)} 厘米，合 ${Math.round(DW / 20) * 20} 米；乙到山顶约 ${cm(DE)} 厘米，合 ${Math.round(DE / 20) * 20} 米。升高一样多，平均坡度甲那边约 ${tilt(DW)}°，乙那边约 ${tilt(DE)}°。<br>4. 从西边上岸好走，图上粗横线是一种画法，最陡的一段约 ${steep(WEST)}°；从乙直着上，最陡约 ${steep(EAST)}°。<br>5. 南边正中，线弯向高处。画在那一带，一路往低处走就对。`, figure: main(true, 0.35) },
        { to: '③', a: '例：……每条线差的高度一样，线密的地方，走一点点就升高很多，所以陡；线疏就缓，好爬。' },
        { to: '④', a: '第 1 题：搭在山脊旁。大雨时水会往山谷汇，很危险。线弯向高处的地方是山谷。<br>第 2 题：差 50 米的那张。走同样远，它升高的是另一张的 5 倍。比疏密以前，先看两线差多少米。' },
        { to: '⑤', a: '圈挤在一起的一边最陡。每次加的水要一样深，不然疏密就不能比。' },
      ],
      short: '只上第 3、4、5、7、10 页，分别用 4、3、6、4、3 分钟。学习单做 ② 的第 1、2、5 步和 ③。',
      care: ['打印选“实际大小”，图上 1 厘米才是 200 米。', '这座岛是算出来的，世界上没有。山的高和宽是同一个比例。', '碗里的水别太满，做完擦干桌子。真去爬山，要走修好的路，和大人一起。'],
    },
  };
};
