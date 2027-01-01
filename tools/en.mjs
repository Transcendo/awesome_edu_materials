// 用法：node tools/en.mjs [课件id ...]   不写 id 就构建所有有 en.txt 的课
// 英文版和中文版是同一份代码。每节课的 en.txt 是对照表：「< 中文」下面跟「> 英文」，中文要和源码里引号之间的写法一字不差。
// 中文改了、英文没跟上，这里会报错，并列出缺哪几句。成品在 en/课件id/index.html。
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { root, lessons } from './build.mjs';
const read = (f) => readFileSync(path.join(root, f), 'utf8'), has = (f) => existsSync(path.join(root, f));
export const HAN = /[\u3000-\u303f\u3400-\u9fff\uff00-\uffef]/;
export const english = () => lessons().filter((id) => has(`lessons/${id}/en.txt`));

// 把源码切成注释、字符串、模板串、正则（模板串只取最外层，里面套的算它的一部分）
export const scan = (s) => {
  const n = s.length, out = [], tail = (j) => s.slice(Math.max(0, j - 10), j);
  const str = (j) => { const q = s[j++]; while (s[j] !== q) j += s[j] === '\\' ? 2 : 1; return j + 1; };
  const rex = (j) => { let set = false; for (j++; set || s[j] !== '/'; j++) { if (s[j] === '\\') j++; else if (s[j] === '[') set = true; else if (s[j] === ']') set = false; } return j + 1; };
  const tpl = (j) => { for (j++; s[j] !== '`'; j++) { if (j >= n) throw new Error('模板串没有收尾'); if (s[j] === '\\') j++; else if (s[j] === '$' && s[j + 1] === '{') j = walk(j + 2, null) - 1; } return j + 1; };
  const walk = (j, put) => { let deep = 0, prev = '{'; while (j < n) { const c = s[j], two = s.slice(j, j + 2); let e = 0, t = '';
    if (two === '//') { e = s.indexOf('\n', j); if (e < 0) e = n; t = 'note'; } else if (two === '/*') { e = s.indexOf('*/', j) + 2; t = 'note'; } else if (c === '`') { e = tpl(j); t = 'tpl'; } else if (c === "'" || c === '"') { e = str(j); t = 'str'; } else if (c === '/' && (/[(,=:[!&|?{};+\-*%<>~^]/.test(prev) || /(?:return|typeof|case|in|of)\s*$/.test(tail(j)))) { e = rex(j); t = 'rex'; }
    if (t) { if (put) put({ t, a: j, b: e, raw: s.slice(j, e) }); if (t !== 'note') prev = ')'; j = e; continue; }
    if (c === '{') deep++; else if (c === '}' && !deep--) return j + 1; if (c > ' ') prev = c; j++; } return j; };
  walk(0, (x) => out.push(x)); return out; };

export const table = (f) => { const map = new Map(); let zh = null; read(f).split('\n').forEach((l, i) => { const bad = (m) => { throw new Error(`${f}:${i + 1}  ${m}`); }; if (l.slice(0, 2) === '< ') { if (zh !== null) bad('上一句还没有英文'); zh = l.slice(2); if (map.has(zh)) bad('这一句写了两遍'); } else if (l.slice(0, 2) === '> ') { if (zh === null) bad('前面没有中文'); map.set(zh, { en: l.slice(2), n: 0 }); zh = null; } else if (l.trim() && l[0] !== '#') bad('看不懂这一行'); }); return map; };
const quote = (t) => (t.includes("'") ? '"' + t.replace(/"/g, '\\"') + '"' : "'" + t + "'");
// 换掉一份源码里的中文，顺手去掉注释。找不到英文的记到 miss 里
export const swap = (src, map, miss) => { let out = '', at = 0; const look = (k) => { const v = map.get(k); if (!v) { miss.add(k); return k; } v.n++; return v.en.replace(/([\d}]) (?=(?:N|km|m|m³|cm|mm|g|h|min|km\/s|m\/s|days)(?![\w³]))/g, '$1\u202f'); };   // 数字和单位不拆行
  for (const x of scan(src)) { let to = x.raw; if (x.t === 'note') to = ''; else if (HAN.test(x.raw)) { const body = x.raw.slice(1, -1); if (x.t === 'tpl' && /\b(?:uniform|gl_FragColor|void main)\b/.test(body)) { to = x.raw.replace(/^[ \t]*\/\/.*\n/gm, '').replace(/[ \t]+\/\/[^\n]*/g, ''); if (HAN.test(to)) miss.add(body.slice(0, 80)); } else to = x.t === 'str' ? quote(look(body)) : x.raw[0] + look(body) + x.raw[0]; } out += src.slice(at, x.a) + to; at = x.b; }
  return (out + src.slice(at)).replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n'); };

const min = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*\n\s*/g, '\n').trim();
// 楷体的拉丁字母又宽又像手写漫画字，英文版改用系统自带的书籍字体，不用内嵌
const FACE = 'Charter, "Bitstream Charter", Cambria, Georgia, "Noto Serif", serif';
export async function build(id) {
  const dir = `lessons/${id}/`, meta = JSON.parse(read(dir + 'lesson.json')), kit = table('kit/en.txt'), own = table(dir + 'en.txt'), miss = new Set(), map = new Map([...kit, ...own]);
  const tr = (v) => (Array.isArray(v) ? v.map(tr) : HAN.test(v) ? (map.has(v) ? (map.get(v).n++, map.get(v).en) : (miss.add(v), v)) : v), about = Object.fromEntries(Object.entries(meta.about).map(([k, v]) => [k, tr(v)]));
  const files = ['kit/kit.js', ...(meta.use || []).map((p) => `kit/parts/${p}.js`), ...['model.js', 'art.js', 'lesson.js'].filter((f) => has(dir + f)).map((f) => dir + f)], at = { id: meta.id, title: curl(meta.en.title), about, next: undefined };
  const js = `/* Built from ${files.join(', ')} with ${dir}en.txt. Source: https://github.com/Transcendo/awesome_edu_materials */\nwindow.LESSON = ${JSON.stringify(at)};\n` + files.map((f) => swap(read(f), map, miss).trim()).join('\n\n').split("'../../index.html'").join("'../index.html'").split('KeKai, "Kaiti SC", KaiTi, serif').join(FACE);
  const css = min(read('kit/kit.css') + read('kit/en.css').replace('FACE', FACE) + (meta.use || []).filter((p) => has(`kit/parts/${p}.css`)).map((p) => read(`kit/parts/${p}.css`)).join('') + (has(dir + 'lesson.css') ? read(dir + 'lesson.css') : '') + (has(dir + 'en.css') ? read(dir + 'en.css') : ''));
  const stale = [...own].filter(([, v]) => !v.n).map(([k]) => k); if (miss.size || stale.length) throw new Error(`${dir}en.txt\n` + [...miss].map((k) => `  缺英文：${k}`).concat(stale.map((k) => `  源码里已经没有这一句：${k}`)).join('\n'));
  if (/<\/script/i.test(js)) throw new Error('源码里不能直接出现 </script');
  const fill = { id, title: curl(meta.en.title), question: curl(meta.en.question), themeColor: meta.themeColor || '#0c1226', font: '', css, js };
  const shell = [...kit].filter(([k]) => k[0] === '@').reduce((s, [k, v]) => { if (!s.includes(k.slice(1))) throw new Error('kit/shell.html 里没有：' + k.slice(1)); return s.split(k.slice(1)).join(v.en); }, read('kit/shell.html')).replace('lang="zh-CN"', 'lang="en"');
  const html = shell.replace(/\{\{(\w+)\}\}/g, (_, k) => fill[k]), left = html.match(new RegExp(`.{0,20}${HAN.source}.{0,20}`)); if (left) throw new Error(`${id} 的英文版里还有中文：${left[0]}`);
  mkdirSync(path.join(root, 'en', id), { recursive: true }); writeFileSync(path.join(root, 'en', id, 'index.html'), html); return `en/${id}  ${(Buffer.byteLength(html) / 1024).toFixed(0)} KB`;
}
// 英文入口页 en/index.html：模板在 site/en.html
const SUBJECT = { 生物: 'Biology', 物理: 'Physics', 化学: 'Chemistry', 数学: 'Math', 科学: 'Science', 地理: 'Geography', 历史: 'History' }, STAGE = { 小学: 'primary school', 初中: 'middle school', 高中: 'high school' };
const curl = (t) => t.replace(/'/g, '’');
export function home() { const ids = english().filter((id) => has(`en/${id}/index.html`)), kb = Math.ceil(Math.max(...ids.map((id) => readFileSync(path.join(root, 'en', id, 'index.html')).length)) / 1024 / 50) * 50;
  const rooms = ids.map((id) => JSON.parse(read(`lessons/${id}/lesson.json`))).sort((a, b) => (a.en.order || 9) - (b.en.order || 9)).map((m) => `<a class="room" href="${m.id}/index.html#home"><span class="win"><img src="../lessons/${m.id}/cover.jpg" width="1280" height="760" alt=""></span><h2>${curl(m.en.title)}</h2><p>${curl(m.en.question)}</p><small>${SUBJECT[m.subject]}, ${STAGE[m.stage]}, about ${m.minutes} min</small></a>`).join('\n');
  const html = read('site/en.html').replace('{{rooms}}', rooms).replace('{{kb}}', kb); writeFileSync(path.join(root, 'en/index.html'), html); return `en/index.html  ${ids.length} 节课`; }
if (process.argv[1] === fileURLToPath(import.meta.url)) { const ids = process.argv.slice(2).length ? process.argv.slice(2) : english(); let bad = 0; for (const id of ids) try { console.log(await build(id)); } catch (e) { bad++; console.error(e.message); } if (bad) process.exit(1); console.log(home()); }
