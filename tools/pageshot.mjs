// 看四个入口页：node tools/pageshot.mjs [页名,页名]   大屏和手机各截一张整页，查横向溢出、死链接、报错、太小的按钮
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { launch } from './cdp.mjs';
import { root } from './build.mjs';
const names = (process.argv[2] || 'index,map,teachers,kids,parents,more').split(',').filter((n) => existsSync(path.join(root, n + '.html'))), b = await launch(), bad = []; mkdirSync(path.join(root, '.shots'), { recursive: true });
await Promise.all([[1440, 900, 1], [390, 844, 2]].map(async ([w, h, dpr]) => { for (const n of names) {
  const p = await b.page({ width: w, height: h, dpr, touch: w < 700 }), say = (m) => bad.push(`${n} ${w}  ${m}`); await p.goto('file://' + path.join(root, n + '.html')); await p.eval('document.querySelectorAll("img").forEach(i=>i.loading="eager");document.fonts.ready.then(()=>new Promise(r=>setTimeout(r,500)))');
  writeFileSync(path.join(root, '.shots', `page-${n}-${w}-top.jpg`), await p.shot());
  const r = await p.eval(`({sw:document.documentElement.scrollWidth,H:document.documentElement.scrollHeight,small:[...document.querySelectorAll('button,summary')].filter(e=>{const b=e.getBoundingClientRect();return b.width&&b.height<30}).length,links:[...document.querySelectorAll('a[href],img')].map(e=>e.getAttribute('href')||e.getAttribute('src')),ids:[...document.querySelectorAll('[id]')].map(e=>e.id)})`);
  if (r.sw > w) say(`横向溢出 ${r.sw}`); if (r.small) say(`${r.small} 个按钮太小`); for (const l of new Set(r.links)) { if (/^(https?:|data:)/.test(l) || l === 'huangran-ketang.zip') continue; const [f, k] = l.split('#'); if (f && !existsSync(path.join(root, decodeURIComponent(f)))) say('死链接 ' + l); if (!f && k && !r.ids.includes(k)) say('死锚点 ' + l); }
  await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: Math.min(r.H, 9000), deviceScaleFactor: 1, mobile: w < 700 }); await p.eval('new Promise(r=>setTimeout(r,300))'); writeFileSync(path.join(root, '.shots', `page-${n}-${w}.jpg`), await p.shot()); for (const e of p.errors) say('报错 ' + e.slice(0, 160)); await p.close();
} }));
console.log(bad.length ? bad.join('\n') : `${names.join('、')} 都通过`); await b.close(); process.exit(bad.length ? 1 : 0);
