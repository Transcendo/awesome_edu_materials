// 做家长卡：一页 A4，家里打印机黑白打出来贴冰箱上。内容来自 lessons/<id>/family.json
// 用法：node tools/card.mjs [课件id ...]   写出 lessons/<id>/card.pdf，预览在 .shots/card-<id>.png。装不下、有字不在字体里都会报错。
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { root, font, lessons } from './build.mjs';
import { family } from './pages.mjs';
import { esc } from './site.mjs';
import { launch } from './cdp.mjs';

const CSS = `@page{size:A4 portrait;margin:0}*{box-sizing:border-box;margin:0;padding:0}html{-webkit-print-color-adjust:exact}body{color:#000;font:12.2pt/1.5 KeKai,serif;width:210mm;height:296.9mm;padding:14mm 17mm 12mm;overflow:hidden;display:flex;flex-direction:column;justify-content:space-between}
/* 不用合成粗体：pdf 会大十倍 */h1,h2,b,i{font-weight:400;font-style:normal}h1{font-size:23pt;line-height:1.25}h2,b{text-shadow:.03em 0 #000,.015em .012em #000}h2{font-size:14.5pt;line-height:1.3;margin-bottom:1.4mm}
header{border-bottom:.5mm solid #000;padding-bottom:2.4mm}header p{font-size:11pt}.gist{font-size:13.2pt}ol{list-style:none;counter-reset:n}li{counter-increment:n;position:relative;padding-left:6.5mm}li::before{content:counter(n) '.';position:absolute;left:0}.talk li+li{margin-top:2mm}i{color:#444;margin-right:2mm}
.box{border:.35mm solid #000;border-radius:1.5mm;padding:3.6mm 4.5mm}.need{font-size:11pt;color:#333;margin-bottom:1mm}.care{margin-top:1mm;padding-left:2.5mm;border-left:.8mm solid #000}footer{display:flex;justify-content:space-between;font-size:8.5pt;color:#444}`;
const ids = process.argv.slice(2).length ? process.argv.slice(2) : lessons(), b = await launch(); let fail = 0; mkdirSync(path.join(root, '.shots'), { recursive: true });
const one = async (id) => {
  const dir = path.join(root, 'lessons', id), m = JSON.parse(readFileSync(path.join(dir, 'lesson.json'), 'utf8')), f = family(id), g = f.together;
  const body = `<header><h1>${esc(m.title)}</h1><p>家长卡，${m.stage}${esc(m.subject)}，${esc(m.grade)}。${esc(m.question)}</p></header>
<section><h2>您先看懂</h2><p class="gist">${esc(f.gist)}</p></section>
<section><h2>饭桌上问一句</h2><ol class="talk">${f.talk.map((t) => `<li><b>${esc(t.ask)}</b><br><i>他也许说</i>${esc(t.hear)}<br><i>您接着说</i>${esc(t.then)}</li>`).join('')}</ol></section>
<section class="box"><h2>一起动手：${esc(g.title)}</h2><p class="need">准备${esc(g.need)}。大约 ${g.minutes} 分钟。</p><ol>${g.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol><p><i>会看到</i>${esc(g.see)}</p><p><i>为什么</i>${esc(g.why)}</p>${g.care ? `<p class="care"><i>当心</i>${esc(g.care)}</p>` : ''}</section>
<section><h2>有件事先别做</h2><p>${esc(f.avoid)}</p></section>
<footer><span>由 AI 起草，没有经过学科老师审定。哪里不对，请告诉我们。</span><span>transcendo.github.io/awesome_edu_materials</span></footer>`;
  const ft = await font(body.replace(/<[^>]+>/g, '')), file = path.join(root, '.shots', `card-${id}.html`); writeFileSync(file, `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><title>${esc(m.title)}：家长卡</title><style>${ft.css}\n${CSS}</style></head><body>${body}</body></html>`);
  const p = await b.page({ width: 794, height: 1123, dpr: 1.5 }), bad = [];
  try {
    await p.send('Emulation.setEmulatedMedia', { media: 'print' }); await p.goto(pathToFileURL(file).href); await p.eval('document.fonts.ready.then(()=>1)');
    const over = await p.eval(`(()=>{const k=[...document.body.children];let s=-1e9;for(let i=1;i<k.length;i++)s=Math.max(s,k[i-1].getBoundingClientRect().bottom-k[i].getBoundingClientRect().top);return Math.max(s+8,k[k.length-1].getBoundingClientRect().bottom-innerHeight+20)})()`); if (over > 0) bad.push(`装不下，差 ${Math.ceil(over / 3.78)} 毫米`);
    await p.send('DOM.enable'); await p.send('CSS.enable'); const doc = await p.send('DOM.getDocument'), q = await p.send('DOM.querySelectorAll', { nodeId: doc.root.nodeId, selector: 'body *' });
    for (const nodeId of q.nodeIds) if ((await p.send('CSS.getPlatformFontsForNode', { nodeId })).fonts.some((x) => !x.isCustomFont)) bad.push('有字不在楷体字库里：' + (await p.send('DOM.getOuterHTML', { nodeId })).outerHTML.replace(/<[^>]+>/g, '').slice(0, 40));
    writeFileSync(path.join(root, '.shots', `card-${id}.png`), await p.shot('png')); const pdf = Buffer.from((await p.send('Page.printToPDF', { preferCSSPageSize: true, printBackground: true })).data, 'base64'), n = (pdf.toString('latin1').match(/\/Type\s*\/Page(?![a-zA-Z])/g) || []).length; if (n !== 1) bad.push(`pdf 有 ${n} 页，应该正好 1 页`);
    writeFileSync(path.join(dir, 'card.pdf'), pdf); console.log(`${id}  card.pdf ${(pdf.length / 1024).toFixed(0)} KB${bad.length ? '\n  没过  ' + bad.join('\n  没过  ') : ''}`);
  } finally { await p.close(); } if (bad.length) fail = 1;
};
for (const id of ids) { try { await one(id); } catch (e) { fail = 1; console.log(`${id}  没过  ${e.message}`); } }
await b.close(); process.exit(fail);
