// 生成首页：node tools/site.mjs   读 site/ 里的模板和每节课的 lesson.json，写出根目录的 index.html
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { root, font } from './build.mjs';
const read = (f) => readFileSync(path.join(root, f), 'utf8'), has = (f) => existsSync(path.join(root, f));
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

// 剪影。身体用一条有粗细的线画，姿势只改关节
export const kid = (x, y, s, { l = [-5, 0], r = [5, 0], la = [-9, -26], ra = [9, -26], girl = false, lean = 0 } = {}) => `<g transform="translate(${x} ${y}) scale(${s})" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke="currentColor"><path d="M${l[0]} ${l[1]}L${-2.5 + lean * 0.3} -20M${r[0]} ${r[1]}L${2.5 + lean * 0.3} -20" stroke-width="5"/><path d="M${lean * 0.3} -20L${lean} -36" stroke-width="12"/><path d="M${lean - 4} -38L${la}M${lean + 4} -38L${ra}" stroke-width="4"/>${girl ? `<path d="M${lean * 0.3 - 8} -16L${lean} -34L${lean * 0.3 + 8} -16Z" fill="currentColor" stroke-width="3"/><path d="M${lean - 6} -54Q${lean - 14} -50 ${lean - 12} -42" stroke-width="4"/>` : ''}<circle cx="${lean * 1.2}" cy="-52" r="8.5" fill="currentColor" stroke="none"/></g>`;
const cat = `<svg viewBox="0 0 60 80" style="right:8%" aria-hidden="true"><path fill="#191733" d="M16 80C11 58 18 44 25 38C18 33 17 23 20 17L18 5L28 12Q33 10 38 12L47 4L46 18C49 26 46 34 41 38C50 48 53 62 51 80Z"/><path d="M50 76Q62 74 58 60" fill="none" stroke="#191733" stroke-width="5" stroke-linecap="round"/></svg>`;
const plant = `<svg viewBox="0 0 60 80" style="left:6%" aria-hidden="true"><g fill="#191733"><path d="M18 58h24l-3 22H21z"/><path d="M30 58C28 40 20 34 8 32C10 46 20 50 30 58ZM30 58C30 38 34 26 48 20C52 36 42 46 30 58ZM30 58C24 40 26 24 30 12C40 26 36 44 30 58Z"/></g></svg>`;
const books = `<svg viewBox="0 0 90 60" style="right:6%;height:2.7rem" aria-hidden="true"><g fill="#191733"><path d="M6 46h64v14H6zM12 33h54v12H12zM8 21h50v11H8z"/><path d="M70 60l8-46 10 2-8 44z"/></g></svg>`;
const cup = `<svg viewBox="0 0 60 60" style="left:8%;height:3rem" aria-hidden="true"><g fill="#191733"><path d="M14 26h32l-3 34H17z"/><path d="M22 28L16 2l4-1 7 27zM32 28l1-28 5 1-2 27zM39 28l9-21 4 2-8 20z"/></g></svg>`;
const DECO = ['', cat, plant, '', books, '', '', cup, plant, '', cat.replace('right:8%', 'left:10%'), ''];

export const plan = JSON.parse(read('site/plan.json')), metas = {};
const only = process.env.ONLY ? process.env.ONLY.split(',') : null;   // 只亮这几间，试排版时用
for (const f of plan.floors) for (const id of f.rooms) if ((!only || only.includes(id)) && has(`lessons/${id}/lesson.json`) && has(`lessons/${id}/cover.jpg`) && has(`lessons/${id}/index.html`)) metas[id] = JSON.parse(read(`lessons/${id}/lesson.json`));
const DESC = '一个小问题，一个能动手的世界。给小学、初中、高中的互动课，免费、开源，点开就能上，断网也能用。';

let k = 0;
const room = (id) => {
  const m = metas[id], deco = DECO[k++ % DECO.length];
  if (!m) { const s = plan.soon[id]; return `<div class="room shut"><div class="win"><i>备课中</i></div><div class="sill"></div><strong>${esc(s.title)}</strong><small>${esc(s.subject)}</small></div>`; }
  return `<a class="room" href="lessons/${id}/index.html#home"><div class="win"><img src="lessons/${id}/cover.jpg" width="1280" height="760" alt="${esc(m.title)}的课堂画面"></div><div class="sill">${deco}</div><strong>${esc(m.title)}</strong><p>${esc(m.question)}</p><small>${esc(m.subject)}，${esc(m.grade)}，${m.minutes} 分钟</small></a>`;
};
const floors = plan.floors.map((f) => `    <section class="floor"><div class="slab"><h2>${f.stage}</h2><span>${f.floor}</span></div><div class="rooms">\n${f.rooms.map(room).join('\n')}\n    </div></section>`).join('\n');

