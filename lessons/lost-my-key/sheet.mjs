// 学习单和教案。写法见 tools/sheet.mjs 开头；生成：node tools/sheet.mjs lost-my-key
export default (h) => {
  const T = h.model('Tense'), ROWS = [['钥匙还没找到', true], ['钥匙找到了', false], ['丢了一星期，还没找到', true], ['一分钟前丢的，已经找到了', false]];
  const tick = (x, y) => h.path(`M${x - 2.2} ${y}l1.7 1.9l3.2 -4.4`, { w: 0.6 }), cross = (x, y) => h.path(`M${x - 1.8} ${y - 1.8}l3.6 3.6M${x + 1.8} ${y - 1.8}l-3.6 3.6`, { w: 0.5 });
  // 小门：锁着，或者开着
  const door = (x, y, shut) => h.rect(x, y, 7, 10, { w: 0.4 }) + (shut ? [1, 2].map((i) => h.line(x + i * 7 / 3, y, x + i * 7 / 3, y + 10, { w: 0.2 })).join('') + h.dot(x + 6, y + 5.4, 0.6) : h.path(`M${x} ${y}l3.4 1.6v9.6l-3.4 -1.2`, { w: 0.35 }) + h.dot(x + 2.7, y + 6.4, 0.45)) + h.line(x - 1.5, y + 10, x + 8.5, y + 10, { w: 0.4 });
  const table = (on, k = 1) => { const c = [0, 76, 122, 178], hd = 9, r = 13; let s = h.rect(0.3, 0.3, 177.4, hd + r * 4, { w: 0.4 }) + [1, 2].map((i) => h.line(c[i], 0.3, c[i], 0.3 + hd + r * 4, { w: 0.25 })).join('') + h.text(38, 5, '现在的情形', { pt: 12 }) + h.text((c[1] + c[2]) / 2, 5, T.say('past'), { pt: 12.5 }) + h.text((c[2] + c[3]) / 2, 5, T.say('perfect'), { pt: 12.5 });
    ROWS.forEach(([t, still], i) => { const y = 0.3 + hd + i * r, j = T.judge({ still }); s += h.line(0.3, y, 177.7, y, { w: 0.25 }) + door(5, y + 1.4, still) + h.text(18, y + r / 2, t, { pt: 12, anchor: 'start' }) + ['past', 'perfect'].map((f, n) => { const x = (c[n + 1] + c[n + 2]) / 2; return on ? (j[f].ok ? tick(x, y + r / 2) : cross(x, y + r / 2)) : h.rect(x - 2.5, y + r / 2 - 2.5, 5, 5, { w: 0.3 }); }).join(''); }); return h.svg(178, hd + r * 4 + 0.8, s, k); };
  return {
    guess: { note: '凭感觉选，先不讨论对错', ask: '“我丢了钥匙”可以说 I lost my key. 也可以说 I have lost my key. 差在哪儿？', options: ['没差别，中文都是“丢了”', '刚丢的，才用 have lost', '看见“了”就用 have lost', 'have lost 还说到了现在'], cols: 2 },
    see: { note: '配合课件第 3、4、7 页', steps: ['在课件里把四种情形摆出来。哪句说得通，就在哪个框里打勾，说不通的画叉。', '看第 7 页，填 gone 或 been。Ben 还在北京：He has {22} to Beijing. Ben 回来了：He has {22} to Beijing.'], figure: table(false) },
    say: { note: '指着上面的表，讲给同桌听', start: '钥匙一找到，I have lost my key 就说不通了，因为', lines: 1 },
    think: [
      { q: '你去叔叔家找他，婶婶说：“He has gone to work.” 你现在能见到叔叔吗？从哪个词看出来的？', lines: 2 },
      { q: '改错：I have finished my homework last night. 试着用两种办法，各写一句。', lines: 2 },
    ],
    home: { title: '找一找现在的样子', need: '铅笔', text: '在家里找一件已经做完、现在还看得见结果的事，用 I have… 写一句。同一件事，加上 yesterday 再写一句，想想动词要不要变。', lines: 1 },
    plan: {
      fit: '八年级英语，学过一般过去时、刚接触现在完成时的时候。和 2022 年版课标的对应，是我们自己的理解。',
      time: '一节课 40 分钟，其中看课件、拖课件大约 22 分钟。', need: '课件；每人一张学习单。英文例句请老师自己读。',
      goal: '学生能看着“现在”的样子选句子：只说那时候，用一般过去时；说给现在留下了什么，用现在完成时。',
      schedule: [
        { min: 3, page: '1', do: '拖回昨天，再拖到现在。', ask: '钥匙什么时候丢的？现在呢？', wait: '说出“昨天丢的，现在还进不去”。' },
        { min: 3, page: '2', do: '猜，填 ①。', ask: '选这一项，你是怎么想的？', wait: '四种想法都有人说。先不讲答案。' },
        { min: 7, page: '3', do: '拖钥匙，填 ② 前两行。', ask: '为什么 lost 没被划掉？', wait: '说出“昨天确实丢过，它没说现在”。' },
        { min: 5, page: '4', do: '改时间，填 ② 后两行。', ask: '丢了一星期，还能说 have lost 吗？', wait: '说出“看现在找到没有”。' },
        { min: 4, page: '5', do: '点两句，看哪边起雾。', ask: 'have 是过去的词，还是现在的词？', wait: '学生能把两个名字和两幅画对上。' },
        { min: 5, page: '6', do: '用两种办法改句子。', ask: '人还在门外，为什么也要用 lost？', wait: '说出“yesterday 过完了”。today 没过完，可以。' },
        { min: 4, page: '7', do: '拖旅行，填 ② 第 2 步。', ask: '人在北京时，用 gone 还是 been？', wait: '说出“人还没回来，用 gone”。' },
        { min: 5, page: '8', do: '三道小题。', ask: '光听 I lost my phone，知道现在吗？', wait: '第 3 题多等一会儿，让两边都说理由。' },
        { min: 4, page: '9', do: '回看猜测，写 ③。', ask: '你当初的想法，哪里要改？', wait: '每人对同桌讲一遍。布置 ④ 和 ⑤。' },
      ],
      ideas: [
        { think: '现在完成时就是“刚刚做完”', answer: '第 4 页：丢了一星期，没找到，照样说 have lost；刚丢就找到了，反而不能说。' },
        { think: '看见“了”就用 have done', answer: '第 1、2 页：两句中文一样，都有“了”。要看想不想说到现在。' },
        { think: '用过去时，就是钥匙已经找到了', answer: '第 3 页：没找到时，I lost my key 也说得通。它没说现在。' },
        { think: 'have done 可以加 yesterday', answer: '第 6 页：过完的时间用过去时；today、this week 没过完，可以用 have done。' },
      ],
      board: ['一般过去时：I lost my key (yesterday). 只说那时候', '现在完成时：I have lost my key. 过去的事，说到现在', 'have 一出场，就在说现在'],
      answers: [
        { to: '①', a: '最后一项。只统计，不批改，下课前回头再看。' },
        { to: '②', a: 'lost 四行都打勾；have lost 只勾没找到的两行。第 2 步依次填 gone、been。', figure: table(true, 0.5) },
        { to: '③', a: '例：……have lost 说到了现在，意思是现在还没有钥匙。说到“现在”就算说清楚了。' },
        { to: '④', a: '第 1 题：见不到，gone 说明他还没回来。第 2 题：I finished my homework last night. 或 I have finished my homework.' },
        { to: '⑤', a: '例：I have cleaned my desk. I cleaned my desk yesterday. 第二句不能有 have。' },
      ],
      short: '只上第 1、3、4、5、6 页，分别用 2、6、4、3、5 分钟。② 只填表格，其余带回家。',
      care: ['课里按常见的英式规则讲。美式口语里，人还在门外也常说 I lost my key，学生听到不算错。', '过去时只是没说现在，请不要教成“过去时等于现在没影响”。', 'I’ve lost my key three times. 说的是有过几次，钥匙找到了也能说。这种用法本课没讲。'],
    },
  };
};
