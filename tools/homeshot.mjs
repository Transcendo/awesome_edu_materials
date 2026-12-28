// 看首页：node tools/homeshot.mjs [宽] [高] [整页:full] [输出文件]
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { launch } from './cdp.mjs';
import { root } from './build.mjs';
const [w = 1440, h = 900, full = '', out = '.shots/home.jpg'] = process.argv.slice(2), b = await launch(), p = await b.page({ width: +w, height: +h, dpr: +w < 700 ? 2 : 1, touch: +w < 700 });
mkdirSync(path.join(root, '.shots'), { recursive: true }); await p.goto('file://' + path.join(root, 'index.html')); await p.eval('new Promise(r=>setTimeout(r,900))');
const H = await p.eval('document.documentElement.scrollHeight'), sw = await p.eval('document.documentElement.scrollWidth'); if (sw > +w) console.log(`横向溢出：${sw} > ${w}`);
if (full) { await p.send('Emulation.setDeviceMetricsOverride', { width: +w, height: Math.min(H, 12000), deviceScaleFactor: 1, mobile: false }); await p.eval('new Promise(r=>setTimeout(r,500))'); }
writeFileSync(path.join(root, out), await p.shot()); console.log(out, H, p.errors.join('|')); await b.close(); process.exit(0);