const roof = `<svg class="roof" viewBox="0 0 1240 150" aria-hidden="true" style="color:#1b1a3d"><g fill="#262550"><path d="M820 128V62h150v66z"/><path d="M812 62h166v-9H812z" fill="#34325f"/><path d="M870 128V82h34v46z" fill="#ffd79a"/><path d="M1040 128v-26h12v26zM1118 128v-26h12v26zM1030 102h110V66q-55-16-110 0z"/><path d="M1030 66q55-16 110 0v5q-55-15-110 0z" fill="#8f6a80"/></g><path d="M724 128V24M700 40h48M706 54h36M712 68h24" stroke="#262550" stroke-width="4" fill="none"/>
<g>${kid(250, 128, 1.05, { ra: [24, -46], la: [14, -30], lean: 6 })}<path d="M266 80L330 52" stroke="currentColor" stroke-width="11" stroke-linecap="butt"/><path d="M322 56L342 47" stroke="currentColor" stroke-width="16"/><path d="M298 68L280 128M298 68L318 128M298 68L300 128" stroke="currentColor" stroke-width="3.5"/>${kid(388, 128, 0.86, { girl: true, ra: [30, -66], la: [-10, -24] })}</g>
<path fill="#1b1a3d" transform="translate(560 94) scale(.44)" d="M16 80C11 58 18 44 25 38C18 33 17 23 20 17L18 5L28 12Q33 10 38 12L47 4L46 18C49 26 46 34 41 38C50 48 53 62 51 80Z"/>
<path d="M0 128h1240v22H0z" fill="#5d5780"/><path d="M0 128h1240v4H0z" fill="#a68aa0"/></svg>`;
// 白杨：细高的树冠，边缘有起伏
const tree = (x, y, h, w) => { const n = 13, side = (d) => [...Array(n).keys()].map((i) => { const t = (d > 0 ? i : n - 1 - i) / (n - 1), r = w * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.75) * (1 + 0.13 * Math.sin(i * 5.1 + x)); return `${(x + d * r).toFixed(1)} ${(y - h * (0.16 + 0.84 * (1 - t))).toFixed(1)}`; }); const pts = [...side(1), ...side(-1)], mid = (p, q) => { const [a, b] = p.split(' ').map(Number), [c, e] = q.split(' ').map(Number); return `${((a + c) / 2).toFixed(1)} ${((b + e) / 2).toFixed(1)}`; }; return `<path d="M${x - 4} ${y}V${y - h * 0.3}H${x + 4}V${y}Z"/><path d="M${mid(pts[pts.length - 1], pts[0])}${pts.map((q, i) => `Q${q} ${mid(q, pts[(i + 1) % pts.length])}`).join('')}Z"/>`; };
const trees = `  <svg class="trees l" viewBox="0 0 400 620" aria-hidden="true"><g fill="#54406a">${tree(330, 620, 330, 30)}${tree(120, 620, 380, 36)}</g><g fill="#2f2549">${tree(235, 620, 470, 44)}${tree(20, 620, 520, 50)}</g></svg><svg class="trees r" viewBox="0 0 400 620" aria-hidden="true"><g fill="#5d4468">${tree(60, 620, 300, 30)}${tree(270, 620, 400, 38)}</g><g fill="#35274a">${tree(160, 620, 500, 46)}${tree(385, 620, 440, 44)}</g></svg>`;
const yard = `  <svg class="yard" viewBox="0 0 1600 220" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a3450"/><stop offset=".5" stop-color="#6b4048"/><stop offset="1" stop-color="#6b3b3b"/></linearGradient></defs><path d="M0 40h1600v180H0z" fill="url(#g)"/>
  <path d="M0 150Q800 92 1600 150M0 186Q800 122 1600 186" fill="none" stroke="#c99a8e" stroke-opacity=".45" stroke-width="3"/>
  <g style="color:#1f1833"><path d="M1236 128V-4" stroke="currentColor" stroke-width="7"/><path d="M1190 -34h70v44h-70z" fill="#cbb6b8"/><path d="M1190 -34h70v44h-70z" fill="none" stroke="#1f1833" stroke-width="4"/><path d="M1168 8h26" stroke="#b5523d" stroke-width="5"/><path d="M1168 8l5 20h14l6-20" fill="none" stroke="#e6d3cd" stroke-width="1.5"/>${kid(1120, 134, 1.15, { la: [16, -64], ra: [22, -66], l: [-11, -6], r: [8, -2], lean: 5 })}<circle cx="1150" cy="44" r="9" fill="#c8673f"/>${kid(1040, 142, 1.1, { la: [-15, -34], ra: [15, -40], l: [-9, 0], r: [9, -2] })}
  ${kid(430, 140, 1.12, { girl: true, l: [-10, -3], r: [11, 0], ra: [18, -34], la: [-16, -30], lean: 4 })}${kid(520, 146, 1.16, { l: [-12, -4], r: [12, 0], ra: [17, -44], la: [-15, -24], lean: 5 })}
  <g fill="none" stroke="currentColor" stroke-width="4"><circle cx="700" cy="118" r="21"/><circle cx="764" cy="118" r="21"/><path d="M700 118l18-34h32l14 34M718 84l14 32h32M732 116l18-32M712 78h14M750 84l-4-12h12"/></g></g></svg>`;

