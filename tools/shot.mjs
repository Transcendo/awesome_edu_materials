// 开发时看画面：node tools/shot.mjs <课件id> [页码,页码] [desk|wide|pad|tall|phone|short|small|land] [要先执行的 JS]
// 图存到 .shots/，想看操作后的样子就在最后写 JS，比如 "K.W.E=90"
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { launch } from './cdp.mjs';
import { fileURLToPath } from 'node:url';
import { root } from './build.mjs';
export const VIEWS = { desk: { width: 1920, height: 1080 }, phone: { width: 390, height: 844, dpr: 2, touch: true }, pad: { width: 1024, height: 768, touch: true }, small: { width: 360, height: 640, dpr: 2, touch: true }, wide: { width: 1920, height: 937 }, land: { width: 844, height: 390, dpr: 2, touch: true }, tall: { width: 768, height: 1024, touch: true }, short: { width: 390, height: 664, dpr: 2, touch: true } };
const [id, pages, view = 'desk', js] = process.argv.slice(2); if (process.argv[1] === fileURLToPath(import.meta.url) && id) { const b = await launch(), p = await b.page(VIEWS[view]); await p.goto('file://' + path.join(root, 'lessons', id, 'index.html') + (process.env.NOGL ? '#nogl' : '')); await p.eval('new Promise(r=>{const f=()=>window.K&&K.ready?r():setTimeout(f,30);f()})'); await p.eval('K.test.on()'); const n = await p.eval('K.test.n'); mkdirSync(path.join(root, '.shots'), { recursive: true });
  for (const i of pages ? pages.split(',').map((x) => x - 1) : [...Array(n).keys()]) { await p.eval(`K.test.go(${i});K.test.run(4);${js ? js + ';K.test.run(2.5);' : ''}0`); const f = `.shots/${id}-${view}-${i + 1}.jpg`; writeFileSync(path.join(root, f), await p.shot()); console.log(f); } if (p.errors.length) console.log('错误：' + p.errors.join('\n')); await b.close(); process.exit(0); }
