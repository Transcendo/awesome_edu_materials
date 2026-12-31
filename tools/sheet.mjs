// 做两页能打印的纸：第 1 页学习单（给学生），第 2 页教案（给老师）。黑白复印机印出来也要清楚。
// 用法：node tools/sheet.mjs <课件id> [id ...]
// 读 lessons/<id>/sheet.mjs，写出 lessons/<id>/sheet.html 和 sheet.pdf，预览图在 .shots/sheet-<id>-1.png、-2.png。
// 哪一页装不下、图里的字压在一起、有字不在字体里、pdf 不是正好 2 页，都会报错退出。
//
// ==== lessons/<id>/sheet.mjs 怎么写 ====
// 只写内容，再画自己那一张图；字号、间距、书写线都由这里管。样板：lessons/moon-phases/sheet.mjs
//
// export default (h) => {
//   const Moon = h.model('Moon');              // 载入本课 model.js 里的对象，图要用它算，不要手摆
//   return {
//     // ---- 第 1 页 学习单（标题和问题自动取自 lesson.json）----
//     guess: { note, ask, options: ['…'], cols: 2, figure, lines: 0 },
//         ① 我猜：和课件里同一个猜。options 前面自动加方框；不是选择题就不写 options，用 lines 或 figure
//     see: { note, ask, steps: ['…'], tip, beside, figure, lines: 0 },
//         ② 我看见：整页的重心。steps 自动编号，tip 是步骤下面的小提示；beside 是放在步骤右边的图（最宽 115），figure 占满整行（最宽 178）
//     say: { note, ask, start: '……是因为', lines: 2 },
//         ③ 我会说：start 是句子开头，后面自动接书写线。高中可以不写 start
//     think: [{ q, figure, lines: 2 }, { q, lines: 2 }],
//         ④ 换个地方想一想：正好两题，不能和课件里的小题重复。左右两栏；题目长就在最外层写 stack: true，改成上下排
//     home: { title, need, text, figure, lines: 0 },
//         ⑤ 回家做：need 是要准备的东西
//     // ---- 第 2 页 教案 ----
//     plan: {
//       fit, time, need,                       // 适合谁、要多久、准备什么
//       goal,                                  // 一句话目标：学生能……
//       schedule: [{ min: 4, page: '1', do, ask, wait }],   // 分钟数加起来必须等于 total；page 是课件页码；do 做什么（短），ask 老师问什么，wait 等到什么再往下
//       total: 40,
//       ideas: [{ think, answer }],            // 学生常见的想法，这节课怎么回答它
//       board: ['…', '…', '…'],                // 板书，三行
//       answers: [{ to: '①', a, figure }],     // 学习单参考答案，每一项都要有，写到能直接念给学生听；figure 放在字的右边，最宽 100
//       short,                                 // 如果只有 20 分钟
//       care: ['…'],                           // 提醒：安全、为了看清做的简化
//     },
//   };
// };
//
// 必须写：home.title、think 的两题、plan 里的每一项（figure 和 total 除外）。其余都能省略。note 是小标题右边的一句话。
// 尺寸参考：①②③④⑤ 都有内容时，② 的图加起来大约能高 90；样板里 beside 高 58，figure 高 32。
// 文字里可以用 <b>、<sup>、<sub>、<br>，分数写 h.frac('上', '下')。{25} 是一条 25 毫米长的填空线。
// lines 是最少几行书写线；页面还有空，行距会自动撑开。装不下时先删字，再把图改矮，不要缩小字号。
//
// 画图用 h，单位全是毫米（1 就是纸上的 1 毫米），原点在左上角，y 向下：
//   h.svg(宽, 高, 里面的内容, 缩放 = 1)         h.text(x, y, 字, { pt: 10, anchor: 'middle', grey, bold })    y 是字的竖直中心
//   h.line(x1, y1, x2, y2, { w: 0.3, dash, grey })   h.path(d, { w, dash, grey, fill })   h.circle(x, y, r, { w, dash, grey, fill })
//   h.arrow(x1, y1, x2, y2, { w, grey })        h.dot(x, y, r)       h.rect(x, y, w, h, { … })
//   h.hatch(d, [x, y, w, h], { gap: 0.8 })      用斜线把 d 围起来的地方涂暗，后面是它的外框。复印不会糊成一片，别用大块灰色
//   h.grid(x, y, 列, 行, 格子边长, { grey })      h.arc(x, y, r, 起始角, 结束角)  返回路径，角度按数学习惯：0 向右，逆时针为正
//   h.table([列宽, …], [行高, …], [[字, …], …], { pt: 10.5 })   画一张表，返回 svg；格子里不写字就留空给学生填，字太长用 \n 分行
//   h.model(名字)、h.meta（lesson.json）
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { root, font } from './build.mjs';
import { launch } from './cdp.mjs';
import { load } from './model.mjs';

