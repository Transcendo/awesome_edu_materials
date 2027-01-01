// 用法：node tools/check.mjs [课件id ...]
// 每节课、每一页，在教室大屏（全屏和没全屏）、平板、手机（竖着和横着）下打开，查：报错、联网、文字放不下、按钮太小或出界、翻页笔能不能用。
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { launch } from './cdp.mjs';
import { lessons, root } from './build.mjs';
import { english } from './en.mjs';
import { VIEWS } from './shot.mjs';
const file = (id) => path.join(root, /^en\//.test(id) ? id : `lessons/${id}`, 'index.html');   // 英文版写 en/课件id
const ids = process.argv.slice(2).filter((a) => a[0] !== '-').length ? process.argv.slice(2).filter((a) => a[0] !== '-') : [...lessons(), ...english().map((id) => 'en/' + id)], bad = [], out = path.join(root, '.shots'); mkdirSync(out, { recursive: true });

// 教室电脑和微信里的浏览器可能很旧，这些写法不能用
const BAN = [[/\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource|importScripts|\bimport\(/, '联网或动态加载'], [/\beval\(|new Function/, 'eval'], [/(?:src|href)=["']https?:|url\(["']?https?:/, '外部资源'], [/\.at\(-?\d|\.(?:findLast|toSorted|toReversed|toSpliced)\(|structuredClone|Object\.groupBy|Object\.hasOwn/, '太新的 JS 方法'], [/:has\(|@container|\bdvh\b|\binset:|[;{\s]aspect-ratio:|color-mix\(|light-dark\(|:is\(|:where\(/, '太新的 CSS']];
for (const id of ids) { const html = readFileSync(file(id), 'utf8').replace(/base64,[A-Za-z0-9+/=]+/g, ''); for (const [re, why] of BAN) { const m = re.exec(html); if (m) bad.push(`${id}  ${why}：…${html.slice(Math.max(0, m.index - 30), m.index + 40).replace(/\s+/g, ' ')}…`); } if (html.length > 1.5e6) bad.push(`${id}  文件太大`); }

const MEASURE = `(()=>{const r=[],W=innerWidth,H=innerHeight,p=document.querySelector('#panel .in'),vis=e=>{const b=e.getBoundingClientRect();return b.width>0&&b.height>0&&getComputedStyle(e).visibility!=='hidden'&&+getComputedStyle(e).opacity>.05};
if(p&&p.scrollHeight>p.clientHeight+3)r.push('讲台文字放不下，超出 '+(p.scrollHeight-p.clientHeight)+'px');
document.querySelectorAll('button,input').forEach(e=>{if(!vis(e))return;const b=e.getBoundingClientRect(),n=(e.getAttribute('aria-label')||e.textContent).trim().slice(0,12);if(b.left<-2||b.top<-2||b.right>W+2||b.bottom>H+2)r.push('按钮出界：'+n);if(b.height<43||(b.width<43&&!e.closest('.dots')))r.push('按钮太小：'+n+' '+Math.round(b.width)+'×'+Math.round(b.height))});
const nv=document.querySelector('#nav').getBoundingClientRect();[...document.querySelector('#nav').children].forEach(e=>{if(e.getBoundingClientRect().right>nv.right+2)r.push('翻页栏挤出去了')});
const min=W>1500?21:W>900?14:13;document.querySelectorAll('#panel *,#tags span,#bar .name').forEach(e=>{if(!vis(e)||![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))return;const f=parseFloat(getComputedStyle(e).fontSize);if(f<min)r.push('字太小：'+f.toFixed(1)+'px '+e.textContent.slice(0,10))});
const q=document.querySelector('#panel').getBoundingClientRect(),T=[...document.querySelectorAll('#tags span')].filter(e=>e.textContent&&vis(e)).map(e=>({t:e.textContent,b:e.getBoundingClientRect()}));T.forEach((a,i)=>{const b=a.b;if(b.left<-1||b.right>W+1||b.top<-1||b.bottom>H+1)r.push('画面文字出界：'+a.t);if(q.width&&b.right>q.left+4&&b.left<q.right-4&&b.bottom>q.top+4&&b.top<q.bottom-4)r.push('画面文字压到讲台：'+a.t);T.slice(i+1).forEach(c=>{const d=c.b,x=Math.min(b.right,d.right)-Math.max(b.left,d.left),y=Math.min(b.bottom,d.bottom)-Math.max(b.top,d.top);if(x>4&&y>4)r.push('画面文字互相重叠：'+a.t+' / '+c.t)})});
if(document.documentElement.scrollWidth>W+1)r.push('出现横向滚动');return [...new Set(r)]})()`;
const only = process.argv.find((a) => /^--view=/.test(a));   // 只看几种屏幕：--view=desk,phone
const b = await launch(), jobs = ids.flatMap((id) => (only ? only.slice(7).split(',') : ['desk', 'wide', 'pad', 'tall', 'phone', 'short', 'small', 'land']).map((v) => [id, v]));
const run = async ([id, v]) => { const p = await b.page(VIEWS[v]), say = (i, m) => bad.push(`${id}  ${v} 第 ${i + 1} 页  ${m}`); try {
  await p.goto('file://' + file(id)); await p.eval('new Promise((r,n)=>{const t=Date.now(),f=()=>window.K&&K.ready?r():Date.now()-t>15000?n(new Error("15 秒没启动")):setTimeout(f,30);f()})'); await p.eval('K.test.on()'); const n = await p.eval('K.test.n'); if (!(await p.eval('K.test.gl')) && (await p.eval('!!(window.LESSON)&&/K\\.lesson\\([\\s\\S]*\\bgl:/.test(document.scripts[0].textContent)'))) say(0, 'WebGL 没启动');
  for (let i = 0; i < n; i++) { await p.eval(`K.test.go(${i});K.test.run(3.5)`); for (const m of await p.eval(MEASURE)) say(i, m); if (await p.eval(`(()=>{const b=[...document.querySelectorAll('#panel .pick')].slice(0,2);b.forEach(x=>x.click());return b.length})()`)) { await p.eval('K.test.run(1)'); for (const m of await p.eval(MEASURE)) if (!/讲台文字放不下/.test(m)) say(i, '点了选项以后：' + m); } if (process.argv.includes('--shots')) writeFileSync(path.join(out, `${id.replace('/', '-')}-${v}-${i + 1}.jpg`), await p.shot('jpeg', 80)); }
  await p.eval('K.test.on();K.test.go(0)'); await p.key('PageDown', 34); if ((await p.eval('K.test.i')) !== 1) say(0, '翻页笔 PageDown 没反应'); await p.key('PageUp', 33); if ((await p.eval('K.test.i')) !== 0) say(1, '翻页笔 PageUp 没反应');
} catch (e) { say(0, '打不开：' + e.message); } for (const e of new Set(p.errors)) say(0, '报错：' + e.slice(0, 200)); for (const u of new Set(p.requests)) say(0, '联网了：' + u); await p.close(); };
await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await run(jobs.shift()); }));
// 翻页到一半转屏，画面要跟得上。压在后面的标签页会被浏览器暂停绘制，所以最后一节一节单独看
for (const id of ids) { const v = 'phone', p = await b.page(VIEWS[v]), say = (i, m) => bad.push(`${id}  ${v} 第 ${i + 1} 页  ${m}`); try { const V = VIEWS.land, F = VIEWS.phone, size = (o) => p.send('Emulation.setDeviceMetricsOverride', { width: o.width, height: o.height, deviceScaleFactor: o.dpr, mobile: true }); await p.goto('about:blank'); await p.goto('file://' + file(id) + '#p2'); await p.eval('new Promise(r=>{const f=()=>window.K&&K.ready?r():setTimeout(f,30);f()})'); await p.eval('K.test.go(2);new Promise(r=>setTimeout(r,200))'); await size(V); await p.eval(`new Promise(r=>{let n=0;const f=()=>K.S.w===${V.width}||n++>160?setTimeout(r,1500):setTimeout(f,50);f()})`); const got = await p.eval('JSON.stringify(K.S.safe)'), want = await p.eval('K.test.run(0.02);JSON.stringify(K.S.safe)'); const a = JSON.parse(got), z = JSON.parse(want); if (z.w && Object.keys(z).some((k) => Math.abs(a[k] - z[k]) > 3)) say(2, '翻页时转屏，画面没跟上：' + got + ' 应为 ' + want); if (await p.eval('!!K.failed')) say(2, '运行中报错'); await size(F); } catch (e) { say(2, '转屏时出错：' + e.message); } await p.close(); }
await b.close();
console.log(bad.length ? bad.sort().join('\n') + `\n\n${bad.length} 个问题` : `${ids.length} 节课全部通过`); process.exit(bad.length ? 1 : 0);
