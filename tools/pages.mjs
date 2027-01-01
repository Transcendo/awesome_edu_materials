// 三个入口和一份资源清单：老师 teachers.html、孩子 kids.html、爸妈 parents.html、别处的好东西 more.html
// 用法：node tools/pages.mjs   内容来自每节课的 lesson.json、family.json 和 site/resources.json，不用手改生成的页面。
//
// ==== lessons/<id>/family.json 怎么写 ====
// gist      爸妈先看懂：两三句说透，90 字以内
// talk      三个饭桌上的问题 { ask 你问, hear 孩子多半这样说, then 你接着说 }，then 引他想，不报答案
// together  家里做的一件事 { title, need, minutes, steps, see, why, care }，不和学习单第 5 题重复；care 没有就写 ""
// avoid     这节课大人最容易好心办坏事的地方
// dare      给孩子的三个挑战 { page 课件第几页, do, answer }，从易到难，每个都要自己在那一页上做成过
import { writeFileSync, existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { root, font } from './build.mjs';
import { plan, metas, kid, esc } from './site.mjs';

const read = (f) => readFileSync(path.join(root, f), 'utf8'), has = (f) => existsSync(path.join(root, f)), len = (s) => [...s].length;
const GH = 'https://github.com/Transcendo/awesome_edu_materials', stages = [...plan.floors].reverse().map((f) => ({ stage: f.stage, ids: f.rooms.filter((id) => metas[id]) })), all = stages.flatMap((s) => s.ids);

export const family = (id) => {
  const f = JSON.parse(read(`lessons/${id}/family.json`)), bad = [], want = (ok, m) => { if (!ok) bad.push(m); }, max = (s, n, m) => want(typeof s === 'string' && s && len(s) <= n, `${m} 要写，而且不超过 ${n} 字：${s}`);
  max(f.gist, 90, 'gist'); max(f.avoid, 70, 'avoid'); want(f.talk?.length === 3, 'talk 要三条'); want(f.dare?.length === 3, 'dare 要三条');
  for (const t of f.talk || []) for (const k of ['ask', 'hear', 'then']) max(t[k], 60, k);
  for (const d of f.dare || []) { max(d.do, 60, 'do'); max(d.answer, 60, 'answer'); want(Number.isInteger(d.page) && d.page > 0, 'dare 要写 page'); }
  const g = f.together || {}; for (const k of ['title', 'need', 'see', 'why']) max(g[k], 80, `together.${k}`); want(g.steps?.length >= 3 && g.steps.length <= 4, 'together.steps 要三四步'); (g.steps || []).forEach((s) => max(s, 40, 'steps')); want(typeof g.care === 'string', 'together.care 没有就写空字符串');
  if (bad.length) throw new Error(`lessons/${id}/family.json\n  ${bad.join('\n  ')}`); return f;
};

const where = (m) => `${m.stage}${m.subject}，${m.grade}`, size = (id) => (statSync(path.join(root, 'lessons', id, 'index.html')).size / 1048576).toFixed(1);
const cover = (id, w = '') => `<img src="lessons/${id}/cover.jpg" width="1280" height="760" loading="lazy" alt=""${w}>`;
const pick = (label, list) => `<div class="pick" role="group" aria-label="${label}">${['全部', ...list].map((s, i) => `<button type="button" aria-pressed="${!i}" data-v="${i ? s : ''}">${s}</button>`).join('')}</div>`;
const THREADS = has('site/threads.json') ? JSON.parse(read('site/threads.json')) : [];
const TABS = [['map', '课程地图'], ['teachers', '老师'], ['kids', '孩子'], ['parents', '爸妈'], ['more', '别处<span class="w">的好东西</span>']];

/* ---------- 页头的剪影 ---------- */
const desk = (s) => `<svg class="scene" viewBox="0 0 520 210" aria-hidden="true">${s}</svg>`;
const SCENE = {
  map: desk(`<path d="M0 206C90 190 120 150 190 158S300 206 370 150 420 70 520 60" fill="none" stroke="#c99a4f" stroke-width="26"/><path d="M0 206C90 190 120 150 190 158S300 206 370 150 420 70 520 60" fill="none" stroke="#f7eedb" stroke-width="2.5" stroke-dasharray="12 11"/><g fill="#c8673f">${[[96, 172], [232, 166], [366, 142], [466, 62]].map(([x, y]) => `<path d="M${x - 2} ${y - 62}h4v62h-4z" fill="#1b1a3d"/><path d="M${x + 2} ${y - 62}h38l10 10-10 10H${x + 2}z"/>`).join('')}</g><g style="color:#1b1a3d">${kid(160, 160, 1.15, { ra: [26, -56], la: [-14, -30], lean: 4 })}${kid(300, 190, 1.05, { girl: true, la: [-12, -28], ra: [20, -48], l: [-10, -3], r: [10, 0] })}</g>`),
  teachers: desk(`<path d="M120 18h300v116H120z" fill="#2f4a45"/><path d="M120 18h300v116H120z" fill="none" stroke="#a8795a" stroke-width="7"/><g fill="none" stroke="#e9e2cf" stroke-width="3" stroke-linecap="round"><circle cx="232" cy="76" r="33"/><path d="M232 76h33M232 76l23-23"/><path d="M292 60h92M292 80h70M292 100h80"/></g><g style="color:#1b1a3d">${kid(164, 204, 1.55, { ra: [28, -52], la: [-14, -22], lean: 4 })}${kid(330, 226, 1.0, { la: [-13, -72], ra: [10, -28] })}${kid(384, 226, 1.0, { girl: true })}${kid(440, 226, 1.0, { ra: [12, -74], la: [-10, -28] })}</g>`),
  kids: desk(`<g style="color:#1b1a3d"><path d="M0 206h520" stroke="currentColor" stroke-width="8"/><path d="M96 116h92v90H96zM196 150h60v56h-60z" fill="#5a3a50"/>${kid(140, 116, 1.12, { ra: [26, -58], la: [-15, -34], lean: 5 })}${kid(300, 204, 1.12, { girl: true, la: [-24, -52], ra: [14, -30], lean: -4 })}${kid(420, 204, 1.0, { ra: [17, -60], la: [-15, -58] })}<path d="M437 144l17-78" stroke="currentColor" stroke-width="2"/><path d="M454 66l-20-14 16-28 20 14z" fill="#c8673f"/><path d="M168 48l46-20" stroke="currentColor" stroke-width="9"/></g>`),
  parents: desk(`<path d="M260 0v40" stroke="#1b1a3d" stroke-width="3"/><path d="M222 72q38-60 76 0z" fill="#c8673f"/><path d="M222 72h76l62 74H160z" fill="#ffdf9e" opacity=".22"/><g style="color:#1b1a3d">${kid(262, 180, 1.25, { la: [-20, -34], ra: [20, -50] })}${kid(122, 212, 1.7, { ra: [24, -40], la: [14, -34], lean: 5 })}${kid(402, 212, 1.62, { girl: true, la: [-26, -42], ra: [-12, -34], lean: -5 })}</g><path d="M160 146h200v66H160z" fill="#8c4a45"/><path d="M152 140h216v9H152z" fill="#c07b6d"/><g fill="#f7eedb"><path d="M196 130h36l-7 10h-22zM292 130h36l-7 10h-22z"/></g><circle cx="289" cy="112" r="8" fill="#e0803e"/>`),
  more: desk(`<g fill="#4a3558"><path d="M60 20h400v8H60zM60 104h400v8H60zM60 188h400v8H60z"/></g>${[[76, 44, '#8c3b22'], [98, 58, '#2f4a45'], [122, 50, '#c99a4f'], [148, 62, '#43507f'], [214, 46, '#a96b89'], [238, 60, '#2f4a45'], [330, 54, '#c8673f'], [356, 62, '#43507f'], [380, 48, '#c99a4f']].map(([x, h, c]) => `<path d="M${x} ${104 - h}h18v${h}h-18z" fill="${c}"/>`).join('')}${[[80, 60, '#43507f'], [106, 48, '#c8673f'], [190, 62, '#c99a4f'], [214, 52, '#8c3b22'], [238, 58, '#2f4a45'], [400, 56, '#a96b89'], [424, 62, '#8c3b22']].map(([x, h, c]) => `<path d="M${x} ${188 - h}h18v${h}h-18z" fill="${c}"/>`).join('')}<circle cx="318" cy="156" r="24" fill="#5b86a3"/><path d="M318 180v8M302 188h32" stroke="#1b1a3d" stroke-width="5"/><path d="M296 144q22 14 46 4" fill="none" stroke="#dbe6e4" stroke-width="3"/>`),
};

/* ---------- 课程地图 ---------- */
const map = () => { const on = THREADS.flatMap((t) => t.steps.map((s) => s.id)), lost = all.filter((id) => !on.includes(id)), bad = on.filter((id, i) => !metas[id] || on.indexOf(id) !== i); if (lost.length || bad.length) throw new Error(`site/threads.json 要和上线的课一一对上。缺：${lost.join()}；多或重复：${bad.join()}`);
  return { title: '课程地图', h: '一节接一节，走成一条路', lead: '单独上一节也行。顺着路走，前一节看懂的，多半能帮到后一节。', body: THREADS.map((t) => `
<section class="paper road" id="${t.id}"><h2>${esc(t.name)}</h2><p class="ask">${esc(t.line)}</p><p>${esc(t.why)}</p><ol>${t.steps.map((s) => { const m = metas[s.id]; return `<li><a class="pic" href="lessons/${s.id}/index.html#home">${cover(s.id)}</a><div><h3><a href="lessons/${s.id}/index.html#home">${esc(m.title)}</a></h3><p class="meta">${esc(where(m))}，${m.minutes} 分钟</p><p>${esc(s.get)}</p></div></li>`; }).join('')}</ol></section>`).join('') + `
<section class="paper"><h2>怎么用这张图</h2><p>孩子卡在哪一站，就往回走一站看看，问题多半在那里。年级只是参考，走得快慢都不要紧。</p><p class="fine">这几条路是我们自己排的，不是官方教学顺序。</p></section>` }; };

/* ---------- 老师 ---------- */
const teachers = () => {
  const rows = all.map((id) => { const m = metas[id]; return `<article class="lesson" id="${id}" data-a="${m.stage}" data-b="${esc(m.subject)}"><a class="pic" href="lessons/${id}/index.html#home">${cover(id)}</a><div><h3><a href="lessons/${id}/index.html#home">${esc(m.title)}</a></h3><p class="ask">${esc(m.question)}</p><p class="meta">${esc(where(m))}，学生动手约 ${m.minutes} 分钟</p><p class="std">${esc(m.curriculum || '')}</p><p class="get"><a href="lessons/${id}/sheet.pdf">学习单和教案</a><a href="lessons/${id}/index.html" download="${esc(m.title)}.html">下载课件，${size(id)} MB</a><a href="lessons/${id}/card.pdf">家长卡</a></p></div></article>`; }).join('\n');
  return { title: '老师', h: '明天就能上的一节课', lead: '投到大屏上讲，学习单印出来发。课件、教案、答案都在这里，不用注册。', body: `
<section class="paper"><h2>第一次用，照这三步</h2><ol class="three"><li><b>先自己玩一遍</b>从头点到尾，大约二十分钟。每页右上角的小本子，写着该问什么、等什么、学生常卡在哪儿。</li><li><b>印一页纸</b>第 1 页学习单发给学生，第 2 页教案自己留着，有 40 分钟的安排、板书和全部答案。</li><li><b>投屏，翻页</b>翻页笔、键盘、触屏都行。按 B 黑屏，让大家抬头听你说。</li></ol></section>
<section class="paper"><h2>找一节课</h2>${pick('学段', stages.map((s) => s.stage))}${pick('学科', [...new Set(all.map((id) => metas[id].subject))])}<p class="count" role="status"></p>
${rows}
<p class="fine">这些不是官方教材，也没有经过教育部门审定。对应课标由我们自己对照，教案由 AI 起草，还没有学科老师逐字审过。用之前请自己过一遍。</p></section>
<section class="paper two"><div><h2>教室没有网</h2><p>把<a href="huangran-ketang.zip">全部课件和纸质材料打包下载</a>，解压到 U 盘。课件双击就开，学习单和家长卡直接打印。</p><p>需要 Chrome 86、Edge 86 或 Safari 14.1 以上。</p></div><div><h2>学校要审查</h2><p>不注册，不联网，没有广告，不收集信息，课件里也没有聊天机器人。四节高中文言文课点了“说”才用麦克风。逐项说明见<a href="${GH}/blob/main/docs/给学校的说明.md">给学校的说明</a>。</p></div><div><h2>想改，想自己做</h2><p>可以随便改，也可以商用，注明出处就行。不会写代码，也能让 AI 帮你做一节，见<a href="${GH}/blob/main/docs/用AI做一节课.md">用 AI 做一节课</a>。</p></div><div><h2>上完以后</h2><p>哪一页学生愣住了，哪句话讲得不对，请<a href="${GH}/issues">告诉我们</a>。不要写学生姓名，也不要传学生的照片。</p></div></section>` };
};

/* ---------- 孩子 ---------- */
const kids = () => ({ title: '孩子', h: '挑一件怪事，弄个明白', lead: '点开图就能动手。猜错了没关系，画面会给你看证据。', body: `
<section class="paper">${pick('我上', stages.map((s) => s.stage))}<p class="count" role="status"></p><p>每节课后面都有三个挑战，一个比一个难。做到了，再看答案。</p><button type="button" id="lucky" class="big" hidden>不知道选哪个，帮我挑</button></section>
${all.map((id) => { const m = metas[id], f = family(id); return `<article class="odd" id="${id}" data-a="${m.stage}"><a class="pic" href="lessons/${id}/index.html#home">${cover(id)}<span>去弄明白</span></a><div><h2><a href="lessons/${id}/index.html#home">${esc(m.question)}</a></h2><p class="meta">${esc(m.title)}，${esc(where(m))}</p><ol class="dare">${f.dare.map((d) => `<li><p>${esc(d.do)} <a href="lessons/${id}/index.html#home&amp;p${d.page}">去第 ${d.page} 页试</a></p><details><summary>做到了，看答案</summary><p>${esc(d.answer)}</p></details></li>`).join('')}</ol></div></article>`; }).join('\n')}
<section class="paper"><h2>给自己定个规矩</h2><p>一天弄明白一件就够了。做完一节，站起来，看看窗外，再找个人讲给他听。讲得清楚，才是真的懂了。</p><p>有的小实验要用刀、水或电池，先叫上一位大人。</p></section>` });

/* ---------- 爸妈 ---------- */
const parents = () => ({ title: '爸妈', h: '饭桌上的十分钟', lead: '不用会讲题。知道孩子今天弄明白了什么，会问一句，会一起动动手，就够了。', body: `
<section class="paper"><h2>怎么陪，只记三件</h2><ol class="three"><li><b>先让他讲</b>他讲得磕磕绊绊，也听完。能讲给你听，比做对十道题更说明问题。</li><li><b>多问一句“你怎么知道的”</b>少说“错了”。他说错的地方，往往就是最值得聊的地方。</li><li><b>不知道，就说不知道</b>“我也不清楚，咱们试试看”，这句话很管用。</li></ol></section>
<section class="paper"><h2>孩子今天上了哪一节</h2>${pick('孩子上', stages.map((s) => s.stage))}<p class="count" role="status"></p>
${all.map((id) => { const m = metas[id], f = family(id), g = f.together; return `<details class="card" id="${id}" data-a="${m.stage}"><summary>${cover(id)}<span><b>${esc(m.title)}</b><small>${esc(where(m))}</small></span></summary>
<h3>您先看懂</h3><p class="gist">${esc(f.gist)}</p>
<h3>饭桌上问一句</h3><ol class="talk">${f.talk.map((t) => `<li><p class="q">${esc(t.ask)}</p><p><i>他也许说</i>${esc(t.hear)}</p><p><i>您接着说</i>${esc(t.then)}</p></li>`).join('')}</ol>
<h3>一起动手：${esc(g.title)}</h3><p class="meta">准备${esc(g.need)}。大约 ${g.minutes} 分钟。</p><ol class="steps">${g.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol><p><i>会看到</i>${esc(g.see)}</p><p><i>为什么</i>${esc(g.why)}</p>${g.care ? `<p class="care"><i>当心</i>${esc(g.care)}</p>` : ''}
<h3>有件事先别做</h3><p>${esc(f.avoid)}</p>
<p class="get"><a href="lessons/${id}/index.html#home">和孩子一起上这节课</a><a href="lessons/${id}/card.pdf">打印成一页</a></p></details>`; }).join('\n')}</section>
<section class="paper two"><div><h2>给孩子用，放心吗</h2><p>不注册，没有广告，不打分，不排名，也不催孩子天天来。课件不联网，不收集任何信息。</p><p>四节高中文言文课可以用嘴答题。点了“说”，浏览器才会打开麦克风，多数浏览器会把那段声音传给自己的厂商去认字。不想用，打字也一样。</p></div><div><h2>要看多久屏幕</h2><p>一节课动手二三十分钟，高中文言文长一些，可以分几天。每页都能停。最后总有一件离开屏幕去做的事，请陪他做完那一件。</p></div><div><h2>适合几岁</h2><p>课名下面写着年级，只是参考。小学的课，爸妈陪着，早一两年也能玩；看不懂就先放下，不用硬上。</p></div><div><h2>说在前头</h2><p>内容由人和 AI 一起做，还没有学科老师逐字审过。您或孩子发现哪里不对，请<a href="${GH}/issues">告诉我们</a>。</p></div></section>` });

/* ---------- 别处的好东西 ---------- */
const RES = has('site/resources.json') ? JSON.parse(read('site/resources.json')) : null;
const facts = (r) => [r.zh ? '有中文' : '英文', r.login, r.free, r.offline && !/离线/.test(r.free) ? '能离线用' : '', r.license, r.note].filter(Boolean), groups = RES ? [...new Set(RES.map((r) => r.group))] : [];
const more = () => ({ title: '别处的好东西', h: '别处的好东西', lead: '我们只有这几节课，世界上的好东西多得多。这些是一个个打开核实过的。', body: `
<section class="paper">${pick('类别', groups)}<p class="count" role="status"></p>${groups.map((g) => RES.filter((r) => r.group === g).map((r) => `<article class="res" data-a="${g}"><h3><a href="${esc(r.url)}" rel="noopener">${esc(r.name)}</a></h3><p>${esc(r.what)}</p><p class="meta">${esc([r.who, ...facts(r)].join('，'))}</p></article>`).join('\n')).join('\n')}
<p class="fine">核实日期是 2026 年 12 月。这些网站和我们没有关系，内容、收费和隐私做法以它们自己写的为准。有的网站在国内打开会慢。给孩子用之前，请大人先看一遍。</p></section>
<section class="paper"><h2>还有好的？</h2><p>请<a href="${GH}/issues">推荐给我们</a>。只收这样的：讲得准，能免费用上主要功能，不拿孩子做生意，而且你自己真的用过。</p></section>` });

const md = () => `# 别处的好东西

恍然课堂只有这几节课，世界上的好东西多得多。这些是一个个打开核实过的（2026 年 12 月）。网页版：<https://transcendo.github.io/awesome_edu_materials/more.html>

这份清单由 \`site/resources.json\` 生成，请改那个文件，再运行 \`npm run build\`。只收这样的：讲得准，能免费用上主要功能，不拿孩子做生意，而且推荐的人自己真的用过。

${groups.map((g) => `## ${g}\n\n| 名字 | 能做什么 | 给谁 | 用之前知道 |\n|---|---|---|---|\n${RES.filter((r) => r.group === g).map((r) => `| [${r.name}](${r.url}) | ${r.what} | ${r.who} | ${facts(r).join('，')} |`).join('\n')}`).join('\n\n')}

这些网站和我们没有关系，内容、收费和隐私做法以它们自己写的为准。给孩子用之前，请大人先看一遍。
`;

const css = read('site/pages.css').replace(/\/\*[\s\S]*?\*\//g, '').trim(), js = read('site/pages.js').trim(), ICON = /<link rel="icon"[^>]+>/.exec(read('site/home.html'))[0];
const page = async (name, p) => {
  const nav = TABS.filter(([k]) => k !== 'more' || RES).map(([k, t]) => `<a href="${k}.html"${k === name ? ' aria-current="page"' : ''}>${t}</a>`).join('');
  const body = `<header><nav><a class="home" href="index.html">教学楼</a>${nav}</nav><div class="top"><div><h1>${p.h.split('，').map((x, i, l) => `<span>${x}${i < l.length - 1 ? '，' : ''}</span>`).join('')}</h1><p>${p.lead}</p></div>${SCENE[name]}</div></header>\n<main class="${name}">${p.body}\n</main>\n<footer>${esc(plan.name)}。代码用 MIT 许可，内容用 CC BY 4.0。<a href="${GH}">GitHub</a></footer>`;
  const f = await font(body.replace(/<[^>]+>/g, '') + js + '，。：；？！“”（）没有找到共节课个');
  const html = `<!DOCTYPE html>\n<html lang="zh-CN">\n<head>\n<meta charset="utf-8">\n<meta name="renderer" content="webkit">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${p.title}：${esc(plan.name)}</title>\n<meta name="description" content="${esc(p.lead)}">\n<meta property="og:title" content="${esc(p.h)}">\n<meta property="og:description" content="${esc(p.lead)}">\n<meta property="og:image" content="https://transcendo.github.io/awesome_edu_materials/docs/images/share.jpg">\n<meta name="theme-color" content="#2b3270">\n${ICON}\n<style>\n${f.css}\n${css}\n</style>\n</head>\n<body>\n${body}\n<script>\n${js}\n</script>\n</body>\n</html>\n`;
  writeFileSync(path.join(root, `${name}.html`), html); console.log(`${name}.html  ${(Buffer.byteLength(html) / 1024).toFixed(0)} KB`);
};
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await page('map', map()); await page('teachers', teachers()); await page('kids', kids()); await page('parents', parents());
  if (RES) { await page('more', more()); writeFileSync(path.join(root, 'docs/好资源.md'), md()); }
}