const URL0 = 'transcendo.github.io/awesome_edu_materials', n = (x) => +(+x).toFixed(3), D = Math.PI / 180;
const GREY = '#6b6b6b', rich = (s) => String(s ?? '').replace(/(\d+) ([\u4e00-\u9fff])/g, '<span class="nw">$1 $2</span>').replace(/\{(\d+)\}/g, (_, w) => `<i class="blank" style="width:${w}mm"></i>`), esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

function helpers(id, meta) {
  let clip = 0;
  const pen = (o = {}, w = 0.3) => `fill="${o.fill || 'none'}" stroke="${o.stroke || (o.grey ? GREY : '#000')}" stroke-width="${o.w ?? w}"${o.dash ? ` stroke-dasharray="${o.dash === true ? '1.2 1' : o.dash}"` : ''}`;
  const h = {
    frac: (a, b) => `<span class="fr"><span>${a}</span><span>${b}</span></span>`,
    meta, model: (name) => load(pathToFileURL(path.join(root, 'lessons', id, 'sheet.mjs')).href, name),
    svg: (w, ht, body, k = 1) => `<svg width="${n(w * k)}mm" height="${n(ht * k)}mm" viewBox="0 0 ${n(w)} ${n(ht)}" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`,
    text: (x, y, s, o = {}) => (o.bold ? h.text(x + (o.pt || 10) * 0.0106, y, s, { ...o, bold: false }) : '') + `<text x="${n(x)}" y="${n(y + (o.pt || 10) * 0.3528 * 0.36)}" font-size="${n((o.pt || 10) * 0.3528)}" text-anchor="${o.anchor || 'middle'}" fill="${o.grey ? '#444' : '#000'}">${esc(s)}</text>`,
    line: (a, b, c, d, o) => `<path d="M${n(a)} ${n(b)}L${n(c)} ${n(d)}" ${pen(o)}/>`,
    path: (d, o) => `<path d="${d}" ${pen(o)}/>`,
    circle: (x, y, r, o) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" ${pen(o)}/>`,
    rect: (x, y, w, ht, o) => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(ht)}" ${pen(o)}/>`,
    dot: (x, y, r = 0.7) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="#000"/>`,
    arrow: (a, b, c, d, o = {}) => { const t = Math.atan2(d - b, c - a), s = o.head || 2.2, p = (k) => `${n(c - s * Math.cos(t + k))} ${n(d - s * Math.sin(t + k))}`; return h.line(a, b, c - s * 0.6 * Math.cos(t), d - s * 0.6 * Math.sin(t), o) + `<path d="M${n(c)} ${n(d)}L${p(0.42)}L${p(-0.42)}Z" fill="${o.grey ? GREY : '#000'}"/>`; },
    arc: (x, y, r, a, b) => `M${n(x + r * Math.cos(a * D))} ${n(y - r * Math.sin(a * D))}A${n(r)} ${n(r)} 0 ${Math.abs(b - a) > 180 ? 1 : 0} ${b > a ? 0 : 1} ${n(x + r * Math.cos(b * D))} ${n(y - r * Math.sin(b * D))}`,
    grid: (x, y, c, r, s, o) => h.path([...Array(c + 1).keys()].map((i) => `M${n(x + i * s)} ${n(y)}v${n(r * s)}`).join('') + [...Array(r + 1).keys()].map((i) => `M${n(x)} ${n(y + i * s)}h${n(c * s)}`).join(''), { w: 0.16, grey: true, ...o }),
    hatch: (d, [x, y, w, ht], o = {}) => { const c = `${id}-${++clip}`, g = (o.gap || 0.8) * Math.SQRT2; let p = ''; for (let i = g / 2; i < w + ht; i += g) p += `M${n(x + i)} ${n(y)}L${n(x + i - ht)} ${n(y + ht)}`; return `<clipPath id="${c}"><path d="${d}"/></clipPath><g clip-path="url(#${c})"><path d="${p}" ${pen({ w: o.w || 0.32 })}/></g>`; },
    table: (ws, hs, cells, o = {}) => { const X = ws.reduce((a, w) => [...a, a[a.length - 1] + w], [0.3]), Y = hs.reduce((a, w) => [...a, a[a.length - 1] + w], [0.3]), W = X[ws.length], H = Y[hs.length], pt = o.pt || 10.5; let t = X.map((x) => h.line(x, 0.3, x, H, { w: 0.25 })).join('') + Y.map((y) => h.line(0.3, y, W, y, { w: 0.25 })).join(''); cells.forEach((r, i) => r.forEach((c, j) => { const L = c ? String(c).split('\n') : []; L.forEach((l, k) => { t += h.text(X[j] + ws[j] / 2, Y[i] + hs[i] / 2 + (k - (L.length - 1) / 2) * pt * 0.48, l, { pt }); }); })); return h.svg(W + 0.3, H + 0.3, t, o.k); },
  };
  return h;
}

const CSS = `@page{size:A4 portrait;margin:0}*{box-sizing:border-box}html{-webkit-print-color-adjust:exact;print-color-adjust:exact}body{margin:0;color:#000;background:#fff;font-family:KeKai,'LXGW WenKai GB','Kaiti SC',KaiTi,serif;line-break:strict}
p,h1,h2,ol,ul,table{margin:0;padding:0}svg{display:block;flex:none}/* 字体只有一种粗细。浏览器合成的粗体会让 pdf 大十倍，所以用错开一点点的影子加粗 */b,h1,h2,th,.b{font-weight:400;text-shadow:.03em 0 #000,.015em .012em #000}
.page{position:relative;width:210mm;height:296.9mm;padding:14mm 16mm 16mm;overflow:hidden;break-after:page;page-break-after:always}.page:last-child{break-after:auto;page-break-after:auto}
.body{height:100%;display:flex;flex-direction:column;justify-content:space-between;gap:3.4mm}.body>*{flex-shrink:0}
.foot{position:absolute;left:16mm;right:16mm;bottom:8mm;display:flex;justify-content:space-between;font-size:8pt;line-height:1.3;color:#444}
.nw{white-space:nowrap}.g{display:inline-block;width:1em}.blank{display:inline-block;height:1.1em;margin:0 .8mm;border-bottom:.25mm solid #555;vertical-align:-.18em}sup,sub{font-size:.68em;line-height:0}.fr{display:inline-flex;text-indent:0;flex-direction:column;vertical-align:middle;margin:0 .15em;line-height:1.15;text-align:center}.fr>span+span{border-top:.25mm solid #000}
/* 学习单 */
.s{font-size:11.5pt;line-height:1.5;--row:8.2mm;--rowmax:10.5mm}.s.kid{font-size:13pt;line-height:1.46;--row:8.6mm;--rowmax:11mm}
.s .top{display:flex;justify-content:space-between;align-items:baseline;white-space:nowrap}.s .top span{font-size:12pt}
.s h1{font-size:23pt;line-height:1.2}.s .ask{margin-top:.6mm;padding-bottom:1.8mm;border-bottom:.5mm solid #000}
.sec{display:flex;flex-direction:column}.sec>*{flex-shrink:0}
.s h2{display:flex;align-items:center;font-size:14.5pt;line-height:1.2;margin-bottom:1.3mm}.s.kid h2{font-size:15.5pt}
.s h2 i{flex:none;display:flex;align-items:center;justify-content:center;width:6.4mm;height:6.4mm;margin-right:2.2mm;border-radius:50%;background:#000;color:#fff;font-style:normal;text-shadow:none;font-size:12pt;line-height:1}
.s h2::after{content:'';flex:1;order:1;height:0;margin:0 0 0 3mm;border-top:.2mm solid #999}.s h2 small{order:2;margin-left:3mm;font-size:10pt;color:#333;text-shadow:none}
.opts{display:grid;column-gap:6mm;row-gap:1mm;margin-top:.6mm}.opts div{display:flex;align-items:baseline}.opts div::before{content:'';flex:none;width:3.9mm;height:3.9mm;margin-right:2.2mm;border:.32mm solid #000;border-radius:.5mm;align-self:flex-start;margin-top:.2em}
.steps{list-style:none;counter-reset:s}.steps li{counter-increment:s;position:relative;padding-left:5.6mm}.steps li+li{margin-top:1mm}.steps li::before{content:counter(s) '.';position:absolute;left:0}
.side{display:flex;justify-content:space-between;align-items:center}.side>div{flex:1;min-width:0;padding-right:4mm}.tip{margin-top:1.6mm;padding-left:2.6mm;border-left:.7mm solid #000;font-size:.88em}
.fig{margin-top:2.4mm;display:flex;justify-content:center}
.lines{flex-grow:1;display:flex;flex-direction:column}.lines i{flex:1;border-bottom:.22mm solid #777}
.start{position:relative;overflow:hidden;line-height:var(--row);padding-bottom:.1mm}.start::after{content:'';display:inline-block;width:100%;height:1em;margin-right:-100%;margin-left:1.5mm;border-bottom:.22mm solid #777;vertical-align:-.2em}
.two{flex-grow:1;display:flex;justify-content:space-between}.two>div{width:85.5mm;display:flex;flex-direction:column}.q{padding-left:1.5em;text-indent:-1.5em}.q>.no{display:inline-block;width:1.5em;text-indent:0}.stack{flex-direction:column}.stack>div{width:auto;flex-grow:1}.stack>div+div{margin-top:1.5mm}
/* 教案 */
.t{font-size:9.6pt;line-height:1.45}.t h1{font-size:17pt;line-height:1.25}.t .head{display:flex;justify-content:space-between;align-items:baseline;padding-bottom:1.8mm;border-bottom:.5mm solid #000}
.t h2{font-size:11.5pt;line-height:1.3;margin-bottom:.8mm}
.info{display:grid;grid-template-columns:auto 1fr;column-gap:3.5mm;row-gap:.5mm}.info b,.ans b.k{white-space:nowrap}
.t table{width:100%;border-collapse:collapse;line-height:1.36}.t th{text-align:left;white-space:nowrap;border-bottom:.35mm solid #000;padding:0 2.2mm .6mm 0}.t td{vertical-align:top;padding:.75mm 2.2mm .75mm 0;border-bottom:.18mm solid #999}.t td:nth-child(-n+2){white-space:nowrap}.t td:last-child,.t th:last-child{padding-right:0}
.cols{display:flex;justify-content:space-between}.cols>div{width:86mm;display:flex;flex-direction:column;justify-content:space-between}.cols section+section{margin-top:2.4mm}
.do{margin-right:.35em}.idea+.idea{margin-top:1mm}.board{border:.3mm solid #000;border-radius:1mm;padding:1.2mm 3mm;line-height:1.6;font-size:10.5pt}
.ans{display:grid;grid-template-columns:auto 1fr;column-gap:2.4mm;row-gap:.9mm}.ans .with{display:flex;justify-content:space-between;align-items:flex-start}.ans .with p{flex:1;padding-right:3mm}.ans .with svg{margin-top:.6mm}.care{padding-left:3.6mm}
@media screen{html{background:#8b8b8b}body{background:none}.page{margin:8mm auto;background:#fff}}`;

const need = (ok, m) => { if (!ok) throw new Error(m); };
const lines = (k) => (k ? `<div class="lines" style="min-height:calc(var(--row)*${k});max-height:calc(var(--rowmax)*${k})">${'<i></i>'.repeat(k)}</div>` : '');
const fig = (f) => (f ? `<div class="fig">${f}</div>` : ''), para = (s) => (s ? `<p>${rich(s)}</p>` : '');

function student(s, meta) {
  const { guess: g, see, say, think, home } = s, sec = (i, t, note, k, body) => `<section class="sec" style="flex-grow:${k || 0}"><h2><i>${i}</i>${t}${note ? `<small>${rich(note)}</small>` : ''}</h2>${body}</section>`;
  need(think && think.length === 2, 'think 要正好两题'); const most = Math.max(...think.map((q) => q.lines || 0));
  const step = `<div>${para(see.ask)}<ol class="steps">${(see.steps || []).map((x) => `<li>${rich(x)}</li>`).join('')}</ol>${see.tip ? `<p class="tip">${rich(see.tip)}</p>` : ''}</div>`;
  return `<div class="page"><div class="body s${meta.stage === '小学' ? ' kid' : ''}">
<header><div class="top"><h1>${esc(meta.title)}</h1><span>班级<i class="blank" style="width:${[...meta.title].length > 12 ? 15 : 20}mm"></i>　姓名<i class="blank" style="width:${[...meta.title].length > 12 ? 22 : 26}mm"></i></span></div><p class="ask">${esc(meta.question)}</p></header>
${sec(1, '我猜', g.note ?? '上课前先选，猜错没关系', g.lines, para(g.ask) + (g.options ? `<div class="opts" style="grid-template-columns:repeat(${g.cols || 2},1fr)">${g.options.map((o) => `<div>${rich(o)}</div>`).join('')}</div>` : '') + fig(g.figure) + lines(g.lines))}
${sec(2, '我看见', see.note ?? '边玩边画', see.lines, (see.beside ? `<div class="side">${step}${see.beside}</div>` : step) + fig(see.figure) + lines(see.lines))}
${sec(3, '我会说', say.note ?? '用自己的话', say.lines, para(say.ask) + (say.start ? `<p class="start">${rich(say.start)}</p>` : '') + lines(say.lines))}
${sec(4, '换个地方想一想', '', most, `<div class="two${s.stack ? ' stack' : ''}">${think.map((q, i) => `<div><p class="q"><span class="no">${i + 1}.</span>${rich(q.q)}</p>${fig(q.figure)}${lines(q.lines)}</div>`).join('')}</div>`)}
${sec(5, `回家做：${esc(home.title)}`, home.need ? `准备：${home.need}` : '', home.lines, para(home.text) + fig(home.figure) + lines(home.lines))}
</div><div class="foot"><span>学习单，${meta.stage}${esc(meta.subject)}。配合恍然课堂的互动课《${esc(meta.title)}》使用</span><span>${URL0}</span></div></div>`;
}

function teacher(s, meta) {
  const p = s.plan, sum = p.schedule.reduce((a, r) => a + r.min, 0), total = p.total || 40; need(sum === total, `时间安排加起来是 ${sum} 分钟，应该是 ${total}`); need(p.board.length === 3, '板书要正好三行'); for (const k of '①②③④⑤') need(p.answers.some((a) => a.to.includes(k)), `参考答案里缺 ${k}`);
  const box = (t, b) => `<section><h2>${t}</h2>${b}</section>`;
  return `<div class="page"><div class="body t">
<header class="head"><h1>${esc(meta.title)}　教案</h1><span>${meta.stage}${esc(meta.subject)}，${esc(meta.grade)}</span></header>
<div class="info"><b>适合谁</b><span>${rich(p.fit)}</span><b>要多久</b><span>${rich(p.time)}</span><b>准备什么</b><span>${rich(p.need)}</span><b>目标</b><span>${rich(p.goal)}</span></div>
${box(`时间安排（${total} 分钟）`, `<table><tr><th>分钟</th><th>课件</th><th>做什么，问什么</th><th style="width:34%">等到什么再往下</th></tr>${p.schedule.map((r) => `<tr><td>${r.min}</td><td>${r.page ? `第 ${r.page} 页` : '合上'}</td><td>${r.do ? `<b class="do">${rich(r.do)}</b>` : ''}${rich(r.ask)}</td><td>${rich(r.wait)}</td></tr>`).join('')}</table>`)}
<div class="cols"><div>${box('学生常见的想法', p.ideas.map((x) => `<p class="idea"><b class="do">“${rich(x.think)}”</b>${rich(x.answer)}</p>`).join(''))}</div><div>${box('板书', `<div class="board">${p.board.map((x) => `<p>${rich(x)}</p>`).join('')}</div>`)}${box('如果只有 20 分钟', para(p.short))}</div></div>
${box('学习单参考答案', `<div class="ans">${p.answers.map((a) => `<b class="k">${a.to}</b><div${a.figure ? ' class="with"' : ''}>${para(a.a)}${a.figure || ''}</div>`).join('')}</div>`)}
${box('提醒', `<ul class="care">${p.care.map((x) => `<li>${rich(x)}</li>`).join('')}</ul>`)}
</div><div class="foot"><span>这份教案由 AI 起草，没有经过学科老师审定，用之前请自己过一遍。</span><span>${URL0}</span></div></div>`;
}

// 在浏览器里量：有没有装不下、伸出去、图里的字压在一起。mm 是毫米
const MEASURE = `(()=>{const mm=(x)=>x*25.4/96,out=[],bad=[];document.querySelectorAll('.page').forEach((pg,i)=>{const b=pg.querySelector('.body'),B=b.getBoundingClientRect(),say=(m)=>bad.push('第 '+(i+1)+' 页：'+m);let low=0;
for(const e of b.querySelectorAll('*')){if(e.closest('clipPath')||(e.closest('svg')&&e.tagName!=='svg'))continue;const r=e.getBoundingClientRect();if(!r.width&&!r.height)continue;low=Math.max(low,r.bottom);if(r.right>B.right+1||r.left<B.left-1)say('横着伸出去了 '+mm(Math.max(r.right-B.right,B.left-r.left)).toFixed(1)+' 毫米：'+(e.textContent||e.tagName).trim().slice(0,20))}
if(low>B.bottom+1)say('装不下，多出 '+mm(low-B.bottom).toFixed(1)+' 毫米。删字，或者把图改矮、少留一行书写线');
let free=0;for(const e of b.children){const k=e.lastElementChild;free+=Math.max(0,e.getBoundingClientRect().bottom-(k?k.getBoundingClientRect().bottom:0))}const row=[...b.querySelectorAll('.lines')].map((e)=>e.clientHeight/e.children.length);out.push('第 '+(i+1)+' 页'+(low>B.bottom+1?'装不下':'还空 '+mm(free+Math.max(0,B.bottom-low)).toFixed(0)+' 毫米')+(row.length?'，书写行距 '+mm(Math.min(...row)).toFixed(1):''));
for(const s of b.querySelectorAll('svg')){const R=s.getBoundingClientRect(),t=[...s.querySelectorAll('text')].map((e)=>[e.textContent,e.getBoundingClientRect()]);t.forEach(([w,r],k)=>{if(r.left<R.left-1||r.right>R.right+1||r.top<R.top-4||r.bottom>R.bottom+4)say('图里的字伸出了图框：'+w);t.slice(k+1).forEach(([v,q])=>{if(v===w&&Math.abs(q.left-r.left)<2)return;const x=Math.min(r.right,q.right)-Math.max(r.left,q.left),y=Math.min(r.bottom,q.bottom)-Math.max(r.top,q.top);if(x>1&&y>r.height*0.3)say('图里的字压在一起：'+w+' / '+v)})})}
});return{out,bad}})()`;

export async function sheet(id, browser) {
  const dir = path.join(root, 'lessons', id), meta = JSON.parse(readFileSync(path.join(dir, 'lesson.json'), 'utf8')), mod = (await import(pathToFileURL(path.join(dir, 'sheet.mjs')).href)).default, s = typeof mod === 'function' ? mod(helpers(id, meta)) : mod;
  for (const k of ['guess', 'see', 'say', 'think', 'home', 'plan']) need(s[k], `sheet.mjs 里缺 ${k}`);
  for (const k of ['fit', 'time', 'need', 'goal', 'schedule', 'ideas', 'board', 'answers', 'short', 'care']) need(s.plan[k], `sheet.mjs 的 plan 里缺 ${k}`);
  const body = (student(s, meta) + '\n' + teacher(s, meta)).replace(/　/g, '<i class="g"></i>'), f = await font(body.replace(/<[^>]+>/g, '') + '，。：；“”（）1234567890.');
  const html = `<!DOCTYPE html>\n<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(meta.title)}：学习单和教案</title><style>${f.css}\n${CSS}</style></head><body>\n${body}\n</body></html>\n`;
  const file = path.join(dir, 'sheet.html'), shots = path.join(root, '.shots'); writeFileSync(file, html); mkdirSync(shots, { recursive: true });
  const pg = await browser.page({ width: 794, height: 1123, dpr: 2 }), bad = []; let m;
  try {
    await pg.send('Emulation.setEmulatedMedia', { media: 'print' }); await pg.goto(pathToFileURL(file).href); await pg.eval('document.fonts.ready.then(()=>1)');
    m = await pg.eval(MEASURE); bad.push(...m.bad);
    await pg.send('DOM.enable'); await pg.send('CSS.enable'); const doc = await pg.send('DOM.getDocument'), all = await pg.send('DOM.querySelectorAll', { nodeId: doc.root.nodeId, selector: 'body p,body span,body b,body h1,body h2,body li,body td,body th,body text,body small,.opts div' });
    for (const nodeId of all.nodeIds) { const { fonts } = await pg.send('CSS.getPlatformFontsForNode', { nodeId }); if (fonts.some((x) => !x.isCustomFont)) { const { outerHTML } = await pg.send('DOM.getOuterHTML', { nodeId }); bad.push(`有字不在楷体字库里：${outerHTML.replace(/<[^>]+>/g, '').slice(0, 40)}`); } }
    for (const i of [0, 1]) { const y = await pg.eval(`document.querySelectorAll('.page')[${i}].getBoundingClientRect().top+scrollY`), r = await pg.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y, width: 794, height: 1123, scale: 1 } }); writeFileSync(path.join(shots, `sheet-${id}-${i + 1}.png`), Buffer.from(r.data, 'base64')); }
    const pdf = Buffer.from((await pg.send('Page.printToPDF', { preferCSSPageSize: true, printBackground: true })).data, 'base64'), pages = (pdf.toString('latin1').match(/\/Type\s*\/Page(?![a-zA-Z])/g) || []).length;
    if (pages !== 2) bad.push(`pdf 有 ${pages} 页，应该正好 2 页`); if (pg.errors.length) bad.push(...pg.errors);
    writeFileSync(path.join(dir, 'sheet.pdf'), pdf); m.kb = (pdf.length / 1024).toFixed(0);
  } finally { await pg.close(); }
  return { line: `${id}  sheet.pdf ${m.kb} KB  ${m.out.join('；')}  预览 .shots/sheet-${id}-1.png、-2.png`, bad };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const ids = process.argv.slice(2); if (!ids.length) { console.log('用法：node tools/sheet.mjs <课件id> [id ...]'); process.exit(1); }
  const b = await launch(); let fail = 0;
  for (const id of ids) { try { const r = await sheet(id, b); console.log(r.line); if (r.bad.length) { fail = 1; console.log(r.bad.map((x) => '  没过  ' + x).join('\n')); } } catch (e) { fail = 1; console.log(`${id}  没过  ${e.message}`); } }
  await b.close(); process.exit(fail);
}
