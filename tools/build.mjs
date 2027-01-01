// 用法：node tools/build.mjs [课件id ...]   不写 id 就全部构建
// 每节课合成一个 index.html：代码、样式、裁好的字体都在里面，双击就能用。
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';
import { createRequire } from 'node:module';
const fontverter = createRequire(import.meta.url)('fontverter');
export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFileSync(path.join(root, f), 'utf8'), has = (f) => existsSync(path.join(root, f));
export const lessons = () => readdirSync(path.join(root, 'lessons')).filter((d) => has(`lessons/${d}/lesson.json`));

let sfnt;
export const font = async (text) => { sfnt = sfnt || (await fontverter.convert(readFileSync(path.join(root, 'kit/fonts/kai.woff2')), 'truetype')); const chars = [...new Set(text + ' 0123456789.,:%+-×÷=°')].filter((c) => c >= ' ').sort().join(''); const buf = await subsetFont(sfnt, chars, { targetFormat: 'woff2', preserveNameIds: [0, 1, 2, 13, 14] }); return { css: `@font-face{font-family:KeKai;src:url(data:font/woff2;base64,${buf.toString('base64')}) format('woff2');font-display:block}`, n: chars.length }; };
const min = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*\n\s*/g, '\n').trim();

// 课程地图里排在这一节后面的那一节
const next = (id) => { for (const t of has('site/threads.json') ? JSON.parse(read('site/threads.json')) : []) { const i = t.steps.findIndex((s) => s.id === id), n = i >= 0 && t.id !== 'alone' && t.steps[i + 1]; if (n && has(`lessons/${n.id}/lesson.json`)) return { id: n.id, title: JSON.parse(read(`lessons/${n.id}/lesson.json`)).title }; } };

export async function build(id) {
  const dir = `lessons/${id}/`, meta = JSON.parse(read(dir + 'lesson.json')), files = ['kit/kit.js', ...(meta.use || []).map((p) => `kit/parts/${p}.js`), ...['model.js', 'art.js', 'lesson.js'].filter((f) => has(dir + f)).map((f) => dir + f)];
  if (meta.id !== id) throw new Error(`${dir}lesson.json 里的 id 应该是 ${id}`);
  const js = `window.LESSON = ${JSON.stringify({ id: meta.id, title: meta.title, about: meta.about, next: next(id) })};\n` + files.map((f) => `/* ==== ${f} ==== */\n${read(f).trim()}`).join('\n\n'), css = min(read('kit/kit.css') + (meta.use || []).filter((p) => has(`kit/parts/${p}.css`)).map((p) => read(`kit/parts/${p}.css`)).join('') + (has(dir + 'lesson.css') ? read(dir + 'lesson.css') : ''));
  if (/<\/script/i.test(js)) throw new Error('源码里不能直接出现 </script');
  const f = await font(js + css + JSON.stringify(meta) + '下一站：'), fill = { id: meta.id, title: meta.title, question: meta.question, themeColor: meta.themeColor || '#0c1226', font: f.css, css, js };
  const html = read('kit/shell.html').replace(/\{\{(\w+)\}\}/g, (_, k) => fill[k]); writeFileSync(path.join(root, dir, 'index.html'), html);
  return `${id}  ${(Buffer.byteLength(html) / 1024).toFixed(0)} KB（字体 ${f.n} 字，${(f.css.length / 1024).toFixed(0)} KB）`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const ids = process.argv.slice(2).length ? process.argv.slice(2) : lessons(); for (const id of ids) console.log(await build(id)); }