const css = read('site/home.css').replace(/\/\*[\s\S]*?\*\//g, '').trim(), moon = `const MOON = 'data:image/jpeg;base64,${readFileSync(path.join(root, 'site/moon.jpg')).toString('base64')}';`, js = `${read('lessons/moon-phases/model.js').trim()}\n${moon}\n${read('site/home.js').trim()}`;
const fill = { name: plan.name, desc: DESC, search: `${plan.name}，中文互动课件合集。画面是一栋黄昏里的教学楼，三层分别是小学、初中、高中，每扇亮着的窗户点进去是一节可以动手操作的课，内容包括${Object.values(metas).map((m) => m.title).join('、')}。下方有老师、孩子、爸妈三个入口。`, css, js, roof, trees, yard, floors };
const tpl = read('site/home.html'), put = (s) => s.replace(/\{\{(\w+)\}\}/g, (_, n) => fill[n] ?? `{{${n}}}`), text = put(tpl); fill.font = (await font(text.replace(/data:image[^']+/g, ''))).css;
export const html = put(tpl);
// README 里的课表跟着 lesson.json 走，不用手改
const SITE = 'https://transcendo.github.io/awesome_edu_materials/', order = [...plan.floors].reverse(), EN = { 小学: 'Primary', 初中: 'Middle school', 高中: 'High school', 科学: 'science', 数学: 'math', 语文: 'Chinese', 地理: 'geography', 物理: 'physics', 化学: 'chemistry', 生物: 'biology', 信息科技: 'computing', 英语: 'English', 历史: 'history' };
// 一行两节。中文版电脑上封面在左、字在右，手机上放不下时字会自己排到封面下面；英文句子长，一律封面在上
const table = (en) => '<table>\n' + order.map((f) => { const cell = (id) => { const m = metas[id], u = `${SITE}lessons/${id}/`; return `<td width="50%" valign="top"><a href="${u}"><img src="lessons/${id}/cover.jpg" ${en ? 'width="100%"' : 'width="180" align="left"'} alt="${esc(m.title)}"></a>${en ? '<br>' : ''}<b><a href="${u}">${esc(en ? m.en.title : m.title)}</a></b><br>${esc(en ? m.en.question : m.question)}<br><sub>${en ? `${EN[m.subject][0].toUpperCase() + EN[m.subject].slice(1)}, ${m.minutes} min` : `${esc(m.subject)}，${esc(m.grade.replace('、', ''))}，${m.minutes} 分钟`}${has(`lessons/${id}/sheet.pdf`) ? ` · <a href="${u}sheet.pdf">${en ? 'worksheet' : '学&#8288;习&#8288;单'}</a>` : ''}</sub></td>`; }, ids = f.rooms.filter((id) => metas[id]), rows = []; for (let i = 0; i < ids.length; i += 2) rows.push(`<tr>${ids.slice(i, i + 2).map(cell).join('')}</tr>`); return `<tr><th colspan="2" align="left">${en ? EN[f.stage] : f.stage}</th></tr>\n${rows.join('\n')}`; }).join('\n') + '\n</table>';
export const readme = (f, tag, en) => { const s = read(f), a = `<!-- ${tag} -->`, b = `<!-- /${tag} -->`, i = s.indexOf(a), j = s.indexOf(b); if (i < 0 || j < 0) return; const ok = !en || Object.values(metas).every((m) => m.en); if (ok) writeFileSync(path.join(root, f), s.slice(0, i + a.length) + '\n' + table(en) + '\n' + s.slice(j)); };
if (process.argv[1] === fileURLToPath(import.meta.url)) { readme('README.md', 'lessons'); readme('README.en.md', 'lessons-en', true); writeFileSync(path.join(root, 'index.html'), html); console.log(`首页  ${(html.length / 1024).toFixed(0)} KB，亮灯 ${Object.keys(metas).length} 间`); }
