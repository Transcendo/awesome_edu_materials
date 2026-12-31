// 生成每节课在首页的窗景：node tools/cover.mjs [课件id ...]
// 取哪一页、摆成什么样，写在 lesson.json 的 cover 里：{ "page": 3, "js": "K.W.E = 130" }
import { writeFileSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { launch } from './cdp.mjs';
import { root, lessons } from './build.mjs';
const ids = process.argv.slice(2).length ? process.argv.slice(2) : lessons(), b = await launch();
for (const id of ids) {
  const dir = path.join(root, 'lessons', id), c = JSON.parse(readFileSync(path.join(dir, 'lesson.json'), 'utf8')).cover || {}, p = await b.page({ width: 1280, height: 760 });
  await p.goto('file://' + path.join(dir, 'index.html')); await p.eval('new Promise(r=>{const f=()=>window.K&&K.ready?r():setTimeout(f,30);f()})');
  await p.eval(`(()=>{const s=document.createElement('style');s.textContent='#bar,#nav,#panel,#handles,#note,#cap,#sheet{visibility:hidden!important}${c.tags ? '' : '#tags{visibility:hidden!important}'}';document.head.append(s);K.test.on();K.test.bare(${(c.page || 1) - 1});K.test.run(4);${c.js ? c.js + ';K.test.run(' + (c.run || 2.5) + ');' : ''}return 0})()`);
  const f = path.join(dir, 'cover.jpg'); writeFileSync(f, await p.shot('jpeg', 80)); console.log(`${id}  ${(statSync(f).size / 1024).toFixed(0)} KB`); if (p.errors.length) console.log('错误：' + p.errors.join('\n')); await p.close();
}
await b.close(); process.exit(0);
